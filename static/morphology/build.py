"""Rebuild the independently replaceable Koṣa morphology index with Python 3."""
import csv
import gzip
import hashlib
import json
import struct
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHS = 'https://scl.samsaadhanii.in/SKT/DATA/XML/'
LSO = 'https://raw.githubusercontent.com/sanskrit/data/e9a6e464dcac2e1f65e8ec97ce312e480741d2b7/learnsanskrit.org/'
SOURCES = {
    'SL_morph.xml.gz': (SHS+'SL_morph.xml.gz', '2ccd43069c14d9dd52302c5530f5f9b8488923c3de21d22bdfc4c8ebaeefbf32'),
    'SL_morph.dtd': (SHS+'SL_morph_dtd.txt', '19f55621fa9c41af3d12e936c7824d23029e451840a9a0844d0f196adc7ee105'),
    'LGPLLR.pdf': (SHS+'LGPLLR.pdf', '3e8bec0f1043a6382601342362c0e7d0fef86114510bf5806f7629ee04338996'),
    'sandhi-rules.csv': (LSO+'sandhi-rules.csv', '06054d32f2e1ff50a5f5a5d65098395cf1b0e573ef76ac4f46135a4fefb4fb31'),
    'CC0.txt': (LSO+'LICENSE', '51ae5c99cad8950559634b16ed57bbdcc2a178a834204265aea6b77a05de889e'),
}
NOTICE = 'Sanskrit Heritage 3.71 © Gérard Huet 1994-2025. LGPLLR. Indexed and reformatted by Tripura, 2026-12-18.'
OUT = HERE/'forms-v1.bin'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def features(node):
    # Preserve class and aorist subtype as well as each distinct analysis.
    result = [node.tag]
    for child in node.iter():
        if 'gn' in child.attrib:
            result.append(('type' if child.tag in ('aor','inj') else 'class')+child.attrib['gn'])
        if child is not node and (not len(child) or child.tag in ('pas','pfutp','ppr','pfut','ppft')):
            result.append(child.tag+(child.text or '').strip())
    return ' '.join(result)

def build():
    for name, (_, expected) in SOURCES.items():
        if digest(HERE/name) != expected:
            raise ValueError('Check provenance before updating '+name)
    forms, stems, tags = {}, {}, {}
    count = 0
    with gzip.open(HERE/'SL_morph.xml.gz') as stream:
        events = ET.iterparse(stream,events=('start','end'))
        _, root = next(events)
        for event, node in events:
            if event != 'end' or node.tag not in ('f','pv'):
                continue
            word = node.attrib['form'].replace('+','').replace('_','')
            if node.tag == 'pv':
                stem, analyses = word, ['pv']
            else:
                count += 1
                stem = node[-1].attrib['stem'].replace('_','').replace('+','')
                analyses = [features(child) for child in node[:-1]]
            sid = stems.setdefault(stem,len(stems))
            for analysis in analyses:
                pair = struct.pack('<IH',sid,tags.setdefault(analysis,len(tags)))
                row = forms.setdefault(word,bytearray())
                row.extend(pair)
                # The export omits iip. Infer possible compound-initial
                # a-stems only from a matching neuter nominative participle.
                if analysis.startswith('pa nom sg neu ') and stem.endswith('a') and word == stem+'m':
                    compound = 'iip '+analysis.split(' ',4)[4]
                    forms.setdefault(stem,bytearray()).extend(
                        struct.pack('<IH',sid,tags.setdefault(compound,len(tags))))
            root.clear()
    ordered = sorted(forms)
    print(count,len(ordered),len(stems),len(tags),flush=True)
    with (HERE/'sandhi-rules.csv').open() as f:
        rules = list(csv.reader(f))[1:]
    meta = dict(version=1,notice=NOTICE,stems=list(stems),tags=list(tags),rules=rules,
                count=len(ordered),maxLength=max(map(len,ordered)))
    # Sorted ASCII keys, NUL separator and repeated (stem id, tag id) records.
    # An offset table allows binary search without materializing a million JS objects.
    header=json.dumps(meta,separators=(',',':')).encode('ascii')+b'\n'
    offsets=bytearray()
    data=bytearray()
    for word in ordered:
        offsets.extend(struct.pack('<I',len(data)))
        data.extend(word.encode('ascii')+b'\0')
        entries=forms.pop(word)
        data.extend(b''.join(dict.fromkeys(bytes(entries[i:i+6]) for i in range(0,len(entries),6))))
    offsets.extend(struct.pack('<I',len(data)))
    with gzip.GzipFile(filename=str(OUT),mode='wb',mtime=0,compresslevel=6) as out:
        out.write(header)
        out.write(offsets)
        out.write(data)
    manifest=dict(notice=NOTICE,records=count,forms=len(ordered),
                  sources={n:dict(url=url,sha256=sha,license='CC0' if url.startswith(LSO) else 'LGPLLR')
                           for n,(url,sha) in SOURCES.items()},
                  output=OUT.name,sha256=digest(OUT))
    (HERE/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')

if __name__ == '__main__':
    build()
