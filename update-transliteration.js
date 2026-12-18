// The old single-headword HTML patcher cannot safely handle shared URLs.
// Rebuild from the same raw keys and enrichment snapshot as the SEO generator.
const {execFileSync} = require('node:child_process');
const run = (cmd,args) => execFileSync(cmd,args,{cwd:__dirname,stdio:'inherit'});
for (const action of ['parse','match']) run('python3',['enrichment/index.py',action]);
run(process.execPath,['--max-old-space-size=360','build-seo.js']);
run('python3',['enrichment/release.py',process.argv.includes('--write')?'publish':'verify']);
