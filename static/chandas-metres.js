// Gaṇa order follows yamātārājabhānasalagā. G and L are single positions.
// Patterns and example passages: https://prakrit.info/vrddhi/meter/
const ganas = {ya:'LGG',ma:'GGG',ta:'GGL',ra:'GLG',ja:'LGL',bha:'GLL',na:'LLL',sa:'LLG'};
const metres = [
 ['Anuṣṭubh','अनुष्टुभ्','',[], 'The Bhagavad Gītā and the Sanskrit epics often use this metre. Each verse has four pādas. The first and third follow a different pattern from the second and fourth.',
 'वागर्थाविव सम्पृक्तौ वागर्थप्रतिपत्तये ।\nजगतः पितरौ वन्दे पार्वतीपरमेश्वरौ ॥','Kālidāsa · Raghuvaṃśa 1.1'],
 ['Indravajrā','इन्द्रवज्रा','ta ta ja G G',[],'Each pāda starts with a heavy syllable. The rest follows the same pattern as Upendravajrā.',
 'jāyāpratigrāhitagandhamālyām','Kālidāsa · Raghuvaṃśa 2.1b'],
 ['Upendravajrā','उपेन्द्रवज्रा','ja ta ja G G',[],'Each pāda starts with a light syllable. The rest follows the same pattern as Indravajrā.',
 'atha prajānām adhipaḥ prabhāte','Kālidāsa · Raghuvaṃśa 2.1a'],
 ['Upajāti','उपजाति','ta ta ja G G|ja ta ja G G',[],'Some pādas begin with a heavy syllable and others with a light one. The verse combines Indravajrā and Upendravajrā.',
 'atha prajānām adhipaḥ prabhāte\njāyāpratigrāhitagandhamālyām ।\nvanāya pītapratibaddhavatsāṃ\nyaśodhano dhenum ṛṣer mumoca ॥','Kālidāsa · Raghuvaṃśa 2.1'],
 ['Vaṃśastha','वंशस्थ','ja ta ja ra',[],'Each pāda ends with three syllables in the pattern heavy, light, heavy.',
 'punar grahītuṃ niyamasthayā tayā','Kālidāsa · Kumārasambhava 5.13a'],
 ['Drutavilambita','द्रुतविलम्बित','na bha bha ra',[],'Three light syllables open each pāda. The next group of one heavy and two light syllables repeats twice.',
 'na mṛgayābhiratir na durodaraṃ','Kālidāsa · Raghuvaṃśa 9.7a'],
 ['Bhujaṅgaprayāta','भुजङ्गप्रयात','ya ya ya ya',[],'Each pāda repeats the same rhythm four times, one light syllable followed by two heavy ones.',
 'sadā bālarūpāpi vighnādrihantrī','Subrahmaṇyabhujaṅgam 1a'],
 ['Vasantatilakā','वसन्ततिलका','ta bha ja ja G G',[],'Two groups of light, heavy, light lead into a pair of heavy syllables.',
 'uktā vasantatilakā tabhajā jagau gaḥ','Kedārabhaṭṭa · Vṛttaratnākara 3.74'],
 ['Mālinī','मालिनी','na na ma ya ya',[8],'Six light syllables are followed by three heavy ones. Pause after the eighth syllable.',
 'kimapi kimapi mandaṃ mandam āsattiyogād','Bhavabhūti · Uttararāmacarita 1.27a'],
 ['Mandākrāntā','मन्दाक्रान्ता','ma bha na ta ta G G',[4,10],'The four heavy syllables at the start give way to five light ones. Listen for this change of pace in the opening of Meghadūta.',
 'kaścit kāntāvirahaguruṇā svādhikārāt pramattaḥ','Kālidāsa · Meghadūta 1a'],
 ['Śikhariṇī','शिखरिणी','ya ma na sa bha L G',[6,11],'One light syllable is followed by five heavy ones. The second pause is more flexible than the first.',
 'śiraḥ śārvaṃ svargāt paśupatiśirastaḥ kṣitidharaṃ','Bhartṛhari · Nītiśataka 10a'],
 ['Śārdūlavikrīḍita','शार्दूलविक्रीडित','ma sa ja sa ta ta G',[12],'Each pāda has two parts. Pause after the first twelve syllables, then read the last seven together.',
 'advaitaṃ sukhaduḥkhayor anugataṃ sarvāsv avasthāsu yad','Bhavabhūti · Uttararāmacarita 1.39a']
].map(([name,dev,groups,pauses,description,example,source])=>{
    const patterns=groups.split('|').map(g=>g.split(' ').map(k=>ganas[k]||k).join(''));
    return {name,dev,groups,pauses,description,example,source,patterns,size:patterns[0].length||8};
});

// A library row contains three-syllable gaṇas and individual positions.
// Śloka cadences begin at position 5, unlike the regular groups of three.
function libraryRows(m){
    if(!m.groups){
        return slokaRules.map(([name,openings,cadence],i)=>{
            const key=Object.keys(ganas).find(g=>ganas[g]===cadence);
            const label=i===0?'Pathyā · Odd pādas (1 and 3)':i===1?'Even pādas (2 and 4)':name;
            return {label,openings,variation:i>=2,keys:['x','x','x','x',key,'x']};
        });
    }
    return m.groups.split('|').map((groups,i)=>({
        label:m.patterns.length>1?metres.find(other=>other.patterns.length===1&&other.patterns[0]===m.patterns[i]).name:'',
        keys:groups.split(' ')
    }));
}

const readingPages={
    'Anuṣṭubh':'anustubh','Indravajrā':'upajati','Upendravajrā':'upajati','Upajāti':'upajati',
    'Vaṃśastha':'vamshastha','Drutavilambita':'drutavilambita','Vasantatilakā':'vasantatilaka',
    'Mālinī':'malini','Mandākrāntā':'mandakranta','Śikhariṇī':'sikharini','Śārdūlavikrīḍita':'sardulavikridita'
};
