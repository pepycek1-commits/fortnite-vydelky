/* Záložky Výdělky, Statistiky, Mapy, Konkurence, Kalkulačka a Skutečnost. */
const busy=el=>el.contains(document.activeElement)&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName); // nepřekreslovat pod rukama
const mapLink=m=>`<a class="out" data-code="${m.code}" href="https://fortnite.gg/island/${m.code}" target="_blank" rel="noopener" aria-label="Otevřít ${esc(m.title)} na fortnite.gg" title="Otevřít na fortnite.gg">↗</a>`;
const heatCol=p=>`color-mix(in oklab,#2370cd ${Math.round(p*100)}%,#1f2b3a)`;

/* --- Výdělky --- */
let month=null;
const dayKc=d=>d===S.today?S.kpi.today_proj:S.total[d]||0;
const monthName=m=>{const t=new Date(m+'-15T12:00Z').toLocaleDateString('cs-CZ',{month:'long',year:'numeric',timeZone:'UTC'});return t[0].toUpperCase()+t.slice(1)};
const months=()=>[...new Set(S.days.map(d=>d.slice(0,7)))];
function drawGoal(){
  const k=S.kpi,g=S.goal,i=$('#goalform input');if(i!==document.activeElement)i.value=g?nf(g):'';
  if(!g){$('#goal').innerHTML=`<p class="muted">Zadej částku a uvidíš, kolik ti k ní chybí a kolik potřebuješ denně. Zatím máš tento měsíc ${kc(k.mtd)} a do konce to vychází asi na ${kc(k.month_proj)}.</p>`;return}
  const p=Math.min(100,k.mtd/g*100),after=k.mtd-k.today_sofar+k.today_proj,need=k.remaining?Math.max(0,g-after)/k.remaining:0;
  $('#goal').innerHTML=`<div class="num" style="font-size:26px;font-weight:600">${kc(k.mtd)} <span class="muted" style="font-size:15px;font-weight:400">z ${kc(g)}</span></div>
    <div class="bar" role="img" aria-label="${nf(p)} % cíle"><i style="width:${p}%"></i></div>
    <p class="small muted">${k.mtd>=g?'Cíl je splněný.':after>=g?'Cíl by měl padnout ještě dnes.':!k.remaining?`Dnes je poslední den a chybí ${kc(g-after)}.`:
      `Od zítřka potřebuješ ${kc(need)} denně, zbývá ${plural(k.remaining,'den','dny','dní')}. Poslední 3 dny máš průměr ${kc(k.pace3)}, ${k.pace3>=need?'takže to stačí':'takže to zatím nestačí'}.`}</p>`}
function drawMonth(){
  const ms=months();if(!ms.includes(month))month=ms[ms.length-1];
  const days=S.days.filter(d=>d.startsWith(month)),max=Math.max(1,...days.map(dayKc)),n=new Date(+month.slice(0,4),+month.slice(5),0).getDate();
  const lead=(new Date(month+'-01T12:00Z').getUTCDay()+6)%7,i=ms.indexOf(month);
  $('#monthname').textContent=monthName(month);$('#mprev').disabled=!i;$('#mnext').disabled=i===ms.length-1;
  let h=['Po','Út','St','Čt','Pá','So','Ne'].map(x=>`<div class="h">${x}</div>`).join('')+'<div></div>'.repeat(lead);
  for(let x=1;x<=n;x++){const d=month+'-'+String(x).padStart(2,'0');
    h+=days.includes(d)?`<div class="d${d===S.today?' today':''}" data-tip="${d}" tabindex="0" style="background:${heatCol(dayKc(d)/max)}"><span>${x}</span><b>${nf(dayKc(d)/1e3,dayKc(d)<1e4?1:0)}</b></div>`:`<div class="d none"><span>${x}</span></div>`}
  $('#calendar').innerHTML=h;
  const real=S.maps.reduce((a,m)=>a+days.reduce((b,d)=>b+(d!==S.today&&cell(m,d)?.act||0),0),0);
  $('#calnote').textContent='Částky jsou v tisících Kč. '+(real?`Skutečných je za tento měsíc ${kc(real)}, zbytek je odhad.`:'Celý měsíc je jen odhad.');
  tips($('#calendar'),d=>`<div class="t">${wd(d)} ${dl(d)}${d===S.today?' (odhad celého dne)':''}</div>`+series().map(g=>row(col(g.slot),g.name,kcFull(val(g,d,'kc')))).join('')+`<div class="r" style="margin-top:4px">Celkem<b>${kcFull(dayKc(d))}</b></div>`);
  const tot=days.reduce((a,d)=>a+dayKc(d),0)||1,rows=S.maps.map(m=>({m,v:days.reduce((a,d)=>a+val({maps:[m]},d,'kc'),0)})).filter(r=>r.v>0).sort((a,b)=>b.v-a.v);
  hbars($('#split'),rows.map(({m,v})=>({name:m.title,value:v,color:col(m.own?3:m.slot),label:`${kc(v)} <span class="muted" style="font-weight:400">${nf(v/tot*100)} %</span>`})))}
function drawMonths(){
  const cur=S.today.slice(0,7);
  $('#monthtable').innerHTML='<table><thead><tr><th>Měsíc</th><th>Vyděláno</th><th>Průměr na den</th><th>Nejlepší den</th></tr></thead><tbody>'+months().reverse().map(m=>{
    const ds=S.days.filter(d=>d.startsWith(m)),done=ds.filter(d=>d!==S.today),t=m===cur?S.kpi.mtd:done.reduce((a,d)=>a+S.total[d],0),best=done.reduce((a,d)=>!a||S.total[d]>S.total[a]?d:a,null);
    return `<tr data-month="${m}"${m===month?' class="sel"':''}><td><button class="link">${monthName(m)}</button></td><td><b>${kc(t)}</b>${m===cur?`<br><span class="muted small">do konce asi ${kc(S.kpi.month_proj)}</span>`:''}</td><td>${done.length?kc(done.reduce((a,d)=>a+S.total[d],0)/done.length):'–'}</td><td>${best?`${dl(best)} <span class="muted">${kc(S.total[best])}</span>`:'–'}</td></tr>`}).join('')+'</tbody></table>';
  const top=doneDays().sort((a,b)=>S.total[b]-S.total[a]).slice(0,5);
  hbars($('#topdays'),top.map(d=>({name:`${wd(d)} ${dl(d)}`,value:S.total[d],color:'var(--s1)',label:kc(S.total[d])})))}
TABS.vydelky=()=>{drawGoal();drawMonth();drawMonths()};
const goMonth=n=>{const ms=months();month=ms[ms.indexOf(month)+n]||month;render()};
$('#mprev').onclick=()=>goMonth(-1);$('#mnext').onclick=()=>goMonth(1);
$('#monthtable').onclick=e=>{const r=e.target.closest('[data-month]');if(r){month=r.dataset.month;render()}};
$('#goalform').onsubmit=e=>{e.preventDefault();const a=amount(e.target.goal.value);if(Number.isNaN(a))return toast('Částce nerozumím. Zkus třeba 2 mil. nebo 850 tis.');e.target.goal.blur();submit(e.target,'/api/goal',{amount:a||null})};

/* --- Statistiky --- */
const per=(a,b,k=1)=>a!=null&&b?a/b*k:null, d1f=v=>nf(v,1), d2f=v=>nf(v,2), pc=v=>nf(v,1)+' %', n0=v=>short(v);
const STATS=[
  ['Hráči'],
  {id:'avg',n:'Průměr hráčů ve hře',g:c=>c.min/1440,f:n0},{id:'peak',n:'Nejvíc hráčů naráz',g:c=>c.peak,f:n0},{id:'players',n:'Unikátní hráči',g:c=>c.players,f:n0},{id:'plays',n:'Spuštění mapy',g:c=>c.plays,f:n0},
  ['Jak dlouho hrají'],
  {id:'h',n:'Odehraný čas celkem',g:c=>c.min/60,f:v=>short(v)+' h'},{id:'avg_min',n:'Minut na hráče',g:c=>c.avg_min,f:d1f},{id:'mpp',n:'Minut na jedno spuštění',g:c=>per(c.min,c.plays),f:d1f},{id:'ppp',n:'Spuštění na hráče',g:c=>per(c.plays,c.players),f:d2f},
  ['Jestli se vrací a líbí se jim to'],
  {id:'d1',n:'Návrat 2. den',g:c=>per(c.d1,1,100),f:pc},{id:'d7',n:'Návrat 7. den',g:c=>per(c.d7,1,100),f:pc},{id:'favorites',n:'Přidání do oblíbených',g:c=>c.favorites,f:n0},{id:'fav1k',n:'Oblíbené na 1 000 hráčů',g:c=>per(c.favorites,c.players,1e3),f:d1f},{id:'recs',n:'Doporučení',g:c=>c.recs,f:n0},{id:'rec1k',n:'Doporučení na 1 000 hráčů',g:c=>per(c.recs,c.players,1e3),f:d1f},
  ['Peníze (tvůj podíl)'],
  {id:'kc',n:'Výdělek',g:c=>c.kc,f:kc},{id:'kc1k',n:'Výdělek na 1 000 hráčů',g:c=>per(c.kc,c.players,1e3),f:kc}];
const stat=id=>STATS.find(s=>s.id===id);
function drawStats(){
  const M=curMap();if(!M)return;
  const get=(s,d)=>{const c=cell(M,d);return c?s.g(c)??null:null},w=last(7),y=w[w.length-1],cur=stat(ui.stat)||stat('avg');
  $('#stattable').innerHTML='<table><thead><tr><th>Statistika</th><th>Včera</th><th>Průměr 7 dní</th><th>Včera proti průměru</th><th>Nejvíc za den</th></tr></thead><tbody>'+STATS.map(s=>{
    if(Array.isArray(s))return `<tr class="grp"><td colspan="5">${s[0]}</td></tr>`;
    const v=get(s,y),xs=w.map(d=>get(s,d)).filter(x=>x!=null),a=xs.length?xs.reduce((p,q)=>p+q)/xs.length:null,best=doneDays().reduce((b,d)=>{const x=get(s,d);return x!=null&&(!b||x>b[1])?[d,x]:b},null);
    return `<tr data-stat="${s.id}"${s===cur?' class="sel"':''}><td><button class="link" aria-pressed="${s===cur}">${s.n}</button></td><td>${v==null?'–':s.f(v)}</td><td>${a==null?'–':s.f(a)}</td><td>${v!=null&&a?arrow((v/a-1)*100):'–'}</td><td>${best&&best[1]?`${s.f(best[1])} <span class="muted">${dl(best[0])}</span>`:'–'}</td></tr>`}).join('')+'</tbody></table>';
  const has=doneDays().filter(d=>get(cur,d)!=null&&(cell(M,d).min||get(cur,d))),from=has[0],days=from?doneDays().filter(d=>d>=from).slice(+ui.srange?-ui.srange:0):[];
  $('#statname').textContent=cur.n;
  const evs=S.events.filter(e=>!e.code||e.code===M.code);
  if(days.length){dayLines($('#statchart'),days,[{name:cur.n,color:'var(--s1)',get:d=>get(cur,d)}],cur.f,cur.f,evs)}
  else $('#statchart').innerHTML='<p class="empty">Pro tuhle mapu zatím nejsou žádná data.</p>';
  $('#statnote').textContent=(from&&!['h','avg','kc'].includes(cur.id)?`Epic tohle číslo dal zpětně jen od ${dl(from)}, další dny přibývají samy. `:'')+(evs.some(e=>days.includes(e.day))?'Čárkovaná čára je zapsaná změna.':'');
  drawHeat(M)}
function drawHeat(M){
  const el=$('#heat'),W=Math.max(300,el.clientWidth),L=28,T=4,cw=(W-L)/24,ch=22,H=T+ch*7+22,max=Math.max(1,...M.heat.flat().map(v=>v||0)),D=['Po','Út','St','Čt','Pá','So','Ne'];
  let s=D.map((d,i)=>`<text x="0" y="${T+ch*i+15}">${d}</text>`).join('')+[0,6,12,18,23].map(h=>`<text x="${L+cw*(h+.5)}" y="${H-4}" text-anchor="middle">${h}:00</text>`).join('');
  M.heat.forEach((r,i)=>r.forEach((v,h)=>{s+=`<rect data-tip="${i},${h}" x="${L+cw*h+1}" y="${T+ch*i+1}" width="${cw-2}" height="${ch-2}" rx="3" style="fill:${v==null?'var(--raise)':heatCol(v/max)}"/>`}));
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Průměr hráčů podle dne a hodiny">${s}</svg>`;
  tips(el,k=>{const[i,h]=k.split(',').map(Number),v=M.heat[i][h];return `<div class="t">${D[i]} ${h}:00 až ${(h+1)%24}:00</div>${v==null?'Zatím bez dat':'Průměrně '+nf(v)+' hráčů'}`})}
TABS.statistiky=drawStats;
$('#stattable').onclick=e=>{const r=e.target.closest('[data-stat]');if(r){ui.stat=r.dataset.stat;saveUi();render()}};

/* --- Mapy --- */
function drawMaps(){
  if(busy($('#maps')))return;
  const own=S.maps.filter(m=>m.own_rate).map(m=>m.title),y=last(1)[0];
  $('#ratenote').textContent=S.model.n?`Vlastní sazbu podle skutečných výdělků má ${own.join(', ')||'zatím žádná mapa'}. Ostatním počítám stejnou: ${nf(S.model.rate1000,1)} Kč za 1 000 odehraných minut při 100% podílu. Ve skutečnosti může být u každé mapy jiná.`:'';
  $('#maps').innerHTML=`<table><thead><tr><th>Mapa</th><th>Tvůj podíl</th><th>Hráči teď</th><th>Dnes odhad</th><th>Včera</th><th>7 dní</th><th>Proti týdnu předtím</th><th>Unikátní hráči včera</th><th>Návrat 2.&nbsp;den</th><th></th></tr></thead><tbody>`+
  S.maps.map(m=>{const a=sum(m,last(7)),b=sum(m,last(7,7)),c=cell(m,y)||{};
    return `<tr><td><div class="name"><i class="key" style="background:${col(m.own?3:m.slot)}"></i><button class="link" data-open="${m.code}" title="Ukázat statistiky">${esc(m.title)}</button>${mapLink(m)}</div></td>
    <td><input class="pct" inputmode="decimal" data-share="${m.code}" value="${String(m.share).replace('.',',')}" aria-label="Podíl z ${esc(m.title)} v procentech"> %</td>
    <td>${nf(m.ccu)}</td><td>${kc(cell(m,S.today).proj_kc)}</td><td>${kc(c.kc||0)}</td><td>${kc(a)}</td>
    <td>${b>500?arrow((a/b-1)*100):'–'}</td><td>${c.players!=null?nf(c.players):'–'}</td><td>${c.d1!=null?nf(c.d1*100)+' %':'–'}</td>
    <td><button class="icon" data-remove="${m.code}" title="Přestat sledovat" aria-label="Přestat sledovat ${esc(m.title)}">✕</button></td></tr>`}).join('')+'</tbody></table>'}
/* odehraný čas n dní po změně proti n dnům před ní; n = kolik celých dní už uběhlo, nejvýš 7 */
function effect(ev){
  const ms=ev.code?S.maps.filter(m=>m.code===ev.code):S.maps,done=doneDays(),after=done.filter(d=>d>ev.day).slice(0,7),n=after.length;
  if(!ms.length)return'<span class="muted">Mapu už nesleduješ</span>';if(!n)return'<span class="muted">Čeká na první celý den</span>';
  const before=done.filter(d=>d<ev.day).slice(-n),t=ds=>ms.reduce((a,m)=>a+sum(m,ds,'min'),0),b=t(before);
  if(before.length<n||!b)return'<span class="muted">Chybí data před změnou</span>';
  return `${arrow((t(after)/b-1)*100)} <span class="muted">${n===1?'den před a po':plural(n,'den','dny','dní')+' před a po'}</span>`}
function drawEvents(){
  const s=$('#evmap'),v=s.value,f=$('#evform');
  if(!busy(f)){s.innerHTML=S.maps.map(m=>`<option value="${m.code}">${esc(m.title)}</option>`).join('')+'<option value="">Všechny mapy</option>';if([...s.options].some(o=>o.value===v))s.value=v;f.day.max=S.today;f.day.min=S.days[0];if(!f.day.value)f.day.value=S.today}
  $('#events').innerHTML=S.events.length?'<table><thead><tr><th>Den</th><th style="text-align:left">Změna</th><th style="text-align:left">Mapa</th><th>Odehraný čas</th><th></th></tr></thead><tbody>'+S.events.map(e=>`<tr><td>${wd(e.day)} ${dl(e.day)}</td><td class="wrapcell">${esc(e.text)}</td><td class="wrapcell muted">${esc(e.code?S.maps.find(m=>m.code===e.code)?.title||e.code:'Všechny mapy')}</td><td>${effect(e)}</td><td><button class="icon" data-delev="${e.id}" title="Smazat" aria-label="Smazat změnu ${esc(e.text)}">✕</button></td></tr>`).join('')+'</tbody></table><p class="small muted" style="margin-top:12px">Srovnání nedokazuje, že za rozdíl může změna. Do 7 dnů ho zkresluje i víkend.</p>':'<p class="empty">Zatím tu nic není. Zapsané změny uvidíš i v grafech.</p>'}
TABS.mapy=()=>{drawMaps();drawEvents()};
$('#maps').addEventListener('click',e=>{const o=e.target.dataset.open,c=e.target.dataset.remove;
  if(o){ui.map=o;saveUi();location.hash='statistiky'}
  if(c&&confirm('Přestat mapu sledovat? Uložená historie zůstane, po znovupřidání se vrátí.'))post('/api/remove',{code:c})});
$('#add').onsubmit=async e=>{e.preventDefault();const f=e.target;document.activeElement.blur();if(await submit(f,'/api/add',{code:f.code.value,share:pctNum(f.share.value)})){f.reset();toast('Mapa přidaná. Epic k ní dal posledních 7 dní.')}};
$('#evform').onsubmit=async e=>{e.preventDefault();const f=e.target;document.activeElement.blur();if(await submit(f,'/api/event',{day:f.day.value,code:f.code.value||null,text:f.text.value}))f.text.value=''};
$('#events').onclick=e=>{const i=e.target.dataset.delev;if(i&&confirm('Smazat zapsanou změnu?'))post('/api/event/remove',{id:+i})};

/* --- Konkurence --- */
const RM={avg:stat('avg'),players:stat('players'),avg_min:stat('avg_min'),d1:stat('d1')};
function drawRivals(){
  const R=S.rivals,y=last(1)[0];$('#rivalcard').hidden=!R.length;
  $('#rivals').innerHTML=R.length?`<table><thead><tr><th>Mapa</th><th>Tvůrce</th><th>Hráči teď</th><th>Nejvíc za 24&nbsp;h</th><th>Průměr hráčů včera</th><th>Minut na&nbsp;hráče</th><th>Návrat 2.&nbsp;den</th><th>Celá mapa asi vydělá denně</th><th></th></tr></thead><tbody>`+R.map(m=>{const c=m.daily[y]||{};
    return `<tr><td><div class="name"><i class="key" style="background:${col(m.slot)}"></i><span style="overflow:hidden;text-overflow:ellipsis" title="${esc(m.title)}">${esc(m.title)}</span>${mapLink(m)}</div></td><td class="muted">${esc(m.creator||'–')}</td><td>${nf(m.ccu)}</td><td>${nf(m.peak24)}</td><td>${c.min?nf(c.min/1440):'–'}</td><td>${c.avg_min!=null?nf(c.avg_min,1):'–'}</td><td>${c.d1!=null?nf(c.d1*100)+' %':'–'}</td><td>${c.min?kc(c.kc):'–'}</td>
    <td><button class="icon" data-remove="${m.code}" title="Přestat hlídat" aria-label="Přestat hlídat ${esc(m.title)}">✕</button></td></tr>`}).join('')+'</tbody></table><p class="small muted" style="margin-top:12px">Výdělek je hrubý odhad se stejnou sazbou, jakou máš ty. Do tvých výdělků se tyhle mapy nepočítají.</p>'
    :'<p class="empty">Vlož kód mapy, kterou chceš hlídat. Uvidíš její hráče, retenci i hrubý odhad výdělku vedle svojí mapy. Vejde se 7 map.</p>';
  if(!R.length)return;
  const M=curMap(),s=RM[ui.rmetric]||RM.avg,lines=[...(M?[{name:M.title+' (moje)',color:'var(--ink)',get:d=>M.daily[d]?s.g(M.daily[d]):null}]:[]),...R.map(m=>({name:m.title,color:col(m.slot),get:d=>m.daily[d]?s.g(m.daily[d]):null}))];
  const from=R.map(m=>Object.keys(m.daily)[0]).filter(Boolean).sort()[0],days=doneDays().filter(d=>d>=from).slice(-30);
  $('#rlegend').innerHTML=lines.map(l=>lineKey(l.color,l.name)).join('');
  if(days.length)dayLines($('#rchart'),days,lines,s.f,s.f,[],260);else $('#rchart').innerHTML='<p class="empty">Zatím bez celého dne dat.</p>'}
TABS.konkurence=drawRivals;
$('#rivals').onclick=e=>{const c=e.target.dataset.remove;if(c)post('/api/remove',{code:c})};
$('#addrival').onsubmit=async e=>{e.preventDefault();const f=e.target;document.activeElement.blur();if(await submit(f,'/api/add',{code:f.code.value,rival:true}))f.reset()};

/* --- Kalkulačka --- */
function drawCalc(){
  const r=$('#crate'),keep=r.value,base=S.model.rate1000,own=S.maps.filter(m=>m.own_rate&&m.share>0);
  if(r!==document.activeElement){r.innerHTML=`<option value="${base}">Společná: ${nf(base,1)} Kč za 1 000 minut</option>`+own.map(m=>`<option value="${m.k/m.share*1e5}">${esc(m.title)}: ${nf(m.k/m.share*1e5,1)} Kč</option>`).join('');if([...r.options].some(o=>o.value===keep))r.value=keep}
  const num=s=>{const v=amount(s);return v==null||Number.isNaN(v)||v<0?null:v},p=num($('#cplayers').value),sh=num(pctNum($('#cshare').value)),perAvg=1440*(+r.value)/1000,ratio=S.peak_ratio;
  const bad='<p class="empty">Zadej počet hráčů a podíl od 0 do 100 %.</p>',okShare=sh!=null&&sh<=100;
  const avg=p==null?null:ui.ckind==='peak'?p*ratio:p,day=avg==null||!okShare?null:avg*perAvg*sh/100;
  const o=(l,v)=>`<div><p class="muted small">${l}</p><div class="num">${kc(v)}</div></div>`;
  $('#cout').innerHTML=day==null?bad:`<div class="out3">${o('Za den',day)}${o('Za měsíc (30 dní)',day*30)}${o('Za rok',day*365)}</div><p class="small muted" style="margin-top:12px">${ui.ckind==='peak'?`Průměr za den počítám jako ${nf(ratio*100)} % špičky, tak to za poslední 2 týdny vychází u tvých map. `:'Pozor, fortnite.gg ukazuje hlavně špičku. Průměr celého dne bývá asi '+nf(ratio*100)+' % z ní. '}Jednotlivý den se obvykle vejde mezi ${kc(day*S.model.lo)} a ${kc(day*S.model.hi)}.</p>`;
  const t=num($('#ctarget').value),need=t&&okShare&&sh?t/30/(perAvg*sh/100):null;
  $('#cneed').innerHTML=need==null?'<p class="empty">Zadej částku a nahoře podíl větší než 0.</p>':`<div class="out3" style="grid-template-columns:1fr 1fr"><div><p class="muted small">Průměr hráčů po celý den</p><div class="num">${nf(need)}</div></div><div><p class="muted small">To je denní špička asi</p><div class="num">${nf(need/ratio)}</div></div></div><p class="small muted" style="margin-top:12px">Při podílu ${nf(sh,2)} %. Teď máš ve svých mapách dohromady ${nf(S.kpi.now_ccu)} hráčů.</p>`;
  $('#cshares').innerHTML=avg==null?bad:'<table><thead><tr><th>Podíl</th><th>Za den</th><th>Za měsíc</th></tr></thead><tbody>'+[5,10,25,50,100].map(x=>`<tr><td>${x} %</td><td>${kc(avg*perAvg*x/100)}</td><td>${kc(avg*perAvg*x/100*30)}</td></tr>`).join('')+'</tbody></table>'}
TABS.kalkulacka=drawCalc;
$('#t-kalkulacka').addEventListener('input',()=>S&&drawCalc());

/* --- Skutečnost --- */
let calOff=0;
function drawAcc(){
  const M=curMap();if(!M)return;const o=S.model,ds=doneDays(),act=ds.filter(d=>cell(M,d)?.act!=null);
  $('#acclegend').innerHTML=act.length?lineKey('var(--s1)','Skutečnost')+lineKey('var(--s0)','Odhad'):'';
  if(act.length)dayLines($('#acc'),ds.filter(d=>d>=act[0]&&d<=act[act.length-1]),[{name:'Skutečnost',color:'var(--s1)',get:d=>cell(M,d)?.act},{name:'Odhad',color:'var(--s0)',quiet:1,get:d=>cell(M,d)?.est}],kcFull,short);
  else $('#acc').innerHTML='<p class="empty">U téhle mapy ještě nemáš žádnou skutečnou částku. Zadej aspoň 3 dny a mapa dostane vlastní sazbu.</p>';
  $('#accnote').textContent=(M.own_rate?'Tahle mapa má vlastní sazbu. ':'Tahle mapa si půjčuje společnou sazbu, od 3 zadaných dnů dostane vlastní. ')+(o.n?`Celkem je zadáno ${plural(o.n,'den','dny','dní')}${o.err!=null?` a jednotlivý den se od odhadu liší průměrně o ${nf(o.err*100)} %`:''}.`:'Bez aspoň jednoho zadaného dne nejde výdělek odhadnout.')}
function drawCal(){
  if(busy($('#cal')))return;
  const M=curMap();if(!M){$('#cal').innerHTML='';return}
  const done=doneDays(),end=done.length-calOff,ds=done.slice(Math.max(0,end-7),end).reverse();
  $('#newer').disabled=!calOff;$('#older').disabled=end-7<=0;
  $('#cal').innerHTML='<table><thead><tr><th>Den</th><th>Odhad</th><th>Skutečnost (Kč)</th><th>Rozdíl</th></tr></thead><tbody>'+ds.map(d=>{const c=cell(M,d)||{est:0},a=M.actual[d],p=a&&c.est?(a/c.est-1)*100:null;
    return `<tr><td>${wd(d)} ${dl(d)}</td><td>${kc(c.est)}</td><td><input class="amt" inputmode="decimal" data-day="${d}" data-code="${M.code}" value="${a!=null?nf(a):''}" placeholder="–" aria-label="Skutečný výdělek ${dl(d)}"></td><td class="muted">${p==null?'':(p>=0?'+':'−')+nf(Math.abs(p))+' %'}</td></tr>`}).join('')+'</tbody></table>'}
/* „15.12. 29 900“, „2026-12-15;29900“, „1.12.2026<tab>75,4K“ -> [den, částka]; rok bez udání = poslední takový den */
function parseLine(l){
  let m=l.match(/^\s*(\d{4})-(\d\d?)-(\d\d?)[\s;,:|]+(.+)$/),y,mo,d,rest;
  if(m)[,y,mo,d,rest]=m;
  else{m=l.match(/^\s*(\d\d?)\.\s*(\d\d?)\.?(?:\s*(20\d\d)(?=[\s;:|]+\S))?[\s;:|]+(.+)$/);if(!m)return null;[,d,mo,y,rest]=m}
  const iso=Y=>`${Y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  if(!y){y=+S.today.slice(0,4);if(iso(y)>S.today)y--}
  const day=iso(y),t=new Date(day+'T12:00Z'),a=amount(rest.replace(/[;|]/g,''));
  return isNaN(t)||t.toISOString().slice(0,10)!==day||a==null||Number.isNaN(a)||day>S.today?null:[day,a]}
function bulk(){const ls=$('#bulk').value.split('\n').filter(l=>l.trim()),r=ls.map(parseLine),ok=r.filter(Boolean),bad=ls.filter((l,i)=>!r[i]);
  $('#bulksave').disabled=!ok.length;$('#bulksave').textContent=ok.length?`Uložit ${plural(ok.length,'den','dny','dní')}`:'Uložit';
  $('#bulkinfo').textContent=(ok.length?`Rozpoznáno ${plural(ok.length,'den','dny','dní')}, celkem ${kc(ok.reduce((a,x)=>a+x[1],0))}. `:'')+(bad.length?`Nerozumím řádku: ${bad[0].trim().slice(0,40)}${bad.length>1?` a ${plural(bad.length-1,'dalšímu','dalším','dalším')}`:''}.`:'');return ok}
TABS.skutecnost=()=>{drawAcc();drawCal();bulk()};
$('#bulk').oninput=bulk;
$('#bulksave').onclick=async()=>{const rows=bulk();if(rows.length&&await post('/api/actual',{code:curMap().code,rows})){$('#bulk').value='';bulk();toast(`Uloženo: ${plural(rows.length,'den','dny','dní')}.`)}};
$('#older').onclick=()=>{calOff+=7;drawCal()};$('#newer').onclick=()=>{calOff=Math.max(0,calOff-7);drawCal()};
addEventListener('mapchange',()=>calOff=0);

/* --- Telefon (jen v počítači, a až když je telefonní verze zveřejněná) --- */
if($('#t-telefon'))TABS.telefon=()=>{const a=$('#phoneurl');a.href=S.phone_url||'';a.textContent=(S.phone_url||'').replace(/^https:\/\/|\/$/g,'')};

/* pole v tabulkách se ukládají hned po opuštění nebo Enteru */
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-share],[data-day]'))e.target.blur()});
document.addEventListener('change',async e=>{const t=e.target;
  if(t.dataset.share){if(!await post('/api/share',{code:t.dataset.share,share:pctNum(t.value)})){t.blur();drawMaps()}}
  if(t.dataset.day){const a=amount(t.value);if(Number.isNaN(a))return toast('Částce nerozumím. Zkus třeba 41 200 nebo 41,2K.');
    await post('/api/actual',{code:t.dataset.code,rows:[[t.dataset.day,a]]})}});
document.addEventListener('focusout',e=>{if(e.target.matches?.('[data-share],[data-day]'))setTimeout(()=>{if(S){if(tab()==='mapy')drawMaps();if(tab()==='skutecnost')drawCal()}},400)});
