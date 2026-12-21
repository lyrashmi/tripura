'use strict';
(() => {
    const {ganas,lakaras,cases,moods,codes,roots,nouns} = koshaLessons;
    const id = name => document.getElementById(name);
    const dev = iastToDevanagari;
    const reading = key => slpToIast(key.replace(/s$/,'H'));
    const both = text => `<span lang="sa">${dev(text)}</span> · <span lang="sa-Latn">${text}</span>`;
    const label = key => key ? both(reading(key)) : '—';
    const credit = '<p class="forms-credit">Forms from <a href="/static/morphology/sources.html" target="_blank" rel="noopener">Sanskrit Heritage</a></p>';
    function choices(container,items,value,select) {
        container.replaceChildren();
        items.forEach((text,i)=>{
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = text;
            button.setAttribute('aria-pressed',String(i===value));
            button.onclick = ()=>{
                select(i);
                container.children[i].focus({preventScroll:true});
            };
            container.append(button);
        });
    }
    function field(parent,title,items,value,change,groups={}) {
        const label=document.createElement('label');
        const picker=document.createElement('select');
        const index=parent.children.length;
        let target=picker;
        items.forEach((text,i)=>{
            if(groups[i]){
                target=document.createElement('optgroup');
                target.label=groups[i];
                picker.append(target);
            }
            target.append(new Option(text,i));
        });
        picker.selectedIndex=value;
        picker.onchange=()=>{
            change(picker.selectedIndex);
            parent.children[index].querySelector('select').focus({preventScroll:true});
        };
        label.append(title,picker);
        parent.append(label);
    }
    const exampleLine = (word,meaning) => `<div class="lesson-form">${both(word)} <em>${meaning}</em></div>`;
    function table(headers,rows) {
        return '<div class="case-scroll" tabindex="0"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+
            '</tr></thead><tbody>'+rows.map(([head,...cells])=>'<tr><th scope="row">'+head+'</th>'+
                cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    }
    const reveal = (title,body) => '<details><summary>'+title+'</summary>'+body+'</details>';
    const numbers = ['Singular','Dual','Plural'];
    const stems = ['bhava','ad','juho','dīvya','suno','tuda','ruṇadh','tano','krīṇā','coraya'];
    const classRoots = ['BU','ad','hu','dIv','su','tud','ruD','tan','krI','cur'];
    const changes = ['Change ū to av and add a.','Attach the ending directly. The two sounds d and t meet as tt.',
        'Repeat the beginning of the root and change u to o.','Lengthen i and add ya.','Add no to the root.',
        'Add a and keep the vowel u.','Add a nasal sound inside the root. The final dh changes when it meets t.',
        'Add o to the root.','Add nā. Here the n becomes ṇ.','Change u to o and add aya.'];
    const meanings = ['become','go','do','read','be'];
    const translations = [
        ['becomes','became','will become','will become','','let it be','became','should become','became','would have become','may it be!'],
        ['goes','went','will go','will go','','let them go','went','could go','went','would have gone','may they go!'],
        ['does','did','will do','will do','','let them do','did','could do','did','would have done','may they do it!'],
        ['reads','read','will read','will read','','let them read','read','could read','read','would have read','may they read!'],
        ['is','was','will be','will be','','let it be','was','could be','was','would have been','may it be!']
    ];
    let mode=0, gana=0, tense=0, root=0;
    function verbs() {
        choices(id('verbModes'),['Verb classes','Tenses & moods'],mode,i=>{mode=i; verbs();});
        const controls=id('verbChoices'), output=id('verbLesson');
        controls.replaceChildren();
        if(!mode){
            field(controls,'Verb class',ganas.map(([name],i)=>(i+1)+' · '+name),gana,i=>{gana=i; verbs();});
            const [,sign,note,,translation]=ganas[gana];
            const gloss=translation.split(' · ')[1];
            const steps=[slpToIast(classRoots[gana]),stems[gana],translation.split(' · ')[0]];
            output.innerHTML='<div class="formation">'+steps.map((word,i)=>
                `<div><small>${['Root','Stem','Verb'][i]}</small><span lang="sa">${i?'':'√'}${dev(word)}</span><span lang="sa-Latn">${word}</span></div>`
            ).join('')+'</div><p><strong>'+gloss[0].toUpperCase()+gloss.slice(1)+'</strong> · '+changes[gana]+'</p>'+
                reveal('How the stem is formed','<p>'+sign+'</p>'+note)+
                reveal('Quick check · Find the ending','ति (ti) marks the third person singular here.');
            return;
        }
        field(controls,'Root',roots.map((k,i)=>dev(slpToIast(k))+' · '+meanings[i]),root,i=>{root=i; verbs();});
        const key=roots[root], forms=koshaTables[key];
        const titles=['Present','Perfect','Periphrastic future','Simple future','Subjunctive','Command','Imperfect','Possibility','Aorist','Conditional','Blessing'];
        const order=[0,6,1,8,3,2,5,7,10,9,4];
        field(controls,'Tense or mood',order.map(i=>titles[i]+' · '+lakaras[i===10?7:i][0].split(' · ')[1]),
            order.indexOf(tense),i=>{tense=order[i]; verbs();},{0:'Present',1:'Past',4:'Future',6:'Moods',10:'Vedic'});
        const [name,sense,note]=lakaras[tense===10?7:tense];
        const tag=moods[tense], form=forms[tag+'0']?.[0];
        const special=tense===4 ? ['as','asat','Vedic example · may be'] :
            tense===9 && key==='BU' ? ['BU','abhaviṣyat','would have become'] : null;
        const example=form ? reading(form) : special?.[1];
        const explanation=tense===4?'Vedic Sanskrit uses this mood for possibility or intention. Here we switch to √as (be).':tense===7?'What could or should happen?':tense===10?'Use this form to express a wish or blessing.':note;
        const rows=['Third · he/she/it','Second · you','First · I/we'].map((person,i)=>
            [person,...(forms[tag+i]||[null,null,null]).map(label)]);
        const title=tag==='op'?'Vidhiliṅ':tag==='ben'?'Āśīrliṅ':sense;
        output.innerHTML='<strong>'+name+' · '+title+'</strong>'+
            (example?exampleLine(example,special?special[2]:translations[root][tense]):'<p>No example here. Try भू.</p>')+
            '<p>'+explanation+'</p>'+
            (special?'<p class="forms-credit">Outside analyser coverage</p>':'')+
            (form?reveal('Conjugation · Parasmaipada',table(['Person',...numbers],rows)):'')+
            reveal('Compare tenses and moods · '+meanings[root],table(['Meaning','Lakāra','Third person singular'],
                order.filter(i=>i!==4).map(i=>[titles[i],lakaras[i===10?7:i][0],i===9 && key==='BU' ? both('abhaviṣyat') : label(forms[moods[i]+'0']?.[0])])))+
            reveal('Why three past forms?','Traditional grammar distinguishes a past event (aorist), an earlier day (imperfect) and an unwitnessed past (perfect). In stories their uses often overlap.')+credit;
    }
    const questions=['Who or what?','Whom or what?','With what or by whom?','To whom or for what?','From whom or what?','Whose?','Where or when?','Who is being addressed?'];
    const sentence=[
        ['रामः','rāmaḥ','Who gives? Rāma is the agent.',0],
        ['बालकाय','bālakāya','Who receives the fruit? The boy is the recipient.',3],
        ['फलं','phalam','What is given? The fruit is the object. Final m becomes ṃ before d.',1],
        ['ददाति।','dadāti','What happens? Someone gives. This is a present-tense verb.',-1]
    ];
    let view=0, noun=0, number=0, selected=0, part=0;
    const headings = id("caseTable").querySelectorAll("thead th");
    for (const row of id("caseTable").querySelectorAll("tbody tr")) {
        Array.from(row.cells).forEach((cell,i)=>cell.dataset.label=headings[i].textContent);
    }
    const reference=Array.from(id('caseTable').querySelectorAll('tbody tr'),tr=>Array.from(tr.cells,c=>c.innerHTML));
    function declensions(){
        choices(id('caseModes'),['Cases','Sentence','Reference'],view,i=>{view=i; declensions();});
        const controls=id('caseChoices'), output=id('caseLesson');
        controls.replaceChildren();
        output.replaceChildren();
        id('caseTable').hidden=view!==2;
        controls.classList.toggle('sentence',view===1);
        if(view===2) return;
        if(view===1){
            choices(controls,sentence.map(s=>s[0]),part,i=>{part=i; declensions();});
            const [,word,note,c]=sentence[part];
            output.innerHTML='<div lang="sa-Latn">rāmaḥ bālakāya phalaṃ dadāti</div>Rāma gives a fruit to the boy.'+
                exampleLine(word,c<0?'Present · Laṭ':reference[c][1])+'<p>'+note+'</p>';
            return;
        }
        field(controls,'Noun',['राम · Rāma (m.)','लता · vine (f.)','फल · fruit (n.)'],noun,i=>{noun=i; declensions();});
        field(controls,'Number',numbers,number,i=>{number=i; declensions();});
        field(controls,'Case',reference.map(([name,title],i)=>(i+1)+' · '+name.split('<br>')[1]+' · '+title),
            selected,i=>{selected=i; declensions();});
        const forms=koshaTables[nouns[noun]], word=reading(forms[cases[selected]][number]);
        const [name,title,role,use,withWords,example]=reference[selected];
        const subject=[['Rāma','two Rāmas','Rāmas'],['a vine','two vines','vines'],['a fruit','two fruits','fruits']][noun][number];
        const meaning=['','',noun?'with ':'by ','to ','from ','of ','in ','O '][selected]+(selected===7 ? subject.replace(/^a /,'') : subject);
        output.innerHTML='<strong>'+name.replace('<br>',' · ')+' · '+title+'</strong>'+exampleLine(word,meaning)+
            '<p>'+questions[selected]+' · '+(selected===2 && !noun?'Agent in a passive sentence':use)+'</p>'+
            reveal('Examples and related words',example+
                (withWords==='—'?'':'<p>Often used with<br>'+withWords+'</p>')+
                (role==='—'?'':'<p>Typical role · '+(selected===2?'करणम् (instrument) or कर्ता (passive agent)':role.replace('<br>',' · '))+'</p>'))+
            reveal('Compare all eight cases',table(['Case',...numbers],cases.map((c,i)=>[reference[i][1],...forms[c].map(label)])))+
            reveal('Quick check · What is the same case in the '+numbers[(number+1)%3].toLowerCase()+'?',label(forms[cases[selected]][(number+1)%3]))+credit;
    }
    function navigate(){
        if(!location.hash.startsWith('#tools')) return;
        const params=new URLSearchParams(location.hash.split('?')[1]);
        const c=Number(params.get('case'))-1, g=Number(params.get('gana'))-1, m=codes.indexOf(params.get('lakara'));
        id('tabBtnSecond').click();
        let card;
        if(cases[c]){
            view=0; selected=c; noun=Math.max(0,nouns.indexOf(params.get('noun')));
            declensions();
            card=id('caseGuide');
        }else if(ganas[g] || m>=0){
            mode=Number(m>=0);
            if(mode){ tense=m; root=Math.max(0,roots.indexOf(params.get('root'))); }
            else gana=g;
            verbs();
            card=id('verbGuide');
        }
        if(card){
            const panel=card.closest('details');
            panel.open=true;
            panel.querySelector('summary').focus({preventScroll:true});
            panel.scrollIntoView({behavior:'instant'});
        }
    }
    verbs();
    declensions();
    window.addEventListener('DOMContentLoaded',navigate);
    window.addEventListener('hashchange',navigate);
    for(const tab of ['tabBtnFirst','formsTab']) id(tab).addEventListener('click',()=>{
        if(location.hash.startsWith('#tools')) history.replaceState(null,'',location.pathname+location.search);
    });
})();
