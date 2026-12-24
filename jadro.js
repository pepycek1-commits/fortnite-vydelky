/* Telefon nemá server v Pythonu, tenhle soubor ho nahrazuje: stahování (epic.py), uložená data (store.py) a výpočet (model.py).
   buildState musí vracet stejná čísla jako model.build_state, hlídá to test_shoda.py. Data zůstávají jen v telefonu (IndexedDB). */
const EPIC='https://api.fortnite.com/ecosystem/v1/islands/', EVERY=600, DAY=86400, MAX_RIVALS=7, HOURLY_KEEP=180*DAY, LIVE_KEEP=2*DAY;
const COLS=['minutes','peak','players','plays','avg_min','favorites','recs','d1','d7'], STAT=COLS.slice(1);
const FIELDS={minutesPlayed:'minutes',peakCCU:'peak',uniquePlayers:'players',plays:'plays',averageMinutesPerPlayer:'avg_min',favorites:'favorites',recommendations:'recs'};
class Bad extends Error{}
const emptyDb=()=>({v:1,maps:[],daily:{},hourly:{},live:{},actual:{},events:[],goal:null,last_sync:null});
const unix=()=>Math.floor(Date.now()/1000), iso=t=>new Date(t*1000).toISOString(), dayOf=t=>iso(t).slice(0,10), tsOf=s=>Math.floor(Date.parse(s)/1000);
const r1=v=>Math.round(v*10)/10;

/* --- výpočet (model.py) --- */
const median=xs=>{xs=[...xs].sort((a,b)=>a-b);const n=xs.length,i=n>>1;return n%2?xs[i]:(xs[i-1]+xs[i])/2};
const quantile=(xs,q)=>{xs=[...xs].sort((a,b)=>a-b);const p=(xs.length-1)*q,i=Math.floor(p);return xs[i]+(xs[Math.min(i+1,xs.length-1)]-xs[i])*(p-i)};
function calibrate(db,today){
  const pts={},own={};
  for(const m of db.maps)for(const[d,a]of Object.entries(db.actual[m.code]||{}).sort()){const min=db.daily[m.code]?.[d]?.minutes;
    if(min>0&&m.share>0&&a>0&&d<today)(pts[m.code]=pts[m.code]||[]).push(a/(min*m.share/100))}
  for(const c in pts)pts[c]=pts[c].slice(-30);
  const all=Object.values(pts).flat();if(!all.length)return{rate:null,own,n:0,err:null,lo:1,hi:1};
  const rate=median(all),errs=[],rel=[];
  for(const c in pts)if(pts[c].length>=3)own[c]=median(pts[c]);
  for(const c in pts)pts[c].forEach((x,i,xs)=>{if(xs.length>=3)errs.push(Math.abs(median(xs.filter((_,j)=>j!==i))/x-1));rel.push(x/(own[c]??rate))});
  return{rate,own,n:all.length,err:errs.length?errs.reduce((a,b)=>a+b)/errs.length:null,lo:quantile(rel,.1),hi:quantile(rel,.9)}}
function projectToday(hours,midnight,now){
  let soFar=0,base=0,lastFull=null;
  for(const[t,m]of hours)if(t>=midnight&&t<=now&&m!=null){soFar+=m;if(t+3600<=now){base+=m;lastFull=Math.max(lastFull??0,t)}}
  const done=lastFull==null?0:Math.floor((lastFull-midnight)/3600)+1,prof=[];
  for(let h=0;h<24;h++){const xs=[1,2,3].map(k=>hours.get(midnight+h*3600-k*DAY)).filter(v=>v!=null);prof.push(xs.length?xs.reduce((a,b)=>a+b)/xs.length:0)}
  const s=a=>a.reduce((p,q)=>p+q,0),full=s(prof),expected=s(prof.slice(0,done));
  if(!full)return[soFar,done?base*24/done:soFar];
  const w=full*.1;return[soFar,Math.max(soFar,base+s(prof.slice(done))*(base+w)/(expected+w))]}
function heat(hours,now){
  const a=Array.from({length:7},()=>Array.from({length:24},()=>[0,0]));
  for(const[t,m]of hours)if(m!=null&&t+3600<=now){const d=new Date(t*1000),c=a[(d.getDay()+6)%7][d.getHours()];c[0]+=m;c[1]++}
  return a.map(r=>r.map(([s,n])=>n?r1(s/n/60):null))}
function buildState(db,now=unix()){
  const today=dayOf(now),midnight=tsOf(today+'T00:00:00Z'),cal=calibrate(db,today),base=cal.rate||0,shift=(d,n)=>dayOf(tsOf(d+'T12:00:00Z')+n*DAY);
  const mine=db.maps.filter(m=>!m.rival).sort((a,b)=>a.pos-b.pos),rows=c=>Object.entries(db.daily[c]||{}).sort((a,b)=>a[0]<b[0]?-1:1);
  const first=mine.flatMap(m=>rows(m.code).filter(([d,r])=>r.minutes>0&&d<=today).map(([d])=>d)).sort()[0]||today,days=[];
  for(let d=first;d<=today;d=shift(d,1))days.push(d);
  const total=Object.fromEntries(days.map(d=>[d,0])),profile={},maps=[],stats=r=>Object.fromEntries(STAT.map(x=>[x,r[x]??null]));
  const liveOf=(c,from)=>Object.entries(db.live[c]||{}).map(([t,v])=>[+t,v]).filter(p=>p[0]>=from).sort((a,b)=>a[0]-b[0]);
  const ccuOf=l=>l.length&&now-l[l.length-1][0]<7200?l[l.length-1][1]:0;
  let sofarKc=0,projKc=0,nowKc=0,nowCcu=0;
  for(const m of mine){
    const c=m.code,k=(cal.own[c]??base)*m.share/100,all=new Map(Object.entries(db.hourly[c]||{}).map(([t,v])=>[+t,v])),hours=new Map([...all].filter(([t])=>t>=midnight-7*DAY));
    let[so,proj]=projectToday(hours,midnight,now);const daily={},act=db.actual[c]||{};
    for(const[d,r]of rows(c)){if(!(d in total))continue;const min=r.minutes||0;
      if(d===today){so=Math.max(so,min);proj=Math.max(proj,so);continue}
      const v=act[d]??min*k;daily[d]={min,est:r1(min*k),act:act[d]??null,kc:r1(v),src:r.src,...stats(r)};total[d]+=v}
    daily[today]={min:Math.round(so),proj:Math.round(proj),est:r1(so*k),kc:r1(so*k),proj_kc:r1(proj*k),act:null,src:'epic'};
    sofarKc+=so*k;projKc+=proj*k;
    const live=liveOf(c,now-25*3600),ccu=ccuOf(live);nowCcu+=ccu;nowKc+=ccu*60*k;
    for(const[t,v]of hours)if(v&&t+3600<=now)profile[t]=(profile[t]||0)+v*k;
    maps.push({code:c,title:m.title,creator:m.creator,share:m.share,own:!!m.own,slot:m.slot,own_rate:c in cal.own,k,ccu,ccu_kc_h:ccu*60*k,live,daily,actual:{...act},heat:heat(all,now)})}
  const rivals=db.maps.filter(m=>m.rival).sort((a,b)=>a.pos-b.pos).map(m=>{const live=liveOf(m.code,now-DAY);
    return{code:m.code,title:m.title,creator:m.creator,slot:m.slot,ccu:ccuOf(live),peak24:Math.max(0,...live.map(p=>p[1])),
      daily:Object.fromEntries(rows(m.code).filter(([d])=>d<today).map(([d,r])=>[d,{min:r.minutes||0,kc:r1((r.minutes||0)*base),...stats(r)}]))}});
  const week=shift(today,-14),ratios=mine.flatMap(m=>rows(m.code).filter(([d,r])=>r.peak>=100&&r.minutes>0&&d<today&&d>=week).map(([,r])=>r.minutes/1440/r.peak));
  const done=days.filter(d=>d!==today),s=ds=>ds.reduce((a,d)=>a+total[d],0),avg=ds=>ds.length?s(ds)/ds.length:0;
  const[Y,M,D]=today.split('-').map(Number),remaining=new Date(Date.UTC(Y,M,0)).getUTCDate()-D,rest=projKc-sofarKc,pace=avg(done.slice(-3)),mtd=s(done.filter(d=>d.startsWith(today.slice(0,7))));
  const seen=new Set(Object.values(db.daily).flatMap(x=>Object.keys(x)));
  return{now,today,midnight,last_sync:db.last_sync,days,maps,gaps:done.filter(d=>!seen.has(d)),rivals,
    events:[...db.events].sort((a,b)=>a.day<b.day?1:a.day>b.day?-1:b.id-a.id),goal:db.goal,peak_ratio:ratios.length?median(ratios):.5,
    total:Object.fromEntries(Object.entries(total).map(([d,v])=>[d,r1(v)])),hourly_kc:Object.entries(profile).map(([t,v])=>[+t,r1(v)]).sort((a,b)=>a[0]-b[0]),
    kpi:{now_ccu:nowCcu,now_kc_h:nowKc,today_sofar:sofarKc,today_proj:projKc,today_lo:(sofarKc+rest*.8)*cal.lo,today_hi:(sofarKc+rest*1.2)*cal.hi,
      yesterday:done.length?total[done[done.length-1]]:0,day_before:done.length>1?total[done[done.length-2]]:null,avg7:avg(done.slice(-7)),prev7:done.length>=14?avg(done.slice(-14,-7)):null,
      mtd:mtd+sofarKc,month_proj:mtd+projKc+remaining*pace,pace3:pace,remaining},
    model:{rate1000:base*1000,n:cal.n,err:cal.err,lo:cal.lo,hi:cal.hi}}}

/* --- soubor z počítače a záloha (stejný formát) --- */
function toFile(db){
  const flat=(o,f)=>Object.entries(o).flatMap(([c,x])=>Object.entries(x).map(([k,v])=>f(c,k,v)));
  return{app:'fn-vydelky',v:1,created:unix(),maps:db.maps,daily:flat(db.daily,(c,d,r)=>[c,d,...COLS.map(x=>r[x]??null),r.src]),
    hourly:flat(db.hourly,(c,t,m)=>[c,+t,m]),live:flat(db.live,(c,t,v)=>[c,+t,v]),actual:flat(db.actual,(c,d,a)=>[c,d,a]),
    events:db.events.map(e=>[e.day,e.code,e.text]),goal:db.goal,last_sync:db.last_sync}}
/* Sloučí soubor s tím, co v telefonu už je. Přednost má soubor, ale nic, co je jen v telefonu, se nesmaže. */
function mergeFile(db,f){
  const code=c=>/^\d{4}-\d{4}-\d{4}$/.test(c),day=d=>/^\d{4}-\d\d-\d\d$/.test(d),num=v=>v===null||Number.isFinite(v),arr=x=>Array.isArray(x)?x:null;
  if(f?.app!=='fn-vydelky'||f.v!==1||!['maps','daily','hourly','live','actual','events'].every(k=>arr(f[k])))throw new Bad('Tohle není soubor z aplikace Fortnite výdělky.');
  const ok=f.maps.every(m=>code(m?.code)&&Number.isFinite(m.share)&&m.share>=0&&m.share<=100&&Number.isInteger(m.slot)&&m.slot>=0&&m.slot<9)&&f.daily.every(r=>arr(r)&&code(r[0])&&day(r[1])&&r.slice(2,11).every(num))&&
    [f.hourly,f.live].every(t=>t.every(r=>arr(r)&&code(r[0])&&Number.isInteger(r[1])&&num(r[2])))&&f.actual.every(r=>arr(r)&&code(r[0])&&day(r[1])&&Number.isFinite(r[2]))&&f.events.every(r=>arr(r)&&day(r[0])&&(r[1]===null||code(r[1])));
  if(!ok)throw new Bad('Soubor je poškozený. Stáhni ho z počítače znovu.');
  const n=JSON.parse(JSON.stringify(db)),put=(o,c)=>o[c]=o[c]||{};
  for(const m of f.maps){const x={code:m.code,title:String(m.title||m.code),creator:m.creator==null?null:String(m.creator),share:m.share,own:m.own?1:0,slot:m.slot,pos:+m.pos||0,rival:m.rival?1:0},i=n.maps.findIndex(y=>y.code===x.code);i<0?n.maps.push(x):n.maps[i]=x}
  // den s víc minutami je úplnější: starý soubor tak nepřepíše den, který telefon mezitím stáhl celý
  for(const[c,d,...v]of f.daily){const old=put(n.daily,c)[d],r={src:['epic','gg','ccu'].includes(v[9])?v[9]:'gg'};COLS.forEach((x,i)=>r[x]=v[i]??null);
    const[a,b]=!old||(r.minutes??-1)>=(old.minutes??-1)?[r,old||{}]:[old,r];n.daily[c][d]={src:a.src,...Object.fromEntries(COLS.map(x=>[x,a[x]??b[x]??null]))}}
  for(const[c,t,m]of f.hourly)if(m!=null){const H=put(n.hourly,c);H[t]=Math.max(H[t]??0,m)}
  for(const[c,t,v]of f.live)if(v!=null)put(n.live,c)[t]=v;
  for(const[c,d,a]of f.actual)put(n.actual,c)[d]=a;
  for(const[d,c,text]of f.events){const t=String(text).slice(0,200);if(!n.events.some(e=>e.day===d&&e.code===c&&e.text===t))n.events.push({id:1+Math.max(0,...n.events.map(e=>e.id)),day:d,code:c,text:t})}
  if(Number.isFinite(f.goal))n.goal=f.goal;
  n.last_sync=Math.max(n.last_sync||0,Number.isFinite(f.last_sync)?f.last_sync:0)||null;return n}

/* --- uložení v telefonu --- */
let db=null,syncing=false,errors=[];
const idb=(mode,f)=>new Promise((ok,no)=>{const o=indexedDB.open('fn-vydelky',1);o.onupgradeneeded=()=>o.result.createObjectStore('kv');o.onerror=()=>no(o.error);
  o.onsuccess=()=>{const t=o.result.transaction('kv',mode),q=f(t.objectStore('kv'));t.oncomplete=()=>{ok(q.result);o.result.close()};t.onerror=t.onabort=()=>{no(t.error);o.result.close()}}});
const loadDb=async()=>db=db||await idb('readonly',s=>s.get('db'))||emptyDb();
const saveDb=()=>idb('readwrite',s=>s.put(db,'db'));

/* --- Epic --- */
/* nejvýš 3 dotazy najednou: při větším náporu Epic odpovídá 429, a to bez CORS hlavičky, takže prohlížeč hlásí jen výpadek */
let volno=3;const fronta=[];
async function epic(path){
  if(volno)volno--;else await new Promise(r=>fronta.push(r));
  try{return await dotaz(path)}finally{fronta.length?fronta.shift()():volno++}}
async function dotaz(path){
  let last='';
  for(let i=0;i<6;i++){
    if(i)await new Promise(r=>setTimeout(r,Math.min(8000,1000*2**(i-1))+Math.random()*700));
    const a=new AbortController(),to=setTimeout(()=>a.abort(),20000);
    try{const r=await fetch(EPIC+path,{signal:a.signal});
      if(r.ok)return await r.json();if(r.status===404)throw new Bad('Epic tuhle mapu nezná. Zkontroluj kód.');
      last='chyba '+r.status;if(r.status!==429&&r.status<500)break}
    catch(e){if(e instanceof Bad)throw e;last='bez odpovědi';if(!navigator.onLine)break}
    finally{clearTimeout(to)}}
  throw Error(`Epic teď neodpovídá (${last}).`)}
function pivot(d){const o={},at=t=>o[t]=o[t]||{};
  for(const k in FIELDS)for(const p of d[k]||[])at(p.timestamp)[FIELDS[k]]=p.value;
  for(const p of d.retention||[])Object.assign(at(p.timestamp),{d1:p.d1,d7:p.d7});return o}
async function download(code,info=null){
  const now=unix(),from=iso(tsOf(dayOf(now)+'T00:00:00Z')-7*DAY).slice(0,19)+'Z',lf=iso(Math.floor(now/3600)*3600-26*3600).slice(0,19)+'Z';
  let daily,hourly,live;[info,daily,hourly,live]=await Promise.all([info||epic(code),epic(`${code}/metrics/day?from=${from}`),epic(`${code}/metrics/hour?from=${from}`),epic(`${code}/metrics/minute/peak-ccu?from=${lf}`)]);
  return{info,daily:pivot(daily),hourly:pivot(hourly),live:live.intervals||[]}}
function store(code,d){
  const m=db.maps.find(x=>x.code===code);if(!m)return;m.title=d.info.title||code;m.creator=d.info.creatorCode??null;
  const D=db.daily[code]=db.daily[code]||{},H=db.hourly[code]=db.hourly[code]||{},L=db.live[code]=db.live[code]||{};
  for(const[t,v]of Object.entries(d.daily)){const r=D[t.slice(0,10)]=D[t.slice(0,10)]||{};for(const c of COLS)r[c]=v[c]??r[c]??null;if(v.minutes!=null||!r.src)r.src='epic'}
  for(const[t,v]of Object.entries(d.hourly))if(v.minutes!=null)H[tsOf(t)]=v.minutes;
  for(const p of d.live)if(p.value!=null)L[tsOf(p.timestamp)]=p.value}
async function sync(){
  if(syncing||!db.maps.length)return;syncing=true;const errs=[],queue=[...db.maps];let ok=0;
  try{
    await Promise.all([1,2,3].map(async()=>{for(let m;m=queue.shift();)try{
      const stare=m.checked&&unix()-m.checked<DAY?{title:m.title,creatorCode:m.creator}:null; // název a tvůrce stačí ověřit jednou denně
      const d=await download(m.code,stare);store(m.code,d);if(!stare)m.checked=unix();ok++}catch(e){errs.push(`${m.title}: ${e.message}`)}}));
    const now=unix();if(ok)db.last_sync=now;
    for(const[o,keep]of[[db.live,LIVE_KEEP],[db.hourly,HOURLY_KEEP]])for(const c in o)for(const t in o[c])if(+t<now-keep)delete o[c][t];
    errors=!ok&&!navigator.onLine?['Telefon není na internetu. Čísla jsou z poslední aktualizace.']:errs;await saveDb()}
  catch(e){errors=['Telefon data neuložil: '+(e.message||e)]}
  finally{syncing=false}}

/* --- to, co jinak dělá server.py --- */
const share=v=>{const n=String(v??'').trim()===''?NaN:Number(v);if(Number.isNaN(n))throw new Bad('Podíl musí být číslo.');if(!(n>=0&&n<=100))throw new Bad('Podíl musí být mezi 0 a 100 %.');return n};
const money=v=>{if(typeof v!=='number'||Number.isNaN(v))throw new Bad('Částka musí být číslo.');if(!(v>=0&&v<1e9))throw new Bad('Částka je mimo rozsah.');return v};
const theDay=v=>{const t=new Date(v+'T12:00:00Z'),n=new Date(),loc=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
  if(!/^\d{4}-\d\d-\d\d$/.test(v)||isNaN(t)||t.toISOString().slice(0,10)!==v)throw new Bad('Neplatné datum.');if(v>loc)throw new Bad('Datum nesmí být v budoucnosti.');if(v<'2020-01-01')throw new Bad('Datum je moc staré.');return v};
const codeIn=v=>{const m=String(v||'').match(/\d{4}-\d{4}-\d{4}/);if(!m)throw new Bad('Kód mapy má tvar 1234-5678-9012.');return m[0]};
const known=(v,rival)=>{const c=codeIn(v),m=db.maps.find(x=>x.code===c);if(!m||rival!=null&&!!m.rival!==rival)throw new Bad('Tuhle mapu nesleduješ.');return m};
async function addMap(b){
  const code=codeIn(b.code),rival=!!b.rival,dup=()=>{const f=db.maps.find(m=>m.code===code);if(f)throw new Bad(f.rival&&!rival?'Tuhle mapu máš v Konkurenci. Nejdřív ji tam odeber.':'Tuhle mapu už sleduješ.')};
  dup();const s=rival?0:share(b.share);if(rival&&db.maps.filter(m=>m.rival).length>=MAX_RIVALS)throw new Bad(`Vejde se ${MAX_RIVALS} map. Nejdřív některou odeber.`);
  const d=await download(code);dup();
  const used=db.maps.filter(m=>!!m.rival===rival).map(m=>m.slot),mineBy=db.maps.find(m=>m.own&&m.creator)?.creator,own=!rival&&!!mineBy&&d.info.creatorCode===mineBy;
  const slot=own?3:(rival?[1,2,3,4,5,6,7]:[1,2,4,5,6,7,8]).find(x=>!used.includes(x))||0;
  db.maps.push({code,title:code,creator:null,share:s,own:own?1:0,slot,pos:1+Math.max(0,...db.maps.map(m=>m.pos)),rival:rival?1:0});store(code,d);if(!db.last_sync)db.last_sync=unix()}
async function change(path,b){
  if(path==='/api/share'){const m=known(b.code,false);m.share=share(b.share)}
  else if(path==='/api/add')await addMap(b);
  else if(path==='/api/remove'){const m=known(b.code);db.maps=db.maps.filter(x=>x!==m)} // historie zůstává, po znovupřidání se vrátí
  else if(path==='/api/actual'){const m=known(b.code,false);if(!Array.isArray(b.rows)||!b.rows.length)throw new Bad('Neplatný seznam částek.');
    const rows=b.rows.map(([d,a])=>[theDay(d),a==null?null:money(a)]),o=db.actual[m.code]=db.actual[m.code]||{};for(const[d,a]of rows)a==null?delete o[d]:o[d]=a}
  else if(path==='/api/goal')db.goal=b.amount==null?null:money(b.amount);
  else if(path==='/api/event'){const text=String(b.text||'').split(/\s+/).filter(Boolean).join(' ').slice(0,200);if(!text)throw new Bad('Napiš, co se změnilo.');
    db.events.push({id:1+Math.max(0,...db.events.map(e=>e.id)),day:theDay(b.day),code:b.code?known(b.code,false).code:null,text})}
  else if(path==='/api/event/remove')db.events=db.events.filter(e=>e.id!==b.id);
  else if(path==='/api/import')db=mergeFile(db,b);
  else throw new Bad('Neznámý požadavek.');
  await saveDb()}
/* stejný soubor pro Excel jako export_csv v model.py */
function exportCsv(s){
  const num=(v,d=0)=>v==null?'':v.toFixed(d).replace('.',','),rows=['Den;Mapa;Kód;Podíl %;Odehrané minuty;Odhad Kč;Skutečnost Kč;Započteno Kč;Špička hráčů;Unikátní hráči;Spuštění;Oblíbené;Doporučení'];
  for(const m of s.maps)for(const[d,c]of Object.entries(m.daily))if(d!==s.today)
    rows.push([d,`"${(/^[=+\-@]/.test(m.title)?"'":'')+m.title.replace(/"/g,'""')}"`,m.code,num(m.share,2),num(c.min),num(c.est),num(c.act),num(c.kc),num(c.peak),num(c.players),num(c.plays),num(c.favorites),num(c.recs)].join(';'));
  return'\ufeff'+rows.join('\r\n')+'\r\n'}
/* app.js volá tohle místo serveru */
async function fnApi(path,body){
  await loadDb();
  if(path==='/api/sync')sync();else if(body)await change(path,body);
  else if(!document.hidden&&unix()-(db.last_sync||0)>=EVERY&&!(errors.length&&unix()-(fnApi.tried||0)<60)){fnApi.tried=unix();sync()}
  return{...buildState(db),syncing,errors,app:'fn-vydelky-telefon'}}
