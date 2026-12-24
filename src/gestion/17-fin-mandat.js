/* ---------- fin de mandat ---------- */
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\b(inc|ltee|ltd|enr|senc)\b\.?/g,'').replace(/[^a-z0-9]+/g,' ').trim();
async function fFin(){const c=EDIT,a=acActif(c.id),fp=FAC.filter(f=>f.client_id===c.id&&f.statut==='à prélever'),acc=ACC.filter(x=>x.client_id===c.id);
  let tl=[];try{const{data}=await sb.from('tl_docs').select('id,data').eq('coll','clients');tl=(data||[]).filter(r=>{const n=nrm(r.data?.nom);return n&&(n===nrm(c.nom)||(c.groupe&&nrm(r.data?.nom).includes(nrm(c.groupe))))})}catch(e){}
  if(FT!=='fin'||EDIT!==c||!$('fBody'))return;
  $('fBody').innerHTML=`<div class="alert" style="margin-bottom:14px"><strong>Fin de mandat</strong>Le client nous quitte : arrêtez les prélèvements et les rappels, puis remettez-lui son dossier (ou à son nouveau comptable).</div>
    <h3 style="margin-top:0">1. Remettre le dossier</h3>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="pri" id="finZip">Télécharger le dossier du client (ZIP)</button><span class="sub" style="font-size:13px;align-self:center">Fiche, contrats signés, factures, accord de DPA et échanges du portail.</span></div>
    <p style="margin:12px 0 4px"><strong>Comptabilité</strong> : dans le logiciel comptable, ouvrez le dossier, puis <em>Exporter > Archive du dossier en PDF</em>, choisissez « Tous les exercices » et cochez « Inclure les données ». Le nouveau comptable reçoit tous les rapports, états financiers et le grand livre.</p>
    ${tl.length?tl.map(r=>`<a class="btn sm" href="index.html#c=${encodeURIComponent(r.id)}&t=exp" target="_blank" rel="noopener" style="display:inline-block;margin:4px 8px 0 0">Ouvrir le dossier comptable « ${esc(r.data.nom)} »</a>`).join(''):'<p class="sub" style="font-size:13px">Aucun dossier comptable au même nom trouvé : ouvrez-le depuis le logiciel comptable.</p>'}
    <h3>2. Fermer le dossier</h3><div style="display:grid;gap:6px">
      <label class="opt"><input type="checkbox" id="fin1" checked> <span>Mettre le dossier « inactif » et arrêter les demandes de documents et les rappels</span></label>
      ${a?`<label class="opt"><input type="checkbox" id="fin2" checked> <span>Annuler l’accord de débits préautorisés (${fmt(a.montant)} + taxes par mois) : aucun prélèvement ne sera plus fait</span></label>`:''}
      ${fp.length?`<label class="opt"><input type="checkbox" id="fin3"> <span>Annuler aussi les ${fp.length} facture(s) « à prélever » non transmises (${fmt(fp.reduce((s,f)=>s+ +f.total,0))}) — laissez décoché pour facturer le travail déjà fait</span></label>`:''}
      ${acc.length?`<label class="opt"><input type="checkbox" id="fin4"> <span>Retirer l’accès au portail client (${acc.length} accès) — laissez décoché quelques semaines s’il doit récupérer ses documents</span></label>`:''}</div>
    <div class="grid" style="margin-top:10px"><label class="f"><b>Date de fin du mandat</b><input type="date" id="finD" value="${jourISO()}"></label><label class="f"><b>Motif (interne)</b><input id="finR"></label></div>
    <h3>3. Lettre de fin de mandat</h3><p class="sub" style="font-size:14px;margin:0 0 6px">Confirme la date de fin au client, lui rappelle de retirer nos autorisations (ARC, Revenu Québec) et que le travail déjà fait reste payable. Le texte se modifie avant l’envoi (modèle « Lettre de fin de mandat »).</p>
    <div class="row" style="gap:8px"><button class="sm" id="finLet">Envoyer la lettre par courriel</button><button class="sm" id="finLetP">Imprimer la lettre</button></div>
    <div class="row" style="margin-top:12px"><button class="pri" id="finGo">Confirmer la fin de mandat</button><button class="sm" id="finX">Annuler</button></div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!EDIT?.id)return;const c=EDIT;
  if(b.id==='cFin'){FT='fin';rFiche();return}
  if(b.id==='finX'){FT='fiche';rFiche();return}
  if(b.id==='finLet'||b.id==='finLetP'){const d=$('finD')?.value||jourISO(),V={date:new Date(d+'T12:00').toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'})};
    if(b.id==='finLet'){await dlgCourriel(c,'fin_mandat',V,{titre:'Lettre de fin de mandat'});return}
    const lg=c?.langue==='en'?'en':'fr',m=window.COURRIELS.get('fin_mandat',lg),vv=varsDe(c,V),e_=emetteur(),txt=window.COURRIELS.remplir(m.texte,vv,lg);
    kPrint(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Fin de mandat — ${esc(c.nom)}</title><style>body{font:14px/1.6 Arial,sans-serif;color:#0b1626;margin:56px}.top{border-bottom:3px solid #c99d45;padding-bottom:12px;margin-bottom:28px}p{white-space:pre-wrap;margin:0 0 12px}</style></head><body><div class="top"><strong>${esc(e_.nom)}</strong><br>${esc(e_.adresse)}<br>${esc(e_.ville)}</div><p>${esc(new Date().toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}))}</p><p><strong>${esc(c.nom)}</strong>${c.adresse?'\n'+esc(c.adresse):''}${c.ville?'\n'+esc(c.ville):''}</p><p><strong>Objet : ${esc(window.COURRIELS.remplir(m.objet,vv))}</strong></p>${txt.split(/\n\s*\n/).map(x=>`<p>${esc(x)}</p>`).join('')}<p>${esc(e_.nom)}</p></body></html>`);return}
  if(b.id==='finZip'){b.disabled=true;try{await window.dossierClientZip(c,{contrats:CTR.filter(x=>x.client_id===c.id),factures:FAC.filter(x=>x.client_id===c.id),accords:ACCD.filter(x=>x.client_id===c.id),messages:MSG.filter(x=>x.client_id===c.id),publications:PUB.filter(x=>x.client_id===c.id),demandes:DEM.filter(x=>x.client_id===c.id)});notify('Dossier du client téléchargé')}catch(err){notify('Téléchargement impossible : '+err.message,1)}b.disabled=false;return}
  if(b.id==='finGo'){if(!confirm(`Confirmer la fin du mandat de ${c.nom}?`))return;b.disabled=true;const d=$('finD').value,now=instantISO();
    try{if($('fin1')?.checked)await sb.from('cc_clients').update({statut:'inactif',actif:false,updated_at:now}).eq('id',c.id);
      if($('fin2')?.checked)await sb.from('cc_dpa_accords').update({statut:'annulé',annule_le:now,note:'Fin de mandat le '+d}).eq('client_id',c.id).eq('statut','actif');
      if($('fin3')?.checked)await sb.from('cc_factures').update({statut:'annulée',note:'Fin de mandat'}).eq('client_id',c.id).eq('statut','à prélever');
      if($('fin4')?.checked)await sb.from('cc_acces').delete().eq('client_id',c.id);
      await sb.from('cc_demandes').update({statut:'annulée'}).eq('client_id',c.id).in('statut',['à envoyer','envoyée']);
      await sb.from('cc_notes').insert({client_id:c.id,type:'note',texte:`Fin de mandat le ${d}.${$('finR').value.trim()?' Motif : '+$('finR').value.trim():''}`,auteur:who()});
      await load();EDIT=CLI.find(x=>x.id===c.id)||null;FT='fiche';TAB='cli';render();notify(`Fin de mandat enregistrée pour ${c.nom}`)}catch(err){notify('Impossible : '+err.message,1);b.disabled=false}}});

