"""Bounded-memory SQLite index for the Node renderer. Run from repository root."""
import hashlib, json, os, re, sqlite3, sys, subprocess, datetime
from pathlib import Path
from html import unescape

root = Path(__file__).resolve().parents[1]
os.chdir(root)
cache = root.parent / 'tripura-data'
cache.mkdir(exist_ok=True)
codes = 'ap90 ben md bhs wil shs yat cae mw72'.split()
base = 'https://raw.githubusercontent.com/sanskrit-lexicon/csl-orig/master/v02/'
action = sys.argv[1]
if action == 'fetch':
    for code in codes:
        for ext in ['.txt','header.xml']:
            file = cache / (code+ext)
            if not file.exists() or '--refresh' in sys.argv:
                temp = file.with_suffix('.partial')
                subprocess.run(['curl','-fsSL','--retry','2','--max-time','180',base+code+'/'+file.name,'-o',temp],check=True)
                temp.replace(file)
    sys.exit()

db = sqlite3.connect(cache/'index.sqlite')
db.execute('pragma temp_store=file')
db.execute('pragma cache_size=-16000')
def emit():
    for slug, records in db.execute("""select slug,json_group_array(json_object('key',key,'entries',json(entries),'refs',json(refs))) from matched group by slug order by slug"""):
        print('["'+slug+'",'+records+']',flush=False)
if action == 'keys':
    for key, in db.execute('select key from matched'): print(key)
    sys.exit()
if action in ('stream','preview'):
    if action == "preview":
        db.execute("""create temp table matched as select * from main.matched where slug in (select distinct slug from main.matched order by case when slug in ('sakti','siva','tantra','agama','darma','mantra','bagabakta','a') then 0 else 1 end, (rowid*7919)%194083 limit 100)""")
    emit()
    sys.exit()

def entries():
    block = ''
    with open('dictionary.json') as f:
        for line in f:
            if line.startswith('  {'):
                block = line
            elif line.startswith('  }'):
                e = json.loads(block+'}')
                k = e['key1']
                if k:
                    yield re.sub('[^a-z0-9-]','-',k.lower()), k, e['body'], e['id']
            else:
                block += line

def records(code):
    with open(cache/(code+'.txt')) as f:
        for line in f:
            if not line.startswith('<L>'): continue
            m = re.match(r'<L>([^<]+)<pc>([^<]+)<k1>([^<]+)<',line)
            body = []
            for part in f:
                if part.startswith('<LEND>'): break
                if part.startswith('<L>'): raise ValueError(part)
                if not part.startswith((';','[Page','<H>')): body.append(part)
            if not m: continue
            ident,page,key = m.groups()
            raw = ''.join(body)
            s = re.sub(r'<[^>]+>|\[Page[^\]]*\]','',raw)
            s = re.sub(r'(?<=\w)-\s*\n(?=\w)','',s)
            s = re.sub(r'\{([%@!+^])(.+?)\1\}',r'\2',s,flags=re.S)
            s = ' '.join(unescape(s).replace('¦',' ').replace('.²',' ').split())
            if s: yield key,code,ident,page,s,raw

if action == 'parse':
    manifest = {}
    db.execute('begin')
    for table in ('mw','sources','matched'):
        db.execute('drop table if exists '+table)
    db.execute('create table mw(slug,key,body,id)')
    db.executemany('insert into mw values(?,?,?,?)',entries())
    db.execute('create index mw_key on mw(key)')
    db.execute('create table sources(key,code,id,page,body,raw)')
    for code in codes:
        header = (cache/(code+'header.xml')).read_text()
        if 'creativecommons.org/licenses/by-nc-sa/3.0/' not in header or 'Copyright © 2014 The Sanskrit Library and Thomas Malten' not in header:
            raise ValueError('Review license for '+code)
        for name in (code+'.txt',code+'header.xml'):
            p = cache/name
            manifest[name] = dict(url=base+code+'/'+name,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),retrieved=datetime.datetime.fromtimestamp(p.stat().st_mtime,datetime.timezone.utc).isoformat())
        count = db.executemany('insert into sources values(?,?,?,?,?,?)',records(code)).rowcount
        if count < 5000: raise ValueError(code)
        print(code,count,flush=True)
    db.execute('create index sources_key on sources(key)')
    db.commit()
    (cache/'manifest.json').write_text(json.dumps(manifest,indent=2))
elif action == 'match':
    db.execute('begin')
    db.execute('drop table if exists matched')
    db.execute("""create table matched as select slug,key,json_group_array(json_object('body',body,'id',id)) entries,
      (select json_group_array(json_array(code,id,page,body)) from sources s where s.key=m.key) refs
      from mw m group by key""")
    db.execute('create index matched_slug on matched(slug,key)')
    db.commit()
    print(db.execute("select count(*),count(distinct slug),sum(refs!='[]') from matched").fetchone())
    with open(cache/'review.jsonl','w') as out:
        for row in db.execute("""select s.key,code,id from sources s where not exists(select 1 from matched where slug=lower(s.key) and key=s.key)
        and exists(select 1 from matched where slug=lower(s.key))"""):
            print(json.dumps(row),file=out)
