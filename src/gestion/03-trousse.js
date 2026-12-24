/* ---------- trousse d'accueil d'un nouveau client : tout ce qu'il faut obtenir de lui, envoyé en un seul courriel ---------- */
let TRMR=null;
function trEtat(c){const soc=societe(c),acc=ACC.filter(a=>a.client_id===c.id),svc=SVC.filter(x=>x.client_id===c.id&&x.service==='nouveau'&&x.statut!=='annulée').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0],
  k=CTR.filter(x=>x.client_id===c.id&&x.statut!=='annulé').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0],
  mr=PUB.filter(p=>p.client_id===c.id&&p.signature_requise&&/MR-69|procuration/i.test(p.titre+' '+p.type)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0],
  arcEnv=NOT.some(n=>n.client_id===c.id&&/représentant \(ARC\)/.test(n.texte||''));
  return[
   {k:'portail',t:'Accès au portail client',ok:acc.some(a=>a.user_id),etat:acc.some(a=>a.user_id)?'Compte lié':acc.length?'Code créé, en attente du client':'À créer (automatique à l’envoi)'},
   {k:'contrat',t:'Contrat de services (et accord de DPA)',ok:k?.statut==='signé'||!!sansCtr(c),etat:sansCtr(c)&&k?.statut!=='signé'?'Pas de contrat : '+sansCtrTxt(c):!k?'Pas encore préparé : préparez-le dans l’onglet « Contrat de services »':k.statut==='signé'?'Signé le '+dl(k.signe_le):k.statut==='envoyé'?'Envoyé, en attente de signature':'Brouillon : envoyez-le depuis l’onglet Contrat',lien:k?.statut==='signé'?null:'contrat'},
   {k:'arc',t:'Autorisation ARC (le client nous ajoute avec notre numéro d’entreprise)',ok:!!c.checklist?.procARC,etat:c.checklist?.procARC?'Nous sommes représentant autorisé':(c.checklist?.arcDemande||arcEnv)?'Instructions envoyées : quand le client nous voit dans Représenter un client, cliquez « Autorisation confirmée »':'Envoyez-lui les instructions : il nous ajoute lui-même dans son compte de l’ARC avec notre numéro d’entreprise',chk:(c.checklist?.arcDemande||arcEnv)?'procARC':'arcDemande'},
   {k:'mr69',t:'Procuration Revenu Québec (MR-69) à signer',ok:!!mr?.signe_le||!!c.checklist?.procRQ,etat:mr?.signe_le?'Signée le '+dl(mr.signe_le):mr?'Envoyée, en attente de signature':TRMR?`Prête à envoyer : ${TRMR.name}`:'Produisez-la dans Mon dossier pour les représentants professionnels, puis joignez le PDF ici',file:!mr},
   {k:'identite',t:'Identité vérifiée et conflits d’intérêts',ok:!!(c.checklist?.identite&&c.checklist?.conflits),etat:c.checklist?.identite&&c.checklist?.conflits?'Faits':'À cocher dans la fiche après vérification',lien:'fiche'}]}
function trTexte(c,o,nouveau=false){if(c?.langue==='en')return trTexteEn(c,o,nouveau);const ct=(c.contact||'').split(' ')[0],soc=societe(c),nom=soc&&c.nom?c.nom.replace(/\.$/,''):'';
  const acces=o.invite?`Pour activer votre accès :
1. Ouvrez ce lien : ${o.invite}
2. Sélectionnez « Créer un compte » avec la présente adresse courriel (ou connectez-vous si vous avez déjà un compte).
3. Si on vous le demande, entrez votre code d’invitation : ${o.code}`:`Votre accès est déjà actif : ${SITE}/portail.html`;
  return`Bonjour${ct?' '+ct:''},

J’espère que vous allez bien!

${nouveau?`Bienvenue chez Boujrad CPA Inc., et merci de votre confiance!

Votre dossier${nom?' de '+nom:''} sera géré au moyen de notre portail client sécurisé.`:`Dans le cadre de la réorganisation de nos services, Boujrad CPA Inc. a mis en place un portail client sécurisé. Ce portail sera désormais notre principal outil d’échange${nom?' pour le dossier de '+nom:''}.`}

Le portail vous permet notamment de :
• déposer vos documents (relevés, factures et pièces justificatives) de façon sécurisée, plutôt que par courriel;
• consulter les documents préparés par le cabinet (déclarations produites, états financiers) et signer en ligne les documents qui le requièrent;
• voir les montants à payer à l’ARC et à Revenu Québec, avec la date limite, le code de paiement et la marche à suivre selon votre institution financière; un rappel vous est envoyé avant chaque date limite;
• communiquer avec nous par messagerie sécurisée, ce qui est préférable au courriel pour vos renseignements confidentiels;
• consulter votre contrat de services et vos factures.

${acces}

Vous recevrez également, dans des courriels distincts :
• votre contrat de services, à signer dans le portail avant la fin de décembre, accompagné de l’accord de débits préautorisés pour les services récurrents, prélevés au début de chaque mois à compter de janvier;
• les instructions pour les autorisations dont nous avons besoin afin d’agir en votre nom auprès de l’ARC et de Revenu Québec.

Pour toute question, vous pouvez répondre à ce courriel ou nous écrire dans la section « Messages » du portail.

Au plaisir de poursuivre notre collaboration!

Cordialement,`}
function fTrousse(){const c=EDIT,soc=societe(c),E=trEtat(c),G=k=>E.filter(e=>k.includes(e.k)),dejà=NOT.some(n=>n.client_id===c.id&&/Trousse d’accueil envoyée/.test(n.texte||'')),
    mr=PUB.find(p=>p.client_id===c.id&&p.signature_requise&&!p.signe_le&&/MR-69|procuration/i.test(p.titre+' '+p.type)),mrEnv=NOT.some(n=>n.client_id===c.id&&/MR-69\) à signer envoyée/.test(n.texte||''));
  const carte=e=>`<div style="border:1px solid var(--line);border-radius:12px;padding:12px 14px;${e.ok?'background:#f1faf4':''}"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><strong>${e.ok?'✓ ':''}${esc(e.t)}</strong><span class="pill ${e.ok?'ok':'g'}">${e.ok?'Fait':'À faire'}</span></div>
      <div class="sub" style="font-size:14px;margin:4px 0 0">${esc(e.etat)}</div>${((B)=>B.trim()?`<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${B}</div>`:'')(`${!e.ok&&e.lien?`<button class="sm" data-ft="${e.lien}">${e.lien==='contrat'?'Préparer ou envoyer le contrat':'Ouvrir la fiche'}</button>`:''}${e.annuler?`<button class="sm danger" data-svxq="${e.annuler}">Annuler le questionnaire (le retirer du portail du client)</button>`:''}${!e.ok&&e.chk?`<button class="sm" data-trchk="${e.chk}">${e.chk==='arcDemande'?'Instructions déjà envoyées':'Autorisation confirmée'}</button>`:''}${e.k==='arc'&&!e.ok&&c.checklist?.arcDemande?`<button class="sm pri" data-trsend="arc">✉ Envoyer au client le courriel ARC</button>`:''}${e.k==='arc'&&(c.checklist?.procARC||c.checklist?.arcDemande)?`<button class="sm" data-trun="${c.checklist?.procARC?'procARC':'arcDemande'}">↩ Annuler (${c.checklist?.procARC?'pas encore confirmée':'demande pas encore soumise'})</button>`:''}${e.file?`<label class="sm" style="display:inline-block;cursor:pointer;border:1px solid var(--line);border-radius:8px;padding:5px 10px;font-size:14px">${TRMR?'Changer le PDF':'Joindre le PDF de la procuration'}<input type="file" id="trMr" accept=".pdf" hidden></label>`:''}${e.k==='mr69'&&!e.ok&&(mr||TRMR)?`<button class="sm pri" data-trsend="mr69">✉ ${mrEnv?'Renvoyer':'Envoyer'} la procuration à signer</button>`:''}`)}</div>`;
  const sec=(t,d,L,pied='')=>L.length?`<h3 style="margin:18px 0 4px;font-size:16px">${t}</h3><p class="sub" style="margin:0 0 8px;font-size:14px">${d}</p><div style="display:grid;gap:8px">${L.map(carte).join('')}</div>${pied}`:'';
  const acc=G(['portail']),resteAcc=acc.filter(e=>!e.ok);
  $('fBody').innerHTML=(c.checklist?.procNA?`<div class="info" style="margin-bottom:12px">Procurations marquées « pas nécessaires » le ${esc(c.checklist.procNA)} : ce client n’apparaît pas dans « Procurations à obtenir ». <button class="sm" data-procre="${c.id}">Remettre dans le suivi</button></div>`:'')+(soc?sec('1. Bienvenue et nouveau portail','Courriel de bienvenue : présente le portail client et donne son accès. À envoyer en premier : le client en a besoin pour signer le contrat et la procuration.',acc,
      resteAcc.length?`<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="pri" id="trGo">${dejà?'Relancer le client (étapes restantes)':'Envoyer la trousse d’accueil'}</button><span class="sub" style="font-size:13px">Vous verrez le courriel avant l’envoi.</span></div>`:`<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="sm" id="trGo" data-tout="1">Envoyer le courriel de bienvenue quand même</button><span class="sub" style="font-size:13px">Son accès au portail est déjà actif : le courriel présente le portail et lui rappelle le lien. Vous le verrez avant l’envoi.</span></div>`)
    :`<p class="sub" style="margin-top:0">Particulier : pas de trousse ni de courriel de bienvenue. Envoyez seulement les autorisations nécessaires; l’accès au portail est inclus au besoin dans le courriel de la procuration.</p>${sec('Accès au portail','',G(['portail']))}`)
   +sec(`${soc?'2. ':''}Autorisations`,'Indépendantes de la trousse : envoyez-les quand vous êtes prêt. Le courriel ARC donne les étapes pour vous ajouter comme représentant et annonce un autre courriel pour Revenu Québec; la procuration MR-69 part dans son propre courriel, quand vous l’avez produite.',G(['arc','mr69']))
   +sec(`${soc?'3. ':''}Contrat de services et débits préautorisés`,'Préparez le contrat dans l’onglet « Contrat de services », puis envoyez-le : le client reçoit un courriel qui explique les débits préautorisés et le signe dans son portail, avec ses informations bancaires.',G(['contrat','identite']))
   +(E.every(e=>e.ok)?'<p class="info" style="margin-top:14px">✓ Dossier ouvert : tout est reçu.</p>':'');
  $('trMr')?.addEventListener('change',e=>{TRMR=e.target.files[0]||null;fTrousse()})}
/* ks : ce que le courriel doit contenir. Trousse = accès au portail (+ questionnaire d'ouverture pour une société);
   procuration MR-69 = courriel séparé (avec l'accès au portail si le client n'en a pas encore, pour pouvoir la signer). */
async function trPreparer(c,ks){const E=trEtat(c),todo=k=>ks.includes(k)&&E.some(e=>e.k===k&&!e.ok),o={};
  let a=ACC.find(x=>x.client_id===c.id&&!x.user_id)||null;if(ks.includes('portail')&&!ACC.some(x=>x.client_id===c.id&&x.user_id)){if(!a){const r=await sb.from('cc_acces').insert({client_id:c.id,courriel:c.courriel||null}).select().single();if(r.error)throw r.error;a=r.data}o.invite=`${SITE}/portail.html?invite=${a.code}`;o.code=a.code}
  if(todo('quest')){let sv=SVC.find(x=>x.client_id===c.id&&x.service==='nouveau'&&['envoyée','en cours'].includes(x.statut));if(!sv){const r=await sb.from('cc_services').insert({client_id:c.id,service:'nouveau',titre:QL().nouveau?.nom||'Ouverture de dossier',courriel:c.courriel,contact:c.contact||null}).select().single();if(r.error)throw r.error;sv=r.data}o.quest=svcUrl(sv)}
  if(todo('mr69')){const mr=PUB.find(p=>p.client_id===c.id&&p.signature_requise&&!p.signe_le&&/MR-69|procuration/i.test(p.titre+' '+p.type));
    if(mr)o.mr69=true;else if(TRMR){const path=`c/${c.id}/cabinet/${Date.now()}-${TRMR.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120)}`;const up=await sb.storage.from('documents').upload(path,TRMR,{contentType:'application/pdf'});if(up.error)throw up.error;
      const r=await sb.from('cc_publications').insert({client_id:c.id,titre:'Procuration Revenu Québec (MR-69)',type:'Procuration Revenu Québec (MR-69)',organisme:'Aucun paiement',fichiers:[{path,nom:TRMR.name,taille:TRMR.size}],signature_requise:true}).select('id').single();if(r.error)throw r.error;TRMR=null;o.mr69=true}
    else throw new Error('joignez d’abord le PDF de la procuration MR-69')}
  return o}
function mrTexte(c,o){if(c?.langue==='en')return mrTexteEn(c,o);const ct=(c.contact||'').split(' ')[0];
  return`Bonjour${ct?' '+ct:''},

J’espère que vous allez bien!

Afin de pouvoir agir en votre nom auprès de Revenu Québec${societe(c)?' pour '+c.nom.replace(/\.$/,''):''} (obtenir vos relevés et avis, répondre à la correspondance et corriger votre dossier au besoin), nous avons besoin de votre procuration (formulaire MR-69). Le formulaire est prêt : il ne reste qu’à le signer en ligne.

${o.invite?`1. Activez d’abord votre accès au portail client : sélectionnez « Créer un compte » avec la présente adresse courriel, puis entrez votre code.
   Code d’invitation : ${o.code}
   ${o.invite}

2. Dans le portail, ouvrez la procuration et cliquez sur « Lire et signer ».`:`1. Connectez-vous à votre portail client : ${SITE}/portail.html

2. Ouvrez la procuration et cliquez sur « Lire et signer ».`}

Nous la transmettrons ensuite à Revenu Québec. Vous pouvez révoquer cette procuration en tout temps.

Pour toute question, n’hésitez pas à communiquer avec nous. Merci!

Cordialement,`}
function repTexteEn(c){const soc=societe(c),k=REPR.affiche&&REPR[REPR.affiche]?REPR.affiche:['ne','idgroupe','idrep'].find(x=>REPR[x]);
  const lab={ne:'our business number (BN)',idgroupe:'our Group ID',idrep:'our RepID'}[k]||'our identifier';const val=k?REPR[k]:'[firm identifier]';
  const ct=(c.contact||'').split(' ')[0],ent=soc?c.nom.replace(/\.$/,''):'',ne=String(c.no_entreprise||c.no_tps||'').replace(/\D/g,'').slice(0,9);
  const rq=c.checklist?.procRQ?'Revenu Québec: we already hold your authorization. There is nothing for you to do.':'Revenu Québec: if the firm does not yet hold an authorization in your name, we will send you one to sign online in your client portal. Nothing is required from you until then.';
  return`Hello${ct?' '+ct:''},

I hope you are doing well!

So that we can deal with the Canada Revenue Agency (CRA) on your behalf (obtain your slips and notices, answer correspondence and correct your file when needed), we ask that you authorize us as your representative in your CRA account${ent?' for '+ent:''}.

Depending on your situation:

${soc?`A) You already have access to My Business Account for ${ent}
1. Sign in to the CRA’s My Business Account.
2. Select “Authorize or manage representatives”, then “Authorize a representative”.
3. Enter ${lab}: ${val}. The name shown will be ${arcNomEn()}.
4. Choose level 2, no end date and online access for the whole business number, then confirm.

B) You have a personal CRA account, but the business has not been added to it
1. Sign in to the CRA with your usual credentials and choose My Business Account.
2. Select the option to add a business (existing business).
3. Enter the 9-digit business number (BN)${ne?`: ${ne}`:''}.
4. In most cases, access is immediate. However, the CRA may ask you for additional information (for example a line from the last T2 return or the fiscal year-end date). If so, contact us and we will provide it.
5. Once the business has been added, follow the steps in point A.

C) You do not have a CRA account
The account is created online with your personal information or through your financial institution (sign-in partner). The CRA may mail you a security code before activating full access. The steps are described here (in French): https://www.boujradcpa.com/guides/compte-arc.html
Once the account is created, add the business (point B), then authorize the firm (point A).`:`A) You already have a CRA account (My Account)
1. Sign in to My Account.
2. Go to Profile, then “Representatives”, and select “Authorize a representative”.
3. Enter ${lab}: ${val}. The name shown will be ${arcNomEn()}.
4. Choose level 2, no end date and online access, then confirm.

B) You do not have a CRA account
The account is created online with your personal information or through your financial institution (sign-in partner). The CRA may mail you a security code before activating full access. The steps are described here (in French): https://www.boujradcpa.com/guides/compte-arc.html
Once the account is created, follow the steps in point A.`}

Detailed authorization guide (in French): https://www.boujradcpa.com/guides/autoriser-representant.html

${rq}

You can withdraw this authorization at any time in your CRA account. Please let us know by reply email once the authorization has been completed. If you have any questions, do not hesitate to contact us.

Thank you very much!`}
function trTexteEn(c,o,nouveau=false){const ct=(c.contact||'').split(' ')[0],soc=societe(c),nom=soc&&c.nom?c.nom.replace(/\.$/,''):'';
  const acces=o.invite?`To activate your access:
1. Open this link: ${o.invite}
2. Select “Create an account” with this email address (or sign in if you already have an account).
3. If asked, enter your invitation code: ${o.code}`:`Your access is already active: ${SITE}/portail.html`;
  return`Hello${ct?' '+ct:''},

I hope you are doing well!

${nouveau?`Welcome to Boujrad CPA Inc., and thank you for your trust!

Your file${nom?' for '+nom:''} will be managed through our secure client portal.`:`As part of the reorganization of our services, Boujrad CPA Inc. has set up a secure client portal. This portal will now be our main tool for exchanges${nom?' for the '+nom+' file':''}.`}

The portal allows you to:
• upload your documents (statements, invoices and supporting documents) securely, rather than by email;
• view the documents prepared by the firm (filed returns, financial statements) and sign online the documents that require it;
• see the amounts to pay to the CRA and Revenu Québec, with the due date, the payment code and the steps for your financial institution; a reminder is sent to you before each due date;
• communicate with us through secure messaging, which is preferable to email for your confidential information;
• view your service agreement and your invoices.

(The portal is currently displayed in French.)

${acces}

You will also receive, in separate emails:
• your service agreement, to be signed in the portal before the end of December, along with the pre-authorized debit agreement for recurring services, debited at the beginning of each month starting in January;
• the instructions for the authorizations we need in order to act on your behalf with the CRA and Revenu Québec.

If you have any questions, you can reply to this email or write to us in the “Messages” section of the portal.

We look forward to continuing our collaboration!

Best regards,`}
function mrTexteEn(c,o){const ct=(c.contact||'').split(' ')[0];
  return`Hello${ct?' '+ct:''},

I hope you are doing well!

So that we can act on your behalf with Revenu Québec${societe(c)?' for '+c.nom.replace(/\.$/,''):''} (obtain your slips and notices, answer correspondence and correct your file when needed), we need your authorization (form MR-69). The form is ready: it only needs to be signed online.

${o.invite?`1. First activate your client portal access: select “Create an account” with this email address, then enter your code.
   Invitation code: ${o.code}
   ${o.invite}

2. In the portal, open the authorization and click “Lire et signer” (Read and sign).`:`1. Sign in to your client portal: ${SITE}/portail.html

2. Open the authorization and click “Lire et signer” (Read and sign).`}

We will then send it to Revenu Québec. You can revoke this authorization at any time.

If you have any questions, do not hesitate to contact us. Thank you!

Best regards,`}
const TR_SUJ_EN={trousse:'Boujrad CPA Inc. — your new client portal',trousseN:'Welcome to Boujrad CPA Inc. — your client portal',relance:'Reminder: your client portal access — Boujrad CPA Inc.',mr69:'Your Revenu Québec authorization to sign — Boujrad CPA Inc.'},REP_SUJ_EN='Your CRA and Revenu Québec authorizations — Boujrad CPA Inc.',trSuj=c=>c?.langue==='en'?TR_SUJ_EN:TR_SUJ,repSuj=c=>c?.langue==='en'?REP_SUJ_EN:REP_SUJ;
const TR_SUJ={trousse:'Boujrad CPA Inc. — votre nouveau portail client',trousseN:'Bienvenue chez Boujrad CPA Inc. — votre portail client',relance:'Rappel : votre accès au portail client — Boujrad CPA Inc.',mr69:'Votre procuration Revenu Québec à signer — Boujrad CPA Inc.'},REP_SUJ='Vos autorisations ARC et Revenu Québec — Boujrad CPA Inc.';
function trDialogue(c,mode,o,b){const TS=trSuj(c),T={trousse:['Trousse d’accueil',TS.trousse,trTexte(c,o)],relance:['Relance',TS.relance,trTexte(c,o)],mr69:['Procuration Revenu Québec (MR-69)',TS.mr69,mrTexte(c,o)]}[mode];
  let d=$('trDlg');if(!d){d=document.createElement('dialog');d.id='trDlg';d.style.cssText='max-width:680px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">${T[0]} — ${esc(c.nom)}</h2><label class="f"><b>À</b><input id="trTo" type="email" value="${esc(c.courriel||'')}"></label>
${mode!=='mr69'?`<label class="opt" style="margin-top:8px"><input type="checkbox" id="trNv"> <span>Nouveau client (sinon : client actuel, annonce du nouveau portail)</span></label>`:''}
    <label class="f" style="margin-top:8px"><b>Objet</b><input id="trS" value="${esc(T[1])}"></label>
    <label class="f" style="margin-top:8px"><b>Message</b><textarea id="trT" style="min-height:340px;font-size:14px">${esc(T[2])}</textarea></label><p class="sub" style="font-size:13px;margin:4px 0 0">La signature du cabinet est ajoutée automatiquement.${mode==='mr69'?'':' Une tâche de suivi est créée dans 7 jours.'}</p>
    <div class="row" style="margin-top:12px"><button class="pri" id="trSend">Envoyer</button><button id="trX">Annuler</button><span class="msg" id="trM"></span></div>`;
  d.querySelector('#trX').onclick=()=>{d.close();b.disabled=false};d.showModal();
  d.querySelector('#trNv')?.addEventListener('change',e=>{const nv=e.target.checked;$('trT').value=trTexte(c,o,nv);$('trS').value=mode==='relance'?TS.relance:nv?TS.trousseN:TS.trousse});
  d.querySelector('#trSend').onclick=async()=>{const to=$('trTo').value.trim();if(!okMail(to)){$('trM').textContent='Courriel invalide.';return}$('trSend').disabled=true;$('trM').textContent='Envoi…';
    try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:$('trS').value,text:$('trT').value});
      if(mode==='mr69')await sb.from('cc_notes').insert({client_id:c.id,type:'courriel',texte:`Procuration Revenu Québec (MR-69) à signer envoyée à ${to}${o.invite?' (avec l’accès au portail)':''}`,auteur:who()});
      else{await sb.from('cc_notes').insert({client_id:c.id,type:'courriel',texte:`${mode==='relance'?'Relance de la trousse d’accueil':'Trousse d’accueil envoyée'} à ${to} : bienvenue et nouveau portail${o.invite?' (avec l’accès)':''}`,auteur:who()});
        await sb.from('cc_taches').insert({client_id:c.id,titre:`Suivi de la trousse d’accueil — ${c.nom}`,echeance:new Date(Date.now()+7*864e5).toLocaleDateString('fr-CA'),priorite:'normale'})}
      d.close();notify(`${T[0]} envoyée à ${to}`);await reopen();FT='trousse';rCli()}
    catch(err){$('trM').textContent='Envoi impossible : '+(err.message||err);$('trSend').disabled=false}}}
document.addEventListener('click',async e=>{const b=e.target.closest('#trGo,[data-trchk],[data-trun],[data-trsend]');if(!b||!EDIT)return;const c=EDIT;
  if(b.dataset.trun){const chk={...(c.checklist||{})};delete chk[b.dataset.trun];const{error}=await sb.from('cc_clients').update({checklist:chk}).eq('id',c.id);if(error){notify(error.message,1);return}c.checklist=chk;notify('Étape remise à faire');fTrousse();return}
  if(b.dataset.trchk){const chk={...(c.checklist||{}),[b.dataset.trchk]:jourISO()};const{error}=await sb.from('cc_clients').update({checklist:chk}).eq('id',c.id);if(error){notify(error.message,1);return}c.checklist=chk;notify('Marqué comme confirmé');fTrousse();return}
  if(b.dataset.trsend==='arc'){repDlg(c);return}
  if(!c.courriel){notify('Ajoutez d’abord le courriel du client dans sa fiche.',1);return}
  const mode=b.dataset.trsend==='mr69'?'mr69':/Relancer/.test(b.textContent)?'relance':'trousse';
  b.disabled=true;let o;try{o=await trPreparer(c,mode==='mr69'?['portail','mr69']:['portail'])}catch(err){notify('Préparation impossible : '+(err.message||err),1);b.disabled=false;return}
  trDialogue(c,mode,o,b)});
/* Famille et sociétés liées : liens entre fiches (dans les deux sens) et personnes à charge, visibles ensemble dans la fiche */
const LIENS=[['Conjoint(e)','Conjoint(e)'],['Enfant','Parent'],['Parent','Enfant'],['Actionnaire','Société'],['Société','Actionnaire'],['Société mère (holding)','Filiale'],['Filiale','Société mère (holding)'],['Associé(e)','Associé(e)'],['Autre lien','Autre lien']];
const lienInv=r=>(LIENS.find(x=>x[0]===r)||['','Autre lien'])[1];
function liensAjout(c){const box=$('fBody');if(!box||$('lnCard'))return;const L=(c.liens||[]).map(l=>({...l,k:CLI.find(x=>x.id===l.id)})).filter(l=>l.k),P=c.personnes_charge||[];
  const conj=(c.contacts||[]).filter(k=>/conjoint|époux|epoux/i.test(k.role||''));
  box.insertAdjacentHTML('beforeend',`<div class="card" id="lnCard" style="box-shadow:none;border:1px solid var(--line);margin-top:16px"><h3 style="margin-top:0">Famille et sociétés liées</h3>
    ${L.length||conj.length?`<div style="display:grid;gap:6px">${conj.filter(k=>!L.some(l=>cleP(l.k.nom)===cleP(k.nom))).map(k=>`<div class="row" style="gap:8px;align-items:center"><span class="pill">Conjoint(e)</span> ${esc(k.nom)} <small class="sub">(dans les autres personnes, sans fiche)</small></div>`).join('')}
      ${L.map(l=>`<div class="row" style="gap:8px;align-items:center"><span class="pill g">${esc(l.role)}</span> <a href="#" data-cli="${l.k.id}"><strong>${esc(l.k.nom)}</strong></a> <small class="sub">${l.k.type==='particulier'?'particulier':'entreprise'}${(l.k.statut||'actif')!=='actif'?' · '+esc(l.k.statut):''}</small> <button class="sm" data-lndel="${l.id}" title="Retirer le lien">✕</button></div>`).join('')}</div>`:'<p class="sub" style="margin:0">Aucun lien pour l’instant.</p>'}
    <div class="row" style="gap:8px;margin-top:10px;align-items:flex-end;flex-wrap:wrap"><label class="f" style="width:230px"><b>L’autre fiche est son/sa…</b><select id="lnR">${LIENS.map(x=>`<option>${x[0]}</option>`).join('')}</select></label>
      <label class="f" style="flex:1;min-width:240px"><b>Fiche à relier</b><input id="lnQ" list="lnList" placeholder="Tapez un nom…"><datalist id="lnList">${CLI.filter(x=>x.id!==c.id).map(x=>`<option value="${esc(x.nom)}">`).join('')}</datalist></label><button class="sm pri" id="lnAdd">Relier</button></div>
    <h3>Personnes à charge</h3><div id="pcgL">${P.map((p,i)=>pcgRow(p)).join('')}</div><div class="row" style="gap:8px;margin-top:6px"><button class="sm" id="pcgAdd">+ Personne à charge</button><button class="sm pri" id="pcgSave">Enregistrer les personnes à charge</button></div>
    <p class="sub" style="font-size:13px;margin:6px 0 0">Prénom, année de naissance et lien seulement. Jamais le NAS ici : il reste dans le portail du client.</p></div>`)}
const pcgRow=(p={})=>`<div class="row pcgr" style="gap:8px;margin-top:6px;flex-wrap:nowrap;align-items:center"><input data-g="prenom" value="${esc(p.prenom||'')}" placeholder="Prénom" style="flex:1;min-width:0"><input data-g="annee" value="${esc(p.annee||'')}" placeholder="Année de naissance" inputmode="numeric" style="width:170px"><select data-g="lien" style="width:160px">${['Enfant','Petit-enfant','Parent','Autre'].map(o=>`<option${p.lien===o?' selected':''}>${o}</option>`).join('')}</select><button class="sm" data-pcgdel title="Retirer" style="flex:0 0 auto">✕</button></div>`;
async function lienMaj(id,liens){const{error}=await sb.from('cc_clients').update({liens}).eq('id',id);if(error)throw new Error(/liens|column/i.test(error.message)?'la base de données n’est pas à jour : exécutez supabase/gestion_suivi.sql':error.message);const k=CLI.find(x=>x.id===id);if(k)k.liens=liens}
document.addEventListener('click',async e=>{const b=e.target.closest('#lnAdd,[data-lndel],#pcgAdd,[data-pcgdel],#pcgSave');if(!b||!EDIT?.id)return;const c=EDIT;
  try{if(b.id==='lnAdd'){const q=$('lnQ').value.trim(),k=CLI.find(x=>x.id!==c.id&&x.nom===q)||CLI.find(x=>x.id!==c.id&&cleP(x.nom)===cleP(q));if(!k){notify('Choisissez une fiche existante dans la liste.',1);return}const r=$('lnR').value;
      await lienMaj(c.id,[...(c.liens||[]).filter(l=>l.id!==k.id),{id:k.id,role:r}]);await lienMaj(k.id,[...(k.liens||[]).filter(l=>l.id!==c.id),{id:c.id,role:lienInv(r)}]);notify(`${c.nom} relié à ${k.nom}`);rFiche();return}
    if(b.dataset.lndel){const k=CLI.find(x=>x.id===b.dataset.lndel);await lienMaj(c.id,(c.liens||[]).filter(l=>l.id!==b.dataset.lndel));if(k)await lienMaj(k.id,(k.liens||[]).filter(l=>l.id!==c.id));notify('Lien retiré');rFiche();return}
    if(b.id==='pcgAdd'){$('pcgL').insertAdjacentHTML('beforeend',pcgRow());return}if(b.dataset.pcgdel!=null){b.closest('.pcgr').remove();return}
    if(b.id==='pcgSave'){const P=[...document.querySelectorAll('.pcgr')].map(r=>Object.fromEntries([...r.querySelectorAll('[data-g]')].map(i=>[i.dataset.g,i.value.trim()]))).filter(p=>p.prenom);
      const{error}=await sb.from('cc_clients').update({personnes_charge:P}).eq('id',c.id);if(error)throw new Error(/personnes_charge|column/i.test(error.message)?'la base de données n’est pas à jour : exécutez supabase/gestion_suivi.sql':error.message);c.personnes_charge=P;notify('Personnes à charge enregistrées')}}
  catch(err){notify(err.message||String(err),1)}});
function rFiche(){const c=EDIT,neuf=!c.id;if(neuf)FT='fiche';
  const tabs=[['fiche','Fiche'],['trousse',societe(c)?'Accueil et autorisations':'Autorisations'],['contrat','Contrat de services'],...(ADMIN?[['factu','Facturation']]:[]),['portail','Portail et documents'],['corr','Correspondance'],['suivi','Tâches et journal']];if(!ADMIN&&['factu','fin'].includes(FT))FT='fiche';
  $('tcli').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><div><button class="sm" id="cCancel">← Tous les clients</button></div>${c.id?`<div class="row" style="gap:6px;align-items:center"><span class="pill ${STC[c.statut||'actif']}">${esc(c.statut||'actif')}</span><details class="envmenu" style="position:relative"><summary class="btn sm pri" style="list-style:none;cursor:pointer;padding:6px 12px;border-radius:8px;background:var(--night);color:#fff;font-size:14px">Envoyer au client ▾</summary><div style="position:absolute;right:0;top:calc(100% + 6px);z-index:30;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.12);padding:6px;min-width:300px;display:grid">
  <button class="sm" data-env="trousse" style="text-align:left;border:0">🎒 ${societe(c)?'Trousse d’accueil et autorisations':'Autorisations (ARC, Revenu Québec)'} <small class="sub" style="display:block">${societe(c)?'Bienvenue et portail, puis ARC et MR-69 séparément':'Demande ARC, procuration MR-69'}</small></button>
  <button class="sm" id="cDt" style="text-align:left;border:0">📋 Demande de documents ou questionnaire <small class="sub" style="display:block">Demandes types et questionnaires en ligne</small></button>
  <button class="sm" data-env="publier" style="text-align:left;border:0">📄 Document à publier ou à faire signer <small class="sub" style="display:block">Déclaration, avis, MR-69, états financiers…</small></button>
  <button class="sm" id="cMail" style="text-align:left;border:0">✉ Courriel <small class="sub" style="display:block">À partir d’un modèle : relance, demande de documents, état de compte…</small></button>
  <button class="sm" id="cRep" style="text-align:left;border:0">🏛 Demande de représentant (ARC) <small class="sub" style="display:block">Nous ajouter dans son compte de l’ARC, avec notre numéro d’entreprise</small></button></div></details><a class="sm" href="portail.html?apercu=${c.id}" target="_blank" rel="noopener" title="Voir le portail exactement comme ce client le voit (lecture seule)" style="display:inline-flex;align-items:center;padding:6px 12px;border:1px solid var(--line);border-radius:8px;text-decoration:none;color:inherit;font-weight:600">👁 Voir son portail</a>${ADMIN&&(c.statut||'actif')!=='inactif'?'<button class="sm danger" id="cFin">Fin de mandat</button>':''}</div>`:''}</div>
    <h2 style="margin:12px 0 4px">${neuf?'Nouveau client':esc(c.nom)}</h2>${c.id?`<nav class="tabs">${tabs.map(([k,l])=>`<button data-ft="${k}" aria-pressed="${FT===k}">${l}</button>`).join('')}</nav>`:''}<div id="fBody" style="margin-top:14px"></div></div>`;
  ({fin:fFin,fiche:fFiche,trousse:fTrousse,contrat:fContrat,factu:fFact,portail:()=>{$('fBody').innerHTML=portalPanel(c).replace(/<div class="card">/g,'<div class="card" style="box-shadow:none;border:1px solid var(--line)">');if($('pTy'))syncPub(c,'type');comptesAcces(c)},suivi:fSuivi,corr:fCorr})[FT]();if(FT==='fiche'&&c.id)liensAjout(c)}

function fFiche(){const c={type:'entreprise',statut:'actif',forme:'Société par actions',province:'QC',frequence:'trimestrielle',fin_exercice:'12-31',depuis:jourISO(),ouverture:jourISO(),tps_tvq:true,spcc_dpe:true,actif:true,contacts:[],checklist:{},documents:'Relevés bancaires et de cartes de crédit, factures de ventes et factures d’achats de la période.',...EDIT};
  const v=k=>esc(c[k]??''),inp=(id,l,k,t='text',ph='')=>`<label class="f"><b>${l}</b><input id="${id}" type="${t}" value="${v(k)}"></label>`,sel=(id,l,k,o)=>`<label class="f"><b>${l}</b><select id="${id}">${o.map(x=>{const[val,lab]=Array.isArray(x)?x:[x,x];return `<option value="${val}"${String(c[k]??'')===val?' selected':''}>${lab}</option>`}).join('')}</select></label>`;
  const grp=c.groupe?CLI.filter(x=>x.groupe===c.groupe&&x.id!==c.id):[];
  $('fBody').innerHTML=`<h3>Identification</h3><div class="grid">${sel('cTy','Type','type',[['entreprise','Entreprise'],['particulier','Particulier']])}<label class="f"><b class="req">Nom (raison sociale ou nom complet)</b><input id="cN" value="${v('nom')}"></label><label class="f cEntNom"${c.type==='particulier'?' hidden':''}><b>Nom d’usage (facultatif)</b><input id="cN2" value="${esc(c.registre?.nom2||'')}" placeholder="Ex. : Clinique Vimont, pour 9169-9694 Québec inc."><small class="sub">Nom commercial ou nom connu : sert à la recherche.</small></label>
    ${sel('cFo','Forme juridique','forme',FORMES)}${sel('cSt','Statut du dossier','statut',[['prospect','Prospect'],['actif','Actif'],['inactif','Inactif']])}
    ${inp('cGr','Groupe (sociétés liées)','groupe','text','Ex. Famille Tremblay')}${inp('cRe','Responsable au cabinet','responsable','text','Ex. Fouad')}${inp('cOu','Client depuis','ouverture','date')}${sel('cLa','Langue','langue',[['fr','Français'],['en','Anglais']])}</div>
    ${grp.length?`<p class="sub" style="font-size:14px">Même groupe : ${grp.map(x=>`<a href="#" data-cli="${x.id}">${esc(x.nom)}</a>`).join(', ')}</p>`:''}
    <h3>Coordonnées</h3><div class="grid">${inp('cC','Personne-ressource principale','contact')}${inp('cE','Courriel','courriel','email')}${inp('cTel','Téléphone','telephone','tel')}${inp('cAd','Adresse','adresse')}${inp('cVi','Ville','ville')}${inp('cPr','Province','province')}${inp('cCp','Code postal','code_postal')}</div>
    <h3>Autres personnes</h3><div id="cPers">${(c.contacts||[]).map(pRow).join('')}</div><button class="sm" id="cPAdd" style="margin-top:6px">+ Ajouter une personne</button>
    <div id="cEntBloc"${c.type==='particulier'?' hidden':''}><h3>Numéros et fiscalité</h3><div class="row" style="gap:8px;align-items:center;margin:-4px 0 8px"><button class="sm" id="cNeqGo" type="button">Remplir à partir du NEQ (Registraire des entreprises)</button><span class="msg" id="cNeqM"></span></div><div class="grid">${inp('cNeq','NEQ','neq')}${inp('cBn','Numéro d’entreprise (NE)','no_entreprise','text','9 chiffres')}${inp('cTps','Numéro de TPS','no_tps','text','123456789 RT0001')}${inp('cTvq','Numéro de TVQ','no_tvq','text','1234567890 TQ0001')}
      <label class="f"><b>Fin d’exercice (mm-jj)</b><input id="cX" value="${v('fin_exercice')}"></label></div>
      <label class="opt"><input type="checkbox" id="cDpe"${c.spcc_dpe?' checked':''}> <span>SPCC admissible à la déduction pour petite entreprise (solde fédéral payable 3 mois après la fin d’exercice; Québec : 2 mois)</span></label><label class="opt"><input type="checkbox" id="cSol"${c.checklist?.sansSolde?'':' checked'}> <span>Suivre le paiement du solde d’impôt dans l’échéancier <small class="sub">(décocher si le client paie toujours lui-même ou n’a jamais de solde)</small></span></label>
      <label class="opt"><input type="checkbox" id="cEmp"${c.employeur?' checked':''}> <span>Employeur (remises de DAS, T4/RL-1, CNESST)</span></label>
      <div class="grid" id="cDasBloc"${c.employeur?'':' hidden'}><label class="f"><b>Fréquence des remises de DAS</b><select id="cDasF">${[['mensuelle','Mensuelle — le 15 du mois suivant'],['trimestrielle','Trimestrielle — le 15 du mois suivant le trimestre'],['annuelle','Annuelle (Québec, petites retenues) — le 15 janvier']].map(([k,t])=>`<option value="${k}"${(c.das_frequence||'mensuelle')===k?' selected':''}>${t}</option>`).join('')}</select><small class="sub">Selon l’avis de Revenu Québec et de l’ARC. La fréquence annuelle n’existe qu’au Québec : au fédéral, inscrivez l’échéance dans une tâche.</small></label></div>
      <label class="opt"><input type="checkbox" id="cTx"${c.tps_tvq!==false?' checked':''}> <span>Inscrit à la TPS/TVQ</span></label>
      <div class="grid" id="cTxBloc"${c.tps_tvq===false?' hidden':''}>${sel('cF','Fréquence de déclaration TPS/TVQ','frequence',['mensuelle','trimestrielle','annuelle'])}<label class="f"><b>Fin d’exercice TPS/TVQ</b><input id="cTxX" value="${esc(c.tps_fin_exercice||'')}" maxlength="5"><small class="sub">MM-JJ (ex. 12-31), selon l’avis d’inscription. Distincte de la fin d’exercice de l’impôt, même si c’est souvent la même date. Inutile en mensuel.</small></label><label class="f"><b>Demander les documents à partir du</b><input id="cD" type="date" value="${v('depuis')}"><small class="sub">Première période suivie par le cabinet.</small></label></div>
      <p class="sub" id="cTxAide"${c.tps_tvq===false?' hidden':''} style="font-size:13px;margin:4px 0 0">Les périodes de TPS/TVQ sont calculées à partir de la <strong>fin d’exercice TPS/TVQ</strong> seulement (jamais celle de l’impôt). Tant qu’elle n’est pas inscrite, en trimestriel ou en annuel, aucune période n’est suivie ni demandée. Exemple : exercice terminé le 31 mars en trimestriel → périodes finissant en juin, septembre, décembre et mars. Vérifiez sur l’avis d’inscription ou dans Mon dossier.</p>
      <div id="cTxBloc2"${c.tps_tvq===false?' hidden':''}><label class="f" style="margin-top:10px"><b>Documents demandés (texte du courriel de rappel)</b><textarea id="cT">${v('documents')}</textarea></label>
      <label class="opt"><input type="checkbox" id="cA"${c.actif?' checked':''}> <span>Envoyer automatiquement les demandes de documents TPS/TVQ et leurs rappels <small class="sub">(décocher si le client apporte ou envoie toujours ses documents autrement; les avis de paiement publiés et leurs rappels partent quand même)</small></span></label></div>
      <h3 style="margin-top:16px">Registraire des entreprises — mise à jour annuelle</h3>
      <div class="grid"><label class="f"><b>Production de la mise à jour annuelle</b><select id="cRgM"><option value="jumelee"${(c.registre?.mode||'jumelee')==='jumelee'?' selected':''}>Jumelée à la déclaration de revenus (CO-17 ligne 39 / TP-1 ligne 436)</option><option value="separee"${c.registre?.mode==='separee'?' selected':''}>Non jumelée (produite dans Mon bureau du Registraire)</option></select></label>
        <label class="opt" style="align-self:end"><input type="checkbox" id="cRgC"${c.registre?.client?' checked':''}> <span>Le client produit lui-même sa mise à jour (pas dans l’échéancier du cabinet)</span></label>
        ${c.no_tvq?'':`<label class="f"><b>Numéro d’identification (Revenu Québec)</b><input id="cRgN" value="${esc(c.registre?.nid||'')}" placeholder="10 chiffres"><small class="sub">Rempli automatiquement à partir du numéro de TVQ quand il est inscrit.</small></label>`}
        <label class="f"><b>Identifiant clicSÉQUR (Entreprises ou Express)</b><input id="cRgId" value="${esc(c.registre?.id||'')}" autocomplete="off"></label>
        ${c.id?`<div class="f"><b>Mot de passe clicSÉQUR</b><div id="cSec" data-cid="${c.id}" style="min-height:44px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="sub">Chargement…</span></div><small class="sub">Chiffré dans un coffre-fort. Votre mot de passe est redemandé pour l’afficher, et chaque consultation est notée au journal.</small></div>`:''}
        <label class="f"><b>Date limite de cette année (facultatif)</b><input id="cRgE" type="date" value="${esc(c.registre?.ech||'')}"><small class="sub">Celle de l’état des renseignements, si elle diffère du calcul.${c.registre?.constituee?` Constituée le ${esc(/^\d{4}-\d\d-\d\d$/.test(c.registre.constituee)?dl(c.registre.constituee):c.registre.constituee)}.`:''}${c.registre?.a_confirmer?' <b>À confirmer avec le client.</b>':''}</small></label>
        <label class="f"><b>Dernière mise à jour annuelle produite le</b><input id="cRgF" type="date" value="${esc(c.registre?.fait||'')}"></label></div>
      ${c.id?(()=>{const y=new Date().getFullYear(),o=obligations(c,y-1,y+1).filter(o=>o.type==='REQ'&&!etatOb(o).ok).sort((a,b)=>a.date.localeCompare(b.date))[0];return o?`<p class="info" style="margin:6px 0 0">Prochaine mise à jour annuelle : <strong>${dl(o.date)}</strong> — ${esc(o.info)}</p>`:''})():''}</div>
    <h3>Ouverture du dossier</h3><div style="display:grid;gap:4px">${CHK.map(([k,l,auto])=>{const ok=auto?chkAuto(c,k):!!c.checklist?.[k];return `<label class="opt"><input type="checkbox" data-chk="${k}"${ok?' checked':''}${auto?' disabled':''}> <span>${l}${auto?' <small class="sub">(automatique)</small>':typeof c.checklist?.[k]==='string'?` <small class="sub">(${dl(c.checklist[k])})</small>`:''}</span></label>`}).join('')}</div>
    ${c.id?`<h3>Documents du dossier</h3><p class="sub" style="font-size:13px;margin:0 0 8px">Documents permanents : statuts de constitution, résolutions, convention entre actionnaires, registre des valeurs mobilières, baux, contrats de prêt… Visibles par le cabinet seulement, jamais dans le portail du client.</p>
    <div class="row" style="gap:8px;align-items:center"><input type="file" id="dosF" multiple style="width:auto;min-height:0;padding:6px"><button class="sm" id="dosUp" data-cid="${c.id}">Téléverser</button><span class="msg" id="dosM"></span></div><div id="dosL" style="margin-top:8px"><p class="sub" style="font-size:13px">Chargement…</p></div>`:''}
    <label class="f" style="margin-top:12px"><b>Description de l’entreprise</b><small class="sub" style="font-weight:400">Activités, clientèle, employés, véhicules, particularités. L’IA s’en sert pour proposer le plan comptable et classer les transactions.</small><textarea id="cDs">${v('description')}</textarea></label>
    <label class="f" style="margin-top:12px"><b>Notes internes</b><textarea id="cNo">${v('notes')}</textarea></label>
    <p class="sub" style="font-size:13px;margin:12px 0 0">Obligatoires : nom, personne-ressource et courriel; pour une société : forme juridique, fin d’exercice et adresse; si le client est inscrit à la TPS/TVQ et ne produit pas chaque mois : la fin d’exercice TPS/TVQ. Le NEQ, le numéro d’entreprise et les numéros de taxes sont facultatifs (à compléter quand vous les avez). (Un prospect : nom et courriel ou téléphone.)</p>
    <div class="row" style="margin-top:8px"><button class="pri" id="cSave">${c.id?'Enregistrer':'Créer le client'}</button>${c.id?'<button class="sm danger" id="cDel">Supprimer le client</button>':''}<span class="msg" id="cM"></span></div>`;marqueReq();if(c.id){dosCharger(c.id);secCharger(c.id)}}
const pRow=(p={})=>`<div class="row pers" style="gap:8px;margin-bottom:6px;align-items:flex-end">${[['nom','Nom'],['role','Rôle (actionnaire, conjoint…)'],['courriel','Courriel'],['telephone','Téléphone']].map(([k,l])=>`<label class="f" style="flex:1;min-width:150px"><b>${l}</b><input data-p="${k}" value="${esc(p[k]||'')}"></label>`).join('')}<button class="sm danger" data-pdel>Retirer</button></div>`;
