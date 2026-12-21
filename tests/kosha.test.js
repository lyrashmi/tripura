const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ctx = { URL };
for (const name of ['transliteration-engine','kosha-search','kosha-glossary'])
    vm.runInNewContext(fs.readFileSync(require.resolve('../static/'+name+'.js'),'utf8'),ctx);
const page = fs.readFileSync(require.resolve('../kosha.html'),'utf8');
vm.runInNewContext(page.slice(page.indexOf('function stripAccents'),page.indexOf('function collapseSpaces')),ctx);

test('exact search preserves script distinctions and ambiguous SLP1',()=>{
    const index = new Set(['rama','rAma','rAmA','Siva','siva','Darma','kfzRa','yoga','yogin']);
    for (const [raw,key] of [['rama','rama'],['rāma','rAma'],['RĀMĀ','rAmA'],['राम','rAma'],
        ['dharma','Darma'],['kfzRa','kfzRa'],['kṛṣṇa','kfzRa'],['योग','yoga'],['śiva','Siva']]) {
        const {primary,alternate}=ctx.exactKeys(raw.normalize('NFD'),index);
        assert.equal(primary || alternate,key);
    }
    const keys=ctx.exactKeys('Siva',index);
    assert.equal(keys.primary,'siva');
    assert.equal(keys.alternate,'Siva');
    assert.equal(ctx.exactKeys('yog',index).primary,null);
});

test('share links preserve input and clear obsolete parameters',()=>{
    const base='https://tripura.io/kosha?other=1#top';
    const link=ctx.searchUrl(base,'Siva',true,true);
    assert.equal(link,'https://tripura.io/kosha?other=1&q=Siva&exact=1&scheme=slp1#top');
    for (const q of ['योग','śiva','a&b+%']) {
        const params=new URL(ctx.searchUrl(link,q,false,false)).searchParams;
        assert.equal(params.get('q'),q);
        assert.ok(!params.has('exact') && !params.has('scheme'));
    }
    assert.equal(ctx.searchUrl(link,'',false,false),base);
});

test('glossary respects markup, case, nested gender labels and references',()=>{
    assert.equal(ctx.mwMeaning('ab','Nom.'),'Nominal verb');
    assert.equal(ctx.mwMeaning('ab','nom.'),'Nominative');
    assert.match(ctx.mwMeaning('lex','mf(ā)n.'),/feminine/);
    assert.equal(ctx.mwMeaning('ls','RV. 1.1.1'),'Ṛgveda');
    assert.equal(ctx.mwMeaning('lang','Gk.'),'Greek');
    assert.equal(ctx.mwMeaning('ab','RV.'),'');
    assert.equal(ctx.mwMeaning('ls','unknown'),'');
});

test('Tools start closed and map analyser tags to teaching tables', () => {
    assert.equal(page.match(/<details class="panel pad kosha-tool">/g).length,3);
    const read = name => fs.readFileSync(require.resolve('../static/'+name+'.js'),'utf8');
    const {lessons,tables} = vm.runInNewContext(read('kosha-lessons')+read('morphology/examples')+
        '\n({lessons:koshaLessons,tables:koshaTables})');
    assert.equal(lessons.ganas.length,10);
    assert.equal(lessons.lakaras.length,10);
    assert.equal(lessons.route('ins','rAma'),'#tools?case=3&noun=rAma');
    assert.equal(lessons.route('class10'),'#tools?gana=10');
    assert.equal(lessons.route('pr','gam'),'#tools?lakara=lat&root=gam');
    assert.equal(lessons.route('type1'),undefined);
    for(const key of lessons.nouns)
        for(const tag of lessons.cases) assert.equal(tables[key][tag].filter(Boolean).length,3);
    for(const key of lessons.roots)
        for(let i=0;i<3;i++) assert.equal(tables[key]['pr'+i].filter(Boolean).length,3);
    assert.equal(tables.kf.pr0[1],'kurutas');
});
