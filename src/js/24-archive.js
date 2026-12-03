/* ---------- archive PDF du dossier (fermeture d'exercice ou transfert au nouveau comptable) ---------- */
function fillArcEx(){const L=(C.ex||[]).slice().sort((a,b)=>a.deb.localeCompare(b.deb));$('arcEx').innerHTML=(L.length>1?'<option value="*">Tous les exercices</option>':'')+L.map(x=>`<option value="${esc(x.id)}"${x.id===(C.arcSugg&&L.some(y=>y.id===C.arcSugg)?C.arcSugg:C.exCur)?' selected':''}>${esc(exLbl(x))}${x.statut==='ferme'?' · fermé':''}</option>`).join('')||'<option value="">Aucun exercice</option>'}
async function captureDl(fn){const out=[],orig=downloads;downloads={save:async o=>{out.push(o)}};try{await fn()}finally{downloads=orig}return out}
async function arcBuild(exIds,withData,say){const orig=C.exCur,files=[],REPS=[['bs','01_Bilan'],['is','02_Etat_des_resultats'],['tb','03_Balance_de_verification'],['gl','04_Grand_livre'],['jr','05_Journal_general'],['tx','06_TPS-TVQ_sommaire'],['txd','07_TPS-TVQ_detail']];
  const keepREP=REP,keepF=$('repFrom').value,keepT=$('repTo').value,keepAcc=$('repAcc').value;let n=0;
  try{await loadInv();const hasInv=INV.length>0;let hasPay=false;try{await loadPay();hasPay=PAY.length>0}catch(e){}
    for(const id of exIds){useEx(id,true);const x=curEx(),dir=`${x.deb}_au_${x.fin}`;LED=null;$('repFrom').value=x.deb;$('repTo').value=x.fin;$('repAcc').value='';
      const list=[...REPS,...(hasPay?[['das','08_DAS']]:[]),...(hasInv?[['ar','09_Comptes_clients'],['ap','10_Comptes_fournisseurs']]:[])];
      for(const[r,nm]of list){say(`${exLbl(x)} : ${nm.slice(3).replace(/_/g,' ')}…`);REP=r;await runRep(!LED);const got=await captureDl(()=>$('repPdf').onclick());if(got[0])files.push([`${dir}/${nm}.pdf`,got[0].data]);n++}
      if(await loadMis()){for(const[k,nm]of[['ef','11_Etats_financiers'],['let','12_Lettre_de_mission'],['dec','13_Declaration_de_la_direction'],['wp','14_Dossier_de_travail']]){say(`${exLbl(x)} : mission (${nm.slice(3).replace(/_/g,' ')})…`);const got=await captureDl(()=>misPdf(k,document.createElement('button')));if(got[0])files.push([`${dir}/Mission_de_compilation/${nm}.pdf`,got[0].data])}}}
    if(withData){say('Données du dossier…');LED=await loadLedger();const PL=Object.fromEntries(PLAN);const c2=v=>(v/100).toFixed(2).replace('.',',');const q=v=>{v=String(v??'');return /[;"\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v};
      const rows=['Date;Référence;Description;Compte;Nom du compte;Débit;Crédit'];LED.slice().sort((a,b)=>a.date.localeCompare(b.date)).forEach(e=>e.lines.forEach(([a,v])=>{if(v)rows.push([e.date,e.ref,e.desc,a,PL[a]||'',v>0?c2(v):'',v<0?c2(-v):''].map(q).join(';'))}));
      files.push(['Donnees/grand-livre-complet.csv','﻿'+rows.join('\r\n')]);files.push(['Donnees/plan-comptable.csv','﻿Compte;Nom\r\n'+PLAN.map(([n,t])=>q(n)+';'+q(t)).join('\r\n')]);
      const one={format:'tenue-livres-v1',date:new Date().toISOString(),clients:[{id:C.id,data:JSON.parse(JSON.stringify(C))}]};
      for(const sub of SUBS){if(local){const src=sub==='periodes'?LOCAL.periodes:sub==='ecritures'?(LOCAL.je||{}):sub==='missions'?(LOCAL.mis||{}):sub==='paies'?(LOCAL.pay||{}):(LOCAL.inv||{});one.clients[0][sub]=Object.entries(src).filter(([k])=>k.startsWith(C.id+'/')).map(([k,v])=>({id:k.split('/')[1],data:v}))}
        else one.clients[0][sub]=(await db.collection('clients').doc(C.id).collection(sub).get()).docs.map(d=>({id:d.id,data:d.data()}))}
      files.push(['Donnees/dossier-importable.json',JSON.stringify(one)])}
    try{say('Piste de vérification…');await audFlush();const A=(await audLire()).sort((a,b)=>a.le.localeCompare(b.le));if(A.length){const q=v=>{v=String(v??'');return /[;"\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v};files.push(['Piste_de_verification.csv','\ufeffQuand;Qui;Quoi;Détail\r\n'+A.map(e=>[e.le,e.qui,e.quoi,e.detail].map(q).join(';')).join('\r\n')])}}catch(e){}
    if(window.tlFichiers){const L=[];try{const per=local?Object.entries(LOCAL.periodes).filter(([k])=>k.startsWith(C.id+'/')).map(([,v])=>v):(await db.collection('clients').doc(C.id).collection('periodes').get()).docs.map(d=>d.data());
        per.forEach(p=>(p.tx||[]).forEach(t=>(t.pj||[]).forEach(f=>L.push([`Pieces_jointes/${t.date} ${t.desc.replace(/[^\w .-]+/g,'_').slice(0,40)} - ${f.n.replace(/[^\w .-]+/g,'_')}`,f.c]))));(await loadJe()).forEach(j=>(j.pj||[]).forEach(f=>L.push([`Pieces_jointes/${j.date} ecriture ${String(j.ref||'').replace(/[^\w-]+/g,'_')} - ${f.n.replace(/[^\w .-]+/g,'_')}`,f.c])))}catch(e){}
      for(const[k,[n,c]]of L.entries()){say(`Pièces jointes : ${k+1} sur ${L.length}…`);try{files.push([n,await window.tlFichiers.lire(c)])}catch(e){}}}
    files.push(['LISEZMOI.txt',`ARCHIVE DU DOSSIER — ${C.nom}\nProduite le ${new Date().toLocaleDateString('fr-CA')} par Boujrad CPA Inc.\n\nUn dossier par exercice, avec les rapports en PDF (prêts à imprimer) et, s'il y a lieu, le dossier de la mission de compilation.\n${withData?`\nDonnees/grand-livre-complet.csv : toutes les écritures comptables (s'ouvre dans Excel; s'importe dans tout logiciel comptable).\nDonnees/plan-comptable.csv : le plan comptable.\nDonnees/dossier-importable.json : le dossier complet dans un format ouvert, pour le reprendre dans le logiciel de Boujrad CPA Inc. ou le convertir pour un autre logiciel.\n`:''}`])}
  finally{useEx(orig,true);REP=keepREP;$('repFrom').value=keepF;$('repTo').value=keepT;$('repAcc').value=keepAcc;LED=null}
  return files}
$('arcGo').onclick=async()=>{const b=$('arcGo'),say=t=>$('arcMsg').textContent=t,v=$('arcEx').value;if(!v){say('Définissez d’abord un exercice dans Réglages.');return}
  const ids=v==='*'?(C.ex||[]).slice().sort((a,c)=>a.deb.localeCompare(c.deb)).map(x=>x.id):[v];b.disabled=true;
  try{const files=await arcBuild(ids,$('arcData').checked,say);say('Compression…');await loadScript('https://cdn.jsdelivr.net/npm/@zip.js/zip.js@2.7.52/dist/zip.min.js');zip.configure({useWebWorkers:false});
    const pw=$('arcPw').value;const w=new zip.ZipWriter(new zip.Uint8ArrayWriter(),pw?{password:pw,encryptionStrength:3}:{});
    for(const[n,d]of files)await w.add(n,typeof d==='string'?new zip.TextReader(d):new zip.Uint8ArrayReader(d instanceof Uint8Array?d:new Uint8Array(d)));
    const data=await w.close(),name=`${C.nom}_archive_${v==='*'?'tous_les_exercices':(C.ex||[]).find(x=>x.id===v)?.fin||''}.zip`.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.-]+/g,'_');
    if(downloads)await downloads.save({filename:name,data});else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/zip'}));a.download=name;document.body.appendChild(a);a.click();a.remove()}
    say(`${files.length} fichier(s) dans l’archive.`);notify(`Archive du dossier téléchargée (${files.filter(f=>f[0].endsWith('.pdf')).length} PDF)`)}
  catch(e){say(e?.code==='declined'?'Téléchargement annulé.':'Archive impossible : '+(e?.message||'réessayez.'));notify('Archive impossible',1)}b.disabled=false};

/* ---------- réponses du client : import du fichier Excel rempli et reclassement ---------- */
let ANS=[];
const ansCents=v=>{let x=String(v??'').replace(/[\s  $]/g,'');if(!x)return null;if(/,\d{1,2}$/.test(x))x=x.replace(/\./g,'').replace(',','.');else x=x.replace(/,/g,'');const n=parseFloat(x);return isNaN(n)?null:Math.round(Math.abs(n)*100)};
const ansDate=v=>{const t=String(v||'').trim();let m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;m=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);if(m){const y=m[3].length===2?'20'+m[3]:m[3];return `${y}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`}return t};
async function ansCandidates(){/* transactions encore au transitoire : relevés (période + rang) et écritures */
  let L=[];if(local)L=Object.entries(LOCAL.periodes).filter(([k])=>k.startsWith(C.id+'/')).map(([,v])=>v);else{const q=await db.collection('clients').doc(C.id).collection('periodes').get();L=q.docs.map(d=>d.data())}
  /* compte en US$ : la demande de précisions montre le montant en $ CA du grand livre (taux de la Banque du Canada, ou montant réel du virement) */
  const U=new Set(L.map(p=>p.src).filter(s=>devOf(s)==='USD'));if(U.size){const ds=L.filter(p=>U.has(p.src)).flatMap(p=>(p.tx||[]).map(t=>t.date)).sort();if(ds.length)await tauxAssurer(ds[0],ds[ds.length-1])}
  const out=[];L.forEach(p=>{const src=(P&&!P.multi&&P.mois===p.mois&&P.src===p.src)?P:p;(src.tx||[]).forEach((x,i)=>{const t={...x};classify(t,p.src);if(isTr(t)&&!lk(t.date)){const us=U.has(p.src),r=us&&t.cad==null?tauxDe(t.date):null,cad=!us?t.amt:t.cad!=null?t.cad:r?Math.round(t.amt*r):t.amt;
    out.push({kind:'rel',pid:p.mois+'_'+p.src,mois:p.mois,src:p.src,i,date:t.date,desc:t.desc,c:Math.abs(cad),cu:us?Math.abs(t.amt):null,sortie:t.amt<0})}})});
  (await loadJe()).forEach(j=>(j.lines||[]).forEach((l,k)=>{if(l.a===C.tr&&!lk(j.date)){const v=(l.d||0)-(l.c||0);out.push({kind:'je',id:j.id,k,date:j.date,desc:j.desc||j.ref||'',c:Math.abs(v),sortie:v>0})}}));return out}
async function ansRead(f){const rows=/\.xlsx?$/i.test(f.name)?await readXlsx(f):parseCSV(decode(await f.arrayBuffer()));
  const h=rows.findIndex(r=>r.some(c=>/^date$/i.test(c.trim()))&&r.some(c=>/montant/i.test(c)));if(h<0)throw new Error('En-têtes introuvables : utilisez le fichier envoyé au client.');
  const H=rows[h].map(c=>norm(c)),col=re=>H.findIndex(c=>re.test(c));
  const ci={date:col(/^DATE$/),type:col(/^TYPE$/),mt:col(/MONTANT/),desc:col(/DESCRIPTION/),expl:col(/S.?AGIT|PRECISION|EXPLICATION/),fac:col(/FACTURE/)};
  const usd=d=>{const m=String(d||'').match(/\[\s*-?\s*([\d\s  .,]+?)\s*US\$/);return m?ansCents(m[1]):null};
  return rows.slice(h+1).map(r=>({date:ansDate(r[ci.date]),type:r[ci.type]||'',c:ansCents(r[ci.mt]),cu:usd(r[ci.desc]),desc:r[ci.desc]||'',expl:(ci.expl>=0?r[ci.expl]:'')||'',fac:ci.fac>=0?r[ci.fac]||'':''})).filter(x=>x.date&&x.c)}
function ansRender(){const n=ANS.filter(a=>a.m&&a.expl.trim()).length,nm=ANS.filter(a=>!a.m).length;
  $('ansOut').innerHTML=`<p class="note" style="margin:0 0 8px">${ANS.length} ligne(s) lue(s) · <strong>${n}</strong> avec une explication à classer${nm?` · ${nm} introuvable(s) au compte transitoire (déjà classée(s) ou montant différent)`:''}.</p>
    <table class="rep" style="width:100%;min-width:980px;table-layout:fixed"><colgroup><col style="width:96px"><col style="width:100px"><col style="width:24%"><col style="width:30%"><col><col style="width:56px"></colgroup><thead><tr><th>Date</th><th class="num">Montant</th><th>Description</th><th>Explication du client</th><th>Compte</th><th>Taxes</th></tr></thead><tbody>${ANS.map((a,i)=>`<tr${a.m?'':' style="opacity:.5"'}><td style="white-space:nowrap">${esc(a.date)}</td><td class="num" style="white-space:nowrap">${a.m&&a.m.sortie?'-':''}${(a.c/100).toLocaleString('fr-CA',{minimumFractionDigits:2})}</td><td>${esc(a.desc)}</td>
      <td>${a.expl?esc(a.expl):'<span class="note">— pas de réponse —</span>'}${/^o/i.test(a.fac)?' <span class="note">· facture jointe</span>':''}</td>
      <td>${a.m&&a.expl.trim()?`<select data-ans="${i}" style="width:100%"><option value="">— garder au transitoire —</option>${PLAN.filter(([n,t])=>n!==C.tr&&!isHeader(n,t)).map(([n,t])=>`<option value="${esc(n)}"${a.acct===n?' selected':''}>${esc(n+' '+t)}</option>`).join('')}</select>${a.ai?'<br><span class="note">Proposé par l’IA</span>':''}`:a.m?'':'<span class="note">Introuvable</span>'}</td>
      <td>${a.m&&a.expl.trim()?`<input type="checkbox" data-anst="${i}"${a.tax?' checked':''} title="TPS/TVQ incluses">`:''}</td></tr>`).join('')}</tbody></table>`;
  $('ansApply').hidden=!n;$('ansAi').hidden=!(n&&sampleFn)}
async function ansAi(){const L=ANS.map((a,i)=>({i,a})).filter(({a})=>a.m&&a.expl.trim());if(!L.length||!sampleFn)return;$('ansMsg').textContent='L’IA propose les comptes…';$('ansAi').disabled=true;
  try{const r=await sampleFn.json(`Tu aides un cabinet comptable québécois à faire la tenue de livres du client « ${C.nom} ». Plan comptable du client :\n${PLAN.map(p=>p.join(' ')).join('\n')}\n${iaProfil()?`\n${iaProfil()}\n`:''}${C.notes?`\nNotes du cabinet sur ce client : ${C.notes}\n`:''}\nLe client a expliqué les transactions bancaires suivantes. Pour chacune, donne le compte le plus approprié dans CE plan (numéro exact, jamais le compte transitoire ${C.tr}) et indique si la TPS et la TVQ s'appliquent (achat ou vente taxable au Québec). Si l'explication est insuffisante, compte = null.\n${L.map(({i,a})=>`${i}. ${a.m.sortie?'Sortie':'Entrée'} de ${(a.c/100).toFixed(2)} $ le ${a.date} · relevé : « ${a.desc} » · explication du client : « ${a.expl} »`).join('\n')}\nRéponds en JSON seulement : [{"i":numéro,"compte":"numéro ou null","taxable":true|false}]`);
    const ok=new Set(PLAN.map(p=>p[0]));let n=0;(Array.isArray(r)?r:[]).forEach(x=>{const a=ANS[x.i];const c=x.compte==null?null:String(x.compte);if(!a||!c||!ok.has(c)||c===C.tr)return;if(!a.acct){a.acct=c;a.tax=!!x.taxable;a.ai=true;n++}});
    $('ansMsg').textContent=n?`L’IA a proposé ${n} compte(s). Vérifiez-les, puis cliquez sur « Appliquer ».`:'L’IA n’a pas pu proposer de compte : choisissez-les dans la liste.';ansRender()}
  catch(e){$('ansMsg').textContent='Suggestion par l’IA impossible pour le moment : choisissez les comptes dans la liste.'}$('ansAi').disabled=false}
async function ansApply(){const L=ANS.filter(a=>a.m&&a.acct);if(!L.length){$('ansMsg').textContent='Choisissez au moins un compte.';return}
  const b=$('ansApply');b.disabled=true;$('ansMsg').textContent='Reclassement…';const why=a=>('Précision du client : '+a.expl.trim()).slice(0,140);
  try{if(P&&pTimer)savePerNow();await pWriting;const per=new Map();L.filter(a=>a.m.kind==='rel').forEach(a=>{(per.get(a.m.pid)||per.set(a.m.pid,[]).get(a.m.pid)).push(a)});
    for(const[pid,As]of per){if(P&&!P.multi&&P.mois+'_'+P.src===pid){As.forEach(a=>Object.assign(P.tx[a.m.i],{acct:a.acct,tax:!!a.tax,st:'manuel',why:why(a),unk:false}));savePer();savePerNow();continue}
      let doc;if(local)doc=LOCAL.periodes[C.id+'/'+pid];else{const q=await db.collection('clients').doc(C.id).collection('periodes').doc(pid).get();doc=q.exists?q.data():null}
      if(!doc)continue;As.forEach(a=>Object.assign(doc.tx[a.m.i],{acct:a.acct,tax:!!a.tax,st:'manuel',why:why(a),unk:false}));doc.todo=doc.tx.filter(aCl).length;doc.updated=new Date().toISOString();
      if(local)LOCAL.periodes[C.id+'/'+pid]=doc;else await db.collection('clients').doc(C.id).collection('periodes').doc(pid).set(doc)}
    const byJe=new Map();L.filter(a=>a.m.kind==='je').forEach(a=>{(byJe.get(a.m.id)||byJe.set(a.m.id,[]).get(a.m.id)).push(a)});
    for(const[id,As]of byJe){const j=JE.find(x=>x.id===id);if(!j)continue;const{id:_,...d}=j;d.lines=d.lines.map((l,k)=>{const a=As.find(x=>x.m.k===k);return a?{...l,a:a.acct}:l});d.desc=(d.desc||'')+(d.desc?' · ':'')+'précisé par le client';d.updated=new Date().toISOString();
      if(local){LOCAL.je[C.id+'/'+id]=d}else await(await jeCol()).doc(id).set(d)}
    C.demandes=[...(C.demandes||[])];const last=C.demandes.at(-1);if(last)last.repondu=new Date().toISOString();saveClient();LED=null;if(P?.multi)await openRange();
    const dl=$('ansDlg');dl.close?dl.close():dl.removeAttribute('open');notify(`${L.length} transaction(s) reclassée(s) à partir des réponses du client`);
    if(tab==='home')renderHome().catch(()=>{});else if(typeof render==='function')render()}
  catch(e){$('ansMsg').textContent='Reclassement impossible : '+(e?.message||'réessayez.');notify('Reclassement impossible',1)}b.disabled=false}
function openAns(){const d=$('ansDlg');if($('ansTr'))$('ansTr').textContent=C.tr+' '+(accName(C.tr)||'');ANS=[];$('ansOut').innerHTML='';$('ansMsg').textContent='';$('ansFile').value='';$('ansApply').hidden=$('ansAi').hidden=true;d.showModal?d.showModal():d.setAttribute('open','')}
document.addEventListener('click',e=>{if(e.target.closest('[data-ansimp]')){e.preventDefault();openAns()}});
$('ansClose').onclick=()=>{const d=$('ansDlg');d.close?d.close():d.removeAttribute('open')};
$('ansFile').onchange=e=>{const f=e.target.files[0];if(f)ansCharger(f)};
async function ansCharger(f){$('ansMsg').textContent='Lecture du fichier…';
  try{const rows=await ansRead(f),cand=await ansCandidates();ANS=rows.map(r=>{const sortie=/retrait|sortie|debit/i.test(norm(r.type));const pool=cand.filter(c=>!c.used&&c.date===r.date&&(Math.abs(c.c-r.c)<=2||(r.cu&&c.cu===r.cu))&&(!r.type||c.sortie===sortie));const m=pool.find(c=>norm(c.desc)===norm(r.desc))||pool[0]||null;if(m)m.used=true;return{...r,m,acct:'',tax:false}});
    $('ansMsg').textContent='';ansRender();if(sampleFn&&ANS.some(a=>a.m&&a.expl.trim()))ansAi()}
  catch(err){$('ansMsg').textContent=err?.message||'Lecture du fichier impossible.'}}
$('ansOut').addEventListener('change',e=>{const i=e.target.dataset.ans??e.target.dataset.anst;if(i==null)return;const a=ANS[+i];if(e.target.dataset.ans!=null){a.acct=e.target.value;a.ai=false}else a.tax=e.target.checked});
$('ansAi').onclick=ansAi;$('ansApply').onclick=ansApply;

