const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const engine = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../static/transliteration-engine.js'), 'utf8'), engine);
const { iastToDevanagari, devanagariToIAST, slpToIast, iastToSlp } = engine;

for (const [dev, iast] of [
    ['ळ ळ् ळे ळ्ह ऌ कॢ', 'ḻa ḻ ḻe ḻha ḷ kḷ'],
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

test('reference chart inserts signs at the IAST cursor after switching direction', () => {
    const html = fs.readFileSync(require.resolve('../lipi.html'), 'utf8');
    const grids = {};
    const inputText = {
        focus() {},
        setRangeText(text, start, end) {
            this.value = this.value.slice(0, start) + text + this.value.slice(end);
        }
    };
    const document = {
        getElementById(id) {
            grids[id] = [];
            return {replaceChildren() {}, appendChild: item => grids[id].push(item)};
        },
        createElement: () => ({addEventListener(event, handler) { this[event] = handler; }})
    };
    const ui = {Lipi:{encode:text=>text}, mode: () => 'standard', document, inputText, from:'dev', to:'iast', scripts:{dev:['','sa'],iast:['','sa-Latn']}, transliterate() {}};
    vm.runInNewContext(html.slice(html.indexOf('const vowelData'), html.indexOf("vedicPanel.addEventListener('change'")) + ";buildRefGrid('specialGrid', specialData)", ui);
    const click = sign => grids.specialGrid.find(item => item.innerHTML.includes('>' + sign + '<')).click();
    inputText.value = 'क';
    inputText.selectionStart = inputText.selectionEnd = 1;
    click('्');
    assert.equal(inputText.value, 'क्');
    ui.from = 'iast';
    for (const [sign, expected] of [['ं','kaṃ'], ['ः','kaḥ'], ['ँ','kam̐'], ['्','k'], ['।','ka।'], ['॥','ka॥']]) {
        inputText.value = 'ka test';
        inputText.selectionStart = inputText.selectionEnd = 2;
        click(sign);
        assert.equal(inputText.value, expected + ' test');
        assert.equal(iastToDevanagari(expected), 'क' + sign);
    }
});
