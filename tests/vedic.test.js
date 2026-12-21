const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ctx = {};
for (const name of ['transliteration-engine','vedic-accents','lipi-scripts'])
    vm.runInNewContext(fs.readFileSync(require.resolve('../static/'+name+'.js'),'utf8'),ctx);
const convert = (str, direction, mode) => ctx.transliterateVedic(str,{direction,mode});
const latin = (str, mode='scholarly') => convert(str,'devToIast',mode).text;
const dev = (str, mode='scholarly') => convert(str,'iastToDev',mode).text;
const ortho = 'orthographic';
const lipi = vm.runInNewContext('Lipi',ctx);

// Aufrecht, RV Saṃhitā, GRETIL. Retain the source's sandhi and spacing.
// https://gretil.sub.uni-goettingen.de/gretil/corpustei/transformations/html/sa_Rgveda-edAufrecht.htm
// Interpretation: Macdonell, Vedic Grammar (1910), pp. 78-79.
// Roman accents: https://www.sanskritlibrary.org/Sanskrit/pub/lies_sl.pdf p. 17.
for (const [verse,source,written,scholarly] of [
    ['1.1.1a','अ॒ग्निमी॑ळे','a̱gnimī̍ḻe','agnímīḷe'],
    ['1.1.1b','दे॒वमृ॒त्विज॑म्','de̱vamṛ̱tvija̍m','devámṛtvíjam'],
    ['1.1.1c','होता॑रं रत्न॒धात॑मम्','hotā̍raṃ ratna̱dhāta̍mam','hótāraṃ ratnadhā́tamam'],
    ['1.165.6a','क्व१॒॑ स्या वो॑','kva1̱̍ syā vo̍','kvà syā́ vo'],
    ['1.23.21a','त॒न्वे॒३॒॑ मम॑','ta̱nve̱3̱̍ mama̍','tanvè máma'],
    ['10.129.1a','नास॑दासी॒न्नो सदा॑सीत्','nāsa̍dāsī̱nno sadā̍sīt','nā́sadāsīnnó sádāsīt']
]) test('RV '+verse,()=>{
    assert.equal(latin(source,ortho),written.normalize('NFC'));
    assert.equal(latin(source),scholarly.normalize('NFC'));
    for (const [form,mode] of [[written,ortho],[scholarly,'scholarly']]){
        const newar=lipi.convert(source,'dev','newar',mode).text;
        assert.equal(lipi.convert(newar,'newar','iast',mode).text,form.normalize('NFC'));
        assert.equal(lipi.convert(form,'iast','newar',mode).text,newar);
        const shr=lipi.convert(source,"dev","sharada",mode).text;
        assert.equal(lipi.convert(shr,"sharada","dev",mode).text,source);
        assert.equal(lipi.convert(shr,"sharada","iast",mode).text,form.normalize("NFC"));
        assert.equal(lipi.convert(form,"iast","sharada",mode).text,shr);
        for (const input of [form,form.normalize('NFD'),form.toUpperCase()])
            assert.equal(dev(input,mode),source);
    }
});

test('context crosses word spaces but resets at verse and line boundaries',()=>{
    const source='अ॒ग्निम् ई॑ळे पु॒रोहि॑तं य॒ज्ञस्य॑ दे॒वमृ॒त्विज॑म् । रामः\nहोता॑रम्';
    const result='agním īḷe puróhitaṃ yajñásya devámṛtvíjam । rāmaḥ\nhótāram';
    assert.equal(latin(source),result);
    assert.equal(dev(result),source);
    assert.equal(latin('अ॒ग्निर्होता॑'),'agnírhótā');
    assert.equal(dev('agnírhótā'),'अ॒ग्निर्होता॑');
    assert.equal(dev('devám ṛtvíjam'),'दे॒वम् ऋ॒त्विज॑म्');
    assert.equal(latin('क्व॑'),'kvà');
    assert.equal(latin('अ॒ग्निम्'),'agním');
});

test('short, long, vocalic and diphthong nuclei accept composed and decomposed accents',()=>{
    for(const [form,glyph] of [['á','अ'],['ā́','आ'],['í','इ'],['ī́','ई'],['ú','उ'],['ū́','ऊ'],
        ['ṛ́','ऋ'],['ṝ́','ॠ'],['é','ए'],['ó','ओ'],['ái','ऐ'],['áu','औ']]) {
        const word=form+'ka';
        for(const v of [word.normalize('NFC'),word.normalize('NFD'),word.toUpperCase()])
            assert.equal(dev(v),glyph+'क॑');
        assert.equal(latin(glyph+'क॑'),word.normalize());
    }
    assert.equal(dev('kaíka'),'कैक॑');
    assert.equal(dev('śiváḥ'),'शि॒वः');
    assert.equal(dev('īḷhe l̥ ḹ'),'ईळ्हे ऌ ॡ');
    assert.equal(dev('īḻhe ḷ ḹ',ortho),'ईळ्हे ऌ ॡ');
});

test('orthographic mode preserves original graphemes and never needs hidden state',()=>{
    for(const sample of [
        'अं॑ अ॑ं अः॒ अ॒ः अँ॑ अ॒ँ', 'स्व॒स्ति॑ न॑ इन्द्रो॑', 'क॒॒॑ रा॑॑',
        'कॢ॒ कॣ॑ ऌ॑ ॡ॒ कॄ॒ ऋ॑', 'ए॒ ऐ॑ औ॒ गौ॑ कै॒', 'श॒क्तिः॑ सो॑ऽहम्',
        'अइ ऐ अउ औ ख क्ह', 'अ॒᳚ अ॓ अ॔ १॒॑ ३॒॑ ॥१॥', '॒\tग॑\n  ह॒।  ',
        'अ\\u{951} 123 🪷 ळ्हे क्ष॑ ॐ', 'अ॒ग्निमी॑ळे\r\nक्व१॒॑ स्या वो॑'
    ]) {
        const written=latin(sample,ortho);
        for (const norm of ['NFC','NFD'])
            assert.equal(dev(written.normalize(norm),ortho).normalize(),sample.normalize(),sample);
    }
    assert.equal(latin('अं॑ अ॑ं',ortho),'aṃ̍ a̍ṃ');
    assert.equal(latin('क॒॒॑',ortho),'ka̱̱̍'.normalize());
    assert.match(latin('अ᳚',ortho),/\\u\{1cda\}/);
});

test('ambiguous and unsupported input has visible diagnostics',()=>{
    for(const [input,direction] of [['॒','devToIast'],['क॑॑','devToIast'],['क॒','devToIast'],
        ['क᳚','devToIast'],['á','iastToDev'],['rā̱','iastToDev']]){
        const {diagnostics}=convert(input,direction,'scholarly');
        assert.ok(diagnostics.length,input);
        assert.ok(diagnostics[0].end>diagnostics[0].start);
    }
    assert.throws(()=>ctx.transliterateVedic('अ',{direction:'devToIast',mode:'scholarly',tradition:'unknown'}),/tradition/);
});

test('unmarked passages stay unmarked and Standard delegates to the original engine',()=>{
    for(const sample of ['संस्कृतम्','शिवः कृष्णः','कँ','क्षेत्रे । धर्मः ॥','सोऽहम्','गै गौ']){
        assert.equal(latin(sample),ctx.devanagariToIAST(sample));
        assert.equal(dev(latin(sample)),sample);
        assert.equal(latin(sample,'standard'),ctx.devanagariToIAST(sample));
    }
    for(const text of ['agním','śiva','sú','gaī','kṛṣṇaḥ','ḷ','a̱'])
        assert.equal(dev(text,'standard'),ctx.iastToDevanagari(text));
});

test('toolbar edits the chosen syllable without losing surrounding text',()=>{
    const edit=vm.runInNewContext('Vedic.accentEdit',ctx);
    function apply(s,a,b,mark,direction='iastToDev',mode='scholarly'){
        const r=edit(s,a,b,direction,mode,mark);
        return s.slice(0,r.start)+r.text+s.slice(r.end);
    }
    assert.equal(apply('agnim',5,5,'́'),'agním');
    assert.equal(apply('agním',3,4,'̀'),'agnìm');
    assert.equal(apply('agním',4,4,''),'agnim');
    assert.equal(apply('ai ka',0,2,'́'),'ái ka');
    assert.equal(apply('rāma',2,2,'̍','iastToDev',ortho),'rā̍ma');
    assert.equal(apply('अग्निम्',7,7,'॑','devToIast'),'अग्नि॑म्');
    assert.equal(apply('अ॒ग्नि',0,2,'॑','devToIast'),'अ॑ग्नि');
    assert.equal(edit('',0,0,'devToIast',ortho,'॒'),null);
});

test('canonical normalization and accent attachment across vowel and sign combinations',()=>{
    for (const head of ['अ','आ','इ','ई','ऋ','ॠ','ऌ','ॡ','औ','ऐ','क','श्री','क्षौ','कृ','कॄ','कॢ','कॣ','ळ्हे']){
        for (const sign of ['॑','॒','॒॑']){
            for(const tail of ['','ं','ः','ँ']){
                for(const text of [head+sign+tail,head+tail+sign]){
                    const written=latin(text,ortho);
                    assert.ok(!written.includes('\\u{'),text);
                    assert.equal(dev(written.normalize('NFD'),ortho),text);
                }
            }
        }
    }
});

test('orthographic escapes survive copy, including literal text resembling an escape',()=>{
    for (const original of ['अइ', 'अ\\u{951}', 'Latin', '᳚', 'अ॑क्ष १२३। 123', 'क्‌ष']){
        assert.equal(dev(latin(original,ortho),ortho),original);
    }
    const edit = vm.runInNewContext('Vedic.accentEdit',ctx);
    assert.equal(edit('aṃ̍',3,3,'iastToDev',ortho,'').text,'ṃ');
});

test('retroflex consonant and vocalic l stay distinct in each mode',()=>{
    const source='ळ ळ् ळ्क ऌ कॢ';
    for (const mode of ['standard',ortho,'scholarly']) {
        const text=mode==='scholarly' ? 'ḷa ḷ ḷka l̥ kl̥' : 'ḻa ḻ ḻka ḷ kḷ';
        assert.equal(latin(source,mode),text);
        assert.equal(dev(text,mode),source);
    }
});

test('Śāradā script pairs, signs and UTF-16 accent editing',()=>{
    const sample='शारदा क्ष ज्ञ १२३। ॐ';
    const shr='𑆯𑆳𑆫𑆢𑆳 𑆑𑇀𑆰 𑆘𑇀𑆚 𑇑𑇒𑇓𑇅 𑇄';
    assert.equal(lipi.sharada(sample),shr);
    assert.equal(lipi.convert(shr,'sharada','dev','standard').text,sample);
    assert.equal(lipi.convert('śāradā','iast','sharada','standard').text,'𑆯𑆳𑆫𑆢𑆳');
    assert.equal(lipi.convert('𑆯𑆳𑆫𑆢𑆳','sharada','iast','standard').text,'śāradā');
    const text=lipi.sharada('क ग्नि');
    const edit=lipi.edit(text,text.length,text.length,'sharada',ortho,'॑');
    const marked=text.slice(0,edit.start)+edit.text+text.slice(edit.end);
    assert.equal(marked,text+'॑');
    const remove=lipi.edit(marked,marked.length,marked.length,'sharada',ortho,'');
    assert.equal(marked.slice(0,remove.start)+remove.text+marked.slice(remove.end),text);
});

test('Śāradā preserves orthographic numerals and source diagnostic offsets',()=>{
    const source=lipi.sharada('१२ 12 अ॒');
    const written=lipi.convert(source,'sharada','iast',ortho).text;
    assert.equal(lipi.convert(written,'iast','sharada',ortho).text,source);
    const [warning]=lipi.convert(source,'sharada','iast','scholarly').diagnostics;
    assert.equal(source.slice(warning.start,warning.end),lipi.sharada('अ॒'));
});

test('Śāradā consonants with every vowel sign and virāma round trip through IAST',()=>{
    for(const consonant of 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलळवशषसह'){
        for(const sign of ['',...'ािीुूृॄॢॣेैोौ्ॆॊ']){
            const source=lipi.sharada(consonant+sign);
            for(const mode of ['standard','scholarly',ortho]){
                const roman=lipi.convert(source,'sharada','iast',mode).text;
                assert.equal(lipi.convert(roman,'iast','sharada',mode).text,source,mode+' '+roman);
            }
        }
    }
});

test('Lipi accepts equivalent input and respects exact transcription',()=>{
    assert.equal(lipi.sharada('क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़ ऱ ऴ'),lipi.sharada('क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़ ऱ ऴ'));
    assert.equal(lipi.sharada('ऎ ऒ कॆ कॊ'),'𑆍𑇌 𑆏𑇌 𑆑𑆼𑇌 𑆑𑆾𑇌');
    for(const mode of ['standard','scholarly',ortho]){
        for(const text of ['saṁskṛtam','SAṀSKṚTAM','saṃskṛtam'.normalize('NFD')])
            assert.equal(lipi.convert(text,'iast','dev',mode).text,'संस्कृतम्');
        const digits=mode===ortho?'123':'१२३';
        assert.equal(lipi.convert('123','iast','dev',mode).text,digits);
        assert.equal(lipi.convert('123','iast','sharada',mode).text,lipi.sharada(digits));
        assert.equal(lipi.convert('𑆏𑆀','sharada','dev',mode).text,mode===ortho?'ओँ':'ॐ');
        const line='🪷 क्ष॒त्र।\nज्ञ॑ १॥';
        assert.equal(lipi.convert(lipi.sharada(line),'sharada','dev',mode).text,line);
    }
});

test('all twelve Lipi directions use real Unicode script text',()=>{
    const words={dev:'संस्कृतम्',iast:'saṃskṛtam',sharada:'𑆱𑆁𑆱𑇀𑆑𑆸𑆠𑆩𑇀',newar:'𑐳𑑄𑐳𑑂𑐎𑐺𑐟𑐩𑑂'};
    for(const mode of ['standard','scholarly',ortho])
        for(const [from,input] of Object.entries(words))
            for(const [to,expected] of Object.entries(words))
                if(from!==to) assert.equal(lipi.convert(input,from,to,mode).text,expected,from+' → '+to);
});

test('Newar marks, digits and editing preserve surrounding conjuncts',()=>{
    const source='ॐ क्ष ज्ञ १२३। ळ॑ ॥';
    const word=lipi.encode(source,'newar');
    assert.equal(word,'𑑉 𑐎𑑂𑐲 𑐖𑑂𑐘 𑑑𑑒𑑓𑑋 𑐮𑑆॑ 𑑌');
    assert.equal(lipi.convert(word,'newar','dev',ortho).text,source);
    const start=word.indexOf('𑐮');
    const edit=lipi.edit(word,start,start+4,'newar',ortho,'');
    assert.equal(word.slice(0,edit.start)+edit.text+word.slice(edit.end),word.replace('॑',''));
});
