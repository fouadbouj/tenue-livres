/* ---------- demandes de service : questionnaire en ligne (recommandé) ou courriel avec la liste ---------- */
let DTC='',DTM='incorporation',DTE=false,MOV={},DTQ=true,DTV=null,DTF='';
const QL=()=>window.QUEST?.liste||{},enLigne=()=>DTQ&&!!QL()[DTM],LIEN='{LIEN DU QUESTIONNAIRE}';
const SST={'envoyée':['g','Envoyé, pas encore ouvert'],'en cours':['g','En cours de remplissage'],'reçue':['ok','Reçu — à traiter'],'traitée':['','Traité'],'annulée':['','Annulé']};
const svcUrl=s=>`${SITE}/portail.html?service=${s.jeton}`;
const invTexte=(c,code)=>{const lien=`${SITE}/portail.html?invite=${code}`;if(c?.langue==='en')return `Hello,\n\nYour Business space for ${c.nom} is ready on the Boujrad CPA Inc. client portal. You will be able to upload your documents, view your returns and the amounts to pay, and write to us.\n\n1. Open ${lien}\n2. Create your account (or sign in).\n3. Your invitation code: ${code}\n\nBest regards,\nBoujrad CPA Inc.`;return `Bonjour,\n\nVotre espace Entreprise pour ${c.nom} est prêt sur le portail client de Boujrad CPA Inc. Vous pourrez y déposer vos documents, consulter vos déclarations et les montants à payer, et nous écrire.\n\n1. Ouvrez ${lien}\n2. Créez votre compte (ou connectez-vous).\n3. Votre code d’invitation : ${code}\n\nCordialement,\nBoujrad CPA Inc.`};
const svcRappelTexte=(s,ct,lg)=>lg==='en'?`Hello${ct?' '+ct:''},

A quick reminder: your questionnaire “${s.titre}” is not finished yet. You can complete it and upload the requested documents in your client portal:

${svcUrl(s)}

The answers you already entered are saved.

Best regards,

Boujrad CPA Inc.`:`Bonjour${ct?' '+ct:''},

Petit rappel : votre questionnaire « ${s.titre} » n’est pas encore terminé. Vous pouvez le remplir et déposer les pièces demandées dans votre portail client :

${svcUrl(s)}

Vos réponses déjà saisies sont conservées.

Cordialement,

Boujrad CPA Inc.`;
function dtBody(){const m=window.MODELES.liste.find(x=>x.id===DTM),c=CLI.find(x=>x.id===DTC);
  if(enLigne())return{sujet:`${QL()[DTM].nom} — questionnaire à remplir${c?` — ${c.nom}`:''}`,texte:window.QUEST.courriel(DTM,c,LIEN)};
  const o=MOV[DTM];if(o)return{sujet:o.sujet,texte:o.corps.replace('{CONTACT}',c?.contact?' '+c.contact:'')};return{sujet:m.sujet+(c?` — ${c.nom}`:''),texte:window.MODELES.texte(m,c)}}
async function rDt(){if(!window.MODELES){$('tdt').innerHTML='<div class="card"><p class="msg err">Modèles indisponibles.</p></div>';return}
  if(DTV){const s=SVC.find(x=>x.id===DTV);if(s)return rSvc(s);DTV=null}
  const{data}=await sb.from('cc_parametres').select('valeur').eq('cle','modeles').maybeSingle();MOV=data?.valeur||{};
  const c=CLI.find(x=>x.id===DTC),b=dtBody(),q=!!QL()[DTM];DTE=false;
  if(!DTF)DTF=SVC.some(x=>x.statut==='reçue')?'recues':'attente';
  const LS=SVC.filter(x=>DTF==='toutes'||(DTF==='attente'?['envoyée','en cours'].includes(x.statut):DTF==='recues'?x.statut==='reçue':x.statut==='traitée')),nom=x=>CLI.find(k=>k.id===x.client_id)?.nom||x.contact||x.courriel||'—';
  $('tdt').innerHTML=`<div class="card" id="svList"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Questionnaires envoyés</h2><div class="row">${[['recues','Reçus à traiter',SVC.filter(x=>x.statut==='reçue').length],['attente','En attente du client',SVC.filter(x=>['envoyée','en cours'].includes(x.statut)).length],['traites','Traités'],['toutes','Tous']].map(([k,l,n])=>`<button class="sm${DTF===k?' pri':''}" data-svf="${k}">${l}${n?` (${n})`:''}</button>`).join('')}</div></div>
    <div class="scroll"><table style="margin-top:10px"><thead><tr><th>Envoyé le</th><th>Client</th><th>Service</th><th>Statut</th><th></th></tr></thead><tbody>${LS.map(x=>`<tr${x.statut==='reçue'&&!x.vu?' style="background:#e6f5ec"':''}><td style="white-space:nowrap">${dl(x.created_at)}</td><td><strong>${esc(nom(x))}</strong><br><small class="sub">${esc(x.courriel||'')}</small></td><td>${esc(x.titre)}</td>
      <td><span class="pill ${SST[x.statut][0]}">${SST[x.statut][1]}</span>${x.statut==='reçue'&&!x.vu?' <span class="pill r">Nouveau</span>':''}${x.recu_le?`<br><small class="sub">Reçu le ${dl(x.recu_le)}</small>`:x.relance_le?`<br><small class="sub">Relancé le ${dl(x.relance_le)}</small>`:''}</td>
      <td style="white-space:nowrap">${['reçue','traitée'].includes(x.statut)?`<button class="sm pri" data-svv="${x.id}">Voir les réponses</button>`:['envoyée','en cours'].includes(x.statut)?`<button class="sm" data-svr="${x.id}">Relancer</button> <button class="sm" data-svl="${x.id}">Copier le lien</button> <button class="sm danger" data-svx="${x.id}">Annuler</button>`:''}</td></tr>`).join('')||'<tr><td colspan="5" class="sub">Aucun questionnaire.</td></tr>'}</tbody></table></div></div>
    <div class="card"><h2>Nouvelle demande au client</h2><p class="sub" style="font-size:14px">Choisissez le service et le client. Avec le questionnaire en ligne, le client reçoit un lien sécurisé vers son portail : il répond aux questions et dépose les pièces au même endroit, et vous êtes avisé dès qu’il a terminé.</p>
    <div class="grid"><label class="f"><b>Service</b><select id="dtM">${window.MODELES.liste.map(m=>`<option value="${m.id}"${m.id===DTM?' selected':''}>${esc(m.nom)}${QL()[m.id]?'':' (courriel seulement)'}</option>`).join('')}</select></label>
      <label class="f"><b>Client</b><select id="dtC"><option value="">— Pas encore client (courriel libre) —</option>${CLI.filter(x=>(x.statut||'actif')!=='inactif').map(x=>`<option value="${x.id}"${x.id===DTC?' selected':''}>${esc(x.nom)}</option>`).join('')}</select></label>
      <label class="f"><b class="req">Courriel</b><input id="dtE" type="email" value="${esc(c?.courriel||'')}"></label></div>
    ${q?`<div class="row" style="margin-top:10px;gap:4px 22px"><label class="opt"><input type="radio" name="dtq" value="1"${DTQ?' checked':''}> <span><strong>Questionnaire en ligne dans le portail</strong> (recommandé)</span></label><label class="opt"><input type="radio" name="dtq" value="0"${DTQ?'':' checked'}> <span>Courriel avec la liste, à nous retourner</span></label></div>`:''}
    <label class="f" style="margin-top:10px"><b>Objet</b><input id="dtS" value="${esc(b.sujet)}"></label>
    <label class="f" style="margin-top:10px"><b>Message</b><textarea id="dtT" style="min-height:${enLigne()?300:420}px;font-size:14px;line-height:1.5">${esc(b.texte)}</textarea></label>
    ${enLigne()?`<p class="sub" style="font-size:13px;margin:6px 0 0">${esc(LIEN)} sera remplacé à l’envoi par un lien sécurisé propre à cette demande.</p>`:''}
    <div class="row" style="margin-top:10px"><button class="pri" id="dtGo">${enLigne()?'Envoyer le questionnaire':'Envoyer'}</button>${enLigne()?'':`<button id="dtCp">Copier le message</button><button class="sm" id="dtSv">Enregistrer ce texte comme modèle</button>${MOV[DTM]?'<button class="sm" id="dtRs">Revenir au modèle d’origine</button>':''}`}<span class="msg" id="dtMsg"></span></div>
    <p class="sub" style="font-size:13px">Le courriel part de admin@boujradcpa.com avec la signature du cabinet. Pour un client existant, l’envoi est noté dans son journal et une tâche de suivi est créée pour dans 7 jours.</p></div>`;
  if(location.hash==='#services'){history.replaceState(null,'',location.pathname);$('svList')?.scrollIntoView()}}

/* --- réponses reçues --- */
async function rSvc(s){if(!s.vu&&s.statut==='reçue'){s.vu=true;sb.from('cc_services').update({vu:true}).eq('id',s.id).then(()=>badge())}
  const cl=CLI.find(x=>x.id===s.client_id),n=(s.fichiers||[]).length;
  $('tdt').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><button class="sm" data-svb>← Tous les questionnaires</button><div class="row" style="gap:6px">
    ${cl?`<a href="#" data-cli="${cl.id}" class="sm" style="align-self:center">Fiche de ${esc(cl.nom)}</a>`:'<button class="sm pri" data-svcli>Créer la fiche client</button>'}
    ${s.statut==='reçue'?'<button class="sm pri" data-svt>Marquer comme traité</button>':s.statut==='traitée'?'<button class="sm" data-svat>Remettre « à traiter »</button>':''}
    <button class="sm" data-svo>Rouvrir pour le client</button><button class="sm" data-svp>Imprimer ou PDF</button></div></div>
    <h2 style="margin-bottom:4px">${esc(s.titre)}</h2><p class="sub" style="margin-top:0">${esc(cl?.nom||s.contact||'')} ${esc(s.courriel||'')} · reçu le ${dl(s.recu_le)} · ${n} document${n>1?'s':''} · <span class="pill ${SST[s.statut][0]}">${SST[s.statut][1]}</span></p>
    ${!cl?'<div class="info" style="margin-bottom:10px">Futur client : « Créer la fiche client » remplit sa fiche à partir des réponses et lui donne accès à son entreprise dans le portail (avec le même compte).</div>':''}
    <div id="svR">${window.QUEST.resumeHtml(s.service,s.reponses||{},s.fichiers||[],esc)}</div><div class="msg" id="svM"></div></div>`}
function svcPrint(s){const h=$('svR').innerHTML.replace(/<button[^>]*>([^<]*)<\/button>/g,'$1');const w=window.open('','_blank');if(!w)return;
  w.document.write(`<!DOCTYPE html><html lang="fr-CA"><head><meta charset="utf-8"><title>${esc(s.titre)}</title><style>body{font:11pt/1.45 Arial,sans-serif;max-width:760px;margin:30px auto;color:#111}h1{font-size:16pt}h3{margin:18px 0 6px;font-size:12pt;border-bottom:1px solid #999}table{width:100%;border-collapse:collapse}th{text-align:left;font-weight:normal;color:#444;width:38%;vertical-align:top;padding:4px 8px 4px 0}td{padding:4px 0}.pill{color:#b00}</style></head><body><h1>${esc(s.titre)}</h1><p>${esc(CLI.find(x=>x.id===s.client_id)?.nom||s.contact||'')} ${esc(s.courriel||'')} · reçu le ${dl(s.recu_le)}</p>${h}<script>setTimeout(()=>print(),300)<\/script></body></html>`);w.document.close()}
async function svcSet(s,patch,msg){const{error}=await sb.from('cc_services').update({...patch,updated_at:instantISO()}).eq('id',s.id);if(error){notify('Modification impossible : '+error.message,1);return false}Object.assign(s,patch);if(msg)notify(msg);return true}

document.addEventListener('input',e=>{if(e.target.id==='dtT'||e.target.id==='dtS')DTE=true});
document.addEventListener('change',e=>{const t=e.target;if(t.id!=='dtM'&&t.id!=='dtC'&&t.name!=='dtq')return;
  if(DTE&&!confirm('Remplacer le message modifié par le texte du modèle?')){if(t.id==='dtM')t.value=DTM;else if(t.id==='dtC')t.value=DTC;else document.querySelector(`input[name=dtq][value="${DTQ?1:0}"]`).checked=true;return}
  if(t.id==='dtM')DTM=t.value;else if(t.id==='dtC')DTC=t.value;else DTQ=t.value==='1';rDt()});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const S_=id=>SVC.find(x=>x.id===id),cur=()=>S_(DTV);
  if(b.dataset.svgo){DTV=b.dataset.svgo;TAB='dt';render();window.scrollTo(0,0);return}
  if(b.dataset.svf){DTF=b.dataset.svf;rDt();return}
  if(b.dataset.svv){DTV=b.dataset.svv;rDt();window.scrollTo(0,0);return}
  if(b.hasAttribute('data-svb')){DTV=null;rDt();return}
  if(b.dataset.svl){try{await navigator.clipboard.writeText(svcUrl(S_(b.dataset.svl)));notify('Lien copié : collez-le dans un courriel ou un texto')}catch(err){prompt('Lien du questionnaire',svcUrl(S_(b.dataset.svl)))}return}
  if(b.dataset.svx){if(!confirm('Annuler ce questionnaire? Le lien ne fonctionnera plus.'))return;if(await svcSet(S_(b.dataset.svx),{statut:'annulée'},'Questionnaire annulé'))rDt();return}
  if(b.dataset.svr){const s=S_(b.dataset.svr),cl=CLI.find(x=>x.id===s.client_id),ct=cl?.contact||s.contact;b.disabled=true;
    const lgq=CLI.find(x=>x.id===s.client_id)?.langue;try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to:s.courriel,subject:lgq==='en'?`Reminder: ${s.titre} — questionnaire to complete`:`Rappel : ${s.titre} — questionnaire à remplir`,text:svcRappelTexte(s,ct,lgq)});await svcSet(s,{relance_le:instantISO()},`Rappel envoyé à ${s.courriel}`);rDt()}catch(err){notify('Envoi impossible : '+err.message,1);b.disabled=false}return}
  if(b.hasAttribute('data-svt')){if(await svcSet(cur(),{statut:'traitée',traite_le:instantISO()},'Questionnaire marqué comme traité'))rSvc(cur());return}
  if(b.hasAttribute('data-svat')){if(await svcSet(cur(),{statut:'reçue',traite_le:null},'Remis à traiter'))rSvc(cur());return}
  if(b.hasAttribute('data-svo')){if(!confirm('Rouvrir le questionnaire pour que le client le complète ou le corrige? Il pourra le renvoyer avec le même lien.'))return;if(await svcSet(cur(),{statut:'en cours'},'Questionnaire rouvert pour le client')){DTV=null;rDt()}return}
  if(b.hasAttribute('data-svp')){svcPrint(cur());return}
  if(b.hasAttribute('data-svcli')){const s=cur(),d=window.QUEST.fiche(s.service,s.reponses||{}),auj=jourISO();
    if(!confirm(`Créer la fiche client « ${d.nom} » à partir des réponses?`))return;b.disabled=true;
    const{data:c,error}=await sb.from('cc_clients').insert({...d,courriel:d.courriel||s.courriel,statut:'actif',actif:false,tps_tvq:false,depuis:auj,ouverture:auj}).select().single();
    if(error){notify('Création impossible : '+error.message,1);b.disabled=false;return}
    await sb.from('cc_services').update({client_id:c.id}).eq('id',s.id);s.client_id=c.id;
    if(s.user_id)await sb.from('cc_acces').insert({client_id:c.id,courriel:s.courriel,user_id:s.user_id,joint_le:instantISO()});
    await sb.from('cc_notes').insert({client_id:c.id,type:'note',texte:`Fiche créée à partir du questionnaire « ${s.titre} » reçu le ${dl(s.recu_le)}.`,auteur:who()});
    notify(`Fiche « ${c.nom} » créée${s.user_id?' et accès au portail donné':''}. Complétez-la au besoin.`);await load();return}
  if(b.id==='dtGo'){const to=$('dtE').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)){$('dtMsg').textContent='Entrez une adresse courriel valide.';$('dtMsg').className='msg err';return}
    b.disabled=true;const m=window.MODELES.liste.find(x=>x.id===DTM),cl=CLI.find(x=>x.id===DTC),q=enLigne()?QL()[DTM]:null;let txt=$('dtT').value,svc=null;
    try{if(q){const r=await sb.from('cc_services').insert({client_id:DTC||null,service:DTM,titre:q.nom,courriel:to,contact:cl?.contact||null}).select().single();if(r.error)throw r.error;svc=r.data;
        txt=txt.includes(LIEN)?txt.split(LIEN).join(svcUrl(svc)):txt+'\n\n'+svcUrl(svc)}
      try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:$('dtS').value,text:txt})}catch(err){if(svc)await sb.from('cc_services').delete().eq('id',svc.id);throw err}
      if(DTC){await sb.from('cc_notes').insert({client_id:DTC,type:'courriel',texte:`${q?'Questionnaire en ligne envoyé':'Demande type envoyée'} : ${m.nom} (à ${to})`,auteur:who()});
        await sb.from('cc_taches').insert({client_id:DTC,titre:`Suivi : ${m.nom} — renseignements attendus`,echeance:new Date(Date.now()+7*864e5).toLocaleDateString('fr-CA'),priorite:'normale'})}
      notify(q?`Questionnaire « ${q.nom} » envoyé à ${to}`:`Demande « ${m.nom} » envoyée à ${to}`);DTE=false;if(q)DTF='attente';await load()}catch(err){$('dtMsg').textContent='Envoi impossible : '+err.message;$('dtMsg').className='msg err';notify('Envoi impossible',1)}b.disabled=false;return}
  if(b.id==='dtCp'){try{await navigator.clipboard.writeText($('dtT').value);notify('Message copié')}catch(err){$('dtT').select()}return}
  if(b.id==='dtSv'){const corps=$('dtT').value.replace(/^Bonjour[^,\n]*,/,'Bonjour{CONTACT},');MOV[DTM]={sujet:$('dtS').value.replace(/ — [^—]+$/,''),corps};
    const{error}=await sb.from('cc_parametres').upsert({cle:'modeles',valeur:MOV,updated_at:instantISO()});if(!error){notify('Modèle enregistré pour les prochaines demandes');DTE=false;rDt()}return}
  if(b.id==='dtRs'){if(!confirm('Revenir au texte d’origine de ce modèle?'))return;delete MOV[DTM];await sb.from('cc_parametres').upsert({cle:'modeles',valeur:MOV,updated_at:instantISO()});notify('Modèle d’origine rétabli');DTE=false;rDt();return}
  if(b.dataset.env){b.closest('details')?.removeAttribute('open');FT=b.dataset.env==='trousse'?'trousse':'portail';rCli();if(b.dataset.env==='publier')setTimeout(()=>{const t=$('pT');if(t){t.scrollIntoView({behavior:'smooth',block:'center'});t.focus()}},150);return}
  if(b.id==='cRep'){b.closest('details')?.removeAttribute('open');repDlg(EDIT);return}
  if(b.id==='cDt'){DTC=EDIT.id;DTE=false;DTV=null;TAB='dt';render();window.scrollTo(0,0);return}});

/* Relances : la Gestion demande la tournée une fois par jour (le premier membre qui l'ouvre); la fonction cc-rappels fait les envois */
async function relancesDuJour(){const auj=jourISO();try{const{data}=await sb.from('cc_parametres').select('valeur').eq('cle','relances_jour').maybeSingle();if(data?.valeur?.date===auj)return;
  await sb.from('cc_parametres').upsert({cle:'relances_jour',valeur:{date:auj,par:who()},updated_at:instantISO()});const r=await fn('cc-rappels',{relances:true});
  const n=(r?.factures||0)+(r?.mr69||0)+(r?.arc||0);if(n){notify(`Relances du jour envoyées : ${[r.factures?r.factures+' facture(s)':'',r.mr69?r.mr69+' MR-69':'',r.arc?r.arc+' ARC':''].filter(Boolean).join(', ')}`);await load()}}catch(e){console.warn('relances',e)}}
async function relancerFacture(f){const c=CLI.find(x=>x.id===f.client_id)||{},pay=payInfo(f),n=f.relances||0;
  const ok=await dlgCourriel(c,n>=2?'relance_facture_finale':'relance_facture',{numero:f.numero,montant:fmt(f.total),lien:pay.lien||'',echeance:f.echeance?dl(f.echeance):''},{titre:`Relancer la facture ${f.numero}`,sous:fmt(f.total)});
  if(ok){await sb.from('cc_factures').update({relances:n+1,derniere_relance:instantISO()}).eq('id',f.id);await load()}}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-frel]');if(!b)return;const f=FAC.find(x=>x.id===b.dataset.frel);if(f)relancerFacture(f)});
