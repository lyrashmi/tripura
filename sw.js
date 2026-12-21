'use strict';
// Bump this version when the HTML, scripts or other bundled assets change.
const shell = 'tripura-shell-34';
const pages = ['/', '/lipi', '/kosha', '/chandas', '/tithi'];
const extras = [
    '/static/lexicon-worker.js?v=1', '/static/kosha-worker.js?v=3', '/static/offline-data.js?v=2',
    '/static/transliteration-engine.js', '/static/kosha-morphology.js?v=2',
    '/static/lookup-words.txt?v=3', '/favicon/maskable-512.png',
    '/favicon/android-chrome-192x192.png', '/favicon/android-chrome-512x512.png',
    '/static/fonts/noto-serif-vedic.ttf',
    '/static/fonts/noto-sans-newa-400.woff2',
    ...[400,500,600,700].flatMap(weight=>['latin','latin-ext'].map(
        script=>`/static/fonts/eb-garamond-${script}-${weight}.woff2`)),
    ...[
        '1f30a','1f331','1f338','1f33f','1f3f9','1f409','1f40d','1f40e',
        '1f418','1f41f','1f442','1f451','1f48e','1f4a7','1f52a','1f53b',
        '1f6cf','1f6de','1f941','1f98c','1f9ff','1fab7','2648','2649',
        '264a','264b','264c','264d','264e','264f','2650','2651',
        '2652','2653','2694','26e9','270b','2b55',
    ].map(code=>'/static/img/wheel-emojis/emoji_u'+code+'.svg')
];

async function installShell() {
    const cache = await caches.open(shell);
    const assets = new Set(extras);
    // nginx expands the shared includes and page-specific asset versions.
    await Promise.all(pages.map(async path=>{
        const response = await fetch(path,{cache:'reload'});
        if (!response.ok || response.redirected) throw Error(path);
        const html = await response.clone().text();
        if (!html.includes('/favicon/manifest.json') || html.includes('[an error occurred while processing this directive]'))
            throw Error('Incomplete page '+path);
        for (const [,url] of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="(\/(?:static|favicon)\/[^"]+)"/gi))
            assets.add(url);
        await cache.put(path,response);
    }));
    await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})));
}
self.addEventListener('install',event=>event.waitUntil(installShell()));

// Let existing editors finish before retiring their shell.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
    for (const key of await caches.keys())
        if (key.startsWith('tripura-shell-') && key!==shell) await caches.delete(key);
    await self.clients.claim();
})()));

async function navigate(request,path) {
    try {
        const response = await fetch(request);
        if (response.status<500) return response;
    } catch { /* Use the clean page URL, never store search or editor text. */ }
    const cache = await caches.open(shell);
    if (pages.includes(path)) {
        const page = await cache.match(path);
        if (page) return page;
    }
    return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Tripura | Offline</title><body style="margin:12vh auto;padding:1rem;max-width:30rem;background:#fbf7ee;color:#342920;font:1.15rem/1.6 Georgia,serif">
        <h1>Page unavailable offline</h1><p>Reconnect and <a href="">try again</a>, or open the <a href="/">Tripura tools</a>.</p>`,
        {status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
}

self.addEventListener('fetch',event=>{
    const request = event.request;
    const url = new URL(request.url);
    if (request.method!=='GET' || url.origin!==self.location.origin) return;
    if (request.mode==='navigate') {
        event.respondWith(navigate(request,url.pathname));
    } else if (url.pathname.startsWith('/static/') || url.pathname.startsWith('/favicon/')) {
        event.respondWith(caches.match(request,{cacheName:shell}).then(hit=>hit || fetch(request)));
    }
});
