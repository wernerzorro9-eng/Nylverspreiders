{
const $=i=>document.getElementById(i), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const MND=['Jan','Feb','Mrt','Apr','Mei','Jun','Jul','Aug','Sep','Okt','Nov','Des'], SOORTE=['massa','mate','fotos','notas'], MATE={middel:'Middel',heupe:'Heupe',bors:'Bors',arm:'Bo-arm',been:'Bobeen',nek:'Nek'}, TIPES={kos:'Kos',oefening:'Oefening',gevoel:'Hoe ek voel',ander:'Ander'};
const twee=n=>String(n).padStart(2,'0'), isoDag=d=>d.getFullYear()+'-'+twee(d.getMonth()+1)+'-'+twee(d.getDate()), vandag=()=>isoDag(new Date());
const dagMs=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c).getTime()};
const mooi=s=>{const[a,b,c]=String(s).split('-').map(Number);return c+' '+(MND[b-1]||'')+' '+a};
const nr=(n,d=1)=>Number(n).toFixed(d).replace('.',',');
const leesNr=s=>{const t=String(s).trim().replace(',','.');return /^\d+(\.\d+)?$/.test(t)?Number(t):NaN};
const beeld=s=>/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s||'')?s:'';
const avatar=l=>beeld(l?.foto)?`<img class="av" src="${l.foto}" alt="">`:`<span class="av" aria-hidden="true">${esc((l?.naam||'?').trim()[0].toUpperCase())}</span>`;

const oud=s=>{if(!s)return null;const[y,m,d]=s.split('-').map(Number),n=new Date();return n.getFullYear()-y-(n.getMonth()+1<m||(n.getMonth()+1===m&&n.getDate()<d)?1:0)};
let wysMate=false,maat='middel';
let db,ek,tab='ek',kyk=null,besig=false,gLim=60,gWag=null,wysAlles=false,keuse={},oop={},laasteGrootte=0;
const lede=new Map(), priv={lengte:null,gebore:null,klaar:false}, eie={}, vd={}, subs={}, chat={}, gFotos=new Map();
for(const s of SOORTE)eie[s]={p:[],g:[],pk:false,gk:false};

// ---------- stoor ----------
const kPriv=s=>db.collection(`data/users/${ek}/lists/${s}`), kGed=(s,u=ek)=>db.collection(`gedeel/${u}/${s}`);
const plek=s=>my()?.deel?.[s]?kGed(s):kPriv(s);
const my=()=>lede.get(ek);
const weer=async f=>{try{return await f()}catch(e){if(e?.code!=='unavailable')throw e;await new Promise(r=>setTimeout(r,600+Math.random()*600));return f()}};
const foutTeks=e=>e?.code==='quota_exceeded'?'Die app se stoorplek is vol. Vee eers ou fotos uit.':e?.code==='invalid_argument'?'Jy het nie toegang om te stoor nie. Vra dat jy as Editor genooi word.':'Dit kon nie stoor nie. Kyk of jy internet het en probeer weer.';
let rT;const stilRooster=()=>{const r=$('rooster');try{r.hidePopover()}catch{}r.hidden=true};const sê=t=>{stilRooster();const r=$('rooster');r.textContent=t;r.hidden=false;try{r.showPopover()}catch{}clearTimeout(rT);rT=setTimeout(stilRooster,3000)};
const lys=(u,s)=>{if(u!==ek)return vd[u]?.[s]||[];const m=new Map();for(const x of [...eie[s].p,...eie[s].g])m.set(x.id,x);return sorteer([...m.values()])};
const sorteer=a=>a.sort((a,b)=>String(a.datum).localeCompare(String(b.datum))||(a.t||0)-(b.t||0));
const som=(a)=>{if(!a.length)return null;const b=a[0].kg,n=a[a.length-1].kg;return{begin:b,nou:n,verloor:b-n,pers:(b-n)/b*100}};
// Die ranglys tel net tot by 'n gesonde BMI (18,5), sodat niemand vir ondergewig beloon word nie.
const rangPers=(a,cm)=>{const s=som(a);if(!s||a.length<2)return null;const vloer=cm?18.5*(cm/100)**2:0;return Math.round((s.begin-Math.max(s.nou,Math.min(vloer,s.begin)))/s.begin*1000)/10};
let ry=Promise.resolve();
const stoorLid=v=>ry=ry.catch(()=>{}).then(()=>{const o={...(my()||{}),...v};delete o.id;return weer(()=>db.doc('lede/'+ek).set(o)).then(()=>{lede.set(ek,{...o,id:ek})})});
// Net die eerste massa word altyd gedeel; bw = die lid het die nuwe reël gesien en gestoor.
const beginVan=(a,cm)=>a.length?{kg:a[0].kg,datum:a[0].datum,lengte:cm||null}:null;
const bmiVan=(kg,cm)=>kg&&cm?kg/(cm/100)**2:null;
const opdatPers=a=>{const m=my();if(!m)return;const persent=m.deel.rang?rangPers(a,priv.lengte):null,begin=m.bw?beginVan(a,priv.lengte):null;if(persent!==(m.persent??null)||JSON.stringify(begin)!==JSON.stringify(m.begin??null))return stoorLid({persent,begin})};
async function skuif(s,deel){const van=deel?kPriv(s):kGed(s),na=deel?kGed(s):kPriv(s);const q=await weer(()=>van.get());for(const d of q.docs){await weer(()=>na.doc(d.id).set({...d.data()}));await weer(()=>van.doc(d.id).delete())}}
async function vee(s,id){await weer(()=>kGed(s).doc(id).delete());await weer(()=>kPriv(s).doc(id).delete())}

// ---------- luister ----------
const kry=q=>q.docs.map(d=>({...d.data(),id:d.id}));
const stil=e=>{console.warn(e?.code);if(e?.code==='revoked')wag('Die verbinding is verbreek. Maak die app toe en weer oop.')};
let opgeruim=false;
function ruimOp(){ // maak 'n onderbreekte skuif klaar, sodat private goed nie gedeel bly nie
 if(opgeruim||besig||!my()||!priv.klaar||!SOORTE.every(s=>eie[s].pk&&eie[s].gk))return;opgeruim=true;const j=oud(priv.gebore);if(j!==(my().ouderdom??null))stoorLid({ouderdom:j}).catch(stil);
 for(const s of SOORTE){const d=!!my().deel[s];if(eie[s][d?'p':'g'].length)skuif(s,d).catch(stil)}
}
function luisterEie(){
 db.doc(`data/users/${ek}/profiel`).onSnapshot(s=>{const d=s.data();if(d){priv.lengte=d.lengte??null;priv.gebore=d.gebore??null}if(!s.metadata.fromCache)priv.klaar=true;teken();ruimOp()},stil);
 for(const s of SOORTE){
  kPriv(s).onSnapshot(q=>{eie[s].p=kry(q);if(!q.metadata.fromCache)eie[s].pk=true;teken(s);ruimOp()},stil);
  kGed(s).onSnapshot(q=>{eie[s].g=kry(q);if(!q.metadata.fromCache)eie[s].gk=true;teken(s);ruimOp()},stil);
 }
}
function sinkSubs(){ // luister net na wat vriende deel, en na fotos/notas net as hulle oop is
 const wil=new Set();
 for(const[u,l]of lede)if(u!==ek)for(const s of SOORTE)if(l.deel?.[s]&&(s==='massa'||kyk===u))wil.add(u+'|'+s);
 for(const k in subs)if(!wil.has(k)){subs[k]();delete subs[k];const[u,s]=k.split('|');if(vd[u])vd[u][s]=[]}
 for(const k of wil)if(!subs[k]){const[u,s]=k.split('|');vd[u]??={};subs[k]=kGed(s,u).onSnapshot(q=>{vd[u][s]=sorteer(kry(q));teken(s)},stil)}
 for(const u of lede.keys())if(chat[u]?.lim!==gLim){chat[u]?.af();const c=chat[u]={lim:gLim,b:chat[u]?.b||[]};c.af=db.collection(`gesels/${u}/b`).orderBy('t','desc').limit(gLim).onSnapshot(q=>{c.b=kry(q);tekenChat()},stil)}
}

// ---------- teken ----------
const wag=t=>{$('wag').hidden=false;for(const i of['persoon','vriende','gesels','rang','nav','skryf'])$(i).hidden=true;$('wagTeks').textContent=t};
const wie=()=>tab==='vriende'&&kyk?kyk:ek;
function wys(t,u=null){
 const nuut=t!==tab||u!==kyk;tab=t;kyk=u;if(nuut){wysAlles=wysMate=false}
 $('wag').hidden=true;$('nav').hidden=false;
 $('persoon').hidden=!(t==='ek'||u);$('vriende').hidden=!(t==='vriende'&&!u);$('gesels').hidden=$('skryf').hidden=t!=='gesels';$('rang').hidden=t!=='rang';
 for(const b of $('nav').children)b.dataset.t===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
 sinkSubs();teken();if(nuut)$('main').scrollTop=0;if(t==='gesels')onder();
}
function teken(s){
 if(!my()||!$('wag').hidden)return;
 if(!$('persoon').hidden){if(!s){tekenKop()}if(!s||s==='massa')tekenMassa();if(!s||s==='mate')tekenMate();if(!s||s==='fotos')tekenFotos();if(!s||s==='notas')tekenNotas()}
 if(!$('vriende').hidden)tekenVriende();if(!$('rang').hidden)tekenRang();if(!s)tekenChat();
}
function tekenKop(){
 const u=wie(),l=lede.get(u),e=u===ek;if(!l)return wys('vriende');
 $('terug').hidden=e;$('kop').innerHTML=avatar(l)+`<h1>${esc(l.naam)}${l.ouderdom!=null?`<small>${esc(l.ouderdom)} jaar oud</small>`:''}</h1>`+(e?'<button id="bProfiel">Verander</button>':'');
 for(const i of['bMassa','bMate','fotoKnop','bNota'])$(i).hidden=!e;if(e)$('bProfiel').onclick=()=>profiel();
}
const pol=(r,g)=>{const a=g*Math.PI/180;return[180+r*Math.sin(a),196-r*Math.cos(a)].map(x=>x.toFixed(1))};
function skaal(s,privaat,net){
 const lo=s?Math.max(0,Math.floor((Math.min(s.begin,s.nou)-6)/10)*10):60,hi=s?Math.ceil((Math.max(s.begin,s.nou)+6)/10)*10:120,g=k=>-78+(k-lo)/(hi-lo)*156;
 const stap=hi-lo>50?2:1,by=hi-lo>40?10:5;let h=`<path d="M${pol(182,-90)}A182 182 0 0 1 ${pol(182,90)}V212H-2z" fill="#0000"/><path d="M${pol(178,-88)}A178 178 0 0 1 ${pol(178,88)}L${pol(98,88)}A98 98 0 0 0 ${pol(98,-88)}Z" fill="#fff"/><path d="M${pol(178,-88)}A178 178 0 0 1 ${pol(178,88)}" fill="none" stroke="#15212c" stroke-width="4"/>`;
 for(let k=lo;k<=hi;k+=stap){const gr=k%by===0,a=pol(172,g(k)),b=pol(gr?150:161,g(k));h+=`<path d="M${a}L${b}" stroke="#15212c" stroke-width="${gr?3:1.5}"/>`;if(gr){const t=pol(136,g(k));h+=`<text x="${t[0]}" y="${+t[1]+5}" text-anchor="middle" font-size="15" font-weight="600" fill="#15212c">${k}</text>`}}
 if(s){if(Math.abs(s.begin-s.nou)>.05){const p=pol(189,g(s.begin)),a=pol(172,g(s.begin)),b=pol(148,g(s.begin));h+=`<path d="M${a}L${b}" stroke="#15212c" stroke-width="2" stroke-dasharray="3 4"/>`}
  h+=`<path d="M${pol(174,g(s.nou))}L${pol(92,g(s.nou)-3.500)}L${pol(92,g(s.nou)+3.500)}Z" fill="#c62a22"/><text x="180" y="178" text-anchor="middle" fill="#fff" font-size="50" font-weight="700">${nr(s.nou)}</text><text x="180" y="204" text-anchor="middle" fill="#fff" font-size="16">${net?'kg aan die begin':'kg, begin '+nr(s.begin)}</text>`}
 else h+=`<text x="180" y="170" text-anchor="middle" fill="#fff" font-size="20" font-weight="600">${privaat?'Massa is':'Nog geen'}</text><text x="180" y="195" text-anchor="middle" fill="#fff" font-size="20" font-weight="600">${privaat?'privaat':'massa nie'}</text>`;
 $('skaal').innerHTML=h;$('skaal').setAttribute('aria-label',s?`Skaal wys ${nr(s.nou)} kg`:'Skaal sonder lesing');
}
function tekenMassa(){
 const u=wie(),e=u===ek,l=lede.get(u);if(!l)return;const pr=!e&&!l.deel?.massa,a=pr?[]:lys(u,'massa'),s=som(a),cm=e?priv.lengte:l.lengte;
 const bg=pr?l.begin:beginVan(a,cm),bb=bg&&bmiVan(bg.kg,bg.lengte);
 skaal(pr&&bg?{begin:bg.kg,nou:bg.kg}:s,pr,pr);const bmi=s?bmiVan(s.nou,cm):null,jonk=l.ouderdom!=null&&l.ouderdom<18,kat=bmi==null||jonk?'':bmi<18.5?'onder gesond':bmi<25?'gesond':bmi<30?'effens hoog':'hoog';
 $('syfers').hidden=pr&&!bg;$('syfers').innerHTML=pr?(bg?`<div><b>${bb?nr(bb):'–'}</b><span>begin-BMI</span></div><div><b>${bg.lengte?nr(bg.lengte,0):'–'} cm</b><span>lengte</span></div><div><b>–</b><span>opdaterings is privaat</span></div>`:''):`<div><b>${bmi==null?'–':nr(bmi)}</b><span>BMI${kat?', '+kat:''}</span></div><div><b>${s?nr(Math.abs(s.verloor)):'–'} kg</b><span>${s&&s.verloor<-.05?'bygekom':'verloor'}</span></div><div><b>${s?nr(Math.abs(s.pers)):'–'} %</b><span>van beginmassa</span></div>`;
 $('beginLyn').innerHTML=bg?`Begin: <b>${nr(bg.kg)} kg</b>${bb?`, BMI <b>${nr(bb)}</b>`:''}, ${esc(mooi(bg.datum))}`:'';
 $('blokMassa').hidden=pr;let n='';
 if(e&&!l.bw)n+='<div class="let"><b>Nuut:</b> jou vriende sien nou jou beginmassa en begin-BMI. Kies self of hulle jou opdaterings ook sien.<button class="hoof vol" id="bNuut" style="margin-top:10px">Kyk en stoor</button></div>';
 if(e&&jonk)n+='<div class="let">BMI-reekse vir volwassenes geld nie onder 18 nie. Praat met ’n dokter voor jy probeer afneem.</div>';
 if(e&&l.bw&&!priv.gebore&&priv.klaar)n+='<div class="let"><b>Nuut:</b> vul jou geboortedatum in om jou ouderdom te wys. Druk bo op “Verander”.</div>';
 if(e&&!cm)n+='<div class="let">Vul jou lengte in om jou BMI te sien. Druk bo op “Verander”.</div>';
 if(e&&!jonk&&bmi!=null&&bmi<18.5)n+='<div class="let"><b>Jou BMI is onder die gesonde reeks.</b> Moenie verder probeer afneem nie, en praat met ’n dokter.</div>';
 else if(e&&vinnig(a))n+='<div class="let">Jy verloor meer as 1,5 kg per week. Stadiger is gewoonlik veiliger. Praat gerus met ’n dokter of dieetkundige.</div>';
 $('let').innerHTML=n;if($('bNuut'))$('bNuut').onclick=()=>profiel();grafiek();
 const r=[...a].reverse(),w=wysAlles?r:r.slice(0,4);
 $('massaLys').innerHTML=w.map(x=>`<${e?'button':'div'} class="ry" data-id="${esc(x.id)}"><b>${nr(x.kg)} kg</b><span class="sag">${esc(mooi(x.datum))}</span>${e?'<i>Verander</i>':''}</${e?'button':'div'}>`).join('')+(r.length>4&&!wysAlles?`<button class="vol" id="alles" style="margin-top:12px">Wys al ${r.length}</button>`:'')+(bmi!=null?'<p class="sag klein" style="margin-top:12px">BMI is ’n rowwe maatstaf vir volwassenes. Dit onderskei nie tussen spier en vet nie.</p>':'');
}
const vinnig=a=>{if(a.length<2)return false;const n=a[a.length-1],t=dagMs(n.datum),b=a.filter(x=>t-dagMs(x.datum)<=35*864e5)[0],w=(t-dagMs(b.datum))/6048e5;return w>=2&&(b.kg-n.kg)/w>1.5};
const grafiek=()=>trek('graf',lys(wie(),'massa').map(x=>({datum:x.datum,kg:x.kg})),'kg','massa');
function trek(id,a,een,naam){
 const e=$(id),lees=$(id+'Lees'),W=e.clientWidth,H=230;if(!W)return;lees.textContent='';
 if(!a.length){e.innerHTML=`<text x="${W/2}" y="105" text-anchor="middle" style="font-size:16px">Die grafiek begin by die eerste massa.</text>`;return}
 const ks=a.map(x=>x.kg);let lo=Math.min(...ks),hi=Math.max(...ks);const st=[1,2,5,10,20,50].find(s=>(hi-lo)/s<=4)||100;lo=Math.floor((lo-.2)/st)*st;hi=Math.ceil((hi+.2)/st)*st;
 const t0=dagMs(a[0].datum),t1=dagMs(a[a.length-1].datum),L=38,R=W-16,X=x=>t1===t0?(L+R)/2:L+8+(dagMs(x.datum)-t0)/(t1-t0)*(R-L-8),Y=k=>14+(hi-k)/(hi-lo)*(H-50);let h='';
 for(let k=lo;k<=hi+.01;k+=st)h+=`<path d="M${L} ${Y(k)}H${R}" stroke="var(--lyn)"/><text x="${L-6}" y="${Y(k)+4}" text-anchor="end">${k}</text>`;
 h+=`<text x="${t1===t0?(L+R)/2:L+8}" y="${H-10}" text-anchor="${t1===t0?'middle':'start'}">${mooi(a[0].datum)}</text>`+(t1!==t0?`<text x="${R}" y="${H-10}" text-anchor="end">${mooi(a[a.length-1].datum)}</text>`:'');
 h+=`<polyline points="${a.map(x=>X(x).toFixed(1)+','+Y(x.kg).toFixed(1)).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
 a.forEach((x,i)=>{if(a.length<40||i===a.length-1)h+=`<circle cx="${X(x)}" cy="${Y(x.kg)}" r="${i===a.length-1?7:4}" fill="var(${i===a.length-1?'--rooi':'--ink'})" stroke="var(--bg)" stroke-width="2"/>`});
 e.innerHTML=h+'<circle class="gm" r="9" fill="none" stroke="var(--rooi)" stroke-width="3" visibility="hidden"/>';
 if(a.length>1)lees.textContent=`Raak aan die grafiek om ’n dag se ${naam} te sien.`;
 e.onpointerdown=e.onpointermove=ev=>{const x=ev.clientX-e.getBoundingClientRect().left,n=a.reduce((p,c)=>Math.abs(X(c)-x)<Math.abs(X(p)-x)?c:p),m=e.querySelector('.gm');m.setAttribute('cx',X(n));m.setAttribute('cy',Y(n.kg));m.setAttribute('visibility','visible');lees.textContent=`${mooi(n.datum)}: ${nr(n.kg)} ${een}`};
}
const mateReeks=(a,k)=>a.filter(x=>x[k]>0).map(x=>({datum:x.datum,kg:x[k]}));
const grafiek2=()=>{const s=mateReeks(lys(wie(),'mate'),maat);if(!$('mateGraf').hidden)trek('graf2',s,'cm',MATE[maat].toLowerCase())};
function tekenMate(){
 const u=wie(),e=u===ek,l=lede.get(u);if(!l)return;if(!e&&!l.deel?.mate){$('mate').innerHTML=geheim(l);$('mateGraf').hidden=true;$('mateLys').innerHTML='';return}
 const a=lys(u,'mate'),ks=Object.keys(MATE).filter(k=>mateReeks(a,k).length);
 if(!ks.length){$('mate').innerHTML=`<p class="sag">${e?'Meet jou middel, heupe en ander plekke. So sien jy vordering al staan die skaal stil.':'Nog geen mate nie.'}</p>`;$('mateGraf').hidden=true;$('mateLys').innerHTML='';return}
 if(!ks.includes(maat))maat=ks[0];const cm=e?priv.lengte:l.begin?.lengte,md=mateReeks(a,'middel').pop(),v=md&&cm?md.kg/cm:null;
 $('mate').innerHTML=ks.map(k=>{const s=mateReeks(a,k),n=s[s.length-1].kg,d=Math.round((n-s[0].kg)*10)/10;return`<button class="mt" data-k="${k}" aria-pressed="${k===maat}"><span>${MATE[k]}</span><b>${nr(n)} cm</b><em>${s.length<2?'':d>0?'+'+nr(d):d<0?'−'+nr(-d):'0,0'}</em></button>`}).join('')
 +(v&&!(l.ouderdom<18)?`<div class="let">Middel gedeel deur lengte: <b>${nr(v,2)}</b>. Vir volwassenes is 0,40 tot 0,49 die gesonde reeks, volgens NICE in Brittanje.</div>`:'');
 $('mateGraf').hidden=false;$('mgT').textContent=MATE[maat]+' oor tyd';grafiek2();
 const r=[...a].reverse(),w=wysMate?r:r.slice(0,3);$('mateLys').innerHTML=e?w.map(x=>`<button class="ry" data-id="${esc(x.id)}"><b>${esc(mooi(x.datum))}</b><span class="sag">${Object.keys(MATE).filter(k=>x[k]>0).length} mate</span><i>Verander</i></button>`).join('')+(r.length>3&&!wysMate?`<button class="vol" id="alleMate" style="margin-top:12px">Wys al ${r.length}</button>`:''):'';
}
$('mate').onclick=ev=>{const k=ev.target.closest('[data-k]')?.dataset.k;if(k){maat=k;tekenMate()}};
const ro=new ResizeObserver(()=>{const w=$('graf').clientWidth;if(w&&w!==laasteGrootte){laasteGrootte=w;if(my()){grafiek();grafiek2()}}});ro.observe($('graf'));
const geheim=l=>`<p class="sag">${esc(l.naam)} hou dit privaat.</p>`;
const soortN=x=>x.soort==='voor'?'Voor':'Na';
function tekenFotos(){
 const u=wie(),l=lede.get(u);if(!l)return;if(u!==ek&&!l.deel?.fotos){$('fotos').innerHTML=geheim(l);return}
 const a=lys(u,'fotos'),k=keuse[u]??={},v=a.find(x=>x.id===k.l)||a.find(x=>x.soort==='voor'),n=a.find(x=>x.id===k.r)||[...a].reverse().find(x=>x.soort==='na');
 const fig=(x,s,t)=>`<figure><button class="raam" ${x?`data-id="${esc(x.id)}"`:'disabled'}>${x?`<img src="${beeld(x.img)}" alt="${soortN(x)}-foto, ${esc(mooi(x.datum))}">`:t}</button>${a.length?`<select id="kies_${s}" aria-label="Kies foto">${x?'':'<option value="">Kies foto</option>'}${a.map(f=>`<option value="${esc(f.id)}" ${f===x?'selected':''}>${soortN(f)}: ${esc(mooi(f.datum))}</option>`).join('')}</select>`:''}</figure>`;
 $('fotos').innerHTML=`<div class="paar">${fig(v,'l','Nog geen voor-foto')}${fig(n,'r','Nog geen na-foto')}</div>`+(a.length>2?`<div class="strook">${a.map(x=>`<button data-id="${esc(x.id)}"><img src="${beeld(x.img)}" alt="">${soortN(x)}, ${esc(mooi(x.datum))}</button>`).join('')}</div>`:'');
 for(const s of['l','r'])if($('kies_'+s))$('kies_'+s).onchange=ev=>{k[s]=ev.target.value;tekenFotos()};
}
$('fotos').onclick=ev=>{const id=ev.target.closest('[data-id]')?.dataset.id,x=id&&lys(wie(),'fotos').find(f=>f.id===id);if(x)kykFoto(x.img,`${soortN(x)}, ${mooi(x.datum)}`,wie()===ek?()=>seker('Die foto word vir altyd uitgevee.',()=>vee('fotos',id)):null)};
function kykFoto(img,t,v){$('kykBeeld').src=beeld(img);$('kykBeeld').alt=t;$('kykTeks').textContent=t;$('kykVee').hidden=!v;$('kykVee').onclick=()=>{$('dKyk').close();v()};$('dKyk').showModal()}
function tekenNotas(){
 const u=wie(),e=u===ek,l=lede.get(u);if(!l)return;if(!e&&!l.deel?.notas){$('notas').innerHTML=geheim(l);return}
 const a=[...lys(u,'notas')].reverse(),T=e?'button':'div';
 $('notas').innerHTML=a.length?a.map(x=>`<${T} class="nota" data-id="${esc(x.id)}"><small><b>${esc(TIPES[x.tipe]||'Ander')}</b>, ${esc(mooi(x.datum))}</small>${esc(x.teks)}</${T}>`).join(''):`<p class="sag">${e?'Skryf wat jy geëet het, jou oefening of hoe jy voel.':'Nog geen notas nie.'}</p>`;
}
const orde=()=>[...lede.values()].sort((a,b)=>(a.t||0)-(b.t||0));
function tekenVriende(){
 const a=orde().filter(l=>l.id!==ek);
 $('vLys').innerHTML=a.map(l=>{const s=l.deel?.massa?som(lys(l.id,'massa')):null;return`<button class="kaart" data-u="${esc(l.id)}">${avatar(l)}<div><b>${esc(l.naam)}</b><span>${!l.deel?.massa?(l.begin?`Begin: ${nr(l.begin.kg)} kg. Opdaterings is privaat`:'Nog geen beginmassa nie'):!s?'Nog geen massa nie':s.verloor>.05?`${nr(s.verloor)} kg verloor`:'Aan die gang'}</span></div><span aria-hidden="true">›</span></button>`}).join('')+(a.length<3?`<div class="leeg">Nog plek vir ${3-a.length} ${a.length===2?'vriend':'vriende'}. Die eienaar van die app nooi hulle met “Share”, per e-pos, as <b>Editor</b>. Hulle verskyn hier sodra hulle hul naam ingevul het.</div>`:'');
}
$('vLys').onclick=ev=>{const u=ev.target.closest('[data-u]')?.dataset.u;if(u)wys('vriende',u)};
function tekenRang(){
 const a=orde(),m=a.filter(l=>l.deel?.rang&&l.persent>0).sort((x,y)=>y.persent-x.persent),o=a.filter(l=>!m.includes(l)),top=m[0]?.persent||1;
 $('rLys').innerHTML=m.map(l=>`<div class="wen"><strong class="p${1+m.filter(x=>x.persent>l.persent).length}">${1+m.filter(x=>x.persent>l.persent).length}</strong>${avatar(l)}<div><b>${esc(l.naam)}</b><div class="balk"><i style="width:${Math.max(4,l.persent/top*100)}%"></i></div></div><em>${nr(l.persent)} %</em></div>`).join('')
 +o.map(l=>`<div class="wen"><strong>–</strong>${avatar(l)}<div><b>${esc(l.naam)}</b><span class="sag klein">${l.deel?.rang?'Aan die gang':'Nie op die ranglys nie'}</span></div><em></em></div>`).join('')
 +`<p class="sag klein" style="margin-top:16px">Jy kom op die lys sodra jy twee keer geweeg en afgeneem het. Die lys tel net tot by ’n gesonde BMI van 18,5.</p>`+(m.some(l=>l.id!==ek)?'<button class="hoof vol" id="moedig" style="margin-top:14px">Moedig die groep aan</button>':'');
 if($('moedig'))$('moedig').onclick=()=>{wys('gesels');$('gTeks').focus()};
}

// ---------- gesels ----------
let gesien=0;try{gesien=+localStorage.getItem('gesien')||0}catch{}
const naby=()=>{const m=$('main');return m.scrollHeight-m.scrollTop-m.clientHeight<140}, onder=()=>{$('main').scrollTop=1e9};
const alles=()=>Object.entries(chat).flatMap(([u,c])=>c.b.map(b=>({...b,u}))).sort((a,b)=>a.t-b.t);
const io=new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){io.unobserve(x.target);laaiF(x.target)}},{root:$('main'),rootMargin:'300px'});
async function laaiF(i){const k=i.dataset.f;if(!gFotos.has(k)){try{const[u,f]=k.split('|'),s=await weer(()=>db.doc(`gesels/${u}/foto/${f}`).get());if(!s.exists)return;gFotos.set(k,beeld(s.data().img))}catch(e){return stil(e)}}i.src=gFotos.get(k)}
function tekenChat(){
 const a=alles();const oopChat=tab==='gesels'&&!$('gesels').hidden&&document.visibilityState==='visible';
 if(oopChat&&a.length&&a[a.length-1].t>gesien){gesien=a[a.length-1].t;try{localStorage.setItem('gesien',gesien)}catch{}}
 const n=a.filter(b=>b.u!==ek&&b.t>gesien).length;$('tel').hidden=!n;$('tel').textContent=n>99?'99+':n;
 if($('gesels').hidden)return;const by=naby();let d='',h=Object.values(chat).some(c=>c.b.length>=gLim)?'<button class="vol" id="ouer">Wys ouer boodskappe</button>':'';
 for(const b of a){const T=new Date(b.t),D=isoDag(T),l=lede.get(b.u),e=b.u===ek,k=b.u+'|'+b.foto;if(D!==d){d=D;h+=`<p class="dag">${D===vandag()?'Vandag':mooi(D)}</p>`}
  h+=`<div class="bs ${e?'ek':''}">${e?'':avatar(l)}<div>${e?'':`<small><b>${esc(l?.naam)}</b></small>`}${b.foto?`<img class="f" data-f="${esc(k)}" alt="Foto van ${esc(l?.naam)}" style="aspect-ratio:${+b.verh||1}" ${gFotos.has(k)?`src="${gFotos.get(k)}"`:''}>`:''}${b.teks?`<p>${esc(b.teks)}</p>`:''}<small>${twee(T.getHours())}:${twee(T.getMinutes())}${e?` <button data-v="${esc(b.id)}">Vee uit</button>`:''}</small></div></div>`}
 $('gLys').innerHTML=h||'<p class="sag" style="text-align:center;padding:40px 10px">Nog geen boodskappe nie. Sê vir die groep hallo.</p>';
 io.disconnect();for(const i of $('gLys').querySelectorAll('img.f:not([src])'))io.observe(i);
 if($('ouer'))$('ouer').onclick=()=>{gLim+=100;sinkSubs()};if(by)onder();
}
document.addEventListener('visibilitychange',()=>{if(my())tekenChat()});
$('gLys').onclick=ev=>{const v=ev.target.dataset.v,f=ev.target.dataset.f;if(f&&gFotos.get(f))kykFoto(gFotos.get(f),ev.target.alt);
 if(v){const b=chat[ek].b.find(x=>x.id===v);seker('Die boodskap verdwyn vir almal.',async()=>{await weer(()=>db.doc(`gesels/${ek}/b/${v}`).delete());if(b?.foto)await weer(()=>db.doc(`gesels/${ek}/foto/${b.foto}`).delete())})}};
const gV=f=>{gWag=f;$('gVoor').hidden=!f;if(f)$('gVoor').firstElementChild.src=f.img};
$('gFoto').onclick=()=>kiesLeer(900,120e3,gV);$('gVoor').lastElementChild.onclick=()=>gV(null);
$('skryf').onsubmit=async ev=>{ev.preventDefault();const teks=$('gTeks').value.trim(),f=gWag,kn=ev.target.querySelector('.hoof');if((!teks&&!f)||kn.disabled)return;kn.disabled=true;
 try{const b={t:Date.now(),teks};if(f){const r=db.collection(`gesels/${ek}/foto`).doc();await weer(()=>r.set({img:f.img}));b.foto=r.id;b.verh=f.verh;gFotos.set(ek+'|'+r.id,f.img)}
  const r=db.collection(`gesels/${ek}/b`).doc();await weer(()=>r.set(b));$('gTeks').value='';gV(null);onder()}catch(e){sê(foutTeks(e))}kn.disabled=false};

// ---------- fotos verklein ----------
let leerKlaar;
function kiesLeer(maks,grens,f,vierkant){leerKlaar={maks,grens,f,vierkant};$('leer').value='';$('leer').click()}
$('leer').onchange=async ev=>{const l=ev.target.files[0],k=leerKlaar;if(!l)return;sê('Foto word voorberei…');
 try{const b=await createImageBitmap(l,{imageOrientation:'from-image'}).catch(()=>new Promise((ja,nee)=>{const i=new Image();i.onload=()=>ja(i);i.onerror=nee;i.src=URL.createObjectURL(l)}));
  let m=k.maks,q=.82,uit;const min=Math.min(b.width,b.height),sw=k.vierkant?min:b.width,sh=k.vierkant?min:b.height;
  for(let i=0;i<9;i++){const s=Math.min(1,m/Math.max(sw,sh)),c=document.createElement('canvas');c.width=Math.round(sw*s);c.height=Math.round(sh*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,(b.width-sw)/2,(b.height-sh)/2,sw,sh,0,0,c.width,c.height);uit=c.toDataURL('image/jpeg',q);if(uit.length<k.grens)break;q>.6?q-=.08:m*=.85}
  stilRooster();k.f({img:uit,verh:sw/sh})}catch{sê('Hierdie foto kan nie oopmaak nie. Kies asseblief ’n JPG- of PNG-foto.')}};

// ---------- dialoë ----------
for(const b of document.querySelectorAll('.toe'))b.onclick=()=>b.closest('dialog').close();
function vorm(id,f){const d=$(id),fm=d.querySelector('form');fm.onsubmit=async ev=>{ev.preventDefault();if(besig)return;const er=fm.querySelector('.fout'),k=fm.querySelector('.hoof'),t=k.textContent;er.textContent='';const x=f.toets();if(x.fout){er.textContent=x.fout;er.scrollIntoView({block:'nearest'});return}besig=true;k.disabled=true;k.textContent='Stoor tans…';
 try{await f.stoor(x);d.close();sê('Gestoor')}catch(e){er.textContent=foutTeks(e)}besig=false;k.disabled=false;k.textContent=t;teken()};
}
const maak=(id,c={})=>{oop={id,...c};const d=$(id),f=d.querySelector('.fout');if(f)f.textContent='';if(!d.open)d.showModal()};
function seker(t,f){$('sTeks').textContent=t;$('sJa').onclick=async()=>{$('sJa').disabled=true;try{await f();for(const d of document.querySelectorAll('dialog[open]'))d.close();sê('Uitgevee')}catch(e){sê(foutTeks(e))}$('sJa').disabled=false;teken()};$('dSeker').showModal()}
const datumOk=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1950'&&d<=vandag();

$('bMassa').onclick=()=>{$('mKg').value='';$('mDatum').value=vandag();massaD()};
const massaD=id=>{$('mDatum').max=vandag();$('dMassa').querySelector('.vee').hidden=!id;maak('dMassa',{rec:id})};
$('massaLys').onclick=ev=>{if(ev.target.id==='alles'){wysAlles=true;return tekenMassa()}const id=ev.target.closest('button[data-id]')?.dataset.id,x=id&&lys(ek,'massa').find(y=>y.id===id);if(x){$('mKg').value=nr(x.kg);$('mDatum').value=x.datum;massaD(id)}};
vorm('dMassa',{toets(){const kg=leesNr($('mKg').value),datum=$('mDatum').value;return!(kg>=25&&kg<=400)?{fout:'Vul ’n massa tussen 25 en 400 kg in, bv. 92,4.'}:!datumOk(datum)?{fout:'Kies vandag of ’n vroeër datum.'}:{kg:Math.round(kg*10)/10,datum}},
 async stoor({kg,datum}){const a=lys(ek,'massa'),ou=a.find(x=>x.id===oop.rec),r=ou?plek('massa').doc(ou.id):plek('massa').doc(),v={kg,datum,t:ou?.t||Date.now()};oop.rec=r.id;await weer(()=>r.set(v));await opdatPers(sorteer([...a.filter(x=>x.id!==r.id),{...v,id:r.id}]))}});
$('dMassa').querySelector('.vee').onclick=()=>{const id=oop.rec;seker(lys(ek,'massa')[0]?.id===id&&lys(ek,'massa').length>1?'Dit is jou beginmassa. Jou volgende massa word dan jou beginmassa, en jou vriende sal dit sien.':'Hierdie massa word uitgevee.',async()=>{const a=lys(ek,'massa').filter(x=>x.id!==id);await vee('massa',id);await opdatPers(a)})};

$('maVelde').innerHTML=Object.entries(MATE).map(([k,v])=>`<label class="v">${v}<input id="ma_${k}" type="text" inputmode="decimal" autocomplete="off"></label>`).join('');
const mateD=(x)=>{for(const k in MATE)$('ma_'+k).value=x?.[k]?nr(x[k]):'';$('maDatum').max=vandag();$('maDatum').value=x?.datum||vandag();$('dMate').querySelector('.vee').hidden=!x;maak('dMate',{rec:x?.id})};
$('bMate').onclick=()=>mateD();
$('mateLys').onclick=ev=>{if(ev.target.id==='alleMate'){wysMate=true;return tekenMate()}const id=ev.target.closest('[data-id]')?.dataset.id,x=id&&lys(ek,'mate').find(y=>y.id===id);if(x)mateD(x)};
vorm('dMate',{toets(){const v={datum:$('maDatum').value};let n=0;for(const k in MATE){const s=$('ma_'+k).value.trim();if(!s)continue;const c=leesNr(s);if(!(c>=10&&c<=250))return{fout:`Kyk weer na ${MATE[k].toLowerCase()}. Vul cm in, bv. 94,5.`};v[k]=Math.round(c*10)/10;n++}return!n?{fout:'Vul ten minste een maat in.'}:!datumOk(v.datum)?{fout:'Kies vandag of ’n vroeër datum.'}:v},
 async stoor(v){const ou=lys(ek,'mate').find(x=>x.id===oop.rec),r=ou?plek('mate').doc(ou.id):plek('mate').doc();oop.rec=r.id;await weer(()=>r.set({...v,t:ou?.t||Date.now()}))}});
$('dMate').querySelector('.vee').onclick=()=>{const id=oop.rec;seker('Hierdie mate word uitgevee.',()=>vee('mate',id))};

$('nTipes').innerHTML=Object.entries(TIPES).map(([k,v])=>`<label><input type="radio" name="tipe" id="nt_${k}" value="${k}">${v}</label>`).join('');
const notaD=id=>{$('nDatum').max=vandag();$('dNota').querySelector('.vee').hidden=!id;maak('dNota',{rec:id})};
$('bNota').onclick=()=>{$('nTeks').value='';$('nDatum').value=vandag();$('nt_kos').checked=true;notaD()};
$('notas').onclick=ev=>{const id=ev.target.closest('button[data-id]')?.dataset.id,x=id&&lys(ek,'notas').find(y=>y.id===id);if(x){$('nTeks').value=x.teks;$('nDatum').value=x.datum;($('nt_'+x.tipe)||$('nt_ander')).checked=true;notaD(id)}};
vorm('dNota',{toets(){const teks=$('nTeks').value.trim(),datum=$('nDatum').value;return!teks?{fout:'Skryf eers iets.'}:!datumOk(datum)?{fout:'Kies vandag of ’n vroeër datum.'}:{teks,datum,tipe:document.querySelector('[name=tipe]:checked')?.value||'ander'}},
 async stoor(v){const ou=lys(ek,'notas').find(x=>x.id===oop.rec),r=ou?plek('notas').doc(ou.id):plek('notas').doc();oop.rec=r.id;await weer(()=>r.set({...v,t:ou?.t||Date.now()}))}});
$('dNota').querySelector('.vee').onclick=()=>{const id=oop.rec;seker('Hierdie nota word uitgevee.',()=>vee('notas',id))};

$('fotoKnop').onclick=ev=>{const soort=ev.target.dataset.soort;if(soort)kiesLeer(1100,170e3,f=>{$('fvBeeld').src=f.img;$('fvTitel').textContent=soort==='voor'?'Nuwe voor-foto':'Nuwe na-foto';$('fDatum').value=$('fDatum').max=vandag();$('fWie').textContent=my().deel.fotos?'Jou vriende sal hierdie foto sien.':'Net jy sal hierdie foto sien.';maak('dFoto',{img:f.img,soort})})};
vorm('dFoto',{toets(){const datum=$('fDatum').value;return datumOk(datum)?{datum}:{fout:'Kies vandag of ’n vroeër datum.'}},
 async stoor({datum}){const r=oop.rec?plek('fotos').doc(oop.rec):plek('fotos').doc();oop.rec=r.id;await weer(()=>r.set({img:oop.img,soort:oop.soort,datum,t:Date.now()}));delete(keuse[ek]||{})[oop.soort==='voor'?'l':'r']}});

const pAv=()=>{$('pAv').innerHTML=avatar({naam:$('pNaam').value||'?',foto:oop.foto})};
function profiel(){if(my()&&!priv.klaar)return sê('Jou data laai nog. Probeer oor ’n oomblik weer.');const m=my(),d=m?.deel||{};$('pTitel').textContent=m?'Jou besonderhede':'Welkom! Wie is jy?';$('pNaam').value=m?.naam||'';$('pLengte').value=priv.lengte?String(priv.lengte).replace('.',','):'';$('pGeb').value=priv.gebore||'';$('pGeb').max=vandag();for(const k of[...SOORTE,'rang'])$('dl_'+k).checked=!!d[k];$('dProfiel').querySelector('.toe').hidden=!m;maak('dProfiel',{foto:m?.foto||''});pAv()}
$('dProfiel').oncancel=ev=>{if(!my()||besig)ev.preventDefault()};$('dProfiel').onclose=()=>{if(!my())profiel()};$('pNaam').oninput=pAv;
$('pKies').onclick=()=>kiesLeer(240,28e3,f=>{oop.foto=f.img;pAv()},true);
vorm('dProfiel',{toets(){const naam=$('pNaam').value.trim();let c=leesNr($('pLengte').value);if(c>0&&c<3)c*=100;const leeg=!$('pLengte').value.trim();return!naam?{fout:'Vul jou naam in.'}:!leeg&&!(c>=100&&c<=230)?{fout:'Vul jou lengte in cm in, bv. 178.'}:$('pGeb').value&&!(oud($('pGeb').value)>=13&&oud($('pGeb').value)<=110)?{fout:'Kyk weer na jou geboortedatum.'}:{naam,gebore:$('pGeb').value||null,cm:leeg?null:Math.round(c*10)/10}},
 async stoor({naam,cm,gebore}){const vorig=my()?.deel||{},nuut={};for(const k of[...SOORTE,'rang'])nuut[k]=$('dl_'+k).checked;
  await weer(()=>db.doc(`data/users/${ek}/profiel`).set({lengte:cm,gebore}));priv.lengte=cm;priv.gebore=gebore;
  const eers={};for(const s of SOORTE)eers[s]=!!vorig[s]&&nuut[s];eers.rang=nuut.rang;
  const vas=d=>({naam,foto:oop.foto||'',deel:d,lengte:d.massa?cm:null,bw:true,ouderdom:oud(gebore),begin:beginVan(lys(ek,'massa'),cm)||my()?.begin||null,persent:d.rang?rangPers(lys(ek,'massa'),cm):null,t:my()?.t||Date.now()});
  await stoorLid(vas(eers)); // eers toemaak wat privaat word, dan skuif, en laaste oopmaak wat gedeel word
  for(const s of SOORTE)if(!!vorig[s]!==nuut[s])await skuif(s,nuut[s]);
  if(SOORTE.some(s=>eers[s]!==nuut[s]))await stoorLid(vas(nuut));sinkSubs()}});

$('terug').onclick=()=>wys('vriende');
$('nav').onclick=ev=>{const b=ev.target.closest('button');if(b)wys(b.dataset.t)};

// ---------- begin ----------
const VELDE=['gTeks','pNaam','pLengte','pGeb','dl_massa','dl_mate','maDatum',...Object.keys(MATE).map(k=>'ma_'+k),'dl_fotos','dl_notas','dl_rang','mKg','mDatum','nTeks','nDatum','nt_kos','nt_oefening','nt_gevoel','nt_ander','fDatum'];
const val=e=>/checkbox|radio/.test(e.type)?e.checked:e.value;
async function begin(h){
 h=h&&h.v?h:null;const t=setTimeout(()=>{if(!my())$('wagTeks').textContent='Dit neem langer as gewoonlik. Kyk of jy internet het. Die app probeer aanhou.'},10000);
 const C=window.claude;if(!C?.use)return clearTimeout(t),wag('Maak die app in Claude oop om te begin.');
 const[d,user]=await Promise.all([C.use('db'),C.use('user')]);db=d;ek=await user?.id();
 if(!db||!ek){clearTimeout(t);return wag('Teken eers by Claude aan, en maak dan die app weer oop.')}
 if(await user.canEdit()===false){clearTimeout(t);return wag('Jy het nog net kyk-toegang. Vra die persoon wat jou genooi het om jou as Editor by te voeg.')}
 let klaar=false;luisterEie();
 db.collection('lede').onSnapshot(q=>{lede.clear();for(const l of kry(q))if(l.deel)lede.set(l.id,l);
  if(!my()){if(q.metadata.fromCache)return;clearTimeout(t);if(!$('dProfiel').open){$('wagTeks').textContent='';profiel();herstel()}return}
  clearTimeout(t);if(!klaar){klaar=true;wys(h?.tab||'ek',lede.has(h?.kyk)?h.kyk:null);herstel()}else{sinkSubs();teken()}ruimOp();
 },e=>{clearTimeout(t);wag('Die app kan nie nou jou groep se data kry nie. Maak dit toe en probeer weer.');stil(e)});
 function herstel(){if(!h)return;const o=h.oop;if(o?.id==='dProfiel'&&!$('dProfiel').open)profiel();for(const i in h.v){const e=$(i);typeof h.v[i]==='boolean'?e.checked=h.v[i]:e.value=h.v[i]}if(o?.id){oop=o;if(o.id==='dProfiel')pAv();if(o.id==='dFoto')$('fvBeeld').src=beeld(o.img);const v=$(o.id).querySelector('.vee');if(v)v.hidden=!o.rec;if(!$(o.id).open)$(o.id).showModal()}h=null}
}
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({tab,kyk,oop:oop.id&&$(oop.id).open?oop:null,v:Object.fromEntries(VELDE.map(i=>[i,val($(i))]))}));
hot?.ready?hot.ready(begin):begin(hot?.data);
}
