const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../static/tithi-engine.js'),'utf8');
const api = vm.runInNewContext(source.split('function findCity')[0] + `
  ({durationLabel,jdUTC,jdOf,msOf,elongAt,nextBoundary,moonLonSid,karanaOf,tithiOf,findPravesha,
    panchangaAt,lunarMonth,lunarLongitudeTT,vedicDay,birthInstants,eventClock,
    chandrabalam,signWarning,lagna:j=>rev(ascLon(j,28.61,77.21)-ayanamsa(j))})`);
const {jdUTC,msOf,nextBoundary,elongAt,vedicDay,birthInstants,eventClock}=api;
const india='Asia/Kolkata', delhi=[28.61,77.21,india];
const midnight=jdUTC(2026,12,17)-5.5/24;
const day=vedicDay(msOf(midnight+.5),...delhi);
function near(actual,expected,tolerance=2){
  assert.ok(Math.abs(actual-expected)<=tolerance,actual+' vs '+expected);
}

test('Meeus lunar longitude example and amanta months',()=>{
  near(api.lunarLongitudeTT(2448724.5),133.162655,.000001);
  assert.equal(api.lunarMonth(midnight).dev,'मार्गशीर्ष');
  assert.equal(api.lunarMonth(jdUTC(2023,7,25)).dev,'अधिक श्रावण');
});

test('each 6 degree crossing starts the correct karana and tithi',()=>{
  for(let k=0;k<60;k++){
    const jd=nextBoundary(midnight,elongAt,k*6,32);
    const el=elongAt(jd);
    assert.equal(api.tithiOf(el).n,Math.floor(k/2)+1);
    assert.equal(api.karanaOf(el).en,api.karanaOf(k*6).en);
    assert.equal(Math.floor(elongAt(jd-1/86400)/6),(k+59)%60);
  }
});

test('1990 birthday returns Chaturdashi and a later end',()=>{
  const pv=api.findPravesha(jdUTC(1990,1,10),2026);
  const d=vedicDay(msOf(pv.jd),...delhi);
  const p=api.panchangaAt(pv.jd,d);
  assert.equal(p.tithi.n,14);
  assert.ok(p.tithiEndH>(msOf(pv.jd)-Date.UTC(d.y,d.m-1,d.d))/3600000+d.tzH+15);
});

// Drik Panchang, Delhi 17 Dec and New York 16 Dec 2026, local minutes.
test('Lahiri transitions and sunrise conventions',()=>{
  const moon=nextBoundary(midnight,api.moonLonSid,330,1);
  near((moon-midnight)*1440,553);
  near((nextBoundary(midnight,api.lagna,270,1)-midnight)*1440,551);
  assert.ok(api.signWarning(moon,api.moonLonSid,30,'Moon',india));
  near((day.riseMs-msOf(midnight))/60000,427);
  assert.ok(vedicDay(msOf(midnight+.5),...delhi,0).riseMs>day.riseMs);
  const ny=jdUTC(2026,12,16,5);
  near((moon-ny)*1440,1363);
  near((vedicDay(msOf(ny+.5),40.71,-74.01,'America/New_York').riseMs-msOf(ny))/60000,434);
  const windows=api.chandrabalam(day,10,msOf(midnight));
  assert.equal(windows.length,1);
  near(windows[0].upto*60,553);
});

test('sunrise boundary, midnight rounding, leap day and polar night',()=>{
  assert.equal(vedicDay(day.riseMs-1,...delhi).d,16);
  assert.equal(vedicDay(day.riseMs+1,...delhi).d,17);
  assert.equal(eventClock(day,23.999),'00:00 (+1)');
  assert.equal(vedicDay(Date.UTC(2024,2,1)-3600000,...delhi).d,29);
  assert.equal(vedicDay(Date.UTC(2026,11,21),78,15,'Arctic/Longyearbyen'),null);
});

test('Stockholm clock gap, repeated time and changing offsets',()=>{
  const tz='Europe/Stockholm';
  assert.equal(birthInstants(2026,3,29,2,30,tz).length,0);
  const repeated=birthInstants(2026,10,25,2,30,tz);
  assert.equal(repeated[1]-repeated[0],3600000);
  const d=vedicDay(Date.UTC(2026,2,28,12),59.33,18.07,tz);
  assert.equal(eventClock(d,26.5),'03:30 (+1) UTC+2');
});

test('report, copied text and calendar share the same birthday', async()=>{
  const values={fBDate:'1990-01-10', fBTime:'05:30', fYear:'2026'};
  const elements={}, handlers={};
  const link={click(){}};
  let blob, copied;
  const document={
    getElementById(id){
      return elements[id]??={value:values[id]||'',classList:{add(){},remove(){}},
        scrollIntoView(){},addEventListener(_,fn){handlers[id]=fn;}};
    },
    createElement:()=>link,body:{appendChild(){}}
  };
  const ctx={document,console,Math,clearTimeout,Blob,URL:{createObjectURL(b){blob=b;}},setTimeout(){},
    navigator:{clipboard:{async writeText(text){copied=text;}}},
    currLoc:{resolve:async()=>null},
    makeSky(){},birthLoc:{resolve:async()=>({lat:28.61,lon:77.21,tz:india,src:'Delhi <centre>'})}};
  const main=source.slice(source.indexOf('let lastReport'),source.indexOf('/* prefill'));
  vm.runInNewContext(source.split('function findCity')[0]+main,ctx);
  for(const year of ['','1899','2201','2026.5']){
    document.getElementById('fYear').value=year;
    await handlers.castBtn();
    assert.match(elements.formErr.innerHTML,/whole target year/);
  }
  elements.fYear.value='2026';
  elements.fUseCurr.checked=true;
  await handlers.castBtn();
  assert.match(elements.formErr.innerHTML,/current residence/);
  ctx.currLoc.resolve=async()=>({lat:59.33,lon:18.07,tz:'Europe/Stockholm',src:'Stockholm'});
  elements.fName.value='Anna & <Bo>';
  await handlers.castBtn();
  assert.equal(elements.formErr.innerHTML,'');
  const html=elements.repBody.innerHTML;
  assert.match(html,/Anna &amp; &lt;Bo&gt;/);
  assert.match(html,/Delhi &lt;centre&gt;/);
  assert.match(html,/Birthplace · Asia\/Kolkata/);
  assert.match(html,/Europe\/Stockholm/);
  assert.deepEqual([...html.matchAll(/class="rep-title">([^<]+)<\/div>/g)].map(m=>m[1]),
    ['Places','Solar day &amp; longitudes','Birth chart basics','Pañcāṅga at birth',
     'Pañcāṅga at Praveśa','Muhūrta &amp; auspiciousness']);
  assert.match(html,/class="dev">[\u0900-\u097f]/);
  handlers.copyBtn();
  assert.match(copied,/Anna & <Bo>/);
  assert.match(copied,/birthplace · Asia\/Kolkata/);
  elements.fYear.value='2027';
  assert.match(elements.repBody.innerHTML,/Shukla Chaturdashī/);
  handlers.icsBtn();
  assert.equal(link.download,'tithi_pravesha_2026.ics');
  const calendar=await blob.text();
  assert.match(calendar,/DTSTART:20260101T/);
  assert.match(calendar,/Shukla Chaturdashī/);
  assert.match(calendar,/Birth Vedic date · 9 Jan 1990 night/);
});

test('day length carries rounded minutes into hours',()=>{
  const d=vedicDay(Date.UTC(2026,7,22,8),...delhi);
  assert.equal(api.durationLabel((d.setMs-d.riseMs)/3600000),'13h 0m');
});

test('coordinates wait for the latest timezone and respect overrides and reset',async()=>{
  const fields={}, lookups=[];
  const container={
    querySelectorAll:()=>[],
    querySelector(key){
      return fields[key]??={get value(){return this.raw??'';},set value(v){this.raw=String(v);},
        classList:{toggle(){}},addEventListener(type,fn){this[type]=fn;}};
    }
  };
  const ctx={container,clearTimeout,setTimeout(){},lookup:()=>new Promise(resolve=>lookups.push(resolve))};
  const loc=vm.runInNewContext(source.split('function makeSky')[0]+
    "detectTz=lookup; buildLoc(container,{defaultTz:'Asia/Kolkata'})",ctx);
  const city=fields['.loc-in'], lat=fields['.loc-lat'], lon=fields['.loc-lon'], zone=fields['.loc-tz'];
  city.value='Delhi'; city.input();
  assert.equal((await loc.resolve('birth')).tz,india);
  city.value=''; city.input();
  assert.equal(await loc.resolve('birth'),null);
  assert.equal(lat.value,'');
  loc.setMode('coord');
  for(const [a,b] of [['91','0'],['0','-181'],['1x','0'],['','1']]){
    lat.value=a; lon.value=b; lon.input();
    assert.equal(await loc.resolve('birth'),null);
  }
  function change(latitude){
    lat.value=latitude; lat.input();
    return loc.resolve('birth');
  }
  const first=change('51'), second=change('59');
  lookups[1]({tz:'Europe/Stockholm',src:'test'});
  assert.equal((await second).tz,'Europe/Stockholm');
  lookups[0]({tz:'Europe/London',src:'test'});
  assert.equal(await first,null);
  assert.equal(zone.value,'Europe/Stockholm');
  const manual=change('45');
  zone.value='Europe/Paris'; zone.change();
  lookups[2]({tz:india,src:'test'});
  assert.equal(await manual,null);
  assert.equal((await loc.resolve('birth')).tz,'Europe/Paris');
  loc.clear();
  loc.setMode('coord');
  lon.value='1';
  const reset=change('55');
  loc.clear();
  lookups[3]({tz:'Europe/London',src:'test'});
  assert.equal(await reset,null);
  assert.equal(zone.value,india);
  assert.equal(await loc.resolve('birth'),null);
});

test('both wheels keep Noto icons on the rings and centre the moving name without an icon',()=>{
  const signs=Array.from('♈♉♊♋♌♍♎♏♐♑♒♓');
  const mansions=Array.from('🐎🔻🔪🛞🦌💧🏹🌸🐍👑🛏🛏✋💎🌿⛩🪷🧿🌱🌊🐘👂🥁⭕⚔🐉🐟');
  const url=ch=>'/static/img/wheel-emojis/emoji_u'+ch.codePointAt(0).toString(16)+'.svg';
  const paths=[...signs,...mansions].map(url);
  assert.equal(new Set(paths).size,38);
  for (const path of new Set(paths)){
    const svg=fs.readFileSync(__dirname+'/..'+path,'utf8');
    assert.match(svg,/<svg\b[^>]*viewBox="0 0 128 128"/);
    assert.doesNotMatch(svg,/<(script|image|text)\b/i);
  }

  const images=[], labels=[];
  function element(tag){
    const node={appendChild(){},addEventListener(){},
      setAttribute(k,v){this[k]=v;}, setAttributeNS(_,k,v){this[k]=v;}};
    if(tag==='image') images.push(node);
    if(tag==='text') labels.push(node);
    return node;
  }
  const makeSky=vm.runInNewContext(source.split('function findCity')[0]+
    source.slice(source.indexOf('let skyUid'),source.indexOf('let map = null'))+'\nmakeSky',
    {document:{createElementNS:(_,tag)=>element(tag)}});
  for(const natal of [undefined,{sun:12,moon:80}]){
    images.length=labels.length=0;
    const wheel=makeSky({querySelector:element},{
      natal,posFn:i=>({sun:0,moon:(i+0.5)*360/27}),statusFn:()=>''
    });
    assert.deepEqual(images.map(img=>img.href),paths);
    assert.deepEqual(images.map(img=>img['xlink:href']),paths);
    for(const i of mansions.keys()){
      wheel.render(i);
      assert.equal(images.length,39);
      const name=images[12+i]['aria-label'];
      const moving=labels.find(label=>label.textContent===name);
      assert.equal(moving['text-anchor'],'middle');
      const angle=(i+0.5)*2*Math.PI/27;
      near(moving.x,110-60*Math.cos(angle),1e-6);
      near(moving.y,109.5-60*Math.sin(angle),1e-6);
      for(const label of labels) assert.doesNotMatch(label.textContent,/\p{Extended_Pictographic}/u);
    }
  }
});
