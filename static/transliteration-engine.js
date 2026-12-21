/* ================= TRANSLITERATION ENGINE ================= */

const devToIastMap = {
    'अ':'a','आ':'ā','इ':'i','ई':'ī','उ':'u','ऊ':'ū',
    'ऋ':'ṛ','ॠ':'ṝ','ऌ':'ḷ','ॡ':'ḹ',
    'ऎ':'ĕ','ऒ':'ŏ','ॆ':'ĕ','ॊ':'ŏ',
    'ए':'e','ऐ':'ai','ओ':'o','औ':'au',
    'ा':'ā','ि':'i','ी':'ī','ु':'u','ू':'ū',
    'ृ':'ṛ','ॄ':'ṝ','ॢ':'ḷ','ॣ':'ḹ',
    'े':'e','ै':'ai','ो':'o','ौ':'au',
    'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'ṅ',
    'च':'c','छ':'ch','ज':'j','झ':'jh','ञ':'ñ',
    'ट':'ṭ','ठ':'ṭh','ड':'ḍ','ढ':'ḍh','ण':'ṇ',
    'त':'t','थ':'th','द':'d','ध':'dh','न':'n',
    'प':'p','फ':'ph','ब':'b','भ':'bh','म':'m',
    'य':'y','र':'r','ल':'l','ळ':'ḻ','व':'v',
    'श':'ś','ष':'ṣ','स':'s','ह':'h',
    'ं':'ṃ','ः':'ḥ','ऽ':"'",'ँ':'m̐',
    '्':'','़':'',
    '०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9',
    '।':'।','॥':'॥'
};


const iastToDevMap = {
    'a':'अ','ā':'आ','i':'इ','ī':'ई','u':'उ','ū':'ऊ',
    'ṛ':'ऋ','ṝ':'ॠ','ḷ':'ऌ','ḹ':'ॡ','ĕ':'ऎ','ŏ':'ऒ','e':'ए','ai':'ऐ','o':'ओ','au':'औ',
    'k':'क','kh':'ख','g':'ग','gh':'घ','ṅ':'ङ',
    'c':'च','ch':'छ','j':'ज','jh':'झ','ñ':'ञ',
    'ṭ':'ट','ṭh':'ठ','ḍ':'ड','ḍh':'ढ','ṇ':'ण',
    't':'त','th':'थ','d':'द','dh':'ध','n':'न',
    'p':'प','ph':'फ','b':'ब','bh':'भ','m':'म',
    'y':'य','r':'र','l':'ल','ḻ':'ळ','v':'व',
    'ś':'श','ṣ':'ष','s':'स','h':'ह',
    'ṃ':'ं','ḥ':'ः',"'":'ऽ','m̐':'ँ'
};

const iastVowelMatra = {
    'ā':'ा','i':'ि','ī':'ी','u':'ु','ū':'ू',
    'ṛ':'ृ','ṝ':'ॄ','ḷ':'ॢ','ḹ':'ॣ',
    'ĕ':'ॆ','ŏ':'ॊ','e':'े','ai':'ै','o':'ो','au':'ौ'
};

const consonants = new Set(['k','kh','g','gh','ṅ','c','ch','j','jh','ñ','ṭ','ṭh','ḍ','ḍh','ṇ','t','th','d','dh','n','p','ph','b','bh','m','y','r','l','v','ś','ṣ','s','h','ḻ']);
const vowels = new Set(['a','ā','i','ī','u','ū','ṛ','ṝ','ḷ','ḹ','ĕ','ŏ','e','ai','o','au']);

const CONSONANT_SET = 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ';
const MATRA_SET = 'ािीुूृॄॢॣॆॊेैोौ';

// FIX: Added `ch !== ''` to prevent empty strings from matching in `.includes()`
const isConsonant = ch => ch !== '' && CONSONANT_SET.includes(ch);
const isMatra = ch => ch !== '' && MATRA_SET.includes(ch);

function devanagariToIAST(input) {
    let result = '';
    let i = 0;
    while (i < input.length) {
        const ch = input[i];
        if (devToIastMap[ch] !== undefined) {
            const mapped = devToIastMap[ch];
            if (isConsonant(ch)) {
                result += mapped;
                const next = input[i + 1];
                if (next !== '्' && !isMatra(next)) result += 'a';
            } else {
                result += mapped;
            }
        } else { result += ch; }
        i++;
    }
    return result;
}
function iastToDevanagari(input) {
    input = input.normalize('NFC').replace(/[ṁṀ]/g,'ṃ').replace(/[ĔŎAĀIĪUŪṚṜḶḸḺEOKHGṄCJÑṬḌṆTDNPBMYRLVŚṢSṂḤ]/g, ch => ch.toLowerCase());
    let result = '';
    let i = 0;

    const consumeConsonant = (cons, nextI) => {
        result += iastToDevMap[cons];
        if (nextI >= input.length) { result += '्'; return nextI; }
        if (nextI + 1 < input.length) {
            const two = input.substring(nextI, nextI + 2);
            if (vowels.has(two) && two !== 'a') { result += iastVowelMatra[two]; return nextI + 2; }
        }
        const one = input[nextI];
        if (vowels.has(one) && one !== 'a') { result += iastVowelMatra[one]; return nextI + 1; }
        if (one === 'a') { return nextI + 1; }
        result += '्';
        return nextI;
    };

    while (i < input.length) {
        const ch = input[i];
        // Preserve quotation marks at word boundaries.
        if (ch === "'" || ch === '’') {
            const betweenLetters = /[a-zāīūṛṝḷḹḻṅñṭḍṇśṣṃḥ]/;
            result += betweenLetters.test(input[i - 1] || '') && betweenLetters.test(input[i + 1] || '')
                ? iastToDevMap["'"] : ch;
            i++;
            continue;
        }

        // A consonant consumes its vowel, so any vowel left here is independent.
        const pair = input.slice(i, i + 2);
        const token = iastToDevMap[pair] ? pair : ch;
        i += token.length;
        if (consonants.has(token)) i = consumeConsonant(token, i);
        else result += iastToDevMap[token] || token;
    }
    return result;
}

/* ================= SLP1 → IAST (the Cologne encoding used inside <s> tags) ================= */

const slpMap = {
    'a':'a','A':'ā','i':'i','I':'ī','u':'u','U':'ū',
    'f':'ṛ','F':'ṝ','x':'ḷ','X':'ḹ',
    'e':'e','E':'ai','o':'o','O':'au',
    'k':'k','K':'kh','g':'g','G':'gh','N':'ṅ',
    'c':'c','C':'ch','j':'j','J':'jh','Y':'ñ',
    'w':'ṭ','W':'ṭh','q':'ḍ','Q':'ḍh','R':'ṇ',
    't':'t','T':'th','d':'d','D':'dh','n':'n',
    'p':'p','P':'ph','b':'b','B':'bh','m':'m',
    'y':'y','r':'r','l':'l','v':'v',
    'S':'ś','z':'ṣ','s':'s','h':'h',
    'M':'ṃ','H':'ḥ',"'":"'",'~':'m̐'
};

const iastToSlpMap = {};
(function () {
    for (const k in slpMap) {
        if (Object.prototype.hasOwnProperty.call(slpMap, k)) {
            const v = slpMap[k];
            if (!Object.prototype.hasOwnProperty.call(iastToSlpMap, v)) iastToSlpMap[v] = k;
        }
    }
})();

function slpToIast(str) {
    if (!str) return '';
    let out = '';
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        out += (slpMap[ch] !== undefined) ? slpMap[ch] : ch;
    }
    return out;
}

function iastToSlp(str) {
    str = str.normalize('NFC');
    let out = '';
    for (let i = 0; i < str.length; i++) {
        const two = str.substr(i, 2);
        if (iastToSlpMap[two] !== undefined) { out += iastToSlpMap[two]; i++; }
        else if (iastToSlpMap[str[i]] !== undefined) { out += iastToSlpMap[str[i]]; }
        else out += str[i];
    }
    return out;
}

/* ================= MARKUP REPAIR =================
   The JSON was produced by converting each XML opening tag into a <span>,
   which left the original closing tags behind (</s>, </lex>, …). Those
   stray closers are ignored by the browser, so every span stayed open and
   its styling bled into the rest of the entry. This repairs the markup so
   each span is properly opened and closed, and drops metadata carriers. */
function repairBody(html) {
    let s = String(html == null ? '' : html);
    /* self-closing carriers: <span class="info" …/> , <span class="srs"/> */
    s = s.replace(/<span class="[A-Za-z0-9_]+"[^>]*\/>/g, '');
    /* metadata carriers that survived as open tags, plus their closers */
    s = s.replace(/<span class="(?:info|srs)"[^>]*>/g, '');
    s = s.replace(/<\/(?:info|srs)>/g, '');
    /* every remaining original closer becomes a real span closer */
    s = s.replace(/<\/[A-Za-z][A-Za-z0-9_]*>/g, '</span>');
    return s;
}