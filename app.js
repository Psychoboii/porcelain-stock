/* Porcelain stock — app logic (Supabase backend) */
{
const CFG=window.PORCELAIN_CONFIG||{};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(String(v??'').replace(/,/g,''));return isFinite(n)?n:0};
const f2=n=>(Math.round(n*100)/100).toLocaleString('en',{maximumFractionDigits:2});
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const when=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const COLORS=['#d9d4cc','#b9b3aa','#8e8a85','#e9e6df','#c7b299','#6e6a66','#a8b4b8','#efe9e0'];
const DOMAIN='porcelain.example.com';

let sb=null,me=null,isAdmin=false,isLead=false,myName='',teams=[],people=[];
const ROLE_NAME={admin:'Owner admin',lead:'Team admin',staff:'Staff'};
const teamName=id=>(teams.find(t=>t.id===id)||{}).name||'';
let prices={},linePrice={},papers={};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const dUTC=d=>d?new Date(d).toLocaleDateString('en-GB',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short',year:'numeric'}):'';
const dLoc=d=>d?new Date(d).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'';
const daysLeft=d=>Math.max(0,Math.ceil((new Date(d)-Date.now())/864e5));
const canManage=o=>o.user_id===me.id||isAdmin||(isLead&&o.team_id&&o.team_id===me.team_id);
function kindBadge(o){
  if(o.state==='expired')return `<span class="kb kx">⏰ Reservation expired: put back in stock automatically${o.done_at?' on '+esc(dLoc(o.done_at)):''}</span>`;
  if(o.state==='done'){const w={reserved:'Collected',pickup:'Collected',delivery:'Delivered'}[o.kind]||'Done';
    return `<span class="kb kd">✓ ${w}${o.done_at&&o.done_by?' · '+esc(dLoc(o.done_at))+' · by '+esc(o.done_by):''}</span>`}
  if(o.kind==='reserved')return `<span class="kb kr">🔒 Reserved until ${esc(dLoc(o.reserved_until))} · ${daysLeft(o.reserved_until)} day${daysLeft(o.reserved_until)===1?'':'s'} left</span>`;
  if(o.kind==='delivery')return `<span class="kb kv">🚚 Delivery ${o.deliver_at?esc(dUTC(o.deliver_at)):''}${o.deliver_to?' · to '+esc(o.deliver_to):''}${mapA(o)}</span>`;
  return `<span class="kb kp">🏬 Collect from storage house${o.deliver_at?' · '+esc(dUTC(o.deliver_at)):''}</span>`;
}
function mapLink(v){v=clean(v);if(!v)return '';const c=v.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);if(c)return `https://www.google.com/maps?q=${c[1]},${c[2]}`;
  const u=v.match(/https?:\/\/\S+/);if(!u)return null;try{const x=new URL(u[0]);return /^(www\.)?(google\.[a-z.]+|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl)$/i.test(x.hostname)?x.href:null}catch(e){return null}}
const mapA=o=>o.location?` · <a class="maplink" href="${esc(o.location)}" target="_blank" rel="noopener">📍 Open map</a>`:'';
function kindFields(cur){cur=cur||{};const k=cur.kind||'reserved',dt=cur.deliver_at?String(cur.deliver_at).slice(0,10):'';
  return `<fieldset class="okind"><legend>Order type</legend>
    <label class="ko"><input type="radio" name="kind" value="reserved"${k==='reserved'?' checked':''}><span><b>🔒 Reserved</b><small>Held for 2 weeks, then put back in stock automatically</small></span></label>
    <label class="ko"><input type="radio" name="kind" value="pickup"${k==='pickup'?' checked':''}><span><b>🏬 Collect from storage house</b><small>Customer picks it up</small></span></label>
    <label class="ko"><input type="radio" name="kind" value="delivery"${k==='delivery'?' checked':''}><span><b>🚚 Delivery</b><small>We deliver it: where and which day</small></span></label>
    <div class="kx2" data-for="pickup"><label>Pickup day (optional)<input type="date" name="pday" min="${today()}" value="${k==='pickup'?esc(dt):''}"></label></div>
    <div class="kx2" data-for="delivery"><label>Delivery address<input name="dto" placeholder="Street, area, city" value="${esc(cur.deliver_to||cur.address||'')}"></label><label>Delivery day<input type="date" name="dday" min="${today()}" value="${k==='delivery'?esc(dt):''}"></label>
      <label>Location on Google Maps (optional)<input name="dloc" inputmode="url" autocomplete="off" placeholder="Paste a Google Maps link" value="${esc(cur.location||'')}"></label>
      <div class="locrow"><button type="button" class="btn sm" data-gps>📍 Use my current location</button><small>In Google Maps: tap the place → Share → Copy link, then paste it here.</small></div><small class="err" data-gpse></small></div>
  </fieldset>`}
function wireKind(fm){
  fm.querySelector('[data-gps]').addEventListener('click',e=>{const b=e.currentTarget,er=fm.querySelector('[data-gpse]');er.textContent='';
    if(!navigator.geolocation){er.textContent='This phone cannot share its location here.';return}
    b.disabled=true;b.textContent='Finding location…';
    navigator.geolocation.getCurrentPosition(p=>{fm.dloc.value=`https://www.google.com/maps?q=${p.coords.latitude.toFixed(6)},${p.coords.longitude.toFixed(6)}`;b.disabled=false;b.textContent='📍 Location added'},
      err=>{b.disabled=false;b.textContent='📍 Use my current location';er.textContent=err.code===1?'Location permission was refused. Allow it in the browser settings, or paste a link instead.':'Could not get the location. Try again or paste a link.'},{enableHighAccuracy:true,timeout:15000})});
  const upd=()=>{const k=(fm.querySelector('[name=kind]:checked')||{}).value;fm.querySelectorAll('.kx2').forEach(d=>d.hidden=d.dataset.for!==k)};fm.addEventListener('change',e=>{if(e.target.name==='kind')upd()});upd()}
function readKind(fm){const k=(fm.querySelector('[name=kind]:checked')||{}).value||'reserved';
  if(k==='delivery'){const to=clean(fm.dto.value),d=fm.dday.value;if(!to||!d)return {err:'For a delivery, fill in the delivery address and the day.'};
    const loc=mapLink(fm.dloc.value);if(loc===null)return {err:'The location must be a Google Maps link or coordinates like 30.0444, 31.2357.'};return {kind:k,at:d,to,loc}}
  if(k==='pickup')return {kind:k,at:fm.pday.value||null,to:''};
  return {kind:'reserved',at:null,to:''}}
const showPrices=()=>isAdmin||isLead;
const money=x=>Number(x||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' EGP';
async function loadPrices(){if(!isAdmin)return;const {data}=await sb.from('prices').select('product_id,price_sqm');prices={};(data||[]).forEach(r=>prices[r.product_id]=num(r.price_sqm))}
let products=[],orders=[],movesH=[],logs=[],qtxt='',grp='',pics={};
let cart=[];try{cart=JSON.parse(lsGet('porcelain-cart')||'[]')}catch(e){cart=[]}

const sqmBox=p=>p.sqmBox>0?p.sqmBox:(num(p.len)*num(p.wid)/10000)*num(p.pcs);
const stock=p=>num(p.boxes);
const stockSqm=p=>sqmBox(p)*stock(p);
const nrm=v=>String(v??'').replace(/\s+/g,' ').trim();
const picEnt=p=>(pics.map||{})[(nrm(p.group)+'|'+nrm(p.name)).toLowerCase()];
const picOf=p=>{const e=picEnt(p);return e?e[0]:null};
const ownPic=p=>p.pic&&p.pic!=='none'?p.pic:'';
const bigSrc=p=>{if(ownPic(p))return ownPic(p);if(p.pic==='none')return'';const k=picOf(p);return k&&/^k\d+$/.test(k)?`l-${k}.jpg`:''};
const code=o=>{const c=String(o||'').toUpperCase();return /^\d+$/.test(c)?'#'+c:c};
const SPEC=[['body','Body'],['family','Type'],['finish','Finish'],['use','Use'],['rectified','Rectified'],['thickness','Thickness (mm)'],['appearance','Look'],['absorption','Water absorption group'],['slip','Slip resistance'],['boxKg','Carton weight (kg)'],['palletBoxes','Cartons per pallet'],['ean','Barcode (EAN)'],['source','Source'],['url','Maker page']];
const BODIES=['Colour body','Standard body','White body','Red body','Full body'];
const sp=p=>p.specs||{};
const specLine=p=>{const x=sp(p);return [x.body,x.finish,x.rectified==='Yes'?'Rectified':'',x.thickness?x.thickness+' mm':''].filter(Boolean).join(' · ')};
const fromDb=r=>({id:r.id,name:r.name,group:r.grp||'',code:r.code||'',loc:r.loc||'',len:num(r.len),wid:num(r.wid),pcs:num(r.pcs),sqmBox:num(r.sqm_box),boxes:num(r.boxes),min:num(r.min_boxes),color:r.color||'#d9d4cc',pic:r.pic||'',specs:r.specs&&typeof r.specs==='object'?r.specs:{}});
const toDb=p=>({id:p.id,name:p.name,grp:p.group||'',code:p.code||'',loc:p.loc||'',len:num(p.len),wid:num(p.wid),pcs:num(p.pcs),sqm_box:num(p.sqmBox),boxes:Math.max(0,Math.round(num(p.boxes))),min_boxes:Math.round(num(p.min)),color:p.color||'#d9d4cc',pic:p.pic||null,specs:p.specs&&Object.keys(p.specs).length?p.specs:null});
const pieces=it=>{const p=num(it.pcs);if(p>0)return Math.round(num(it.boxes)*p);const a=num(it.len)*num(it.wid)/1e4;return a>0?Math.round(num(it.sqm)/a):null};
const itemCalc=(it,p)=>{const per=sqmBox(p),v=num(it.q);const boxes=v>0?(it.unit==='boxes'?Math.ceil(v-1e-9):(per>0?Math.ceil(v/per-1e-9):0)):0;return{boxes,sqm:Math.round(boxes*per*1000)/1000,per}};
function note(t){const n=$('#note');n.textContent=t;n.style.display=t?'block':'none'}
const errMsg=e=>String(e&&(e.message||e.error_description||e.error)||e||'Something went wrong').replace(/^.*?ERROR:\s*/,'');

// ---------- start ----------
fetch('map.json').then(r=>r.ok?r.json():{}).then(m=>{pics=(m&&m.map)?m:{};render()}).catch(()=>{});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
if(!CFG.url||!CFG.anonKey||/PASTE/.test(CFG.url+CFG.anonKey)){
  $('#login').hidden=false;$('#lf').innerHTML='<h1>Almost there</h1><p>This copy of the app is not connected to its database yet. Put the Supabase address and key in config.js, then upload again.</p>';
}else{
  sb=window.supabase.createClient(CFG.url,CFG.anonKey,{auth:{persistSession:true,autoRefreshToken:true}});
  sb.auth.getSession().then(({data})=>data.session?boot(data.session):showLogin());
  sb.auth.onAuthStateChange((ev,session)=>{if(ev==='SIGNED_OUT')showLogin()});
}
function showLogin(){$('#login').hidden=false;setTimeout(()=>$('#lf [name=u]')?.focus(),50)}
$('#lf').addEventListener('submit',async e=>{e.preventDefault();if(!sb)return;
  const f=e.target,u=clean(f.u.value).toLowerCase(),btn=f.querySelector('.btn');
  const email=u.includes('@')?u:`${u}@${DOMAIN}`;btn.disabled=true;$('#le').textContent='';
  const {data,error}=await sb.auth.signInWithPassword({email,password:f.p.value});
  btn.disabled=false;if(error){$('#le').textContent=/invalid/i.test(error.message)?'Wrong username or password.':error.message;return}
  f.p.value='';boot(data.session)});
$('#logout').addEventListener('click',async()=>{await sb.auth.signOut();location.reload()});

async function boot(session){
  $('#login').hidden=true;
  const {data:prof}=await sb.from('profiles').select('*').eq('id',session.user.id).single();
  me={id:session.user.id,...(prof||{})};isAdmin=me.role==='admin';isLead=me.role==='lead';myName=me.full_name||me.username||'';
  document.body.classList.toggle('staff',!isAdmin);document.body.classList.toggle('plain',!isAdmin&&!isLead);
  await loadTeams();await loadPrices();
  const tn=teamName(me.team_id);
  $('#who').textContent=`${myName||session.user.email} · ${ROLE_NAME[me.role]||'Staff'}${tn?' · '+tn:''}`;
  $('#tabRep').textContent=isAdmin?'Reports':isLead?'Team report':'My stock outs';
  $('#repH').textContent=isAdmin?'Stock out report':isLead?`${tn||'Team'} report`:'My stock outs';
  $('#repP').textContent=isAdmin?'Everyone, every team. Who took what, how many m², and when.':isLead?(tn?`Only ${tn}. Who in your team took what, how many m², and when.`:'You are not in a team yet, so you only see your own stock-outs. Ask the owner to put you in a team.'):'Only what you took out yourself.';
  await loadProducts();
  sb.channel('stock').on('postgres_changes',{event:'*',schema:'public',table:'products'},p=>{
    if(p.eventType==='DELETE'){products=products.filter(x=>x.id!==p.old.id)}
    else{const r=fromDb(p.new),i=products.findIndex(x=>x.id===r.id);i<0?products.push(r):products[i]=r}
    render();
  }).subscribe();
  if(!isAdmin&&!isLead){loadReport()}
  if(isLead){
    await loadReport();
    sb.channel('orders').on('postgres_changes',{event:'INSERT',schema:'public',table:'orders'},async p=>{
      await loadReport();const o=orders.find(x=>x.id===p.new.id);if(o&&o.user_id!==me.id)toastOrder(o);
    }).subscribe();
    setupPush();
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){loadProducts();loadReport()}});
  }else if(isAdmin){
    await Promise.all([loadReport(),loadHistory()]);
    sb.channel('orders').on('postgres_changes',{event:'INSERT',schema:'public',table:'orders'},async p=>{
      await loadReport();await loadHistory();const o=orders.find(x=>x.id===p.new.id);if(o&&o.user_id!==me.id)toastOrder(o);
    }).subscribe();
    setupPush();loadTeam();
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){loadProducts();loadReport();loadHistory()}});
  }else{
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){loadProducts();loadReport()}});
  }
  showSec(fromHash(),true);
}
async function loadProducts(){
  const all=[];for(let from=0;;from+=1000){const {data,error}=await sb.from('products').select('*').range(from,from+999);if(error){note('Could not load stock: '+error.message);break}all.push(...data);if(data.length<1000)break}
  products=all.map(fromDb);note('');render();
}

// ---------- tile list ----------
function swatch(p){const k=picOf(p),e=picEnt(p);
  if(ownPic(p))return `<button class="ph" data-pic="${esc(p.id)}" aria-label="Show picture of ${esc(p.name)}" style="background-image:url('${esc(ownPic(p))}');background-size:cover;background-position:center"></button>`;
  if(!p.pic&&k&&/^k\d+$/.test(k)&&e){const i=+e[1]||0,c=pics.cols||20,r=pics.rows||16;
    return `<button class="ph" data-pic="${esc(p.id)}" aria-label="Show picture of ${esc(p.name)}" style="background-size:${c*56}px ${r*56}px;background-position:-${(i%c)*56}px -${Math.floor(i/c)*56}px"></button>`}
  const L=num(p.len)||60,W=num(p.wid)||60,m=Math.max(L,W),w=Math.round(40*W/m),h=Math.round(40*L/m);
  return `<span class="sw"><i style="width:${w}px;height:${h}px;background:${esc(p.color||'#d9d4cc')}"></i></span>`}
function render(){
  const all=products.filter(p=>stock(p)>0).sort((a,b)=>String(a.group).localeCompare(String(b.group))||String(a.name).localeCompare(String(b.name)));
  const groups=[...new Set(all.map(p=>p.group||''))].filter(Boolean);
  if(grp&&!groups.includes(grp))grp='';
  $('#chips').innerHTML=groups.length>1?['',...groups].map(g=>`<button class="chip${g===grp?' on':''}" data-g="${esc(g)}">${g?esc(g):'All sheets'}</button>`).join(''):'';
  const q=qtxt.toLowerCase();
  const fb=$('#fb').value;
  const bodies=[...new Set(products.map(p=>sp(p).body).filter(Boolean))].sort();$('#fb').hidden=!bodies.length;
  if(bodies.join('|')!==$('#fb').dataset.k){$('#fb').dataset.k=bodies.join('|');$('#fb').innerHTML='<option value="">All bodies</option>'+bodies.map(b=>`<option${b===fb?' selected':''}>${esc(b)}</option>`).join('')}
  const list=all.filter(p=>(!grp||p.group===grp)&&(!fb||sp(p).body===fb)&&(!q||[p.name,p.code,p.loc,p.group,`${p.len}x${p.wid}`,...Object.values(sp(p))].join(' ').toLowerCase().includes(q)));
  $('#scope').textContent=grp?'Showing '+grp:'All sheets';
  $('#rows').innerHTML=list.slice(0,600).map(p=>{const b=stock(p);return `<tr>
    <td class="first"><div class="tile">${swatch(p)}<div><button class="tname" data-info="${esc(p.id)}">${esc(p.name)}</button><small>${esc([grp?'':p.group,p.code,p.loc].filter(Boolean).join(' · '))}</small>${specLine(p)?`<small class="spl">${esc(specLine(p))}</small>`:''}${isAdmin&&prices[p.id]!=null?`<small class="prl">${money(prices[p.id])} / m²</small>`:''}</div></div></td>
    <td data-l="Size (cm)" style="white-space:nowrap">${p.len&&p.wid?esc(p.len)+' × '+esc(p.wid):'—'}</td>
    <td class="n" data-l="m² / box">${f2(sqmBox(p))}</td>
    <td class="n ${p.min&&b<=p.min?'low':''}" data-l="Cartons">${f2(b)}</td>
    <td class="n" data-l="m² in stock"><b>${f2(b*sqmBox(p))}</b></td>
    <td><div class="acts">${isAdmin?`<button class="btn bin" data-a="in" data-id="${esc(p.id)}">In</button>`:''}<button class="btn bout" data-a="cart" data-id="${esc(p.id)}">${cart.some(c=>c.pid===p.id)?'In order ✓':'Take out'}</button>${isAdmin?`<button class="btn" data-a="edit" data-id="${esc(p.id)}">Edit</button>`:''}</div></td></tr>`}).join('');
  $('#empty').style.display=list.length?'none':'block';
  $('#empty').textContent=all.length?'No tiles match your search.':(products.length?'Nothing in stock right now.':'Loading the stock…');
  const vw=all.filter(p=>!grp||p.group===grp);
  const zero=products.filter(p=>!(stock(p)>0)&&(!grp||p.group===grp)).length;
  $('#hid').textContent=zero?`${zero} tile${zero>1?'s':''} with 0 cartons hidden`:'';
  $('#sTypes').textContent=vw.length;
  $('#sBoxes').textContent=f2(vw.reduce((s,p)=>s+stock(p),0));
  $('#sSqm').textContent=f2(vw.reduce((s,p)=>s+stockSqm(p),0));
  renderCart();
}
$('#chips').addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b)return;grp=b.dataset.g;render()});
$('#q').addEventListener('input',e=>{qtxt=e.target.value;render()});
$('#fb').addEventListener('change',render);

// ---------- sections: Stock / Reports / History / Team ----------
const SECS=['stock','report','history','team'];
const fromHash=()=>{const h=location.hash.replace('#','');return SECS.includes(h)?h:'stock'};
function showSec(t,quiet){
  if(!SECS.includes(t)||(!isAdmin&&!['stock','report'].includes(t)))t='stock';
  document.querySelectorAll('[data-sec]').forEach(el=>el.hidden=el.dataset.sec!==t);
  document.querySelectorAll('#tabs [data-t]').forEach(b=>{b.classList.toggle('on',b.dataset.t===t);b.setAttribute('aria-current',b.dataset.t===t?'page':'false')});
  if(location.hash.replace('#','')!==(t==='stock'?'':t))window.history.replaceState(null,'',t==='stock'?location.pathname+location.search:'#'+t);
  if(!quiet)window.scrollTo(0,0);
  if(!quiet){if(t==='report')loadReport();else if(isAdmin&&t==='history')loadHistory();else if(isAdmin&&t==='team')loadTeam()}
}
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b)showSec(b.dataset.t)});
window.addEventListener('hashchange',()=>showSec(fromHash()));

// ---------- dialogs ----------
const ov=$('#ov'),dlg=$('#dlg');
const open=html=>{dlg.innerHTML=html;ov.classList.add('on');dlg.querySelector('input,select,button')?.focus()};
const close=()=>ov.classList.remove('on');
ov.addEventListener('click',e=>{if(e.target===ov||e.target.dataset.close!==undefined)close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});

$('#rows').addEventListener('click',e=>{const ph=e.target.closest('[data-pic]');
  const inf=e.target.closest('[data-info]');
  if(ph||inf){const p=products.find(x=>x.id===(ph||inf).dataset[ph?'pic':'info']);if(p)infoDialog(p);return}
  const b=e.target.closest('button[data-a]');if(!b)return;const p=products.find(x=>x.id===b.dataset.id);if(!p)return;
  if(b.dataset.a==='cart'){addToCart(p);render();return}
  if(b.dataset.a==='edit')editDialog(p);else if(b.dataset.a==='in')inDialog(p)});
$('#addBtn').addEventListener('click',()=>editDialog());
function infoDialog(p){const src=bigSrc(p),x=sp(p);
  const rows=SPEC.filter(([k])=>x[k]&&k!=='url').map(([k,l])=>`<tr><th>${esc(l)}</th><td>${esc(x[k])}</td></tr>`).join('');
  open(`<h2>${esc(p.name)}</h2>${src?`<img class="big-pic" src="${esc(src)}" alt="${esc(p.name)}">`:''}
   <p style="color:var(--mute);margin:10px 0 6px">${esc(p.group||'')} · ${p.len&&p.wid?esc(p.len)+' × '+esc(p.wid)+' cm · ':''}${f2(sqmBox(p))} m² per carton · ${f2(stock(p))} cartons · ${f2(stockSqm(p))} m² in stock</p>
   <h3 class="sph">Specifications</h3>${rows?`<table class="spt">${rows}</table>`:'<p style="color:var(--mute)">No specifications yet.'+(isAdmin?' Tap Edit to add them.':'')+'</p>'}
   ${x.url?`<p style="margin:8px 0 0;font-size:14px"><a href="${esc(x.url)}" target="_blank" rel="noopener">Maker's page for this tile ↗</a></p>`:''}
   <div class="row">${isAdmin?`<button class="btn" id="infEdit">Edit</button>`:''}<button class="btn pri" data-close>Close</button></div>`);
  $('#infEdit')?.addEventListener('click',()=>editDialog(p));
}

// shrink a photo to max 1000px JPEG so it loads fast on phones
async function shrinkPic(file){
  const img=await createImageBitmap(file);const k=Math.min(1,1000/Math.max(img.width,img.height));
  const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('no picture')),'image/jpeg',0.82));
}
// admin: undo log for tile changes
async function addLog(kind,label,before,created){
  await sb.from('log').insert({by_name:myName,kind,label,before:before.map(toDb),created});
}
function editDialog(p){
  if(!isAdmin)return;
  const n=!p;p=p||{id:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),group:grp,color:COLORS[products.length%COLORS.length],boxes:0};
  open(`<h2>${n?'Add tile':'Edit tile'}</h2><form class="f" id="ef">
   <label>Name<input name="name" required value="${esc(p.name)}" placeholder="e.g. Carrara white matt"></label>
   <label>Sheet / collection<input name="group" value="${esc(p.group)}"></label>
   <div class="two"><label>Code<input name="code" value="${esc(p.code)}"></label><label>Location<input name="loc" value="${esc(p.loc)}" placeholder="Shelf A3"></label></div>
   <div class="two"><label>Length (cm)<input name="len" inputmode="decimal" value="${esc(p.len||'')}"></label><label>Width (cm)<input name="wid" inputmode="decimal" value="${esc(p.wid||'')}"></label><label>Pieces / carton<input name="pcs" inputmode="decimal" value="${esc(p.pcs||'')}"></label></div>
   <div class="two"><label>m² per carton<input name="sqmBox" inputmode="decimal" value="${p.sqmBox>0?esc(p.sqmBox):''}" placeholder="auto"></label><label>Cartons in stock now<input name="boxes" inputmode="numeric" value="${n?0:esc(stock(p))}"></label><label>Warn below (cartons)<input name="min" inputmode="numeric" value="${esc(p.min||'')}"></label></div>
   <div class="picbox"><span>Picture</span><div class="picrow"><div class="picprev" id="pp"></div><div class="picbtns"><label class="btn">Take or choose photo<input type="file" id="pf" accept="image/*" hidden></label><button type="button" class="btn" id="prm">Remove picture</button></div></div><small id="pmsg"></small></div>
   <label>Price per m² (EGP), only you see it in the stock<input name="price" inputmode="decimal" value="${prices[p.id]!=null?esc(prices[p.id]):''}" placeholder="e.g. 650"></label>
   <details class="specbox"${Object.keys(sp(p)).length?'':' open'}><summary>Specifications</summary><div class="two">
    ${SPEC.map(([k,l])=>`<label>${esc(l)}<input name="sp_${k}" value="${esc(sp(p)[k]||'')}"${k==='body'?' list="bodyList"':k==='rectified'?' list="ynList"':''}></label>`).join('')}
    <datalist id="bodyList">${BODIES.map(b=>`<option value="${b}">`).join('')}</datalist><datalist id="ynList"><option value="Yes"><option value="No"></datalist></div></details>
   <label>Swatch colour (when there is no picture)<input name="color" type="color" value="${esc(p.color||'#d9d4cc')}"></label>
   <div class="calc" id="ec"></div><div class="err" id="ee"></div>
   <div class="row">${n?'':'<button type="button" class="btn bout" id="delB" style="margin-inline-end:auto">Delete</button>'}<button type="button" class="btn" data-close>Cancel</button><button class="btn pri">Save</button></div></form>`);
  const fm=$('#ef'),read=()=>{const o={...p};for(const k of['name','group','code','loc','color'])o[k]=clean(fm[k].value);for(const k of['len','wid','pcs','sqmBox','min'])o[k]=num(fm[k].value);o.boxes=Math.max(0,Math.round(num(fm.boxes.value)));const x={};SPEC.forEach(([k])=>{const v=clean(fm['sp_'+k].value);if(v)x[k]=v});o.specs=x;return o};
  const upd=()=>{const o=read();$('#ec').innerHTML=`<span class="big">${f2(sqmBox(o))} m² per carton</span>${f2(sqmBox(o)*o.boxes)} m² in stock`};
  fm.addEventListener('input',upd);upd();
  let newBlob=null,newUrl='',picVal=p.pic||'';
  const showPic=()=>{const src=newUrl||bigSrc({...p,pic:picVal});
    $('#pp').innerHTML=src?`<img src="${esc(src)}" alt="">`:'<span>No picture</span>';$('#prm').hidden=!src};
  showPic();
  $('#pf').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
    $('#pmsg').textContent='Preparing picture…';
    try{newBlob=await shrinkPic(f);if(newUrl)URL.revokeObjectURL(newUrl);newUrl=URL.createObjectURL(newBlob);$('#pmsg').textContent='New picture, saved when you tap Save.'}
    catch(err){$('#pmsg').textContent='Could not read that picture. Try a JPG or PNG.'}showPic()});
  $('#prm').addEventListener('click',()=>{newBlob=null;if(newUrl)URL.revokeObjectURL(newUrl);newUrl='';picVal='none';$('#pmsg').textContent='Picture will be removed when you tap Save.';showPic()});
  fm.addEventListener('submit',async e=>{e.preventDefault();const o=read();if(!o.name){$('#ee').textContent='Give the tile a name.';return}
    const was=products.find(x=>x.id===p.id),sv=fm.querySelector('.pri');
    if(newBlob){sv.disabled=true;sv.textContent='Uploading picture…';
      const path=`${o.id}/${Date.now()}.jpg`;
      const {error:ue}=await sb.storage.from('tile-pics').upload(path,newBlob,{contentType:'image/jpeg',cacheControl:'31536000'});
      sv.disabled=false;sv.textContent='Save';
      if(ue){$('#ee').textContent='Could not upload the picture: '+ue.message;return}
      o.pic=sb.storage.from('tile-pics').getPublicUrl(path).data.publicUrl}
    else o.pic=picVal||'';
    const {error}=await sb.from('products').upsert(toDb(o));if(error){$('#ee').textContent='Could not save: '+error.message;return}
    {const pv=clean(fm.price.value).replace(/,/g,'');if(pv===''){if(prices[o.id]!=null){await sb.from('prices').delete().eq('product_id',o.id);delete prices[o.id]}}
     else if(!isNaN(+pv)&&+pv>=0&&+pv!==prices[o.id]){const {error:pe}=await sb.from('prices').upsert({product_id:o.id,price_sqm:+pv,updated_at:new Date().toISOString()});if(pe){$('#ee').textContent='Tile saved, but the price was not: '+pe.message;return}prices[o.id]=+pv}}
    await addLog(n?'add':'edit',(n?'Added ':'Edited ')+o.name,was?[was]:[],n?[o.id]:[]);
    const i=products.findIndex(x=>x.id===o.id);i<0?products.push(o):products[i]=o;render();loadHistory();close()});
  $('#delB')?.addEventListener('click',async()=>{const b=$('#delB');if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to delete';return}
    const {error}=await sb.from('products').delete().eq('id',p.id);if(error){$('#ee').textContent=error.message;return}
    await addLog('delete','Deleted '+p.name,[p],[]);products=products.filter(x=>x.id!==p.id);render();loadHistory();close()});
}
function inDialog(p){
  open(`<h2>Stock in: ${esc(p.name)}</h2><form class="f" id="inf">
   <label>Cartons received<input name="q" inputmode="numeric" required autocomplete="off"></label>
   <label>Note (optional)<input name="note" placeholder="Supplier, invoice…"></label>
   <div class="calc" id="ic"></div><div class="err" id="ie"></div>
   <div class="row"><button type="button" class="btn" data-close>Cancel</button><button class="btn pri">Add to stock</button></div></form>`);
  const fm=$('#inf'),per=sqmBox(p);
  const upd=()=>{const n=Math.ceil(num(fm.q.value)-1e-9);$('#ic').innerHTML=`<small style="color:var(--mute)">Whole cartons only · 1 carton = ${f2(per)} m²</small><span class="big">${n>0?n:0} cartons = ${f2(Math.max(0,n)*per)} m²</span>After this: ${f2(stock(p)+Math.max(0,n))} cartons`};
  fm.addEventListener('input',upd);upd();
  fm.addEventListener('submit',async e=>{e.preventDefault();const n=Math.ceil(num(fm.q.value)-1e-9);if(!(n>0)){$('#ie').textContent='Enter cartons above zero.';return}
    const btn=fm.querySelector('.pri');btn.disabled=true;
    const {error}=await sb.rpc('stock_in',{p_pid:p.id,p_boxes:n,p_note:clean(fm.note.value),p_by:myName});
    btn.disabled=false;if(error){$('#ie').textContent=errMsg(error);return}
    await loadProducts();loadHistory();close()});
}

// ---------- order: several tiles taken out together ----------
const saveCart=()=>{lsSet('porcelain-cart',JSON.stringify(cart));renderCart()};
function addToCart(p){if(!cart.some(c=>c.pid===p.id))cart.push({pid:p.id,q:'',unit:'sqm'});saveCart();
  const b=$('#cartBar');b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}
function renderCart(){
  if(products.length)cart=cart.filter(c=>products.some(p=>p.id===c.pid));
  const bar=$('#cartBar');if(!cart.length){bar.hidden=true;document.body.classList.remove('hascart');return}
  bar.hidden=false;document.body.classList.add('hascart');
  let bx=0,sq=0;cart.forEach(c=>{const p=products.find(x=>x.id===c.pid);if(p){const r=itemCalc(c,p);bx+=r.boxes;sq+=r.sqm}});
  $('#cartT').textContent=`Order: ${cart.length} tile${cart.length>1?'s':''}`+(bx?` · ${bx} cartons · ${f2(sq)} m²`:'');
}
$('#cartGo').addEventListener('click',()=>orderDialog());
$('#cartClr').addEventListener('click',()=>{cart=[];saveCart();render()});
function orderDialog(){
  const savedName=lsGet('porcelain-name')||myName||'';
  const rowsHtml=()=>cart.map((c,i)=>{const p=products.find(x=>x.id===c.pid);if(!p)return'';const r=itemCalc(c,p),have=stock(p);
    return `<div class="oi"><div class="oih"><b>${esc(p.name)}</b><button type="button" class="x" data-rm="${i}" aria-label="Remove">×</button></div>
      <div class="oir"><input data-q="${i}" inputmode="decimal" placeholder="${c.unit==='sqm'?'m²':'cartons'}" value="${esc(c.q)}" aria-label="Amount">
      <select data-u="${i}" aria-label="Unit"><option value="sqm"${c.unit==='sqm'?' selected':''}>m²</option><option value="boxes"${c.unit==='boxes'?' selected':''}>cartons</option></select>
      <span class="oic" id="oc${i}"></span></div>
      <small style="color:var(--mute)">${f2(have)} cartons in stock</small></div>`}).join('');
  open(`<h2>Take out order</h2><form class="f" id="of">
    <div id="oItems">${rowsHtml()}</div>
    <p style="margin:0;font-size:14px;color:var(--mute)">Only whole cartons. m² is rounded up to full cartons. To add more tiles, close this and tap Take out on another tile.</p>
    <label>Your name<input name="by" required autocomplete="name" value="${esc(savedName)}"></label>
    <div class="two"><label>Customer name<input name="for" required autocomplete="off"></label><label>Customer phone<input name="ph" type="tel" inputmode="tel" required autocomplete="off" placeholder="01x xxxx xxxx"></label></div>
    ${kindFields()}
    <label>Note (optional)<input name="note" placeholder="Invoice number, car, driver…"></label>
    <label>Papers to print (optional)<input name="papers" type="file" multiple accept="application/pdf,image/jpeg,image/png"><small style="color:var(--mute)">PDF, JPG or PNG, up to 10 MB each. You can add more later in Reports.</small></label>
    <div class="calc" id="oTot"></div><div class="err" id="oe"></div>
    <div class="row"><button type="button" class="btn" data-close>Add more tiles</button><button class="btn pri">Take all out</button></div></form>`);
  const fm=$('#of');wireKind(fm);
  const tot=()=>{let bx=0,sq=0;cart.forEach((c,i)=>{const p=products.find(x=>x.id===c.pid);if(!p)return;const r=itemCalc(c,p);bx+=r.boxes;sq+=r.sqm;
      const el=$('#oc'+i);if(el)el.innerHTML=(r.boxes?`${r.boxes} ctn = ${f2(r.sqm)} m²`:`1 ctn = ${f2(r.per)} m²`)+(r.boxes>stock(p)?' <b class="low">too many</b>':'')});
    $('#oTot').innerHTML=`<span class="big">${bx} cartons = ${f2(sq)} m²</span>${cart.length} tile${cart.length>1?'s':''} in this order`;saveCart()};
  fm.addEventListener('input',e=>{const q=e.target.dataset.q;if(q!==undefined&&cart[q]){cart[q].q=e.target.value;tot()}});
  fm.addEventListener('change',e=>{const u=e.target.dataset.u;if(u!==undefined&&cart[u]){cart[u].unit=e.target.value;e.target.previousElementSibling.placeholder=cart[u].unit==='sqm'?'m²':'cartons';tot()}});
  fm.addEventListener('click',e=>{const rm=e.target.closest('[data-rm]');if(!rm)return;cart.splice(+rm.dataset.rm,1);saveCart();render();if(!cart.length){close();return}$('#oItems').innerHTML=rowsHtml();tot()});
  tot();
  fm.addEventListener('submit',async e=>{e.preventDefault();
    const by=clean(fm.by.value),fr=clean(fm.for.value),nt=clean(fm.note.value),ph=clean(fm.ph.value);
    if(!by||!fr||!ph){$('#oe').textContent='Fill in your name, the customer name and phone.';return}
    if(ph.replace(/\D/g,'').length<7){$('#oe').textContent='Check the phone number.';return}
    const kd=readKind(fm);if(kd.err){$('#oe').textContent=kd.err;return}
    const items=[],need={};
    for(const c of cart){const p=products.find(x=>x.id===c.pid);if(!p)continue;const r=itemCalc(c,p);
      if(!(r.boxes>0)){$('#oe').textContent='Enter an amount for '+p.name+'.';return}
      if(c.unit==='sqm'&&!(r.per>0)){$('#oe').textContent=p.name+' has no m² per carton set.';return}
      need[p.id]=(need[p.id]||0)+r.boxes;if(need[p.id]>stock(p)){$('#oe').textContent='Not enough stock of '+p.name+'.';return}
      items.push({pid:p.id,boxes:r.boxes})}
    if(!items.length)return;
    const pf=[...fm.papers.files],pbad=paperProblem(pf);if(pbad){$('#oe').textContent=pbad;return}
    const btn=fm.querySelector('.pri');btn.disabled=true;btn.textContent='Saving…';
    const {data,error}=await sb.rpc('take_out',{p_taken_by:by,p_customer:fr,p_phone:ph,p_address:kd.kind==='delivery'?kd.to:'',p_note:nt,p_items:items});
    if(error){btn.disabled=false;btn.textContent='Take all out';$('#oe').textContent=errMsg(error);loadProducts();return}
    lsSet('porcelain-name',by);cart=[];saveCart();
    const {error:ke}=await sb.rpc('set_order',{p_order:data.id,p_kind:kd.kind,p_at:kd.at,p_to:kd.to,p_loc:kd.loc||''});
    sb.functions.invoke('notify',{body:{order_id:data.id}}).catch(()=>{});
    if(pf.length)btn.textContent='Uploading papers…';
    const perr=pf.length?await uploadPapers(data.id,pf):[];
    await loadProducts();
    const {data:o}=await sb.from('orders').select('*,order_items(*)').eq('id',data.id).single();
    const its=(o&&o.order_items)||[],sq=its.reduce((s,w)=>s+num(w.sqm),0),bx=its.reduce((s,w)=>s+num(w.boxes),0);
    open(`<h2>Saved</h2><p>Order ${esc(code(data.code))}: ${its.length} tile${its.length>1?'s':''} · ${bx} cartons = ${f2(sq)} m² taken out for ${esc(fr)}.</p>${o?`<p>${kindBadge(o)}</p>`:''}${ke?`<p class="err">The order is saved, but its type could not be set: ${esc(errMsg(ke))}. Set it in Reports.</p>`:''}${perr.length?`<p class="err">The order is saved, but ${perr.length} paper${perr.length>1?'s were':' was'} not uploaded: ${esc(perr.join('; '))}. Add ${perr.length>1?'them':'it'} again in Reports.</p>`:''}${pf.length>perr.length?`<div class="pap" id="papNow"></div>`:''}<div class="row"><button class="btn" id="slipNow">Print slip</button><button class="btn pri" data-close>Done</button></div>`);
    $('#slipNow').addEventListener('click',()=>o&&printSlip(o));
    if($('#papNow')){const {data:fl}=await sb.from('order_files').select('*').eq('order_id',data.id);papers[data.id]=fl||[];$('#papNow').innerHTML=papersHtml(data.id,false);$('#papNow').addEventListener('click',paperClick)}
    loadReport();if(isAdmin)loadHistory();
  });
}

// ---------- stock out report (admins) ----------
async function loadReport(){
  if(!me)return;
  const per=$('#rp').value;let q=sb.from('orders').select('*,order_items(*)').order('created_at',{ascending:false}).limit(1000);
  if(per==='today'){const d=new Date();d.setHours(0,0,0,0);q=q.gte('created_at',d.toISOString())}
  else if(per!=='all')q=q.gte('created_at',new Date(Date.now()-num(per)*864e5).toISOString());
  const {data,error}=await q;if(error){note('Could not load the report: '+error.message);return}
  orders=data||[];linePrice={};
  if(showPrices()&&orders.length){const ids=orders.map(o=>o.id);
    for(let i=0;i<ids.length;i+=150){const {data:lp}=await sb.from('order_prices').select('item_id,price_sqm,amount').in('order_id',ids.slice(i,i+150));(lp||[]).forEach(r=>linePrice[r.item_id]={p:num(r.price_sqm),a:num(r.amount)})}}
  papers={};
  if(orders.length){const ids=orders.map(o=>o.id);
    for(let i=0;i<ids.length;i+=150){const {data:pp}=await sb.from('order_files').select('*').in('order_id',ids.slice(i,i+150));(pp||[]).forEach(f=>(papers[f.order_id]=papers[f.order_id]||[]).push(f))}}
  renderReport();
}
// one row per tile line, newest first, undone lines left out
const teamOk=o=>{const t=isAdmin?$('#rpt').value:'';return !t||(t==='none'?!o.team_id:o.team_id===t)};
function reportRows(){
  const who=$('#rpp').value,rows=[];
  orders.forEach(o=>{if(!teamOk(o)||!stOk(o))return;if(who&&clean(o.taken_by).toLowerCase()!==who)return;
    (o.order_items||[]).forEach(i=>{if(!i.undone)rows.push({...i,o,lp:linePrice[i.id],t:o.created_at,team:o.team_id,order:o.id,ocode:o.code,by:o.taken_by,for:o.customer,phone:o.phone,addr:o.address,note:o.note,uid:o.user_id})})});
  return rows;
}
const stOk=o=>{const f=$('#rps').value;if(!f)return true;if(f==='reserved')return o.kind==='reserved'&&o.state==='open';if(f==='delivery')return o.kind==='delivery'&&o.state==='open';if(f==='pickup')return o.kind==='pickup'&&o.state==='open';return o.state===f};
function orderGroups(){const who=$('#rpp').value;
  return orders.filter(o=>teamOk(o)&&stOk(o)&&(!who||clean(o.taken_by).toLowerCase()===who)).map(o=>({...o,items:(o.order_items||[]).filter(i=>o.state==='expired'||!i.undone)})).filter(o=>o.items.length)}
function renderReport(){
  if(!me)return;
  if(isAdmin){const ct=$('#rpt').value;$('#rpt').innerHTML='<option value="">All teams</option>'+teams.map(t=>`<option value="${esc(t.id)}"${t.id===ct?' selected':''}>${esc(t.name)}</option>`).join('')+`<option value="none"${ct==='none'?' selected':''}>No team</option>`;$('#rpt').hidden=!teams.length}
  const names=[...new Set(orders.filter(teamOk).map(o=>clean(o.taken_by).toLowerCase()).filter(Boolean))].sort(),cur=$('#rpp').value;
  $('#rpp').hidden=!isAdmin&&!isLead;
  $('#rpp').innerHTML='<option value="">Everyone</option>'+names.map(n=>`<option value="${esc(n)}"${n===cur?' selected':''}>${esc(n)}</option>`).join('');
  const rows=reportRows(),sq=rows.reduce((s,w)=>s+num(w.sqm),0),bx=rows.reduce((s,w)=>s+num(w.boxes),0),gs=orderGroups();
  const SP=showPrices(),val=rows.reduce((s,w)=>s+(w.lp?w.lp.a:0),0),nop=rows.filter(w=>!w.lp).length;
  const vis=orders.filter(o=>teamOk(o)),nRes=vis.filter(o=>o.kind==='reserved'&&o.state==='open').length,nDel=vis.filter(o=>o.kind==='delivery'&&o.state==='open').length,soon=vis.filter(o=>o.kind==='reserved'&&o.state==='open'&&daysLeft(o.reserved_until)<=2).length;
  $('#rpSum').innerHTML=`<div class="stat"><span>m² taken out</span><b>${f2(sq)}</b></div><div class="stat"><span>Cartons</span><b>${f2(bx)}</b></div><div class="stat"><span>Orders</span><b>${gs.length}</b></div><div class="stat"><span>Reserved now</span><b>${nRes}</b>${soon?`<small class="low">${soon} end within 2 days</small>`:''}</div><div class="stat"><span>Deliveries waiting</span><b>${nDel}</b></div>${SP?`<div class="stat val"><span>Total value</span><b>${money(val)}</b>${nop?`<small>${nop} line${nop>1?'s':''} without a price</small>`:''}</div>`:''}`;
  const byP={};rows.forEach(w=>{const k=clean(w.by)||'No name';byP[k]=byP[k]||{s:0,a:0};byP[k].s+=num(w.sqm);byP[k].a+=w.lp?w.lp.a:0});
  const mx=Math.max(1,...Object.values(byP).map(v=>v.s));
  let teamHtml='';
  if(isAdmin&&!$('#rpt').value&&teams.length){const byT={};rows.forEach(w=>{const k=w.team?teamName(w.team)||'Team':'No team';byT[k]=byT[k]||{s:0,a:0};byT[k].s+=num(w.sqm);byT[k].a+=w.lp?w.lp.a:0});
    teamHtml='<div class="tsum"><b>By team</b>'+Object.entries(byT).sort((a,b)=>b[1].a-a[1].a).map(([n,v])=>`<div><span>${esc(n)}</span><span>${f2(v.s)} m²</span><b>${money(v.a)}</b></div>`).join('')+'</div>'}
  $('#rpPeople').innerHTML=teamHtml+Object.entries(byP).sort((a,b)=>b[1].s-a[1].s).map(([n,v])=>`<div class="pp"><span>${esc(n)}</span><i><s style="width:${Math.max(2,v.s/mx*100)}%"></s></i><b>${f2(v.s)} m²${SP?`<small class="pv">${money(v.a)}</small>`:''}</b></div>`).join('');
  $('#moves').innerHTML=gs.length?gs.slice(0,300).map((o,gix)=>{const s=o.items.reduce((a,w)=>a+num(w.sqm),0),b=o.items.reduce((a,w)=>a+num(w.boxes),0),ov=o.items.reduce((a,w)=>a+(linePrice[w.id]?linePrice[w.id].a:0),0);
    return `<div class="ord"><div class="ordh"><div><b>${esc(o.taken_by)||'No name'}</b> → ${esc(o.customer)||'—'}${o.phone||o.address?`<br><small class="cust">${o.phone?'☎ '+esc(o.phone):''}${o.phone&&o.address?' · ':''}${esc(o.address||'')}</small>`:''}<br><small>${esc(when(o.created_at))} · order ${esc(code(o.code))}${isAdmin&&o.team_id&&teamName(o.team_id)?' · '+esc(teamName(o.team_id)):''}${o.note?' · '+esc(o.note):''}</small></div>
      <div class="ordt"><b>${b} ctn · ${f2(s)} m²</b>${SP&&o.state!=='expired'?`<b class="ov">${money(ov)}</b>`:''}<button class="btn sm" data-slip="${gix}">Print</button></div></div>
      <div class="kline">${kindBadge(o)}${o.state==='open'&&canManage(o)?`<span class="kact"><button class="btn sm" data-kch="${gix}">Change</button>${isAdmin?`<button class="btn sm pri" data-kdone="${gix}">${o.kind==='delivery'?'Mark delivered':'Mark collected'}</button>`:''}</span>`:''}${o.state==='open'&&!isAdmin?'<small class="ko">Waiting for the owner to confirm</small>':''}</div>
      <div class="pap">${papersHtml(o.id,true)}</div>
      ${o.items.map(w=>{const pc=pieces(w),lp=linePrice[w.id];return `<div class="ordi${w.undone?' gone':''}"><span>${esc(w.tile)}</span><span class="q">${f2(num(w.boxes))} ctn${pc!=null?` · ${pc} tiles`:''} · <b>${f2(num(w.sqm))} m²</b>${SP?(lp?`<br><small>${money(lp.p)}/m² = <b>${money(lp.a)}</b></small>`:'<br><small class="low">no price</small>'):''}</span></div>`}).join('')}</div>`}).join(''):'<p style="color:var(--mute);padding:12px 16px">No stock taken out in this period.</p>';
  window.__groups=gs;
  // catch-up box: orders by others since you last looked
  const seen=+(lsGet('porcelain-seen')||0),fresh=(isAdmin||isLead)?orders.filter(o=>+new Date(o.created_at)>seen&&o.user_id!==me.id):[];
  if(fresh.length&&seen){$('#alert').hidden=false;const l=fresh[0];
    $('#alT').textContent=`${fresh.length} new order${fresh.length>1?'s':''}. Latest: ${l.taken_by} for ${l.customer}, ${when(l.created_at)}.`;document.title=`(${fresh.length}) Porcelain stock`}
  else{$('#alert').hidden=true;document.title='Porcelain stock';if(!seen)lsSet('porcelain-seen',String(Date.now()))}
}
$('#rp').addEventListener('change',loadReport);$('#rpt').addEventListener('change',()=>{$('#rpp').value='';renderReport()});$('#rpp').addEventListener('change',renderReport);
$('#moves').addEventListener('click',async e=>{
  const kc=e.target.closest('[data-kch]'),kdn=e.target.closest('[data-kdone]');
  if(kc){const o=(window.__groups||[])[+kc.dataset.kch];if(!o)return;
    open(`<h2>Order ${esc(code(o.code))}</h2><p style="margin:0 0 8px">${esc(o.customer)} · taken by ${esc(o.taken_by)}</p><form class="f" id="kf">${kindFields(o)}<div class="err" id="ke"></div><div class="row"><button type="button" class="btn" data-close>Cancel</button><button class="btn pri">Save</button></div></form>`);
    const f=$('#kf');wireKind(f);
    f.addEventListener('submit',async ev=>{ev.preventDefault();const kd=readKind(f);if(kd.err){$('#ke').textContent=kd.err;return}
      const {error}=await sb.rpc('set_order',{p_order:o.id,p_kind:kd.kind,p_at:kd.at,p_to:kd.to,p_loc:kd.loc||''});if(error){$('#ke').textContent=errMsg(error);return}close();loadReport()});return}
  if(kdn){const o=(window.__groups||[])[+kdn.dataset.kdone];if(!o)return;
    if(!kdn.dataset.sure){kdn.dataset.sure=1;kdn.dataset.t=kdn.textContent;kdn.textContent='Tap again to confirm';setTimeout(()=>{if(kdn.isConnected){delete kdn.dataset.sure;kdn.textContent=kdn.dataset.t}},4000);return}
    kdn.disabled=true;const {error}=await sb.rpc('finish_order',{p_order:o.id});if(error){kdn.disabled=false;kdn.textContent=errMsg(error);return}loadReport();return}
  if(e.target.closest('[data-pap],[data-papx],[data-papadd]')){paperClick(e);return}
  const b=e.target.closest('[data-slip]');if(!b)return;const o=(window.__groups||[])[+b.dataset.slip];if(o)printSlip({...o,order_items:o.items})});
$('#rps').addEventListener('change',renderReport);
$('#alOk').addEventListener('click',()=>{lsSet('porcelain-seen',String(Date.now()));renderReport()});
$('#alGo').addEventListener('click',()=>{lsSet('porcelain-seen',String(Date.now()));$('#rp').value='today';loadReport();showSec('report')});
$('#rpCopy').addEventListener('click',async()=>{const rows=reportRows();
  const SP=showPrices();const t=[['When','Order','Sheet','Tile','m2','Cartons','Tiles',...(SP?['Price per m2','Amount']:[]),'Taken by','Customer','Phone','Address','Note'],...rows.map(w=>[new Date(w.t).toLocaleString('en-GB'),code(w.ocode),w.grp,w.tile,f2(num(w.sqm)),w.boxes,pieces(w)??'',...(SP?[w.lp?w.lp.p:'',w.lp?w.lp.a:'']:[]),w.by,w.for,w.phone||'',w.addr||'',w.note||''])].map(r=>r.join('\t')).join('\n');
  const b=$('#rpCopy');try{await navigator.clipboard.writeText(t);b.textContent='Copied, paste into Excel'}catch(e){b.textContent='Copy not allowed here'}setTimeout(()=>b.textContent='Copy report',2500)});
$('#rpPrint').hidden=false;
$('#rpPrint').addEventListener('click',()=>{
  const rows=reportRows(),perTxt=$('#rp').selectedOptions[0].textContent,whoTxt=$('#rpp').selectedOptions[0].textContent;
  const sq=rows.reduce((s,w)=>s+num(w.sqm),0),bx=rows.reduce((s,w)=>s+num(w.boxes),0);
  const SP=showPrices(),val=rows.reduce((s,w)=>s+(w.lp?w.lp.a:0),0);
  const byP={};rows.forEach(w=>{const k=clean(w.by)||'No name';byP[k]=byP[k]||{s:0,b:0,a:0,n:new Set()};byP[k].s+=num(w.sqm);byP[k].b+=num(w.boxes);byP[k].a+=w.lp?w.lp.a:0;byP[k].n.add(w.order)});
  const ttl=isAdmin?('Stock out report'+($('#rpt').value?' — '+$('#rpt').selectedOptions[0].textContent:'')):$('#repH').textContent;
  printHtml(ttl,`<h1>${esc(ttl)}</h1><p class="sub">${esc(perTxt)} · ${esc(whoTxt)} · printed ${esc(new Date().toLocaleString('en-GB'))}</p>
<div class="sum"><div>m² taken out<b>${f2(sq)}</b></div><div>Cartons<b>${f2(bx)}</b></div><div>Orders<b>${new Set(rows.map(r=>r.order)).size}</b></div>${SP?`<div>Total value<b>${money(val)}</b></div>`:''}</div>
<h2>By person</h2><table><thead><tr><th>Taken by</th><th class="n">Orders</th><th class="n">Cartons</th><th class="n">m²</th>${SP?'<th class="n">Value</th>':''}</tr></thead><tbody>
${Object.entries(byP).sort((a,b)=>b[1].s-a[1].s).map(([n,v])=>`<tr><td>${esc(n)}</td><td class="n">${v.n.size}</td><td class="n">${f2(v.b)}</td><td class="n">${f2(v.s)}</td>${SP?`<td class="n">${money(v.a)}</td>`:''}</tr>`).join('')}</tbody></table>
<h2>Every stock out</h2><table><thead><tr><th>When</th><th>Order</th><th>Tile</th><th class="n">Cartons</th><th class="n">Tiles</th><th class="n">m²</th>${SP?'<th class="n">Price/m²</th><th class="n">Amount</th>':''}<th>Taken by</th><th>Customer</th></tr></thead><tbody>
${rows.map(w=>`<tr><td style="white-space:nowrap">${esc(new Date(w.t).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}))}</td><td>${esc(code(w.ocode))}</td><td>${esc(w.tile)}<br><small>${esc(w.grp)}</small></td><td class="n">${f2(num(w.boxes))}</td><td class="n">${pieces(w)??'—'}</td><td class="n">${f2(num(w.sqm))}</td>${SP?`<td class="n">${w.lp?money(w.lp.p):'—'}</td><td class="n">${w.lp?money(w.lp.a):'—'}</td>`:''}<td>${esc(w.by)}</td><td>${esc(w.for)}${w.phone?'<br>'+esc(w.phone):''}${w.addr?'<br>'+esc(w.addr):''}${w.o?'<br><small>'+kindBadge(w.o).replace(/<[^>]+>/g,'')+'</small>':''}</td></tr>`).join('')||'<tr><td colspan="10">No stock taken out in this period.</td></tr>'}
</tbody>${SP?`<tfoot><tr><td colspan="5">Total</td><td class="n">${f2(sq)}</td><td></td><td class="n">${money(val)}</td><td colspan="2"></td></tr></tfoot>`:''}</table>`)});

// ---------- papers (PDF / JPG / PNG attached to an order) ----------
const PAPER_TYPES={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'};
function paperType(f){if(PAPER_TYPES[f.type])return f.type;const e=(f.name.split('.').pop()||'').toLowerCase();return e==='pdf'?'application/pdf':(e==='jpg'||e==='jpeg')?'image/jpeg':e==='png'?'image/png':''}
function paperProblem(fs){for(const f of fs){if(!paperType(f))return f.name+' is not a PDF, JPG or PNG.';if(f.size>10485760)return f.name+' is bigger than 10 MB.';if(!f.size)return f.name+' is empty.'}return ''}
async function uploadPapers(orderId,fs){const errs=[];
  for(const f of fs){const mt=paperType(f),path=orderId+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+PAPER_TYPES[mt];
    const {error:ue}=await sb.storage.from('papers').upload(path,f,{contentType:mt,upsert:false});
    if(ue){errs.push(f.name+' ('+errMsg(ue)+')');continue}
    const {error:ie}=await sb.from('order_files').insert({order_id:orderId,path,name:clean(f.name).slice(0,120)||'paper',mime:mt,size:f.size});
    if(ie){sb.storage.from('papers').remove([path]);errs.push(f.name+' ('+errMsg(ie)+')')}}
  return errs}
const kb=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
function papersHtml(orderId,canAdd){const fs=papers[orderId]||[],o=orders.find(x=>x.id===orderId);
  return fs.map(f=>`<span class="papi"><span>${f.mime==='application/pdf'?'📄':'🖼️'} ${esc(f.name)} <small>${kb(num(f.size))}${f.by_name?' · '+esc(f.by_name):''}</small></span><button class="btn sm" data-pap="${esc(f.id)}" data-po="${esc(orderId)}">${f.mime==='application/pdf'?'Open & print':'Print'}</button>${isAdmin||f.user_id===me.id?`<button class="btn sm" data-papx="${esc(f.id)}" data-po="${esc(orderId)}" aria-label="Remove paper">×</button>`:''}</span>`).join('')
    +(canAdd&&o&&canManage(o)?`<button class="btn sm" data-papadd="${esc(orderId)}">📎 Add paper</button>`:'')}
function refreshPapers(orderId){document.querySelectorAll('.pap').forEach(el=>{if(el.querySelector(`[data-po="${CSS.escape(orderId)}"],[data-papadd="${CSS.escape(orderId)}"]`)||el.id==='papNow')el.innerHTML=papersHtml(orderId,el.id!=='papNow')})}
async function paperClick(e){
  const pb=e.target.closest('[data-pap]'),px=e.target.closest('[data-papx]'),pa=e.target.closest('[data-papadd]');
  if(pa){const oid=pa.dataset.papadd,inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.accept='application/pdf,image/jpeg,image/png';
    inp.onchange=async()=>{const fs=[...inp.files];if(!fs.length)return;const bad=paperProblem(fs);if(bad){note(bad);return}
      pa.disabled=true;pa.textContent='Uploading…';const errs=await uploadPapers(oid,fs);
      const {data:fl}=await sb.from('order_files').select('*').eq('order_id',oid);papers[oid]=fl||[];refreshPapers(oid);
      if(errs.length)note('Not uploaded: '+errs.join('; '))};
    inp.click();return}
  if(px){const f=(papers[px.dataset.po]||[]).find(x=>x.id===px.dataset.papx);if(!f)return;
    if(!px.dataset.sure){px.dataset.sure=1;px.textContent='Remove?';setTimeout(()=>{if(px.isConnected){delete px.dataset.sure;px.textContent='×'}},4000);return}
    px.disabled=true;const {error}=await sb.from('order_files').delete().eq('id',f.id);if(error){note('Could not remove: '+errMsg(error));px.disabled=false;return}
    sb.storage.from('papers').remove([f.path]);papers[px.dataset.po]=(papers[px.dataset.po]||[]).filter(x=>x.id!==f.id);refreshPapers(px.dataset.po);return}
  if(pb){const f=(papers[pb.dataset.po]||[]).find(x=>x.id===pb.dataset.pap);if(!f)return;
    if(f.mime==='application/pdf'){const w=window.open('','_blank');
      const {data,error}=await sb.storage.from('papers').createSignedUrl(f.path,600);
      if(error||!data){if(w)w.close();note('Could not open the paper: '+errMsg(error||{message:'no link'}));return}
      if(w)w.location=data.signedUrl;else location.href=data.signedUrl;return}
    const w=window.open('','_blank');if(w)w.document.write('<p style="font:16px Arial;padding:20px">Loading the paper…</p>');
    const t=pb.textContent;pb.disabled=true;pb.textContent='Loading…';
    const {data:bl,error}=await sb.storage.from('papers').download(f.path);pb.disabled=false;pb.textContent=t;
    if(error||!bl){if(w)w.close();note('Could not open the paper: '+errMsg(error||{message:'empty'}));return}
    const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(bl)});
    printHtml(f.name,`<img src="${url}" alt="" style="display:block;max-width:100%;max-height:100vh;margin:0 auto">`,w)}
}

// ---------- printing ----------
const printCss=`body{font:13px/1.45 Arial,Helvetica,sans-serif;color:#111;margin:24px}h1{font-size:22px;margin:0 0 2px}.sub{margin:0 0 14px;color:#444}h2{font-size:15px;margin:18px 0 6px}
.meta{display:grid;grid-template-columns:auto 1fr;gap:3px 14px;margin:12px 0 16px}.meta b{color:#555;font-weight:normal}
.sum{display:flex;gap:12px;margin:0 0 16px}.sum div{border:1px solid #bbb;border-radius:6px;padding:8px 12px}.sum b{display:block;font-size:18px}
table{width:100%;border-collapse:collapse;margin:0 0 18px}th,td{border:1px solid #bbb;padding:6px 8px;text-align:start;vertical-align:top}th{background:#eee}td.n,th.n{text-align:right;white-space:nowrap}tfoot td{font-weight:bold}small{color:#666}
.sig{display:flex;gap:40px;margin-top:40px}.sig div{flex:1;border-top:1px solid #333;padding-top:6px}.pbtn{margin:0 0 14px;padding:8px 14px;font-size:14px}
@media print{.pbtn{display:none}body{margin:10mm}tr{break-inside:avoid}}`;
function printHtml(title,body,pre){
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${printCss}</style></head><body><button class="pbtn" onclick="window.print()">Print</button><button class="pbtn" onclick="window.close()">Close</button>${body}<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300))<\/script></body></html>`;
  const w=pre||window.open('','_blank');
  if(w){w.document.open();w.document.write(html);w.document.close();return}
  const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0';document.body.appendChild(f);
  f.srcdoc=html.replace(/<script>.*?<\/script>/,'');f.onload=()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){}setTimeout(()=>f.remove(),60000)};
}
function printSlip(o){
  const ws=o.order_items||[],bx=ws.reduce((s,w)=>s+num(w.boxes),0),sq=ws.reduce((s,w)=>s+num(w.sqm),0),pc=ws.map(pieces),pcT=pc.every(x=>x!=null)?pc.reduce((a,b)=>a+b,0):null;
  printHtml('Stock out slip '+code(o.code),`<h1>Stock out slip</h1><div class="sub">Order ${esc(code(o.code))}</div>
  <div class="meta"><b>Date</b><span>${esc(new Date(o.created_at).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}))}</span><b>Taken by</b><span>${esc(o.taken_by)}</span><b>Customer</b><span>${esc(o.customer)}</span>${o.phone?`<b>Phone</b><span>${esc(o.phone)}</span>`:''}${o.address?`<b>Address</b><span>${esc(o.address)}</span>`:''}${o.note?`<b>Note</b><span>${esc(o.note)}</span>`:''}<b>Order type</b><span>${o.kind==='reserved'?'Reserved until '+esc(dLoc(o.reserved_until)):o.kind==='delivery'?'Delivery '+esc(dUTC(o.deliver_at))+(o.deliver_to?' to '+esc(o.deliver_to):'')+(o.location?'<br>Map: '+esc(o.location):''):'Collect from storage house'+(o.deliver_at?' · '+esc(dUTC(o.deliver_at)):'')}${o.state==='done'?' (done)':o.state==='expired'?' (expired, back in stock)':''}</span></div>
  <table><thead><tr><th>#</th><th>Tile</th><th>Size (cm)</th><th class="n">Cartons</th><th class="n">Tiles (pieces)</th><th class="n">m²</th></tr></thead><tbody>
  ${ws.map((w,i)=>`<tr><td>${i+1}</td><td>${esc(w.tile)}<br><small>${esc(w.grp)}</small></td><td>${num(w.len)&&num(w.wid)?esc(num(w.len))+' × '+esc(num(w.wid)):''}</td><td class="n">${f2(num(w.boxes))}</td><td class="n">${pc[i]==null?'—':pc[i]}</td><td class="n">${f2(num(w.sqm))}</td></tr>`).join('')}
  </tbody><tfoot><tr><td colspan="3">Total</td><td class="n">${f2(bx)}</td><td class="n">${pcT==null?'—':pcT}</td><td class="n">${f2(sq)}</td></tr></tfoot></table>
  <div class="sig"><div>Received by</div><div>Store keeper</div></div>`);
}

// ---------- history + undo (admins) ----------
async function loadHistory(){
  if(!isAdmin)return;
  const [m,l]=await Promise.all([sb.from('moves').select('*').order('created_at',{ascending:false}).limit(150),sb.from('log').select('id,created_at,by_name,kind,label,undone').order('created_at',{ascending:false}).limit(80)]);
  movesH=m.data||[];logs=l.data||[];renderHistory();
}
function renderHistory(){
  const items=[...movesH.map(m=>({t:+new Date(m.created_at),k:'m',id:m.id,undone:m.undone,tag:m.type==='in'?'IN':'OUT',
      label:`${m.type==='in'?'Added':'Took out'} ${m.boxes} carton${m.boxes===1?'':'s'} (${f2(num(m.sqm))} m²) of ${m.tile}`,by:m.by_name})),
    ...logs.map(e=>({t:+new Date(e.created_at),k:'l',id:e.id,undone:e.undone,tag:{add:'NEW',edit:'EDIT',delete:'DEL',import:'IMPORT'}[e.kind]||'EDIT',label:e.label,by:e.by_name}))]
    .sort((a,b)=>b.t-a.t).slice(0,120);
  $('#hist').innerHTML=items.length?items.map(i=>`<div class="mv${i.undone?' und':''}"><span class="tag">${esc(i.tag)}</span><span>${esc(i.label)}${i.undone?' <em>(undone)</em>':''}</span>
    <span class="q">${i.k==='m'?(i.undone?`<button class="btn sm" data-redo="${esc(i.id)}">Restore</button>`:`<button class="btn sm" data-undo-m="${esc(i.id)}">Undo</button>`):(i.undone?'':`<button class="btn sm" data-undo-l="${esc(i.id)}">Undo</button>`)}</span>
    <small>${esc(when(i.t))}${i.by?' · by '+esc(i.by):''}</small></div>`).join(''):'<p style="color:var(--mute)">Nothing yet.</p>';
}
$('#hist').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||!isAdmin)return;
  if(!b.dataset.sure){b.dataset.sure=1;const t=b.textContent;b.textContent='Tap again';setTimeout(()=>{if(b.isConnected&&!b.disabled){delete b.dataset.sure;b.textContent=t}},4000);return}
  b.disabled=true;b.textContent='Working…';
  const r=b.dataset.undoL?await sb.rpc('undo_log',{p_id:b.dataset.undoL}):await sb.rpc('undo_move',{p_move:b.dataset.undoM||b.dataset.redo,p_undo:!!b.dataset.undoM});
  if(r.error){b.disabled=false;b.textContent=errMsg(r.error);return}
  await Promise.all([loadProducts(),loadHistory(),loadReport()]);
});

// ---------- team (admins) ----------
async function team(body){const {data,error}=await sb.functions.invoke('team',{body});if(error){let m=error.message;try{m=(await error.context.json()).error||m}catch(x){}throw new Error(m)}if(data&&data.error)throw new Error(data.error);return data}
async function loadTeams(){const {data}=await sb.from('teams').select('*').order('name');teams=data||[]}
async function loadTeam(){
  if(!isAdmin)return;
  await loadTeams();
  const {data,error}=await sb.from('profiles').select('id,username,full_name,role,team_id,created_at').order('created_at');
  if(error){$('#team').innerHTML=`<p style="color:var(--mute);padding:12px 16px">People list unavailable: ${esc(error.message)}</p>`;return}
  people=data||[];
  $('#teams').innerHTML=teams.length?teams.map(t=>{const m=people.filter(p=>p.team_id===t.id),ld=m.filter(p=>p.role==='lead');
    return `<div class="trow"><div><b>${esc(t.name)}</b><br><small style="color:var(--mute)">${m.length} ${m.length===1?'person':'people'} · team admin: ${ld.length?ld.map(p=>esc(p.full_name||p.username)).join(', '):'<span class="low">none yet</span>'}</small></div>
      <div class="acts"><button class="btn sm" data-tn="${esc(t.id)}">Rename</button><button class="btn sm bout" data-tx="${esc(t.id)}">Delete</button></div></div>`}).join('')
    :'<p style="color:var(--mute);padding:12px 16px">No teams yet. Tap <b>+ New team</b> to make one, then put people in it below.</p>';
  const topt=cur=>`<option value="">No team</option>`+teams.map(t=>`<option value="${esc(t.id)}"${t.id===cur?' selected':''}>${esc(t.name)}</option>`).join('');
  $('#team').innerHTML=people.map(p=>{const you=p.id===me.id;
    return `<div class="prow2" data-pid="${esc(p.id)}"><div><b>${esc(p.full_name||p.username)}</b><span class="rb ${esc(p.role)}">${ROLE_NAME[p.role]||p.role}</span>${p.team_id?`<span class="tm">${esc(teamName(p.team_id))}</span>`:''}<br><small style="color:var(--mute)">Username: ${esc(p.username)}${you?' · you':''}${p.role==='lead'&&!p.team_id?' · <span class="low">pick a team so they can see it</span>':''}</small></div>
      <div class="ctl"><select class="sel" data-role aria-label="Role">${['admin','lead','staff'].map(r=>`<option value="${r}"${r===p.role?' selected':''}>${ROLE_NAME[r]}</option>`).join('')}</select>
      <select class="sel" data-team aria-label="Team">${topt(p.team_id)}</select>
      ${you?'':`<button class="btn sm" data-tp="${esc(p.id)}">New password</button><button class="btn sm bout" data-td="${esc(p.id)}">Remove</button>`}</div></div>`}).join('');
}
async function setPerson(id,patch,sel){
  sel.disabled=true;const {error}=await sb.from('profiles').update(patch).eq('id',id);sel.disabled=false;
  if(error){alertMsg('Could not change that: '+errMsg(error));}
  await loadTeam();if(id===me.id&&patch.role&&patch.role!=='admin')location.reload();
}
function alertMsg(t){open(`<h2>Not changed</h2><p>${esc(t)}</p><div class="row"><button class="btn pri" data-close>OK</button></div>`)}
$('#team').addEventListener('change',e=>{const row=e.target.closest('[data-pid]');if(!row)return;const id=row.dataset.pid;
  if(e.target.matches('[data-role]'))setPerson(id,{role:e.target.value},e.target);
  if(e.target.matches('[data-team]'))setPerson(id,{team_id:e.target.value||null},e.target)});
function teamDialog(t){
  open(`<h2>${t?'Rename team':'New team'}</h2><form class="f" id="tf"><label>Team name<input name="n" required value="${esc(t?t.name:'')}" placeholder="e.g. Showroom, Warehouse, Sales team 1"></label><div class="err" id="te"></div><div class="row"><button type="button" class="btn" data-close>Cancel</button><button class="btn pri">Save</button></div></form>`);
  $('#tf').addEventListener('submit',async e=>{e.preventDefault();const n=clean(e.target.n.value);if(!n)return;
    const {error}=t?await sb.from('teams').update({name:n}).eq('id',t.id):await sb.from('teams').insert({name:n});
    if(error){$('#te').textContent=/duplicate|unique/i.test(error.message)?'There is already a team with that name.':error.message;return}
    close();loadTeam()});
}
$('#addTeam').addEventListener('click',()=>teamDialog());
$('#teams').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.tn){teamDialog(teams.find(t=>t.id===b.dataset.tn));return}
  if(b.dataset.tx){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Delete'}},4000);return}
    b.disabled=true;const {error}=await sb.from('teams').delete().eq('id',b.dataset.tx);if(error){b.disabled=false;b.textContent=error.message;return}loadTeam()}});

$('#addPerson').addEventListener('click',()=>{
  open(`<h2>Add person</h2><form class="f" id="pf">
    <label>Name<input name="full_name" required placeholder="e.g. Karim Hassan"></label>
    <div class="two"><label>Username (for logging in)<input name="username" required autocapitalize="none" placeholder="karim"></label><label>Password<input name="password" required minlength="6" autocomplete="new-password"></label></div>
    <label>Role<select name="role"><option value="staff">Staff — takes stock out, sees only their own</option><option value="lead">Team admin — sees only their team's stock-outs</option><option value="admin">Owner admin — controls everything</option></select></label>
    <label>Team<select name="team"><option value="">No team</option>${teams.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></label>
    <div class="err" id="pe"></div><div class="row"><button type="button" class="btn" data-close>Cancel</button><button class="btn pri">Add</button></div></form>`);
  $('#pf').addEventListener('submit',async e=>{e.preventDefault();const f=e.target,btn=f.querySelector('.pri');
    if(f.role.value==='lead'&&!f.team.value){$('#pe').textContent='Pick the team this team admin looks after.';return}
    btn.disabled=true;const un=clean(f.username.value).toLowerCase();
    try{const r=await team({action:'create',full_name:clean(f.full_name.value),username:un,password:f.password.value,role:f.role.value==='admin'?'admin':'staff'});
      let id=r&&(r.id||(r.user&&r.user.id));
      if(!id){const {data}=await sb.from('profiles').select('id').eq('username',un).maybeSingle();id=data&&data.id}
      if(id){const {error}=await sb.from('profiles').update({role:f.role.value,team_id:f.team.value||null}).eq('id',id);if(error)throw error}
      open(`<h2>Added</h2><p>Give them these to log in:</p><div class="calc">Username: <b>${esc(un)}</b><br>Password: <b>${esc(f.password.value)}</b><br>Role: <b>${ROLE_NAME[f.role.value]}</b>${f.team.value?`<br>Team: <b>${esc(teamName(f.team.value))}</b>`:''}</div><div class="row"><button class="btn pri" data-close>Done</button></div>`);loadTeam()}
    catch(err){btn.disabled=false;$('#pe').textContent=errMsg(err)}});
});
$('#team').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  try{
    if(b.dataset.tp){open(`<h2>New password</h2><form class="f" id="npf"><label>New password<input name="p" required minlength="6" autocomplete="new-password"></label><div class="err" id="npe"></div><div class="row"><button type="button" class="btn" data-close>Cancel</button><button class="btn pri">Save</button></div></form>`);
      $('#npf').addEventListener('submit',async ev=>{ev.preventDefault();try{await team({action:'password',id:b.dataset.tp,password:ev.target.p.value});close()}catch(err){$('#npe').textContent=err.message}});return}
    if(!b.dataset.td)return;
    if(!b.dataset.sure){b.dataset.sure=1;b.dataset.t=b.textContent;b.textContent='Tap again';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent=b.dataset.t}},4000);return}
    b.disabled=true;await team({action:'delete',id:b.dataset.td});loadTeam();
  }catch(err){b.disabled=false;b.textContent=err.message}
});

// ---------- phone notifications (admins) ----------
const b64u=s=>{const p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(r,c=>c.charCodeAt(0))};
async function setupPush(){
  const row=$('#notifRow'),txt=$('#notifT'),btn=$('#notifB');row.hidden=false;btn.hidden=true;
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){
    txt.textContent=ios&&!standalone?'For notifications on iPhone: tap Share → Add to Home Screen, then open the app from its icon.':'This browser cannot show notifications. Use Chrome on Android, Safari on iPhone (from the home screen) or Chrome/Edge on a computer.';return}
  if(!CFG.vapidPublic){txt.textContent='Notifications are not set up yet (missing key in config.js).';return}
  const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
  if(Notification.permission==='denied'){txt.textContent='Notifications are blocked for this site. Allow them in your browser or phone settings.';return}
  if(sub&&Notification.permission==='granted'){try{await saveSub(sub)}catch(e){txt.textContent='Could not save this device for notifications: '+errMsg(e);return}txt.textContent='Notifications are on for this device.';btn.textContent='Send a test';btn.hidden=false;
    btn.onclick=async()=>{btn.disabled=true;btn.textContent='Sending…';const r=await sb.functions.invoke('notify',{body:{test:true}});btn.disabled=false;const n=r.data&&r.data.sent;
      if(r.error||!n){let m=r.error?r.error.message:'no device received it';try{m=(await r.error.context.json()).error||m}catch(x){}txt.textContent='Test failed: '+m}
      else txt.textContent=`Test sent to ${n} device${n>1?'s':''}. Close the app to see it arrive.`;btn.textContent='Send a test'};return}
  txt.textContent='Get a notification on this device every time stock goes out, even when the app is closed.';btn.textContent='Turn on notifications';btn.hidden=false;
  btn.onclick=async()=>{btn.disabled=true;try{const perm=await Notification.requestPermission();
      if(perm!=='granted'){txt.textContent='Notifications were not allowed.';btn.disabled=false;return}
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(CFG.vapidPublic)});await saveSub(sub);btn.disabled=false;setupPush()}
    catch(e){btn.disabled=false;txt.textContent='Could not turn on notifications: '+errMsg(e)}};
}
async function saveSub(sub){const j=sub.toJSON();const {error}=await sb.from('push_subs').upsert({endpoint:j.endpoint,user_id:me.id,p256dh:j.keys.p256dh,auth:j.keys.auth});if(error)throw error}

// in-app pop-up when the app is open
// sound + vibration when the app is open
function alertBuzz(){
  try{navigator.vibrate&&navigator.vibrate([400,150,400,150,400])}catch(e){}
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ac=window.__ac=window.__ac||new C();if(ac.state==='suspended')ac.resume();
    [0,0.22,0.44].forEach((t,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=i===2?1175:880;
      g.gain.setValueAtTime(0.0001,ac.currentTime+t);g.gain.exponentialRampToValueAtTime(0.35,ac.currentTime+t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,ac.currentTime+t+0.18);
      o.connect(g).connect(ac.destination);o.start(ac.currentTime+t);o.stop(ac.currentTime+t+0.2)})}catch(e){}
}
document.addEventListener('pointerdown',()=>{try{const C=window.AudioContext||window.webkitAudioContext;if(C&&!window.__ac)window.__ac=new C()}catch(e){}},{once:true});
function toastOrder(o){alertBuzz();
  const its=o.order_items||[],bx=its.reduce((s,w)=>s+num(w.boxes),0),sq=its.reduce((s,w)=>s+num(w.sqm),0);
  const msg=`${o.taken_by} took out ${bx} carton${bx===1?'':'s'} (${f2(sq)} m²) of ${its.length===1?its[0].tile:its.length+' tiles'} for ${o.customer}`;
  const el=document.createElement('div');el.className='toast';el.setAttribute('role','alert');
  el.innerHTML='<b>Stock out</b><span></span><div class="trow"><button class="btn sm" data-k="see">See</button><button class="btn sm" data-k="print">Print slip</button><button class="btn sm" data-k="x">Close</button></div>';
  el.querySelector('span').textContent=msg;
  el.addEventListener('click',e=>{const k=e.target.dataset.k;if(k==='see'){showSec('report');el.remove()}if(k==='print')printSlip(o);if(k==='x')el.remove()});
  $('#toasts').prepend(el);setTimeout(()=>el.remove(),30000);
  try{navigator.vibrate&&navigator.vibrate([120,60,120])}catch(e){}
}

// ---------- copy stock list ----------
$('#copyBtn').addEventListener('click',async()=>{
  const head=['Sheet','Name','Code','Length cm','Width cm','m2/carton','Cartons','m2 in stock','Location'];
  const lines=[head,...products.filter(p=>stock(p)>0).map(p=>[p.group||'',p.name,p.code,p.len,p.wid,f2(sqmBox(p)),stock(p),f2(stockSqm(p)),p.loc])].map(r=>r.join('\t')).join('\n');
  const b=$('#copyBtn');try{await navigator.clipboard.writeText(lines);b.textContent='Copied, paste into Excel'}catch(e){b.textContent='Copy not allowed here'}setTimeout(()=>b.textContent='Copy as table',2500)});

// ---------- Excel sheet viewer (admins) ----------
let xvMode='file',xvFile=null,xvName='',xvWhen='',xvLive=null,xvSheet=0,xvLoaded=false;
async function saveXlFile(file){
  const safe=String(file.name||'stock.xlsx').replace(/[^\w.\- ]+/g,'_').slice(-120)||'stock.xlsx';
  const {error}=await sb.storage.from('excel').upload('latest/'+safe,file,{upsert:true,contentType:file.type||'application/octet-stream'});
  if(error)throw error;
  const {data}=await sb.storage.from('excel').list('latest');
  const old=(data||[]).filter(f=>f.name!==safe).map(f=>'latest/'+f.name);if(old.length)await sb.storage.from('excel').remove(old);
  xvLoaded=false;
}
async function loadXlFile(){
  xvFile=null;xvName='';xvWhen='';
  const {data,error}=await sb.storage.from('excel').list('latest',{sortBy:{column:'updated_at',order:'desc'}});
  if(error)throw error;
  const f=(data||[]).find(x=>x.name&&x.id);if(!f){xvLoaded=true;return}
  const {data:blob,error:e2}=await sb.storage.from('excel').download('latest/'+f.name);if(e2)throw e2;
  xvFile=XLSX.read(await blob.arrayBuffer());xvFile.__blob=blob;xvName=f.name;xvWhen=f.updated_at||f.created_at||'';xvLoaded=true;
}
function liveBook(){
  const wb=XLSX.utils.book_new(),used=new Set();
  const groups=[...new Set(products.map(p=>p.group||'Tiles'))].sort((a,b)=>a.localeCompare(b));
  for(const g of groups){
    const list=products.filter(p=>(p.group||'Tiles')===g).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
    const rows=[['Name','Code','Length cm','Width cm','Pieces / carton','m² / carton','Cartons','m² in stock','Location','Body','Type','Finish','Use','Rectified','Thickness mm','Look','Absorption']];
    list.forEach(p=>{const x=sp(p);rows.push([p.name,p.code||'',p.len||'',p.wid||'',p.pcs||'',Math.round(sqmBox(p)*1000)/1000,stock(p),Math.round(stockSqm(p)*100)/100,p.loc||'',x.body||'',x.family||'',x.finish||'',x.use||'',x.rectified||'',x.thickness||'',x.appearance||'',x.absorption||''])});
    rows.push(['Total','','','','','',list.reduce((s,p)=>s+stock(p),0),Math.round(list.reduce((s,p)=>s+stockSqm(p),0)*100)/100,'']);
    let n=String(g).replace(/[\[\]:*?\/\\]/g,' ').slice(0,31).trim()||'Sheet',b=n,i=2;while(used.has(n.toLowerCase()))n=b.slice(0,28)+' '+(i++);used.add(n.toLowerCase());
    const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:34},{wch:10},{wch:9},{wch:9},{wch:12},{wch:11},{wch:9},{wch:12},{wch:12}];
    XLSX.utils.book_append_sheet(wb,ws,n)}
  return wb;
}
function sheetHtml(ws){
  const g=XLSX.utils.sheet_to_json(ws,{header:1,defval:'',raw:false,blankrows:true});
  let w=0;g.forEach(r=>{for(let c=r.length-1;c>=0;c--)if(String(r[c]).trim()!==''){w=Math.max(w,c+1);break}});
  let h=g.length;while(h>0&&!(g[h-1]||[]).some(v=>String(v).trim()!==''))h--;
  if(!h||!w)return'<p class="empty">This sheet is empty.</p>';
  const L=c=>{let s='';c++;while(c){const m=(c-1)%26;s=String.fromCharCode(65+m)+s;c=Math.floor((c-1)/26)}return s};
  let out='<table><tr><td class="xvn"></td>'+Array.from({length:w},(_,c)=>`<td>${L(c)}</td>`).join('')+'</tr>';
  for(let r=0;r<h;r++){const row=g[r]||[];out+=`<tr><td class="xvn">${r+1}</td>`+Array.from({length:w},(_,c)=>`<td>${esc(row[c]??'')}</td>`).join('')+'</tr>'}
  return out+'</table>';
}
function renderXv(){
  $('#xvF').classList.toggle('on',xvMode==='file');$('#xvL').classList.toggle('on',xvMode==='live');
  const wb=xvMode==='file'?xvFile:(xvLive=xvLive||liveBook());
  if(!wb){$('#xvT').innerHTML='';$('#xvI').textContent='';
    $('#xvB').innerHTML='<div class="empty">No Excel file saved yet.<br>Tap <b>Upload new file</b> to keep your stock sheet here. Every file you import is also saved here.<br><br><button class="btn" id="xvGoLive">See the live stock instead</button></div>';
    $('#xvGoLive')?.addEventListener('click',()=>{xvMode='live';xvSheet=0;renderXv()});$('#xvDl').disabled=true;return}
  $('#xvDl').disabled=false;
  if(xvSheet>=wb.SheetNames.length)xvSheet=0;
  $('#xvT').innerHTML=wb.SheetNames.map((n,i)=>`<button class="chip${i===xvSheet?' on':''}" data-s="${i}">${esc(n)}</button>`).join('');
  $('#xvI').textContent=xvMode==='file'?`${xvName}${xvWhen?' · saved '+new Date(xvWhen).toLocaleString():''} · ${wb.SheetNames.length} sheets`:`Every tile in the app right now, including tiles with 0 cartons · ${products.length} tiles`;
  $('#xvB').innerHTML=sheetHtml(wb.Sheets[wb.SheetNames[xvSheet]]);$('#xvB').scrollTo(0,0);
}
async function openXv(){
  if(!isAdmin)return;
  if(!window.XLSX){note('The Excel reader did not load. Check your connection and try again.');return}
  $('#xv').hidden=false;document.body.style.overflow='hidden';xvLive=null;
  if(!xvLoaded){$('#xvT').innerHTML='';$('#xvI').textContent='';$('#xvB').innerHTML='<p class="empty">Loading the Excel file…</p>';
    try{await loadXlFile()}catch(e){$('#xvB').innerHTML=`<p class="empty">Could not load the Excel file: ${esc(errMsg(e))}</p>`;return}
    if(!xvFile&&xvMode==='file')xvMode='file'}
  renderXv();
}
$('#xvBtn').addEventListener('click',openXv);
$('#xvX').addEventListener('click',()=>{$('#xv').hidden=true;document.body.style.overflow=''});
$('#xvF').addEventListener('click',()=>{xvMode='file';xvSheet=0;renderXv()});
$('#xvL').addEventListener('click',()=>{xvMode='live';xvSheet=0;xvLive=null;renderXv()});
$('#xvT').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;xvSheet=+b.dataset.s;renderXv()});
$('#xvDl').addEventListener('click',()=>{
  if(xvMode==='live'){XLSX.writeFile(xvLive||liveBook(),`Porcelain stock ${new Date().toISOString().slice(0,10)}.xlsx`);return}
  if(!xvFile)return;const a=document.createElement('a');a.href=URL.createObjectURL(xvFile.__blob);a.download=xvName||'stock.xlsx';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)});
$('#xvUp').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  $('#xvI').textContent='Uploading '+f.name+'…';
  try{XLSX.read(await f.arrayBuffer());await saveXlFile(f);await loadXlFile();xvMode='file';xvSheet=0;renderXv()}
  catch(err){$('#xvI').textContent='Could not save that file: '+errMsg(err)}});

// ---------- Excel import (admins) ----------
const SZ=/^\s*size\s*(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)/i,NSZ=/(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)/i,dec=v=>num(String(v).replace(',','.'));
// Stock-count layout: blocks headed "SIZE 60X120 | C. capacity | cartons | SQM", on any sheet, in any column
function readBlocks(wb){
  const out=[],warn=[];
  for(const sn of wb.SheetNames){
    const g=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:null,raw:true});
    for(let r=0;r<g.length;r++){const hr=g[r]||[];for(let c=0;c<hr.length;c++){
      const v=hr[c],m=typeof v==='string'&&v.match(SZ);if(!m)continue;
      const col={};for(let k=1;k<=6;k++){const h=clean(hr[c+k]).toLowerCase();if(!h)continue;
        if(/capacity|\/ ?box|per box/.test(h))col.cap=c+k;else if(/carton|box|qty|كرتون/.test(h))col.box=c+k;else if(/^(sqm|m2|m²|متر)/.test(h))col.sqm=c+k;else if(/price|سعر/.test(h))col.price=c+k;else if(/^pic|pcs|piece/.test(h))col.pcs=c+k}
      for(let i=r+1;i<g.length;i++){const row=g[i]||[],nm=clean(row[c]);
        if(SZ.test(nm))break;if(!nm)continue;
        const ns=nm.match(NSZ),cap=num(row[col.cap]);let boxes=row[col.box];
        const p={group:clean(sn),name:nm,len:dec(ns?ns[1]:m[1]),wid:dec(ns?ns[2]:m[2]),sqmBox:cap,pcs:num(row[col.pcs])};
        if(typeof boxes!=='number'||!isFinite(boxes)){const s=num(row[col.sqm]);boxes=cap>0&&s?Math.round(s/cap*100)/100:0;warn.push(`${p.group}: ${nm} has no carton count, set to ${boxes}`)}
        p.boxes=boxes;if(col.price!==undefined&&num(row[col.price]))p.price=num(row[col.price]);
        out.push(p)}
    }}
  }
  return{out,warn};
}
// Plain layout: one header row with Name / Size / Price / Boxes ... columns
const FIELDS=[['sqmBox',/capacity|(m2|m²|sqm|متر).*(box|carton|كرتون)|per box.*(m2|sqm)/],['pcs',/pcs|piece|قطع|قطعة/],['code',/code|sku|ref|كود/],['name',/name|item|product|desc|اسم|صنف/],
 ['size',/size|مقاس/],['len',/^len|length|طول/],['wid',/^wid|width|عرض/],['price',/price|سعر/],['boxes',/box|carton|qty|quant|stock|كرتون|كمية|رصيد/],['sqm',/^(m2|m²|sqm|area|متر)|total.*(m2|sqm)/],['loc',/loc|shelf|place|مكان|مخزن/]];
function mapHeader(h){const s=String(h).toLowerCase().trim();for(const[k,r]of FIELDS)if(r.test(s))return k;return null}
function readTable(wb){
  const out=[];
  for(const sn of wb.SheetNames){
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{defval:''});if(!rows.length)continue;
    const map={};Object.keys(rows[0]).forEach(h=>{const k=mapHeader(h);if(k&&!Object.values(map).includes(k))map[h]=k});
    if(!Object.values(map).some(k=>k==='name'||k==='code'))continue;
    rows.forEach(r=>{const o={};for(const h in map)o[map[h]]=r[h];
      if(o.size&&!(o.len&&o.wid)){const m=String(o.size).match(NSZ);if(m){o.len=dec(m[1]);o.wid=dec(m[2])}}
      const p={group:clean(sn),name:clean(o.name||o.code),code:clean(o.code),loc:clean(o.loc),len:num(o.len),wid:num(o.wid),pcs:num(o.pcs),sqmBox:num(o.sqmBox),boxes:num(o.boxes)};
      if(num(o.price))p.price=num(o.price);
      if(!p.boxes&&num(o.sqm)&&sqmBox(p)>0)p.boxes=Math.round(num(o.sqm)/sqmBox(p)*100)/100;
      if(p.name)out.push(p)})
  }
  return out;
}
$('#xl').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file||!isAdmin)return;
  if(!window.XLSX){open('<h2>Import</h2><p>The Excel reader did not load. Check your connection and try again.</p><div class="row"><button class="btn" data-close>Close</button></div>');return}
  open('<h2>Reading your file…</h2>');
  try{
    const wb=XLSX.read(await file.arrayBuffer());
    let{out,warn}=readBlocks(wb);if(!out.length){out=readTable(wb);warn=[]}
    if(!out.length)throw new Error('No tiles found. Each block should start with a cell like "SIZE 60X120", or the sheet should have a Name column.');
    const key=p=>(clean(p.group)+'|'+clean(p.code||p.name)).toLowerCase(),byKey=new Map(products.map(p=>[key(p),p]));
    let nNew=0,nUpd=0;
    const list=out.map((it,i)=>{it.boxes=Math.max(0,Math.round(num(it.boxes)));const ex=byKey.get(key(it));
      if(ex){nUpd++;return{...ex,...it,id:ex.id,color:ex.color}}nNew++;return{...it,id:'p'+Date.now().toString(36)+i.toString(36)+Math.random().toString(36).slice(2,5),color:COLORS[i%COLORS.length]}});
    const per={};list.forEach(p=>{per[p.group]=per[p.group]||{n:0,s:0};per[p.group].n++;per[p.group].s+=sqmBox(p)*num(p.boxes)});
    const tot=list.reduce((s,p)=>s+sqmBox(p)*num(p.boxes),0);
    open(`<h2>Import ${list.length} tiles</h2>
      <div class="calc"><span class="big">${f2(tot)} m²</span>${Object.keys(per).length} sheets · ${nNew} new, ${nUpd} updated${nUpd?' (carton counts replaced by this file)':''}</div>
      <div style="max-height:34vh;overflow:auto;margin:10px 0;font-size:14px">${Object.entries(per).map(([g,v])=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid var(--line)"><span>${esc(g)}</span><span style="white-space:nowrap">${v.n} tiles · ${f2(v.s)} m²</span></div>`).join('')}</div>
      ${warn.length?`<p style="font-size:14px" class="low">Check: ${warn.map(esc).join('<br>')}</p>`:''}
      <div class="err" id="ie"></div>
      <div class="row"><button class="btn" data-close>Cancel</button><button class="btn pri" id="goImp">Import</button></div>`);
    $('#goImp').addEventListener('click',async()=>{const b=$('#goImp');b.disabled=true;
      const ids=new Set(products.map(x=>x.id)),before=products.filter(x=>list.some(y=>y.id===x.id));
      for(let i=0;i<list.length;i+=200){b.textContent=`Importing ${Math.min(i+200,list.length)}/${list.length}`;
        const {error}=await sb.from('products').upsert(list.slice(i,i+200).map(toDb));if(error){$('#ie').textContent='Stopped: '+error.message;b.disabled=false;b.textContent='Import';return}}
      await addLog('import',`Imported ${list.length} tiles from Excel`,before,list.filter(x=>!ids.has(x.id)).map(x=>x.id));
      saveXlFile(file).catch(()=>{});
      grp='';await loadProducts();loadHistory();close()});
  }catch(err){open(`<h2>Import</h2><p class="err">${esc(err.message)}</p><div class="row"><button class="btn" data-close>Close</button></div>`)}
});
}
