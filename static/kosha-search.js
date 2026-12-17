// The dictionary uses accent-free SLP1 keys. Keep vowel length and consonant distinctions.
function exactKeys(raw, index) {
    const dev = hasDevanagari(raw);
    const iast = dev ? devanagariToIAST(raw) : raw.normalize('NFC').toLowerCase();
    const key = iastToSlp(iast);
    const primary = slpToIast(key) === iast && index.has(key) ? key : null;
    const alternate = !dev && raw !== primary && index.has(raw) ? raw : null;
    return {primary, alternate};
}

function searchUrl(href, query, exact, slp) {
    const url = new URL(href);
    for (const [name,value] of [['q',query.trim()],['exact',exact && '1'],['scheme',exact && slp && query.trim() && 'slp1']]) {
        if (value) url.searchParams.set(name,value);
        else url.searchParams.delete(name);
    }
    return url.href;
}
