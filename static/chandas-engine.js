// Keep token offsets in the original input, including decomposed IAST.
function chandasTokens(input, offset=0) {
    const lines=[[]];
    let gap=false;
    const issues=[];
    const {dev,positions}=Lipi.unpack(input,'standard','auto');
    const cleaned=dev.replace(/\[[ \t]*[०-९0-9]+(?:[.:][०-९0-9]+)*[ \t]*\]/g,m=>' '.repeat(m.length));
    const chars=[];
    for(const match of cleaned.matchAll(/.[\u0300-\u036f]*/gsu)){
        const start=offset+positions[match.index],end=offset+positions[match.index+match[0].length];
        if(/^[॒॑\u200b\ufeff\u2060]$/.test(match[0])){
            if(chars.length) chars.at(-1).end=end;
            continue;
        }
        const value=Lipi.standardInput(match[0]).normalize('NFC').toLowerCase()
            .replace('ṁ','ṃ').replace(/^l̥$/u,'ḷ').replace(/^r̥$/u,'ṛ')
            .replace(/^([ṃḥ])[\u030d\u0331]+$/u,'$1');
        chars.push({value,start,end});
    }
    for(let i=0;i<chars.length;i++){
        const {start}=chars[i];
        let c=chars[i].value;
        const next=chars[i+1]?.value;
        if(/[।॥|\r\n]/.test(c)){
            if(lines.at(-1).length) lines.push([]);
            gap=false;
            continue;
        }
        if(/[\s,;:!?\d०-९.()–—“”‘«»…"-]/.test(c)){ gap=true; continue; }
        if(["'",'’','ऽ','\u200c','\u200d'].includes(c)) continue;
        const push=s=>{
            lines.at(-1).push({s,gap,start,end:chars[i].end});
            gap=false;
        };
        if(c==='ॐ'){
            push('o');
            push('ṃ');
        } else if(isConsonant(c)){
            push(devToIastMap[c]);
            if(next==='्'){
                i++;
                while(/[\u200c\u200d]/.test(chars[i+1]?.value)) i++;
                lines.at(-1).at(-1).end=chars[i].end;
            }
            else if(!isMatra(next)) push('a');
        } else if(isMatra(c)){
            if(isConsonant(chars[i-1]?.value)) push(devToIastMap[c]);
            else issues.push('Misplaced vowel sign at character '+(start+1));
        } else if(['ं','ँ','ः','ṃ','ḥ','m̐'].includes(c)){
            if(!gap && vowels.has(lines.at(-1).at(-1)?.s)) push(devToIastMap[c]||c);
            else issues.push('Misplaced or repeated mark at character '+(start+1));
        } else if(devToIastMap[c]) push(devToIastMap[c]);
        else {
            if(next && (consonants.has(c+next)||vowels.has(c+next))) { c+=next; i++; }
            if(vowels.has(c)||consonants.has(c)) push(c);
            else issues.push('Unsupported character “'+c+'” at character '+(start+1));
        }
    }
    return {lines:lines.filter(a=>a.length),issues};
}

function scanLine(tokens){
    const nuclei=[];
    tokens.forEach((t,i)=>{ if(vowels.has(t.s)) nuclei.push(i); });
    let from=0;
    return nuclei.map((pos,i)=>{
        const v=tokens[pos].s, next=nuclei[i+1]??tokens.length;
        const tail=tokens.slice(pos+1,next);
        const mark=tail.find(t=>!consonants.has(t.s));
        const cluster=tail.filter(t=>consonants.has(t.s));
        let end=next;
        if(next<tokens.length){
            const boundary=tokens.slice(pos+1,next+1).findIndex(t=>t.gap);
            if(cluster.length===1 && !mark) end=pos+1;
            else if(boundary>=0) end=pos+1+boundary;
            else if(cluster.length) end=pos+1+(mark?1:0)+(cluster.length>1&&!mark?1:0);
        }
        const text=tokens.slice(from,end).map(t=>t.s).join('');
        const long=!['a','i','u','ṛ','ḷ','ĕ','ŏ'].includes(v);
        const closed=cluster.length>=2 || (next===tokens.length && cluster.length>0);
        const reason=long?'The long vowel '+v+' makes this syllable heavy':
            mark?'The '+({ṃ:'anusvāra (ṃ)',ḥ:'visarga (ḥ)','m̐':'candrabindu'})[mark.s]+' after '+v+' makes this syllable heavy':
            cluster.length>=2?'The vowel '+v+' is short, but the consonants '+cluster.map(t=>t.s).join(' and ')+' that follow make this syllable heavy':
            closed?'The final consonant '+cluster[0].s+' closes the syllable, making it heavy':
            'The vowel '+v+' is short and the syllable ends in a vowel, so it is light';
        const syllable={text,om:text==='oṃ' && tokens[pos].start===tokens[end-1].start,reason,weight:long||mark||closed?'G':'L',
            start:tokens[from].start,end:tokens[end-1].end,breakAfter:tokens.slice(pos+1,next+1).some(t=>t.gap)};
        from=end;
        return syllable;
    });
}

// Positions 2–4 constrain the cadence at 5–7. The outer positions are free.
// Keep the attested GGG opening of tapaḥsvādhyāyaniratam alongside GLG.
const slokaRules=[
    ['Pathyā',['GGG','GGL','GLG','GLL','LGG','LGL'],'LGG'],
    ['Even',['GGG','GGL','LGG','LGL','GLL'],'LGL'],
    ['Bha-vipulā',['GLG'],'GLL'], ['Ta-vipulā',['GLG'],'GGL'],
    ['Ra-vipulā',['GLG'],'GLG'], ['Na-vipulā',['GLG','GGG'],'LLL'],
    ['Ma-vipulā',['GLG'],'GGG']
];
function formsFor(m,index,single){
    if(m.groups) return m.patterns.map(p=>[p,m.patterns.length===1?'':p[0]==='G'?'Indravajrā':'Upendravajrā']);
    return slokaRules.filter(([name])=>single||(name==='Even')===Boolean(index%2))
        .flatMap(([name,starts,end])=>starts.map(start=>['x'+start+end+'x',name]));
}

// Align the two sequences. A missing or extra syllable costs two weight changes.
// Only allow gaps on the shorter side so one error cannot create cancelling gaps.
function align(row,pattern,label){
    const n=row.length, size=pattern.length;
    const mismatch=(i,j)=>pattern[j]!=='x' && j!==size-1 && row[i].weight!==pattern[j];
    const dp=Array.from({length:n+1},()=>Array(size+1).fill(Infinity));
    dp[0][0]=0;
    for(let i=0;i<=n;i++){
        for(let j=Math.max(0,i-Math.max(n-size,0));j<=Math.min(size,i+Math.max(size-n,0));j++){
            if(i&&j) dp[i][j]=dp[i-1][j-1]+Number(mismatch(i-1,j-1));
            if(i&&n>size) dp[i][j]=Math.min(dp[i][j],dp[i-1][j]+2);
            if(j&&size>n) dp[i][j]=Math.min(dp[i][j],dp[i][j-1]+2);
        }
    }
    const cells=[],errors=[];
    let i=n,j=size;
    while(i||j){
        if(i&&n>size&&dp[i][j]===dp[i-1][j]+2){
            cells.push({index:--i,kind:'extra'});
        } else if(j&&size>n&&dp[i][j]===dp[i][j-1]+2){
            cells.push({pos:--j,kind:'missing'});
        } else {
            i--;j--;
            const wrong=mismatch(i,j);
            if(wrong) errors.unshift(i);
            cells.push({index:i,pos:j,kind:wrong?'wrong':'fit'});
        }
    }
    return {row,pattern,label,cells:cells.reverse(),errors,cost:dp[n][size]};
}

// Split only within a written line. Prefer a word boundary when costs tie.
function segment(lines,rows,m,manual){
    const lengths=rows.map(r=>Math.max(1,Math.round(r.length/m.size)));
    const total=lengths.reduce((a,b)=>a+b,0);
    if(!manual && (total>4||rows.some((r,i)=>Math.abs(r.length-lengths[i]*m.size)>2))) return;
    let scans=[];
    for(const [li,line] of lines.entries()){
        const length=rows[li].length, parts=lengths[li];
        const cuts=[0];
        let first=true;
        line.forEach((t,i)=>{
            if(!vowels.has(t.s)) return;
            if(!first){
                let j=i;
                while(j>0&&!line[j].gap&&consonants.has(line[j-1].s)) j--;
                cuts.push(j);
            }
            first=false;
        });
        cuts.push(line.length);
        let states=new Map([[0,{score:0,path:[]}]]);
        for(let p=0;p<parts;p++){
            const next=new Map(),remaining=parts-p-1;
            const forms=formsFor(m,scans.length+p,total===1);
            for(const [start,state] of states){
                const limit=manual?Math.max(2,Math.ceil(Math.abs(length-parts*m.size)/parts)):2;
                for(let end=start+Math.max(1,m.size-limit);end<=Math.min(length,start+m.size+limit);end++){
                    if(Math.abs(length-end-remaining*m.size)>remaining*limit) continue;
                    const row=parts===1?rows[li]:scanLine(line.slice(cuts[start],cuts[end]));
                    const scan=forms.map(([pat,label])=>align(row,pat,label)).sort((a,b)=>a.cost-b.cost)[0];
                    const score=state.score+scan.cost+(remaining&&!line[cuts[end]]?.gap?0.1:0);
                    if(!next.has(end)||next.get(end).score>score) next.set(end,{score,path:[...state.path,scan]});
                }
            }
            states=next;
        }
        if(!states.has(length)) return;
        scans.push(...states.get(length).path);
    }
    const mixed=m.name==='Upajāti' && new Set(scans.map(s=>s.label)).size<2;
    if(mixed&&!manual) return;
    const warning=mixed?'Upajāti requires both Indravajrā and Upendravajrā. Only one form is present.':'';
    return {m,scans,warning,cost:scans.reduce((sum,s)=>sum+s.cost,0)};
}

function describeScan(scan,m,curated){
    const {row,pattern,cells,label}=scan;
    const pauses=label==='Ra-vipulā'?[4]:m.pauses;
    scan.natural=0;
    scan.metric=0;
    for(const cell of cells){
        const {index,pos}=cell;
        if(index===undefined) continue;
        const s=row[index];
        const natural=s.weight==='G'?2:1;
        cell.adjusted=natural===1 && pos===pattern.length-1 && index===row.length-1 &&
            (pattern[pos]==='G'||label==='Even');
        scan.natural+=natural;
        scan.metric+=cell.adjusted?2:natural;
        if(pauses.includes(pos+1)) cell.pause=s.breakAfter?'visible':curated?'annotated':'unconfirmed';
    }
}

function analyseChandas(input,chosen='',offset=0){
    const original=matchChandas(input,chosen,offset);
    // Preserve explicit pāda breaks. Only accept a reflow if it restores an exact match.
    if(original.cost===0 || !/[\r\n]/.test(input) || /(?:\r?\n[ \t]*){2}/.test(input)) return original;
    const joined=matchChandas(input.replace(/[\r\n]/g,' '),chosen,offset);
    return joined.cost===0 && !joined.warning ? joined : original;
}

function matchChandas(input,chosen,offset){
    const {lines,issues}=chandasTokens(input,offset);
    const rows=lines.map(scanLine),count=rows.flat().length;
    if(rows.some(r=>!r.length)) issues.push('A line contains no vowel.');
    if(count>100) return {count,error:'Up to 100 syllables per stanza. Separate stanzas with a blank line or ॥.'};
    const fallback={count,scans:rows.filter(r=>r.length).map(row=>({row,errors:[],label:''}))};
    if(issues.length) return {...fallback,error:issues.slice(0,3).join(' · ')};
    if(!count) return {count};
    const candidates=metres.filter(m=>!chosen||chosen===m.name)
        .map(m=>segment(lines,rows,m,!!chosen)).filter(Boolean).sort((a,b)=>a.cost-b.cost);
    const best=candidates[0];
    if(!best||(!chosen&&(count<8||(count===8&&best.cost>0)||best.cost>Math.max(count>=15?2:1,Math.floor(count/10))))) return fallback;
    const normalize=s=>chandasTokens(s).lines.flat().map(t=>t.s).join('');
    const curated=normalize(input)===normalize(best.m.example);
    for(const scan of best.scans) describeScan(scan,best.m,curated);
    return {count,...best,alternatives:candidates.slice(1).filter(c=>c.cost===best.cost).map(c=>c.m.name)};
}

// Keep offsets in the original text when skipping a standalone speaker line.
function speakerLine(text){
    const {dev,positions}=Lipi.unpack(text,'standard','auto');
    const match=dev.match(/^\s*([^\r\n।|]+?)[ \t]*[।|:]?[ \t]*\r?\n/);
    if(!match || !/[a-zA-Zअ-हॐāīūṛśṣ]/u.test(dev.slice(match[0].length))) return '';
    const words=devanagariToIAST(match[1].normalize('NFC')).toLowerCase().replace(/[\s-]/g,'');
    return /^(?:śrī)?(?:bhagavān|arjuna|dhṛtarāṣṭra|sañjaya|sanjaya|vyāsa|sūta|devī|śiva|kṛṣṇa|rāma)uvāca$/.test(words)
        ?text.slice(0,positions[match[0].length]):'';
}
function analyseStanzas(input,chosen='',includeSpeakers=false){
    const chunks=[];
    let start=0;
    function append(end){
        const text=input.slice(start,end);
        if(/[^\s।॥|०-९0-9.()–—\[\]-]/.test(Lipi.unpack(text,'standard','auto').dev)) chunks.push({text,start});
    }
    for(const match of input.matchAll(/॥|𑇆|𑑌|\|\||(?:\r?\n[ \t]*){2,}/gu)){
        append(match.index);
        start=match.index+match[0].length;
    }
    append(input.length);
    if(chunks.length>20) return [{count:0,error:'Please enter at most 20 stanzas.'}];
    return chunks.map(({text,start})=>{
        const speaker=speakerLine(text);
        const skip=includeSpeakers?0:speaker.length;
        return {...analyseChandas(text.slice(skip),chosen,start+skip),text,speaker:speaker.trim()};
    });
}

function quantity(n,word){
    return n+' '+word+(n===1?'':'s');
}
function scanSummary(result,manual){
    const {m,scans,count,error,cost,warning,alternatives}=result;
    if(error) return 'Some of the text could not be read.';
    if(!m) return count<8?'Enter at least eight syllables to identify a metre.':'No close match among the '+metres.length+' metres in the library.';
    const parts=[];
    if(cost||warning) parts.push(manual?'Comparing with '+m.name:'Possible match');
    else if(scans.length===4) parts.push('Complete verse');
    else if(scans.length===2) parts.push('Half verse');
    else if(scans.length===1) parts.push('One pāda recognised');
    if(scans.length>1) parts.push(quantity(scans.length,scans.every(s=>s.row.length===m.size)?'pāda':'section'));
    parts.push(quantity(count,'syllable'));
    if(scans.some(s=>s.cells.some(c=>c.pause==='unconfirmed'))) parts.push('Check the marked pauses');
    if(alternatives.length) parts.push('Also possible: '+alternatives.join(', '));
    return parts.join(' · ');
}
function slokaCadence(scan){
    const rule=slokaRules.find(([label])=>label===scan.label);
    if(!rule) return '';
    return Object.keys(ganas).find(name=>ganas[name]===rule[2]);
}
