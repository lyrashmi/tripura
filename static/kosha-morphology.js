// Original Forms. All lexical evidence comes from the separately licensed
// Sanskrit Heritage index. Input positions are UTF-16 offsets in the editor.
'use strict';
const KoshaMorphology = (() => {
    const decoder = new TextDecoder();
    const limit = 5;

    function open(bytes) {
        const header = bytes.indexOf(10);
        if (header < 0) throw Error('Missing morphology header');
        const meta = JSON.parse(decoder.decode(bytes.subarray(0,header)));
        const offsets = new DataView(bytes.buffer,bytes.byteOffset+header+1);
        const base = header+1+4*(meta.count+1);
        const at = i => base+offsets.getUint32(i*4,true);
        if (meta.version!==1 || at(meta.count)!==bytes.length) throw Error('Incomplete morphology index');

        // The file is already sorted. Find a prefix range only when queried.
        const ranges = new Map();
        function lowerBound(prefix) {
            let lo=0, hi=meta.count;
            while(lo<hi){
                const mid=(lo+hi)>>>1, start=at(mid);
                let j=0;
                while(j<prefix.length && bytes[start+j]===prefix.charCodeAt(j)) j++;
                if(j<prefix.length && bytes[start+j]<prefix.charCodeAt(j)) lo=mid+1;
                else hi=mid;
            }
            return lo;
        }
        function lookup(word){
            if (!word || word.length>meta.maxLength) return [];
            const prefix=word.slice(0,2);
            if(!ranges.has(prefix)) ranges.set(prefix,[lowerBound(prefix),lowerBound(prefix+'\xff')]);
            let [lo,hi]=ranges.get(prefix);
            while(lo<hi){
                const mid=(lo+hi)>>>1, start=at(mid);
                let j=0;
                while(j<word.length && bytes[start+j]===word.charCodeAt(j)) j++;
                const cmp=bytes[start+j]-(word.charCodeAt(j)||0);
                if(cmp<0) lo=mid+1;
                else if(cmp>0) hi=mid;
                else {
                    const result=[];
                    for(let k=start+j+1;k<at(mid+1);k+=6){
                        const id=k-header-1;
                        const stem=meta.stems[offsets.getUint32(id,true)];
                        const features=meta.tags[offsets.getUint16(id+4,true)].split(' ');
                        const pronoun=features[0]==='na' && pronouns.has(stem.split('#')[0]);
                        result.push({stem,kind:features[0],features,pronoun});
                    }
                    return result;
                }
            }
            return [];
        }
        const rules=new Map();
        // Include voicing of final stops before vowels (e.g. vāk + īśa).
        for(const [left,voiced] of ['kg','wq','td','pb']){
            for(const vowel of 'aAiIuUfFxXeEoO')
                meta.rules.push([left,vowel,voiced+' '+vowel,'common']);
        }
        for(const [left,right,result,type] of meta.rules){
            if(!right) continue;
            const [a,b='']=result.split(' ');
            const key=a.at(-1);
            if(!rules.has(key)) rules.set(key,[]);
            rules.get(key).push({left,right,a,b,type});
        }
        return {lookup,rules,maxLength:meta.maxLength};
    }

    // Work on clusters so acute/grave marks disappear without losing ś,
    // vowel length, retroflexion or the association with the source text.
    function tokens(text,scheme){
        const result=[];
        for(const match of text.matchAll(/[\p{L}\p{M}'’~\u200c\u200d]+/gu)){
            const raw=match[0], start=match.index, end=start+raw.length;
            let slp='', positions=[];
            function add(value,offset){
                slp+=value;
                for(let n=0;n<value.length;n++) positions.push(start+offset);
            }
            const dev=/[\u0900-\u097f]/.test(raw);
            if(dev){
                const cleaned=raw.replace(/[॒॑॓॔\u1cd0-\u1cff\u200c\u200d]/g,'');
                let i=0;
                for(let j=0;j<cleaned.length;j++){
                    const ch=cleaned[j];
                    const offset=raw.indexOf(ch,i);
                    i=offset+1;
                    if(ch==='्') continue;
                    const next=cleaned[j+1];
                    const value=devToIastMap[ch] ?? ch;
                    add(iastToSlp(value)+(isConsonant(ch) && next!=='्' && !isMatra(next) ? 'a':''),offset);
                }
            } else if(scheme==='slp1'){
                Array.from(raw).forEach((ch,i)=>add(ch==='’' ? "'" : ch,i));
            } else {
                const units=Array.from(raw.matchAll(/\P{M}\p{M}*/gu),m=>{
                    const value=m[0].toLowerCase().normalize('NFD')
                        .replace(/^s\u0301/,'ś').replace(/^l\u0331/,'ḻ')
                        .replace(/[\u0300\u0301\u030d\u0331]/g,'').normalize('NFC')
                        .replace('ṁ','ṃ').replace('’',"'");
                    return {value,offset:m.index};
                });
                for(let i=0;i<units.length;i++){
                    const {value,offset}=units[i];
                    const pair=value+(units[i+1]?.value||'');
                    if(units[i+1] && iastToSlpMap[pair]) {add(iastToSlpMap[pair],offset);i++;}
                    else add(iastToSlp(value),offset);
                }
            }
            if(slp) result.push({raw,slp,start,end,positions});
        }
        return result;
    }

    const complete = r => !['pv','iic','iiv','iip'].includes(r.kind);
    const verbal = r => ['v','pa','vu'].includes(r.kind);
    const categories = {v:0,vu:1,na:2,uf:3,pa:4};
    const pronouns=new Set(['tad','yuzmad','asmad','idam','etad','adas','kim','yad']);
    function weight(r){
        const nominal=r.kind==='na';
        if(r.pronoun) return -3;
        if(nominal && r.features.includes('nom') && r.features.includes('sg')) return -1;
        return (categories[r.kind] ?? 5)+(r.features.includes('voc') ? 6 : 0);
    }
    function append(paths,candidate){
        // Keep distinct segmentations, merging analyses at lookup time.
        const old=paths.findIndex(p=>p.key===candidate.key);
        if(old>=0 && paths[old].cost<=candidate.cost) return;
        if(old>=0) paths.splice(old,1);
        paths.push(candidate);
        paths.sort((a,b)=>a.cost-b.cost);
        if(paths.length>limit) paths.pop();
    }

    function analyse(index,text,scheme='auto'){
        const words=tokens(text,scheme);
        if(!words.length) return [];
        const cache=new Map();
        function get(key){
            if(!cache.has(key)) cache.set(key,index.lookup(key).sort((a,b)=>weight(a)-weight(b)));
            return cache.get(key);
        }
        // Each state encodes a restored initial sound and any restriction
        // imposed by the previous component. A boundary always advances.
        function segment(word,next,initial){
            const s=word.slp, n=s.length, final=[];
            // Keep pathological unbroken input out of the segmentation search.
            const unknown=[{key:'?',cost:1000,parts:[{kind:'unknown',form:s,start:word.start,end:word.end,readings:[]}],prefix:'',skip:0}];
            if(n>128 || (scheme!=='slp1' && /[fxz]/i.test(word.raw))) return unknown;
            const states=Array.from({length:n+1},()=>new Map());
            const empty={cost:0,key:'',parts:[]};
            states[0].set('',{prefix:initial.prefix,skip:initial.skip,need:'',paths:[empty]});
            for(let pos=0;pos<n;pos++){
                for(const {prefix,skip,need,paths} of states[pos].values()){
                    const begin=pos+skip;
                    const head=prefix;
                    function edge(end,form,kind,readings,rule,carry='',consume=0){
                        const terminal=end===n;
                        if(!readings.length || (terminal && kind!=='word')) return;
                        const part={form,kind,readings,rule,
                            start:word.positions[pos]??word.start,end:word.positions[end]??word.end};
                        const nextNeed=kind==='prefix' ? 'verb' : kind==='compound' ? 'nominal' : '';
                        const stateKey=[carry,consume,nextNeed].join(':');
                        let target=states[end].get(stateKey);
                        if(!target){
                            target={prefix:carry,skip:consume,need:nextNeed,paths:[]};
                            states[end].set(stateKey,target);
                        }
                        // Prefer intact words and attested compound stems to
                        // arbitrary word breaks, especially one-letter pieces.
                        const penalty=(terminal ? 0 : kind==='word' ? 14 : 9)
                            +(rule ? 1 : 0)
                            -(pos>0 && readings.some(r=>r.pronoun) ? 2 : 0)
                            +(need==='nominal' && !readings.some(r=>r.features.includes('sg')) ? 3 : 0)
                            +(form.length<2 && kind!=='prefix' ? 5 : 0)
                            +(readings.every(r=>r.features.includes('voc')) ? 2 : 0);
                        for(const path of paths){
                            append(target.paths,{cost:path.cost+penalty,key:path.key+'|'+kind+form,parts:[...path.parts,part]});
                        }
                    }
                    function consider(end,form,rule,carry,consume,type){
                        let rows=get(form);
                        if(!rows.length) return;
                        if(need==='verb') rows=rows.filter(verbal);
                        if(need==='nominal') rows=rows.filter(r=>['na','pa','iic','iip'].includes(r.kind) && !r.pronoun);
                        if(end<n){
                            edge(end,form,'compound',rows.filter(r=>['iic','iip'].includes(r.kind)),rule,carry,consume);
                            edge(end,form,'prefix',rows.filter(r=>r.kind==='pv'),rule,carry,consume);
                        }
                        if(type!=='internal') edge(end,form,'word',rows.filter(complete),rule,carry,consume);
                    }
                    for(let end=Math.max(pos+1,begin);end<=Math.min(n,begin+index.maxLength+1);end++){
                        const piece=head+s.slice(begin,end);
                        const rest=end===n ? next : s.slice(end);
                        consider(end,piece);
                        if(end===n){
                            if(piece.endsWith('H')) for(const final of ['s','r'])
                                consider(end,piece.slice(0,-1)+final);
                            if(piece.endsWith('M') && !/^[kKgGNcCjJYwWqQRtTdDnpPbBmyrlvSzsh]/.test(rest))
                                consider(end,piece.slice(0,-1)+'m');
                        }
                        for(const rule of index.rules.get(piece.at(-1))||[]){
                            const {a,b,left,right,type}=rule;
                            if(!piece.endsWith(a) || !rest.startsWith(b) || (end===n && (!b || type==='internal'))) continue;
                            const form=piece.slice(0,-a.length)+left;
                            if(!get(form).length) continue;
                            // Both sides of the observed junction matched above.
                            // Restore a changed onset for the next dictionary search.
                            const changed=right!==b;
                            if(changed && b.length>=rest.length && b.length) continue;
                            consider(end,form,rule,changed?right:'',changed?b.length:0,type);
                        }
                    }
                }
            }
            for(const state of states[n].values()){
                for(const path of state.paths) final.push({...path,prefix:state.prefix,skip:state.skip});
            }
            return final.length ? final : unknown;
        }

        // Bound passage-level alternatives independently for each restored
        // onset, retaining only back pointers until the final selection.
        let paths=[{cost:0,key:'',prefix:'',skip:0}];
        for(const [i,word] of words.entries()){
            const following=words[i+1];
            const next=following && /^[ \t]+$/.test(text.slice(word.end,following.start)) ? following.slp : '';
            const memo=new Map(), buckets=new Map();
            for(const path of paths){
                const key=path.prefix+':'+path.skip;
                if(!memo.has(key)) memo.set(key,segment(word,next,path));
                for(const option of memo.get(key)){
                    const state=option.prefix+':'+option.skip;
                    if(!buckets.has(state)) buckets.set(state,[]);
                    append(buckets.get(state),{cost:path.cost+option.cost,key:path.key+'/'+option.key,
                        prefix:option.prefix,skip:option.skip,parts:option.parts,prev:path});
                }
            }
            paths=[...buckets.values()].flat();
            if(cache.size>30000) cache.clear();
        }
        return paths.slice(0,limit).map(path=>{
            const groups=[];
            for(let p=path;p.prev;p=p.prev) groups.push(p.parts);
            return groups.reverse().flat();
        });
    }
    return {open,analyse,tokens};
})();
