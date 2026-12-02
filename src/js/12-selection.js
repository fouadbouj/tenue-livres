/* ---------- sélection multiple ---------- */
function renderBulk(){if(!P){SEL.clear()}else{const ids=new Set(P.tx.map(t=>t.id));for(const id of SEL)if(!ids.has(id))SEL.delete(id)}
  const v=visible();$('selAll').checked=v.length>0&&v.every(t=>SEL.has(t.id));$('selAll').indeterminate=!$('selAll').checked&&v.some(t=>SEL.has(t.id));
  $('bulk').hidden=!SEL.size;if(!SEL.size)return;const sel=P.tx.filter(t=>SEL.has(t.id));
  $('bulkN').textContent=`${sel.length} sélectionnée(s) · ${fmt(sel.reduce((s,t)=>s+t.amt,0))}`;
  if(!$('bulkAcct').options.length||$('bulkAcct').dataset.v!==OPTS.length+''){$('bulkAcct').innerHTML='<option value="">Choisir le compte…</option><option value="__new">+ Nouveau compte…</option>'+OPTS;$('bulkAcct').dataset.v=OPTS.length+''}}
$('selAll').onchange=()=>{const v=visible();if($('selAll').checked)v.forEach(t=>SEL.add(t.id));else v.forEach(t=>SEL.delete(t.id));render()};
$('bulkX').onclick=()=>{SEL.clear();render()};
$('bulkDcl').onclick=()=>declasser(P.tx.filter(t=>SEL.has(t.id)));
$('bulkDel').onclick=e=>confirm2(e.currentTarget,'',()=>{const n=SEL.size;P.tx.filter(t=>SEL.has(t.id)&&t.inv).forEach(t=>{const iv=INV.find(i=>i.id===t.inv);if(iv){delete iv.pay;saveInv(iv).catch(()=>{})}});
  P.tx=P.tx.filter(t=>!SEL.has(t.id));SEL.clear();LED=null;render();savePer();msg(`${n} transaction(s) supprimée(s).`);$('bulkDel').textContent='Supprimer'});
$('bulkAcct').onchange=()=>{if($('bulkAcct').value==='__new')newAccount(null,no=>{$('bulkAcct').dataset.v='';renderBulk();$('bulkAcct').value=no||''})};
/* ---------- classement rapide par groupes : un fournisseur (ou un type d'opération) = une ligne, classée d'un clic ---------- */
let GV='g';const GEXCL=new Set();
function groupes(){const L=(P?.tx||[]).filter(t=>aCl(t)&&!lk(t.date));const M=new Map();
  L.forEach(t=>{const k=(keyOf(t.desc)||norm(t.desc).slice(0,24))+'|'+(t.amt<0?'s':'e');let g=M.get(k);if(!g){g={k,nom:keyOf(t.desc)||t.desc,sens:t.amt<0?'sortie':'entrée',tx:[]};M.set(k,g)}g.tx.push(t)});
  return[...M.values()].map(g=>{const c={};g.tx.forEach(t=>{if(t.st==='suggere'&&t.acct&&t.acct!==C.tr)c[t.acct]=(c[t.acct]||0)+1});const best=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];
    g.prop=best?best[0]:'';g.tax=g.prop?g.tx.filter(t=>t.st==='suggere'&&t.acct===g.prop).some(t=>t.tax):false;g.tot=g.tx.reduce((a,t)=>a+t.amt,0);g.d1=g.tx.map(t=>t.date).sort()[0];g.d2=g.tx.map(t=>t.date).sort().pop();return g})
    .sort((a,b)=>(b.prop?1:0)-(a.prop?1:0)||b.tx.length-a.tx.length||Math.abs(b.tot)-Math.abs(a.tot))}
/* ---------- taxes sur les achats à l'étranger : la TPS/TVQ n'est récupérable que si le fournisseur la facture vraiment ----------
   On liste, par fournisseur, les dépenses marquées « taxes incluses » qui viennent d'un compte en US$ ou d'un fournisseur hors Canada.
   Les grands fournisseurs qui facturent habituellement la TPS/TVQ aux entreprises québécoises restent décochés : c'est vous qui décidez. */
const FACTURE_TAXES=/FACEBK|FACEBOOK|\bMETA\b|GOOGLE|MICROSOFT|MSFT|ADOBE|APPLE\.COM|\bAPPLE\b|AMAZON|AMZN|SHOPIFY|NETFLIX|SPOTIFY|DROPBOX|ZOOM|LINKEDIN|UBER|AIRBNB/;
const ETRANGER=/\b(LONDON|DUBLIN|IRELAND|IRL|GBR|UK|USA|NY|CA\b(?=$)|GA|TX|FL|WA|NJ|DE|NL|AMSTERDAM|PARIS|BERLIN|SINGAPORE|HONG KONG|SYDNEY|TEL AVIV|CRNOMELJ|SAN FRANCISCO|NEW YORK)\b|\.COM(DE|IE|UK|NL)?\b/;
async function taxesEtrangeres(){const L=await iaPeriodes(),M=new Map();
  L.forEach(p=>{const T=(P&&!P.multi&&P.mois===p.mois&&P.src===p.src)?P.tx:p.tx;(T||[]).forEach((t,i)=>{const c={...t};classify(c,p.src);if(!c.tax||c.amt>=0||lk(c.date))return;const us=devOf(p.src)==='USD',n=norm(c.desc);if(!us&&!ETRANGER.test(n))return;
    const k=keyOf(c.desc)||n.slice(0,24);let g=M.get(k);if(!g){g={k,nom:k,tx:[],us:0,can:FACTURE_TAXES.test(n)};M.set(k,g)}g.tx.push({p,i,t,date:c.date,amt:c.amt,desc:c.desc});if(us)g.us++})});
  return[...M.values()].sort((a,b)=>(a.can?1:0)-(b.can?1:0)||b.tx.length-a.tx.length)}
async function taxesEtrangeresUI(){const box=$('txeBox');box.hidden=false;box.innerHTML='<p class="note">Recherche des achats à l’étranger marqués « taxes incluses »…</p>';
  const G=await taxesEtrangeres();if(!G.length){box.innerHTML='<p class="msg" style="margin:6px 0">✓ Aucun achat à l’étranger n’est marqué « taxes incluses ».</p>';return}
  box.innerHTML=`<div style="border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:6px 0 10px;background:#fff">
    <strong>Taxes sur les achats à l’étranger</strong> <span class="note">— ${G.reduce((a,g)=>a+g.tx.length,0)} dépense(s) marquée(s) « taxes incluses » chez des fournisseurs hors Canada ou payées en US$. Un fournisseur étranger ne facture habituellement pas la TPS/TVQ : on la retire. Ceux qui la facturent souvent aux entreprises (Meta, Google, Microsoft, Adobe…) sont décochés : vérifiez une facture avant de décider.</span>
    <table class="rep" style="margin-top:8px"><tr class="grp"><td style="width:28px"></td><td>Fournisseur</td><td class="num">Dépenses</td><td class="num">Total</td><td></td></tr>
    ${G.map((g,i)=>`<tr><td><input type="checkbox" data-txe="${i}"${g.can?'':' checked'} style="width:auto;margin:0"></td><td>${esc(g.nom)}<div class="why">${esc(g.tx[0].desc)}</div></td><td class="num">${g.tx.length}</td><td class="num">${fmt(g.tx.reduce((a,x)=>a+x.amt,0))}${g.us?' US$':''}</td><td>${g.can?'<span class="pill">facture souvent la TPS/TVQ</span>':''}</td></tr>`).join('')}</table>
    <div class="row" style="margin-top:8px;gap:6px"><button class="pri sm" id="txeGo">Retirer les taxes des fournisseurs cochés</button><button class="sm" id="txeX">Fermer</button><span class="msg" id="txeMsg"></span></div></div>`;
  $('txeX').onclick=()=>{box.hidden=true;box.innerHTML=''};
  $('txeGo').onclick=async()=>{const sel=G.filter((g,i)=>box.querySelector(`[data-txe="${i}"]`).checked);if(!sel.length)return;$('txeGo').disabled=true;$('txeMsg').textContent='Correction…';
    if(P&&pTimer)savePerNow();await pWriting;const docs=new Set();let n=0;
    sel.forEach(g=>{g.tx.forEach(x=>{const t=x.t;Object.assign(t,{tax:false,st:t.st==='transit'||t.st==='suggere'?t.st:'manuel',why:(t.why?t.why+' · ':'')+'sans taxes (fournisseur étranger)'});n++;docs.add(x.p)});
      C.rules=(C.rules||[]).map(r=>has(norm(g.tx[0].desc),r.p)?{...r,t:false}:r)});
    for(const p of docs){if(P&&!P.multi&&P.mois===p.mois&&P.src===p.src){clearTimeout(pTimer);pTimer=null;enforceLock(P);savePerFlush(P);continue}p.updated=new Date().toISOString();if(local)LOCAL.periodes[C.id+'/'+p.mois+'_'+p.src]=p;else await db.collection('clients').doc(C.id).collection('periodes').doc(p.mois+'_'+p.src).set(p)}
    saveClient();renderRules();audit('Taxes retirées (achats à l’étranger)',`${n} dépense(s) : ${sel.map(g=>g.nom).join(', ')}`);LED=null;if(P)(P.multi?await openRange():await openPeriod());
    box.innerHTML=`<p class="msg" style="margin:6px 0">✓ Taxes retirées sur ${n} dépense(s) (${sel.length} fournisseur(s)). Les règles de ces fournisseurs sont aussi mises « sans taxes ».</p>`}}
/* total du groupe = seulement les transactions cochées (le total d'origine reste visible si on en décoche) */
function grpTot(g){const S=g.tx.filter(t=>!GEXCL.has(String(t.id))),tot=S.reduce((a,t)=>a+(t.amt||0),0);
  return S.length===g.tx.length?fmt(g.tot):`${fmt(tot)}<div class="gs" style="font-weight:400">${S.length} sur ${g.tx.length} · total ${fmt(g.tot)}</div>`}
function renderGroupes(){const box=$('grpBox');if(!box)return;document.querySelectorAll('[data-gv]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.gv===GV));$('lstBox').hidden=GV==='g';box.hidden=GV!=='g';
  if(GV!=='g'){$('gvNote').textContent='';return}if(!P){box.innerHTML='<p class="note">Choisissez un compte et une période (un mois ou plusieurs) pour classer.</p>';return}
  const G=groupes(),n=G.reduce((a,g)=>a+g.tx.length,0),avec=G.filter(g=>g.prop).length;
  $('gvNote').textContent=n?`${n} transaction(s) à classer en ${G.length} groupe(s)`:'';
  const nf=(P.tx||[]).filter(t=>t.st==='facture').length;$('gvNote').innerHTML=esc($('gvNote').textContent)+(nf?` · <a href="#" id="gvFact">${nf} paiement(s) jumelé(s) à des factures</a>`:'');
  if($('gvFact'))$('gvFact').onclick=e=>{e.preventDefault();GV='l';filter='done';document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f==='done'));$('q').value='facture';render();renderGroupes()};
  if(!n&&!(P.tx||[]).length){box.innerHTML=`<div class="note" style="padding:10px 2px">Aucune transaction pour ${P.multi?`${moisLbl(P.mois)} à ${moisLbl(P.to)}`:moisLbl(P.mois)} · ${esc(P.src+' '+accName(P.src))}.</div>`;return}
  if(!n){box.innerHTML=`<div style="background:#e6f4ef;border:1px solid #9fd3c0;border-radius:10px;padding:12px 16px;margin:6px 0"><strong style="color:#14664a">✓ Tout est classé</strong> pour ${P.multi?`${moisLbl(P.mois)} à ${moisLbl(P.to)}`:moisLbl(P.mois)} · ${esc(P.src+' '+accName(P.src))}. <span class="note">Voyez la « Liste détaillée » pour revoir ou corriger.</span></div>`;return}
  const opt=a=>`<option value="">— Choisir le compte —</option><option value="__new">+ Nouveau compte…</option>`+PLAN.filter(([x,t])=>!isHeader(x,t)).map(([x,t])=>`<option value="${esc(x)}"${x===a?' selected':''}>${esc(x+' '+t)}</option>`).join('');
  box.innerHTML=`<div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:2px 0 6px">
      <span class="note">Les groupes avec un compte proposé sont en haut : vérifiez le compte, puis « Classer ». Les autres : choisissez le compte. « Règle » retient le classement pour les prochains relevés.</span>
      ${sampleFn?`<button class="sm pri" id="gIA" title="Les fournisseurs connus à un seul usage (Wix, Adobe, Mailchimp…) sont classés d’office; les autres reçoivent une proposition à vérifier">✦ Classer avec l’IA</button>`:''}</div>
    <div id="gBulk" hidden><strong id="gbN"></strong><select id="gbA">${opt('')}</select><label class="opt"><input type="checkbox" id="gbT"> Taxes</label><label class="opt"><input type="checkbox" id="gbR" checked> Règles</label><button class="sm pri" id="gbGo">Classer la sélection</button><button class="sm" id="gbX">Désélectionner</button></div>
    ${G.map((g,i)=>`<div class="grp" data-g="${i}"><div class="gh">
      <input type="checkbox" data-gs="${i}" title="Sélectionner ce groupe pour classer plusieurs groupes dans le même compte" style="width:18px;height:18px;margin:0">
      <div style="min-width:0"><div class="gn" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(g.tx[0].desc)}">${esc(g.tx.length===1?g.tx[0].desc:g.nom)}</div><div class="gs">${g.tx.length} ${g.sens}${g.tx.length>1?'s':''} · ${esc(g.d1)}${g.d2!==g.d1?' → '+esc(g.d2):''}</div></div>
      <div class="num" style="font-weight:600;white-space:nowrap" data-gtot>${grpTot(g)}</div>
      <div><select data-ga="${i}">${opt(g.prop)}</select><div style="margin-top:3px">${g.prop?'<span class="src ia">proposé par l’IA</span>':'<span class="src none">aucune proposition</span>'}</div></div>
      <label class="opt" title="Taxes incluses dans le montant"><input type="checkbox" data-gt="${i}"${g.tax?' checked':''}> Taxes</label>
      <label class="opt" title="Retenir pour les prochains relevés"><input type="checkbox" data-gr="${i}"${g.tx.length>1&&!g.tx.some(t=>GEXCL.has(String(t.id)))?' checked':''}> Règle</label>
      <button class="sm pri" data-gc="${i}">Classer (${g.tx.filter(t=>!GEXCL.has(String(t.id))).length})</button></div>
      <details><summary>Voir les ${g.tx.length} transaction(s)</summary><table class="rep" style="margin-top:6px">${g.tx.map(t=>`<tr><td style="width:28px"><input type="checkbox" data-gx="${t.id}"${GEXCL.has(String(t.id))?'':' checked'} title="Décocher pour l’exclure du groupe"></td><td class="d">${esc(t.date)}</td><td>${esc(t.desc)}</td><td class="num">${fmt(t.amt)}</td></tr>`).join('')}</table></details></div>`).join('')}`;
  /* classer un groupe (le bouton du groupe, ou la sélection de plusieurs groupes dans le même compte) */
  const classerG=(g,a,tax,regle)=>{const T=g.tx.filter(t=>!GEXCL.has(String(t.id)));T.forEach(t=>Object.assign(t,{acct:a,tax,st:'manuel',why:'Classé par groupe',unk:false}));
    audit('Classement par groupe',`${T.length} transaction(s) « ${g.nom} » → ${a} ${accName(a)}${tax?', taxes incluses':''}`);
    const p=keyOf(T[0]?.desc||'');if(T.length<g.tx.length||(C.stmts||[]).some(x=>x.src===a))regle=false;/* sélection partielle : pas de règle, sinon elle reclasserait aussi les transactions exclues */if(regle&&p&&p.length>=3){C.rules=(C.rules||[]).filter(r=>!(r.p===p&&(r.s||'les deux')===(g.sens==='sortie'?'sortie':'entree')));C.rules.push({p,a,t:tax,s:g.sens==='sortie'?'sortie':'entree'})}return T.length};
  /* + Nouveau compte… directement dans le menu : le compte créé s'ajoute à tous les menus de la fenêtre et est choisi */
  box.addEventListener('change',e=>{const sl=e.target;if(sl.tagName!=='SELECT'||sl.value!=='__new')return;sl.value='';
    newAccount(null,no=>{if(!no)return;const nm=accName(no);box.querySelectorAll('select[data-ga],#gbA').forEach(x=>{if(![...x.options].some(o=>o.value===no)){const o=document.createElement('option');o.value=no;o.textContent=no+' '+nm;const af=[...x.options].find(o=>o.value&&o.value!=='__new'&&o.value.localeCompare(no,'fr',{numeric:true})>0);x.insertBefore(o,af||null)}});sl.value=no;sl.dispatchEvent(new Event('change',{bubbles:true}))})});
  box.querySelectorAll('[data-gc]').forEach(b=>b.onclick=()=>{const g=G[+b.dataset.gc],a=box.querySelector(`[data-ga="${b.dataset.gc}"]`).value;if(!a){box.querySelector(`[data-ga="${b.dataset.gc}"]`).focus();return}if(!revOk())return;
    const tax=box.querySelector(`[data-gt="${b.dataset.gc}"]`).checked,regle=box.querySelector(`[data-gr="${b.dataset.gc}"]`).checked;
    const n=classerG(g,a,tax,regle);if(regle){saveClient();renderRules()}
    savePer();render();showToast(`<span>✓ ${n} transaction(s) « ${esc(g.nom)} » classée(s) dans ${esc(a)} ${esc(accName(a))}${regle?' · règle retenue':''}.</span>`)});
  const selG=()=>[...box.querySelectorAll('[data-gs]:checked')].map(c=>+c.dataset.gs);
  const majBulk=()=>{const S=selG();$('gBulk').hidden=!S.length;box.querySelectorAll('.grp').forEach(d=>d.classList.toggle('sel',S.includes(+d.dataset.g)));
    if(S.length){const n=S.reduce((a,i)=>a+G[i].tx.filter(t=>!GEXCL.has(String(t.id))).length,0),tot=S.reduce((a,i)=>a+G[i].tx.filter(t=>!GEXCL.has(String(t.id))).reduce((x,t)=>x+t.amt,0),0);
      $('gbN').textContent=`${S.length} groupe(s) · ${n} transaction(s) · ${fmt(tot)}`;const props=[...new Set(S.map(i=>box.querySelector(`[data-ga="${i}"]`).value).filter(Boolean))];if(!$('gbA').value&&props.length===1)$('gbA').value=props[0]}};
  box.querySelectorAll('[data-gs]').forEach(c=>c.onchange=majBulk);
  $('gbX').onclick=()=>{box.querySelectorAll('[data-gs]').forEach(c=>c.checked=false);$('gbA').value='';majBulk()};
  $('gbGo').onclick=()=>{const S=selG(),a=$('gbA').value;if(!S.length)return;if(!a){$('gbA').focus();return}if(!revOk())return;
    const tax=$('gbT').checked,regle=$('gbR').checked;let n=0;S.forEach(i=>{n+=classerG(G[i],a,tax,regle&&G[i].tx.length>1)});if(regle){saveClient();renderRules()}
    savePer();render();showToast(`<span>✓ ${n} transaction(s) de ${S.length} groupe(s) classée(s) dans ${esc(a)} ${esc(accName(a))}${regle?' · règles retenues':''}.</span>`)};
  box.querySelectorAll('[data-gx]').forEach(c=>c.onchange=()=>{const id=String(c.dataset.gx);if(c.checked)GEXCL.delete(id);else GEXCL.add(id);
    const gd=c.closest('[data-g]'),i=+gd.dataset.g,g=G[i],n=g.tx.filter(t=>!GEXCL.has(String(t.id))).length,b=gd.querySelector('[data-gc]');b.textContent=`Classer (${n})`;b.disabled=!n;
    const r=gd.querySelector('[data-gr]');if(n<g.tx.length&&r)r.checked=false;const tt=gd.querySelector('[data-gtot]');if(tt)tt.innerHTML=grpTot(g)});
  if($('gIA'))$('gIA').onclick=async()=>{$('gIA').disabled=true;$('gIA').textContent='L’IA classe…';
    const prev=P.tx.filter(t=>t.st==='suggere'&&!lk(t.date)).map(t=>[t,t.acct,t.tax,t.why]);prev.forEach(([t])=>Object.assign(t,{st:'transit',unk:true}));const avant=P.tx.filter(aCl).length;
    try{await aiSuggest(P.tx)}catch(e){console.warn(e)}prev.forEach(([t,a,x,w])=>{if(t.st==='transit')Object.assign(t,{st:'suggere',acct:a,tax:x,why:w,unk:false})});
    const nIA=P.tx.filter(t=>t.st==='ia').length;audit('Classement par l’IA',`${avant-P.tx.filter(aCl).length} transaction(s) classée(s) d’office (fournisseurs connus)`);savePer();render();
    showToast(`<span>✦ ${avant-P.tx.filter(aCl).length} transaction(s) de fournisseurs connus classée(s) d’office. Le reste a une proposition à vérifier.</span>`)}}
$('txeBtn').onclick=()=>{if(C)taxesEtrangeresUI()};
/* appariement à la demande, avec la raison pour chaque virement de la période qui reste seul */
$('pairBtn').onclick=async()=>{if(!C||!P)return;const b=$('pairBtn');b.disabled=true;b.textContent='Recherche…';
  try{const n=await pairInterne();const L=await iaPeriodes(),own=new Set(L.map(p=>p.src)),all=L.flatMap(p=>(p.tx||[]).map(t=>({t,src:p.src})));
    const seuls=P.tx.filter(t=>!t.pair&&VIR.test(norm(t.desc))&&!lk(t.date));
    const why=t=>{const c=all.filter(x=>x.src!==P.src&&Math.sign(x.t.amt)===-Math.sign(t.amt)&&(devOf(x.src)===devOf(P.src)?Math.abs(x.t.amt+t.amt)<=1:true)&&dd(x.t.date,t.date)<=15).sort((a,b)=>dd(a.t.date,t.date)-dd(b.t.date,t.date));
      if(!c.length)return own.size<2?'un seul compte versé':`aucun montant égal dans les autres comptes (${[...own].filter(x=>x!==P.src).join(', ')}) à 15 jours près : relevé manquant?`;const x=c[0];
      if(x.t.pair)return `le ${x.src} du ${x.t.date} est déjà apparié à un autre virement`;if(lk(x.t.date))return `le ${x.src} du ${x.t.date} est dans un exercice fermé`;
      if(dd(x.t.date,t.date)>4)return `montant trouvé au ${x.src} le ${x.t.date} : plus de 4 jours d’écart (appariez à la main si c’est le même)`;
      if(x.t.st==='manuel'&&!isTr(x.t)&&!own.has(String(x.t.acct)))return `trouvé au ${x.src} le ${x.t.date}, mais classé à la main en ${x.t.acct} ${accName(x.t.acct)} : remettez-le au transitoire`;
      if(x.t.st==='facture')return `trouvé au ${x.src} le ${x.t.date}, mais lié à une facture`;
      if(!VIR.test(norm(x.t.desc))&&!VIR.test(norm(t.desc)))return `trouvé au ${x.src} le ${x.t.date}, mais aucune des deux descriptions ne ressemble à un virement`;return `trouvé au ${x.src} le ${x.t.date}`};
    const box=$('txeBox');box.hidden=false;box.innerHTML=`<div style="border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:6px 0 10px;background:#fff"><strong>${n?`✓ ${n} virement(s) apparié(s).`:'Aucun nouveau virement apparié.'}</strong>
      ${seuls.length?` <span class="note">${seuls.length} virement(s) de cette période restent seuls :</span><table class="rep" style="margin-top:6px">${seuls.slice(0,60).map(t=>`<tr><td class="d">${esc(t.date)}</td><td>${esc(t.desc)}</td><td class="num">${fmt(t.amt)}</td><td class="why">${esc(why(t))}</td></tr>`).join('')}</table>`:' <span class="note">Tous les virements de cette période sont appariés.</span>'}
      <div style="margin-top:6px"><button class="sm" onclick="this.closest('#txeBox').hidden=true">Fermer</button></div></div>`;
    if(n){P.multi?await openRange():await openPeriod()}}
  catch(e){msg('Appariement impossible : '+e.message)}finally{b.disabled=false;b.textContent='Apparier les virements'}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-gv]');if(!b)return;GV=b.dataset.gv;render()});
$('bulkGo').onclick=()=>{const a=$('bulkAcct').value,tx=$('bulkTax').value;if(!a||a==='__new'){$('bulkAcct').focus();return}if(!revOk())return;
  const sel=P.tx.filter(t=>SEL.has(t.id));audit('Classement en lot',`${sel.length} transaction(s) → ${a} ${accName(a)}${tx!==''?(tx==='1'?', taxes cochées':', taxes décochées'):''} : ${sel.slice(0,6).map(txTxt).join(' · ')}${sel.length>6?' …':''}`);sel.forEach(t=>{Object.assign(t,{acct:a,st:'manuel',why:'Classé en lot',unk:false});if(tx!=='')t.tax=tx==='1'});
  SEL.clear();render();savePer();
  const keys=[...new Set(sel.map(t=>keyOf(t.desc)).filter(Boolean))];
  showToast(`<span>${sel.length} transaction(s) classée(s) dans ${esc(a)} ${esc(accName(a))}.${keys.length&&keys.length<=3?` Retenir pour ce client : ${keys.map(k=>'« '+esc(k)+' »').join(', ')} ?`:''}</span>${keys.length&&keys.length<=3?'<button class="sm pri" data-a="y">Retenir</button><button class="sm" data-a="n">Non</button>':''}`,
    {y:()=>{keys.forEach(p=>{C.rules=(C.rules||[]).filter(r=>r.p!==p);C.rules.push({p,a,t:tx==='1'})});reclass();saveClient();renderRules();render();savePer()}})};

