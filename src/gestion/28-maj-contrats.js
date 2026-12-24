/* Contrats envoyés, pas encore signés : remplacer le texte figé par la version actuelle (sans nouvel avis au client) */
document.addEventListener('click',async e=>{const b=e.target.closest('#kMaj');if(!b)return;const L=CTR.filter(k=>k.statut==='envoyé');if(!L.length)return;
  if(!confirm(`Mettre à jour le texte de ${L.length} contrat(s) envoyé(s) et pas encore signé(s)?\n\nLe texte (incluant l’accord de débits préautorisés) est remplacé par la version actuelle, avec les renseignements actuels des fiches. Le client signera cette version. Aucun nouveau courriel n’est envoyé; les rappels quotidiens continuent.\n\nLes contrats déjà signés ne changent pas.`))return;
  b.disabled=true;let n=0;const err=[];
  for(const k of L){const c=CLI.find(x=>x.id===k.client_id);if(!c){err.push(k.numero||k.id);continue}
    const d={...k.donnees,cabInfo:{courriel:CAB.courriel||'',telephone:CAB.telephone||''}};const h=window.CONTRAT.html({...c,numero:k.numero},d);
    const r=await sb.from('cc_contrats').update({html:h,donnees:d,updated_at:instantISO()}).eq('id',k.id).eq('statut','envoyé');if(r.error)err.push(`${c.nom} : ${r.error.message}`);else n++}
  notify(`${n} contrat(s) mis à jour${err.length?` — ${err.length} erreur(s) : ${err.join('; ')}`:''}`,err.length?1:0);await load()});

