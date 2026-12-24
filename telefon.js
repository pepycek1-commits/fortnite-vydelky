/* Ovládání jen pro telefon: spodní lišta, karty místo širokých tabulek, soubor z počítače, záloha a instalace. */
const PODVICE=['konkurence','kalkulacka','skutecnost'],naPlose=matchMedia('(display-mode:standalone)').matches||navigator.standalone===true,jeIphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
let instalace=null,rucne=false;
TABS.vice=()=>{
  $('#datainfo').textContent=`V telefonu ${plural(S.days.length,'den','dny','dní')} historie a ${plural(S.maps.length+S.rivals.length,'mapa','mapy','map')}. Data má jen tenhle telefon, nikam se neposílají.`};
function vzhled(){
  const st=$('#status');st.textContent=st.textContent.replace('Aktualizováno ','').replace('Stahuju nová data…','Stahuju…');
  document.body.classList.toggle('prazdno',!!S&&!S.maps.length&&!S.rivals.length&&!rucne);
  $('#tabs a[href="#vice"]').toggleAttribute('aria-current',['vice',...PODVICE].includes(tab()));
  $$('.instalace').forEach(e=>e.hidden=naPlose);$$('.nainstalovat').forEach(e=>e.hidden=!instalace);$$('.postup').forEach(e=>e.hidden=!!instalace)}
const puvodni=render;render=function(){puvodni();vzhled()};

/* maps, rivals a events: řádek = karta, popisek podle hlavičky */
for(const id of['maps','rivals','events'])new MutationObserver(()=>{const t=$(`#${id} table`);if(!t||t.classList.contains('karty'))return;t.classList.add('karty');
  const h=[...t.tHead.rows[0].cells].map(c=>c.textContent);for(const r of t.tBodies[0].rows)[...r.cells].forEach((c,i)=>c.dataset.l=h[i]||'')}).observe($('#'+id),{childList:true});

/* --- data --- */
$$('.nacist').forEach(b=>b.onclick=()=>$('#soubor').click());
$('#soubor').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let j;
  try{j=JSON.parse(await f.text())}catch{return toast('Tohle není soubor z aplikace Pepy Stats.')}
  if(await post('/api/import',j)){navigator.storage?.persist?.().catch(()=>{});location.hash='prehled';toast('Data jsou v telefonu.');poll()}};
async function ulozSoubor(name,type,text){
  const f=new File([text],name,{type});
  if(navigator.canShare?.({files:[f]}))try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
$('#zaloha').onclick=()=>ulozSoubor(`pepy-stats-zaloha-${S.today}.json`,'application/json',JSON.stringify(toFile(db)));
document.addEventListener('click',e=>{if(e.target.closest('a[download][href*="export.csv"]')){e.preventDefault();ulozSoubor(`pepy-stats-${S.today}.csv`,'text/csv',exportCsv(S))}});
$('#rucne').onclick=()=>{rucne=true;location.hash='mapy';render()};

/* --- instalace na plochu a běh bez internetu --- */
$$('.postup').forEach(e=>e.innerHTML=jeIphone?'<li>Otevři tuhle stránku v Safari.</li><li>Klepni na tlačítko Sdílet.</li><li>Vyber Přidat na plochu.</li><li>Dál používej jen ikonu na ploše, data se načítají až v ní.</li>':'<li>Otevři nabídku prohlížeče (tři tečky).</li><li>Vyber Přidat na plochu nebo Nainstalovat aplikaci.</li>');
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instalace=e;vzhled()});
addEventListener('appinstalled',()=>{instalace=null;$$('.instalace').forEach(e=>e.hidden=true)});
$$('.nainstalovat').forEach(b=>b.onclick=async()=>{const i=instalace;instalace=null;i.prompt();await i.userChoice;vzhled()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});addEventListener('online',()=>{errors=[];poll()});
/* Novou verzi hledej i po návratu do aplikace, která zůstala otevřená. Přepne se, až když se na ni nikdo nedívá. */
if('serviceWorker'in navigator){
  const sw=navigator.serviceWorker;let nova=false;const bezela=!!sw.controller;
  sw.register('sw.js').then(r=>document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)r.update().catch(()=>{});else if(nova&&!$('#bulk').value.trim())location.reload()})).catch(()=>{});
  sw.addEventListener('controllerchange',()=>nova=bezela)}
/* graf je nahoře, po výběru statistiky se k němu vrátit */
$('#stattable').addEventListener('click',e=>{if(e.target.closest('[data-stat]'))scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
