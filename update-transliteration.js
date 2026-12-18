const fs = require('node:fs');
const path = require('node:path');
const {convert, render} = require('./word-transliteration');
const root = path.join(__dirname, 'word');
const write = process.argv.includes('--write');
const groups = new Map();
for (const entry of require('./dictionary.json')) {
  if (!groups.has(entry.key1)) groups.set(entry.key1, []);
  groups.get(entry.key1).push(entry);
}
const labels = new Map();
let scanned = 0, changed = 0, errors = 0;
function save(file, old, html) {
  scanned++;
  if (old === html) return;
  changed++;
  if (!write) return;
  const temp = file + '.translit-' + process.pid;
  const stat = fs.statSync(file);
  fs.writeFileSync(temp, html, {flag:'wx'});
  fs.chownSync(temp, stat.uid, stat.gid);
  fs.chmodSync(temp, stat.mode);
  fs.renameSync(temp, file);
  if (fs.readFileSync(file, 'utf8') !== html) throw Error('Readback failed');
}
function repair(old, slug) {
  const key = old.match(/<\/span> (\S+)<\/h1>/)?.[1];
  if (!groups.has(key) || key.toLowerCase().replace(/[^a-z0-9-]/g,'-') !== slug) throw Error('Unknown key ' + key);
  const {iast, deva} = convert(key);
  const {html, description} = render(groups.get(key));
  const body = old.match(/<div>([\s\S]*)<\/div>/)[1];
  const outside = s => s.replace(/<span class="s">[\s\S]*?(?:<\/s>|<\/span><\/span>)/g,'#');
  if (outside(body) !== outside(html)) throw Error('Definition mismatch');
  const title = iast + ' (' + deva + ')';
  const result = old.replace(/<title>.*? - Sanskrit Meaning/, () => '<title>' + title + ' - Sanskrit Meaning')
    .replace(/<meta name="description" content=".*">/, () => '<meta name="description" content="' + title + ': ' + description.slice(0,150).replace(/"/g,"'") + '">')
    .replace(/<h1>.*<\/h1>/, () => '<h1>' + iast + ' <span style="color:#666">| ' + deva + ' |</span> ' + key + '</h1>')
    .replace(/<div>[\s\S]*<\/div>/, () => '<div>' + html + '</div>')
    .replace(/(<script type="application\/ld\+json">\s*)([\s\S]*?)(\s*<\/script>)/, (_, start, json, end) => {
      const data = JSON.parse(json);
      data.name = iast;
      data.alternateName = [key, deva];
      data.description = description.slice(0,500);
      return start + JSON.stringify(data,null,2) + end;
    });
  if (!result.includes('<title>' + title) || !result.includes('<meta name="description" content="' + title)) throw Error('Missing metadata');
  JSON.parse(result.split('<script type="application/ld+json">')[1].split('</script>')[0]);
  if (/\| [^|<>]*[a-zA-Z][^|<>]* \|<\/span>/.test(result)) throw Error("Latin letter in Devanagari");
  labels.set(slug, iast + ' | ' + deva);
  return result;
}
const files = fs.readdirSync(root,{withFileTypes:true});
for (const dir of files) {
  if (!dir.isDirectory()) continue;
  const file = path.join(root,dir.name,'index.html');
  try {
    const old = fs.readFileSync(file,'utf8');
    const html = repair(old,dir.name);
    if (repair(html,dir.name) !== html) throw Error('Not idempotent');
    save(file,old,html);
  } catch(e) {
    if (++errors <= 15) console.error(dir.name,e.message);
  }
  if ((scanned+errors)%20000 === 0) console.log({scanned,changed,errors});
}
for (const entry of files.filter(f=>f.name.endsWith('.html'))) {
  const file = path.join(root, entry.name);
  const old = fs.readFileSync(file,'utf8');
  save(file,old,old.replace(/(<a href="\/word\/([^/"]+)\/">)[^<]*(<\/a>)/g,
    (all,start,slug,end) => labels.has(slug) ? start + labels.get(slug) + end : all));
}
console.log({write,scanned,changed,unchanged:scanned-changed,errors});
if (errors) process.exitCode = 1;
