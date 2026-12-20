"""Loopback-only aggregate counts for the Koṣa lexicon."""
import datetime
import json
import os
import re
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

DB = Path(os.environ.get('STATE_DIRECTORY', '/var/lib/tripura-popular')) / 'counts.sqlite'
ROOT = Path(__file__).resolve().parents[1]
# Dictionary keys use SLP1. Avoid publishing abbreviations and markup.
WORD = re.compile('[aAiIuUfFxXeEoOMHkKgGNcCjJYwWqQRtTdDnpPbBmyrlvSzshL]{2,80}')
def vocabulary():
    keys = set()
    with (ROOT/'dictionary.json').open(encoding='utf8') as stream:
        for line in stream:
            if line.lstrip().startswith('"key1":'):
                word = json.loads(line.split(':',1)[1].strip().rstrip(',')) or ''
                word = word.replace('/','').replace(chr(92),'')
                if WORD.fullmatch(word) and re.search('[aAiIuUfFxXeEoO]',word):
                    keys.add(word)
    if len(keys)<100000:
        raise ValueError('Dictionary format or size changed')
    return keys

def aggregate(key=None):
    today = datetime.datetime.now(datetime.timezone.utc).date().toordinal()
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS hits(day INTEGER, word TEXT, n INTEGER, PRIMARY KEY(day,word))')
        db.execute('DELETE FROM hits WHERE day < ?', (today-363,))
        if key:
            db.execute('INSERT INTO hits VALUES(?,?,1) ON CONFLICT(day,word) DO UPDATE SET n=n+1',(today,key))
        else:
            return [r[0] for r in db.execute('SELECT word FROM hits WHERE day BETWEEN ? AND ? GROUP BY word ORDER BY sum(n) DESC, word LIMIT 10',(today-363,today))]

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def send(self,status,data=b''):
        self.send_response(status)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','public, max-age=3600' if status==200 else 'no-store')
        self.end_headers()
        if data:
            self.wfile.write(data)

    def do_GET(self):
        if self.path!='/api/kosha/popular':
            return self.send(404)
        self.send(200,json.dumps(aggregate()).encode())

    def do_POST(self):
        if self.path!='/api/kosha/search':
            return self.send(404)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=128 or self.headers.get_content_type()!='application/json':
                return self.send(400)
            data=json.loads(self.rfile.read(size))
            if not isinstance(data,dict) or set(data)!={'key'} or not isinstance(data['key'],str) or data['key'] not in words:
                return self.send(400)
        except (ValueError,UnicodeError):
            return self.send(400)
        aggregate(data['key'])
        self.send(204)

if __name__=='__main__':
    words=vocabulary()
    HTTPServer(('127.0.0.1',8765),Handler).serve_forever()
