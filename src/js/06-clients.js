/* ---------- liste des clients ---------- */
function renderList(){
  if(local)CLIENTS=Object.entries(LOCAL.clients).map(([id,d])=>({id,...d}));
  try{if(PENDING&&!C&&CLIENTS.some(x=>x.id===PENDING.c)){const p=PENDING;PENDING=null;setTimeout(async()=>{NAVQ=true;try{await openClient(p.c);setTab(p.t);await navRest(p)}finally{NAVQ=false}try{history.replaceState(null,'',hashOf())}catch(e){}},0)}}catch(e){}
  const q=norm($('cq').value);const L=CLIENTS.filter(c=>!c.deleted&&(!q||norm(c.nom).includes(q))).sort((a,b)=>a.nom.localeCompare(b.nom,'fr'));
  $('clist').innerHTML=L.length?L.map(c=>`<tr class="click" data-id="${esc(c.id)}"><td><strong>${esc(c.nom)}</strong></td><td>${parsePlanText(c.plan).length} comptes</td><td>${(c.rules||[]).length}</td><td>${esc(moisLbl(c.last))}</td><td><button class="sm">Ouvrir</button></td></tr>`).join('')
    :`<tr><td colspan="5" class="empty">${CLIENTS.length?'Aucun client ne correspond.':'Aucun dossier pour l’instant. Créez le premier client ci-dessus.'}</td></tr>`;
}
$('cq').oninput=renderList;
$('clist').onclick=e=>{const tr=e.target.closest('tr[data-id]');if(tr)openClient(tr.dataset.id)};
$('newForm').onsubmit=e=>{e.preventDefault();const nom=$('newName').value.trim();if(!nom)return;pdOuvrir(nom)};

/* ---------- plan comptable type : base + modules par secteur, IGRF préassocié ---------- */
const DEF_GIFI={1020:'1001',1030:'1001',1040:'1007',1050:'1001',1055:'1002',1060:'1002',1065:'1002',1067:'1003',1088:'1007',1100:'1180',1200:'1062',1205:'1063',1210:'1060',1220:'1240',1250:'1483',1300:'1484',1310:'1480',1320:'1484',1325:'1480',1520:'1121',1530:'1121',1540:'1121',1810:'1918',1820:'1740',1825:'1741',1840:'1742',1845:'1743',1910:'1774',1920:'2012',1930:'2018',2100:'2621',2115:'2624',2120:'2920',2125:'2627',2130:'2680',2133:'2707',2134:'2707',2136:'2701',2140:'2707',2160:'2680',2170:'2624',2180:'2627',2185:'2627',2190:'2627',2200:'2627',2205:'2627',2210:'2627',2212:'2627',2230:'2627',2234:'2620',2235:'2620',2236:'2620',2237:'2620',2238:'2620',2240:'2627',2250:'2627',2260:'2627',2270:'2627',2280:'2627',2310:'2680',2315:'2680',2340:'2680',2345:'2680',2460:'2770',2465:'2620',2620:'3143',2630:'3141',2640:'3261',3010:'3500',3560:'3600',3580:'3700',4200:'8000',4220:'8000',4240:'8000',4420:'8000',4425:'8230',4428:'8230',4440:'8090',4460:'8230',5020:'9131',5030:'8914',5040:'9224',5100:'8450',5120:'8450',5130:'8450',5140:'8450',5190:'8360',5195:'9200',5200:'8320',5220:'8320',5240:'8320',5300:'9275',5410:'9060',5420:'8622',5425:'8622',5430:'8622',5440:'8622',5450:'8622',5455:'8622',5464:'8622',5465:'8622',5466:'8622',5467:'8622',5468:'8622',5470:'8620',5610:'8860',5615:'8520',5620:'8590',5625:'8760',5640:'9275',5645:'8716',5660:'8670',5680:'9990',5685:'8690',5690:'8710',5700:'8811',5705:'8810',5720:'9180',5750:'8231',5760:'8911',5765:'8960',5780:'9225',5784:'8523',5790:'9133',5898:'8716'};
const SECTEURS={
 general:{nom:'Général (tout type d’entreprise)',c:[]},
 professionnel:{nom:'Professionnels : ingénieurs, architectes, consultants, avocats',c:[['1260','Travaux en cours','1125'],['4035','Débours refacturés aux clients','8000'],['5250','Assurance responsabilité professionnelle','8690'],['5370','Logiciels techniques et licences (CAO, etc.)','9150'],['5612','Cotisations à l’ordre professionnel','8761']]},
 sante:{nom:'Santé : clinique, dentiste, physiothérapie',c:[['4031','Honoraires de soins','8000'],['4032','Ventes de produits','8000'],['5051','Fournitures médicales et cliniques','8320'],['5250','Assurance responsabilité professionnelle','8690'],['5372','Logiciel de gestion de clinique','9150'],['5612','Cotisations à l’ordre professionnel','8761']]},
 construction:{nom:'Construction et rénovation',c:[['1265','Retenues de garantie à recevoir','1068'],['1268','Travaux en cours','1125'],['1765','Équipement lourd','1746'],['1766','Amortissement cumulé - équipement lourd','1747'],['2117','Retenues de garantie à payer','2623'],['2187','Facturation progressive excédentaire','2770'],['4060','Revenus de contrats','8000'],['5055','Location d’équipement de chantier','8451'],['5060','Petits outils','9131'],['5115','Cotisations CCQ et avantages','8622'],['5252','Assurance chantier et cautionnement','8690'],['5630','Licence RBQ et permis','8764']]},
 restaurant:{nom:'Restauration et bar',c:[['2122','Pourboires à remettre','2624'],['4011','Ventes de nourriture','8000'],['4012','Ventes de boissons alcoolisées','8000'],['4013','Ventes par plateformes de livraison','8000'],['5011','Coût des aliments','8320'],['5012','Coût des boissons','8320'],['5013','Emballages et contenants','8320'],['5442','Entretien de l’équipement de cuisine','8964'],['5632','Permis d’alcool et permis du MAPAQ','8764'],['5722','Uniformes et buanderie','9134'],['5752','Commissions des plateformes de livraison','9273']]},
 immeubles:{nom:'Immeubles locatifs',c:[['2186','Dépôts des locataires','2961'],['4051','Loyers résidentiels','8141'],['4052','Loyers commerciaux','8141'],['4053','Stationnement et buanderie','8141'],['5302','Intérêts hypothécaires','8713'],['5444','Déneigement et entretien du terrain','9010'],['5446','Conciergerie','9010'],['5642','Taxes municipales','9180'],['5644','Taxes scolaires','9180'],['5650','Frais de gestion immobilière','8871']]},
 detail:{nom:'Commerce de détail et commerce en ligne',c:[['4015','Ventes en ligne','8000'],['5015','Droits de douane et courtage','8457'],['5025','Pertes et vols de stock','8458'],['5222','Publicité en ligne','8521'],['5742','Frais de plateforme de commerce électronique','9273']]},
 transport:{nom:'Transport et camionnage',c:[['1731','Camions et remorques','1742'],['1736','Amortissement cumulé - camions et remorques','1743'],['4040','Revenus de transport','8000'],['5061','Carburant des camions','9224'],['5062','Péages et pesées','9274'],['5254','Assurance camions et cargaison','8690'],['5482','Pneus et réparations des camions','8962'],['5502','Permis IFTA, IRP et immatriculation','9281']]},
 holding:{nom:'Société de portefeuille (holding)',c:[['1221','Avances aux filiales','2243'],['1511','Actions de filiales','2242'],['4411','Dividendes de filiales','8096'],['4412','Frais de gestion facturés aux filiales','8239'],['4451','Gains en capital','8211'],['5332','Frais de gestion de placements','8869']]},
 services:{nom:'Services : entretien, esthétique, coiffure, formation',c:[['4021','Ventes de produits','8000'],['5016','Produits utilisés pour les services','8320'],['5224','Commissions de plateformes de réservation','9273']]},
 autonome:{nom:'Travailleur autonome (entreprise individuelle)',ind:1,c:[['5707','Bureau à domicile','8810']]}};
function planType(type,{tx,emp,ind},extras=[]){const S=SECTEURS[type]||SECTEURS.general,indiv=ind||S.ind;const L=DEF_PLAN.split('\n').map(l=>{const m=l.match(/^(\S+)\s+(.*)$/);return m?[m[1],m[2]]:null}).filter(Boolean);
  const out=L.filter(([n])=>!(indiv&&['2160','2640','3010','3560','3580'].includes(n)));
  const G={};out.forEach(([n])=>{if(DEF_GIFI[n])G[n]=DEF_GIFI[n]});
  if(indiv){out.push(['3110','Mise de fonds du propriétaire'],['3120','Retraits du propriétaire'],['3130','Capital du propriétaire'])}
  [...S.c,...extras].forEach(([n,nm,g])=>{if(out.some(x=>x[0]===n))return;out.push([n,nm]);if(g&&!indiv)G[n]=g});
  if(indiv)Object.keys(G).forEach(k=>delete G[k]);
  out.sort((a,b)=>a[0].localeCompare(b[0],'fr',{numeric:true}));return{plan:out.map(p=>p.join(' ')).join('\n'),gifi:G}}
let FICHE=null,PDX=[];
/* le compte de l'actionnaire au passif : toutes ses entrées et sorties y vont, en plus ou en moins */
const actPassif=()=>PLAN.find(([n,t])=>/^2/.test(n)&&!isHeader(n,t)&&/AVANCES? (DE|DES|D.UN) (L.)?ACTIONNAIRES?|PRETS? DES PROPRIETAIRES|PRETS? DE L.ACTIONNAIRE|DU A L.ACTIONNAIRE|ACTIONNAIRE/.test(norm(t))&&!/DIVIDENDE/.test(norm(t)))?.[0]||'';
function iaProfil(){const d=C?.desc||FICHE?.description||'';const f=FICHE||{};const parts=[];if(d)parts.push('Description : '+d);
  if(C?.profil?.type&&SECTEURS[C.profil.type])parts.push('Secteur : '+SECTEURS[C.profil.type].nom);
  const tx=C?.profil?.tx??f.tps_tvq,emp=C?.profil?.emp??f.employeur;if(tx!=null)parts.push('Inscrite TPS/TVQ : '+(tx?'oui':'non'));if(emp!=null)parts.push('Employeur (paie, DAS) : '+(emp?'oui':'non'));if(f.forme)parts.push('Forme : '+f.forme);
  if(C)parts.push('Méthode de comptabilisation : '+METH[methodeEff()]);if(comptesUSD().length)parts.push('Comptes en dollars US : '+comptesUSD().map(a=>a+' '+accName(a)).join(', '));
  {const a=actPassif();if(a)parts.push(`Actionnaire : toutes ses opérations (argent qu'il dépose ET argent qu'il retire) vont dans ${a} ${accName(a)}, au passif, en plus ou en moins; jamais dans un compte d'actif`)}
  return parts.length?'Profil de l’entreprise — '+parts.join(' · '):''}
async function chargerFiche(){FICHE=null;chargerFiche.fait=false;try{if(window.tlFiche&&C)FICHE=await window.tlFiche(C.nom,C.ficheId)}catch(e){}chargerFiche.fait=true;if(C&&tab==='set')renderSettings();if(C&&tab==='home')renderHome().catch(()=>{})}
function pdOuvrir(nom){$('pdNom').textContent=nom;$('pdType').innerHTML=Object.entries(SECTEURS).map(([k,v])=>`<option value="${k}">${esc(v.nom)}</option>`).join('');$('pdDesc').value='';$('pdOut').innerHTML='';$('pdMsg').textContent='';PDX=[];
  $('pdAi').disabled=!sampleFn;$('pdTx').checked=true;$('pdEmp').checked=false;$('pdInd').checked=false;
  if(window.tlFiche)window.tlFiche(nom).then(f=>{if(!f)return;if(f.description)$('pdDesc').value=f.description;if(f.tps_tvq!=null)$('pdTx').checked=!!f.tps_tvq;if(f.employeur!=null)$('pdEmp').checked=!!f.employeur;if(/individuelle/i.test(f.forme||''))$('pdInd').checked=true;$('pdMsg').textContent='Renseignements repris de la fiche du client dans Gestion du cabinet.'}).catch(()=>{});
  pdApercu();const d=$('pdDlg');try{d.showModal()}catch(e){d.setAttribute('open','')}}
function pdApercu(){const t=$('pdType').value,S=SECTEURS[t];const r=planType(t,{tx:$('pdTx').checked,emp:$('pdEmp').checked,ind:$('pdInd').checked},PDX.filter(x=>x.on).map(x=>[x.n,x.nm,x.g]));
  const nb=r.plan.split('\n').length;$('pdOut').innerHTML=`<p class="note" style="margin:0 0 6px">${nb} comptes au plan${S.c.length?` dont ${S.c.length} propres au secteur`:''}${PDX.length?` · ${PDX.filter(x=>x.on).length} proposé(s) par l’IA`:''}.</p>`+
    (S.c.length?`<p style="margin:4px 0"><strong>Comptes du secteur :</strong> ${S.c.map(c=>esc(c[0]+' '+c[1])).join(' · ')}</p>`:'')+
    (PDX.length?`<p style="margin:8px 0 4px"><strong>Proposés par l’IA</strong> (décochez ceux que vous ne voulez pas) :</p>${PDX.map((x,i)=>`<label class="opt" style="display:flex;gap:6px"><input type="checkbox" data-pdx="${i}"${x.on?' checked':''}> ${esc(x.n+' '+x.nm)}${x.g?` <small class="note">IGRF ${esc(x.g)}</small>`:''}${x.pq?` <small class="note">— ${esc(x.pq)}</small>`:''}</label>`).join('')}`:'')}
async function pdAi(){const desc=$('pdDesc').value.trim();if(!desc){$('pdMsg').textContent='Décrivez d’abord l’entreprise.';return}$('pdAi').disabled=true;$('pdMsg').textContent='L’IA analyse la description…';
  try{const base=planType($('pdType').value,{tx:$('pdTx').checked,emp:$('pdEmp').checked,ind:$('pdInd').checked}).plan;
    const r=await sampleFn.json(`Tu es CPA au Québec. On crée le plan comptable d'un nouveau client de tenue de livres.
Description de l'entreprise : ${desc}
Secteurs offerts (id : nom) : ${Object.entries(SECTEURS).map(([k,v])=>k+' : '+v.nom).join(' ; ')}
Plan actuel (avec le secteur choisi) :
${base}

1) Choisis le secteur le plus approprié (id).
2) Propose au plus 10 comptes supplémentaires vraiment utiles pour CETTE entreprise et absents du plan, avec un numéro libre qui respecte les plages (plan Sage 50 : 1xxx actif, 2xxx passif, 3xxx avoir, 4xxx revenus, 5xxx charges) et le code IGRF de l'ARC le plus précis (liste officielle ci-dessous; jamais un code de total).
3) Indique aussi si l'entreprise semble avoir des employés et être inscrite à la TPS/TVQ (true, false ou null si on ne sait pas).
Codes IGRF :
${igrfListe()}

Réponds uniquement en JSON : {"secteur":"professionnel","employes":true,"tpstvq":true,"comptes":[{"numero":"5712","nom":"...","igrf":"9150","pourquoi":"..."}]}`,{modelTier:'default'});
    if(r?.secteur&&SECTEURS[r.secteur])$('pdType').value=r.secteur;if(typeof r?.employes==='boolean')$('pdEmp').checked=r.employes;if(typeof r?.tpstvq==='boolean')$('pdTx').checked=r.tpstvq;
    const cur=planType($('pdType').value,{tx:$('pdTx').checked,emp:$('pdEmp').checked,ind:$('pdInd').checked}).plan.split('\n').map(l=>l.split(' ')[0]);
    PDX=(Array.isArray(r?.comptes)?r.comptes:[]).filter(c=>/^[1-6]\d{3}$/.test(String(c.numero))&&!cur.includes(String(c.numero))&&c.nom).slice(0,10).map(c=>({n:String(c.numero),nm:String(c.nom).slice(0,60),g:igrfOk(String(c.igrf||''))?String(c.igrf):'',pq:String(c.pourquoi||'').slice(0,100),on:true}));
    $('pdMsg').textContent=`Secteur suggéré : ${SECTEURS[$('pdType').value].nom}. ${PDX.length} compte(s) proposé(s).`;pdApercu()}
  catch(e){$('pdMsg').textContent='L’IA n’a pas pu répondre.'}$('pdAi').disabled=!sampleFn}
function pdCreer(sage){const nom=$('pdNom').textContent;const d=$('pdDlg');d.close?d.close():d.removeAttribute('open');
  const id=local?'c'+Date.now():db.collection('clients').doc().id;const prof={type:$('pdType').value,tx:$('pdTx').checked,emp:$('pdEmp').checked,ind:$('pdInd').checked};
  const r=sage?{plan:DEF_PLAN,gifi:{}}:planType(prof.type,prof,PDX.filter(x=>x.on).map(x=>[x.n,x.nm,x.g]));
  C={id,nom,plan:r.plan,gifi:r.gifi,desc:$('pdDesc').value.trim(),profil:prof,rules:[],dfmt:'yy',notes:'',last:''};Object.assign(C,detectSpecial(C));C.src=banqueDef()||'1060';
  setPlan();C.src=banqueDef();saveClient();$('newName').value='';
  if(!local)CLIENTS.push({id,...cleanClient(C)});openClient(id,!!sage)}
$('pdType').onchange=()=>{PDX=[];pdApercu()};['pdTx','pdEmp','pdInd'].forEach(k=>$(k).onchange=pdApercu);
$('pdOut').addEventListener('change',e=>{const i=e.target.dataset.pdx;if(i!=null){PDX[+i].on=e.target.checked;pdApercu()}});
$('pdAi').onclick=pdAi;$('pdGo').onclick=()=>pdCreer(false);$('pdSage').onclick=()=>pdCreer(true);$('pdX').onclick=()=>{const d=$('pdDlg');d.close?d.close():d.removeAttribute('open')};


/* ---------- ouverture d'un dossier ---------- */
async function openClient(id,isNew){
  const c=CLIENTS.find(x=>x.id===id)||(local&&LOCAL.clients[id]&&{id,...LOCAL.clients[id]});if(!c)return;
  C=JSON.parse(JSON.stringify(c));C.id=id;if(typeof PSIM!=='undefined'){PSIM=null;const ps=document.getElementById('pySim');if(ps){const o=document.getElementById('psOut');if(o)o.innerHTML='';if(ps.open)setTimeout(()=>{try{psUI()}catch(_){}},0)}}setPlan();migrateEx();fillExSel();useEx(C.exCur,true);MIS=null;
  $('vList').hidden=true;$('vClient').hidden=false;window.scrollTo(0,0);
  $('cName').textContent=C.nom;$('cSub').textContent=`${PLAN.length} comptes au plan · ${(C.rules||[]).length} règles apprises · transitoire ${C.tr||'non défini'}`;
  FICHE=null;AUDSNAP=null;audClient();if(C.sage50===undefined)C.sage50=false;sageUI();chargerFiche();fillSelects();renderRules();renderSettings();renderChat();$('planTxt').value=C.plan;await loadInv();$('planMsg').textContent='';
  const now=new Date(),pm=new Date(now.getFullYear(),now.getMonth()-1,1);
  $('pMois').value=C.last||`${pm.getFullYear()}-${String(pm.getMonth()+1).padStart(2,'0')}`;
  {const e=curEx();if(e&&($('pMois').value<e.deb.slice(0,7)||$('pMois').value>e.fin.slice(0,7)))$('pMois').value=e.fin.slice(0,7)<$('pMois').value?e.fin.slice(0,7):e.deb.slice(0,7)}
  $('pSrc').value=C.src||$('pSrc').value;
  setTab(isNew?'plan':'home');
  if(isNew)$('planMsg').textContent='Nouveau dossier : versez le plan comptable du client pour commencer.';
  mode='m';document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode==='m'));$('lMois').hidden=false;$('lFrom').hidden=$('lTo').hidden=true;$('pClear').hidden=false;$('pOpen').textContent='Ouvrir la période';$('rFrom').value=$('rTo').value='';
  LIENDOS.clear();LIENUSE=[];lienCharger().then(async n=>{if((C.links||[]).length)await lienUsage();if(n&&P&&autoMatch()){savePer();render()}if(tab==='links')renderLinks()}).catch(()=>{});
  await openPeriod();
}
$('back').onclick=()=>{if(P)savePerNow();C=null;P=null;$('vClient').hidden=true;$('vList').hidden=false;renderList();navPush()};

