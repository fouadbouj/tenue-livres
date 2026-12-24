/* ---------- événements : dossiers, contrats, tâches, échéancier ---------- */
const who=()=>$('whoE')?.textContent||'';
document.addEventListener('change',e=>{if(e.target.id==='cS'){CS=e.target.value;CN=100;rCli()}});
document.addEventListener('input',e=>{if(e.target.id==='cQ'){CQ=e.target.value;CN=100;const p=e.target.selectionStart;rCli();const q=$('cQ');q.focus();q.setSelectionRange(p,p)}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='cTy'){$('cEntBloc').hidden=t.value==='particulier';document.querySelectorAll('.cEntNom').forEach(x=>x.hidden=t.value==='particulier');if(t.value==='particulier')$('cFo').value='Particulier'}
  if(t.id==='cTx'){$('cTxBloc').hidden=$('cTxBloc2').hidden=!t.checked;if($('cTxAide'))$('cTxAide').hidden=!t.checked}
  if(t.id==='cEmp'&&$('cDasBloc'))$('cDasBloc').hidden=!t.checked});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const ds=b.dataset;
  if(b.id==='cNew'){EDIT={};FT='fiche';CED=null;rCli();window.scrollTo(0,0);return}
  if(ds.cs){CS=ds.cs;rCli();return}
  if(ds.ct){CT=ds.ct;CN=100;rCli();return}
  if(b.id==='cPlus'){CN+=200;rCli();return}
  if(ds.ft){FT=ds.ft;CED=null;CORV=null;rFiche();return}
  if(b.id==='cNeqGo'){neqRemplir();return}
  if(b.id==='cPAdd'){$('cPers').insertAdjacentHTML('beforeend',pRow());return}
  if('pdel' in ds){b.closest('.pers').remove();return}
  if(b.id==='cSave'){b.disabled=true;await saveFiche();return}
  if(b.id==='cDel'){if(!confirm(`Supprimer définitivement ${EDIT.nom} et tout son dossier (demandes, documents publiés, messages, contrats, tâches)?`))return;const{error}=await sb.from('cc_clients').delete().eq('id',EDIT.id);if(error){$('cM').textContent=error.message;return}EDIT=null;await load();return}
  /* contrats */
  if(b.id==='kNew'){kNew();return}
  if(ds.kreouv){const k=CTR.find(x=>x.id===ds.kreouv);if(!k||k.statut!=='envoyé')return;
    if(!confirm(`Modifier le contrat ${k.numero||''}?\n\nIl est retiré du portail du client le temps des modifications (le client ne peut plus le signer), puis vous le renvoyez avec « Envoyer ». Le client reçoit un nouvel avis.\n\nPour corriger l’adresse ou le nom du client, modifiez d’abord la fiche : le contrat reprend les renseignements de la fiche.`))return;
    const{data:pubs}=await sb.from('cc_publications').select('id,signe_le').eq('contrat_id',k.id);
    if((pubs||[]).some(p=>p.signe_le)){notify('Ce contrat vient d’être signé : il ne peut plus être modifié.',1);await load();return}
    const pid=(pubs||[]).map(p=>p.id);if(pid.length){const d1=await sb.from('cc_publications').delete().in('id',pid);if(d1.error){notify(d1.error.message,1);return}}
    const u=await sb.from('cc_contrats').update({statut:'brouillon',envoye_le:null,html:null,updated_at:instantISO()}).eq('id',k.id).eq('statut','envoyé');if(u.error){notify(u.error.message,1);return}
    await sb.from('cc_notes').insert({client_id:k.client_id,type:'note',texte:`Contrat ${k.numero||''} retiré du portail pour modification`,auteur:who()});
    await load();const k2=CTR.find(x=>x.id===k.id)||{...k,statut:'brouillon'};CED={id:k2.id,numero:k2.numero,d:{...k2.donnees,sigNom:k2.donnees?.signataire?.nom||'',sigTitre:k2.donnees?.signataire?.titre||''}};fContrat();notify('Contrat rouvert : modifiez-le, puis cliquez sur Envoyer');return}
  if(ds.kedit){const k=CTR.find(x=>x.id===ds.kedit);CED={id:k.id,numero:k.numero,d:{...k.donnees,sigNom:k.donnees.signataire?.nom||'',sigTitre:k.donnees.signataire?.titre||''}};fContrat();return}
  if(ds.kcopy){kNew(CTR.find(x=>x.id===ds.kcopy));return}
  if(ds.kprint){const k=CTR.find(x=>x.id===ds.kprint),h=k.html||window.CONTRAT.html({...EDIT,numero:k.numero},k.donnees);kPrint(k.statut==='signé'&&window.CONTRAT.signer?window.CONTRAT.signer(h,k,ACCD.filter(a=>a.contrat_id===k.id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0]||null):withSig(h,k));return}
  if(b.id==='kPrev'){kPrint(window.CONTRAT.html(kClient(),kData()));return}
  if(b.id==='kSave'){if(await kSave()){}return}
  if(b.id==='kBack'){CED=null;fContrat();return}
  if(ds.yn){CED.d[ds.yn]=ds.v==='1';if(ds.yn==='dpa'&&CED.d.dpa)CED.d.paiement=(CED.d.paiement||[]).filter(x=>x!=='comptant').concat((CED.d.paiement||[]).includes('prelevement')?[]:['prelevement']);ctrEditor();return}
  if(ds.mode){CED.d.mode=ds.mode;ctrEditor();return}
  if(b.hasAttribute('data-kpadd')&&CED){(CED.d.perso=CED.d.perso||[]).push({nom:'',desc:'',tarif:'',unite:'mandat'});ctrEditor();return}
  if(ds.kpdel!=null&&CED){CED.d.perso.splice(+ds.kpdel,1);ctrEditor();return}
  if(ds.kcancel){if(!confirm('Annuler ce contrat? Le client ne pourra plus le signer.'))return;await sb.from('cc_contrats').update({statut:'annulé',updated_at:instantISO()}).eq('id',ds.kcancel);await sb.from('cc_publications').delete().eq('contrat_id',ds.kcancel);await load();return}
  if(ds.ksend){const k=CTR.find(x=>x.id===ds.ksend),c=EDIT;
    if(!ACC.some(a=>a.client_id===c.id)){$('kM').textContent='Créez d’abord un accès au portail pour ce client (onglet Portail et documents), ou imprimez le contrat pour une signature sur papier.';$('kM').className='msg err';return}
    if(k.donnees?.dpa&&!(parseFloat(String(k.donnees.dpaMontant).replace(',','.'))>0)){$('kM').textContent='Inscrivez le montant mensuel du débit préautorisé dans le contrat (Modifier), puis enregistrez.';$('kM').className='msg err';return}
    b.disabled=true;let ap=null;try{ap=await fn(cfg.FONCTION_AVIS||'cc-avis',{action:'apercu_contrat',client_id:c.id,contrat_id:k.id})}catch(_){}
    if(!await new Promise(ok=>{let d=$('ctApDlg');if(!d){d=document.createElement('dialog');d.id='ctApDlg';d.style.cssText='max-width:700px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
      d.innerHTML=`<h2 style="margin:0 0 6px">Envoyer le contrat ${esc(k.numero)} — ${esc(c.nom)}</h2><p class="sub" style="margin:0 0 10px">Voici le courriel que le client recevra. Le contrat ne pourra plus être modifié après l’envoi.</p>
        ${ap?`<label class="f"><b>À</b><input readonly value="${esc((ap.a||[]).join(', '))}"></label><label class="f" style="margin-top:8px"><b>Objet</b><input readonly value="${esc(ap.sujet)}"></label><label class="f" style="margin-top:8px"><b>Message</b><textarea readonly style="min-height:380px;font-size:14px">${esc(ap.texte)}</textarea></label><p class="sub" style="font-size:13px;margin:4px 0 0">La signature du cabinet est ajoutée automatiquement.</p>`:'<p class="alert">Aperçu indisponible : le courriel standard du contrat sera envoyé.</p>'}
        <div class="row" style="margin-top:12px"><button class="pri" id="ctApGo">Envoyer le contrat</button><button id="ctApX">Annuler</button></div>`;
      d.querySelector('#ctApGo').onclick=()=>{d.close();ok(true)};d.querySelector('#ctApX').onclick=()=>{d.close();ok(false)};d.oncancel=()=>ok(false);d.showModal()})){b.disabled=false;return}
    const h=window.CONTRAT.html({...c,numero:k.numero},k.donnees),now=instantISO();
    let r=await sb.from('cc_contrats').update({statut:'envoyé',html:h,envoye_le:now,updated_at:now}).eq('id',k.id);if(r.error){$('kM').textContent=r.error.message;b.disabled=false;return}
    const{data:pub,error}=await sb.from('cc_publications').insert({client_id:c.id,titre:`Contrat de services ${k.numero} à signer`,type:'Contrat de services',organisme:'Aucun paiement',contrat_id:k.id,fichiers:[]}).select('id').single();
    let note='Contrat envoyé dans le portail du client.';if(!error){try{const a=await fn(cfg.FONCTION_AVIS||'cc-avis',{action:'publication',publication_id:pub.id});note+=` Avis envoyé à ${a.envoye_a.join(', ')}.`}catch(err){note+=' Le courriel d’avis n’a pas pu partir : '+err.message}}
    await load();$('kM')&&($('kM').textContent=note);notify(note,/pas pu/.test(note));return}
  /* tâches et journal */
  if(ds.tadd){const p=ds.tadd,ti=$(p+'T').value.trim();if(!ti)return;const{error}=await sb.from('cc_taches').insert({titre:ti,echeance:$(p+'E').value||null,responsable:$(p+'R').value.trim()||null,priorite:$(p+'P').value,client_id:p==='f'?EDIT.id:($('gC').value||null)});if(!error){await load();notify('Tâche ajoutée')}return}
  if(ds.tdo){await sb.from('cc_taches').update({statut:ds.v,fait_le:ds.v==='fait'?instantISO():null}).eq('id',ds.tdo);const tt=TCH.find(x=>x.id===ds.tdo);if(ds.v==='fait'&&tt?.courriel_id)fn('cc-courriels',{action:'archiver',tache_id:tt.id}).catch(e=>notify('Courriel non archivé : '+e.message,1));await load();notify(ds.v==='fait'?'Tâche terminée':'Tâche rouverte');return}
  if(ds.tdel){if(!confirm('Supprimer cette tâche?'))return;await sb.from('cc_taches').delete().eq('id',ds.tdel);await load();return}
  if(ds.tf){TF=ds.tf;rTache();return}
  if(b.id==='nAdd'){const tx=$('nTx').value.trim();if(!tx)return;const{error}=await sb.from('cc_notes').insert({client_id:EDIT.id,type:$('nTy').value,texte:tx.slice(0,5000),auteur:who()});if(!error){await load();notify('Ajouté au journal du dossier')}return}
  /* échéancier */
  if(ds.em){if(ds.em==='0')EM=jourISO().slice(0,7);else{const[y,m]=EM.split('-').map(Number),d=new Date(Date.UTC(y,m-1+ +ds.em,1));EM=d.toISOString().slice(0,7)}rBoard();return}
  if(ds.done){const[cid,cle]=ds.done.split('|');b.disabled=true;const{error}=await sb.from('cc_echeances').insert({client_id:cid,cle,par:who()});if(!error){await load();notify('Échéance marquée comme faite')}return}
  if(ds.undo){const[cid,cle]=ds.undo.split('|');await sb.from('cc_echeances').delete().eq('client_id',cid).eq('cle',cle);await load();return}
  if(b.id==='bPrint'){window.print();return}
  if(b.id==='bMail'){b.disabled=true;$('bM').textContent='Envoi…';try{const r=await fn(cfg.FONCTION_RAPPELS||'cc-rappels',{sommaire:true});$('bM').textContent=typeof r.sommaire==='number'?`Sommaire envoyé (${r.sommaire} échéance(s), ${r.retard} en retard).`:'Envoi impossible : '+r.sommaire;notify($('bM').textContent,typeof r.sommaire!=='number')}catch(err){$('bM').textContent='Envoi impossible : '+err.message}b.disabled=false;return}});

