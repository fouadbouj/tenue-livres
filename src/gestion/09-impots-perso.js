/* ---------- impôts personnels (portail) ---------- */
const LAB={prenom:'Prénom',nom:'Nom',ddn:'Date de naissance',nas:'NAS',tel:'Téléphone',courriel:'Courriel',langue:'Langue',adresse:'Adresse',app:'App.',ville:'Ville',prov:'Province',cp:'Code postal',adresse31:'Adresse au 31 décembre',arrivee:'Arrivée au Canada/Québec',citoyen:'Citoyen canadien',elections:'Élections Canada',
  etat:'État civil',date_etat:'Date du changement',c_prenom:'Conjoint : prénom',c_nom:'Conjoint : nom',c_ddn:'Conjoint : naissance',c_nas:'Conjoint : NAS',cj_nas:'Conjoint : nouveau NAS',nas_chg:'NAS changé',cj_nas_chg:'NAS du conjoint changé',cj_meme:'Conjoint aussi (comme l’an dernier)',c_revenu:'Conjoint : revenu net',c_client:'Déclaration du conjoint par le cabinet',
  logement:'Logement au 31 décembre',rl31:'No de logement (RL-31)',seul:'Vit seul(e)',assur:'Assurance médicaments',mois_ramq:'Mois RAMQ',situ_detail:'Précisions',banque:'Dépôt direct',representant:'Autorise la représentation',cj_tel:'Conjoint : téléphone',cj_courriel:'Conjoint : courriel',cj_langue:'Conjoint : langue',cj_adresse:'Conjoint : adresse',cj_arrivee:'Conjoint : arrivée au Canada/Québec',cj_citoyen:'Conjoint : citoyen canadien',cj_elections:'Conjoint : Élections Canada',cj_assur:'Conjoint : assurance médicaments',cj_mois_ramq:'Conjoint : mois RAMQ',cj_situ_detail:'Conjoint : précisions',cj_banque:'Conjoint : dépôt direct',cj_representant:'Conjoint : autorise la représentation',commentaires:'Commentaires'};
const CHGL={c_adresse:'adresse',c_etat:'état civil',c_conjoint:'conjoint',c_enfants:'enfants',c_logement:'logement',c_banque:'compte bancaire',c_aucun:'aucun changement'};
/* Onglets d'Impôts perso : chaque dossier est à un seul endroit. Les terminés restent visibles tant que la facture n'est pas payée. */
let PCF='recue';
/* Après « terminée » : deux conditions avant de transmettre (paiement reçu, autorisations T183/TP-1000 signées) au lieu de quatre dossiers */
const pcPaye=s=>pcFac(s)?.statut==='payée',pcSigne=s=>!!s.signe_le,pcRecu=s=>s.recu_le||s.updated_at;
const PCTAB=[['recue','À traiter',s=>['reçue','en traitement'].includes(s.statut)],['paie','Terminés — en attente',s=>s.statut==='terminée'&&!s.transmis_le&&!(pcPaye(s)&&pcSigne(s))],['pret','Prêts à transmettre',s=>s.statut==='terminée'&&!s.transmis_le&&pcPaye(s)&&pcSigne(s)],['ferme','Transmis',s=>!!s.transmis_le],['brouillon','Pas encore envoyés par le client',s=>s.statut==='brouillon'],['tous','Tous',()=>true]];
const pcAge=s=>{const r=pcRecu(s);if(!r)return'';const j=Math.floor((Date.now()-new Date(r))/864e5);return `<br><small style="font-weight:600;color:${j>30?'#b42318':j>14?'#b54708':'#5b6475'}">${j===0?'aujourd’hui':j===1?'depuis 1 jour':`depuis ${j} jours`}</small>`};
function rPc(){const ys=[...new Set(PCS.map(s=>s.annee))].sort((a,b)=>b-a);if(PCY===null)PCY=String(ys[0]||'');const B=PCS.filter(s=>!PCY||String(s.annee)===PCY),T=PCTAB.find(t=>t[0]===PCF)||PCTAB[0];
  const L=B.filter(T[2]).sort((a,b)=>PCF==='recue'?String(pcRecu(a)).localeCompare(String(pcRecu(b))):String(b.updated_at).localeCompare(String(a.updated_at)));
  /* Autres années avec des dossiers à traiter ou prêts : visibles sans changer d'année */
  const aut=PCY?ys.filter(y=>String(y)!==PCY).map(y=>({y,n:PCS.filter(s=>s.annee===y&&(PCTAB[0][2](s)||PCTAB[2][2](s))).length})).filter(x=>x.n):[];
  $('tpc').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><label class="f" style="width:200px"><b>Année</b><select id="pcY"><option value="">Toutes</option>${ys.map(y=>`<option${String(y)===PCY?' selected':''}>${y}</option>`).join('')}</select></label>
    </div>${aut.length?`<p class="info" style="margin:10px 0 0">⚠ Aussi à traiter ou prêts à transmettre : ${aut.map(x=>`<button class="sm" data-pcy="${x.y}">${x.y} (${x.n})</button>`).join(' ')}</p>`:''}
    <div class="row" style="gap:6px;margin:10px 0 4px;flex-wrap:wrap">${PCTAB.map(([k,l,fx])=>{const n=B.filter(fx).length;return `<button class="sm${PCF===k?' pri':''}" data-pcf="${k}">${l}${n&&k!=='tous'?` (${n})`:''}</button>`}).join('')}</div>
    <p class="sub" style="font-size:14px;margin:4px 0">${{recue:'Premier arrivé, premier servi : le plus ancien en haut, avec le nombre de jours depuis la réception. « Commencé » : quelqu’un s’en occupe.',paie:'Déclaration terminée. On ne transmet pas tant que les deux conditions ne sont pas remplies : 💳 facture payée (automatique) et ✍ autorisations T183/TP-1000 signées (à cocher).',pret:'Payé et signé : la déclaration peut être transmise. Cliquez « Transmise » une fois envoyée à l’ARC et à Revenu Québec.',ferme:'Déclarations transmises.',brouillon:'Le client a commencé à remplir le formulaire du portail mais n’a pas encore cliqué « Envoyer ». Rien à faire de notre côté, sauf une relance au besoin.',tous:'Tous les dossiers de l’année.'}[T[0]]}</p>
    <div class="scroll"><table><thead><tr><th>${PCF==='recue'?'#':''}</th><th>Client</th><th>Année</th><th>Type</th><th>Statut</th><th>Reçu le</th><th>Documents</th><th></th></tr></thead><tbody>
    ${L.map((s,i)=>{const f=s.formulaire||{};return `<tr><td class="sub">${PCF==='recue'?i+1:''}</td><td><strong>${esc((f.prenom||'')+' '+(f.nom||''))}</strong>${f.c_client==='Oui'?`<br><span class="pill g">+ conjoint : ${esc(f.c_prenom||'')}</span>`:''}<br><small class="sub">${esc(f.courriel||'')}</small>${pcFiche(s)?`<br><a href="#" data-cli="${pcFiche(s).id}" style="font-size:13px">Fiche client</a>`:''}</td><td>${s.annee}</td><td>${s.type==='nouveau'?'Nouveau':'Existant'}</td><td><span class="pill ${s.statut==='reçue'?'g':s.statut==='terminée'?'ok':''}">${s.statut==='en traitement'?'commencé':esc(s.statut)}</span>${s.statut==='terminée'?`<br><span class="pill ${pcPaye(s)?'ok':'r'}">💳 ${pcPaye(s)?'payé':'à payer'}</span> <span class="pill ${pcSigne(s)?'ok':'r'}">✍ ${pcSigne(s)?'signé':'à signer'}</span>${s.transmis_le?` <span class="pill ok">transmise le ${dl(s.transmis_le)}</span>`:''}`:pcFac(s)?'<br>'+pcPayPill(s):''}</td><td>${s.statut==='brouillon'?'—':dl(pcRecu(s))+(['reçue','en traitement'].includes(s.statut)?pcAge(s):'')}</td><td>${(s.fichiers||[]).length}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap">${s.statut==='terminée'&&!s.transmis_le&&ADMIN&&pcFac(s)&&!pcPaye(s)&&pcFac(s).statut!=='annulée'?`<button class="sm" data-pcpay="${s.id}" title="Payé comptant, par chèque ou autrement : marque la facture payée">💳 Payée</button>`:''}${s.statut==='terminée'&&!s.transmis_le?`<button class="sm" data-pcsig="${s.id}" title="Autorisations T183 et TP-1000 signées par le client (TaxFolder)">${pcSigne(s)?'✍ Annuler signé':'✍ Signé'}</button>`:''}${s.statut==='terminée'&&!s.transmis_le&&pcPaye(s)&&pcSigne(s)?`<button class="sm pri" data-pctr="${s.id}">Transmise</button>`:''}<button class="sm" data-pc="${s.id}">Ouvrir</button></div></td></tr>`}).join('')||'<tr><td colspan="8" class="sub">Aucun dossier ici.</td></tr>'}</tbody></table></div></div><div id="pcD"></div>`}
/* « Tout télécharger » met les documents dans un .zip (le statut se change à la main dans la fenêtre du dossier) */
const PCST=['brouillon','reçue','en traitement','terminée'];
const ZIP_URL='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
const chargerZip=()=>window.JSZip?Promise.resolve(window.JSZip):new Promise((ok,ko)=>{const t=document.createElement('script');t.src=ZIP_URL;t.onload=()=>ok(window.JSZip);t.onerror=()=>ko(new Error('outil .zip introuvable (connexion Internet?)'));document.head.appendChild(t)});
const nomFic=x=>String(x||'').replace(/[\\/:*?"<>|]+/g,'_').trim()||'document';
async function pcZip(id,btn){const s=PCS.find(x=>x.id===id);const F=s?.fichiers||[];if(!F.length)return;const lbl=btn.textContent;btn.disabled=true;
  try{const Z=new(await chargerZip())(),vus=new Set();let n=0;
    for(const x of F){btn.textContent=`${++n}/${F.length}…`;const{data,error}=await sb.storage.from('documents').download(x.path);if(error||!data)throw new Error((x.nom||x.path)+' : '+(error?.message||'introuvable'));
      let nm=nomFic(x.nom||x.path.split('/').pop());if(vus.has(nm.toLowerCase())){const i=nm.lastIndexOf('.'),b0=i>0?nm.slice(0,i):nm,ext=i>0?nm.slice(i):'';let k=2;while(vus.has(`${b0} (${k})${ext}`.toLowerCase()))k++;nm=`${b0} (${k})${ext}`}vus.add(nm.toLowerCase());Z.file(nm,data)}
    const blob=await Z.generateAsync({type:'blob'}),f=s.formulaire||{},a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nomFic(`${[f.nom,f.prenom].filter(Boolean).join(' ')||'Client'} - impôts ${s.annee}.zip`);document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
    notify(`${F.length} document(s) téléchargé(s)`)}
  catch(err){notify('Téléchargement impossible : '+err.message,1)}finally{if(btn.isConnected){btn.disabled=false;btn.textContent=lbl}}}
/* Dossier d'impôts « terminée » : confirmation, puis facture « à approuver » reliée au dossier (lignes devinées du formulaire, prix du catalogue).
   À l'approbation (Facturation), le client reçoit UN courriel : déclaration prête + facture + paiement exigé avant la transmission + mode d'emploi TaxFolder. */
const pcFac=s=>FAC.find(f=>f.soumission_id===s.id&&f.statut!=='annulée');
const pcPayPill=s=>{const f=pcFac(s);if(!f)return s.statut==='terminée'?'<span class="pill">sans facture</span>':'';
  return f.statut==='payée'?`<span class="pill ok">✓ Payée · prêt à transmettre</span>`:f.statut==='à approuver'?`<span class="pill g">Facture à approuver</span>`:`<span class="pill r">Non payée · ne pas transmettre</span>`};
function pcLignes(s){const f=s.formulaire||{},cat=catalogue(),an=s.annee,situ=new Set([...(f.situ||[]),...(f.c_client==='Oui'?f.cj_situ||[]:[])]),L=[];
  const pr=re=>cat.find(x=>re.test(x.d));const add=(x,txt)=>L.push({description:x?`${x.d} — ${an}`:txt,montant:x?.m?String(x.m):''});
  add(f.c_client==='Oui'?pr(/couple/i):pr(/particulier/i),`Déclaration de revenus ${an}`);
  if([...situ].some(k=>/autonome|entreprise/i.test(k)))add(pr(/autonome/i),`Revenus de travail autonome — ${an}`);
  if([...situ].some(k=>/locati|loyer/i.test(k)))add(pr(/location/i),`Revenus de location — ${an}`);
  return L}
const cleP=x=>cleNom({nom:x}).split(' ').filter(Boolean).sort().join(' ');
async function pcClient(s){const f=s.formulaire||{},mail=String(f.courriel||'').trim().toLowerCase(),nomP=[f.prenom,f.nom].filter(Boolean).join(' ').trim();
  const part=c=>c.type!=='entreprise';
  const a=ACC.find(x=>x.user_id===s.user_id&&CLI.some(c=>c.id===x.client_id&&part(c)));if(a)return CLI.find(c=>c.id===a.client_id);
  let c=mail&&CLI.find(c=>part(c)&&(String(c.courriel||'').trim().toLowerCase()===mail||(c.contacts||[]).some(p=>String(p.courriel||'').trim().toLowerCase()===mail)));
  if(!c&&nomP)c=CLI.find(c=>part(c)&&(cleP(c.nom)===cleP(nomP)||cleP(c.contact||'')===cleP(nomP)));
  if(!c){const adr=[f.app?`${f.app}-${f.adresse||''}`:f.adresse].filter(Boolean)[0]||null;
    const{data,error}=await sb.from('cc_clients').insert({nom:nomP||mail||'Client du portail',contact:nomP||null,courriel:f.courriel||null,telephone:f.tel||null,adresse:adr,ville:f.ville||null,province:f.prov||'QC',code_postal:f.cp||null,
      contacts:f.c_prenom||f.c_nom?[{nom:[f.c_prenom,f.c_nom].filter(Boolean).join(' '),role:'Conjoint(e)',courriel:f.cj_courriel||'',telephone:f.cj_tel||''}]:[],
      type:'particulier',statut:'actif',actif:false,tps_tvq:false,ouverture:jourISO(),notes:`Fiche créée automatiquement à la réception de la déclaration ${s.annee} déposée dans le portail.`}).select().single();
    if(error)throw error;CLI.push(data);c=data;c._nouveau=true}
  if(!ACC.some(x=>x.user_id===s.user_id&&x.client_id===c.id)){const r=await sb.from('cc_acces').insert({client_id:c.id,courriel:f.courriel||null,user_id:s.user_id,joint_le:instantISO()}).select().single();if(!r.error&&r.data)ACC.push(r.data)}
  return c}
/* Dès qu'un particulier envoie sa déclaration dans le portail : sa fiche client est trouvée (compte, courriel ou nom) et reliée, sinon créée. Fait à l'ouverture de la Gestion. */
let PCLIE=false;
async function pcLierFiches(){if(PCLIE)return;PCLIE=true;let crees=0,lies=0;
  try{for(const s of PCS.filter(s=>s.statut!=='brouillon'&&!ACC.some(x=>x.user_id===s.user_id&&CLI.some(c=>c.id===x.client_id&&c.type!=='entreprise')))){
      try{const c=await pcClient(s);c._nouveau?crees++:lies++;delete c._nouveau}catch(err){console.warn('fiche portail',err)}}
    if(crees||lies){notify([crees?`${crees} fiche(s) client créée(s)`:'',lies?`${lies} dossier(s) relié(s) à une fiche existante`:''].filter(Boolean).join(' · ')+' (impôts perso)');await load()}}
  finally{PCLIE=false}}
const pcFiche=s=>{const a=ACC.find(x=>x.user_id===s.user_id&&CLI.some(c=>c.id===x.client_id&&c.type!=='entreprise'));return a?CLI.find(c=>c.id===a.client_id):null};
const lnRow=(l={})=>`<div class="row pfl" style="gap:8px;margin-top:6px"><input data-l="d" value="${esc(l.description||'')}" placeholder="Description" style="flex:1"><input data-l="m" value="${esc(String(l.montant||'').replace('.',','))}" placeholder="Prix avant taxes" inputmode="decimal" style="width:150px"><button class="sm" data-ldel title="Retirer">✕</button></div>`;
const lnLire=box=>[...box.querySelectorAll('.pfl')].map(r=>({description:r.querySelector('[data-l=d]').value.trim(),montant:F().r2(parseFloat(r.querySelector('[data-l=m]').value.replace(/\s/g,'').replace(',','.'))||0)})).filter(l=>l.description);
document.addEventListener('click',e=>{const b=e.target.closest('[data-ldel],[data-ladd]');if(!b)return;if(b.dataset.ladd!=null){b.closest('dialog').querySelector('.pflBox').insertAdjacentHTML('beforeend',lnRow())}else b.closest('.pfl').remove()});
function dlgPcFin(s,note){const f=s.formulaire||{},qui=[f.prenom,f.nom].filter(Boolean).join(' ')+(f.c_client==='Oui'?` et ${f.c_prenom||''}`:''),deja=pcFac(s);
  let d=$('pfDlg');if(!d){d=document.createElement('dialog');d.id='pfDlg';d.style.cssText='max-width:720px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Êtes-vous sûr d’avoir terminé ce dossier?</h2><p style="margin:0 0 12px">Déclaration ${s.annee} de <strong>${esc(qui)}</strong>.</p>
    ${deja?`<p class="sub">Une facture existe déjà pour ce dossier (${esc(deja.numero||'')}, ${esc(deja.statut)}) : aucune nouvelle facture ne sera créée.</p>`:`<h3 style="margin:8px 0 2px">Facture à préparer</h3><p class="sub" style="font-size:14px;margin:0">Elle sera « à approuver » dans Facturation : rien n’est envoyé au client avant l’approbation. Prix avant taxes, modifiables.</p>
    <div class="pflBox">${pcLignes(s).map(lnRow).join('')}</div><button class="sm" data-ladd style="margin-top:6px">+ Ligne</button>
    <p class="sub" style="font-size:14px;margin:12px 0 0">À l’approbation, le client recevra un seul courriel : sa déclaration est prête, la facture, le <strong>paiement exigé avant la transmission</strong> et comment signer et retrouver ses copies dans TaxFolder.</p>`}
    <div class="row" style="margin-top:16px;gap:8px"><button class="pri" id="pfOk">Oui, le dossier est terminé</button><button id="pfX">Annuler</button><span class="msg" id="pfM"></span></div>`;
  $('pfX').onclick=()=>d.close();
  $('pfOk').onclick=async()=>{const b=$('pfOk');b.disabled=true;$('pfM').textContent='Enregistrement…';
    try{if(!deja){const lignes=lnLire(d);if(!lignes.length)throw new Error('ajoutez au moins une ligne à la facture');
        const c=await pcClient(s),tax=F().taxes(lignes.reduce((t,l)=>t+l.montant,0),true),auj=jourISO();
        const{error}=await sb.from('cc_factures').insert({client_id:c.id,lignes,...tax,mode:'autre',statut:'à approuver',echeance:auj,date:auj,emetteur:emetteur(),soumission_id:s.id,envoi:{type:'impots',annee:s.annee,prenom:f.prenom||'',couple:f.c_client==='Oui'}});
        if(error)throw new Error(/check|statut|soumission_id|envoi|column/i.test(error.message)?'la base de données n’est pas à jour : exécutez supabase/impots_facture.sql dans Supabase':error.message)}
      const{error}=await sb.from('pc_soumissions').update({statut:'terminée',note_cabinet:note,updated_at:instantISO()}).eq('id',s.id);if(error)throw error;
      d.close();notify(deja?'Dossier terminé':'Dossier terminé · facture à approuver dans Facturation');await load();TAB='pc';render();pcOpen(s.id)}
    catch(err){$('pfM').textContent='Impossible : '+(err.message||err);b.disabled=false}};
  d.showModal()}
/* Approuver une facture préparée : prix modifiables, puis la fenêtre « Vérifier et envoyer » avec le courriel de fin de dossier */
function msgImpotsEn(f,c,pay){const e=f.envoi||{},sing=!e.couple,nb=sing?'your income tax return':'your income tax returns',m=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(+f.total||0);
  return `Hello${e.prenom?' '+e.prenom:''},

Good news: ${nb} for ${e.annee||''} ${sing?'is':'are'} complete.

Before we file ${sing?'it':'them'} with the governments, we need two things from you.

1. Payment of the attached invoice (${f.numero}, ${m} taxes included). ${sing?'Your return is':'Your returns are'} filed only once payment is received.
${[pay.lien&&pay.carte?`• Credit card: pay securely online at ${pay.lien}`:'',pay.interac?`• Interac e-Transfer: send the amount to ${pay.interac}, indicating invoice number ${f.numero} in the message${pay.interacNote?' ('+pay.interacNote+')':''}`:''].filter(Boolean).join('\n')||'• Contact us for the payment method'}

2. Your electronic signature of the filing authorizations (federal and Quebec), in TaxFolder.

TaxFolder is our secure platform. You will receive an email from TaxFolder. To get in:
• Open that email and click the link it contains.
• The first time, create your password. After that, sign in with your email address and that password.
• Sign the documents indicated.
• Download your copies of the return and keep them in a safe place.

Can’t find the TaxFolder email? Check your junk mail. Can’t sign in? Simply reply to this email and we will help you.

Thank you for your trust!

Boujrad CPA Inc.`}
function msgImpots(f,c,pay){if(c?.langue==='en')return msgImpotsEn(f,c,pay);const e=f.envoi||{},nb=e.couple?'vos déclarations de revenus':'votre déclaration de revenus',sing=!e.couple;
  return `Bonjour${e.prenom?' '+e.prenom:''},

Bonne nouvelle : ${nb} ${e.annee||''} ${sing?'est terminée':'sont terminées'}.

Avant de ${sing?'la':'les'} transmettre aux gouvernements, nous avons besoin de deux choses de votre part.

1. Le paiement de la facture ci-jointe (${f.numero}, ${F().money(f.total).replace(/ | /g,' ')} taxes incluses). ${sing?'Votre déclaration est transmise':'Vos déclarations sont transmises'} seulement après la réception du paiement.
${[pay.lien&&pay.carte?`• Carte de crédit : payez en ligne en toute sécurité au ${pay.lien}`:'',pay.interac?`• Virement Interac : envoyez le montant à ${pay.interac} en indiquant le numéro de facture ${f.numero} dans le message${pay.interacNote?' ('+pay.interacNote+')':''}`:''].filter(Boolean).join('\n')||'• Communiquez avec nous pour le mode de paiement'}

2. Votre signature électronique des autorisations de transmission (fédéral et Québec), dans TaxFolder.

TaxFolder est notre plateforme sécurisée. Vous allez recevoir un courriel de TaxFolder. Pour y entrer :
• Ouvrez ce courriel et cliquez sur le lien qu’il contient.
• La première fois, créez votre mot de passe. Les fois suivantes, connectez-vous avec votre adresse courriel et ce mot de passe.
• Signez les documents indiqués.
• Téléchargez vos copies de déclaration et gardez-les en lieu sûr.

Vous ne trouvez pas le courriel de TaxFolder? Vérifiez vos courriels indésirables. Vous n’arrivez pas à vous connecter? Répondez simplement à ce courriel : nous vous aiderons.

Merci de votre confiance!

Boujrad CPA Inc.`}
function dlgApprouver(f){const c=CLI.find(x=>x.id===f.client_id)||{};let d=$('pfDlg');if(!d){d=document.createElement('dialog');d.id='pfDlg';d.style.cssText='max-width:720px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Approuver la facture ${esc(f.numero||'')}</h2><p style="margin:0 0 8px">${esc(c.nom||'')}${f.envoi?.type==='impots'?` · déclaration ${esc(String(f.envoi.annee||''))}`:''}</p><p class="sub" style="font-size:14px;margin:0">Prix avant taxes, modifiables. Ensuite, vous vérifiez le courriel avant l’envoi.</p>
    <div class="pflBox">${(f.lignes||[]).map(lnRow).join('')}</div><button class="sm" data-ladd style="margin-top:6px">+ Ligne</button>
    <label class="row" style="gap:6px;align-items:center;margin-top:10px"><input type="checkbox" id="paT"${+f.tps>0||!(f.lignes||[]).length?' checked':''}> TPS et TVQ</label>
    <div class="row" style="margin-top:16px;gap:8px"><button class="pri" id="paOk">Approuver et vérifier le courriel</button><button id="paX">Annuler</button><span class="msg" id="paM"></span></div>`;
  $('paX').onclick=()=>d.close();
  $('paOk').onclick=async()=>{const lignes=lnLire(d).filter(l=>l.montant>0);if(!lignes.length||lnLire(d).some(l=>!l.montant)){$('paM').textContent='Chaque ligne doit avoir un prix.';return}$('paOk').disabled=true;
    const auj=jourISO(),t=F().taxes(lignes.reduce((s,l)=>s+l.montant,0),$('paT').checked);
    const{data,error}=await sb.from('cc_factures').update({lignes,...t,statut:'à payer',date:auj,echeance:auj}).eq('id',f.id).select().single();if(error){$('paM').textContent=error.message;$('paOk').disabled=false;return}
    d.close();await load();const g=FAC.find(x=>x.id===f.id)||data;const pay=payInfo(g);
    await dlgEnvoiFacture(g,g.envoi?.type==='impots'?{objet:c.langue==='en'?`${g.envoi.couple?'Your '+g.envoi.annee+' income tax returns are ready':'Your '+g.envoi.annee+' income tax return is ready'} — invoice ${g.numero}`:`${g.envoi.couple?'Vos déclarations de revenus '+g.envoi.annee+' sont prêtes':'Votre déclaration de revenus '+g.envoi.annee+' est prête'} — facture ${g.numero}`,texte:msgImpots(g,c,pay)}:{});render()};
  d.showModal()}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-fappr]');if(!b)return;const f=FAC.find(x=>x.id===b.dataset.fappr);if(f)dlgApprouver(f)});
const SITUL=Object.fromEntries([['pareil','Même situation que l’an dernier'],['emploi','Revenus d’emploi (T4 / relevé 1)'],['autonome','Travail autonome ou commissions'],['location','Revenus de location d’un immeuble'],['placements','Intérêts, dividendes ou placements (T5, T3, relevés 3 et 16)'],
  ['vente','Vente d’actions, de fonds ou de cryptomonnaies'],['immeuble','Vente d’un immeuble ou de votre résidence'],['habitation','Achat d’une première habitation ou CELIAPP'],['reer','Cotisations REER, CELIAPP ou régime de pension'],
  ['prestations','Prestations : assurance-emploi, RQAP, CNESST, SAAQ'],['retraite','Pension, rente de retraite, RRQ ou Sécurité de la vieillesse'],['garde','Frais de garde d’enfants'],['medicaux','Frais médicaux ou dentaires'],
  ['dons','Dons de bienfaisance ou contributions politiques'],['etudes','Études postsecondaires (frais de scolarité, T2202 / relevé 8)'],['demenagement','Déménagement de plus de 40 km pour le travail ou les études'],
  ['emploidep','Dépenses d’emploi ou télétravail (T2200 / TP-64.3)'],['pension','Pension alimentaire payée ou reçue'],['etranger','Biens à l’étranger de plus de 100 000 $ ou revenus étrangers'],
  ['handicap','Personne handicapée ou proche aidant'],['aines','Aîné de 70 ans ou plus (maintien à domicile)'],['acomptes','Acomptes provisionnels versés'],['autre','Autre situation (précisez plus bas)'],['aucune','Aucune de ces situations (seulement les documents de base)']]);
async function pcOpen(id){const s=PCS.find(x=>x.id===id);if(!s)return;const f=s.formulaire||{};
  const kv=Object.entries(LAB).filter(([k])=>f[k]!=null&&f[k]!=='').map(([k,l])=>`<dt>${esc(l)}</dt><dd>${esc(f[k])}</dd>`).join('');
  const sit=(f.situ||[]).map(k=>SITUL[k]||k).join(' · ');const chg=Object.entries(CHGL).filter(([k])=>f[k]).map(([,l])=>l).join(', ');
  const enf=(f.enfants||[]).map(e=>`<li>${esc(e.prenom)} ${esc(e.nom)} · ${esc(e.ddn)} · ${esc(e.lien||'')} · ${esc(e.garde||'')}${e.nas?' · NAS '+esc(e.nas):''}${e.handicap?' · handicap':''}</li>`).join('');
  $('pcD').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc((f.prenom||'')+' '+(f.nom||''))}${f.c_client==='Oui'?` et ${esc((f.c_prenom||'')+' '+(f.c_nom||''))}`:''} · ${s.annee}</h2><button class="sm" id="pcX">Fermer</button></div>
    ${s.type==='existant'?`<div style="margin:12px 0;padding:12px 16px;border-radius:8px;background:${chg&&chg!=='aucun changement'?'#fff4d6;border:2px solid #c99d45':'#f1f4f8'}"><strong>Changements déclarés par le client :</strong> ${esc(chg||'—')}</div>`:''}<dl class="kv">${kv}</dl>${enf?`<h3>Personnes à charge</h3><ul>${enf}</ul>`:''}<h3>Situations de l’année</h3><p>${esc(sit||'—')}</p>${f.c_client==='Oui'?`<h3>Situations de l’année du conjoint (${esc(f.c_prenom||'')})</h3><p>${esc((f.cj_situ||[]).map(k=>SITUL[k]||k).join(' · ')||'—')}</p>`:''}
    <div class="row" style="justify-content:space-between;align-items:center"><h3>Documents</h3>${(s.fichiers||[]).length?`<button class="sm pri" data-pczip="${s.id}">⬇ Tout télécharger (${(s.fichiers||[]).length}, .zip)</button>`:''}</div><ul>${(s.fichiers||[]).map(x=>`<li><a href="#" data-file="${esc(x.path)}">${esc(x.nom)}</a></li>`).join('')||'<li>—</li>'}</ul>
    <div class="grid" style="margin-top:10px"><label class="f"><b>Statut</b><select id="pcS">${['brouillon','reçue','en traitement','terminée'].map(o=>`<option${s.statut===o?' selected':''}>${o}</option>`).join('')}</select></label>
    <label class="f" style="grid-column:span 2"><b>Note visible par le client</b><input id="pcN" value="${esc(s.note_cabinet||'')}"></label></div>
    <div class="row" style="margin-top:10px"><button class="pri" id="pcSave" data-id="${s.id}">Enregistrer</button><span class="msg" id="pcM"></span></div></div>`;$('pcD').scrollIntoView({behavior:'smooth'})}


