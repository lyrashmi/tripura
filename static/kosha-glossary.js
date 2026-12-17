// Explanations keyed by MW markup category. See the Cologne MW guide
// https://sanskrit-lexicon.github.io/csl-guides/dictionaries/mw
const mwGlossary = {
    lex: {
        'm.':'Masculine', 'f.':'Feminine', 'n.':'Neuter', 'ind.':'Indeclinable',
        'mfn.':'Masculine, feminine and neuter', 'mf.':'Masculine and feminine',
        'fn.':'Feminine and neuter', 'nf.':'Neuter and feminine'
    },
    ab: {
        'g.':'Gaṇa (group or class)', 'partic.':'Particular', 'patr.':'Patronymic',
        'Nom.':'Nominal verb', 'ind.p.':'Indeclinable participle', 'Gr.':'Grammar',
        'impf.':'Imperfect tense', 'Impv.':'Imperative', 'Subj.':'Subjunctive',
        'prec.':'Preceding', 'scil.':'Namely', 's.v.':'Look under the cited word',
        'p.p.':'Past participle', 'p.p.p.':'Past participle', 'viz.':'Namely',
        'N.':'Name, title or epithet', 'wk.':'Work', 'cf.':'Compare', 'fr.':'From', 'Sch.':'Commentator',
        'id.':'The same', 'ib.':'In the same place', 'q.v.':'See the entry for this word',
        'v.l.':'Variant reading', 'w.r.':'Incorrect reading', 'ifc.':'At the end of a compound',
        'pl.':'Plural', 'sg.':'Singular', 'du.':'Dual', 'Caus.':'Causative',
        'acc.':'Accusative', 'cl.':'Class', 'loc.':'Locative', 'nom.':'Nominative',
        'gen.':'Genitive', 'voc.':'Vocative', 'dat.':'Dative', 'abl.':'Ablative',
        'instr.':'Instrumental', 'ind.':'Indeclinable', 'm.':'Masculine', 'f.':'Feminine',
        'n.':'Neuter', 'mfn.':'Masculine, feminine and neuter',
        'prob.':'Probably', 'esp.':'Especially', 'lit.':'Literally', 'fig.':'Figuratively',
        'opp.':'Opposed to', 'e.g.':'For example', 'i.e.':'That is', 'etc.':'And so on',
        'inf.':'Infinitive', 'fut.':'Future', 'pf.':'Perfect', 'aor.':'Aorist',
        'Pass.':'Passive', 'Desid.':'Desiderative', 'Intens.':'Intensive',
        'P.':'Parasmaipada', 'Ā.':'Ātmanepada', 'Ved.':'Vedic'
    },
    lang: {
        'Ved.':'Vedic', 'Lat.':'Latin', 'Gk.':'Greek', 'Germ.':'German',
        'Goth.':'Gothic', 'Eng.':'English', 'Lith.':'Lithuanian', 'Zd.':'Zend (Avestan)',
        'Slav.':'Slavic', 'Angl.Sax.':'Anglo-Saxon', 'Class.':'Classical', 'ep.':'Epic'
    },
    ls: {
        'L.':'Lexicographers', 'MBh.':'Mahābhārata', 'ib.':'In the same source',
        'RV.':'Ṛgveda', 'R.':'Rāmāyaṇa', 'BhP.':'Bhāgavata Purāṇa',
        'Kathās.':'Kathāsaritsāgara', 'Suśr.':'Suśruta Saṃhitā', 'MW.':'Monier-Williams',
        'ŚBr.':'Śatapatha Brāhmaṇa', 'Hariv.':'Harivaṃśa', 'AV.':'Atharvaveda',
        'Mn.':'Manusmṛti', 'Rājat.':'Rājataraṅgiṇī', 'TS.':'Taittirīya Saṃhitā',
        'Pañcat.':'Pañcatantra', 'Pāṇ.':'Pāṇini', 'Yājñ.':'Yājñavalkya'
    }
};

function mwMeaning(category, text) {
    const key = text.trim();
    const terms = mwGlossary[category];
    if (!terms) return '';
    if (Object.hasOwn(terms, key)) return terms[key];
    if (category === 'lex' && /^mf\([^)]+\)n\.$/.test(key))
        return 'Masculine, feminine and neuter. The feminine ending is in parentheses.';
    if (category === 'ls') {
        const source = key.split(/[\s,]/)[0];
        if (Object.hasOwn(terms, source)) return terms[source];
    }
    return '';
}
