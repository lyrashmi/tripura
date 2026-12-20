'use strict';
importScripts('/static/offline-data.js?v=2','/static/transliteration-engine.js');
let dict;
const exact = new Map();
const DEF_CAP = 25;
function stripAccents(k) { return String(k == null ? '' : k).replace(/[\/\\]/g, ''); }
function cleanKey(k) { return slpToIast(stripAccents(k)); }
function norm(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}
function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function scanDefinitions(pats) {
    var parts = [];
    for (var i = 0; i < pats.length; i++) {
        var p = String(pats[i] || '').trim();
        if (p && parts.indexOf(p) === -1) parts.push(p);
    }
    if (!parts.length) return [];
    var re = new RegExp(parts.map(escapeRe).join('|'), 'i');
    var res = [];
    for (var j = 0; j < dict.length && res.length < DEF_CAP; j++) {
        var b = dict[j].body;
        if (b && re.test(b)) res.push(j);
    }
    return res;
}


// SLP1 transliteration is character-wise. Fold each letter just once.
const folded = Array.from({length:128},(_,i)=>norm(slpToIast(String.fromCharCode(i))));
function indexEntries(entries) {
    if (!Array.isArray(entries) || !entries.length) throw Error('Invalid dictionary');
    dict = entries;
    for (let i=0;i<dict.length;i++) {
        const e=dict[i], src=stripAccents(e.key1 || e.key2);
        if (src) {
            if (!exact.has(src)) exact.set(src,[]);
            exact.get(src).push(i);
        }
        let text='';
        for (const ch of src) text+=folded[ch.codePointAt(0)] ?? norm(slpToIast(ch));
        e._n=text;
        e._cont=!!(i && !e.hom && e.key1 && e.key1===dict[i-1].key1);
    }
    postMessage({type:'ready',count:dict.length,keys:[...exact.keys()]});
}
onmessage=async ({data})=>{
    const {type,id,key,q1,q2,pats,cap}=data;
    if(type==='init'){
        try {
            await loadKoshaData('dictionary',data.url,async response=>{
                indexEntries(await response.json());
                return true;
            });
        } catch { postMessage({type:'error'}); }
        return;
    }
    if(type==='gloss'){
        postMessage({type,id,bodies:(exact.get(key)||[]).slice(0,8).map(i=>dict[i].body)});
        return;
    }
    let rows=[], definitions=[];
    if(type==='exact') rows=exact.get(key)||[];
    else {
        const subs=[];
        for(let i=0;i<dict.length && rows.length+subs.length<cap;i++){
            const n=dict[i]._n;
            if((q1 && n.startsWith(q1)) || (q2 && n.startsWith(q2))) rows.push(i);
            else if((q1 && n.includes(q1)) || (q2 && n.includes(q2))) subs.push(i);
        }
        rows.push(...subs);
        if(rows.length<=10 && pats.length) definitions=scanDefinitions(pats);
    }
    postMessage({type,id,entries:rows.map(i=>dict[i]),definitions:definitions.map(i=>dict[i])});
};
