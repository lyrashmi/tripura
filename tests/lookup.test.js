const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file=>fs.readFileSync(require.resolve('../'+file),'utf8');
const lookup = vm.runInNewContext(['transliteration-engine','vedic-accents','sanskrit-lookup']
    .map(name=>read('static/'+name+'.js')).join('\n')+'\nSanskritLookup',{URLSearchParams});
const words = new Set(read('static/lookup-words.txt').trim().split('\n'));
function matches(text,known=false) {
    return Array.from(lookup.ranges(text,known,words),([a,b])=>text.slice(a,b));
}

test('recognise common Sanskrit headwords without marking English prose',()=>{
    assert.deepEqual(matches('Yoga, dharma and karma. Rasa!'),['Yoga','dharma','karma','Rasa']);
    assert.deepEqual(matches('You must mark the same path. A step at a time.'),[]);
    assert.deepEqual(matches('tat ca iti',true),['tat','ca','iti']);
    assert.ok(words.size>30000);
});
test('preserve graphemes, source offsets and internal avagraha while trimming punctuation',()=>{
    const nfd = 'kṛṣṇaḥ'.normalize('NFD');
    assert.deepEqual(matches('🌿 '+nfd+'। रामोऽस्ति, śāstra. Kālidāsa’s'),
        [nfd,'रामोऽस्ति','śāstra','Kālidāsa']);
    assert.deepEqual(matches('अ॒ग्निमी॑ळे ॥ १२३ ॥'),['अ॒ग्निमी॑ळे']);
    assert.deepEqual(matches('देवालयः। सोऽहम्'),['देवालयः','सोऽहम्']);
});
test('dual-script heading and encoded tool destinations',()=>{
    const word = lookup.describe('धर्म');
    assert.equal(word.iast,'dharma');
    assert.equal(lookup.describe('dharma').dev,'धर्म');
    assert.equal(lookup.describe('ॐ').iast,'oṃ');
    for (const [action,start] of [['dictionary','/kosha?'],['lipi','/lipi?'],['grammar','/kosha#forms?']]) {
        assert.ok(word[action].startsWith(start));
        assert.equal(new URLSearchParams(word[action].slice(start.length)).get('q'),'धर्म');
    }
});
test('Lipi receives the original written accents and Koṣa receives the lexical spelling',()=>{
    const word = lookup.describe('अ॒ग्निमी॑ळे');
    assert.equal(word.iast,'a̱gnimī̍ḻe'.normalize());
    assert.match(word.lipi,/mode=orthographic/);
    const accented = lookup.describe('rā́masya');
    assert.match(accented.lipi,/mode=scholarly/);
    assert.equal(decodeURIComponent(accented.dictionary),'/kosha?q=rāmasya');
    assert.equal(decodeURIComponent(lookup.describe('śāstra').dictionary),'/kosha?q=śāstra');
    assert.equal(lookup.describe('śāstra').lipi.includes('mode='),false);
});
test('every page gets exactly one engine and the same lookup assets',()=>{
    for (const page of ['index','lipi','chandas','kosha','tithi']) {
        const html=read(page+'.html').replace(/<!--# include virtual="\/(includes\/[^"]+)" -->/g,(_,name)=>read(name));
        for (const file of ['transliteration-engine.js','vedic-accents.js','sanskrit-lookup.js','sanskrit-lookup.css'])
            assert.equal(html.split('/static/'+file).length,2,page+' '+file);
    }
});
