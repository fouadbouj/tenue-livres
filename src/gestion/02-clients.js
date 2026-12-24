/* ---------- dossiers clients ---------- */
const FORMES=['Société par actions','Entreprise individuelle','Société de personnes','OBNL','Fiducie','Particulier'];
const CHK=[['contrat','Contrat de services signé',1],['identite','Identité du client vérifiée (pièce d’identité)'],['conflits','Vérification des conflits d’intérêts'],['procRQ','Procuration Revenu Québec (représentant professionnel)'],['procARC','Autorisation ARC (Représenter un client)'],['portail','Accès au portail client créé',1],['intranet','Dossier comptable ouvert dans l’intranet'],['anterieurs','Documents des années antérieures reçus (états financiers, déclarations, avis de cotisation)']];
const STC={prospect:'g',actif:'ok',inactif:''};
let COR=[],FT='fiche',CQ='',CS='actif',CT='ent',CN=100,CTR=[],TCH=[],NOT=[],ECH=[],CED=null;
const societe=c=>c.type!=='particulier'&&!/individuelle|personnes|Particulier/.test(c.forme||'');
/* Client sans contrat (honoraires inclus dans une autre société, société du cabinet…) : checklist.sansContrat={raison,inclus} */
const sansCtr=c=>c?.checklist?.sansContrat||null;
const sansCtrTxt=c=>{const s=sansCtr(c);if(!s)return'';const k=s.inclus&&CLI.find(x=>x.id===s.inclus);return s.raison==='inclus'?`honoraires inclus dans ${k?k.nom:'une autre société'}`:s.raison==='cabinet'?'société du cabinet':(s.note||'pas de contrat requis')};
const chkAuto=(c,k)=>k==='contrat'?(!!sansCtr(c)||CTR.some(x=>x.client_id===c.id&&x.statut==='signé')):k==='portail'?ACC.some(a=>a.client_id===c.id&&a.user_id):false;
function rCli(){if(EDIT)return rFiche();
  const q=CQ.toLowerCase(),estP=c=>c.type==='particulier',L=CLI.filter(c=>(CS==='tous'||(c.statut||'actif')===CS)&&(CT==='tous'||(CT==='part')===estP(c))&&(!q||[c.nom,c.registre?.nom2,c.contact,c.courriel,c.neq,c.no_entreprise,c.groupe,c.telephone,...(c.contacts||[]).map(k=>k.nom)].some(v=>(v||'').toLowerCase().includes(q))));
  const nb=k=>CLI.filter(c=>(c.statut||'actif')===k&&(CT==='tous'||(CT==='part')===estP(c))).length,nt=k=>CLI.filter(c=>(CS==='tous'||(c.statut||'actif')===CS)&&(k==='tous'||(k==='part')===estP(c))).length;
  const ong=(k,l)=>`<button data-ct="${k}" style="border:0;background:none;padding:8px 2px;margin-right:18px;font-weight:700;font-size:16px;cursor:pointer;color:${CT===k?'var(--ink,#14213d)':'var(--mute,#6b7a90)'};border-bottom:3px solid ${CT===k?'var(--gold,#c99d45)':'transparent'}">${l} <span style="font-weight:500;color:var(--mute,#6b7a90)">${nt(k)}</span></button>`;
  $('tcli').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);margin-bottom:12px"><span>${ong('ent','Entreprises')+ong('part','Particuliers')}</span><span class="row" style="gap:8px"><button class="sm" id="t2Imp" title="Compléter les fiches existantes à partir du tableau tiré des T2/CO-17 (NE, NEQ, adresse, fin d’exercice)">Compléter les fiches (T2)</button><button class="sm" id="reqImp" title="Importer l’échéancier des mises à jour annuelles (Excel) : NEQ, contact, date limite et mot de passe clicSÉQUR dans le coffre">Importer l’échéancier REQ</button><button class="sm" id="cImp" title="Liste des entreprises à imprimer, pour suivre l’envoi des trousses et des contrats">🖨 Liste de suivi à imprimer</button>${CTR.some(k=>k.statut==='envoyé')?`<button class="sm" id="kMaj" title="Remplace le texte des contrats envoyés et pas encore signés par la version actuelle (accord de DPA, etc.), sans envoyer de nouveau courriel">↻ Mettre à jour les contrats non signés (${CTR.filter(k=>k.statut==='envoyé').length})</button>`:''}<button class="pri" id="cNew">+ Nouveau client</button></span></div>
    <div class="row" style="gap:8px;align-items:center"><input id="cQ" value="${esc(CQ)}" placeholder="Rechercher : nom, courriel, téléphone, groupe…" style="flex:1;max-width:420px">
      <select id="cS" title="Statut" style="width:auto">${[['actif','Actifs'],['prospect','Prospects'],['inactif','Inactifs'],['tous','Tous les statuts']].map(([k,l])=>`<option value="${k}"${CS===k?' selected':''}>${l}${k!=='tous'?` (${nb(k)})`:''}</option>`).join('')}</select>${(()=>{const n=ADMIN?dbls().reduce((x,g)=>x+g.length-1,0):0;return n?`<button class="sm" id="cDbl" title="Même nom : garde la fiche la plus complète, supprime les autres si rien n’y est rattaché">🧹 ${n} doublon${n>1?'s':''} — nettoyer</button>`:''})()}</div>
    <style>.tpart th:nth-child(2),.tpart td:nth-child(2),.tpart th:nth-child(4),.tpart td:nth-child(4),.tpart th:nth-child(5),.tpart td:nth-child(5){display:none}</style><div class="scroll" style="margin-top:12px"><table class="${CT==='part'?'tpart':''}"><thead><tr><th>Client</th><th>Type</th><th>Coordonnées</th><th>Fin d’exercice</th><th title="Ce que le cabinet produit pour ce client : TPS/TVQ (et sa fréquence), paie et remises de DAS">Obligations</th><th>Dossier</th><th></th></tr></thead><tbody>
    ${L.slice(0,CN).map(c=>{const ck=CHK.filter(([k])=>chkAuto(c,k)||c.checklist?.[k]).length,unread=MSG.filter(m=>m.client_id===c.id&&m.auteur==='client'&&!m.lu).length,ct=CTR.filter(x=>x.client_id===c.id&&x.statut!=='annulé').sort((a,b)=>b.created_at.localeCompare(a.created_at))[0];
      const mq=manquants(c),cj=c.type==='particulier'&&(c.contacts||[]).find(k=>/conjoint|epoux|époux/i.test(k.role||''));return `<tr><td><strong>${esc(c.nom)}${cj?' et '+esc(cj.nom):''}</strong>${c.registre?.nom2?`<br><small class="sub">« ${esc(c.registre.nom2)} »</small>`:''}${mq.m.length||mq.fmt.length?` <span class="pill r" title="${esc([...mq.m.map(x=>CHAMPS[x]),...mq.fmt.map(([x,w])=>CHAMPS[x]+' ('+w+')')].join(', '))}">Fiche incomplète</span>`:''}${c.groupe?`<br><small class="sub">Groupe : ${esc(c.groupe)}</small>`:''}${c.contact&&c.contact!==c.nom?`<br><small class="sub">${esc(c.contact)}</small>`:''}</td><td>${c.type==='particulier'?'Particulier':esc(c.forme||'Entreprise')}<br><span class="pill ${STC[c.statut||'actif']}">${esc(c.statut||'actif')}</span></td>
      <td>${esc(c.courriel||'—')}${c.telephone?`<br><small>${esc(c.telephone)}</small>`:''}</td><td>${c.type==='particulier'?'—':esc(c.fin_exercice)}</td>
      <td>${[c.tps_tvq!==false&&c.type!=='particulier'?`TPS/TVQ ${esc(c.frequence)}`:'',c.employeur?'Employeur (paie, DAS)':''].filter(Boolean).join('<br>')||'—'}</td>
      <td><small title="${esc(CHK.map(([k,t])=>(chkAuto(c,k)||c.checklist?.[k]?'✓ ':'☐ ')+t).join('\n'))}" style="cursor:help;border-bottom:1px dotted currentColor">Ouverture : ${ck}/${CHK.length}</small><br>${ct?`<span class="pill ${ct.statut==='signé'?'ok':'g'}">Contrat ${esc(ct.statut)}</span>`:(c.type==='particulier'?'':sansCtr(c)?`<span class="pill" title="${esc(sansCtrTxt(c))}">Sans contrat</span>`:'<span class="pill r">Pas de contrat</span>')}${unread?` <span class="pill r">${unread} message(s)</span>`:''}</td>
      <td style="white-space:nowrap"><button class="sm" data-edit="${c.id}">Ouvrir</button>${ADMIN?` <button class="sm danger" data-cdel="${c.id}" title="Supprimer cette fiche (seulement si rien n’y est rattaché)">✕</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="7" class="sub">Aucun client.</td></tr>'}</tbody></table></div>
    <div class="row" style="justify-content:space-between;align-items:center;margin-top:10px"><span>${L.length>CN?`<button class="sm" id="cPlus">Afficher plus (${L.length-CN} autres)</button>`:''}</span>${ADMIN?'':'<!--'}<a href="#" id="cImp" class="sub" style="font-size:13px" title="Liste de clients exportée de TaxCycle (Gestionnaire de clients › Exporter les coordonnées) ou fichier Excel/CSV">Importer des clients…</a>${ADMIN?'':'-->'}</div></div>`}

/* -- courriel : demande d'autorisation comme représentant (ARC) -- */
/* Nom que l'ARC affiche quand le client entre notre numéro d'entreprise (dénomination encore enregistrée à l'ARC) */
const nomArc=()=>String(REPR.nomArc||'Services professionnels Boujrad inc.').trim();
const arcNomFr=()=>{const n=nomArc();return /^boujrad cpa/i.test(n)?`« ${n} »`:`« ${n} » : c’est bien notre cabinet (Boujrad CPA Inc.), l’ARC affiche encore notre ancienne dénomination`};
const arcNomEn=()=>{const n=nomArc();return /^boujrad cpa/i.test(n)?`“${n}”`:`“${n}”: this is our firm (Boujrad CPA Inc.), the CRA still shows our former legal name`};
function repTexte(c){if(c?.langue==='en')return repTexteEn(c);const soc=societe(c),k=REPR.affiche&&REPR[REPR.affiche]?REPR.affiche:['ne','idgroupe','idrep'].find(x=>REPR[x]);
  const lab={ne:'notre numéro d’entreprise (NE)',idgroupe:'notre ID Groupe',idrep:'notre ID Rep'}[k]||'notre identifiant';const val=k?REPR[k]:'[identifiant du cabinet]';
  const ct=(c.contact||'').split(' ')[0],ent=soc?c.nom.replace(/\.$/,''):'',ne=String(c.no_entreprise||c.no_tps||'').replace(/\D/g,'').slice(0,9);
  const rq=c.checklist?.procRQ?'Revenu Québec : nous détenons déjà votre procuration. Vous n’avez aucune démarche à faire.':'Revenu Québec : si le cabinet ne détient pas encore de procuration à votre nom, nous vous en ferons parvenir une à signer en ligne dans votre portail client. Aucune démarche n’est requise de votre part d’ici là.';
  return`Bonjour${ct?' '+ct:''},

J’espère que vous allez bien!

Afin de pouvoir communiquer avec l’Agence du revenu du Canada (ARC) en votre nom (obtenir vos feuillets et avis, répondre à la correspondance et corriger votre dossier au besoin), nous vous demandons de nous autoriser comme représentant dans votre compte de l’ARC${ent?' pour '+ent:''}.

Selon votre situation :

${soc?`A) Vous avez déjà accès à Mon dossier d’entreprise pour ${ent}
1. Connectez-vous à Mon dossier d’entreprise de l’ARC.
2. Sélectionnez « Autoriser ou gérer les représentants », puis « Autoriser un représentant ».
3. Entrez ${lab} : ${val}. Le nom affiché sera ${arcNomFr()}.
4. Choisissez le niveau 2, aucune date de fin et l’accès en ligne pour l’ensemble du numéro d’entreprise, puis confirmez.

B) Vous avez un compte de l’ARC personnel, mais l’entreprise n’y est pas ajoutée
1. Connectez-vous à l’ARC avec vos identifiants habituels et choisissez Mon dossier d’entreprise.
2. Sélectionnez l’option pour ajouter une entreprise (entreprise existante).
3. Entrez le numéro d’entreprise (NE) à 9 chiffres${ne?` : ${ne}`:''}.
4. Dans la plupart des cas, l’accès est immédiat. L’ARC peut toutefois vous demander des renseignements supplémentaires (par exemple une ligne de la dernière déclaration T2 ou la date de fin d’exercice). Dans ce cas, communiquez avec nous et nous vous les fournirons.
5. Une fois l’entreprise ajoutée, suivez les étapes du point A.

C) Vous n’avez pas de compte de l’ARC
Le compte se crée en ligne avec vos renseignements personnels ou par l’intermédiaire de votre institution financière (partenaire de connexion). L’ARC peut vous envoyer un code de sécurité par la poste avant d’activer l’accès complet. Les étapes sont décrites ici : https://www.boujradcpa.com/guides/compte-arc.html
Une fois le compte créé, ajoutez l’entreprise (point B), puis autorisez le cabinet (point A).`:`A) Vous avez déjà un compte de l’ARC (Mon dossier)
1. Connectez-vous à Mon dossier.
2. Allez dans Profil, puis « Représentants », et sélectionnez « Autoriser un représentant ».
3. Entrez ${lab} : ${val}. Le nom affiché sera ${arcNomFr()}.
4. Choisissez le niveau 2, aucune date de fin et l’accès en ligne, puis confirmez.

B) Vous n’avez pas de compte de l’ARC
Le compte se crée en ligne avec vos renseignements personnels ou par l’intermédiaire de votre institution financière (partenaire de connexion). L’ARC peut vous envoyer un code de sécurité par la poste avant d’activer l’accès complet. Les étapes sont décrites ici : https://www.boujradcpa.com/guides/compte-arc.html
Une fois le compte créé, suivez les étapes du point A.`}

Guide détaillé de l’autorisation : https://www.boujradcpa.com/guides/autoriser-representant.html

${rq}

Vous pouvez retirer cette autorisation en tout temps dans votre compte de l’ARC. Merci de nous confirmer par retour de courriel lorsque l’autorisation sera faite. Pour toute question, n’hésitez pas à communiquer avec nous.

Merci beaucoup!

Cordialement,`}
function repDlg(c){let d=$('repDlg');if(!d){d=document.createElement('dialog');d.id='repDlg';d.style.cssText='max-width:640px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  const k=['ne','idgroupe','idrep'].some(x=>REPR[x]);
  d.innerHTML=`<h2 style="margin:0 0 6px">Demande de représentant — ${esc(c.nom)}</h2>${k?'':'<div class="alert" style="margin:8px 0">Le numéro d’entreprise du cabinet n’est pas encore inscrit : ajoutez-le dans Facturation › Paramètres › Représentant auprès des gouvernements, sinon le courriel contiendra « [identifiant du cabinet] ».</div>'}
    <label class="f"><b>À</b><input id="rdTo" type="email" value="${esc(c.courriel||'')}"></label>
    <label class="f" style="margin-top:8px"><b>Objet</b><input id="rdS" value="${esc(repSuj(c))}"></label>
    <label class="f" style="margin-top:8px"><b>Message</b><textarea id="rdT" style="min-height:300px;font-size:14px">${esc(repTexte(c))}</textarea></label>
    <p class="sub" style="font-size:13px;margin:4px 0 0">La signature du cabinet est ajoutée automatiquement.</p>
    <div class="row" style="margin-top:12px"><button class="pri" id="rdGo">Envoyer</button><button id="rdX">Annuler</button><span class="msg" id="rdM"></span></div>`;
  d.querySelector('#rdX').onclick=()=>d.close();
  d.querySelector('#rdGo').onclick=async()=>{const to=$('rdTo').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)){$('rdM').textContent='Courriel invalide.';return}
    const b=$('rdGo');b.disabled=true;$('rdM').textContent='Envoi…';
    try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:$('rdS').value,text:$('rdT').value});await sb.from('cc_notes').insert({client_id:c.id,type:'courriel',texte:`Demande d’autorisation comme représentant (ARC) envoyée à ${to}`,auteur:who()});
      d.close();notify(`Demande de représentant envoyée à ${to}`);await reopen();if(FT==='trousse')rCli()}catch(e){$('rdM').textContent='Envoi impossible : '+(e.message||e);b.disabled=false}};
  d.showModal()}
/* Compléter les fiches existantes à partir du tableau tiré des T2/CO-17 (Fiches_T2_entreprises.xlsx).
   Seulement les fiches qui existent déjà (relier par NEQ, NE ou nom); jamais de création. Champs vides seulement,
   sauf la fin d'exercice laissée à la valeur par défaut (12-31) quand la T2 en indique une autre. */
function t2Lignes(wb){const ws=wb.Sheets[wb.SheetNames[0]],R=XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:''});const h=(R[0]||[]).map(x=>sansAcc(x));
  const col=re=>h.findIndex(x=>re.test(x)),C={nom:col(/^nom$/),ne:col(/^ne$/),neq:col(/^neq$/),nid:col(/identification/),tps:col(/tps/),tvq:col(/tvq/),ad:col(/^adresse/),vi:col(/^ville/),pr:col(/^province/),cp:col(/code postal/),fe:col(/fin d/),dos:col(/^dossier$/)};
  return R.slice(1).map(r=>({nom:String(r[C.nom]||'').trim(),ne:String(r[C.ne]||'').replace(/\D/g,''),neq:String(r[C.neq]||'').replace(/\D/g,''),nid:String(r[C.nid]||'').replace(/\D/g,''),tps:String(r[C.tps]||'').trim(),tvq:String(r[C.tvq]||'').trim(),adresse:String(r[C.ad]||'').trim(),ville:String(r[C.vi]||'').trim(),province:String(r[C.pr]||'').trim(),code_postal:String(r[C.cp]||'').trim(),fe:String(r[C.fe]||'').trim(),dossier:C.dos>=0?String(r[C.dos]||'').trim():''})).filter(x=>x.nom&&(x.ne||x.neq))}
function t2Changements(c,x){const u={},vide=k=>!String(c[k]||'').trim();
  if(vide('neq')&&x.neq.length===10)u.neq=x.neq;if(vide('no_entreprise')&&x.ne.length===9)u.no_entreprise=x.ne;
  if((vide('adresse')||adrBloc(c))&&x.adresse)u.adresse=x.adresse;if(vide('ville')&&x.ville)u.ville=x.ville;if(vide('province')&&x.province)u.province=x.province;if(vide('code_postal')&&x.code_postal)u.code_postal=x.code_postal;
  if(/^\d\d-\d\d$/.test(x.fe)&&(vide('fin_exercice')||(c.fin_exercice==='12-31'&&x.fe!=='12-31')))u.fin_exercice=x.fe;
  if(c.tps_tvq){if(vide('no_tps')&&x.tps)u.no_tps=x.tps;if(vide('no_tvq')&&x.tvq)u.no_tvq=x.tvq}
  if(x.nid.length===10&&!c.registre?.nid)u.registre={...(c.registre||{}),nid:x.nid};
  return u}
async function t2Ouvrir(){let d=$('t2Dlg');if(!d){d=document.createElement('dialog');d.id='t2Dlg';d.style.cssText='max-width:1080px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Compléter les fiches à partir des T2</h2><p class="sub" style="margin:0 0 10px;font-size:14px">Choisissez le fichier <b>Fiches_T2_entreprises.xlsx</b>. Chaque ligne est reliée à une fiche <b>existante</b> par le NEQ, le NE ou le nom; les entreprises sans fiche sont ignorées. Seuls les champs vides sont remplis (NEQ, NE, adresse, ville, province, code postal, numéro d’identification RQ). La fin d’exercice est remplacée seulement si la fiche a encore la valeur par défaut 12-31. Les numéros de TPS/TVQ (déduits) ne sont inscrits que si la fiche est cochée « Inscrit à la TPS/TVQ ».</p>
    <label class="f"><b>Fichier (.xlsx)</b><input type="file" id="t2F" accept=".xlsx,.xls"></label><div id="t2R" style="margin-top:12px"></div>
    <div class="row" style="margin-top:12px;gap:8px"><button class="pri" id="t2Go" disabled>Compléter les fiches cochées</button><button id="t2X">Fermer</button><span class="msg" id="t2M"></span></div>`;
  d.showModal();$('t2X').onclick=()=>d.close();let L=[];
  $('t2F').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('t2R').innerHTML='<p class="sub">Lecture…</p>';
    try{const X=await chargerXLSX(),wb=X.read(await f.arrayBuffer(),{type:'array'});const T=t2Lignes(wb);
      const nq=v=>String(v||'').replace(/\D/g,''),parNeq=new Map(CLI.filter(c=>c.neq).map(c=>[nq(c.neq),c])),parNe=new Map(CLI.flatMap(c=>[nq(c.no_entreprise).slice(0,9),nq(c.no_tps).slice(0,9)].filter(v=>v.length===9).map(v=>[v,c]))),parNom=new Map(CLI.filter(c=>c.type!=='particulier').map(c=>[cleNom(c),c]));
      L=T.map(x=>{const c=(x.neq&&parNeq.get(x.neq))||(x.ne&&parNe.get(x.ne))||parNom.get(cleNom({nom:x.nom}))||null;return{...x,c,u:c?t2Changements(c,x):{}}});
      const avec=L.filter(x=>x.c),ign=L.filter(x=>!x.c),aMaj=avec.filter(x=>Object.keys(x.u).length),vus=new Set(avec.map(x=>x.c.id)),sansT2=CLI.filter(c=>c.type!=='particulier'&&!vus.has(c.id)).sort((a,b)=>String(a.nom).localeCompare(String(b.nom),'fr'));
      const lib={neq:'NEQ',no_entreprise:'NE',adresse:'adresse',ville:'ville',province:'province',code_postal:'code postal',fin_exercice:'fin d’exercice',no_tps:'TPS',no_tvq:'TVQ',registre:'no identification RQ'};
      $('t2R').innerHTML=`<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="pill ok">${avec.length} reliées à une fiche</span><span class="pill">${aMaj.length} à compléter</span><span class="pill">${ign.length} sans fiche : ignorées</span></div>
        <div style="max-height:420px;overflow:auto;border:1px solid var(--line);border-radius:10px"><table style="font-size:13px"><thead><tr><th></th><th>Entreprise (T2)</th><th>Fiche</th><th>Ce qui sera rempli</th></tr></thead><tbody>
        ${avec.map(x=>{const i=L.indexOf(x),k=Object.keys(x.u);return`<tr><td>${k.length?`<input type="checkbox" data-t2="${i}" checked>`:''}</td><td>${esc(x.nom)}</td><td><small>${esc(x.c.nom)}</small></td><td>${k.length?k.map(z=>z==='fin_exercice'?`<b>fin d’exercice ${esc(x.c.fin_exercice||'—')} → ${esc(x.u.fin_exercice)}</b>`:esc(lib[z])).join(', '):'<small class="sub">déjà complète</small>'}</td></tr>`}).join('')}</tbody></table></div>
        ${ign.length?`<details style="margin-top:8px"><summary style="cursor:pointer;font-size:14px"><b>Dans le fichier, mais pas dans votre système</b> (ignorées, aucune fiche créée) : ${ign.length}</summary><p class="sub" style="font-size:13px">${ign.map(x=>esc(x.nom)+(x.dossier?` <small>(${esc(x.dossier)})</small>`:'')).join(' · ')}</p></details>`:''}
        ${sansT2.length?`<details style="margin-top:6px"><summary style="cursor:pointer;font-size:14px"><b>Dans votre système, mais absentes du fichier</b> (aucune T2 trouvée) : ${sansT2.length}</summary><p class="sub" style="font-size:13px">${sansT2.map(c=>`<a href="#" data-cli="${c.id}">${esc(c.nom)}</a>`).join(' · ')}</p></details>`:''}
        <div class="row" style="margin-top:8px"><button class="sm" id="t2Csv">Télécharger les deux listes (Excel)</button></div>`;
      $('t2Csv').onclick=async()=>{const X=await chargerXLSX(),wb=X.utils.book_new();
        X.utils.book_append_sheet(wb,X.utils.json_to_sheet(avec.map(x=>({'Entreprise (T2)':x.nom,'Fiche dans le système':x.c.nom,NEQ:x.neq,NE:x.ne,'À compléter':Object.keys(x.u).map(z=>lib[z]).join(', ')||'déjà complète'}))),'Reliées');
        X.utils.book_append_sheet(wb,X.utils.json_to_sheet(ign.map(x=>({'Entreprise (T2)':x.nom,NEQ:x.neq,NE:x.ne,Dossier:x.dossier||''}))),'Pas dans le système');
        X.utils.book_append_sheet(wb,X.utils.json_to_sheet(sansT2.map(c=>({'Fiche':c.nom,NEQ:c.neq||'',NE:c.no_entreprise||'',Statut:c.statut||''}))),'Sans T2');
        X.writeFile(wb,'Appariement_T2_fiches.xlsx')};
      $('t2Go').disabled=!aMaj.length}
    catch(err){$('t2R').innerHTML=`<p class="msg err">Fichier illisible : ${esc(err.message||err)}</p>`}};
  $('t2Go').onclick=async()=>{const sel=[...d.querySelectorAll('[data-t2]:checked')].map(c=>L[+c.dataset.t2]);if(!sel.length){$('t2M').textContent='Cochez au moins une ligne.';return}
    if(!confirm(`Compléter ${sel.length} fiche(s)?`))return;$('t2Go').disabled=true;let n=0;const err=[];
    for(const x of sel){try{const r=await sb.from('cc_clients').update({...x.u,updated_at:instantISO()}).eq('id',x.c.id);if(r.error)throw r.error;n++;$('t2M').textContent=`${n} / ${sel.length}…`}catch(e2){err.push(`${x.nom} : ${e2.message||e2}`)}}
    await load();$('t2R').innerHTML=`<p class="msg ok">${n} fiche(s) complétée(s).</p>${err.length?`<p class="msg err">${err.map(esc).join('<br>')}</p>`:''}`;$('t2M').textContent='';notify(`${n} fiche(s) complétée(s) à partir des T2`,!!err.length);render()}}
document.addEventListener('click',e=>{if(e.target.closest('#t2Imp'))t2Ouvrir()});
/* Importation de l'échéancier du Registraire (Excel du cabinet) : relie chaque ligne à sa fiche par le NEQ (ou le nom),
   complète les champs vides, inscrit la date limite de la mise à jour annuelle, et range chaque mot de passe clicSÉQUR
   directement dans le coffre-fort chiffré (fonction tl-2fa) : les mots de passe ne sont jamais enregistrés ailleurs. */
/* Adresse écrite d'un bloc (« 957 rue des Amarantes Laval (Québec) H7Y2G9 Canada ») → rue, ville, province, code postal,
   pour que chaque morceau aille dans sa case de la fiche. */
function adrDecouper(s0){let s=String(s0||'').replace(/\s+/g,' ').replace(/(^|[\s\d])Canada\.?(?=\s|$)/i,'$1').trim(),cp='',prov='';
  const m=s.match(/([A-Za-z]\d[A-Za-z])\s?(\d[A-Za-z]\d)\s*$/)||s.match(/([A-Za-z]\d[A-Za-z])\s?(\d[A-Za-z]\d)/);if(m){cp=(m[1]+' '+m[2]).toUpperCase();s=(s.slice(0,m.index)+s.slice(m.index+m[0].length)).trim()}
  s=s.replace(/[\s,]*\(?\b(Qu[ée]bec|QC|Qc|PQ)\b\)?[\s,.]*$/i,()=>{prov='QC';return''}).replace(/[\s,]*\(?\b(Ontario|ON)\b\)?[\s,.]*$/,()=>{prov=prov||'ON';return''}).trim().replace(/[,\s]+$/,'');
  s=s.replace(/([a-zà-ÿ])([A-ZÀ-Ý][a-zà-ÿ])/g,'$1, $2');     // « LindosoBlainville » → « Lindoso, Blainville »
  let rue=s,ville='';const i=s.lastIndexOf(',');
  if(i>0){rue=s.slice(0,i).trim();ville=s.slice(i+1).trim()}else if(cp||prov){const w=s.split(' ');if(w.length>2){ville=w.pop();rue=w.join(' ')}}   /* sans virgule ni code postal : on ne devine pas la ville */
  return{adresse:rue.replace(/[,\s]+$/,''),ville,province:prov||(cp?'QC':''),code_postal:cp}}
const adrBloc=c=>!!c.adresse&&!c.ville&&(/[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d/.test(c.adresse)||/,|\(Qu[ée]bec\)/i.test(c.adresse));
const MOIS_FR=['JANVIER','FEVRIER','MARS','AVRIL','MAI','JUIN','JUILLET','AOUT','SEPTEMBRE','OCTOBRE','NOVEMBRE','DECEMBRE'];
function reqLignes(wb){const out=[];
  for(const nom of wb.SheetNames){const n=sansAcc(nom),cat=/^req/.test(n)?'actif':/confirm/.test(n)?'confirmer':/effectu/.test(n)?'client':/fermer/.test(n)?'fermer':/ancien/.test(n)?'ancien':null;if(!cat)continue;
    const ws=wb.Sheets[nom];if(!ws['!ref'])continue;const rg=XLSX.utils.decode_range(ws['!ref']);rg.s.c=0;rg.s.r=0;   // toujours à partir de la colonne A
    const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null,range:rg});
    rows.forEach(r=>{const nm=String(r[1]??'').trim();if(!nm||/^nom de l/i.test(nm))return;let neq=String(r[4]??'').replace(/\D/g,'');if(neq.length!==10)neq='';
      if(!neq&&!r[5]&&!r[2])return;
      const pv=r[8];let ech='',mois='';if(pv instanceof Date){const t=new Date(),d=new Date(t.getFullYear(),pv.getMonth(),pv.getDate());if(d<new Date(t.getFullYear(),t.getMonth(),t.getDate()))d.setFullYear(d.getFullYear()+1);ech=d.toLocaleDateString('fr-CA')}
      else if(pv){const m=sansAcc(String(pv)).toUpperCase().trim();if(MOIS_FR.includes(m))mois=m.charAt(0)+m.slice(1).toLowerCase()}
      const cons=r[3] instanceof Date?r[3].toLocaleDateString('fr-CA'):String(r[3]??'').trim();
      out.push({feuille:nom,cat,etat:/^\d*$/.test(String(r[0]??'').trim())?'':String(r[0]).trim(),nom:String(r[1]).trim().replace(/\s+/g,' '),contact:String(r[2]??'').trim(),cons,neq,mdp:r[5]!=null&&String(r[5]).trim()?String(r[5]).trim():'',adresse:String(r[6]??'').trim().replace(/\s+/g,' '),tel:String(r[7]??'').trim(),ech,mois})})}
  return out}
async function reqOuvrir(){let d=$('reqDlg');if(!d){d=document.createElement('dialog');d.id='reqDlg';d.style.cssText='max-width:1020px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Importer l’échéancier du Registraire (Excel)</h2>
    <p class="sub" style="margin:0 0 10px;font-size:14px">Chaque ligne est reliée à la fiche du client par son NEQ (sinon par son nom). Les champs vides de la fiche sont complétés (NEQ, contact, adresse, téléphone), la date limite de la mise à jour annuelle est inscrite, et le <b>mot de passe clicSÉQUR va directement dans le coffre-fort chiffré</b> : il n’est conservé nulle part ailleurs. Les champs déjà remplis ne sont pas remplacés.</p>
    <label class="f"><b>Fichier (.xlsx)</b><input type="file" id="reqF" accept=".xlsx,.xls"></label><div id="reqR" style="margin-top:12px"></div>
    <label class="opt" style="margin-top:8px"><input type="checkbox" id="reqSep" checked> <span>Marquer ces mises à jour comme <b>non jumelées</b> (produites dans Mon bureau du Registraire, avec la date limite du fichier)</span></label>
    <div class="row" style="margin-top:12px;gap:8px"><button class="pri" id="reqGo" disabled>Importer</button><button id="reqX">Fermer</button><span class="msg" id="reqM"></span></div>`;
  d.showModal();$('reqX').onclick=()=>d.close();let L=[];
  $('reqF').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('reqR').innerHTML='<p class="sub">Lecture…</p>';
    try{const X=await chargerXLSX(),wb=X.read(await f.arrayBuffer(),{type:'array',cellDates:true});L=reqLignes(wb);
      const parNeq=new Map(CLI.filter(c=>c.neq).map(c=>[String(c.neq).replace(/\D/g,''),c])),parNom=new Map(CLI.map(c=>[cleNom(c),c]));
      L.forEach(x=>{x.c=(x.neq&&parNeq.get(x.neq))||parNom.get(cleNom({nom:x.nom}))||null});
      const CAT={actif:'Échéancier (REQ)',confirmer:'À confirmer avec le client',client:'Le client produit lui-même',fermer:'À fermer',ancien:'Anciens clients (faillite, fermé)'};
      const coche=x=>['actif','confirmer','client'].includes(x.cat);
      $('reqR').innerHTML=`<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="pill ok">${L.filter(x=>x.c).length} reliées à une fiche</span><span class="pill">${L.filter(x=>!x.c).length} sans fiche (cochez pour la créer)</span><span class="pill">${L.filter(x=>x.mdp).length} mots de passe pour le coffre</span></div>
        <div style="max-height:400px;overflow:auto;border:1px solid var(--line);border-radius:10px"><table style="font-size:13px"><thead><tr><th><input type="checkbox" id="reqTout"></th><th>Entreprise</th><th>NEQ</th><th>Feuille</th><th>Fiche</th><th>Date limite</th><th>Mot de passe</th></tr></thead><tbody>
        ${L.map((x,i)=>`<tr><td><input type="checkbox" data-req="${i}" ${coche(x)?'checked':''}></td><td>${esc(x.nom)}${x.etat?` <small class="sub">(${esc(x.etat)})</small>`:''}</td><td>${x.neq?esc(x.neq):'<small class="sub">absent</small>'}</td><td><small>${esc(CAT[x.cat])}</small></td><td>${x.c?`<small>${esc(x.c.nom)}</small>`:'<span class="pill">à créer</span>'}</td><td>${x.ech?dl(x.ech):x.mois?esc(x.mois):'—'}</td><td>${x.mdp?'🔒 au coffre':'—'}</td></tr>`).join('')}</tbody></table></div>
        <p class="sub" style="font-size:13px;margin:6px 0 0">Cochées d’office : l’échéancier, « à confirmer » et « le client produit lui-même ». Les feuilles « à fermer » et « anciens clients » sont décochées. La feuille Corporations Canada n’est pas importée. Les mots de passe ne sont pas affichés ici.</p>`;
      $('reqTout').onchange=ev=>d.querySelectorAll('[data-req]').forEach(c=>c.checked=ev.target.checked);$('reqGo').disabled=!L.length}
    catch(err){$('reqR').innerHTML=`<p class="msg err">Fichier illisible : ${esc(err.message||err)}</p>`}};
  $('reqGo').onclick=async()=>{const sel=[...d.querySelectorAll('[data-req]:checked')].map(c=>L[+c.dataset.req]);if(!sel.length){$('reqM').textContent='Cochez au moins une ligne.';return}
    if(!confirm(`Importer ${sel.length} entreprise(s)? ${sel.filter(x=>!x.c).length} fiche(s) seront créées, et ${sel.filter(x=>x.mdp).length} mot(s) de passe iront au coffre.`))return;
    $('reqGo').disabled=true;let n=0,cr=0,mp=0;const err=[];const sep=$('reqSep').checked;
    for(const x of sel){try{let c=x.c||(x.neq&&CLI.find(k=>String(k.neq||'').replace(/\D/g,'')===x.neq))||CLI.find(k=>cleNom(k)===cleNom({nom:x.nom}))||null;
        const reg={...(c?.registre||{})};if(sep&&(x.ech||x.mois))reg.mode='separee';if(x.ech&&!reg.ech)reg.ech=x.ech;if(x.mois&&!reg.mois)reg.mois=x.mois;if(x.cons&&!reg.constituee)reg.constituee=x.cons;if(x.cat==='client')reg.client=true;if(x.cat==='confirmer')reg.a_confirmer=true;
        const A=adrDecouper(x.adresse);if(!c){const row={nom:x.nom,type:'entreprise',statut:'actif',...(/^22/.test(x.neq)?{forme:'Entreprise individuelle'}:/^33/.test(x.neq)?{forme:'Société de personnes'}:/^11/.test(x.neq)?{forme:'Société par actions'}:{}),contact:x.contact||null,neq:x.neq||null,adresse:A.adresse||null,ville:A.ville||null,code_postal:A.code_postal||null,telephone:x.tel||null,province:A.province||'QC',langue:'fr',registre:reg,notes:`Importé de l’échéancier du Registraire (${x.feuille})`};
          const r=await sb.from('cc_clients').insert(row).select().single();if(r.error)throw r.error;c=r.data;CLI.push(c);x.c=c;cr++}
        else{const u={registre:reg,updated_at:instantISO()};if(!c.neq&&x.neq)u.neq=x.neq;if(!c.contact&&x.contact)u.contact=x.contact;if((!c.adresse||adrBloc(c))&&A.adresse){u.adresse=A.adresse;if(!c.ville&&A.ville)u.ville=A.ville;if(!c.code_postal&&A.code_postal)u.code_postal=A.code_postal;if(!c.province&&A.province)u.province=A.province}if(!c.telephone&&x.tel)u.telephone=x.tel;
          const r=await sb.from('cc_clients').update(u).eq('id',c.id);if(r.error)throw r.error}
        if(x.mdp){await window.deuxFacteursAppel(sb,{action:'secret_ecrire',client_id:c.id,valeur:x.mdp});mp++}
        n++;$('reqM').textContent=`${n} / ${sel.length} importées…`}
      catch(e2){err.push(`${x.nom} : ${e2.message||e2}`)}}
    L.forEach(x=>{x.mdp=''});
    await load();$('reqR').innerHTML=`<p class="msg ok">${n} entreprise(s) importée(s) : ${cr} fiche(s) créée(s), ${mp} mot(s) de passe rangé(s) dans le coffre.</p>${err.length?`<p class="msg err">${err.length} erreur(s) :<br>${err.map(esc).join('<br>')}</p>`:''}`;$('reqM').textContent='';notify(`Échéancier importé : ${n} entreprise(s)`,!!err.length);render()}}
document.addEventListener('click',e=>{if(e.target.closest('#reqImp'))reqOuvrir()});
/* Liste de suivi à imprimer : toutes les entreprises actives, avec l'état actuel et des cases à cocher à la main */
document.addEventListener('click',e=>{if(!e.target.closest('#cImp'))return;
  const L=CLI.filter(c=>societe(c)&&!['inactif','prospect'].includes(c.statut||'actif')).sort((a,b)=>(a.nom||'').localeCompare(b.nom||'','fr'));
  const st=c=>{const k=CTR.filter(x=>x.client_id===c.id&&x.statut!=='annulé').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0];
    return{tr:NOT.some(n=>n.client_id===c.id&&/Trousse d’accueil envoyée/.test(n.texte||'')),env:!!sansCtr(c)||!!k&&['envoyé','signé'].includes(k.statut),sig:!!sansCtr(c)||k?.statut==='signé',por:ACC.some(a=>a.client_id===c.id&&a.user_id)}};
  const cb=v=>v?'☑':'☐',e2=t=>String(t??'').replace(/[&<>]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]));
  const rows=L.map((c,i)=>{const x=st(c);return`<tr><td>${i+1}</td><td><b>${e2(c.nom)}</b>${c.neq?`<br><small>NEQ ${e2(c.neq)}</small>`:''}</td><td>${e2(c.contact||'')}<br><small>${e2(c.courriel||'')}${c.telephone?' · '+e2(c.telephone):''}</small></td><td class="c">${!manquants(c).m.length?'☑':'☐'}</td><td class="c">${cb(x.tr)}</td><td class="c">${cb(x.por)}</td><td class="c">${cb(x.env)}</td><td class="c">${cb(x.sig)}</td><td></td></tr>`}).join('');
  const w=window.open('','_blank');if(!w){notify('Autorisez les fenêtres surgissantes pour imprimer la liste',1);return}
  w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Suivi des contrats — entreprises</title><style>
    body{font:12px Arial,sans-serif;margin:18px;color:#111}h1{font-size:18px;margin:0}p{margin:4px 0 12px;color:#444}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:6px 5px;vertical-align:top}th{background:#eee;font-size:11px;text-align:left}
    td.c{text-align:center;font-size:16px;width:58px}td:last-child{width:22%}tr{page-break-inside:avoid}small{color:#444}
    @media print{button{display:none}@page{size:letter landscape;margin:12mm}}</style></head><body>
    <h1>Suivi des contrats de services — clients entreprises (${L.length})</h1>
    <p>Boujrad CPA Inc. · imprimé le ${new Date().toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'})} · ☑ = déjà fait dans la Gestion au moment de l’impression · objectif : contrats signés et débits préautorisés avant le 31 décembre</p>
    <button onclick="print()" style="margin-bottom:10px;padding:6px 12px">Imprimer</button>
    <table><thead><tr><th>#</th><th>Entreprise</th><th>Contact</th><th>Fiche à jour</th><th>Trousse envoyée</th><th>Portail activé</th><th>Contrat envoyé</th><th>Contrat signé</th><th>Notes</th></tr></thead><tbody>${rows||'<tr><td colspan="9">Aucune entreprise active.</td></tr>'}</tbody></table></body></html>`);
  w.document.close()});
