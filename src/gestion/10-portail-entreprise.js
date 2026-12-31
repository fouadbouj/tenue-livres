/* ---------- portail entreprise : accès, documents publiés, messages ---------- */
function portalPanel(c){{const sv=PUB.filter(p=>p.client_id===c.id&&p.signe_le&&!p.signe_vu);if(sv.length)sb.from('cc_publications').update({signe_vu:true}).in('id',sv.map(p=>p.id)).then(()=>{sv.forEach(p=>p.signe_vu=true);badge()})}const A=ACC.filter(a=>a.client_id===c.id),P=PUB.filter(p=>p.client_id===c.id),Ms=MSG.filter(m=>m.client_id===c.id),D=DEM.filter(d=>d.client_id===c.id&&(d.fichiers||[]).length);
  const unread=Ms.filter(m=>m.auteur==='client'&&!m.lu);if(unread.length)sb.from('cc_messages').update({lu:true}).in('id',unread.map(m=>m.id)).then(()=>unread.forEach(m=>m.lu=true));
  return `<div class="card"><h2>Accès au portail client</h2><p class="sub" style="font-size:14px">Remettez un code à chaque personne de l’entreprise qui doit accéder à l’espace Entreprise du portail. Le code ne sert qu’une fois.</p>
    <table><thead><tr><th>Courriel</th><th>Code</th><th>Statut</th><th></th></tr></thead><tbody>${A.map(a=>`<tr><td>${esc(a.courriel||'—')}</td><td style="font-family:monospace">${esc(a.code)}</td><td>${a.user_id?`<span class="pill ok">Lié le ${dl(a.joint_le)}</span><small class="sub" id="accU-${a.id}" style="display:block;margin-top:4px"></small>`:'<span class="pill g">En attente</span>'}</td><td><div class="row" style="gap:6px">${a.user_id?'':`<button class="sm pri" data-invm="${a.id}">Envoyer l’invitation par courriel</button><button class="sm" data-inv="${a.id}">Copier l’invitation</button>`}<button class="sm danger" data-accdel="${a.id}">Retirer</button></div></td></tr>`).join('')||'<tr><td colspan="4" class="sub">Aucun accès.</td></tr>'}</tbody></table>
    <div class="row" style="margin-top:10px;align-items:flex-end"><label class="f" style="width:300px"><b>Courriel de la personne</b><input id="aCo" type="email" value="${esc(c.courriel||'')}"></label><button id="aNew">Créer un code d’accès</button><button id="aLie" title="Le client a déjà un compte du portail : le relier directement à ce dossier, sans code">Relier son compte existant</button></div><div class="msg" id="aMsg"></div><p class="sub" style="font-size:13px;margin:6px 0 0">Le client a déjà un compte du portail? Entrez l’adresse avec laquelle il se connecte et cliquez « Relier son compte existant » : le dossier apparaît dans son portail, sans code ni courriel.</p></div>
  <div class="card"><h2>Publier un document pour le client</h2><p class="sub" style="font-size:14px">Ex. la déclaration de TPS/TVQ produite, avec le montant à payer, la date limite et le code de paiement. Le client la voit dans son portail.</p>
    <div class="grid"><label class="f"><b>Type</b><select id="pTy">${TYPES.map(o=>`<option>${o}</option>`).join('')}</select></label>
      <label class="f"><b>Période</b><select id="pPs">${perOpts(c)}</select></label>
      <label class="f"><b class="req">Titre</b><input id="pT"></label><label class="f"><b>Payable à</b><select id="pOr">${['Revenu Québec','ARC','Aucun paiement'].map(o=>`<option>${o}</option>`).join('')}</select></label>
      <label class="f"><b>Montant à payer ($)</b><input id="pMo" inputmode="decimal"></label><label class="f"><b>Date limite</b><input id="pEc" type="date"></label>
      <label class="f"><b id="pCoL">Code de paiement (20 caractères)</b><input id="pCo" autocomplete="off"></label>
      <label class="f" id="pRbL" hidden><b>Rémunération brute de la période ($)</b><input id="pRb" inputmode="decimal" placeholder="ex. 12 500,00"></label>
      <label class="f" id="pNeL" hidden><b>Nombre d’employés (dernière paie de la période)</b><input id="pNe" inputmode="numeric" placeholder="ex. 4"></label></div>
    <p class="sub" id="pAide" style="font-size:13px;margin:6px 0 0"></p>
    <label class="f" style="margin-top:10px"><b>Comment payer (envoyé au client, modifiable)</b><textarea id="pIn" style="min-height:150px"></textarea></label>
    <label class="f" style="margin-top:10px"><b>Fichier(s)</b><input type="file" id="pF" multiple></label>
    <label class="opt" style="margin-top:10px"><input type="checkbox" id="pSig"> <span><strong>Demander la signature du client</strong> : il lit le document et le signe électroniquement dans son portail; le PDF signé vous revient ici et vous êtes avisé (ex. procuration MR-69 sortie de Mon dossier pour les représentants professionnels).</span></label>
    <label class="opt" style="margin-top:6px"><input type="checkbox" id="pAv" checked> <span>Aviser le client par courriel (sans le montant ni le code : il les voit dans son portail)</span></label><div class="row" style="margin-top:10px"><button class="pri" id="pGo">Publier</button><span class="msg" id="pMsg"></span></div>
    <h3>Publiés</h3><table><thead><tr><th>Document</th><th>Montant</th><th>Date limite</th><th>Client</th><th></th></tr></thead><tbody>${P.map(p=>`<tr><td><strong>${esc(p.titre)}</strong><br><small class="sub">${esc(p.type)} · ${dl(p.created_at)}</small>${(p.fichiers||[]).map(f=>`<br><a href="#" data-file="${esc(f.path)}">${esc(f.nom)}</a>`).join('')}</td><td>${p.montant!=null?Number(p.montant).toLocaleString('fr-CA',{style:'currency',currency:'CAD'}):'—'}</td><td>${dl(p.echeance)}</td>
      <td>${p.signature_requise?(p.signe_le?`<span class="pill ok">✓ Signé le ${dl(p.signe_le)}</span><br><small>par ${esc(p.signe_nom||'')}${p.signe_titre?', '+esc(p.signe_titre):''}</small>${p.signe_fichier?.path?`<br><a href="#" data-file="${esc(p.signe_fichier.path)}"><strong>📄 PDF signé</strong></a>`:''}`:`<span class="pill g">✍ En attente de signature</span>`)+'<br>':''}${p.paye_le?`<span class="pill ok">Payé (${dl(p.paye_le)})</span>`:p.vu_le?`<span class="pill">Vu ${dl(p.vu_le)}</span>`:'<span class="pill g">Pas encore vu</span>'}<br><small class="sub">${p.avise_le?'Avisé par courriel le '+dl(p.avise_le):'Pas avisé par courriel'}${p.rappel_le?' · rappel le '+dl(p.rappel_le):''}</small></td><td><div class="row" style="gap:6px"><button class="sm" data-pubmod="${p.id}">Modifier</button><button class="sm" data-avis="${p.id}">${p.avise_le?'Renvoyer l’avis':'Aviser'}</button><button class="sm danger" data-pubdel="${p.id}">Retirer</button></div></td></tr>`).join('')||'<tr><td colspan="5" class="sub">Rien de publié.</td></tr>'}</tbody></table></div>
  ${(()=>{const V=CONS.filter(x=>x.client_id===c.id).sort((a,b)=>String(b.le).localeCompare(String(a.le)));return`<div class="card"><h2>Preuves de réception</h2><p class="sub" style="margin:0 0 8px;font-size:14px">Chaque ouverture par le client d’un contrat, d’une facture ou d’un document envoyé par le cabinet : date, heure, personne et moyen.</p>${V.length?`<div class="scroll" style="max-height:300px;overflow:auto"><table><thead><tr><th>Date et heure</th><th>Consulté</th><th>Par</th><th>Moyen</th></tr></thead><tbody>${V.slice(0,300).map(v=>`<tr><td style="white-space:nowrap">${esc(consHeure(v))}</td><td>${esc(v.titre||v.objet)}</td><td>${esc(v.courriel||'—')}</td><td>${v.via==='lien'?'Lien du courriel':'Portail'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="sub">Aucune consultation notée pour l’instant.</p>'}</div>`})()}
  <div class="card"><h2>Messages et documents reçus</h2><div style="display:grid;gap:10px;max-height:420px;overflow:auto">${Ms.map(m=>`<div style="justify-self:${m.auteur==='cabinet'?'end':'start'};max-width:80%;background:${m.auteur==='cabinet'?'var(--soft)':'#fbf4e4'};border-radius:12px;padding:10px 14px"><small class="sub">${m.auteur==='cabinet'?'Cabinet':'Client'} · ${dl(m.created_at)}</small><div style="white-space:pre-wrap">${esc(m.texte)}</div>${(m.fichiers||[]).length>1?`<button class="sm pri" data-msgzip="${m.id}" style="margin:6px 0">⬇ Tout télécharger (${m.fichiers.length}, .zip)</button><br>`:''}${(m.fichiers||[]).map(f=>`<a href="#" data-file="${esc(f.path)}">${esc(f.nom)}</a>`).join('<br>')}</div>`).join('')||'<p class="sub">Aucun message.</p>'}</div>
    <label class="f" style="margin-top:12px"><b>Répondre au client</b><textarea id="rTx" style="min-height:70px"></textarea></label><div class="row" style="margin-top:8px"><button class="pri" id="rGo">Envoyer</button></div>
    ${D.length?`<h3>Documents TPS/TVQ déposés</h3><ul>${D.map(d=>`<li>${dl(d.debut)} au ${dl(d.fin)} : ${(d.fichiers||[]).map(f=>`<a href="#" data-file="${esc(f.path)}">${esc(f.nom)}</a>`).join(', ')}</li>`).join('')}</ul>`:''}</div>`}

/* ---------- publication : périodes, instructions de paiement ---------- */
const TYPES=['Procuration Revenu Québec (MR-69)','Document à signer','Déclaration TPS/TVQ','Remise de DAS (Québec)','Remise de DAS (fédéral)','Solde d’impôt de la société (Québec)','Solde d’impôt de la société (fédéral)','Acomptes provisionnels','Avis de cotisation','États financiers','Lettre ou avis','Autre'];
const dLong=x=>new Date(x+'T12:00').toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'});
function perList(c){const L=periodes(c).reverse().slice(0,8);DEM.filter(d=>d.client_id===c.id).forEach(d=>{if(!L.some(p=>p.fin===d.fin))L.push(d)});return L.sort((a,b)=>b.fin.localeCompare(a.fin))}
const perLbl=p=>`${dLong(p.debut)} au ${dLong(p.fin)}`;
function perOpts(c){return perList(c).map((p,i)=>`<option value="${p.fin}"${i===0?' selected':''}>${perLbl(p)}</option>`).join('')+'<option value="">Aucune période</option>'}
function perOf(c,fin){const p=perList(c).find(x=>x.fin===fin);return p?{fin:p.fin,lbl:perLbl(p),echeance:p.echeance,debut:p.debut}:null}
/* Numéro de compte ARC (15 caractères) tiré du numéro d'entreprise au dossier : RP pour les DAS, RT pour la TPS, RC pour l'impôt des sociétés */
function compteARC(c,type){const ne=String(c?.no_entreprise||'').replace(/\D/g,'').slice(0,9);if(ne.length!==9)return'';return ne+(/DAS/.test(type)?'RP0001':/TPS/.test(type)?'RT0001':'RC0001')}
const compteLisible=x=>x?x.slice(0,9)+' '+x.slice(9,11)+' '+x.slice(11):'';
function instr(org,type,compte,x={}){
  if(org==='Revenu Québec'){const das=/DAS/.test(type),tps=/TPS/.test(type),acompte=/Acomptes/.test(type);
    const quoi=das?'retenues à la source et cotisations de l’employeur':tps?'TPS et TVQ':acompte?'acomptes provisionnels de la société':'solde d’impôt de la société';
    const sans=das?{dj:'« Retenues à la source et cotisations de l’employeur » (formulaire TPZ-1015.R.14.1, .2, .3 ou .4 selon votre fréquence de paiement)',gb:'« Quebec Payroll Source Deductions » (mensuel ou trimestriel, selon votre fréquence)',no:'votre numéro d’identification de 10 chiffres suivi de RS0001',per:'la période (année et mois des salaires)'}
      :tps?{dj:'« TPS/TVH et TVQ » (déclaration ou paiement)',gb:'« Quebec Combined GST + QST Remittance »',no:'votre numéro d’identification de 10 chiffres suivi de TQ0001',per:'la période de déclaration'}
      :{dj:`« Impôt sur le revenu, taxe sur le capital ou cotisation payés par une société » (${acompte?'acompte provisionnel':'solde'})`,gb:'« Quebec Corporate Remittance Income Tax »',no:'votre numéro d’identification de 10 chiffres suivi de IC0001',per:acompte?'la date de fin de l’exercice en cours':'la date de fin de l’exercice visé'};
    return `Comment payer à Revenu Québec (${quoi}) dans les services bancaires en ligne de l’entreprise.
Le montant et le code de paiement de 20 caractères sont indiqués dans votre portail et sur le document joint.${x.per?'\nPériode : '+x.per:''}
${tps?'La TPS et la TVQ se paient ensemble, en un seul paiement à Revenu Québec (pas à l’ARC).\n':''}
AVEC LE CODE DE PAIEMENT (la façon la plus simple, dans toutes les banques)
Le code identifie à lui seul l’entreprise, le type de paiement et la période : il n’y a rien d’autre à choisir.

DESJARDINS (AccèsD Affaires)
   • Payer › Factures › Ajouter une facture › cherchez « Revenu Québec – Code de paiement ». Si elle n’y est pas : Payer › Remises gouvernementales – Desjardins.

BANQUE NATIONALE (services bancaires en ligne pour entreprises)
   • Paiements › Ajouter un fournisseur › cherchez « Revenu Québec – Code de paiement » (ou menu Transferts de fonds › Remises gouvernementales).

RBC, TD, BMO, BANQUE SCOTIA, CIBC
   • Dans le service de paiement des taxes (le même que pour l’ARC) : Ajouter un type de paiement › catégorie Provincial › Québec › le type « Payment Code » ou « Revenu Québec – Code de paiement ».
   • Ou, plus simplement : Payer des factures › Ajouter un fournisseur (bénéficiaire) › « Revenu Québec – Code de paiement ».

Ensuite, partout :
   • Comme numéro de compte, inscrivez le code de paiement (20 caractères, sans espaces).
   • Inscrivez le montant exact, la date du paiement et le compte à débiter, puis confirmez.
   • Notez le numéro de confirmation : c’est votre preuve de paiement.
   • Le code ne sert qu’une fois. La prochaine fois, modifiez le numéro de compte de ce fournisseur avec le nouveau code (ou ajoutez-le de nouveau) : un ancien code envoie le paiement au mauvais endroit.

SI VOUS N’AVEZ PAS DE CODE DE PAIEMENT
   • Desjardins : Payer › Remises gouvernementales – Desjardins › formulaire ${sans.dj} › Saisir.
   • Grandes banques, service de paiement des taxes : type ${sans.gb}.
   • Inscrivez ${sans.no}, ${sans.per}, le montant, puis la date et le compte, et confirmez.
   • En cas de doute, écrivez-nous plutôt que de deviner : un paiement mal imputé est long à faire corriger.

Payez quelques jours ouvrables avant la date limite : Revenu Québec considère le paiement reçu à la date où votre institution le lui transmet. Un retard entraîne des intérêts et des pénalités.`}
  if(org==='ARC'){const das=/DAS/.test(type),f=das?'« Retenues sur la paye fédérales – Régulier ou trimestriel – EMPTX (PD7A) » (ou « Seuil 1 » / « Seuil 2 » si c’est votre cas)':/Acomptes/.test(type)?'« Fédéral – Paiements de l’impôt des sociétés – TXINS »':/TPS/.test(type)?'« Fédéral – Déclaration de la TPS/TVH – GST34 »':'« Fédéral – Solde de l’impôt sur le revenu des sociétés dû – TXBAL »';
    const no=compte?`${compteLisible(compte)} (sans espaces : ${compte})`:'votre numéro d’entreprise de 15 caractères, indiqué dans le portail';
    const info=das?[x.per?`Période de paie : ${x.per}`:'',x.rb?`Rémunération brute de la période : ${x.rb} $`:'',x.ne?`Nombre d’employés (dernière paie de la période) : ${x.ne}`:''].filter(Boolean):[];
    return `Comment payer à l’Agence du revenu du Canada (ARC) dans les services bancaires en ligne de l’entreprise.
Numéro de compte à inscrire : ${no}
Montant à payer : indiqué dans votre portail.${info.length?'\n'+info.join('\n'):''}

DESJARDINS (AccèsD Affaires)
1. Menu Payer › Remises gouvernementales – Desjardins.
2. Section Gouvernement du Canada : choisissez le formulaire ${das?'« Versement de retenues à la source courantes (PD7A) »':/Acomptes/.test(type)?'« Impôt des sociétés – acompte provisionnel » (bordereau RC160)':/TPS/.test(type)?'« TPS/TVH – paiement » (ou « Déclaration de TPS/TVH » si vous produisez la déclaration en même temps)':'« Impôt des sociétés – solde dû » (bordereau RC177)'}, puis Saisir.
3. Inscrivez le numéro de compte, la période et le montant, puis validez.
4. Choisissez la date du paiement et le compte à débiter, puis validez.
5. Notez le numéro de confirmation : c’est votre preuve de paiement.

BANQUE NATIONALE (services bancaires en ligne pour entreprises)
1. Menu de gauche › Transferts de fonds › Remises gouvernementales.
2. Choisissez le formulaire fédéral ${das?'« Retenues à la source fédérales (PD7A) »':/Acomptes/.test(type)?'« Impôt des sociétés – acomptes provisionnels »':/TPS/.test(type)?'« TPS/TVH – paiement »':'« Impôt des sociétés – solde dû »'}.
3. Remplissez les champs (numéro de compte, période, montant), choisissez la date et le compte, puis confirmez.
4. Notez le numéro de confirmation.
(La première fois, la banque doit avoir votre numéro d’entreprise fédéral : demandez-le-lui par la section Nous joindre.)

${(()=>{/* nom exact du type de paiement dans le service de taxes des grandes banques (souvent affiché en anglais) */
  const solde=!das&&!/Acomptes/.test(type)&&!/TPS/.test(type),acompte=/Acomptes/.test(type),tps=/TPS/.test(type);
  const T=das?{rbc:'Federal Payroll Deductions – Regular/Quarterly (PD7A)',td:'0013 – Federal Payroll Deductions – Regular/Quarterly',bmo:'Federal Payroll Deductions – Monthly',sco:'Payroll Source Deductions – Regular/Quarterly',cibc:'Federal – Payroll Deductions – Regular/Quarterly'}
    :acompte?{rbc:'Federal – Corporation Tax Payments – TXINS',td:'0020 – Federal – Corporation Tax Payments',bmo:'Federal – Corporation Tax Payments',sco:'Corporate Tax Payments',cibc:'Federal – Corporation Tax Payments'}
    :tps?{rbc:'Federal – GST/HST Payment – GST-P',td:'Federal – GST/HST Payment',bmo:'Federal – GST/HST Payment',sco:'GST/HST Remittance',cibc:'Federal – GST/HST Payment Only'}
    :{rbc:'Federal – Corporation Income Tax Balance Due – TXBAL',td:'Federal – Corporation Income Tax Balance Due » ou, s’il n’existe pas, « 0020 – Federal – Corporation Tax Payments',bmo:'Federal – Corporation Income Tax Balance Due » ou, s’il n’existe pas, « Federal – Corporation Tax Payments',sco:'Corporation Income Tax Balance Due',cibc:'Federal – Corporation Income Tax Balance Due'};
  const per=das?'la période de paie (le mois des salaires)':solde?'la date de fin de l’exercice visé par le paiement':acompte?'la date de fin de l’exercice en cours':'la période de déclaration';
  const fin=`   • Inscrivez ${per}, le montant exact et la date du paiement, choisissez le compte à débiter, puis Soumettre.
   • Notez le numéro de confirmation : c’est votre preuve de paiement.`;
  const ajout=(nom)=>`   • Première fois seulement : inscrivez l’entreprise au service (bouton d’inscription, acceptation des conditions).
   • « Ajouter un type de paiement » (ou « Ajouter un bénéficiaire ») › catégorie Fédéral › choisissez « ${nom} » › Suivant.
   • Inscrivez le numéro de compte ci-dessus (15 caractères, sans espaces), puis Enregistrer. Ce type de paiement reste dans votre liste pour les fois suivantes.
   • Sélectionnez-le › Payer (ou Produire et payer).`;
  return`LES GRANDES BANQUES (service de paiement des taxes; les noms des types de paiement sont souvent en anglais)

RBC (Banque en direct pour entreprises)
   • Payer des factures et transférer des fonds › Télédéclaration des revenus (Online Tax Filing).
${ajout(T.rbc)}
${fin}

TD (BanqueNet pour entreprises)
   • Paiement de factures › Service de paiement et de déclaration de taxes.
${ajout(T.td)}
${fin}

BMO (Services bancaires en ligne pour entreprises)
   • Paiements et recettes › Paiement de taxes et de factures (Tax Filing).
${ajout(T.bmo)}
${fin}

BANQUE SCOTIA (Banque Scotia en direct pour entreprises)
   • Paiements › Payer et produire les taxes d’entreprise (Business Tax Payment).
${ajout(T.sco)}
${fin}

CIBC (Services bancaires CIBC en direct pour entreprises)
   • Paiements › Service de paiement et de déclaration au gouvernement (Government Payment and Filing).
${ajout(T.cibc)}
${fin}
${solde?`
Important pour un solde d’impôt : ne choisissez pas « Acomptes » (TXINS) si « Balance Due » (TXBAL) existe; sinon l’ARC applique le paiement comme acompte de l’année suivante. Si votre banque n’offre que « Corporation Tax Payments », indiquez la date de fin de l’exercice visé, ou écrivez-nous : nous ferons préciser l’imputation par l’ARC.
`:''}
`})()}AUTRES BANQUES ET CAISSES
1. Paiement de factures › Ajouter un fournisseur (ou « bénéficiaire »).
2. Cherchez ${f}. Le nom peut varier légèrement.
3. Comme numéro de compte, inscrivez le numéro ci-dessus, puis le montant exact, et confirmez.
Si vous ne trouvez pas, appelez le soutien aux entreprises de votre banque ou écrivez-nous.
${das&&!(x.rb&&x.ne)?'\nSi votre banque demande la rémunération brute ou le nombre d’employés de la période et qu’ils ne sont pas indiqués ci-dessus, écrivez-nous : nous vous les donnerons.\n':''}
Payez quelques jours ouvrables avant la date limite : le paiement peut prendre quelques jours à paraître à l’ARC.`}
  return ''}
function syncPub(c,force){const ty=$('pTy').value,per=perOf(c,$('pPs').value);
  if(force==='type'){$('pOr').value=/fédéral/.test(ty)?'ARC':/États|Lettre|Avis de cotisation|Autre|Procuration|Document à signer/.test(ty)?'Aucun paiement':'Revenu Québec'}
  const org=$('pOr').value;$('pCoL').textContent=org==='ARC'?'Numéro de compte ARC (15 caractères)':org==='Revenu Québec'?'Code de paiement (20 caractères)':'Code ou référence';
  $('pMo').disabled=$('pCo').disabled=org==='Aucun paiement';
  const short=/TPS/.test(ty)?'Déclaration de TPS/TVQ':ty;if(!$('pT').dataset.touched)$('pT').value=per?`${short} — ${per.lbl}`:short;
  if(ty==='Déclaration TPS/TVQ'&&per&&!$('pEc').dataset.touched)$('pEc').value=per.echeance;
  if(org==='ARC'&&!$('pCo').dataset.touched){const k=compteARC(c,ty);if(k)$('pCo').value=k}
  if(org!=='ARC'&&!$('pCo').dataset.touched&&/^\d{9}R[PTC]\d{4}$/.test($('pCo').value))$('pCo').value='';
  const dasF=org==='ARC'&&/DAS/.test(ty);$('pRbL').hidden=$('pNeL').hidden=!dasF;
  $('pAide').textContent=org==='Revenu Québec'?'Revenu Québec : joignez la déclaration produite. Le montant et le code de paiement sont facultatifs ici (le client les trouve sur la déclaration), mais le montant permet de suivre le paiement dans Taxes à payer.':dasF?'ARC : le numéro de compte vient du numéro d’entreprise de la fiche. Inscrivez le montant, la rémunération brute et le nombre d’employés : le client en a besoin dans sa banque.':'';
  const rb=$('pRb').value.trim(),ne=$('pNe').value.trim();
  if(!$('pIn').dataset.touched)$('pIn').value=instr(org,ty,org==='ARC'?($('pCo').value||'').replace(/\s/g,'').toUpperCase():'',{rb,ne,per:per?.lbl||''})}
document.addEventListener('input',e=>{if(['pRb','pNe'].includes(e.target.id)&&EDIT?.id)syncPub(EDIT)});
/* Déclaration jointe (PDF) : l'IA lit le montant à payer, le code de paiement et la date limite, et remplit les champs vides.
   Rien n'est publié tant que vous n'avez pas vérifié et cliqué « Publier ». */
/* Le vrai compte relié à chaque accès (adresse de connexion), pour repérer un compte d'essai relié par erreur */
async function comptesAcces(c){try{const{data,error}=await sb.rpc('cc_acces_comptes',{p_client:c.id});if(error)return;
  (data||[]).forEach(x=>{const el=$('accU-'+x.acces_id);if(!el)return;const a=ACC.find(y=>y.id===x.acces_id),diff=a?.courriel&&x.email&&a.courriel.toLowerCase()!==x.email.toLowerCase();
    el.innerHTML=`Compte : <b>${esc(x.email||'?')}</b>${x.nom?` (${esc(x.nom)})`:''}${x.derniere_connexion?` · dernière connexion ${dl(x.derniere_connexion)}`:''}${diff?' <span class="pill r" title="Le code a été utilisé par un autre compte que l’adresse invitée">⚠ autre adresse que l’invitation</span>':''}`})}catch(_){}}
async function extraireDecl(data,org){
  const d=await fn(cfg.FONCTION_IA||'ai',{tier:'default',documents:[{media_type:'application/pdf',data}],prompt:`Ce PDF est une déclaration ou un bordereau produit pour un client (${org}). Trouve-y seulement ce qui est écrit, sans rien inventer :
- montant : le montant total à payer (nombre, point décimal, sans $), ou null s'il n'y a rien à payer ou si tu ne le trouves pas;
- code : le code de paiement de Revenu Québec (20 caractères, lettres et chiffres, sans espaces) ou, pour l'ARC, le numéro de compte de 15 caractères (ex. 123456789RP0001); null si absent;
- echeance : la date limite de paiement (AAAA-MM-JJ) ou null;
- periode : la période visée, en mots (ex. « novembre 2026 ») ou null.
Réponds uniquement par un objet JSON : {"montant":…,"code":…,"echeance":…,"periode":…}`});
    const t=String(d?.text||''),i=t.indexOf('{'),j=t.lastIndexOf('}');const o=JSON.parse(t.slice(i,j+1));
  return o}
async function lireDeclaration(c){const f=[...($('pF')?.files||[])].find(x=>/\.pdf$/i.test(x.name)||x.type==='application/pdf');const org=$('pOr')?.value;
  if(!f||!['Revenu Québec','ARC'].includes(org))return;if(f.size>9e6){$('pAide').textContent='Déclaration trop lourde pour la lecture automatique : entrez le montant et le code vous-même.';return}
  const aide=$('pAide'),avant=aide.textContent;aide.textContent='🤖 Lecture de la déclaration en cours (montant, code de paiement, date limite)…';
  try{const data=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(f)});
    const o=await extraireDecl(data,org);const fait=[];
    const mo=o.montant!=null?Number(String(o.montant).replace(/[^\d.,-]/g,'').replace(',','.')):NaN;
    if(!$('pMo').value.trim()&&isFinite(mo)&&mo>0){$('pMo').value=mo.toFixed(2).replace('.',',');fait.push('montant '+mo.toLocaleString('fr-CA',{style:'currency',currency:'CAD'}))}
    const co=String(o.code||'').replace(/\s|-/g,'').toUpperCase();
    if(co&&(!$('pCo').value.trim()||!$('pCo').dataset.touched)&&(org==='Revenu Québec'?/^[A-Z0-9]{20}$/.test(co):/^\d{9}R[A-Z]\d{4}$/.test(co))){$('pCo').value=co;$('pCo').dataset.touched='1';fait.push((org==='ARC'?'numéro de compte ':'code de paiement ')+co)}
    if(!$('pEc').value&&/^\d{4}-\d\d-\d\d$/.test(String(o.echeance||''))){$('pEc').value=o.echeance;fait.push('date limite '+o.echeance)}
    syncPub(c);aide.textContent=fait.length?`🤖 Lu dans la déclaration : ${fait.join(' · ')}. Vérifiez avant de publier.`:'🤖 Je n’ai rien trouvé de sûr dans la déclaration : entrez le montant et le code vous-même.'}
  catch(err){aide.textContent=avant+' (Lecture automatique impossible : '+(err.message||err)+')'}}
document.addEventListener('change',e=>{if(e.target.id==='pF'&&EDIT?.id)lireDeclaration(EDIT)});
document.addEventListener('input',e=>{if(['pT','pEc','pIn','pCo'].includes(e.target.id))e.target.dataset.touched='1'});
document.addEventListener('change',e=>{if(!EDIT?.id)return;if(e.target.id==='pTy')syncPub(EDIT,'type');else if(['pPs','pOr','pCo'].includes(e.target.id))syncPub(EDIT)});

