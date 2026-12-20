const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fixture() {
    const saved = new Map();
    const cache = {
        match: async key=>saved.get(key)?.clone(),
        put: async (key,value)=>saved.set(key,value),
        delete: async key=>saved.delete(typeof key==='string' ? key : key.path),
        keys: async ()=>Array.from(saved.keys(),key=>({path:key,url:new URL(key,'https://tripura.io').href}))
    };
    let downloads=0;
    const context = {
        URL, location:{origin:'https://tripura.io'}, caches:{open:async()=>cache},
        fetch:async()=>new Response(JSON.stringify(++downloads))
    };
    vm.runInNewContext(fs.readFileSync(require.resolve('../static/offline-data.js'),'utf8'),context);
    return {saved,cache,context,load:(url,decode=r=>r.json())=>context.loadKoshaData('test',url,decode)};
}

test('cached data survives an interrupted replacement and can be used offline',async()=>{
    const {saved,context,load}=fixture();
    assert.equal(await load('/data?v=1'),1);
    await assert.rejects(load('/data?v=2',()=>{throw Error('Incomplete file');}));
    assert.equal(saved.size,1);
    const online=context.fetch;
    context.fetch=async()=>{throw Error('Offline');};
    assert.equal(await load('/data?v=1'),1);
    context.fetch=online;
    assert.equal(await load('/data?v=2'),3);
    assert.equal(saved.size,1);
    assert.ok(saved.has('/data?v=2'));
});

test('blocked storage and quota failures do not prevent online use',async()=>{
    const {cache,context,load}=fixture();
    cache.put=async()=>{throw Error('Full');};
    assert.equal(await load('/data'),1);
    context.caches.open=async()=>{throw Error('Blocked');};
    assert.equal(await load('/data'),2);
});
