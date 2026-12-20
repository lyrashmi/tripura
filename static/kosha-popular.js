// Only deliberate edits to the lexicon field qualify. Never send input text.
(() => {
    const defaults=EXAMPLES.slice();
    const cacheKey='kosha.popular.364';
    const options={credentials:'omit',referrerPolicy:'no-referrer'};
    const eligible=key=>typeof key==='string' && /^[a-zA-Z]{2,80}$/.test(key) && exactIndex.has(key);
    let timer, pending, last, revision=0, fetching=false, retryAfter=0, retryTimer;
    function cancel(){
        clearTimeout(timer);
        pending=null;
    }
    function count(){
        if(!ready || !pending || searchInput.value.trim()!==pending) return;
        const {primary,alternate}=exactKeys(pending,exactIndex);
        const key=schemeBox.checked ? alternate : primary || alternate;
        cancel();
        if(!eligible(key) || key===last) return;
        last=key;
        fetch('/api/kosha/search',{...options,method:'POST',keepalive:true,
            headers:{'Content-Type':'application/json'},body:JSON.stringify({key})}).then(response=>{
                if(!response.ok) throw Error('Search was not counted');
                revision++;
                retryAfter=0;
                popular(true);
            }).catch(()=>{ if(last===key) last=null; });
    }
    function edit(){
        cancel();
        pending=searchInput.value.trim();
        if(pending) timer=setTimeout(count,2000);
    }
    searchInput.addEventListener('input',event=>{ if(event.isTrusted && !event.isComposing) edit(); });
    searchInput.addEventListener('compositionend',edit);
    searchInput.addEventListener('keydown',event=>{
        if(event.key==='Enter' && !event.isComposing && pending) count();
        if(event.key==='Escape') cancel();
    });
    document.addEventListener('lexiconready',()=>{ if(pending) timer=setTimeout(count,2000); });
    window.addEventListener('popstate',cancel);
    for(const id of ['clearBtn','formsTab','tabBtnSecond'])
        document.getElementById(id).addEventListener('click',cancel);
    resultsInner.addEventListener('click',event=>{ if(event.target.closest('[data-q]')) cancel(); },true);
    document.addEventListener('lexiconpaste',edit);

    function display(keys){
        const popular=keys.filter(eligible).map(slpToIast);
        popularTerms=new Set(popular.slice(0,10));
        EXAMPLES=[...new Set([...popular,...defaults])].slice(0,10);
        if(!searchInput.value.trim() && document.getElementById('lexiconExamples')) renderEmpty();
    }
    function visible(){
        return !document.hidden && !document.getElementById('tabFirst').classList.contains('hidden');
    }

    // Installed apps can resume an existing document without another lexiconready event.
    // Keep a previous ranking visible through a failed refresh or offline launch.
    async function popular(force=false){
        if(!ready || fetching || !visible()) return;
        if(!force && Date.now()<retryAfter) return;
        clearTimeout(retryTimer);
        const current=revision;
        if(!popularTerms.size){
            try {
                const saved=JSON.parse(localStorage.getItem(cacheKey));
                if(Array.isArray(saved?.keys) && saved.keys.length) display(saved.keys);
            } catch {}
        }
        fetching=true;
        const controller=new AbortController();
        const timeout=setTimeout(()=>controller.abort(),10000);
        let delay=30000;
        try {
            const response=await fetch('/api/kosha/popular',{
                ...options,cache:'no-store',signal:controller.signal
            });
            if(!response.ok) return;
            const keys=await response.json();
            if(current!==revision || !Array.isArray(keys) || !keys.every(eligible)) return;
            display(keys);
            if(keys.length) delay=3600000;
            localStorage.setItem(cacheKey,JSON.stringify({keys,time:Date.now()}));
        } catch { /* The last successful ranking remains usable offline. */ }
        finally {
            clearTimeout(timeout);
            fetching=false;
            retryAfter=Date.now()+delay;
            if(current!==revision) popular(true);
            else if(visible()) retryTimer=setTimeout(()=>popular(true),delay);
        }
    }
    function resume(){
        if(visible()) popular(true);
    }
    document.addEventListener('lexiconready',()=>popular());
    document.addEventListener('lexiconempty',()=>popular());
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('pageshow',event=>{ if(event.persisted) resume(); });
    window.addEventListener('online',resume);
    document.getElementById('tabBtnFirst').addEventListener('click',()=>queueMicrotask(resume));
    popular();
})();
