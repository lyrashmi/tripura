// Shared by every page with the Tripura footer. Only the small, prefiltered
// Latin headword list is needed here. Dictionary and morphology stay in Koṣa.
const SanskritLookup = (() => {
    const tokens = /[\p{L}\p{M}\u200c\u200d]+(?:['’][\p{L}\p{M}]+)*/gu;
    const dev = /[ॐ\u0904-\u0939\u0958-\u0961]/;
    const latin = /^[aāiīuūṛṝḷḹḻekgṅcjñṭḍṇtdnpbmyrlvśṣshōoṃṁḥ'’\u0300\u0301\u030d\u0310\u0325\u0331]+$/u;
    const distinctive = /[āīūṛṝḷḹḻṅñṭḍṇśṣṃṁḥ\u030d\u0310\u0325\u0331]/u;

    // Separate pitch from letters such as ś and ḻ before dictionary lookup.
    function plain(text) {
        return text.toLowerCase().normalize('NFD').replace(/s\u0301/g,'ś').replace(/l\u0331/g,'ḻ')
            .replace(/[\u0300\u0301\u030d\u0331॒॑]/gu,'').normalize('NFC').replace(/ṁ/g,'ṃ').replace(/’/g,"'");
    }
    function ranges(text,known,words) {
        const matches = [];
        for (const {0:raw,index} of text.matchAll(tokens)) {
            if (raw.length>128) continue;
            const word = raw.replace(/['’]s$/i,'');
            const key = plain(word);
            const sanskrit = dev.test(key) || (latin.test(key) &&
                (known || distinctive.test(key) || words.has(key) || /[\u030d\u0331]/u.test(raw)));
            if (sanskrit) matches.push([index,index+word.length]);
        }
        return matches;
    }
    function describe(raw) {
        const text = raw.normalize('NFC');
        const devanagari = dev.test(text);
        const marks = text.toLowerCase().normalize('NFD').replace(/s\u0301/g,'ś').replace(/l\u0331/g,'ḻ');
        const mode = /[ळḻ॒॑\u030d\u0331]/u.test(marks) ? 'orthographic' :
            /[\u0300\u0301]/u.test(marks) ? 'scholarly' : 'standard';
        const direction = devanagari ? 'devToIast' : 'iastToDev';
        const input = devanagari ? text : text.replace(/’/g,"'").replace(/ṁ/g,'ṃ');
        const converted = input==='ॐ' ? 'oṃ' : transliterateVedic(input,{direction,mode}).text;
        const lipi = new URLSearchParams({q:input==='ॐ' ? 'ओं' : input});
        if (mode!=='standard') lipi.set('mode',mode);
        return {
            dev:devanagari ? text : converted,
            iast:(devanagari ? converted : input).normalize('NFC'),
            dictionary:'/kosha?'+new URLSearchParams({q:input==='ॐ' ? 'om' : plain(input)}),
            lipi:'/lipi?'+lipi,
            grammar:'/kosha#forms?'+new URLSearchParams({q:input==='ॐ' ? 'om' : input})
        };
    }
    return {ranges,describe};
})();

if (typeof document!=='undefined') (() => {
    const body = document.body;
    const version = new URL(document.currentScript.src).search;
    const skip = [
        'script','style','noscript','template','svg','math','nav','a','button','label','input','select',
        'textarea','summary','code','pre','[contenteditable]','[role="button"]','[role="tooltip"]',
        '[data-meaning]','[data-no-lookup]','.ref-grid','.fold-head','.direction-bar','.toast','footer','.editor-header',
        '.entry-body .ab','.entry-body .ls','.entry-body .lex','.entry-body .lang',
        ...(body.querySelector('.brand-wrap') ? [
            'h1','h2','h3','h4','[data-heading]','.subtitle','.sec-title','.subhead',
            '.tool-card','.sutra-stats','#sutra-list','#sutra-gloss','.sky-stat','.sky-controls',
            '.row .k','.ch-legend','.ch-caption','.weight-row','.beats','.pc-tag','.char-count','.forms-status','[role="status"]'
        ] : []),
        '#mwTip','#lookupPopup','.lookup-term'
    ].join(',');
    const context = 'article[id^="term-"] h1,[lang="sa"],[lang^="sa-"],.entry-body .s,.hw,.forms-source,.forms-reading strong,#formsResults h2';
    const popup = document.createElement('div');
    popup.id = 'lookupPopup';
    popup.hidden = true;
    popup.setAttribute('role','group');
    popup.setAttribute('aria-label','Sanskrit lookup');
    popup.innerHTML = `
        <div class="lookup-heading"><span lang="sa"></span><span lang="sa-Latn"></span></div>
        <a target="_blank" rel="noopener">Look up in Koṣa</a>
        <a target="_blank" rel="noopener">Open in Lipi</a>
        <a target="_blank" rel="noopener">Analyse grammar</a>
        <button type="button" aria-live="polite">Copy IAST</button>`;
    body.append(popup);
    const [dev,roman] = popup.querySelectorAll('span');
    const [dictionary,lipi,grammar] = popup.querySelectorAll('a');
    const copy = popup.querySelector('button');
    let active, timer;
    function close() {
        clearTimeout(timer);
        active?.setAttribute('aria-expanded','false');
        active = null;
        popup.hidden = true;
    }
    function show(term) {
        clearTimeout(timer);
        if (active===term) return;
        close();
        const word = SanskritLookup.describe(term.textContent);
        active = term;
        active.setAttribute('aria-expanded','true');
        dev.textContent = word.dev;
        roman.textContent = word.iast;
        dictionary.href = word.dictionary;
        lipi.href = word.lipi;
        grammar.href = word.grammar;
        copy.textContent = 'Copy IAST';
        popup.hidden = false;
        const rect = term.getBoundingClientRect();
        const x = rect.left+(rect.width-popup.offsetWidth)/2;
        const y = rect.top-popup.offsetHeight-6;
        const top = document.querySelector('header.tripura')?.getBoundingClientRect().bottom || 0;
        popup.style.left = Math.max(12,Math.min(x,innerWidth-popup.offsetWidth-12))+'px';
        popup.style.top = Math.max(8,Math.min(y>=top+8 ? y : rect.bottom+6,innerHeight-popup.offsetHeight-8))+'px';
    }
    copy.onclick = async () => {
        const term = active;
        try {
            await navigator.clipboard.writeText(roman.textContent);
            if (active===term) copy.textContent = 'Copied';
        } catch {
            if (active!==term) return;
            const range = document.createRange();
            range.selectNodeContents(roman);
            const selection = getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            copy.textContent = 'Select Copy in your browser';
        }
    };
    document.addEventListener('pointerover',event=>{
        if (event.pointerType!=='mouse') return;
        const term = event.target.closest('.lookup-term');
        if (term) show(term);
        else if (popup.contains(event.target)) clearTimeout(timer);
        else if (event.target.closest('[data-meaning]')) close();
    });
    document.addEventListener('pointerout',event=>{
        if (event.pointerType!=='mouse' || !active) return;
        if (active.contains(event.target) || popup.contains(event.target)) {
            clearTimeout(timer);
            timer = setTimeout(()=>{ if (!popup.contains(document.activeElement)) close(); },220);
        }
    });
    document.addEventListener('pointerdown',event=>{
        if (active && !active.contains(event.target) && !popup.contains(event.target)) close();
    });
    for (const type of ['focusin','click']) document.addEventListener(type,event=>{
        const term = event.target.closest('.lookup-term');
        if (term) show(term);
        else if (!popup.contains(event.target)) close();
    });
    document.addEventListener('focusout',event=>{
        if (active && (popup.contains(event.target) || event.target===active) &&
            !popup.contains(event.relatedTarget) && event.relatedTarget!==active &&
            event.relatedTarget) close();
    });
    document.addEventListener('keydown',event=>{
        const term = event.target.closest('.lookup-term');
        if (term && (event.key==='Enter' || event.key===' ' || (active===term && event.key==='Tab' && !event.shiftKey))) {
            event.preventDefault();
            show(term);
            dictionary.focus({preventScroll:true});
        } else if (active && (event.key==='Escape' || (event.target===dictionary && event.shiftKey && event.key==='Tab'))) {
            event.preventDefault();
            if (popup.contains(document.activeElement)) active.focus({preventScroll:true});
            close();
        }
    });
    window.addEventListener('resize',close);
    window.addEventListener('scroll',event=>{ if (!popup.contains(event.target)) close(); },true);

    // Snapshot only the public template, before tool scripts populate results.
    // Dynamic text (including user input) never enters persistent storage.
    function walk(root,visit) {
        if (root.nodeType===Node.TEXT_NODE) return visit(root);
        const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
        let node;
        while ((node=walker.nextNode())) visit(node);
    }
    const original = new WeakMap();
    walk(body,node=>{
        if (node.data.trim() && !node.parentElement.closest(skip)) original.set(node,node.data);
    });
    // Keep only the most recent generated page across the large /word/ tree.
    // The cache already uses exact text and language context as keys.
    const cacheKey = 'tripura.lookup:'+(location.pathname.startsWith('/word/') ? '/word/' : location.pathname);
    function readCache() {
        try {
            const saved = JSON.parse(localStorage.getItem(cacheKey));
            if (saved?.version===version && Array.isArray(saved.entries)) {
                return new Map(saved.entries.filter(([,spans])=>Array.isArray(spans) &&
                    spans.every(pair=>Array.isArray(pair) && pair.length===2 && pair.every(Number.isInteger))));
            }
        } catch { /* Storage may be disabled. */ }
        return new Map();
    }
    function start(words,canCache) {
        const cache = readCache(), current = new Map(), seen = new WeakSet();
        function scan(node) {
            const parent = node.parentElement;
            if (!parent || seen.has(node) || !node.data.trim() || parent.closest(skip)) return;
            seen.add(node);
            const text = node.data;
            const known = !!parent.closest(context);
            const key = original.get(node)===text ? Number(known)+text : null;
            const matches = (key && cache.get(key)) ?? SanskritLookup.ranges(text,known,words);
            if (key) current.set(key,matches);
            if (!matches.length) return;
            const fragment = document.createDocumentFragment();
            let offset = 0;
            for (const [start,end] of matches) {
                if (start>offset) fragment.append(text.slice(offset,start));
                const term = document.createElement('span');
                term.className = 'lookup-term';
                term.tabIndex = 0;
                term.setAttribute('role','button');
                term.setAttribute('aria-controls',popup.id);
                term.setAttribute('aria-expanded','false');
                term.textContent = text.slice(start,end);
                fragment.append(term);
                offset = end;
            }
            if (offset<text.length) fragment.append(text.slice(offset));
            node.replaceWith(fragment);
        }
        function annotate(root) {
            if (!root.isConnected || popup.contains(root)) return;
            const nodes = [];
            walk(root,node=>nodes.push(node));
            nodes.forEach(scan);
        }
        annotate(body);
        if (canCache) {
            try { localStorage.setItem(cacheKey,JSON.stringify({version,entries:[...current]})); }
            catch { /* Browsing without storage still works. */ }
        }
        const observer = new MutationObserver(records=>{
            // Never observe our own wrappers. Only visit added or edited subtrees.
            observer.disconnect();
            try {
                const roots = new Set();
                for (const record of records) {
                    const target = record.target;
                    if (popup.contains(target)) continue;
                    const term = (target.parentElement?.closest('.lookup-term')) ||
                        (target.nodeType===1 && target.matches('.lookup-term') ? target : null);
                    if (term) {
                        const text = document.createTextNode(term.textContent);
                        term.replaceWith(text);
                        roots.add(text);
                    } else if (record.type==='characterData') {
                        seen.delete(target);
                        roots.add(target);
                    } else for (const node of record.addedNodes) roots.add(node);
                }
                for (const root of roots) annotate(root);
                if (active && !active.isConnected) close();
            } finally { observe(); }
        });
        function observe() {
            observer.observe(body,{childList:true,subtree:true,characterData:true});
        }
        observe();
    }
    fetch('/static/lookup-words.txt'+version).then(response=>{
        if (!response.ok) throw Error('Vocabulary unavailable');
        return response.text();
    }).then(text=>start(new Set(text.trim().split('\n')),true),()=>start(new Set(),false));
})();
