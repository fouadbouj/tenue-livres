/* Portail client — espace Entreprise : documents du cabinet à payer, dépôt de documents, échéancier, messages */
(()=>{
const notify=(m,err)=>{let t=document.getElementById('ntf');if(!t){t=document.createElement('div');t.id='ntf';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=(err?'':'✓ ')+m;t.className=(err?'err ':'')+'on';clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),4500)};
const $=id=>document.getElementById(id);let sb,U,esc,ENTS=[],CUR=null,SUB='pub',DEP=null,UP=[];
const dl=x=>x?new Date((x.length===10?x+'T12:00':x)).toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}):'—';
const money=v=>v==null?'':new Intl.NumberFormat('fr-CA',{style:'currency',currency:'CAD'}).format(v);
const safe=n=>n.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120);
const iso=d=>d.toISOString().slice(0,10),finMois=(y,m)=>new Date(Date.UTC(y,m,0));
/* Code d'invitation : gardé sur l'appareil jusqu'à ce qu'il soit utilisé, pour survivre à la création du compte
   (le lien de confirmation du courriel ramène au portail sans le code) */
/* Un paiement à faire : payable à un gouvernement; le montant peut être seulement sur la déclaration jointe */
/* Nom de l'onglet selon ce que la personne a réellement : une entreprise, plusieurs, ou seulement son dossier personnel */
function nomDossiers(){const so=ENTS.filter(e=>estSoc(e)).length,pa=ENTS.length-so;
  return so&&!pa?(so>1?['Mes entreprises','Entreprises']:['Mon entreprise','Entreprise']):pa&&!so?['Documents et paiements','Documents']:so&&pa?['Entreprises et documents','Dossiers']:['Mon entreprise','Entreprise']}
function nommerOnglet(){const b=document.querySelector('[data-sp="ent"]');if(!b)return;const[l,c]=nomDossiers();b.setAttribute('aria-label',l);const L=b.querySelector('.lg'),C=b.querySelector('.ct');if(L)L.textContent=l;if(C)C.textContent=c}
const aPayer=p=>!!p.organisme&&p.organisme!=='Aucun paiement'&&!p.signature_requise&&(p.montant>0||p.montant==null),mt=p=>p.montant>0?FXm(p.montant):'montant sur la déclaration jointe',FXm=n=>Number(n).toLocaleString('fr-CA',{style:'currency',currency:'CAD'});
const QS=new URLSearchParams(location.search),INVK='bcpa-invite',invG=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
if(QS.get('invite')){try{localStorage.setItem(INVK,QS.get('invite'))}catch(e){}}
const invite=QS.get('invite')||invG(INVK)||'';let depot=QS.get('depot')||'';

document.addEventListener('click',e=>{if(e.target.closest('#aCodeGo')){space('ent');setTimeout(()=>{const i=document.getElementById('iCode');if(i){i.scrollIntoView({block:'center'});i.focus()}},400)}});
document.addEventListener('portail-pret',()=>{({sb,U,esc}=window.PORTAIL);space(invite||depot?'ent':window.PORTAIL_CMD_ATTENTE?.()?'cmd':'accueil')});
document.addEventListener('click',e=>{const b=e.target.closest('[data-sp]');if(b)space(b.dataset.sp)});
function space(sp,garder){document.querySelectorAll('#space button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sp===sp));$('perso').hidden=sp!=='perso';$('ent').hidden=sp!=='ent';$('accueil').hidden=sp!=='accueil';if($('cmd'))$('cmd').hidden=sp!=='cmd';
  if(sp==='ent')loadEnts();if(sp==='accueil')accueil();if(sp==='cmd'&&!garder)window.PORTAIL_CMD?.()}
window.PORTAIL_ESPACE=space;

/* --- accueil : ce qu'il y a à faire, puis les sections (impôts personnels, entreprises, échéancier, messages) --- */
async function accueil(){const z=$('accueil');z.innerHTML='<div class="card"><p class="sub">Chargement…</p></div>';
  try{await attendrePret();await accueil0()}catch(e){console.error('Accueil',e);z.innerHTML=`<div class="card"><p class="msg err">L’accueil n’a pas pu se charger (${esc(e.message||String(e))}).</p><div class="row" style="gap:8px"><button class="sm" id="aRe">Réessayer</button><button class="sm" data-sp="perso">Impôts personnels</button><button class="sm" data-sp="ent">Entreprise</button></div></div>`;$('aRe').onclick=()=>accueil()}}
async function accueil0(){const auj=new Date(),Y=auj.getMonth()>=10?auj.getFullYear():auj.getFullYear()-1,j=iso(auj);
  const[so,cl,pu,ct]=await Promise.all([limite(sb.from('pc_soumissions').select('annee,statut,updated_at').eq('user_id',U.id)),mesEnts(),
    limite(sb.from('cc_publications').select('id,client_id,titre,montant,echeance,paye_le,signature_requise,signe_le,contrat_id,organisme')),limite(sb.from('cc_contrats').select('id,client_id,statut'))]);const cm=await limite(sb.from('cc_commandes').select('id,numero,service,statut').eq('user_id',U.id)).catch(()=>({data:[]}));const CMDS=(cm&&!cm.error&&cm.data)||[];
  if(cl.error)throw cl.error;ENTS=cl.data||[];nommerOnglet();{const so=ENTS.filter(e=>estSoc(e)),h=document.getElementById('hi');if(h&&so.length===1)h.textContent='Bonjour, '+so[0].nom}const nomE=id=>ENTS.find(e=>e.id===id)?.nom||'';const P=(pu.data||[]).filter(p=>ENTS.some(e=>e.id===p.client_id)),S=(so.data||[]).find(x=>x.annee===Y);
  const signer=P.filter(p=>p.signature_requise&&!p.signe_le&&!p.contrat_id),ctr=(ct.data||[]).filter(k=>k.statut==='envoyé'&&ENTS.some(e=>e.id===k.client_id)),payer=P.filter(p=>!p.paye_le&&aPayer(p));
  const todo=[...ctr.map(k=>({t:'Contrat de services à lire et signer',s:nomE(k.client_id),c:k.client_id,b:'Lire et signer'})),...signer.map(p=>({t:p.titre+' à signer',s:nomE(p.client_id),c:p.client_id,b:'Lire et signer'})),
    ...CMDS.filter(c=>['brouillon','prix proposé'].includes(c.statut)).map(c=>({t:c.statut==='brouillon'?'Commande à terminer : '+c.service:'Prix reçu : '+c.service,s:c.numero||'',cmd:c.id,b:c.statut==='brouillon'?'Continuer':'Voir le prix'})),
    ...payer.map(p=>({t:'À payer : '+p.titre,s:`${nomE(p.client_id)} · ${mt(p)}${p.echeance?' · au plus tard le '+dl(p.echeance):''}`,c:p.client_id,b:'Voir le paiement',r:p.echeance&&p.echeance<j}))];
  const perso=!S?['Pas encore commencée','Commencer','g']:S.statut==='brouillon'?['Commencée : à terminer et envoyer','Continuer','g']:[`Envoyée le ${dl(S.updated_at)} — nous nous en occupons`,'Voir','ok'];
  const E=[{d:`${Y+1}-04-30`,t:'Déclaration de revenus personnelle et paiement du solde',s:'Impôts personnels'},{d:`${Y+1}-06-15`,t:'Déclaration des travailleurs autonomes (le solde reste dû le 30 avril)',s:'Impôts personnels'},
    ...ENTS.flatMap(e=>echeances(e).map(x=>({...x,s:e.nom+' · '+x.s}))),...payer.filter(p=>p.echeance).map(p=>({d:p.echeance,t:'Paiement : '+p.titre,s:`${nomE(p.client_id)} · ${mt(p)}`,r:1}))]
    .filter(x=>x.d>=j).sort((a,b)=>a.d.localeCompare(b.d)).slice(0,6);
  const carte=(ic,t,corps,pied)=>`<div class="card" style="margin:0;display:flex;flex-direction:column;gap:8px"><h2 style="margin:0;font-size:18px">${ic} ${t}</h2><div style="flex:1">${corps}</div>${pied?`<div class="row" style="gap:6px;flex-wrap:wrap">${pied}</div>`:''}</div>`;
  $('accueil').innerHTML=`<div class="card" style="border:2px solid ${todo.length?'var(--gold)':'var(--line)'}"><h2 style="margin-top:0">${todo.length?`À faire (${todo.length})`:'Tout est à jour'}</h2>
    ${todo.length?todo.map(x=>`<div class="row" style="justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line)"><div><strong>${esc(x.t)}</strong>${x.r?' <span class="pill r">En retard</span>':''}<br><small class="sub">${esc(x.s)}</small></div><button class="pri sm" ${x.cmd?`data-cmdu="${x.cmd}"`:`data-acc="${x.c}"`}>${x.b}</button></div>`).join(''):'<p class="sub" style="margin:0">Rien à signer ni à payer pour le moment. ✓</p>'}</div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:14px;align-items:stretch">
   ${carte('🧾','Impôts personnels',`<p style="margin:0">Déclaration ${Y} : <span class="pill ${perso[2]}">${esc(perso[0])}</span></p><p class="sub" style="font-size:14px;margin:6px 0 0">Vos renseignements, vos feuillets et reçus, puis l’envoi — en trois étapes.</p>`,`<button class="sm pri" data-sp="perso">${perso[1]}</button>`)}
   ${carte('🏢',nomDossiers()[0],ENTS.length?ENTS.map(e=>`<div class="row" style="justify-content:space-between;align-items:center;padding:5px 0"><span>${esc(e.nom)}${estSoc(e)?'':' <small class="sub">(personnel)</small>'}</span><button class="sm" data-acc="${e.id}" data-accsub="pub">Ouvrir</button></div>`).join(''):'<p class="sub" style="font-size:14px;margin:0">Un avis de cotisation, une pièce oubliée? Déposez-la ici, nous la classons dans votre dossier. Pour le dossier d’une entreprise, entrez le code d’invitation remis par le cabinet.</p>',ENTS.length?`<button class="sm" data-acc="${ENTS[0].id}" data-accsub="dep">Déposer des documents</button>`:'<button class="sm pri" id="aCodeGo">J’ai un code d’invitation</button><button class="sm" data-pcm="1">Déposer un document</button><button class="sm" data-sp="ent">Entrer un code</button>')}
   ${carte('🛒','Commander un service','<p class="sub" style="font-size:14px;margin:0">Inscription à la TPS et à la TVQ, mise à jour au Registraire, relevé d’emploi, déclaration d’une année passée… Prix connu d’avance, carte débitée seulement à la livraison.</p>','<button class="sm pri" data-sp="cmd">Voir les services</button>')}
   ${carte('💬','Messages',`<p class="sub" style="font-size:14px;margin:0">Une question pour le cabinet? Écrivez-nous ici : ${ENTS.length?'la réponse arrive dans votre portail et par courriel':'nous vous répondons par courriel'}.</p>`,ENTS.length?`<button class="sm" data-acc="${ENTS[0].id}" data-accsub="msg">Écrire au cabinet</button>`:'<button class="sm" data-pcm="1">Écrire au cabinet</button>')}
  </div><div style="margin-top:14px">
   ${carte('📅','Prochaines échéances',E.length?`<table style="font-size:14px;width:100%"><tbody>${E.map(x=>`<tr><td style="white-space:nowrap;vertical-align:top;padding-right:10px"><strong>${dl(x.d)}</strong></td><td>${x.r?'<span class="pill r">À payer</span> ':''}${esc(x.t)}<br><small class="sub">${esc(x.s)}</small></td></tr>`).join('')}</tbody></table>`:'<p class="sub" style="margin:0">Aucune échéance à venir.</p>',ENTS.length?`<button class="sm" data-acc="${ENTS[0].id}" data-accsub="ech">Échéancier complet</button>`:'')}
  </div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-acc]');if(!b)return;CUR=b.dataset.acc;SUB=b.dataset.accsub||'pub';space('ent')});

/* chaque appel au serveur a une limite de temps : jamais de « Chargement… » sans fin; en cas de problème, un message clair et « Réessayer » */
const limite=(p,ms=20000)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(new Error('le serveur ne répond pas')),ms))]);
async function attendrePret(){for(let i=0;i<100&&!sb;i++){if(window.PORTAIL)({sb,U,esc}=window.PORTAIL);else await new Promise(r=>setTimeout(r,100))}}
async function loadEnts(){$('ent').innerHTML='<div class="card"><p class="sub">Chargement…</p></div>';
  try{await attendrePret();await loadEnts0()}catch(e){console.error('Espace entreprise',e);
    $('ent').innerHTML=`<div class="card"><p class="msg err">Vos dossiers n’ont pas pu s’ouvrir (${esc?esc(e.message||String(e)):String(e.message||e)}).</p><button class="sm" id="eRe" style="margin-top:8px">Réessayer</button></div>`;
    $('eRe').onclick=()=>loadEnts()}}
/* Seulement les dossiers reliés à CE compte (cc_acces). Un compte du cabinet voit tous les dossiers dans la base (droits du cabinet) :
   sans ce filtre, un employé connecté au portail verrait les dossiers de tous les clients. */
let LIE=false;
async function mesIds(){if(!LIE){LIE=true;try{await limite(sb.rpc('pc_lier_par_courriel'),8000)}catch(e){}}const r=await limite(sb.rpc('pc_mes_entreprises'));if(r.error)throw r.error;return (r.data||[]).map(x=>typeof x==='string'?x:x.pc_mes_entreprises||Object.values(x)[0])}
async function mesEnts(){const ids=await mesIds();if(!ids.length)return{data:[],error:null};
  /* fiche sans les champs internes du cabinet (supabase/securite_portail.sql); ancienne lecture directe si la fonction n'existe pas encore */
  const r=await limite(sb.rpc('pc_mes_fiches'));if(!r.error&&Array.isArray(r.data))return{data:r.data.filter(x=>ids.includes(x.id)),error:null};
  return limite(sb.from('cc_clients').select('*').in('id',ids).order('nom'))}
async function loadEnts0(){
  if(invite&&!sessionStorage.getItem('inv-'+invite)){sessionStorage.setItem('inv-'+invite,'1');const err=await limite(join(invite,false)).catch(e=>e?.message||'erreur');if(!err||/utilis|déjà|already|invalide|introuvable/i.test(String(err))){try{localStorage.removeItem(INVK)}catch(e){}}}
  const{data,error}=await mesEnts();ENTS=data||[];nommerOnglet();
  if(error){$('ent').innerHTML=`<div class="card"><p class="msg err">Vos dossiers sont indisponibles pour le moment.</p></div>`;return}
  if(depot&&ENTS.length){const{data:d}=await limite(sb.from('cc_demandes').select('id,client_id').eq('id',depot).maybeSingle());if(d){CUR=d.client_id;SUB='dep';DEP=d.id;depot=''}}
  if(!CUR||!ENTS.some(x=>x.id===CUR))CUR=ENTS[0]?.id||null;render()}
/* Un compte du cabinet ne doit jamais se relier au dossier d'un client (ex. en ouvrant le lien d'invitation pour l'essayer) */
async function estCabinet(){try{const r=await sb.from('tl_membres').select('user_id').eq('user_id',U.id).maybeSingle();return !!r.data}catch(_){return false}}
async function join(code,quiet){if(!window.PORTAIL_APERCU&&await estCabinet()){const m='Vous êtes connecté avec un compte du cabinet : ce code d’invitation est réservé au client. Il n’a pas été utilisé. Pour voir le portail du client, utilisez « 👁 Voir son portail » dans sa fiche.';if(!quiet)return m;alert(m);try{localStorage.removeItem(INVK)}catch(_){}return m}
const{data,error}=await sb.rpc('pc_rejoindre',{p_code:code});if(error){if(!quiet)return error.message;return}return null}

function render(){const ent=ENTS.find(x=>x.id===CUR);
  if(!ent){$('ent').innerHTML=`<div class="card"><h2>Espace entreprise</h2><p>Déposez les documents de votre entreprise (taxes, tenue de livres), retrouvez les déclarations préparées par le cabinet avec le montant et le code de paiement, et suivez vos échéances.</p>
    <div class="info">Pour accéder au dossier de votre entreprise, entrez le code d’invitation remis par Boujrad CPA. Vous ne l’avez pas? Écrivez-nous ou appelez le cabinet.</div>
    <div class="row" style="margin-top:12px;align-items:flex-end"><label class="f" style="width:260px"><b>Code d’invitation</b><input id="iCode" value="${esc(invite)}" autocomplete="off" style="text-transform:uppercase"></label><button class="pri" id="iGo">Accéder</button></div><div class="msg" id="iM"></div></div>`;return}
  if(SUB==='ech'&&!estSoc(ent))SUB='pub';
  $('ent').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between;align-items:flex-end">
    ${ENTS.length>1?`<label class="f" style="width:320px"><b>Dossier</b><select id="eSel">${ENTS.map(x=>`<option value="${x.id}"${x.id===CUR?' selected':''}>${esc(x.nom)}</option>`).join('')}</select></label>`:`<h2 style="margin:0">${esc(ent.nom)}</h2>`}
    <button class="sm" id="eAdd">Ajouter un dossier (code d’invitation)</button></div>
    <nav class="tabs" style="margin-top:14px">${[['pub','À payer et documents du cabinet'],['dep','Déposer des documents'],['fac','Factures'],['ech','Échéancier'],['msg','Messages']].filter(([k])=>k!=='ech'||estSoc(ent)).map(([k,l])=>`<button data-sub="${k}" aria-pressed="${SUB===k}">${l}</button>`).join('')}</nav><div id="eBody" style="margin-top:14px"><p class="sub">Chargement…</p></div></div>`;
  Promise.resolve().then(()=>limite(({pub:rPub,dep:rDep,fac:rFac,ech:rEch,msg:rMsg})[SUB](ent))).catch(e=>{console.error(e);const b=$('eBody');if(b)b.innerHTML=`<p class="msg err">Cette section n’a pas pu s’afficher (${esc(e.message||String(e))}). Rechargez la page; si ça continue, écrivez-nous.</p>`})}

/* --- documents du cabinet --- */
async function rPub(ent){const[{data},{data:ks}]=await Promise.all([sb.from('cc_publications').select('*').eq('client_id',ent.id).order('created_at',{ascending:false}),sb.from('cc_contrats').select('id,statut,signe_le').eq('client_id',ent.id)]);const L=data||[];
  const KS=Object.fromEntries((ks||[]).map(k=>[k.id,k.statut])),KC=Object.fromEntries((ks||[]).map(k=>[k.id,k.signe_le]));
  /* « À faire » : ce qui attend le client (payer, signer); « Archives » : tout ce qui est réglé, gardé avec sa date */
  const afaire=p=>(aPayer(p)&&!p.paye_le)||(p.signature_requise&&!p.signe_le&&!p.contrat_id)||(p.contrat_id&&KS[p.contrat_id]==='envoyé');
  const card=p=>`<div class="rep"><div class="row" style="justify-content:space-between"><div><strong>${esc(p.titre)}</strong><br><span class="sub" style="font-size:14px">${esc(p.type)}${p.periode?' · '+esc(p.periode):''} · publié le ${dl(p.created_at)}</span></div>${p.contrat_id&&KS[p.contrat_id]==='signé'?`<span class="pill ok">✓ Signé${KC[p.contrat_id]?' le '+dl(KC[p.contrat_id]):''}</span>`:p.contrat_id&&KS[p.contrat_id]==='annulé'?'<span class="pill">Annulé</span>':''}
      ${aPayer(p)?(p.paye_le?`<span class="pill ok">Payé le ${dl(p.paye_le)}</span>`:`<span class="pill r">À payer</span>`):''}</div>
      ${aPayer(p)?`<dl class="kv" style="margin-top:10px"><dt>Montant à payer</dt><dd><strong>${mt(p)}</strong></dd>${p.echeance?`<dt>Date limite</dt><dd>${dl(p.echeance)}</dd>`:''}${p.code_paiement?`<dt>${p.organisme==='ARC'?'Numéro de compte à inscrire':p.organisme==='Revenu Québec'?'Code de paiement':'Code ou référence de paiement'}</dt><dd><strong style="font-family:monospace;font-size:16px">${esc(p.code_paiement)}</strong> <button class="sm" data-copy="${esc(p.code_paiement)}">Copier</button></dd>`:''}</dl>${(!p.code_paiement||!(p.montant>0))&&(p.fichiers||[]).length?`<p class="info" style="margin:8px 0 0;font-size:14px">${!(p.montant>0)&&!p.code_paiement?'Le montant et le code de paiement sont':!(p.montant>0)?'Le montant est':'Le code de paiement est'} sur votre déclaration : cliquez « 📄 Voir votre déclaration » ci-dessous.</p>`:''}`:''}
      ${p.instructions?`<details style="margin-top:10px"${p.paye_le?'':' open'}><summary style="cursor:pointer;font-weight:600">Comment faire le paiement</summary><p style="white-space:pre-wrap;margin:8px 0 0;background:var(--soft);border-radius:10px;padding:10px 14px">${esc(p.instructions)}</p></details>`:''}
      ${p.signature_requise?(p.signe_le?`<div class="info" style="margin-top:10px;background:#eef8f2">✓ Signé électroniquement le ${dl(p.signe_le)} par ${esc(p.signe_nom||'')}${p.signe_titre?', '+esc(p.signe_titre):''}.</div>`:`<div class="alert" style="margin-top:10px;border-color:var(--gold);background:#fbf4e4;color:#5c430c"><strong style="color:#7a5a12">Document à signer</strong>Lisez-le, puis signez-le électroniquement ici. Ça prend environ deux minutes.</div>`):''}
      <div class="row" style="margin-top:10px">${p.contrat_id?(KS[p.contrat_id]==='signé'?`<button class="sm" data-ctr="${p.contrat_id}">📄 Voir le contrat signé</button>`:KS[p.contrat_id]==='envoyé'?`<button class="sm pri" data-ctr="${p.contrat_id}">Lire et signer le contrat</button>`:''):''}${p.signature_requise&&!p.signe_le?`<button class="sm pri" data-signer="${p.id}">Lire et signer</button>`:''}${p.signe_fichier?.path?`<button class="sm" data-open="${esc(p.signe_fichier.path)}" data-pub="${p.id}">📄 Copie signée</button>`:''}${(p.fichiers||[]).map((f,i)=>aPayer(p)&&i===0?`<button class="sm pri" data-open="${esc(f.path)}" data-pub="${p.id}" title="${esc(f.nom)}">📄 Voir votre déclaration</button>`:`<button class="sm" data-open="${esc(f.path)}" data-pub="${p.id}">📄 ${esc(f.nom)}</button>`).join('')}${aPayer(p)?(p.paye_le?`<button class="sm" data-pay="${p.id}" data-v="non payé">Annuler « payé »</button>`:`<button class="sm pri" data-pay="${p.id}" data-v="payé">J’ai fait le paiement</button>${p.difficulte_le?'':`<button class="sm" data-diff="${p.id}">Je ne pourrai pas payer à temps</button>`}`):''}</div>${!p.paye_le&&p.difficulte_le?`<p class="info" style="margin:10px 0 0;font-size:14px">Vous nous avez indiqué le ${dl(p.difficulte_le)} : « ${esc(p.difficulte?.choix||'')} ». Le cabinet communique avec vous. N’oubliez pas : la déclaration doit quand même être produite à temps, et tout montant payé avant la date limite réduit les intérêts.</p>`:''}</div>`,A=L.filter(afaire),R=L.filter(p=>!afaire(p));
  const due=L.filter(p=>aPayer(p)&&!p.paye_le);
  $('eBody').innerHTML=(due.length?`<div class="alert" style="border-color:var(--gold);background:#fbf4e4;color:#5c430c"><strong style="color:#7a5a12">${due.length} paiement${due.length>1?'s':''} à faire</strong>${due.some(p=>p.montant>0)?`Total : ${money(due.reduce((s,p)=>s+(+p.montant||0),0))}${due.some(p=>!(p.montant>0))?' (plus le montant indiqué sur la déclaration jointe)':''}. `:''}Le détail et le code de paiement sont ci-dessous.</div>`:'')+
    (L.length?`<h3 style="margin:4px 0 8px;font-size:17px">À faire${A.length?` (${A.length})`:''}</h3>${A.map(card).join('')||'<p class="sub" style="margin:0 0 6px">Rien à signer ni à payer pour le moment. ✓</p>'}
      ${R.length?`<details style="margin-top:16px"${A.length?'':' open'}><summary style="cursor:pointer;font-weight:700;font-size:17px">Archives — documents signés, payés ou reçus (${R.length})</summary><div style="margin-top:8px">${R.map(card).join('')}</div></details>`:''}`:'<p class="sub">Aucun document du cabinet pour l’instant. Les déclarations et avis de paiement préparés par Boujrad CPA apparaîtront ici.</p>')
    +`<p class="sub" style="font-size:13px;margin-top:12px">Le paiement se fait auprès du gouvernement (par votre institution financière ou les services en ligne de l’ARC et de Revenu Québec), pas auprès du cabinet. « J’ai fait le paiement » nous informe seulement que c’est fait.</p>`;
  L.filter(p=>!p.vu_le).forEach(p=>sb.rpc('pc_publication',{p_id:p.id,p_action:'vu'}))}

/* --- contrat de services : lecture et signature électronique --- */
const withSig=(h,k)=>k.signe_le?h.replace('</body>',`<div style="border:2px solid #1d7a4f;background:#eef8f2;padding:12px;margin:24px 0;font-size:10.5pt">Contrat accepté électroniquement par <strong>${esc(k.signe_nom)}</strong>${k.signe_titre?', '+esc(k.signe_titre):''}, le ${new Date(k.signe_le).toLocaleString('fr-CA',{dateStyle:'long',timeStyle:'short'})}, au moyen du portail client de Boujrad CPA Inc.</div></body>`):h;
/* preuve de réception : chaque ouverture d'un contrat, d'une facture ou d'un document du cabinet est notée (supabase/consultations.sql) */
const consulte=(objet,id,ref)=>{try{sb.rpc('pc_consulte',{p_objet:objet,p_id:id||null,p_ref:ref||null}).then(()=>{},()=>{})}catch(_){}};
async function openCtr(id,msg){consulte('contrat',id);const{data:k}=await sb.from('cc_contrats').select('*').eq('id',id).maybeSingle();if(!k){$('eBody').innerHTML='<p class="msg err">Contrat introuvable.</p>';return}
  $('eBody').innerHTML=`<div class="row" style="justify-content:space-between"><button class="sm" id="kRet">← Retour</button><span class="row" style="gap:8px"><button class="sm" id="kDl">⬇ Télécharger</button><button class="sm" id="kImp">Imprimer ou enregistrer en PDF</button></span></div>${msg?`<div class="info" style="margin-top:12px;background:#e6f5ec"><strong>${esc(msg)}</strong></div>`:''}
    <iframe id="kFr" sandbox="allow-same-origin allow-modals" title="Contrat de services" style="width:100%;height:70vh;border:1px solid var(--line);border-radius:10px;background:#fff;margin-top:12px"></iframe>
    ${k.statut==='envoyé'?`<div class="card" style="margin-top:12px;box-shadow:none;border:1px solid var(--line)"><h3 style="margin-top:0">Signature électronique</h3>${k.donnees?.dpa?`<div class="info" style="margin-bottom:12px"><strong>Débits préautorisés.</strong> Ce contrat prévoit un prélèvement mensuel de ${window.FACTURE?window.FACTURE.money(window.FACTURE.taxes(k.donnees.dpaMontant).total):''} (taxes incluses) le ${String(k.donnees.dpaJour||'1')==='1'?'1er':esc(k.donnees.dpaJour)} de chaque mois, à compter du ${dl(k.donnees.dpaDebut)}. Les conditions sont à l’annexe B du contrat. Inscrivez le compte à débiter :</div>
      <div class="grid"><label class="f"><b class="req">Titulaire du compte</b><input id="dT" value="${esc(ENTS.find(x=>x.id===k.client_id)?.nom||'')}"></label><label class="f"><b class="req">Institution (3 chiffres)</b><input id="dI" inputmode="numeric" maxlength="3" placeholder="815"></label><label class="f"><b class="req">Transit (5 chiffres)</b><input id="dR" inputmode="numeric" maxlength="5"></label><label class="f"><b class="req">Numéro de compte</b><input id="dC" inputmode="numeric" maxlength="12" autocomplete="off"></label></div>
      <p class="sub" style="font-size:13px;margin:6px 0">Ces numéros figurent au bas d’un chèque : transit (5 chiffres), institution (3 chiffres, ex. 815 pour Desjardins), puis le numéro de compte.</p>
      <label class="f"><b>Spécimen de chèque ou relevé d’information bancaire (recommandé)</b><input type="file" id="dF" accept=".pdf,.jpg,.jpeg,.png,.heic"></label>
      ${k.donnees.dpaRenonce?'<p style="margin:8px 0"><u><strong>Je renonce au délai de 10 jours entre la confirmation de l’accord et le premier débit.</strong></u></p>':''}<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">`:''}
      <div class="grid"><label class="f"><b class="req">Votre nom complet</b><input id="kNom" autocomplete="name"></label><label class="f"><b>Votre titre (s’il y a lieu)</b><input id="kTi" placeholder="Ex. Président"></label></div>
      <label class="opt" style="margin-top:10px"><input type="checkbox" id="kOk"> <span>J’ai lu le contrat et ses annexes${k.donnees?.dpa?', y compris l’accord de débits préautorisés,':''} je les accepte et je suis autorisé(e) à signer au nom du client. Je reconnais que cette acceptation électronique a la même valeur qu’une signature manuscrite.</span></label>
      <div class="row" style="margin-top:10px"><button class="pri" id="kSign" data-id="${k.id}">Signer le contrat</button><span class="msg" id="kMsg"></span></div></div>`:k.statut==='signé'?`<p class="sub" style="margin-top:10px">Signé le ${dl(k.signe_le)} par ${esc(k.signe_nom)}.</p>`:'<p class="sub">Ce contrat a été annulé.</p>'}`;
  $('kFr').srcdoc=withSig(k.html||'',k);
  /* copie signée : signatures des deux parties et coordonnées bancaires de l'annexe B (compte masqué) */
  if(k.statut==='signé'&&window.CONTRAT?.signer){let acc=null;if(k.donnees?.dpa){try{const r=await limite(sb.rpc('pc_mon_accord',{p_contrat:k.id}),8000);acc=Array.isArray(r.data)?r.data[0]:r.data;if(r.error)throw r.error}catch(e){try{const r=await sb.rpc('pc_mon_dpa',{p_client:k.client_id});acc=Array.isArray(r.data)?r.data[0]:r.data}catch(e2){}}}
    const f=$('kFr');if(f)f.srcdoc=window.CONTRAT.signer(k.html||'',k,acc)}}

/* --- factures --- */
async function rFac(ent){const[{data},{data:dpa}]=await Promise.all([sb.from('cc_factures').select('*').eq('client_id',ent.id).order('date',{ascending:false}),sb.rpc('pc_mon_dpa',{p_client:ent.id})]);const L=data||[],a=(dpa||[])[0],FX=window.FACTURE;
  const st={'à prélever':'Sera prélevée','transmise':'Prélèvement en cours','payée':'Payée','rejetée':'Débit refusé — à régler','à payer':'À payer'};
  $('eBody').innerHTML=`${a&&a.statut==='actif'?`<div class="info">Paiement par débit préautorisé : <strong>${FX.money(FX.taxes(a.montant).total)}</strong> (taxes incluses) le ${String(a.jour)==='1'?'1er':a.jour} de chaque mois, compte •••${esc(a.compte_fin)}. Pour changer de compte, écrivez-nous dans « Messages » au moins 10 jours avant le prochain débit.</div>`:''}
    <table class="tcartes" style="margin-top:12px"><thead><tr><th>Facture</th><th>Description</th><th class="r">Total</th><th>Statut</th><th></th></tr></thead><tbody>${L.map(f=>`<tr><td><strong>${esc(f.numero)}</strong><br><small class="sub">${dl(f.date)}</small></td><td>${esc((f.lignes||[]).map(l=>l.description).join(' · '))}</td><td class="r">${FX.money(f.total)}</td><td><span class="pill ${f.statut==='payée'?'ok':['rejetée','à payer'].includes(f.statut)?'r':''}">${st[f.statut]||esc(f.statut)}</span></td><td><button class="sm" data-fview="${f.id}">Voir ou imprimer</button></td></tr>`).join('')||'<tr><td colspan="5" class="sub">Aucune facture.</td></tr>'}</tbody></table>`;
  FACS=L}
let FACS=[];

/* --- dépôt de documents --- */
async function rDep(ent){const{data}=await sb.from('cc_demandes').select('*').eq('client_id',ent.id).order('fin',{ascending:false});const D=(data||[]).filter(d=>d.statut!=='annulée');
  const open=D.filter(d=>['à envoyer','envoyée'].includes(d.statut));
  if(!DEP)DEP=open[0]?.id||'divers';UP=[];
  $('eBody').innerHTML=`<label class="f" style="max-width:520px"><b>Documents pour</b><select id="dSel">${D.map(d=>`<option value="${d.id}"${DEP===d.id?' selected':''}>TPS/TVQ : ${dl(d.debut)} au ${dl(d.fin)}${['reçue','apportée au bureau'].includes(d.statut)?' (déjà reçue)':''}</option>`).join('')}<option value="divers"${DEP==='divers'?' selected':''}>Autres documents (tenue de livres, factures, lettres reçues)</option></select></label>
    ${DEP!=='divers'?`<p class="sub" style="margin:8px 0 0">À transmettre : ${esc(ent.documents||'')}</p>`:''}
    <div class="alert" style="margin-top:12px"><strong>Déposez tous les documents de la période en une seule fois.</strong>Nous préparons vos déclarations directement à partir de ce que vous déposez. Si quelque chose manque, gardez vos documents et revenez lorsque tout sera complet.</div>
    <div class="drop" id="eDrop" style="margin-top:12px"><p style="margin:0 0 10px"><strong>Glissez vos fichiers ici</strong> ou</p><input type="file" id="eFiles" multiple accept=".pdf,.jpg,.jpeg,.png,.heic,.heif,.webp,.csv,.xlsx,.xls,.doc,.docx,.txt,.ofx,.qbo,.zip" style="max-width:340px;margin:auto"><p class="sub" style="margin:8px 0 0;font-size:13px">25 Mo au maximum par fichier</p></div>
    <ul id="eList"></ul>${DEP==='divers'?'<label class="f"><b>Message pour le cabinet (facultatif)</b><textarea id="eNote" style="min-height:70px"></textarea></label>':''}
    <div class="row" style="margin-top:10px"><button class="pri" id="eFin" disabled>J’ai terminé : envoyer au cabinet</button></div><div class="msg" id="eM"></div>`}
async function upload(files){const m=$('eM');m.className='msg';for(const f of files){if(f.size>26214400){m.textContent=f.name+' : trop gros.';m.className='msg err';continue}
    const path=`c/${CUR}/${DEP}/${Date.now()}-${safe(f.name)}`;m.textContent='Envoi de '+f.name+'…';const{error}=await sb.storage.from('documents').upload(path,f,{contentType:f.type||undefined});
    if(error){m.textContent=f.name+' : envoi impossible.';m.className='msg err';continue}UP.push({path,nom:f.name,taille:f.size});$('eList').insertAdjacentHTML('beforeend',`<li>${esc(f.name)}</li>`)}
  if(UP.length&&m.className!=='msg err')m.textContent=`${UP.length} document(s) prêt(s). Cliquez sur « J’ai terminé » quand tout est déposé.`;$('eFin').disabled=!UP.length}

/* --- échéancier --- */
/* société seulement : un dossier de particulier n'a ni TPS/TVQ ni T2 (ses dates d'impôt personnel sont déjà dans l'accueil) */
const estSoc=e=>e.type!=='particulier'&&!/individuelle|personnes|particulier/i.test(e.forme||'');
function echeances(ent){if(!estSoc(ent))return[];const pas=ent.frequence==='mensuelle'?1:ent.frequence==='trimestrielle'?3:12,M=+String(ent.tps_fin_exercice||'').slice(0,2)||(pas===1?12:0),auj=new Date(),L=[];
  /* TPS/TVQ : seulement d'après la fin d'exercice TPS/TVQ; impôt : seulement d'après la fin d'exercice de l'impôt */
  if(M&&ent.tps_tvq!==false)for(let y=auj.getFullYear()-1;y<=auj.getFullYear()+1;y++)for(let m=1;m<=12;m++){if(pas>1&&((m-M)%pas+pas)%pas!==0)continue;const fin=finMois(y,m),ech=pas===12?finMois(y,m+3):finMois(y,m+1);if(ech<auj)continue;
    L.push({d:iso(ech),t:`Déclaration et paiement de TPS/TVQ`,s:`Période se terminant le ${dl(iso(fin))}`})}
  const Mi=+String(ent.fin_exercice||'').slice(0,2);
  if(Mi)for(let y=auj.getFullYear()-1;y<=auj.getFullYear()+1;y++){const fe=finMois(y,Mi);const t2=finMois(y,Mi+6),sol=finMois(y,Mi+2),sol3=finMois(y,Mi+3);
    if(sol>=auj)L.push({d:iso(sol),t:'Paiement du solde d’impôt de la société',s:`Exercice terminé le ${dl(iso(fe))} · 3 mois (${dl(iso(sol3))}) pour certaines SPCC admissibles`});
    if(t2>=auj)L.push({d:iso(t2),t:'Production des déclarations de revenus de la société (T2 et CO-17)',s:`Exercice terminé le ${dl(iso(fe))}`})}
  return L}
function rEch(ent){const L=echeances(ent);
  sb.from('cc_publications').select('titre,montant,echeance,paye_le,organisme,signature_requise').eq('client_id',ent.id).not('echeance','is',null).then(({data})=>{(data||[]).filter(p=>!p.paye_le&&aPayer(p)).forEach(p=>L.push({d:p.echeance,t:`Paiement : ${p.titre}`,s:mt(p),r:1}));
    L.sort((a,b)=>a.d.localeCompare(b.d));$('eBody').innerHTML=`<p class="sub" style="font-size:14px">Dates générales selon votre fréquence de déclaration (${esc(ent.frequence)}) et votre fin d’exercice. Le cabinet vous confirme les montants.</p>
      <table><thead><tr><th>Date</th><th>Échéance</th></tr></thead><tbody>${L.slice(0,12).map(x=>`<tr><td style="white-space:nowrap"><strong>${dl(x.d)}</strong></td><td>${x.r?'<span class="pill r">À payer</span> ':''}${esc(x.t)}<br><small class="sub">${esc(x.s)}</small></td></tr>`).join('')}</tbody></table>`})}

/* --- messages --- */
async function rMsg(ent){const{data}=await sb.from('cc_messages').select('*').eq('client_id',ent.id).order('created_at');
  $('eBody').innerHTML=`<div id="mList" style="display:grid;gap:10px;max-height:460px;overflow:auto">${(data||[]).map(m=>`<div style="justify-self:${m.auteur==='client'?'end':'start'};max-width:80%;background:${m.auteur==='client'?'var(--soft)':'#fbf4e4'};border-radius:12px;padding:10px 14px">
    <small class="sub">${m.auteur==='client'?'Vous':'Boujrad CPA'} · ${dl(m.created_at)}</small><div style="white-space:pre-wrap">${esc(m.texte)}</div>${(m.fichiers||[]).map(f=>`<button class="sm" data-open="${esc(f.path)}" style="margin-top:6px">${esc(f.nom)}</button>`).join(' ')}</div>`).join('')||'<p class="sub">Aucun message. Écrivez-nous ici pour toute question sur votre dossier.</p>'}</div>
    <div class="alert" style="margin-top:12px"><strong>Des documents à nous envoyer?</strong> Relevés, factures, lettres : utilisez <b>Déposer des documents</b>, ils arrivent directement dans votre dossier. Vous pouvez aussi glisser vos fichiers ici. <button class="sm" data-sub="dep" style="margin-left:6px">Déposer des documents</button></div>
    <label class="f" style="margin-top:12px"><b>Nouveau message</b><textarea id="mTxt" style="min-height:80px" placeholder="Votre question ou votre message"></textarea></label><div class="row" style="margin-top:8px"><button class="pri" id="mGo">Envoyer</button><span class="msg" id="mM"></span></div>`;const l=$('mList');l.scrollTop=l.scrollHeight}

/* fichiers glissés dans les Messages : on les envoie au bon endroit (Déposer des documents › Autres documents) */
document.addEventListener('dragover',e=>{if(SUB==='msg'&&$('mTxt')&&e.dataTransfer?.types?.includes('Files'))e.preventDefault()});
document.addEventListener('drop',async e=>{if(SUB!=='msg'||!$('mTxt')||!e.dataTransfer?.files?.length)return;e.preventDefault();const files=[...e.dataTransfer.files];
  const note=$('mTxt').value.trim();SUB='dep';DEP='divers';const ent=ENTS.find(x=>x.id===CUR);await rDep(ent);
  document.querySelectorAll('[data-sub]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.sub==='dep')));
  if(note&&$('eNote'))$('eNote').value=note;await upload(files);$('eM').textContent+=' Vos fichiers ont été placés dans « Déposer des documents » : cliquez sur « J’ai terminé » pour les envoyer.'});
/* --- événements --- */
document.addEventListener('change',e=>{const t=e.target;if(!$('ent')||$('ent').hidden)return;
  if(t.id==='eSel'){CUR=t.value;DEP=null;render()}if(t.id==='dSel'){DEP=t.value;rDep(ENTS.find(x=>x.id===CUR))}if(t.id==='eFiles'){upload([...t.files]);t.value=''}});
document.addEventListener('dragover',e=>{const d=e.target.closest?.('#eDrop');if(d){e.preventDefault();d.classList.add('over')}});
document.addEventListener('drop',e=>{const d=e.target.closest?.('#eDrop');if(d){e.preventDefault();d.classList.remove('over');upload([...e.dataTransfer.files])}});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||$('ent').hidden)return;const ent=ENTS.find(x=>x.id===CUR);
  if(b.id==='iGo'){const err=await join($('iCode').value);if(err){$('iM').textContent=err==='code invalide ou déjà utilisé'?'Code invalide ou déjà utilisé.':err;$('iM').className='msg err';return}await loadEnts();notify('Dossier ajouté à votre portail');return}
  if(b.id==='eAdd'){CUR=null;ENTS=[];render();return}
  if(b.dataset.sub){SUB=b.dataset.sub;render();return}
  if(b.dataset.ctr){openCtr(b.dataset.ctr);return}
  if(b.dataset.fview){const f=FACS.find(x=>x.id===b.dataset.fview);consulte('facture',b.dataset.fview);const w=window.open('','_blank');if(w){w.document.write(window.FACTURE.factureHtml(f,ent).replace('</body>','<script>setTimeout(()=>print(),300)<\/script></body>'));w.document.close()}return}
  if(b.id==='kSign'){const nom=$('kNom').value.trim();if(!nom||!$('kOk').checked){$('kMsg').textContent='Inscrivez votre nom et cochez la case pour accepter.';$('kMsg').className='msg err';return}
    if($('dI')){const I=$('dI').value.trim(),R=$('dR').value.trim(),C=$('dC').value.replace(/\s/g,''),T=$('dT').value.trim();
      if(!T||!/^\d{3}$/.test(I)||!/^\d{5}$/.test(R)||!/^[\d-]{5,12}$/.test(C)){$('kMsg').textContent='Vérifiez le compte : titulaire, institution (3 chiffres), transit (5 chiffres) et numéro de compte (5 à 12 chiffres).';$('kMsg').className='msg err';return}
      b.disabled=true;let spec=null;const f=$('dF').files[0];if(f){const path=`c/${CUR}/divers/${Date.now()}-specimen-${safe(f.name)}`;const up=await sb.storage.from('documents').upload(path,f,{contentType:f.type||undefined});if(!up.error)spec={path,nom:f.name}}
      const{error:e1}=await sb.rpc('pc_signer_dpa',{p_contrat:b.dataset.id,p_titulaire:T,p_institution:I,p_transit:R,p_compte:C,p_renonce:!!(await sb.from('cc_contrats').select('donnees').eq('id',b.dataset.id).maybeSingle()).data?.donnees?.dpaRenonce,p_nom:nom,p_specimen:spec});
      if(e1){$('kMsg').textContent='Accord de DPA impossible : '+e1.message;$('kMsg').className='msg err';b.disabled=false;return}}
    b.disabled=true;const{error}=await sb.rpc('pc_signer_contrat',{p_id:b.dataset.id,p_nom:nom,p_titre:$('kTi').value.trim()});
    if(error){$('kMsg').textContent='Signature impossible : '+error.message;$('kMsg').className='msg err';b.disabled=false;return}
    const pub=(await sb.from('cc_publications').select('id').eq('contrat_id',b.dataset.id).maybeSingle()).data;if(pub)sb.functions.invoke(window.CONFIG?.FONCTION_AVIS||'cc-avis',{body:{action:'signature',publication_id:pub.id}}).catch(()=>{});
    openCtr(b.dataset.id,'Merci! Votre contrat est signé. Une copie reste disponible ici en tout temps.');notify('Contrat signé. Merci!');return}
  if(b.id==='kRet'){rPub(ent);return}
  if(b.id==='kDl'){/* copie du contrat en fichier : s'ouvre dans n'importe quel navigateur, sur téléphone aussi */
    const html=$('kFr').srcdoc||'',nom=(($('kFr').contentDocument?.title||'Contrat de services').replace(/[\\/:*?"<>|]+/g,'-').slice(0,80))+'.html';
    const u=URL.createObjectURL(new Blob([html],{type:'text/html'})),a=document.createElement('a');a.href=u;a.download=nom;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);return}
  if(b.id==='kImp'){/* impression dans la page (fonctionne même si les fenêtres surgissantes sont bloquées), sinon nouvelle fenêtre */
    try{const fw=$('kFr').contentWindow;fw.focus();fw.print();return}catch(_){}
    const w=window.open('','_blank');if(w){w.document.write($('kFr').srcdoc.replace('</body>','<script>setTimeout(()=>print(),300)<\/script></body>'));w.document.close()}else{$('kDl')?.click()}return}
  if(b.dataset.copy){navigator.clipboard?.writeText(b.dataset.copy);b.textContent='Copié';return}
  if(b.dataset.open){const{data,error}=await sb.storage.from('documents').createSignedUrl(b.dataset.open,300);if(!error)window.open(data.signedUrl,'_blank','noopener');if(b.dataset.pub){sb.rpc('pc_publication',{p_id:b.dataset.pub,p_action:'vu'});consulte('publication',b.dataset.pub)}else if(/\/cabinet\//.test(b.dataset.open))consulte('document',null,b.dataset.open);return}
  if(b.dataset.diff){const id=b.dataset.diff;let d=document.getElementById('diffDlg');if(!d){d=document.createElement('dialog');d.id='diffDlg';d.style.cssText='max-width:520px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
    d.innerHTML=`<form method="dialog"><h2 style="margin-top:0">Vous ne pourrez pas payer à temps?</h2><p class="sub" style="font-size:14px">Dites-le-nous maintenant : c’est beaucoup plus facile de trouver une solution avant la date limite qu’après.</p>
      ${['J’ai besoin d’une entente de paiement','Je vais payer une partie maintenant','Autre'].map((t,i)=>`<label class="opt" style="margin:6px 0"><input type="radio" name="dfc" value="${t}"${i?'':' checked'}> <span>${t}</span></label>`).join('')}
      <label class="f" style="margin-top:8px"><b>Un mot pour le cabinet (facultatif)</b><textarea id="dfMsg" rows="3" placeholder="Ex. : je peux payer 1 000 $ maintenant et le reste en mars."></textarea></label>
      <p class="sub" style="font-size:13px;margin:10px 0 0">Une entente de paiement se demande à Revenu Québec ou à l’ARC. Le cabinet peut s’en occuper pour vous grâce à votre procuration. La déclaration doit quand même être produite à temps, et des intérêts s’appliquent sur le solde impayé.</p>
      <div class="row" style="gap:8px;margin-top:14px"><button class="pri" id="dfGo" value="">Aviser le cabinet</button><button class="sm" value="x">Annuler</button></div></form>`;d.showModal();
    d.querySelector('#dfGo').onclick=async ev=>{ev.preventDefault();const ch=d.querySelector('[name=dfc]:checked')?.value||'Autre';ev.target.disabled=true;const{error}=await sb.rpc('pc_difficulte',{p_id:id,p_choix:ch,p_message:d.querySelector('#dfMsg').value.trim()});
      if(error){ev.target.disabled=false;alert('Envoi impossible : '+error.message);return}d.close();notify('Merci, le cabinet est avisé et communiquera avec vous.');rPub(ent)}; return}
  if(b.dataset.pay){let conf='';if(b.dataset.v==='payé'){const r=prompt('Numéro de confirmation donné par votre banque (facultatif, mais utile comme preuve de paiement) :','');if(r===null)return;conf=r.trim().slice(0,60)}
    b.disabled=true;const rp=await sb.rpc('pc_publication',{p_id:b.dataset.pay,p_action:b.dataset.v});if(rp.error){b.disabled=false;notify('Le paiement n’a pas pu être noté ('+rp.error.message+'). Réessayez ou écrivez-nous.',1);return}notify(b.dataset.v==='payé'?'Merci! Le cabinet est avisé de votre paiement':'Paiement remis à « à payer »');if(b.dataset.v==='payé'&&conf){const pt=b.closest('.rep')?.querySelector('strong')?.textContent?.trim()||'paiement';sb.from('cc_messages').insert({client_id:CUR,auteur:'client',user_id:U.id,texte:`Paiement fait : ${pt}. Numéro de confirmation de la banque : ${conf}`}).then(()=>{},()=>{})}if(b.dataset.v==='payé')sb.functions.invoke(window.CONFIG?.FONCTION_AVIS||'cc-avis',{body:{action:'paiement',publication_id:b.dataset.pay}}).catch(()=>{});rPub(ent);return}
  if(b.id==='eFin'&&DEP!=='divers'&&!b.dataset.ok){let d=document.getElementById('envDlgE');if(!d){d=document.createElement('dialog');d.id='envDlgE';d.style.cssText='max-width:600px;width:calc(100% - 28px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
    d.innerHTML=`<h2 style="margin:0 0 10px">Avant d’envoyer : avez-vous <u>tous</u> les documents de la période?</h2><div style="background:#fff4d6;border:2px solid #c99d45;border-radius:12px;padding:14px 16px;font-size:16px;line-height:1.5"><strong>Important :</strong> les déclarations de cette période seront préparées à partir des documents que vous déposez aujourd’hui (factures de ventes et de dépenses, relevés). S’il en manque, attendez de les avoir tous avant d’envoyer.</div>
      <p style="margin:12px 0 0">Vous avez déposé <strong>${UP.length}</strong> document${UP.length>1?'s':''}.</p><label style="display:flex;gap:10px;align-items:flex-start;margin-top:12px;font-size:16px"><input type="checkbox" id="envOkE" style="width:22px;height:22px;margin-top:2px"> <span>Je confirme avoir déposé <strong>tous</strong> les documents de cette période.</span></label>
      <div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="pri" id="envGoE" disabled>Oui, tout est là : envoyer</button><button id="envBackE">Il m’en manque : je reviendrai</button></div>`;
    document.getElementById('envOkE').onchange=x=>{document.getElementById('envGoE').disabled=!x.target.checked};document.getElementById('envBackE').onclick=()=>d.close();
    document.getElementById('envGoE').onclick=()=>{d.close();b.dataset.ok='1';b.click();delete b.dataset.ok};d.showModal();return}
  if(b.id==='eFin'){b.disabled=true;let r;if(DEP==='divers')r=await sb.from('cc_messages').insert({client_id:CUR,auteur:'client',user_id:U.id,texte:($('eNote')?.value||'').trim()||`${UP.length} document(s) déposé(s).`,fichiers:UP});
      else r=await sb.rpc('pc_depot_fini',{p_demande:DEP,p_fichiers:UP});
    if(r.error){$('eM').textContent='Envoi impossible : '+r.error.message;$('eM').className='msg err';b.disabled=false;return}
    $('eBody').innerHTML=`<div class="info" style="font-size:16px"><strong>Merci!</strong> ${UP.length} document(s) bien reçu(s) par Boujrad CPA.</div>`;sb.functions.invoke(window.CONFIG?.FONCTION_AVIS||'cc-avis',{body:{action:'accuse',type:'depot',ref:String(DEP),n:UP.length,client_id:CUR}}).catch(()=>{});notify('Documents envoyés au cabinet');UP=[];DEP=null;return}
  if(b.id==='mGo'){const t=$('mTxt').value.trim();if(!t)return;b.disabled=true;const{error}=await sb.from('cc_messages').insert({client_id:CUR,auteur:'client',user_id:U.id,texte:t.slice(0,5000)});if(error){$('mM').textContent='Envoi impossible.';b.disabled=false;return}rMsg(ent);notify('Message envoyé au cabinet')}});
/* --- client sans dossier relié : écrire au cabinet ou déposer un document (table pc_messages) --- */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pcm]');if(!b)return;
  let d=$('pcmDlg');if(!d){d=document.createElement('dialog');d.id='pcmDlg';d.style.cssText='max-width:620px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Écrire au cabinet</h2><p class="sub" style="margin:0 0 10px;font-size:14px">Votre message et vos documents arrivent directement à Boujrad CPA. Nous vous répondons par courriel (${esc(U.email||'')}).</p>
    <label class="f"><b>Message</b><textarea id="pcmT" style="min-height:130px" placeholder="Ex. : voici l’avis de cotisation reçu de Revenu Québec."></textarea></label>
    <label class="f" style="margin-top:8px"><b>Documents (facultatif)</b><input type="file" id="pcmF" multiple accept=".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx,.csv"></label>
    <div class="row" style="margin-top:12px;gap:8px"><button class="pri" id="pcmGo">Envoyer</button><button id="pcmX">Fermer</button><span class="msg" id="pcmM"></span></div><div id="pcmH" style="margin-top:12px"></div>`;
  d.showModal();$('pcmX').onclick=()=>d.close();
  try{sb.from('pc_messages').select('texte,fichiers,created_at,traite_le').order('created_at',{ascending:false}).limit(5).then(({data})=>{if(data?.length)$('pcmH').innerHTML='<b style="font-size:14px">Vos derniers envois</b>'+data.map(m=>`<div style="border-top:1px solid var(--line);padding:6px 0;font-size:14px">${dl(m.created_at)} · ${esc((m.texte||'').slice(0,90))||'(documents)'} ${(m.fichiers||[]).length?`· ${(m.fichiers||[]).length} document(s)`:''} <span class="pill ${m.traite_le?'ok':'g'}">${m.traite_le?'Traité':'Reçu'}</span></div>`).join('')}).catch(()=>{})}catch(e){}
  $('pcmGo').onclick=async()=>{const t=$('pcmT').value.trim(),F=[...$('pcmF').files];if(!t&&!F.length){$('pcmM').textContent='Écrivez un message ou joignez un document.';return}
    $('pcmGo').disabled=true;$('pcmM').textContent='Envoi…';const fich=[];
    try{for(const f of F){if(f.size>25e6)throw new Error(`${f.name} dépasse 25 Mo`);const path=`p/${U.id}/suivi/${Date.now()}-${f.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-100)}`;
        const up=await sb.storage.from('documents').upload(path,f,{contentType:f.type||undefined});if(up.error)throw up.error;fich.push({path,nom:f.name,taille:f.size})}
      const{error}=await sb.from('pc_messages').insert({courriel:U.email,nom:U.user_metadata?.nom||U.user_metadata?.full_name||null,texte:t,fichiers:fich});if(error)throw error;
      d.close();if(fich.length)sb.functions.invoke(window.CONFIG?.FONCTION_AVIS||'cc-avis',{body:{action:'accuse',type:'documents',ref:'message'}}).catch(()=>{});notify('Envoyé au cabinet. Merci!')}
    catch(err){$('pcmM').textContent='Envoi impossible : '+(err.message||err);$('pcmGo').disabled=false}}});
})();
document.addEventListener('portail-signe',()=>{try{render()}catch(e){}});
