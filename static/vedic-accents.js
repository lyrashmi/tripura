// Shared by Lipi and the contextual Sanskrit lookup.
const Vedic = (() => {
    const low = '\u0952', high = '\u0951';
    const below = '\u0331', above = '\u030d', acute = '\u0301', grave = '\u0300';
    const toLatin = {[low]:below, [high]:above};
    const toDev = {[below]:low, [above]:high};
    const tones = {[acute]:'udatta', [grave]:'independent'};
    const stops = /[।॥|.!?\r\n]/u;
    const coda = /[ंःँ]/u;
    const accent = /[\u0300\u0301\u030d\u0331]/u;
    const isLong = v => ['ā','ī','ū','ṝ','ḹ','e','ai','o','au'].includes(v);
    const escape = text => Array.from(text,c=>'\\u{'+c.codePointAt(0).toString(16)+'}').join('');

    // Keep signs in the original sequence, including their position relative
    // to anusvāra/visarga. Only the interpretation pass assigns pitch.
    function scanDev(text) {
        const parts = [];
        for (let i=0; i<text.length;) {
            const start=i, ch=text[i++];
            let onset='', vowel='', tail=[];
            if (isConsonant(ch) || ch==='ळ') {
                onset=ch==='ळ' ? 'ḻ' : devToIastMap[ch];
                if (text[i]==='्') i++;
                else vowel=isMatra(text[i]) ? devToIastMap[text[i++]] : 'a';
            } else if (vowels.has(devToIastMap[ch]) && !isMatra(ch)) {
                vowel=devToIastMap[ch];
            }
            if (vowel) {
                while (i<text.length && (coda.test(text[i]) || toLatin[text[i]])) {
                    tail.push({ch:text[i],at:i++});
                }
            }
            const raw=text.slice(start,i);
            parts.push({start,end:i,raw,onset,vowel,tail,signs:tail.filter(t=>toLatin[t.ch]),tone:null});
        }
        return parts;
    }

    // Roman clusters may be precomposed (í), decomposed, or stacked (ṝ́).
    // Do not mistake the underline in the consonant ḻ for an accent.
    function scanLatin(text,scholarly) {
        const atoms=[];
        for (const m of text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
            const raw=m[0], lower=raw.toLowerCase().normalize('NFD');
            let base='', marks='';
            for (const ch of lower) {
                if (accent.test(ch) && !(base==='l' && ch===below) && !(base==='s' && ch===acute)) marks+=ch;
                else base+=ch;
            }
            base=base.normalize('NFC');
            if (base==='ṁ') base='ṃ';
            if (base==='l̥') base='ḷ';
            atoms.push({base,marks,raw,start:m.index,end:m.index+raw.length});
        }
        const tokens=[];
        for (let i=0;i<atoms.length;i++) {
            const a=atoms[i], b=atoms[i+1];
            if (scholarly && a.base==='ḷ' && !a.marks && !a.raw.normalize('NFD').includes('\u0325')
                && b && (vowels.has(b.base) || b.base==='h')) a.base='ḻ';
            if (b && (vowels.has(a.base+b.base) || consonants.has(a.base+b.base))) {
                a.base+=b.base;
                a.marks+=b.marks;
                a.end=b.end;
                a.raw+=b.raw;
                i++;
            }
            tokens.push(a);
        }
        return tokens;
    }

    // Macdonell, Vedic Grammar (1910), pp. 78-79. Work across word
    // boundaries within a hemistich, never across a daṇḍa.
    const rigveda = {
        stops,
        readSigns(parts) {
            for (const [i,p] of parts.entries()) {
                if (!p.vowel) continue;
                p.kampa='';
                const digit=parts[i+1]?.raw;
                if (['१','३'].includes(digit) && parts[i+2]?.raw===low && parts[i+3]?.raw===high) {
                    p.kampa=digit;
                    p.sequence=parts.slice(i+1,i+4);
                }
            }
        },
        writeSigns(s) {
            return (s.written || '')+(s.number ? s.number+low+high : '');
        },
        interpret(syllables,warn) {
            if (!syllables.some(s=>s.signs.length || s.kampa)) return;
            if (syllables.some(s=>s.signs.length>1)) {
                warn(syllables.find(s=>s.signs.length>1),'Multiple strokes on one syllable. This line keeps its written marks.');
                syllables.forEach(s=>s.unresolved=true);
                return;
            }
            if (syllables.every(s=>s.signs.length===1 && s.signs[0].ch===low && !s.kampa)) {
                warn(syllables[0],'Only low strokes found. Include the rest of the line for pitch interpretation.');
                syllables.forEach(s=>s.unresolved=true);
                return;
            }
            let previous=null;
            for (const s of syllables) {
                const sign=s.signs[0]?.ch;
                if (s.kampa) s.tone='independent';
                else if (sign===low) s.tone='low';
                else if (sign===high) s.tone=previous==='udatta' ? 'dependent' : 'independent';
                else if (['dependent','independent','pracaya'].includes(previous)) s.tone='pracaya';
                else s.tone='udatta';
                previous=s.kampa ? 'kampa' : s.tone;
            }
            this.reconstruct(syllables);
            for (const s of syllables) {
                if (s.signs.map(t=>t.ch).join('')!==s.written || s.kampa!==s.number) {
                    warn(s,'Incomplete or unusual accent pattern. Written marks retained where uncertain.');
                    s.unresolved=true;
                }
            }
        },
        reconstruct(syllables) {
            if (!syllables.some(s=>s.tone==='udatta' || s.tone==='independent')) return;
            const primary = s=>s && (s.tone==='udatta' || s.tone==='independent');
            let initial=true;
            for (const [i,s] of syllables.entries()) {
                const next=primary(syllables[i+1]);
                s.written='';
                s.number='';
                if (s.tone==='independent') {
                    if (next) {
                        s.number=isLong(s.vowel) ? '३' : '१';
                        if (s.number==='३') s.written=low;
                    } else s.written=high;
                } else if (s.tone!=='udatta') {
                    if (initial || next) s.written=low;
                    else if (syllables[i-1]?.tone==='udatta') s.written=high;
                }
                if (primary(s)) initial=false;
            }
        }
    };
    const traditions = {'rigveda-shakala':rigveda};

    function phrases(parts,profile,process) {
        let phrase=[];
        for (const p of parts) {
            if (p.vowel) phrase.push(p);
            else if (profile.stops.test(p.raw)) {
                if (phrase.length) process(phrase);
                phrase=[];
            }
        }
        if (phrase.length) process(phrase);
    }

    function romanize(text,profile,warn) {
        const parts=scanDev(text);
        if (profile) {
            profile.readSigns(parts);
            phrases(parts,profile,phrase=>profile.interpret(phrase,warn));
            for (const p of parts) {
                if (p.sequence && !p.unresolved) p.sequence.forEach(t=>t.skip=true);
            }
        }
        return parts.map((p,i)=>{
            if (p.skip) return '';
            if (!p.onset && !p.vowel) {
                if (toLatin[p.raw]) {
                    if (profile) warn(p,'Unattached accent retained. Check the preceding syllable.');
                    return toLatin[p.raw];
                }
                if (/[\u1cd0-\u1cff\ua8e0-\ua8ff\u0953\u0954]/u.test(p.raw)) {
                    warn(p,'Extended signs are preserved without pitch interpretation.');
                    return profile ? p.raw : escape(p.raw);
                }
                // Keep verse numbers distinct from literal ASCII digits.
                if (!profile && /[०-९]/.test(p.raw) &&
                    !(/[१३]/.test(p.raw) && parts[i+1]?.raw===low && parts[i+2]?.raw===high)) return p.raw;
                return devToIastMap[p.raw] ?? p.raw;
            }
            const onset=profile && p.onset==='ḻ' ? 'ḷ' : p.onset;
            const mark=p.unresolved ? '' : p.tone==='udatta' ? acute : p.tone==='independent' ? grave : '';
            const vowel=profile && p.vowel==='ḷ' ? 'l̥' : p.vowel;
            const marked=mark && ['ai','au'].includes(vowel) ? 'a'+mark+vowel[1] : vowel+mark;
            const tail=p.tail.map(t=>toLatin[t.ch] ? (!profile || p.unresolved ? toLatin[t.ch] : '') : devToIastMap[t.ch]).join('');
            return onset+marked+tail;
        }).join('').normalize('NFC');
    }

    function devanagari(text,profile,warn) {
        const tokens=scanLatin(text,!!profile);
        const parts=[];
        for (const [i,t] of tokens.entries()) {
            const {base,marks}=t, next=tokens[i+1], prev=tokens[i-1];
            const vowel=vowels.has(base) ? base : '';
            let out='';
            if (vowel) {
                const dependent=prev && (consonants.has(prev.base) || prev.base==='ḻ');
                out=dependent ? iastVowelMatra[base] || '' : iastToDevMap[base];
            } else if (consonants.has(base) || base==='ḻ') {
                out=(base==='ḻ' ? 'ळ' : iastToDevMap[base])+(next && vowels.has(next.base) ? '' : '्');
            } else if (base==="'" || base==='’') {
                const letter=t=>t && (iastToDevMap[t.base] || t.base==='ḻ');
                out=letter(prev) && letter(next) ? 'ऽ' : t.raw;
            } else if (/^[13]$/.test(base) && marks===below+above) {
                out=base==='1' ? '१' : '३';
            } else out=iastToDevMap[base] ?? (marks ? base : t.raw);
            const p={...t,vowel,out,tone:null};
            for (const mark of marks) {
                if (profile && vowel && tones[mark] && !p.tone) p.tone=tones[mark];
                else if (toDev[mark]) {
                    p.out+=toDev[mark];
                    if (profile) warn(t,'Written strokes found. Use Orthographic for exact transcription.');
                } else {
                    p.out+=mark;
                    warn(t,'Unexpected accent retained. Check the mode and accent placement.');
                }
            }
            parts.push(p);
        }
        if (profile) phrases(parts,profile,phrase=>{
            profile.reconstruct(phrase);
            if (phrase.every(p=>p.tone==='udatta'))
                warn(phrase[0],'An isolated high pitch has no visible stroke. Include the surrounding line before swapping.');
        });
        return parts.map(p=>p.out+(profile ? profile.writeSigns(p) : '')).join('');
    }

    // A visible Unicode escape disambiguates spellings that collapse in IAST
    // (e.g. अइ vs ऐ). A copied string is sufficient for the reverse operation.
    function decode(text,warn) {
        let offset=0;
        return text.split(/(\\u\{[0-9a-f]{1,6}\})/gi).map((chunk,i)=>{
            const start=offset;
            offset+=chunk.length;
            if (i%2) {
                const cp=parseInt(chunk.slice(3,-1),16);
                return cp<=0x10ffff ? String.fromCodePoint(cp) : chunk;
            }
            return devanagari(chunk,null,(p,msg)=>warn({start:start+p.start,end:start+p.end},msg));
        }).join('');
    }

    function convert(text,{direction,mode,tradition='rigveda-shakala'}) {
        const diagnostics=[];
        const warn=(p,message)=>diagnostics.push({start:p.start,end:p.end,message});
        if (!['devToIast','iastToDev'].includes(direction)) throw new RangeError('Unknown direction');
        const devFirst=direction==='devToIast';
        if (mode==='standard') return {text:devFirst ? devanagariToIAST(text) : iastToDevanagari(text),diagnostics};
        const profile=traditions[tradition];
        if (!Object.hasOwn(traditions,tradition)) throw new RangeError('Unknown Vedic tradition');
        if (mode==='scholarly') return {text:devFirst ? romanize(text,profile,warn) : devanagari(text,profile,warn),diagnostics};
        if (mode!=='orthographic') throw new RangeError('Unknown transliteration mode');
        if (!devFirst) return {text:decode(text,warn),diagnostics};
        const result=text.replace(/\S+/gu,(word,start)=>{
            const written=romanize(word,null,(p,msg)=>warn({start:start+p.start,end:start+p.end},msg));
            const roundTrip=decode(written,()=>{}).normalize('NFC');
            if (roundTrip===word.normalize('NFC')) return written;
            warn({start,end:start+word.length},'Unicode escapes preserve ambiguous spellings. Keep them when copying.');
            return escape(word);
        });
        return {text:result,diagnostics};
    }

    // Edit a single syllable, keeping the caret and all unrelated text intact.
    function accentEdit(text,start,end,direction,mode,mark) {
        const dev=direction==='devToIast';
        const units=dev ? scanDev(text) : scanLatin(text,mode==='scholarly');
        const nucleus=t=>dev ? t.vowel : vowels.has(t.base);
        let target;
        if (start!==end) {
            target=units.find(t=>t.end>start && t.start<end && nucleus(t));
        } else {
            // A cursor at the end of agnim or अग्निम् still refers to its final vowel.
            for (const t of units) {
                if (t.start>=start) break;
                if (nucleus(t)) target=t;
                else if (/[\s।॥|.,!?]/.test(t.raw)) target=null;
            }
            if (!target) {
                for (const t of units) {
                    if (t.end<=start) continue;
                    if (/[\s।॥|.,!?]/.test(t.raw)) break;
                    if (nucleus(t)) { target=t; break; }
                }
            }
        }
        if (!target) return null;
        if (!dev && mode==='orthographic') {
            // A stroke on a final nasal or visarga belongs to that grapheme.
            const final=units.find(t=>t.start===target.end && t.end<=end && ['ṃ','ḥ','m̐'].includes(t.base));
            if (final) target=final;
        }
        let replacement;
        if (dev) {
            const plain=target.raw.replace(/[॒॑]/gu,'');
            const at=target.signs.length ? target.signs[0].at-target.start : plain.length;
            replacement=plain.slice(0,at)+mark+plain.slice(at);
        } else {
            const base=target.raw.normalize('NFD').replace(/[\u0300\u0301\u030d\u0331]/gu,'').normalize('NFC');
            replacement=mode==='scholarly' && ['ai','au'].includes(target.base)
                ? base[0]+mark+base[1] : base+mark;
        }
        return {start:target.start,end:target.end,text:replacement.normalize('NFC')};
    }

    return {convert,accentEdit};
})();
function transliterateVedic(text,options) { return Vedic.convert(text,options); }
