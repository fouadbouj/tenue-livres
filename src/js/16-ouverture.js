/* en mode « fin de cet exercice », tous les comptes (revenus et dépenses compris) sont offerts */
const ouvTous=()=>$('ouvMode')?.value==='fin';
/* ---------- soldes d'ouverture ---------- */
function ouvParse(txt){const s={};let bad=0;txt.split('\n').map(l=>l.trim()).filter(Boolean).forEach(l=>{const m=l.match(/^(\S+)\s+(.+)$/);if(!m){bad++;return}const c=toCents(m[2].replace(/\s/g,''));if(c==null){bad++;return}if(c)s[m[1]]=(s[m[1]]||0)+c});return{s,bad}}
/* soldes d'ouverture en tableau (compte, débit, crédit) : le texte caché reste la source pour l'enregistrement et l'import */
function ouvRender(){const{s}=ouvParse($('ouvTxt').value);const L=Object.entries(s).sort((a,b)=>a[0].localeCompare(b[0],'fr',{numeric:true}));
  const opt=a=>`<option value="">— compte —</option>`+PLAN.filter(([n,t])=>!isHeader(n,t)&&(ouvTous()||+String(n)[0]<=3)).map(([n,t])=>`<option value="${esc(n)}"${n===a?' selected':''}>${esc(n+' '+t)}</option>`).join('')+(a&&!PLAN.some(p=>p[0]===a)?`<option value="${esc(a)}" selected>${esc(a)} (absent du plan)</option>`:'');
  const v=c=>c?fmtN(Math.abs(c)):'';
  $('ouvTab').tBodies[0].innerHTML=L.map(([a,c])=>`<tr><td><select class="ouvA" style="width:100%">${opt(a)}</select></td><td class="num"><input class="ouvD" inputmode="decimal" style="text-align:right" value="${c>0?v(c):''}"></td><td class="num"><input class="ouvC" inputmode="decimal" style="text-align:right" value="${c<0?v(c):''}"></td><td><button class="sm" data-ouvx title="Retirer">✕</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty">Aucun solde : versez la balance de vérification ou ajoutez les comptes.</td></tr>';
  ouvTot()}
function ouvSync(){const L=[...$('ouvTab').tBodies[0].querySelectorAll('tr')].map(r=>{const a=r.querySelector('.ouvA')?.value;if(!a)return'';const d=toCents(r.querySelector('.ouvD').value)||0,k=toCents(r.querySelector('.ouvC').value)||0;const c=Math.abs(d)-Math.abs(k);return c?`${a} ${(c/100).toFixed(2)}`:''}).filter(Boolean);$('ouvTxt').value=L.join('\n');ouvTot()}
function ouvTot(){const{s}=ouvParse($('ouvTxt').value);const d=Object.values(s).filter(c=>c>0).reduce((a,b)=>a+b,0),k=-Object.values(s).filter(c=>c<0).reduce((a,b)=>a+b,0);
  $('ouvTab').tFoot.innerHTML=`<tr class="grp"><td>Total${d===k?' <span class="pill ok">Débits = crédits</span>':` <span class="pill todo">Écart ${fmtN(d-k)} $</span>`}</td><td class="num">${fmtN(d)||'0,00'}</td><td class="num">${fmtN(k)||'0,00'}</td><td></td></tr>`}
$('ouvTab').addEventListener('change',ouvSync);$('ouvTab').addEventListener('input',e=>{if(e.target.matches('.ouvD,.ouvC')){const r=e.target.closest('tr');if(e.target.value)r.querySelector(e.target.matches('.ouvD')?'.ouvC':'.ouvD').value='';ouvSync()}});
$('ouvTab').addEventListener('click',e=>{if(e.target.closest('[data-ouvx]')){e.target.closest('tr').remove();ouvSync()}});
$('ouvAdd').onclick=()=>{const tb=$('ouvTab').tBodies[0];if(tb.querySelector('.empty'))tb.innerHTML='';const t=document.createElement('tbody');t.innerHTML=`<tr><td><select class="ouvA" style="width:100%"><option value="">— compte —</option>${PLAN.filter(([n,x])=>!isHeader(n,x)&&(ouvTous()||+String(n)[0]<=3)).map(([n,x])=>`<option value="${esc(n)}">${esc(n+' '+x)}</option>`).join('')}</select></td><td class="num"><input class="ouvD" inputmode="decimal" style="text-align:right"></td><td class="num"><input class="ouvC" inputmode="decimal" style="text-align:right"></td><td><button class="sm" data-ouvx title="Retirer">✕</button></td></tr>`;tb.appendChild(t.firstChild);tb.lastChild.querySelector('select').focus()};
function ouvShow(){if($('ouvMode')?.value==='fin'){$('ouvDate').value=C.exFin||$('ouvDate').value;$('ouvTxt').value='';ouvRender();return}const o=C.ouv;$('ouvDate').value=o?.date||exRange()[0]||'';$('ouvTxt').value=o?Object.entries(o.s).sort((a,b)=>a[0].localeCompare(b[0],'fr',{numeric:true})).map(([a,c])=>`${a} ${(c/100).toFixed(2)}`).join('\n'):'';ouvRender()}
$('ouvFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('ouvMsg').textContent='Lecture…';
  try{let rows;if(/\.pdf$/i.test(f.name)){const pages=await pdfPages(f);rows=pages.join('\n').split('\n').map(l=>l.split(/\s{2,}|\t/))}else rows=await rowsOf(f);
    const out=[],noms={};rows.forEach(r0=>{/* ligne lue d'un PDF en un seul bloc : « 1060 Compte courant 14,494.21 - » */let r=r0;if(r.length===1){const m=String(r[0]).trim().match(/^(\d{3,8})\s+(.+?)\s+(-|\(?[\d.,\s]*\d\)?)\s+(-|\(?[\d.,\s]*\d\)?)$/);if(m)r=[m[1],m[2],m[3]==='-'?'0':m[3],m[4]==='-'?'0':m[4]]}const i=r.findIndex(x=>/^\d{3,8}$/.test(String(x).trim()));if(i<0)return;const nums=r.slice(i+1).map(x=>toCents(String(x).replace(/\s/g,''))).filter((x,j,arr)=>x!=null);
      const raw=r.slice(i+1).map(x=>String(x).trim());const numIdx=raw.map((x,j)=>toCents(x.replace(/\s/g,''))!=null&&/\d/.test(x)?j:-1).filter(j=>j>=0);
      let c=0;if(numIdx.length>=2){const d=toCents(raw[numIdx[numIdx.length-2]].replace(/\s/g,''))||0,k=toCents(raw[numIdx[numIdx.length-1]].replace(/\s/g,''))||0;c=Math.abs(d)-Math.abs(k)}else if(numIdx.length===1)c=toCents(raw[numIdx[0]].replace(/\s/g,''))||0;
      if(c){out.push(`${String(r[i]).trim()} ${(c/100).toFixed(2)}`);const nm=raw.slice(0,numIdx[0]??raw.length).join(' ').trim();if(nm)noms[String(r[i]).trim()]=nm}});
    const fin0=$('ouvMode').value==='fin';let horsPlan=out.filter(l=>!PLAN.some(p=>p[0]===l.split(' ')[0])).length;
    /* comptes de la balance absents du plan : on peut les ajouter tels quels (numéros et noms de l'ancien logiciel, ex. Sage 50) plutôt que de les associer */
    const manq=[...new Set(out.map(l=>l.split(' ')[0]).filter(n=>!PLAN.some(p=>p[0]===n)))];
    if(manq.length&&manq.every(n=>noms[n])&&confirm(`${manq.length} compte(s) de la balance ne sont pas dans le plan du dossier :\n${manq.slice(0,12).map(n=>n+' '+noms[n]).join('\n')}${manq.length>12?'\n…':''}\n\nOK : les ajouter au plan avec ces numéros et ces noms.\nAnnuler : laisser l’IA les associer à des comptes existants.`)){
      if(!Array.isArray(C.sage))C.sage=PLAN.map(p=>p[0]);const L=PLAN.concat(manq.map(n=>[n,nomCompte(noms[n])])).sort((a,b)=>a[0].localeCompare(b[0],'fr',{numeric:true}));C.plan=L.map(p=>p.join(' ')).join('\n');
      setPlan();fillSelects();$('planTxt').value=C.plan;saveClient();audit('Comptes ajoutés au plan depuis une balance',manq.join(', '));horsPlan=0}
    /* même numéro, autre nom (ex. 5705 « Frais de bureau » au plan, « Frais de représentation » dans la balance) : proposer de reprendre le nom de la balance */
    {const dif=[...new Set(out.map(l=>l.split(' ')[0]))].filter(n=>noms[n]&&PLAN.some(p=>p[0]===n)&&norm(accName(n))!==norm(noms[n]));
      if(dif.length&&confirm(`${dif.length} compte(s) portent un autre nom dans la balance :\n${dif.slice(0,12).map(n=>`${n} : « ${accName(n)} » → « ${nomCompte(noms[n])} »`).join('\n')}${dif.length>12?'\n…':''}\n\nOK : renommer ces comptes comme dans la balance.\nAnnuler : garder les noms du plan.`)){
        const L=PLAN.map(p=>dif.includes(p[0])?[p[0],nomCompte(noms[p[0]])]:p);C.plan=L.map(p=>p.join(' ')).join('\n');setPlan();fillSelects();$('planTxt').value=C.plan;saveClient();audit('Comptes renommés selon la balance',dif.join(', '))}}
    if((!out.length||horsPlan)&&/\.pdf$/i.test(f.name)&&sampleFn){out.length=0;/* pas de numéros de compte : états financiers. Même lecture que la Boîte de dépôt (bilan + notes, par l'IA). */
      $('ouvMsg').textContent=fin0?'L’IA lit la balance au complet (résultats compris) et associe chaque compte à votre plan…':'L’IA lit la balance et associe chaque compte à votre plan (soldes d’ouverture : revenus et dépenses reportés aux bénéfices non répartis)…';
      const pg=await pdfPages(f),tbp=pg.map((p,i)=>/BALANCE DE VERIFICATION|TRIAL BALANCE/.test(norm(p))?i:-1).filter(i=>i>=0);
      const fin_=$('ouvMode').value==='fin';const{s:S,rem}=await boiteOuverture({f,tbp,complet:fin_,fin:fin_?$('ouvDate').value:($('ouvDate').value?addDays($('ouvDate').value,-1):'')},$('ouvDate').value||exRange()[0]||'');
      Object.entries(S).forEach(([a,c])=>out.push(`${a} ${(c/100).toFixed(2)}`));if(fin0&&!Object.keys(S).some(k=>+String(k)[0]>=4)){$('ouvTxt').value='';ouvRender();$('ouvMsg').textContent='L’IA a reporté les revenus et les dépenses aux bénéfices non répartis au lieu de les garder : versez de nouveau le fichier.';return}
      $('ouvMsg').dataset.ia=`Lus par l’IA (${fin0?'fin d’exercice : résultats compris':'soldes d’ouverture'}). ${rem?rem+' ':''}`}
    else delete $('ouvMsg').dataset.ia;
    $('ouvTxt').value=out.join('\n');ouvRender();const{s}=ouvParse(out.join('\n'));const tot=Object.values(s).reduce((a,b)=>a+b,0);
    $('ouvMsg').textContent=out.length?`${$('ouvMsg').dataset.ia||''}${out.length} soldes repris. ${tot?`Écart débits/crédits : ${fmtN(tot)} $ — vérifiez.`:'Débits = crédits.'} Vérifiez chaque ligne puis enregistrez.`:'Aucun solde trouvé dans ce fichier. Versez la balance de vérification ou les états financiers en PDF.'}catch(err){$('ouvMsg').textContent='Lecture impossible de ce fichier'+(err?.message&&err.message!=='ia'?` : ${err.message}`:'.')}};
$('ouvSave').onclick=()=>{const{s,bad}=ouvParse($('ouvTxt').value);const d=$('ouvDate').value;if(!d){$('ouvMsg').textContent='Indiquez la date des soldes.';return}
  if($('ouvMode').value==='fin'){ouvFin(s,d,bad);return}
  if(curEx()?.statut==='ferme'){$('ouvMsg').textContent='Exercice fermé : les soldes d’ouverture sont figés. Rouvrez l’exercice pour les modifier.';return}
  const tot=Object.values(s).reduce((a,b)=>a+b,0);const miss=Object.keys(s).filter(a=>!PLAN.some(p=>p[0]===a));
  C.ouv={date:d,s};if(!C.exDeb)C.exDeb=d;syncEx();saveClient();renderSettings();LED=null;
  $('ouvMsg').textContent=`${Object.keys(s).length} soldes enregistrés au ${d}.`+(tot?` Attention : débits et crédits diffèrent de ${fmtN(tot)} $.`:' Débits = crédits.')+(miss.length?` Comptes absents du plan : ${miss.join(', ')}.`:'')+(bad?` ${bad} ligne(s) ignorée(s).`:'')};

/* ---------- écritures manuelles ---------- */
let jeEdit=null;
function jeRow(a='',d='',c=''){return `<tr><td><select class="jeA" aria-label="Compte"><option value=""></option>${OPTS.replace(`value="${esc(a)}"`,`value="${esc(a)}" selected`)}</select></td><td class="num jeS" style="white-space:nowrap"></td><td><input class="jeD" inputmode="decimal" value="${esc(d)}" style="width:120px;text-align:right"></td><td><input class="jeC" inputmode="decimal" value="${esc(c)}" style="width:120px;text-align:right"></td><td><button type="button" class="sm" data-x>×</button></td></tr>`}
/* solde de chaque compte à la date de l'écriture (sans l'écriture elle-même), et « Solder » pour le ramener à zéro : on voit le bilan en écrivant */
let JEBAL=null,JEBALK='';
async function jeSoldes(){const d=$('jeDate').value;if(!d||!C)return;const k=d+'|'+(LED?LED.length:0);if(JEBALK!==k){try{if(!LED)LED=await loadLedger()}catch(e){return}const cur=jeEdit||'';JEBAL=balances(LED.filter(e=>!(e.kind==='je'&&e.id===cur)),exRange()[0],d);JEBALK=d+'|'+LED.length}
  $('jeLines').querySelectorAll('tr').forEach(r=>{const a=r.querySelector('.jeA').value,c=r.querySelector('.jeS');if(!a){c.innerHTML='';return}const v=JEBAL.get(a)||0;
    c.innerHTML=`${fmtN(Math.abs(v))||'0,00'} ${v>0?'Dt':v<0?'Ct':''}${v?` <button type="button" class="sm" data-solder="${v}" title="Inscrire le montant qui ramène ce compte à zéro">Solder</button>`:''}`})}
function jeBal(){jeSoldes();let D=0,K=0;$('jeLines').querySelectorAll('tr').forEach(r=>{D+=cents(r.querySelector('.jeD').value);K+=cents(r.querySelector('.jeC').value)});
  $('jeBal').textContent=`Débits ${fmtN(D)||'0,00'} · Crédits ${fmtN(K)||'0,00'}${D===K?' ✓':` · écart ${fmtN(D-K)}`}`;$('jeBal').className=D===K&&D?'ok-b':'bad-b';return D===K&&D>0}
/* ---------- régularisations de fin d'exercice proposées par l'IA ---------- */
let AJEP=null;
async function ajeDossier(){const x=curEx();const[d,f]=x?[x.deb,x.fin]:exRange();if(!d||!f)throw new Error('Indiquez d’abord les dates de l’exercice dans Réglages.');
  LED=null;LED=await loadLedger();const B=balances(LED,null,f),I=balances(LED,d,f);
  const det=PLAN.filter(([n,t])=>!isHeader(n,t));const sol=det.map(([a,t])=>{const c=+String(a)[0]>=4?(I.get(a)||0):(B.get(a)||0);return c?`${a} ${t} : ${iaMt(c)}`:''}).filter(Boolean);
  const tx=LED.filter(e=>e.kind==='rel');const dans=tx.filter(e=>e.date>=d&&e.date<=f);
  const fin60=addDays(f,-60),apres=[...tx.filter(e=>e.date>f&&e.date<=addDays(f,120)),...(C.attente||[]).filter(e=>e.date>f).map(e=>({date:e.date,desc:e.desc,amt:e.amt,acct:'(mis de côté)'}))];
  const L=(e)=>`${e.date} | ${e.desc} | ${iaMt(e.amt??0)} | ${e.acct||''}${/^\d/.test(e.acct||'')?' '+accName(e.acct):''}`;
  const gros=dans.filter(e=>Math.abs(e.amt)>=50000&&+String(e.acct)[0]>=5).map(L);
  const fin=dans.filter(e=>e.date>=fin60&&+String(e.acct)[0]>=4).map(L);
  const pret=det.filter(([a,t])=>/PRET|EMPRUNT|FINANCEMENT|HYPOTH|CREDIT.?BAIL|LOCATION.?FINAN|MARGE/.test(norm(t))).map(([a,t])=>a);
  const pretTx=dans.filter(e=>pret.includes(e.acct)||/LEAS|FINANCEMENT|PRET|LOAN|HYPOTH/.test(norm(e.desc))).map(L);
  const je=(await loadJe()).filter(j=>j.date>=d&&j.date<=f).map(j=>`${j.date} ${j.ref||''} ${j.desc||''}${j.type==='aje'?' (AJE)':''} : ${(j.lines||[]).map(l=>`${l.a} ${l.d?'Dt '+iaMt(l.d):'Ct '+iaMt(l.c)}`).join(', ')}`);
  const memo=(C.ajeMemo||[]).filter(m=>m.ex!==f).slice(-30).map(m=>`${m.ex} : ${m.titre} — ${m.desc} (${m.lignes})`);
  return{d,f,txt:`Dossier : ${C.nom}. ${iaProfil()}${C.notes?' Notes du cabinet : '+C.notes:''}
Exercice du ${d} au ${f}. Compte transitoire : ${C.tr||'—'}. Compte de taxes : TPS ${C.tpsA||'?'}/${C.tpsV||'?'}, TVQ ${C.tvqA||'?'}/${C.tvqV||'?'}.
Plan comptable (comptes de détail) :\n${det.map(p=>p.join(' ')).join('\n')}

Soldes au ${f} (bilan : solde cumulé; résultats : depuis le début de l'exercice; débit +, crédit −) :\n${sol.join('\n')}

Dépenses de 500 $ et plus dans l'exercice :\n${gros.slice(0,150).join('\n')||'aucune'}
Revenus et dépenses des 60 derniers jours de l'exercice :\n${fin.slice(0,150).join('\n')||'aucun'}
Paiements de prêts, crédit-bail ou financement dans l'exercice :\n${pretTx.slice(0,60).join('\n')||'aucun'}
Transactions bancaires APRÈS la fin d'exercice (pour frais courus, revenus à recevoir, factures de l'exercice payées après) :\n${apres.slice(0,150).map(L).join('\n')||'aucune'}
Écritures de journal déjà passées dans l'exercice :\n${je.join('\n')||'aucune'}
Régularisations acceptées les années précédentes (à reproposer si elles s'appliquent encore, avec les montants de cette année) :\n${memo.join('\n')||'aucune'}`}}
/* réévaluation des comptes en US$ au taux de clôture : calculée, pas devinée (solde du relevé × taux de la Banque du Canada) */
/* solde d'un compte en dollars US à une date : solde d'ouverture du relevé + transactions du relevé (au cent près) */
function usdSolde(E,a,f){const S=(C.stmts||[]).filter(s=>s.src===a&&s.sd!=null).sort((x,y)=>x.du.localeCompare(y.du));
  const s=S.find(s=>s.du<=f&&s.au>=f)||[...S].reverse().find(s=>s.au<=f);const tx=E.filter(e=>e.kind==='rel'&&e.src===a);let usd=null,src='';
  if(s&&s.au>=f){usd=s.sd+tx.filter(e=>e.date>=s.du&&e.date<=f).reduce((t,e)=>t+e.amt,0);src=`relevé du ${s.du} au ${s.au}`}
  else if(s){usd=s.sf+tx.filter(e=>e.date>s.au&&e.date<=f).reduce((t,e)=>t+e.amt,0);src=`relevé terminé le ${s.au} et transactions suivantes`}
  return{usd,src}}
async function reevalProps(){const x=curEx();const[d,f]=x?[x.deb,x.fin]:exRange();const U=comptesUSD();if(!f||!U.length)return[];
  await tauxAssurer(f,f);const r=tauxDe(f);if(!LED)LED=await loadLedger();const out=[];
  for(const a of U){const S=(C.stmts||[]).filter(s=>s.src===a).sort((x,y)=>x.du.localeCompare(y.du));
    const{usd,src}=usdSolde(LED,a,f);
    const titre=`Réévaluation du compte en dollars US ${a} ${accName(a)}`;
    if(usd==null||!r){out.push({titre,explication:usd==null?'Aucun relevé avec soldes pour ce compte : versez les relevés (Conciliation) pour calculer la réévaluation.':'Taux de la Banque du Canada introuvable pour la fin d’exercice.',confiance:'basse',lignes:[],err:'données manquantes',etat:''});continue}
    const B=balances(LED,null,f).get(a)||0,cible=Math.round(usd*r),diff=cible-B;if(Math.abs(diff)<1)continue;
    const fx=fxAccAssurer(),lignes=diff>0?[{a,d:diff,c:0},{a:fx,d:0,c:diff}]:[{a,d:0,c:-diff},{a:fx,d:-diff,c:0}];
    out.push({titre,explication:`Le solde en dollars US au ${f} (${fmtN(usd)} US$, ${src}) est converti au taux de clôture de la Banque du Canada. L’écart avec le solde aux livres en $ CA est un${diff>0?' gain':'e perte'} de change.`,calcul:`${fmtN(usd)} US$ × ${r} = ${fmtN(cible)} $ CA; solde aux livres ${fmtN(B)} $ CA; écart ${fmtN(diff)} $ CA`,confiance:'haute',pieces:['Relevé du compte à la fin d’exercice','Taux de change de la Banque du Canada au '+f],lignes,err:lk(f)?'exercice fermé ou protégé':'',etat:''})}
  return out}
async function ajeProposer(){const out=$('ajeOut');if(!sampleFn){const FXP=await reevalProps().catch(()=>[]);if(FXP.length){AJEP={f:(exBornes()||exRange())[1],props:FXP,dem:[],com:'L’IA n’est pas disponible ici : seules les réévaluations de change (calculées) sont proposées.'};ajeRender();return}out.innerHTML='<p class="msg err">L’IA n’est pas disponible ici.</p>';return}
  $('ajeGo').disabled=true;out.innerHTML='<p class="note">L’IA passe le dossier en revue… (environ une minute)</p>';
  try{const D=await ajeDossier();
    const r=await sampleFn.json(`Tu es CPA au Québec et tu prépares les régularisations (écritures d'ajustement) de fin d'exercice d'un client, pour une mission de compilation. Données du dossier :\n\n${D.txt}\n${comptesUSD().length?`Comptes en dollars US (${comptesUSD().join(', ')}) : ils sont réévalués à part au taux de clôture; ne propose pas de réévaluation de change.\n`:''}Méthode du dossier : ${METH[methodeEff()]}\n\n
Passe en revue, en t'appuyant uniquement sur ces données : prêts et crédit-bail (séparer capital et intérêts des paiements, intérêts courus), amortissement/DPA des immobilisations (demi-taux l'année d'acquisition), charges payées d'avance (assurances, abonnements annuels), frais courus (honoraires comptables de fin d'année, factures de l'exercice payées après la fin), revenus à recevoir (ex. RAMQ d'après la fin qui concernent l'exercice) ou reportés, TPS/TVQ (solde à payer ou à recevoir cohérent; aucune si le client n'est pas inscrit), salaires et DAS à payer, impôts sur le revenu estimés, compte transitoire et avances de l'actionnaire, comptes anormaux (solde du mauvais côté).
Ne propose une écriture que si les données la justifient; quand il manque une pièce (relevé de prêt, facture, registre des immobilisations), dis-le dans "a_demander" plutôt que d'inventer un montant. Utilise seulement des comptes de détail du plan (numéros exacts). Chaque écriture doit balancer, datée du ${D.f}.
Réponds uniquement en JSON : {"propositions":[{"titre":"Frais courus — honoraires comptables","explication":"pourquoi, en 1-3 phrases","calcul":"comment le montant est obtenu","confiance":"haute|moyenne|basse","pieces":["pièce à conserver"],"lignes":[{"compte":"6xxx","debit":1500,"credit":0},{"compte":"2xxx","debit":0,"credit":1500}]}],"a_demander":["document à obtenir du client et pourquoi"],"commentaire":"vue d'ensemble en 2 phrases"}`,{modelTier:'complex'});
    const ok=new Set(PLAN.filter(([n,t])=>!isHeader(n,t)).map(p=>p[0]));
    const props=(Array.isArray(r?.propositions)?r.propositions:[]).map(p=>{const lignes=(p.lignes||[]).map(l=>({a:String(l.compte),d:Math.round((+l.debit||0)*100),c:Math.round((+l.credit||0)*100)})).filter(l=>l.d||l.c);
      const dt=lignes.reduce((s,l)=>s+l.d,0),ct=lignes.reduce((s,l)=>s+l.c,0);const bad=lignes.find(l=>!ok.has(l.a));
      return{...p,lignes,err:!lignes.length?'aucune ligne':dt!==ct?`ne balance pas (${fmtN(dt)} / ${fmtN(ct)})`:bad?`compte ${bad.a} absent du plan ou compte de titre`:lk(D.f)?'exercice fermé ou protégé':'',etat:''}});
    const FXP=await reevalProps().catch(()=>[]);AJEP={f:D.f,props:[...FXP,...props],dem:Array.isArray(r?.a_demander)?r.a_demander:[],com:String(r?.commentaire||'')};ajeRender()}
  catch(e){const FXP=await reevalProps().catch(()=>[]);if(FXP.length){AJEP={f:(exBornes()||exRange())[1],props:FXP,dem:[],com:`Revue de l’IA impossible (${e.message||e}) : seules les réévaluations de change, calculées, sont proposées.`};ajeRender()}else out.innerHTML=`<p class="msg err">Revue impossible : ${esc(e.message||e)}</p>`}$('ajeGo').disabled=false}
function ajeRender(){const out=$('ajeOut');if(!AJEP){out.innerHTML='';return}const{props,dem,com}=AJEP;const cf={haute:'ok',moyenne:'',basse:'todo'};
  out.innerHTML=(com?`<p style="margin:10px 0">${esc(com)}</p>`:'')+(props.length?props.map((p,i)=>`<div style="border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:10px 0${p.etat?';opacity:.6':''}">
    <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><strong>${esc(p.titre||'Régularisation')}</strong><span class="pill ${cf[p.confiance]??''}">Confiance ${esc(p.confiance||'?')}</span></div>
    <p style="margin:6px 0">${esc(p.explication||'')}</p>${p.calcul?`<p class="note" style="margin:4px 0">Calcul : ${esc(p.calcul)}</p>`:''}
    <table class="rep" style="margin:8px 0"><tr class="grp"><td>Compte</td><td class="num">Débit</td><td class="num">Crédit</td></tr>${p.lignes.map(l=>`<tr><td>${esc(l.a)} ${esc(accName(l.a))}</td><td class="num">${l.d?fmtN(l.d):''}</td><td class="num">${l.c?fmtN(l.c):''}</td></tr>`).join('')}</table>
    ${(p.pieces||[]).length?`<p class="note" style="margin:4px 0">Pièces : ${(p.pieces||[]).map(esc).join(' · ')}</p>`:''}
    ${p.etat?`<p class="note"><strong>${p.etat==='ok'?'✓ Passée au journal (AJE)':'Rejetée'}</strong></p>`:p.err?`<p class="msg err">À corriger avant de passer : ${esc(p.err)}</p><div class="row" style="gap:6px"><button class="sm" data-ajemod="${i}">Modifier</button><button class="sm" data-ajeno="${i}">Rejeter</button></div>`
      :`<div class="row" style="gap:6px"><button class="sm pri" data-ajeok="${i}">Accepter</button><button class="sm" data-ajemod="${i}">Modifier</button><button class="sm" data-ajeno="${i}">Rejeter</button></div>`}</div>`).join(''):'<p class="note">Aucune régularisation proposée à partir des données actuelles.</p>')+
    (dem.length?`<div style="margin-top:12px"><strong>À obtenir du client</strong><ul style="margin:6px 0 0 18px">${dem.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:'')}
function ajeMemo(p){C.ajeMemo=[...(C.ajeMemo||[]).filter(m=>!(m.ex===AJEP.f&&m.titre===p.titre)),{ex:AJEP.f,titre:String(p.titre||'').slice(0,80),desc:String(p.explication||'').slice(0,200),lignes:p.lignes.map(l=>`${l.a} ${l.d?'Dt':'Ct'} ${iaMt(l.d||l.c)}`).join(', ')}].slice(-80);saveClient()}
$('ajeGo').onclick=ajeProposer;
$('ajeOut').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!AJEP)return;const i=+(b.dataset.ajeok??b.dataset.ajemod??b.dataset.ajeno);const p=AJEP.props[i];if(!p)return;
  const doc={date:AJEP.f,ref:'AJE',desc:String(p.titre||'Régularisation de fin d’exercice').slice(0,120),type:'aje',ex:exOf(AJEP.f),lines:p.lignes,updated:new Date().toISOString()};
  if(b.dataset.ajeno!=null){p.etat='non';ajeRender();return}
  if(b.dataset.ajemod!=null){jeOpen({...doc});ajeMemo(p);return}
  b.disabled=true;try{if(local){LOCAL.je=LOCAL.je||{};LOCAL.je[C.id+'/j'+Date.now()]=doc}else await(await jeCol()).doc().set(doc);audit('Régularisation acceptée (AJE)',`${doc.date} ${doc.desc} : ${p.lignes.map(l=>`${l.a} ${l.d?'Dt '+fmt(l.d):'Ct '+fmt(l.c)}`).join(', ')}`);LED=null;p.etat='ok';ajeMemo(p);if(typeof renderJe==='function')renderJe();ajeRender()}
  catch(err){b.disabled=false;alert('Enregistrement impossible : '+(err.message||err))}});
let JEPJ=[];
function jeOpen(j,tpl){document.getElementById('jePaieCalc')?.remove();$('jeLines').onchange=null;if(j?.id&&(j.paie||j.ref==='PAIE'||/^Paie de l’actionnaire/.test(j.desc||'')))setTimeout(()=>{const L=j.lines||[],sal=L.find(l=>/^5/.test(l.a)&&l.d&&/SALAIRE|REMUNERATION|TRAITEMENT/.test(norm(accName(l.a)))),cr=L.filter(l=>l.c);jePaieUI(j.paie||{b:sal?.d||0,f:1,net:cr[cr.length-1]?.a||''})},0);jeEdit=j?.id||null;JEBALK='';JEPJ=[...(j?.pj||[])];setTimeout(()=>{$('jePj').innerHTML=pjListe(JEPJ,true)},0);$('jeForm').hidden=false;$('jeErr').textContent='';$('jeDate').value=j?.date||exRange()[1]||'';$('jeRef').value=j?.ref||'';$('jeDesc').value=j?.desc||'';$('jeType').value=j?.type||'';
  const L=j?.lines?.length?j.lines:(tpl||[{},{}]);$('jeLines').innerHTML=L.map(l=>jeRow(l.a,l.d?(l.d/100).toFixed(2):'',l.c?(l.c/100).toFixed(2):'')).join('');jeBal();$('jeForm').scrollIntoView({behavior:'smooth',block:'nearest'})}
$('jeNew').onclick=()=>jeOpen();
$('jePjF').onchange=async e=>{const F=[...e.target.files];e.target.value='';try{const L=await pjEnvoyer(F,t=>$('jePjM').textContent=t);JEPJ=[...JEPJ,...L];$('jePj').innerHTML=pjListe(JEPJ,true);$('jePjM').textContent='Enregistrez l’écriture pour garder la pièce.'}catch(err){$('jePjM').textContent='Envoi impossible : '+err.message}};
$('jePj').onclick=e=>{const b=e.target.closest('[data-pjx]');if(!b)return;JEPJ=JEPJ.filter((_,k)=>k!==+b.dataset.pjx);$('jePj').innerHTML=pjListe(JEPJ,true)};
/* Paie de l'actionnaire : on entre le salaire brut, le logiciel calcule les retenues et les charges de l'employeur (même moteur que la paie),
   puis remplit l'écriture; les comptes viennent du plan (charges en 5xxx, sommes à payer en 2xxx) */
$('jePaie').onclick=()=>{jeOpen({ref:'PAIE',desc:'Paie de l’actionnaire',lines:[{},{}]});jePaieUI({})};
function jePaieUI(pre){document.getElementById('jePaieCalc')?.remove();
  const box=document.createElement('div');box.id='jePaieCalc';box.className='card';box.style.cssText='margin:8px 0;padding:10px 12px;background:#f6f8fb';
  const net0=pre.net||findAcc(/AVANCES? (DE|A) L.?ACTIONNAIRE|PRETS? DES PROPRIETAIRES|DU A L.?ACTIONNAIRE|ACTIONNAIRE/)||'';
  box.innerHTML=`<strong>Calculer la paie</strong> <span class="note">Entrez le salaire brut : les retenues (impôts, RRQ, RQAP, AE) et les charges de l’employeur (RRQ, RQAP, AE, FSS, CNT, CNESST) sont calculées aux taux de l’année de la date.</span>
    <div class="row" style="gap:10px;flex-wrap:wrap;align-items:end;margin-top:6px">
    <label>Salaire brut<input id="jpB" inputmode="decimal" style="width:130px" value="${pre.b?fmtN(pre.b):''}"></label>
    <label>Paies dans l’année<select id="jpF"><option value="1">1 (versement annuel)</option><option value="12">12 (mensuel)</option><option value="24">24</option><option value="26">26 (aux 2 semaines)</option><option value="52">52</option></select></label>
    <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="jpAE" style="width:auto"${pre.ae?' checked':''}> Cotise à l’assurance-emploi</label>
    <label>Net porté à<select id="jpNet" style="max-width:260px"><option value=""></option>${OPTS.replace(`value="${esc(net0)}"`,`value="${esc(net0)}" selected`)}</select></label>
    <button type="button" class="pri" id="jpGo">Calculer</button></div><p class="note" id="jpMsg" style="margin:6px 0 0"></p>`;
  $('jeLines').closest('table').insertAdjacentElement('beforebegin',box);if(pre.f)$('jpF').value=String(pre.f);
  /* changer le montant de la ligne de salaire (débit en 5xxx) recalcule tout le reste */
  $('jeLines').onchange=e=>{const d=e.target.closest('.jeD');if(!d||!document.getElementById('jePaieCalc'))return;const tr=d.closest('tr'),a=tr.querySelector('.jeA').value;
    if(!/^5/.test(a)||!/SALAIRE|REMUNERATION|TRAITEMENT/.test(norm(accName(a))))return;$('jpB').value=d.value;$('jpGo').click()};
  $('jpGo').onclick=()=>{const b=cents($('jpB').value),f=+$('jpF').value,dt=$('jeDate').value||exRange()[1];if(!b){$('jpMsg').textContent='Entrez le salaire brut.';return}
    const sv=PAY;let c;try{PAY=[];c=payCalc({id:'jePaie',freq:f,act:!$('jpAE').checked},dt,b)}finally{PAY=sv}
    const A=(re,exp)=>findAcc(re,exp),ch=(re,alt)=>A(re,true)||alt||'',dette=re=>(PLAN.find(([n,t])=>/^2/.test(n)&&re.test(norm(t))&&!isHeader(n,t))||[])[0]||'';
    const sal=ch(/SALAIRES|REMUNERATION|SALAIRE/),cFss=ch(/FSS|FONDS DES SERVICES DE SANTE/),L=[];
    const add=(a,d,cr)=>{if(!d&&!cr)return;const x=L.find(l=>l.a===a&&!!l.d===!!d);if(x&&a){x.d=(x.d||0)+(d||0);x.c=(x.c||0)+(cr||0)}else L.push({a,d:d||0,c:cr||0})};
    add(sal,c.brut,0);add(ch(/CHARGE DU RRQ|RRQ/),c.eRrq,0);add(ch(/CHARGE DU RQAP|RQAP/),c.eRqap,0);add(ch(/CHARGE DE A-?E|ASSURANCE-EMPLOI/),c.eAe,0);
    add(cFss,c.fss,0);add(ch(/NORMES DU TRAVAIL|\bCNT\b/,cFss),c.cnt,0);add(ch(/CNESST|CSST/),c.cnesst,0);
    add(dette(/RRQ/),0,c.rrq+c.rrq2+c.eRrq);add(dette(/RQAP/),0,c.rqap+c.eRqap);add(dette(/ASSURANCE-EMPLOI|\bA-?E\b/),0,c.ae+c.eAe);
    add(dette(/IMPOT FEDERAL|FEDERAL/),0,c.impF);add(dette(/IMPOT DU QUEBEC|QUEBEC A PAYER|IMPOT PROVINCIAL/),0,c.impQ);
    add(dette(/FSS/),0,c.fss+c.cnt);add(dette(/CNESST|CSST/),0,c.cnesst);add($('jpNet').value,0,c.net);
    $('jeLines').innerHTML=L.filter(l=>l.d||l.c).map(l=>jeRow(l.a,l.d?fmtN(l.d):'',l.c?fmtN(l.c):'')).join('');jeBal();
    const manq=L.filter(l=>!l.a&&(l.d||l.c)).length;
    if(!$('jeDesc').value||/^Paie de l’actionnaire( : brut .*)?$/.test($('jeDesc').value))$('jeDesc').value=`Paie de l’actionnaire : brut ${fmtN(c.brut)} $, net ${fmtN(c.net)} $`;
    $('jpMsg').innerHTML=`Net ${fmtN(c.net)} $ · retenues ${fmtN(c.ded)} $ (impôt féd. ${fmtN(c.impF)}, Québec ${fmtN(c.impQ)}, RRQ ${fmtN(c.rrq+c.rrq2)}, RQAP ${fmtN(c.rqap)}${c.ae?`, AE ${fmtN(c.ae)}`:''}) · charges de l’employeur ${fmtN(c.emp)} $.${manq?` <strong>${manq} ligne(s) sans compte : choisissez-le.</strong>`:''} Calcul sans le cumul de l’année : pour plusieurs paies, vérifiez les plafonds (RRQ, RQAP) avec la simulation de paie.`}}
$('jeAdd').onclick=()=>{$('jeLines').insertAdjacentHTML('beforeend',jeRow());jeBal()};
$('jeLines').addEventListener('input',jeBal);$('jeLines').addEventListener('change',jeBal);
$('jeLines').addEventListener('click',e=>{if(e.target.dataset.x!=null){e.target.closest('tr').remove();jeBal();return}
  if(e.target.dataset.solder!=null){const v=+e.target.dataset.solder,r=e.target.closest('tr');r.querySelector('.jeD').value=v<0?(-v/100).toFixed(2):'';r.querySelector('.jeC').value=v>0?(v/100).toFixed(2):'';jeBal()}});
$('jeDate').addEventListener('change',()=>{JEBALK='';jeSoldes()});
$('jeCancel').onclick=()=>{$('jeForm').hidden=true};
$('jeSave').onclick=async()=>{const date=$('jeDate').value;const lines=[...$('jeLines').querySelectorAll('tr')].map(r=>({a:r.querySelector('.jeA').value,d:cents(r.querySelector('.jeD').value),c:cents(r.querySelector('.jeC').value)})).filter(l=>l.a&&(l.d||l.c));
  if(!date){$('jeErr').textContent='Date requise.';return}if(lk(date)||(jeEdit&&lk(JE.find(x=>x.id===jeEdit)?.date))){$('jeErr').textContent='Cette date est dans un exercice fermé : rouvrez-le d’abord (Réglages).';return}if(!jeBal()||lines.length<2){$('jeErr').textContent='L’écriture doit balancer (débits = crédits).';return}
  const doc={date,ref:$('jeRef').value.trim().slice(0,20),desc:$('jeDesc').value.trim().slice(0,120),type:$('jeType').value,ex:exOf(date),lines,...(document.getElementById('jePaieCalc')&&cents($('jpB').value)?{paie:{b:cents($('jpB').value),f:+$('jpF').value,ae:$('jpAE').checked,net:$('jpNet').value}}:{}),...(JEPJ.length?{pj:JEPJ}:{}),updated:new Date().toISOString()};
  const jl=l=>l.map(x=>`${x.a} ${x.d?'Dt '+fmt(x.d):'Ct '+fmt(x.c)}`).join(', ');const old=jeEdit&&JE.find(x=>x.id===jeEdit);audit(old?'Écriture modifiée':'Écriture ajoutée',`${date} ${doc.ref} ${doc.desc}${doc.type==='aje'?' (AJE)':''} : ${old?jl(old.lines||[])+' → ':''}${jl(lines)}`);
  try{if(local){LOCAL.je=LOCAL.je||{};LOCAL.je[C.id+'/'+(jeEdit||'j'+Date.now())]=doc}else{const col=await jeCol();await(jeEdit?col.doc(jeEdit):col.doc()).set(doc)}
    $('jeForm').hidden=true;LED=null;renderJe();
    /* écriture datée dans un autre exercice (ex. 2025 encore ouvert) : elle y est enregistrée, et la liste ne montre que l'exercice affiché */
    {const[xd,xf]=exRange();if(xd&&xf&&(date<xd||date>xf)){const e=(C.ex||[]).find(x=>date>=x.deb&&date<=x.fin);showToast(`Écriture enregistrée au ${date}${e?`, dans l’exercice ${exLbl(e)}`:''}. Elle n’apparaît pas dans cette liste (exercice affiché : ${xd} au ${xf}); ses soldes se reportent dans l’exercice affiché.`)}}
  }catch(e){$('jeErr').textContent='Enregistrement impossible.'}};
async function renderJe(){await loadJe();const[xd,xf]=exRange();const q=norm($('jeQ')?.value||''),qn=q.replace(/[\s$]/g,'').replace(',','.');
  const JL=JE.filter(j=>$('jeAll').checked||!xd||(j.date>=xd&&j.date<=(xf||'9999'))).filter(j=>!q||norm(`${j.date} ${j.ref||''} ${j.desc||''} ${(j.lines||[]).map(l=>l.a+' '+accName(l.a)).join(' ')}`).includes(q)||(/^\d+(\.\d+)?$/.test(qn)&&(j.lines||[]).some(l=>Math.abs((l.d||l.c||0)/100-+qn)<0.005))).sort((a,b)=>b.date.localeCompare(a.date)||String(a.ref||'').localeCompare(String(b.ref||'')));
  $('jeList').innerHTML=JL.length?JL.map(j=>`<tr><td class="d">${esc(j.date)}</td><td>${esc(j.ref||'')}${j.type==='aje'?' <span class="pill">AJE</span>':''}${lk(j.date)?' <span class="pill">Fermé</span>':''}</td><td>${esc(j.desc||'')}<div class="why" style="white-space:normal">${(j.lines||[]).filter(l=>l.d||l.c).slice(0,6).map(l=>`${l.d?'Dt':'Ct'} ${esc(l.a)} ${esc(accName(l.a).slice(0,28))}`).join(' · ')}${(j.lines||[]).length>6?' …':''}</div></td><td class="num">${fmtN((j.lines||[]).reduce((s,l)=>s+(l.d||0),0))}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="sm" data-je="${esc(j.id)}">Modifier</button><button class="sm danger" data-del="je-${esc(j.id)}">Supprimer</button></div></td></tr>`).join('')
    :'<tr><td colspan="5" class="empty">Aucune écriture dans cet exercice.</td></tr>'}
$('jeQ')?.addEventListener('input',()=>renderJe());
$('jeList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.je){jeOpen(JE.find(j=>j.id===b.dataset.je));return}
  if(b.dataset.del?.startsWith('je-')){if(lk(JE.find(j=>j.id===b.dataset.del.slice(3))?.date)){b.textContent='Exercice fermé';return}}
  if(b.dataset.del?.startsWith('je-'))confirm2(b,'',async()=>{const id=b.dataset.del.slice(3);{const j=JE.find(x=>x.id===id);if(j)audit('Écriture supprimée',`${j.date} ${j.ref||''} ${j.desc||''} : ${(j.lines||[]).map(x=>`${x.a} ${x.d?'Dt '+fmt(x.d):'Ct '+fmt(x.c)}`).join(', ')}`)}try{if(local)delete LOCAL.je[C.id+'/'+id];else await(await jeCol()).doc(id).delete()}catch(err){}LED=null;renderJe()})});


/* balance de fin d'exercice versée pour produire les états de CET exercice (ex. premier exercice déjà déclaré) :
   une écriture « BV » datée de la fin, qui remplace une précédente; pas de soldes d'ouverture en double */
$('ouvMode').onchange=()=>{const f=$('ouvMode').value==='fin';if(f){$('ouvTxt').value='';ouvRender();$('ouvMsg').textContent='Versez la balance de fin d’exercice (comptes de résultats compris).'}$('ouvDateL').textContent=f?'Date de la balance (fin d’exercice)':'Date des soldes (début d’exercice)';$('ouvModeNote').hidden=!f;if(f&&C?.exFin)$('ouvDate').value=C.exFin};
async function ouvFin(s,d,bad){const L=Object.entries(s).filter(([,c])=>c).map(([a,c])=>({a,d:c>0?c:0,c:c<0?-c:0}));const tot=Object.values(s).reduce((a,b)=>a+b,0);
  if(!L.length){$('ouvMsg').textContent='Aucun solde à inscrire.';return}if(tot){$('ouvMsg').textContent=`Débits et crédits diffèrent de ${fmtN(tot)} $ : corrigez avant d’enregistrer.`;return}
  if(!exOf(d)){$('ouvMsg').textContent='Cette date n’est dans aucun exercice : créez l’exercice (ou corrigez ses dates) d’abord.';return}if(lk(d)){$('ouvMsg').textContent='Exercice fermé : rouvrez-le d’abord.';return}
  const miss=L.map(l=>l.a).filter(a=>!PLAN.some(p=>p[0]===a));if(miss.length){$('ouvMsg').textContent=`Comptes absents du plan : ${miss.join(', ')}. Ajoutez-les au plan d’abord.`;return}
  await loadJe();const old=JE.find(j=>j.ref==='BV'&&j.ex===exOf(d));const doc={date:d,ref:'BV',desc:`Balance de vérification au ${d} (versée)`,type:'je',ex:exOf(d),lines:L,updated:new Date().toISOString()};
  try{if(local){LOCAL.je=LOCAL.je||{};LOCAL.je[C.id+'/'+(old?.id||'j'+Date.now())]=doc}else{const col=await jeCol();await(old?col.doc(old.id):col.doc()).set(doc)}}catch(e){$('ouvMsg').textContent='Enregistrement impossible.';return}
  let rm='';const x=(C.ex||[]).find(e=>e.id===exOf(d));const meme=C.ouv&&JSON.stringify(Object.entries(C.ouv.s||{}).filter(([,c])=>c).sort())===JSON.stringify(Object.entries(s).filter(([,c])=>c).sort());if(C.ouv&&x&&(meme||(C.ouv.date>x.deb&&C.ouv.date<=x.fin))){C.ouv=null;rm=' La même balance, versée avant comme soldes d’ouverture, a été retirée (elle aurait compté en double).'}
  audit(old?'Balance de fin d’exercice remplacée':'Balance de fin d’exercice versée',`${d} : ${L.length} comptes`);saveClient();LED=null;renderSettings();
  $('ouvMsg').textContent=`✓ ${L.length} soldes inscrits en écriture « BV » au ${d}${old?' (remplace la précédente)':''}. L’état des résultats et le bilan de cet exercice les reprennent.${rm}${bad?` ${bad} ligne(s) ignorée(s).`:''}`}
