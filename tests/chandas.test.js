const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {Lipi,metreGuide,scanLegend,rhythmGroups,metres,analyse,dev,latin,stanzas,libraryRows,ganas,quantity,scanSummary,slokaCadence}=vm.runInNewContext(
    ['transliteration-engine','lipi-scripts','chandas-metres','chandas-engine','chandas-guide'].map(file=>
        fs.readFileSync(require.resolve('../static/'+file+'.js'),'utf8')).join('\n')+
    '\n({Lipi,metreGuide,scanLegend,rhythmGroups,metres,libraryRows,ganas,quantity,scanSummary,slokaCadence,stanzas:analyseStanzas,analyse:analyseChandas,dev:iastToDevanagari,latin:devanagariToIAST})');
for(const m of metres) test(m.name,()=>{
    const input=latin(m.example);
    for(const text of [m.example,dev(input),input.toUpperCase().normalize('NFD')]){
        const a=analyse(text);
        assert.equal(a.m?.name,m.name,text);
        assert.equal(a.cost,0,text);
    }
});
test('half verse with numeral',()=>{
    const a=analyse('वागर्थाविव सम्पृक्तौ वागर्थप्रतिपत्तये । १');
    assert.equal(a.m.name,'Anuṣṭubh');
    assert.equal(a.count,16);
    assert.equal(a.scans.length,2);
    assert.equal(a.scans[0].row.map(s=>s.text).join(' '),'vā gar thā vi va sam pṛk tau');
});
test('weights and clusters',()=>{
    for(const [text,pattern] of [['aka','LL'],['akha','LL'],['a kra','GL'],['tat','G'],['aṃ aḥ','GG'],['ai au ṛ ṝ','GGLG'],['a | kra','LL']])
        assert.equal(analyse(text).scans.flatMap(s=>s.row.map(x=>x.weight)).join(''),pattern);
});
test('invalid, incomplete and irregular verse',()=>{
    assert.ok(analyse('hello world').error);
    assert.ok(!analyse('kavi').m);
    assert.ok(!analyse('aaaaaaaa').m);
    const a=analyse(metres[7].example.replace('uktā','ukta'),'Vasantatilakā');
    assert.equal(a.cost,1);
    assert.equal(a.scans[0].errors[0],1);
});
test('bha vipulā and forbidden opening',()=>{
    const row=analyse('a ā a ā ā a a ā','Anuṣṭubh').scans[0];
    assert.equal(row.label,'Bha-vipulā');
    assert.equal(row.cost,0);
    assert.ok(analyse('a a a ā a ā ā ā','Anuṣṭubh').cost>0);
});
test('attested na and ma variations',()=>{
    for(const [text,label] of [['tapaḥsvādhyāyanirataṃ','Na-vipulā'],['yiyakṣamāṇenāhūtaḥ','Ma-vipulā']]){
        const a=analyse(text);
        assert.equal(a.cost,0);
        assert.equal(a.scans[0].label,label);
    }
});
test('a single omission or insertion keeps the second quarter aligned',()=>{
    for(const [word,n,kind] of [['वागर्थावि',7,'missing'],['वागर्थाविवव',9,'extra']]){
        const v=word+' सम्पृक्तौ वागर्थप्रतिपत्तये ।';
        for(const chosen of ['','Anuṣṭubh']){
            const a=analyse(v,chosen);
            assert.equal(a.m.name,'Anuṣṭubh');
            assert.equal(a.scans[0].row.length,n);
            assert.equal(a.scans[0].cells.filter(c=>c.kind===kind).length,1);
            assert.equal(a.scans[1].cost,0);
        }
    }
});
test('recitation across word boundaries and exact original offsets',()=>{
    for(const text of ['tat api','तत् अपि']){
        const row=analyse(text).scans[0].row;
        assert.equal(row.map(s=>s.text).join('-'),'ta-ta-pi');
        assert.equal(row[0].weight,'L');
    }
    const input='a || 2 || तत् । क्‍षि । a\u0304';
    const rows=stanzas(input)[1].scans;
    assert.equal(rows.map(r=>input.slice(r.row[0].start,r.row[0].end)).join('/'),'तत्/क्‍षि/a\u0304');
});
test('misplaced marks warn without discarding valid syllables',()=>{
    for(const text of ['ंअ','काा','अंं','ाक','्क']){
        const a=analyse(text);
        assert.match(a.error,/character/);
        assert.equal(a.count,1);
        assert.ok(!a.m);
    }
});
test('manual Upajāti requires both components',()=>{
    const pure=Array(4).fill(metres[1].example).join('|');
    assert.equal(analyse(pure).m.name,'Indravajrā');
    assert.ok(analyse(pure,'Upajāti').warning);
    assert.ok(!analyse(metres[3].example,'Upajāti').warning);
});
test('independent verse boundaries and input limits',()=>{
    const half=metres[0].example.split('।')[0];
    for(const sep of [' ॥ १ ॥ ',' || ','\n\n','\r\n \r\n']){
        const a=stanzas(half+sep+metres[7].example);
        assert.equal(a.length,2);
        assert.equal(a[0].scans.length,2);
        assert.equal(a[1].m.name,'Vasantatilakā');
    }
    assert.equal(stanzas('a ॥'.repeat(20)).length,20);
    assert.match(stanzas('a ॥'.repeat(21))[0].error,/20/);
    assert.match(stanzas('a'.repeat(101))[0].error,/100/);
});
test('Gītā 1.1 and 4.7 and the opening Rāmāyaṇa śloka',()=>{
    for(const text of [
        'धर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः । मामकाः पाण्डवाश्चैव किमकुर्वत सञ्जय ॥ १ ॥',
        'yadā yadā hi dharmasya glānir bhavati bhārata । abhyutthānam adharmasya tadātmānaṃ sṛjāmy aham ॥',
        'तपःस्वाध्यायनिरतं तपस्वी वाग्विदां वरम् । नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुङ्गवम् ॥'
    ]){
        const [a]=stanzas(text);
        assert.equal(a.scans.length,4);
        assert.equal(a.cost,0);
        assert.equal(a.m.name,'Anuṣṭubh');
        const end=a.scans[3];
        assert.equal(end.metric-end.natural,Number(end.row[7].weight==='L'));
    }
});
test('curated yati and unverified word breaks',()=>{
    const m=metres[9];
    const scan=analyse(m.example).scans[0];
    assert.equal(scan.cells[3].pause,'annotated');
    assert.equal(scan.cells[9].pause,'visible');
    assert.equal(analyse(m.example.replace('kaś','gaś')).scans[0].cells[3].pause,'unconfirmed');
});
test('remaining ta and ra vipulā patterns',()=>{
    for(const [row,label] of [['a ā a ā ā ā a ā','Ta-vipulā'],['a ā a ā ā a ā ā','Ra-vipulā']])
        assert.equal(analyse(row).scans[0].label,label);
});
test('library renders the seven śloka cadences from the analyser rules',()=>{
    const rows=libraryRows(metres[0]);
    assert.equal(rows.length,7);
    assert.equal(rows.map(r=>r.keys[4]).join(' '),'ya ja bha ta ra na ma');
    for(const row of rows){
        for(const opening of row.openings){
            const weights='L'+opening+ganas[row.keys[4]]+'G';
            const a=analyse([...weights].map(w=>w==='L'?'a':'ā').join(' '),'Anuṣṭubh');
            assert.equal(a.cost,0);
            assert.ok(row.label.startsWith(a.scans[0].label));
        }
    }
});
test('library patterns retain trailing weights and name both Upajāti components',()=>{
    for(const m of metres.slice(1)){
        libraryRows(m).forEach(({keys,label},i)=>{
            assert.equal(keys.map(k=>ganas[k]||k).join(''),m.patterns[i]);
            if(m.name==='Upajāti') assert.equal(label,['Indravajrā','Upendravajrā'][i]);
        });
    }
});
test('sacred syllable and ordinary oṃ have equal weight and distinct ranges',()=>{
    for(const text of ['ॐ नमः शिवाय','oṃ namaḥ śivāya']){
        const [result]=stanzas(text);
        const first=result.scans[0].row[0];
        assert.equal(result.count,6);
        assert.equal(first.weight,'G');
        assert.equal(first.text,'oṃ');
        assert.equal(first.om,text.startsWith('ॐ'));
        assert.equal(text.slice(first.start,first.end),text.split(' ')[0]);
    }
});
test('speaker headings are optional, standalone and preserve offsets',()=>{
    const verse='यदा यदा हि धर्मस्य ग्लानिर्भवति भारत ।\nअभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम् ॥ ४.७ ॥';
    for(const heading of ['श्रीभगवानुवाच ।','śrī bhagavān uvāca','अर्जुन उवाच']){
        const text=heading+'\n'+verse;
        const [a]=stanzas(text);
        assert.equal(a.count,32);
        assert.equal(a.cost,0);
        assert.equal(a.speaker,heading);
        assert.equal(a.scans[0].row[0].start,heading.length+1);
        assert.ok(stanzas(text,'',true)[0].count>32);
        assert.equal(stanzas(heading)[0].speaker,'');
    }
    assert.equal(stanzas('guru uvāca\n'+verse)[0].speaker,'');
});
test('summary labels distinguish incomplete input from half verses',()=>{
    assert.equal(quantity(1,'mātrā'),'1 mātrā');
    assert.equal(quantity(2,'pāda'),'2 pādas');
    assert.equal(quantity(1,'syllable'),'1 syllable');
    assert.equal(quantity(2,'stanza'),'2 stanzas');
    assert.doesNotMatch(scanSummary(analyse('a | i','Anuṣṭubh'),true),/Half verse/);
    const half=analyse(metres[0].example.split('।')[0]);
    assert.equal(scanSummary(half,false),'Half verse · 2 pādas · 16 syllables');
    assert.equal(slokaCadence(half.scans[0]),'ya');
    assert.equal(slokaCadence(half.scans[1]),'ja');
    assert.ok(!analyse('ā'.repeat(8)).m);
    assert.ok(analyse('ā'.repeat(8),'Anuṣṭubh').m);
});
test('guidance distinguishes examples, half verses and comparisons',()=>{
    const full=analyse(metres[0].example);
    assert.equal(metreGuide(full),metres[0].description);
    assert.match(metreGuide(analyse(metres[1].example),true),/example shows one pāda/);
    assert.match(metreGuide(analyse(metres[0].example.split('।')[0])),/half a verse/);
    assert.match(metreGuide(analyse('a | i','Anuṣṭubh')),/Compare/);
});
test('legends show only relevant symbols without changing results',()=>{
    assert.equal([...scanLegend(stanzas('ā'),false)].join(''),'G');
    const results=stanzas(metres[9].example);
    const before=JSON.stringify(results);
    assert.ok(!scanLegend(results,false).has('│'));
    assert.ok(scanLegend(results,true).has('│'));
    assert.equal(JSON.stringify(results),before);
});
test('groups from the start preserve the trailing two syllables',()=>{
    const row=analyse(metres[0].example).scans[0].row;
    const groups=rhythmGroups(row);
    assert.equal(groups.map(g=>g.start).join(','),'0,3,6');
    assert.equal(groups.map(g=>g.name||g.weights).join(','),'ma,sa,GG');
});

for(const m of metres) test(m.name+' in four scripts and pasted variants',()=>{
    const roman=latin(m.example);
    const devanagari=dev(roman);
    for(const input of [Lipi.encode(devanagari,'sharada'),Lipi.encode(devanagari,'newar'),
        roman.replace(' ','\n'),roman.replace('a','á'),roman.replace(' ','\u200b '),
        '[1.2] '+roman+' [३]',devanagari.replace(/([ािीुूेैोौ])/,'$1॑')]){
        const [result]=stanzas(input);
        assert.equal(result.m?.name,m.name,input+' '+result.error);
        assert.equal(result.cost,0,input);
    }
});

test('native stanza boundaries, speaker headings and source offsets',()=>{
    for(const key of ['newar','sharada']){
        const write=text=>Lipi.encode(text,key);
        const heading=write('श्रीभगवानुवाच ।');
        const verse=write(metres[0].example);
        const source=heading+'\n'+verse+write(' १ ॥ ')+verse;
        const results=stanzas(source);
        assert.equal(results.length,2);
        assert.equal(results[0].speaker,heading);
        for(const result of results){
            assert.equal(result.cost,0);
            const first=result.scans[0].row[0];
            assert.equal(source.slice(first.start,first.end),write('वा'));
        }
        const sample=write('अ॒ग्निमी॑ळे');
        const row=analyse(sample).scans[0].row;
        assert.equal(row.map(s=>sample.slice(s.start,s.end)).join(''),sample);
        assert.equal(row.at(-1).text,'ḻe');
    }
});
test('short vowels, explicit breaks and unsupported marks',()=>{
    assert.deepEqual(Array.from(analyse('ĕ ŏ कॆ कॊ').scans[0].row,x=>x.weight),['L','L','L','L']);
    assert.notEqual(analyse(metres[2].example.replace(' ',' । ')).cost,0);
    assert.ok(analyse('कॊा').error);
});

test('mixed scripts preserve stanza boundaries and the original source ranges',()=>{
    const first=Lipi.encode(metres[0].example,'newar');
    const second=Lipi.encode(dev(metres[7].example),'sharada');
    const text=first+' 𑑑 𑑌\n'+second;
    const results=stanzas(text);
    assert.deepEqual(Array.from(results,r=>r.m.name),['Anuṣṭubh','Vasantatilakā']);
    assert.equal(results[1].scans[0].row[0].start,text.indexOf(second));
    assert.equal(analyse('á ì u̱ e̍').count,4);
    assert.equal(analyse('á ì u̱ e̍').error,undefined);
    assert.ok(analyse('a @ i').error);
});
