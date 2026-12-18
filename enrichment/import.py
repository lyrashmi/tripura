"""Normalize reviewed third-party notes and glossary exports without scraping protected pages."""
import csv, json, os, sys
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse
import xml.etree.ElementTree as ET
import sqlite3

cache=Path(__file__).resolve().parents[2]/'tripura-data'
keys={r[0] for r in sqlite3.connect(cache/'index.sqlite').execute('select key from matched')}
class Notes(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows=[]
        self.current=None
    def handle_starttag(self,tag,attrs):
        if tag=='article':
            self.current={k[5:]:v for k,v in attrs if k.startswith('data-')}
            self.current['text']=''
    def handle_data(self,data):
        if self.current is not None: self.current['text']+=data
    def handle_endtag(self,tag):
        if tag=='article' and self.current is not None:
            self.rows.append(self.current)
            self.current=None

def read(path):
    with path.open(encoding='utf-8-sig') as f:
        if path.suffix=='.jsonl': yield from (json.loads(line) for line in f if line.strip())
        elif path.suffix=='.json': yield from json.load(f)
        elif path.suffix=='.csv': yield from csv.DictReader(f)
        elif path.suffix=='.xml':
            for n in ET.parse(f).iter('note'): yield dict(n.attrib,text=''.join(n.itertext()))
        elif path.suffix=='.html':
            parser=Notes()
            parser.feed(f.read())
            yield from parser.rows
        else: raise ValueError(path)

if len(sys.argv)<2: raise SystemExit('Specify all reviewed export files for this snapshot')
seen=set()
with (cache/'approved.tmp').open('w') as ok,(cache/'notes-review.jsonl').open('w') as review:
    for name in sys.argv[1:]:
        for row in read(Path(name)):
            url=urlparse(row.get('url',''))
            valid=(row.get('key') in keys and url.scheme=='https' and url.hostname
                   and all(str(row.get(k,'')).strip() for k in ('tradition','text','credit','license'))
                   and row.get('approved') in [True,'true'])
            if valid:
                marker=(row['key'],row['text'].strip().casefold())
                if marker in seen: continue
                seen.add(marker)
                row['approved']=True
            print(json.dumps(row,ensure_ascii=False),file=ok if valid else review)
if not seen: raise SystemExit('No approved notes. Existing snapshot preserved.')
os.replace(cache/'approved.tmp',cache/'approved.jsonl')
print(len(seen),'approved notes')
