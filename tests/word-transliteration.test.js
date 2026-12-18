const test = require('node:test');
const assert = require('node:assert/strict');
const {convert, render} = require('../word-transliteration');
const engine = {};
require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../static/transliteration-engine.js'),'utf8'),engine);
for (const [key,iast,deva] of [
  ['BagaBakta','bhagabhakta','भगभक्त'],
  ['akAra','akāra','अकार'],
  ['abaddadfzwi','abaddadṛṣṭi','अबद्ददृष्टि'],
  ['kfzRa','kṛṣṇa','कृष्ण']
]) test(key, () => {
  assert.deepEqual(convert(key), {iast,deva});
  assert.equal(engine.slpToIast(key),iast);
  assert.equal(engine.iastToDevanagari(iast),deva);
});
test('accented and single-letter spans', () => {
  const {html,description} = render([{body:'<span class="s">Ba/ga—Bakta</s> example <span class="s">A</s>'}]);
  assert.equal(description,'bhaga—bhakta example ā');
  assert.match(html,/भग—भक्त/);
  assert.match(html,/आ/);
});
