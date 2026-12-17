const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../static/tithi-engine.js'),'utf8');
const api = vm.runInNewContext(source.split('function findCity')[0] + `
  ({jdUTC,jdOf,msOf,elongAt,nextBoundary,moonLonSid,karanaOf,tithiOf,findPravesha,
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
  let blob;
  const document={
    getElementById(id){
      return elements[id]??={value:values[id]||'',classList:{add(){},remove(){}},
        scrollIntoView(){},addEventListener(_,fn){handlers[id]=fn;}};
    },
    createElement:()=>({click(){}}),body:{appendChild(){}}
  };
  const ctx={document,console,Math,clearTimeout,Blob,URL:{createObjectURL(b){blob=b;}},setTimeout(){},
    makeSky(){},birthLoc:{resolve:async()=>({lat:28.61,lon:77.21,tz:india,src:'Delhi'})}};
  const main=source.slice(source.indexOf('let lastReport'),source.indexOf('/* prefill'));
  vm.runInNewContext(source.split('function findCity')[0]+main,ctx);
  await handlers.castBtn();
  assert.equal(elements.formErr.innerHTML,'');
  assert.match(elements.repBody.innerHTML,/Shukla Chaturdashī/);
  handlers.icsBtn();
  const calendar=await blob.text();
  assert.match(calendar,/DTSTART:20260101T/);
  assert.match(calendar,/Shukla Chaturdashī/);
  assert.match(calendar,/Birth Vedic date · 9 Jan 1990 night/);
});
