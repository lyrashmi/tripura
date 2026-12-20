// Only deliberate edits to the lexicon field qualify. Never send input text.
(() => {
    const defaults=EXAMPLES.slice();
    const cacheKey='kosha.popular.364';
    const options={credentials:'omit',referrerPolicy:'no-referrer'};
    const eligible=key=>typeof key==='string' && /^[a-zA-Z]{2,80}$/.test(key) && exactIndex.has(key);
    let timer, pending, last, requested=false;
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
            headers:{'Content-Type':'application/json'},body:JSON.stringify({key})}).catch(()=>{});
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
    async function popular(){
        if(!ready || requested || document.getElementById('tabFirst').classList.contains('hidden')) return;
        requested=true;
        try {
            const saved=JSON.parse(localStorage.getItem(cacheKey));
            if(saved && Date.now()-saved.time<3600000) return display(saved.keys);
        } catch {}
        try {
            const response=await fetch('/api/kosha/popular',options);
            if(!response.ok) return;
            const keys=await response.json();
            if(!Array.isArray(keys)) return;
            display(keys);
            localStorage.setItem(cacheKey,JSON.stringify({keys,time:Date.now()}));
        } catch { /* Curated examples are always available offline. */ }
    }
    document.addEventListener('lexiconready',popular);
    document.getElementById('tabBtnFirst').addEventListener('click',()=>queueMicrotask(popular));
    popular();
})();
