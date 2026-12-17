const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const engine = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../static/transliteration-engine.js'), 'utf8'), engine);
const { iastToDevanagari, devanagariToIAST, slpToIast, iastToSlp } = engine;

for (const [dev, iast] of [
    ['राम। शिव॥', 'rāma। śiva॥'], ['सोऽहम्', "so'ham"],
    ['ढै ढ्य ढ् ढौ', 'ḍhai ḍhya ḍh ḍhau'], ['गए प्रअ कऋ', 'gae praa kaṛ'],
    ['गै गौ', 'gai gau'], ['संस्कृतम्', 'saṃskṛtam'], ['कृष्णः', 'kṛṣṇaḥ'],
    ['धर्मक्षेत्रे कुरुक्षेत्रे', 'dharmakṣetre kurukṣetre'], ['कँ', 'kam̐']
]) {
    test(dev, () => {
        assert.equal(devanagariToIAST(dev), iast);
        for (const form of [iast, iast.toUpperCase(), iast.normalize('NFD')])
            assert.equal(iastToDevanagari(form), dev);
    });
}

test('digits, quotes and mixed case', () => {
    assert.equal(devanagariToIAST('क१'), 'ka1');
    assert.equal(iastToDevanagari("'Rāma' ‘so’Ham’ 1!"), "'राम' ‘सोऽहम्’ 1!");
});

test('case-sensitive dictionary keys', () => {
    for (const [key, iast] of [['gaNgA', 'gaṅgā'], ['aNga', 'aṅga'], ['f', 'ṛ'], ['fk', 'ṛk'], ['F', 'ṝ']]) {
        assert.equal(slpToIast(key), iast);
        assert.equal(iastToSlp(iast.normalize('NFD')), key);
    }
});
