const test = require('node:test');
const assert = require('node:assert/strict');
const {slugOf,clean,page,anchor} = require('../enrichment/page');
test('case-sensitive Sanskrit keys remain separate at a shared URL',()=>{
  const keys=['Sakti','sakTi','sakTI','sakti'];
  assert.equal(new Set(keys.map(slugOf)).size,1);
  const rows=keys.map(key=>({key,entries:[{body:'<span class="s">'+key+'</s> example'}],refs:[]}));
  rows[0].refs=[['shs','39245','703-a','{#Sakti#} power & energy'],['wil','2','3','{#Sakti#} power & energy'],['ben','3','1','{#bad']];
  const stats={sources:{},notes:0,pages:0,headwords:0}, review=[];
  const html=page('sakti',rows,stats,new Set(keys),r=>review.push(r));
  const terms=JSON.parse(html.split('ld+json">')[1].split('</script>')[0])['@graph'];
  assert.deepEqual(terms.map(x=>x.alternateName[0]),keys);
  for(const key of keys)assert.ok(html.includes('id="'+anchor(key)+'"'));
  assert.equal(stats.notes,1);
  assert.equal(stats.headwords,1);
  assert.equal(review.length,1);
  assert.equal((html.match(/power &amp; energy/g)||[]).length,1);
  assert.match(html,/शक्ति/);
  assert.match(html,/सक्ति/);
});
test('dictionary notation and corrections',()=>{
  assert.equal(clean('{#BagaBakta#} {{misprint->correct||20200101|}}'),'bhagabhakta correct');
  assert.equal(anchor('a|a'),'term-a_7Ca');
});
test('imported note markup stays inert',()=>{
  const html=page('a',[{key:'a',entries:[{body:'letter'}],refs:[]}],{notes:0},new Set(),()=>{}, {a:[{tradition:'Test',text:'<script>alert(1)</script>',credit:'A',url:'https://example.com',license:'CC0'}]});
  assert.ok(html.includes('&lt;script&gt;'));
});
test('word and listing pages offer both tools before content and retain the footer',()=>{
  const {shell}=require('../enrichment/page');
  const html=shell('Sample','https://tripura.io/word/','Sample','<h1>Sample</h1>');
  const [header,content]=html.split('<main>');
  assert.match(header,/<a class="brand" href="\/">/);
  assert.match(header,/<a class="search" href="\/kosha">Search Tripura Koṣa →<\/a>/);
  assert.match(header,/<a href="\/">Explore all tools →<\/a>/);
  assert.match(content,/<\/main><p><a href="\/kosha">Search Tripura Koṣa<\/a>/);
});

test('standalone word pages include lookup assets in order and retain machine-readable terms',()=>{
  const {shell}=require('../enrichment/page');
  const html=shell('yoga','https://tripura.io/word/yoga/','yoga','<article id="term-yoga"><h1>yoga · योग <code>yoga</code></h1></article>',{name:'yoga'});
  const assets=Array.from(html.matchAll(/(?:src|href)="\/static\/([^?"]+)\?v=\d+"/g),m=>m[1]);
  assert.deepEqual(assets,['sanskrit-lookup.css','transliteration-engine.js','vedic-accents.js','sanskrit-lookup.js']);
  for (const asset of assets) assert.ok(require('node:fs').existsSync(__dirname+'/../static/'+asset));
  assert.equal((html.match(/<script defer/g)||[]).length,3);
  assert.equal(JSON.parse(html.split('ld+json">')[1].split('</script>')[0]).name,'yoga');
});

test('word theme uses a single cacheable CSS request and preserves indexable content',()=>{
  const {shell}=require('../enrichment/page');
  const content='<article id="term-yoga"><h1>yoga · योग</h1>union</article>';
  const html=shell('yoga','https://tripura.io/word/yoga/','union',content,{name:'yoga'});
  assert.ok(html.includes('<body class="words">'));
  assert.ok(html.includes('<main>'+content+'</main>'));
  assert.ok(html.includes('<link rel="canonical" href="https://tripura.io/word/yoga/">'));
  assert.equal((html.match(/rel="stylesheet"/g)||[]).length,1);
  assert.doesNotMatch(html,/<style>|rel="preload"/);
  const css=require('node:fs').readFileSync(__dirname+'/../static/sanskrit-lookup.css','utf8');
  assert.doesNotMatch(css,/@import/);
  const fonts=Array.from(css.matchAll(/url\("([^"]+)"\)/g),m=>m[1]);
  assert.deepEqual(fonts,['/static/fonts/shobhika-400.woff2','/static/fonts/eb-garamond-latin-400.woff2','/static/fonts/eb-garamond-latin-ext-400.woff2']);
  assert.equal((css.match(/font-display: swap/g)||[]).length,fonts.length);
  assert.ok(require('node:zlib').gzipSync(css).length < 2200);
});
