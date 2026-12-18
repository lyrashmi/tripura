const Sanscript = require('@sanskrit-coders/sanscript');

// SLP1 uses one character per sound. Keep Sanscript's conversion map cached
// for Devanagari, where the surrounding vowels determine the output.
const letters = Object.create(null);
for (const ch of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ|~\'')
  letters[ch] = Sanscript.t(ch, 'slp1', 'iast');

letters['~'] = 'm̐';
letters.L = 'ḻ';
letters['|'] = 'ḻh';
function convert(raw) {
  const clean = raw.replace(/[\/\\^]/g, '').replace(/ā/g, 'A').replace(/ī/g, 'I');
  const iast = clean.replace(/[a-zA-Z|~']/g, ch => letters[ch]);
  const deva = Sanscript.t(clean, 'slp1', 'devanagari');
  if (/[a-zA-Z]/.test(deva)) throw Error('Unconverted Sanskrit: ' + raw);
  return { iast, deva };
}

function render(entries) {
  const parts = [];
  const plain = entries.map(({body}) => body.replace(/<span class="s">([\s\S]*?)<\/s>/g, (_, inner) => {
    const {iast, deva} = convert(inner.replace(/<[^>]*>/g, '').trim());
    parts.push('<span class="s">' + iast + ' <span style="color:#888;font-size:0.9em">| ' + deva + ' |</span></span>');
    return '<span class="s">' + iast + '</s>';
  }));
  let i = 0;
  const html = plain.join('<hr>').replace(/<span class="s">[\s\S]*?<\/s>/g, () => parts[i++]);
  const description = plain.map(body => body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).join(' | ').slice(0,800);
  return {html, description, parts};
}
module.exports = {convert, render};
