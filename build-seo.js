const fs = require('node:fs');
const {spawn,execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {page,slugOf,shell,link} = require('./enrichment/page');
process.chdir(__dirname);
const base = '../tripura-data/';
const check = process.argv.includes('--check');
const preview = process.argv.includes('--preview');
const out = base+(preview?'preview':'stage');
const known = new Set(execFileSync('python3',['enrichment/index.py','keys'],{encoding:'utf8',maxBuffer:8000000}).trim().split('\n'));
if(known.size!==194083) throw Error('Check dictionary size before publishing');
const stats={sources:{},headwords:0,pages:0,notes:0,review:0};
const extra=Object.create(null);
if(fs.existsSync(base+'approved.jsonl')) {
  for(const line of fs.readFileSync(base+'approved.jsonl','utf8').trim().split('\n').filter(Boolean)){
    const row=JSON.parse(line);
    if(!known.has(row.key)||!row.approved||!row.tradition||!row.text||!row.credit||!row.license||new URL(row.url).protocol!=='https:') throw Error('Invalid approved note');
    (extra[row.key]??=[]).push(row);
  }
}
fs.mkdirSync(out+'/word',{recursive:true});
const previous = fs.existsSync(out+'/hashes.json') ? JSON.parse(fs.readFileSync(out+'/hashes.json')) : {};
const review=check ? {write(){},end(){}} : fs.createWriteStream(out+'/review.jsonl');
const listings={}, hashes={}, maps=[];
const prior=fs.existsSync(base+'live.json')?JSON.parse(fs.readFileSync(base+'live.json')):{};
const today=new Date().toISOString().slice(0,10);
function save(file,html){
  const hash=createHash('sha256').update(html).digest('hex');
  hashes[file]=[hash,prior[file]?.[0]===hash?prior[file][1]:today];
  if(check) {
    if(previous[file]?.[0]!==hash) throw Error('Non-reproducible output '+file);
    return;
  }
  const target=out+'/'+file;
  if(previous[file]?.[0]===hash && fs.existsSync(target)) return;
  if(fs.existsSync(target)&&fs.readFileSync(target,'utf8')===html)return;
  fs.writeFileSync(target+'.tmp',html,{mode:0o644});
  fs.renameSync(target+'.tmp',target);
}
async function run(){
  const proc=spawn('python3',['enrichment/index.py',preview?'preview':'stream'],{stdio:['ignore','pipe','inherit']});
  const done=new Promise(resolve=>proc.on('close',resolve));
  let n=0,total=0;
  for await(const line of require('node:readline').createInterface({input:proc.stdout})){
    const [slug,rows]=JSON.parse(line);
    if(!/^[a-z][a-z-]*$/.test(slug)||rows.some(r=>slugOf(r.key)!==slug))throw Error(slug);
    const html=page(slug,rows,stats,known,row=>{review.write(JSON.stringify(row)+'\n');stats.review++;},extra);
    const file='word/'+slug+'/index.html';
    if(!check && (!previous[file] || !fs.existsSync(out+'/word/'+slug))) fs.mkdirSync(out+'/word/'+slug,{recursive:true});
    save(file,html);
    maps.push('<url><loc>https://tripura.io/word/'+slug+'/</loc><lastmod>'+hashes[file][1]+'</lastmod></url>');
    (listings[slug[0]]??=[]).push(...rows.map(r=>'<li>'+link(r.key)+'</li>'));
    total+=rows.length;
    if(++n%20000===0)console.log(n);
  }
  review.end();
  if(await done || n!==(preview?100:176833)||(!preview&&total!==known.size))throw Error('Incomplete build '+n);
  const links=[];
  for(const [letter,items] of Object.entries(listings)){
    const title='Sanskrit words · '+letter.toUpperCase()+' · '+items.length;
    const file='word/'+letter+'.html';
    save(file,shell(title,'https://tripura.io/'+file,title,'<h1>'+title+'</h1><ul>'+items.join('\n')+'</ul>'));
    links.push('<li><a href="/'+file+'">'+letter.toUpperCase()+'</a> · '+items.length+'</li>');
  }
  save('word/index.html',shell('Sanskrit dictionary','https://tripura.io/word/','Browse Sanskrit headwords','<h1>Browse Sanskrit words</h1><ul>'+links.join('')+'</ul>'));
  const xml=(tag,body)=>'<?xml version="1.0" encoding="UTF-8"?>\n<'+tag+' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+body+'\n</'+tag+'>';
  const index=['sitemap-static.xml'];
  for(let i=0;i<n;i+=10000){
    const file='sitemap-'+i/10000+'.xml';
    index.push(file);
    save(file,xml('urlset',maps.slice(i,i+10000).join('\n')));
  }
  const staticMap=fs.readFileSync('sitemap-static.xml','utf8').replace(/https:\/\/tripura.io\/word(\/[a-z])?<\/loc>/g,(_,s)=>'https://tripura.io/word'+(s?s+'.html':'/')+'</loc>');
  save('sitemap-static.xml',staticMap);
  save('sitemap.xml',xml('sitemapindex',index.map(f=>'<sitemap><loc>https://tripura.io/'+f+'</loc></sitemap>').join('\n')));
  if(check) return console.log('Reproduced',Object.keys(hashes).length,'files');
  fs.writeFileSync(out+'/hashes.json',JSON.stringify(hashes));
  fs.writeFileSync(out+'/stats.json',JSON.stringify(stats));
  console.log(n,total,stats);
}
run().catch(e=>{console.error(e);process.exit(1);});
