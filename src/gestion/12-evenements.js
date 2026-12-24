/* ---------- événements ---------- */
document.addEventListener('change',e=>{if(e.target.id==='pcY'){PCY=e.target.value;rPc()}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pcy],[data-pcsig],[data-pctr],[data-pcpay]');if(!b)return;
  if(b.dataset.pcpay){const s=PCS.find(x=>x.id===b.dataset.pcpay),f=s&&pcFac(s);if(!f)return;if(!confirm(`Marquer la facture ${f.numero} (${fmt(f.total)}) payée aujourd’hui (comptant, chèque ou autre)?`))return;
    const{error}=await sb.from('cc_factures').update({statut:'payée',paye_le:jourISO()}).eq('id',f.id);if(error){notify(error.message,1);return}notify(`Facture ${f.numero} marquée payée`);await load();return}
  if(b.dataset.pcy){PCY=b.dataset.pcy;PCF='recue';rPc();return}
  const id=b.dataset.pcsig||b.dataset.pctr,s=PCS.find(x=>x.id===id);if(!s)return;
  const ch=b.dataset.pcsig?{signe_le:s.signe_le?null:instantISO()}:{transmis_le:instantISO()};
  if(b.dataset.pctr&&!confirm('Confirmer que la déclaration a été transmise à l’ARC et à Revenu Québec?'))return;
  const{error}=await sb.from('pc_soumissions').update(ch).eq('id',id);
  if(error){notify(/signe_le|transmis_le/.test(error.message)?'Exécutez d’abord supabase/impots_suivi.sql dans Supabase.':error.message,1);return}
  Object.assign(s,ch);notify(b.dataset.pctr?'Déclaration marquée transmise':s.signe_le?'Autorisations marquées signées':'Signature retirée');rPc()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-pcf]');if(!b)return;PCF=b.dataset.pcf;rPc()});
document.addEventListener('click',async e=>{const b=e.target.closest('button,a[data-file]');if(!b)return;
  if(b.dataset.t){if(b.dataset.t==='cli'&&TAB==='cli'){EDIT=null;CED=null}if(b.dataset.t!==TAB)CORV=null;TAB=b.dataset.t;render();return}if(b.dataset.f){FILT=b.dataset.f;rDem();return}
  if(b.dataset.file){e.preventDefault();const{data,error}=await sb.storage.from('documents').createSignedUrl(b.dataset.file,300);if(error){alert('Ouverture impossible : '+error.message);return}window.open(data.signedUrl,'_blank','noopener');return}
  if(b.id==='gen'){b.disabled=true;const rows=CLI.filter(c=>c.actif).flatMap(c=>periodes(c).filter(p=>(Date.now()-new Date(p.fin))/864e5<=120&&!DEM.some(d=>d.client_id===c.id&&d.periode===p.periode)).map(p=>({...p,client_id:c.id})));
    const{error}=await sb.from('cc_demandes').insert(rows);$('dM').textContent=error?'Création impossible : '+error.message:`${rows.length} demande(s) créée(s).`;load();return}
  if(b.id==='tour'){b.disabled=true;$('dM').textContent='Envoi des rappels…';try{const r=await fn(cfg.FONCTION_RAPPELS||'cc-rappels',{});$('dM').textContent=`${r.crees} demande(s) créée(s), ${r.envoyes} courriel(s) envoyé(s).`+(r.erreurs?.length?' Erreurs : '+r.erreurs.join(' · '):'');load()}catch(err){$('dM').textContent='Envoi impossible : '+err.message;notify('Envoi impossible : '+err.message,1);b.disabled=false}return}
  if(b.dataset.send){b.disabled=true;try{await fn(cfg.FONCTION_RAPPELS||'cc-rappels',{demande_id:b.dataset.send});$('dM').textContent='Courriel envoyé.';notify('Demande de documents envoyée au client');load()}catch(err){$('dM').textContent='Envoi impossible : '+err.message;notify('Envoi impossible : '+err.message,1);b.disabled=false}return}
  if(b.dataset.link){const u=`${SITE}/portail.html?depot=${b.dataset.link}`;try{await navigator.clipboard.writeText(u);$('dM').textContent='Lien copié : '+u}catch(err){$('dM').textContent=u}return}
  if(b.dataset.st){const v=b.dataset.v;const{error}=await sb.from('cc_demandes').update({statut:v,...(v==='apportée au bureau'?{recu_le:instantISO()}:{})}).eq('id',b.dataset.st);$('dM').textContent=error?(/check|statut/i.test(error.message)&&v==='traitée'?'Exécutez d’abord supabase/deux_facteurs.sql dans Supabase (statut « traitée »).':error.message):'Statut mis à jour.';if(!error&&v==='traitée')notify('Documents traités');load();return}
  if(b.dataset.sigvoir){EDIT=CLI.find(c=>c.id===b.dataset.sigvoir);FT='portail';CED=null;TAB='cli';render();window.scrollTo(0,0);return}
  if(b.dataset.edit){EDIT=CLI.find(c=>c.id===b.dataset.edit);FT='fiche';CED=null;rCli();window.scrollTo(0,0);return}
  if(b.id==='cCancel'){EDIT=null;CED=null;rCli();return}
  if(b.dataset.pczip){pcZip(b.dataset.pczip,b);return}
  if(b.dataset.pc){pcOpen(b.dataset.pc);return}if(b.id==='pcX'){$('pcD').innerHTML='';return}
  if(b.id==='pcSave'){const s0=PCS.find(x=>x.id===b.dataset.id);if(s0&&$('pcS').value==='terminée'&&s0.statut!=='terminée'){dlgPcFin(s0,$('pcN').value.trim()||null);return}const{error}=await sb.from('pc_soumissions').update({statut:$('pcS').value,note_cabinet:$('pcN').value.trim()||null,updated_at:instantISO()}).eq('id',b.dataset.id);$('pcM').textContent=error?error.message:'Enregistré.';if(!error){notify('Dossier mis à jour');const id=b.dataset.id;await load();TAB='pc';render();pcOpen(id)}}});


