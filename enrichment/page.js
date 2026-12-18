const lookup = require('node:fs').readFileSync(__dirname+'/lookup.html','utf8');
const {convert,render} = require('../word-transliteration');
const names = {
  ap90:'Apte · Practical Sanskrit-English Dictionary (1890)',
  ben:'Benfey · Sanskrit-English Dictionary', md:'Macdonell · Sanskrit-English Dictionary',
  wil:'Wilson · A Dictionary, Sanscrit and English', shs:'Śabda-Sāgara',
  yat:'Yates · Sanskrit and English Dictionary', cae:'Cappeller · Sanskrit-English Dictionary',
  mw72:'Monier-Williams (1872)', bhs:'Buddhism · Edgerton, Buddhist Hybrid Sanskrit Dictionary'
};
const notes = {
  Sakti:['Śāktism and Nyāya','Śabda-Sāgara illustrates divine power through Gaurī and Śiva, and Lakṣmī and Viṣṇu. In its account of Nyāya, the same word can describe a cause’s capacity to produce an effect.','shs','39245',['Siva','gOrI','lakzmI']],
  Siva:['Śaivism and Tantra','Wilson distinguishes the adjective meaning auspicious from the name of the deity. His account also identifies Śiva as a focus of worship for practitioners of Tantra.','wil','38413',['tantra','Sakti']],
  Agama:['Āgamas','Alongside the sense of arrival, Wilson records a scriptural use. An āgama can designate a sacred teaching understood as revealed, including texts on the worship of Śiva and Śakti.','wil','5061',['Siva','Sakti','tantra']],
  tantra:['Tantra','Śabda-Sāgara describes a class of ritual texts that teach formulas and practices of worship. It notes a recurring literary form, a dialogue between Śiva and Durgā.','shs','16984',['Siva','durgA','mantra']],
  mantra:['Vedic and Tantric practice','Wilson distinguishes hymns used at Vedic sacrifices from formulas used in Tantra. He also records formulas addressed to an individual deity.','wil','29508',['tantra','Siva']],
  Darma:['Buddhism','Edgerton distinguishes the teaching of the Buddha from several other uses of dharma. In discussions of perception, a dharma can be an object of mind, just as a visible form is an object of sight.','bhs','7706',['manas','rUpa']]
};
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const slugOf = k => k.toLowerCase().replace(/[^a-z0-9-]/g,'-');
const anchor = k => 'term-'+encodeURIComponent(k).replaceAll('%','_');
const label = k => {
  const {iast,deva} = convert(k);
  return iast+' · '+deva;
};
const link = k => '<a href="/word/'+slugOf(k)+'/#'+anchor(k)+'">'+label(k)+'</a>';
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{M}]/gu,'');
const credit = '<footer>Historical dictionary entries reflect the terminology of their editions. Adapted and transliterated from the <a href="https://www.sanskrit-lexicon.uni-koeln.de/">Cologne Digital Sanskrit Dictionaries</a>. Additional dictionary material and derived notes © 2014 The Sanskrit Library and Thomas Malten · <a rel="license" href="https://creativecommons.org/licenses/by-nc-sa/3.0/">CC BY-NC-SA 3.0</a>.</footer>';
function clean(text) {
  return text.replace(/\{c(\d+)c\}/g,'class $1').replace(/\{(\d+)\}/g,'$1.').replace(/\{v([IVX]+\.)v\}/g,'$1').replaceAll('🞄','').replace(/\{\{[^{}]*?->([^|{}]+)\|[^{}]*\}\}/g,'$1')
    .replace(/\{#([^{}]+?)#\}/g,(_,s)=>convert(s).iast)
    .replace(/\{([@%!+^])([^{}]*?)\1\}/g,'$2')
    .replace(/\.²/g,' ').replace(/\s+/g,' ').trim();
}
function shell(title,url,description,body,data='') {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(title)} | Tripura Koṣa</title>
<meta name="description" content="${esc(description.slice(0,170))}">
<link rel="canonical" href="${url}">
<meta name="viewport" content="width=device-width, initial-scale=1">
${lookup}<style>body{margin:0 auto 2rem;padding:0 1rem;max-width:48rem;font:1.13rem/1.65 Georgia,serif;color:#342920;overflow-wrap:anywhere}a,summary{color:#883c25}summary{cursor:pointer}article,footer,details{border-top:1px solid #ded5c9;padding:.65rem 0}article:target{border-top:3px solid #883c25}h1,h2,h3{line-height:1.35}h2{font-size:1.2rem}small,footer,code{font-size:.88rem;color:#695c50}aside{background:#faf5eb;padding:.1rem 1rem;margin:1rem 0}nav{margin:1rem 0}
.tripura{position:sticky;top:0;z-index:1;background:#fbf7ee;border-bottom:1px solid #dfc991;margin:0 -1rem 1rem;padding:.7rem 1rem;display:flex;align-items:center;gap:1rem}
.tripura a{color:#704c09;text-decoration:none}
.tripura .brand{font:600 1.55rem/1.1 'EB Garamond',Georgia,serif;letter-spacing:.01em}
.brand span{font-weight:400}
.tripura p{font-size:.94rem;line-height:1.35;margin:.2rem 0 0}
.tripura nav{display:flex;gap:.55rem;flex:none;margin:0 0 0 auto}
.tripura nav a{display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;padding:0 .85rem;border:1px solid #946b17;border-radius:.5rem;font:bold 1rem/1.25 Georgia,serif}
.tripura .search{background:#794309;color:white;border-color:#794309}
.tripura nav a:hover{background:#efe0bc}
.tripura .search:hover{background:#552d04}
.tripura a:focus-visible{outline:3px solid #15559b;outline-offset:3px}
html{scroll-padding-top:8rem}
@media(max-width:46rem){
 .tripura{display:block;text-align:center;padding:.5rem .75rem}
 .tripura nav{margin:.45rem auto 0;max-width:28rem}
 .tripura nav a{flex:1;padding:0 .25rem}
 .tripura nav .search{flex:1.25}
 html{scroll-padding-top:10rem}
}
@media(max-height:32rem){.tripura{position:static}html{scroll-padding-top:0}}
</style></head>
<body><header class="tripura">
<div><a class="brand" href="/">tripura<span>.io</span></a>
<p>Sanskrit tools for words, script, metre and Vedic time</p></div>
<nav aria-label="Tripura tools"><a class="search" href="/kosha">Search Tripura Koṣa →</a><a href="/">Explore all tools →</a></nav>
</header><main>${body}</main><p><a href="/kosha">Search Tripura Koṣa</a> · <a href="/word/">Browse all words</a></p>
${data ? '<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>' : ''}</body></html>`;
}
function page(slug,rows,stats,known,review,extra={}) {
  const url = 'https://tripura.io/word/'+slug+'/';
  const terms = [];
  let enriched = false;
  const titles = rows.map(r=>label(r.key));
  let body = rows.length>1 ? '<nav>'+rows.map(r=>link(r.key)).join(' &nbsp; / &nbsp; ')+'</nav>' : '';
  for (const {key,entries,refs} of rows) {
    const {iast,deva} = convert(key);
    const rendered = render(entries);
    const decode = s => s.replaceAll('&gt;','>').replaceAll('&amp;','&');
    const description = decode(rendered.description);
    const html = rendered.html;
    terms.push({'@type':'DefinedTerm',name:iast,alternateName:[key,deva],description:description.slice(0,500),url:url+'#'+anchor(key),inDefinedTermSet:'https://tripura.io/word/'});
    // The Cologne export uses non-HTML end tags such as </lex>. Retain
    // rendered Sanskrit and text without leaking unbalanced spans.
    const mw = html.split('<hr>').map(s=>esc(decode(s.replace(/<[^>]*>/g,'')))).join('<hr>');
    body += '<article id="'+anchor(key)+'"><h1>'+label(key)+' <code>'+key+'</code></h1><h2>Monier-Williams</h2>'+mw;
    const seen = new Set(entries.flatMap(e=>{ const s=norm(render([e]).description);return [s,s.replace(new RegExp('^'+norm(iast)), '')]; }));
    const note = notes[key];
    const related = new Set();
    if (note && refs.some(([c,i])=>c===note[2] && i===note[3])) {
      body += '<aside><h2>'+note[0]+'</h2><p>'+note[1]+'</p><small>'+names[note[2]]+' · entry '+note[3]+'</small></aside>';
      note[4].forEach(k=>related.add(k));
      stats.notes++;
    }
    for (const item of extra[key] || []) {
      body += '<aside><h2>'+esc(item.tradition)+'</h2><p>'+esc(item.text)+'</p><small><a href="'+esc(item.url)+'">'+esc(item.credit)+'</a> · '+esc(item.license)+'</small></aside>';
      stats.notes++;
    }
    let count=0;
    for (const [code,id,pc,raw] of refs) {
      let text;
      try { text = clean(raw); } catch (e) {
        if (!e.message.startsWith("Unconverted Sanskrit")) throw e;
        review([key,code,id,"encoding"]); continue;
      }
      const fingerprint = norm(text).replace(new RegExp('^'+norm(iast)), '');
      if (/[{}]|https?:\/\/|\[Page/.test(text)) {review([key,code,id,'markup']); continue;}
      if (seen.has(fingerprint) || !fingerprint) continue;
      seen.add(fingerprint);
      for(const [,k] of raw.matchAll(/\{#([a-zA-Z]+)#\}/g)) if(k!==key && k.length>2 && known.has(k)) related.add(k);
      const href='https://github.com/sanskrit-lexicon/csl-orig/blob/master/v02/'+code+'/'+code+'header.xml';
      body += '<details'+(count++===0?' open':'')+'><summary>'+names[code]+'</summary><p>'+esc(text)+'</p><small><a href="'+href+'">Edition and credits</a> · p. '+esc(pc)+' · entry '+esc(id)+'</small></details>';
      stats.sources[code]=(stats.sources[code]||0)+1;
    }
    if(count){stats.headwords++;enriched=true;}
    const links=[...related].filter(k=>known.has(k)).slice(0,6);
    if(links.length) body+='<nav>Related terms · '+links.map(link).join(' · ')+'</nav>';
    body+='</article>';
  }
  if(enriched){stats.pages++;body+=credit;}
  return shell(titles.join(' / ')+' — Sanskrit meanings',url,titles.join(', ')+' — '+terms[0].description,body,{'@context':'https://schema.org','@graph':terms});
}
module.exports={page,slugOf,shell,link,clean,anchor};
