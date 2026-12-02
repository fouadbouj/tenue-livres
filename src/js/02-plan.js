/* ---------- plan comptable ---------- */
function parsePlanText(s){return String(s||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const m=l.match(/^(\S+)\s+(.*)$/);return m?[m[1],m[2]]:[l,'']})}
function setPlan(){PLAN=parsePlanText(C.plan);
  /* comptes spéciaux manquants (transitoire, TPS/TVQ) : repris du plan pour que chaque écriture balance */
  if(C){const sp=detectSpecial(C);for(const k of ['tr','tpsA','tvqA','tpsV','tvqV'])if(!C[k]&&sp[k])C[k]=sp[k]}
  OPTS=PLAN.map(([n,t])=>`<option value="${esc(n)}">${esc(n+' '+t)}</option>`).join('')}
const accName=a=>{const p=PLAN.find(x=>x[0]===a);return p?p[1]:'(hors plan)'};
const optsSel=v=>{let o='<option value="__new">+ Nouveau compte…</option>'+OPTS.replace(`value="${esc(v)}"`,`value="${esc(v)}" selected`);if(v&&!PLAN.some(p=>p[0]===v))o+=`<option selected value="${esc(v)}">${esc(v)} (hors plan)</option>`;return o};
const newAccts=()=>C&&Array.isArray(C.sage)?PLAN.filter(p=>!C.sage.includes(p[0])):[];
function usedNew(){if(!P)return[];const nw=new Map(newAccts());const used=new Set();P.tx.forEach(t=>lines(t).forEach(([a])=>{if(nw.has(a))used.add(a)}));return [...used].sort().map(a=>[a,nw.get(a)])}
const isHeader=(n,t)=>/^(TOTAL|NET\b|SOUS-TOTAL)/.test(norm(t))||(/^\d{4}$/.test(n)&&+n%1000===0);
const bnrAcc=()=>findAcc(/NON REPARTIS|NON DISTRIBUES/)||findAcc(/BENEFICES REPORTES/)||findAcc(/^SURPLUS(?!.*APPORT)/)||'3560';
const findAcc=(re,exp)=>{const L=PLAN.filter(([n,t])=>re.test(norm(t))&&!isHeader(n,t));return (exp?L.find(([n])=>/^[5-9]/.test(n)):L[0])?.[0]||''};
function detectSpecial(c){const pl=parsePlanText(c.plan),f=re=>pl.find(([,t])=>re.test(norm(t)))?.[0]||'';
  /* le compte de la taxe seule (« TPS payée », « TVQ perçue ») passe avant le compte net « Taxes TPS/TVQ à recevoir / à payer » */
  const seul=(re,x)=>pl.find(([,t])=>re.test(norm(t))&&!(new RegExp(x)).test(norm(t)))?.[0]||'';
  return {tr:f(/TRANSITOIRE|D'ATTENTE|EN SUSPENS|SUSPENSE|A CLASSER/)||c.tr||'',tpsA:f(/\bCTI\b/)||seul(/TPS.*\bPAYEES?\b/,'TVQ')||f(/TPS.*\bPAYEES?\b/)||seul(/TPS.*(RECUP|A RECEVOIR)/,'TVQ')||f(/TPS.*(RECUP|A RECEVOIR)/)||c.tpsA||'',
    tvqA:f(/\bRTI\b/)||seul(/TVQ.*\bPAYEES?\b/,'TPS')||f(/TVQ.*\bPAYEES?\b/)||seul(/TVQ.*(RECUP|A RECEVOIR)/,'TPS')||f(/TVQ.*(RECUP|A RECEVOIR)/)||c.tvqA||'',
    tpsV:seul(/TPS.*(PERCUE|FACTUREE)/,'TVQ')||f(/TPS.*(PERCUE|FACTUREE)/)||seul(/TPS.*A PAYER/,'TVQ')||f(/TPS.*A PAYER/)||c.tpsV||'',tvqV:seul(/TVQ.*(PERCUE|FACTUREE)/,'TPS')||f(/TVQ.*(PERCUE|FACTUREE)/)||seul(/TVQ.*A PAYER/,'TPS')||f(/TVQ.*A PAYER/)||c.tvqV||''}}
const banqueDef=()=>{const SA=srcAccounts();return(SA.find(([n,t])=>/COMPTE COURANT|COURANT|CHEQUE/.test(norm(t)))||SA.find(([n,t])=>/BANQUE|ENCAISSE/.test(norm(t)))||SA[0]||[''])[0]};
const srcAccounts=()=>{const O=C?.conc||{};const s=PLAN.filter(([n,t])=>O[n]===true||O[n]!==false&&/^[12]/.test(n)&&/BANQUE|BANCAIRE|ENCAISSE|COURANT|CHEQUE|CAISSE|EPARGNE|CARTE|VISA|MASTERCARD|AMEX|MARGE|PAYPAL|STRIPE|SQUARE|WISE/.test(norm(t))&&!/EMPRUNT|\bPRETS?\b|HYPOTH|RETRAITS D.ENCAISSE|A DEPOSER|PORTION COURANTE/.test(norm(t)));return s.length?s:(PLAN.filter(([n])=>/^[12]/.test(n)).length?PLAN.filter(([n])=>/^[12]/.test(n)):PLAN)};
/* ---------- devises : comptes en dollars US ----------
   Les transactions d'un compte en USD gardent leur montant d'origine (conciliation, doublons et relevés restent en US$);
   le grand livre les convertit en $ CA au taux quotidien de la Banque du Canada, ou au montant réel d'un virement apparié (t.cad). */
const devOf=a=>(C&&C.dev&&C.dev[a])||(C&&/\bUSD\b|DEVISES? US|DOLLARS? US|\bUS\$/.test(norm(accName(a)))?'USD':'CAD');
const comptesUSD=()=>C?srcAccounts().map(p=>p[0]).concat(Object.keys(C.dev||{})).filter((a,i,L)=>L.indexOf(a)===i&&devOf(a)==='USD'):[];
function tauxDe(d){const T=C?.taux||{};if(T[d])return T[d];let k=null;for(const x in T)if(x<=d&&(!k||x>k))k=x;return k&&dd(k,d)<=10?T[k]:null}
async function tauxAssurer(de,a){if(!C||!de||!a)return;const auj=new Date().toISOString().slice(0,10);if(a>auj)a=auj;if(de>a)return;const c=C.tauxCouv;if(c&&c.de<=de&&c.a>=a)return;
  const D=addDays(c&&c.de<de?c.de:de,-10),A=c&&c.a>a?c.a:a;let r=null;
  try{if(window.tlTaux){const{data,error}=await window.tlTaux(D,A);if(!error&&data?.taux&&Object.keys(data.taux).length)r=data.taux}}catch(e){}
  if(!r)try{const j=await(await fetch(`https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?start_date=${D}&end_date=${A}`)).json();r={};(j.observations||[]).forEach(o=>{if(o.FXUSDCAD?.v)r[o.d]=+o.FXUSDCAD.v})}catch(e){}
  if(r&&Object.keys(r).length){C.taux={...(C.taux||{}),...r};C.tauxCouv={de:D,a:A};saveClient()}}
const fxAcc=()=>findAcc(/\bCHANGE\b/)||'';
function fxAccAssurer(){let a=fxAcc();if(a)return a;const pris=new Set(PLAN.map(p=>p[0]));a=['4950','4900','4990','4800','5795'].find(n=>!pris.has(n))||'4951';addAccount(a,'Gain (perte) de change');return a}
/* méthode de comptabilisation : choisie dans Paramètres; sinon comptabilité de caisse tant qu'aucune facture de vente n'est versée */
const METH={caisse:'Comptabilité de caisse : ce qui entre à la banque est un revenu (ou un apport, un prêt, un virement), ce qui sort est une dépense (ou un remboursement, un retrait de l’actionnaire). Pas de comptes clients ni fournisseurs.',factures:'Factures appariées aux paiements : les ventes et les achats sont inscrits par facture; chaque dépôt ou paiement est apparié à sa facture (comptes clients et fournisseurs).',adeposer:'Ventes dans « Transactions à déposer » : les factures de vente sont portées au débit de ce compte; chaque dépôt en banque vient le réduire, sans appariement client par client. Le solde = ventes pas encore encaissées.'};
const methodeEff=()=>C?.methode||((INV||[]).some(i=>i.type!=='achat')?'factures':'caisse');
const adepAcc=()=>findAcc(/A DEPOSER/)||'';
function adepAssurer(){let a=adepAcc();if(a)return a;const pris=new Set(PLAN.map(p=>p[0]));a=['1080','1085','1090','1095','1150'].find(n=>!pris.has(n))||'1099';addAccount(a,'Transactions à déposer');return a}
/* ---------- virements entre les comptes de l'entreprise (banques, cartes, PayPal; en CAD ou en USD) ----------
   Les deux côtés sont appariés : un seul est compté au grand livre, l'autre est marqué « déjà compté ». Entre devises, c'est le côté en $ CA
   qui est compté : le compte en US$ reçoit ainsi le coût réel de l'opération de change. */
const PROCPAY=/ELAVON|\bAMEX\b|AMERICAN EXPRESS|PAYPAL|STRIPE|SQUARE|SHOPIFY|MONERIS|GLOBAL PAYMENTS|CLOVER|MRCH SVC|MERCHANT|AUTHORIZE\.NET|HELCIM|CHASE PAYMENTECH/;
const VIR=/VIREMENT|TRANSFER|TRANSFERT|\bTFR\b|\bCHANGE\b|\bFX\b|PAIEMENT.{0,45}(VISA|CARTE|MASTERCARD|AMEX)|PAIEMENT CAISSE|AVANCE DE FONDS|MARGE DE CREDIT|DEPOT EOP|ACCESD.{0,30}(VISA|MARGE|EOP|\bET\b)|PAYMENT.{0,14}(THANK|RECEIVED|MERCI)|PAIEMENT MERCI|PAYPAL|WITHDRAWAL|RETRAIT|CONVERSION/;
/* un seul appariement à la fois : deux passes simultanées (ouverture de la conciliation + ouverture d'une période) lisaient chacune les mois,
   puis s'écrasaient l'une l'autre → un côté du virement gardait un lien que l'autre côté n'avait plus */
let PAIRRUN=null;async function pairInterne(){while(PAIRRUN){try{await PAIRRUN}catch(e){}}PAIRRUN=pairInterne0();try{return await PAIRRUN}finally{PAIRRUN=null}}
async function pairInterne0(){if(!C)return 0;if(P&&pTimer)savePerNow();await pWriting;const L=await iaPeriodes();if(new Set(L.map(p=>p.src)).size<2)return 0;
  L.forEach(p=>{if(P&&!P.multi&&P.mois===p.mois&&P.src===p.src)p.tx=P.tx});
  {const u0=L.filter(p=>devOf(p.src)==='USD').flatMap(p=>(p.tx||[]).map(t=>t.date)).sort();if(u0.length)await tauxAssurer(u0[0],u0[u0.length-1])}
  /* réparation : chaque virement apparié doit avoir exactement un côté « déjà compté » (sinon il compte deux fois) */
  const ch=new Set(),REPAIR=[];{const G=new Map();L.forEach(p=>(p.tx||[]).forEach(t=>{if(t.pair){(G.get(t.pair)||G.set(t.pair,[]).get(t.pair)).push({p,t,src:p.src})}}));
    for(const[,X]of G){if(X.length===2&&X.some(x=>x.t.aConf)){const[a,b]=X,c=x=>devOf(x.src)==='USD'?(tauxDe(x.t.date)?x.t.amt*tauxDe(x.t.date):null):x.t.amt;const ca=c(a),cb=c(b);
        if(a.t.date===b.t.date&&ca!=null&&cb!=null&&Math.abs(ca+cb)<=Math.abs(ca)*0.035){X.forEach(x=>delete x.t.aConf);ch.add(a.p);ch.add(b.p)}}
      if(X.length===2){const[a,b]=X;const m=a.t.mirror?1:0+(b.t.mirror?1:0);if((a.t.mirror?1:0)+(b.t.mirror?1:0)===1)continue;
        const keep=devOf(a.src)!==devOf(b.src)?(devOf(a.src)==='USD'?b:a):(a.t.amt<0?a:b),mir=keep===a?b:a;
        Object.assign(keep.t,{acct:mir.src,mirror:false,st:'apparie',aConf:1});delete keep.t.mirror;Object.assign(mir.t,{acct:keep.src,mirror:true,st:'apparie'});ch.add(a.p);ch.add(b.p)}
      else if(X.length===1){const t=X[0].t;delete t.pair;delete t.mirror;Object.assign(t,{st:'transit',acct:C.tr,why:'Virement apparié dont le pendant a disparu : à reclasser'});ch.add(X[0].p)}}
    /* paires invalides (3 transactions ou plus sous le même lien, même compte, même sens) : on défait, l'appariement ci-dessous refait le bon jumelage */
    for(const[,X]of G){if(X.length<2)continue;if(X.length===2&&X[0].src!==X[1].src&&Math.sign(X[0].t.amt)!==Math.sign(X[1].t.amt))continue;
      X.forEach(x=>{delete x.t.pair;delete x.t.mirror;delete x.t.aConf;delete x.t.frais;delete x.t.fraisA;Object.assign(x.t,{st:'transit',acct:C.tr,why:'Appariement défait (paire invalide) : à refaire'});ch.add(x.p)})}
    /* paires « à confirmer » (proposées, jamais confirmées) : défaites et recalculées, pour que le meilleur jumelage l'emporte */
    for(const[,X]of G){if(X.length===2&&X.every(x=>x.p&&!lk(x.t.date))&&X.some(x=>x.t.aConf)){const old=X.map(x=>({p:x.p,t:x.t,sv:{...x.t}}));REPAIR.push({old,o:[X[0].t,X[1].t]});X.forEach(x=>{delete x.t.pair;delete x.t.mirror;delete x.t.aConf;Object.assign(x.t,{st:'transit',acct:C.tr,why:'Virement entre vos comptes à apparier'})})}}
    /* « apparié » sans lien vers un autre compte du client (ex. lien perdu) : redevient candidat à l'appariement */
    const srcs0=new Set(L.map(p=>p.src));L.forEach(p=>(p.tx||[]).forEach(t=>{if(t.st==='apparie'&&!t.pair&&srcs0.has(String(t.acct))&&!lk(t.date)){delete t.mirror;Object.assign(t,{st:'transit',acct:C.tr,why:'Virement entre vos comptes à apparier'});ch.add(p)}}))}
  const ud=L.filter(p=>devOf(p.src)==='USD').flatMap(p=>(p.tx||[]).map(t=>t.date)).sort();if(ud.length)await tauxAssurer(ud[0],ud[ud.length-1]);
  const est=(t,src)=>devOf(src)==='USD'?(tauxDe(t.date)?t.amt*tauxDe(t.date):null):t.amt;
  /* une transaction classée à la main reste candidate si on l'a laissée au transitoire ou classée vers un autre compte du client
     (ex. paiement de carte mis au transitoire avant que le relevé de la carte soit versé) */
  const srcs=new Set(L.map(p=>p.src));
  const pool=[];L.forEach(p=>(p.tx||[]).forEach(t=>{if(t.pair||(t.st==='manuel'&&!isTr(t)&&!srcs.has(String(t.acct)))||t.st==='facture'||lk(t.date))return;pool.push({p,t,src:p.src,c:est(t,p.src),k:VIR.test(norm(t.desc))})}));
  pool.sort((a,b)=>a.t.date.localeCompare(b.t.date));let n=0;const rep0=ch.size;
  /* jumelage global : on considère TOUTES les paires possibles et on retient d'abord les meilleures (même jour, mots-clés des deux côtés),
     au lieu de prendre la première venue dans l'ordre des dates (ex. un Interac à une personne le 22 ne doit pas « voler » le paiement de carte du 24) */
  const cands=[];const neg=pool.filter(a=>!a.t.pair&&a.t.amt<0&&a.c!=null&&!a.t.nopair),pos=pool.filter(b=>!b.t.pair&&b.t.amt>0&&b.c!=null&&!b.t.nopair);
  const INT=/INTERAC/;
  for(const a of neg)for(const b of pos){if(b.src===a.src)continue;const d=dd(a.t.date,b.t.date);if(d>4)continue;const md=devOf(a.src)===devOf(b.src);
    if(md?b.t.amt!==-a.t.amt:Math.abs(a.c+b.c)>Math.abs(a.c)*0.04)continue;
    let kw=a.k&&b.k?0:a.k||b.k?4:null;
    if(kw==null){/* sans mot-clé : montant exact, même devise, un seul candidat de chaque côté */
      if(!md||Math.abs(a.t.amt)<2000)continue;const nb=pos.filter(x=>x.src!==a.src&&devOf(x.src)===devOf(a.src)&&x.t.amt===-a.t.amt&&dd(a.t.date,x.t.date)<=4).length,na=neg.filter(x=>x.src!==b.src&&x.t.amt===a.t.amt&&dd(x.t.date,b.t.date)<=4).length;if(nb!==1||na!==1)continue;kw=8}
    const ia=INT.test(norm(a.t.desc))!==INT.test(norm(b.t.desc))?5:0;
    cands.push({a,b,sc:d*10+kw+ia+(md?0:3),sansMot:kw===8})}
  cands.sort((x,y)=>x.sc-y.sc||x.a.t.date.localeCompare(y.a.t.date));
  for(const{a,b,sansMot}of cands){if(a.t.pair||b.t.pair)continue;
    const keep=devOf(a.src)!==devOf(b.src)&&devOf(a.src)==='USD'?b:a,mir=keep===a?b:a,id='v'+Date.now().toString(36)+n;
    Object.assign(keep.t,{acct:mir.src,tax:false,st:'apparie',unk:false,pair:id,why:`Virement entre vos comptes : ${mir.src} ${accName(mir.src)}, ${mir.t.date}`,...(sansMot||a.t.date!==b.t.date||Math.abs(a.c+b.c)>Math.abs(a.c)*0.035?{aConf:1}:{})});
    Object.assign(mir.t,{acct:keep.src,tax:false,st:'apparie',unk:false,pair:id,mirror:true,why:`Déjà compté avec ${keep.src} ${accName(keep.src)} (${keep.t.date}) : virement entre vos comptes`});
    ch.add(a.p);ch.add(b.p);n++}
  /* paires « à confirmer » recalculées : si le même jumelage revient, on remet exactement l'état d'avant (rien à enregistrer) */
  for(const{old,o}of REPAIR){const[t1,t2]=o;if(t1.pair&&t1.pair===t2.pair){old.forEach(x=>{for(const k of Object.keys(x.t))delete x.t[k];Object.assign(x.t,x.sv)});n--}else old.forEach(x=>ch.add(x.p))}
  /* règle de base : une transaction de relevé classée vers UN AUTRE compte du client (banque, carte, épargne) est un virement; elle n'est
     comptée qu'avec son pendant. Si le relevé de l'autre compte couvre cette date et qu'aucun pendant n'a été trouvé, elle compterait en double :
     elle retourne au transitoire (à vérifier). Si le relevé de l'autre compte n'est pas encore versé, elle reste où elle est. */
  let nT=0;L.forEach(p=>(p.tx||[]).forEach(t=>{const a=String(t.acct||'');if(t.pair||t.mirror||lk(t.date)||a===p.src||!srcs.has(a))return;
    if(!(C.stmts||[]).some(s=>s.src===a&&t.date>=s.du&&t.date<=s.au))return;
    Object.assign(t,{st:'transit',acct:C.tr,unk:false,why:`Virement vers ${a} ${accName(a)} sans pendant sur le relevé de ce compte : à vérifier (montant ou date différents, ou ce n’est pas un virement)`});nT++;ch.add(p)}));
  for(const p of ch){p.updated=new Date().toISOString();p.todo=(p.tx||[]).filter(t=>isTr(t)&&!t.mirror).length;if(P&&!P.multi&&P.mois===p.mois&&P.src===p.src){clearTimeout(pTimer);pTimer=null;enforceLock(P);savePerFlush(P);continue}
    if(local)LOCAL.periodes[C.id+'/'+p.mois+'_'+p.src]=p;else await db.collection('clients').doc(C.id).collection('periodes').doc(p.mois+'_'+p.src).set(p)}
  if((n||ch.size)&&P?.multi&&!PAIR_OFF)await openRange();
  if(n||ch.size){LED=null;audit('Virements appariés',`${n} nouveau(x) virement(s) entre les comptes de l’entreprise${rep0?`; ${rep0} période(s) réparée(s) (virement compté deux fois)`:''}`)}return n}
let pairT=null,PAIR_OFF=false;function pairPlus(){if(PAIR_OFF)return;clearTimeout(pairT);pairT=setTimeout(async()=>{try{const n=await pairInterne();if(n){msg(`${$('msg').textContent} ${n} virement(s) entre vos comptes apparié(s) : comptés une seule fois.`.trim());if(P)P.multi?openRange():render()}}catch(e){console.warn(e)}},1200)}

