{
const $=i=>document.getElementById(i), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const MND=['Jan','Feb','Mrt','Apr','Mei','Jun','Jul','Aug','Sep','Okt','Nov','Des'], SOORTE=['massa','mate','fotos','notas'], MATE={middel:'Middel',heupe:'Heupe',bors:'Bors',arm:'Bo-arm',been:'Bobeen',nek:'Nek'}, TIPES={kos:'Kos',oefening:'Oefening',gevoel:'Hoe ek voel',ander:'Ander'};
const twee=n=>String(n).padStart(2,'0'), isoDag=d=>d.getFullYear()+'-'+twee(d.getMonth()+1)+'-'+twee(d.getDate()), vandag=()=>isoDag(new Date());
const dagMs=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c).getTime()};
const mooi=s=>{const[a,b,c]=String(s).split('-').map(Number);return c+' '+(MND[b-1]||'')+' '+a};
const nr=(n,d=1)=>Number(n).toFixed(d).replace('.',',');
const km=n=>{const x=Math.round(n*100);return nr(x/100,x%10?2:1)}; // massa: 94,3 of 91,45
const leesNr=s=>{const t=String(s).trim().replace(',','.');return /^\d+(\.\d+)?$/.test(t)?Number(t):NaN};
const beeld=s=>/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s||'')?s:'';
const avatar=l=>beeld(l?.foto)?`<img class="av" src="${l.foto}" alt="">`:`<span class="av" aria-hidden="true">${esc((l?.naam||'?').trim()[0].toUpperCase())}</span>`;

const oud=s=>{if(!s)return null;const[y,m,d]=s.split('-').map(Number),n=new Date();return n.getFullYear()-y-(n.getMonth()+1<m||(n.getMonth()+1===m&&n.getDate()<d)?1:0)};
let wysMate=false,maat='middel';
let db,ek,tab='ek',kyk=null,besig=false,gLim=60,gWag=null,wysAlles=false,keuse={},oop={},laasteGrootte=0;
const wagLys=new Map(), lede=new Map(), priv={lengte:null,gebore:null,doel:null,toer:false,rou:{},klaar:false}, eie={}, vd={}, subs={}, chat={}, gFotos=new Map();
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
const opdatPers=a=>{const m=my();if(!m)return;const persent=m.deel.rang?rangPers(a,priv.lengte):null,dp=m.deel.rang?doelPers(a):null,begin=m.bw?beginVan(a,priv.lengte):null;if(persent!==(m.persent??null)||dp!==(m.doelPers??null)||JSON.stringify(begin)!==JSON.stringify(m.begin??null))return stoorLid({persent,doelPers:dp,begin})};
let pry=Promise.resolve();
const stoorPriv=v=>pry=pry.catch(()=>{}).then(()=>{const o={...priv.rou,...v};return weer(()=>db.doc(`data/users/${ek}/profiel`).set(o)).then(()=>{priv.rou=o;Object.assign(priv,v)})});

// ---------- doelwit ----------
const DAG=864e5,naby0=(x,t=.05)=>Math.abs(x)<t;
// Die pad begin by die beginmassa, of by die massa toe die doelwit gestel is as die beginmassa klaar verby die mikpunt is.
function vord(a,d=priv.doel){if(!d||!a.length)return null;const nou=a[a.length-1].kg,s=d.rig==='op'?1:-1,b=a[0].kg,van=(d.kg-b)*s>0?b:(d.kg-(d.van??nou))*s>0?d.van??nou:nou,oor=Math.max(0,(d.kg-nou)*s),tot=Math.abs(d.kg-van);return{nou,van,oor,s,pers:oor<.05?100:Math.max(0,Math.min(99,Math.floor((tot-oor)/tot*100)))}}
const doelPers=a=>vord(a)?.pers??null;
// Tempo: beste reguit lyn deur die laaste 6 weke se massas.
function tempo(a){if(!a.length)return null;const t=dagMs(a[a.length-1].datum),b=a.filter(x=>t-dagMs(x.datum)<=42*DAG);if(b.length<2||t-dagMs(b[0].datum)<7*DAG)return null;const xs=b.map(x=>(dagMs(x.datum)-t)/DAG),mx=xs.reduce((p,c)=>p+c)/b.length,my_=b.reduce((p,c)=>p+c.kg,0)/b.length;let n=0,m=0;b.forEach((x,i)=>{n+=(xs[i]-mx)*(x.kg-my_);m+=(xs[i]-mx)**2});return m?n/m*7:null}
function voorspel(a,d=priv.doel){const v=vord(a,d),w=tempo(a);if(!v||v.oor<.05)return null;if(w==null)return{kort:true};if(w*v.s<.05)return{w,nie:true};const weke=v.oor/(w*v.s),t=dagMs(a[a.length-1].datum)+weke*7*DAG;return{w,t:weke>156?null:t,ver:weke>156,oud:Date.now()-dagMs(a[a.length-1].datum)>28*DAG,verby:t<dagMs(vandag())}}
const kgW=w=>nr(Math.abs(w),Math.abs(w)<.1?2:1)+' kg per week';
function tekenDoel(){
 const e=wie()===ek;$('blokDoel').hidden=!e;if(!e)return;const a=lys(ek,'massa'),d=priv.doel;
 if(!d){$('doel').innerHTML=`<p style="margin:0 0 12px">Stel ’n mikpunt. Die app wys dan hoe ver jy is en wanneer jy dit kan haal.</p><button class="hoof vol" id="bDoel">Stel my doelwit</button>`;$('bDoel').onclick=()=>doelD();return}
 const v=vord(a),p=voorspel(a);let h='';
 if(!v)h=`<p class="dg">${km(d.kg)} kg</p><p>Voeg jou massa by om jou vordering te sien.</p>`;
 else if(v.oor<.05)h=`<p class="dg">Doelwit bereik!</p><div class="balk"><i style="width:100%"></i></div><p>Jy het ${km(d.kg)} kg gehaal. Hou dit so, of stel ’n nuwe doelwit.</p>`;
 else{
  h=`<p class="dg">Nog ${km(v.oor)} kg ${v.s>0?'om op te tel':'oor'}</p><div class="balk"><i style="width:${Math.max(2,v.pers)}%"></i></div><div class="ends"><span>Begin ${km(v.van)}</span><b style="color:var(--ink)">${v.pers} %</b><span>Doel ${km(d.kg)}</span></div>`;
  h+=p.kort?'<p>Weeg nog ’n keer, minstens ’n week ná die eerste keer. Dan wys die app wanneer jy jou doelwit kan haal.</p>'
   :p.nie?`<p>Jou massa beweeg nou nie na jou doelwit toe nie, so daar is nog geen datum nie. Begin met een klein verandering hierdie week.</p>`
   :p.oud||p.verby?'<p>Jou laaste massa is te oud vir ’n goeie skatting. Weeg weer om ’n nuwe datum te kry.</p>'
   :p.ver?`<p>Jou tempo is ${kgW(p.w)}. So sal dit langer as drie jaar vat.</p>`
   :`<p>As jy so aangaan, met ${kgW(p.w)}, haal jy dit omtrent <b>${mooi(isoDag(new Date(p.t)))}</b>.</p><p class="sag klein">Dit is ’n skatting uit jou laaste 6 weke. ${v.s<0?'Gewigsverlies raak gewoonlik mettertyd stadiger.':'Spiergroei raak gewoonlik mettertyd stadiger.'}</p>`;
  if(d.datum){const n=Math.round((dagMs(d.datum)-dagMs(vandag()))/DAG),nodig=n>0?v.oor/(n/7):0;
   h+=n>0?`<p><b>${n} ${n===1?'dag':'dae'}</b> oor tot ${mooi(d.datum)}.${nodig>1?` Dit vra ${kgW(nodig)}, en meer as 1 kg per week is te vinnig. Kies liewer ’n later datum.`:p.t?(p.t<=dagMs(d.datum)+DAG?' Jy is op koers.':` Om dit betyds te haal, het jy ${kgW(nodig)} nodig.`):` Dit vra ${kgW(nodig)}.`}</p>`:'<p>Jou datum is verby. Kies gerus ’n nuwe een.</p>'}
 }
 $('doel').innerHTML=h+'<button class="vol" id="bDoel" style="margin-top:14px">Verander doelwit</button>';$('bDoel').onclick=()=>doelD();
}
function boodskap(a){ // wat die laaste weeg vir jou doelwit beteken
 if(a.length<2)return{k:'Goeie begin!',t:'Jou eerste massa is gestoor. Weeg volgende week weer, dan begin jou grafiek.'};
 const d=Math.round((a[a.length-1].kg-a[a.length-2].kg)*100)/100,op=priv.doel?.rig==='op',s=km(Math.abs(d))+' kg',b=bmiVan(a[a.length-1].kg,priv.lengte),v=vord(a);
 if(b&&b<18.5&&!op)return{k:'Gestoor',t:'Jou BMI is onder die gesonde reeks. Moenie verder probeer afneem nie, en praat met ’n dokter.'};
 if(!op&&vinnig(a))return{k:'Gestoor',t:'Jy verloor meer as 1,5 kg per week. Stadiger is gewoonlik veiliger. Praat gerus met ’n dokter of dieetkundige.'};
 if(v&&v.oor<.05)return{k:'Doelwit bereik!',t:'Jy het jou mikpunt gehaal. Vertel die groep, en besluit rustig wat volgende kom.'};
 if(naby0(d,.1))return{k:'Jy hou koers',t:'Jou massa is dieselfde as laas. Kyk ook na jou mate, want jou lyf kan verander terwyl die skaal stilstaan.'};
 if((d<0)!==op)return{k:'Mooi so!',t:`Jy is ${s} ${d<0?'ligter':'swaarder'} as laas, en dit is in die rigting van jou doelwit.`};
 return{k:'Goed dat jy geweeg het',t:`Jou massa is ${s} ${d>0?'op':'af'} van laas af. Water, sout en ’n groot ete laat dit maklik wissel. Een week bepaal niks nie, so gaan net aan.`};
}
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
 db.doc(`data/users/${ek}/profiel`).onSnapshot(s=>{const d=s.data();if(d){priv.lengte=d.lengte??null;priv.gebore=d.gebore??null;priv.doel=d.doel??null;priv.toer=!!d.toer;priv.rou=d}if(!s.metadata.fromCache)priv.klaar=true;teken();ruimOp();vraAan()},stil);
 for(const s of SOORTE){
  kPriv(s).onSnapshot(q=>{eie[s].p=kry(q);if(!q.metadata.fromCache)eie[s].pk=true;teken(s);ruimOp();vraAan()},stil);
  kGed(s).onSnapshot(q=>{eie[s].g=kry(q);if(!q.metadata.fromCache)eie[s].gk=true;teken(s);ruimOp();vraAan()},stil);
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
 const nuut=t!==tab||u!==kyk;tab=t;kyk=u;document.body.dataset.t=t;if(nuut){wysAlles=wysMate=false}
 $('wag').hidden=true;$('nav').hidden=false;
 $('persoon').hidden=!(t==='ek'||u);$('vriende').hidden=!(t==='vriende'&&!u);$('gesels').hidden=$('skryf').hidden=t!=='gesels';$('rang').hidden=t!=='rang';
 for(const b of $('nav').children)b.dataset.t===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
 sinkSubs();teken();if(nuut)$('main').scrollTop=0;if(t==='gesels')onder();
}
function teken(s){
 if(!my()||!$('wag').hidden)return;
 tekenWeek();tekenKeur();if(!$('persoon').hidden){if(!s){tekenKop()}if(!s||s==='massa'){tekenDoel();tekenMassa()}if(!s||s==='mate')tekenMate();if(!s||s==='fotos')tekenFotos();if(!s||s==='notas')tekenNotas()}
 if(!$('vriende').hidden){tekenStuur();tekenVriende()}if(!$('rang').hidden)tekenRang();if(!s)tekenChat();
}
function tekenKop(){
 const u=wie(),l=lede.get(u),e=u===ek;if(!l)return wys('vriende');
 $('terug').hidden=e;$('kop').innerHTML=avatar(l)+`<h1>${esc(l.naam)}${l.ouderdom!=null?`<small>${esc(l.ouderdom)} jaar oud</small>`:''}</h1>`+(e?'<button id="bProfiel">Verander</button>':'');
 for(const i of['bMassa','bMate','fotoKnop','bNota'])$(i).hidden=!e;if(e)$('bProfiel').onclick=()=>profiel();
}
const pol=(r,g)=>{const a=g*Math.PI/180;return[180+r*Math.sin(a),196-r*Math.cos(a)].map(x=>x.toFixed(1))};
function skaal(s,privaat,net){
 const lo=s?Math.max(0,Math.floor((Math.min(s.begin,s.nou)-6)/10)*10):60,hi=s?Math.ceil((Math.max(s.begin,s.nou)+6)/10)*10:120,g=k=>-78+(k-lo)/(hi-lo)*156;
 const stap=hi-lo>50?2:1,by=hi-lo>40?10:5;let h=`<path d="M${pol(182,-90)}A182 182 0 0 1 ${pol(182,90)}V212H-2z" fill="#0000"/><path d="M${pol(178,-88)}A178 178 0 0 1 ${pol(178,88)}L${pol(98,88)}A98 98 0 0 0 ${pol(98,-88)}Z" fill="#fff"/><path d="M${pol(178,-88)}A178 178 0 0 1 ${pol(178,88)}" fill="none" stroke="#111" stroke-width="4"/>`;
 for(let k=lo;k<=hi;k+=stap){const gr=k%by===0,a=pol(172,g(k)),b=pol(gr?150:161,g(k));h+=`<path d="M${a}L${b}" stroke="#111" stroke-width="${gr?3:1.5}"/>`;if(gr){const t=pol(136,g(k));h+=`<text x="${t[0]}" y="${+t[1]+5}" text-anchor="middle" font-size="15" font-weight="600" fill="#111">${k}</text>`}}
 if(s){if(Math.abs(s.begin-s.nou)>.05){const p=pol(189,g(s.begin)),a=pol(172,g(s.begin)),b=pol(148,g(s.begin));h+=`<path d="M${a}L${b}" stroke="#111" stroke-width="2" stroke-dasharray="3 4"/>`}
  h+=`<path d="M${pol(174,g(s.nou))}L${pol(92,g(s.nou)-3.500)}L${pol(92,g(s.nou)+3.500)}Z" fill="#d3203c"/><text x="180" y="178" text-anchor="middle" fill="currentColor" font-size="50" font-weight="700">${km(s.nou)}</text><text x="180" y="204" text-anchor="middle" fill="currentColor" font-size="16">${net?'kg aan die begin':'kg, begin '+km(s.begin)}</text>`}
 else h+=`<text x="180" y="170" text-anchor="middle" fill="currentColor" font-size="20" font-weight="600">${privaat?'Massa is':'Nog geen'}</text><text x="180" y="195" text-anchor="middle" fill="currentColor" font-size="20" font-weight="600">${privaat?'privaat':'massa nie'}</text>`;
 $('skaal').innerHTML=h;$('skaal').setAttribute('aria-label',s?`Skaal wys ${km(s.nou)} kg`:'Skaal sonder lesing');
}
function tekenMassa(){
 const u=wie(),e=u===ek,l=lede.get(u);if(!l)return;const pr=!e&&!l.deel?.massa,a=pr?[]:lys(u,'massa'),s=som(a),cm=e?priv.lengte:l.lengte;
 const bg=pr?l.begin:beginVan(a,cm),bb=bg&&bmiVan(bg.kg,bg.lengte);
 skaal(pr&&bg?{begin:bg.kg,nou:bg.kg}:s,pr,pr);const bmi=s?bmiVan(s.nou,cm):null,jonk=l.ouderdom!=null&&l.ouderdom<18,kat=bmi==null||jonk?'':bmi<18.5?'onder gesond':bmi<25?'gesond':bmi<30?'effens hoog':'hoog';
 $('syfers').hidden=pr&&!bg;$('syfers').innerHTML=pr?(bg?`<div><b>${bb?nr(bb):'–'}</b><span>begin-BMI</span></div><div><b>${bg.lengte?nr(bg.lengte,0):'–'} cm</b><span>lengte</span></div><div><b>–</b><span>opdaterings is privaat</span></div>`:''):`<div><b>${bmi==null?'–':nr(bmi)}</b><span>BMI${kat?', '+kat:''}</span></div><div><b>${s?km(Math.abs(s.verloor)):'–'} kg</b><span>${s&&s.verloor<-.05?'bygekom':'verloor'}</span></div><div><b>${s?nr(Math.abs(s.pers)):'–'} %</b><span>van beginmassa</span></div>`;
 $('beginLyn').innerHTML=bg?`Begin: <b>${km(bg.kg)} kg</b>${bb?`, BMI <b>${nr(bb)}</b>`:''}, ${esc(mooi(bg.datum))}`:'';
 $('blokMassa').hidden=pr;let n='';
 if(e&&!l.bw)n+='<div class="let"><b>Nuut:</b> jou vriende sien nou jou beginmassa en begin-BMI. Kies self of hulle jou opdaterings ook sien.<button class="hoof vol" id="bNuut" style="margin-top:10px">Kyk en stoor</button></div>';
 if(e&&jonk)n+='<div class="let">BMI-reekse vir volwassenes geld nie onder 18 nie. Praat met ’n dokter voor jy probeer afneem.</div>';
 if(e&&l.bw&&!priv.gebore&&priv.klaar)n+='<div class="let"><b>Nuut:</b> vul jou geboortedatum in om jou ouderdom te wys. Druk bo op “Verander”.</div>';
 if(e&&!cm)n+='<div class="let">Vul jou lengte in om jou BMI te sien. Druk bo op “Verander”.</div>';
 if(e&&!jonk&&bmi!=null&&bmi<18.5)n+='<div class="let"><b>Jou BMI is onder die gesonde reeks.</b> Moenie verder probeer afneem nie, en praat met ’n dokter.</div>';
 else if(e&&vinnig(a))n+='<div class="let">Jy verloor meer as 1,5 kg per week. Stadiger is gewoonlik veiliger. Praat gerus met ’n dokter of dieetkundige.</div>';
 $('let').innerHTML=n;if($('bNuut'))$('bNuut').onclick=()=>profiel();grafiek();
 const r=[...a].reverse(),w=wysAlles?r:r.slice(0,4);
 $('massaLys').innerHTML=w.map(x=>`<${e?'button':'div'} class="ry" data-id="${esc(x.id)}"><b>${km(x.kg)} kg</b><span class="sag">${esc(mooi(x.datum))}</span>${e?'<i>Verander</i>':''}</${e?'button':'div'}>`).join('')+(r.length>4&&!wysAlles?`<button class="vol" id="alles" style="margin-top:12px">Wys al ${r.length}</button>`:'')+(bmi!=null?'<p class="sag klein" style="margin-top:12px">BMI is ’n rowwe maatstaf vir volwassenes. Dit onderskei nie tussen spier en vet nie.</p>':'');
}
const vinnig=a=>{if(a.length<2)return false;const n=a[a.length-1],t=dagMs(n.datum),b=a.filter(x=>t-dagMs(x.datum)<=35*864e5)[0],w=(t-dagMs(b.datum))/6048e5;return w>=2&&(b.kg-n.kg)/w>1.5};
const grafiek=()=>{const u=wie(),s=lys(u,'massa'),d=u===ek?priv.doel:null,p=d&&voorspel(s);trek('graf',s.map(x=>({datum:x.datum,kg:x.kg})),'kg','massa',{doel:d?.kg,pad:p?.t&&!p.oud&&!p.verby?p:null})};
function trek(id,a,een,naam,o={}){
 const e=$(id),lees=$(id+'Lees'),W=e.clientWidth,H=230;if(!W)return;lees.textContent='';
 if(!a.length){e.innerHTML=`<text x="${W/2}" y="105" text-anchor="middle" style="font-size:16px">Die grafiek begin by die eerste massa.</text>`;return}
 const ks=a.map(x=>x.kg);if(o.doel)ks.push(o.doel);let lo=Math.min(...ks),hi=Math.max(...ks);const st=[1,2,5,10,20,50].find(s=>(hi-lo)/s<=4)||100;lo=Math.floor((lo-.2)/st)*st;hi=Math.ceil((hi+.2)/st)*st;
 const t0=dagMs(a[0].datum),ln=a[a.length-1],tl=dagMs(ln.datum),t1=o.pad?Math.min(o.pad.t,tl+Math.max(28*DAG,tl-t0)):tl,L=38,R=W-16,Xt=t=>t1===t0?(L+R)/2:L+8+(t-t0)/(t1-t0)*(R-L-8),X=x=>Xt(dagMs(x.datum)),Y=k=>14+(hi-k)/(hi-lo)*(H-50);let h='';
 for(let k=lo;k<=hi+.01;k+=st)h+=`<path d="M${L} ${Y(k)}H${R}" stroke="var(--lyn)"/><text x="${L-6}" y="${Y(k)+4}" text-anchor="end">${k}</text>`;
 h+=`<text x="${t1===t0?(L+R)/2:L+8}" y="${H-10}" text-anchor="${t1===t0?'middle':'start'}">${mooi(a[0].datum)}</text>`+(t1!==t0?`<text x="${R}" y="${H-10}" text-anchor="end">${mooi(isoDag(new Date(t1)))}</text>`:'');
 if(o.doel)h+=`<path d="M${L} ${Y(o.doel)}H${R}" stroke="var(--groen)" stroke-width="3"/><text x="${L+8}" y="${Y(o.doel)+(o.doel<=ln.kg?-7:17)}" style="fill:var(--ink);font-weight:600">Doel ${km(o.doel)}</text>`;
 if(o.pad)h+=`<path d="M${X(ln)} ${Y(ln.kg)}L${Xt(t1)} ${Y(ln.kg+o.pad.w*(t1-tl)/(7*DAG))}" stroke="var(--blou)" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>`;
 h+=`<polyline points="${a.map(x=>X(x).toFixed(1)+','+Y(x.kg).toFixed(1)).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
 a.forEach((x,i)=>{if(a.length<40||i===a.length-1)h+=`<circle cx="${X(x)}" cy="${Y(x.kg)}" r="${i===a.length-1?7:4}" fill="var(${i===a.length-1?'--rooi':'--ink'})" stroke="var(--bg)" stroke-width="2"/>`});
 e.innerHTML=h+'<circle class="gm" r="9" fill="none" stroke="var(--rooi)" stroke-width="3" visibility="hidden"/>';
 if(a.length>1)lees.textContent=`Raak aan die grafiek om ’n dag se ${naam} te sien.${o.pad?' Die blou stippellyn wys waarheen jy op pad is.':''}`;
 e.onpointerdown=e.onpointermove=ev=>{const x=ev.clientX-e.getBoundingClientRect().left,n=a.reduce((p,c)=>Math.abs(X(c)-x)<Math.abs(X(p)-x)?c:p),m=e.querySelector('.gm');m.setAttribute('cx',X(n));m.setAttribute('cy',Y(n.kg));m.setAttribute('visibility','visible');lees.textContent=`${mooi(n.datum)}: ${een==='kg'?km(n.kg):nr(n.kg)} ${een}`};
}
const mateReeks=(a,k)=>a.filter(x=>x[k]>0).map(x=>({datum:x.datum,kg:x[k]}));
const grafiek2=()=>{const s=mateReeks(lys(wie(),'mate'),maat);if(!$('mateGraf').hidden)trek('graf2',s,'cm',MATE[maat].toLowerCase())};
const vonk=s=>{const k=s.map(x=>x.kg),lo=Math.min(...k),sp=Math.max(...k)-lo||1,t0=dagMs(s[0].datum),st=dagMs(s[s.length-1].datum)-t0||1,P=s.map(x=>[s.length<2?50:(dagMs(x.datum)-t0)/st*100,k.length<2||sp===1&&Math.max(...k)===lo?20:36-(x.kg-lo)/sp*32]),l=P[P.length-1];return`<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polyline points="${P.map(p=>p.map(n=>n.toFixed(1)).join()).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><path d="M${l[0]} ${l[1]}h.01" stroke="var(--rooi)" stroke-width="9" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`};
function tekenMate(){
 const u=wie(),e=u===ek,l=lede.get(u);if(!l)return;if(!e&&!l.deel?.mate){$('mate').innerHTML=geheim(l);$('mateGraf').hidden=true;$('mateLys').innerHTML='';return}
 const a=lys(u,'mate'),ks=Object.keys(MATE).filter(k=>mateReeks(a,k).length);
 if(!ks.length){$('mate').innerHTML=`<p class="sag">${e?'Meet jou middel, heupe en ander plekke. So sien jy vordering al staan die skaal stil.':'Nog geen mate nie.'}</p>`;$('mateGraf').hidden=true;$('mateLys').innerHTML='';return}
 if(!ks.includes(maat))maat=ks[0];const cm=e?priv.lengte:l.begin?.lengte,md=mateReeks(a,'middel').pop(),v=md&&cm?md.kg/cm:null;
 $('mate').innerHTML='<div id="mateRooster">'+ks.map(k=>{const s=mateReeks(a,k),n=s[s.length-1].kg,d=Math.round((n-s[0].kg)*10)/10;return`<button class="mt" data-k="${k}" aria-pressed="${k===maat}"><span>${MATE[k]}</span><b>${nr(n)} cm</b>${vonk(s)}<em>${s.length<2?'Eerste meting':d>0?'+'+nr(d)+' sedert begin':d<0?'−'+nr(-d)+' sedert begin':'Dieselfde as begin'}</em></button>`}).join('')+'</div>'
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
// Die vriende wat genooi word. 'n Naam verdwyn uit die waglys sodra daardie vriend homself ingevul het.
const GROEP=['Durandt','Wynand','Markus','Jaco'],eerste=n=>String(n||'').trim().toLowerCase().split(/\s+/)[0];
const ope=()=>{const g=new Set([...lede.values()].map(l=>eerste(l.naam)));return GROEP.filter(n=>!g.has(n.toLowerCase()))};
function tekenVriende(){
 const a=orde().filter(l=>l.id!==ek),w=ope().slice(0,Math.max(0,GROEP.length-a.length));
 $('vLys').innerHTML=a.map(l=>{const s=l.deel?.massa?som(lys(l.id,'massa')):null;return`<button class="kaart" data-u="${esc(l.id)}">${avatar(l)}<div><b>${esc(l.naam)}</b><span>${!l.deel?.massa?(l.begin?`Begin: ${km(l.begin.kg)} kg. Opdaterings is privaat`:'Nog geen beginmassa nie'):!s?'Nog geen massa nie':s.verloor>.05?`${km(s.verloor)} kg verloor`:'Aan die gang'}</span></div><span aria-hidden="true">›</span></button>`}).join('')+(w.length?w.map(n=>`<div class="kaart wag">${avatar({naam:n})}<div><b>${esc(n)}</b><span>${wagLys.has(eerste(n))?`Begin: ${km(wagLys.get(eerste(n)).kg)} kg${wagLys.get(eerste(n)).lengte?`, ${esc(String(wagLys.get(eerste(n)).lengte).replace('.',','))} cm`:''}. `:''}Nog nie aangesluit nie${baas&&wagIdx[eerste(n)]?`. ${esc(wagIdx[eerste(n)])} fotos wag vir sy goedkeuring`:''}</span></div></div>`).join('')+'<div class="leeg">Die eienaar van die app nooi hulle met “Share”, per e-pos, as <b>Editor</b>. Hulle kies dan self hul naam.</div>':'');
}
$('vLys').onclick=ev=>{const u=ev.target.closest('[data-u]')?.dataset.u;if(u)wys('vriende',u)};
let rs='persent';
$('rKies').onclick=ev=>{const k=ev.target.dataset.r;if(k){rs=k;tekenRang()}};
function tekenRang(){
 const D=rs==='doelPers',a=orde(),m=a.filter(l=>l.deel?.rang&&l[rs]>0).sort((x,y)=>y[rs]-x[rs]),o=a.filter(l=>!m.includes(l)),top=D?100:m[0]?.persent||1,pl=l=>1+m.filter(x=>x[rs]>l[rs]).length;
 for(const b of $('rKies').children)b.setAttribute('aria-pressed',b.dataset.r===rs);
 $('rTeks').textContent=D?'Wie is die verste op pad na sy eie doelwit?':'Wie het die meeste persent van sy beginmassa verloor?';
 $('rLys').innerHTML=m.map(l=>`<div class="wen"><strong class="p${pl(l)}">${pl(l)}</strong>${avatar(l)}<div><b>${esc(l.naam)}</b><div class="balk"><i style="width:${Math.min(100,Math.max(4,l[rs]/top*100))}%"></i></div></div><em>${nr(l[rs],D?0:1)} %</em></div>`).join('')
 +o.map(l=>`<div class="wen"><strong>–</strong>${avatar(l)}<div><b>${esc(l.naam)}</b><span class="sag klein">${!l.deel?.rang?'Nie op die ranglys nie':D&&l.doelPers==null?'Nog geen doelwit nie':'Aan die gang'}</span></div><em></em></div>`).join('')
 +`<p class="sag klein" style="margin-top:16px">${D?'Hierdie lys is regverdig vir almal, of jy nou gewig verloor of spiere bou. Die app wys niemand se mikpunt nie.':'Jy kom op die lys sodra jy twee keer geweeg en afgeneem het. Die lys tel net tot by ’n gesonde BMI van 18,5.'}</p>`+(m.some(l=>l.id!==ek)?'<button class="hoof vol" id="moedig" style="margin-top:14px">Moedig die groep aan</button>':'');
 if($('moedig'))$('moedig').onclick=()=>{wys('gesels');$('gTeks').focus()};
}

// ---------- gesels ----------
let gesien=0;try{gesien=+localStorage.getItem('gesien')||0}catch{}
const naby=()=>{const m=$('main');return m.scrollHeight-m.scrollTop-m.clientHeight<140}, onder=()=>{$('main').scrollTop=1e9};
const alles=()=>Object.entries(chat).flatMap(([u,c])=>c.b.map(b=>({...b,u}))).sort((a,b)=>a.t-b.t);
const io=new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){io.unobserve(x.target);laaiF(x.target)}},{root:$('main'),rootMargin:'300px'});
async function laaiF(i){const k=i.dataset.f;if(!gFotos.has(k)){try{const[u,f]=k.split('|'),s=await weer(()=>db.doc(`gesels/${u}/foto/${f}`).get());if(!s.exists)return;gFotos.set(k,beeld(s.data().img))}catch(e){return stil(e)}}i.src=gFotos.get(k)}
function tekenChat(){
 tekenWeek();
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
let baas=false,leerKlaar,leerBesig=false;$('leer').addEventListener('cancel',()=>{leerBesig=false});
function kiesLeer(maks,grens,f,vierkant){leerKlaar={maks,grens,f,vierkant};leerBesig=true;$('leer').value='';$('leer').click()}
$('leer').onchange=async ev=>{leerBesig=false;const l=ev.target.files[0],k=leerKlaar;if(!l)return;sê('Foto word voorberei…');
 try{const b=await createImageBitmap(l,{imageOrientation:'from-image'}).catch(()=>new Promise((ja,nee)=>{const i=new Image();i.onload=()=>ja(i);i.onerror=nee;i.src=URL.createObjectURL(l)}));
  let m=k.maks,q=.82,uit;const min=Math.min(b.width,b.height),sw=k.vierkant?min:b.width,sh=k.vierkant?min:b.height;
  for(let i=0;i<9;i++){const s=Math.min(1,m/Math.max(sw,sh)),c=document.createElement('canvas');c.width=Math.round(sw*s);c.height=Math.round(sh*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,(b.width-sw)/2,(b.height-sh)/2,sw,sh,0,0,c.width,c.height);uit=c.toDataURL('image/jpeg',q);if(uit.length<k.grens)break;q>.6?q-=.08:m*=.85}
  stilRooster();k.f({img:uit,verh:sw/sh})}catch{sê('Hierdie foto kan nie oopmaak nie. Kies asseblief ’n JPG- of PNG-foto.')}};

// ---------- dialoë ----------
for(const b of document.querySelectorAll('.toe'))b.onclick=()=>b.closest('dialog').close();
function vorm(id,f){const d=$(id),fm=d.querySelector('form');fm.onsubmit=async ev=>{ev.preventDefault();if(besig)return;const er=fm.querySelector('.fout'),k=fm.querySelector('.hoof'),t=k.textContent;er.textContent='';const x=f.toets();if(x.fout){er.textContent=x.fout;er.scrollIntoView({block:'nearest'});return}besig=true;k.disabled=true;k.textContent='Stoor tans…';
 try{await f.stoor(x);d.close();f.na?f.na():sê('Gestoor')}catch(e){er.textContent=foutTeks(e)}besig=false;k.disabled=false;k.textContent=t;teken()};
}
const maak=(id,c={})=>{oop={id,...c};const d=$(id),f=d.querySelector('.fout');if(f)f.textContent='';if(!d.open)d.showModal()};
function seker(t,f){$('sTeks').textContent=t;$('sJa').onclick=async()=>{$('sJa').disabled=true;try{await f();for(const d of document.querySelectorAll('dialog[open]'))d.close();sê('Uitgevee')}catch(e){sê(foutTeks(e))}$('sJa').disabled=false;teken()};$('dSeker').showModal()}
const datumOk=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1950'&&d<=vandag();

$('bMassa').onclick=()=>{$('mKg').value='';$('mDatum').value=vandag();massaD()};
const massaD=id=>{$('mDatum').max=vandag();$('dMassa').querySelector('.vee').hidden=!id;maak('dMassa',{rec:id})};
$('massaLys').onclick=ev=>{if(ev.target.id==='alles'){wysAlles=true;return tekenMassa()}const id=ev.target.closest('button[data-id]')?.dataset.id,x=id&&lys(ek,'massa').find(y=>y.id===id);if(x){$('mKg').value=km(x.kg);$('mDatum').value=x.datum;massaD(id)}};
vorm('dMassa',{toets(){const kg=leesNr($('mKg').value),datum=$('mDatum').value;return!(kg>=25&&kg<=400)?{fout:'Vul ’n massa tussen 25 en 400 kg in, bv. 92,4.'}:!datumOk(datum)?{fout:'Kies vandag of ’n vroeër datum.'}:{kg:Math.round(kg*100)/100,datum}},
 async stoor({kg,datum}){const a=lys(ek,'massa'),ou=a.find(x=>x.id===oop.rec),r=ou?plek('massa').doc(ou.id):plek('massa').doc(),v={kg,datum,t:ou?.t||Date.now()};oop.rec=r.id;await weer(()=>r.set(v));const n=sorteer([...a.filter(x=>x.id!==r.id),{...v,id:r.id}]);await opdatPers(n);oop.b=!ou&&n[n.length-1].id===r.id?boodskap(n):null;oop.n=n},na(){oop.b?klaarD(oop.b,oop.n):sê('Gestoor')}});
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
function profiel(){if(my()&&!priv.klaar)return sê('Jou data laai nog. Probeer oor ’n oomblik weer.');const m=my(),d=m?.deel||{};$('pTitel').textContent=m?'Jou besonderhede':'Welkom! Wie is jy?';$('pNaam').value=m?.naam||'';$('pLengte').value=priv.lengte?String(priv.lengte).replace('.',','):'';$('pGeb').value=priv.gebore||'';$('pGeb').max=vandag();for(const k of[...SOORTE,'rang'])$('dl_'+k).checked=!!d[k];$('dProfiel').querySelector('.toe').hidden=!m;const nk=m||baas?[]:ope();$('pName').hidden=!nk.length;$('pName').innerHTML=nk.map(n=>`<button type="button" data-n="${esc(n)}">${esc(n)}</button>`).join('');$('pBegL').hidden=!!m;$('pBegin').value='';$('pBegW').hidden=true;maak('dProfiel',{foto:m?.foto||''});pAv()}
$('dProfiel').oncancel=ev=>{if(!my()||besig)ev.preventDefault()};$('dProfiel').onclose=()=>{if(!my())profiel();else vraAan()};$('pName').onclick=ev=>{const n=ev.target.dataset.n;if(n){$('pNaam').value=n;pAv();const w=wagLys.get(eerste(n));$('pBegin').value=w?km(w.kg):'';$('pLengte').value=w?.lengte?String(w.lengte).replace('.',','):'';$('pBegW').hidden=!w;for(const b of $('pName').children)b.setAttribute('aria-pressed',b===ev.target)}};$('pNaam').oninput=pAv;
$('pKies').onclick=()=>kiesLeer(240,28e3,f=>{oop.foto=f.img;pAv()},true);
vorm('dProfiel',{toets(){const naam=$('pNaam').value.trim();let c=leesNr($('pLengte').value);if(c>0&&c<3)c*=100;const leeg=!$('pLengte').value.trim(),bs=my()?'':$('pBegin').value.trim(),bk=leesNr(bs);return!naam?{fout:'Vul jou naam in.'}:bs&&!(bk>=25&&bk<=400)?{fout:'Vul ’n beginmassa tussen 25 en 400 kg in, bv. 92,4.'}:!leeg&&!(c>=100&&c<=230)?{fout:'Vul jou lengte in cm in, bv. 178.'}:$('pGeb').value&&!(oud($('pGeb').value)>=13&&oud($('pGeb').value)<=110)?{fout:'Kyk weer na jou geboortedatum.'}:{naam,bk:bs?Math.round(bk*100)/100:null,gebore:$('pGeb').value||null,cm:leeg?null:Math.round(c*10)/10}},
 async stoor({naam,cm,gebore,bk}){const vorig=my()?.deel||{},nuut={};for(const k of[...SOORTE,'rang'])nuut[k]=$('dl_'+k).checked;
  await stoorPriv({lengte:cm,gebore});
  let ml=lys(ek,'massa');if(bk&&!ml.length){const w=wagLys.get(eerste(naam)),x={kg:bk,datum:w?.kg===bk?w.datum:vandag(),t:Date.now()};oop.mid??=kPriv('massa').doc().id;await weer(()=>kPriv('massa').doc(oop.mid).set(x));ml=[{...x,id:oop.mid}]}
  const eers={};for(const s of SOORTE)eers[s]=!!vorig[s]&&nuut[s];eers.rang=nuut.rang;
  const vas=d=>({naam,foto:oop.foto||'',deel:d,lengte:d.massa?cm:null,bw:true,ouderdom:oud(gebore),begin:beginVan(ml,cm)||my()?.begin||null,persent:d.rang?rangPers(ml,cm):null,doelPers:d.rang?doelPers(ml):null,t:my()?.t||Date.now()});
  await stoorLid(vas(eers)); // eers toemaak wat privaat word, dan skuif, en laaste oopmaak wat gedeel word
  for(const s of SOORTE)if(!!vorig[s]!==nuut[s])await skuif(s,nuut[s]);
  if(SOORTE.some(s=>eers[s]!==nuut[s]))await stoorLid(vas(nuut));sinkSubs()}});

$('terug').onclick=()=>wys('vriende');
$('nav').onclick=ev=>{const b=ev.target.closest('button');if(b)wys(b.dataset.t)};

// ---------- rondleiding ----------
const TOER=[['Weeg een keer per week','Van Vrydag af vra die app vir jou massa en mate. Vul dit op een plek in, en die app teken self jou grafieke.','M4 5h16v15H4zM8 9a5.500 5.500 0 0 1 8 0l-2.500 2.500h-3zM12 11.500l1.500-2.500'],['Jy besluit wat ander sien','Jou beginmassa, lengte en ouderdom wys altyd. Jou opdaterings, mate, fotos en notas bly privaat totdat jy hulle by “Verander” aanskakel.','M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3M12 15v2'],['Moedig mekaar aan','Gesels met die groep, stuur fotos, en kyk op die ranglys hoe almal vorder. Druk “Hulp” heel bo om hierdie weer te sien.','M4 4h16v12H10l-5 4v-4H4zM8 9h8M8 12h5']];
let tn=0;const toerT=()=>{const t=TOER[tn];$('tPrent').innerHTML=`<path d="${t[2]}"/>`;$('tTitel').textContent=t[0];$('tTeks').textContent=t[1];$('tNr').textContent=`${tn+1} van ${TOER.length}`;$('tVolg').textContent=tn<TOER.length-1?'Volgende':'Begin'};
const toer=()=>{tn=0;toerT();maak('dToer')};$('bHulp').onclick=toer;
$('tVolg').onclick=()=>{if(++tn<TOER.length)toerT();else $('dToer').close()};
$('dToer').onclose=()=>{const n=!priv.toer;priv.toer=true;if(n&&priv.klaar)stoorPriv({toer:true}).catch(stil);vraAan()};

// ---------- doelwit-vorm ----------
const DTIP={verloor:'Gewig verloor',spiere:'Spiere bou',albei:'Albei: vet verloor en spiere bou'};
$('dTipes').innerHTML=Object.entries(DTIP).map(([k,v])=>`<label><input type="radio" name="dtip" id="dt_${k}" value="${k}">${v}</label>`).join('');
const dTip=()=>document.querySelector('[name=dtip]:checked')?.value||'verloor',nouKg=()=>lys(ek,'massa').at(-1)?.kg;
const dWenk=()=>{const n=nouKg(),t=dTip();$('dWenk').textContent=t==='spiere'?(n?`Jy weeg nou ${km(n)} kg. Kies ’n mikpunt bo dit. Spiere bou stadig, so begin klein.`:'Spiere bou stadig, so begin met ’n klein mikpunt.'):n?`Jy weeg nou ${km(n)} kg. ’n Goeie eerste mikpunt is 5 % minder: ${km(n*.95)} kg.`:'’n Goeie eerste mikpunt is 5 % minder as wat jy nou weeg.'};
$('dTipes').onchange=dWenk;
function doelD(){const d=priv.doel;$('dt_'+(d?.soort in DTIP?d.soort:'verloor')).checked=true;$('dKg').value=d?km(d.kg):'';$('dDat').min=vandag();$('dDat').value=d?d.datum||'':vandag()<'2027-12-01'?'2027-12-27':'';$('dDoel').querySelector('.vee').hidden=!d;dWenk();maak('dDoel')}
vorm('dDoel',{toets(){const kg=Math.round(leesNr($('dKg').value)*100)/100,soort=dTip(),datum=$('dDat').value||null,n=nouKg(),cm=priv.lengte,d=priv.doel,self=d&&d.kg===kg&&d.soort===soort;
  if(oud(priv.gebore)!=null&&oud(priv.gebore)<18)return{fout:'Onder 18 moet ’n dokter eers saam met jou ’n mikpunt kies.'};
  if(!(kg>=25&&kg<=400))return{fout:'Vul ’n mikpunt in kg in, bv. 90.'};
  if(cm&&bmiVan(kg,cm)<18.5)return{fout:`Dit is onder die gesonde reeks vir jou lengte. Kies ${nr(Math.ceil(18.5*(cm/100)**2*10)/10)} kg of meer.`};
  if(datum&&datum<=vandag()&&datum!==d?.datum)return{fout:'Kies ’n datum in die toekoms, of los dit leeg.'};
  if(!self&&n&&soort==='verloor'&&kg>=n)return{fout:`Jy weeg nou ${km(n)} kg. Kies ’n laer mikpunt.`};
  if(!self&&n&&soort==='spiere'&&kg<=n)return{fout:`Jy weeg nou ${km(n)} kg. Kies ’n hoër mikpunt.`};
  return{kg,soort,datum,van:self?d.van??null:n??null,rig:self?d.rig:soort==='spiere'||soort==='albei'&&n&&kg>n?'op':'af'}},
 async stoor(v){await stoorPriv({doel:v});await opdatPers(lys(ek,'massa'))}});
$('dDoel').querySelector('.vee').onclick=()=>seker('Jou doelwit word verwyder. Jou massas bly.',async()=>{await stoorPriv({doel:null});await opdatPers(lys(ek,'massa'))});
$('dDoel').onclose=()=>{onthou('doelUit',vryd());vraAan()};

// ---------- weeklikse vraag ----------
// Die week begin Vrydag. Vrydag, Saterdag en Sondag vra die app elke dag; daarna net die eerste keer wat dit oopmaak.
const vryd=(n=new Date())=>isoDag(new Date(n.getFullYear(),n.getMonth(),n.getDate()-(n.getDay()+2)%7)),weekSl=()=>(new Date().getDay()+2)%7<3?vandag():vryd();
const geh={},onthou=(k,v)=>{geh[k]=v;try{localStorage.setItem(k,v)}catch{}},haal=k=>{try{return localStorage.getItem(k)||geh[k]}catch{return geh[k]}};
const weekOop=()=>!!my()&&![...lys(ek,'massa'),...lys(ek,'mate')].some(x=>x.datum>=vryd());
const gelaai=()=>my()&&priv.klaar&&['massa','mate'].every(s=>eie[s].pk&&eie[s].gk);
function tekenWeek(){$('weekVraag').hidden=!(gelaai()&&wie()===ek&&weekOop());$('bHulp').hidden=!my()}
let vT;function vraAan(){clearTimeout(vT);vT=setTimeout(()=>{ // een vraag op 'n slag
 if(!gelaai()||!$('wag').hidden||besig||leerBesig||document.querySelector('dialog[open]')||document.visibilityState!=='visible'||$('gTeks').value||gWag)return;
 if(!priv.toer)return toer();
 if(!priv.doel&&haal('doelUit')!==vryd())return doelD();
 if(weekOop()&&haal('weekUit')!==weekSl())weekD()},350)}
$('wVelde').innerHTML=Object.entries(MATE).map(([k,v])=>`<label class="v">${v}<input id="wm_${k}" type="text" inputmode="decimal" autocomplete="off"></label>`).join('');
function weekD(){const g=lys(ek,'mate');$('wKg').value='';$('wKg').placeholder=nouKg()?'laas '+km(nouKg()):'bv. 92,4';for(const k in MATE){const l=mateReeks(g,k).at(-1);$('wm_'+k).value='';$('wm_'+k).placeholder=l?'laas '+nr(l.kg):''}$('wTeks').value='';$('wGroep').checked=true;maak('dWeek',{ids:{}})}
vorm('dWeek',{toets(){const s=$('wKg').value.trim(),v={kg:null,mate:{},teks:$('wTeks').value.trim(),groep:$('wGroep').checked};if(s){const kg=leesNr(s);if(!(kg>=25&&kg<=400))return{fout:'Vul ’n massa tussen 25 en 400 kg in, bv. 92,4.'};v.kg=Math.round(kg*100)/100}
  for(const k in MATE){const m=$('wm_'+k).value.trim();if(!m)continue;const c=leesNr(m);if(!(c>=10&&c<=250))return{fout:`Kyk weer na ${MATE[k].toLowerCase()}. Vul cm in, bv. 94,5.`};v.mate[k]=Math.round(c*10)/10}
  return v.kg||Object.keys(v.mate).length?v:{fout:'Vul jou massa of ten minste een maat in.'}},
 async stoor(v){const i=oop.ids??={},t=i.t??=Date.now(),datum=vandag(),a=lys(ek,'massa'),nuwe=s=>i[s]??=plek(s).doc().id;let n=a;
  if(v.kg){const x={kg:v.kg,datum,t};await weer(()=>plek('massa').doc(nuwe('massa')).set(x));n=sorteer([...a.filter(y=>y.id!==i.massa),{...x,id:i.massa}])}
  if(Object.keys(v.mate).length)await weer(()=>plek('mate').doc(nuwe('mate')).set({...v.mate,datum,t}));
  if(v.teks){await weer(()=>plek('notas').doc(nuwe('notas')).set({teks:v.teks,datum,tipe:'gevoel',t}));if(v.groep){i.b??=db.collection(`gesels/${ek}/b`).doc().id;await weer(()=>db.doc(`gesels/${ek}/b/${i.b}`).set({t,teks:v.teks}))}}
  if(v.kg)await opdatPers(n);oop.n=n;oop.b=v.kg?boodskap(n):{k:'Mate gestoor',t:'Jou grafieke is bygewerk. Voeg jou massa by wanneer jy weer by ’n skaal is.'}},
 na(){klaarD(oop.b,oop.n)}});
$('dWeek').onclose=()=>onthou('weekUit',weekSl());
function klaarD(b,n){$('kTitel').textContent=b.k;const p=voorspel(n);$('kTeks').textContent=b.t+(p?.t&&!p.oud&&!p.verby?` As jy so aangaan, haal jy jou doelwit omtrent ${mooi(isoDag(new Date(p.t)))}.`:'');$('dKlaar').showModal()}
$('kGraf').onclick=()=>{$('dKlaar').close();wys('ek');$('blokDoel').scrollIntoView({block:'start'})};
$('bWeek').onclick=weekD;
setInterval(()=>{if(my())tekenWeek()},60000);
document.addEventListener('visibilitychange',()=>vraAan());
{const n=new Date(),d=new Date(n.getFullYear(),n.getMonth(),n.getDate()+((5-n.getDay()+7)%7)),k=isoDag(d).replace(/-/g,'');
$('kal').href='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Saam ligter: Hoe was julle week?',dates:`${k}T150000/${k}T151500`,ctz:'Africa/Johannesburg',recur:'RRULE:FREQ=WEEKLY;BYDAY=FR',details:'Maak Saam ligter oop, weeg, en vertel die groep hoe jou week was.'})}

// ---------- fotos wat op goedkeuring wag ----------
// Die eienaar hou 'n vriend se fotos privaat (wagIdx tel hulle), en stuur dit na daardie vriend se eie posbus sodra hy aangesluit het.
// Net die vriend self en die eienaar kan die posbus lees. Die groep sien niks voordat die vriend dit goedkeur nie.
let wagIdx={},pos=[];
const wagK=n=>db.collection(`data/users/${ek}/lists/wag-${n}`),wagD=()=>db.doc(`data/users/${ek}/wagfotos`),posK=u=>db.collection(`pos/${u}/fotos`);
function luisterPos(){
 posK(ek).onSnapshot(q=>{pos=sorteer(kry(q));tekenKeur()},stil);
 if(baas)wagD().onSnapshot(s=>{wagIdx=s.data()||{};teken()},stil);
}
function tekenStuur(){
 const r=baas?[...lede.values()].filter(l=>l.id!==ek&&wagIdx[eerste(l.naam)]>0):[];
 $('vStuur').innerHTML=r.map(l=>`<div class="let"><b>${esc(l.naam)} het aangesluit.</b> Stuur sy ${esc(wagIdx[eerste(l.naam)])} fotos vir hom om goed te keur. Net hy sien dit.<button class="hoof vol" data-s="${esc(l.id)}" style="margin-top:10px">Stuur vir ${esc(l.naam)}</button></div>`).join('');
}
$('vStuur').onclick=async ev=>{const k=ev.target,u=k.dataset.s;if(!u||k.disabled)return;const n=eerste(lede.get(u).naam);k.disabled=true;k.textContent='Stuur tans…';
 try{const q=await weer(()=>wagK(n).get());for(const d of q.docs)await weer(()=>posK(u).doc(d.id).set({...d.data()}));for(const d of q.docs)await weer(()=>wagK(n).doc(d.id).delete());const o={...wagIdx};delete o[n];await weer(()=>wagD().set(o));sê('Gestuur. Hy kan dit nou goedkeur.')}catch(e){sê(foutTeks(e));k.disabled=false;k.textContent='Probeer weer'}};
function tekenKeur(){
 const e=$('keur');e.hidden=!(pos.length&&my()&&wie()===ek);if(e.hidden)return;const d=my().deel.fotos;
 e.innerHTML=`<b>Keur jou fotos goed</b><p>Hierdie ${pos.length} ${pos.length===1?'foto is':'fotos is'} vir jou gestuur. Die groep sien dit nog nie.</p><div class="strook">${pos.map(x=>`<button data-p="${esc(x.id)}"><img src="${beeld(x.img)}" alt="">${soortN(x)}, ${esc(mooi(x.datum))}</button>`).join('')}</div><div class="onder">${d?'<button class="hoof" data-k="privaat">Keur goed (die groep sien jou fotos)</button>':'<button class="hoof" data-k="privaat">Keur goed, net ek sien dit</button><button data-k="deel">Keur goed en deel my fotos met die groep</button>'}<button class="plat" data-k="vee">Vee hierdie fotos uit</button></div>`;
}
$('keur').onclick=async ev=>{const b=ev.target.closest('[data-p]'),k=ev.target.dataset.k;if(b){const x=pos.find(y=>y.id===b.dataset.p);if(x)kykFoto(x.img,`${soortN(x)}, ${mooi(x.datum)}`);return}
 if(k==='vee')return seker('Hierdie fotos word vir altyd uitgevee.',async()=>{for(const x of [...pos])await weer(()=>posK(ek).doc(x.id).delete())});
 if(!k||besig)return;besig=true;for(const y of $('keur').querySelectorAll('.onder button'))y.disabled=true;ev.target.textContent='Stoor tans…';
 try{const l=[...pos];for(const x of l){const{id,...v}=x;await weer(()=>plek('fotos').doc(id).set(v))}
  if(k==='deel'){await skuif('fotos',true);await stoorLid({deel:{...my().deel,fotos:true}})}
  for(const x of l)await weer(()=>posK(ek).doc(x.id).delete());sê('Fotos goedgekeur')}catch(e){sê(foutTeks(e))}besig=false;teken()};

// ---------- begin ----------
const VELDE=['gTeks','pNaam','pLengte','pGeb','pBegin','dl_massa','dl_mate','dKg','dDat',...Object.keys(DTIP).map(k=>'dt_'+k),'wKg','wTeks','wGroep',...Object.keys(MATE).map(k=>'wm_'+k),'maDatum',...Object.keys(MATE).map(k=>'ma_'+k),'dl_fotos','dl_notas','dl_rang','mKg','mDatum','nTeks','nDatum','nt_kos','nt_oefening','nt_gevoel','nt_ander','fDatum'];
const val=e=>/checkbox|radio/.test(e.type)?e.checked:e.value;
async function begin(h){
 h=h&&h.v?h:null;const t=setTimeout(()=>{if(!my())$('wagTeks').textContent='Dit neem langer as gewoonlik. Kyk of jy internet het. Die app probeer aanhou.'},10000);
 const C=window.claude;if(!C?.use)return clearTimeout(t),wag('Maak die app in Claude oop om te begin.');
 const[d,user]=await Promise.all([C.use('db'),C.use('user')]);db=d;ek=await user?.id();
 if(!db||!ek){clearTimeout(t);return wag('Teken eers by Claude aan, en maak dan die app weer oop.')}
 baas=(await user.isOwner?.())??false;
 if(await user.canEdit()===false){clearTimeout(t);return wag('Jy het nog net kyk-toegang. Vra die persoon wat jou genooi het om jou as Editor by te voeg.')}
 let klaar=false;luisterEie();luisterPos();
 db.collection('lede').onSnapshot(q=>{lede.clear();wagLys.clear();for(const l of kry(q))if(l.deel)lede.set(l.id,l);else if(l.wag&&l.kg>0)wagLys.set(eerste(l.naam),l);
  if(!my()){if(q.metadata.fromCache)return;clearTimeout(t);if(!$('dProfiel').open){$('wagTeks').textContent='';profiel();herstel()}return}
  clearTimeout(t);if(!klaar){klaar=true;wys(h?.tab||'ek',lede.has(h?.kyk)?h.kyk:null);herstel()}else{sinkSubs();teken()}ruimOp();vraAan();
 },e=>{clearTimeout(t);wag('Die app kan nie nou jou groep se data kry nie. Maak dit toe en probeer weer.');stil(e)});
 function herstel(){if(!h)return;const o=h.oop;if(o?.id==='dProfiel'&&!$('dProfiel').open)profiel();for(const i in h.v){const e=$(i);typeof h.v[i]==='boolean'?e.checked=h.v[i]:e.value=h.v[i]}if(o?.id){oop=o;if(o.id==='dProfiel')pAv();if(o.id==='dToer')toerT();if(o.id==='dFoto')$('fvBeeld').src=beeld(o.img);const v=$(o.id).querySelector('.vee');if(v)v.hidden=!o.rec;if(!$(o.id).open)$(o.id).showModal()}h=null}
}
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({tab,kyk,oop:oop.id&&$(oop.id).open?oop:null,v:Object.fromEntries(VELDE.map(i=>[i,val($(i))]))}));
hot?.ready?hot.ready(begin):begin(hot?.data);
}
