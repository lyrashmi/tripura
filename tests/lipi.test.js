const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const sanscript=require('@sanskrit-coders/sanscript');
const read=file=>fs.readFileSync(require.resolve('../static/'+file),'utf8');
const lipi=vm.runInNewContext(['transliteration-engine','vedic-accents','lipi-scripts']
    .map(name=>read(name+'.js')).join('\n')+'\nLipi');

function checkPairs(dev,iast,mode){
    const words={dev,iast,sharada:sanscript.t(dev,'devanagari','sharada'),newar:sanscript.t(dev,'devanagari','newa')};
    for(const [from,input] of Object.entries(words))
        for(const [to,expected] of Object.entries(words))
            if(from!==to) assert.equal(lipi.convert(input,from,to,mode).text,expected,mode+' '+from+' → '+to+' '+dev);
}

test('independent Sanskrit syllable mappings in all twelve directions',()=>{
    for(const c of 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह'){
        for(const v of ['',...'ािीुूृॄॢॣेैोौ्']){
            const roman=sanscript.t(c+v,'devanagari','iast');
            for(const mode of ['standard','scholarly','orthographic'])
                checkPairs(c+v,mode==='scholarly'?roman.replace(/ḷ/g,'l̥'):roman,mode);
        }
    }
});

test('one thousand evenly spaced dictionary entries across all script pairs',()=>{
    const words=read('lookup-words.txt').trim().split('\n').filter(w=>/^[a-z]+$/.test(w));
    assert.ok(words.length>=1000);
    for(let i=0;i<1000;i++){
        const word=words[Math.floor(i*words.length/1000)];
        checkPairs(sanscript.t(word,'iast','devanagari'),word,'standard');
    }
});

test('Standard mode handles accented vowels while retaining consonant diacritics',()=>{
    for(const word of ['Śráddhā','Śráddhā'.normalize('NFD')]){
        const r=lipi.convert(word,'iast','dev','standard');
        assert.equal(r.text,'श्रद्धा');
        assert.match(r.diagnostics[0].message,/pitch/);
    }
    assert.equal(lipi.convert('ḻa śa','iast','dev','standard').text,'ळ श');
    assert.equal(lipi.convert('अ॒ग्निमी॑ळे','dev','iast','standard').text,'agnimīḻe');
});

test('unsupported forms remain visible with guidance',()=>{
    for(const word of ['क़ि','क़ि','क़्']){
        const r=lipi.convert(word+' राम','dev','iast','standard');
        assert.equal(r.text,word+' rāma');
        assert.match(r.diagnostics[0].message,/nukta/);
    }
    for(const [text,from,to] of [['𑆍𑇌','sharada','newar'],['𑐓','newar','dev'],['𑇈','sharada','iast']]){
        const r=lipi.convert(text,from,to,'standard');
        assert.ok(r.text.length && r.diagnostics.length);
    }
});

test('preserving a nukta word does not split a neighbouring Vedic phrase',()=>{
    for(const script of ['dev','newar','sharada']){
        const word=lipi.encode('क़ि',script);
        const line=lipi.encode('होता॑रं रत्न॒धात॑मम्',script);
        assert.equal(lipi.convert(word+' '+line,script,'iast','scholarly').text,word+' hótāraṃ ratnadhā́tamam');
    }
});
