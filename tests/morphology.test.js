const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const zlib = require('node:zlib');

const read = file => fs.readFileSync(require.resolve('../static/'+file));
const data = file => read('morphology/'+file);
const manifest = JSON.parse(data('manifest.json'));
const packed = data(manifest.output);
const raw = zlib.gunzipSync(packed);
const engine = vm.runInNewContext(['transliteration-engine','kosha-morphology']
    .map(name=>read(name+'.js').toString()).join('\n')+'\nKoshaMorphology',{TextDecoder});
const index = engine.open(raw);
const analyse = (text,scheme) => engine.analyse(index,text,scheme);
const best = (text,scheme) => analyse(text,scheme)[0];
const forms = path => Array.from(path,p=>p.form);
const stems = path => Array.from(path,p=>p.readings[0]?.stem);
const includes = (part,stem,...tags) => part.readings.some(r=>r.stem===stem && tags.every(t=>r.features.includes(t)));

test('source and deployed index checksums, version, offsets and attribution',()=>{
    const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
    for (const [file,source] of Object.entries(manifest.sources)) assert.equal(sha(data(file)),source.sha256);
    assert.equal(sha(packed),manifest.sha256);
    const header = JSON.parse(raw.subarray(0,raw.indexOf(10)));
    assert.equal(header.count,manifest.forms);
    assert.ok(header.count>1000000);
    assert.equal(header.notice,manifest.notice);
    assert.throws(()=>engine.open(raw.subarray(0,-1)),/Incomplete/);
});

test('inflection and script normalization preserve distinctions and ambiguity',()=>{
    for (const text of ['रामस्य','रा॒मस्य॑','rā́masya','RĀMASYA'.normalize('NFD')]) {
        const [part] = best(text);
        assert.equal(part.form,'rAmasya');
        assert.ok(includes(part,'rAma','gen','sg','mas'));
        assert.ok(includes(part,'rAma','gen','sg','neu'));
    }
    assert.ok(includes(best('रामेण')[0],'rAma','ins','sg'));
    assert.equal(best('kfzRaH','slp1')[0].readings[0].stem,'kfzRa');
    assert.equal(best('kṛṣṇaḥ')[0].form,'kfzRas');
    assert.equal(best('योगी')[0].readings[0].stem,'yogin');
    assert.ok(includes(best('अहम्')[0],'asmad','nom','sg'));
});

test('verbs, participles, indeclinables and preverbs',()=>{
    const [verb] = best('gacchati');
    assert.ok(includes(verb,'gam','pr','class1','para','sg','trd'));
    assert.ok(includes(verb,'gacCat','ppr','loc'));
    assert.ok(includes(best('अगच्छत्')[0],'gam','im'));
    assert.ok(includes(best('गतः')[0],'gata','ppp'));
    assert.ok(includes(best('कृत्वा')[0],'kf#1','abs'));
    assert.ok(includes(best('इति')[0],'iti','uf'));
    const prefixed = best('आगच्छति');
    assert.equal(prefixed[0].kind,'prefix');
    assert.deepEqual(stems(prefixed),['A','gam']);
});

test('sandhi across spaces and avagraha with source ranges',()=>{
    for (const text of ['रामो वनं गच्छति','rāmo vanaṃ gacchati','rāmo vanaṁ gacchati']) {
        const path = best(text);
        assert.deepEqual(forms(path),['rAmas','vanam','gacCati']);
        assert.deepEqual(stems(path),['rAma','vana','gam']);
        assert.equal(path[0].rule.left,'as');
        assert.equal(path[1].rule.a,'M');
        assert.deepEqual(Array.from(path,p=>text.slice(p.start,p.end)),text.split(' '));
    }
    for (const text of ["rāmo'sti",'rāmo’sti','रामोऽस्ति']) assert.deepEqual(forms(best(text)),['rAmas','asti']);
    assert.deepEqual(stems(best('सोऽहम्')),['tad','asmad']);
    assert.deepEqual(forms(best('नमस्ते')),['namas','te']);
    assert.deepEqual(forms(best('अहं ब्रह्मास्मि')),['aham','brahma','asmi']);
    assert.equal(best('रामो। वनम्')[0].rule,undefined);
});

test('compound members, restored onsets, nested compounds and ranked alternatives',()=>{
    const temple = best('देवालयः');
    assert.deepEqual(forms(temple),['deva','Alayas']);
    assert.equal(temple[0].kind,'compound');
    assert.equal(temple[0].rule.right,'A');
    assert.deepEqual(stems(best('भगवद्गीता')),['Bagavat','gItA']);
    assert.deepEqual(stems(best('वागीशः')),['vAc','ISa']);
    assert.deepEqual(stems(best('योगश्चित्तवृत्तिनिरोधः')),['yoga','citta','vftti','niroDa']);
    const paths = analyse('महर्षिः');
    assert.deepEqual(forms(paths[0]),['maharzis']);
    assert.ok(paths.some(p=>forms(p).join('+')==='mahA+fzis'));
    assert.ok(analyse('तत्त्वम्').some(p=>forms(p).join('+')==='tat+tvam'));
    assert.ok(analyse('देवालयः महर्षिः').length<=5);
});

test('unknowns preserve adjacent results and oversized tokens are bounded',()=>{
    assert.equal(analyse(' । 123 ॥').length,0);
    const path = best('रामस्य xyz रामेण');
    assert.deepEqual(stems(path),['rAma',undefined,'rAma']);
    assert.equal(path[1].kind,'unknown');
    assert.equal(best('a'.repeat(10000))[0].kind,'unknown');
});

test('worker loads only static assets, accepts early requests and reports fetch failures',async()=>{
    async function run(ok) {
        const urls = [], messages = [];
        const ctx = vm.createContext({TextDecoder,Response,DecompressionStream,
            importScripts(...files) {
                for (const url of files) {
                    urls.push(url);
                    vm.runInContext(read(url.split('?')[0].slice(8)).toString(),ctx);
                }
            },
            async fetch(url) {
                urls.push(url);
                return new Response(packed,{status:ok ? 200 : 404});
            },
            postMessage(message){ messages.push(message); }, onmessage:null
        });
        vm.runInContext(read('kosha-worker.js').toString(),ctx);
        await ctx.onmessage({data:{text:'रामस्य'}});
        assert.deepEqual(urls,['/static/offline-data.js?v=2','/static/transliteration-engine.js','/static/kosha-morphology.js?v=2','/static/morphology/forms-v1.bin']);
        return messages;
    }
    const [ready,result] = await run(true);
    assert.equal(ready.type,'ready');
    assert.equal(result.type,'result');
    assert.equal(result.paths[0][0].readings[0].stem,'rAma');
    assert.equal((await run(false))[0].type,'error');
});

test('teaching tables match Heritage stems, cases, tenses, persons and numbers',()=>{
    const tables=vm.runInNewContext(data('examples.js').toString()+'\nkoshaTables');
    for(const [key,rows] of Object.entries(tables)){
        for(const [row,forms] of Object.entries(rows)){
            const verb=/[012]$/.test(row);
            const tags=verb ? [row.slice(0,-1),['trd','snd','fst'][row.at(-1)],'para'] : [row];
            forms.forEach((word,n)=>{
                if(!word) return;
                assert.ok(index.lookup(word).some(r=>r.stem.split('#')[0]===key &&
                    [...tags,['sg','du','pl'][n]].every(tag=>r.features.includes(tag))),key+' '+row+' '+word);
            });
        }
    }
});
