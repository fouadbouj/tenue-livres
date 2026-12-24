/* « Pas de contrat pour ce client » (onglet Contrat de la fiche) */
document.addEventListener('change',e=>{const t=e.target;if(t.id==='scOn'){const b=$('scBox');if(b)b.style.display=t.checked?'':'none';if(!t.checked&&sansCtr(EDIT))scEnregistrer(null)}
  if(t.id==='scR'){$('scIw').style.display=t.value==='inclus'?'':'none';$('scNw').style.display=t.value==='autre'?'':'none'}});
document.addEventListener('click',e=>{if(e.target.id!=='scSave')return;const r=$('scR').value,v={raison:r,inclus:r==='inclus'?$('scI').value||null:null,note:r==='autre'?$('scN').value.trim():'',le:jourISO()};
  if(r==='inclus'&&!v.inclus){notify('Choisissez la société dont le contrat inclut ce client.',1);return}scEnregistrer(v)});
async function scEnregistrer(v){const c=EDIT;if(!c)return;const chk={...(c.checklist||{})};if(v)chk.sansContrat=v;else delete chk.sansContrat;
  const{error}=await sb.from('cc_clients').update({checklist:chk}).eq('id',c.id);if(error){notify(error.message,1);return}c.checklist=chk;
  await sb.from('cc_notes').insert({client_id:c.id,type:'note',texte:v?`Pas de contrat pour ce client : ${sansCtrTxt(c)}`:'« Pas de contrat » retiré : un contrat est requis',auteur:who()});notify(v?'Enregistré : pas de contrat pour ce client':'Contrat de nouveau requis');await load()}

