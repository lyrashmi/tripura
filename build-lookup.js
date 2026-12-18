// Run node build-lookup.js after updating dictionary.json. Bump the lookup
// asset version in includes/footer.html when publishing new recognition data.
const fs = require('node:fs');
const vm = require('node:vm');
const convert = vm.runInNewContext(fs.readFileSync(__dirname+'/static/transliteration-engine.js','utf8')+'\nslpToIast');
// Ambiguous words remain eligible in explicitly marked Sanskrit passages.
const ambiguous = new Set(`
adman alas alga aloha ante anti arcana aroma band barb bind bust camp cell chad champ coca coda cola
cull diva divan dram gala gale gamin garb haste hasty hula java kana kart kava kepi khan kola lamb
lard lava mall mama mamma mana manana mark masa mask math mayo mind much must pall para pare parka
path phat plus pram roman sari sarin sauna same step stim stump tapas till tote trap trump tuna vane
vast vela vicar villa vista viva vivid yada
`.trim().split(/\s+/));
const words = new Set();
for (const {key1} of require('./dictionary.json')) {
    const term = convert(key1.replace(/[\\/]/g,''));
    if (/^[a-z]{4,}$/.test(term) && !ambiguous.has(term)) words.add(term);
}
fs.writeFileSync(__dirname+'/static/lookup-words.txt',[...words].sort().join('\n')+'\n');
