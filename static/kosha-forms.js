'use strict';
(() => {
    const byId = id => document.getElementById(id);
    const input = byId('formsInput'), slp = byId('formsSlp'), status = byId('formsStatus');
    const results = byId('formsResults'), submit = byId('analyseBtn');
    let worker, busy = false, paths, source, firstVisit = true;

    const grammar = {
        na:'nominal', v:'verb', uf:'indeclinable', iic:'compound member', iip:'possible compound member', pv:'preverb · upasarga',
        nom:'nominative · prathamā', acc:'accusative · dvitīyā', ins:'instrumental · tṛtīyā',
        dat:'dative · caturthī', abl:'ablative · pañcamī', gen:'genitive · ṣaṣṭhī',
        loc:'locative · saptamī', voc:'vocative · sambodhana',
        sg:'singular', du:'dual', pl:'plural', mas:'masculine', fem:'feminine', neu:'neuter',
        fst:'first person', snd:'second person', trd:'third person',
        para:'parasmaipada', atma:'ātmanepada', pas:'passive', pass:'passive',
        pr:'present · laṭ', im:'imperfect · laṅ', op:'optative · vidhiliṅ', ip:'imperative · loṭ',
        fut:'future · lṛṭ', fut2:'periphrastic future · luṭ', prf:'perfect · liṭ',
        aor:'aorist · luṅ', inj:'injunctive', ben:'benedictive', cnd:'conditional', subj:'subjunctive',
        ca:'causative', int:'intensive', des:'desiderative', abs:'absolutive', inf:'infinitive',
        prep:'preposition', tasil:'adverb in -tas', ppp:'past passive participle',
        ppa:'past active participle', ppr:'present participle', pprp:'present passive participle',
        ppft:'perfect participle', pfut:'future participle', pfutp:'gerundive',
        gya:'-ya', iya:'-īya', tav:'-tavya'
    };
    function describe(reading) {
        return reading.features.map(tag => grammar[tag] ||
            (/^(class|type)\d+$/.test(tag) ? tag.replace(/(\d+)/,' $1') : ''))
            .filter(Boolean).join(' · ');
    }
    function add(parent, tag, text, style) {
        const node = document.createElement(tag);
        if (style) node.className = 'forms-'+style;
        if (text) node.textContent = text;
        parent.append(node);
        return node;
    }
    function link(parent, key, label) {
        const a = add(parent,'a',label);
        const exact = !ready || exactIndex.has(key);
        a.href = searchUrl(location.href.split('#')[0],exact ? key : slpToIast(key),exact,exact);
        a.target = '_blank';
        a.rel = 'noopener';
    }

    // Only the locally bundled dictionary supplies markup. Heritage homonym
    // numbers are independent of MW, so excerpts are labelled as possibilities.
    const excerpts = new Map();
    async function gloss(parent,key,root) {
        if (!ready || !exactIndex.has(key)) return;
        const slot = add(parent,'p','','sense');
        slot.hidden=true;
        const id = key+'|'+root;
        if (!excerpts.has(id)) {
            const senses = new Set();
            for (const markup of await requestGloss(key)) {
                const body = document.createElement('div');
                body.innerHTML = repairBody(markup);
                convertBody(body);
                for (const ab of body.querySelectorAll('.ab[n]')) {
                    if (ab.textContent.includes('˚')) ab.textContent = ab.getAttribute('n');
                }
                body.querySelectorAll('.ls,.lex,.hom,.info').forEach(node=>node.remove());
                const first = body.firstElementChild;
                if (first?.matches('.s') && body.textContent.trimStart().startsWith(first.textContent))
                    first.remove();
                let text = body.textContent.replace(/\u2014/g,'-');
                for (let j=0;j<4;j++) text = text.replace(/\([^()]*\)|\[[^\[\]]*\]/g,' ');
                text = text.replace(/\s+/g,' ').trim().replace(/^and /,'');
                if (root) text = text.match(/\bto [a-z].*/)?.[0] || '';
                text = text.split(/;|,\s*(?:&|,|$)/)[0].trim().replace(/[,\s]+$/,'');
                if (!/[a-z]{3}/i.test(text) || /^(See |cf\.|cl\.|&)/.test(text)) continue;
                senses.add(text.length>100 ? text.slice(0,100).replace(/\s+\S*$/,'')+'…' : text);
                if (senses.size===(root ? 1 : 2)) break;
            }
            excerpts.set(id,[...senses].join(' · '));
        }
        if (excerpts.get(id)) {
            slot.textContent='MW · '+excerpts.get(id);
            slot.hidden=false;
        } else slot.remove();
    }
    const display = part => slpToIast(part.kind==='word' ? part.form.replace(/[sr]$/,'H') : part.form);
    const both = text => text+'  '+iastToDevanagari(text);
    function readingRow(parent,reading) {
        const [key,number] = reading.stem.split('#');
        const root = ['v','vu'].includes(reading.kind);
        const label = (root ? '√' : '')+both(slpToIast(key))+(number ? ' ('+number+')' : '');
        link(add(parent,'p','','lemma'),key,label);
        const description = describe(reading);
        add(parent,'p',reading.pronoun ? description.replace(/^nominal/,'pronoun') : description,'grammar');
        for (const tag of reading.features) {
            const href = koshaLessons.route(tag,key);
            if (!href) continue;
            const a = add(parent,'a',grammar[tag] || tag.replace('class','Class '),'lesson');
            a.href = href;
        }
        gloss(parent,key,root);
    }
    function split(path) {
        return path.map((p,i)=>(i ? (path[i-1].kind==='word' ? ' · ' : ' + ') : '')+
            (p.kind==='unknown' ? source.slice(p.start,p.end) : display(p))).join('');
    }
    function lazy(parent,title,style,render) {
        const box = add(parent,'details','',style);
        add(box,'summary',title);
        box.addEventListener('toggle',()=>render(add(box,'div')),{once:true});
    }
    function showPath(parent,path) {
        let inCompound = false;
        for (const [i,part] of path.entries()) {
            const block = add(parent,'article','','reading');
            if (part.kind==='unknown') {
                add(block,'strong',source.slice(part.start,part.end)).setAttribute('data-heading','');
                add(block,'p','No analysis found. Check the spelling or try inserting spaces.','note');
                link(block,part.form,'Search the dictionary');
                continue;
            }
            if (!inCompound && part.kind!=='word') {
                const last = path.slice(i+1).find(p=>p.kind==='word');
                const original = source.slice(part.start,last.end);
                const whole = hasDevanagari(original) ? iastToSlp(devanagariToIAST(original)) :
                    slp.checked ? original : iastToSlp(original.toLowerCase());
                const key = [whole,whole.replace(/[sH]$/,'')].find(k=>exactIndex.has(k));
                if (key) {
                    link(block,key,'Whole word · '+slpToIast(key));
                    gloss(block,key,false);
                }
            }
            inCompound = part.kind!=='word';
            add(block,'strong',both(display(part))).setAttribute('data-heading','');
            if (part.rule) {
                const {left,right,a,b} = part.rule;
                add(block,'p','Sandhi · '+slpToIast(left.replace(/[sr]$/,'H'))+' + '+slpToIast(right)+' → '+slpToIast(a)+(b ? ' '+slpToIast(b) : ''),'note');
            }
            readingRow(block,part.readings[0]);
            const others = part.readings.slice(1);
            if (others.length) lazy(block,others.length+' other reading'+(others.length>1?'s':''),'more',
                container=>others.forEach(r=>readingRow(container,r)));
        }
    }
    function render() {
        results.replaceChildren();
        results.hidden = !paths?.length;
        if (results.hidden) return;
        const heading = add(results,'hgroup');
        add(heading,'p',source,'source');
        add(heading,'h2',split(paths[0]));
        if (!ready && !loadingDictionary) {
            const download = add(results,'button','Load dictionary meanings (91 MiB)');
            download.className = 'chip';
            download.onclick = ()=>{
                download.disabled = true;
                download.textContent = 'Loading dictionary…';
                loadDictionary();
            };
        }
        showPath(results,paths[0]);
        for (const path of paths.slice(1)) lazy(results,'Alternative · '+split(path),'alt',node=>showPath(node,path));
    }
    document.addEventListener('lexiconready',render);
    document.addEventListener('lexiconerror',()=>{
        render();
        if (paths?.length) status.textContent = 'Reconnect to load dictionary meanings. Grammar readings are available below.';
    });

    function stop() {
        worker?.terminate();
        worker = undefined;
        busy = false;
        submit.textContent = 'Analyse';
    }
    function failed() {
        stop();
        status.textContent = 'Connect to download the grammar data, then press Analyse to retry.';
    }
    function prepare() {
        if (worker) return;
        status.textContent = 'Loading Sanskrit forms (11 MiB)…';
        try {
            const current = new Worker('/static/kosha-worker.js?v=3');
            worker = current;
            current.onerror = () => { if (worker===current) failed(); };
            current.onmessage = ({data})=>{
                if (worker!==current) return;
                if (data.type==='error') return failed();
                if (data.type==='ready') {
                    if (!busy) status.textContent = 'Ready for local analysis.';
                    return;
                }
                paths = data.paths;
                busy = false;
                submit.textContent = 'Analyse';
                status.textContent = paths.length ? 'Possible readings, ranked by word boundaries and form matches.' : 'Enter a Sanskrit word.';
                render();
            };
        } catch { failed(); }
    }
    function reset() {
        if (busy) stop();
        paths = null;
        status.textContent = '';
        render();
    }
    byId('formsForm').onsubmit = event=>{
        event.preventDefault();
        if (busy) return reset();
        reset();
        source = input.value.trim();
        if (!source) return;
        if (source.length>4000) {
            status.textContent = 'Please analyse a shorter passage (up to 4,000 characters).';
            return;
        }
        prepare();
        if (!worker) return;
        busy = true;
        submit.textContent = 'Cancel';
        status.textContent = 'Analysing locally…';
        worker.postMessage({text:source,scheme:slp.checked?'slp1':'auto'});
    };
    const copy=byId('formsCopy'), fallback=byId('formsFallback');
    const footer=document.querySelector('footer').lastChild;
    const originalFooter=footer.textContent;
    function refreshLink(){
        fallback.hidden=true;
        copy.disabled=!input.value.trim() || input.value.trim().length>4000;
    }
    copy.onclick=async ()=>{
        const params=new URLSearchParams({q:input.value.trim()});
        if(slp.checked) params.set('scheme','slp1');
        const href=location.origin+location.pathname+'#forms?'+params;
        try {
            await navigator.clipboard.writeText(href);
            showToast('Analysis link copied');
        } catch {
            fallback.value=href;
            fallback.hidden=false;
            fallback.select();
        }
    };
    input.oninput = slp.onchange = ()=>{reset();refreshLink();};
    byId('formsClear').onclick = ()=>{ reset(); input.value=''; refreshLink(); input.focus(); };
    byId('formsExamples').onclick = event=>{
        if (!event.target.matches('button')) return;
        reset();
        input.value = event.target.textContent;
        slp.checked = event.target.dataset.scheme==='slp1';
        refreshLink();
        byId('formsForm').requestSubmit();
    };
    const tab = byId('formsTab'), pane = byId('formsPane');
    for (const id of ['tabBtnFirst','tabBtnSecond']) byId(id).addEventListener('click',()=>{
        footer.textContent=originalFooter;
        tab.classList.remove('active');
        pane.classList.add('hidden');
        if (formsHash()) history.replaceState(null,'',location.pathname+location.search);
    });
    tab.onclick = ()=>{
        footer.textContent=originalFooter.replace('tripura.io','Computed locally, nothing leaves your browser');
        for (const name of ['First','Second']) {
            byId('tabBtn'+name).classList.remove('active');
            byId('tab'+name).classList.add('hidden');
        }
        tab.classList.add('active');
        pane.classList.remove('hidden');
        if (firstVisit) {
            input.value = searchInput.value;
            slp.checked = schemeBox.checked;
            firstVisit = false;
        }
        refreshLink();
        input.focus();
        prepare();
    };
    function formsHash() {
        return location.hash==='#forms' || location.hash.startsWith('#forms?');
    }
    function openForms() {
        if (!formsHash()) return;
        tab.click();
        const params=new URLSearchParams(location.hash.slice(7));
        const text=params.get('q');
        if (text) {
            reset();
            input.value = text;
            slp.checked = params.get('scheme')==='slp1';
            refreshLink();
            byId('formsForm').requestSubmit();
        }
    }
    window.addEventListener('hashchange',openForms);
    openForms();
})();
