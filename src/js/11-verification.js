/* ---------- IA : fournisseurs inconnus ---------- */
async function aiSuggest(txs){
  /* une ligne par description + sens (entrée/sortie), avec la devise du compte : l'IA classe d'office ce qui est certain (fournisseur connu à un seul usage), propose le reste */
  /* les virements entre comptes (paiement de carte, virement par banque en direct…) restent au transitoire : l'appariement s'en charge,
     même si le relevé de l'autre compte n'arrive que plus tard */
  const plusieurs=srcAccounts().length>1||new Set((C.stmts||[]).map(s=>s.src)).size>1;
  const cand=txs.filter(t=>t.st==='transit'&&!lk(t.date)&&!t.pair&&!(plusieurs&&VIR.test(norm(t.desc))&&!/PAYPAL/.test(norm(t.desc))));const keyD=t=>t.desc+'|'+(t.amt<0?'s':'e');const vus=new Map();cand.forEach(t=>{if(!vus.has(keyD(t)))vus.set(keyD(t),t)});
  const L=[...vus.values()].slice(0,150);if(!L.length)return 0;const dv=devOf(P?.src||C.src||'');
  const r=await sampleFn.json(`Tu aides un cabinet comptable québécois à faire la tenue de livres du client « ${C.nom} ». Plan comptable du client :\n${PLAN.map(p=>p.join(' ')).join('\n')}\n${iaProfil()?`\n${iaProfil()}\n`:''}${C.notes?`\nNotes du cabinet sur ce client : ${C.notes}\n`:''}
Pour chaque transaction bancaire ci-dessous (description · sens · montant${dv==='USD'?' · compte en dollars US':''}), donne le compte le plus probable dans CE plan (numéro exact de détail).
- "certitude":"certaine" SEULEMENT si le fournisseur est connu et n'a qu'un usage possible pour une entreprise, dans le bon sens (ex. Wix, WordPress, Mailchimp, Omnisend, Adobe, OpenAI/ChatGPT, Anthropic/Claude, Google Workspace, Microsoft 365, Shopify (abonnement), Canva, Zoom, Twilio → logiciels et abonnements; Facebook/Meta ads, Google Ads, TikTok ads → publicité; Bell, Vidéotron, Rogers, Fido → télécommunications; Hydro-Québec → électricité; frais de la banque → frais bancaires). Sinon "probable".
- "certitude":"certaine" aussi quand le TYPE de commerce est clair et la dépense ordinaire pour CETTE entreprise, comme le ferait un teneur de livres : restaurant, café, casse-croûte → repas et représentation; station-service → carburant (moins de 10 $ : collation, donc repas); quincaillerie (Rona, Home Depot, BMR…) → le compte qui convient à CETTE entreprise (matériaux pour un entrepreneur, réparations et entretien sinon), toutes les quincailleries dans le même compte; magasin de fournitures ou d'électronique pour un petit montant → fournitures de bureau; frais de la banque de quelques dollars → frais bancaires. Si tu ne connais pas le nom, sers-toi de ce que tu sais du commerce (pièces d'auto → entretien de véhicule, etc.).
- Jamais "certaine" pour 1 000 $ et plus, ni quand deux comptes sont plausibles : "probable".
- Utilise les comptes existants et regroupe les dépenses semblables dans le même compte; n'en suggère pas de nouveaux. Reste cohérent avec la façon dont ce dossier classe déjà ses fournisseurs (liste ci-dessous) : un commerce du même genre va dans le même compte.${(C.rules||[]).length?`\nDéjà classés dans ce dossier : ${(C.rules||[]).filter(r=>r.a!==C.tr).slice(-80).map(r=>`${r.p} → ${r.a}`).join(' ; ')}`:''}
- null si c'est un nom de personne, un virement, un retrait, un dépôt non identifié, ou trop vague.
- Une entrée d'argent n'est pas une dépense : un dépôt est un revenu, un remboursement, un apport ou un virement (jamais un compte de charge sans raison). Un virement Interac / e-Transfer REÇU (entrée) peut être une vente, un paiement de client, un apport ou un remboursement d'un actionnaire, ou un remboursement : ce n'est JAMAIS des frais ou intérêts bancaires (seuls les petits frais de la banque, en sortie, y vont). Si rien n'indique clairement lequel, réponds null pour qu'il reste à classer par le cabinet; sinon "probable", jamais "certaine".
- taxable = true seulement si la dépense porte la TPS/TVQ (fournisseur canadien qui facture les taxes); fournisseurs étrangers et montants en dollars US : false.
${L.map((t,i)=>`${i}. ${t.desc} · ${t.amt<0?'sortie':'entrée'} · ${(Math.abs(t.amt)/100).toFixed(2)}`).join('\n')}

Réponds uniquement avec un tableau JSON : [{"i":0,"compte":"5360","taxable":false,"certitude":"certaine","fournisseur":"Wix (sites web)"}]`,{modelTier:'default'});
  const ok=new Set(PLAN.filter(([n,t])=>!isHeader(n,t)).map(p=>p[0]));let n=0;
  (Array.isArray(r)?r:[]).forEach(x=>{const t0=L[x.i];const a=x.compte==null?null:String(x.compte);if(!t0||!a||!ok.has(a)||a===C.tr)return;const sur0=x.certitude==='certaine';
    /* garde-fou : une entrée d'argent classée dans une charge (5000 et plus) n'est jamais « certaine » */const chargePourEntree=(t0.amt>0&&/^[5-9]/.test(a))||(t0.amt<0&&/^4/.test(a));
    cand.filter(t=>keyD(t)===keyD(t0)&&t.st==='transit').forEach(t=>{const sur=sur0&&!chargePourEntree&&Math.abs(t.amt)<100000;Object.assign(t,{acct:a,tax:!!x.taxable,st:sur?'ia':'suggere',why:sur?`Classé par l’IA : fournisseur connu${x.fournisseur?' ('+String(x.fournisseur).slice(0,60)+')':''}`:'Suggéré par l’IA : à vérifier',unk:false});n++})});
  return n}
async function askAI(auto){
  if(!P.tx.some(t=>t.st==='transit'&&t.unk))return;
  $('ask').disabled=true;$('ask').textContent='L’IA classe…';if(auto)msg($('msg').textContent+' L’IA classe les fournisseurs inconnus…');
  try{const n=await aiSuggest(P.tx);
    msg(`${auto?$('msg').textContent.replace(' L’IA classe les fournisseurs inconnus…',''):''} ${n?`L'IA a proposé un compte pour ${n} transaction(s) : voyez l'onglet « Suggérées par l'IA ».`:'L’IA n’a rien pu classer avec assez de certitude.'}`.trim());
    savePer();
  }catch(e){msg(e.code==='rate_limited'?'Trop de demandes à l’IA, réessayez dans une minute.':e.code==='not_granted'?'Accès à l’IA refusé.':'Classement par l’IA impossible pour le moment.',true)}
  $('ask').disabled=false;render();
}
$('ask').onclick=()=>askAI(false);

/* ---------- points à vérifier ---------- */
const EXEMPT=/ASSURANCE|FRAIS BANC|FRAIS DE BANQUE|INTERET|SALAIRE|IMMATRICUL|PERMIS|TAXES MUNICIPALES|TAXES FONCIERES|DONS|AMENDE|PENALITE|RETRAIT|ACTIONNAIRE|EMPRUNT|PRET/;
const TAXABLE=new RegExp([CAT.carb,CAT.elec,CAT.tel,CAT.log,CAT.four,CAT.pub,CAT.veh].map(r=>r.source).join('|'));
const BIGSKIP=/JURIDIQUE|LEGAL|AVOCAT|NOTAIRE|COMPTABILITE|LOYER|SALAIRE|REMBOURS|CARTE|EMPRUNT|PRET|TPS|TVQ|RETRAIT|ACTIONNAIRE|TRANSITOIRE|IMPOT|DAS|REVENU QUEBEC|SOUS.?TRAIT|HONORAIRE|AVANCE|DIVIDENDE|INTERET|ASSURANCE|FRAIS BANCAIRE|COTISATION|TAXES|PERMIS|ABONNEMENT|TELECOM|ELECTRICITE|CARBURANT|PUBLICITE|REPAS|DEPLACEMENT|FORMATION|DONS?\b|SERVICES PROFESSIONNELS|CONSULTANT/;
/* « Dépense importante » : pas signalée quand une règle du client classe déjà ce fournisseur dans un compte qui ne peut pas être une immobilisation (ex. Marta → sous-traitance). Sans règle, ou vers un compte d’équipement, on signale. */
const IMMO=/^(?!.*(LOCATION|LOYER|DENEIGEMENT|GESTION|CONCIERGERIE|BUANDERIE)).*(MATERIEL|EQUIPEMENT|OUTIL|\bMOBILIER\b|AMEUBLEMENT|ORDINATEUR|INFORMATIQUE|LOGICIEL|ENTRETIEN|REPARATION|AMELIORATION|RENOVATION|FOURNITURE|MATERIAUX|ACHAT|VEHICULE|CAMION|MACHIN|INSTRUMENT|APPAREIL|IMMOBILISATION|DIVERS|AUTRES? (DEPENSES|FRAIS))/;
const PROF=/\b(AVOCATS?|NOTAIRES?|LAWYERS?|JURIDIQUE|LEGAL|CPA|COMPTABLES?|HUISSIER|ARPENTEUR|ACTUAIRE)\b/;
const parRegle=t=>t.st==='auto'&&/^Règle du client/.test(t.why||'');
/* Professions dont les services sont exonérés : sans réglage contraire, on suppose le client non inscrit à la TPS/TVQ. */
const EXONERE=/\b(MEDECIN|DR|DRE|DOCTEUR|CLINIQUE MEDICALE|DENTISTE|PSYCHOLOGUE|PHYSIOTHERAPEUTE|CHIROPRATICIEN|OPTOMETRISTE|ORTHOPHONISTE|ERGOTHERAPEUTE|INFIRMIER|INFIRMIERE|SAGE-FEMME|AUDIOLOGISTE|PODIATRE|ACUPUNCTEUR|GARDERIE|CPE)\b/;
/* Une dépense importante confirmée (✓ Vérifié) pour un fournisseur et un compte ne revient plus dans les autres mois du dossier. */
const immoCle=t=>keyOf(t.desc)+'|'+t.acct;
const immoDejaOk=t=>{const v=(C.immoOk||{})[immoCle(t)];return!!v&&v!==P.mois+'_'+P.src};
const dd=(a,b)=>Math.abs((new Date(a)-new Date(b))/864e5);
function checks(){
  if(!P||!P.tx.length)return[];const tx=P.tx,out=[],add=(lvl,title,detail,list)=>out.push({lvl,title,detail,ids:(list||[]).map(t=>t.id)});
  const nm=t=>norm(accName(t.acct)),sumA=l=>l.reduce((s,t)=>s+Math.abs(t.amt),0);
  const tr=tx.filter(t=>t.st==='transit');
  const dep=tr.filter(t=>t.amt>0);
  if(dep.length)add('haut',`Dépôts non identifiés : ${dep.length} (${fmt(sumA(dep))})`,'Ventes taxables? Prêt? Apport de l’actionnaire? Remboursement de taxes? À savoir avant de déclarer les ventes et la TPS/TVQ perçue.',dep);
  const out_=tr.filter(t=>t.amt<0);
  if(out_.length)add('haut',`Sorties au transitoire : ${out_.length} (${fmt(sumA(out_))})`,C.sage50?'Classez-les avant l’export, ou exportez-les au transitoire et régularisez dans Sage plus tard.':'Classez-les, ou laissez-les au transitoire pour les régulariser plus tard.',out_);
  /* sens incohérent : une entrée d'argent dans une charge, ou une sortie dans un revenu (souvent un signe mal lu, ou une ligne lue en double) */
  {const inv=tx.filter(t=>t.st!=='transit'&&t.acct&&((t.amt>0&&/^[5-9]/.test(t.acct))||(t.amt<0&&/^4/.test(t.acct))));
    if(inv.length)add('moyen',`Sens à vérifier : ${inv.length} (${fmt(sumA(inv))})`,'Une entrée classée dans une charge, ou une sortie classée dans un revenu. Normal pour un remboursement de fournisseur ou un crédit sur une vente; sinon, le signe a été mal lu (⇄ dans la Conciliation) ou la ligne est en double (🗑).',inv)}
  {const v=new Map();tx.forEach(t=>{const k=t.date+'|'+norm(t.desc)+'|'+Math.abs(t.amt);v.set(k,(v.get(k)||[]).concat([t]))});const jum=[...v.values()].filter(L=>L.some(t=>t.amt>0)&&L.some(t=>t.amt<0)).flat();
    if(jum.length)add('haut',`Même opération en entrée et en sortie : ${jum.length/2|0}`,'Même date, libellé et montant, une fois dans chaque sens : presque toujours une ligne lue deux fois. Si la Conciliation ne balance pas, retirez la ligne en trop (🗑).',jum)}
  const sug=tx.filter(t=>t.st==='suggere');if(sug.length)add('moyen',`Suggestions de l'IA à confirmer : ${sug.length}`,'Vérifiez le compte proposé, puis « Accepter les suggestions » pour en faire des règles.',sug);
  const gab=tx.filter(t=>/\b(RETRAIT|GAB|DAB|ATM)\b/.test(norm(t.desc))&&t.amt<0);
  if(gab.length)add('moyen',`Retraits en argent comptant : ${gab.length} (${fmt(sumA(gab))})`,'Sans pièce justificative, ça va généralement en retraits ou avances à l’actionnaire. Demandez au client.',gab);
  const grp=new Map();tr.filter(t=>AMBIG.test(norm(t.desc))&&t.amt<0).forEach(t=>{const k=t.amt;grp.set(k,[...(grp.get(k)||[]),t])});
  const prevAmts=new Set(PREV.map(p=>p.amt));
  tr.filter(t=>AMBIG.test(norm(t.desc))&&t.amt<0&&prevAmts.has(t.amt)&&(grp.get(t.amt)||[]).length<2).forEach(t=>grp.set(t.amt,[t,t]));
  for(const[a,l]of grp){const u=[...new Set(l)];if(l.length>=2||(Math.abs(a)>=50000&&Math.abs(a)%10000===0))add('moyen',`Virement récurrent ou rond : ${fmt(a)}${u.length>1?` × ${u.length}`:''}`,'Souvent un loyer, un salaire ou un remboursement de prêt. Demandez au client, classez-le, puis retenez la règle.',u)}
  const dups=[];for(let i=0;i<tx.length;i++)for(let j=i+1;j<tx.length;j++){const a=tx[i],b=tx[j];if(a.amt===b.amt&&a.amt<0&&keyOf(a.desc)===keyOf(b.desc)&&!AMBIG.test(norm(a.desc))&&dd(a.date,b.date)<=3&&!/^FRAIS (PAYPAL|STRIPE|SQUARE)/.test(norm(a.desc))&&(norm(a.desc)===norm(b.desc)||!/—/.test(a.desc+b.desc))&&!/META PLATFORMS|FACEBK|FACEBOOK|GOOGLE ADS|GOOGLE \*ADS/.test(norm(a.desc))&&tx.filter(t=>t.amt===a.amt&&keyOf(t.desc)===keyOf(a.desc)).length<3)dups.push([a,b])}
  /* facturation par seuil (publicité Meta/Google) et paiements répétés du même montant (3 fois ou plus) : un schéma normal, pas un double paiement */
  dups.forEach(([a,b])=>add('moyen',`Doublon possible : ${a.desc}`,`${fmt(a.amt)} le ${a.date} et le ${b.date}. Double paiement?`,[a,b]));
  /* seulement ce qui peut vraiment être un bien durable : compte d'équipement/fournitures/entretien, ou achat chez un vendeur de matériel; jamais un compte de services (formation, cotisations, déplacements, sous-traitance…) */
  const SERV=/FORMATION|CONVENTION|COURS|CONGRES|SEMINAIRE|COTISATION|PERMIS|ORDRE|ABONNEMENT|PUBLICITE|MARKETING|HONORAIRE|SOUS-?TRAIT|DEPLACEMENT|VOYAGE|REPAS|REPRESENTATION|ASSURANCE|LOYER|LOCATION|SALAIRE|REMUNERATION|TELEPHONE|INTERNET|INTERET|BANCAIRE|FRAIS DE CARTE|TAXES ET PERMIS|IMPOT|DON|SERVICES PUBLICS|ELECTRICITE|CHAUFFAGE|ESSENCE|CARBURANT|POSTE|MESSAGERIE|ACHATS? DE MARCHANDISES|COUT DES VENTES|STOCK/;
  const VEND=/APPLE|BEST ?BUY|STAPLES|BUREAU EN GROS|IKEA|HOME ?DEPOT|RONA|CANAC|RENO-?DEPOT|DELL|LENOVO|MICROSOFT STORE|COSTCO|CANADIAN TIRE|LEON|BRICK|STRUCTUBE|MEMORY EXPRESS|CANADA COMPUTERS|SAMSUNG|SONY|PATRICK MORIN|BMR|TOYOTA|HONDA|FORD|CONCESSION/;
  const big=tx.filter(t=>{if(!(t.amt<=-150000&&t.st!=='transit'&&/^[56]/.test(String(t.acct))&&!BIGSKIP.test(nm(t))&&!PROF.test(norm(t.desc))&&!immoDejaOk(t)))return false;
    const an=norm(accName(String(t.acct))||'');if(SERV.test(an))return false;return IMMO.test(an)||VEND.test(norm(t.desc))});
  big.forEach(t=>add('moyen',`Dépense importante : ${t.desc} (${fmt(t.amt)})`,'Plus de 1 500 $ : obtenez la facture et vérifiez si c’est une immobilisation à amortir plutôt qu’une dépense.',[t]));
  const self=tx.filter(t=>t.acct===(t.src||P.src));if(self.length)add('haut',`Classé dans le compte du relevé lui-même : ${self.length}`,`Ces transactions vont dans ${P.src} ${accName(P.src)}, le compte de banque du relevé : l'écriture s'annule. Choisissez le bon compte.`,self);
  const hdr=tx.filter(t=>{const p=PLAN.find(q=>q[0]===t.acct);return p&&isHeader(p[0],p[1])});if(hdr.length)add('haut',`Compte de titre ou de total : ${hdr.length}`,`${C.sage50?'Sage refuse les écritures':'Pas d’écriture possible'} dans ${[...new Set(hdr.map(t=>t.acct+' '+accName(t.acct)))].join(', ')}. Choisissez un compte détaillé.`,hdr);
  const nonInscrit=(C.profil?.tx??FICHE?.tps_tvq??(EXONERE.test(norm((C.desc||'')+' '+(FICHE?.description||'')+' '+C.nom))?false:undefined))===false;
  if(nonInscrit){const tt=tx.filter(t=>t.tax);if(tt.length)add('haut',`Taxes ventilées alors que le client n’est pas inscrit à la TPS/TVQ : ${tt.length}`,'Ce client ne réclame ni CTI ni RTI : décochez « Taxes incl. » (le montant complet va dans la dépense).',tt)}
  const exTax=nonInscrit?[]:tx.filter(t=>t.tax&&EXEMPT.test(nm(t)));
  if(exTax.length)add('haut',`Taxes ventilées sur des comptes exemptés : ${exTax.length}`,'Assurances, frais bancaires, intérêts, permis : pas de CTI ni de RTI. Décochez « Taxes incl. ».',exTax);
  /* achats en US$ ou chez un fournisseur hors Canada : pas de TPS/TVQ récupérable en général, donc rien à signaler */
  const noTax=nonInscrit||devOf(P.src)==='USD'?[]:tx.filter(t=>!t.tax&&t.amt<0&&t.st!=='transit'&&TAXABLE.test(nm(t))&&!EXEMPT.test(nm(t))&&!ETRANGER.test(norm(t.desc)));
  if(noTax.length)add('bas',`Taxes non ventilées : ${noTax.length}`,'Ces dépenses portent normalement la TPS et la TVQ. Cochez « Taxes incl. » si le fournisseur est inscrit.',noTax);
  const rep=nonInscrit?[]:tx.filter(t=>t.tax&&t.amt<0&&CAT.rep.test(nm(t)));
  if(rep.length){const taxes=rep.reduce((s,t)=>{const g=Math.abs(t.amt),n0=Math.round(g/1.14975);return s+Math.round(n0*0.05)+Math.round(n0*0.09975)},0);
    add('bas','Repas : CTI et RTI limités à 50 %',`Taxes ventilées sur les repas : ${fmt(taxes)}. Environ ${fmt(Math.round(taxes/2))} doit retourner en dépense : ajustez dans Sage.`,rep)}
  /* seulement si le mois est complet (un relevé qui s'arrête le 2 du mois n'a pas encore les paiements habituels) */
  const finM=(()=>{const[y,m]=String(P.mois||'').split('-').map(Number);return y?new Date(y,m,0).toLocaleDateString('fr-CA'):''})(),SM=(C.stmts||[]).filter(x=>x.src===P.src),
    complet=!P.multi&&finM&&finM<new Date().toLocaleDateString('fr-CA')&&(SM.length?SM.some(x=>x.au>=finM&&x.du<=finM):tx.some(t=>t.date>=addDays(finM,-5)));
  if(PREV.length&&complet){const now=new Set(tx.map(t=>keyOf(t.desc)));const miss=[...new Map(PREV.filter(p=>p.k&&!AMBIG.test(norm(p.desc))&&!now.has(p.k)).map(p=>[p.k,p])).values()];
    if(miss.length)add('bas',`Paiements du mois précédent absents : ${miss.length}`,miss.slice(0,8).map(p=>`${p.desc} (${fmt(p.amt)})`).join(' · ')+'. Payés autrement, ou facture manquante?',[])}
  const rank={haut:0,moyen:1,bas:2};out.sort((a,b)=>rank[a.lvl]-rank[b.lvl]);
  if(!out.length)out.push({lvl:'ok',title:'Rien à signaler',detail:'Tout est classé et aucune anomalie n’a été détectée.',ids:[]});
  return out;
}
let CHK=[],CHKV=false;
const chkCle=(c,pre)=>(pre==='a'?'ia:':'')+c.title;
const chkCat=c=>c.title.split(/\s[:(]/)[0].trim();
const chkOff=c=>(C.chkOff||[]).includes(chkCat(c));
/* Points vérifiés : retenus au niveau du dossier, transaction par transaction (type de point + compte + date + montant + description).
   Ils restent vérifiés en vue « Un mois » comme « Plusieurs mois », après un changement de page, et quand le compte du point change.
   Une nouvelle transaction qui s'ajoute au point le fait revenir. */
const vSig=t=>(t.src||P.src)+'|'+t.date+'|'+t.amt+'|'+norm(t.desc).slice(0,40);
const vKeys=(c,pre)=>{const cat=(pre==='a'?'ia:':'')+chkCat(c);const L=P?P.tx.filter(t=>c.ids.includes(t.id)):[];return L.length?L.map(t=>cat+'|'+vSig(t)):[cat+'|'+(P?.src||'')+'|'+c.title]};
const vInfo=(c,pre)=>{const V=C.verifTx||{},ks=vKeys(c,pre);if(ks.every(k=>V[k]))return V[ks[0]];return(P&&P.verif&&P.verif[chkCle(c,pre)])||null};
const chkFait=(c,pre)=>!!vInfo(c,pre);
function itemHtml(c,i,pre){const info=vInfo(c,pre),v=!!info;
  return `<li class="${v?'ok':c.lvl}"><div><strong>${esc(c.title)}</strong><span>${esc(c.detail)}</span>${v?`<small class="note" style="display:block;margin-top:2px">Vérifié le ${new Date(info.le).toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'})}${info.par?' par '+esc(info.par):''}</small>`:''}</div><div class="row" style="gap:6px;flex-wrap:nowrap">${c.ids.length?`<button class="sm" data-c="${pre}${i}">Voir</button>`:''}${c.lvl==='ok'?'':v?`<button class="sm" data-unv="${pre}${i}" title="Remettre dans les points à vérifier">↺ Remettre</button>`:`<button class="sm pri" data-vok="${pre}${i}" title="Point vérifié : le retirer de la liste">✓ Vérifié</button>${pre==='c'?`<button class="sm" data-mute="${esc(chkCat(c))}" title="Ne plus signaler ce type de point pour ce dossier" aria-label="Ne plus signaler ce type de point pour ce dossier">🔕</button>`:''}`}</div></li>`}
function renderChecks(){CHK=checks();const all=[...CHK.map((c,i)=>[c,i,'c']),...AIITEMS.map((c,i)=>[c,i,'a'])].filter(([c,,p])=>c.lvl!=='ok'&&!(p==='c'&&chkOff(c)));
  const vus=all.filter(([c,,p])=>chkFait(c,p)),ouv=all.filter(([c,,p])=>!chkFait(c,p));
  $('chkN').textContent=ouv.length;$('chkNA').textContent=ouv.length;$('chkNV').textContent=vus.length;$('chkVA').setAttribute('aria-pressed',!CHKV);$('chkVV').setAttribute('aria-pressed',CHKV);
  if(!P||!P.tx.length){$('chk').innerHTML='<li><div><span>Déposez un relevé pour voir les vérifications.</span></div></li>';$('aiBox').hidden=true}
  else if(CHKV){$('chk').innerHTML=(vus.length?vus.map(([c,i,p])=>itemHtml(c,i,p)).join(''):'<li><div><span>Aucun point vérifié pour cette période. Cliquez sur « ✓ Vérifié » dans un point pour l’y déplacer.</span></div></li>')+((C.chkOff||[]).length?`<li><div><strong>Types de points désactivés pour ce dossier</strong><span>${(C.chkOff||[]).map(k=>`${esc(k)} <a href="#" data-unmute="${esc(k)}">réactiver</a>`).join(' · ')}</span></div></li>`:'');$('aiBox').hidden=true}
  else{const oc=ouv.filter(([,,p])=>p==='c'),oa=ouv.filter(([,,p])=>p==='a');$('chk').innerHTML=oc.length?oc.map(([c,i,p])=>itemHtml(c,i,p)).join(''):itemHtml({lvl:'ok',title:'Rien à signaler',detail:vus.length?`Tous les points sont vérifiés (${vus.length}).`:'Tout est classé et aucune anomalie n’a été détectée.',ids:[]},0,'c');
    $('aiBox').hidden=!oa.length;$('aiChk').innerHTML=oa.map(([c,i,p])=>itemHtml(c,i,p)).join('')}
  $('aiRev').hidden=!sampleFn||!P||!P.tx.length}
$('chkVA').onclick=()=>{CHKV=false;renderChecks()};$('chkVV').onclick=()=>{CHKV=true;renderChecks()};
document.getElementById('chkPanel').addEventListener('click',e=>{const m=e.target.closest('[data-mute],[data-unmute]');if(!m)return;e.preventDefault();
  if(m.dataset.mute){if(!confirm(`Ne plus signaler « ${m.dataset.mute} » pour ce dossier? (Réactivable dans l’onglet Vérifiés.)`))return;C.chkOff=[...new Set([...(C.chkOff||[]),m.dataset.mute])]}else C.chkOff=(C.chkOff||[]).filter(k=>k!==m.dataset.unmute);saveClient();renderChecks()});
document.getElementById('chkPanel').addEventListener('click',e=>{const b=e.target.closest('button[data-vok],button[data-unv]');if(!b||!P)return;const k=b.dataset.vok||b.dataset.unv,c=k[0]==='c'?CHK[+k.slice(1)]:AIITEMS[+k.slice(1)];if(!c)return;
  C.verifTx=C.verifTx||{};const qui={le:new Date().toISOString(),par:(document.getElementById('whoE')?.textContent||'').trim()};
  vKeys(c,k[0]).forEach(x=>{if(b.dataset.vok)C.verifTx[x]=qui;else delete C.verifTx[x]});if(P.verif)delete P.verif[chkCle(c,k[0])];saveClient();
  if(/^Dépense importante/.test(c.title)){C.immoOk=C.immoOk||{};P.tx.filter(t=>c.ids.includes(t.id)).forEach(t=>{if(b.dataset.vok)C.immoOk[immoCle(t)]=P.mois+'_'+P.src;else delete C.immoOk[immoCle(t)]});saveClient()}
  savePer();renderChecks()});
document.getElementById('chkPanel').addEventListener('click',e=>{const k=e.target.closest('button[data-c]')?.dataset.c;if(!k)return;
  const c=k[0]==='c'?CHK[+k.slice(1)]:AIITEMS[+k.slice(1)];if(!c)return;idFilter={ids:new Set(c.ids),title:c.title};if(typeof GV!=='undefined'&&GV==='g')GV=[...document.querySelectorAll('[data-gv]')].map(b=>b.dataset.gv).find(v=>v!=='g')||GV;render();$('txTable').scrollIntoView({behavior:'smooth',block:'start'})});
$('fbanX').onclick=()=>{idFilter=null;render()};
$('aiRev').onclick=async()=>{
  const b=$('aiRev');b.disabled=true;b.textContent='L’IA révise la période…';
  const rows=P.tx.map((t,i)=>`${i} | ${t.date} | ${t.desc} | ${(t.amt/100).toFixed(2)} | ${t.acct} ${accName(t.acct)} | ${t.tax?'taxes incl.':'sans taxes'}${t.st==='transit'?' | TRANSITOIRE':''}`).join('\n');
  try{const r=await sampleFn.json(`Tu es un technicien comptable expérimenté au Québec qui révise la tenue de livres de « ${C.nom} »${iaProfil()?' ('+iaProfil()+')':''} pour ${moisLbl(P.mois)}, compte ${P.src} ${accName(P.src)}.\nPlan comptable :\n${PLAN.map(p=>p.join(' ')).join('\n')}\n${C.notes?`Notes du cabinet : ${C.notes}\n`:''}\nTransactions (index | date | description | montant, négatif = sortie | compte | taxes) :\n${rows}\n\nDonne au plus 8 points de révision utiles et concrets : classements probablement erronés (avec le compte que tu proposes, numéro du plan), transactions au transitoire dont tu peux deviner la nature, traitement TPS/TVQ douteux, éléments inhabituels, et questions précises à poser au client. Pas de généralités ni de répétitions. Réponds uniquement avec un tableau JSON : [{"niveau":"haut|moyen|bas","titre":"court","detail":"une ou deux phrases","lignes":[0,3]}]`,{modelTier:'complex'});
    AIITEMS=(Array.isArray(r)?r:[]).slice(0,8).map(x=>({lvl:['haut','moyen','bas'].includes(x.niveau)?x.niveau:'moyen',title:String(x.titre||'').slice(0,140),detail:String(x.detail||'').slice(0,400),ids:(Array.isArray(x.lignes)?x.lignes:[]).map(i=>P.tx[+i]?.id).filter(Boolean)})).filter(x=>x.title);
    if(!AIITEMS.length)AIITEMS=[{lvl:'ok',title:'L’IA n’a rien relevé de particulier.',detail:'',ids:[]}];
  }catch(e){AIITEMS=[{lvl:'moyen',title:'Revue par l’IA impossible pour le moment',detail:e.code==='rate_limited'?'Trop de demandes, réessayez dans une minute.':'Réessayez plus tard.',ids:[]}]}
  b.disabled=false;b.textContent='Revue complète par l’IA';render();$('aiBox').scrollIntoView({behavior:'smooth',block:'nearest'})};

