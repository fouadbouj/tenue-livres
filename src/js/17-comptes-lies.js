/* ---------- comptes liés ---------- */
/* sociétés liées : les transactions d'un autre dossier du cabinet (ses relevés et ses comptes liés), lues sans les reverser */
const LIENDOS=new Map();
async function lienCharger(force){const L=(C?.links||[]).filter(l=>l.dossier);let n=0;for(const l of L){if(LIENDOS.has(l.dossier)&&!force)continue;
    const o=CLIENTS.find(x=>x.id===l.dossier)||(local&&LOCAL.clients[l.dossier]&&{id:l.dossier,...LOCAL.clients[l.dossier]});const tx=[],perso=[];
    try{let per=[];if(local)per=Object.entries(LOCAL.periodes).filter(([k])=>k.startsWith(l.dossier+'/')).map(([,v])=>v);else{const q=await db.collection('clients').doc(l.dossier).collection('periodes').get();per=q.docs.map(d=>d.data())}
      per.forEach(p=>(p.tx||[]).forEach(t=>{if(!t.mirror&&(/^[123]/.test(String(t.acct||''))||t.st==='transit'))tx.push([t.date,t.amt,t.desc])}))}catch(e){}
    (o?.links||[]).filter(x=>!x.dossier).forEach(x=>(x.tx||[]).forEach(([d,a,ds])=>perso.push([d,a,`${x.nom} · ${ds||''}`])));
    LIENDOS.set(l.dossier,{nom:o?.nom||'Dossier lié',tx,perso});n++}return n}
const lienPer=T=>{const d=T.map(x=>x[0]).sort();return d.length?` (${d[0]} au ${d[d.length-1]})`:''};
/* mots qui identifient une société liée dans un libellé bancaire (« Virement reçu DR FIROOZI INC. ») */
/* nom complet de la société liée (« DR FIROOZI » pour Dr Firoozi Inc.) : tous ses mots, pour ne pas confondre avec l'actionnaire (« FARAZ FIROOZI ») */
const lienNom=nom=>norm(nom||'').split(/[^A-Z0-9]+/).filter(w=>w.length>=2&&!/^(INC|LTEE|LIMITEE|CORP|LTD|CIE)$/.test(w));
const lienMots=nom=>norm(nom||'').split(/[^A-Z0-9]+/).filter(w=>w.length>=4&&!/^(INC|INCORPOREE|LTEE|LIMITEE|CORP|COMPAGNIE|SOCIETE|GROUPE|ENTREPRISES?|SERVICES?|GESTION|HOLDINGS?|INVESTISSEMENTS?)$/.test(w));
/* toutes les opérations des comptes liés, chacune utilisable une seule fois */
/* dans un compte personnel, seuls les virements, dépôts et retraits peuvent être le pendant d'un virement de la société
   (pas un paiement de carte ou de facture du même montant), et pas un virement reçu de la société liée elle-même */
const lienVir=ds=>/VIR|TRANSF|INTERAC|DEPOT|RETRAIT|\bBM\b|CHEQUE|\bCHQ|\bTRF/.test(norm(String(ds).split(' · ').pop()));
function lienPool(){const pool=[];(C.links||[]).forEach(l=>{if(l.dossier){const D=LIENDOS.get(l.dossier);if(!D)return;D.tx.forEach(([d,a,ds])=>pool.push({l,d,a,ds,used:false,hold:1e9}));
      const autre=lienNom(D.nom),deAutre=ds=>autre.length&&autre.every(w=>new RegExp('\\b'+w+'\\b').test(norm(ds)));
      if(l.perso)D.perso.forEach(([d,a,ds])=>{if(lienVir(ds)&&!deAutre(ds))pool.push({l:{...l,nom:ds.split(' · ')[0]+' ('+D.nom+')',acct:l.perso},d,a,ds,used:false,hold:1e9})});return}
    (l.tx||[]).forEach(([d,a,ds])=>{if(lienVir(ds))pool.push({l,d,a,ds,used:false,hold:1e9})})});return pool}
const lienK=p=>p.d+'|'+p.a+'|'+p.ds,lienId=t=>t.date+'|'+t.amt+'|'+t.desc,lienAuto=t=>t.st==='apparie'&&!t.pair&&!t.mirror&&/^Apparié : /.test(t.why||'');
/* opérations des comptes liés déjà prises par les autres mois du dossier (un dépôt ne sert qu'à un seul virement) */
let LIENUSE=[];
async function lienUsage(){let L=[];try{if(local)L=Object.entries(LOCAL.periodes).filter(([k])=>k.startsWith(C.id+'/')).map(([,v])=>v);else{const q=await db.collection('clients').doc(C.id).collection('periodes').get();L=q.docs.map(d=>d.data())}}catch(e){return}
  const pool=lienPool(),U=[];L.forEach(p=>(p.tx||[]).forEach(t=>{if(!lienAuto(t))return;let k=t.lien;
    if(!k){const c=pool.filter(x=>!x.used&&x.a===-t.amt&&x.l.acct===t.acct&&dd(x.d,t.date)<=7).sort((x,y)=>dd(x.d,t.date)-dd(y.d,t.date))[0];if(!c)return;c.used=true;k=lienK(c)}
    U.push({id:lienId(t),k})}));LIENUSE=U}
/* virement nommé (« Virement envoyé SYLVIE », « Virement reçu X ») : seulement si le nom est celui de l'actionnaire, d'une société liée ou du dossier */
function lienTiersOk(desc){const d=norm(desc||''),m=d.match(/VIREMENT (?:INTERAC )?(?:ENVOYE|RECU|EMIS)(?: A| DE| PAR)?\s+([A-Z][A-Z .'&-]{2,})/);if(!m)return true;
  const nom=m[1].replace(/\b[A-Z]*\d[A-Z0-9]*\b/g,' ').split(/[^A-Z]+/).filter(w=>w.length>=3&&!/^(INTERAC|VIREMENT|COMPTE|BANQUE|DIRECT|AUTO|DEPOT|EN|LIGNE|PAR|MOBILE|EXPIRE|ANNULE)$/.test(w));if(!nom.length)return true;
  const connus=new Set([...motsNom(),...(C.links||[]).flatMap(l=>[...lienNom(l.nom),...String(l.alias||'').split(/[,;]/).flatMap(x=>norm(x).split(/[^A-Z0-9]+/))])].filter(w=>w&&w.length>=3));
  return nom.some(w=>connus.has(w))}
function matchLinks(txs){const pool=lienPool();
  /* pris par un autre mois : on ne le reprend que si on est plus proche en date (l'autre mois le rendra à sa prochaine ouverture) */
  const ici=new Set(txs.map(lienId)),ailleurs=new Map();LIENUSE.filter(u=>!ici.has(u.id)).forEach(u=>{const d0=u.id.split('|')[0],dk=u.k.split('|')[0],e=dd(d0,dk);if(!ailleurs.has(u.k)||e<ailleurs.get(u.k))ailleurs.set(u.k,e)});
  pool.forEach(p=>{const h=ailleurs.get(lienK(p));if(h!=null)p.hold=h});
  /* les appariements automatiques de ces mois-ci sont refaits : un virement plus proche en date peut reprendre son dépôt */
  /* un appariement déjà fait n'est jamais défait : son pendant reste réservé */
  const avant=new Map();txs.forEach(t=>{if(!lienAuto(t))return;let c=t.lien&&pool.find(p=>!p.used&&lienK(p)===t.lien);
    if(!c)c=pool.filter(p=>!p.used&&p.a===-t.amt&&p.l.acct===t.acct&&dd(p.d,t.date)<=7).sort((x,y)=>dd(x.d,t.date)-dd(y.d,t.date))[0];if(c){c.used=true;if(!t.lien)t.lien=lienK(c)}});
  /* réparation : virements défaits par erreur (« Appariement pas certain ») : remis avec leur pendant, comme avant */
  const RP=/^Appariement pas certain/;txs.filter(t=>t.st==='transit'&&RP.test(t.why||'')).map(t=>[t,pool.filter(p=>!p.used&&p.l.acct&&p.a===-t.amt&&dd(p.d,t.date)<=7).sort((x,y)=>dd(x.d,t.date)-dd(y.d,t.date))[0]]).filter(([,c])=>c)
    .sort((x,y)=>dd(x[1].d,x[0].date)-dd(y[1].d,y[0].date)).forEach(([t,c])=>{if(c.used)return;c.used=true;avant.set(t,'');Object.assign(t,{acct:c.l.acct,tax:false,st:'apparie',unk:false,lien:lienK(c),why:`Apparié : ${c.l.nom}, ${c.ds?c.ds.slice(0,40)+', ':''}${c.d}`})});
  let n=0;const by={};
  /* appariement au plus près : toutes les paires possibles, la plus proche en date d'abord (un virement du 1er avril prend le dépôt du 1er avril, pas celui d'un envoi du 27 mars) */
  /* « à classer », ou laissé au compte transitoire (même classé là par groupe) */
  const auTr=t=>!t.nolien&&!t.pair&&!t.mirror&&(t.st==='transit'||t.acct===C.tr);
  const libre=txs.filter(auTr);
  /* seulement quand c'est sûr : même montant, au plus 1 jour d'écart, un seul candidat de chaque côté (rien d'autre du même montant à 3 jours près),
     et pas un virement nommé à quelqu'un d'autre (« Virement envoyé Sylvie ») */
  const ok=t=>lienTiersOk(t.desc),proche=(p,t)=>p.l.acct&&p.a===-t.amt&&dd(p.d,t.date)<p.hold;
  /* un virement nommé à quelqu'un d'inconnu passe quand même si l'autre relevé nomme notre société (« Virement reçu Investissements FF Inc. ») */
  const mots=motsNom(),nousNomme=ds=>mots.length&&mots.every(w=>norm(ds||'').includes(w));
  const cand=[];libre.forEach(t=>{const C3=pool.filter(p=>!p.used&&proche(p,t)&&dd(p.d,t.date)<=3);if(C3.length!==1)return;const p=C3[0];if(dd(p.d,t.date)>1)return;if(!ok(t)&&!nousNomme(p.ds))return;
    if(libre.filter(x=>x!==t&&x.amt===t.amt&&dd(p.d,x.date)<=3).length)return;cand.push([dd(p.d,t.date),t,p])});
  cand.sort((x,y)=>x[0]-y[0]||x[1].date.localeCompare(y[1].date));const pris=new Set();
  cand.forEach(([,t,c])=>{if(c.used||pris.has(t))return;c.used=true;pris.add(t);Object.assign(t,{acct:c.l.acct,tax:false,st:'apparie',unk:false,lien:lienK(c),why:`Apparié : ${c.l.nom}, ${c.ds?c.ds.slice(0,40)+', ':''}${c.d}`});
    if(avant.get(t)!==t.acct+'|'+t.why){n++;by[c.l.nom]=(by[c.l.nom]||0)+Math.abs(t.amt)}});
  let rendus=0;const repares=[...avant.keys()].length;n+=repares;
  /* pendant possible mais pas sûr (2 à 7 jours d'écart, seul candidat) : indiqué, pas classé */
  libre.filter(t=>t.st==='transit'&&ok(t)).forEach(t=>{const C7=pool.filter(p=>!p.used&&proche(p,t)&&dd(p.d,t.date)<=7);if(C7.length===1&&!t.why)t.why=`Pendant possible : ${C7[0].l.nom}, ${C7[0].d} (${dd(C7[0].d,t.date)} jours d’écart) — à confirmer`});
  /* sans pendant dans les relevés de l'autre dossier (mois pas encore versé là-bas) : le nom de la société liée dans le libellé suffit */
  txs.forEach(t=>{if(!auTr(t))return;const d=norm(t.desc||'');
    const l=(C.links||[]).find(l=>l.dossier&&l.acct&&(m=>m.length&&m.every(w=>new RegExp('\\b'+w+'\\b').test(d)))(lienNom(l.nom)));if(!l)return;
    Object.assign(t,{acct:l.acct,tax:false,st:'auto',unk:false,why:`Nom de la société liée (${l.nom}) dans le libellé`});n++;by[l.nom]=(by[l.nom]||0)+Math.abs(t.amt)});
  /* virement à l'actionnaire lui-même (« Virement envoyé KHODAM ») sans pendant dans ses relevés : au compte de l'actionnaire */
  txs.forEach(t=>{if(!auTr(t))return;const d=norm(t.desc||'');for(const l of C.links||[]){const cible=l.dossier?l.perso:l.acct,noms=String(l.alias||'').split(/[,;]/).map(x=>norm(x).trim()).filter(x=>x.length>=3);
      const w=noms.find(x=>new RegExp('\\b'+x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b').test(d));if(!cible||!w)continue;
      Object.assign(t,{acct:cible,tax:false,st:'auto',unk:false,why:`Virement à l’actionnaire (${w}) : aucun pendant trouvé dans ses relevés`});n++;by[l.nom]=(by[l.nom]||0)+Math.abs(t.amt);break}});
  LIENUSE=LIENUSE.filter(u=>!ici.has(u.id)).concat(txs.filter(t=>lienAuto(t)&&t.lien).map(t=>({id:lienId(t),k:t.lien})));
  return{n:n+rendus,by,rendus}}
function autoMatch(){if(!P)return 0;const ni=matchInvoices(P.tx);if(ni)msg(($('msg').textContent+` ${ni} paiement(s) de facture apparié(s).`).trim());if(!(C.links||[]).length)return ni;const r=matchLinks(P.tx);
  const nb=r.n-r.rendus;if(nb)msg(($('msg').textContent+` ${nb} virement(s) apparié(s) : `+Object.entries(r.by).map(([k,v])=>`${k} ${fmt(v)}`).join(', ')+'.').trim());if(r.rendus)msg(($('msg').textContent+` ${r.rendus} virement(s) remis à classer : leur pendant a été pris par un virement plus proche en date.`).trim());return r.n+ni}
function lnkTypeUI(){const d=$('lnkType').value==='dos';$('lnkDosL').hidden=$('lnkPersoL').hidden=$('lnkDosNote').hidden=!d;$('lnkNomL').hidden=d}
$('lnkType').onchange=lnkTypeUI;
function renderLinks(){const L=C.links||[];$('lnkAcct').innerHTML='<option value="__new">+ Nouveau compte…</option>'+OPTS;
  $('lnkDos').innerHTML=CLIENTS.filter(x=>!x.deleted&&x.id!==C.id).sort((a,b)=>String(a.nom).localeCompare(String(b.nom),'fr')).map(x=>`<option value="${esc(x.id)}">${esc(x.nom)}</option>`).join('');
  $('lnkPerso').innerHTML='<option value="">— ne pas reconnaître —</option>'+OPTS;{const a=actPassif();if(a)$('lnkPerso').value=a}lnkTypeUI();
  const pick=findAcc(/SOCIETES? (MERE|APPARENTEES?|LIEES?)|COMPAGNIES? LIEES|HOLDING|PORTEFEUILLE|INTERSOCIETE/)||actPassif();if(pick)$('lnkAcct').value=pick;
  $('lnkList').innerHTML=L.length?L.map(l=>{const ds=(l.tx||[]).map(x=>x[0]).sort();if(l.dossier){const D=LIENDOS.get(l.dossier);return `<tr><td><strong>${esc(l.nom)}</strong><div class="why">Société liée · autre dossier du cabinet</div></td><td><select data-la="${esc(l.id)}" aria-label="Compte">${OPTS.replace(`value="${esc(l.acct)}"`,`value="${esc(l.acct)}" selected`)}</select>${l.perso?`<div class="why">Comptes personnels : ${esc(l.perso+' '+accName(l.perso))}</div><div class="why" style="margin-top:4px">Ses noms dans les virements : <input data-lal="${esc(l.id)}" value="${esc(l.alias||'')}" placeholder="ex. KHODAM" style="width:140px;padding:2px 6px" title="Un virement à ce nom sans pendant trouvé va au compte de l’actionnaire"></div>`:''}</td><td>${D?`${D.tx.length} transaction(s) de ses relevés${lienPer(D.tx)}${D.perso.length?`<br>${D.perso.length} de ses comptes personnels${lienPer(D.perso)}`:'<br><span class="why">aucun compte personnel dans son dossier</span>'}`:'<span class="why">lecture…</span>'}</td><td><button class="sm danger" data-del="lnk-${esc(l.id)}">Retirer</button></td></tr>`}
    return `<tr><td><strong>${esc(l.nom)}</strong></td><td><select data-la="${esc(l.id)}" aria-label="Compte">${OPTS.replace(`value="${esc(l.acct)}"`,`value="${esc(l.acct)}" selected`)}</select><div class="why" style="margin-top:4px">Ses noms dans les virements : <input data-lal="${esc(l.id)}" value="${esc(l.alias||'')}" placeholder="ex. KHODAM" style="width:140px;padding:2px 6px" title="Un virement à ce nom sans pendant trouvé va au compte de l’actionnaire"></div></td><td>${(l.tx||[]).length?`${(l.tx||[]).length} transactions, ${esc(ds[0])} au ${esc(ds[ds.length-1])}`:'<span class="why">aucun</span>'}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="sm" data-lf="${esc(l.id)}">Verser des relevés</button><button class="sm danger" data-del="lnk-${esc(l.id)}">Retirer</button></div></td></tr>`}).join('')
    :'<tr><td colspan="4" class="empty">Aucun compte lié. Ajoutez la holding ou un compte personnel du propriétaire.</td></tr>'}
$('lnkList').addEventListener('change',e=>{const id=e.target.dataset.lal;if(!id)return;const l=(C.links||[]).find(x=>x.id===id);if(!l)return;l.alias=e.target.value.trim().slice(0,120);saveClient();audit('Compte lié',`${l.nom} : noms de l’actionnaire « ${l.alias} »`)});
$('lnkAcct').onchange=()=>{if($('lnkAcct').value==='__new')newAccount(null,no=>{renderLinks();if(no)$('lnkAcct').value=no})};
$('lnkForm').onsubmit=async e=>{e.preventDefault();const acct=$('lnkAcct').value;if(acct==='__new')return;
  if($('lnkType').value==='dos'){const id=$('lnkDos').value,o=CLIENTS.find(x=>x.id===id);if(!o)return;if((C.links||[]).some(l=>l.dossier===id)){$('lnkMsg').textContent='Ce dossier est déjà lié.';return}
    C.links=[...(C.links||[]),{id:'l'+Date.now().toString(36),nom:o.nom,acct,dossier:id,perso:$('lnkPerso').value||'',tx:[]}];saveClient();renderLinks();await lienCharger();await lienUsage();renderLinks();
    const D=LIENDOS.get(id);$('lnkMsg').textContent=`✓ ${o.nom} lié : ${D?.tx.length||0} transaction(s) lue(s)${D?.perso.length?` et ${D.perso.length} de ses comptes personnels`:''}. Les virements seront reconnus à l’ouverture des mois.`;audit('Société liée ajoutée',o.nom);return}
  const nom=$('lnkNom').value.trim();if(!nom){$('lnkMsg').textContent='Nom requis.';return}
  C.links=[...(C.links||[]),{id:'l'+Date.now().toString(36),nom,acct,tx:[]}];$('lnkNom').value='';saveClient();renderLinks();$('lnkMsg').textContent=`« ${nom} » ajouté. Versez maintenant ses relevés.`};
let lnkTarget=null;
$('lnkList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.lf){lnkTarget=b.dataset.lf;$('lnkFile').click();return}
  if(b.dataset.del?.startsWith('lnk-'))confirm2(b,'',()=>{const id=b.dataset.del.slice(4);C.links=C.links.filter(l=>l.id!==id);saveClient();renderLinks()})});
/* changer le compte d'un lien déplace aussi les virements déjà reconnus par ce lien */
async function lienDeplacer(l,de,vers){if(P&&pTimer)savePerNow();await pWriting;let n=0;const mien=t=>t.acct===de&&(String(t.why||'').startsWith('Apparié : '+l.nom)||String(t.why||'').includes('('+l.nom+')'))&&!monthLocked(t.date.slice(0,7));
  const per=local?Object.entries(LOCAL.periodes).filter(([k])=>k.startsWith(C.id+'/')):(await db.collection('clients').doc(C.id).collection('periodes').get()).docs.map(d=>[d.id,d.data()]);
  for(const[k,doc]of per){const T=(P&&!P.multi&&P.mois===doc.mois&&P.src===doc.src)?P.tx:doc.tx||[];let c=0;T.forEach(t=>{if(mien(t)){t.acct=vers;c++}});if(!c)continue;n+=c;doc.tx=T;doc.updated=new Date().toISOString();if(local)LOCAL.periodes[k]=doc;else await db.collection('clients').doc(C.id).collection('periodes').doc(k).set(doc)}
  if(P&&P.multi)P.tx.forEach(t=>{if(mien(t))t.acct=vers});LED=null;if(P)render();return n}
$('lnkList').addEventListener('change',async e=>{const id=e.target.dataset.la;if(!id)return;const l=C.links.find(x=>x.id===id);if(!l)return;const de=l.acct,vers=e.target.value;l.acct=vers;saveClient();
  if(de&&de!==vers){const n=await lienDeplacer(l,de,vers);if(n){$('lnkMsg').textContent=`${n} virement(s) reconnu(s) par ${l.nom} déplacé(s) de ${de} à ${vers}.`;audit('Compte lié',`${l.nom} : ${de} → ${vers}, ${n} virement(s) déplacé(s)`)}}});
function autoMap(g){const res=[];for(const r of g.body){const date=toISO(r[g.date]||'',g.order);if(!date)continue;let c;
  if(g.amt>=0)c=toCents(r[g.amt]);else{const o=toCents(r[g.out]),i=toCents(r[g.inn]);if(o===null&&i===null)continue;c=(i?Math.abs(i):0)-(o?Math.abs(o):0)}
  if(!c)continue;res.push({date,desc:[r[g.desc]].filter(Boolean).join(' '),amt:c})}return res}
$('lnkFile').onchange=async e=>{const files=[...e.target.files];e.target.value='';const l=(C.links||[]).find(x=>x.id===lnkTarget);if(!l)return;
  const say=t=>$('lnkMsg').textContent=t;let all=[];
  for(const f of files){try{if(/\.pdf$/i.test(f.name)){all=all.concat(await pdfTx(f,say))}
      else{const rows=await rowsOf(f);if(rows.length>1)all=all.concat(autoMap(guess(rows)))}}catch(err){console.error(err);say(`Lecture impossible de ${f.name} : ${err.message||err}.`)}}
  if(!all.length){say('Aucune transaction reconnue dans ces relevés.');return}
  const have=new Set((l.tx||[]).map(x=>x.join('|')));let n=0;
  all.forEach(x=>{const row=[x.date,x.amt,norm(x.desc).slice(0,40)];if(!have.has(row.join('|'))){l.tx=[...(l.tx||[]),row];have.add(row.join('|'));n++}});
  l.tx.sort((a,b)=>a[0].localeCompare(b[0]));saveClient();renderLinks();
  const m=P?matchLinks(P.tx).n:0;if(m){render();savePer()}
  say(`${n} transaction(s) ajoutée(s) pour « ${l.nom} ».${m?` ${m} virement(s) de la période ouverte apparié(s).`:''}`)};
$('lnkRun').onclick=()=>{if(!P||!P.tx.length){$('lnkMsg').textContent='Ouvrez d’abord une période dans Révision.';return}
  const r=matchLinks(P.tx);if(r.n){render();savePer()}
  if(r.n){$('lnkMsg').textContent=(r.rendus?`${r.rendus} remis à classer (pendant pris par un virement plus proche). `:'')+`${r.n-r.rendus} virement(s) apparié(s) : `+Object.entries(r.by).map(([k,v])=>`${k} ${fmt(v)}`).join(', ')+'.';return}
  $('lnkMsg').textContent=diag()};
function diag(){const L=C.links||[],ds=P.tx.map(t=>t.date).sort(),from=ds[0],to=ds[ds.length-1];
  const per=P.multi?`${moisLbl(P.mois)} à ${moisLbl(P.to)}`:moisLbl(P.mois);
  const done=P.tx.filter(t=>t.st==='apparie').length;
  const cand=P.tx.filter(t=>t.st!=='manuel'&&t.st!=='apparie'&&(t.st==='transit'||AMBIG.test(norm(t.desc))));
  const lt=lienPool().map(x=>({l:x.l,d:x.d,a:x.a}));
  const inR=lt.filter(x=>x.d>=from&&dd(x.d,from)>=-6&&x.d<=to||dd(x.d,to)<=5);
  const near=lt.filter(x=>x.d>=from&&x.d<=to);
  const sameSign=cand.filter(t=>lt.some(x=>x.a===t.amt&&dd(x.d,t.date)<=1)).length;
  const farDate=cand.filter(t=>lt.some(x=>x.a===-t.amt&&dd(x.d,t.date)>1&&dd(x.d,t.date)<=31)).length;
  const p=[`Aucun nouveau virement apparié dans ${per}.`];
  if(done)p.push(`${done} virement(s) étaient déjà appariés.`);
  if(!lt.length)p.push('Les comptes liés n’ont encore aucun relevé : versez-en, ou vérifiez que le dossier lié a ses relevés.');
  else if(!near.length)p.push(`Les relevés des comptes liés ne couvrent pas cette période (ils vont du ${lt.map(x=>x.d).sort()[0]} au ${lt.map(x=>x.d).sort().pop()}). Ouvrez la bonne période, ou « Plusieurs mois » dans Révision.`);
  else p.push(`${near.length} transaction(s) des comptes liés tombent dans cette période, et ${cand.length} virement(s) du client restent à identifier.`);
  if(sameSign)p.push(`${sameSign} montant(s) correspondent mais avec le même signe : le relevé lié a peut-être ses retraits et dépôts inversés. Retirez-le et reversez-le, ou envoyez-moi une capture.`);
  if(farDate)p.push(`${farDate} montant(s) correspondent à plus d’un jour d’écart : pas appariés d’office, vérifiez-les à la main.`);
  if(cand.length&&lt.length&&!sameSign&&!farDate&&near.length)p.push('Aucun montant identique : les virements ont peut-être été faits en plusieurs fois, ou vers un compte qui n’est pas encore lié.');
  return p.join(' ')}

