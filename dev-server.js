// Local preview of nginx's clean URLs and the SSI directives used by Tripura.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const pages = new Set(['/','/lipi','/kosha','/chandas','/tithi']);
const types = {js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',
    woff2:'font/woff2',ttf:'font/ttf',png:'image/png',ico:'image/x-icon',html:'text/html',txt:'text/plain',pdf:'application/pdf'};

function render(file, vars={}) {
    return fs.readFileSync(path.join(__dirname,file),'utf8').replace(
        /<!--#\s*(set|echo|include)\s+(?:var|virtual)="([^"]+)"(?: value="([^"]*)")?\s*-->/g,
        (_,action,key,value)=>{
            if(action==='set'){vars[key]=value;return '';}
            if(action==='echo')return vars[key]??'';
            return render(key,vars);
        });
}
http.createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if(!/^(localhost|127\.0\.0\.1)(:1234)?$/.test(req.headers.host)){
        res.writeHead(403).end();return;
    }
    try {
        const {pathname}=new URL(req.url,'http://localhost');
        if(pages.has(pathname)){
            const html=render((pathname==='/'?'/index':pathname)+'.html');
            res.setHeader('Content-Type','text/html; charset=utf-8');
            res.end(html.replace("navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})",
                "navigator.serviceWorker.getRegistration('/').then(r=>r?.unregister())"));
            return;
        }
        if(!/^\/(static\/|favicon\/|dictionary\.json$|robots\.txt$)/.test(pathname)) throw Error();
        const file=path.join(__dirname,pathname);
        if(!fs.statSync(file).isFile()) throw Error();
        res.setHeader('Content-Type',types[path.extname(file).slice(1)]||'application/octet-stream');
        fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    } catch {res.writeHead(404).end('Not found');}
}).listen(1234,'127.0.0.1',()=>console.log('Tripura preview at http://localhost:1234'));
