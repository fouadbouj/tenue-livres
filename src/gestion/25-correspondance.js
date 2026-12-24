/* ---------- Correspondance des gouvernements : lettres, avis, demandes de renseignements, vérifications ----------
   Table cc_correspondances (supabase/correspondances.sql). PDF dans documents/dossier/<client>/correspondance/ (cabinet seulement).
   Une date limite crée une tâche « Répondre à … » liée, fermée automatiquement quand la correspondance est répondue ou fermée. */
const COR_ORG=['Revenu Québec','ARC','CNESST','Registraire des entreprises','Retraite Québec','Service Canada','Municipalité','Autre'];
const COR_TYPES=['Avis de cotisation','Avis de nouvelle cotisation','Demande de renseignements','Vérification ou examen','Avis de remboursement','Relevé de compte ou solde dû','Recouvrement ou mise en demeure','Confirmation ou accusé de réception','Avis de pénalité ou d’intérêts','Lettre','Autre'];
const COR_ST={'à traiter':'r','en cours':'','répondu':'ok','fermé':'ok'};
let CORF='ouvertes',CORQ='',CORV=null,CORD=null,CORFILES=[];
const corOuverte=x=>['à traiter','en cours'].includes(x.statut);
const corJours=d=>d?Math.round((new Date(d+'T12:00')-new Date(jourISO()+'T12:00'))/864e5):null;
function corLimite(x){if(!x.date_limite)return'<span class="sub">—</span>';const j=corJours(x.date_limite);
  return `${dl(x.date_limite)}${corOuverte(x)?`<br><span class="pill ${j<0?'r':j<=7?'r':j<=14?'':'ok'}">${j<0?`en retard de ${-j} j`:j===0?'aujourd’hui':`dans ${j} j`}</span>`:''}`}
function corTable(L,avecClient=true){const nm=id=>CLI.find(c=>c.id===id)?.nom||'—';
  return `<table><thead><tr><th>Reçue</th>${avecClient?'<th>Client</th>':''}<th>Organisme et type</th><th>Objet</th><th>Date limite</th><th>Statut</th><th>Responsable</th><th></th></tr></thead><tbody>${L.map(x=>`<tr>
    <td style="white-space:nowrap">${dl(x.recu_le)}</td>${avecClient?`<td>${x.client_id?`<a href="#" data-cli="${x.client_id}">${esc(nm(x.client_id))}</a>`:'<span class="sub">—</span>'}</td>`:''}
    <td><strong>${esc(x.organisme)}</strong><br><small>${esc(x.type)}</small></td><td>${esc(x.objet||'')}${x.reference?`<br><small class="sub">Réf. ${esc(x.reference)}</small>`:''}${+x.montant?`<br><small>${fmt(+x.montant)}</small>`:''}${(x.fichiers||[]).length?` <small title="PDF joint">📎</small>`:''}</td>
    <td style="white-space:nowrap">${corLimite(x)}</td><td><span class="pill ${COR_ST[x.statut]||''}">${esc(x.statut)}</span>${x.repondu_le?`<br><small class="sub">le ${dl(x.repondu_le)}</small>`:''}</td><td>${esc(x.responsable||'')}</td>
    <td><button class="sm" data-corv="${x.id}">Ouvrir</button></td></tr>`).join('')||`<tr><td colspan="${avecClient?8:7}" class="sub">Aucune correspondance.</td></tr>`}</tbody></table>`}
const corManque=()=>`<div class="info">Le suivi de la correspondance n’est pas encore activé : exécutez le fichier <strong>supabase/correspondances.sql</strong> dans Supabase › SQL Editor, puis rechargez la page.</div>`;
function rCorr(){const el=$('tcorr');if(!el)return;
  if(CORV){corEditeur(el,CORV==='new'?{client_id:null}:COR.find(x=>x.id===CORV),()=>{CORV=null;rCorr()});return}
  if(COR===null){el.innerHTML=`<div class="card"><h2 style="margin-top:0">Correspondance des gouvernements</h2>${corManque()}</div>`;return}
  const q=CORQ.trim().toLowerCase(),nm=id=>CLI.find(c=>c.id===id)?.nom||'';
  const L=COR.filter(x=>(CORF==='toutes'||(CORF==='ouvertes'?corOuverte(x):!corOuverte(x)))&&(!q||[nm(x.client_id),x.organisme,x.type,x.objet,x.reference,x.responsable,x.notes].join(' ').toLowerCase().includes(q)))
    .sort((a,b)=>CORF==='ouvertes'?(a.date_limite||'9999').localeCompare(b.date_limite||'9999')||String(a.recu_le).localeCompare(String(b.recu_le)):String(b.recu_le).localeCompare(String(a.recu_le)));
  const ouv=COR.filter(corOuverte),ret=ouv.filter(x=>x.date_limite&&corJours(x.date_limite)<0).length,sem=ouv.filter(x=>x.date_limite&&corJours(x.date_limite)>=0&&corJours(x.date_limite)<=7).length;
  el.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Correspondance des gouvernements</h2><button class="pri" data-corv="new">+ Nouvelle correspondance</button></div>
    <p class="sub" style="font-size:14px;margin:6px 0 10px">Lettres, avis de cotisation, demandes de renseignements et vérifications reçus pour les clients (ARC, Revenu Québec, CNESST…). Joignez le PDF : l’IA peut remplir les champs. Une date limite crée une tâche de réponse.</p>
    ${ret||sem?`<p class="msg ${ret?'err':''}" style="margin:0 0 10px">${ret?`<strong>${ret} en retard</strong>`:''}${ret&&sem?' · ':''}${sem?`${sem} à répondre dans les 7 prochains jours`:''}</p>`:''}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${[['ouvertes',`À traiter et en cours (${ouv.length})`],['fermees','Répondues et fermées'],['toutes','Toutes']].map(([k,l])=>`<button class="sm${CORF===k?' pri':''}" data-corf="${k}">${l}</button>`).join('')}<input id="corQ" placeholder="Chercher (client, référence, objet…)" value="${esc(CORQ)}" style="flex:1;min-width:200px"></div>
    ${corTable(L)}</div>`}
function fCorr(){const c=EDIT,el=$('fBody');if(!el)return;
  if(CORV){corEditeur(el,CORV==='new'?{client_id:c.id}:COR.find(x=>x.id===CORV),()=>{CORV=null;fCorr()},true);return}
  if(COR===null){el.innerHTML=corManque();return}
  const L=COR.filter(x=>x.client_id===c.id).sort((a,b)=>corOuverte(b)-corOuverte(a)||String(b.recu_le).localeCompare(String(a.recu_le)));
  el.innerHTML=`<div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">Correspondance des gouvernements</h3><button class="sm pri" data-corv="new">+ Nouvelle correspondance</button></div>
    <p class="sub" style="font-size:14px">Lettres et avis reçus pour ce client, avec la date limite de réponse et le PDF.</p>${corTable(L,false)}`}
function corEditeur(el,x,retour,fiche=false){if(!x){retour();return}CORD={...x};CORFILES=[];
  const o=(L,v)=>L.map(k=>`<option${k===v?' selected':''}>${esc(k)}</option>`).join('');
  const cliOpt=`<option value="">— Choisir un client —</option>${[...CLI].sort((a,b)=>a.nom.localeCompare(b.nom)).map(c=>`<option value="${c.id}"${c.id===x.client_id?' selected':''}>${esc(c.nom)}</option>`).join('')}`;
  el.innerHTML=`<div class="${fiche?'':'card'}"><button class="sm" id="corBack">← ${fiche?'Correspondance du client':'Toute la correspondance'}</button>
    <h2 style="margin:12px 0 8px">${x.id?'Correspondance':'Nouvelle correspondance'}</h2>
    <div class="card" style="box-shadow:none;border:1px dashed var(--line);padding:10px 14px;margin:0 0 12px"><label class="f" style="margin:0"><b>Lettre ou avis (PDF ou photo)</b><input type="file" id="corF" accept=".pdf,image/*" multiple></label>
      <div class="row" style="gap:8px;margin-top:6px;align-items:center"><button class="sm" id="corIA" disabled>🤖 Lire la lettre et remplir les champs</button><span class="sub" id="corIAm" style="font-size:13px">Joignez le PDF, puis l’IA remplit ce qu’elle trouve. Vérifiez avant d’enregistrer.</span></div>
      ${(x.fichiers||[]).length?`<div style="margin-top:8px">${x.fichiers.map((f,i)=>`<div class="row" style="gap:8px;align-items:center">📄 <a href="#" data-corfile="${esc(f.path)}">${esc(f.nom||f.path.split('/').pop())}</a><button class="sm" data-cordelf="${i}" title="Retirer ce fichier">✕</button></div>`).join('')}</div>`:''}</div>
    <div class="grid">
      ${fiche?'':`<label class="f"><b>Client</b><select id="corC">${cliOpt}</select></label>`}
      <label class="f"><b>Organisme</b><select id="corO">${o(COR_ORG,x.organisme||'Revenu Québec')}</select></label>
      <label class="f"><b>Type</b><select id="corT">${o(COR_TYPES,x.type||'Lettre')}</select></label>
      <label class="f"><b>Reçue le</b><input type="date" id="corR" value="${esc(x.recu_le||jourISO())}"></label>
      <label class="f"><b>Date de la lettre</b><input type="date" id="corDL" value="${esc(x.date_lettre||'')}"></label>
      <label class="f"><b>Date limite de réponse</b><input type="date" id="corLim" value="${esc(x.date_limite||'')}"></label>
      <label class="f"><b>Référence ou numéro de dossier</b><input id="corRef" value="${esc(x.reference||'')}"></label>
      <label class="f"><b>Année ou période visée</b><input id="corAn" value="${esc(x.annee||'')}" placeholder="Ex. 2025, T4-2026"></label>
      <label class="f"><b>Montant en cause ($)</b><input id="corM" value="${x.montant!=null?esc(x.montant):''}" placeholder="Solde dû, remboursement…"></label>
      <label class="f"><b>Statut</b><select id="corS">${o(Object.keys(COR_ST),x.statut||'à traiter')}</select></label>
      <label class="f"><b>Répondu le</b><input type="date" id="corRep" value="${esc(x.repondu_le||'')}"></label>
      <label class="f"><b>Responsable</b><select id="corResp">${respOptions(x.responsable||'')}</select></label>
    </div>
    <label class="f" style="margin-top:8px"><b>Objet</b><input id="corObj" value="${esc(x.objet||'')}" placeholder="Ex. Demande de pièces justificatives — frais de véhicule 2025"></label>
    <label class="f" style="margin-top:8px"><b>Notes et suivi</b><textarea id="corN" rows="6" placeholder="Ce qui est demandé, ce qu’on a fait, appels avec l’agent…">${esc(x.notes||'')}</textarea></label>
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="pri" id="corSave">Enregistrer</button>${x.id?`<button id="corDel">Supprimer</button>`:''}<span id="corMsg" class="msg"></span></div></div>`;
  CORD._retour=retour;CORD._fiche=fiche}
/* IA : lit la lettre (PDF ou image) et propose les champs; ne remplit que ce qui est vide, sauf l'organisme et le type */
async function corLireIA(){const f=CORFILES[0];if(!f)return;const m=$('corIAm');if(f.size>9e6){m.textContent='Fichier trop lourd pour la lecture automatique (9 Mo max) : remplissez les champs vous-même.';return}
  m.textContent='🤖 Lecture de la lettre en cours…';$('corIA').disabled=true;
  try{const data=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(f)});
    const mt=/pdf/i.test(f.type)||/\.pdf$/i.test(f.name)?'application/pdf':(f.type||'image/jpeg');
    const d=await fn(cfg.FONCTION_IA||'ai',{tier:'default',documents:[{media_type:mt,data}],prompt:`Ce document est une lettre ou un avis d'un gouvernement ou d'un organisme public, reçu pour un client d'un cabinet comptable au Québec. Trouve seulement ce qui y est écrit, sans rien inventer :
- organisme : un de ${JSON.stringify(COR_ORG)} (« ARC » pour l'Agence du revenu du Canada);
- type : un de ${JSON.stringify(COR_TYPES)};
- destinataire : le nom de la personne ou de l'entreprise à qui la lettre est adressée;
- neq : le NEQ (10 chiffres) s'il figure, sinon null; ne : le numéro d'entreprise de l'ARC (9 premiers chiffres) s'il figure, sinon null;
- date_lettre : la date de la lettre (AAAA-MM-JJ) ou null;
- date_limite : la date limite pour répondre, envoyer des documents ou payer (AAAA-MM-JJ). Si la lettre donne un délai (ex. « dans les 30 jours »), calcule-la à partir de la date de la lettre. null si aucune;
- reference : le numéro de référence, de dossier ou de l'avis, ou null;
- annee : l'année d'imposition ou la période visée, ou null;
- montant : le montant en cause (solde dû, remboursement, cotisation), nombre avec point décimal, ou null;
- objet : l'objet en une phrase courte, en français;
- resume : en 2 à 4 phrases en français, ce que l'organisme demande ou annonce et ce qu'il faut faire.
Réponds uniquement par un objet JSON avec ces clés.`});
    const t=String(d?.text||''),i=t.indexOf('{'),j=t.lastIndexOf('}');const r=JSON.parse(t.slice(i,j+1)),fait=[];
    const set=(id,v,force=false)=>{const e=$(id);if(!e||v==null||v==='')return;if(force||!String(e.value||'').trim()){if(e.tagName==='SELECT'&&![...e.options].some(op=>op.value===v||op.textContent===v))return;e.value=v;fait.push(id)}};
    set('corO',COR_ORG.includes(r.organisme)?r.organisme:null,true);set('corT',COR_TYPES.includes(r.type)?r.type:null,true);
    if(/^\d{4}-\d\d-\d\d$/.test(r.date_lettre||''))set('corDL',r.date_lettre);if(/^\d{4}-\d\d-\d\d$/.test(r.date_limite||''))set('corLim',r.date_limite);
    set('corRef',r.reference);set('corAn',r.annee!=null?String(r.annee):null);if(r.montant!=null&&!isNaN(+r.montant))set('corM',String(+r.montant));set('corObj',r.objet);
    if(r.resume){const n=$('corN');n.value=(n.value.trim()?n.value.trim()+'\n\n':'')+'Résumé (IA) : '+r.resume;fait.push('corN')}
    /* client : par NEQ, numéro d'entreprise ou nom du destinataire, seulement si aucun n'est choisi */
    let trouve='';const sel=$('corC');if(sel&&!sel.value){const n=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(inc|ltee|ltd|enr|senc)\b\.?/g,'').replace(/[^a-z0-9]/g,'');
      const c=CLI.find(c=>r.neq&&String(c.neq||'').replace(/\D/g,'')===String(r.neq).replace(/\D/g,''))||CLI.find(c=>r.ne&&String(c.no_entreprise||'').replace(/\D/g,'').slice(0,9)===String(r.ne).replace(/\D/g,'').slice(0,9))||(r.destinataire&&CLI.find(c=>n(c.nom)&&n(c.nom)===n(r.destinataire)));
      if(c){sel.value=c.id;trouve=` Client trouvé : ${c.nom}.`}else if(r.destinataire)trouve=` Destinataire : ${r.destinataire} (client à choisir).`}
    m.textContent=`✓ ${fait.length} champ(s) rempli(s).${trouve} Vérifiez avant d’enregistrer.`}
  catch(e){m.textContent='Lecture impossible : '+(e.message||e)+'. Remplissez les champs vous-même.'}finally{$('corIA').disabled=false}}
async function corSauver(){const x=CORD,msg=$('corMsg'),cid=$('corC')?$('corC').value:x.client_id;const v=id=>$(id)?.value.trim()||null;
  if(!cid){msg.textContent='Choisissez le client.';msg.className='msg err';return}
  const mo=v('corM')?Number(String(v('corM')).replace(/[^\d.,-]/g,'').replace(',','.')):null;
  const row={client_id:cid,organisme:v('corO'),type:v('corT'),recu_le:v('corR')||jourISO(),date_lettre:v('corDL'),date_limite:v('corLim'),reference:v('corRef'),annee:v('corAn'),montant:isNaN(mo)?null:mo,
    statut:v('corS')||'à traiter',repondu_le:v('corRep'),responsable:v('corResp'),objet:v('corObj'),notes:v('corN'),updated_at:instantISO()};
  if(row.statut==='répondu'&&!row.repondu_le)row.repondu_le=jourISO();
  $('corSave').disabled=true;msg.textContent='Enregistrement…';msg.className='msg';
  try{const fich=[...(x.fichiers||[])];
    for(const f of CORFILES){if(f.size>50e6)throw new Error(`${f.name} : plus de 50 Mo`);const path=`dossier/${cid}/correspondance/${Date.now()}-${f.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120)}`;
      const{error}=await sb.storage.from('documents').upload(path,f,{contentType:f.type||'application/octet-stream'});if(error)throw new Error(`${f.name} : ${error.message}`);fich.push({path,nom:f.name,taille:f.size})}
    row.fichiers=fich;
    /* tâche de réponse liée */
    const cli=CLI.find(c=>c.id===cid),titre=`Répondre à ${row.organisme} : ${row.objet||row.type}${cli?' — '+cli.nom:''}`.slice(0,200),ouverte=['à traiter','en cours'].includes(row.statut);
    let tid=x.tache_id||null;const t=tid&&TCH.find(t=>t.id===tid);
    if(ouverte&&row.date_limite){const j=corJours(row.date_limite),tr={client_id:cid,titre,echeance:row.date_limite,priorite:j<=14?'haute':'normale',responsable:row.responsable,details:`${row.type} reçu(e) le ${row.recu_le}${row.reference?` · réf. ${row.reference}`:''}. Voir Correspondance.`};
      if(t){if(t.statut!=='fait')await sb.from('cc_taches').update(tr).eq('id',tid)}else{const r=await sb.from('cc_taches').insert(tr).select('id').single();if(!r.error)tid=r.data.id}}
    else if(!ouverte&&t&&t.statut!=='fait')await sb.from('cc_taches').update({statut:'fait',fait_le:instantISO()}).eq('id',tid);
    row.tache_id=tid;
    const r=x.id?await sb.from('cc_correspondances').update(row).eq('id',x.id).select().single():await sb.from('cc_correspondances').insert({...row,auteur:who()}).select().single();
    if(r.error)throw new Error(/cc_correspondances|relation|schema cache/i.test(r.error.message)?'exécutez d’abord supabase/correspondances.sql dans Supabase':r.error.message);
    if(!x.id)await sb.from('cc_notes').insert({client_id:cid,type:'note',texte:`Correspondance reçue de ${row.organisme} (${row.type}) le ${row.recu_le}${row.objet?' : '+row.objet:''}${row.date_limite?` — réponse avant le ${row.date_limite}`:''}`,auteur:who()});
    else if(x.statut!==row.statut)await sb.from('cc_notes').insert({client_id:cid,type:'note',texte:`Correspondance ${row.organisme} (${row.objet||row.type}) : ${x.statut} → ${row.statut}`,auteur:who()});
    notify('Correspondance enregistrée');CORV=null;await load()}
  catch(e){msg.textContent=e.message||String(e);msg.className='msg err';$('corSave').disabled=false}}
document.addEventListener('change',e=>{if(e.target.id!=='corF')return;CORFILES=[...e.target.files];$('corIA').disabled=!CORFILES.length;if(CORFILES.length&&!CORD?.id)corLireIA()});
document.addEventListener('input',e=>{if(e.target.id!=='corQ')return;CORQ=e.target.value;const p=e.target.selectionStart;rCorr();const q=$('corQ');q.focus();q.setSelectionRange(p,p)});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-corv],[data-corf],[data-corfile],[data-cordelf],#corBack,#corSave,#corDel,#corIA');if(!b)return;const ds=b.dataset;
  const reRender=()=>TAB==='corr'?rCorr():fCorr();
  if(ds.corv){e.preventDefault();CORV=ds.corv;reRender();window.scrollTo(0,0);return}
  if(ds.corf){CORF=ds.corf;rCorr();return}
  if(ds.corfile){e.preventDefault();const w=window.open('','_blank');const{data,error}=await sb.storage.from('documents').createSignedUrl(ds.corfile,300);if(error||!data?.signedUrl){w?.close();notify('Ouverture impossible : '+(error?.message||''),1);return}w.location=data.signedUrl;return}
  if(ds.cordelf!=null&&CORD?.id){if(!confirm('Retirer ce fichier de la correspondance?'))return;const F=[...(CORD.fichiers||[])],[f]=F.splice(+ds.cordelf,1);const{error}=await sb.from('cc_correspondances').update({fichiers:F}).eq('id',CORD.id);if(error){notify(error.message,1);return}await sb.storage.from('documents').remove([f.path]).catch(()=>{});await load();return}
  if(b.id==='corBack'){CORV=null;reRender();return}
  if(b.id==='corIA'){await corLireIA();return}
  if(b.id==='corSave'){await corSauver();return}
  if(b.id==='corDel'){if(!confirm('Supprimer cette correspondance et ses fichiers? C’est définitif.'))return;const x=CORD;await sb.storage.from('documents').remove((x.fichiers||[]).map(f=>f.path)).catch(()=>{});
    const{error}=await sb.from('cc_correspondances').delete().eq('id',x.id);if(error){notify(error.message,1);return}if(x.tache_id)await sb.from('cc_taches').update({statut:'fait',fait_le:instantISO()}).eq('id',x.tache_id).eq('statut','à faire');notify('Correspondance supprimée');CORV=null;await load()}});

