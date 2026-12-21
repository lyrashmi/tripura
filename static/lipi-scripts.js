// The Indic scripts use the same written Vedic strokes. Keep them intact
// and interpret pitch only at the IAST boundary.
const Lipi = (() => {
    function mapping(blocks,extra) {
        const forward=new Map(), reverse=new Map(), pairs=new Map();
        for(const [first,letters] of blocks){
            let point=first;
            for(const letter of letters){
                const glyph=String.fromCodePoint(point++);
                forward.set(letter,glyph);
                reverse.set(glyph,letter);
            }
        }
        for(const [letter,pair] of extra){
            forward.set(letter,pair);
            pairs.set(pair,letter);
        }
        return {forward,reverse,pairs};
    }
    const scripts={
        sharada:mapping([
            [0x11180,'ँंःअआइईउऊऋॠऌॡएऐओऔ'],
            [0x11191,'कखगघङचछजझञटठडढणतथदधनपफबभमयरलळवशषसह'],
            [0x111b3,'ािीुूृॄॢॣेैोौ्ऽᳵᳶॐ।॥॰'],
            [0x111ca,'़'],
            [0x111d0,'०१२३४५६७८९'],
        ],[['ऎ','𑆍𑇌'],['ऒ','𑆏𑇌'],['ॆ','𑆼𑇌'],['ॊ','𑆾𑇌']]),
        // Newa has additional aspirated sonorants between Sanskrit letter groups.
        newar:mapping([
            [0x11400,'अआइईउऊऋॠऌॡएऐओऔकखगघङ'],
            [0x11414,'चछजझञ'],[0x1141a,'टठडढणतथदधन'],
            [0x11425,'पफबभम'],[0x1142b,'यर'],[0x1142e,'ल'],
            [0x11430,'वशषसहािीुूृॄॢॣेैोौ्ँंः़ऽ'],
            [0x11449,'ॐ'],[0x1144b,'।॥'],[0x1144f,'॰'],[0x11450,'०१२३४५६७८९']
        ],[['ळ','𑐮𑑆']])
    };
    function encode(text,key) {
        if(!scripts[key]) return text;
        const {forward}=scripts[key];
        const normalized=text.replace(/[ऩऱऴक़-य़]/g,ch=>ch.normalize('NFD'));
        return Array.from(normalized,ch=>forward.get(ch) ?? ch).join('');
    }

    // Browser selections and Vedic diagnostics use UTF-16 offsets.
    function unpack(text,mode,key) {

        let dev='', offset=0;
        const positions=[0];
        while(offset<text.length) {
            const ch=String.fromCodePoint(text.codePointAt(offset));
            // Chandas accepts mixed-script passages and needs original offsets.
            const source=key==='auto' ? (/\p{Script=Newa}/u.test(ch)?'newar':'sharada') : key;
            const {reverse,pairs}=scripts[source];
            const pair=text.slice(offset,offset+4);
            // The older Om spelling also reads as O + candrabindu.
            // Keep those two signs distinct in exact transcription.
            const combined=pairs.get(pair) ?? (source==='sharada' && pair==='𑆏𑆀' && mode!=='orthographic' ? 'ॐ' : null);
            const mapped=combined ?? reverse.get(ch) ?? ch;
            offset+=combined ? pair.length : ch.length;
            dev+=mapped;
            positions[dev.length]=offset;
        }
        return {dev,positions};
    }
    function standardInput(text) {
        // Remove pitch only on vowel nuclei. The acute in ś and line in ḻ
        // distinguish consonants and must survive normalization.
        return text.replace(/\p{L}\p{M}*/gu,cluster=>{
            const parts=cluster.normalize('NFD');
            if(!/^[aeiourl]/i.test(parts)) return cluster;
            const plain=parts.replace(/[\u0300\u0301\u030d\u0331]/g,'').normalize('NFC');
            return vowels.has(plain.toLowerCase()) ? plain : cluster;
        });
    }
    const unsupportedNukta=/[ऩऱऴक़-य़़]/u;
    function convert(text,from,to,mode) {
        const {dev,positions}=scripts[from] ? unpack(text,mode,from) : {dev:text};
        const diagnostics=[];
        const notice=message=>diagnostics.push({start:0,end:text.length,message});
        let input=dev;
        if(mode==='standard' && (from==='iast'||to==='iast')){
            input=from==='iast'?standardInput(dev):dev.replace(/[॒॑]/g,'');
            if(input!==dev && input.normalize('NFC')!==dev.normalize('NFC'))
                notice('Standard omits pitch. Choose Scholarly for pitch or Orthographic for written strokes.');
        }
        let output=input;
        if(from==='iast'||to==='iast'){
            const options={direction:from==='iast'?'iastToDev':'devToIast',mode};
            const run=(chunk,offset)=>{
                const result=transliterateVedic(chunk,options);
                for(const d of result.diagnostics){
                    const start=offset+d.start, end=offset+d.end;
                    diagnostics.push({start:positions?.[start]??start,end:positions?.[end]??end,message:d.message});
                }
                return result.text;
            };
            // IAST has no general nukta notation. Do not silently drop it or
            // split a consonant from its dependent vowel. Exact mode uses escapes.
            if(to==='iast' && mode!=='orthographic' && unsupportedNukta.test(input)){
                notice('Words with unsupported nukta letters are preserved. Choose Orthographic for exact transcription.');
                // Keep neighbouring words together for contextual pitch interpretation.
                let cursor=0;
                output='';
                for(const match of input.matchAll(/\S+/gu)){
                    if(!unsupportedNukta.test(match[0])) continue;
                    output+=run(input.slice(cursor,match.index),cursor)+encode(match[0],from);
                    cursor=match.index+match[0].length;
                }
                output+=run(input.slice(cursor),cursor);
            }else output=run(input,0);
        }
        if(from==='iast' && mode!=='orthographic')
            output=output.replace(/[0-9]/g,n=>'०१२३४५६७८९'[n]);
        output=encode(output,to);
        if(to==='newar' && /[ऎऒॆॊ]/u.test(output))
            notice('Newar has no distinct short e or o sign here. The original vowel is shown in Devanāgarī.');
        if((to!=='newar' && /\p{Script=Newa}/u.test(output)) ||
           (to!=='sharada' && /\p{Script=Sharada}/u.test(output)) ||
           (scripts[to] && /[\u0900-\u0950\u0953-\u097f]/u.test(output.replace(/[ऎऒॆॊ]/g,''))))
            notice('Some characters have no supported equivalent and were kept in their original script.');
        return {text:output,diagnostics};
    }
    function edit(text,start,end,from,mode,mark) {
        if(!scripts[from]) return Vedic.accentEdit(text,start,end,from==='iast'?'iastToDev':'devToIast',mode,mark);
        const {dev,positions}=unpack(text,mode,from);
        const index=offset=>positions.findIndex(p=>p>=offset);
        const change=Vedic.accentEdit(dev,index(start),index(end),'devToIast',mode,mark);
        return change && {start:positions[change.start],end:positions[change.end],text:encode(change.text,from)};
    }
    return {convert,edit,encode,unpack,standardInput,sharada:text=>encode(text,'sharada')};
})();
