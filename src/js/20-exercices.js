/* ---------- exercices ---------- */
let MIS=null,mStep='acc',mSec='',mTimer=null;
const lk=d=>{if(!d||!C)return false;if((C.ex||[]).some(x=>x.statut==='ferme'&&d>=x.deb&&d<=x.fin))return true;if((C.ex||[]).some(x=>x.deverr&&d>=x.deb&&d<=x.fin))return false;if(C.lkAvant&&d<C.lkAvant)return true;
  return false};
function lkJournal(quoi){audit('Exercices',quoi);const qui=(document.getElementById('whoE')?.textContent||'').trim();C.lkLog=[...(C.lkLog||[]),{le:new Date().toISOString(),qui,quoi}].slice(-50)}
function renderLk(){if(!C)return;C.lk2=false;$('lkAv').value=C.lkAvant||'';const L=C.lkLog||[];
  $('lkLog').innerHTML=L.length?'<strong>Historique</strong><br>'+L.slice().reverse().slice(0,12).map(x=>`${esc(new Date(x.le).toLocaleString('fr-CA',{dateStyle:'medium',timeStyle:'short'}))}${x.qui?' · '+esc(x.qui):''} : ${esc(x.quoi)}`).join('<br>'):''}
const monthLocked=m=>!!C&&(C.ex||[]).some(x=>x.statut==='ferme'&&x.deb.slice(0,7)<=m&&x.fin.slice(0,7)>=m);
const curEx=()=>(C?.ex||[]).find(x=>x.id===C.exCur)||null;
const exOf=d=>(C?.ex||[]).find(x=>d>=x.deb&&d<=x.fin)?.id||'';
/* début de l'exercice qui contient cette date (bilan et balance « au » une date : résultats depuis le début de cet exercice) */
const exDebDe=d=>(C?.ex||[]).find(x=>d>=x.deb&&d<=x.fin)?.deb||exRange()[0]||d;
const exLbl=x=>x?`${x.deb} au ${x.fin}`:'';
const finOf=d=>{const x=new Date(d+'T12:00');x.setFullYear(x.getFullYear()+1);x.setDate(x.getDate()-1);return x.toISOString().slice(0,10)};
const dLong=d=>d?new Date(d+'T12:00').toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}):'[date]';
const reAcct=()=>bnrAcc()||'3560';
const isDiv=a=>String(a)[0]==='3'&&/DIVIDENDE/.test(norm(accName(a)));
function migrateEx(){if(!Array.isArray(C.ex))C.ex=[];
  if(!C.ex.length&&(C.exDeb||C.ouv)){const[d,f]=exRange();if(d)C.ex.push({id:d,deb:d,fin:f||finOf(d),statut:'ouvert',ouv:C.ouv||null})}
  C.ex.sort((a,b)=>a.deb.localeCompare(b.deb));
  if(!C.ex.some(x=>x.id===C.exCur))C.exCur=(C.ex.find(x=>x.statut!=='ferme')||C.ex[C.ex.length-1])?.id||''}
function syncEx(){if(!C.exDeb)return;let e=curEx();
  if(!e){e={id:C.exDeb,deb:C.exDeb,fin:C.exFin||finOf(C.exDeb),statut:'ouvert',ouv:C.ouv||null};C.ex=[...(C.ex||[]),e].sort((a,b)=>a.deb.localeCompare(b.deb));C.exCur=e.id}
  if(e.statut==='ferme')return;e.deb=C.exDeb;e.fin=C.exFin||finOf(C.exDeb);e.ouv=C.ouv||null}
function useEx(id,quiet){const e=(C.ex||[]).find(x=>x.id===id);if(e){C.exCur=e.id;C.exDeb=e.deb;C.exFin=e.fin;C.ouv=e.ouv||null}
  fillExSel();LED=null;MIS=null;if(quiet)return;saveClient();renderSettings();
  $('repFrom').value='';$('repTo').value='';
  const m=$('pMois').value;if(e&&(m<e.deb.slice(0,7)||m>e.fin.slice(0,7)))$('pMois').value=(C.last&&C.last<=e.fin.slice(0,7)&&C.last>=e.deb.slice(0,7))?C.last:e.fin.slice(0,7);
  setTab(tab);if(tab==='rev'&&mode==='m')openPeriod()}
function fillExSel(){const L=C.ex||[];
  $('exSel').innerHTML=L.length?L.map(x=>`<option value="${esc(x.id)}">${esc(exLbl(x))}${x.statut==='ferme'?' · fermé':''}</option>`).join(''):'<option value="">À définir dans Réglages</option>';$('exSel').value=C.exCur||'';
  const e=curEx();$('exPill').hidden=!e;$('exPill').textContent=e?(e.statut==='ferme'?'Fermé : lecture seule':'Ouvert'):'';$('exPill').className='pill'+(e&&e.statut!=='ferme'?' ok':'');renderExList()}
function renderExList(){const L=C.ex||[];
  $('exList').innerHTML=L.length?L.map(x=>`<tr${x.id===C.exCur?' class="sel"':''}><td><strong>${esc(exLbl(x))}</strong></td><td>${x.statut==='ferme'?`<span class="pill">Fermé le ${esc((x.fermeLe||'').slice(0,10))}</span>`:x.deverr?'<span class="pill todo">Déverrouillé temporairement</span>':lkRegle(x)?'<span class="pill">Protégé</span>':'<span class="pill ok">Ouvert</span>'}</td><td>${x.ouv?`${Object.keys(x.ouv.s||{}).length} comptes au ${esc(x.ouv.date)}`:'—'}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap">${x.id===C.exCur?'<span class="note">Affiché</span>':`<button class="sm" data-exgo="${esc(x.id)}">Afficher</button>`}${x.statut==='ferme'?`<button class="sm" data-exopen="${esc(x.id)}">Rouvrir…</button>`:x.deverr?`<button class="sm" data-exrelock="${esc(x.id)}">Reverrouiller</button>`:lkRegle(x)?`<button class="sm" data-exunlock="${esc(x.id)}">Déverrouiller…</button>`:''}${x===L[L.length-1]&&x.statut!=='ferme'&&L.length>1?`<button class="sm danger" data-exdel="${esc(x.id)}" title="Retirer cet exercice ajouté par erreur (seulement s’il ne contient rien)">Supprimer</button>`:''}</div></td></tr>`).join('')
    :'<tr><td colspan="4" class="empty">Indiquez le début et la fin de l’exercice ci-dessus, puis Enregistrer.</td></tr>';
  const e=curEx();$('yearEnd').hidden=!e||e.statut==='ferme';$('exReopen').hidden=!e||e.statut!=='ferme';renderLk();if(tab==='set')renderAudit()}
const lkRegle=x=>{if(x.statut==='ferme'||x.deverr)return false;const L=[...(C.ex||[])].sort((a,b)=>a.deb.localeCompare(b.deb));return!!(C.lkAvant&&x.deb<C.lkAvant)};
$('exList').addEventListener('click',async e=>{const dl=e.target.closest('[data-exdel]');if(dl){const x=(C.ex||[]).find(y=>y.id===dl.dataset.exdel);if(!x)return;
    if(P)savePerNow();LED=null;const E=await loadLedger();const n=E.filter(t=>t.date>=x.deb&&t.date<=x.fin&&t.kind!=='ouv').length;
    if(n){$('yeMsg').textContent=`L’exercice ${exLbl(x)} contient déjà ${n} transaction(s) ou écriture(s) : il ne peut pas être supprimé.`;return}
    if(!confirm(`Supprimer l’exercice ${exLbl(x)}? Il ne contient aucune transaction; ses soldes d’ouverture seront oubliés.`))return;
    C.ex=C.ex.filter(y=>y!==x);lkJournal(`Exercice ${exLbl(x)} supprimé`);const prev=C.ex[C.ex.length-1];
    /* l'exercice précédent avait été fermé seulement pour créer celui-ci? on le laisse tel quel : rouvrez-le au besoin */
    saveClient();useEx(C.exCur===x.id?prev.id:C.exCur);$('yeMsg').textContent=`Exercice ${exLbl(x)} supprimé.`;return}
  const b=e.target.closest('[data-exopen],[data-exunlock],[data-exrelock]');if(!b)return;const id=b.dataset.exopen||b.dataset.exunlock||b.dataset.exrelock;const x=(C.ex||[]).find(y=>y.id===id);if(!x)return;
  if(b.dataset.exrelock){delete x.deverr;lkJournal(`Exercice ${exLbl(x)} reverrouillé`);saveClient();fillExSel();LED=null;return}
  const ferme=x.statut==='ferme';if(!confirm(`Voulez-vous vraiment ${ferme?'rouvrir':'déverrouiller'} l’exercice ${exLbl(x)}?\n\nSi la T2 de cet exercice a déjà été produite, une modification changera des chiffres déjà déclarés.${ferme?'\nAprès vos corrections, refermez-le pour mettre à jour les soldes d’ouverture de l’exercice suivant.':'\nIl restera modifiable jusqu’à ce que vous cliquiez « Reverrouiller ».'}`))return;
  if(ferme){x.statut='ouvert';delete x.fermeLe}else x.deverr=true;lkJournal(`Exercice ${exLbl(x)} ${ferme?'rouvert':'déverrouillé temporairement'}`);saveClient();fillExSel();LED=null;if(P)openPeriod()});
async function renderUsers(){$('dosGestion').hidden=!estCPA();const box=$('usrList');if(!box)return;if(!window.tlAdmin){$('usrPanel').hidden=true;return}
  const admin=estCPA();$('usrInv').hidden=!admin;
  try{const[M,I]=await Promise.all([window.tlAdmin.membres(),admin?window.tlAdmin.invitations():Promise.resolve([])]);const nA=M.filter(m=>m.role==='admin').length;
    box.innerHTML=M.map(m=>`<tr><td>${esc(m.email)}${m.email===window.tlMoi?' <span class="note">(vous)</span>':''}</td><td>${admin&&!(m.role==='admin'&&nA<2)?`<select data-urole="${esc(m.user_id)}"><option value="membre"${m.role!=='admin'?' selected':''}>Technicien</option><option value="admin"${m.role==='admin'?' selected':''}>CPA (administrateur)</option></select>`:m.role==='admin'?'CPA (administrateur)':'Technicien'}</td><td>${admin&&m.email!==window.tlMoi?`<button class="sm danger" data-uout="${esc(m.user_id)}" data-mail="${esc(m.email)}">Retirer l’accès</button>`:''}</td></tr>`).join('')+
      I.map(i=>`<tr><td>${esc(i.email)} <span class="pill todo">invitation en attente</span></td><td>${i.role==='admin'?'CPA (administrateur)':'Technicien'}</td><td><button class="sm" data-uinv="${esc(i.email)}">Annuler</button></td></tr>`).join('')}
  catch(e){box.innerHTML=`<tr><td colspan="3" class="empty">Lecture impossible : ${esc(e.message||e)}</td></tr>`}}
if($('usrGo'))$('usrGo').onclick=async()=>{const m=$('usrMail').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)){$('usrMsg').textContent='Courriel invalide.';return}
  try{await window.tlAdmin.inviter(m,$('usrRole').value);audit('Utilisateur invité',`${m} (${$('usrRole').value==='admin'?'CPA':'Technicien'})`);$('usrMail').value='';$('usrMsg').textContent=`✓ ${m} invité.`;renderUsers()}catch(e){$('usrMsg').textContent='Invitation impossible : '+e.message}};
$('usrList')?.addEventListener('change',async e=>{const u=e.target.dataset.urole;if(!u)return;try{await window.tlAdmin.role(u,e.target.value);audit('Rôle modifié',`${e.target.closest('tr').cells[0].textContent} → ${e.target.value==='admin'?'CPA':'Technicien'}`);$('usrMsg').textContent='✓ Rôle modifié (effectif à sa prochaine connexion).';renderUsers()}catch(x){$('usrMsg').textContent='Modification impossible : '+x.message}});
$('usrList')?.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.uout){if(!confirm(`Retirer l’accès de ${b.dataset.mail} à l’intranet?`))return;try{await window.tlAdmin.retirer(b.dataset.uout);audit('Accès retiré',b.dataset.mail);renderUsers()}catch(x){$('usrMsg').textContent=x.message}}
  if(b.dataset.uinv){try{await window.tlAdmin.annuler(b.dataset.uinv);renderUsers()}catch(x){$('usrMsg').textContent=x.message}}});
$('audQ').oninput=()=>renderAudit();
$('audCsv').onclick=async()=>{if(!downloads)return;const q=x=>`"${String(x||'').replace(/"/g,'""')}"`;const csv='\ufeffQuand;Qui;Quoi;Détail\r\n'+AUDL.map(e=>[e.le,e.qui,e.quoi,e.detail].map(q).join(';')).join('\r\n');try{await downloads.save({filename:`${C.nom.replace(/[^\w-]+/g,'_')}_piste_de_verification.csv`,data:new TextEncoder().encode(csv)})}catch(e){}};
$('lkSave').onclick=()=>{const v2=false,av=$('lkAv').value||'';const moins=(!v2&&C.lk2)||(av!==(C.lkAvant||'')&&(!av||(C.lkAvant&&av<C.lkAvant)));
  const raison='';if(moins&&!confirm('Vous réduisez la protection : des exercices déjà produits redeviendront modifiables. Continuer?')){renderLk();return}
  const avant=C.lkAvant?'avant le '+C.lkAvant:'sans date';C.lk2=v2;C.lkAvant=av;
  lkJournal(`Date de verrouillage : ${avant} → ${av?'avant le '+av:'aucune'}`);saveClient();fillExSel();LED=null;if(P)openPeriod();$('lkMsg').textContent='✓ Protection enregistrée.'};
$('exSel').onchange=()=>{if(P)savePerNow();useEx($('exSel').value)};
$('exList').addEventListener('click',e=>{const b=e.target.closest('[data-exgo]');if(b){if(P)savePerNow();useEx(b.dataset.exgo)}});
function tbFor(E,x,o={}){const m=new Map(),add=(a,c)=>m.set(a,(m.get(a)||0)+c),re=reAcct(),ouv=x.ouv;
  if(ouv)Object.entries(ouv.s||{}).forEach(([a,c])=>add(+String(a)[0]>=4?re:a,c));
  E.forEach(e=>{if(e.date>x.fin)return;if(ouv&&e.date<ouv.date)return;if(o.noAje&&e.aje&&e.date>=x.deb)return;
    e.lines.forEach(([a,c])=>add(+String(a)[0]>=4&&e.date<x.deb?re:a,c))});
  return m}
$('yearEnd').onclick=e=>{confirm2(e.currentTarget,'',async()=>{await fermerEx(curEx());$('yearEnd').textContent='Fermer l’exercice affiché'})};
async function fermerEx(x,garder){if(!x){$('yeMsg').textContent='Indiquez d’abord les dates de l’exercice.';return}
  {const avant=(C.ex||[]).filter(y=>y.deb<x.deb&&y.statut!=='ferme');if(avant.length){$('yeMsg').textContent=`Fermez d’abord ${avant.length>1?'les exercices précédents':'l’exercice précédent'} (${avant.map(exLbl).join(', ')}) : les exercices se ferment dans l’ordre, le plus ancien d’abord, une fois sa T2 produite.`;return}}
  if(P)savePerNow();$('yeMsg').textContent='Calcul des soldes de clôture…';
  try{LED=null;const E=await loadLedger();const todo=E.filter(t=>t.todo&&t.date>=x.deb&&t.date<=x.fin).length;
    const B=tbFor(E,x),re=reAcct(),s={};B.forEach((c,a)=>{if(!c)return;const k=(+String(a)[0]>=4||isDiv(a))?re:a;s[k]=(s[k]||0)+c});Object.keys(s).forEach(k=>{if(!s[k])delete s[k]});
    x.statut='ferme';x.fermeLe=new Date().toISOString();x.cloture={date:x.fin,s};lkJournal(`Exercice ${exLbl(x)} fermé`);
    const nd=addDays(x.fin,1);let n=C.ex.find(y=>y.deb===nd);
    if(!n){n={id:nd,deb:nd,fin:finOf(nd),statut:'ouvert',ouv:null};C.ex.push(n);C.ex.sort((a,b)=>a.deb.localeCompare(b.deb))}
    const upd=n.statut!=='ferme';if(upd)n.ouv={date:nd,s};
    saveClient();if(!garder)useEx(n.id);
    $('yeMsg').textContent=`Exercice ${exLbl(x)} fermé et verrouillé. Exercice affiché : ${exLbl(n)}.`+(upd?` Soldes d’ouverture figés (${Object.keys(s).length} comptes).`:' L’exercice suivant est fermé : rouvrez-le pour mettre à jour ses soldes d’ouverture.')+(todo?` Attention : ${todo} transaction(s) étaient encore au compte transitoire.`:'')+` Pour garder une copie de l’exercice fermé : Archive et export › choisissez « ${exLbl(x)} ».`;C.arcSugg=x.id}
  catch(err){$('yeMsg').textContent='Calcul impossible.'}}
$('exReopen').onclick=e=>confirm2(e.currentTarget,'',()=>{const x=curEx();if(!x)return;if(!confirm(`Voulez-vous vraiment rouvrir l’exercice ${exLbl(x)}?\n\nSi la T2 a déjà été produite, une modification changera des chiffres déjà déclarés.`))return;lkJournal(`Exercice ${exLbl(x)} rouvert`);x.statut='ouvert';delete x.fermeLe;saveClient();useEx(x.id);
  $('yeMsg').textContent=`Exercice ${exLbl(x)} rouvert. Après vos corrections, refermez-le pour mettre à jour les soldes d’ouverture de l’exercice suivant.`;$('exReopen').textContent='Rouvrir l’exercice affiché'});
$('exNew').onclick=async()=>{const L=C.ex||[],last=L[L.length-1];if(!last){$('yeMsg').textContent='Indiquez d’abord le début et la fin du premier exercice ci-dessus.';return}
  const vieux=L.slice(0,-1).filter(x=>x.statut!=='ferme');
  /* au plus deux exercices ouverts en même temps : pour en ouvrir un troisième, le plus ancien doit être fermé (T2 produite) */
  {const ouverts=L.filter(x=>x.statut!=='ferme');if(ouverts.length>=2){$('yeMsg').textContent=`Deux exercices sont déjà ouverts (${ouverts.map(exLbl).join(' et ')}). Fermez d’abord le plus ancien, ${exLbl(ouverts[0])}, une fois sa T2 produite, avant d’ouvrir un nouvel exercice.`;return}}
  if(last.statut!=='ferme'&&confirm(`Avant d’ouvrir le nouvel exercice : la T2 de l’exercice ${exLbl(last)} est-elle produite?${vieux.length?`\n\nÀ noter : ${vieux.map(exLbl).join(', ')} ${vieux.length>1?'sont':'est'} aussi encore ouvert${vieux.length>1?'s':''}. Si leur T2 est produite, fermez-les dans l’ordre (le plus ancien d’abord).`:''}\n\nOK = fermer cet exercice maintenant (ses soldes de clôture deviennent les soldes d’ouverture du nouvel exercice).\nAnnuler = le laisser ouvert pour l’instant.`)){await fermerEx(last);return}
  const d=addDays(last.fin,1);const n={id:d,deb:d,fin:finOf(d),statut:'ouvert',ouv:null};C.ex.push(n);saveClient();useEx(n.id);$('yeMsg').textContent=`Exercice ${exLbl(n)} ajouté. Fermez le précédent pour reporter ses soldes.`};
function snapLock(){if(P)P._lk=P.tx.filter(t=>lk(t.date)).map(t=>({...t}))}
function enforceLock(p){if(!p||!p._lk)return;const snap=new Map(p._lk.map(t=>[t.id,t])),seen=new Set(),out=[];let ch=false;
  p.tx.forEach(t=>{if(!lk(t.date)){out.push(t);return}const o=snap.get(t.id);if(!o){ch=true;return}seen.add(t.id);
    if(['acct','tax','st','amt','date','desc','inv'].some(k=>(t[k]??'')!==(o[k]??'')))ch=true;out.push(Object.assign(t,{...o}))});
  p._lk.forEach(o=>{if(!seen.has(o.id)){out.push({...o});ch=true}});
  if(ch){p.tx=out.sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);msg('Exercice fermé : ses transactions sont en lecture seule, les modifications ont été annulées.',true);setTimeout(render,0)}}

