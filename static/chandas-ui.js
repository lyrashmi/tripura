(() => {
    const $=id=>document.getElementById(id);
    const verse=$('verse'), scan=$('scan'), note=$('explain');
    const symbol=w=>({G:'–',L:'⏑',x:'×'})[w];
    const pattern=p=>Array.from(p,symbol).join(' ');
    function add(parent,tag,text,cls=''){
        const el=document.createElement(tag);
        el.className=cls;
        el.textContent=text;
        parent.append(el);
        return el;
    }
    function button(parent,text,action){
        const el=add(parent,'button',text);
        el.onclick=action;
        return el;
    }
    function heading(parent,m){
        add(parent,'div',m.dev,'ch-dev').lang='sa';
        add(parent,'h2',m.name);
    }
    let returnY=0,returnFocus;
    $('tabBtnSecond').addEventListener('click',()=>{
        if(!$('tabFirst').classList.contains('hidden')){
            returnY=window.scrollY;
            returnFocus=document.activeElement;
        }
    });
    $('tabBtnFirst').addEventListener('click',()=>{
        if($('tabSecond').classList.contains('hidden')) return;
        requestAnimationFrame(()=>{
            returnFocus?.focus({preventScroll:true});
            window.scrollTo({top:returnY,behavior:'instant'});
        });
    });
    function load(m){
        returnY=0;
        returnFocus=verse;
        $('tabBtnFirst').click();
        verse.value=m.example;
        $('compare').value='';
        render();
    }
    let timer,summary;
    function render(){
        clearTimeout(timer);
        const results=analyseStanzas(verse.value,$('compare').value,$('includeSpeakers').checked);
        $('speakerOption').hidden=!results.some(r=>r.speaker);
        const count=results.reduce((n,r)=>n+r.count,0);
        scan.replaceChildren();
        note.replaceChildren();
        $('copy').disabled=!results.some(r=>r.scans?.length);
        $('count').textContent=count?quantity(count,'syllable')+(results.length>1?' · '+quantity(results.length,'stanza'):''):'Up to 20 stanzas';
        if(!results.length){
            add(scan,'p','Explore a verse above to see its rhythm, syllable by syllable.');
            note.textContent='Use a line break or । between pādas or half-verses. Separate stanzas with a blank line or ॥.';
            return;
        }
        const output=[];
        results.forEach((result,n)=>{
            const box=add(scan,'section','','stanza');
            if(results.length>1){
                const title='Stanza '+(n+1);
                add(box,'h3',title);
                output.push(title);
            }
            if(result.text) output.push(result.text.trim());
            const {m,scans,error,warning}=result;
            if(result.speaker&&!$('includeSpeakers').checked){
                const notice='Skipped speaker heading · '+result.speaker;
                add(box,'small',notice,'ch-notice');
                output.push(notice);
            }
            if(error){
                add(box,'p',error,'warning');
                output.push(error);
            }
            if(!scans?.length) return;
            const status=scanSummary(result,!!$('compare').value);
            if(m) heading(box,m);
            add(box,'p',status);
            output.push((m?m.name+' · ':'')+status);
            if(warning){add(box,'p',warning,'warning');output.push(warning);}
            if(m) button(box,'View in metre library',()=>{
                reference(m);
                $('tabBtnSecond').click();
                requestAnimationFrame(()=>{
                    const title=$('reference').querySelector('h2');
                    title.tabIndex=-1;
                    title.focus({preventScroll:true});
                });
            });
            add(box,'small','Select a syllable to see why it is light or heavy.','ch-notice');
            const display=$('script').value==='auto'?(/[\u0900-\u0963]/.test(result.text)?'Devanāgarī':'IAST'):$('script').value;
            scans.forEach((s,i)=>renderPada(box,s,i,display,output));
        });
        summary=output.join('\n');
    }
    function renderPada(box,scanRow,i,display,output){
        const {row,label,pattern:expected,cost,metric}=scanRow;
        const cells=scanRow.cells||row.map((_,index)=>({index}));
        const natural=scanRow.natural??row.reduce((n,s)=>n+(s.weight==='G'?2:1),0);
        const duration=metric>natural?quantity(natural,'mātrā')+' · '+metric+' with the final syllable counted as heavy':quantity(natural,'mātrā');
        const title=[(expected?'Pāda ':'Line ')+(i+1),label==='Even'?'':label,quantity(row.length,'syllable'),duration].filter(Boolean).join(' · ');
        add(box,'div',title,'ch-caption');
        output.push(title,row.map(s=>s.text).join(' '));
        const actual=cells.map(c=>c.index===undefined?'·':symbol(row[c.index].weight));
        const targets=cells.map(c=>c.pos===undefined?'·':symbol(expected?.[c.pos]));
        if(cost){
            add(box,'small','The expected rhythm appears above each syllable. Dots mark gaps.','warning');
            output.push('Expected  '+targets.join(' '));
        }
        output.push('Actual    '+actual.join(' '));
        const line=add(box,'div','','beats');
        const detail=add(box,'div','','beat-detail');
        detail.setAttribute('aria-live','polite');
        const notices=[];
        cells.forEach(({index,pos,kind,adjusted,pause},k)=>{
            if(kind==='missing'){
                const msg='Possible missing syllable at position '+(pos+1);
                notices.push(msg);
                const gap=add(line,'span','','missing');
                gap.title=msg;
                gap.setAttribute('aria-label',msg);
                add(gap,'span',targets[k]);
                add(gap,'span','?');
                add(gap,'b','·');
                return;
            }
            const s=row[index],dev=s.om?'ॐ':iastToDevanagari(s.text);
            const heavy=s.weight==='G',wrong=kind==='wrong'||kind==='extra';
            const info=heavy?'Guru · 2 mātrās':'Laghu · 1 mātrā';
            let verdict='';
            if(kind==='extra') verdict='Possible extra syllable.';
            else if(wrong) verdict='Expected '+(expected[pos]==='G'?'guru':'laghu')+' here.';
            else if(adjusted) verdict='This light syllable counts as heavy at the end of the pāda.';
            else if(expected) verdict=expected[pos]==='x'?'The metre allows either weight here.':'Fits this position.';
            if(adjusted||wrong) notices.push('Syllable '+(index+1)+' ('+s.text+') · '+verdict);
            if(pause) notices.push('Pause after syllable '+(pos+1)+' · '+({
                visible:'between words',annotated:'within a compound',
                unconfirmed:'check here for a pause within a joined word'
            })[pause]);
            const text='Pāda '+(i+1)+' · Syllable '+(index+1)+' · '+s.text+' / '+dev+' · '+info;
            const b=button(line,'',()=>{
                scan.querySelector('.selected')?.classList.remove('selected');
                scan.querySelectorAll('.beat-detail').forEach(el=>el.replaceChildren());
                b.classList.add('selected');
                // Highlight only the inline excerpt. Selecting the textarea can scroll mobile browsers back to it.
                add(detail,'strong',text);
                add(detail,'div',s.reason+'. '+verdict);
                const source=add(detail,'div','','source-line');
                const before=Math.max(row[0].start,s.start-36);
                const after=Math.min(row.at(-1).end,s.end+36);
                source.append(verse.value.slice(before,s.start));
                add(source,'mark',verse.value.slice(s.start,s.end));
                source.append(verse.value.slice(s.end,after));
            });
            b.className=(heavy?'heavy':'light')+(wrong?' mismatch':'')+(pause?' yati':'');
            b.setAttribute('aria-label',text+'. '+s.reason+'. '+verdict);
            if(cost) add(b,'span',targets[k],'target');
            if(display!=='IAST') add(b,'span',dev,'akshara').lang='sa';
            if(display!=='Devanāgarī') add(b,'span',s.text);
            add(b,'b',actual[k]+(wrong?' ⚠':adjusted?' *':''));
        });
        for(const msg of notices){
            add(box,'small',msg,'ch-notice');
            output.push(msg);
        }
        if($('showGanas').checked){
            const weights=row.map(s=>s.weight).join('');
            const groups=weights.match(/.{1,3}/g).map(group=>
                Object.keys(ganas).find(g=>ganas[g]===group)||pattern(group));
            const cadence=slokaCadence(scanRow);
            if(cadence){
                const msg='Śloka pattern at positions 5–7 · '+cadence+' '+pattern(ganas[cadence]);
                add(box,'small',msg,'ch-notice');
                output.push(msg);
            }
            const explanation='Gaṇas from the start · '+groups.join(' · ');
            add(box,'small',explanation,'ch-notice');
            output.push(explanation);
        }
    }
    verse.oninput=()=>{clearTimeout(timer);$('copy').disabled=true;timer=setTimeout(render,180);};
    $('includeSpeakers').onchange=$('showGanas').onchange=$('compare').onchange=$('script').onchange=render;
    $('clear').onclick=()=>{verse.value='';render();verse.focus();};
    $('paste').onclick=async()=>{
        try { verse.value=(await navigator.clipboard.readText()).trim();render(); }
        catch { verse.focus();note.textContent='Paste directly into the verse field.'; }
    };
    $('copy').onclick=async()=>{
        try { await navigator.clipboard.writeText(summary);note.textContent='Analysis copied.'; }
        catch { window.prompt('Copy the analysis',summary); }
    };

    const names=Object.keys(ganas);
    function selectGroup(name){
        const start=names.indexOf(name);
        [...$('memory').children].forEach((el,i)=>el.classList.toggle('selected',i>=start&&i<start+3));
        document.querySelectorAll('[data-gana]').forEach(el=>{
            const selected=el.dataset.gana===name;
            el.classList.toggle('selected',selected);
            el.setAttribute('aria-pressed',selected);
        });
        const hits=$('reference').querySelectorAll('[data-gana].selected').length;
        const metre=$('mobileMetre').value;
        const message=hits?hits+' occurrence'+(hits===1?'':'s')+' in '+metre:
            metre==='Anuṣṭubh'?'This group is outside the listed cadences at positions 5–7.':
            'This group does not occur in the pattern for '+metre+'.';
        $('groupNote').textContent=name+' · '+pattern(ganas[name])+' · '+message;
    }
    function drawPattern(parent,keys,pauses){
        const strip=add(parent,'div','','metre-strip');
        let position=0;
        for(const key of keys){
            const group=ganas[key];
            const tile=group?button(strip,'',()=>{
                $('mnemonic').open=true;
                selectGroup(key);
                $('memory').scrollIntoView({block:'nearest'});
            }):add(strip,'span','','single-weight');
            if(group){
                tile.dataset.gana=key;
                tile.setAttribute('aria-label',key+' · '+[...group].map(w=>w==='G'?'guru':'laghu').join(', '));
            }
            const symbols=add(tile,'span','','weight-row');
            for(const weight of group||key){
                const beat=add(symbols,'span',symbol(weight));
                if(pauses.includes(++position)) beat.className='pause-after';
            }
            if(group) add(tile,'span',key,'group-name');
            else if(key!=='x') add(tile,'span',key==='G'?'guru':'laghu','group-name');
        }
    }
    function drawLibraryRows(box,m){
        const rows=libraryRows(m);
        for(const row of rows.filter(r=>!r.variation)){
            if(row.label) add(box,'h3',row.label);
            drawPattern(box,row.keys,m.pauses);
        }
        if(!m.groups){
            add(box,'small','× marks a variable position. Syllables 2 and 3 cannot both be light. Even pādas also exclude – ⏑ – at positions 2–4 and count the last syllable as heavy.');
            add(box,'h3','Vipulā · Odd pādas');
            add(box,'small','Each button shows syllables 5–7. Below it you can see which patterns are allowed at syllables 2–4.');
            const variations=add(box,'div','','variations');
            for(const row of rows.filter(r=>r.variation)){
                const item=add(variations,'div','');
                add(item,'span',row.label);
                drawPattern(item,[row.keys[4]],[]);
                add(item,'small','2–4 · '+row.openings.map(pattern).join(' or '));
            }
        }
        if(m.pauses.length) add(box,'p','│ Yati · Pause after syllable '+m.pauses.join(' and '));
    }
    function reference(m){
        const box=$('reference');
        box.replaceChildren();
        $('mobileMetre').value=m.name;
        for(const el of $('catalogue').children) el.setAttribute('aria-pressed',el.textContent===m.name);
        heading(box,m);
        const kind=!m.groups?'Śloka':m.patterns.length>1?'Two patterns':'Same pattern in each pāda';
        add(box,'p',kind+' · '+m.size+' syllables per pāda');
        add(box,'p',m.description);
        drawLibraryRows(box,m);
        add(box,'blockquote',m.example);
        add(box,'p',m.source,'ch-caption');
        button(box,'Analyse example',()=>load(m));
        selectGroup(box.querySelector('[data-gana]').dataset.gana);
    }
    for(const s of ['य','मा','ता','रा','ज','भा','न','स','ल','गा']) add($('memory'),'span',s);
    for(const name of names) button($('groups'),name+' · '+pattern(ganas[name]),()=>selectGroup(name)).dataset.gana=name;
    for(const m of metres){
        $('compare').add(new Option(m.name,m.name));
        $('mobileMetre').add(new Option(m.name,m.name));
        button($('catalogue'),m.name,()=>reference(m));
        if([8,14,15].includes(m.size)) button($('examples'),m.name,()=>load(m));
    }
    $('mobileMetre').onchange=e=>reference(metres.find(m=>m.name===e.target.value));
    const lessons=[
        ['Long vowel','vā · वा · The long ā makes this syllable heavy (–).'],
        ['Consonant group','śak·ti · शक्ति · The short a comes before two consonants, k and t. This makes the first syllable heavy (–).'],
        ['Anusvāra','saṃ · सं · The dot above the letter marks anusvāra. It makes the syllable heavy (–).'],
        ['Visarga','kaḥ · कः · The two dots mark visarga. It makes the syllable heavy (–).'],
        ['Final syllable','ya · य · This syllable is light (⏑). At the end of a pāda it can fill a heavy position (–).']
    ];
    for(const [label,explanation] of lessons){
        const b=button($('lessons'),label,()=>{
            for(const item of $('lessons').children) item.setAttribute('aria-pressed',item===b);
            $('lesson').textContent=explanation;
        });
    }
    $('lessons').firstElementChild.click();
    reference(metres[0]);
    render();
})();
