/* Jádro: stav, formátování, grafy a záložka Přehled. Ostatní záložky jsou v zalozky.js. */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nf=(v,d=0)=>v.toLocaleString('cs-CZ',{maximumFractionDigits:d,minimumFractionDigits:0});
const short=v=>Math.abs(v)>=1e6?nf(v/1e6,2)+' mil.':Math.abs(v)>=1e4?nf(v/1e3,1)+' tis.':nf(v);
const kc=v=>short(v)+' Kč', kcFull=v=>nf(v)+' Kč', hrs=m=>short(m/60)+' h';
const dl=d=>{const[,m,x]=d.split('-');return +x+'. '+ +m+'.'};
const wd=d=>new Date(d+'T12:00Z').toLocaleDateString('cs-CZ',{weekday:'short',timeZone:'UTC'});
const hm=t=>new Date(t*1000).toLocaleTimeString('cs-CZ',{hour:'numeric',minute:'2-digit'});
const plural=(n,a,b,c)=>`${nf(n)} ${n===1?a:n>1&&n<5?b:c}`;
const addDays=(d,n)=>new Date(Date.parse(d+'T12:00Z')+n*864e5).toISOString().slice(0,10);
const col=s=>`var(--s${s})`;
const inApp=new URLSearchParams(location.search).has('app');
let S=null;
const ui=Object.assign({unit:'kc',range:'30',view:'chart',map:null,stat:'avg',srange:'30',rmetric:'avg',ckind:'avg'},JSON.parse(localStorage.getItem('fnv')||'{}'));
const saveUi=()=>localStorage.setItem('fnv',JSON.stringify(ui));

function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;e.setAttribute('role','alert');document.body.append(e);setTimeout(()=>e.remove(),4500)}
async function api(path,body){
  if(window.fnApi)return fnApi(path,body); // telefon nemá server, počítá si sám (telefon/jadro.js)
  const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  const j=await r.json(); if(!r.ok) throw Error(j.error||'Chyba '+r.status); return j}
async function post(path,body){try{S=await api(path,body);render();return true}catch(e){toast(e.message);return false}}
/* odeslání formuláře s tlačítkem, které se mezitím nedá zmáčknout znovu */
async function submit(form,path,body){const b=form.querySelector('button');b.disabled=true;const ok=await post(path,body);b.disabled=false;return ok}

/* „201.6K“, „201,6 tis.“, „41 217 Kč“, „41.217“ -> číslo; prázdné -> null; nesmysl -> NaN */
function amount(s){s=s.toLowerCase().replace(/\s|kč|czk/g,'');if(!s||s==='–')return null;
  const m=s.match(/^([\d.,]+)(k|tis\.?|m|mil\.?)?$/);if(!m)return NaN;let n=m[1];
  n=!m[2]&&/^\d{1,3}([.,]\d{3})+$/.test(n)?n.replace(/[.,]/g,''):n.replace(',','.');
  return Number(n)*(!m[2]?1:m[2][0]==='m'?1e6:1e3)}
const pctNum=s=>s.replace(',','.').replace('%','').trim();

/* --- pomocníci nad daty --- */
/* série: každá cizí mapa zvlášť, vlastní mapy dohromady, mapy bez volné barvy do „Ostatní“ */
function series(){
  const out=[];
  for(const m of S.maps){
    const id=m.own?'own':m.slot?m.code:'rest';
    let g=out.find(x=>x.id===id);
    if(!g) out.push(g={id,name:m.own?'Moje vlastní mapy':m.slot?m.title:'Ostatní',slot:m.slot,maps:[]});
    g.maps.push(m)}
  return out}
const cell=(m,d)=>m.daily[d];
const val=(g,d,unit)=>g.maps.reduce((a,m)=>{const c=cell(m,d);if(!c)return a;
  return a+(d===S.today?(unit==='kc'?c.proj_kc:c.proj):(unit==='kc'?c.kc:c.min))},0);
const doneDays=()=>S.days.filter(d=>d!==S.today);
const last=(n,o=0)=>doneDays().slice(-n-o,o?-o:undefined);
const sum=(m,ds,f='kc')=>ds.reduce((a,d)=>a+(cell(m,d)?.[f]||0),0);
const curMap=()=>S.maps.find(m=>m.code===ui.map)||S.maps[0];

/* --- tooltip a grafy --- */
function tip(ev,html){const t=$('#tip');t.innerHTML=html;t.style.display='block';
  const b=ev.target.getBoundingClientRect(),x=ev.clientX||b.x+b.width/2,y=ev.clientY||b.y+20,w=t.offsetWidth,h=t.offsetHeight;
  if(ev.pointerType==='touch'||matchMedia('(pointer:coarse)').matches){ // nad prstem, ne pod ním
    t.style.left=Math.max(8,Math.min(innerWidth-w-8,x-w/2))+'px';t.style.top=(y-h-32>8?y-h-32:y+40)+'px';return}
  t.style.left=Math.max(8,x+16+w>innerWidth?x-w-16:x+16)+'px';t.style.top=Math.max(8,Math.min(innerHeight-h-8,y-h/2))+'px'}
const hide=()=>$('#tip').style.display='none';
/* najetí myší i tažení prstem; po dotyku popisek zůstane, dokud se neklepne jinam nebo neposune stránka */
function hover(el,show,out=hide,focus=true){
  el.onpointermove=show;el.onfocusin=focus?show:null;el.onfocusout=focus?out:null;
  el.onpointerdown=e=>{if(e.target.hasPointerCapture?.(e.pointerId))e.target.releasePointerCapture(e.pointerId);show(e)};
  el.onpointerleave=e=>{if(e.pointerType!=='touch')out()}}
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')hide()},true);addEventListener('scroll',hide,{passive:true});
const row=(c,n,v,line)=>`<div class="r"><i class="key${line?' line':''}" style="background:${c}"></i>${esc(n)}<b>${v}</b></div>`;
const lineKey=(c,n)=>`<span><i class="key line" style="background:${c}"></i>${esc(n)}</span>`;
/* tooltip na prvcích s data-tip (kalendář, teplotní mapa) */
function tips(el,html){const f=e=>{const b=e.target.closest('[data-tip]');b?tip(e,html(b.dataset.tip)):hide()};hover(el,f)}

function ticks(max,n=5){if(!(max>0))return[0,1];const raw=max/n,p=10**Math.floor(Math.log10(raw)),s=[1,2,2.5,5,10].find(k=>k*p>=raw*.999)*p;
  const o=[0];while(o[o.length-1]<max)o.push(o.length*s);return o}

/* čárový graf: lines=[{name,color,pts:[[x,y|null]],quiet}], o={x0,x1,fmt,axis,xl,tl,marks:[[x,text]],H} */
function drawLines(el,lines,o){
  const W=Math.max(280,el.clientWidth),H=o.H||230,L=58,R=10,B=26,T=14,{x0,x1}=o,ys=lines.flatMap(l=>l.pts.map(p=>p[1])).filter(v=>v!=null),tk=ticks(Math.max(0,...ys)),top=tk[tk.length-1];
  const X=t=>L+(W-L-R)*(x1===x0?.5:(t-x0)/(x1-x0)),Y=v=>T+(H-T-B)*(1-v/top);
  let s=tk.map(v=>`<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${o.axis(v)}</text>`).join('');
  s+=o.xl.map(([t,l])=>`<text x="${X(t)}" y="${H-6}" text-anchor="middle">${l}</text>`).join('');
  const marks=(o.marks||[]).filter(m=>m[0]>=x0&&m[0]<=x1);
  s+=marks.map(([t])=>`<line x1="${X(t)}" x2="${X(t)}" y1="${T}" y2="${H-B}" stroke="var(--ink2)" stroke-dasharray="6 4" stroke-width="1.5"/>`).join('');
  for(const l of lines){
    const segs=[[]];for(const p of l.pts)p[1]==null?segs.push([]):segs[segs.length-1].push(p);
    for(const g of segs.filter(g=>g.length)){
      if(g.length>1)s+=`<path fill="none" stroke="${l.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M${g.map(p=>X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join('L')}"/>`;
      else s+=`<circle cx="${X(g[0][0])}" cy="${Y(g[0][1])}" r="3" fill="${l.color}"/>`}
    const p=l.pts.filter(p=>p[1]!=null).pop();if(p&&!l.quiet)s+=`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4" fill="${l.color}" stroke="var(--card)" stroke-width="2"/>`}
  s+=`<line class="cross" y1="${T}" y2="${H-B}" stroke="var(--ink2)" visibility="hidden"/><rect x="${L}" y="0" width="${W-L-R}" height="${H-B}" fill="transparent"/>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}">${s}</svg>`;
  const xs=[...new Set(lines.flatMap(l=>l.pts.map(p=>p[0])))].sort((a,b)=>a-b),cr=el.querySelector('.cross');
  hover(el,e=>{if(!xs.length)return;const b=el.firstChild.getBoundingClientRect(),t=x0+((e.clientX-b.x)*W/b.width-L)/(W-L-R)*(x1-x0),n=xs.reduce((a,c)=>Math.abs(c-t)<Math.abs(a-t)?c:a);
    cr.setAttribute('x1',X(n));cr.setAttribute('x2',X(n));cr.setAttribute('visibility','visible');
    tip(e,`<div class="t">${o.tl(n)}</div>`+lines.map(l=>{const p=l.pts.find(p=>p[0]===n);return p?row(l.color,l.name,p[1]==null?'–':o.fmt(p[1]),1):''}).join('')+
      marks.filter(m=>m[0]===n).map(m=>`<div class="muted">${esc(m[1])}</div>`).join(''))},
  ()=>{hide();cr.setAttribute('visibility','hidden')},false)}

/* čáry po dnech; lines=[{name,color,get:den=>hodnota|null}] */
function dayLines(el,days,lines,fmt,axis,events=[],H){
  const every=Math.max(1,Math.ceil(days.length/Math.max(3,Math.floor(el.clientWidth/75))));
  drawLines(el,lines.map(l=>({...l,pts:days.map((d,i)=>[i,l.get(d)??null])})),{x0:0,x1:days.length-1,fmt,axis,H,
    xl:days.map((d,i)=>[i,dl(d)]).filter(([i])=>(days.length-1-i)%every===0),tl:i=>`${wd(days[i])} ${dl(days[i])}`,
    marks:events.map(e=>[days.indexOf(e.day),e.text]).filter(m=>m[0]>=0)})}

/* vodorovné sloupce: rows=[{name,value,color,label}] */
function hbars(el,rows){const max=Math.max(1,...rows.map(r=>r.value));
  el.innerHTML=rows.map(r=>`<div><div class="l"><span title="${esc(r.name)}">${esc(r.name)}</span><b>${r.label}</b></div><div class="t"><i style="width:${r.value/max*100}%;background:${r.color}"></i></div></div>`).join('')}

const arrow=p=>`<span class="${p>=0?'up':'down'}">${p>=0?'▲':'▼'} ${p>300?nf(p/100+1)+'×':nf(Math.abs(p))+' %'}</span>`;
const delta=(v,ref,label)=>ref?`${arrow((v/ref-1)*100)} <span class="muted">${label}</span>`:'';

/* --- Přehled --- */
function drawTop(){
  const k=S.kpi,p=k.today_proj?Math.min(100,k.today_sofar/k.today_proj*100):0;
  $('#hero').innerHTML=`<p class="muted">Dnes vyděláš asi</p><div class="num">${kc(k.today_proj)}</div><p class="small">${delta(k.today_proj,k.yesterday,'proti včerejšku')}</p>
    <div class="bar" role="img" aria-label="${nf(p)} % odhadu dne"><i style="width:${p}%"></i></div>
    <p class="small muted">Zatím naběhlo ${kc(k.today_sofar)}. Obvyklé rozpětí je ${kc(k.today_lo)} až ${kc(k.today_hi)}.</p>`;
  const tile=(l,n,s)=>`<section class="card tile"><p class="muted small">${l}</p><div class="num">${n}</div><p class="small">${s}</p></section>`;
  $('#tiles').innerHTML=
    tile('Právě teď',kc(k.now_kc_h)+'<small> za hodinu</small>',`<span class="muted">${nf(k.now_ccu)} hráčů v mapách</span>`)+
    tile('Včera',kc(k.yesterday),delta(k.yesterday,k.day_before,'proti předchozímu dni'))+
    tile('Průměr za 7 dní',kc(k.avg7)+'<small> denně</small>',delta(k.avg7,k.prev7,'proti týdnu předtím'))+
    tile('Tento měsíc',kc(k.mtd),`<span class="muted">Do konce měsíce asi ${kc(k.month_proj)}</span>`)}

function drawDays(){
  const all=S.days,days=+ui.range?all.slice(-ui.range):all,G=series(),u=ui.unit,f=u==='kc'?kc:hrs,evs=S.events.filter(e=>days.includes(e.day));
  $('#legend').innerHTML=G.map(g=>`<span><i class="key" style="background:${col(g.slot)}"></i>${esc(g.name)}</span>`).join('')+`<span>Světlejší sloupec = odhad celého dneška</span>`+(evs.length?'<span>◆ zapsaná změna</span>':'');
  const act=S.maps.filter(m=>Object.keys(m.actual).length);
  $('#daysnote').textContent=(u==='kc'?(act.length?'Skutečné částky mají '+act.map(m=>`${m.title} (${plural(Object.keys(m.actual).length,'den','dny','dní')})`).join(', ')+'. Všechno ostatní je odhad. ':'Všechno je odhad. '):'')+'Den je počítaný jako u Epicu v UTC, u nás tedy od '+hm(S.midnight)+' do '+hm(S.midnight+86400)+'.';
  const el=$('#days'),tot=days.map(d=>G.reduce((a,g)=>a+val(g,d,u),0));
  if(ui.view==='table'){
    el.onpointermove=el.onpointerdown=el.onfocusin=null;
    el.innerHTML=`<div class="scroll" style="max-height:420px;overflow-y:auto"><table><thead><tr><th>Den</th>${G.map(g=>`<th>${esc(g.name)}</th>`).join('')}<th>Celkem</th></tr></thead><tbody>`+
      days.map((d,i)=>`<tr><td>${wd(d)} ${dl(d)}${d===S.today?' <span class="muted">odhad dne</span>':''}</td>${G.map(g=>`<td>${f(val(g,d,u))}</td>`).join('')}<td><b>${f(tot[i])}</b></td></tr>`).reverse().join('')+'</tbody></table></div>';return}
  const W=Math.max(320,el.clientWidth),H=300,L=64,B=26,T=22,max=Math.max(...tot),tk=ticks(u==='kc'?max:max/60).map(v=>u==='kc'?v:v*60),top=tk[tk.length-1];
  const bw=(W-L)/days.length,w=Math.min(24,Math.max(3,bw*.68)),y=v=>T+(H-T-B)*(1-v/top);
  let s=tk.map(v=>`<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${L-10}" y="${y(v)+4}" text-anchor="end">${u==='kc'?short(v):hrs(v)}</text>`).join('');
  const every=Math.ceil(48/bw),im=tot.indexOf(max);
  days.forEach((d,i)=>{
    const cx=L+bw*(i+.5),x=cx-w/2;let acc=0;
    const parts=G.map(g=>[g,val(g,d,u)]).filter(p=>p[1]/top*(H-T-B)>.6);
    s+=`<g opacity="${d===S.today?.5:1}">`+parts.map(([g,v],k)=>{const y0=y(acc),y1=y(acc+v);acc+=v;const end=k===parts.length-1,h=Math.max(1,y0-y1-(k?2:0)),yb=y0-(k?2:0),r=end?Math.min(4,h,w/2):0;
      return `<path fill="${col(g.slot)}" d="M${x},${yb}v${-(h-r)}q0,${-r} ${r},${-r}h${w-2*r}q${r},0 ${r},${r}v${h-r}z"/>`}).join('')+'</g>';
    const lab=i===im||(d===S.today&&im<i-60/bw),ly=y(Math.max(...tot.slice(i===im?i:Math.max(0,i-Math.ceil(30/bw)),i+1)))-8;
    if((days.length-1-i)%every===0)s+=`<text x="${cx}" y="${H-6}" text-anchor="middle">${dl(d)}</text>`;
    if(lab)s+=`<text class="val" x="${Math.min(cx,W-34)}" y="${ly}" text-anchor="middle">${u==='kc'?short(tot[i]):hrs(tot[i])}</text>`;
    if(evs.some(e=>e.day===d))s+=`<text x="${cx}" y="${lab?ly-14:y(tot[i])-7}" text-anchor="middle">◆</text>`;
    s+=`<rect class="band" data-i="${i}" tabindex="0" role="img" aria-label="${dl(d)} ${f(tot[i])}" x="${L+bw*i}" y="${T-8}" width="${bw}" height="${H-T-B+8}"/>`});
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}">${s}</svg>`;
  const show=e=>{const b=e.target.closest('.band');if(!b)return hide();const d=days[b.dataset.i],t=d===S.today;
    const real=G.map(g=>g.maps.some(m=>cell(m,d)?.act!=null)),ccu=G.some(g=>g.maps.some(m=>cell(m,d)?.src==='ccu'));
    tip(e,`<div class="t">${wd(d)} ${dl(d)}${t?' (odhad celého dne)':''}</div>`+G.map((g,i)=>row(col(g.slot),g.name+(real[i]&&u==='kc'?' (skutečnost)':''),u==='kc'?kcFull(val(g,d,u)):hrs(val(g,d,u)))).join('')+
      `<div class="r" style="margin-top:4px">Celkem<b>${u==='kc'?kcFull(tot[b.dataset.i]):hrs(tot[b.dataset.i])}</b></div>`+(ccu?'<div class="muted">Čas dopočítaný z počtu hráčů</div>':'')+
      evs.filter(x=>x.day===d).map(x=>`<div class="muted">◆ ${esc(x.text)}</div>`).join(''))};
  hover(el,show)}

function drawRace(){
  const cum=m=>{let a=0;return [[0,0],...S.hourly_kc.filter(p=>p[0]>=m&&p[0]<m+86400).map(p=>[(p[0]-m)/3600+1,a+=p[1]])]};
  drawLines($('#race'),[{name:'Včera',color:'var(--s0)',pts:cum(S.midnight-86400),quiet:1},{name:'Dnes',color:'var(--s1)',pts:cum(S.midnight)}],
    {x0:0,x1:24,fmt:kcFull,axis:short,xl:[0,6,12,18,24].map(h=>[h,hm(S.midnight+h*3600)]),tl:h=>'Do '+hm(S.midnight+h*3600)})}
function drawLive(){
  const G=series(),a=S.now-86400;
  $('#livelegend').innerHTML=G.map(g=>lineKey(col(g.slot),g.name)).join('');
  const lines=G.map(g=>{const m=new Map();g.maps.forEach(x=>x.live.forEach(([t,c])=>t>=a&&m.set(t,(m.get(t)||0)+c)));return{name:g.name,color:col(g.slot),pts:[...m].sort((p,q)=>p[0]-q[0])}});
  const xl=[];for(let t=Math.ceil(a/3600)*3600;t<S.now;t+=3600)if(new Date(t*1000).getHours()%6===0)xl.push([t,hm(t)]);
  drawLines($('#live'),lines,{x0:a,x1:S.now,fmt:v=>nf(v),axis:short,xl,tl:hm})}

function drawNotes(){
  const n=[],done=doneDays(),best=done.reduce((a,d)=>S.total[d]>S.total[a]?d:a,done[0]),k=S.kpi,w=last(7);
  const tot=S.maps.reduce((a,m)=>a+sum(m,w),0),lead=[...S.maps].sort((a,b)=>sum(b,w)-sum(a,w))[0];
  if(S.goal)n.push(k.month_proj>=S.goal?`Tímhle tempem měsíční cíl ${kc(S.goal)} splníš, vychází to na ${kc(k.month_proj)}.`:`Do měsíčního cíle ${kc(S.goal)} ti tímhle tempem bude chybět ${kc(S.goal-k.month_proj)}.`);
  if(lead&&tot)n.push(`Nejvíc ti za posledních 7 dní vydělala mapa <b>${esc(lead.title)}</b>: ${kc(sum(lead,w))}, to je ${nf(sum(lead,w)/tot*100)} % všeho.`);
  for(const m of S.maps){const v=last(4).map(x=>cell(m,x)?.kc||0);if(v[0]<5000&&v[3]<5000)continue;const p=(v[3]/v[0]-1)*100;
    if(p<=-25)n.push(`<b>${esc(m.title)}</b> za poslední 3 dny klesla o ${nf(-p)} %: z ${kc(v[0])} na ${kc(v[3])} denně.`);
    else if(p>=25&&v[0])n.push(`<b>${esc(m.title)}</b> za poslední 3 dny vyrostla o ${nf(p)} %: z ${kc(v[0])} na ${kc(v[3])} denně.`)}
  const by={};S.hourly_kc.filter(p=>p[0]<S.midnight).forEach(([t,v])=>{const h=new Date(t*1000).getHours();(by[h]=by[h]||[]).push(v)});
  const hs=Object.entries(by).map(([h,v])=>[+h,v.reduce((a,b)=>a+b)/v.length]).sort((a,b)=>b[1]-a[1]);
  if(hs.length>20)n.push(`Nejvíc vyděláváš mezi ${hs[0][0]}:00 a ${(hs[0][0]+1)%24}:00, průměrně ${kc(hs[0][1])} za hodinu. Nejslabší je ${hs[hs.length-1][0]}:00 s ${kc(hs[hs.length-1][1])}. Updaty vydávej spíš v té slabé době.`);
  if(best)n.push(`Nejlepší den byl ${wd(best)} ${dl(best)}: ${kc(S.total[best])}.`);
  if(k.remaining>0)n.push(`Odhad měsíce počítá s tempem posledních 3 dní, tedy ${kc(k.pace3)} denně.`);
  $('#notes').innerHTML=n.map(x=>`<li>${x}</li>`).join('')}

/* --- kostra --- */
const TABS={prehled:()=>{drawTop();drawDays();drawRace();drawLive();drawNotes()}};
const tab=()=>TABS[location.hash.slice(1)]?location.hash.slice(1):'prehled';
function status(){
  const a=S.last_sync?Math.round((Date.now()/1000-S.last_sync)/60):null;
  $('#status').textContent=S.syncing?'Stahuju nová data…':a==null?'Zatím bez dat':a<1?'Aktualizováno právě teď':`Aktualizováno před ${a<60?a+' min':a<2880?nf(a/60)+' h':nf(a/1440)+' dny'}`;
  $('#sync').disabled=S.syncing;
  const al=S.errors.map(e=>`<div class="alert"><b>⚠ Nepovedlo se stáhnout.</b> ${esc(e)}</div>`);
  if(S.gaps.length)al.push(`<div class="alert"><b>⚠ Chybí ${plural(S.gaps.length,'den','dny','dní')}.</b> Epic drží jen 7 dní historie a aplikace je nestihla stáhnout: ${S.gaps.slice(-6).map(dl).join(', ')}.</div>`);
  $('#alerts').innerHTML=al.join('')}
function render(){
  const t=tab();status();hide();
  $$('.tab').forEach(e=>e.hidden=e.id!=='t-'+t);
  $$('#tabs a').forEach(a=>a.hash.slice(1)===t?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  const ph=$('#tabs a[href="#telefon"]');if(ph)ph.hidden=!S.phone_url;
  $$('.seg').forEach(g=>g.id in ui&&g.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===ui[g.id])));
  $$('.mapsel').forEach(s=>{if(s===document.activeElement)return;s.innerHTML=S.maps.map(m=>`<option value="${m.code}">${esc(m.title)}</option>`).join('');s.value=curMap()?.code||''});
  TABS[t]();
  document.title=kc(S.kpi.today_proj)+' dnes · Fortnite výdělky'}

$$('.seg').forEach(g=>g.addEventListener('click',e=>{const v=e.target.dataset.v;if(v!=null){ui[g.id]=v;saveUi();render()}}));
$$('.mapsel').forEach(s=>s.addEventListener('change',e=>{ui.map=e.target.value;saveUi();s.blur();dispatchEvent(new Event('mapchange'));render()}));
$('#sync').onclick=async()=>{if(await post('/api/sync',{})){S.syncing=true;status();setTimeout(poll,1500)}};
addEventListener('hashchange',()=>{if(S)render();scrollTo(0,0)});
document.addEventListener('click',e=>{const l=e.target.closest('a[data-code]');if(l&&inApp){e.preventDefault();api('/api/open',{code:l.dataset.code}).catch(x=>toast(x.message))}});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>S&&render(),150)});

let timer;async function poll(){clearTimeout(timer);
  try{S=await api('/api/state');render()}catch(e){$('#status').textContent=S&&!(e instanceof TypeError)?'Chyba: '+e.message:'Aplikace neběží. Zavři okno a spusť ji znovu.';if(!(e instanceof TypeError))console.error(e)}
  timer=setTimeout(poll,S?.syncing?2000:60000)}
addEventListener('load',poll);
