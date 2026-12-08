/* sens d'une règle : celui choisi; sinon déduit du compte — une dépense (5000 et plus) ne classe que des sorties, un revenu (4000) que des entrées.
   Ainsi une règle « INTERAC → frais bancaires » ne prend jamais les virements Interac reçus (des ventes). */
function sensOk(r,t){if(r.s&&r.s!=='les deux')return r.s==='sortie'?t.amt<0:t.amt>0;const c=String(r.a||'')[0];if(c>='5'&&c<='9')return t.amt<0;if(c==='4')return t.amt>0;return true}
/* ---------- classement ---------- */
const baseResolved=()=>BASE.map(r=>({...r,a:findAcc(CAT[r.c],true)}));
function classify(t,src,neuf){
  if(lk(t.date))return;if(t.pair)return;
  if(t.st==='manuel'||t.st==='facture'||t.st==='ia')return;
  /* un classement déjà fait par une règle de base reste tel quel : changer les règles de base ne déplace jamais les transactions déjà classées */
  if(t.st==='auto'&&/^(Règle de base|Petit achat|Petits frais)/.test(t.why||'')&&t.acct&&t.acct!==C.tr&&PLAN.some(p=>p[0]===t.acct))return;
  /* montant élevé mis de côté au dépôt : reste à vérifier */
  if(t.verif&&t.st==='transit')return;
  const n=norm(t.desc);
  if(t.amt>0&&C.methode==='adeposer'&&adepAcc()&&!/^2/.test(String(src||P?.src||''))&&PROCPAY.test(n)){Object.assign(t,{acct:adepAcc(),tax:false,st:'auto',why:'Méthode du dossier : encaissement du processeur de paiement, porté en réduction des transactions à déposer',unk:false});return}
  if(t.st==='suggere')return;
  /* une règle ne classe jamais vers un autre compte qui a ses propres relevés (banque, carte, marge) : c'est un virement entre comptes, réglé par l'appariement.
     Sinon les deux côtés le comptent et les deux conciliations débordent du même montant. */
  const RS=new Set((C.stmts||[]).map(x=>x.src).filter(a=>a!==src));
  const r=[...(C.rules||[])].filter(r=>!RS.has(String(r.a))).sort((a,b)=>spec(b.p)-spec(a.p)||(b.d||'').localeCompare(a.d||'')||b.p.length-a.p.length).find(r=>r.p&&has(n,r.p)&&(!r.d||t.date>=r.d)&&sensOk(r,t));
  if(t.st==='apparie'){if(r&&r.a!==C.tr&&spec(r.p)>0)Object.assign(t,{acct:r.a,tax:r.t,st:'auto',why:'Règle du client : '+r.p,unk:false});return}
  if(r){Object.assign(t,{acct:r.a,tax:r.t,st:'auto',why:'Règle du client : '+r.p,unk:false});return}
  /* règles de base : seulement quand c'est clair. Montant élevé (1 000 $ et plus) : on laisse à vérifier, peu importe le fournisseur
     (un ordinateur chez Best Buy n'est pas une fourniture de bureau ordinaire). Petit achat à une station-service (moins de 10 $) : collation, donc repas.
     Frais de banque : seulement les petits montants (moins de 50 $). */
  /* règles de base = des dépenses : jamais pour une entrée d'argent (un virement Interac reçu n'est pas un frais bancaire) */
  const A=Math.abs(t.amt),b=t.amt<0?baseResolved().filter(r=>r.a).sort((a,b)=>b.p.length-a.p.length).find(r=>n.includes(r.p)):null;
  if(b){if(t.amt<0){const rep=findAcc(CAT.rep,true);
    if(neuf&&A>=100000){Object.assign(t,{acct:C.tr,tax:false,st:'transit',why:`Montant élevé chez ${b.p} : à vérifier`,unk:false,verif:1});return}
    if(neuf&&b.c==='fb'&&A>5000){Object.assign(t,{acct:C.tr,tax:false,st:'transit',why:'Frais élevés : à vérifier',unk:false,verif:1});return}
    if(neuf&&b.c==='carb'&&A<1000&&rep){Object.assign(t,{acct:rep,tax:true,st:'auto',why:`Petit achat chez ${b.p} (moins de 10 $) : collation, classé en repas`,unk:false});return}
    }Object.assign(t,{acct:b.a,tax:b.t,st:'auto',why:'Règle de base : '+b.p,unk:false});return}
  /* petits frais de la banque sans autre détail (« FRAIS », « Frais virement Interac ») */
  if(t.amt<0&&A<=2500&&/^(FRAIS|SERVICE CHARGE|FEE)\b/.test(n)&&findAcc(CAT.fb,true)){Object.assign(t,{acct:findAcc(CAT.fb,true),tax:false,st:'auto',why:'Petits frais de la banque',unk:false});return}
  if(t.amt>0&&C.methode==='adeposer'&&adepAcc()&&!/^2/.test(String(src||P?.src||''))&&!VIR.test(n)&&!/GOUV|REVENU QUEBEC|\bRQ\b|\bARC\b|\bCRA\b|RECEIVER GENERAL|RECEVEUR GENERAL|\bTPS\b|\bTVQ\b|\bGST\b|INTERET|INTEREST|\bPRET\b|LOAN|CONTREPASSE|REVERSAL|REMBOURSEMENT|REFUND/.test(n)){Object.assign(t,{acct:adepAcc(),tax:false,st:'auto',why:'Méthode du dossier : dépôt porté en réduction des transactions à déposer',unk:false});return}
  t.acct=C.tr;t.tax=false;t.st='transit';
  if(AMBIG.test(n)){t.why='Sans détail : à réviser';t.unk=false}else{t.why='Fournisseur inconnu';t.unk=true}
}
const GENW=/^(PAIEMENT|PAIEMENTS|PMT|DIVERS|DIV|VIREMENT|VIR|ENVOYE|RECU|DEPOT|RETRAIT|PAR|BANQUE|EN|DE|DU|LA|LE|DIRECT|INTERAC|FRAIS|POUR|TRANSFERT|CREDIT|DEBIT|ACHAT|SANS|CONTACT)$/;
const spec=p=>p.split(' ').filter(w=>!GENW.test(w)).join('').replace(/[^A-Z0-9]/g,'').length;
const has=(n,p)=>{if(n.includes(p))return true;const w=p.split(' ');if(w.some(x=>x.length<2)){const c=p.replace(/[^A-Z0-9]/g,'');return c.length>=3&&n.replace(/[^A-Z0-9]/g,'').includes(c)}return w.every(x=>n.includes(x))};
const reclass=()=>{if(P)P.tx.forEach(classify)};
const keyOf=d=>{const n=norm(d).replace(/[#*]/g,' ').replace(/\b\d[\d-]*\b/g,' ').replace(/\s+/g,' ').trim();if(AMBIG.test(n))return n;const STOP=/^(DE|DU|DES|LA|LE|LES|ET|D|L|THE|OF|INC|LTEE|LTD)$/;return n.split(' ').filter(w=>w.length>1&&!STOP.test(w)).slice(0,2).join(' ')||n};

