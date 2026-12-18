'use strict';
importScripts('/static/transliteration-engine.js','/static/kosha-morphology.js?v=1');

async function load(){
    const response=await fetch('/static/morphology/forms-v1.bin');
    if (!response.ok) throw Error('Index unavailable');
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    return KoshaMorphology.open(bytes);
}

const index=load();
index.then(()=>postMessage({type:'ready'}),()=>postMessage({type:'error'}));
onmessage=async ({data})=>{
    try {
        const paths=KoshaMorphology.analyse(await index,data.text,data.scheme);
        postMessage({type:'result',paths});
    } catch {
        postMessage({type:'error'});
    }
};
