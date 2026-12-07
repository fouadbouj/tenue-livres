/* ---------- discussion avec l'IA ---------- */
let PROP=null;
function renderChat(){const L=C.chat||[];
  $('chatLog').innerHTML=(L.length?L:[{who:'ai',text:'Dites-moi qui est le propriétaire, les employés, le locateur, les clients réguliers… Je créerai les règles pour ce dossier.'}]).map(m=>`<div class="bub ${m.who==='me'?'me':'ai'}">${esc(m.text)}</div>`).join('')+(PROP?propHtml():'');
  $('chatLog').scrollTop=1e6;$('chatPanel').hidden=!!window.ASSISTANT&&!!sampleFn;$('chatGo').disabled=!sampleFn;if(!sampleFn)$('chatMsg').textContent='L’IA n’est pas disponible dans cette vue.'}
function propHtml(){const p=PROP;let h='<div class="bub ai"><strong>Proposition</strong><div class="prop">';
  p.nc.forEach((a,i)=>h+=`<label><input type="checkbox" data-nc="${i}" checked> Nouveau compte ${esc(a.numero)} ${esc(a.nom)} (à créer aussi dans Sage)</label>`);
  p.rg.forEach((x,i)=>h+=`<label><input type="checkbox" data-rg="${i}" checked> « ${esc(x.p)} »${x.s!=='les deux'?` (${x.s==='sortie'?'sorties':'entrées'})`:''} → ${esc(x.a)} ${esc(PLAN.find(q=>q[0]===x.a)?.[1]||p.nc.find(n=>n.numero===x.a)?.nom||'')}${x.t?', taxable':''}${x.d?` à partir du ${esc(x.d)}`:''} <span class="why">· ${x.n} transaction(s) ce mois-ci</span></label>`);
  if(p.note)h+=`<label><input type="checkbox" data-note checked> Retenir dans les notes : ${esc(p.note)}</label>`;
  return h+'</div><div class="row" style="margin-top:8px"><button type="button" class="sm pri" id="propOk">Appliquer</button><button type="button" class="sm" id="propNo">Ignorer</button></div></div>'}
$('chatLog').addEventListener('click',e=>{if(e.target.id==='propNo'){PROP=null;renderChat()}if(e.target.id!=='propOk'||!PROP)return;
  const box=$('chatLog'),on=sel=>box.querySelector(sel)?.checked;const p=PROP;PROP=null;let nr=0,nm=0;
  p.nc.forEach((a,i)=>{if(on(`[data-nc="${i}"]`)&&!PLAN.some(x=>x[0]===a.numero))addAccount(a.numero,a.nom)});
  const added=[];p.rg.forEach((x,i)=>{if(!on(`[data-rg="${i}"]`)||!PLAN.some(q=>q[0]===x.a))return;C.rules=(C.rules||[]).filter(r=>!(r.p===x.p&&(r.s||'les deux')===x.s&&(r.d||'')===(x.d||'')));C.rules.push(x.d?{p:x.p,a:x.a,t:x.t,s:x.s,d:x.d}:{p:x.p,a:x.a,t:x.t,s:x.s});added.push(x);nr++});
  if(p.note&&on('[data-note]'))C.notes=((C.notes||'')+'\n'+p.note).trim();
  if(P)P.tx.forEach(t=>{if((t.st==='transit'||t.st==='suggere'||t.st==='auto')&&added.some(x=>has(norm(t.desc),x.p))){const o=t.acct+t.tax;t.st='transit';classify(t);if(t.st==='auto'&&t.acct+t.tax!==o)nm++}});LED=null;
  C.chat=[...(C.chat||[]),{who:'ai',text:`Appliqué : ${nr} règle(s)${nm?`, ${nm} transaction(s) reclassée(s) ce mois-ci`:''}.`}].slice(-20);
  saveClient();renderRules();renderSettings();renderChat();render();if(P&&P.tx.length)savePer()});
$('chatForm').onsubmit=async e=>{e.preventDefault();const text=$('chatIn').value.trim();if(!text||!sampleFn)return;
  if(window.ASSISTANT){$('chatIn').value='';window.ASSISTANT.demander(text);return}
  C.chat=[...(C.chat||[]),{who:'me',text}].slice(-20);$('chatIn').value='';PROP=null;renderChat();$('chatGo').disabled=true;$('chatMsg').textContent='L’IA réfléchit…';
  const descs=[...new Map((P?P.tx:[]).map(t=>[t.desc,t])).values()].slice(0,120).map(t=>`${t.desc} | ${(t.amt/100).toFixed(2)}`).join('\n');
  try{const r=await sampleFn.json(`Tu es l'assistant de tenue de livres d'un cabinet comptable québécois pour le client « ${C.nom} ».
Plan comptable :\n${PLAN.map(p=>p.join(' ')).join('\n')}
Règles actuelles : ${(C.rules||[]).map(r=>`${r.p}→${r.a}${r.t?' taxable':''}${r.d?' depuis '+r.d:''}${r.s&&r.s!=='les deux'?' ('+r.s+')':''}`).join(' ; ')||'aucune'}
Notes : ${C.notes||'aucune'}
Descriptions bancaires de la période ouverte (description | montant, négatif = sortie) :\n${descs||'(aucune)'}
Conversation récente :\n${(C.chat||[]).slice(-8,-1).map(m=>(m.who==='me'?'Comptable : ':'IA : ')+m.text).join('\n')}

Message du comptable : ${text}

Transforme ses explications en règles de classement. Une règle = motif (mots en MAJUSCULES sans accents tels qu'ils apparaissent dans les descriptions bancaires, le plus précis possible, ex. « FARAZ » ou « MARIE ROY » ; regarde comment les noms sont écrits dans les descriptions ci-dessus), compte (numéro exact du plan), sens ("sortie", "entree" ou "les deux"), taxable (true/false ; un particulier non inscrit = false), depuis (date AAAA-MM-JJ à partir de laquelle la règle s'applique, ex. « Marta charge les taxes depuis janvier » → même motif et compte, taxable true, depuis la date ; sinon omets-le ; une règle avec date a priorité sur la même règle sans date). Si aucun compte du plan ne convient (ex. avance à l'actionnaire, prêt de l'actionnaire), propose-le dans nouveaux_comptes avec un numéro libre cohérent avec le plan et utilise ce numéro dans la règle. Si les descriptions ne contiennent pas les noms (ex. seulement « VIREMENT INTERAC »), dis-le clairement : la règle ne pourra pas les attraper. note = un fait durable sur le client à retenir (une phrase) ou "". reponse = 1 à 3 phrases en français québécois simple, sans répéter la liste des règles.
Réponds uniquement en JSON : {"reponse":"...","regles":[{"motif":"FARAZ","compte":"2650","sens":"les deux","taxable":false,"depuis":null}],"nouveaux_comptes":[{"numero":"2650","nom":"Avances de l'actionnaire"}],"note":"..."}`,{modelTier:'complex'});
    const nc=(Array.isArray(r?.nouveaux_comptes)?r.nouveaux_comptes:[]).map(a=>({numero:String(a.numero||'').trim(),nom:String(a.nom||'').trim().slice(0,60)})).filter(a=>/^[0-9A-Za-z-]{3,12}$/.test(a.numero)&&a.nom);
    const valid=new Set([...PLAN.map(p=>p[0]),...nc.map(a=>a.numero)]);
    const rg=(Array.isArray(r?.regles)?r.regles:[]).map(x=>{const p=norm(x.motif).replace(/[^A-Z0-9 &'-]/g,' ').replace(/\s+/g,' ').trim();const s=x.sens==='sortie'||x.sens==='entree'?x.sens:'les deux';
      const dd_=toISO(String(x.depuis||''))||'';return {p,a:String(x.compte||''),t:!!x.taxable,s,d:dd_,n:(P?P.tx:[]).filter(t=>has(norm(t.desc),p)&&(!dd_||t.date>=dd_)&&(s==='les deux'||(s==='sortie'?t.amt<0:t.amt>0))).length}}).filter(x=>x.p.length>=3&&valid.has(x.a));
    const note=String(r?.note||'').trim().slice(0,300);
    C.chat=[...C.chat,{who:'ai',text:String(r?.reponse||'Voici ce que je propose.').slice(0,800)}].slice(-20);
    PROP=(rg.length||note||nc.length)?{rg,nc:nc.filter(a=>rg.some(x=>x.a===a.numero)&&!PLAN.some(p=>p[0]===a.numero)),note}:null;
    $('chatMsg').textContent='';saveClient();
  }catch(err){C.chat=[...C.chat,{who:'ai',text:err.code==='rate_limited'?'Trop de demandes, réessayez dans une minute.':'Je n’ai pas pu répondre pour le moment.'}];$('chatMsg').textContent=''}
  $('chatGo').disabled=false;renderChat()};
$('chatIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))$('chatForm').requestSubmit()});

/* ---------- effacer ---------- */
const arm={};function confirm2(btn,label,fn){if(arm[btn.id||btn.dataset.del]){delete arm[btn.id||btn.dataset.del];fn();return}
  const k=btn.id||btn.dataset.del;arm[k]=1;const old=btn.textContent;btn.textContent='Cliquez encore pour confirmer';setTimeout(()=>{if(arm[k]){delete arm[k];btn.textContent=old}},5000)}
async function delPeriod(pid){if(monthLocked(pid.slice(0,7))){msg('Ce mois touche un exercice fermé : rouvrez l’exercice pour le modifier.',true);throw new Error('lock')}if(local){delete LOCAL.periodes[C.id+'/'+pid];return}await pWriting;await db.collection('clients').doc(C.id).collection('periodes').doc(pid).delete()}
$('pRev').onclick=()=>{if(!P)return;if(P.revise){if(!confirm('Retirer la révision de ce mois?'))return;audit('Révision retirée',`${moisLbl(P.mois)} · ${P.src}`);P.revise=null}
  else{const ouv=P.tx.filter(aCl).length;if(ouv&&!confirm(`${ouv} transaction(s) encore à classer. Marquer le mois révisé quand même?`))return;P.revise={le:new Date().toISOString(),par:(document.getElementById('whoE')?.textContent||'').trim()};audit('Mois révisé',`${moisLbl(P.mois)} · ${P.src} ${accName(P.src)}`)}
  savePer();revUI()};
$('pClear').onclick=e=>confirm2(e.currentTarget,'',async()=>{if(!P)return;clearTimeout(pTimer);pTimer=null;const pid=P.mois+'_'+P.src;
  try{audit('Période vidée',`${moisLbl(P.mois)} · ${P.src} ${accName(P.src)} · ${P.tx.length} transaction(s) retirée(s)`);await delPeriod(pid);P.tx=[];P.statut='en cours';AIITEMS=[];idFilter=null;render();msg(`Période ${moisLbl(P.mois)} vidée. Vous pouvez redéposer le relevé.`);setSave('Enregistré')}catch(err){msg('Effacement impossible pour le moment.',true)}
  $('pClear').textContent='Vider cette période'});
$('plist').addEventListener('click',e=>{const b=e.target.closest('button[data-del]');if(!b)return;e.stopPropagation();
  confirm2(b,'',async()=>{try{await delPeriod(b.dataset.del);if(P&&!P.multi&&P.mois+'_'+P.src===b.dataset.del){P.tx=[];P.statut='en cours';render()}loadPeriods()}catch(err){b.textContent='Erreur'}})},true);
$('wipe').onclick=e=>confirm2(e.currentTarget,'',async()=>{if(!estCPA()){$('wipeMsg').textContent='Réservé au CPA.';return}if((C.ex||[]).some(x=>x.statut==='ferme')){$('wipeMsg').textContent='Des exercices sont fermés : rouvrez-les avant de tout effacer.';return}clearTimeout(pTimer);pTimer=null;$('wipeMsg').textContent='Effacement…';
  try{let ids=[];if(local)ids=Object.keys(LOCAL.periodes).filter(k=>k.startsWith(C.id+'/')).map(k=>k.slice(C.id.length+1));
    else{const sn=await db.collection('clients').doc(C.id).collection('periodes').get();ids=sn.docs.map(d=>d.id)}
    for(const id of ids)await delPeriod(id);
    /* relevés de la conciliation (soldes de début et de fin, relevés en attente, points de conciliation) : effacés eux aussi */
    const nSt=(C.stmts||[]).length;C.stmts=[];C.attenteSt=[];C.recPt={};
    if($('wipeRules').checked)C.rules=[];C.last='';saveClient();renderRules();LED=null;
    if(P){P.tx=[];P.statut='en cours'}AIITEMS=[];idFilter=null;render();
    $('wipeMsg').textContent=`${ids.length} période(s) et ${nSt} relevé(s) de conciliation effacé(s).${$('wipeRules').checked?' Règles apprises effacées.':''} Le dossier repart à zéro.`}
  catch(err){$('wipeMsg').textContent='Effacement impossible pour le moment.'}
  $('wipe').textContent='Effacer toutes les périodes'});

/* ---------- fin de période ---------- */
function openFinish(){if(!P||!P.tx.length)return;P.chk=P.chk||{};const K=P.chk;
  const un=usedNew(),todo=P.tx.filter(t=>t.st==='transit').length,sug=P.tx.filter(t=>t.st==='suggere').length,iss=exportIssues(P.tx,P.src);
  const ds=P.tx.map(t=>t.date).sort(),minD=ds[0],maxD=ds[ds.length-1];const[exD,exF]=exRange();const usesTr=P.tx.some(t=>t.acct===C.tr);
  $('finT').textContent=`Terminer ${P.multi&&P.to!==P.mois?moisLbl(P.mois)+' – '+moisLbl(P.to):moisLbl(P.mois)} · ${C.nom}`;
  const I=[];const it=(sec,id,auto,html)=>I.push({sec,id,auto,html});
  it('Dans l’application','plan',Array.isArray(C.sage)&&C.sage.length?true:null,`Plan comptable versé à partir du dossier Sage de ce client${Array.isArray(C.sage)&&C.sage.length?'':' <span class="why">(onglet Plan comptable)</span>'}`);
  it('Dans l’application','ex',null,exD?`Exercice <strong>${esc(exD)} au ${esc(exF)}</strong>, le même que dans Sage`:`Exercice entré dans Réglages <span class="bad-b">(manquant)</span>`);
  it('Dans l’application','fmt',C.dfmt==='yy'||C.dfmt==='yyyy',C.dfmt==='yy'||C.dfmt==='yyyy'?'Format de date de l’import : <strong>mm-jj-aa</strong>':'Format de date : <span class="bad-b">doit être mm-jj-aa</span> <button type="button" class="sm" id="finFmt">Corriger</button>');
  it('Dans l’application','rev',!todo&&!sug?true:null,!todo&&!sug?'Révision terminée : rien au transitoire':`Il reste ${todo} transaction(s) au transitoire${sug?` et ${sug} suggestion(s) de l'IA`:''}. Cochez si c'est voulu (elles iront au ${esc(C.tr)}).`);
  it('Dans l’application','iss',!iss.length,!iss.length?'Aucune écriture que Sage refuserait':`<span class="bad-b">Sage refusera ${iss.length} écriture(s)</span> : ${iss.slice(0,4).map(esc).join(' ; ')}${iss.length>4?' …':''}`);
  it('Dans Sage','ses',null,`Date de session au moins le <strong>${esc(maxD)}</strong> <span class="why">(Configuration &gt; Paramètres &gt; Entreprise &gt; Informations)</span>`);
  it('Dans Sage','old',null,`Transaction la plus ancienne au plus tard le <strong>${esc(minD)}</strong>`);
  it('Dans Sage','exs',null,exD?`Début et fin d'exercice : <strong>${esc(exD)} au ${esc(exF)}</strong>`:'Début et fin d’exercice vérifiés');
  if(un.length)it('Dans Sage','acc',false,`<span class="bad-b">Créer ces comptes</span> avec le même numéro, comme comptes de détail : ${un.map(([n,t])=>esc(n+' '+t)).join(', ')} <button type="button" class="sm" id="finAcc">C'est fait</button>`);
  else it('Dans Sage','acc',true,'Aucun nouveau compte à créer');
  if(usesTr)it('Dans Sage','tr',null,`Le compte transitoire <strong>${esc(C.tr)} ${esc(accName(C.tr))}</strong> existe et est un compte de détail (pas un titre ni un total)`);
  it('Dans Sage','bak',null,'Sauvegarde faite (Fichier &gt; Sauvegarde)');
  it('Import','dl',K.dl?true:null,`Fichier téléchargé <strong>maintenant</strong> (${P.tx.length} écritures), pas un ancien fichier`);
  it('Import','imp',null,'Importé dans Sage (Fichier &gt; Importation/Exportation &gt; Importer des transactions &gt; journal général) et le sommaire indique <strong>« Transactions non lues : 0 »</strong>');
  it('Import','done',P.statut==='importée'?true:null,P.statut==='importée'?`Période marquée comme importée${P.exported?' le '+esc(P.exported):''}`:'Période marquée comme importée <button type="button" class="sm" id="finDone">Marquer maintenant</button>');
  const isOk=x=>x.auto===true||(x.auto===null&&K[x.id]);const n=I.filter(isOk).length;let sec='';
  $('finL').innerHTML=`<li style="list-style:none;margin-left:-20px"><div class="bar"><i style="width:${n/I.length*100}%"></i></div><span class="note">${n} sur ${I.length} étapes faites</span></li>`+I.map(x=>{const h=x.sec!==sec?`<li style="list-style:none;margin:8px 0 0 -20px;font-weight:800">${x.sec}</li>`:'';sec=x.sec;
    return h+`<li style="list-style:none;margin-left:-20px"><label style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" data-ck="${x.id}" ${isOk(x)?'checked':''} ${x.auto!==null?'disabled':''} style="margin-top:2px"><span>${x.html}${x.auto===true?' <span class="ok-b">✓ vérifié</span>':''}</span></label></li>`}).join('');
  $('finL').querySelectorAll('[data-ck]').forEach(c=>c.onchange=()=>{K[c.dataset.ck]=c.checked;savePer();openFinish()});
  $('finMsg').textContent=n<I.length?`Il reste ${I.length-n} étape(s) avant un import sans erreur.`:'Tout est prêt.';$('finDl').hidden=!downloads;
  if($('finAcc'))$('finAcc').onclick=()=>{un.forEach(([n])=>{if(!C.sage.includes(n))C.sage.push(n)});saveClient();render();openFinish()};
  if($('finFmt'))$('finFmt').onclick=()=>{C.dfmt='yy';saveClient();renderSettings();render();openFinish()};
  if($('finDone'))$('finDone').onclick=()=>{$('markDone').click();openFinish()};
  if(!$('finDlg').open){try{$('finDlg').showModal()}catch(e){$('finDlg').setAttribute('open','')}}}
$('finish').onclick=openFinish;$('finX').onclick=()=>$('finDlg').close();
$('finDl').onclick=async()=>{try{await downloads.save({filename:`${C.nom.replace(/[^\w-]+/g,'_')}_${P.mois}_${P.src}_sage50.txt`,data:sageBytes(buildFile())});P.chk=P.chk||{};P.chk.dl=1;savePer();openFinish();$('finMsg').textContent='Fichier enregistré.'}catch(e){$('finMsg').textContent='Téléchargement annulé ou refusé.'}};
$('finCp').onclick=async()=>{try{await navigator.clipboard.writeText(buildFile());P.chk=P.chk||{};P.chk.dl=1;savePer();openFinish();$('finMsg').textContent='Copié. Collez-le dans un fichier .txt (encodage ANSI).'}catch(e){$('finMsg').textContent='Copie refusée par le navigateur.'}};
let wasTodo=0;

/* ---------- export ---------- */
$('cp').onclick=async()=>{try{await navigator.clipboard.writeText(buildFile());$('exMsg').textContent='Copié. Collez-le dans un fichier .txt pour l’importer dans Sage.'}catch(e){$('exMsg').textContent='Copie refusée par le navigateur.'}};
$('dl').onclick=async()=>{try{await downloads.save({filename:`${C.nom.replace(/[^\w-]+/g,'_')}_${P.mois}_${P.src}_sage50.txt`,data:sageBytes(buildFile())});$('exMsg').textContent='Fichier enregistré.'}catch(e){$('exMsg').textContent='Téléchargement annulé ou refusé.'}};
$('markDone').onclick=()=>{const day=new Date().toLocaleDateString('fr-CA');P.statut='importée';P.exported=day;if(P.multi)P.parts.forEach(p=>{if(P.tx.some(t=>t._m===p.mois)){p.statut='importée';p.exported=day}});renderExport();savePer()};

