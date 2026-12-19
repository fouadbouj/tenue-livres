/* ---------- historique du navigateur : le bouton Précédent reste dans la plateforme ---------- */
let NAVQ=false,PENDING=null;
const hashOf=()=>C?`#c=${encodeURIComponent(C.id)}&t=${tab}`+(tab==='rep'?`&r=${REP}`+($('repFrom').value?`&du=${$('repFrom').value}`:'')+($('repTo').value?`&au=${$('repTo').value}`:'')+(REP==='gl'&&$('repAcc').value?`&acc=${encodeURIComponent($('repAcc').value)}`:''):tab==='rev'&&mode==='m'&&$('pMois').value?`&m=${$('pMois').value}&s=${encodeURIComponent($('pSrc').value)}`:tab==='mis'&&MIS?`&ms=${mStep}`:''):'#';
/* l'entrée courante de l'historique suit les dates et options choisies, pour que Précédent ramène le rapport tel qu'il était */
function navReplace(){if(NAVQ||!C)return;try{history.replaceState(null,'',hashOf())}catch(e){}}
function navPush(){if(NAVQ)return;const h=hashOf();if(location.hash===h||(h==='#'&&!location.hash))return;try{history.pushState(null,'',h)}catch(e){}}
function parseHash(){const q=new URLSearchParams(location.hash.slice(1));return{c:q.get('c'),t:q.get('t')||'home',r:q.get('r'),du:q.get('du')||'',au:q.get('au')||'',acc:q.get('acc')||'',m:q.get('m'),s:q.get('s'),ms:q.get('ms')}}
async function navRest(h){if(h.t==='rev'&&h.m&&(!P||P.mois!==h.m||P.src!==h.s)){if(mode!=='m'){mode='m';document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.mode==='m'));$('lMois').hidden=false;$('lFrom').hidden=$('lTo').hidden=true}$('pMois').value=h.m;if([...$('pSrc').options].some(o=>o.value===h.s))$('pSrc').value=h.s;await openPeriod();return}
  if(h.t==='mis'&&h.ms&&h.ms!==mStep){mStep=h.ms;await renderMis();return}
  navRep(h)}
function navRep(h){if(h.t!=='rep'||!h.r)return;REP=h.r;document.querySelectorAll('[data-r]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.r===REP));if(h.du||!$('repFrom').value)$('repFrom').value=h.du;if(h.au||!$('repTo').value)$('repTo').value=h.au;$('repAccL').hidden=REP!=='gl';if(REP==='gl')$('repAcc').value=h.acc;repUI();runRep()}
window.addEventListener('popstate',async()=>{const h=parseHash(),{c,t}=h;NAVQ=true;
  try{if(!c){if(C)$('back').click()}else if(!C||C.id!==c){if(P)savePerNow();if(CLIENTS.some(x=>x.id===c)||local){await openClient(c);setTab(t);await navRest(h)}}else{if(tab!==t)setTab(t);await navRest(h)}}finally{NAVQ=false}});
{const h=parseHash();if(h.c)PENDING=h}
function savePerNow(){if(pTimer){clearTimeout(pTimer);pTimer=null;enforceLock(P);P.multi?flushMulti():savePerFlush(P)}}
function savePerFlush(p){const pid=p.mois+'_'+p.src;const snap={mois:p.mois,src:p.src,statut:p.statut||'en cours',exported:p.exported||'',chk:p.chk||{},verif:p.verif||{},...(p.revise?{revise:p.revise}:{}),tx:p.tx.map(txSer),n:p.tx.length,todo:p.tx.filter(aCl).length,updated:new Date().toISOString()};
  if(local){LOCAL.periodes[C.id+'/'+pid]=snap;return}const cid=C.id;pWriting=pWriting.then(()=>db.collection('clients').doc(cid).collection('periodes').doc(pid).set(snap)).catch(()=>{})}
function fillSelects(){
  const SA=srcAccounts();$('pSrc').innerHTML=SA.map(([n,t])=>`<option value="${esc(n)}">${esc(n+' '+t)}</option>`).join('');
  {const pref=SA.find(([n])=>n===C.src)||SA.find(([n,t])=>/COMPTE COURANT|COURANT|CHEQUE/.test(norm(t)))||SA.find(([n,t])=>/BANQUE|ENCAISSE/.test(norm(t)));if(pref)$('pSrc').value=pref[0]}
  $('rA').innerHTML=OPTS;['sTr','sTpsA','sTvqA','sTpsV','sTvqV'].forEach(id=>$(id).innerHTML='<option value="">—</option>'+OPTS);
  ['fuDe','fuVers'].forEach(id=>{const e=$(id);if(e)e.innerHTML='<option value="">—</option>'+OPTS});
}
async function openPeriod(){
  const mois=$('pMois').value,src=$('pSrc').value;if(!mois||!src){P=null;render();return}
  if(P&&pTimer)savePerNow();
  P={mois,src,tx:[],statut:'en cours'};render();
  let d=null;
  try{if(local)d=LOCAL.periodes[C.id+'/'+mois+'_'+src]||null;
    else{const s=await db.collection('clients').doc(C.id).collection('periodes').doc(mois+'_'+src).get();d=s.exists?s.data():null}}
  catch(e){msg('Impossible de lire cette période pour le moment.',true)}
  if(P.mois!==mois||P.src!==src)return;
  if(d){P.statut=d.statut;P.exported=d.exported;P.chk=d.chk||{};P.verif=d.verif||{};P.revise=d.revise||null;P.tx=(d.tx||[]).map(t=>({...t,id:++seq}));snapLock();reclass();if(autoMatch())savePer()}
  {const att=relAttente(src,mois);if(att.length){const r=mergeInto(P,att);LED=null;if(r.added){msg(`${r.added} transaction(s) mises de côté lors d’un relevé précédent (chevauchement d’exercice) ajoutées à ce mois.`);savePer()}}}
  if(!d)snapLock();
  idFilter=null;AIITEMS=[];PREV=[];
  try{const[y,m]=mois.split('-').map(Number);const pm=m===1?`${y-1}-12`:`${y}-${String(m-1).padStart(2,'0')}`;let pd=null;
    if(local)pd=LOCAL.periodes[C.id+'/'+pm+'_'+src]||null;else{const s=await db.collection('clients').doc(C.id).collection('periodes').doc(pm+'_'+src).get();pd=s.exists?s.data():null}
    if(pd&&P.mois===mois)PREV=(pd.tx||[]).filter(t=>t.amt<0&&t.st!=='transit').map(t=>({k:keyOf(t.desc),desc:t.desc,amt:t.amt}))}catch(e){}
  if(C.src!==src){C.src=src;saveClient()}
  msg(d?'':`Période vide. Déposez le relevé de ${moisLbl(mois)} pour le compte ${src}.`);
  render();if(tab==='rev')navPush();
}
let mode='m';
const openCur=()=>mode==='r'?openRange():openPeriod();
$('pOpen').onclick=()=>{openCur();pairPlus()};/* à l'ouverture : cherche aussi les virements entre comptes pas encore appariés (ex. relevé de carte versé après la banque) */$('pMois').onchange=openPeriod;$('pSrc').onchange=openCur;$('rFrom').onchange=openRange;$('rTo').onchange=openRange;
async function setMode(m){mode=m;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m));
  $('lMois').hidden=m==='r';$('lFrom').hidden=$('lTo').hidden=m!=='r';$('pClear').hidden=m==='r';
  $('pOpen').textContent=m==='r'?'Ouvrir ces mois':'Ouvrir la période';
  if(m==='r'&&(!$('rFrom').value||!$('rTo').value)){let ms=[];try{if(local)ms=Object.keys(LOCAL.periodes).filter(k=>k.startsWith(C.id+'/')).map(k=>k.split('/')[1].split('_')[0]);
      else{const sn=await db.collection('clients').doc(C.id).collection('periodes').get();ms=sn.docs.map(d=>d.data().mois)}}catch(e){}
    ms.sort();const now=new Date();const def=`${now.getFullYear()-1}-${String(now.getMonth()+1).padStart(2,'0')}`;
    $('rFrom').value=ms[0]||def;$('rTo').value=ms[ms.length-1]||$('pMois').value}
  openCur()}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
let rangeTok=0;
async function openRange(){let f=$('rFrom').value,t=$('rTo').value;const src=$('pSrc').value;if(!f||!t||!src)return;if(f>t)[f,t]=[t,f];
  if(P&&pTimer)savePerNow();const tok=++rangeTok;
  const months=[];let[y,m]=f.split('-').map(Number);const[ty,tm]=t.split('-').map(Number);
  while((y<ty||(y===ty&&m<=tm))&&months.length<36){months.push(`${y}-${String(m).padStart(2,'0')}`);if(++m>12){m=1;y++}}
  P={multi:true,mois:months[0],to:months[months.length-1],src,tx:[],parts:[],statut:'en cours'};idFilter=null;AIITEMS=[];PREV=[];msg('Chargement des mois…');render();
  for(const mo of months){let d=null;try{d=await readPeriod(mo,src)}catch(e){}if(tok!==rangeTok)return;
    P.parts.push({mois:mo,src,statut:d?.statut||'en cours',exported:d?.exported||'',exists:!!d});(d?.tx||[]).forEach(x=>P.tx.push({...x,id:++seq,_m:mo}))}
  snapLock();P.tx.forEach(classify);{const avant=P.tx.slice();P.tx.sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);
  /* l'ordre enregistré doit être celui affiché : les rapports et la fiche d'une transaction la désignent par sa position dans le mois */
  if(P.tx.some((t,k)=>t!==avant[k])){LED=null;savePer()}}if(autoMatch())savePer();
  P.statut=P.parts.some(p=>p.exists)&&P.parts.filter(p=>p.exists).every(p=>p.statut==='importée')?'importée':'en cours';
  if(C.src!==src){C.src=src;saveClient()}
  msg(`${P.tx.length} transaction(s) de ${moisLbl(months[0])} à ${moisLbl(months[months.length-1])}, sur ${P.parts.filter(p=>p.exists).length} mois avec des données. Les modifications sont enregistrées dans chaque mois.`);render()}

/* ---------- onglets ---------- */
const CFG=['set','plan','rules','links','per'],PGT={home:['Accueil','Où en est le dossier et ce qu’il reste à faire.'],rev:['Transactions','Déposez un relevé, puis classez les transactions du mois.'],inv:['Factures','Comptes clients et fournisseurs.'],je:['Écritures de journal','Ajustements, amortissement et régularisations.'],rec:['Conciliation bancaire','Comparez les livres aux soldes des relevés.'],rep:['Rapports','Bilan, résultats, grand livre et autres rapports.'],mis:['Mission de compilation','Tout le dossier de fin d’exercice, étape par étape.'],pay:['Paie','Salaire de l’actionnaire et des employés : retenues, cotisations et DAS.'],exp:['Archive et export','L’archive PDF du dossier, et l’export vers Sage 50 s’il est activé dans Réglages.']};
function setTab(t){tab=t;const g=CFG.includes(t)?'set':t;document.querySelectorAll('#side [data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===g));document.querySelectorAll('#cfgNav [data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));
  $('cfgNav').hidden=g!=='set';const pt=PGT[g]||['Réglages','Plan comptable, règles, comptes liés, exercices et paramètres du dossier.'];$('pgTitle').textContent=pt[0];$('pgSub').textContent=pt[1];window.scrollTo?.(0,0);
  $('tHome').hidden=t!=='home';if(t==='set'){renderAudit();renderUsers()}if(t==='home')renderHome();
  for(const[k,id]of[['exp','tExp'],['pay','tPay'],['rev','tRev'],['per','tPer'],['plan','tPlan'],['rules','tRules'],['links','tLinks'],['inv','tInv'],['rec','tRec'],['je','tJe'],['rep','tRep'],['mis','tMis'],['set','tSet']])$(id).hidden=k!==t;
  if(t==='mis')renderMis();
  if(t==='set'&&C){renderDev();$('sMeth').value=C.methode||'';$('sMethNote').textContent=METH[methodeEff()]}if(t==='links')renderLinks();if(t==='plan'&&C){PLED=null;planListe()}if(t==='je')renderJe();if(t==='rec')initRec();if(t==='inv')renderInv();if(t==='rep')initRep();
  if(t==='per'||t==='exp')loadPeriods();if(t==='exp')fillArcEx();if(t==='pay')renderPay();if(t==='exp')$('expPer').textContent=P?`${moisLbl(P.mois||$('pMois').value)} · ${$('pSrc').value} ${accName($('pSrc').value)}`:'aucun';navPush()}
document.querySelectorAll('#side [data-t],#cfgNav [data-t]').forEach(b=>b.onclick=()=>setTab(b.dataset.t));

let PERS=[];
async function yearSel(){const src=$('ySrc').value,f=$('yFrom').value||'0000-00',t=$('yTo').value||'9999-99';
  const L=PERS.filter(p=>p.src===src&&p.mois>=f&&p.mois<=t&&!($('ySkip').checked&&p.statut==='importée')).sort((a,b)=>a.mois.localeCompare(b.mois));
  return L.map(p=>({...p,tx:(p.tx||[]).map(x=>({...x}))}))}
async function yearFile(){const L=await yearSel();if(!L.length){$('yMsg').textContent='Aucune période dans cet intervalle.';return null}
  L.forEach(p=>p.tx.forEach(classify));
  const nw=new Map(newAccts()),used=new Set();L.forEach(p=>p.tx.forEach(t=>lines(t,p.src).forEach(([a])=>{if(nw.has(a))used.add(a)})));
  $('yWarn').hidden=!used.size;if(used.size)$('yWarn').innerHTML=`<strong>Avant d'importer, créez ces comptes dans Sage :</strong> ${[...used].sort().map(a=>esc(a+' '+nw.get(a))).join(', ')}`;
  const todo=L.reduce((s,p)=>s+p.tx.filter(t=>t.st==='transit').length,0),n=L.reduce((s,p)=>s+p.tx.length,0);
  $('yMsg').textContent=`${L.length} période(s), ${n} écritures${todo?`, dont ${todo} au transitoire ${C.tr}`:''}.`;
  return L.map(p=>buildFile(p)).filter(Boolean).join('')}
$('yCp').onclick=async()=>{const f=await yearFile();if(f==null)return;try{await navigator.clipboard.writeText(f);$('yMsg').textContent+=' Copié.'}catch(e){$('yMsg').textContent+=' Copie refusée par le navigateur.'}};
$('yDl').onclick=async()=>{const f=await yearFile();if(f==null)return;try{await downloads.save({filename:`${C.nom.replace(/[^\w-]+/g,'_')}_${$('yFrom').value}_a_${$('yTo').value}_${$('ySrc').value}_sage50.txt`,data:sageBytes(f)});$('yMsg').textContent+=' Fichier enregistré.'}catch(e){$('yMsg').textContent+=' Téléchargement annulé ou refusé.'}};
$('yMark').onclick=async()=>{const L=await yearSel();if(!L.length)return;const day=new Date().toLocaleDateString('fr-CA');
  L.forEach(p=>{p.tx=p.tx.map(t=>({...t,id:++seq}));p.statut='importée';p.exported=day;savePerFlush(p)});await pWriting;
  if(P&&L.some(p=>p.mois===P.mois&&p.src===P.src)){P.statut='importée';P.exported=day}$('yMsg').textContent=`${L.length} période(s) marquée(s) comme importées.`;loadPeriods()};
async function loadPeriods(){
  $('plist').innerHTML='<tr><td colspan="6" class="empty">Chargement…</td></tr>';let L=[];
  try{if(local)L=Object.entries(LOCAL.periodes).filter(([k])=>k.startsWith(C.id+'/')).map(([,v])=>v);
    else{const s=await db.collection('clients').doc(C.id).collection('periodes').get();L=s.docs.map(d=>d.data())}PERS=L;L.forEach(todoNow);
    const srcs=[...new Set(L.map(p=>p.src))];const keep=$('ySrc').value;$('ySrc').innerHTML=srcs.map(x=>`<option value="${esc(x)}">${esc(x+' '+accName(x))}</option>`).join('');if(srcs.includes(keep))$('ySrc').value=keep;
    const ms=L.map(p=>p.mois).sort();if(!$('yFrom').value&&ms.length){$('yFrom').value=ms[0];$('yTo').value=ms[ms.length-1]}$('yDl').hidden=!downloads;}
  catch(e){$('plist').innerHTML='<tr><td colspan="6" class="empty">Lecture impossible pour le moment.</td></tr>';return}
  {const[xd,xf]=exRange();if(xd&&!$('perAll').checked)L=L.filter(p=>p.mois>=xd.slice(0,7)&&p.mois<=(xf||'9999-99').slice(0,7))}
  L.sort((a,b)=>b.mois.localeCompare(a.mois)||a.src.localeCompare(b.src));
  $('plist').innerHTML=L.length?L.map(p=>`<tr><td>${esc(moisLbl(p.mois))}</td><td>${esc(p.src)} ${esc(accName(p.src))}</td><td class="num">${+p.n||0}</td><td class="num">${+p.todo||0}</td><td>${p.statut==='importée'?'<span class="pill ok">Importée dans Sage</span>':p.todo?'<span class="pill todo">À réviser</span>':'<span class="pill">Prête</span>'}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="sm" data-m="${esc(p.mois)}" data-s="${esc(p.src)}">Ouvrir</button><button class="sm danger" data-del="${esc(p.mois+'_'+p.src)}">Supprimer</button></div></td></tr>`).join('')
    :'<tr><td colspan="6" class="empty">Aucune période encore. Déposez un premier relevé dans Révision.</td></tr>';
}
$('plist').onclick=e=>{const b=e.target.closest('button[data-m]');if(!b)return;$('pMois').value=b.dataset.m;
  if(![...$('pSrc').options].some(o=>o.value===b.dataset.s))$('pSrc').insertAdjacentHTML('beforeend',`<option value="${esc(b.dataset.s)}">${esc(b.dataset.s)}</option>`);
  $('pSrc').value=b.dataset.s;setTab('rev');openPeriod()};

/* ---------- révision ---------- */
function visible(){if(!P)return[];if(idFilter)return P.tx.filter(t=>idFilter.ids.has(t.id));const q=norm($('q').value);
  return P.tx.filter(t=>(filter==='all'||(filter==='todo'&&aCl(t))||(filter==='sug'&&t.st==='suggere')||(filter==='done'&&!aCl(t)&&t.st!=='suggere'))&&(!q||norm(t.desc).includes(q)||norm(t.why||'').includes(q)||String(t.acct).includes(q)))}
function render(){try{revUI()}catch(e){}if($("pClear"))$("pClear").hidden=!(P?.tx?.length);try{renderGroupes()}catch(e){console.warn(e)}
  const tx=P?P.tx:[];const v=visible();
  $('tb').innerHTML=v.length?v.map(t=>`<tr class="${t.st}" data-id="${t.id}">
    <td><input type="checkbox" data-k="sel" aria-label="Sélectionner" ${SEL.has(t.id)?'checked':''}${lk(t.date)?' disabled':''}></td>
    <td class="d">${esc(t.date)}</td><td>${esc(t.desc)}${t.pj?.length?` <span title="${esc(t.pj.map(p=>p.n).join(', '))}">${t.pj.map(p=>`<a href="#" data-pjo="${esc(p.c)}" style="text-decoration:none">📎</a>`).join('')}</span>`:''}<div class="why">${esc(t.why||'')}${!aCl(t)&&!t.mirror&&!t.pair&&!lk(t.date)?` <button type="button" class="sm" data-dcl title="Remettre dans « À classer »" style="padding:1px 8px;font-size:12px;margin-left:6px">↩ À classer</button>`:''}</div></td>
    <td class="num ${t.amt>0?'pos':''}">${esc(fmt(t.amt))}</td>
    <td><select data-k="acct" aria-label="Compte"${lk(t.date)?' disabled title="Exercice fermé"':''}>${optsSel(t.acct)}</select></td>
    <td><input type="checkbox" data-k="tax" aria-label="Taxes incluses" ${t.tax?'checked':''}${lk(t.date)?' disabled':''}></td></tr>`).join('')
    :`<tr><td colspan="6" class="empty">${!tx.length?'Aucune transaction dans cette période.':filter==='todo'?'Rien au transitoire. La période est prête à exporter.':'Rien à afficher.'}</td></tr>`;
  const tot=tx.length,todo=tx.filter(aCl).length,sug=tx.filter(t=>t.st==='suggere').length;
  $('gPer').textContent=P?(P.multi&&P.to!==P.mois?`${moisLbl(P.mois)} – ${moisLbl(P.to)}`:moisLbl(P.mois)):'—';$('gTot').textContent=tot;$('gOk').textContent=tot-todo;$('gTodo').textContent=todo;
  /* « à classer » comprend déjà les suggestions de l'IA non confirmées */
  $('bOk').style.width=tot?((tot-todo)/tot*100)+'%':'0';$('bSug').style.width=tot?(sug/tot*100)+'%':'0';$('bTodo').style.width=tot?((todo-sug)/tot*100)+'%':'0';
  const unk=tx.filter(t=>t.st==='transit'&&t.unk).length;
  $('ask').hidden=!sampleFn||!unk;$('ask').textContent=`Classer les ${unk} inconnus avec l'IA`;
  $('acceptSug').hidden=!sug;$('acceptSug').textContent=`Accepter les ${sug} suggestions`;
  $('fban').hidden=!idFilter;if(idFilter)$('fbanT').textContent='Filtre : '+idFilter.title;
  renderSummary();renderExport();renderChecks();renderBulk();
  const nl=tx.filter(t=>lk(t.date)).length;$('lockBan').hidden=!nl;if(nl)$('lockBan').textContent=`${nl} transaction(s) appartiennent à un exercice fermé : elles sont en lecture seule.`;
}
function lines(t,src){
  const L=[[src||P.src,t.amt]];const g=-t.amt;
  if(t.tax&&t.acct!==C.tr){const gross=Math.abs(g),n0=Math.round(gross/1.14975),tps=Math.round(n0*0.05),tvq=Math.round(n0*0.09975),net=gross-tps-tvq;
    /* taxes perçues pour un compte de revenus, CTI/RTI pour une charge : un remboursement d'achat (montant reçu dans une charge) réduit
       les CTI au lieu de gonfler la TPS perçue; un remboursement à un client (montant versé dans un revenu) réduit la TPS perçue.
       Ailleurs (actif, passif), le sens décide : une vente d'équipement taxable est de la TPS perçue. */
    const c0=String(t.acct||'')[0],vente=c0==='4'?true:c0>='5'?false:g<0,sg=g>0?1:-1;
    const aT=vente?C.tpsV:C.tpsA,aQ=vente?C.tvqV:C.tvqA;
    /* sans compte de TPS/TVQ au plan, la taxe reste dans la dépense : l'écriture balance toujours (jamais de ligne sans compte) */
    if(aT&&aQ)L.push([t.acct,sg*net],[aT,sg*tps],[aQ,sg*tvq]);else L.push([t.acct,g])}
  else L.push([t.acct,g]);return L}
function renderSummary(){const m=new Map();(P?P.tx:[]).forEach(t=>lines(t).forEach(([a,c])=>{const o=m.get(a)||[0,0];c>0?o[0]+=c:o[1]-=c;m.set(a,o)}));
  $('sum').innerHTML=[...m].sort((a,b)=>String(a[0]).localeCompare(String(b[0]))).map(([a,[d,c]])=>`<tr><td>${esc(a)} ${esc(accName(a))}${a===C.tr?' <span class="pill todo">transitoire</span>':''}</td><td class="num">${d?esc(fmt(d)):''}</td><td class="num">${c?esc(fmt(c)):''}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">Aucune transaction.</td></tr>'}
const sageDate=iso=>{const[y,m,d]=iso.split('-');return C.dfmt==='dmys'?`${d}/${m}/${y}`:C.dfmt==='dmy'?`${d}-${m}-${y}`:C.dfmt==='ymd'?`${y}-${m}-${d}`:`${m}-${d}-${C.dfmt==='yyyy'?y:y.slice(2)}`};
function buildFile(p=P){if(!p)return'';return p.tx.map((t,i)=>{const src=('REL'+t.date.slice(5).replace('-','')+'-'+(i+1)).slice(0,20);
  return `${sageDate(t.date)},"${src}","${t.desc.replace(/["\r\n]/g,' ').slice(0,75)}"\r\n`+lines(t,p.src).filter(l=>l[1]).map(([a,c])=>`${a},${(c/100).toFixed(2)}`).join('\r\n')}).join('\r\n')+'\r\n'}
const CP={8364:128,8218:130,402:131,8222:132,8230:133,8224:134,8225:135,710:136,8240:137,352:138,8249:139,338:140,381:142,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,353:154,8250:155,339:156,382:158,376:159};
const sageBytes=str=>{const b=new Uint8Array(str.length);for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);b[i]=c<128||(c>159&&c<256)?c:(CP[c]||63)}return b};
function exportIssues(tx,src){const I=[];const[d,f]=exRange();const nw=new Set(newAccts().map(p=>p[0]));
  tx.forEach(t=>{const L=lines(t,src);if(d&&t.date<d)I.push(`${t.date} ${t.desc} : avant le début de l'exercice (${d})`);if(f&&t.date>f)I.push(`${t.date} ${t.desc} : après la fin de l'exercice (${f})`);
    if(t.acct===src)I.push(`${t.date} ${t.desc} : classé dans le compte du relevé lui-même (${src})`);
    L.forEach(([a])=>{const p=PLAN.find(q=>q[0]===a);if(!p)I.push(`${t.date} ${t.desc} : compte ${a} absent du plan`);else if(isHeader(p[0],p[1]))I.push(`${t.date} ${t.desc} : compte de titre ou de total ${a}`)});
    if(L.reduce((s,l)=>s+l[1],0))I.push(`${t.date} ${t.desc} : écriture non balancée`)});return I}
function renderNewAcc(){const iss=P?exportIssues(P.tx,P.src):[];$('expIss').hidden=!iss.length;if(iss.length)$('expIss').innerHTML=`<strong>Sage refusera ces écritures, à corriger avant l'export :</strong><ul style="margin:6px 0">${iss.slice(0,12).map(x=>`<li>${esc(x)}</li>`).join('')}${iss.length>12?`<li>… et ${iss.length-12} autre(s)</li>`:''}</ul>`;const un=usedNew(),el=$('newAcc');el.hidden=!un.length;if(!un.length)return;
  el.innerHTML=`<strong>Avant d'importer, créez ces comptes dans Sage :</strong><ul style="margin:6px 0">${un.map(([n,t])=>`<li>${esc(n)} ${esc(t)}</li>`).join('')}</ul><button class="sm" id="newAccOk">C'est fait, ils existent dans Sage</button>`;
  $('newAccOk').onclick=()=>{un.forEach(([n])=>{if(!C.sage.includes(n))C.sage.push(n)});saveClient();render()}}
function renderExport(){renderNewAcc();const f=buildFile(),ls=f.trimEnd().split(/\r?\n/);$('exPrev').textContent=f?ls.slice(0,12).join('\n')+(ls.length>12?'\n…':''):'';
  const todo=P?P.tx.filter(t=>t.st==='transit').length:0,sug=P?P.tx.filter(t=>t.st==='suggere').length:0;
  $('exMsg').textContent=P?.statut==='importée'?`Marquée comme importée dans Sage le ${P.exported||''}.`:[todo&&`${todo} transaction(s) iront au compte transitoire ${C.tr}.`,sug&&`${sug} suggestion(s) de l'IA pas encore vérifiée(s).`].filter(Boolean).join(' ');
  $('markDone').disabled=!P||!P.tx.length}

function showToast(html,acts){const el=$('toast');el.innerHTML=html;el.classList.add('on');
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>{acts[b.dataset.a]?.();el.classList.remove('on')});
  clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),14000)}
$('tb').addEventListener('change',e=>{
  const tr=e.target.closest('tr');if(!tr)return;const t=P.tx.find(x=>x.id==tr.dataset.id);if(!t)return;
  if(e.target.dataset.k!=='sel'&&!revOk()){render();return}
  if(e.target.dataset.k==='sel'){e.target.checked?SEL.add(t.id):SEL.delete(t.id);renderBulk();return}
  if(e.target.dataset.k==='tax'){audit('Taxes modifiées',`${txTxt(t)} : taxes ${e.target.checked?'cochées':'décochées'}`);t.tax=e.target.checked;if(t.st==='auto'){t.st='manuel';t.why='Ajusté à la main'}render();savePer();return}
  if(e.target.value==='__new'){e.target.value=t.acct;newAccount(t);return}
  if(P&&!P.multi&&String(e.target.value)===String(P.src)||P?.multi&&String(e.target.value)===String(t._src||P.src)){e.target.value=t.acct;showToast(`Une transaction du compte ${P.src} ne peut pas être classée dans ce même compte : choisissez la contrepartie (ex. la banque qui a payé), ou laissez-la au transitoire.`);return}
  if(t.inv){const iv=INV.find(i=>i.id===t.inv);if(iv){delete iv.pay;saveInv(iv).catch(()=>{})}t.inv=''}
  const a=e.target.value;audit('Transaction classée à la main',`${txTxt(t)} : ${t.acct} → ${a} ${accName(a)}`);Object.assign(t,{acct:a,st:'manuel',why:'Classé à la main',unk:false});
  afterManual(t,a);
});
let dlgTx=null,planFromFile=false;
let dlgCb=null;
function newAccount(t,cb){dlgTx=t;dlgCb=cb||null;$('accNo').value='';$('accNm').value='';$('accErr').textContent='';try{$('accDlg').showModal()}catch(e){$('accDlg').setAttribute('open','')}$('accNo').focus()}
$('accForm').addEventListener('submit',e=>{if(e.submitter?.value==='cancel'){dlgTx=null;if(dlgCb){const cb=dlgCb;dlgCb=null;cb(null)}return}
  const no=$('accNo').value.trim(),nm=$('accNm').value.trim().replace(/\s+/g,' ');
  if(!no||!nm){e.preventDefault();$('accErr').textContent='Numéro et nom requis.';return}
  if(PLAN.some(p=>p[0]===no)){e.preventDefault();$('accErr').textContent=`Le compte ${no} existe déjà : ${accName(no)}.`;return}
  addAccount(no,nm);const t=dlgTx;dlgTx=null;if(dlgCb){const cb=dlgCb;dlgCb=null;cb(no)}
  if(t){Object.assign(t,{acct:no,st:'manuel',why:'Classé à la main',unk:false});afterManual(t,no)}});
function renommerCompte(no,nm){const L=PLAN.map(p=>p[0]===no?[no,nm]:p);C.plan=L.map(p=>p.join(' ')).join('\n');audit('Compte renommé',`${no} → ${nm}`);setPlan();fillSelects();renderSettings();renderRules();$('planTxt').value=C.plan;saveClient()}
/* ---------- plan comptable en liste : un compte à la fois, options par compte, rien d'effacé par accident ---------- */
let PLUSE=null,PLED=null;
async function planUsage(){const S=new Set();try{(await iaPeriodes()).forEach(p=>{S.add(String(p.src));(p.tx||[]).forEach(t=>t.acct&&S.add(String(t.acct)))})}catch(e){}
  try{(await loadJe()).forEach(j=>(j.lines||[]).forEach(l=>S.add(String(l.a))))}catch(e){}try{await loadInv();INV.forEach(i=>invLines(i).forEach(([a])=>a&&S.add(String(a))))}catch(e){}
  Object.keys(C.ouv?.s||{}).forEach(a=>S.add(a));(C.ex||[]).forEach(x=>Object.keys(x.ouv?.s||{}).forEach(a=>S.add(a)));[C.tr,C.tpsA,C.tvqA,C.tpsV,C.tvqV].forEach(a=>a&&S.add(String(a)));return S}
const plType=n=>({1:'Actif',2:'Passif',3:'Capitaux propres',4:'Revenus'})[String(n)[0]]||'Charges';
function planEcrire(L){C.plan=L.sort((a,b)=>a[0].localeCompare(b[0],'fr',{numeric:true})).map(p=>p.join(' ')).join('\n');setPlan();fillSelects();renderSettings();renderRules();$('planTxt').value=C.plan;LED=null;saveClient();render()}
function renderPlanList(){const q=norm($('plQ').value||''),src=new Set(srcAccounts().map(p=>p[0])),U=PLUSE||new Set();
  $('plList').innerHTML=PLAN.filter(([n,t])=>!q||norm(n+' '+t).includes(q)).map(([n,t])=>{if(isHeader(n,t))return`<tr class="sec"><td>${esc(n)}</td><td colspan="5">${esc(t)}</td></tr>`;
    const bs=/^[12]/.test(n),ed=PLED===n;
    return`<tr><td>${ed&&!U.has(n)?`<input id="plEdNo" value="${esc(n)}" inputmode="numeric" style="width:80px">`:esc(n)}</td><td>${ed?`<input id="plEdNom" value="${esc(t)}" style="width:100%">`:esc(t)}</td><td class="why">${plType(n)}</td>
      <td style="text-align:center">${bs?`<input type="checkbox" data-plc="${esc(n)}"${src.has(n)?' checked':''} style="width:auto">`:''}</td><td style="text-align:center">${bs?`<input type="checkbox" data-plu="${esc(n)}"${devOf(n)==='USD'?' checked':''} style="width:auto">`:''}</td>
      <td style="white-space:nowrap;text-align:right">${ed?`<button class="sm pri" data-plv="${esc(n)}">✓</button> <button class="sm" data-plx>Annuler</button>`:`<button class="sm" data-ple="${esc(n)}" title="Modifier">✏️</button> <button class="sm" data-pld="${esc(n)}" title="${U.has(n)?'Compte utilisé : impossible de le supprimer':'Supprimer'}"${U.has(n)?' disabled':''}>✕</button>`}</td></tr>`}).join('')}
async function planListe(){renderPlanList();PLUSE=await planUsage();renderPlanList()}
$('plQ').oninput=renderPlanList;
$('plAdd').onclick=()=>{$('plForm').hidden=false;$('plNo').focus()};$('plX').onclick=()=>{$('plForm').hidden=true;$('plNo').value=$('plNom').value=''};
$('plOk').onclick=()=>{const n=$('plNo').value.trim(),t=$('plNom').value.trim();if(!/^\d{3,6}$/.test(n)||!t){$('plMsg').textContent='Inscrivez un numéro (chiffres) et un nom.';return}
  if(PLAN.some(p=>p[0]===n)){$('plMsg').textContent=`Le numéro ${n} existe déjà.`;return}planEcrire([...PLAN,[n,t]]);if(Array.isArray(C.sage)&&!C.sage.includes(n))C.sage.push(n);audit('Compte ajouté',`${n} ${t}`);
  $('plForm').hidden=true;$('plNo').value=$('plNom').value='';$('plMsg').textContent=`✓ Compte ${n} ${t} ajouté.`;planListe()};
$('plList').addEventListener('change',e=>{const i=e.target;if(i.dataset.plc){C.conc={...(C.conc||{}),[i.dataset.plc]:i.checked};saveClient();fillSelects();LED=null;$('plMsg').textContent=`✓ ${i.dataset.plc} ${i.checked?'ajouté à':'retiré de'} la Conciliation.`;renderPlanList()}
  if(i.dataset.plu){C.dev={...(C.dev||{})};if(i.checked)C.dev[i.dataset.plu]='USD';else C.dev[i.dataset.plu]='CAD';saveClient();LED=null;$('plMsg').textContent=`✓ ${i.dataset.plu} : ${i.checked?'en dollars US':'en dollars canadiens'}.`}});
$('plList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.ple){PLED=b.dataset.ple;renderPlanList();$('plEdNom')?.focus();return}if(b.hasAttribute('data-plx')){PLED=null;renderPlanList();return}
  if(b.dataset.plv){const o=b.dataset.plv,n=($('plEdNo')?.value||o).trim(),t=$('plEdNom').value.trim();if(!t||!/^\d{3,6}$/.test(n)){$('plMsg').textContent='Numéro et nom requis.';return}
    if(n!==o&&PLAN.some(p=>p[0]===n)){$('plMsg').textContent=`Le numéro ${n} existe déjà.`;return}
    planEcrire(PLAN.map(p=>p[0]===o?[n,t]:p));if(n!==o&&Array.isArray(C.sage))C.sage=C.sage.map(x=>x===o?n:x);audit('Compte modifié',`${o} → ${n} ${t}`);PLED=null;$('plMsg').textContent=`✓ Compte ${n} ${t} enregistré.`;planListe();return}
  if(b.dataset.pld){const n=b.dataset.pld;if(PLUSE?.has(n))return;confirm2(b,'',()=>{const t=accName(n);planEcrire(PLAN.filter(p=>p[0]!==n));audit('Compte supprimé',`${n} ${t}`);$('plMsg').textContent=`✓ Compte ${n} supprimé.`;planListe()})}});
/* noms de comptes : jamais tout en majuscules; seulement la première lettre (sigles conservés : TPS, TVQ, RBC, USD…) */
const SIGLES=new Set(['TPS','TVQ','TVH','HST','GST','QST','RBC','BMO','TD','CIBC','BNC','HSBC','CAD','USD','EUR','ARC','RQ','REQ','CNESST','CNT','FSS','RRQ','RQAP','AE','REER','CELI','DAS','T4','T4A','RL-1','T2','T1','CO-17','PDF','TI','IA','OPC','NEQ','SAAQ','CCQ','RBQ','MAPAQ','IFTA','IRP','CRA','QPP','QPIP','EI','CPP','PST','UBER','IGRF','CPA','SENC','S.E.N.C.','INC.','LTEE','LTÉE','ATM','NSF','VISA','MC']);
function nomCompte(nm){nm=String(nm||'').trim().replace(/\s+/g,' ');const lettres=nm.replace(/[^A-Za-zÀ-ÿ]/g,'');if(lettres.length<4||lettres!==lettres.toUpperCase())return nm;
  const m=nm.toLowerCase().split(' ').map(w=>SIGLES.has(w.toUpperCase())?(['VISA','UBER','INC.','LTEE','LTÉE'].includes(w.toUpperCase())?w[0].toUpperCase()+w.slice(1):w.toUpperCase()):w).join(' ');/* nom de personne après « actionnaire », « propriétaire », « associé » ou un tiret : garde sa majuscule */
  const r=m.replace(/((?:actionnaires?|propriétaires?|associée?s?|administrateurs?|employée?s?)\s+|\s-\s|—\s)([a-zà-ÿ][\wà-ÿ'-]*(?:\s+[a-zà-ÿ][\wà-ÿ'-]*)?)$/,(x,p1,nom)=>p1+nom.replace(/(^|\s)([a-zà-ÿ])/g,(y,s1,c)=>s1+c.toUpperCase()));return r.charAt(0).toUpperCase()+r.slice(1)}
function addAccount(no,nm){nm=nomCompte(nm);if(!Array.isArray(C.sage))C.sage=PLAN.map(p=>p[0]);
  const L=PLAN.concat([[no,nm]]).sort((a,b)=>a[0].localeCompare(b[0],'fr',{numeric:true}));C.plan=L.map(p=>p.join(' ')).join('\n');
  setPlan();fillSelects();renderSettings();renderRules();$('planTxt').value=C.plan;saveClient();render()}
/* remettre des transactions classées dans « À classer » (compte transitoire). Une facture jumelée redevient ouverte et ne sera plus rejumelée
   automatiquement à cette transaction; un virement apparié se défait dans la Conciliation. */
function declasser(ts){if(!revOk())return;let n=0,pr=0;
  ts.forEach(t=>{if(lk(t.date)||aCl(t)||t.mirror)return;if(t.pair){pr++;return}
    if(t.inv){const iv=INV.find(i=>i.id===t.inv);if(iv){delete iv.pay;saveInv(iv).catch(()=>{})}t.inv='';t.noinv=1}
    /* virement apparié à un compte lié que l'on défait : on ne le réapparie plus automatiquement */
    if(t.st==='apparie'&&/^Apparié : /.test(t.why||''))t.nolien=1;
    audit('Transaction remise à classer',`${txTxt(t)} : ${t.acct} ${accName(t.acct)} → à classer`);Object.assign(t,{acct:C.tr,tax:false,st:'transit',why:'Remise à classer',unk:false});n++});
  SEL.clear();render();savePer();if(typeof renderGroupes==='function')renderGroupes();
  msg(`${n?`✓ ${n} transaction(s) remise(s) dans « À classer ».`:''}${pr?` ${pr} virement(s) apparié(s) : utilisez « Défaire » dans la Conciliation.`:''}`.trim())}
$('tb').addEventListener('click',e=>{const b=e.target.closest('[data-dcl]');if(!b)return;e.preventDefault();const tr=b.closest('tr');const t=P?.tx.find(x=>x.id==tr.dataset.id);if(t)declasser([t])});
function afterManual(t,a){
  if(!P.tx.some(x=>x.st==='transit')&&!P.tx.some(x=>x.st==='suggere')){render();savePer();const un=usedNew();showToast(`<span>✓ Enregistré dans ${esc(a)} ${esc(accName(a))}. Tout est classé.</span><button class="sm pri" data-a="f">Terminer la période</button>`,{f:openFinish});return}
  const p=keyOf(t.desc);const others=P.tx.filter(x=>x!==t&&x.st!=='manuel'&&has(norm(x.desc),p));
  render();savePer();const ok=`<span>✓ Enregistré : ${esc(t.desc.slice(0,40))} → ${esc(a)} ${esc(accName(a))}.</span>`;if(a===C.tr||!p){showToast(ok,{});return}
  showToast(`${ok}<span>Retenir pour ce client : « ${esc(p)} » → ${esc(a)} ${esc(accName(a))}${others.length?`, et l'appliquer aux ${others.length} autres semblables`:''} ?</span><button class="sm pri" data-a="y">Retenir la règle</button><button class="sm" data-a="n">Juste celle-ci</button>`,
    {y:()=>{C.rules=(C.rules||[]).filter(r=>r.p!==p);C.rules.push({p,a,t:!!t.tax});others.forEach(x=>{if(x.st==='suggere')x.st='transit'});reclass();saveClient();renderRules();render();savePer()}});
}
document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x===b));render()});
$('q').oninput=render;
$('acceptSug').onclick=()=>{P.tx.filter(t=>t.st==='suggere').forEach(t=>{const p=keyOf(t.desc);if(p&&!(C.rules||[]).some(r=>r.p===p))C.rules.push({p,a:t.acct,t:!!t.tax});Object.assign(t,{st:'auto',why:'Règle du client : '+p})});saveClient();renderRules();render();savePer()};


/* « + Créer un nouveau compte » en tête de toute liste de comptes : crée le compte (même fenêtre que d'habitude) et le choisit aussitôt */
const ACC_CREER='__creer';
function selComptes(el){if(!el||el.tagName!=='SELECT'||el.multiple||!PLAN.length)return false;const N=new Set(PLAN.map(p=>p[0]));let n=0;for(const o of el.options){if(o.value==='__new')return false;if(N.has(o.value))n++}return n>=3}
document.addEventListener('focusin',e=>{const el=e.target;if(!selComptes(el))return;el.dataset.prev=el.value;if(![...el.options].some(o=>o.value===ACC_CREER)){const o=document.createElement('option');o.value=ACC_CREER;o.textContent='+ Créer un nouveau compte…';el.insertBefore(o,el.options[0]);el.value=el.dataset.prev}},true);
document.addEventListener('change',e=>{const el=e.target;if(el.tagName!=='SELECT'||el.value!==ACC_CREER)return;e.stopImmediatePropagation();const prev=el.dataset.prev||'';el.value=prev;
  newAccount(null,no=>{if(!no)return;if(![...el.options].some(o=>o.value===no)){const o=document.createElement('option');o.value=no;o.textContent=no+' '+accName(no);el.appendChild(o)}el.value=no;el.dataset.prev=no;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))})},true);
