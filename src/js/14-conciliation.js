/* compte à ouvrir dans la Conciliation quand on y arrive depuis l'Accueil */
let RECVOULU='';
/* ---------- conciliation ---------- */
function stmtOfCsv(g,nom){const cB=+$('mBal').value;if(cB<0)return null;const[cD,cA,cO,cI]=['mDate','mAmt','mOut','mIn'].map(id=>+$(id).value),inv=$('mInv').checked;const R=[];
  for(const r of g.body){const date=toISO(r[cD]||'',g.order);if(!date)continue;let c;if(cA>=0)c=toCents(r[cA]);else{const o=toCents(r[cO]),i=toCents(r[cI]);if(o===null&&i===null)continue;c=(i?Math.abs(i):0)-(o?Math.abs(o):0)}
    let b=toCents(r[cB]);if(c==null||b==null)continue;if(inv){c=-c;b=-b}R.push({date,c,b})}
  if(R.length<1)return null;const asc=R[0].date<=R[R.length-1].date;const F=asc?R[0]:R[R.length-1],L=asc?R[R.length-1]:R[0];
  return{src:P.src,du:F.date,au:L.date,sd:F.b-F.c,sf:L.b,nom,via:'CSV'}}
function addStmt(st){if(!st)return;
  /* le même relevé reversé au complet remplace ses anciens morceaux (« avant l'exercice », « partie dans l'exercice »…) */
  const base=String(st.nom||'').replace(/ \((avant l’exercice|partie dans l’exercice|après la fin d’exercice)\)$/,'');const morceau=x=>x.src===st.src&&base&&String(x.nom||'').startsWith(base)&&x.nom!==st.nom&&x.du>=st.du&&x.au<=st.au;
  C.stmts=(C.stmts||[]).filter(x=>!morceau(x));C.attenteSt=(C.attenteSt||[]).filter(x=>!morceau(x));
  C.stmts=(C.stmts||[]).filter(x=>!(x.src===st.src&&x.du===st.du&&x.au===st.au));C.stmts.push(st);C.stmts.sort((a,b)=>a.src.localeCompare(b.src)||a.du.localeCompare(b.du))}
/* virement apparié : confirmer (touche humaine) ou défaire (les deux côtés redeviennent à classer) */
async function pairAgir(id,defaire){if(P&&pTimer)savePerNow();await pWriting;const L=await iaPeriodes();for(const p of L){const T=(P&&!P.multi&&P.mois===p.mois&&P.src===p.src)?P.tx:p.tx;let ch=false;
    (T||[]).forEach(t=>{if(t.pair!==id)return;ch=true;if(defaire){delete t.pair;delete t.mirror;delete t.aConf;delete t.frais;delete t.fraisA;Object.assign(t,{st:'transit',acct:C.tr,why:'Appariement défait : à classer',nopair:1})}else delete t.aConf});
    if(!ch)continue;if(T!==p.tx){savePer();savePerNow();continue}p.updated=new Date().toISOString();p.todo=(p.tx||[]).filter(t=>isTr(t)&&!t.mirror).length;
    if(local)LOCAL.periodes[C.id+'/'+p.mois+'_'+p.src]=p;else await db.collection('clients').doc(C.id).collection('periodes').doc(p.mois+'_'+p.src).set(p)}
  audit(defaire?'Appariement défait':'Appariement confirmé',id);LED=null;RECEXT=true;const y=window.scrollY;await runRec(true);window.scrollTo(0,y)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pconf],[data-pdef]');if(!b)return;e.preventDefault();b.disabled=true;pairAgir(b.dataset.pconf||b.dataset.pdef,!!b.dataset.pdef)});
let PAIRCHK=new Set(),RECEXT=false;
function initRec(){/* à chaque ouverture de la conciliation : appariement des virements entre comptes (un relevé a pu s'ajouter) */if(C){PAIRCHK.add(C.id);pairInterne().then(()=>{LED=null;if(tab==='rec')runRec(true)}).catch(e=>{console.error('appariement',e);msg('Appariement des virements impossible : '+(e?.message||e))})}/* seulement les comptes qui ont quelque chose à concilier : un relevé versé ou des transactions au grand livre */
  const tous=[...new Set([...srcAccounts().map(p=>String(p[0])),...(C.stmts||[]).map(s=>String(s.src))])],actifs=new Set((C.stmts||[]).map(s=>String(s.src)));
  (LED||[]).forEach(e=>e.lines.forEach(l=>actifs.add(String(l[0]))));
  let srcs=tous.filter(a=>actifs.has(String(a)));if(!srcs.length)srcs=tous;
  if(!LED&&C)loadLedger().then(L=>{LED=L;if(tab==='rec'&&srcs.length<tous.length&&L.some(e=>e.lines.some(l=>tous.includes(String(l[0]))&&!srcs.includes(String(l[0])))))initRec()}).catch(()=>{});
  $('recSrc').innerHTML=srcs.map(a=>`<option value="${esc(a)}">${esc(a+' '+accName(a))}</option>`).join('');$('recSrc').value=RECVOULU&&srcs.includes(RECVOULU)?RECVOULU:C.src&&srcs.includes(C.src)?C.src:srcs[0]||'';RECVOULU='';recHorsPlan();runRec()}
$('recGo').onclick=()=>runRec(true);$('recSrc').onchange=()=>{recHorsPlan();runRec()};
/* compte utilisé mais absent du plan comptable (affiché « hors plan ») : l'ajouter au plan en un clic */
function recHorsPlan(){const el=$('recHP'),a=$('recSrc').value;if(!el)return;if(!a||PLAN.some(p=>p[0]===a)){el.hidden=true;el.innerHTML='';return}
  const nom=(C.stmts||[]).find(s=>s.src===a&&s.nom)?.nom?.replace(/\s*\(.*$/,'').replace(/\.pdf$/i,'').slice(0,60)||'';
  el.hidden=false;el.innerHTML=`Le compte <b>${esc(a)}</b> n’est pas dans le plan comptable (« hors plan »). <input id="recHPn" placeholder="Nom du compte, ex. Banque RBC" value="${esc(nom)}" style="min-width:240px"> <button id="recHPgo" class="pri">Ajouter au plan</button>`;
  $('recHPgo').onclick=()=>{const nm=$('recHPn').value.trim();if(!nm){$('recHPn').focus();return}addAccount(a,nm);audit('Compte ajouté au plan',`${a} ${nm} (depuis la conciliation)`);
    if(typeof initRec==='function'&&tab==='rec'){RECVOULU=a;initRec()}}}
/* journal de conciliation détaillé (comme Sage 50) : chaque transaction du relevé, à pointer; solde cumulé; pointées vs relevé */
let RECD=null;
function recDetail(i,tr){const nx=tr.nextElementSibling;if(nx&&nx.classList.contains('recdet')){nx.remove();return}
  const s=RECD.S[i],T=[...RECD.T[i]].sort((a,b)=>a.date.localeCompare(b.date)||b.amt-a.amt),us=devOf(RECD.src)==='USD'?' US$':' $';
  const row=document.createElement('tr');row.className='recdet';const td=document.createElement('td');td.colSpan=9;row.appendChild(td);tr.after(row);
  const draw=()=>{const pt=C.recPt||{};let cum=s.sd;const sel=T.filter(t=>pt[t.k]),sp=sel.reduce((a,t)=>a+t.amt,0),fin=s.sd+sp,reste=T.filter(t=>!pt[t.k]);
    td.innerHTML=`<div style="background:var(--soft);border-radius:10px;padding:10px 12px;margin:4px 0 10px">
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><strong>Journal de conciliation : ${esc(s.du)} au ${esc(s.au)}</strong>
        <span class="row" style="gap:6px"><button class="sm" data-rpa="1">Tout pointer</button><button class="sm" data-rpa="0">Tout dépointer</button></span></div>
      <table class="rep" style="margin-top:6px"><tr class="grp"><td style="width:30px"></td><td>Date</td><td>Description</td><td class="num">Retraits</td><td class="num">Dépôts</td><td class="num">Solde cumulé</td><td>Compte</td></tr>
      <tr><td></td><td class="d">${esc(s.du)}</td><td><em>Solde de début du relevé</em></td><td></td><td></td><td class="num">${fmtN(s.sd)||'0,00'}</td><td></td></tr>
      ${T.map(t=>{cum+=t.amt;return`<tr${pt[t.k]?'':' style="background:#fff"'}><td><input type="checkbox" data-rpt="${esc(t.k)}"${pt[t.k]?' checked':''} style="width:auto;margin:0"></td><td class="d">${esc(t.date)}</td><td>${esc(t.desc)}</td><td class="num">${t.amt<0?fmtN(-t.amt):''}</td><td class="num">${t.amt>0?fmtN(t.amt):''}</td><td class="num">${fmtN(cum)||'0,00'}</td><td class="note">${esc(t.acct||'')} ${esc(accName(t.acct||''))}${!t.ext&&t.mois?` <button class="sm" data-rinv="${esc(t.mois+'|'+t.i)}" title="Inverser : entrée ↔ sortie (montant lu du mauvais côté)" style="padding:0 6px">⇄</button> <button class="sm" data-rsup="${esc(t.mois+'|'+t.i)}" title="Retirer : ligne lue en trop (en double à l’importation)" style="padding:0 6px">🗑</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="7" class="empty">Aucune transaction aux livres pour cette période.</td></tr>'}
      <tr class="grp"><td></td><td colspan="2">Fin selon les livres (toutes les transactions)</td><td></td><td></td><td class="num">${fmtN(cum)||'0,00'}</td><td></td></tr>
      <tr class="grp"><td></td><td colspan="2">Fin du relevé</td><td></td><td></td><td class="num">${fmtN(s.sf)||'0,00'}</td><td>${cum===s.sf?'<span class="pill ok">Balance ✓</span>':`<span class="pill todo">Écart ${fmtN(s.sf-cum)}${us}</span>`}</td></tr></table>
      ${(()=>{const ec=s.sf-(s.sd+T.reduce((a,t)=>a+t.amt,0)),c=ec?T.filter(t=>!t.ext&&t.mois&&2*t.amt===-ec):[];const d=ec?T.filter(t=>!t.ext&&t.mois&&t.amt===-ec&&T.some(u=>u!==t&&u.date===t.date&&u.amt===-t.amt&&norm(u.desc)===norm(t.desc))):[];const sd=d.length?`<p class="msg" style="margin:8px 0 0;color:var(--ink)">💡 L’écart de ${fmtN(Math.abs(ec))}${us} vient d’une ligne lue en double : <strong>${esc(d[0].date)} ${esc(d[0].desc.slice(0,50))} ${fmtN(Math.abs(d[0].amt))}${us}</strong> apparaît une fois en ${d[0].amt<0?'sortie':'entrée'} et une fois en ${d[0].amt<0?'entrée':'sortie'}, alors que le relevé ne l’a qu’une fois. <button class="sm pri" data-rsup="${esc(d[0].mois+'|'+d[0].i)}">Retirer la ${d[0].amt<0?'sortie':'entrée'} en trop</button></p>`:'';return sd+(c.length?`<p class="msg" style="margin:8px 0 0;color:var(--ink)">💡 L’écart de ${fmtN(Math.abs(ec))}${us} est exactement le double de ${c.length>1?'ces montants':'ce montant'} : ${c.map(t=>`<strong>${esc(t.date)} ${esc(t.desc.slice(0,50))} ${fmtN(Math.abs(t.amt))}${us}</strong>, lu comme ${t.amt<0?'sortie':'entrée'} <button class="sm pri" data-rinv="${esc(t.mois+'|'+t.i)}">Inverser en ${t.amt<0?'entrée':'sortie'}</button>`).join(' · ')}</p>`:'')})()}
      <p style="margin:8px 0 0"><strong>Pointées :</strong> ${sel.length} / ${T.length} — solde de début + pointées = ${fmtN(fin)||'0,00'}${us}, relevé ${fmtN(s.sf)||'0,00'}${us}${fin===s.sf?' <span class="pill ok">les pointées balancent avec le relevé</span>':` · reste ${fmtN(s.sf-fin)}${us}`}${reste.length&&sel.length?` · ${reste.length} non pointée(s) : ${fmtN(reste.reduce((a,t)=>a+t.amt,0))}${us}`:''}</p>
      <p class="note" style="margin:4px 0 0">Cochez chaque transaction que vous retrouvez sur le relevé papier. Une transaction qui reste décochée est en trop aux livres; un montant du relevé introuvable ici manque aux livres (bouton « Trouver l’écart » avec le relevé).</p></div>`;
    td.querySelectorAll('[data-rinv]').forEach(b=>b.onclick=async()=>{const[m,ix]=b.dataset.rinv.split('|'),t=T.find(x=>x.mois===m&&String(x.i)===ix);if(!t)return;if(lk(t.date)){showToast('Exercice fermé : rouvrez-le pour corriger.');return}
      if(!confirm(`${t.date} ${t.desc}\n${fmtN(Math.abs(t.amt))}${us} : ${t.amt<0?'sortie → entrée':'entrée → sortie'}.\n\nLe compte de classement est remis « à classer » pour que vous le choisissiez de nouveau.`))return;
      b.disabled=true;try{await majTx(m,RECD.src,+ix,x=>{x.amt=-x.amt;x.acct=C.tr||x.acct;x.st='transit';x.why='Signe corrigé dans la conciliation (montant lu du mauvais côté)'});audit('Signe de transaction inversé',`${t.date} ${t.desc} ${fmtN(Math.abs(t.amt))} : ${t.amt<0?'sortie → entrée':'entrée → sortie'}`);
        await runRec(true);showToast(`Corrigé : ${t.desc.slice(0,40)} est maintenant une ${t.amt<0?'entrée':'sortie'}. Classez-la de nouveau dans le mois.`)}catch(e){b.disabled=false;showToast('Correction impossible : '+(e.message||e))}});
    td.querySelectorAll('[data-rsup]').forEach(b=>b.onclick=async()=>{const[m,ix]=b.dataset.rsup.split('|'),t=T.find(x=>x.mois===m&&String(x.i)===ix);if(!t)return;if(lk(t.date)){showToast('Exercice fermé : rouvrez-le pour corriger.');return}
      if(!confirm(`Retirer cette ligne lue en trop?\n${t.date} ${t.desc}\n${fmtN(Math.abs(t.amt))}${us} (${t.amt<0?'sortie':'entrée'}, classée ${t.acct||''} ${accName(t.acct||'')})\n\nElle disparaît des livres; le relevé reste intact.`))return;
      b.disabled=true;try{await supTx(m,RECD.src,+ix);audit('Transaction retirée (ligne lue en trop)',`${t.date} ${t.desc} ${fmtN(Math.abs(t.amt))} ${t.amt<0?'sortie':'entrée'} (${t.acct||''})`);await runRec(true);showToast('Ligne retirée.')}catch(e){b.disabled=false;showToast('Retrait impossible : '+(e.message||e))}});
    td.querySelectorAll('[data-rpt]').forEach(c=>c.onchange=()=>{C.recPt={...(C.recPt||{})};if(c.checked)C.recPt[c.dataset.rpt]=1;else delete C.recPt[c.dataset.rpt];saveClient();draw();recPill(i,tr)});
    td.querySelectorAll('[data-rpa]').forEach(b=>b.onclick=()=>{C.recPt={...(C.recPt||{})};T.forEach(t=>{if(b.dataset.rpa==='1')C.recPt[t.k]=1;else delete C.recPt[t.k]});saveClient();draw();recPill(i,tr)})};
  draw()}
function recPill(i,tr){const T=RECD.T[i],pt=C.recPt||{},n=T.filter(t=>pt[t.k]).length;const w=[...tr.querySelectorAll('.why')].find(x=>/Pointé/.test(x.textContent));if(w)w.innerHTML=n===T.length?'<strong>Pointé au complet</strong>':`Pointé ${n} / ${T.length}`}
/* o.calc : calcul seul (pour l'Accueil), sans rien afficher; rend [{s,diff}] */
async function runRec(force,o){const src=o?.src||$('recSrc').value;const R0=RECD,ECS=[];if(!o)$('recList').innerHTML='<tr><td colspan="9" class="empty">Calcul…</td></tr>';
  try{if(!LED||force)LED=await loadLedger()}catch(e){if(o)return[];$('recList').innerHTML='<tr><td colspan="9" class="empty">Lecture impossible.</td></tr>';return}
  const S=(C.stmts||[]).filter(x=>x.src===src).sort((a,b)=>a.du.localeCompare(b.du));
  /* les livres du compte = tout ce qui le touche au grand livre : ses propres transactions (sauf le côté « déjà compté » d'un virement apparié),
     plus les transactions d'autres comptes, écritures et factures portées à ce compte. En US$ : les transactions du compte (le grand livre est en $ CA). */
  const usd=devOf(src)==='USD',prov=e=>e.kind==='rel'?`${e.src} ${accName(e.src)}`:e.kind==='je'?`Écriture ${e.ref||''}`:'Facture';
  const ouvD=C.ouv?.date||'',ouvDs=new Set([ouvD,...(C.ex||[]).map(x=>x.ouv?.date)].filter(Boolean));
  /* écriture de redressement du solde d'ouverture (datée du jour d'ouverture d'un exercice) : elle corrige le solde de départ, ce n'est pas une opération du relevé,
     quel que soit l'exercice affiché */
  const redr=LED.filter(e=>e.kind==='je'&&ouvDs.has(e.date)&&e.lines.some(l=>l[0]===src));const adjOuv=redr.filter(e=>e.date===ouvD).reduce((a,e)=>a+e.lines.filter(l=>l[0]===src).reduce((x,l)=>x+l[1],0),0);
  const occ={};const tx=LED.filter(e=>!redr.includes(e)&&((e.kind==='rel'&&e.src===src&&(usd||!e.mirror||e.vdate))||(!usd&&!(e.kind==='rel'&&e.src===src)&&e.lines.some(l=>l[0]===src)))).map(e=>{const own=e.kind==='rel'&&e.src===src;
    const amt=own?e.amt:e.lines.filter(l=>l[0]===src).reduce((a,l)=>a+l[1],0);const b=`${e.date}|${amt}|${norm(e.desc).slice(0,24)}`;occ[b]=(occ[b]||0)+1;
    return{date:e.date,amt,desc:own?e.desc:`[${prov(e)}] ${e.desc}`,k:src+'|'+(own?'':'x|')+b+'|'+occ[b],mois:e.mois,i:e.i,acct:own?e.acct:prov(e),st:e.st,ext:!own,rel:own?e.rel||'':''}}).filter(t=>t.amt);
  RECD={src,S,tx,T:{}};const pt=C.recPt||{};
  /* chaque transaction importée d'un relevé appartient à CE relevé (t.rel = « du_au » du relevé d'où elle vient), même si sa date déborde
     ou tombe sur le jour partagé avec le relevé voisin; les autres (saisies, écritures, autre compte) se rattachent par la date */
  const relS=t=>{if(!t.rel)return null;const x=S.find(s=>s.du+'_'+s.au===t.rel);if(x)return x;const[a,b]=t.rel.split('_');const L=S.filter(s=>s.du>=a&&s.au<=b);
    return L.find(s=>t.date>=s.du&&t.date<=s.au)||(L.length===1?L[0]:null)};tx.forEach(t=>t.st_=relS(t));
  /* relevé à cheval sur la fin (ou le début) de l'exercice : on concilie la partie dans l'exercice, avec un solde de fin calculé
     d'après les opérations du relevé lui-même (celles d'après la fin d'exercice sont mises de côté pour l'exercice suivant) */
  {const b=exBornesImp();if(b){const[xd,xf]=b,att=(C.attente||[]).filter(x=>x.src===src&&x.rel);const S2=[];
    for(const s of S){if(!(s.du<xd&&s.au>=xd)&&!(s.du<=xf&&s.au>xf)){S2.push(s);continue}
      /* solde à la borne : on part du solde imprimé le plus proche et on retire seulement les opérations SÛREMENT de ce relevé
         (rattachées par leur relevé d'origine, ou datées hors du jour partagé avec un relevé voisin) */
      const nxt=S.find(q=>q!==s&&q.du===s.au),prv=S.find(q=>q!==s&&q.au===s.du);
      const mem=x=>{const r=x.st_||relS(x);if(r)return r===s;if(x.date<s.du||x.date>s.au)return false;if((nxt&&x.date===s.au)||(prv&&x.date===s.du))return false;return true};
      const cand=tx.filter(t=>!t.ext).concat((C.attente||[]).filter(x=>x.src===src)).filter(mem),som=f=>cand.filter(f).reduce((a,x)=>a+x.amt,0);
      const du=s.du<xd?xd:s.du,au=s.au>xf?xf:s.au,sd=s.du<xd?s.sd+som(x=>x.date<xd):s.sd;let sf=s.sf,doute='';
      if(s.au>xf){const arr=s.sf-som(x=>x.date>xf),av=sd+som(x=>x.date>=du&&x.date<=xf),apres=cand.some(x=>x.date>xf);
        /* deux calculs : à rebours depuis le solde de fin imprimé, et en avançant depuis le solde de début; s'ils diffèrent, on garde le plus sûr et on le signale */
        sf=apres?arr:av;if(arr!==av&&apres)doute=` Calculé à rebours depuis le solde de fin imprimé (${fmtN(s.sf)} $) moins les opérations d’après le ${xf}; en avançant depuis le solde de début, on obtenait ${fmtN(av)} $ (un virement jumelé, comme un paiement de carte, n’y est pas compté).`}
      const v={...s,du,au,sd,sf,nom:(s.nom||'')+' (partie dans l’exercice)',info:`Relevé du ${s.du} au ${s.au}; solde ${s.au>xf?'au '+xf:'au '+xd} calculé d’après ses opérations.${doute}`};
      tx.forEach(t=>{if(t.st_===s)t.st_=(t.date>=du&&t.date<=au)?v:'hors'});S2.push(v)}
    S.length=0;S.push(...S2);
    /* partie d'un relevé coupée à l'import : son solde au ${xf} avait été calculé en avançant. On le recalcule à rebours depuis le solde
       de fin IMPRIMÉ du relevé (gardé avec la partie d'après) moins les opérations d'après la fin d'exercice; s'ils diffèrent, on prend le second */
    S.forEach((s,i)=>{if(s.au!==xf||!/\(partie dans l’exercice\)/.test(s.nom||''))return;const base=(s.nom||'').replace(/ \(partie dans l’exercice\).*$/,'');
      const f=[...(C.attenteSt||[]),...(C.stmts||[])].find(x=>x.src===src&&x.du===addDays(xf,1)&&(x.nom||'').startsWith(base));if(!f||f.sf==null)return;
      const apres=(C.attente||[]).filter(x=>x.src===src&&x.date>xf&&x.date<=f.au).reduce((a,x)=>a+x.amt,0),arr=f.sf-apres;
      if(Math.abs(arr-s.sf)>0)S[i]=Object.assign(Object.create(null),s,{sf:arr,info:`Solde au ${xf} recalculé depuis le solde de fin imprimé (${fmtN(f.sf)} $) moins les opérations d’après le ${xf} (${fmtN(apres)} $); le calcul fait à l’import donnait ${fmtN(s.sf)} $.`});if(S[i]!==s)tx.forEach(t=>{if(t.st_===s)t.st_=S[i]})});}}
  /* on montre les relevés de l'exercice affiché; ceux des autres exercices restent dans le calcul (chaînage des soldes) mais sont masqués */
  const bVis=exBornes(),vis=s=>!bVis||(s.au>=bVis[0]&&s.du<=bVis[1]);const nVis=S.filter(vis).length,nMasq=S.length-nVis;
  let ok=0,prev=null;const rows=S.map((s,i)=>{let T=tx.filter(t=>t.st_?t.st_===s:t.date>=s.du&&t.date<=s.au),share='';
    const sh=new Set();if(S[i-1]&&S[i-1].au===s.du)sh.add(s.du);if(S[i+1]&&S[i+1].du===s.au)sh.add(s.au);
    if(sh.size&&T.some(t=>!t.st_&&sh.has(t.date))){const core=T.filter(t=>t.st_||!sh.has(t.date)),B=T.filter(t=>!t.st_&&sh.has(t.date));const tgt=s.sf-s.sd-core.reduce((a,t)=>a+t.amt,0);
      if(B.reduce((a,t)=>a+t.amt,0)!==tgt&&B.length<=18){for(let m=0;m<(1<<B.length);m++){let x=0;for(let k=0;k<B.length;k++)if(m>>k&1)x+=B[k].amt;if(x===tgt){T=core.concat(B.filter((_,k)=>m>>k&1));share=`Jour partagé avec le relevé voisin (${[...sh].map(d=>d.slice(5)).join(', ')}).`;break}}}}const inn=T.filter(t=>t.amt>0).reduce((a,t)=>a+t.amt,0),out=T.filter(t=>t.amt<0).reduce((a,t)=>a+t.amt,0);
    RECD.T[i]=T;const npt=T.filter(t=>pt[t.k]).length;
    const calc=s.sd+inn+out,diff=s.sf-calc;ECS.push({s,diff});const gap=prev&&prev.sf!==s.sd?` Le relevé précédent finit à ${fmtN(prev.sf)}.`:'';const hole=prev&&dd(prev.au,s.du)>1?` Trou du ${prev.au} au ${s.du}.`:'';prev=s;if(!vis(s))return'';if(!diff&&!gap&&!hole)ok++;
    return `<tr><td class="d">${esc(s.du)} au ${esc(s.au)}<div class="why" style="white-space:normal;max-width:300px">${esc(s.nom||'')} · ${esc(s.via||'manuel')}${s.info?` <span title="${esc(s.info)}" style="cursor:help;border-bottom:1px dotted">ⓘ solde calculé</span>`:''}</div></td><td class="num">${fmtN(s.sd)||'0,00'}</td><td class="num">${fmtN(inn)}</td><td class="num">${fmtN(-out)}</td><td class="num">${fmtN(calc)||'0,00'}</td><td class="num">${fmtN(s.sf)||'0,00'}</td><td class="num">${diff?`<span class="bad-b">${fmtN(diff)}</span>`:''}</td><td>${diff?`<span class="pill todo">Ne balance pas ✗</span>`:'<span class="pill ok">Balance ✓</span>'}${T.length?`<div class="why">${npt===T.length?'<strong>Pointé au complet</strong>':`Pointé ${npt} / ${T.length}`}</div>`:''}${gap||hole?`<div class="why" style="color:var(--claret)">${esc(gap+hole)}</div>`:''}${share&&!diff?`<div class="why">${esc(share)}</div>`:''}${diff?`<div class="why">${diff>0?'Il manque des entrées ou il y a des sorties en trop':'Il manque des sorties ou il y a des entrées en trop'} de ${fmtN(Math.abs(diff))} $.${T.length?'':' Aucune transaction importée pour cette période.'}</div>`:''}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="sm${diff?'':' '}" data-recd="${i}">Détail</button>${diff?`<button class="sm pri" data-fx="${i}">Trouver l'écart</button>`:''}<button class="sm" data-del="st-${i}" title="Retirer ce relevé" aria-label="Retirer ce relevé" style="color:var(--claret,#b3261e);padding:4px 10px">✕</button></div></td></tr>`});
  if(o){RECD=R0;return ECS}
  $('recList').innerHTML=rows.join('')||'<tr><td colspan="9" class="empty">Aucun relevé avec soldes pour ce compte. Importez un CSV avec la colonne « Solde », un PDF, ou ajoutez-le à la main ci-dessous.</td></tr>';
  const last=S[S.length-1];let book='';
  if(last&&devOf(src)==='USD'){const bv=balances(LED,null,last.au).get(src)||0;book=`<span class="note">Compte en dollars US : les relevés se concilient en US$ (ci-dessus). Au grand livre, le solde est en $ CA : ${fmtN(bv)} $ CA au ${last.au}. La réévaluation au taux de fin d’exercice est proposée dans Écritures › Régularisations de fin d’exercice.</span>`}
  else if(last){const B=balances(LED,null,last.au);const bv=B.get(src)||0;book=bv===last.sf?`<span class="ok-b">Solde aux livres au ${last.au} : ${fmtN(bv)} $ = relevé.</span>`:`<span class="bad-b">Solde aux livres au ${last.au} : ${fmtN(bv)} $, relevé : ${fmtN(last.sf)} $ (écart ${fmtN(last.sf-bv)} $).</span> <span class="note">Vérifiez le solde d'ouverture du compte ${esc(src)} dans Écritures, ou un relevé manquant.</span>`}
  let ouvChk='',ouvOk=true;{const o=C.ouv,s0=o&&S.find(s=>s.du===o.date);if(s0&&o.s){const us=devOf(src)==='USD',livres=(o.s[src]||0)+adjOuv;let att=s0.sd,txt=`${fmtN(s0.sd)||'0,00'} $`;
    if(us){const r=tauxDe(veille(o.date))||tauxDe(o.date);att=r?Math.round(s0.sd*r):null;txt=`${fmtN(s0.sd)} US$${r?` ≈ ${fmtN(att)} $ CA (taux ${r})`:''}`}
    const rd=redr.map(e=>`« ${e.ref||''} ${e.desc||''} »`.replace('«  ','« ')).join(', ');
    if(att!=null&&Math.abs(att-livres)>(us?Math.abs(att)*0.02:0)){ouvOk=false;ouvChk=`<p class="msg err" style="margin:6px 0">Solde d’ouverture au ${o.date} : ${fmtN(livres)||'0,00'} $ CA aux livres, mais le relevé donne ${txt}. Écart de ${fmtN(att-livres)} $ CA, à valider avec les états de l’an dernier (Réglages › Soldes d’ouverture), ou à redresser par une écriture datée du ${o.date}.</p>`}
    else if(adjOuv&&!0)ouvChk='';/* le bandeau vert dit déjà « solde d’ouverture qui concorde » */}}
  const out=tx.filter(t=>!S.some(s=>t.date>=s.du&&t.date<=s.au)).length;
  /* ce qui touche ce compte depuis ailleurs (autres relevés, écritures, factures) : explique un écart entre les livres et le relevé */
  let ext='';{const X=LED.filter(e=>!redr.includes(e)&&e.src!==src&&(!last||e.date<=last.au)&&e.lines.some(l=>l[0]===src)).map(e=>({e,c:e.lines.filter(l=>l[0]===src).reduce((a,l)=>a+l[1],0)})).filter(x=>x.c);
    if(X.length){const tot=X.reduce((a,x)=>a+x.c,0);const nAC=X.filter(x=>x.e.aConf).length;ext=`<details id="recExt" style="margin:6px 0"${RECEXT||nAC||(last&&devOf(src)!=='USD'&&(balances(LED,null,last.au).get(src)||0)!==last.sf)?' open':''}><summary><strong>${X.length} opération(s) d’autres comptes ou d’écritures touchent ce compte</strong>${nAC?` <span class="pill" style="background:#fdecea;color:#b3261e;border-color:#f2b8b5">${nAC} à confirmer</span>`:''} (total ${fmtN(tot)} $). Un virement entre vos comptes doit avoir son pendant ici; sinon, c’est souvent une transaction classée dans ce compte par erreur.</summary>
      <table class="rep" style="margin-top:6px"><tr class="grp"><td>Date</td><td>Provenance</td><td>Description</td><td class="num">Montant</td></tr>${X.slice(0,200).map(({e,c})=>{const o=e.pair?LED.find(x=>x.pair===e.pair&&x!==e):null;const tx=o&&o.dev==='USD'&&e.dev!=='USD'&&o.amt?Math.abs(e.amt/o.amt):o&&e.dev==='USD'&&o.dev!=='USD'&&e.amt?Math.abs(o.amt/e.amt):null,bdc=tx?tauxDe(o.dev==='USD'?o.date:e.date):null;
        const pend=e.pair&&!o?`<div class="why" style="color:var(--claret)">↔ Pendant introuvable dans les autres comptes : cet appariement est refait automatiquement à la prochaine ouverture de la conciliation.</div>`:o?`<div class="why">↔ Apparié avec : <strong>${esc(o.date)} · ${esc(o.src+' '+accName(o.src))}</strong> · ${esc(String(o.desc).replace(/ \[.*\]$/,''))} · <strong>${fmtN(o.amt)}${o.dev==='USD'?' US$':' $'}</strong>${tx?` · taux implicite ${tx.toFixed(4)}${bdc?` (Banque du Canada ${bdc}, écart ${(Math.abs(tx/bdc-1)*100).toFixed(1)} %)`:''}`:''}</div>`:'';return`<tr><td class="d">${esc(e.date)}</td><td>${e.kind==='rel'?esc(e.src+' '+accName(e.src)):e.kind==='je'?'Écriture '+esc(e.ref||''):'Facture'}</td><td>${esc(e.desc)}${e.st==='suggere'?' <span class="pill">suggérée par l’IA</span>':e.aConf?` <span class="pill todo">appariée — à confirmer</span> <button class="sm pri" data-pconf="${esc(e.pair)}">Confirmer</button> <button class="sm" data-pdef="${esc(e.pair)}">Défaire</button>`:e.st==='apparie'?' <span class="pill ok">appariée</span>':''}</td><td class="num">${fmtN(c)}</td></tr>${pend?`<tr><td></td><td colspan="3" style="padding-top:0">${pend}</td></tr>`:''}`}).join('')}</table></details>`}}
  const bookOk=last&&!usd?(balances(LED,null,last.au).get(src)||0)===last.sf:true,tout=nVis&&ok===nVis&&ouvOk&&bookOk;
  const banner=S.length?(tout?`<div style="background:#e6f4ef;border:1px solid #9fd3c0;border-radius:10px;padding:10px 14px;margin:8px 0"><strong style="color:#14664a">✓ Compte concilié au ${esc(last.au)}</strong> : ${nVis} relevé(s) qui balancent${usd?' (en US$)':`, solde aux livres = relevé (${fmtN(last.sf)||'0,00'} $)`}, solde d’ouverture qui concorde.${usd?' Il restera la réévaluation au taux de fin d’exercice (Écritures › Régularisations).':''}</div>`
    :`<div style="background:#fdf0f0;border:1px solid #e7b4b4;border-radius:10px;padding:10px 14px;margin:8px 0"><strong style="color:#9b1c1c">À régler avant de dire « concilié »</strong> : ${[nVis-ok?`${nVis-ok} relevé(s) qui ne balancent pas`:'',!ouvOk?'le solde d’ouverture':'',!bookOk?'le solde aux livres en fin de période':''].filter(Boolean).join(', ')}.</div>`):'';
  $('recSum').innerHTML=banner+ouvChk+ext+(S.length?`<p><strong>${ok} relevé(s) sur ${nVis} concilié(s).</strong> ${book}${nMasq?` <span class="note">${nMasq} relevé(s) d’autres exercices masqué(s) : affichez l’exercice concerné pour les voir.</span>`:''}${out?` <span class="note">${out} transaction(s) hors des périodes de relevés.</span>`:''}</p>`:'');
  $('recList').querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{FX={st:S[+b.dataset.fx],src};$('fxFile').click()});
  $('recList').querySelectorAll('[data-recd]').forEach(b=>b.onclick=()=>recDetail(+b.dataset.recd,b.closest('tr')));
  $('recList').querySelectorAll('[data-del^="st-"]').forEach(b=>b.onclick=()=>confirm2(b,'',async()=>{const s=S[+b.dataset.del.slice(3)];const rel=s.du+'_'+s.au;
    /* relevé versé dans le mauvais compte (ex. un relevé Visa dans le compte de banque) : on peut retirer aussi ses transactions */
    let n=0;try{if(!LED)LED=await loadLedger();n=LED.filter(e=>e.kind==='rel'&&e.src===s.src&&e.rel===rel).length}catch(e){}
    let avec=false;if(n)avec=confirm(`Retirer aussi les ${n} transaction(s) lues dans ce relevé (${s.nom||rel}) du compte ${s.src} ${accName(s.src)}?\n\nOK = retirer le relevé ET ses transactions (ex. relevé versé dans le mauvais compte : reversez-le ensuite dans le bon).\nAnnuler = retirer seulement les soldes du relevé (les transactions restent).`);
    if(avec){const k=await supTxRel(s.src,rel,s.du,s.au);audit('Relevé retiré avec ses transactions',`${s.src} ${s.nom||''} ${rel} : ${k} transaction(s)`);msg(`${k} transaction(s) du relevé ${s.nom||rel} retirée(s) du compte ${s.src}.`)}
    C.stmts=C.stmts.filter(x=>x!==s);saveClient();if(avec)try{await pairInterne()}catch(e){}runRec(true)}))}
function stmtAuto(g,nom,src){if(g.bal==null||g.bal<0)return null;const inv=/^2/.test(src);const R=[];
  for(const r of g.body){const date=toISO(r[g.date]||'',g.order);if(!date)continue;let c;if(g.amt>=0)c=toCents(r[g.amt]);else{const o=toCents(r[g.out]),i=toCents(r[g.inn]);if(o===null&&i===null)continue;c=(i?Math.abs(i):0)-(o?Math.abs(o):0)}
    let b=toCents(r[g.bal]);if(c==null||b==null)continue;if(inv){c=-c;b=-b}R.push({date,c,b})}
  if(!R.length)return null;const asc=R[0].date<=R[R.length-1].date;const F=asc?R[0]:R[R.length-1],L=asc?R[R.length-1]:R[0];return{src,du:F.date,au:L.date,sd:F.b-F.c,sf:L.b,nom,via:'CSV'}}
async function recFiles(files){const src=$('recSrc').value;let ok=0,bad=[];
  for(const [k,f] of files.entries()){$('recMsg').textContent=`Lecture de ${f.name} (${k+1}/${files.length})…`;
    try{let st=null;if(/\.pdf$/i.test(f.name)){if(!sampleFn)throw 0;const pages=await pdfPages(f);
        const s=await sampleFn.json(`Texte de la première et de la dernière page d'un relevé bancaire ou de carte de crédit canadien :\n${pages[0].slice(0,2500)}\n...\n${pages[pages.length-1].slice(-2500)}\n\nDonne la période et les soldes. Réponds uniquement en JSON : {"du":"AAAA-MM-JJ","au":"AAAA-MM-JJ","solde_debut":1234.56,"solde_fin":1234.56,"carte":false}. Pour une carte de crédit, carte=true et les soldes sont les montants dus (positifs). Un solde débiteur (découvert) est négatif.`,{modelTier:'default'});
        const du=toISO(String(s?.du||'')),au=toISO(String(s?.au||''));if(du&&au&&s.solde_debut!=null&&s.solde_fin!=null){const sg=s.carte?-1:1;st={src,du,au,sd:sg*Math.round(Number(s.solde_debut)*100),sf:sg*Math.round(Number(s.solde_fin)*100),nom:f.name,via:'IA'}}}
      else{const rows=await rowsOf(f);if(rows.length>1)st=stmtAuto(guess(rows),f.name,src)}
      if(st){addStmt(st);ok++}else bad.push(f.name)}catch(e){bad.push(f.name)}}
  saveClient();$('recMsg').textContent=`${ok} relevé(s) ajouté(s) à la conciliation du compte ${src}.${bad.length?` Soldes introuvables dans : ${bad.join(', ')} (ajoutez-les à la main ci-dessous).`:''}`;runRec(true)}
$('recFile').onchange=e=>{const f=[...e.target.files];e.target.value='';recFiles(f)};dropzone($('recDrop'),recFiles);
let FX=null;
async function addToPeriods(list,src){const by=new Map();list.forEach(x=>{const m=x.date.slice(0,7);by.set(m,[...(by.get(m)||[]),x])});let n=0;
  for(const[m,L]of by){let p={mois:m,src,tx:[],statut:'en cours'};const d=await readPeriod(m,src);if(d){p={...p,...d,tx:(d.tx||[]).map(t=>({...t,id:++seq}))}}
    n+=mergeInto(p,L).added;savePerFlush(p)}await pWriting;LED=null;if(P&&P.src===src)P.multi?openRange():openPeriod();return n}
$('fxFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!FX)return;const{st,src}=FX;const box=$('fxBox');box.hidden=false;box.innerHTML='<p class="note">Lecture du relevé…</p>';
  try{let T=[];if(/\.pdf$/i.test(f.name)){if(!sampleFn)throw 0;T=await pdfTx(f,t=>box.innerHTML=`<p class="note">${esc(t)}</p>`)}else{const rows=await rowsOf(f);T=autoMap(guess(rows));if(/^2/.test(src))T=T.map(x=>({...x,amt:-x.amt}))}
    T=T.filter(x=>x.date>=st.du&&x.date<=st.au);if(!LED)LED=await loadLedger();
    const A=LED.filter(e=>e.kind==='rel'&&e.src===src&&e.date>=st.du&&e.date<=st.au).map(e=>({date:e.date,desc:e.desc,amt:e.amt,mois:e.mois}));
    const pool=[...A];const miss=[];T.forEach(x=>{let k=pool.findIndex(a=>a.amt===x.amt&&a.date===x.date);if(k<0)k=pool.findIndex(a=>a.amt===x.amt&&dd(a.date,x.date)<=3);if(k>=0)pool.splice(k,1);else miss.push(x)});
    const SS=(C.stmts||[]).filter(x=>x.src===src&&x!==st);const shd=new Set(SS.flatMap(x=>[x.du,x.au]).filter(d=>d===st.du||d===st.au));
    const extra=pool.filter(x=>!shd.has(x.date)),onOther=pool.filter(x=>shd.has(x.date));const sum=l=>l.reduce((s,x)=>s+x.amt,0);const tSum=sum(T),relCalc=st.sd+tSum;
    const row=x=>`<tr><td class="d">${esc(x.date)}</td><td>${esc(x.desc)}</td><td class="num">${esc(fmtN(x.amt))}</td></tr>`;
    box.innerHTML=`<h2>Écart du relevé ${esc(st.du)} au ${esc(st.au)}</h2>
      <p>Le relevé contient ${T.length} transaction(s), l'application ${A.length}. ${relCalc!==st.sf?`<span class="bad-b">Attention : même le relevé lu ne balance pas (${fmtN(st.sd)} + ${fmtN(tSum)} ≠ ${fmtN(st.sf)}). Les soldes saisis sont peut-être mal lus : corrigez-les (Retirer, puis Ajouter à la main).</span>`:''}</p>
      ${miss.length?`<h2>Manquantes dans l'application (${miss.length}, ${fmtN(sum(miss))} $)</h2><table class="rep">${miss.map(row).join('')}</table><button class="pri sm" id="fxAdd" style="margin-top:8px">Ajouter ces ${miss.length} transaction(s)</button>`:'<p class="ok-b">Aucune transaction manquante.</p>'}
      ${extra.length?`<h2 style="margin-top:12px">En trop dans l'application (${extra.length}, ${fmtN(sum(extra))} $)</h2><p class="note">Absentes de ce relevé : doublon, mauvaise date, ou transaction d'un autre compte. Ouvrez la période pour la supprimer ou la corriger.</p><table class="rep">${extra.map(x=>`<tr><td class="d">${esc(x.date)}</td><td><a data-open="${esc(x.mois+'|'+src+'|'+x.desc)}">${esc(x.desc)}</a></td><td class="num">${esc(fmtN(x.amt))}</td></tr>`).join('')}</table>`:'<p class="ok-b">Aucune transaction en trop.</p>'}
      ${onOther.length?`<p class="note" style="margin-top:8px">${onOther.length} transaction(s) du ${[...shd].join(' / ')} ne sont pas sur ce relevé mais sur le relevé voisin qui partage cette date : c'est normal.</p>`:''}
      <button class="sm" id="fxClose" style="margin-top:8px">Fermer</button>`;
    $('fxClose').onclick=()=>{box.hidden=true};
    if($('fxAdd'))$('fxAdd').onclick=async()=>{$('fxAdd').disabled=true;const n=await addToPeriods(miss,src);box.innerHTML=`<p class="ok-b">${n} transaction(s) ajoutée(s) et classée(s) par les règles. Vérifiez-les dans Révision.</p>`;runRec(true)};
    box.querySelectorAll('[data-open]').forEach(a=>a.onclick=()=>{const[m,s2,desc]=a.dataset.open.split('|');setTab('rev');$('pMois').value=m;$('pSrc').value=s2;filter='all';document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f==='all'));$('q').value=desc;openPeriod()});
  }catch(err){box.innerHTML='<p class="msg err">Lecture du relevé impossible.</p>'}};
$('recForm').onsubmit=e=>{e.preventDefault();const sd=toCents($('rcSd').value.replace(/\s/g,'')),sf=toCents($('rcSf').value.replace(/\s/g,''));if(sd==null||sf==null||!$('rcDu').value||!$('rcAu').value){$('recMsg')&&($('recMsg').textContent='Entrez les deux dates et les deux soldes.');return}
  addStmt({src:$('recSrc').value,du:$('rcDu').value,au:$('rcAu').value,sd,sf,nom:'',via:'manuel'});saveClient();e.target.reset();runRec()};

