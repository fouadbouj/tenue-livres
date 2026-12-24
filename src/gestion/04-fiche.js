/* ---------- pré-remplir la fiche à partir du NEQ : l'IA consulte le Registraire des entreprises (recherche Web), vous vérifiez ---------- */
async function neqRemplir(){const neq=($('cNeq').value||'').replace(/\D/g,''),nom=$('cN').value.trim(),m=$('cNeqM');
  if(neq.length!==10&&!nom){m.textContent='Inscrivez le NEQ (10 chiffres) ou le nom de l’entreprise.';return}
  $('cNeqGo').disabled=true;m.textContent='Recherche au Registraire des entreprises… (20 à 40 secondes)';
  try{const d=await fn(cfg.FONCTION_IA||'ai',{tier:'default',web:true,prompt:`Trouve l'état de renseignements du Registraire des entreprises du Québec pour l'entreprise ${neq.length===10?`de NEQ ${neq}`:''}${nom?` « ${nom} »`:''}. Cherche d'abord sur le site du Registraire (registreentreprises.gouv.qc.ca / quebec.ca), sinon sur des sites qui reprennent ses données publiques. Ne retiens que des renseignements qui concernent bien cette entreprise${neq.length===10?' (même NEQ)':''}.
Réponds uniquement en JSON : {"trouve":true,"neq":"1234567890","nom":"nom légal exact","autres_noms":["..."],"forme":"Société par actions|Entreprise individuelle|Société de personnes|OBNL|Fiducie","statut":"Immatriculée|Radiée|...","date_immatriculation":"aaaa-mm-jj","adresse":"numéro, rue, bureau","ville":"","province":"QC","code_postal":"A1A 1A1","activite":"secteur d'activité principal","actionnaires":["Nom Prénom"],"administrateurs":[{"nom":"Nom Prénom","fonction":"Président"}],"source":"URL consultée"}. Si tu ne trouves pas : {"trouve":false,"raison":"..."}.`});
    const t=String(d?.text||'').replace(/\`\`\`json|\`\`\`/g,''),i=t.indexOf('{'),j=t.lastIndexOf('}');if(i<0||j<i)throw new Error('réponse illisible');const r=JSON.parse(t.slice(i,j+1));
    if(!r.trouve){m.textContent='Introuvable : '+(r.raison||'aucun résultat')+'. Remplissez à la main.';return}
    const put=(id,v)=>{const e=$(id);if(e&&v&&!e.value.trim()){e.value=v;e.style.background='#eef7f1';return 1}return 0};let n=0;
    n+=put('cN',r.nom);n+=put('cNeq',r.neq);n+=put('cAd',r.adresse);n+=put('cVi',r.ville);n+=put('cPr',r.province);n+=put('cCp',r.code_postal);
    if(r.forme&&FORMES.includes(r.forme)&&$('cFo')){$('cFo').value=r.forme;n++}
    const ds=$('cDs');if(ds&&r.activite&&!ds.value.trim()){ds.value=r.activite;ds.style.background='#eef7f1';n++}
    const deja=new Set([...document.querySelectorAll('#cPers [data-p="nom"]')].map(x=>x.value.trim().toLowerCase()));
    const pers=[...(r.administrateurs||[]).map(a=>({nom:a.nom,role:a.fonction||'Administrateur'})),...(r.actionnaires||[]).map(a=>({nom:typeof a==='string'?a:a.nom,role:'Actionnaire'}))];const vus=new Map();
    pers.forEach(p=>{const k=String(p.nom||'').trim().toLowerCase();if(!k||deja.has(k))return;vus.set(k,vus.has(k)?{...vus.get(k),role:vus.get(k).role+', '+p.role}:p)});
    vus.forEach(p=>{$('cPers').insertAdjacentHTML('beforeend',pRow(p));n++});
    m.innerHTML=`✓ ${n} champ(s) rempli(s) (en vert) d’après le Registraire${r.statut?` · statut : ${esc(r.statut)}`:''}${r.date_immatriculation?` · immatriculée le ${esc(r.date_immatriculation)}`:''}${r.source?` · <a href="${esc(r.source)}" target="_blank" rel="noopener">source</a>`:''}. Vérifiez avant d’enregistrer.`}
  catch(e){m.textContent='Recherche impossible : '+e.message}finally{$('cNeqGo').disabled=false}}
/* ---------- fiche client : champs obligatoires ---------- */
const CHAMPS={cTxX:'Fin d’exercice TPS/TVQ',cN:'Nom',cC:'Personne-ressource',cE:'Courriel',cTel:'Téléphone',cFo:'Forme juridique',cNeq:'NEQ',cBn:'Numéro d’entreprise (ARC)',cX:'Fin d’exercice',cAd:'Adresse',cVi:'Ville',cCp:'Code postal',cTps:'Numéro de TPS',cTvq:'Numéro de TVQ'};
/* astérisque rouge sur les champs obligatoires de la fiche, selon le type, la forme, le statut et l'inscription aux taxes */
function marqueReq(){if(!$('cN'))return;const r={type:$('cTy')?.value,forme:$('cFo')?.value,statut:$('cSt')?.value},ids=new Set(manquants(r).m);
  if(r.type!=='particulier'&&!/individuelle|personnes|Particulier/.test(r.forme||'')&&!['prospect','inactif'].includes(r.statut))ids.add('cFo');
  Object.keys(CHAMPS).forEach(id=>{const b=$(id)?.closest('label')?.querySelector('b');if(b)b.classList.toggle('req',ids.has(id))})}
document.addEventListener('change',e=>{if(['cTy','cFo','cSt','cTx','cF'].includes(e.target.id))marqueReq()});
function manquants(r){const m=[],fmt=[],v=x=>String(x||'').trim(),soc=r.type!=='particulier'&&!/individuelle|personnes|Particulier/.test(r.forme||''),pros=r.statut==='prospect';
  if(!v(r.nom))m.push('cN');
  /* client inactif : seul le nom est obligatoire */
  if(r.statut==='inactif'){}
  else if(pros){if(!v(r.courriel)&&!v(r.telephone))m.push('cE')}
  else{if(!v(r.contact))m.push('cC');if(!v(r.courriel))m.push('cE');
    if(soc){if(!v(r.forme))m.push('cFo');if(!/^\d\d-\d\d$/.test(v(r.fin_exercice)))m.push('cX');if(!v(r.adresse))m.push('cAd');if(!v(r.ville))m.push('cVi');if(!v(r.code_postal))m.push('cCp')}
    /* NEQ, NE, numéros de TPS et de TVQ, fin d'exercice TPS/TVQ : facultatifs (souvent obtenus après le contrat) */}
  if(v(r.courriel)&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v(r.courriel)))fmt.push(['cE','adresse invalide']);
  if(v(r.neq)&&!/^\d{10}$/.test(v(r.neq).replace(/\s/g,'')))fmt.push(['cNeq','10 chiffres']);
  if(v(r.no_entreprise)&&!/^\d{9}/.test(v(r.no_entreprise).replace(/\s/g,'')))fmt.push(['cBn','9 chiffres']);
  if(v(r.no_tps)&&!/^\d{9}\s*RT\s*\d{4}$/i.test(v(r.no_tps)))fmt.push(['cTps','ex. 123456789 RT0001']);
  if(v(r.no_tvq)&&!/^\d{10}\s*TQ\s*\d{4}$/i.test(v(r.no_tvq)))fmt.push(['cTvq','ex. 1234567890 TQ0001']);
  if(v(r.code_postal)&&!/^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/.test(v(r.code_postal)))fmt.push(['cCp','ex. H7G 2V9']);
  return{m,fmt:r.statut==='inactif'?[]:fmt}}
async function saveFiche(){const c=EDIT,g=id=>$(id)?.value.trim()||null,tx=$('cTx')?.checked!==false&&$('cTy').value!=='particulier',st=$('cSt').value;
  const chk={...(c.checklist||{})};document.querySelectorAll('[data-chk]:not([disabled])').forEach(x=>{if(x.checked)chk[x.dataset.chk]=chk[x.dataset.chk]||jourISO();else delete chk[x.dataset.chk]});if($('cSol')){if($('cSol').checked)delete chk.sansSolde;else chk.sansSolde=true}
  const row={type:$('cTy').value,nom:g('cN'),forme:$('cFo').value,statut:st,groupe:g('cGr'),responsable:g('cRe'),ouverture:g('cOu'),langue:$('cLa').value,contact:g('cC'),courriel:g('cE'),telephone:g('cTel'),adresse:g('cAd'),ville:g('cVi'),province:g('cPr'),code_postal:g('cCp'),
    neq:g('cNeq'),no_entreprise:g('cBn'),no_tps:g('cTps'),no_tvq:g('cTvq'),fin_exercice:/^\d\d-\d\d$/.test($('cX')?.value||'')?$('cX').value:'12-31',spcc_dpe:!!$('cDpe')?.checked,employeur:!!$('cEmp')?.checked,tps_fin_exercice:/^\d\d-\d\d$/.test($('cTxX')?.value.trim()||'')?$('cTxX').value.trim():null,...($('cEmp')?.checked?{das_frequence:$('cDasF')?.value||'mensuelle'}:{}),tps_tvq:tx,
    frequence:$('cF')?.value||'trimestrielle',depuis:g('cD')||jourISO(),documents:g('cT')||c.documents||'Relevés bancaires et de cartes de crédit, factures de ventes et factures d’achats de la période.',actif:tx&&st==='actif'&&!!$('cA')?.checked,
    contacts:[...document.querySelectorAll('.pers')].map(r=>Object.fromEntries([...r.querySelectorAll('[data-p]')].map(i=>[i.dataset.p,i.value.trim()]))).filter(p=>p.nom||p.courriel),checklist:chk,notes:g('cNo'),description:g('cDs'),updated_at:instantISO()};
  if($('cRgM'))row.registre={...(c.registre||{}),nom2:g('cN2')||'',mode:$('cRgM').value,nid:g('cRgN')||String(g('cTvq')||'').replace(/\D/g,'').slice(0,10)||c.registre?.nid||'',id:g('cRgId')||'',ech:g('cRgE')||'',fait:g('cRgF')||'',client:!!$('cRgC')?.checked};
  document.querySelectorAll('#fBody .manq').forEach(x=>{x.classList.remove('manq');x.style.borderColor=''});
  {const{m,fmt}=manquants(row);const all=[...m.map(id=>[id,'obligatoire']),...fmt];if(all.length){all.forEach(([id])=>{const el=$(id);if(el){el.classList.add('manq');el.style.borderColor='#c0392b'}});
    $('cM').innerHTML=`<strong>À compléter avant d’enregistrer :</strong> ${all.map(([id,w])=>`${esc(CHAMPS[id]||id)} (${w})`).join(' · ')}`;$('cM').className='msg err';$(all[0][0])?.focus();$('cSave').disabled=false;return}}
  const sv=x=>c.id?sb.from('cc_clients').update(x).eq('id',c.id).select().single():sb.from('cc_clients').insert(x).select().single();
  let r=await sv(row);if(r.error&&/das_frequence|tps_fin_exercice/.test(r.error.message||'')){const{das_frequence:_d,tps_fin_exercice:_t,...rest}=row;r=await sv(rest);if(!r.error)notify('Fiche enregistrée, sauf la fréquence des DAS et la fin d’exercice TPS/TVQ : exécutez d’abord supabase/clients_das.sql dans Supabase.',1)}
  if(r.error&&/registre/.test(r.error.message||'')){const{registre:_,...rest}=row;r=await sv(rest);if(!r.error)notify('Fiche enregistrée, sauf la mise à jour annuelle du Registraire : exécutez d’abord registre.sql dans Supabase.',1)}
  if(r.error&&/description/.test(r.error.message||'')){const{description:_,...rest}=row;r=await sv(rest);if(!r.error)notify('Fiche enregistrée, sauf la description : exécutez d’abord la mise à jour SQL (centre_dossiers.sql).',1)}
  if(r.error){$('cM').textContent=r.error.message;$('cM').className='msg err';return}
  await load();EDIT=CLI.find(x=>x.id===r.data.id)||r.data;TAB='cli';if(!c.id&&(row.statut||'actif')!=='prospect')FT='trousse';render();if($('cM')){$('cM').textContent=c.id?'Enregistré.':'Client créé.';$('cM').className='msg ok'}notify(c.id?'Fiche client enregistrée':'Client créé : voici sa trousse d’accueil — préparez le contrat et la procuration, puis envoyez-la.')}

