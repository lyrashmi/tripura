"""Verify every staged page before exchanging the live and staged directories."""
from pathlib import Path
import ctypes, hashlib, json, os, re, shutil, sqlite3, sys, time
from xml.etree import ElementTree as ET

root = Path(__file__).resolve().parents[1]
cache = root.parent/'tripura-data'
stage = cache/'stage'
os.chdir(root)

def require(condition, detail):
    if not condition: raise ValueError(detail)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def update_shell(data, fragment):
    """Replace only the old presentation block. Keep all crawler-visible content."""
    marker = b'<style>body'
    end = b'</style></head>\n<body>'
    header = b'<header class="tripura">'
    if fragment + b'</head>\n<body class="words">' + header in data:
        return data
    # Already-themed releases only need the versioned stylesheet URL changed.
    if b'<body class="words">' + header in data:
        pattern = rb'<link rel="stylesheet" href="/static/sanskrit-lookup\.css\?v=\d+">'
        require(len(re.findall(pattern, data)) == 1, 'unexpected word stylesheet')
        return re.sub(pattern, fragment.splitlines()[0], data, count=1)
    require(data.count(marker)==1 and data.count(end+header)==1, 'unexpected word template')
    head, rest = data.split(marker, 1)
    if b'sanskrit-lookup' in head:
        start = head.index(b'<link rel="stylesheet" href="/static/sanskrit-lookup.css?v=')
        old = head[start:]
        require(re.sub(rb'lookup\.css\?v=\d+', b'lookup.css', old) ==
                re.sub(rb'lookup\.css\?v=\d+', b'lookup.css', fragment), 'unexpected lookup assets')
        head = head[:start]
    style, content = rest.split(end, 1)
    require(b'<' not in style, 'unexpected markup in stylesheet')
    return head + fragment + b'</head>\n<body class="words">' + content

def stage_lookup():
    """Add the same head fragment as page.js without regenerating dictionary content."""
    fragment = (root/'enrichment/lookup.html').read_bytes()
    require((cache/'index.sqlite').is_file(), 'missing verification database')
    require(not stage.exists(), 'another dictionary release is staged')
    entries = json.loads((cache/'live.json').read_text())
    require(sum(name.startswith('word/') for name in entries)==176860, 'unexpected page count')
    if fragment + b'</head>\n<body class="words">' in (root/'word/index.html').read_bytes():
        raise ValueError('word theme already installed')
    space = os.statvfs(cache)
    # Reserve room for directories, block rounding and normal VPS activity.
    size = sum((root/name).stat().st_size for name in entries)
    require(space.f_bavail*space.f_frsize > size + 3*1024**3, 'insufficient staging space')
    require(space.f_favail > 360000, 'insufficient staging inodes')
    stage.mkdir()
    changed = 0
    for name, record in entries.items():
        require(re.fullmatch(r'word/(?:[a-z-]+/index|[a-z]|index)\.html|sitemap(?:-static|-\d+)?\.xml',name),name)
        source = root/name
        data = source.read_bytes()
        require(hashlib.sha256(data).hexdigest()==record[0], 'changed since last publish: '+name)
        target = stage/name
        target.parent.mkdir(parents=True,exist_ok=True)
        if name.startswith('word/'):
            updated = update_shell(data, fragment)
            if updated != data:
                data = updated
                record[0] = hashlib.sha256(data).hexdigest()
                changed += 1
        target.write_bytes(data)
        if changed and changed%40000==0: print('staged',changed,flush=True)
    (stage/'hashes.json').write_text(json.dumps(entries))
    print('Updated theme and lookup on',changed,'pages',flush=True)

def verify(folder):
    expected = json.loads((stage/'hashes.json').read_text())
    db = sqlite3.connect(cache/'index.sqlite')
    keys = dict(db.execute('select key,slug from matched'))
    require(len(keys)==194083,'key count')
    slugs = set(keys.values())
    require(len(slugs)==176833,'slug count')
    require(set(os.listdir(folder/'word')) == slugs | {x+'.html' for x in 'abcdefghijklmnopqrstuvwxyz'} | {'index.html'},'unexpected paths')
    require(set(os.listdir('word'))==set(os.listdir(folder/'word')),'live URL mismatch')
    found, listed = set(),set()
    for i,(name,(sha,date)) in enumerate(expected.items()):
        p=folder/name
        data=p.read_bytes()
        require(hashlib.sha256(data).hexdigest()==sha,name)
        if not name.startswith('word/'): continue
        html=data.decode()
        require(html.count('/static/sanskrit-lookup.js?')==1, name)
        header, _, content = html.partition('<main>')
        require('<a class="search" href="/kosha">Search Tripura Koṣa →</a>' in header
                and '<a href="/">Explore all tools →</a>' in header
                and '<a href="/kosha">Search Tripura Koṣa</a>' in content, name)
        for slug,key in re.findall(r'href="/word/([^/]+)/#term-([^"]+)"',html):
            key=key.replace('_7C','|')
            require(keys.get(key)==slug,(slug,key))
            if name.count('/')==1: listed.add(key)
        if name.count('/')==1: continue
        url='https://tripura.io/word/'+p.parent.name+'/'
        require('rel="canonical" href="'+url+'"' in html,name)
        terms=json.loads(html.split('<script type="application/ld+json">')[1].split('</script>')[0])['@graph']
        require(len(terms)==html.count('<article id='),name)
        for t in terms:
            key,deva=t['alternateName']
            require(keys[key]==p.parent.name and not re.search('[a-zA-Z]',deva),key)
            require(t['url'].startswith(url+'#') and 'id="'+t['url'].split('#')[1]+'"' in html,key)
            require(key not in found,key)
            found.add(key)
        if i and i%40000==0: print('verified',i,flush=True)
    require(found==listed==set(keys),'missing term or listing')
    def locs(p): return [e.text for e in ET.parse(p).iterfind('.//{*}loc')]
    urls=[]
    for url in locs(folder/'sitemap.xml'):
        urls.extend(locs(folder/url.split('/')[-1]))
    require(len(urls)==len(set(urls)),'duplicate sitemap URLs')
    require({u.split('/')[-2] for u in urls if re.fullmatch('https://tripura.io/word/[a-z-]+/',u)}==slugs,'sitemap coverage')
    print('Verified',len(found),'terms and',len(slugs),'URLs',flush=True)

def exchange(a,b):
    libc=ctypes.CDLL(None,use_errno=True)
    if libc.renameat2(-100,os.fsencode(a),-100,os.fsencode(b),2):
        raise OSError(ctypes.get_errno(), 'Directory exchange failed')

def publish():
    backup=cache/('backup-'+str(time.time_ns()))
    backup.mkdir()
    for p in root.glob('sitemap*.xml'): shutil.copy2(p,backup/p.name)
    if (cache/'live.json').exists(): shutil.copy2(cache/'live.json',backup/'live.json')
    exchange(root/'word',stage/'word')
    try:
        for p in sorted(stage.glob('sitemap*.xml')):
            os.replace(p,root/p.name)
        for name in ['a','sakti','bagabakta','darma','siva']:
            f='word/'+name+'/index.html'
            require(digest(root/f)==json.loads((stage/'hashes.json').read_text())[f][0],name)
        shutil.copy2(stage/'hashes.json',cache/'live.json')
    except BaseException:
        exchange(root/'word',stage/'word')
        for p in backup.glob('sitemap*.xml'): shutil.copy2(p,root/p.name)
        raise
    (stage/'word').rename(backup/'word')
    stage.rename(cache/('release-'+str(time.time_ns())))
    print('Previous site saved in',backup)

if __name__=='__main__':
    if sys.argv[1]=='lookup':
        stage_lookup()
    verify(stage)
    if sys.argv[1] in ('publish','lookup'): publish()
