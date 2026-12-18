/* ══════════════════════════════════════════════════════════════════════════
   TITHI PRAVEŚA - browser engine
   Astronomy : Schlyter Sun and Meeus lunar longitude
   Ayanāṃśa  : Lahiri / Chitrapākṣa
   Muhūrta   : classical tables, scaled to the real sunrise–sunset span
   ══════════════════════════════════════════════════════════════════════════ */
'use strict';

const D2R = Math.PI/180, R2D = 180/Math.PI;
const rev    = x => ((x % 360) + 360) % 360;
const rev180 = x => { const r = rev(x); return r > 180 ? r - 360 : r; };
const rad    = x => x * D2R;
const deg    = x => x * R2D;
const clamp  = (x,a,b) => Math.max(a, Math.min(b, x));

/* ══════════ UI helpers (defined first - everything below uses them) ══════════ */
const $ = id => document.getElementById(id);
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function toast(msg){
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove('show'), 2200);
}
const escapeText = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function durationLabel(hours){
  const minutes = Math.round(hours * 60);
  return Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm';
}
const row = (k, v) => `<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>`;
const devSpan = (en, dv) => `${en}<span class="dev">${dv}</span>`;


/* ── Julian day ─────────────────────────────────────────────────────────── */
const jdOf = ms => ms / 86400000 + 2440587.5;
const msOf = jd => (jd - 2440587.5) * 86400000;
function jdUTC(y, m, d, h, mi, s){
  h = h || 0; mi = mi || 0; s = s || 0;
  return jdOf(Date.UTC(y, m-1, d, h, mi, s));
}

function kepler(Mdeg, e){
  const M = rad(rev(Mdeg));
  let E = M + e*Math.sin(M)*(1 + e*Math.cos(M));
  for (let i=0;i<30;i++){
    const dE = (E - e*Math.sin(E) - M)/(1 - e*Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-13) break;
  }
  return E;
}

function sunTrueLon(jd){
  const d = jd - 2451543.5;
  const w = rev(282.9404 + 4.70935e-5*d);
  const e = 0.016709 - 1.151e-9*d;
  const M = rev(356.0470 + 0.9856002585*d);
  const E = kepler(M, e);
  const x = Math.cos(E) - e, y = Math.sqrt(1 - e*e)*Math.sin(E);
  return { lon: rev(deg(Math.atan2(y,x)) + w), M, r: Math.hypot(x,y) };
}

// Meeus, Astronomical Algorithms, table 47.A (D, M, M', F, microdegrees).
// The final distance-only term has zero longitude amplitude.
const lunarTerms = [
 [0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],
 [0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],
 [2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],
 [0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],
 [4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],
 [2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],
 [2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689],
 [2,0,-1,2,-2602],[2,-1,-2,0,2390],[1,0,1,0,-2348],[2,-2,0,0,2236],
 [0,1,2,0,-2120],[0,2,0,0,-2069],[2,-2,-1,0,2048],[2,0,1,-2,-1773],
 [2,0,0,2,-1595],[4,-1,-1,0,1215],[0,0,2,2,-1110],[3,0,-1,0,-892],
 [2,1,1,0,-810],[4,-1,-2,0,759],[0,2,-1,0,-713],[2,2,-1,0,-700],
 [2,1,-2,0,691],[2,-1,0,-2,596],[4,0,1,0,549],[0,0,4,0,537],
 [4,-1,0,0,520],[1,0,-2,0,-487],[2,1,0,-2,-399],[0,0,2,-2,-381],
 [1,1,1,0,351],[3,0,-2,0,-340],[4,0,-3,0,330],[2,-1,2,0,327],
 [0,2,1,0,-323],[1,1,-1,0,299],[2,0,3,0,294]
];
// Approximate TT minus UT in seconds, interpolated historical and projected values.
const deltaT = [[1899,-4],[1910,10],[1920,21],[1930,24],[1940,24],[1950,29],
 [1960,33],[1970,40],[1980,51],[1990,57],[2000,64],[2010,66],[2020,69],
 [2026,69],[2050,93],[2100,203],[2150,328],[2202,447]];
function moonPos(jd){
  const year = 2000 + (jd-2451545)/365.2425;
  let k=1;
  while(k<deltaT.length-1 && year>deltaT[k][0]) k++;
  const [a,b]=deltaT[k-1], [c,d]=deltaT[k];
  const tt=jd+(b+(year-a)*(d-b)/(c-a))/86400;
  return {lon:lunarLongitudeTT(tt)};
}
function lunarLongitudeTT(tt){
  const t=(tt-2451545)/36525, t2=t*t, t3=t2*t, t4=t3*t;
  const L=218.3164477+481267.88123421*t-.0015786*t2+t3/538841-t4/65194000;
  const D=rad(297.8501921+445267.1114034*t-.0018819*t2+t3/545868-t4/113065000);
  const M=rad(357.5291092+35999.0502909*t-.0001536*t2+t3/24490000);
  const P=rad(134.9633964+477198.8675055*t+.0087414*t2+t3/69699-t4/14712000);
  const F=rad(93.272095+483202.0175233*t-.0036539*t2-t3/3526000+t4/863310000);
  const E=1-.002516*t-.0000074*t2;
  let sum=3958*Math.sin(rad(119.75+131.849*t))+1962*Math.sin(rad(L)-F)
          +318*Math.sin(rad(53.09+479264.29*t));
  for(const [i,j,k,l,v] of lunarTerms)
    sum+=v*(j===0?1:Math.abs(j)===1?E:E*E)*Math.sin(i*D+j*M+k*P+l*F);
  return rev(L+sum/1e6);
}

const ayanamsa = jd => 23.85298 + (jd - 2451545.0) * 50.290966 / 3600 / 365.25;
function sidereal(jd){
  const a = ayanamsa(jd);
  return { sun: rev(sunTrueLon(jd).lon - a), moon: rev(moonPos(jd).lon - a), ayan: a };
}
const elongAt    = jd => { const p = sidereal(jd); return rev(p.moon - p.sun); };
const moonLonSid = jd => sidereal(jd).moon;
const sumLonSid  = jd => { const p = sidereal(jd); return rev(p.sun + p.moon); };

function gmst(jd){
  const T = (jd - 2451545.0)/36525.0;
  return rev(280.46061837 + 360.98564736629*(jd-2451545.0) + 0.000387933*T*T - T*T*T/38710000.0);
}
function obliquity(jd){
  const T = (jd - 2451545.0)/36525.0;
  return 23.4392911 - 0.0130042*T - 1.64e-7*T*T + 5.04e-7*T*T*T;
}
function eclToEq(lon, jd){
  const eps = rad(obliquity(jd)), lo = rad(lon);
  return { ra: rev(deg(Math.atan2(Math.sin(lo)*Math.cos(eps), Math.cos(lo)))),
           dec: deg(Math.asin(clamp(Math.sin(eps)*Math.sin(lo), -1, 1))) };
}
function azimuthOf(jd, lat, lonEast, eclLon){
  const eq = eclToEq(eclLon, jd);
  const H = rad(rev180(gmst(jd) + lonEast - eq.ra));
  const az = deg(Math.atan2(Math.sin(H), Math.cos(H)*Math.sin(rad(lat)) - Math.tan(rad(eq.dec))*Math.cos(rad(lat))));
  return rev(az + 180);
}
function ascLon(jd, lat, lonEast){
  const lst = rev(gmst(jd) + lonEast), eps = rad(obliquity(jd)), th = rad(lst);
  const num = -Math.cos(th);
  const den = Math.sin(th)*Math.cos(eps) + Math.tan(rad(lat))*Math.sin(eps);
  const A = rev(deg(Math.atan2(num, den))), B = rev(A + 180);
  const azB = azimuthOf(jd, lat, lonEast, B);
  return (azB > 0 && azB < 180) ? B : A;
}

function sunTimes(y, m, d, lat, lonEast, tzH, h0){
  h0 = (h0 === undefined) ? -0.8333 : h0;
  const jd0 = jdUTC(y, m, d, 0);
  let t = 12 - lonEast/15 - tzH, dec = 0;
  for (let k=0;k<6;k++){
    const jd = jd0 + t/24;
    const eq = eclToEq(sunTrueLon(jd).lon, jd);
    const H = rev180(gmst(jd) + lonEast - eq.ra);
    dec = eq.dec;
    t += -H/15.0410;
  }
  const ch = (Math.sin(rad(h0)) - Math.sin(rad(lat))*Math.sin(rad(dec)))/(Math.cos(rad(lat))*Math.cos(rad(dec)));
  if (ch > 1 || ch < -1) return null;
  const H0 = deg(Math.acos(clamp(ch,-1,1))), out = [];
  const tgts = [-H0, H0];
  for (let q=0;q<2;q++){
    const tgt = tgts[q];
    let tt = t + tgt/15.0410;
    for (let k=0;k<6;k++){
      const jd = jd0 + tt/24;
      const eq = eclToEq(sunTrueLon(jd).lon, jd);
      const H = rev180(gmst(jd) + lonEast - eq.ra);
      tt += rev180(tgt - H)/15.0410;
    }
    out.push(tt + tzH);
  }
  return { riseH: out[0], setH: out[1] };
}

/* ── Timezone helpers ───────────────────────────────────────────────────── */
function tzOffsetHours(tz, utcMs){
  try{
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit',
      hour:'2-digit', minute:'2-digit', second:'2-digit'
    }).formatToParts(new Date(utcMs));
    const g = t => parseInt(parts.find(p => p.type === t).value, 10);
    const asUTC = Date.UTC(g('year'), g('month')-1, g('day'), g('hour')%24, g('minute'), g('second'));
    return (asUTC - Math.floor(utcMs/1000)*1000)/3600000;
  }catch(e){ return 0; }
}
function validTz(tz){
  if (!tz) return false;
  try{ new Intl.DateTimeFormat('en-US',{timeZone:tz}); return true; }catch(e){ return false; }
}
function birthInstants(y,m,d,h,mi,tz){
  const wall=Date.UTC(y,m-1,d,h,mi);
  const offsets=new Set([-1,0,1].map(n=>tzOffsetHours(tz,wall+n*86400000)));
  return [...offsets].map(off=>wall-off*3600000)
    .filter(ms=>ms+tzOffsetHours(tz,ms)*3600000===wall).sort((a,b)=>a-b);
}
function fmtNum(h){
  const hh = Math.floor(h + 1e-9), mm = Math.round((h - hh)*60);
  return mm ? `${hh}:${String(mm).padStart(2,'0')}` : `${hh}`;
}
function fmtInTz(utcMs, tz, withTz){
  utcMs=Math.round(utcMs/60000)*60000;
  const d = new Date(utcMs);
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, hourCycle:'h23', day:'2-digit', month:'short', year:'numeric',
    hour:'2-digit', minute:'2-digit'
  }).formatToParts(d).reduce((a,x)=>(a[x.type]=x.value,a),{});
  const wk = new Intl.DateTimeFormat('en-GB',{timeZone:tz,weekday:'short'}).format(d);
  const off = tzOffsetHours(tz, utcMs);
  const os = `UTC${off >= 0 ? '+' : '−'}${fmtNum(Math.abs(off))}`;
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}` + (withTz === false ? '' : ` (${wk}, ${os})`);
}
function datePartsInTz(utcMs, tz){
  const p = new Intl.DateTimeFormat('en-GB',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(utcMs)).reduce((a,x)=>(a[x.type]=x.value,a),{});
  return { y:+p.year, m:+p.month, d:+p.day, h:(+p.hour)%24, mi:+p.minute, s:+p.second };
}
function localDow(utcMs, tzH){ return new Date(utcMs + tzH*3600000).getUTCDay(); }

/* ══════════════ NAME TABLES ══════════════ */
const RASHI = [
  {en:'Meṣa',dev:'मेष',w:'Aries'},          {en:'Vṛṣabha',dev:'वृषभ',w:'Taurus'},
  {en:'Mithuna',dev:'मिथुन',w:'Gemini'},     {en:'Karka',dev:'कर्क',w:'Cancer'},
  {en:'Siṃha',dev:'सिंह',w:'Leo'},           {en:'Kanyā',dev:'कन्या',w:'Virgo'},
  {en:'Tulā',dev:'तुला',w:'Libra'},          {en:'Vṛścika',dev:'वृश्चिक',w:'Scorpio'},
  {en:'Dhanu',dev:'धनु',w:'Sagittarius'},    {en:'Makara',dev:'मकर',w:'Capricorn'},
  {en:'Kumbha',dev:'कुम्भ',w:'Aquarius'},    {en:'Mīna',dev:'मीन',w:'Pisces'}
];
// Noto 2D SVG filenames use the base code point without variation selectors.
const wheelIconUrl = code => `/static/img/wheel-emojis/emoji_u${code.toString(16)}.svg`;
const ARIES = 0x2648;

const NAK = [
  ['Ashwinī','अश्विनी',0x1f40e],['Bharaṇī','भरणी',0x1f53b],['Kṛttikā','कृत्तिका',0x1f52a],['Rohiṇī','रोहिणी',0x1f6de],
  ['Mṛgashīrā','मृगशिरा',0x1f98c],['Ārdrā','आर्द्रा',0x1f4a7],['Punarvasu','पुनर्वसु',0x1f3f9],['Pushya','पुष्य',0x1f338],
  ['Āshleshā','आश्लेषा',0x1f40d],['Maghā','मघा',0x1f451],['Pūrva Phalgunī','पूर्वफल्गुनी',0x1f6cf],['Uttara Phalgunī','उत्तरफल्गुनी',0x1f6cf],
  ['Hasta','हस्त',0x270b],['Chitrā','चित्रा',0x1f48e],['Swātī','स्वाती',0x1f33f],['Vishākhā','विशाखा',0x26e9],
  ['Anurādhā','अनुराधा',0x1fab7],['Jyeshṭhā','ज्येष्ठा',0x1f9ff],['Mūla','मूल',0x1f331],['Pūrva Ashāḍhā','पूर्वाषाढा',0x1f30a],
  ['Uttara Ashāḍhā','उत्तराषाढा',0x1f418],['Shravaṇa','श्रवण',0x1f442],['Dhaniṣṭhā','धनिष्ठा',0x1f941],['Shatabhishā','शतभिषा',0x2b55],
  ['Pūrva Bhādrapadā','पूर्वभाद्रपदा',0x2694],['Uttara Bhādrapadā','उत्तरभाद्रपदा',0x1f409],['Revatī','रेवती',0x1f41f]
];
const TITHI = [
  ['Pratipad','प्रतिपदा'],['Dwitiyā','द्वितीया'],['Tṛtīyā','तृतीया'],['Chaturthī','चतुर्थी'],['Pañchamī','पञ्चमी'],
  ['Ṣhaṣṭhī','षष्ठी'],['Saptamī','सप्तमी'],['Aṣṭhamī','अष्टमी'],['Navamī','नवमी'],['Dashamī','दशमी'],
  ['Ekādashī','एकादशी'],['Dwādashī','द्वादशी'],['Trayodashī','त्रयोदशी'],['Chaturdashī','चतुर्दशी']
];
const YOGA = [
  ['Vishkambha','विष्कम्भ'],['Prīti','प्रीति'],['Āyushmān','आयुष्मान्'],['Saubhāgya','सौभाग्य'],['Shobhana','शोभन'],
  ['Atigaṇḍa','अतिगण्ड'],['Sukarmā','सुकर्मा'],['Dhṛti','धृति'],['Shūla','शूल'],['Gaṇḍa','गण्ड'],
  ['Vṛddhi','वृद्धि'],['Dhruva','ध्रुव'],['Vyāghāta','व्याघात'],['Harshaṇa','हर्षण'],['Vajra','वज्र'],
  ['Siddhi','सिद्धि'],['Vyatīpāta','व्यतीपात'],['Varīyān','वरीयान्'],['Parigha','परिघ'],['Shiva','शिव'],
  ['Siddha','सिद्ध'],['Sādhya','साध्य'],['Shubha','शुभ'],['Shukla','शुक्ल'],['Brahmā','ब्रह्म'],
  ['Indra','इन्द्र'],['Vaidhṛti','वैधृति']
];
const KARANA = [
  ['Bava','बव'],['Balava','बालव'],['Kaulava','कौलव'],['Taitila','तैतिल'],['Gara','गर'],
  ['Vaṇija','वणिज'],['Vishti','विष्टि'],['Shakuni','शकुनि'],['Chatushpada','चतुष्पद'],['Nāga','नाग'],['Kimstughna','किंस्तुघ्न']
];
const MONTHS = [
  ['Chaitra','चैत्र'],['Vaishākha','वैशाख'],['Jyeshṭha','ज्येष्ठ'],['Āshāḍha','आषाढ'],['Shrāvaṇa','श्रावण'],
  ['Bhādrapada','भाद्रपद'],['Āshwina','आश्विन'],['Kārtika','कार्तिक'],['Mārgashīrṣha','मार्गशीर्ष'],
  ['Pausha','पौष'],['Māgha','माघ'],['Phālguna','फाल्गुन']
];
const VARA = [
  ['Sunday','रविवासर'],['Monday','सोमवासर'],['Tuesday','मङ्गलवासर'],['Wednesday','बुधवासर'],
  ['Thursday','गुरुवासर'],['Friday','शुक्रवासर'],['Saturday','शनिवासर']
];
const SAMVATSARA = ['Prabhava','Vibhava','Shukla','Pramoda','Prajāpati','Aṅgira','Shrīmukha','Bhava','Yuva','Dhātri',
  'Īshvara','Bahudhānya','Pramāthi','Vikrama','Vṛisha','Chitrabhānu','Subhānu','Tāraṇa','Pārthiva','Vyaya',
  'Sarvajit','Sarvadhāri','Virodhi','Vikṛta','Khara','Nandana','Vijaya','Jaya','Manmatha','Durmukhī',
  'Hemalamba','Vilamba','Vikāri','Shārvari','Plava','Shubhakṛt','Shobhana','Krodhi','Vishvāvasu','Parābhava',
  'Plavaṅga','Kīlaka','Saumya','Sādhāraṇa','Virodhakṛt','Paridhāvi','Pramādīcha','Ānanda','Rākshasa','Nala',
  'Piṅgala','Kalāyukti','Siddhārthi','Raudra','Durmati','Dundubhi','Rudhirodgāri','Raktākshi','Krodhana','Akshaya'];

const AMRIT_X = [16.8,19.2,21.6,20.8,15.2,14,21.6,17.6,22.4,21.6,17.6,16.8,18,17.6,15.2,15.2,13.6,15.2,17.6,19.2,17.6,13.6,13.6,16.8,16,19.2,21.6];
const VARJ_X  = [[20],[9.6],[12],[16],[5.6],[8.4],[12],[8],[12.8],[12],[8],[7.2],[8.4],[8],[5.6],[5.6],[4],[5.6],[8,22.4],[9.6],[8],[4],[4],[7.2],[6.4],[9.6],[12]];

const RAHU_SEG   = [8,2,7,5,6,4,3];
const YAMA_SEG   = [5,4,3,2,1,7,6];
const GULIKA_SEG = [7,6,5,4,3,2,1];
const DURMUH = [
  [[0,10.4/12]],
  [[0,6.4/12],[0,8.8/12]],
  [[0,2.4/12],[1,4.8/12]],
  [[0,5.6/12]],
  [[0,4/12],[0,8.8/12]],
  [[0,2.4/12],[0,6.4/12]],
  [[0,1.6/12]]
];

/* ══════════════ PLACES ══════════════ */
const CITIES = [
 ['Chennai',13.0827,80.2707,'Asia/Kolkata'],['Mumbai',19.0760,72.8777,'Asia/Kolkata'],['Delhi',28.7041,77.1025,'Asia/Kolkata'],
 ['New Delhi',28.6139,77.2090,'Asia/Kolkata'],['Bengaluru',12.9716,77.5946,'Asia/Kolkata'],['Hyderabad',17.3850,78.4867,'Asia/Kolkata'],
 ['Kolkata',22.5726,88.3639,'Asia/Kolkata'],['Pune',18.5204,73.8567,'Asia/Kolkata'],['Ahmedabad',23.0225,72.5714,'Asia/Kolkata'],
 ['Jaipur',26.9124,75.7873,'Asia/Kolkata'],['Surat',21.1702,72.8311,'Asia/Kolkata'],['Lucknow',26.8467,80.9462,'Asia/Kolkata'],
 ['Kanpur',26.4499,80.3319,'Asia/Kolkata'],['Nagpur',21.1458,79.0882,'Asia/Kolkata'],['Indore',22.7196,75.8577,'Asia/Kolkata'],
 ['Bhopal',23.2599,77.4126,'Asia/Kolkata'],['Coimbatore',11.0168,76.9558,'Asia/Kolkata'],['Kochi',9.9312,76.2673,'Asia/Kolkata'],
 ['Thiruvananthapuram',8.5241,76.9366,'Asia/Kolkata'],['Madurai',9.9252,78.1198,'Asia/Kolkata'],['Visakhapatnam',17.6868,83.2185,'Asia/Kolkata'],
 ['Vijayawada',16.5062,80.6480,'Asia/Kolkata'],['Bhubaneswar',20.2961,85.8245,'Asia/Kolkata'],['Patna',25.5941,85.1376,'Asia/Kolkata'],
 ['Ranchi',23.3441,85.3096,'Asia/Kolkata'],['Raipur',21.2514,81.6296,'Asia/Kolkata'],['Vadodara',22.3072,73.1812,'Asia/Kolkata'],
 ['Agra',27.1767,78.0081,'Asia/Kolkata'],['Varanasi',25.3176,82.9739,'Asia/Kolkata'],['Amritsar',31.6340,74.8723,'Asia/Kolkata'],
 ['Chandigarh',30.7333,76.7794,'Asia/Kolkata'],['Shimla',31.1048,77.1734,'Asia/Kolkata'],['Dehradun',30.3165,78.0322,'Asia/Kolkata'],
 ['Guwahati',26.1445,91.7362,'Asia/Kolkata'],['Gangtok',27.3389,88.6065,'Asia/Kolkata'],['Panaji',15.4909,73.8278,'Asia/Kolkata'],
 ['Mangaluru',12.9141,74.8560,'Asia/Kolkata'],['Mysuru',12.2958,76.6394,'Asia/Kolkata'],['Tirupati',13.6288,79.4161,'Asia/Kolkata'],
 ['Vellore',12.9165,79.1325,'Asia/Kolkata'],['Salem',11.6643,78.1460,'Asia/Kolkata'],['Tiruchirappalli',10.7905,78.7047,'Asia/Kolkata'],
 ['Gurugram',28.4595,77.0266,'Asia/Kolkata'],['Noida',28.5355,77.3910,'Asia/Kolkata'],['Thane',19.2183,72.9781,'Asia/Kolkata'],
 ['Udaipur',24.5854,73.7125,'Asia/Kolkata'],['Jodhpur',26.2389,73.0243,'Asia/Kolkata'],['Puducherry',11.9416,79.8083,'Asia/Kolkata'],
 ['Siliguri',26.7271,88.3953,'Asia/Kolkata'],['Jammu',32.7266,74.8570,'Asia/Kolkata'],['Srinagar',34.0837,74.7973,'Asia/Kolkata'],
 ['Port Blair',11.6234,92.7265,'Asia/Kolkata'],['Kathmandu',27.7172,85.3240,'Asia/Kathmandu'],['Colombo',6.9271,79.8612,'Asia/Colombo'],
 ['Dhaka',23.8103,90.4125,'Asia/Dhaka'],['Thimphu',27.4728,89.6390,'Asia/Thimphu'],['Karachi',24.8607,67.0011,'Asia/Karachi'],
 ['Lahore',31.5204,74.3587,'Asia/Karachi'],['Islamabad',33.6844,73.0479,'Asia/Karachi'],['Kabul',34.5553,69.2075,'Asia/Kabul'],
 ['Dubai',25.2048,55.2708,'Asia/Dubai'],['Abu Dhabi',24.4539,54.3773,'Asia/Dubai'],['Doha',25.2854,51.5310,'Asia/Qatar'],
 ['Riyadh',24.7136,46.6753,'Asia/Riyadh'],['Jeddah',21.4858,39.1925,'Asia/Riyadh'],['Muscat',23.5880,58.3829,'Asia/Muscat'],
 ['Kuwait City',29.3759,47.9774,'Asia/Kuwait'],['Manama',26.2285,50.5860,'Asia/Bahrain'],['Tehran',35.6892,51.3890,'Asia/Tehran'],
 ['Singapore',1.3521,103.8198,'Asia/Singapore'],['Kuala Lumpur',3.1390,101.6869,'Asia/Kuala_Lumpur'],['Jakarta',-6.2088,106.8456,'Asia/Jakarta'],
 ['Bangkok',13.7563,100.5018,'Asia/Bangkok'],['Manila',14.5995,120.9842,'Asia/Manila'],['Ho Chi Minh City',10.8231,106.6297,'Asia/Ho_Chi_Minh'],
 ['Tokyo',35.6762,139.6503,'Asia/Tokyo'],['Osaka',34.6937,135.5023,'Asia/Tokyo'],['Seoul',37.5665,126.9780,'Asia/Seoul'],
 ['Beijing',39.9042,116.4074,'Asia/Shanghai'],['Shanghai',31.2304,121.4737,'Asia/Shanghai'],['Hong Kong',22.3193,114.1694,'Asia/Hong_Kong'],
 ['Taipei',25.0330,121.5654,'Asia/Taipei'],['Sydney',-33.8688,151.2093,'Australia/Sydney'],['Melbourne',-37.8136,144.9631,'Australia/Melbourne'],
 ['Brisbane',-27.4698,153.0251,'Australia/Brisbane'],['Perth',-31.9505,115.8605,'Australia/Perth'],['Auckland',-36.8485,174.7633,'Pacific/Auckland'],
 ['Wellington',-41.2866,174.7756,'Pacific/Auckland'],['Suva',-18.1248,178.4501,'Pacific/Fiji'],['Port Louis',-20.1609,57.5012,'Indian/Mauritius'],
 ['London',51.5074,-0.1278,'Europe/London'],['Dublin',53.3498,-6.2603,'Europe/Dublin'],['Paris',48.8566,2.3522,'Europe/Paris'],
 ['Berlin',52.5200,13.4050,'Europe/Berlin'],['Amsterdam',52.3676,4.9041,'Europe/Amsterdam'],['Brussels',50.8503,4.3517,'Europe/Brussels'],
 ['Zurich',47.3769,8.5417,'Europe/Zurich'],['Vienna',48.2082,16.3738,'Europe/Vienna'],['Rome',41.9028,12.4964,'Europe/Rome'],
 ['Madrid',40.4168,-3.7038,'Europe/Madrid'],['Lisbon',38.7223,-9.1393,'Europe/Lisbon'],['Stockholm',59.3293,18.0686,'Europe/Stockholm'],
 ['Oslo',59.9139,10.7522,'Europe/Oslo'],['Copenhagen',55.6761,12.5683,'Europe/Copenhagen'],['Helsinki',60.1699,24.9384,'Europe/Helsinki'],
 ['Warsaw',52.2297,21.0122,'Europe/Warsaw'],['Prague',50.0755,14.4378,'Europe/Prague'],['Athens',37.9838,23.7275,'Europe/Athens'],
 ['Istanbul',41.0082,28.9784,'Europe/Istanbul'],['Moscow',55.7558,37.6173,'Europe/Moscow'],['Reykjavik',64.1466,-21.9426,'Atlantic/Reykjavik'],
 ['Jerusalem',31.7683,35.2137,'Asia/Jerusalem'],['Tel Aviv',32.0853,34.7818,'Asia/Jerusalem'],['Cairo',30.0444,31.2357,'Africa/Cairo'],
 ['Nairobi',-1.2921,36.8219,'Africa/Nairobi'],['Johannesburg',-26.2041,28.0473,'Africa/Johannesburg'],['Lagos',6.5244,3.3792,'Africa/Lagos'],
 ['Accra',5.6037,-0.1870,'Africa/Accra'],['Casablanca',33.5731,-7.5898,'Africa/Casablanca'],['Addis Ababa',9.0320,38.7469,'Africa/Addis_Ababa'],
 ['New York',40.7128,-74.0060,'America/New_York'],['Boston',42.3601,-71.0589,'America/New_York'],['Philadelphia',39.9526,-75.1652,'America/New_York'],
 ['Washington',38.9072,-77.0369,'America/New_York'],['Atlanta',33.7490,-84.3880,'America/New_York'],['Miami',25.7617,-80.1918,'America/New_York'],
 ['Chicago',41.8781,-87.6298,'America/Chicago'],['Dallas',32.7767,-96.7970,'America/Chicago'],['Houston',29.7604,-95.3698,'America/Chicago'],
 ['Minneapolis',44.9778,-93.2650,'America/Chicago'],['Denver',39.7392,-104.9903,'America/Denver'],['Phoenix',33.4484,-112.0740,'America/Phoenix'],
 ['Los Angeles',34.0522,-118.2437,'America/Los_Angeles'],['San Francisco',37.7749,-122.4194,'America/Los_Angeles'],['Seattle',47.6062,-122.3321,'America/Los_Angeles'],
 ['San Diego',32.7157,-117.1611,'America/Los_Angeles'],['Las Vegas',36.1699,-115.1398,'America/Los_Angeles'],['Honolulu',21.3069,-157.8583,'Pacific/Honolulu'],
 ['Anchorage',61.2181,-149.9003,'America/Anchorage'],['Toronto',43.6532,-79.3832,'America/Toronto'],['Vancouver',49.2827,-123.1207,'America/Vancouver'],
 ['Montreal',45.5019,-73.5674,'America/Toronto'],['Mexico City',19.4326,-99.1332,'America/Mexico_City'],['Guatemala City',14.6349,-90.5069,'America/Guatemala'],
 ['San José',9.9281,-84.0907,'America/Costa_Rica'],['Panama City',8.9824,-79.5199,'America/Panama'],['Bogotá',4.7110,-74.0721,'America/Bogota'],
 ['Quito',-0.1807,-78.4678,'America/Guayaquil'],['Lima',-12.0464,-77.0428,'America/Lima'],['Santiago',-33.4489,-70.6693,'America/Santiago'],
 ['Buenos Aires',-34.6037,-58.3816,'America/Argentina/Buenos_Aires'],['São Paulo',-23.5505,-46.6333,'America/Sao_Paulo'],
 ['Rio de Janeiro',-22.9068,-43.1729,'America/Sao_Paulo'],['Montevideo',-34.9011,-56.1645,'America/Montevideo'],['Caracas',10.4806,-66.9036,'America/Caracas'],
 ['Edison',40.5187,-74.4121,'America/New_York'],['Bridgewater',40.5598,-74.5518,'America/New_York'],['Fremont',37.5485,-121.9886,'America/Los_Angeles']
];
const TZ_EXTRA = ['UTC','Asia/Kolkata','Asia/Kathmandu','Asia/Colombo','Asia/Dhaka','Asia/Dubai','Asia/Singapore','Asia/Kuala_Lumpur',
 'Asia/Jakarta','Asia/Bangkok','Asia/Ho_Chi_Minh','Asia/Manila','Asia/Shanghai','Asia/Hong_Kong','Asia/Taipei','Asia/Tokyo','Asia/Seoul',
 'Australia/Sydney','Australia/Melbourne','Australia/Brisbane','Australia/Perth','Pacific/Auckland','Pacific/Fiji','Europe/London','Europe/Dublin',
 'Europe/Paris','Europe/Berlin','Europe/Amsterdam','Europe/Brussels','Europe/Zurich','Europe/Vienna','Europe/Rome','Europe/Madrid','Europe/Lisbon',
 'Europe/Stockholm','Europe/Oslo','Europe/Copenhagen','Europe/Helsinki','Europe/Warsaw','Europe/Prague','Europe/Athens','Europe/Istanbul',
 'Europe/Moscow','Africa/Cairo','Africa/Nairobi','Africa/Johannesburg','Africa/Lagos','Asia/Jerusalem','America/New_York','America/Chicago',
 'America/Denver','America/Phoenix','America/Los_Angeles','America/Anchorage','Pacific/Honolulu','America/Toronto','America/Vancouver',
 'America/Mexico_City','America/Sao_Paulo','America/Buenos_Aires','America/Santiago','America/Bogota','America/Lima'];
const ALL_TZ = (()=>{ const s = new Set(TZ_EXTRA); CITIES.forEach(c=>s.add(c[3])); return Array.from(s).sort(); })();

/* ══════════════ PAÑCĀṄGA DERIVATIONS ══════════════ */
function tithiOf(el){
  const n = Math.floor(el/12) + 1;
  if (n === 15) return { n, en:'Pūrṇimā', dev:'पूर्णिमा', paksha:'Shukla', pakDev:'शुक्ल', frac:(el%12)/12 };
  if (n >= 30)  return { n, en:'Amāvasyā', dev:'अमावस्या', paksha:'Krishna', pakDev:'कृष्ण', frac:(el%12)/12 };
  const idx = n <= 14 ? n-1 : n-16;
  return { n, en:TITHI[idx][0], dev:TITHI[idx][1],
           paksha: n<=14 ? 'Shukla' : 'Krishna', pakDev: n<=14 ? 'शुक्ल' : 'कृष्ण', frac:(el%12)/12 };
}
function nakOf(moonLon){
  const W = 360/27, i = Math.floor(moonLon/W) % 27;
  const pada = Math.floor((moonLon % W)/(360/108)) + 1;
  return { i, pada, en:NAK[i][0], dev:NAK[i][1], icon:NAK[i][2] };
}
function karanaOf(el){
  const k = Math.floor(el/6) % 60;
  if (k === 0)  return { en:'Kimstughna', dev:'किंस्तुघ्न' };
  if (k >= 57)  return { en:KARANA[k-50][0], dev:KARANA[k-50][1] };
  return { en:KARANA[(k-1)%7][0], dev:KARANA[(k-1)%7][1] };
}
function yogaOf(jd){
  const p = sidereal(jd);
  const i = Math.floor(rev(p.sun + p.moon)/(360/27)) % 27;
  return { i, en:YOGA[i][0], dev:YOGA[i][1] };
}

function crossings(jdA, jdB, fn, target, step){
  const out = [];
  let left = jdA, pd = rev180(target - fn(left));
  while (left < jdB){
    const jd = Math.min(left + step, jdB);
    const v = fn(jd), d = rev180(target - v);
    if (pd > 0 && d <= 0){
      let lo = left, hi = jd;
      for (let k=0;k<48;k++){
        const mid = (lo+hi)/2;
        if (rev180(target - fn(mid)) > 0) lo = mid; else hi = mid;
      }
      // Use the first representable instant on the new side of the boundary.
      out.push(hi);
    }
    left = jd; pd = d;
  }
  return out;
}
function nextBoundary(jd, fn, targetDeg, span){
  const c = crossings(jd, jd + span, fn, rev(targetDeg), 0.02);
  return c.length ? c[0] : null;
}
function prevBoundary(jd, fn, targetDeg, span){
  const c = crossings(jd - span, jd, fn, rev(targetDeg), 0.02);
  return c.length ? c[c.length-1] : null;
}

function findPravesha(birthJd, year){
  const b = sidereal(birthJd);
  const el0 = rev(b.moon - b.sun);
  const n0 = Math.floor(el0/12) + 1;
  const r0 = Math.floor(b.sun/30);
  const target = ((n0-1)*12) % 360;
  const jdA = jdUTC(year-1, 11, 1), jdB = jdUTC(year+1, 2, 10);
  const all = crossings(jdA, jdB, elongAt, target, 0.02);
  const inRashi = all.filter(jd => Math.floor(sidereal(jd).sun/30) === r0);
  const birthD = new Date(msOf(birthJd));
  let anchor = jdUTC(year, birthD.getUTCMonth()+1, birthD.getUTCDate());
  const sr = crossings(jdA, jdB, jd => rev(sunTrueLon(jd).lon-ayanamsa(jd)), b.sun, 0.5)
              .filter(jd => jd >= jdUTC(year,1,1) && jd <= jdUTC(year,12,31,23.99));
  if (sr.length) anchor = sr[0];
  if (!inRashi.length) return { jd:null, n0, r0, natalSun:b.sun, anchor, candidates:all, matched:[] };
  const sorted = inRashi.slice().sort((x,y) => Math.abs(x-anchor) - Math.abs(y-anchor));
  return { jd: sorted[0], n0, r0, natalSun:b.sun, anchor, candidates:all, matched:sorted };
}

function lunarMonth(jd){
  const startJd = prevBoundary(jd, elongAt, 0, 32);
  if (startJd === null) throw new Error('Cannot locate preceding new moon.');
  const r1 = Math.floor(sidereal(startJd).sun/30);
  const nx = nextBoundary(startJd + 0.05, elongAt, 0, 32);
  const adhika = nx ? (Math.floor(sidereal(nx).sun/30) === r1) : false;
  const idx = (r1 + 1) % 12;
  return { en:(adhika ? 'Adhika ' : '') + MONTHS[idx][0], dev:(adhika ? 'अधिक ' : '') + MONTHS[idx][1], adhika };
}
function samvatsara(jd){
  const d = new Date(msOf(jd));
  let y = d.getUTCFullYear();
  if (d.getUTCMonth() < 3 || (d.getUTCMonth() === 3 && d.getUTCDate() < 15)) y -= 1;
  const idx = ((y + 53) % 60 + 60) % 60;
  return { en:SAMVATSARA[idx], idx, approx:true };
}

/* ── Muhūrta ────────────────────────────────────────────────────────────── */
const localMidnightUtc = (y,m,d,tzH) => Date.UTC(y, m-1, d) - tzH*3600000;

function vedicDay(utcMs, lat, lon, tz, h0){
  const p = datePartsInTz(utcMs, tz);
  function riseSet(y,m,d){
    const off = tzOffsetHours(tz, Date.UTC(y,m-1,d,12));
    const st = sunTimes(y,m,d,lat,lon,off,h0);
    if (!st) return null;
    const mid = localMidnightUtc(y,m,d,off);
    return { y,m,d, riseMs: mid + st.riseH*3600000, setMs: mid + st.setH*3600000, tzH: off };
  }
  const dObj  = new Date(Date.UTC(p.y, p.m-1, p.d));
  const prevD = new Date(dObj.getTime() - 86400000), nextD = new Date(dObj.getTime() + 86400000);
  const prev2 = new Date(dObj.getTime() - 172800000);
  let cur  = riseSet(p.y, p.m, p.d);
  let prev = riseSet(prevD.getUTCFullYear(), prevD.getUTCMonth()+1, prevD.getUTCDate());
  let next = riseSet(nextD.getUTCFullYear(), nextD.getUTCMonth()+1, nextD.getUTCDate());
  if (cur && utcMs < cur.riseMs && prev){
    const shift = cur; cur = prev;
    prev = riseSet(prev2.getUTCFullYear(), prev2.getUTCMonth()+1, prev2.getUTCDate());
    next = shift;
  }
  if (!cur || !next || !prev) return null;
  return { y:cur.y, m:cur.m, d:cur.d, tzH:cur.tzH, tz,
           riseMs:cur.riseMs, setMs:cur.setMs, nextRiseMs:next.riseMs, prevSetMs:prev.setMs };
}

// Durations use elapsed hours. Convert each endpoint separately for DST.
function eventClock(day,h){
  if (!Number.isFinite(h)) return '-';
  const base=Date.UTC(day.y,day.m-1,day.d);
  const ms=Math.round((base+(h-day.tzH)*3600000)/60000)*60000;
  const offset=tzOffsetHours(day.tz,ms);
  const local=new Date(ms+offset*3600000);
  const delta=Math.floor((local-base)/86400000);
  const suffix=delta ? ' ('+(delta>0?'+':'')+delta+')' : '';
  const zone=offset===day.tzH?'':' UTC'+(offset>=0?'+':'-')+fmtNum(Math.abs(offset));
  return local.toISOString().slice(11,16)+suffix+zone;
}
function solarLabel(day,ms){
  return [day.d,MON[day.m-1],day.y,ms<day.setMs?'day':'night'].join(' ');
}
function signWarning(jd,fn,minutes,label,tz){
  const start=jd-minutes/1440, end=jd+minutes/1440;
  let lo=start, sign=Math.floor(fn(lo)/30);
  for(let hi=start+1/1440;hi<=end+1e-8;hi+=1/1440){
    if(Math.floor(fn(hi)/30)!==sign){
      let right=hi;
      for(let i=0;i<20;i++){
        const mid=(lo+right)/2;
        if(Math.floor(fn(mid)/30)===sign) lo=mid; else right=mid;
      }
      return label+' changes sign near '+fmtInTz(msOf(right),tz)+'. Check the recorded birth time.';
    }
    lo=hi;
  }
  return '';
}
const inRange  = (t,a,b) => t >= a && t <= b;

function chandrabalam(day,natal,mid0){
  const out=[];
  let start=jdOf(day.riseMs);
  const end=jdOf(day.nextRiseMs);
  while(start<end){
    const rasi=Math.floor(moonLonSid(start)/30);
    const stop=Math.min(end,nextBoundary(start,moonLonSid,30*(rasi+1),3) ?? end);
    if([1,3,6,7,10,11].includes((rasi-natal+12)%12+1))
      out.push({rasi,from:(msOf(start)-mid0)/3600000,upto:(msOf(stop)-mid0)/3600000});
    start=stop;
  }
  return out;
}

function muhurta(day, jdMoment, lat, lon, natalMoonRashi){
  const tzH = day.tzH;
  const mid0 = localMidnightUtc(day.y, day.m, day.d, tzH);
  const rH  = (day.riseMs - mid0)/3600000;
  const sH  = (day.setMs  - mid0)/3600000;
  const nrH = (day.nextRiseMs - mid0)/3600000;
  const psH = (day.prevSetMs  - mid0)/3600000;
  const dayDur = sH - rH, nightDur = nrH - sH, prevNightDur = rH - psH;
  const seg = dayDur/8, muh = dayDur/15, nightMuh = prevNightDur/15;
  const dowLocal = localDow(day.riseMs, tzH);
  const tH = (msOf(jdMoment) - mid0)/3600000;

  const rahu    = [rH + (RAHU_SEG[dowLocal]-1)*seg,   rH + RAHU_SEG[dowLocal]*seg];
  const yama    = [rH + (YAMA_SEG[dowLocal]-1)*seg,   rH + YAMA_SEG[dowLocal]*seg];
  const gulika  = [rH + (GULIKA_SEG[dowLocal]-1)*seg, rH + GULIKA_SEG[dowLocal]*seg];
  const abhijit = [rH + 7*muh, rH + 8*muh];
  const vijaya  = [rH + 10*muh, rH + 11*muh];
  const brahma  = [rH - 2*nightMuh, rH - nightMuh];
  const godhuli = [sH, sH + 24/60];
  const dur = DURMUH[dowLocal].map(pair => {
    const base = pair[0], frac = pair[1];
    const start = base === 0 ? rH + dayDur*frac : sH + nightDur*frac;
    return [start, start + dayDur*0.8/12];
  });

  const moonNow = sidereal(jdMoment).moon;
  const ni = Math.floor(moonNow/(360/27)) % 27;
  const nakStartJd = prevBoundary(jdMoment, moonLonSid, ni*(360/27), 1.6);
  const nakEndJd   = nextBoundary(jdMoment, moonLonSid, ((ni+1)*(360/27)) % 360, 2.0);
  let amrit = [null,null], varj = [];
  if (nakStartJd !== null && nakEndJd !== null){
    const nakDurH = (nakEndJd - nakStartJd)*24;
    const nakStartH = (msOf(nakStartJd) - mid0)/3600000;
    const scale = nakDurH/24;
    const as = nakStartH + AMRIT_X[ni]*scale;
    amrit = [as, as + nakDurH/15];
    varj = VARJ_X[ni].map(x => { const s = nakStartH + x*scale; return [s, s + nakDurH/15]; });
  }

  const cb = chandrabalam(day,natalMoonRashi,mid0);
  const moonR = Math.floor(moonNow/30);
  const csActive = (moonR === (natalMoonRashi + 7) % 12);
  const exitJd = nextBoundary(jdMoment, moonLonSid, ((moonR+1)*30) % 360, 3.0);

  return {
    sunrise:rH, sunset:sH, nextSunrise:nrH, dayDur, nightDur, dow:dowLocal,
    rahu, yama, gulika, abhijit, vijaya, brahma, godhuli, dur, amrit, varj, cb,
    inRahu: inRange(tH, rahu[0], rahu[1]),
    inGulika: inRange(tH, gulika[0], gulika[1]),
    inYama: inRange(tH, yama[0], yama[1]),
    inAbhijit: inRange(tH, abhijit[0], abhijit[1]),
    inVijaya: inRange(tH, vijaya[0], vijaya[1]),
    inDur: dur.some(w => inRange(tH, w[0], w[1])),
    inVarj: varj.some(w => inRange(tH, w[0], w[1])),
    inAmrit: (amrit[0] !== null) && inRange(tH, amrit[0], amrit[1]),
    chandrashtama: csActive, moonRasi: moonR, csEnd: exitJd, tH
  };
}

function panchangaAt(jd, day){
  const p = sidereal(jd);
  const el = rev(p.moon - p.sun);
  const t = tithiOf(el), nk = nakOf(p.moon), yg = yogaOf(jd), kr = karanaOf(el);
  const mid0 = localMidnightUtc(day.y, day.m, day.d, day.tzH);
  const toH = j => j === null ? null : (msOf(j) - mid0)/3600000;
  const tEnd = nextBoundary(jd, elongAt, ((Math.floor(el/12)+1)*12) % 360, 2.0);
  const nEnd = nextBoundary(jd, moonLonSid, ((nk.i+1)*(360/27)) % 360, 1.6);
  const yEnd = nextBoundary(jd, sumLonSid, ((yg.i+1)*(360/27)) % 360, 1.6);
  const kEnd = nextBoundary(jd, elongAt, ((Math.floor(el/6)+1)*6) % 360, 1.2);
  return {
    sun:p.sun, moon:p.moon, el, tithi:t, nak:nk, yoga:yg, karana:kr, ayan:p.ayan,
    tithiEndH: toH(tEnd), nakEndH: toH(nEnd), yogaEndH: toH(yEnd), karanaEndH: toH(kEnd),
    vara: VARA[localDow(day.riseMs, day.tzH)],
    rashiSun: Math.floor(p.sun/30), rashiMoon: Math.floor(p.moon/30)
  };
}

/* ══════════════ GEOCODING + TIMEZONE DETECTION ══════════════ */
function findCity(q){
  if (!q) return null;
  const s = q.trim().toLowerCase();
  if (!s) return null;
  let hit = CITIES.find(c => c[0].toLowerCase() === s);
  if (!hit) hit = CITIES.find(c => c[0].toLowerCase().startsWith(s) && s.length > 2);
  if (!hit){
    const first = s.split(',')[0].trim();
    hit = CITIES.find(c => c[0].toLowerCase() === first);
  }
  return hit || null;
}
async function nominatim(q){
  const ctl = new AbortController(); const to = setTimeout(()=>ctl.abort(), 7000);
  try{
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`,
                          { signal: ctl.signal, headers:{ 'Accept':'application/json' } });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || !j.length) return null;
    return { lat: parseFloat(j[0].lat), lon: parseFloat(j[0].lon), name: j[0].display_name.split(',').slice(0,3).join(', ') };
  }catch(e){ return null; }
  finally{ clearTimeout(to); }
}
async function reverseGeocode(lat, lon){
  const ctl = new AbortController(); const to = setTimeout(()=>ctl.abort(), 7000);
  try{
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10`,
                          { signal: ctl.signal, headers:{ 'Accept':'application/json' } });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || !j.display_name) return null;
    return j.display_name.split(',').slice(0,3).join(', ');
  }catch(e){ return null; }
  finally{ clearTimeout(to); }
}
function nearestCityTz(lat, lon){
  let best = null, bd = Infinity;
  for (const c of CITIES){
    const dLat = c[1]-lat, dLon = (c[2]-lon)*Math.cos(lat*D2R);
    const d = dLat*dLat + dLon*dLon;
    if (d < bd){ bd = d; best = c; }
  }
  return best ? best[3] : null;
}
function lonToEtcTz(lon){
  const h = clamp(Math.round(lon/15), -12, 12);
  if (h === 0) return 'UTC';
  return h > 0 ? `Etc/GMT-${h}` : `Etc/GMT+${-h}`;
}
async function detectTz(lat, lon){
  try{
    const ctl = new AbortController(); const to = setTimeout(()=>ctl.abort(), 6000);
    const r = await fetch(`https://timeapi.io/api/timezone/coordinate?latitude=${lat}&longitude=${lon}`, { signal: ctl.signal });
    clearTimeout(to);
    if (r.ok){
      const j = await r.json();
      const tz = j && (j.timeZone || j.ianaTimeZone);
      if (tz && validTz(tz)) return { tz, src:'timezone service' };
    }
  }catch(e){}
  const nc = nearestCityTz(lat, lon);
  if (nc && validTz(nc)) return { tz:nc, src:'nearest reference city' };
  return { tz: lonToEtcTz(lon), src:'estimated from longitude' };
}

/* ══════════════ LOCATION WIDGET ══════════════ */
function buildLoc(container, cfg){
  container.innerHTML = `
    <label>${cfg.label}</label>
    <div class="loc-modes">
      <button type="button" class="segbtn active" data-m="city">City</button>
      <button type="button" class="segbtn" data-m="coord">Coordinates</button>
      <button type="button" class="segbtn" data-m="map">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        Map
      </button>
    </div>
    <div class="loc-city" style="margin-top:10px;">
      <input type="text" class="loc-in" list="cityList" placeholder="${cfg.ph}" autocomplete="off">
    </div>
    <div class="loc-coord hidden">
      <input type="text" class="loc-lat" placeholder="latitude" inputmode="decimal">
      <input type="text" class="loc-lon" placeholder="longitude" inputmode="decimal">
      <select class="loc-tz" title="Timezone (auto-detected)"></select>
    </div>
    <div class="loc-resolved">${cfg.hint}</div>`;

  const q  = s => container.querySelector(s);
  const inCity = q('.loc-in'), latI = q('.loc-lat'), lonI = q('.loc-lon'),
        tzS = q('.loc-tz'), res = q('.loc-resolved'), cityBox = q('.loc-city'), coordBox = q('.loc-coord');

  tzS.innerHTML = ALL_TZ.map(z => `<option value="${z}"${z===cfg.defaultTz?' selected':''}>${z}</option>`).join('');

  const api = { mode:'city', lat:null, lon:null, tz:cfg.defaultTz, tzSrc:'default' };
  let tzTouched = false, deb = null, revision = 0, pendingZone = null, needsZone = false;

  function invalidate(){
    clearTimeout(deb);
    pendingZone = null;
    needsZone = false;
    revision++;
  }

  // A calculation can start before the debounce timer fires. Share one lookup.
  function lookupZone(c){
    clearTimeout(deb);
    if (!pendingZone){
      const id = revision;
      pendingZone = detectTz(c.lat, c.lon).then(d => {
        if (id !== revision) return;
        if (!ALL_TZ.includes(d.tz) && !Array.from(tzS.options).some(o => o.value === d.tz))
          tzS.add(new Option(d.tz, d.tz));
        needsZone = false;
        tzS.value = api.tz = d.tz;
        api.tzSrc = d.src;
        paint();
      });
    }
    return pendingZone;
  }

  function setMode(m){
    api.mode = m;
    cityBox.classList.toggle('hidden', m !== 'city');
    coordBox.classList.toggle('hidden', m !== 'coord');
    container.querySelectorAll('.segbtn[data-m="city"],.segbtn[data-m="coord"]')
      .forEach(b => b.classList.toggle('active', b.dataset.m === m));
    paint();
  }
  container.querySelectorAll('.segbtn').forEach(b => {
    b.addEventListener('click', () => {
      const m = b.dataset.m;
      if (m === 'map') openMap(api);
      else { cancelCast(); setMode(m); }
    });
  });

  function coords(){
    const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
    if (!decimal.test(latI.value.trim()) || !decimal.test(lonI.value.trim())) return null;
    const lat = Number(latI.value), lon = Number(lonI.value);
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
  }
  function paint(extra){
    const c = coords();
    const hit = findCity(inCity.value);
    if (api.mode === 'city' && hit){
      res.innerHTML = `<b>${hit[1].toFixed(4)}, ${hit[2].toFixed(4)}</b> · ${hit[3]} · city gazetteer`;
    } else if (api.mode === 'city' && inCity.value.trim()){
      res.innerHTML = `<b>${escapeText(inCity.value.trim())}</b> · We’ll check OpenStreetMap when you calculate.`;
    } else if (api.mode === 'coord' && c){
      res.innerHTML = `<b>${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}</b> · ${tzS.value} · ${api.tzSrc}` + (extra ? ` · ${escapeText(extra)}` : '');
    } else if (api.mode === 'coord'){
      res.textContent = 'Enter latitude from −90 to 90 and longitude from −180 to 180. The timezone is detected automatically.';
    } else {
      res.innerHTML = cfg.hint;
    }
  }

  function updateCity(){
    invalidate();
    const hit = findCity(inCity.value);
    api.lat = hit ? hit[1] : null;
    api.lon = hit ? hit[2] : null;
    latI.value = api.lat ?? '';
    lonI.value = api.lon ?? '';
    tzS.value = api.tz = hit ? hit[3] : cfg.defaultTz;
    api.tzSrc = hit ? 'city gazetteer' : 'default';
    tzTouched = false;
    paint();
  }
  inCity.addEventListener('input', updateCity);

  function onCoord(){
    invalidate();
    const c = coords();
    api.lat = c?.lat ?? null;
    api.lon = c?.lon ?? null;
    if (!c || tzTouched){ paint(); return; }
    needsZone = true;
    api.tzSrc = 'detecting timezone…';
    paint();
    deb = setTimeout(() => lookupZone(c), 650);
  }
  latI.addEventListener('input', onCoord);
  lonI.addEventListener('input', onCoord);
  tzS.addEventListener('change', () => {
    invalidate();
    tzTouched = true;
    api.tz = tzS.value;
    api.tzSrc = 'chosen by you';
    paint();
  });

  api.setFromMap = async function(lat, lon){
    setMode('coord');
    latI.value = lat.toFixed(5);
    lonI.value = lon.toFixed(5);
    tzTouched = false;
    onCoord();
    const id = revision;
    await lookupZone(coords());
    if (id !== revision) return false;
    const nm = await reverseGeocode(lat, lon);
    if (id !== revision) return false;
    paint(nm || '');
    return true;
  };

  api.resolve = async function(label){
    const id = revision;
    if (api.mode === 'coord'){
      const c = coords();
      if (!c) return null;
      if (needsZone) await lookupZone(c);
      if (id !== revision) return null;
      return { lat:c.lat, lon:c.lon, tz:tzS.value, src:`${label}: coordinates ${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}` };
    }
    const place = inCity.value.trim();
    const hit = findCity(place);
    if (hit) return { lat:hit[1], lon:hit[2], tz:hit[3], src:`${label}: ${hit[0]} (gazetteer)` };
    if (!place) return null;
    const nm = await nominatim(place);
    if (!nm || id !== revision) return null;
    const d = await detectTz(nm.lat, nm.lon);
    if (id !== revision) return null;
    return { lat:nm.lat, lon:nm.lon, tz:d.tz, src:`${label}: ${nm.name || place} (OpenStreetMap · zone ${d.src})` };
  };

  api.clear = function(){
    inCity.value = '';
    updateCity();
    setMode('city');
  };
  api.setMode = setMode;
  paint();
  return api;
}

/* ══════════════ SKY WHEEL ══════════════ */
let skyUid = 0;
function makeSky(container, opts){
  const NS = 'http://www.w3.org/2000/svg';
  const CX = 110, CY = 108;
  const gid = 'sunG' + (++skyUid);
  container.innerHTML =
    `<div class="sky-frame"><svg viewBox="0 0 220 216" preserveAspectRatio="xMidYMid meet"></svg></div>
     <div class="sky-controls">
       <input type="range" min="0" max="${opts.maxDay || 60}" step="0.1" value="0" aria-label="days from start">
       <div class="sky-val"></div>
     </div>
     ${opts.resetLabel ? `<div class="sky-btns"><button class="btn-ghost" type="button">⟲ ${opts.resetLabel}</button></div>` : ''}
     <div class="sky-stat"></div>`;
  const svg = container.querySelector('svg');
  const slider = container.querySelector('input[type=range]');
  const valBox = container.querySelector('.sky-val');
  const stat = container.querySelector('.sky-stat');
  const rst = container.querySelector('.sky-btns button');

  const defs = document.createElementNS(NS,'defs');
  defs.innerHTML = `<radialGradient id="${gid}"><stop offset="0%" stop-color="#ffe9a8"/><stop offset="70%" stop-color="#e0b53c"/><stop offset="100%" stop-color="#b8860b"/></radialGradient>`;
  svg.appendChild(defs);

  function el(t,a,p){ const e=document.createElementNS(NS,t); for(const k in a) e.setAttribute(k,a[k]); (p||svg).appendChild(e); return e; }
  function txt(x,y,s,size,fill,anchor,p,fam){
    const t=el('text',{x,y,'font-size':size,fill,'text-anchor':anchor||'middle','font-family':fam||'Georgia, "EB Garamond", serif'},p);
    t.textContent=s; return t;
  }
  // Fedora Noto COLRv1 maps the 128-unit SVG square to 1.2 em.
  // Its centre is 352 units above the baseline in a 1024-unit em.
  const iconSize = em => 1.2 * em;
  const iconTop = em => -(352 / 1024 + 0.6) * em;
  function setIcon(image, code){
    const url = wheelIconUrl(code);
    image.setAttribute('href', url);
    image.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
  }
  function icon(x, baseline, em, code, name, parent){
    const size = iconSize(em);
    const image = el('image', {
      x:x-size/2, y:baseline+iconTop(em), width:size, height:size,
      preserveAspectRatio:'xMidYMid meet', 'aria-label':name
    }, parent);
    setIcon(image, code);
    return image;
  }
  const pt = (lon,r) => { const a=(180-lon)*D2R; return [CX+r*Math.cos(a), CY-r*Math.sin(a)]; };
  function band(L0,W,r1,r2){
    const p1=pt(L0,r1),p2=pt(L0+W,r1),p3=pt(L0+W,r2),p4=pt(L0,r2);
    return `M ${p1[0]} ${p1[1]} A ${r1} ${r1} 0 0 0 ${p2[0]} ${p2[1]} L ${p3[0]} ${p3[1]} A ${r2} ${r2} 0 0 1 ${p4[0]} ${p4[1]} Z`;
  }
  function phasePath(R,e){
    e = rev(e);
    const rx = R*Math.abs(Math.cos(e*D2R));
    if (e === 0) return '';
    if (e <= 180){ const sw = e<90?0:1; return `M 0 ${-R} A ${R} ${R} 0 0 1 0 ${R} A ${rx} ${R} 0 0 ${sw} 0 ${-R} Z`; }
    const sw = e>270?1:0;
    return `M 0 ${-R} A ${R} ${R} 0 0 0 0 ${R} A ${rx} ${R} 0 0 ${sw} 0 ${-R} Z`;
  }

  el('circle',{cx:CX,cy:CY,r:96,fill:'none',stroke:'rgba(168,125,21,.42)','stroke-width':1});
  for (let i=0;i<12;i++){
    const a1=pt(i*30,86), a2=pt(i*30,96);
    el('line',{x1:a1[0],y1:a1[1],x2:a2[0],y2:a2[1],stroke:'rgba(168,125,21,.30)','stroke-width':.7});
    const g=pt(i*30+15,91); icon(g[0],g[1]+2.2,6.4,ARIES+i,RASHI[i].en);
    const t2=pt(i*30+15,102); txt(t2[0],t2[1]+2,RASHI[i].en,4.2,'#9c8d6f');
  }
  el('circle',{cx:CX,cy:CY,r:68,fill:'none',stroke:'rgba(168,125,21,.28)','stroke-width':.5});
  el('circle',{cx:CX,cy:CY,r:80,fill:'none',stroke:'rgba(168,125,21,.28)','stroke-width':.5});
  for (let i=0;i<27;i++){
    const W = 360/27;
    const a1=pt(i*W,68), a2=pt(i*W,80);
    el('line',{x1:a1[0],y1:a1[1],x2:a2[0],y2:a2[1],stroke:'rgba(168,125,21,.22)','stroke-width':.5});
    const g=pt(i*W+W/2,74); icon(g[0],g[1]+1.8,4.6,NAK[i][2],NAK[i][0]);
  }
  el('circle',{cx:CX,cy:CY,r:44,fill:'none',stroke:'rgba(168,125,21,.16)','stroke-width':.5});

  if (opts.natal){
    const s1=pt(opts.natal.sun,96), m1=pt(opts.natal.moon,96);
    el('circle',{cx:s1[0],cy:s1[1],r:5.2,fill:'none',stroke:'#b8860b','stroke-width':.9,'stroke-dasharray':'2 2',opacity:.85});
    el('circle',{cx:m1[0],cy:m1[1],r:5.2,fill:'none',stroke:'#b8860b','stroke-width':.9,'stroke-dasharray':'2 2',opacity:.85});
  }
  if (opts.asc !== undefined && opts.asc !== null){
    const l1=pt(opts.asc,96), l2=pt(opts.asc,106);
    el('line',{x1:l1[0],y1:l1[1],x2:l2[0],y2:l2[1],stroke:'#6b8e5a','stroke-width':1.6,'stroke-linecap':'round'});
    const l3=pt(opts.asc,112); txt(l3[0],l3[1]+2,'lagna at birth',4.2,'#6b8e5a');
  }

  const nakBand = el('path',{fill:'rgba(212,175,55,.18)',stroke:'#c9971f','stroke-width':.6});
  const nakGroup = el('g',{});
  const labelSize = 4.6;
  const labelGap = 1.2;
  const nakIcon = icon(0,0,labelSize,NAK[0][2],NAK[0][0],nakGroup);
  const nakLbl = txt((iconSize(labelSize)+labelGap)/2,0,'',labelSize,'#8a6512','middle',nakGroup);
  function alignLabel(){
    // Measure again when the hidden Learn tab opens or its font loads.
    const width = nakLbl.getComputedTextLength();
    nakIcon.setAttribute('x',-iconSize(labelSize)-(width+labelGap)/2);
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(alignLabel).observe(nakLbl);
  let currentNak = -1;
  const wedge   = el('path',{fill:'rgba(180,86,47,.13)',stroke:'#b4562f','stroke-width':1.1});
  const degLbl  = txt(CX,CY-8,'',7.4,'#b4562f');
  const tLbl    = txt(CX,CY+2,'',4.6,'#3b3020');
  const tLbl2   = txt(CX,CY+8.5,'',4.2,'#9c8d6f',null,null,'Shobhika, serif');
  const sunRay  = el('line',{stroke:'#d4af37','stroke-width':.8,opacity:.6,'stroke-dasharray':'3 2'});
  const moonRay = el('line',{stroke:'#8d8468','stroke-width':.8,opacity:.7,'stroke-dasharray':'3 2'});
  const sunB    = el('circle',{r:6,fill:`url(#${gid})`,stroke:'#a87d15','stroke-width':.4});
  const moonG   = el('g',{});
  el('circle',{cx:0,cy:0,r:5,fill:'#8d8468',stroke:'#6d5f45','stroke-width':.3},moonG);
  el('path',{d:'M 0 -5 A 5 5 0 0 1 0 5 Z',fill:'#fdf9ef'},moonG);

  el('rect',{x:6,y:6,width:50,height:58,rx:8,fill:'rgba(253,249,239,.86)',stroke:'rgba(168,125,21,.28)','stroke-width':.7});
  txt(31,15,'the moon',4.2,'#9c8d6f'); txt(31,20.5,'that night',4.2,'#9c8d6f');
  const ig = el('g',{transform:'translate(31,40)'});
  el('circle',{cx:0,cy:0,r:12,fill:'#8d8468',stroke:'#6d5f45','stroke-width':.3},ig);
  const iLit = el('path',{fill:'#fdf9ef'},ig);
  const iPct = txt(31,59,'',4.2,'#3b3020');

  function render(day){
    const p = opts.posFn(day);
    const sun = p.sun, moon = p.moon, gap = rev(moon - sun);
    const sr=pt(sun,96), mr=pt(moon,96);
    sunRay.setAttribute('x1',CX); sunRay.setAttribute('y1',CY);
    sunRay.setAttribute('x2',sr[0]); sunRay.setAttribute('y2',sr[1]);
    moonRay.setAttribute('x1',CX); moonRay.setAttribute('y1',CY);
    moonRay.setAttribute('x2',mr[0]); moonRay.setAttribute('y2',mr[1]);
    const sb=pt(sun,52); sunB.setAttribute('cx',sb[0]); sunB.setAttribute('cy',sb[1]);
    const mb=pt(moon,52);
    moonG.setAttribute('transform',`translate(${mb[0]},${mb[1]}) rotate(${sun-180})`);
    const W=360/27, ni=Math.floor(moon/W)%27;
    if (ni !== currentNak){
      currentNak = ni;
      nakBand.setAttribute('d',band(ni*W,W,68,80));
      const nl=pt(ni*W+W/2,60);
      nakGroup.setAttribute('transform',`translate(${nl[0]},${nl[1]+1.5})`);
      setIcon(nakIcon,NAK[ni][2]);
      nakIcon.setAttribute('aria-label',NAK[ni][0]);
      nakLbl.textContent = NAK[ni][0];
      alignLabel();
    }
    const wa=pt(sun,26), wb=pt(moon,26);
    wedge.setAttribute('d',`M ${CX} ${CY} L ${wa[0]} ${wa[1]} A 26 26 0 ${gap>180?1:0} 0 ${wb[0]} ${wb[1]} Z`);
    degLbl.textContent = gap.toFixed(1)+'°';
    const tt = tithiOf(gap);
    tLbl.textContent = `${tt.paksha} ${tt.en}`;
    tLbl2.textContent = `${tt.pakDev} ${tt.dev}`;
    iLit.setAttribute('d',phasePath(12,gap));
    iPct.textContent = Math.round(50*(1-Math.cos(gap*D2R)))+'% lit';
    valBox.innerHTML = `day +${day.toFixed(1)}<br>${gap.toFixed(1)}° angle`;
    stat.innerHTML = opts.statusFn(day, { sun, moon, gap, ni, tt });
  }
  slider.addEventListener('input', () => render(parseFloat(slider.value)));
  if (rst) rst.addEventListener('click', () => { slider.value = 0; render(0); });
  render(0);
  return { render, slider };
}

/* ══════════════ MAP PICKER ══════════════ */
let map = null, mapMarker = null, mapTarget = null, mapPending = null;
function openMap(widget){
  if (typeof L === 'undefined'){ toast('Map unavailable offline - use coordinates'); widget.setMode('coord'); return; }
  mapTarget = widget;
  mapPending = (widget.lat !== null && widget.lat !== undefined) ? { lat: widget.lat, lng: widget.lon } : { lat: 20, lng: 78 };
  $('mapModal').classList.add('open');
  if (!map){
    map = L.map('map', { center:[mapPending.lat, mapPending.lng], zoom: (widget.lat !== null && widget.lat !== undefined) ? 9 : 3 });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      { maxZoom:18, attribution:'&copy; OpenStreetMap contributors' }).addTo(map);
    mapMarker = L.marker([mapPending.lat, mapPending.lng], { draggable:true }).addTo(map);
    mapMarker.on('dragend', () => { const ll = mapMarker.getLatLng(); mapPending = ll; showMapCoords(ll); });
    map.on('click', e => { mapMarker.setLatLng(e.latlng); mapPending = e.latlng; showMapCoords(e.latlng); });
  } else {
    map.setView([mapPending.lat, mapPending.lng], (widget.lat !== null && widget.lat !== undefined) ? 9 : 3);
    mapMarker.setLatLng([mapPending.lat, mapPending.lng]);
  }
  showMapCoords(mapPending);
  setTimeout(()=>map.invalidateSize(), 140);
}
function showMapCoords(ll){ $('mapCoords').textContent = `${ll.lat.toFixed(4)}, ${ll.lng.toFixed(4)}`; }
let mapSearchId = 0;
function closeMap(){ mapSearchId++; $('mapModal').classList.remove('open'); }
$('mapClose').addEventListener('click', closeMap);
$('mapModal').addEventListener('click', e => { if (e.target.id === 'mapModal') closeMap(); });
$('mapUse').addEventListener('click', async () => {
  if (!mapTarget || !mapPending) return;
  const ll = mapMarker ? mapMarker.getLatLng() : mapPending;
  closeMap();
  cancelCast();
  if (await mapTarget.setFromMap(ll.lat, ll.wrap().lng)) toast('Location set from the map');
});
$('mapSearch').addEventListener('click', async () => {
  const q = prompt('Search a place on OpenStreetMap:');
  if (!q || !q.trim()) return;
  const searchId = ++mapSearchId;
  const hit = await nominatim(q.trim());
  if (searchId !== mapSearchId) return;
  if (!hit){ toast('Not found on OpenStreetMap'); return; }
  mapPending = { lat: hit.lat, lng: hit.lon };
  if (map && mapMarker){
    map.setView([hit.lat, hit.lon], 11);
    mapMarker.setLatLng([hit.lat, hit.lon]);
    showMapCoords(mapPending);
  }
});

/* ══════════════ WIRING ══════════════ */
$('tabFirst').addEventListener('input', e => {
  if (e.target.closest('.panel')?.contains($('castBtn'))) cancelCast();
});
const birthLoc = buildLoc($('birthLoc'), {
  label:'Birthplace',
  ph:'e.g. Chennai, or Rishikesh',
  defaultTz:'Asia/Kolkata',
  hint:'Enter a town or city. We check the built-in list first, then OpenStreetMap. The time zone is set automatically.'
});
const currLoc = buildLoc($('currLoc'), {
  label:'Current place',
  ph:'e.g. London',
  defaultTz:'Europe/London',
  hint:'Shows the local time and sunrise at your residence. Muhūrta times use your birthplace.'
});

$('cityList').innerHTML = CITIES.map(c => `<option value="${c[0]}">`).join('');
$('fYear').value = new Date().getFullYear();
$('fBDate').max = new Date().toISOString().slice(0,10);
$('fUseCurr').addEventListener('change', e => $('currBox').classList.toggle('hidden', !e.target.checked));

$('resetBtn').addEventListener('click', ()=>{
  cancelCast();
  mapSearchId++;
  lastReport = { text:'', ics:null };
  delete $('fold').dataset.key;
  $('fold').replaceChildren();
  $('fName').value = '';
  $('fBDate').value = '1990-01-01'; $('fBTime').value = ''; $('geometric').checked=false; $('fold').hidden=true;
  $('fYear').value = new Date().getFullYear();
  $('fUseCurr').checked = false; $('currBox').classList.add('hidden');
  birthLoc.clear(); currLoc.clear();
  $('results').classList.add('hidden'); $('formErr').innerHTML = '';
  toast('Form cleared');
});

/* teach wheel */
(function teachWheel(){
  const SUN_RATE = 360/365.2422, MOON_RATE = 360/27.32166;
  makeSky($('skyB'), {
    maxDay: 60,
    resetLabel: 'Back to the new moon',
    posFn: day => ({ sun: rev(day*SUN_RATE), moon: rev(day*MOON_RATE) }),
    statusFn: (day, info) => {
      const gap = info.gap, ni = info.ni, tt = info.tt, sun = info.sun;
      if (gap < 1 || gap > 359) return '✦ <b>New moon</b> · The Sun and Moon line up on the wheel. The angle is close to 0°.';
      if (Math.abs(gap-180) < 5) return '✦ <b>Full moon</b> · The Sun and Moon are on opposite sides of the wheel, about 180° apart.';
      if (Math.abs(gap-270) < 4) return '✦ <b>Last quarter</b> · Near 270°, half the Moon’s face is lit. The lit part is shrinking.';
      if (Math.abs(gap-90) < 4) return '✦ <b>First quarter</b> · Near 90°, half the Moon’s face is lit. The lit part is growing.';
      return `Day ${day.toFixed(1)} · Moon in ${NAK[ni][0]} · Sun in ${RASHI[Math.floor(sun/30)].en} · ${tt.paksha} ${tt.en}`;
    }
  });
})();

/* ══════════════ MAIN ══════════════ */
let lastReport = { text:'', ics:null };
$('castBtn').addEventListener('click', cast);

let activeCast = null;
function cancelCast(){
  if (!activeCast) return;
  $('castBtn').disabled = false;
  $('castBtn').innerHTML = activeCast.button;
  activeCast = null;
}

async function cast(){
  const btn = $('castBtn');
  $('formErr').innerHTML = '';
  const name = $('fName').value.trim() || '-';
  const bd = $('fBDate').value, bt = $('fBTime').value;
  if (!bt) return showErr('Enter the recorded local birth time to calculate lagna.');
  const h0=$('geometric').checked?0:-0.8333;
  if (!bd){ showErr('Please choose a birth date.'); return; }
  const bp = bd.split('-').map(Number), by = bp[0], bm = bp[1], bdd = bp[2];
  const tp = bt.split(':').map(Number), bh = tp[0], bmi = tp[1] || 0;
  const useCurr = $('fUseCurr').checked;
  const year = Number($('fYear').value);
  if (!Number.isInteger(year) || year < 1900 || year > 2200)
    return showErr('Enter a whole target year from 1900 to 2200.');
  if ($('fBDate').validity?.valid === false) return showErr('Choose a birth date from 1900 through today.');

  btn.disabled = true;
  const run = activeCast = { button:btn.innerHTML };
  btn.innerHTML = '<svg class="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.2-8.56"/></svg> Reading the sky…';

  try{
    const B = await birthLoc.resolve('birth');
    if (activeCast !== run) return;
    if (!B || B.lat === null || !validTz(B.tz)){
      showErr(`Could not locate that birthplace. Try a fuller name (city, region), pick it on the <b>map</b>, or switch to <b>coordinates</b>.`);
      return;
    }
    const btz = B.tz;
    let C = B, ctz = btz, sameLoc = true;
    if (useCurr){
      const R2 = await currLoc.resolve('current');
      if (activeCast !== run) return;
      if (!R2 || !validTz(R2.tz)) return showErr('Check your current residence or turn off “Different from birthplace”.');
      if (R2.tz !== btz || Math.abs(R2.lat-B.lat) > 1e-6 || Math.abs(R2.lon-B.lon) > 1e-6){
        C = R2; ctz = R2.tz; sameLoc = false;
      }
    }

    const choices=birthInstants(by,bm,bdd,bh,bmi,btz);
    const fold=$('fold');
    fold.hidden=choices.length<2;
    if(!choices.length) return showErr('That clock time did not exist in this time zone. Check the birth record.');
    if(choices.length>1){
      const key=btz+choices.join(',');
      if(fold.dataset.key!==key){
        fold.dataset.key=key;
        fold.replaceChildren(new Option('Choose the recorded offset',''));
        for(const ms of choices) fold.add(new Option(fmtInTz(ms,btz),String(ms)));
      }
      if(!fold.value) return showErr('This time occurred twice. Choose the UTC offset beside birth time.');
    }
    const birthMs=choices.length===1?choices[0]:Number(fold.value);
    const birthJd = jdOf(birthMs);
    const bTzH = tzOffsetHours(btz, birthMs);

    const nat = sidereal(birthJd);
    const el0 = rev(nat.moon - nat.sun);
    const t0 = tithiOf(el0), n0 = nakOf(nat.moon);
    const y0 = yogaOf(birthJd), k0 = karanaOf(el0);
    const ascT = rev(ascLon(birthJd, B.lat, B.lon) - nat.ayan);
    const ascR = Math.floor(ascT/30);
    const lm = lunarMonth(birthJd), sv = samvatsara(birthJd);
    const natalMoonRashi = Math.floor(nat.moon/30);

    const pv = findPravesha(birthJd, year);
    if (!pv.jd){
      showErr(`No Tithi Praveśa found for ${year}: no ${t0.paksha} ${t0.en} begins while the Sun is in ${RASHI[pv.r0].en}. Try the neighbouring year.`);
      return;
    }
    const pvMs = msOf(pv.jd);
    const pvDay = vedicDay(pvMs, B.lat, B.lon, btz, h0);
    if (!pvDay){ showErr('Sunrise could not be computed for that place and date (polar day/night?).'); return; }
    const panB = panchangaAt(pv.jd, pvDay);
    const muh = muhurta(pvDay, pv.jd, B.lat, B.lon, natalMoonRashi);

    const bDay = vedicDay(birthMs, B.lat, B.lon, btz, h0);
    if (!bDay){ showErr('Sunrise could not be computed at the birthplace and date.'); return; }
    const panBirth = panchangaAt(birthJd, bDay);
    const birthSun = [bDay.riseMs,bDay.setMs].map(ms=>fmtInTz(ms,btz,false)).join(' – ');

    let curStr = null;
    if (!sameLoc){
      const cDay = vedicDay(pvMs, C.lat, C.lon, ctz, h0);
      curStr = fmtInTz(pvMs, ctz);
      if (cDay){
        const cSun = fmtInTz(cDay.riseMs,ctz,false);
        curStr += ` <small>vāra ${VARA[localDow(cDay.riseMs, cDay.tzH)][0]} · sunrise ${cSun}</small>`;
      }
    }

    const STEP = 0.25, NDAYS = 60, suns = [], moons = [];
    for (let i=0;i<=NDAYS/STEP;i++){
      const p = sidereal(birthJd + i*STEP);
      suns.push(+p.sun.toFixed(4)); moons.push(+p.moon.toFixed(4));
    }

    renderReport({
      name, by, bm, bdd, bh, bmi, btz, ctz, year, B, C, sameLoc,
      h0, birthMs, birthJd, bTzH, nat, el0, t0, n0, y0, k0, ascT, ascR, lm, sv,
      natalMoonRashi, pv, pvMs, pvDay, panB, panBirth, muh, curStr, birthSun, bDay,
      suns, moons, STEP
    });
  }catch(err){
    if (activeCast !== run) return;
    console.error(err);
    showErr('Calculation failed: ' + escapeText(err.message || err));
  }finally{
    if (activeCast === run) cancelCast();
  }
}

function showErr(html){
  $('formErr').innerHTML = `<div class="errbox">${html}</div>`;
  $('results').classList.add('hidden');
}

function renderReport(R){
  const name=R.name, B=R.B, C=R.C, sameLoc=R.sameLoc, btz=R.btz, ctz=R.ctz;
  const pv=R.pv, pvMs=R.pvMs, panB=R.panB, panBirth=R.panBirth, muh=R.muh;
  const nat=R.nat, t0=R.t0, n0=R.n0, y0=R.y0, k0=R.k0, ascT=R.ascT, ascR=R.ascR;
  const lm=R.lm, sv=R.sv, year=R.year;
  const fmtH=h=>eventClock(R.pvDay,h);
  const fmtRange=(a,b)=>fmtH(a)+' – '+fmtH(b);
  const upto=h=>h==null?'':' <small>upto '+fmtH(h)+'</small>';
  const pvStr = fmtInTz(pvMs, btz);
  const convention=R.h0===0?'Geometric (solar centre, no refraction)':'Apparent (upper limb, refraction)';
  const warnings=[
    signWarning(R.birthJd,moonLonSid,30,'Moon',btz),
    signWarning(R.birthJd,j=>rev(ascLon(j,B.lat,B.lon)-ayanamsa(j)),10,'Lagna',btz)
  ].filter(Boolean);
  const moonDetail=nat.moon.toFixed(3)+'° sidereal · '+(nat.moon%30).toFixed(3)+'° in sign';
  const text = [];

  let html = `
  <div class="hero">
    <div class="kicker">Tithi Praveśa · ${year}</div>
    <div class="moment">${pvStr}</div>
    <div class="tithi">${devSpan(`${panB.tithi.paksha} ${panB.tithi.en}`, `${panB.tithi.pakDev} ${panB.tithi.dev}`)}</div>
    <div class="tzline">${escapeText(name)} · born ${String(R.bdd).padStart(2,'0')}/${String(R.bm).padStart(2,'0')}/${R.by} at
      ${String(R.bh).padStart(2,'0')}:${String(R.bmi).padStart(2,'0')} ${btz} · the Sun stands again in
      ${RASHI[pv.r0].en}<span class="dev">${RASHI[pv.r0].dev}</span></div>
  </div>`;

  const pvLocalYear = new Date(pvMs + tzOffsetHours(btz,pvMs)*3600000).getUTCFullYear();
  if (pvLocalYear !== year){
    const dd = new Date(pvMs + tzOffsetHours(btz,pvMs)*3600000);
    html += `<div class="banner warn">Note - the Praveśa nearest the ${year} solar return falls on
      ${String(dd.getUTCDate()).padStart(2,'0')} ${MON[dd.getUTCMonth()]} ${dd.getUTCFullYear()}, because no
      ${t0.en} beginning falls inside calendar ${year} while the Sun is in ${RASHI[pv.r0].en}.</div>`;
  }

  text.push(`  ${name}  (${String(R.bdd).padStart(2,'0')}/${String(R.bm).padStart(2,'0')}/${R.by} ${String(R.bh).padStart(2,'0')}:${String(R.bmi).padStart(2,'0')} ${btz})`);
  html+=warnings.map(w=>'<div class="banner warn">'+w+'</div>').join('');
  text.push('    Sunrise convention · '+convention,'    Birth Vedic date · '+solarLabel(R.bDay,R.birthMs),
    '    Praveśa Vedic date · '+solarLabel(R.pvDay,pvMs),'    Moon · '+moonDetail,
    '    Birth instant · '+fmtInTz(R.birthMs,btz),...warnings);
  text.push(`    Birth location   : ${B.src}`);
  text.push(`    Current location : ${sameLoc ? 'same as birth' : C.src}`);
  text.push(`    Current timezone : ${sameLoc ? btz : ctz}`);
  text.push(`    Tithi Pravesha (birth location)  : ${pvStr}`);
  if (!sameLoc) text.push(`    Tithi Pravesha (current location): ${fmtInTz(pvMs, ctz)}`);

  html += `<div class="rep">
    <div class="rep-block">
      <div class="rep-title">Places</div>
      ${row('Birthplace', `${escapeText(B.src.replace(/^birth:\s*/,''))}<small>${B.lat.toFixed(4)}, ${B.lon.toFixed(4)} · ${btz}</small>`)}
      ${row('Residence', sameLoc ? `same as birth<small>${btz}</small>` : `${escapeText(C.src.replace(/^current:\s*/,''))}<small>${C.lat.toFixed(4)}, ${C.lon.toFixed(4)} · ${ctz}</small>`)}
      ${row('Praveśa · birthplace', pvStr)}
      ${!sameLoc ? row('Praveśa · residence', R.curStr || fmtInTz(pvMs, ctz)) : ''}
      ${row('Zone offset at birth', `UTC${R.bTzH >= 0 ? '+' : '−'}${fmtNum(Math.abs(R.bTzH))}`)}
      ${row('Weekday of praveśa', devSpan(panB.vara[0], panB.vara[1]))}
    </div>
    <div class="rep-block">
      <div class="rep-title">Solar day &amp; longitudes</div>
      ${!sameLoc ? row('Solar day &amp; Muhūrta', 'Birthplace · ' + btz) : ''}
      ${row('Sunrise convention',convention)}
      ${row('Vedic date at Praveśa',solarLabel(R.pvDay,pvMs))}
      ${row('Sunrise → sunset', fmtRange(muh.sunrise, muh.sunset))}
      ${row('Day length', durationLabel(muh.dayDur))}
      ${row('Tithi ends', fmtH(panB.tithiEndH))}
      ${row('Nakṣatra ends', fmtH(panB.nakEndH))}
      ${row('Yoga ends', fmtH(panB.yogaEndH))}
      ${row('Karaṇa ends', fmtH(panB.karanaEndH))}
      ${row('Sun (sidereal)', `${panB.sun.toFixed(2)}° · ${devSpan(RASHI[panB.rashiSun].en, RASHI[panB.rashiSun].dev)}`)}
      ${row('Moon (sidereal)', `${panB.moon.toFixed(2)}° · ${devSpan(RASHI[panB.rashiMoon].en, RASHI[panB.rashiMoon].dev)}`)}
    </div>
  </div>`;

  if (!sameLoc){
    const bD = fmtInTz(pvMs, btz).slice(0,11), cD = fmtInTz(pvMs, ctz).slice(0,11);
    if (bD !== cD) html += `<div class="banner warn">⚠ The Praveśa falls on different calendar dates at the birthplace and the residence.</div>`;
  }

  html += `<div class="rep">
    <div class="rep-block">
      <div class="rep-title">Birth chart basics</div>
      ${row('Janma nakṣatra', devSpan(`${n0.en} · pāda ${n0.pada}`, n0.dev))}
      ${row('Vedic date at birth',solarLabel(R.bDay,R.birthMs))}
      ${row('Moon at birth',moonDetail)}
      ${row('Janma rāśi', devSpan(`${RASHI[R.natalMoonRashi].en} (${RASHI[R.natalMoonRashi].w})`, RASHI[R.natalMoonRashi].dev))}
      ${row('Lagna', devSpan(`${RASHI[ascR].en} (${RASHI[ascR].w}) ${(ascT%30).toFixed(2)}°`, RASHI[ascR].dev))}
      ${row('Sun sign', devSpan(`${RASHI[pv.r0].en} (${RASHI[pv.r0].w}) ${nat.sun.toFixed(2)}°`, RASHI[pv.r0].dev))}
      ${row('Lunar month', devSpan(lm.en, lm.dev))}
      ${row('Samvatsara', `${sv.en}<small>60-year cycle · from the civil year</small>`)}
      ${row('Ayanāṃśa', `Lahiri ${nat.ayan.toFixed(4)}°`)}
    </div>
    <div class="rep-block">
      <div class="rep-title">Pañcāṅga at birth</div>
      ${row('Tithi', devSpan(`${t0.paksha} ${t0.en} (${(t0.frac*100).toFixed(0)}% elapsed)`, `${t0.pakDev} ${t0.dev}`))}
      ${row('Vāra', devSpan(panBirth.vara[0], panBirth.vara[1]))}
      ${row('Nakṣatra', devSpan(`${n0.en} pāda ${n0.pada}`, n0.dev))}
      ${row('Yoga', devSpan(y0.en, y0.dev))}
      ${row('Karaṇa', devSpan(k0.en, k0.dev))}
      ${row('Sunrise / sunset', R.birthSun)}
      ${row('Moon mansion', `<img src="${wheelIconUrl(n0.icon)}" alt="${n0.en}" style="width:1.2em;height:1.2em;vertical-align:middle"> ${(360/27).toFixed(2)}° wide`)}
    </div>
  </div>`;

  text.push(`    ── Birth Chart Basics ──────────────`);
  text.push(`    Janma Nakshatra  : ${n0.en} Pada ${n0.pada}`);
  text.push(`    Janma Rasi       : ${RASHI[R.natalMoonRashi].w} (${RASHI[R.natalMoonRashi].en})`);
  text.push(`    Lagna            : ${RASHI[ascR].w} (${RASHI[ascR].en})  ${(ascT%30).toFixed(2)}°`);
  text.push(`    Lunar Month      : ${lm.en}`);
  text.push(`    Samvatsara       : ${sv.en}`);
  text.push(`    ── Panchanga at Birth moment ───────────────`);
  text.push(`    Tithi     : ${t0.paksha} Paksha / ${t0.en}  (${(t0.frac*100).toFixed(0)}% elapsed)`);
  text.push(`    Vara      : ${panBirth.vara[0]}`);
  text.push(`    Nakshatra : ${n0.en} Pada ${n0.pada}`);
  text.push(`    Yoga      : ${y0.en}`);
  text.push(`    Karana    : ${k0.en}`);
  if (R.birthSun) text.push(`    Sunrise   : ${R.birthSun}`);
  text.push(`    ── Panchanga at Pravesha ───────────────────`);
  text.push(`    Tithi     : ${panB.tithi.paksha} Paksha / ${panB.tithi.en} (ends ${fmtH(panB.tithiEndH)})`);
  text.push(`    Vara      : ${panB.vara[0]}`);
  text.push(`    Nakshatra : ${panB.nak.en} Pada ${panB.nak.pada} (upto ${fmtH(panB.nakEndH)})`);
  text.push(`    Yoga      : ${panB.yoga.en} (upto ${fmtH(panB.yogaEndH)})`);
  text.push(`    Karana    : ${panB.karana.en} (upto ${fmtH(panB.karanaEndH)})`);
  text.push(`    Sunrise   : ${fmtH(muh.sunrise)}  Sunset: ${fmtH(muh.sunset)}`);
  text.push(`    Chandrashtama : ${muh.chandrashtama ? 'Yes - Moon in '+RASHI[muh.moonRasi].en : 'No'}`);

  html += `<div class="rep">
    <div class="rep-block">
      <div class="rep-title">Pañcāṅga at Praveśa</div>
      ${row('Tithi', devSpan(`${panB.tithi.paksha} ${panB.tithi.en}`, `${panB.tithi.pakDev} ${panB.tithi.dev}`) + upto(panB.tithiEndH))}
      ${row('Vāra', devSpan(panB.vara[0], panB.vara[1]))}
      ${row('Nakṣatra', devSpan(`${panB.nak.en} · pāda ${panB.nak.pada}`, panB.nak.dev) + upto(panB.nakEndH))}
      ${row('Yoga', devSpan(panB.yoga.en, panB.yoga.dev) + upto(panB.yogaEndH))}
      ${row('Karaṇa', devSpan(panB.karana.en, panB.karana.dev) + upto(panB.karanaEndH))}
      ${row('Sunrise', `${fmtH(muh.sunrise)}<small>sunset ${fmtH(muh.sunset)}</small>`)}
      ${row('Chandrāṣṭama', muh.chandrashtama
          ? `<span class="flag">Yes - Moon in ${RASHI[muh.moonRasi].en}, 8th from the natal Moon</span><small>ends ${muh.csEnd ? fmtInTz(msOf(muh.csEnd), btz, false) : '-'}</small>`
          : `<span class="good">No</span><small>Moon in ${RASHI[muh.moonRasi].en}<span class="dev">${RASHI[muh.moonRasi].dev}</span></small>`)}
    </div>
    <div class="rep-block">
      <div class="rep-title">Muhūrta &amp; auspiciousness</div>
      ${row('Verdict', verdict(muh))}
      ${row('Rāhu kālam', mark(fmtRange(muh.rahu[0],muh.rahu[1]), muh.inRahu, false))}
      ${row('Gulika kālam', mark(fmtRange(muh.gulika[0],muh.gulika[1]), muh.inGulika, false))}
      ${row('Yamagaṇḍa kālam', mark(fmtRange(muh.yama[0],muh.yama[1]), muh.inYama, false))}
      ${row('Abhijit muhūrta', mark(fmtRange(muh.abhijit[0],muh.abhijit[1]), muh.inAbhijit, true))}
      ${row('Vijaya muhūrta', mark(fmtRange(muh.vijaya[0],muh.vijaya[1]), muh.inVijaya, true))}
      ${row('Brahma muhūrta', fmtRange(muh.brahma[0],muh.brahma[1]))}
      ${row('Godhūli muhūrta', fmtRange(muh.godhuli[0],muh.godhuli[1]))}
      ${row('Durmuhūrtam', mark(muh.dur.map(w=>fmtRange(w[0],w[1])).join('  |  '), muh.inDur, false))}
      ${row('Varjyam', muh.varj.length ? mark(muh.varj.map(w=>fmtRange(w[0],w[1])).join('  |  '), muh.inVarj, false) : '-')}
      ${row('Amṛta kālam', muh.amrit[0]===null ? '-' : mark(fmtRange(muh.amrit[0],muh.amrit[1]), muh.inAmrit, true))}
      ${row('Chandrabalam', muh.cb.length ? muh.cb.map(c=>`${RASHI[c.rasi].en} ${fmtRange(c.from,c.upto)}`).join('<br>') : 'not favourable today')}
    </div>
  </div>`;

  if (!sameLoc) text.push(`    Solar day and Muhūrta · birthplace · ${btz}`);
  text.push(`    ── Muhurta / Auspiciousness ─────────────────────`);
  text.push(`    ${verdictPlain(muh)}`);
  text.push(`    Rahu Kalam       : ${fmtRange(muh.rahu[0],muh.rahu[1])}${muh.inRahu?' ⚠':''}`);
  text.push(`    Gulika Kalam     : ${fmtRange(muh.gulika[0],muh.gulika[1])}${muh.inGulika?' ⚠':''}`);
  text.push(`    Yamaganda Kalam  : ${fmtRange(muh.yama[0],muh.yama[1])}`);
  text.push(`    Abhijit Muhurta  : ${fmtRange(muh.abhijit[0],muh.abhijit[1])}${muh.inAbhijit?' ✅':''}`);
  text.push(`    Vijaya Muhurta   : ${fmtRange(muh.vijaya[0],muh.vijaya[1])}`);
  text.push(`    Brahma Muhurtha  : ${fmtRange(muh.brahma[0],muh.brahma[1])}`);
  text.push(`    Godhuli Muhurtha : ${fmtRange(muh.godhuli[0],muh.godhuli[1])}`);
  text.push(`    Durmuhurtam      : ${muh.dur.map(w=>fmtRange(w[0],w[1])).join(' | ')}`);
  text.push(`    Varjyam          : ${muh.varj.length ? muh.varj.map(w=>fmtRange(w[0],w[1])).join(' | ') : 'None'}`);
  text.push(`    Amrit Kalam      : ${muh.amrit[0]===null?'-':fmtRange(muh.amrit[0],muh.amrit[1])}`);
  text.push(`    Chandrabalam     : ${muh.cb.map(c=>RASHI[c.rasi].en+' '+fmtRange(c.from,c.upto)).join(' | ') || 'not favourable today'}`);

  $('repBody').innerHTML = html;
  lastReport.text = text.join('\n');
  lastReport.ics = { year, start: pvMs, summary:`Tithi Pravesha - ${name} (${panB.tithi.paksha} ${panB.tithi.en})` };

  const natalGap = R.el0;
  makeSky($('skyA'), {
    maxDay: 60,
    resetLabel: `Back to birth day - ${String(R.bdd).padStart(2,'0')} ${MON[R.bm-1]} ${R.by}`,
    natal: { sun: nat.sun, moon: nat.moon },
    asc: ascT,
    posFn: day => ({ sun: interp(R.suns, day, R.STEP), moon: interp(R.moons, day, R.STEP) }),
    statusFn: (day, info) => {
      const gap = info.gap, ni = info.ni, sun = info.sun;
      const ds = fmtInTz(R.birthMs + day*86400000,btz,false);
      const pretty = ds.split(',')[0];
      const sid = day > 20 && Math.abs(rev180(info.moon - nat.moon)) < 3;
      const syn = day > 20 && Math.abs(rev180(gap - natalGap)) < 2;
      if (day < 0.4) return `✦ <b>Birth sky</b> · ${pretty} · ${t0.paksha} ${t0.en} · Moon in ${n0.en} · Sun in ${RASHI[pv.r0].en}`;
      if (sid && syn) return `✦ <b>${pretty}</b> · The Moon is near its birth position and its angle from the Sun is close to the birth angle.`;
      if (sid) return `✦ <b>Sidereal return</b> · ${pretty} · The Moon is near its birth position among the stars.`;
      if (syn) return `✦ <b>Synodic return</b> · ${pretty} · The Moon is back near its birth phase.`;
      return `${pretty} · Moon in ${NAK[ni][0]} · Sun in ${RASHI[Math.floor(sun/30)].en} · ${info.tt.paksha} ${info.tt.en}`;
    }
  });
  $('skyChips').innerHTML = [
    ['birth tithi', `${t0.paksha} ${t0.en}`],
    ['janma nakṣatra', n0.en],
    ['natal rāśi of Sun', RASHI[pv.r0].en],
    ['lagna', RASHI[ascR].en],
    ['praveśa in', `${year}`]
  ].map(pair => `<span class="chip">${pair[0]} · <b>${pair[1]}</b></span>`).join('');

  $('results').classList.remove('hidden');
  $('results').scrollIntoView({ behavior:'smooth', block:'start' });
}

function interp(arr, day, STEP){
  let i = Math.floor(day/STEP); i = clamp(i, 0, arr.length-2);
  const f = day/STEP - i, a = arr[i], d = rev180(arr[i+1]-a);
  return rev(a + d*f);
}
function mark(s, hot, good){
  if (!hot) return s;
  return good ? `<span class="good">${s} ✓</span>` : `<span class="flag">${s} ⚠</span>`;
}
function verdict(m){
  if (m.inAbhijit) return `<span class="good">✦ Falls inside Abhijit Muhūrta - very auspicious</span>`;
  const bad = [];
  if (m.inRahu) bad.push('Rāhu kālam');
  if (m.inGulika) bad.push('Gulika kālam');
  if (m.inYama) bad.push('Yamagaṇḍa');
  if (m.inDur) bad.push('Durmuhūrtam');
  if (m.inVarj) bad.push('Varjyam');
  if (m.chandrashtama) bad.push('Chandrāṣṭama');
  if (bad.length) return `<span class="flag">⚠ Falls in ${bad.join(', ')}</span>`;
  if (m.inAmrit) return `<span class="good">✦ Falls in Amṛta kālam - favourable</span>`;
  return `Neutral - no doṣa window covers the moment`;
}
function verdictPlain(m){
  if (m.inAbhijit) return 'Pravesha moment falls in Abhijit Muhurta - very auspicious';
  const bad = [];
  if (m.inRahu) bad.push('Rahu Kalam');
  if (m.inGulika) bad.push('Gulika Kalam');
  if (m.inYama) bad.push('Yamaganda');
  if (m.inDur) bad.push('Durmuhurtam');
  if (m.inVarj) bad.push('Varjyam');
  if (m.chandrashtama) bad.push('Chandrashtama');
  if (bad.length) return 'Pravesha moment falls in ' + bad.join(', ');
  return 'Pravesha moment is neutral';
}

$('copyBtn').addEventListener('click', ()=>{
  if (!lastReport.text) return;
  if (!navigator.clipboard?.writeText) return toast('Copy blocked by the browser');
  navigator.clipboard.writeText(lastReport.text)
    .then(()=>toast('Report copied to clipboard'))
    .catch(()=>toast('Copy blocked by the browser'));
});
$('icsBtn').addEventListener('click', ()=>{
  if (!lastReport.ics) return;
  const start = lastReport.ics.start, summary = lastReport.ics.summary;
  const stamp = ms => new Date(ms).toISOString().replace(/[-:]/g,'').split('.')[0] + 'Z';
  const esc = s => s.replace(/([,;\\])/g,'\\$1').replace(/\n/g,'\\n');
  const ics = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tithi Pravesha//Browser Engine//EN','CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:' + Date.now() + '@tithi-pravesha',
    'DTSTAMP:' + stamp(Date.now()),
    'DTSTART:' + stamp(start),
    'DTEND:' + stamp(start + 7200000),
    'SUMMARY:' + esc('🌙 ' + summary),
    'DESCRIPTION:' + esc(lastReport.text),
    'BEGIN:VALARM','TRIGGER:-PT2H','ACTION:DISPLAY','DESCRIPTION:' + esc(summary),'END:VALARM',
    'END:VEVENT','END:VCALENDAR'
  ].join('\r\n');
  const blob = new Blob([ics], { type:'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tithi_pravesha_${lastReport.ics.year}.ics`;
  document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('Calendar file downloaded');
});

/* prefill a friendly example */
(function prefill(){
  const inp = document.querySelector('#birthLoc .loc-in');
  if (inp){ inp.value = ''; inp.dispatchEvent(new Event('input')); }
})();
