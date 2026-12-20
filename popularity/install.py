"""Install Koṣa counts on the production nginx/systemd host."""
import json
import re
import shutil
import subprocess
import time
import urllib.request
from pathlib import Path

def run(*args):
    subprocess.run(args, check=True)

def health():
    for _ in range(30):
        try:
            with urllib.request.urlopen('http://127.0.0.1:8765/api/kosha/popular', timeout=2) as r:
                if isinstance(json.load(r),list):
                    return
        except (OSError,ValueError):
            pass
        time.sleep(1)
    raise RuntimeError('Koṣa service did not become ready')

def site_config():
    dump=subprocess.check_output(['nginx','-T'],text=True)
    candidates=[]
    for path in re.findall(r'^# configuration file (/.+):$',dump,re.M):
        file=Path(path).resolve()
        source=file.read_text()
        active=re.sub(r'#[^\n]*',lambda m:' '*len(m[0]),source)
        for start in re.finditer(r'(?m)^\s*server\s*\{',active):
            depth=1
            for brace in re.finditer('[{}]',active[start.end():]):
                depth+=1 if brace[0]=='{' else -1
                if depth==0:
                    block=active[start.end():start.end()+brace.start()]
                    if (re.search(r'\bserver_name\s+[^;]*(?<![\w.-])tripura\.io(?=[\s;])',block)
                            and re.search(r'\blisten\s+[^;]*\b443\b',block)):
                        candidates.append((file,source,start.end(),block))
                    break
    if len(candidates)!=1:
        raise RuntimeError(f'Expected one Tripura TLS server, found {len(candidates)}')
    return candidates[0]

file,source,pos,block=site_config()
zone,locations=Path('popularity/nginx.conf').read_text().split('# In the tripura.io HTTPS server block')
marker='include /etc/nginx/tripura-popular.inc;'
changes={Path('/etc/systemd/system/tripura-popular.service'):Path('popularity/tripura-popular.service').read_text(),
         Path('/etc/nginx/conf.d/tripura-popular.conf'):zone,
         Path('/etc/nginx/tripura-popular.inc'):locations}
if marker not in block:
    if '/api/kosha/' in block:
        raise RuntimeError('Existing Koṣa locations require review')
    changes[file]=source[:pos]+'\n    '+marker+source[pos:]
backup=Path('/var/backups')/('tripura-popular-'+str(time.time_ns()))
backup.mkdir(mode=0o700,parents=True)
print('Configuration backup:',backup,flush=True)
unit='tripura-popular.service'
previously_active=subprocess.run(['systemctl','is-active','--quiet',unit]).returncode==0
saved={}
try:
    for dest,content in changes.items():
        old=backup/dest.relative_to('/')
        if dest.exists():
            old.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(dest,old)
        saved[dest]=old
        dest.write_text(content)
    run('nginx','-t')
    run('systemctl','daemon-reload')
    run('systemctl','restart',unit)
    health()
    run('systemctl','reload','nginx')
    run('systemctl','enable',unit)
except BaseException:
    if not previously_active:
        subprocess.run(['systemctl','stop',unit])
    for dest,old in saved.items():
        if old.exists():
            shutil.copy2(old,dest)
        else:
            dest.unlink(missing_ok=True)
    run('systemctl','daemon-reload')
    if previously_active:
        run('systemctl','restart',unit)
    run('nginx','-t')
    run('systemctl','reload','nginx')
    raise
