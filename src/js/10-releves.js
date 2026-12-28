/* ---------- relevés : colonnes ---------- */
const MOIS={JAN:1,JANV:1,FEV:2,FEB:2,MAR:3,MARS:3,AVR:4,APR:4,MAI:5,MAY:5,JUN:6,JUIN:6,JUL:7,JUIL:7,AOU:8,AUG:8,SEP:9,SEPT:9,OCT:10,NOV:11,DEC:12};
const isDate=s=>/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(s)||/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(s)||/^\d{1,2}\s+[A-Za-zéû]{3,5}\.?\s+\d{4}$/.test(s);
function toISO(s,order){let m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);if(m){let[a,b,y]=[+m[1],+m[2],m[3]];if(y.length===2)y='20'+y;const[dd,mm]=order==='MDY'?[b,a]:[a,b];return `${y}-${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`}
  m=norm(s).match(/^(\d{1,2})\s+([A-Z]{3,5})\.?\s+(\d{4})$/);if(m&&MOIS[m[2]])return `${m[3]}-${String(MOIS[m[2]]).padStart(2,'0')}-${m[1].padStart(2,'0')}`;return null}
function toCents(s){if(s==null)return null;let x=String(s).replace(/[\s $]/g,'').replace(/CAD/i,'');if(!x)return null;
  let neg=false;if(/^\(.*\)$/.test(x)){neg=true;x=x.slice(1,-1)}if(/-$/.test(x)){neg=true;x=x.slice(0,-1)}if(x.startsWith('-')){neg=true;x=x.slice(1)}
  if(x.includes(',')&&x.includes('.'))x=x.lastIndexOf(',')>x.lastIndexOf('.')?x.replace(/\./g,'').replace(',','.'):x.replace(/,/g,'');
  else if(x.includes(','))x=/,\d{1,2}$/.test(x)?x.replace(',','.'):x.replace(/,/g,'');
  if(!/^\d*\.?\d+$/.test(x))return null;const c=Math.round(parseFloat(x)*100);return neg?-c:c}
function guess(rows){const hasHead=!rows[0].some(isDate);const head=hasHead?rows[0]:null;const body=(hasHead?rows.slice(1):rows).slice(0,60);
  const n=Math.max(...rows.map(r=>r.length));const st=[];
  for(let c=0;c<n;c++){const v=body.map(r=>r[c]||'');const fl=v.filter(Boolean);
    st.push({c,h:norm(head?.[c]||''),date:v.filter(isDate).length/body.length,num:fl.filter(x=>toCents(x)!==null&&!/^\d{5,}$/.test(x)).length/Math.max(1,fl.length),fill:fl.length/body.length,len:fl.reduce((s,x)=>s+x.length,0)/Math.max(1,fl.length),dec:fl.some(x=>/[.,]\d{2}$/.test(x))})}
  const by=re=>st.find(s=>re.test(s.h))?.c??-1;
  let date=by(/^DATE|DATE (DE )?TRANS|POSTED|TRANSACTION DATE/);if(date<0)date=[...st].sort((a,b)=>b.date-a.date)[0].c;
  let desc=by(/DESCRIPTION|LIBELLE|DETAIL|MARCHAND|MERCHANT|PAYEE/);if(desc<0)desc=[...st].filter(s=>s.num<.5&&s.c!==date).sort((a,b)=>b.len-a.len)[0]?.c??-1;
  let out=by(/RETRAIT|DEBIT|WITHDRAW|SORTIE|ACHAT/),inn=by(/DEPOT|CREDIT|DEPOSIT|ENTREE|PAIEMENT/),amt=by(/^MONTANT|AMOUNT/);
  if(amt<0&&out<0){const nums=st.filter(s=>s.num>.9&&s.dec&&s.c!==date&&!/SOLDE|BALANCE/.test(s.h));const sp=nums.filter(s=>s.fill<.95);
    if(sp.length>=2){out=sp[0].c;inn=sp[1].c}else if(nums.length)amt=nums[0].c}
  let order='DMY';for(const r of body){const m=(r[date]||'').match(/^(\d{1,2})[-/.](\d{1,2})[-/.]/);if(m){if(+m[2]>12){order='MDY';break}if(+m[1]>12)break}}
  let bal=by(/SOLDE|BALANCE/);if(bal<0){const full=st.filter(s=>s.num>.9&&s.dec&&s.fill>=.95&&![date,amt,out,inn].includes(s.c));if(full.length)bal=full[full.length-1].c}
  const d2=st.find(s=>/DESCRIPTION 2|DESCRIPTION2|DETAILS? 2/.test(s.h))?.c??-1;
  return {head,body:hasHead?rows.slice(1):rows,n,date,desc,desc2:d2!==desc?d2:-1,amt,out,inn,bal,order}}
function showMap(g,name){parsed=g;const o=`<option value="-1">—</option>`+Array.from({length:g.n},(_,c)=>`<option value="${c}">${esc(g.head?.[c]||'Colonne '+(c+1))}${g.body[0]?.[c]?' : '+esc(String(g.body[0][c]).slice(0,24)):''}</option>`).join('');
  for(const[id,k]of[['mDate','date'],['mDesc','desc'],['mDesc2','desc2'],['mAmt','amt'],['mOut','out'],['mIn','inn'],['mBal','bal']]){$(id).innerHTML=o;$(id).value=g[k]??-1}
  {const carte=/CARTE|VISA|MASTERCARD|AMEX/.test(norm(accName(P.src)))||/^2/.test(String(P.src));let inv=carte;
    /* le signe des achats varie selon la banque : on regarde les paiements (ou, à défaut, la majorité des lignes) */
    if(carte&&g.amt>=0){const v=g.body.map(r=>({d:norm((r[g.desc]||'')+' '+(g.desc2>=0?r[g.desc2]||'':'')),c:toCents(r[g.amt])})).filter(x=>x.c);const pay=v.filter(x=>/PAYMENT|PAIEMENT|MERCI|THANK/.test(x.d));
      if(pay.length)inv=pay.filter(x=>x.c<0).length>pay.length/2;else if(v.length)inv=v.filter(x=>x.c>0).length>v.length/2}
    $('mInv').checked=inv}$('mapFile').textContent=name;$('mapBox').hidden=false;preview()}
function mapped(g=parsed){const [cD,cS,cS2,cA,cO,cI]=['mDate','mDesc','mDesc2','mAmt','mOut','mIn'].map(id=>+$(id).value),inv=$('mInv').checked,res=[];
  for(const r of g.body){const date=toISO(r[cD]||'',g.order);if(!date)continue;let c;
    if(cA>=0)c=toCents(r[cA]);else{const o=toCents(r[cO]),i=toCents(r[cI]);if(o===null&&i===null)continue;c=(i?Math.abs(i):0)-(o?Math.abs(o):0)}
    if(c===null||c===0)continue;if(inv)c=-c;res.push({date,desc:[r[cS],cS2>=0?r[cS2]:''].filter(Boolean).join(' ').replace(/\s+/g,' ')||'(sans description)',amt:c})}
  return res}
function preview(){const m=queue.length>1?queue.flatMap(q=>mapped(q.g)):mapped();$('mPrev').textContent=m.length?m.slice(0,6).map(t=>`${t.date}   ${fmt(t.amt).padStart(14)}   ${t.desc}`).join('\n')+`\n… ${m.length} transactions reconnues`:'Aucune transaction reconnue avec ces colonnes.'}
['mDate','mDesc','mDesc2','mAmt','mOut','mIn','mInv'].forEach(id=>$(id).onchange=preview);
$('mGo').onclick=()=>{const Q=queue.length?queue:[{name:'',g:parsed}];const per=Q.map(q=>({name:q.name,m:mapped(q.g)}));const m=per.flatMap(x=>x.m);
  const bad=per.filter(x=>!x.m.length&&x.name).map(x=>x.name);if(!m.length){msg('Aucune transaction reconnue. Vérifiez les colonnes.',true);return}
  const sts=Q.map(q=>stmtOfCsv(q.g,q.name)).filter(Boolean);
  {const g0=Q[0].g,h=norm(String(g0.head?.[g0.amt]??''));if(/\bUSD\b|US\$|\bUS\b/.test(h)&&devOf(P.src)!=='USD'){C.dev={...(C.dev||{}),[P.src]:'USD'};audit('Devise du compte',`${P.src} : USD (colonne ${g0.head[g0.amt]})`);saveClient();LED=null;setTimeout(()=>msg($('msg').textContent+` Montants en dollars US : le compte ${P.src} est maintenant en US$ (converti en $ CA au grand livre).`),1500)}}
  $('mapBox').hidden=true;queue=[];importAny(m).then(()=>{if(sts.length){sts.forEach(addStmt);saveClient();msg($('msg').textContent+` Soldes repris pour la conciliation : ${sts.length} relevé(s).`)}if(bad.length)msg($('msg').textContent+` Rien de reconnu dans : ${bad.join(', ')} (colonnes différentes? importez ce fichier seul).`,true)})};
$('mCancel').onclick=()=>{$('mapBox').hidden=true};
const msg=(t,err)=>{$('msg').textContent=t;$('msg').className='msg'+(err?' err':'')};

/* Anti-doublons : dans un même compte, une transaction = une date + un montant. On compte les occurrences (date, montant) déjà dans la période :
   reverser le même relevé, ou le même relevé dans un autre format (PDF, CSV, Excel, description écrite autrement), n'ajoute rien;
   trois frais de 1,50 $ le même jour restent trois frais; une transaction manquante est ajoutée. */
/* Deux relevés consécutifs qui partagent seulement leur date de coupure (8 sept–8 oct, puis 8 oct–8 nov) ne contiennent jamais la même transaction :
   ce jour-là, une transaction du relevé voisin ne compte pas comme doublon. Deux relevés qui se recouvrent vraiment (mensuel + export du 15 au 30) se dédoublonnent. */
const voisins=(a,b)=>{if(!a||!b||a===b)return false;const[ad,aa]=a.split('_'),[bd,ba]=b.split('_');const lo=ad>bd?ad:bd,hi=aa<ba?aa:ba;return hi<=lo};
let MSTAT=null,REPORT=[];
function mergeInto(p,list){
  let added=0,dup=0;const seen=new Map();
  for(const x of list){if(lk(x.date)){if(MSTAT)MSTAT.verr=(MSTAT.verr||0)+1;continue}const k=x.date+'|'+x.amt;const s=(seen.get(k)||0)+1;seen.set(k,s);
    const h=p.tx.filter(t=>t.date===x.date&&t.amt===x.amt&&!voisins(t.rel,x.rel)).length;if(s<=h){dup++;continue}
    const t={id:++seq,...x};classify(t,p.src,true);p.tx.push(t);added++}
  p.tx.sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);
  if(added&&p.statut==='importée')p.statut='en cours';
  if(added&&p.revise){audit('Mois révisé modifié',`${moisLbl(p.mois)} · ${p.src} : ${added} transaction(s) ajoutée(s), révision retirée`);p.revise=null}
  if(MSTAT){MSTAT.added+=added;MSTAT.dup+=dup}
  return {added,dup}}
async function readPeriod(m,src){if(local)return LOCAL.periodes[C.id+'/'+m+'_'+src]||null;const s=await db.collection('clients').doc(C.id).collection('periodes').doc(m+'_'+src).get();return s.exists?s.data():null}
/* Relevés qui chevauchent la fin (ou le début) de l'exercice : les transactions hors de l'exercice en cours sont mises de côté
   et ajoutées automatiquement quand on travaille dans l'exercice où elles tombent (ex. relevé du 8 sept. au 8 oct., fin d'exercice le 30 sept.). */
const exBornes=()=>{const x=curEx();if(x)return[x.deb,x.fin];const r=exRange();return r[0]&&r[1]?r:null};
/* bornes pour verser des relevés : l'exercice affiché, plus les exercices précédents encore ouverts qui le touchent (T2 pas produite) :
   un relevé de novembre versé pendant qu'on travaille dans l'exercice suivant entre tout de suite dans l'exercice précédent ouvert */
const exBornesImp=()=>{const b=exBornes();if(!b)return null;let d=b[0];const L=C?.ex||[];for(;;){const y=L.find(x=>x.fin===addDays(d,-1)&&x.statut!=='ferme'&&!lk(x.fin));if(!y)break;d=y.deb}return[d,b[1]]};
function relAttente(src,mois){const b=exBornesImp();if(!b||!C)return[];const[xd,xf]=b;const dans=x=>x.date>=xd&&x.date<=xf;
  const pris=(C.attente||[]).filter(x=>(!src||x.src===src)&&(!mois||x.date.slice(0,7)===mois)&&dans(x)&&!lk(x.date));
  const st=(C.attenteSt||[]).filter(x=>x.du>=xd&&x.au<=xf);
  if(pris.length)C.attente=C.attente.filter(x=>!pris.includes(x));
  if(st.length){C.attenteSt=C.attenteSt.filter(x=>!st.includes(x));st.forEach(addStmt)}
  if(pris.length||st.length)saveClient();return pris.map(({date,desc,amt,rel})=>({date,desc,amt,...(rel?{rel}:{})}))}
/* certains PDF (Desjardins) livrent les lettres accentuées en minuscules dans un libellé en majuscules : « DéPÔT », « CRéDIT » */
const majAcc=d=>String(d||'').replace(/[A-Za-zÀ-ÿ]+/g,w=>/[A-Z].*[A-Z]/.test(w)&&!/[a-z]/.test(w)&&/[à-ÿ]/.test(w)?w.toUpperCase():w);
async function importAny(list){list.forEach(x=>{if(x&&x.desc)x.desc=majAcc(x.desc)});const b=exBornesImp();let hors=[];if(MSTAT)MSTAT.lu+=list.length;
  if(b){const[xd,xf]=b;hors=list.filter(x=>x.date<xd||x.date>xf);
    if(hors.length){list=list.filter(x=>x.date>=xd&&x.date<=xf);
      /* déjà dans les livres de l'autre exercice (ex. relevé reversé l'année suivante) : doublons, pas « mis de côté » */
      const parM=new Map();hors.forEach(x=>{const m=x.date.slice(0,7);parM.set(m,[...(parM.get(m)||[]),x])});const neufs=[];
      for(const[m,L]of parM){let tx=[];try{const d=await readPeriod(m,P.src);tx=d?.tx||[]}catch(e){}const seen=new Map();
        L.forEach(x=>{const k=x.date+'|'+x.amt,n=(seen.get(k)||0)+1;seen.set(k,n);const h=tx.filter(t=>t.date===x.date&&t.amt===x.amt&&!voisins(t.rel,x.rel)).length;if(n<=h){if(MSTAT)MSTAT.dup++}else neufs.push(x)})}
      hors=neufs}
    if(hors.length){const k=x=>x.src+'|'+x.date+'|'+x.amt;const have=new Map();(C.attente||[]).forEach(x=>have.set(k(x),(have.get(k(x))||0)+1));const seen=new Map();
      const avant=(C.attente||[]).length;
      C.attente=[...(C.attente||[]),...hors.map(x=>({date:x.date,desc:x.desc,amt:x.amt,src:P.src,...(x.rel?{rel:x.rel}:{})})).filter(x=>{const n=(seen.get(k(x))||0)+1;seen.set(k(x),n);return n>(have.get(k(x))||0)})];const nv=C.attente.length-avant;if(MSTAT){MSTAT.cote+=nv;MSTAT.dup+=hors.length-nv};saveClient()}}
  /* le relevé versé contient déjà ses propres lignes mises de côté la dernière fois : on ne les reprend pas en double */
  {const rels=new Set(list.map(x=>x.rel).filter(Boolean));if(rels.size&&(C.attente||[]).some(x=>x.src===P.src&&rels.has(x.rel))){C.attente=C.attente.filter(x=>!(x.src===P.src&&rels.has(x.rel)));saveClient()}}
  list=list.concat(relAttente(P.src));
  if(list.length)await importAny0(list);else msg('');LED=null;pairPlus();
  if(hors.length){const[xd,xf]=b,ap=hors.filter(x=>x.date>xf).length,av=hors.length-ap;
    msg(`${$('msg').textContent} ${ap?`${ap} transaction(s) après la fin d’exercice (${xf})`:''}${ap&&av?' et ':''}${av?`${av} transaction(s) avant le début de l’exercice (${xd})`:''} mise(s) de côté : elles ne touchent pas cet exercice et seront ajoutées automatiquement quand vous travaillerez dans l’exercice où elles tombent.`.trim())}}
/* Partage un relevé qui chevauche les bornes de l'exercice : la partie dans l'exercice sert à la conciliation, le reste attend son exercice. */
function stmtExercice(st,list){const b=exBornesImp();if(!st||!b)return st;const[xd,xf]=b;if(st.du>=xd&&st.au<=xf)return st;
  const deja=q=>[...(C.stmts||[]),...(C.attenteSt||[])].some(x=>x.src===q.src&&x.du===q.du&&x.au===q.au);
  if(st.au<xd||st.du>xf){if(!deja(st))C.attenteSt=[...(C.attenteSt||[]),st];return null}
  const sum=f=>list.filter(f).reduce((a,x)=>a+x.amt,0);let{du,au,sd,sf}=st;const parts=[];
  if(du<xd&&au>=xd){const s0={...st,au:addDays(xd,-1),sf:sd+sum(x=>x.date<xd),nom:st.nom+' (avant l’exercice)'};parts.push(s0);sd=s0.sf;du=xd}
  /* solde à la fin d'exercice : à rebours depuis le solde de fin IMPRIMÉ, moins les opérations d'après la fin d'exercice.
     (En avançant depuis le solde de début, un paiement de carte déjà jumelé au virement de la banque pouvait être oublié : écart = le paiement.) */
  let fin=null;if(au>xf&&du<=xf){const bord=st.sf-sum(x=>x.date>xf);fin={...st,du:addDays(xf,1),sd:bord,nom:st.nom+' (après la fin d’exercice)'};au=xf;sf=bord}
  if(fin)parts.push(fin);C.attenteSt=[...(C.attenteSt||[]),...parts.filter(p=>!deja(p))];
  return{...st,du,au,sd,sf,nom:st.nom+(parts.length?' (partie dans l’exercice)':'')}}
async function importAny0(list){
  if(P.multi){const L=list.map(x=>({...x,_m:x.date.slice(0,7)}));L.forEach(x=>{if(!P.parts.some(p=>p.mois===x._m))P.parts.push({mois:x._m,src:P.src,statut:'en cours',exported:'',exists:false})});
    P.parts.sort((a,b)=>a.mois.localeCompare(b.mois));const{added,dup}=mergeInto(P,L);P.parts.forEach(p=>{if(p.statut==='importée'&&L.some(x=>x._m===p.mois))p.statut='en cours'});
    msg(`${added} transaction(s) ajoutée(s)${dup?`, ${dup} doublon(s) ignoré(s)`:''}.`);autoMatch();AIITEMS=[];render();savePer();
    if(sampleFn&&P.tx.some(t=>t.st==='transit'&&t.unk))try{await askAI(true)}catch(e){console.warn(e)}return}
  const by=new Map();list.forEach(x=>{const m=x.date.slice(0,7);by.set(m,[...(by.get(m)||[]),x])});
  const months=[...by.keys()].sort();
  if(months.length===1&&months[0]===P.mois)return addTx(list);
  savePerNow();msg(`Répartition en ${months.length} mois…`);
  const src=P.src,cur=P,ps=[];let added=0,dup=0;
  for(const m of months){let p=cur.mois===m?cur:null;
    if(!p){p={mois:m,src,tx:[],statut:'en cours'};try{const d=await readPeriod(m,src);if(d){p.statut=d.statut;p.exported=d.exported;p.tx=(d.tx||[]).map(t=>({...t,id:++seq}));p.tx.forEach(classify)}}catch(e){}}
    const r=mergeInto(p,by.get(m));added+=r.added;dup+=r.dup;ps.push(p)}
  let n=0,iaPanne=false;if(sampleFn&&ps.some(p=>p.tx.some(t=>t.st==='transit'&&t.unk))){msg(`${added} transactions réparties sur ${months.length} mois. L'IA classe les fournisseurs inconnus…`);try{n=await aiSuggest(ps.flatMap(p=>p.tx))}catch(e){console.warn(e);iaPanne=true}}
  ps.forEach(p=>savePerFlush(p));
  const last=months[months.length-1];if((C.last||'')<last){C.last=last;saveClient()}
  await pWriting;
  $('pMois').value=months[0];await openPeriod();
  msg(`${added} transaction(s) ${months.length>1?`réparties sur ${months.length} mois (${moisLbl(months[0])} à ${moisLbl(last)})`:`ajoutée(s) en ${moisLbl(months[0])}`}${dup?`, ${dup} doublon(s) ignoré(s)`:''}.${n?` L'IA a proposé un compte pour ${n} transaction(s).`:''}${iaPanne?' L’IA n’a pas pu proposer de comptes pour l’instant : classez-les, ou relancez « Classer les inconnus avec l’IA » plus tard.':''}`);
}
async function addTx(list){
  const {added,dup}=mergeInto(P,list);
  msg(`${added} transaction(s) ajoutée(s)${dup?`, ${dup} doublon(s) ignoré(s)`:''}.`);
  autoMatch();AIITEMS=[];render();savePer();
  if(sampleFn&&P.tx.some(t=>t.st==='transit'&&t.unk))try{await askAI(true)}catch(e){console.warn(e)}
  const n=checks().filter(c=>c.lvl!=='ok').length;if(n)msg($('msg').textContent+` ${n} point(s) à vérifier plus bas.`);
}

/* Rapport d'activité PayPal (CSV : Date, Description, Currency, Gross, Fee, Net, Balance…) : les lignes de la devise du compte,
   chaque vente au brut et ses frais à part; le solde du rapport sert à la conciliation. */
function paypalTx(rows,name){const h=(rows[0]||[]).map(x=>norm(x));const ix=k=>h.indexOf(k);
  const I={d:ix('DATE'),ds:ix('DESCRIPTION')>=0?ix('DESCRIPTION'):ix('TYPE'),cur:ix('CURRENCY'),g:ix('GROSS'),f:ix('FEE'),n:ix('NET'),b:ix('BALANCE'),nm:ix('NAME')};
  if([I.d,I.ds,I.cur,I.g,I.f,I.n].some(i=>i<0))return null;
  const body=rows.slice(1).filter(r=>r[I.d]&&r[I.cur]),cur=r=>String(r[I.cur]).trim().toUpperCase();
  let order='DMY';for(const r of body){const m=String(r[I.d]).match(/^(\d{1,2})[/.-](\d{1,2})[/.-]/);if(m){if(+m[2]>12){order='MDY';break}if(+m[1]>12)break}}
  const iso=x=>toISO(String(x).trim(),order);let dev=devOf(P.src);const curs=[...new Set(body.map(cur))];
  if(!body.some(r=>cur(r)===dev)&&dev==='CAD'&&curs.includes('USD')){C.dev={...(C.dev||{}),[P.src]:'USD'};audit('Devise du compte',`${P.src} : USD (rapport PayPal)`);saveClient();LED=null;dev='USD'}
  const L=body.filter(r=>cur(r)===dev),autres=body.filter(r=>cur(r)!==dev);const out=[];let first=null,last=null;
  L.forEach(r=>{const date=iso(r[I.d]);if(!date)return;const g=toCents(r[I.g])||0,f=toCents(r[I.f])||0,b=I.b>=0?toCents(r[I.b]):null,nm=I.nm>=0?String(r[I.nm]||'').trim():'';let ds=String(r[I.ds]).trim();
    if(/CURRENCY CONVERSION/.test(norm(ds))){const e=autres.find(x=>iso(x[I.d])===date&&/PAYMENT/.test(norm(x[I.ds])));if(e)ds=`Paiement en ${cur(e)} à ${String(e[I.nm]||'').trim()||'un fournisseur'} (conversion PayPal)`}
    const desc=`${ds}${nm?' — '+nm:''}`.slice(0,120);if(g)out.push({date,desc,amt:g});if(f)out.push({date,desc:`Frais PayPal — ${desc}`.slice(0,120),amt:f});
    if(b!=null){const net=toCents(r[I.n])??g+f;if(!first)first={date,sd:b-net};last={date,sf:b}}});
  const fm=String(name).match(/(20\d{6})\d{6}-(20\d{6})\d{6}/),d8=x=>`${x.slice(0,4)}-${x.slice(4,6)}-${x.slice(6,8)}`;
  out._st=first&&last?{src:P.src,du:fm?d8(fm[1]):first.date,au:fm?d8(fm[2]):last.date,sd:first.sd,sf:last.sf,nom:name,via:'Rapport PayPal'}:null;out._dev=dev;out._autres=curs.filter(c=>c!==dev);return out}
/* fichier glissé directement d'un ZIP ouvert dans l'explorateur : il n'existe plus au moment de le lire */
const lectureErr=e=>e?.name==='NotFoundError'||/could not be found|introuvable/i.test(e?.message||'')?'le fichier n’est plus accessible. S’il a été glissé directement depuis un ZIP ouvert, déposez plutôt le ZIP lui-même, ou extrayez-le d’abord':(e?.message||String(e));
async function handle(files){
  /* un ZIP de relevés est déplié ici aussi, comme dans la boîte de dépôt */
  if(files.some(f=>/\.zip$/i.test(f.name))){try{files=await boiteDeplier(files)}catch(e){msg(`ZIP illisible : ${lectureErr(e)}.`,true);return}
    files=files.filter(f=>/\.(pdf|csv|txt|xlsx?|ofx|qfx)$/i.test(f.name));if(!files.length){msg('Le ZIP ne contient aucun relevé (PDF, CSV ou Excel).',true);return}}
  if(!P||(!P.multi&&P.src!==$('pSrc').value)){if(!$('pSrc').value){msg('Choisissez d’abord le compte du relevé (banque ou carte).',true);return}if(!$('pMois').value)$('pMois').value=new Date().toISOString().slice(0,7);await openPeriod();if(!P){msg('Impossible d’ouvrir la période.',true);return}}
  const pdfs=files.filter(f=>/\.pdf$/i.test(f.name)).sort((a,b)=>a._au&&b._au?a._au.localeCompare(b._au)||a.name.localeCompare(b.name):a.name.localeCompare(b.name));const lignes=[];let err=false;
  for(const f of pdfs){REPORT=[];MSTAT={lu:0,added:0,dup:0,cote:0};
    /* garde-fou : un relevé AMEX dans un compte Visa (ou l'inverse) n'est pas versé */
    {let t1='';try{t1=norm(((await pdfPages(f))[0]||'').slice(0,3000))}catch(e){}const nf=norm(f.name),an=norm(accName(P.src)),res=x=>/AMERICAN EXPRESS|\bAMEX\b/.test(x)?'AMEX':/\bVISA\b/.test(x)?'VISA':/MASTERCARD|MASTER CARD/.test(x)?'MASTERCARD':'';
      const yr=x=>/^(19|20)\d\d$/.test(x);const tok=x=>(x.match(/\b\d{4}\b/g)||[]).filter(n=>!yr(n));const na=tok(an);let nfx=tok(nf.replace(/\d{4}-\d{2}-\d{2}/g,''));if(!nfx.length){const m=t1.match(/[*X#]{4} ?(\d{4})\b/);if(m)nfx=[m[1]]}
      if(na.length&&nfx.length&&!nfx.some(n=>na.includes(n))){err=true;lignes.push(`${f.name} : pas versé — ce relevé est celui de la carte ${nfx.join('/')}, mais le compte choisi est ${P.src} ${accName(P.src)}. Choisissez le compte de la carte ${nfx.join('/')}.`);MSTAT=null;continue}
      const rf=res(nf)||(/AMERICAN EXPRESS/.test(t1)?'AMEX':''),ra=res(an);if(rf&&ra&&rf!==ra){err=true;lignes.push(`${f.name} : pas versé — c’est un relevé ${rf}, mais le compte choisi est ${P.src} ${accName(P.src)}. Choisissez le compte de la carte ${rf}.`);MSTAT=null;continue}}
    try{await readStatementPdf(f);const r=REPORT[0];const m=MSTAT;
      if(r)audit('Relevé versé',`${f.name}${r.du?` (${r.du} au ${r.au})`:''} : ${MSTAT.added} ajoutée(s), ${MSTAT.dup} doublon(s), ${MSTAT.cote} mise(s) de côté`);
      if(r)lignes.push(`${f.name}${r.du?` (du ${r.du} au ${r.au})`:''} : ${r.n} lues${r.ok?' ✓ soldes concordants':' ⚠ soldes non vérifiés'} · ${m.added} ajoutée(s) · ${m.dup} doublon(s) ignoré(s)${m.cote?` · ${m.cote} mise(s) de côté (hors exercice)`:''}${m.verr?` · ${m.verr} refusée(s) : dates protégées`:''}`)}
    catch(e){console.error(e);err=true;if(e?.code==='credits'||/Crédits de l’IA épuisés/.test(e?.message||'')){const rest=pdfs.slice(pdfs.indexOf(f));lignes.push(`${e.message} Relevé(s) non lu(s) : ${rest.map(x=>x.name).join(', ')}.`);MSTAT=null;break}lignes.push(`${f.name} : lecture impossible (${lectureErr(e)}). Réessayez, ou exportez le relevé en CSV.`)}
    MSTAT=null}
  if(pdfs.length>1||lignes.length&&pdfs.length){$('msg').style.whiteSpace='pre-line';msg((pdfs.length>1?'Relevés versés :\n':'')+lignes.join('\n')+(pdfs.length===1&&!err?'\n'+$('msg').textContent:''),err)}
  queue=[];
  for(const f of files.filter(f=>!/\.pdf$/i.test(f.name))){
    try{const rows=await rowsOf(f);if(rows.length<2){msg(f.name+' : fichier vide ou illisible.',true);continue}
      const pp=paypalTx(rows,f.name);if(pp){MSTAT={lu:0,added:0,dup:0,cote:0};if(pp.length)await importAny(pp);const m=MSTAT;MSTAT=null;
        if(pp._st){const sx=stmtExercice(pp._st,pp);if(sx)addStmt(sx);saveClient()}audit('Rapport PayPal versé',`${f.name} : ${m.added} ajoutée(s)`);
        msg(`${f.name} (rapport PayPal, en ${pp._dev}) : ${pp.length} ligne(s) — ventes au brut et frais PayPal séparés · ${m.added} ajoutée(s) · ${m.dup} doublon(s) ignoré(s)${m.cote?` · ${m.cote} mise(s) de côté (hors exercice)`:''}.${pp._st?' Soldes repris pour la conciliation.':''}${pp._autres.length?` Les lignes en ${pp._autres.join(', ')} servent seulement à décrire les conversions (chaque devise a son propre solde chez PayPal).`:''}`);continue}
      /* export CSV de la banque (RBC : « Type de compte, Numéro du compte, Date de l'opération… ») : versé directement, comme dans la boîte de dépôt */
      {const h=(rows[0]||[]).map(norm);if(h.includes('TYPE DE COMPTE')&&h.some(x=>/NUMERO DU COMPTE|ACCOUNT NUMBER/.test(x))){const g=guess(rows);let list=autoMap(g);
        /* les relevés PDF déjà versés font foi : l'export (dates d'opération, pas d'inscription) ferait double sur leurs périodes */
        const RS=(C.stmts||[]).filter(x=>x.src===P.src),couv=d=>RS.some(x=>d>=addDays(x.du,-5)&&d<=addDays(x.au,5)),nAv=list.length;list=list.filter(x=>!couv(x.date));const ecart=nAv-list.length;
        if(!list.length){msg(`${f.name} : ses ${nAv} lignes tombent dans des périodes déjà couvertes par les relevés PDF du compte ${P.src} : rien de versé (l’export ferait double).`);continue}
        if(list.length){if(/^2/.test(P.src)){const pay=list.filter(x=>/PAYMENT|PAIEMENT|MERCI/.test(norm(x.desc)));if(pay.length&&pay.filter(x=>x.amt<0).length>pay.length/2)list=list.map(x=>({...x,amt:-x.amt}))}
          MSTAT={lu:0,added:0,dup:0,cote:0};await importAny(list);const m=MSTAT;MSTAT=null;audit('Export bancaire versé',`${f.name} : ${m.added} ajoutée(s), ${m.dup} doublon(s)`);
          msg(`${f.name} (export ${/^2/.test(P.src)?'de carte':'bancaire'}) : ${list.length} lues · ${m.added} ajoutée(s) · ${m.dup} doublon(s) ignoré(s)${m.cote?` · ${m.cote} mise(s) de côté (hors exercice)`:''}. ${ecart?` ${ecart} ligne(s) déjà couvertes par les relevés PDF : écartées.`:''} Sans soldes : la conciliation demande les relevés PDF.`);continue}}}
      queue.push({name:f.name,g:guess(rows)})}
    catch(e){msg(`Lecture impossible de ${f.name} : ${lectureErr(e)}.`,true)}}
  if(queue.length)showMap(queue[0].g,queue.length>1?`${queue[0].name} et ${queue.length-1} autre(s) fichier(s), mêmes colonnes`:queue[0].name);
}
let queue=[];
/* Lecture directe d'un relevé PDF en tableau (colonnes débits / crédits / solde), sans IA.
   Le résultat n'est retenu que si solde d'ouverture + transactions = solde de clôture, au cent près. */
const moisN=w=>{w=norm(w);return MOIS[w.slice(0,4)]||MOIS[w.slice(0,3)]||0};
async function pdfTable(f){const doc=PDFDOC.get(f);if(!doc)return null;
  const AMT=/^\(?-?\$?\s?\d{1,3}(?:[  ,.]\d{3})*[.,]\d{2}\s?\$?\)?(?:\s?CR)?$/i;
  const cents=t=>{const neg=/^\(|-|CR$/i.test(t.trim());const d=t.replace(/[^\d.,]/g,'');const m=d.match(/^(.*)[.,](\d{2})$/);if(!m)return null;return(neg?-1:1)*(+(m[1].replace(/[.,]/g,'')+m[2]))};
  const pages=[];for(let p=1;p<=doc.numPages;p++){const tc=await(await doc.getPage(p)).getTextContent();const rows=new Map();
    tc.items.filter(it=>it.str.trim()).forEach(it=>{const y=Math.round(it.transform[5]/3);(rows.get(y)||rows.set(y,[]).get(y)).push({s:it.str.trim(),x:it.transform[4],r:it.transform[4]+it.width})});
    pages.push([...rows].sort((a,b)=>b[0]-a[0]).map(([,it])=>it.sort((a,b)=>a.x-b.x)))}
  const all=pages.flat().map(r=>r.map(i=>i.s).join(' ')).join('\n');
  const pm=norm(all).match(/(?:DU|FROM)\s+(\d{1,2})\s+([A-Z]+)\.?,?\s+(\d{4})\s+(?:AU|TO)\s+(\d{1,2})\s+([A-Z]+)\.?,?\s+(\d{4})/);if(!pm)return null;
  const iso=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const du=iso(pm[3],moisN(pm[2]),pm[1]),au=iso(pm[6],moisN(pm[5]),pm[4]);if(!moisN(pm[2])||!moisN(pm[5]))return null;
  const solde=re=>{for(const r of pages.flat()){const t=norm(r.map(i=>i.s).join(' '));if(re.test(t)){const a=r.filter(i=>AMT.test(i.s));if(a.length)return cents(a[a.length-1].s)}}return null};
  const sd=solde(/SOLDE D.?OUVERTURE|SOLDE PRECEDENT|SOLDE ANTERIEUR|OPENING BALANCE|PREVIOUS BALANCE/),sf=solde(/SOLDE DE CLOTURE|SOLDE DE FERMETURE|NOUVEAU SOLDE|SOLDE FINAL|CLOSING BALANCE|NEW BALANCE/);
  if(sd==null||sf==null)return null;
  const out=[];let cols=null,date=null,pend='';
  const annee=(m,d)=>{for(const y of[+du.slice(0,4),+au.slice(0,4)]){const x=iso(y,m,d);const t=Date.parse(x),a=Date.parse(du)-864e6,b=Date.parse(au)+864e6;if(t>=a&&t<=b)return x}return null};
  for(const rows of pages){cols=null;
    for(const r of rows){const t=norm(r.map(i=>i.s).join(' '));
      if(!cols){const h=k=>r.find(i=>k.test(norm(i.s)));const de=h(/DEBIT|RETRAIT|WITHDRAW/),cr=h(/CREDIT|DEPOT|DEPOSIT/),so=h(/^SOLDE|BALANCE/);
        if(de&&cr&&de!==cr){cols={de:de.r,cr:cr.r,so:so?.r};pend=''}continue}
      if(/SOLDE D.?OUVERTURE|OPENING BALANCE|SOLDE PRECEDENT/.test(t))continue;
      if(/SOLDE DE CLOTURE|CLOSING BALANCE|SOLDE DE FERMETURE|NOUVEAU SOLDE/.test(t)){cols=null;continue}
      const dm=t.match(/^(\d{1,2})\s+([A-Z]{3,9})\.?(?=\s|$)/);let skip=0;
      if(dm&&moisN(dm[2])){const x=annee(moisN(dm[2]),+dm[1]);if(!x)return null;date=x;skip=dm[0].length}
      const amts=r.filter(i=>AMT.test(i.s)&&i.x>(cols.de-200));
      let desc=r.filter(i=>!amts.includes(i)).map(i=>i.s).join(' ');if(skip){desc=desc.replace(/^\s*\d{1,2}\s+\S+\.?\s*/,'').replace(new RegExp('^'+dm[1]+'\\s+\\S+\\.?\\s*'),'')}
      desc=desc.trim();
      const tx=amts.filter(i=>{const d=[['de',Math.abs(i.r-cols.de)],['cr',Math.abs(i.r-cols.cr)],['so',cols.so?Math.abs(i.r-cols.so):1e9]].sort((a,b)=>a[1]-b[1])[0];i.k=d[0];return d[0]!=='so'&&d[1]<60});
      if(!tx.length){if(desc&&date&&!amts.length)pend=(pend+' '+desc).trim().slice(0,200);continue}
      if(!date||tx.length>1)return null;
      const c=Math.abs(cents(tx[0].s));out.push({date,desc:((pend?pend+' ':'')+desc).replace(/\s+/g,' ').trim().slice(0,120)||'Transaction',amt:tx[0].k==='de'?-c:c});pend=''}}
  if(!out.length)return null;
  const tot=out.reduce((a,x)=>a+x.amt,0);if(tot!==sf-sd)return null;
  out._st={src:P?.src||'',du,au,sd,sf,nom:f.name,via:'lecture directe'};out._direct=true;return out}
/* Relevé Desjardins (caisse) : un folio, plusieurs comptes dans le même relevé (EOP opérations, ET épargne, CS part de qualification, marge…).
   Chaque compte est lu séparément, sans IA; retenu seulement si solde reporté + opérations = solde final, au cent près. */
async function pdfDesjardins(f){const doc=PDFDOC.get(f);if(!doc)return null;
  const AMT=/^-?\d{1,3}(?:[  ]\d{3})*[.,]\d{1,2}-?$/,cents=t=>{const neg=/-/.test(t);const m=t.replace(/[^\d.,]/g,'').match(/^(.*)[.,](\d{1,2})$/);return m?(neg?-1:1)*(+(m[1].replace(/[.,]/g,'')+m[2].padEnd(2,'0'))):null};
  const rows=[];for(let p=1;p<=doc.numPages;p++){const tc=await(await doc.getPage(p)).getTextContent();const M=new Map();
    tc.items.filter(i=>i.str.trim()).forEach(i=>{const y=Math.round(i.transform[5]/3);(M.get(y)||M.set(y,[]).get(y)).push({s:i.str.trim(),x:i.transform[4],r:i.transform[4]+i.width})});
    [...M].sort((a,b)=>b[0]-a[0]).forEach(([,it])=>rows.push(it.sort((a,b)=>a.x-b.x)))}
  const all=norm(rows.map(r=>r.map(i=>i.s).join(' ')).join('\n'));if(!/DESJARDINS/.test(all))return null;
  const fo=all.match(/FOLIO\s+(\d{4,8})/)||all.match(/\n\s*(\d{5,8})\s+PAGE \d+ DE \d+/);const folio=fo?fo[1]:'';
  const pm=all.match(/DU (\d{1,2})(?:ER)? ([A-Z]+)(?: (\d{4}))? AU (\d{1,2})(?:ER)? ([A-Z]+) (\d{4})/);if(!pm||!moisN(pm[2])||!moisN(pm[5]))return null;
  const iso=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,au=iso(pm[6],moisN(pm[5]),pm[4]);const du=iso(pm[3]||(moisN(pm[2])>moisN(pm[5])?+pm[6]-1:pm[6]),moisN(pm[2]),pm[1]);
  const annee=(m,d)=>{for(const y of[+du.slice(0,4),+au.slice(0,4)]){const x=iso(y,m,d);if(x>=addDays(du,-3)&&x<=addDays(au,3))return x}return null};
  const S=[];let cur=null,cols=null,date=null,pend='';
  for(const r of rows){const t=norm(r.map(i=>i.s).join(' '));
    const h=t.match(/^([A-Z]{2,4}(?: \d{1,2})?)\s+([A-Z][A-Z' ()\-]{5,})$/);
    if(h&&!/^(DATE|SOLDE|PAGE|FOLIO|CAISSE|BUREAU|LAVAL|RELEVE)/.test(h[1])&&!/SOMMAIRE|FRAIS D.UTILISATION/.test(h[2])&&r[0].x<120){const code=h[1].replace(/\s+/g,' '),nom=h[2].replace(/\s*\(SUITE\)\s*$/,'').trim();
      cur=S.find(x=>x.code===code)||(S.push({code,nom,sd:null,sf:null,tx:[]}),S[S.length-1]);date=null;pend='';continue}
    if(/SOMMAIRE DES FRAIS|AVISER VOTRE CAISSE/.test(t)){cur=null;continue}
    if(/^DATE\b.*DESCRIPTION/.test(t)){const g=k=>r.find(i=>k.test(norm(i.s)));const fr=g(/^FRAIS/),re=g(/^RETRAIT/),de=g(/^DEPOT/),so=g(/^SOLDE/);if(re&&de&&so)cols={fr:fr?.r,re:re.r,de:de.r,so:so.r};continue}
    if(!cur||!cols)continue;
    const am=r.filter(i=>AMT.test(i.s)&&i.x>(cols.fr||cols.re)-160);const col=i=>[['fr',cols.fr],['re',cols.re],['de',cols.de],['so',cols.so]].filter(c=>c[1]!=null).map(([k,x])=>[k,Math.abs(i.r-x)]).sort((a,b)=>a[1]-b[1])[0];
    if(/SOLDE REPORTE/.test(t)){const so=am.find(i=>col(i)[0]==='so')||am[am.length-1];if(so&&cur.sd==null){cur.sd=cents(so.s);cur.sf=cur.sd}continue}
    const dm=t.match(/^(\d{1,2}) ([A-Z]{3,4})\b/);let desc=r.filter(i=>!am.includes(i)).map(i=>i.s).join(' ');
    if(dm&&moisN(dm[2])){const x=annee(moisN(dm[2]),+dm[1]);if(x){date=x;desc=desc.replace(/^\s*\d{1,2}\s+\S+\s*/,'')}}
    const mv=am.filter(i=>col(i)[0]!=='so'&&col(i)[1]<70),so=am.find(i=>col(i)[0]==='so'&&col(i)[1]<70);
    if(!mv.length){if(date&&desc.trim()&&!so)pend=(pend+' '+desc.trim()).trim();if(so)cur.sf=cents(so.s);continue}
    if(!date)return null;
    for(const i of mv){const c=Math.abs(cents(i.s)),k=col(i)[0];cur.tx.forEach(x=>delete x._ouvert);const d=((pend?pend+' ':'')+desc.replace(/^[A-Z]{2,4}\s+/,'')).replace(/\s+/g,' ').trim();
      cur.tx.push({date,desc:(k==='fr'?'Frais — ':'')+(d.replace(/^[A-Z]{2,4}\s+(?=\S)/,'')||'Opération').slice(0,120),amt:k==='de'?c:-c,_ouvert:true})}pend='';if(so)cur.sf=cents(so.s)}
  S.forEach(x=>{x.tx.forEach(t=>delete t._ouvert);x.ok=x.sd!=null&&x.tx.reduce((a,t)=>a+t.amt,0)===x.sf-x.sd});
  return{folio,du,au,comptes:S.filter(x=>x.sd!=null)}}
/* Carte affaires Visa Desjardins et marge de crédit affaires Desjardins : relevé « DATE DU RELEVÉ Jour Mois Année », opérations « J M J M no description montant[CR] ».
   Le relevé de la marge contient aussi les pages des cartes rattachées : seules les pages du numéro principal sont lues. Montants au signe du grand livre (achat négatif, paiement positif). */
async function pdfDesjCarte(f){const doc=PDFDOC.get(f);if(!doc)return null;const PG=[];
  for(let p=1;p<=doc.numPages;p++){const tc=await(await doc.getPage(p)).getTextContent();const M=new Map();
    tc.items.filter(i=>i.str.trim()).forEach(i=>{const y=Math.round(i.transform[5]/3);(M.get(y)||M.set(y,[]).get(y)).push({s:i.str.trim(),x:i.transform[4]})});
    PG.push([...M].sort((a,b)=>b[0]-a[0]).map(([,it])=>{it.sort((a,b)=>a.x-b.x);const t=new String(norm(it.map(i=>i.s).join(' ')).replace(/\s+/g,' ').trim());t.it=it.map(i=>i.s);return t}))}
  const t0=PG[0].join('\n');if(!/VISA DESJARDINS|MARGE DE CREDIT|SOLUTIONS LIBRE.AFFAIRES|CARTE AFFAIRES/.test(t0))return null;
  const num=t=>{const m=t.match(/(?:\d{4}|[X#*]{4}) ?(?:\d{2}[*X#]{2}|[X#*]{4}) ?[*X#]{4} ?(\d{4})/);return m?m[1]:''},der=num(t0);if(!der)return null;
  const dr=PG.map(x=>x.join('\n')).join('\n').match(/DATE DU RELEVE\s+JOUR\s+(\d{1,2})\s+MOIS\s+(\d{1,2})\s+ANNEE\s+(\d{4})/);if(!dr)return null;
  const iso=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,au=iso(dr[3],dr[2],dr[1]);
  const pages=PG.filter(x=>{const n=num(x.join('\n'));return n===der||!n});const T=pages.map(x=>x.join('\n')).join('\n');
  const val=s=>{const m=s.replace(/\s/g,'').match(/^(\d+),(\d{2})(CR)?$/);return m?(m[3]?-1:1)*(+(m[1]+m[2])):null};
  const solde=re=>{const m=T.match(re);return m?val(m[1].replace(/\s/g,'')):null};
  let sd=solde(/(?:SOLDE PRECEDENT|MONTANT DU AU DERNIER RELEVE)\s+((?:\d{1,3} )*\d{1,3},\d{2}(?:CR)?)/),sf=solde(/\n(?:NOUVEAU SOLDE|MONTANT DU CE MOIS-CI)\s+((?:\d{1,3} )*\d{1,3},\d{2}(?:CR)?)/)??solde(/NOUVEAU SOLDE\s+((?:\d{1,3} )*\d{1,3},\d{2}(?:CR)?)(?!.*COURANT)/);let sansSolde=sd==null||sf==null;
  const out=[];let skip=false;
  for(const l0 of pages.flat()){const l=l0;if(/INFORMATIONS RELATIVES AUX COMPTES DETAILLES/.test(l)){skip=true;continue}if(skip){if(/^TOTAL\b/.test(l))skip=false;continue}
    const m=String(l).match(/^(\d{2}) (\d{2})(?: \d{2} \d{2})?(?: \d{3})? (.+?) ((?:\d{1,3} )*\d{1,3},\d{2})(CR)?$/);if(!m||!+m[2]||+m[2]>12||/^TOTAL\b/.test(m[3]))continue;m.splice(3,0,'','','');
    const mo=+m[2],y=mo>+dr[2]?+dr[3]-1:+dr[3];const c=val(m[7].replace(/\s/g,'')+(m[8]||''));
    let it=(l.it||[]).slice();{let k=0;while(k<it.length&&k<4&&/^\d{2}$/.test(it[k].trim()))k++;if(k<it.length&&/^\d{3}$/.test(it[k].trim()))k++;it=it.slice(k)}if(it.length&&/^[\d ]*,\d{2}(CR)?$/.test(it[it.length-1].replace(/\s/g,''))){it.pop();while(it.length&&/^\d{1,3}$/.test(it[it.length-1].trim()))it.pop()}
    if(it.length>=3&&/^(QC|ON|BC|AB|NB|NS|MB|SK|PE|NL|YT|NT|NU)$/.test(it[it.length-1].trim()))it=it.slice(0,-2);else if(it.length>=2&&/(QC|ON|BC|AB)$/.test(it[it.length-1].trim())&&it[it.length-1].trim().length>2)it=it.slice(0,-1);
    const desc=(it.join(' ').trim()||m[6]).replace(/\s{2,}/g,' ').trim();
    out.push({date:iso(y,mo,+m[1]),desc:desc.slice(0,120),amt:-c})}
  if(!out.length&&sansSolde)return null;
  const tot=out.reduce((a,x)=>a+x.amt,0);
  if(sd==null&&sf!=null){const t=T.match(/\nTOTAL\s+((?:\d{1,3} )*\d{1,3},\d{2})/);if(!t||val(t[1].replace(/\s/g,''))===-tot){sd=sf+tot;sansSolde=false}}
  if(sansSolde){const t=T.match(/\nTOTAL\s+((?:\d{1,3} )*\d{1,3},\d{2})/);if(!t||val(t[1].replace(/\s/g,''))!==-tot)return null}else if(tot!==-(sf-sd))return null;
  const dates=out.map(x=>x.date).sort(),du=dates[0]&&dates[0]<au?dates[0]:addDays(au,-30);
  if(sansSolde)out._sansSolde={du,au,tot};else out._st={src:P?.src||'',du,au,sd:-sd,sf:-sf,nom:f.name,via:'lecture directe'};out._direct=true;out._cartes=[...new Set([...T.matchAll(/CARTE\s*(?:DE\s*:?[^\n]*?)?:?\s*(?:\d{4}|[X#*]{4}) ?(?:\d{2}[*X#]{2}|[X#*]{4}) ?[*X#]{4} ?(\d{4})/g)].map(x=>x[1]))].filter(x=>x!==der);out._der=der;out._marge=/MARGE DE CREDIT/.test(t0);return out}
async function readStatementPdf(f){
  const out=await pdfTx(f,msg);
  if(!out.length&&!out._st){msg('Aucune transaction trouvée dans ce PDF. Essayez le CSV.',true);return}
  if(out._sansSolde&&P?.src){const S=(C.stmts||[]).filter(x=>x.src===P.src&&x.au<=out._sansSolde.au).sort((a,b)=>b.au.localeCompare(a.au))[0];
    if(S){const du=addDays(S.au,1);out._st={src:P.src,du,au:out._sansSolde.au,sd:S.sf,sf:S.sf+out._sansSolde.tot,nom:f.name,via:'lecture directe',info:`Relevé de courtoisie sans solde : solde de départ repris du relevé du ${S.au}.`}}}
  /* relevé qui commence à sa première opération : il commence en fait le lendemain du relevé précédent du même compte, si les soldes s'enchaînent */
  if(out._st&&P?.src&&!out._st.info){const o=out._st,S=(C.stmts||[]).filter(x=>x.src===P.src&&x.au<o.du&&x.au>=addDays(o.du,-40)&&x.sf===o.sd).sort((a,b)=>b.au.localeCompare(a.au))[0];if(S&&addDays(S.au,1)<o.du)o.du=addDays(S.au,1)}
  if(out._st)out.forEach(x=>x.rel=out._st.du+'_'+out._st.au);
  let usdNote='';try{const doc=PDFDOC.get(f);if(doc&&devOf(P.src)!=='USD'){const tc=await(await doc.getPage(1)).getTextContent();const t1=norm(tc.items.map(i=>i.str).join(' '));
    if(/FONDS EN USD|EN DOLLARS US|DOLLARS AMERICAINS|\bUS DOLLARS?\b|\(USD\)|DEVISE : USD/.test(t1)){C.dev={...(C.dev||{}),[P.src]:'USD'};audit('Devise du compte',`${P.src} : USD (relevé en dollars US)`);saveClient();LED=null;usdNote=` Relevé en dollars US : le compte ${P.src} est maintenant en US$ (converti en $ CA au grand livre).`}}}catch(e){}
  const tot=out.reduce((a,x)=>a+x.amt,0),ok=out._st&&tot===out._st.sf-out._st.sd;
  if(out.length)await importAny(out);else msg(`${f.name} : aucune opération ce mois-ci.`);msg($('msg').textContent+(out._direct?' Relevé lu directement, soldes concordants au cent près.':ok?' Lu par l’IA : le total concorde avec les soldes du relevé.':out._st?` Lu par l’IA : ATTENTION, écart de ${fmt(out._st.sf-out._st.sd-tot)} avec les soldes du relevé — une transaction manque ou est mal lue.`:' Lu par l’IA dans le PDF : comparez le total avec le relevé.')+(out._err?.length?` Attention, pages non lues : ${out._err.join(' · ')}.`:'')+(out._notes?.length?` ${out._notes.join(' · ')}.`:''));
  if(out._st)REPORT.push({nom:f.name,du:out._st.du,au:out._st.au,n:out.length,ok:out._direct||ok,via:out._direct?'lecture directe':'IA'});else REPORT.push({nom:f.name,n:out.length,ok:false,via:'IA'});
  if(out._st){const o=out._st,b=exBornesImp(),dehors=b&&(o.au<b[0]||o.du>b[1]);if(!(dehors&&(C.stmts||[]).some(x=>x.src===o.src&&x.du===o.du&&x.au===o.au)))C.stmts=(C.stmts||[]).filter(x=>!(x.src===o.src&&x.du===o.du&&x.au===o.au));{const sx=stmtExercice(o,out);if(sx)addStmt(sx)}saveClient();msg($('msg').textContent+' Soldes du relevé repris pour la conciliation.')}
  if(usdNote)msg($('msg').textContent+usdNote);
}
/* Relevé de carte de crédit (mise en page RBC et semblables : « DATE DE L'OPÉRATION / DATE D'INSCRIPTION », montants entre parenthèses = crédits),
   lu directement sans IA; retenu seulement si solde précédent + opérations = nouveau solde, au cent près. Montants au signe du grand livre :
   achat négatif, paiement positif; soldes dus en négatif. */
async function pdfCarte(f){const doc=PDFDOC.get(f);if(!doc)return null;const lignes=[];
  for(let p=1;p<=doc.numPages;p++){const tc=await(await doc.getPage(p)).getTextContent();const it=tc.items.filter(i=>i.str.trim());
    const W=(await doc.getPage(p)).view[2]||612;const cut=Math.min(...it.filter(i=>i.transform[4]>W*0.35&&/RENSEIGNEMENTS IMPORTANTS|PAIEMENTS ET TAUX|CALCUL DE VOTRE SOLDE|COMMUNIQUEZ AVEC NOUS/.test(norm(i.str))).map(i=>i.transform[4]),1e9);
    /* les lettres accentuées arrivent parfois en morceaux collés : on ne met une espace que s'il y a un vrai blanc */
    const join=L=>L.reduce((t,i,k)=>{const pr=L[k-1];return t+(pr&&i.transform[4]-(pr.transform[4]+pr.width)>1.2?' ':'')+i.str.trim()},'');
    const rows=new Map();it.forEach(i=>{const y=Math.round(i.transform[5]/3);(rows.get(y)||rows.set(y,[]).get(y)).push(i)});
    [...rows].sort((a,b)=>b[0]-a[0]).forEach(([,r])=>{r.sort((a,b)=>a.transform[4]-b.transform[4]);lignes.push({g:join(r.filter(i=>i.transform[4]<cut-4)),t:join(r)})})}
  const T=norm(lignes.map(l=>l.t).join('\n'));const pm=T.match(/(?:REVELE|RELEVE|PERIODE)?\s*DU\s+(\d{1,2})\s+([A-Z]{3,4})\.?\s*(\d{4})?\s+AU\s+(\d{1,2})\s+([A-Z]{3,4})\.?\s+(\d{4})/);if(!pm)return null;
  const mE=moisN(pm[5]),yE=+pm[6],mD=moisN(pm[2]);if(!mE||!mD)return null;const yD=pm[3]?+pm[3]:(mD>mE?yE-1:yE);
  const iso=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const mt=x=>{const neg=/\(/.test(x)||/-/.test(x);const d=x.replace(/[^\d,.]/g,'');const m=d.match(/^(.*)[,.](\d{2})$/);return m?(neg?-1:1)*+(m[1].replace(/[.,]/g,'')+m[2]):null};
  const solde=re=>{for(const l of lignes){const n=norm(l.t),m=n.match(re);if(m){const a=n.slice(m.index+m[0].length).match(/^[^\d(]{0,30}(\(?-?\d{1,3}(?:[  ]\d{3})*[,.]\d{2}\s?\$?\)?)/);if(a)return mt(a[1])}}return null};
  const sd=solde(/SOLDE DE COMPTE PRECEDENT|SOLDE (DU RELEVE )?PRECEDENT|PREVIOUS (ACCOUNT |STATEMENT )?BALANCE/),sf=solde(/SOLDE DE COMPTE TOTAL|NOUVEAU SOLDE|NEW BALANCE/)??solde(/SOLDE COURANT/);if(sd==null||sf==null)return null;
  const out=[];const RX=/^(\d{2}) ([A-Z]{3,4})\.? (\d{2}) ([A-Z]{3,4})\.? (.+?) (\(?-?[\d  ]{1,12}[,.]\d{2} ?\$?\)?)$/;
  for(const l of lignes){const n=norm(l.g);const m=n.match(RX);if(!m)continue;/* date d'inscription : c'est elle qui place l'opération dans la période du relevé */const mo=moisN(m[4]);if(!mo)continue;const y=mo>mE&&mD>mE?yD:mo>mE?yE-1:yE;const v=mt(m[6]);if(v==null)continue;
    out.push({date:iso(y,mo,+m[3]),desc:m[5].replace(/\s+/g,' ').slice(0,120),amt:-v})}
  if(!out.length)return null;const tot=out.reduce((a,x)=>a+x.amt,0);if(-sd+tot!==-sf)return null;
  out._st={du:iso(yD,mD,+pm[1]),au:iso(yE,mE,+pm[4]),sd:-sd,sf:-sf,nom:f.name,via:'lecture directe',src:P.src};out._direct=true;return out}
async function pdfTx(f,say){
  say('Lecture du PDF…');const pages=await pdfPages(f);const out=[];const errs=[];
  try{const D=await pdfDesjardins(f);if(D&&D.comptes.length){const c=D.comptes.find(x=>x.code===f._desj)||(!f._desj&&(D.comptes.find(x=>x.tx.length&&/^EO|^EOP/.test(x.code))||D.comptes.find(x=>x.tx.length)));
      if(c&&c.ok){const out=c.tx.map(t=>({...t}));out._st={src:P?.src||'',du:D.du,au:D.au,sd:c.sd,sf:c.sf,nom:`${f.name} · ${c.code}`,via:'lecture directe'};out._direct=true;return out}}}catch(e){console.warn('lecture Desjardins',e)}
  try{const d=await pdfDesjCarte(f);if(d)return d}catch(e){console.warn('lecture Desjardins carte',e)}
  try{const d=await pdfTable(f);if(d)return d}catch(e){console.warn('lecture directe',e)}
  try{const d=await pdfCarte(f);if(d)return d}catch(e){console.warn('lecture directe (carte)',e)}
  /* relevé sans aucune opération (« Aucune activité pour la période ») : on garde seulement ses soldes, sans IA */
  {const t=norm(pages.join(' ')),MO={JANVIER:1,FEVRIER:2,MARS:3,AVRIL:4,MAI:5,JUIN:6,JUILLET:7,AOUT:8,SEPTEMBRE:9,OCTOBRE:10,NOVEMBRE:11,DECEMBRE:12},dt=(j,m,a)=>`${a}-${String(MO[m]).padStart(2,'0')}-${String(j).padStart(2,'0')}`;
    if(/AUCUNE (ACTIVITE|OPERATION|TRANSACTION)/.test(t)){const p=t.match(/DU (\d{1,2}) (JANVIER|FEVRIER|MARS|AVRIL|MAI|JUIN|JUILLET|AOUT|SEPTEMBRE|OCTOBRE|NOVEMBRE|DECEMBRE) (20\d\d) AU (\d{1,2}) (JANVIER|FEVRIER|MARS|AVRIL|MAI|JUIN|JUILLET|AOUT|SEPTEMBRE|OCTOBRE|NOVEMBRE|DECEMBRE) (20\d\d)/),
        so=t.match(/SOLDE D.OUVERTURE(?: (?:LE |AU )?\d{1,2} [A-Z]+ 20\d\d)?[^0-9-]*(-?\d[\d ]*,\d\d)/),sc=t.match(/SOLDE DE (?:CLOTURE|FERMETURE)(?: (?:LE |AU )?\d{1,2} [A-Z]+ 20\d\d)?[^0-9-]*(-?\d[\d ]*,\d\d)/);
      if(p&&so&&sc){const sd=toCents(so[1].replace(/\s/g,'')),sf=toCents(sc[1].replace(/\s/g,''));if(sd!=null&&sd===sf){const o=[];o._st={src:P?.src||'',du:dt(p[1],p[2],p[3]),au:dt(p[4],p[5],p[6]),sd,sf,nom:f.name,via:'lecture directe'};o._direct=true;return o}}}}
  if(!sampleFn)throw new Error('ce relevé demande l’IA, qui n’est pas disponible ici');
  const INSTR=`Extrais CHAQUE transaction de ces pages seulement. Ignore soldes, totaux, sommaires et reports. Réponds uniquement avec un tableau JSON : [{"date":"AAAA-MM-JJ","description":"texte tel quel","montant":-12.34,"solde":1234.56}]. montant négatif = sortie d'argent (retrait, achat, frais), positif = entrée (dépôt, remboursement, paiement reçu sur la carte). Le SIGNE se décide par la COLONNE où le montant est imprimé (Retraits/Débits/Chèques = négatif; Dépôts/Crédits = positif) ou par la variation du solde de la ligne, JAMAIS par le libellé : « Pmt », « Payment », « Payable », « Paiement » peuvent être des dépôts (ex. « Account Payable Pmt INTUIT » est un dépôt s'il est dans la colonne des dépôts). "solde" : le solde imprimé sur la ligne s'il y en a un, sinon null. Déduis l'année de la période du relevé. [] s'il n'y a aucune transaction.`;
  let pgCur=0;const add=r=>{let n=0;(Array.isArray(r)?r:[]).forEach(x=>{const d=toISO(String(x.date||''));const c=Math.round(Number(x.montant)*100);if(d&&c){const so=x.solde!=null&&x.solde!==''&&isFinite(Number(x.solde))?Math.round(Number(x.solde)*100):null;out.push({date:d,desc:String(x.description||'').slice(0,120),amt:c,_pg:pgCur,...(so!=null?{_so:so}:{})});n++}});return n};
  const parImage=async n=>{pgCur=n;say(`L'IA regarde l'image de la page ${n} sur ${pages.length}…`);
    return add(await sampleFn.json(`Voici l'image d'une page d'un relevé bancaire ou de carte de crédit canadien.${pages[0].trim()?` Texte de la page 1, SEULEMENT pour connaître la période et l'année (n'en extrais rien) :\n${pages[0].slice(0,1500)}`:''}\n\n${INSTR}`,{modelTier:'default',images:[await pdfImage(f,n)]}))};
  for(let i=0;i<pages.length;i++){const n=i+1;
    try{if(pages[i].replace(/\s/g,'').length<80){await parImage(n);continue}
      say(`L'IA lit la page ${n} sur ${pages.length}…`);pgCur=n;
      try{add(await sampleFn.json(`Voici le texte d'un relevé bancaire ou de carte de crédit canadien.${n>1?` Début de la page 1, SEULEMENT pour connaître la période et l'année (n'extrais AUCUNE transaction de ce passage) :\n${pages[0].slice(0,1500)}\n`:''}\n--- PAGE À EXTRAIRE (extrais uniquement ces lignes-ci) ---\n${pages[i]}\n\n${INSTR}`,{modelTier:'default'}))}
      catch(e){if(e?.code==='credits'||/Crédits de l’IA épuisés/.test(e?.message||''))throw e;await parImage(n)}}
    catch(e){console.error(e);if(e?.code==='credits'||/Crédits de l’IA épuisés/.test(e?.message||''))throw e;errs.push(`page ${n} : ${e.message||e}`)}}
  if(!out.length&&!errs.length&&pages.some(p=>p.trim())){for(let n=1;n<=pages.length;n++){try{await parImage(n)}catch(e){errs.push(`page ${n} : ${e.message||e}`)}}}
  if(!out.length&&errs.length)throw new Error(errs.join(' · '));
  out._err=errs;
  const scan=pages[0].replace(/\s/g,'').length<80;
  try{const s=await sampleFn.json(`${scan?'Images':'Texte'} de la première et de la dernière page d'un relevé bancaire ou de carte de crédit canadien :\n${pages[0].slice(0,2500)}\n...\n${pages[pages.length-1].slice(-2500)}\n\nDonne la période et les soldes. Réponds uniquement en JSON : {"du":"AAAA-MM-JJ","au":"AAAA-MM-JJ","solde_debut":1234.56,"solde_fin":1234.56,"carte":false}. Pour une carte de crédit, carte=true et les soldes sont les montants dus (positifs). null si introuvable.`,{modelTier:'default',...(scan?{images:[await pdfImage(f,1),...(pages.length>1?[await pdfImage(f,pages.length)]:[])]}:{})});
    const du=toISO(String(s?.du||'')),au=toISO(String(s?.au||''));if(du&&au&&s.solde_debut!=null&&s.solde_fin!=null){const sg=s.carte?-1:1;out._st={src:P?.src||'',du,au,sd:sg*Math.round(Number(s.solde_debut)*100),sf:sg*Math.round(Number(s.solde_fin)*100),nom:f.name,via:'IA',carte:!!s.carte}}}catch(e){}
  out._notes=[];signesVerifies(out,out._notes);
  return out;
}
$('goLinks').onclick=e=>{e.preventDefault();setTab('links')};
$('file').onchange=e=>{handle([...e.target.files]);e.target.value=''};
function dropzone(el,fn){['dragenter','dragover'].forEach(ev=>el.addEventListener(ev,e=>{e.preventDefault();el.classList.add('over')}));
  ['dragleave','drop'].forEach(ev=>el.addEventListener(ev,e=>{e.preventDefault();el.classList.remove('over')}));el.addEventListener('drop',e=>fn([...e.dataTransfer.files]))}
dropzone($('drop'),handle);


/* Contrôle des signes lus par l'IA (une entrée prise pour une sortie double l'écart) :
   1) solde imprimé ligne à ligne : la variation du solde donne le bon signe;
   2) sinon, soldes de début et de fin : si une seule opération inversée explique l'écart (écart = 2 × montant), on la corrige. */
function signesVerifies(out,errs){const st=out._st,carte=!!st?.carte,cor=[],retire=[];
  /* 1) variation du solde imprimé (banque : solde = avoir; carte : solde = montant dû, sens inverse) */
  let prev=st?(carte?-st.sd:st.sd):null;
  for(const t of out){if(t._so==null){prev=null;continue}if(prev!=null){const v=(t._so-prev)*(carte?-1:1);if(Math.abs(v)===Math.abs(t.amt)&&Math.sign(v)!==Math.sign(t.amt)){t.amt=-t.amt;cor.push(t)}}prev=t._so}
  /* 1b) ligne lue deux fois : même date, libellé et montant, et même solde imprimé → c'est la même ligne */
  {const vus=new Map(),dbl=[];out.forEach(t=>{if(t._so==null)return;const k=t.date+'|'+norm(t.desc)+'|'+Math.abs(t.amt)+'|'+t._so;if(vus.has(k))dbl.push(t);else vus.set(k,t)});
    dbl.forEach(t=>{out.splice(out.indexOf(t),1);retire.push(t)})}
  out.forEach(t=>delete t._so);
  /* 2) un seul montant inversé qui explique l'écart du relevé */
  /* 2) l'écart du relevé expliqué par une seule erreur : une ligne lue en double (souvent avec le signe opposé, ou reprise d'une autre page) ou un montant inversé. On répète tant qu'une correction unique fait balancer, au plus 4 fois. */
  if(st)for(let k=0;k<4;k++){const ec=st.sf-st.sd-out.reduce((a,t)=>a+t.amt,0);if(!ec)break;
    const jum=t=>out.some(u=>u!==t&&u.date===t.date&&Math.abs(u.amt)===Math.abs(t.amt)&&norm(u.desc)===norm(t.desc));
    const sup=out.filter(t=>t.amt===-ec&&jum(t)),inv=out.filter(t=>2*t.amt===-ec);
    if(sup.length){/* parmi les jumeaux, on garde la première lecture et on retire celle qui vient d'une autre page ou qui arrive en second */const t=sup.length===1?sup[0]:sup.slice().sort((a,b)=>(b._pg||0)-(a._pg||0))[0];if(sup.length>1&&!sup.every(u=>u.date===t.date&&norm(u.desc)===norm(t.desc)))break;out.splice(out.indexOf(t),1);retire.push(t);continue}
    if(inv.length===1){inv[0].amt=-inv[0].amt;cor.push(inv[0]);continue}
    /* deux erreurs à la fois : un doublon (avec jumeau) + un signe inversé; seulement si une seule combinaison fait balancer */
    const sols=[];out.forEach(d=>{if(!jum(d))return;const r=ec+d.amt;out.forEach(t=>{if(t!==d&&r&&2*t.amt===-r)sols.push([d,t])})});
    if(sols.length===1){const[d,t]=sols[0];out.splice(out.indexOf(d),1);retire.push(d);t.amt=-t.amt;cor.push(t);continue}
    break}
  out.forEach(t=>delete t._pg);
  if(retire.length)errs.push(`Ligne lue en double retirée automatiquement (le relevé balance sans elle) : ${retire.map(t=>`${t.date} ${t.desc.slice(0,40)} ${fmtN(Math.abs(t.amt))} $ (${t.amt<0?'sortie':'entrée'})`).join(' · ')}`);
  if(cor.length)errs.push(`Signe corrigé automatiquement (entrée/sortie) : ${cor.map(t=>`${t.date} ${t.desc.slice(0,40)} ${fmtN(Math.abs(t.amt))} $ ${t.amt>0?'→ entrée':'→ sortie'}`).join(' · ')}`)}
