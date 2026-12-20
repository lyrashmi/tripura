// Works on the first visit too, before a service worker controls this tab.
// Only store complete files that the tool successfully decoded.
async function loadKoshaData(name, url, decode) {
    let cache;
    try {
        cache = await caches.open('tripura-data-'+name);
        const saved = await cache.match(url);
        if (saved) {
            try { return await decode(saved); }
            catch { await cache.delete(url); }
        }
    } catch { cache = null; }
    const response = await fetch(url,{priority:name==='forms' ? 'high' : 'auto'});
    if (response.status!==200) throw Error('Download failed');
    const copy = cache && response.clone();
    const data = await decode(response);
    if (cache) {
        try {
            await cache.put(url,copy);
            for (const key of await cache.keys()) {
                if (key.url!==new URL(url,location.origin).href) await cache.delete(key);
            }
        } catch { /* The tool can still use the data when storage is full. */ }
    }
    return data;
}
