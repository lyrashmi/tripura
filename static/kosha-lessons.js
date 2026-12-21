const koshaLessons = (() => {
    // Name, formation or sense, explanation, Sanskrit form, reading and translation.
    const ganas = [
        ['भ्वादि · Bhvādi', 'शप् · śap (a)', '√भू bhū “become” takes guṇa. Bho before a becomes bhava.', 'भवति', 'bhavati · becomes'],
        ['अदादि · Adādi', 'लुक् · luk', 'The class sign disappears. In √अद् ad “eat”, d becomes t before ti.', 'अत्ति', 'atti · eats'],
        ['जुहोत्यादि · Juhotyādi', 'श्लु · ślu', 'The class sign disappears and the root reduplicates. √हु hu “offer” gives juho before ti.', 'जुहोति', 'juhoti · offers'],
        ['दिवादि · Divādi', 'श्यन् · śyan (ya)', '√दिव् div “play” lengthens i before ya.', 'दीव्यति', 'dīvyati · plays'],
        ['स्वादि · Svādi', 'श्नु · śnu (nu)', '√सु su “press” takes nu, strengthened to no in this form.', 'सुनोति', 'sunoti · presses'],
        ['तुदादि · Tudādi', 'श · śa (a)', '√तुद् tud “strike” adds a without strengthening the root vowel.', 'तुदति', 'tudati · strikes'],
        ['रुधादि · Rudhādi', 'श्नम् · śnam (na)', 'Insert na before the final consonant of √रुध् rudh “obstruct”. The final consonant combines with ti.', 'रुणद्धि', 'ruṇaddhi · obstructs'],
        ['तनादि · Tanādi', 'उ · u', '√तन् tan “stretch” takes u, strengthened to o here.', 'तनोति', 'tanoti · stretches'],
        ['क्र्यादि · Kryādi', 'श्ना · śnā (nā)', '√क्री krī “buy” takes nā in the strong stem. The preceding r causes n to become ṇ.', 'क्रीणाति', 'krīṇāti · buys'],
        ['चुरादि · Curādi', 'णिच् + शप् · ṇic + śap (aya)', '√चुर् cur “steal” strengthens to cor and forms the stem coraya.', 'चोरयति', 'corayati · steals']
    ];
    const lakaras = [
        ['लट् · Laṭ', 'Present', 'An action taking place now or habitually.', 'भवति', 'bhavati · becomes'],
        ['लिट् · Liṭ', 'Perfect', 'Traditionally used for an unwitnessed past event. Also common in narrative.', 'बभूव', 'babhūva · became'],
        ['लुट् · Luṭ', 'Periphrastic future', 'Traditionally marks a future event beyond today.', 'भविता', 'bhavitā · will become'],
        ['लृट् · Lṛṭ', 'Simple future', 'A general prediction or future action.', 'भविष्यति', 'bhaviṣyati · will become'],
        ['लेट् · Leṭ', 'Vedic subjunctive', 'A Vedic form expressing possibility or intention. This example uses √अस् as “be”.', 'असत्', 'asat · may be'],
        ['लोट् · Loṭ', 'Imperative', 'A command, request or permission.', 'भवतु', 'bhavatu · let it be'],
        ['लङ् · Laṅ', 'Imperfect', 'Traditionally describes a past event before today.', 'अभवत्', 'abhavat · became'],
        ['लिङ् · Liṅ', 'Optative and benedictive', 'Vidhiliṅ expresses advice or possibility. Āśīrliṅ expresses a blessing or wish.', 'भवेत् · भूयात्', 'bhavet · should become / bhūyāt · may it be!'],
        ['लुङ् · Luṅ', 'Aorist', 'A past occurrence without a required distinction of remoteness.', 'अभूत्', 'abhūt · became'],
        ['लृङ् · Lṛṅ', 'Conditional', 'An outcome dependent on an unrealized condition.', 'अभविष्यत्', 'abhaviṣyat · would have become']
    ];
    const cases = ['nom','acc','ins','dat','abl','gen','loc','voc'];
    const moods = ['pr','prf','fut2','fut','subj','ip','im','op','aor','cnd','ben'];
    const codes = ['lat','lit','lut','lrt','let','lot','lang','ling','lung','lrng','asir'];
    const roots = ['BU','gam','kf','paW','as'];
    const nouns = ['rAma','latA','Pala'];
    function route(tag,key) {
        const c = cases.indexOf(tag), m = moods.indexOf(tag);
        if(c>=0) return '#tools?case='+(c+1)+(nouns.includes(key)?'&noun='+key:'');
        if(m>=0) return '#tools?lakara='+codes[m]+(roots.includes(key)?'&root='+key:'');
        if(/^class([1-9]|10)$/.test(tag)) return '#tools?gana='+tag.slice(5);
    }
    return {ganas,lakaras,cases,moods,codes,roots,nouns,route};
})();
