/* ---------- plan comptable ---------- */
function planFromRows(rows){const out=[];for(const r of rows){const i=r.findIndex(x=>/^\d{3,8}(-\d{1,4})?$/.test(String(x).trim()));if(i<0)continue;
  const name=r.slice(i+1).map(x=>String(x).trim()).find(x=>x&&!/^[\d.,\s-]+$/.test(x));if(name)out.push(String(r[i]).trim()+' '+name)}return out}
async function handlePlan(files){const f=files[0];if(!f)return;$('planMsg').textContent='Lecture…';
  try{let lines=[];
    if(/\.pdf$/i.test(f.name)){const pages=await pdfPages(f);lines=pages.join('\n').split('\n').map(l=>l.match(/^\s*(\d{3,8}(?:-\d{1,4})?)\s+[-–]?\s*(.+?)\s*$/)).filter(Boolean).map(m=>m[1]+' '+m[2].replace(/\s+(Actif|Passif|Capital|Revenu|Dépense|Charge|Total|Sous-total|Groupe|Compte)(\s.*)?$/i,'').trim())}
    else lines=planFromRows(await rowsOf(f));
    const seen=new Set();lines=lines.filter(l=>{const k=l.split(' ')[0];if(seen.has(k))return false;seen.add(k);return true});
    if(!lines.length){$('planMsg').textContent='Aucun compte reconnu dans ce fichier. Collez la liste à la main.';return}
    $('planTxt').value=lines.join('\n');planFromFile=true;$('planMsg').textContent=`${lines.length} comptes reconnus. Vérifiez puis cliquez sur « Enregistrer le plan ».`;
  }catch(e){$('planMsg').textContent='Lecture impossible de ce fichier.'}}
$('planFile').onchange=e=>{handlePlan([...e.target.files]);e.target.value=''};dropzone($('planDrop'),handlePlan);
$('planBase').onclick=()=>{const cur=parsePlanText($('planTxt').value),have=new Set(cur.map(p=>p[0])),names=new Set(cur.map(p=>norm(p[1])));
  const add=parsePlanText(DEF_PLAN).filter(([n,t])=>!have.has(n)&&!names.has(norm(t))&&!isHeader(n,t));const clash=parsePlanText(DEF_PLAN).filter(([n,t])=>have.has(n)&&!names.has(norm(t))&&!isHeader(n,t));
  if(!add.length){$('planMsg').textContent='Rien à ajouter : le plan contient déjà tous les comptes du plan de base.';return}
  $('planTxt').value=$('planTxt').value.replace(/\s*$/,'')+'\n'+add.map(p=>p.join(' ')).join('\n');$('planMsg').textContent=`${add.length} compte(s) ajouté(s) à la liste${clash.length?` (${clash.length} sauté(s) parce que leur numéro est déjà pris)`:''}. Vérifiez, puis cliquez sur Enregistrer le plan.`};
/* fusionner un compte dans un autre : transactions de tous les mois, écritures, règles, comptes liés; mois des exercices fermés laissés tels quels */
async function fusionnerCompte(de,vers){if(P&&pTimer)savePerNow();await pWriting;let nT=0,nJ=0,ferm=0;
  const per=local?Object.entries(LOCAL.periodes).filter(([k])=>k.startsWith(C.id+'/')).map(([k,v])=>[k,v]):(await db.collection('clients').doc(C.id).collection('periodes').get()).docs.map(d=>[d.id,d.data()]);
  for(const[k,doc]of per){const m=doc.mois||String(k).split('/').pop().slice(0,7);let ch=0;(doc.tx||[]).forEach(t=>{if(t.acct===de||t.fraisA===de){if(monthLocked(m)){ferm++;return}if(t.acct===de)t.acct=vers;if(t.fraisA===de)t.fraisA=vers;ch++}});if(!ch)continue;nT+=ch;doc.updated=new Date().toISOString();
    if(local)LOCAL.periodes[k]=doc;else await db.collection('clients').doc(C.id).collection('periodes').doc(k).set(doc);
    if(P&&!P.multi&&P.mois===doc.mois&&P.src===doc.src)P.tx=doc.tx}
  if(P&&P.multi){P.tx.forEach(t=>{if(t.acct===de&&!monthLocked(t.date.slice(0,7)))t.acct=vers;if(t.fraisA===de&&!monthLocked(t.date.slice(0,7)))t.fraisA=vers})}
  for(const j of await loadJe()){if(!(j.lines||[]).some(l=>l.a===de))continue;if(monthLocked(j.date.slice(0,7))){ferm++;continue}j.lines.forEach(l=>{if(l.a===de)l.a=vers});const{id,...d}=j;nJ++;
    if(local)LOCAL.je[C.id+'/'+id]=d;else await(await jeCol()).doc(id).set(d)}
  (C.rules||[]).forEach(r=>{if(r.a===de)r.a=vers});(C.links||[]).forEach(l=>{if(l.acct===de)l.acct=vers;if(l.perso===de)l.perso=vers});
  for(const k of['tr','tpsA','tvqA','tpsV','tvqV','src'])if(C[k]===de)C[k]=vers;
  if(!ferm){C.plan=parsePlanText(C.plan).filter(([n])=>n!==de).map(p=>p.join(' ')).join('\n');if(C.gifi)delete C.gifi[de];setPlan();fillSelects();$('planTxt').value=C.plan}
  saveClient();LED=null;if(P)render();audit('Comptes fusionnés',`${de} → ${vers} : ${nT} transaction(s), ${nJ} écriture(s)${ferm?`, ${ferm} laissée(s) (exercice fermé)`:''}`);return{nT,nJ,ferm}}
$('fuGo').onclick=e=>{const de=$('fuDe').value,vers=$('fuVers').value;if(!de||!vers||de===vers){$('fuMsg').textContent='Choisissez deux comptes différents.';return}
  confirm2(e.currentTarget,'',async()=>{$('fuMsg').textContent='Fusion en cours…';try{const r=await fusionnerCompte(de,vers);
    $('fuMsg').textContent=`${r.nT} transaction(s) et ${r.nJ} écriture(s) passées de ${de} à ${vers}.`+(r.ferm?` ${r.ferm} dans un exercice fermé laissées telles quelles : le compte ${de} reste au plan.`:` Le compte ${de} est retiré du plan.`)}catch(x){$('fuMsg').textContent='La fusion n’a pas pu se faire : '+(x.message||x)}})};
$('planSave').onclick=()=>{const before=PLAN.map(p=>p[0]);C.plan=$('planTxt').value;
  if(planFromFile)C.sage=parsePlanText(C.plan).map(p=>p[0]);else if(!Array.isArray(C.sage))C.sage=before;planFromFile=false;const sp=detectSpecial({...C,tr:'',tpsA:'',tvqA:'',tpsV:'',tvqV:''});
  for(const k of Object.keys(sp))if(sp[k])C[k]=sp[k];setPlan();fillSelects();if(!srcAccounts().some(p=>p[0]===C.src)||/CAISSE/.test(norm(accName(C.src))))C.src=banqueDef();$('pSrc').value=C.src;
  reclass();saveClient();renderRules();renderSettings();render();if(P&&P.tx.length)savePer();
  const miss=['tr','tpsA','tvqA'].filter(k=>!C[k]);
  const nw=newAccts();
  $('planMsg').textContent=`Plan enregistré : ${PLAN.length} comptes.`+(nw.length&&C.sage50?` À créer dans Sage avant l'import : ${nw.map(p=>p.join(' ')).join(', ')}.`:'')+(miss.length?' Choisissez le compte transitoire et les comptes de taxes dans Réglages.':` Transitoire ${C.tr}, CTI ${C.tpsA}, RTI ${C.tvqA}.`);
  $('cSub').textContent=`${PLAN.length} comptes au plan · ${(C.rules||[]).length} règles apprises · transitoire ${C.tr||'non défini'}`}

/* ---------- règles et paramètres ---------- */
function renderRules(){const R=C.rules||[];$('rCount').textContent=R.length;
  $('rules').innerHTML=R.length?R.map((r,i)=>[r,i]).sort((a,b)=>a[0].p.localeCompare(b[0].p)).map(([r,i])=>`<tr><td>${esc(r.p)}</td><td>${esc(r.a)} ${esc(accName(r.a))}${r.s&&r.s!=='les deux'?` <span class="pill">${r.s==='sortie'?'sorties':'entrées'} seulement</span>`:''}${r.d?` <span class="pill">à partir du ${esc(r.d)}</span>`:''}</td><td>${r.t?'Oui':'Non'}</td><td><button class="sm" data-p="${esc(r.p)}" data-i="${i}">Retirer</button></td></tr>`).join(''):'<tr><td colspan="4" class="empty">Aucune encore. Elles s’ajoutent quand vous classez une transaction à la main.</td></tr>';
  $('baseRules').innerHTML=baseResolved().map(r=>`<tr><td>${esc(r.p)}</td><td>${r.a?esc(r.a+' '+accName(r.a)):'<span class="why">aucun compte correspondant</span>'}</td><td>${r.t?'Oui':'Non'}</td></tr>`).join('')}
$('rules').onclick=e=>{const b=e.target.closest('button');const p=b?.dataset.p;if(p==null)return;const i=b.dataset.i!=null?+b.dataset.i:C.rules.findIndex(r=>r.p===p);if(i>=0)C.rules.splice(i,1);saveClient();reclass();renderRules();render();savePer()};
$('rAdd').onclick=()=>{const p=norm($('rP').value);if(!p)return;C.rules=(C.rules||[]).filter(r=>r.p!==p);C.rules.push({p,a:$('rA').value,t:$('rT').checked});$('rP').value='';saveClient();reclass();renderRules();render();savePer()};
function renderSettings(){renderExList();ouvShow();$('sEmail').value=C.email||'';$('sExD').value=C.exDeb||'';$('sExF').value=C.exFin||'';$('sNom').value=C.nom;$('sNotes').value=C.notes||'';$('sDesc').value=C.desc||'';$('sTx').checked=(C.profil?.tx??FICHE?.tps_tvq)!==false;$('sEmp').checked=!!(C.profil?.emp??FICHE?.employeur);$('sDescSrc').textContent=FICHE?.description&&!C.desc?'Description reprise de la fiche du client dans Gestion du cabinet : '+FICHE.description.slice(0,160):'';$('sDf').value=C.dfmt||'yy';$('sSage').checked=!!C.sage50;$('sMeth').value=C.methode||'';$('sMethNote').textContent=METH[methodeEff()];renderDev();for(const[id,k]of[['sTr','tr'],['sTpsA','tpsA'],['sTvqA','tvqA'],['sTpsV','tpsV'],['sTvqV','tvqV']])$(id).value=C[k]||''}
$('sSage').onchange=()=>{C.sage50=$('sSage').checked;sageUI();saveClient()};
const sageUI=()=>document.body.classList.toggle('nosage',!C?.sage50);
function renderDev(){const SA=srcAccounts().filter(([n,t])=>!isHeader(n,t));const box=$('sDevBox');if(!box)return;
  box.innerHTML=`<div class="f" style="margin:0">Devise des comptes de banque, de cartes et de paiement</div><p class="note" style="margin:2px 0 6px">Un compte en dollars US se concilie en US$; le grand livre le convertit en $ CA au taux quotidien de la Banque du Canada, et la réévaluation de fin d’exercice est proposée dans les régularisations.</p>`+
  SA.map(([n,t])=>`<label class="row" style="gap:8px;align-items:center;margin:3px 0"><select data-dev="${esc(n)}" style="width:auto"><option value="CAD">$ CA</option><option value="USD"${devOf(n)==='USD'?' selected':''}>$ US</option></select> ${esc(n+' '+t)}</label>`).join('')}
document.addEventListener('change',e=>{const s_=e.target.closest('[data-dev]');if(!s_||!C)return;const a=s_.dataset.dev;C.dev={...(C.dev||{})};C.dev[a]=s_.value;audit('Devise du compte',`${a} : ${s_.value}`);LED=null;saveClient();$('sMethNote').textContent=METH[methodeEff()]});
$('sMeth').onchange=()=>{$('sMethNote').textContent=METH[$('sMeth').value||methodeEff()]};

$('sSave').onclick=()=>{if(curEx()?.statut==='ferme'&&($('sExD').value!==C.exDeb||$('sExF').value!==C.exFin)){$('sMsg').textContent='Exercice fermé : ses dates ne peuvent pas changer.';return}C.exDeb=$('sExD').value;C.exFin=$('sExF').value;syncEx();C.nom=$('sNom').value.trim()||C.nom;C.desc=$('sDesc').value.trim();C.profil={...(C.profil||{}),tx:$('sTx').checked,emp:$('sEmp').checked};C.notes=$('sNotes').value;C.methode=$('sMeth').value;if(C.methode==='adeposer')adepAssurer();C.email=$('sEmail').value.trim().slice(0,200);C.dfmt=$('sDf').value;for(const[id,k]of[['sTr','tr'],['sTpsA','tpsA'],['sTvqA','tvqA'],['sTpsV','tpsV'],['sTvqV','tvqV']])C[k]=$(id).value;
  $('cName').textContent=C.nom;reclass();saveClient();fillExSel();render();if(P&&P.tx.length)savePer();$('sMsg').textContent='Enregistré.'};
let delArm=false;$('delC').onclick=async()=>{if(!estCPA()){$('delC').textContent='Réservé à un administrateur';setTimeout(()=>{$('delC').textContent='Supprimer ce dossier'},4000);return}if(!delArm){delArm=true;$('delC').textContent='Cliquez encore pour confirmer';setTimeout(()=>{delArm=false;$('delC').textContent='Supprimer ce dossier'},5000);return}
  /* on attend que la suppression soit vraiment enregistrée avant de revenir à la liste (sinon une erreur passait inaperçue) */
  delArm=false;$('delC').disabled=true;$('delC').textContent='Suppression…';C.deleted=true;
  try{if(local)LOCAL.clients[C.id]=cleanClient(C);else{await cWriting.catch(()=>{});await db.collection('clients').doc(C.id).set(cleanClient(C))}}
  catch(e){C.deleted=false;$('delC').disabled=false;$('delC').textContent='Supprimer ce dossier';alert('Suppression impossible : '+(e?.message||e));return}
  audit('Dossier supprimé',C.nom||'');const i=CLIENTS.findIndex(c=>c.id===C.id);if(i>=0)CLIENTS[i].deleted=true;$('delC').disabled=false;$('delC').textContent='Supprimer ce dossier';$('back').click();notifyListe&&notifyListe('Dossier supprimé')};
const notifyListe=t=>{const m=$('dbStatus');if(m){const v=m.textContent;m.textContent='✓ '+t;setTimeout(()=>{m.textContent=v},4000)}};

