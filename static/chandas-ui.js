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
    function heading(parent,m,withOrnament=false){
        const group=add(parent,'hgroup','');
        group.setAttribute("data-no-lookup","");
        add(group,'p',m.dev,'ch-dev').lang='sa';
        add(group,'h2',m.name);
        if(withOrnament){
            const ornament=add(parent,'div','','ornament');
            ornament.setAttribute('aria-hidden','true');
            for(const cls of ['rule','gem','rule']) add(ornament,'span','',cls);
        }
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
    let example=null;
    function exampleVerse(m){
        return ['Vasantatilakā','Mālinī'].includes(m.name) ? iastToDevanagari(m.example) : m.example;
    }
    function load(m){
        example=m;
        returnY=0;
        returnFocus=verse;
        $('tabBtnFirst').click();
        verse.value=exampleVerse(m);
        $('compare').value='';
        render();
    }
    let timer,summary,lastScan;
    function render(){
        clearTimeout(timer);
        verse.classList.toggle('newar-nukta',verse.value.includes('𑑆'));
        const input=verse.value, metre=$('compare').value, speakers=$('includeSpeakers').checked;
        if(!lastScan || lastScan.input!==input || lastScan.metre!==metre || lastScan.speakers!==speakers){
            lastScan={input,metre,speakers,results:analyseStanzas(input,metre,speakers)};
        }
        const {results}=lastScan;
        $('speakerOption').hidden=!results.some(r=>r.speaker);
        const count=results.reduce((n,r)=>n+r.count,0);
        scan.replaceChildren();
        note.replaceChildren();
        $('copy').disabled=!results.some(r=>r.scans?.length);
        $('count').textContent=count?quantity(count,'syllable')+(results.length>1?' · '+quantity(results.length,'stanza'):''):'Up to 20 stanzas';
        $('analysis').hidden=!results.length;
        if(!results.length) return;
        const detailed=$('detailed').checked;
        const legend=$('legend');
        legend.replaceChildren();
        const keys=scanLegend(results,detailed);
        for(const [key,name] of Object.entries({L:'Laghu · light',G:'Guru · heavy',x:'Either weight','│':'Pause','*':'Counts as heavy','?':'Possibly missing','⚠':'Check syllable','·':'Gap'})){
            if(keys.has(key)) add(legend,'span',(symbol(key)||key)+' '+name,key==='L'?'light':key==='G'?'heavy':'');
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
            const status=scanSummary(detailed?result:{...result,alternatives:[]},!!$('compare').value);
            const guide=metreGuide(result,m===example);
            if(m) heading(box,m,true);
            if(guide){
                add(box,'p',guide,'metre-guide');
                output.push(guide);
            }
            add(box,'p',status,'ch-caption');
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
            if(!n) add(box,'small','Select a syllable to see why it is light or heavy.','ch-notice');
            const display=$('script').value;
            scans.forEach((s,i)=>renderPada(box,s,i,display,output));
        });
        summary=output.join('\n');
    }
    function spellings(s,display){
        if(display==='auto'){
            const source=verse.value.slice(s.start,s.end);
            display=/\p{Script=Newa}/u.test(source)?'Newar':
                /\p{Script=Sharada}/u.test(source)?'Śāradā':
                /[अ-ॐ]/u.test(source)?'Devanāgarī':'IAST';
        }
        const dev=s.om?'ॐ':iastToDevanagari(s.text);
        if(display==='Parallel') return [dev,s.text];
        if(display==='IAST') return [s.text];
        return [Lipi.encode(dev,display==='Newar'?'newar':display==='Śāradā'?'sharada':'dev')];
    }
    function renderPada(box,scanRow,i,display,output){
        const {row,label,pattern:expected,cost,metric}=scanRow;
        const cells=scanRow.cells||row.map((_,index)=>({index}));
        const natural=scanRow.natural??row.reduce((n,s)=>n+(s.weight==='G'?2:1),0);
        const duration=metric>natural?quantity(natural,'mātrā')+' · '+metric+' with the final syllable counted as heavy':quantity(natural,'mātrā');
        const location=(expected?'Pāda ':'Line ')+(i+1);
        const detailed=$('detailed').checked;
        const title=[location,detailed&&label!=='Even'?label:'',quantity(row.length,'syllable'),detailed?duration:''].filter(Boolean).join(' · ');
        add(box,'div',title,'ch-caption');
        const forms=row.map(s=>spellings(s,display));
        output.push(title);
        forms[0].forEach((_,n)=>output.push(forms.map(pair=>pair[n]).join(' ')));
        const actual=cells.map(c=>c.index===undefined?'·':symbol(row[c.index].weight));
        const targets=cells.map(c=>c.pos===undefined?'·':symbol(expected?.[c.pos]));
        if(cost&&detailed){
            add(box,'small','The expected rhythm appears above each syllable. Dots mark gaps.','warning');
            output.push('Expected  '+targets.join(' '));
        }
        output.push((cost&&detailed?'Actual    ':'')+actual.join(' '));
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
                if(detailed) add(gap,'span',targets[k]);
                add(gap,'span','?');
                if(detailed) add(gap,'b','·');
                return;
            }
            const s=row[index],shown=forms[index].join(' · ');
            const heavy=s.weight==='G',wrong=kind==='wrong'||kind==='extra';
            const info=heavy?'Guru · Heavy · 2 mātrās':'Laghu · Light · 1 mātrā';
            let verdict='';
            if(kind==='extra') verdict='Possible extra syllable.';
            else if(wrong) verdict='Expected '+(expected[pos]==='G'?'guru':'laghu')+' here.';
            else if(adjusted) verdict='This light syllable counts as heavy at the end of the pāda.';
            else if(expected&&detailed) verdict=expected[pos]==='x'?'The metre allows either weight here.':'Fits this position.';
            if(adjusted||wrong) notices.push('Syllable '+(index+1)+' ('+shown+') · '+verdict);
            if(pause&&detailed) notices.push('Pause after syllable '+(pos+1)+' · '+({
                visible:'between words',annotated:'within a compound',
                unconfirmed:'check here for a pause within a joined word'
            })[pause]);
            const text=shown+' · '+info;
            const position=location+' · Syllable '+(index+1);
            const b=button(line,'',()=>{
                scan.querySelector('.selected')?.classList.remove('selected');
                scan.querySelectorAll('.beat-detail').forEach(el=>el.replaceChildren());
                b.classList.add('selected');
                // Highlight only the inline excerpt. Selecting the textarea can scroll mobile browsers back to it.
                add(detail,'strong',text);
                add(detail,'div',s.reason+'. '+verdict);
                add(detail,'small',position);
                const source=add(detail,'div','','source-line');
                detail.classList.toggle('newar-nukta',text.includes('𑑆')||verse.value.includes('𑑆'));
                let before=Math.max(row[0].start,s.start-36);
                let after=Math.min(row.at(-1).end,s.end+36);
                if(/[\uDC00-\uDFFF]/.test(verse.value[before])) before--;
                if(/[\uDC00-\uDFFF]/.test(verse.value[after])) after++;
                source.append(verse.value.slice(before,s.start));
                add(source,'mark',verse.value.slice(s.start,s.end));
                source.append(verse.value.slice(s.end,after));
            });
            b.className=(heavy?'heavy':'light')+(wrong?' mismatch':'')+(pause&&detailed?' yati':'');
            b.setAttribute('aria-label',position+' · '+text+'. '+s.reason+'. '+verdict);
            if(cost&&detailed) add(b,'span',targets[k],'target');
            for(const word of forms[index]){
                const lang=/\p{Script=Newa}/u.test(word)?'sa-Newa':
                    /\p{Script=Sharada}/u.test(word)?'sa-Shrd':/[अ-ॐ]/u.test(word)?'sa':'sa-Latn';
                const glyph=add(b,'span',word,lang==='sa'?'akshara':'');
                glyph.lang=lang;
                glyph.classList.toggle('newar-nukta',word.includes('𑑆'));
            }
            add(b,'b',actual[k]+(wrong?' ⚠':adjusted?' *':''));
        });
        if(notices.length){
            add(box,'small',notices.join(' '),'ch-notice');
            output.push(...notices);
        }
        if(detailed){
            const controls=add(box,'div','','group-links');
            function link(text,start){
                const b=button(controls,text,()=>{
                    const active=b.getAttribute('aria-pressed')!=='true';
                    for(const item of controls.querySelectorAll('button')) item.setAttribute('aria-pressed',active&&item===b);
                    [...line.children].forEach((el,k)=>el.classList.toggle('group-hit',active&&cells[k].index>=start&&cells[k].index<start+3));
                });
                b.setAttribute('aria-pressed','false');
                b.setAttribute('aria-label',text+' · highlight syllables '+(start+1)+' to '+(start+3));
            }
            const cadence=slokaCadence(scanRow);
            if(cadence&&!cost){
                add(controls,'span','Śloka rhythm at 5–7');
                const text=cadence+' '+pattern(ganas[cadence]);
                link(text,4);
                output.push('Śloka rhythm at 5–7 · '+text);
            }
            const groups=rhythmGroups(row);
            if(row.length>=3){
                add(controls,'span','Groups of three from the start');
                for(const g of groups){
                    if(g.name) link(g.name+' '+pattern(g.weights),g.start);
                    else add(controls,'small',pattern(g.weights));
                }
                output.push('Gaṇas from the start · '+groups.map(g=>g.name||pattern(g.weights)).join(' · '));
            }
        }
    }
    verse.oninput=()=>{example=null;clearTimeout(timer);$('copy').disabled=true;timer=setTimeout(render,180);};
    $('includeSpeakers').onchange=$('detailed').onchange=$('compare').onchange=$('script').onchange=render;
    $('clear').onclick=()=>{example=null;verse.value='';render();verse.focus();};
    $('paste').onclick=async()=>{
        try { example=null;verse.value=(await navigator.clipboard.readText()).trim();render(); }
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
            const more=add(box,'details','','vipula');
            add(more,'summary','Variations of Anuṣṭubh');
            box=more;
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
        heading(box,m,true);
        const kind=!m.groups?'Śloka':m.patterns.length>1?'Two patterns':'Same pattern in each pāda';
        add(box,'p',kind+' · '+m.size+' syllables per pāda');
        add(box,'p',m.description);
        add(box,'blockquote',exampleVerse(m));
        add(box,'p',m.source,'ch-caption');
        drawLibraryRows(box,m);
        const page=readingPages[m.name];
        $('further').hidden=!page;
        $('further').parentElement.hidden=!page;
        if(page){
            $('further').href='https://prakrit.info/vrddhi/meter/'+page+'/';
            $('further').textContent='Vṛddhi · '+m.name;
        }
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
        ['Short vowel','ka · क · The short a ends the syllable, so it is light (⏑).'],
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
    const opening=analyseChandas(metres[0].example);
    opening.scans.forEach(({row},i)=>{
        const original=metres[0].example.slice(row[0].start,row.at(-1).end);
        const b=button($('quarters'),original,()=>{
            for(const item of $('quarters').children) item.setAttribute('aria-pressed',item===b);
            $('quarterInfo').textContent='Pāda '+(i+1)+' · '+quantity(row.length,'syllable')+' · '+row.map(s=>symbol(s.weight)).join(' ');
        });
        b.lang='sa';
    });
    $('quarters').firstElementChild.click();
    const memory=$('lessonMemory');
    for(const el of $('memory').children) add(memory,'span',el.textContent);
    names.forEach((name,index)=>{
        const b=button($('lessonGroups'),name+' · '+pattern(ganas[name]),()=>{
            [...memory.children].forEach((el,i)=>el.classList.toggle('selected',i>=index&&i<index+3));
            for(const item of $('lessonGroups').children) item.setAttribute('aria-pressed',item===b);
        });
    });
    $('lessonGroups').firstElementChild.click();
    const pauseMetre=metres.find(m=>m.name==='Mandākrāntā');
    const pauseRow=analyseChandas(pauseMetre.example).scans[0].row;
    let start=0;
    for(const end of [...pauseMetre.pauses,pauseRow.length]){
        if(start) add($('pauseExample'),'b',' │ ');
        $('pauseExample').append(pauseMetre.example.slice(start,pauseRow[end-1].end).trim());
        start=pauseRow[end-1].end;
    }
    reference(metres[0]);
    render();
})();
