'use strict';
importScripts('/static/offline-data.js?v=1','/static/transliteration-engine.js','/static/kosha-morphology.js?v=1');

const index=loadKoshaData('forms','/static/morphology/forms-v1.bin',async response=>{
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    return KoshaMorphology.open(bytes);
});
index.then(()=>postMessage({type:'ready'}),()=>postMessage({type:'error'}));
onmessage=async ({data})=>{
    try {
        const paths=KoshaMorphology.analyse(await index,data.text,data.scheme);
        postMessage({type:'result',paths});
    } catch {
        postMessage({type:'error'});
    }
};
