const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const eur=v=>v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
const day=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fr=d=>d.toLocaleDateString('fr-FR');
// montant d'un prélèvement pour le mois de d : celui saisi pour ce mois, sinon l'habituel
const amt=(o,d)=>(o.over&&o.over[iso(d).slice(0,7)])??o.amount;
// même jour n mois plus tard, ramené à la fin du mois si besoin
function addMonths(d,n){const x=new Date(d.getFullYear(),d.getMonth()+n,1);
 x.setDate(Math.min(d.getDate(),new Date(x.getFullYear(),x.getMonth()+1,0).getDate()));return x}
const empty=()=>({app:'suivi',subs:[],credits:[],items:[],money:[],lastBackup:null,changed:false});
const valid=o=>o&&o.app==='suivi'&&['subs','credits','items'].every(k=>Array.isArray(o[k]));
let broken=false,db=empty(),space='perso';
// espace affiché : le compte perso est à la racine, le pro (facultatif) dans db.pro
const D=()=>space==='pro'&&db.pro?db.pro:db;
const spaces=()=>db.pro?`<div class="two spaces">${[['perso','👤 Perso'],['pro','💼 Pro']].map(([k,n])=>`<button data-space="${k}" class="${space===k?'':'alt'}">${n}</button>`).join('')}</div>`:'';
(function(){const raw=Android.load();if(raw==='')return;
 try{const o=JSON.parse(raw);if(!valid(o))throw 0;o.money=o.money||[];db=o}catch(e){broken=true}})();
function store(){if(broken||!Android.save(JSON.stringify(db))){alert("Impossible d'enregistrer.");return false}plan();return true}
// prochaines notifications : la veille à 9 h pour les prélèvements, 30 jours avant pour les garanties
function upcoming(){const on=db.notif||{},now=Date.now(),byDay={},out=[];
 const at=(d,back)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()-back,9).getTime();
 const keep=t=>t>now-12*36e5&&t<now+400*864e5;
 for(const[sp,tag]of[[db,''],[db.pro,' (Pro)']]){if(!sp)continue;
  if(on.deb){const add=(o,step,count,ic)=>{const f=parse(o.date),base=(day().getFullYear()-f.getFullYear())*12+day().getMonth()-f.getMonth();
     for(let n=Math.max(0,base);n<=base+14;n++){if(n%step||(count&&n>=count))continue;const d=addMonths(f,n),t=at(d,1);
      if(keep(t))(byDay[t]=byDay[t]||[]).push({c:Math.round(amt(o,d)*100),l:ic+' '+o.name+tag})}};
   sp.subs.forEach(o=>add(o,o.freq==='an'?12:1,0,o.ico||icon(o.name,CICON[cat(o)])));
   sp.credits.forEach(o=>add(o,1,o.count,o.ico||icon(o.name,'🏦')))}
  if(on.gar)sp.items.forEach(a=>{if(!a.months)return;const end=addMonths(parse(a.date),a.months),t=at(end,30);
   if(keep(t))out.push({t,title:'🧾 Garantie bientôt finie',text:a.name+tag+' : jusqu\u2019au '+fr(end),big:''})})}
 for(const t in byDay){const l=byDay[t];out.push({t:Number(t),title:'💳 Demain : '+eur(l.reduce((a,x)=>a+x.c,0)/100),
  text:l.length>1?l.length+' prélèvements':l[0].l,big:l.length>1?l.map(x=>x.l+' · '+eur(x.c/100)).join('\n'):''})}
 return out.sort((a,b)=>a.t-b.t).slice(0,200)}
function plan(){if(!broken&&Android.schedule)Android.schedule(JSON.stringify(upcoming()))}
const LOGOS=[['Turquoise','#2dd4bf'],['Nuit','#1f2937'],['Violet','#8b5cf6'],['Bleu','#3b82f6'],['Orange','#ea580c'],['Rouge','#f43f5e'],['Rose','#c0266a'],['Or','#a67c1f'],['Vert','#065f46'],['Gris','#64748b']];
const logoIdx=()=>{const i=(db.theme||{}).logo;return LOGOS[i]?i:3};
const applyLogo=()=>{if(Android.setIcon)Android.setIcon(logoIdx(),LOGOS[logoIdx()][1])};
const logoCard=()=>`<div class="card col"><b>Icône de l'appli</b><div class="logos">${LOGOS.map(([n],i)=>`<button data-logo="${i}" class="${logoIdx()===i?'on':''}" aria-label="${n}"><img src="logos/${i}.png" alt=""></button>`).join('')}</div><div class="sub">L'icône change quand tu quittes l'appli.</div></div>`;
function notifCard(){const on=db.notif||{},sw=(k,a,b)=>`<label class="sw-row"><span>${a}<small>${b}</small></span><input type="checkbox" data-notif="${k}" ${on[k]?'checked':''}><i></i></label>`;
 const blocked=(on.deb||on.gar)&&Android.canNotify&&!Android.canNotify();
 return `<div class="card col"><b>Notifications</b>${sw('deb','Prélèvements','La veille à 9 h')}${sw('gar','Garanties','30 jours avant la fin')}${blocked?'<div class="sub soon">Android bloque les notifications : autorise-les dans Paramètres → Applis → MyBudget → Notifications.</div>':''}</div>`}
function notifResult(){if($('#sheet').hidden)render()}
function nextDate(s){const first=parse(s.date),step=s.freq==='an'?12:1,t=day();let i=0,d=first;
 while(d<t)d=addMonths(first,step*++i);return d}
const monthsSince=s=>{const f=parse(s),t=day();return(t.getFullYear()-f.getFullYear())*12+t.getMonth()-f.getMonth()};
// date du prélèvement tombant dans le mois en cours, sinon null
function thisMonth(date,step,count){const n=monthsSince(date);
 if(n<0||n%step||(count&&n>=count))return null;return addMonths(parse(date),n)}
function credit(c){const first=parse(c.date),t=day();let paid=0;
 while(paid<c.count&&addMonths(first,paid)<=t)paid++;
 return{paid,left:(c.count-paid)*c.amount,last:addMonths(first,c.count-1),next:paid<c.count?addMonths(first,paid):null}}
const inDays=d=>Math.round((d-day())/864e5);
const when=d=>{const n=inDays(d);return n===0?"Aujourd'hui":n===1?'Demain':n<8?'Dans '+n+' jours':'Le '+fr(d)};
const CATS=['Assurances','Abonnements','Maison','Enfants','Autres'];
const cat=o=>CATS.includes(o.cat)?o.cat:'Abonnements';
let tab='home';
const ICONS=[[/course|leclerc|lidl|auchan|carrefour|interm|super/,'🛒'],[/carbur|essence|gasoil|gazole|diesel|plein|station/,'⛽'],[/fast|mcdo|mac ?do|burger|kebab|pizza|tacos|kfc/,'🍔'],[/resto|restaurant/,'🍽️'],[/boulang|pain/,'🥖'],[/pharma|m[ée]decin|docteur|dentiste/,'💊'],[/salaire|paie|paye|virement|reprog|client|facture|caf\b/,'💶'],[/[ée]lectri|edf|engie|gaz/,'⚡'],[/\beau\b/,'💧'],[/cantine|[ée]cole|cr[èe]che|enfant/,'🎒'],[/box|internet|fibre/,'🌐'],[/mobile|forfait|t[ée]l[ée]phone|portable/,'📱'],[/stream|netflix|disney|t[ée]l[ée]|canal|prime/,'📺'],[/assur|mutuelle/,'🛡️'],[/loyer|maison/,'🏠'],[/voiture|auto|pneu|garage/,'🚗'],[/cadeau|jouet|no[ëe]l/,'🎁'],[/v[êe]tement|chauss/,'👕'],[/perceuse|outil/,'🛠️'],[/lave|frigo|four/,'🧺'],[/cr[ée]dit|pr[êe]t/,'🏦']];
const GROUPS=[['Courses et repas','#f59e0b','🛒 🥖 🍔 🍕 🍽️ ☕ 🥤 🍺 🍬'],['Voiture et transport','#3b82f6','⛽ 🚗 🔧 🛞 🅿️ 🛣️ 🏍️ 🚆 ✈️'],['Maison et factures','#14b8a6','🏠 ⚡ 💧 🔥 🌐 📱 📺 🧺 🛋️ 🌳'],['Famille et animaux','#ec4899','👶 🎒 🧸 👕 👟 💇 🐶 🐱 🎁'],['Loisirs','#8b5cf6','🎮 🎬 🎵 🏋️ ⚽ 🎣 🏖️ 🎄 🚬'],['Santé et assurances','#ef4444','💊 🩺 🦷 👓 🛡️'],['Argent et travail','#22c55e','💶 💰 🏦 💳 💼 🧾 🛠️ 💻 📦'],['Divers','#94a3b8','📌 💸 🔁 ⭐ ❤️']].map(([n,c,l])=>({n,c,l:l.split(' ')}));
const tint=ic=>(GROUPS.find(x=>x.l.includes(ic))||GROUPS[7]).c;
const picker=cur=>`<label>Logo</label><details id="pick"><summary><span class="ic" id="cur">${cur||'✨'}</span><span id="curt">${cur?'Choisi par toi':'Automatique'} · changer</span></summary><button type="button" class="alt" data-ico="">Automatique selon le nom</button>${GROUPS.map(x=>`<p class="sub">${x.n}</p><div class="grid">${x.l.map(e=>`<button type="button" data-ico="${e}" style="background:${x.c}33">${e}</button>`).join('')}</div>`).join('')}</details>`;
const ACCENTS={Citron:['#d8ff6a','#8fe08a'],Menthe:['#6ee7d0','#38bdf8'],Océan:['#2563eb','#06b6d4'],Violet:['#7c3aed','#c026d3'],Rose:['#db2777','#fb7185'],Rouge:['#dc2626','#f97316'],Orange:['#fbbf24','#fb923c'],Or:['#f5d77a','#c9a23c']};
const DARKTEXT=['Citron','Menthe','Orange','Or'];
const BACKS={Nuit:['#0f141b','#1b222c','#2a3340','#f2f4f6','#9aa6b4','dark'],Noir:['#000000','#121212','#242424','#ffffff','#9c9c9c','dark'],Clair:['#f3f5f9','#ffffff','#e3e8ef','#141a22','#5b6776','light']};
// couleurs du bilan : uniquement des teintes qui ont du sens pour chaque type
const PAL=[['rec','Argent reçu',['#a7f3c0','#4ade80','#bef264','#2dd4bf']],['pre','Prélèvements',['#facc15','#fde68a','#f59e0b','#fb923c']],['dep','Dépenses',['#f87171','#ef4444','#fb7185','#c2413b']]];
const colOf=(k,l)=>{const c=((db.theme||{}).cols||{})[k];return l.includes(c)?c:l[0]};
const palCard=()=>`<div class="card col"><b>Couleurs du bilan</b>${PAL.map(([k,n,l])=>`<div class="pal"><span>${n}</span><div>${l.map((c,i)=>`<button data-pal="${k}" data-c="${c}" aria-label="${n}, teinte ${i+1}" class="${colOf(k,l)===c?'on':''}" style="background:${c}"></button>`).join('')}</div></div>`).join('')}</div>`;
function applyTheme(){PAL.forEach(([k,,l])=>document.documentElement.style.setProperty('--'+k,colOf(k,l)));const t=db.theme||{},a=ACCENTS[t.accent]?t.accent:'Citron',b=BACKS[t.back]||BACKS.Nuit,s=document.documentElement.style,light=b[5]==='light';
 ['--bg','--card','--line','--text','--muted'].forEach((k,i)=>s.setProperty(k,b[i]));s.colorScheme=b[5];
 s.setProperty('--a1',ACCENTS[a][0]);s.setProperty('--a2',ACCENTS[a][1]);s.setProperty('--on',DARKTEXT.includes(a)?'#0f141b':'#ffffff');
 // vert et orange de la carte du mois : clairs sur fond foncé, foncés sur fond clair
 s.setProperty('--ok',DARKTEXT.includes(a)?'#14532d':'#a7f3c0');s.setProperty('--todo',DARKTEXT.includes(a)?'#8a2c0a':'#ffd19e');
 s.setProperty('--hl',light?(DARKTEXT.includes(a)?'#3f6212':ACCENTS[a][0]):ACCENTS[a][DARKTEXT.includes(a)?0:1]);
 s.setProperty('--pos',light?'#15803d':'#4ade80');s.setProperty('--warn',light?'#b45309':'#ffb454')}
const themes=()=>{const t=db.theme||{};return `<div class="card col"><b>Couleur</b><div class="grid">${Object.entries(ACCENTS).map(([n,c])=>`<button data-accent="${n}" aria-label="${n}" class="sw ${(t.accent||'Citron')===n?'on':''}" style="background:linear-gradient(135deg,${c[0]},${c[1]})"></button>`).join('')}</div><b>Fond</b><div class="two">${Object.keys(BACKS).map(n=>`<button data-back="${n}" class="${(t.back||'Nuit')===n?'':'alt'}">${n}</button>`).join('')}</div></div>`};
const CICON={Assurances:'🛡️',Abonnements:'🔁',Maison:'🏠',Enfants:'🎒',Autres:'📌'};
function icon(name,fallback){const n=String(name).toLowerCase(),f=ICONS.find(x=>x[0].test(n));return f?f[1]:fallback}
const wrap=(ic,body,attr)=>`<div class="card" ${attr}><div class="ic" style="background:${tint(ic)}33">${ic}</div><div class="g">${body}</div></div>`;
const card=(k,i,body)=>{const o=D()[k][i];return wrap(o.ico||icon(o.name,k==='subs'?CICON[cat(o)]:k==='credits'?'🏦':'📦'),body,`data-k="${k}" data-i="${i}"`)};
let off=0;
const label=o=>o.shop?o.shop+' : '+o.name:o.name;
const moneyIcon=(o,f)=>o.ico||icon(o.name,icon(o.shop||'',f));
const monthRef=()=>new Date(day().getFullYear(),day().getMonth()+off,1);
const sameMonth=(d,r)=>d.getFullYear()===r.getFullYear()&&d.getMonth()===r.getMonth();
function debits(r){let t=0;const add=(o,step,count)=>{const f=parse(o.date),n=(r.getFullYear()-f.getFullYear())*12+r.getMonth()-f.getMonth();
  if(n>=0&&n%step===0&&!(count&&n>=count))t+=Math.round(amt(o,r)*100)};
 D().subs.forEach(s=>add(s,s.freq==='an'?12:1));D().credits.forEach(c=>add(c,1,c.count));return t/100}
const moisIdx=d=>d.getFullYear()*12+d.getMonth();
function entries(r){return D().money.map((o,i)=>{const f=parse(o.date),n=moisIdx(r)-moisIdx(f);
  if(o.repeat?(n<0||(o.until!=null&&moisIdx(r)>o.until)):n!==0)return null;return{o,i,d:addMonths(f,n)}}).filter(Boolean).sort((a,b)=>b.d-a.d)}
function budget(){const r=monthRef(),l=entries(r);
 const tot=t=>l.filter(x=>x.o.type===t).reduce((a,x)=>a+Math.round(x.o.amount*100),0)/100;
 const inc=tot('in'),out=tot('out'),deb=debits(r),left=Math.round((inc-deb-out)*100)/100;
 const base=Math.max(inc,deb+out)||1,p1=100*deb/base,p2=p1+100*out/base,used=inc?Math.round(100*(deb+out)/inc):0;
 const part=(title,t,sign)=>`<div class="sec"><span>${title}</span><span>${eur(tot(t))}</span></div>`+(l.filter(x=>x.o.type===t).map(({o,i,d})=>wrap(moneyIcon(o,t==='in'?'💶':'💸'),`<div class="row"><span>${esc(label(o))}</span><span class="${t==='in'?'ok':''}">${sign}${eur(o.amount)}</span></div><div class="sub">${fr(d)}${o.repeat?' · chaque mois':''}</div>`,`data-k="money" data-i="${i}"`)).join('')||none('Rien pour le moment.'));
 return `<div class="month"><button id="prevm" aria-label="Mois précédent">‹</button><b>${r.toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</b><button id="nextm" aria-label="Mois suivant">›</button></div>
 <div class="hero ${left<0?'red':''}"><div class="heroin"><div>${left<0?'Il manque':'Il te reste'}<b>${eur(Math.abs(left))}</b><small>tous les prélèvements du mois comptés</small></div>
 <div class="donut" style="background:conic-gradient(var(--on) 0 ${p1}%,color-mix(in srgb,var(--on) 55%,transparent) ${p1}% ${p2}%,color-mix(in srgb,var(--on) 18%,transparent) ${p2}% 100%)"><span>${inc?used+'%':'–'}<small>utilisé</small></span></div></div></div>
 <div class="chips"><div>💶<span>Reçu</span><b>${eur(inc)}</b></div><div>🔁<span>Prélèvements</span><b>${eur(deb)}</b></div><div>🛒<span>Dépenses</span><b>${eur(out)}</b></div></div>
 <div class="two"><button id="addout">− Dépense</button><button id="addin" class="alt">+ Argent reçu</button></div><div class="two"><button id="ticket" class="alt">🧾 Ticket</button><button id="bilan" class="alt">📊 Bilan</button></div>`+part('Dépenses du mois','out','− ')+part('Argent reçu','in','+ ')}
const none=t=>`<p class="sub">${t}</p>`;
function render(){
 let h='';
 if(broken)h+=`<div class="card soon">Le fichier de données est illisible. Restaure une sauvegarde dans l'onglet Sauvegarde.</div>`;
 const sm=D().subs.reduce((a,s)=>a+(s.freq==='an'?s.amount/12:s.amount),0);
 const running=D().credits.map(c=>({c,...credit(c)})).filter(x=>x.next);
 const cm=running.reduce((a,x)=>a+x.c.amount,0);
 if(tab==='home')h+=budget();
 else if(tab==='subs'){
  const t=day(),month=[],later=[];
  D().subs.forEach((o,i)=>{const d=thisMonth(o.date,o.freq==='an'?12:1);
   (d?month:later).push({k:'subs',i,o,d:d||nextDate(o),n:''})});
  D().credits.forEach((o,i)=>{const d=thisMonth(o.date,1,o.count);if(d)month.push({k:'credits',i,o,d,n:' · échéance '+(monthsSince(o.date)+1)+'/'+o.count})});
  month.sort((a,b)=>a.d-b.d);later.sort((a,b)=>a.d-b.d);
  const sum=l=>l.reduce((a,x)=>a+Math.round(amt(x.o,x.d)*100),0)/100;
  const done=month.filter(x=>x.d<=t),todo=month.filter(x=>x.d>t);
  const name=t.toLocaleDateString('fr-FR',{month:'long'});
  const tot=sum(month),pct=tot?Math.floor(sum(done)/tot*100):0;
  h+=`<h1>Prélèvements</h1><div class="hero mh"><div class="mtop"><span>Total de ${name}</span><b>${eur(tot)}</b></div>${tot?`<div class="mbar"><i style="width:${pct}%"></i></div><div class="mpc">${pct} % déjà payé</div>`:''}<div class="mtwo"><div class="ok"><span>Déjà payé</span><b>${eur(sum(done))}</b></div><div class="todo"><span>Reste à payer</span><b>${eur(sum(todo))}</b></div></div></div>`;
  const line=x=>{const ok=x.d<=t;return card(x.k,x.i,`<div class="row ${ok?'paid':''}"><span>${ok?'✅ ':''}<span class="t">${esc(x.o.name)}</span></span><span class="t">${eur(amt(x.o,x.d))}</span></div><div class="sub ${!ok&&inDays(x.d)<8?'soon':''}">${ok?'Prélevé le '+fr(x.d):when(x.d)}${x.n}${amt(x.o,x.d)!==x.o.amount?' · modifié ce mois':''}</div>`)};
  const part=(title,l)=>l.length?`<div class="sec"><span>${title}</span><span>${eur(sum(l))}</span></div>`+l.map(line).join(''):'';
  h+=CATS.map(c=>part(c,month.filter(x=>x.k==='subs'&&cat(x.o)===c))).join('')+part('Crédits',month.filter(x=>x.k==='credits'));
  if(!month.length)h+=none('Aucun prélèvement ce mois-ci.');
  if(later.length)h+='<p class="sub">Pas ce mois-ci</p>'+later.map(line).join('');
 }else if(tab==='credits'){
  h+=`<h1>Crédits et paiements</h1><div class="hero">Reste à payer<b>${eur(running.reduce((a,x)=>a+x.left,0))}</b>${eur(cm)} de mensualités en cours</div>`;
  h+=D().credits.map((c,i)=>{const x=credit(c);return card('credits',i,`<div class="row"><span>${esc(c.name)}</span><span>${eur(c.amount)} / mois</span></div><div class="sub">${x.paid} sur ${c.count} payées · reste ${eur(x.left)}</div><div class="bar"><i style="width:${100*x.paid/c.count}%"></i></div><div class="sub ok">${x.next?'Prochaine : '+fr(x.next)+' · dernière : '+fr(x.last):'Terminé'}</div>`)}).join('')||none('Aucun crédit pour le moment.');
 }else if(tab==='items'){
  h+=`<h1>Achats et garanties</h1>`;
  const l=D().items.map((a,i)=>({a,i,end:addMonths(parse(a.date),a.months)})).sort((a,b)=>a.end-b.end);
  h+=l.map(({a,i,end})=>{const n=inDays(end),all=(end-parse(a.date))||1,p=Math.max(0,Math.min(100,100*(day()-parse(a.date))/all));
   return card('items',i,`<div class="row"><span>${esc(a.name)}</span><span>${eur(a.amount)}</span></div><div class="sub">${a.shop?esc(a.shop)+' · ':''}Acheté le ${fr(parse(a.date))}${a.photo?' · ticket enregistré':''}</div><div class="bar"><i style="width:${p}%"></i></div><div class="sub ${n<60?'soon':'ok'}">${n<0?'Garantie terminée le '+fr(end):'Garantie jusqu\u2019au '+fr(end)+(n<60?' · plus que '+n+' j':'')}</div>`)}).join('')||none('Aucun achat pour le moment.');
 }else{
  h+=`<h1>Réglages</h1>${db.pro?'<div class="card">💼 Compte pro activé : choisis Perso ou Pro en haut des écrans.</div>':'<button id="addpro" class="alt">+ Ajouter un compte pro</button>'}${themes()}${palCard()}<div class="card">${db.lastBackup?'Dernière sauvegarde : '+fr(parse(db.lastBackup)):'Aucune sauvegarde faite.'}</div><div class="card">Une fois par semaine : « Sauvegarder », puis « Enregistrer dans Fichiers » → iCloud Drive.</div><button id="exp">Sauvegarder</button><button id="imp" class="alt">Restaurer une sauvegarde</button>`;
 }
 const old=!db.lastBackup||-inDays(parse(db.lastBackup))>=7;
 if(tab!=='save'&&db.changed&&old)h='<div class="card soon" data-go="save">Pense à sauvegarder tes données.</div>'+h;
 if(tab!=='save')h=spaces()+h;
 $('#view').innerHTML=h;
 $('#add').hidden=tab==='save'||tab==='home'||broken;
 $('#add').textContent={subs:'+ Ajouter un prélèvement',credits:'+ Ajouter un crédit',items:'+ Ajouter un achat',save:'',home:''}[tab];
 $('#nav').innerHTML=[['home','💰','Budget'],['subs','🔁','Prélèv.'],['credits','🏦','Crédits'],['items','🧾','Garanties'],['save','⚙️','Réglages']].map(([k,e,n])=>`<button data-go="${k}" class="${tab===k?'on':''}"><em>${e}</em>${n}</button>`).join('');
}
const field=(l,id,attr,v)=>`<label>${l}<input id="${id}" ${attr} value="${esc(v??'')}"></label>`;
function ticket(r){
 const l=entries(r).filter(x=>x.o.type==='out').reverse();
 const sum=a=>a.reduce((t,x)=>t+Math.round(x.o.amount*100),0)/100;
 const by={};l.forEach(x=>{const k=(x.o.shop||'Sans enseigne').trim(),id=k.toLowerCase();(by[id]=by[id]||{k,a:[]}).a.push(x)});
 const ln=(a,b)=>`<div class="ln"><span>${a}</span><span>${b}</span></div>`;
 const years=[...new Set([day().getFullYear(),r.getFullYear(),...D().money.map(o=>parse(o.date).getFullYear())])].sort();
 const s=$('#sheet');
 s.innerHTML=`<h1>Historique</h1><div class="two"><select id="tm" aria-label="Mois">${Array.from({length:12},(_,m)=>`<option value="${m}" ${m===r.getMonth()?'selected':''}>${new Date(2000,m,1).toLocaleDateString('fr-FR',{month:'long'})}</option>`).join('')}</select><select id="ty" aria-label="Année">${years.map(y=>`<option ${y===r.getFullYear()?'selected':''}>${y}</option>`).join('')}</select></div>
 <div class="ticket"><div class="head">MES DÉPENSES${space==='pro'?' PRO':''}<br>${r.toLocaleDateString('fr-FR',{month:'long',year:'numeric'}).toUpperCase()}</div>
 ${l.map(x=>ln(`${fr(x.d).slice(0,5)} ${esc(label(x.o))}`,eur(x.o.amount))).join('')||'<div class="head">Aucune dépense ce mois-là</div>'}
 <div class="total">${ln('TOTAL',eur(sum(l)))}${l.length+(l.length>1?' achats':' achat')}</div>
 ${l.length?'<div class="total">PAR ENSEIGNE</div>'+Object.values(by).sort((a,b)=>sum(b.a)-sum(a.a)).map(g=>ln(esc(g.k)+' ×'+g.a.length,eur(sum(g.a)))).join(''):''}</div>
 <button id="pdf">📄 Enregistrer en PDF</button><button id="close" class="alt">Fermer</button>`;
 s.hidden=false;
 $('#tm').onchange=$('#ty').onchange=()=>ticket(new Date(Number($('#ty').value),Number($('#tm').value),1));
 $('#close').onclick=()=>s.hidden=true;
 const file='depenses-'+(space==='pro'?'pro-':'')+iso(r).slice(0,7);
 $('#pdf').onclick=()=>{if(Android.printPdf)Android.printPdf(file);else window.print()};
}
function monthSheet(k,i,d){
 const o=D()[k][i],key=iso(d).slice(0,7),m=d.toLocaleDateString('fr-FR',{month:'long'}),s=$('#sheet');
 s.innerHTML=`<h1>${esc(o.name)}</h1>${field('Montant pour '+m+' seulement (€)','mval','inputmode="decimal"',String(amt(o,d)).replace('.',','))}<p class="sub">Les autres mois restent à ${eur(o.amount)}.</p><button id="msave">Enregistrer</button>${o.over&&o.over[key]!=null?'<button id="mreset" class="alt">Remettre le montant habituel</button>':''}<button id="medit" class="alt">Modifier le prélèvement</button><button id="mno" class="alt">Annuler</button>`;
 s.hidden=false;s.scrollTop=0;
 const set=v=>{const over={...o.over};if(v==null||v===o.amount)delete over[key];else over[key]=v;
  if(Object.keys(over).length)o.over=over;else delete o.over;done()};
 $('#msave').onclick=()=>{const v=Number($('#mval').value.replace(/\s/g,'').replace(',','.'));if(!(v>0))return alert('Indique un montant.');set(v)};
 if($('#mreset'))$('#mreset').onclick=()=>set(null);
 $('#medit').onclick=()=>form(k,i);$('#mno').onclick=()=>s.hidden=true;
}
// bilan mois par mois : 0 dépenses face à l'argent reçu, 1 prélèvements et crédits, 2 argent reçu
let bv=0,bsel=null;
const FAM={'🛒':'Courses','⛽':'Carburant','🍔':'Fast-food','🍕':'Fast-food','🍽️':'Restaurant','🥖':'Boulangerie','☕':'Café','🚗':'Voiture','🔧':'Voiture','🛞':'Voiture','💊':'Santé','🩺':'Santé','🦷':'Santé','👓':'Santé','🎁':'Cadeaux','👕':'Vêtements','👟':'Vêtements','🐶':'Animaux','🐱':'Animaux','🚬':'Tabac'};
const family=o=>{const ic=moneyIcon(o,'💸'),g=GROUPS.find(x=>x.l.includes(ic));return ic+' '+(FAM[ic]||(ic!=='💸'&&g?g.n:'Autres'))};
const cents=v=>Math.round(v*100)/100;
function month(off){const t=day(),r=new Date(t.getFullYear(),t.getMonth()+off,1),parts={},inc={},outs={},notes=[];
 const add=(to,k,v)=>to[k]=cents((to[k]||0)+v);
 const due=(o,step,count,k)=>{const f=parse(o.date),n=moisIdx(r)-moisIdx(f);if(n>=0&&n%step===0&&!(count&&n>=count))add(parts,k,amt(o,r))};
 D().subs.forEach(o=>due(o,o.freq==='an'?12:1,0,CICON[cat(o)]+' '+cat(o)));
 D().credits.forEach(o=>{due(o,1,o.count,'🏦 Crédits');const n=moisIdx(r)-moisIdx(parse(o.date));
  if(n===0)notes.push('Nouveau crédit « '+o.name+' » : +'+eur(o.amount)+' par mois');
  if(n===o.count)notes.push('Crédit « '+o.name+' » terminé : '+eur(o.amount)+' de moins par mois')});
 entries(r).forEach(({o})=>{if(o.type==='out')add(outs,family(o),o.amount);
  else{const n=o.name.trim();add(inc,moneyIcon(o,'💶')+' '+n.charAt(0).toUpperCase()+n.slice(1).toLowerCase(),o.amount)}});
 const sum=x=>cents(Object.values(x).reduce((a,v)=>a+v,0));
 return{r,off,parts,inc,outs,notes,P:sum(parts),R:sum(inc),E:sum(outs)}}
function bilan(){const M=(bv===1?[-5,-4,-3,-2,-1,0,1,2,3]:[-5,-4,-3,-2,-1,0]).map(month);
 let sel=M.findIndex(x=>x.off===(bsel??0));if(sel<0)sel=M.findIndex(x=>x.off===0);
 const total=x=>bv===1?x.P:x.R,H=140,max=Math.max(1,...M.map(x=>bv?total(x):Math.max(x.R,x.P+x.E)));
 const bars=M.map((x,i)=>{const h=v=>v/max*H;
  const body=bv?`<span>${Math.round(total(x))}</span><i class="one" style="height:${h(total(x))}px"></i>`
   :`<div class="stack"><i class="rec" style="height:${h(x.R)}px"></i><i class="pre" style="height:${h(x.P)}px"></i><i class="dep" style="bottom:${h(x.P)}px;height:${h(x.E)}px"></i></div>`;
  return `<button class="bcol ${i===sel?'sel':''} ${x.off>0?'fut':''}" data-off="${x.off}">${body}<small>${x.r.toLocaleDateString('fr-FR',{month:'short'})}</small></button>`}).join('');
 const c=M[sel],name=x=>x.r.toLocaleDateString('fr-FR',{month:'long'}),title=c.r.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
 const list=o=>{const t=Object.values(o).reduce((a,v)=>a+v,0);return Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bline"><div><span>${esc(k)}</span><b>${eur(v)}</b></div><p><u style="width:${100*v/t}%"></u></p></div>`).join('')||none('Rien ce mois-là.')};
 const line=(a,b)=>`<div class="bsum"><span>${a}</span><span>${b}</span></div>`;
 let info;
 if(!bv){const left=cents(c.R-c.P-c.E);
  info=line('Argent reçu','<b>'+eur(c.R)+'</b>')+line('Prélèvements','− '+eur(c.P))+line('Dépenses','− '+eur(c.E))+
   `<div class="bsum end" style="color:var(${left<0?'--warn':'--pos'})"><span>${left<0?'Il manque':'Il te reste'}</span><span>${eur(Math.abs(left))}</span></div>`+
   (c.R?`<div class="sub">Tu as utilisé ${Math.round(100*(c.P+c.E)/c.R)} % de ce que tu as touché.</div>`:'')+'<div class="bsum"><b>Détail des dépenses</b></div>'+list(c.outs)}
 else{const p=sel?M[sel-1]:null,d=p?cents(total(c)-total(p)):0;
  info=(p?`<div class="bsum"><span>${d?`<b style="color:var(${(d>0)===(bv===1)?'--warn':'--pos'})">${d>0?'▲':'▼'} ${eur(Math.abs(d))} de ${d>0?'plus':'moins'}</b> qu'en ${name(p)}`:'Pareil qu\u2019en '+name(p)}</span></div>`:'')+
   (bv===1?c.notes.map(n=>`<div class="sub"><b>${esc(n)}</b></div>`).join(''):'')+list(bv===1?c.parts:c.inc)}
 const s=$('#sheet'),y=s.hidden?0:s.scrollTop;
 s.className='v'+bv;
 s.innerHTML=`<h1>Bilan${space==='pro'?' pro':''}</h1><div class="two btabs">${['Dépenses','Prélèvements','Argent reçu'].map((n,i)=>`<button data-bv="${i}" class="${bv===i?'':'alt'}">${n}</button>`).join('')}</div>
 <div class="card col"><div class="sub">${['Ce que tu dépenses face à ce que tu touches','Prélèvements et crédits, avec les 3 mois à venir','Argent reçu'][bv]}</div><div class="chart">${bars}</div>${bv?'':'<div class="leg"><span><i style="background:var(--dep)"></i>Dépenses</span><span><i style="background:var(--pre)"></i>Prélèvements</span><span><i style="background:var(--rec)"></i>Ce qu\u2019il reste</span><span>Barre entière = argent reçu</span></div>'}</div>
 <div class="card col"><b>${title.charAt(0).toUpperCase()+title.slice(1)}${c.off>0?' (prévu)':''}</b>${info}</div><button id="close" class="alt">Fermer</button>`;
 s.hidden=false;s.scrollTop=y;
 s.querySelectorAll('[data-bv]').forEach(b=>b.onclick=e=>{e.stopPropagation();bv=Number(b.dataset.bv);bsel=null;bilan()});
 s.querySelectorAll('[data-off]').forEach(b=>b.onclick=e=>{e.stopPropagation();bsel=Number(b.dataset.off);bilan()});
 $('#close').onclick=()=>s.hidden=true;
}
function form(k,i,type){
 $('#sheet').className='';
 const o=i==null?{}:D()[k][i];let photo=o.photo||'',busy=false,ico=o.ico||'';
 const kind=o.type||type;
 let h=`<h1>${i==null?'Ajouter':'Modifier'}${k==='money'?(kind==='in'?' de l\u2019argent reçu':' une dépense'):''}</h1>`+(k==='money'&&kind==='out'?field('Magasin ou enseigne (facultatif)','shop','autocapitalize="sentences"',o.shop):'')+field(k==='money'?(kind==='out'?'Motif (courses, voiture…)':'Motif'):'Nom','name','',o.name)+
  field(k==='subs'||k==='money'?'Montant (€)':k==='credits'?'Mensualité (€)':'Prix (€)','amount','inputmode="decimal"',o.amount);
 if(k==='subs')h+=`<label>Catégorie<select id="cat">${CATS.map(c=>`<option>${c}</option>`).join('')}</select></label>`;
 if(k==='subs')h+=`<label>Fréquence<select id="freq"><option value="mois">Chaque mois</option><option value="an">Chaque année</option></select></label>`+field('Date du 1er prélèvement (ou d\u2019un ancien)','date','type="date"',o.date||iso(day()));
 if(k==='credits')h+=field('Date de la 1re échéance','date','type="date"',o.date||iso(day()))+
  `<label>Pour la durée, je connais<select id="mode"><option value="nb">le nombre d\u2019échéances</option><option value="fin">la date de fin</option></select></label>`+
  `<div id="bnb">${field('Nombre total d\u2019échéances (3, 4, 36…)','count','inputmode="numeric"',o.count)}</div>`+
  `<div id="bfin">${field('Date de la dernière échéance','end','type="date"',o.count?iso(addMonths(parse(o.date),o.count-1)):'')}</div>`;
 if(k==='items')h+=field('Magasin ou site d\u2019achat (facultatif)','shop','autocapitalize="sentences"',o.shop)+field('Date d\u2019achat','date','type="date"',o.date||iso(day()))+field('Garantie (mois)','months','inputmode="numeric"',o.months??24)+field('Photo du ticket','file','type="file" accept="image/*"','')+`<img id="prev" alt="Ticket" ${photo?`src="${photo}"`:'hidden'}>`;
 if(k==='money')h+=field('Date','date','type="date"',(o.repeat?iso(addMonths(parse(o.date),moisIdx(monthRef())-moisIdx(parse(o.date)))):o.date)||iso(off?monthRef():day()))+(kind==='in'?`<label class="check"><input type="checkbox" id="repeat" ${o.repeat?'checked':''}> Revient chaque mois</label>`:'');
 h+=picker(o.ico);
 h+=`<button id="ok">Enregistrer</button><button id="no" class="alt">Annuler</button>`+(i==null?'':'<button id="rm" class="del">Supprimer</button>');
 const s=$('#sheet');s.innerHTML=h;s.hidden=false;s.scrollTop=0;
 if(o.freq)$('#freq').value=o.freq;
 if(k==='credits'){const show=()=>{const f=$('#mode').value==='fin';$('#bfin').hidden=!f;$('#bnb').hidden=f};
  $('#mode').value=o.mode==='fin'?'fin':'nb';$('#mode').onchange=show;show()}
 if(k==='subs')$('#cat').value=i==null?'Abonnements':cat(o);
 if(k==='items')$('#file').onchange=e=>{const f=e.target.files[0];if(!f)return;busy=true;
  const img=new Image(),url=URL.createObjectURL(f);
  img.onload=()=>{const r=Math.min(1,1400/Math.max(img.width,img.height)),c=document.createElement('canvas');
   c.width=img.width*r;c.height=img.height*r;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
   photo=c.toDataURL('image/jpeg',.75);$('#prev').src=photo;$('#prev').hidden=false;busy=false;URL.revokeObjectURL(url)};
  img.onerror=()=>{busy=false;alert('Image illisible.')};img.src=url};
 $('#no').onclick=()=>s.hidden=true;
 $('#pick').onclick=e=>{const b=e.target.closest('[data-ico]');if(!b)return;ico=b.dataset.ico;$('#cur').textContent=ico||'✨';$('#curt').textContent=(ico?'Choisi par toi':'Automatique')+' · changer';$('#pick').open=false};
 if(i!=null)$('#rm').onclick=()=>{if(confirm('Supprimer « '+o.name+' » ?')){const prev=moisIdx(monthRef())-1;if(k==='money'&&o.repeat&&prev>=moisIdx(parse(o.date)))o.until=prev;else D()[k].splice(i,1);done()}};
 $('#ok').onclick=()=>{
  if(busy)return alert('La photo charge encore, réessaie dans une seconde.');
  const n={name:$('#name').value.trim(),amount:Number($('#amount').value.replace(/\s/g,'').replace(',','.')),date:$('#date').value};
  if(!n.name||!(n.amount>0)||!n.date)return alert('Remplis le nom, le montant et la date.');
  if(ico)n.ico=ico;
  if(o.over)n.over=o.over;
  if(k==='money'){n.type=kind;if(kind==='out'){const v=$('#shop').value.trim();if(v)n.shop=v}n.repeat=kind==='in'&&$('#repeat').checked;if(o.until!=null&&n.repeat)n.until=o.until;const r=parse(n.date);off=(r.getFullYear()-day().getFullYear())*12+r.getMonth()-day().getMonth()}
  if(k==='subs'){n.freq=$('#freq').value;n.cat=$('#cat').value}
  if(k==='credits'){n.mode=$('#mode').value;
   if(n.mode==='fin'){const end=$('#end').value;if(!end)return alert('Indique la date de la dernière échéance.');
    const a=parse(n.date),z=parse(end);n.count=(z.getFullYear()-a.getFullYear())*12+z.getMonth()-a.getMonth()+1}
   else n.count=Number($('#count').value);if(!Number.isInteger(n.count)||n.count<1||n.count>480)return alert('Nombre d\u2019échéances invalide.')}
  if(k==='items'){const v=$('#shop').value.trim();if(v)n.shop=v;n.months=Number($('#months').value);if(!Number.isInteger(n.months)||n.months<0||n.months>600)return alert('Durée de garantie invalide.');n.photo=photo}
  if(i==null)D()[k].push(n);
  else if(k==='money'&&o.repeat&&moisIdx(monthRef())>moisIdx(parse(o.date))&&moisIdx(parse(n.date))===moisIdx(monthRef())){o.until=moisIdx(monthRef())-1;D()[k].push(n)}
  else D()[k][i]=n;done()};
}
function done(){db.changed=true;store();$('#sheet').hidden=true;render()}
document.addEventListener('change',e=>{const k=e.target.dataset.notif;if(!k)return;
 db.notif={...db.notif,[k]:e.target.checked};db.changed=true;store();
 if(e.target.checked&&Android.askNotif)Android.askNotif();render()});
document.addEventListener('click',e=>{
 const t=e.target;
 if(t.dataset.logo){db.theme={...db.theme,logo:Number(t.dataset.logo)};db.changed=true;store();applyLogo();return render()}
 if(t.dataset.pal){db.theme={...db.theme,cols:{...(db.theme||{}).cols,[t.dataset.pal]:t.dataset.c}};db.changed=true;store();applyTheme();return render()}
 if(t.dataset.accent){db.theme={...db.theme,accent:t.dataset.accent};db.changed=true;store();applyTheme();return render()}
 if(t.dataset.back){db.theme={...db.theme,back:t.dataset.back};db.changed=true;store();applyTheme();return render()}
 if(t.id==='addpro'){if(broken||!confirm('Ajouter un compte pro, séparé du perso ?'))return;
  db.pro={subs:[],credits:[],items:[],money:[]};db.changed=true;store();space='pro';tab='home';off=0;return render()}
 if(t.dataset.space){space=t.dataset.space;off=0;render();return scrollTo(0,0)}
 if(t.id==='ticket'){$('#sheet').scrollTop=0;return ticket(monthRef())}
 if(t.id==='bilan'){bv=0;bsel=null;bilan();$('#sheet').scrollTop=0;return}
 if(t.id==='add')return form(tab,null);
 if(t.id==='addout'||t.id==='addin')return broken?null:form('money',null,t.id==='addin'?'in':'out');
 if(t.id==='prevm'||t.id==='nextm'){off+=t.id==='prevm'?-1:1;return render()}
 if(t.id==='exp'){if(broken||!store())return;return Android.exportBackup('suivi-sauvegarde.json')}
 if(t.id==='imp')return Android.importBackup();
 const go=t.closest('[data-go]');if(go){tab=go.dataset.go;render();return scrollTo(0,0)}
 const c=t.closest('[data-k]');if(c){const k=c.dataset.k,i=Number(c.dataset.i);
  if(tab==='subs'&&!broken){const o=D()[k][i],d=thisMonth(o.date,o.freq==='an'?12:1,o.count);if(d)return monthSheet(k,i,d)}
  form(k,i)}
});
function exported(){autoFail=false;db.lastBackup=iso(day());db.changed=false;store();render();alert('Sauvegarde enregistrée.')}
function imported(text){let o;try{o=JSON.parse(text)}catch(e){}
 if(!valid(o))return alert("Ce fichier n'est pas une sauvegarde de l'appli.");
 if(!confirm('Remplacer les données actuelles par cette sauvegarde ?'))return;
 o.money=o.money||[];db=o;space='perso';broken=false;store();applyTheme();applyLogo();render()}
function back(){if(!$('#sheet').hidden){$('#sheet').hidden=true;return true}if(tab!=='home'){tab='home';render();return true}return false}
let autoFail=false;
const autoOn=()=>!!(Android.autoOn&&Android.autoOn());
// jamais par-dessus la sauvegarde avec des données illisibles ou vides
function autoSave(){if(broken||!db.changed||!autoOn())return;
 if(!([db,db.pro].some(x=>x&&['subs','credits','items','money'].some(k=>x[k]&&x[k].length))))return;
 if(db.lastBackup&&-inDays(parse(db.lastBackup))<7)return;
 const before=db.lastBackup;db.lastBackup=iso(day());db.changed=false;
 if(!store()){db.lastBackup=before;db.changed=true;return}
 pending=before;Android.autoBackup()}
let pending=null;
function autoDone(ok){autoFail=!ok;if(!ok){db.lastBackup=pending;db.changed=true;store()}if($('#sheet').hidden)render()}
function refresh(){autoSave();plan();if($('#sheet').hidden)render()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});

applyTheme();
applyLogo();
refresh();
