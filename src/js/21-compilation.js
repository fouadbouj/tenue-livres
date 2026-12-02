/* ---------- mission de compilation ---------- */
const NOTE1={
  ex:'La méthode de comptabilité appliquée dans la préparation des informations financières se fonde sur le coût historique, compte tenu des opérations de trésorerie ainsi que des éléments suivants :',
  caisse:'Les états financiers ont été compilés par la direction selon la méthode de la comptabilité de caisse : les produits sont constatés lorsqu’ils sont encaissés et les charges lorsqu’elles sont payées. Les immobilisations sont passées en charges ou amorties selon les taux utilisés aux fins de l’impôt sur le revenu. Aucun état des flux de trésorerie n’a été préparé.',
  fisc:'Les états financiers ont été compilés par la direction à partir des montants déterminés aux fins de l’impôt sur le revenu. Les produits et les charges sont constatés selon la méthode de la comptabilité d’exercice et l’amortissement correspond à la déduction pour amortissement réclamée. Aucun état des flux de trésorerie n’a été préparé.'};
const ACC=['Les règles de déontologie (Code de déontologie des comptables professionnels agréés) peuvent être respectées, y compris quant à l’indépendance ou à sa divulgation dans le rapport.',
  'Aucun conflit d’intérêts n’a été relevé, ou les mesures de sauvegarde nécessaires sont en place.',
  'Le cabinet possède la compétence, le temps et les ressources nécessaires pour réaliser la mission.',
  'Rien n’indique un manque d’intégrité de la direction ou des responsables de la gouvernance.',
  'L’utilisation prévue des informations financières et les utilisateurs visés sont connus.',
  'La méthode de comptabilité retenue convient compte tenu de l’utilisation prévue.',
  'Les conditions de la mission ont été convenues par écrit avec la direction (lettre de mission).',
  'Le dossier de l’exercice précédent a été revu et les points à reporter ont été notés (s’il y a lieu).',
  'Les honoraires des exercices antérieurs ont été réglés ou les modalités sont convenues.',
  'L’identité du client et de ses dirigeants a été vérifiée conformément aux obligations du cabinet.'];
const QS=['Avez-vous fourni les relevés de tous les comptes bancaires, cartes de crédit et marges de crédit de l’entreprise jusqu’à la fin de l’exercice?',
  'Des clients vous devaient-ils de l’argent à la fin de l’exercice? (liste des factures impayées)',
  'Y avait-il un inventaire de marchandises, de matériaux ou de travaux en cours à la fin de l’exercice? (valeur et méthode)',
  'L’entreprise a-t-elle acheté, vendu ou mis au rebut du matériel, du mobilier, un véhicule ou un immeuble pendant l’exercice? (factures et contrats)',
  'Des factures de fournisseurs pour des biens ou services reçus avant la fin de l’exercice étaient-elles impayées?',
  'Des dépenses ont-elles été payées d’avance pour l’exercice suivant (assurances, loyer, abonnements)?',
  'De nouveaux emprunts, marges, contrats de location ou financements ont-ils été conclus ou modifiés? (relevés de prêt au dernier jour)',
  'Des salaires, primes, vacances ou commissions étaient-ils dus aux employés ou à l’actionnaire à la fin de l’exercice?',
  'Des dividendes ont-ils été déclarés ou versés pendant l’exercice? (résolutions)',
  'L’actionnaire a-t-il payé personnellement des dépenses de l’entreprise, ou l’entreprise a-t-elle payé des dépenses personnelles?',
  'Y a-t-il eu des opérations avec des personnes ou des sociétés liées (holding, famille, autres sociétés de l’actionnaire)?',
  'Un véhicule est-il utilisé pour l’entreprise? À qui appartient-il et quel est le kilométrage d’affaires?',
  'Toutes les déclarations de TPS et de TVQ de l’exercice ont-elles été produites? (copies)',
  'L’entreprise a-t-elle des employés? Les remises de retenues, T4 et relevés 1 sont-ils à jour?',
  'Y a-t-il des avis de cotisation, des vérifications ou des litiges en cours (ARC, Revenu Québec, autres)?',
  'Existe-t-il des engagements importants (baux, contrats, garanties, cautionnements)?',
  'Des événements importants sont-ils survenus depuis la fin de l’exercice?',
  'Y a-t-il eu des changements au capital-actions, aux actionnaires ou aux administrateurs?',
  'L’entreprise a-t-elle reçu ou demandé des subventions ou des crédits d’impôt?',
  'Les activités de l’entreprise ont-elles changé pendant l’exercice?'];
const SECS=[['A','Encaisse','1',/BANQUE|ENCAISSE|CAISSE|COMPTE COURANT|EPARGNE|TRANSITOIRE/],['B','Placements','1',/PLACEMENT|INVESTISSEMENT|CERTIFICAT|DEPOT A TERME/],
  ['C','Débiteurs','1',/CLIENTS|DEBITEUR|A RECEVOIR|CREANCE/],['D','Stocks','1',/STOCK|INVENTAIRE|MARCHANDISE/],['E','Frais payés d’avance','1',/PAYES? D.?AVANCE|PREPAYE/],
  ['F','Immobilisations','1',/EQUIPEMENT|MOBILIER|MATERIEL|VEHICULE|AUTOMOBILE|AMORTISSEMENT|BATIMENT|TERRAIN|IMMOBILIS|ORDINATEUR|INFORMATIQUE|AMELIORATION|OUTILLAGE|MACHINERIE|ACHALANDAGE/],
  ['G','Autres actifs','1',null],
  ['CC','Impôts sur le revenu','2',/IMPOTS? SUR LE REVENU|IMPOTS? DES SOCIETES/],['BB','Sommes à remettre à l’État','2',/TPS|TVQ|TAXE|DAS|RRQ|RQAP|ASSURANCE.EMPLOI|IMPOT|FSS|CNESST|CSST|RETENUE|REMISE/],
  ['EE','Avances des actionnaires et apparentés','2',/ACTIONNAIRE|ADMINISTRATEUR|APPARENT|PROPRIETAIRE|ASSOCIE|LIEE|DIRIGEANT/],
  ['DD','Emprunts et dette à long terme','2',/^(?!.*(MARGE|COURT TERME|MOINS D.UN AN)).*(EMPRUNT|PRET|HYPOTHEQUE|DETTE|FINANCEMENT|OBLIGATION LOCATIVE)/],
  ['AA','Créditeurs et charges à payer','2',null],['GG','Capital-actions','3',/CAPITAL/],['HH','Bénéfices non répartis et dividendes','3',null],
  ['10','Produits','4',null],['20','Coût des ventes','5',/ACHATS|COUT DES|MATIERES|FRET|MARCHANDISES VENDUES/],
  ['30','Salaires et charges sociales','5',/SALAIRE|REMUNERATION|CHARGES? SOCIALES|RRQ|RQAP|ASSURANCE.EMPLOI|FSS|CNESST|CSST|AVANTAGES SOCIAUX/],['40','Frais d’exploitation','5',null]];
const SECN=Object.fromEntries(SECS.map(s=>[s[0],s[1]]));
const PROC={A:['Conciliation bancaire au dernier jour de l’exercice (onglet Conciliation)','Soldes concordent aux relevés de fin d’exercice','Compte transitoire vidé'],
  B:['Relevés de placement de fin d’exercice obtenus','Revenus de placement inscrits'],C:['Liste des comptes clients à la fin de l’exercice obtenue de la direction','Créances douteuses discutées avec la direction'],
  D:['Valeur de l’inventaire de fin d’exercice obtenue de la direction (questionnaire)','Méthode d’évaluation documentée'],E:['Assurances, loyers et abonnements payés d’avance calculés'],
  F:['Acquisitions et dispositions appuyées par des factures','Amortissement de l’exercice calculé (AJE)','Tableau de DPA mis à jour (étape Fiscalité)'],G:['Nature des autres actifs documentée'],
  AA:['Factures de fournisseurs impayées à la fin de l’exercice obtenues','Honoraires de compilation et autres charges à payer inscrits','Solde des cartes de crédit concorde au relevé'],
  BB:['TPS et TVQ conciliées aux déclarations produites','Retenues à la source conciliées (PD7A, TPZ-1015, T4 et RL-1)'],CC:['Impôts de l’exercice estimés et acomptes versés pris en compte'],
  DD:['Soldes des emprunts concordent aux relevés du prêteur','Portion à court terme déterminée'],EE:['Solde de l’actionnaire concilié avec la direction','Remboursement dans l’année suivante vérifié (paragraphe 15(2) LIR)'],
  GG:['Capital-actions concorde au registre des actions'],HH:['Dividendes appuyés par des résolutions','Conciliation des bénéfices non répartis'],
  '10':['Produits comparés à l’exercice précédent','Produits concordent aux déclarations de TPS/TVQ'],'20':['Coût des ventes et marge brute comparés à l’exercice précédent'],
  '30':['Salaires concordent aux sommaires T4 et RL-1'],'40':['Variations importantes expliquées','Repas et frais de représentation identifiés (50 %)','Dépenses personnelles exclues ou reclassées']};
const FINCHK=['Toutes les étapes du dossier ont été complétées et signées.','Les ajustements de fin d’exercice ont été approuvés par la direction.','Les états financiers ont été lus en entier et comparés aux chiffres de l’exercice précédent.','Le rapport de compilation est daté et signé.','La direction a approuvé les états financiers compilés et reconnu sa responsabilité (déclaration signée).','Les déclarations de revenus (T2 et CO-17) ont été préparées à partir des états financiers finaux, s’il y a lieu.','Le dossier est prêt à être archivé.'];
const STEPS=[['acc','1. Acceptation'],['let','2. Lettre de mission'],['ent','3. Entité et méthode'],['q','4. Questionnaire'],['bv','5. Balance de travail'],['ws','6. Feuilles de travail'],['aje','7. Ajustements'],['ef','8. États financiers'],['fis','9. Fiscalité'],['dec','10. Déclaration'],['fin','11. Achèvement']];
function secAuto(a){const d=String(a)[0],cls=d>='5'?'5':d,n=norm(accName(a));const L=SECS.filter(s=>s[2]===cls);return(L.find(s=>s[3]&&s[3].test(n))||L.find(s=>!s[3])||['40'])[0]}
const secOf=a=>(MIS&&MIS.map[a])||secAuto(a);
const fmtP=c=>c?(c<0?`(${fmtN(-c)})`:fmtN(c)):'—';
const gp=(o,p)=>p.split('.').reduce((x,k)=>x==null?x:x[k],o);
function sp(o,p,v){const k=p.split('.');let x=o;k.slice(0,-1).forEach(q=>{if(x[q]==null||typeof x[q]!=='object')x[q]={};x=x[q]});x[k[k.length-1]]=v}
const mIn=(p,lbl,o={})=>`<label class="f"${o.st?` style="${o.st}"`:''}>${lbl}<input data-mk="${p}" value="${esc(gp(MIS,p)??'')}"${o.type?` type="${o.type}"`:''}${o.rr?' data-rr':''}></label>`;
const mTa=(p,lbl,h=90,rr)=>`<label class="f" style="margin-top:8px">${lbl}<textarea data-mk="${p}" style="min-height:${h}px"${rr?' data-rr':''}>${esc(gp(MIS,p)??'')}</textarea></label>`;
const mCk=(p,lbl,rr=true)=>`<label class="row" style="gap:8px;margin-top:8px"><input type="checkbox" data-mk="${p}"${gp(MIS,p)?' checked':''}${rr?' data-rr':''}> ${lbl}</label>`;
const mYn=p=>{const v=gp(MIS,p)||'';return `<select data-mk="${p}" data-rr><option value=""${v?'':' selected'}>—</option>${['Oui','Non','S.O.'].map(o=>`<option${v===o?' selected':''}>${o}</option>`).join('')}</select>`};
const sign=(p,lbl='Préparé par')=>`<div class="row" style="margin-top:10px;align-items:flex-end">${mIn(p+'.prep',lbl+' (initiales)',{st:'width:150px',rr:1})}${mIn(p+'.prepD','Date',{type:'date'})}${mIn(p+'.rev','Révisé par',{st:'width:150px'})}${mIn(p+'.revD','Date',{type:'date'})}</div>`;

function newMis(x){const today=new Date().toISOString().slice(0,10);
  return{v:1,ex:x.id,deb:x.deb,fin:x.fin,cree:new Date().toISOString(),statut:'en cours',acc:{},indep:'oui',indepRaison:'',
    lettre:{date:today,ville:'Laval',usage:'la direction, l’institution financière de l’entreprise et la préparation des déclarations de revenus',fiscal:true,honoraires:'',signee:false},
    ent:{activites:'',forme:'Société par actions (Loi sur les sociétés par actions du Québec)',utilisateurs:'La direction, l’institution financière et les autorités fiscales',base:'ex',note1:NOTE1.ex},
    quest:{},qx:[],map:{},ws:{},ajeOk:{},ia:null,
    ef:{dateRapport:'',ville:'Laval',signataire:'Boujrad CPA Inc.',nImmo:true,nDette:false,dette:'[Préciser pour chaque emprunt : prêteur, taux d’intérêt, versements, échéance et garanties.]',nAct:false,act:'Les avances de l’actionnaire ne portent pas intérêt et ne comportent aucune modalité de remboursement.',nCap:true,arr:true,nous:false,actions:'',capAut:'',constit:'',statut:'',permis:'',chLbl:'Frais d’administration',amo:{},cap:'Autorisé : un nombre illimité d’actions ordinaires, votantes et participantes, sans valeur nominale.\nÉmis : [nombre] actions ordinaires',prevIS:'',revu:false},
    fisc:{dpa:[],autres:[],taux:'',ok:false},decl:{date:'',signee:false},ach:{},approb:{}}}
async function loadMis(){MIS=null;if(!C.exCur)return null;
  if(local)MIS=(LOCAL.mis||{})[C.id+'/'+C.exCur]||null;else{const s=await db.collection('clients').doc(C.id).collection('missions').doc(C.exCur).get();MIS=s.exists?s.data():null}
  if(MIS){MIS.map=MIS.map||{};MIS.ws=MIS.ws||{};MIS.qx=MIS.qx||[];MIS.ajeOk=MIS.ajeOk||{}}return MIS}
function saveMis(){if(!MIS)return;if(!estCPA()){$('misSave').textContent='Lecture seule (réservé au CPA)';return}clearTimeout(mTimer);$('misSave').textContent='Modifications en attente…';const cid=C.id,ex=C.exCur,data=JSON.parse(JSON.stringify(MIS));
  mTimer=setTimeout(async()=>{mTimer=null;data.updated=new Date().toISOString();
    try{if(local){LOCAL.mis=LOCAL.mis||{};LOCAL.mis[cid+'/'+ex]=data}else await db.collection('clients').doc(cid).collection('missions').doc(ex).set(data);$('misSave').textContent='Enregistré'}catch(e){$('misSave').textContent='Erreur d’enregistrement'}},700)}

async function misCalc(){if(!LED)LED=await loadLedger();const E=LED,x=curEx();
  const cur=tbFor(E,x),pre=tbFor(E,x,{noAje:true});
  const L=C.ex||[],i=L.findIndex(y=>y.id===x.id),pv=i>0&&L[i-1].fin===addDays(x.deb,-1)?L[i-1]:null;
  let prior=null,priorIS=false,pOuv=null;
  if(pv&&(pv.ouv||E.some(e=>e.date>=pv.deb&&e.date<=pv.fin))){prior=tbFor(E,pv);priorIS=true;pOuv=pv.ouv}
  else if(x.ouv){prior=new Map();Object.entries(x.ouv.s||{}).forEach(([a,c])=>{prior.set(a,(prior.get(a)||0)+c);if(+String(a)[0]>=4)priorIS=true})}
  if(prior&&!priorIS&&MIS.ef.prevIS){const{s}=ouvParse(MIS.ef.prevIS);const re=reAcct();Object.entries(s).forEach(([a,c])=>{prior.set(a,(prior.get(a)||0)+c);prior.set(re,(prior.get(re)||0)-c)});priorIS=Object.keys(s).length>0}
  const accts=[...new Set([...cur.keys(),...(prior?prior.keys():[]),...pre.keys()])].filter(a=>cur.get(a)||pre.get(a)||(prior&&prior.get(a))).sort((a,b)=>String(a).localeCompare(String(b),'fr',{numeric:true}));
  const todo=E.filter(e=>e.todo&&e.date>=x.deb&&e.date<=x.fin).length;
  const aje=E.filter(e=>e.aje&&e.date>=x.deb&&e.date<=x.fin);
  const secs=[...new Set(accts.map(secOf))];MIS.secs=SECS.map(s=>s[0]).filter(k=>secs.includes(k));
  return{E,x,pv,cur,pre,prior,priorIS,pOuv,accts,todo,aje}}

/* --- états financiers : calcul --- */
function fsCalc(d){const S=(m,k)=>m?[...m].filter(([a])=>secOf(a)===k).reduce((s,[,c])=>s+c,0):0;
  const NI=m=>m?-[...m].filter(([a])=>+String(a)[0]>=4).reduce((s,[,c])=>s+c,0):0;
  const col=(m,ouv,hasIS)=>{if(!m)return null;const v={};SECS.forEach(([k])=>v[k]=S(m,k));const ni=NI(m);
    const re=-v.HH+ni;let ca={A:v.A,B:v.B,C:v.C,D:v.D,E:v.E,tax:0},cl={AA:-v.AA,BB:-v.BB,CC:-v.CC,ovd:0};
    if(ca.A<0){cl.ovd=-ca.A;ca.A=0}if(cl.BB<0){ca.tax=-cl.BB;cl.BB=0}
    const tca=Object.values(ca).reduce((s,c)=>s+c,0),ta=tca+v.F+v.G,tcl=Object.values(cl).reduce((s,c)=>s+c,0),tl=tcl-v.DD-v.EE,eq=-v.GG+re;
    let deb=null,div=0,oth=0;if(ouv){deb=-Object.entries(ouv.s||{}).filter(([a])=>secOf(a)==='HH'||+String(a)[0]>=4).reduce((s,[,c])=>s+c,0);
      const dO=Object.entries(ouv.s||{}).filter(([a])=>isDiv(a)).reduce((s,[,c])=>s+c,0);div=[...m].filter(([a])=>isDiv(a)).reduce((s,[,c])=>s+c,0)-dO;oth=re-(deb+ni-div)}
    return{v,ni,re,ca,cl,tca,ta,tcl,tl,dd:-v.DD,ee:-v.EE,cap:-v.GG,eq,deb,div,oth,hasIS}};
  const cur=col(d.cur,d.x.ouv,true),pri=col(d.prior,d.pOuv,d.priorIS);
  const isA=[...new Set([...d.cur.keys(),...(d.prior&&d.priorIS?d.prior.keys():[])])].filter(a=>+String(a)[0]>=4&&(d.cur.get(a)||(d.priorIS&&d.prior?.get(a)))).sort((a,b)=>String(a).localeCompare(String(b),'fr',{numeric:true}));
  return{cur,pri,isA}}
function rapHtml(d){const M=MIS,nom=esc(C.nom),fin=dLong(d.x.fin);
  return `<h1 class="c">Rapport de compilation</h1><p>À la direction de ${nom}</p>
  <p>Sur la base des informations fournies par la direction, nous avons compilé le bilan de ${nom} au ${fin}, ainsi que l’état des résultats et l’état des bénéfices non répartis de l’exercice clos à cette date, et la note 1, qui décrit la méthode de comptabilité appliquée pour leur préparation (les « informations financières »).</p>
  <p>La direction est responsable de l’exactitude et de l’exhaustivité des informations sous-jacentes utilisées pour compiler les informations financières, ainsi que du choix de la méthode de comptabilité.</p>
  <p>Nous avons réalisé la mission conformément à la Norme canadienne de services connexes (NCSC) 4200, <i>Missions de compilation</i>, qui exige que nous nous conformions aux règles de déontologie pertinentes. Notre responsabilité consiste à aider la direction à préparer les informations financières.</p>
  <p>Nous n’avons pas réalisé une mission d’audit ou une mission d’examen, et nous ne sommes pas tenus de mettre en œuvre des procédures pour vérifier l’exactitude ou l’exhaustivité des informations fournies par la direction. Par conséquent, nous n’exprimons pas une opinion d’audit ou une conclusion d’examen, et nous ne fournissons aucune forme d’assurance sur les informations financières.</p>
  <p>Le lecteur doit garder à l’esprit que les informations financières risquent de ne pas convenir à ses besoins.</p>
  ${M.indep==='non'?`<p>Nous ne sommes pas indépendants de ${nom}${M.indepRaison?' : '+esc(M.indepRaison):''}.</p>`:''}
  <div class="sig">${esc(M.ef.signataire||'Boujrad CPA Inc.')}<br>Par ${esc(M.approb.prep||'[CPA]')}, CPA</div><p>${esc(M.ef.ville||'Laval')}, le ${dLong(M.ef.dateRapport)}</p>`}
function letHtml(){const M=MIS,L=M.lettre,nom=esc(C.nom),fin=dLong(M.fin);
  return `<p>${esc(L.ville||'Laval')}, le ${dLong(L.date)}</p><p>À la direction de ${nom}</p><p><strong>Objet : Mission de compilation des informations financières de l’exercice se terminant le ${fin}</strong></p>
  <p>Madame, Monsieur,</p><p>La présente confirme notre compréhension des conditions et des objectifs de notre mission, ainsi que de la nature et des limites des services que nous fournirons.</p>
  <h3>Objectif et étendue de la mission</h3><p>Vous nous avez demandé de compiler, à partir des informations que vous nous fournirez, le bilan de ${nom} au ${fin}, l’état des résultats et l’état des bénéfices non répartis de l’exercice clos à cette date, ainsi qu’une note décrivant la méthode de comptabilité appliquée. Ces informations financières sont destinées à ${esc(L.usage)}.</p>
  <h3>Nos responsabilités</h3><p>Nous réaliserons la mission conformément à la Norme canadienne de services connexes (NCSC) 4200, <i>Missions de compilation</i>, et aux règles de déontologie pertinentes. Une mission de compilation ne constitue ni un audit ni un examen. Nous ne sommes pas tenus de vérifier l’exactitude ou l’exhaustivité des informations que vous nous fournirez, et nous n’exprimerons aucune opinion ni conclusion et ne fournirons aucune forme d’assurance. Notre mission ne permet pas de déceler les erreurs, les fraudes ou les actes illégaux qui pourraient exister.</p>
  <h3>Responsabilités de la direction</h3><p>La direction est responsable de l’exactitude et de l’exhaustivité des documents et des informations fournis, du choix de la méthode de comptabilité, de la tenue des registres comptables et de la conservation des pièces justificatives, ainsi que de l’approbation des états financiers compilés. Elle confirmera ces responsabilités dans une lettre de déclaration.</p>
  <h3>Rapport</h3><p>Les états financiers compilés seront accompagnés de notre rapport de compilation, qui indiquera notamment que le lecteur doit garder à l’esprit que les informations financières risquent de ne pas convenir à ses besoins.${M.indep==='non'?' Comme nous ne sommes pas indépendants de votre entreprise, le rapport le mentionnera.':''}</p>
  ${L.fiscal?'<h3>Autres services</h3><p>Nous préparerons également les déclarations de revenus fédérale (T2) et québécoise (CO-17) de l’exercice à partir des états financiers compilés.</p>':''}
  ${L.honoraires?`<h3>Honoraires</h3><p>${esc(L.honoraires)}</p>`:''}
  <p>Veuillez signer et nous retourner une copie de la présente pour confirmer votre accord.</p><p>Veuillez agréer nos salutations distinguées.</p>
  <div class="sig">${esc(M.ef.signataire||'Boujrad CPA Inc.')}</div><p style="margin-top:26px">Accepté au nom de ${nom} :</p><div class="sig">Signature et titre</div><div class="sig" style="margin-top:20px">Date</div>`}
function decHtml(){const M=MIS,nom=esc(C.nom),fin=dLong(M.fin);
  return `<p>Le ${dLong(M.decl.date||M.ef.dateRapport)}</p><p>${esc(M.ef.signataire||'Boujrad CPA Inc.')}<br>220-672, boulevard des Laurentides, Laval (Québec) H7G 2V9</p>
  <p><strong>Objet : Déclaration de la direction — états financiers compilés de ${nom} pour l’exercice clos le ${fin}</strong></p>
  <p>Dans le cadre de votre mission de compilation, nous confirmons, au mieux de nos connaissances et de notre jugement, ce qui suit :</p><ol>
  <li>Nous reconnaissons notre responsabilité à l’égard de l’exactitude et de l’exhaustivité des informations fournies et du choix de la méthode de comptabilité décrite à la note 1.</li>
  <li>Nous vous avons fourni tous les documents comptables, pièces justificatives et procès-verbaux pertinents, et toutes les opérations de l’exercice ont été enregistrées.</li>
  <li>Nous vous avons communiqué l’identité des parties liées et les opérations conclues avec elles.</li>
  <li>Nous vous avons informés des engagements, éventualités, litiges et avis de cotisation connus.</li>
  <li>Aucun événement survenu après la fin de l’exercice ne nécessite d’ajustement ou de mention dans les états financiers, autre que ceux qui vous ont été communiqués.</li>
  <li>Nous avons examiné et approuvé les écritures d’ajustement proposées et en acceptons la responsabilité.</li>
  <li>Nous avons lu et approuvé les états financiers compilés.</li></ol>
  <p style="margin-top:20px">Pour ${nom},</p><div class="sig">Nom, titre et signature</div>`}

/* --- états financiers : format du cabinet (modèle 9392-6467) --- */
const NOTE2_INTRO='La méthode de comptabilité appliquée dans la préparation des informations financières se fonde sur le coût historique, compte tenu des opérations de trésorerie ainsi que des éléments suivants :';
const AMO_DEF=n=>/TERRAIN/.test(n)?['Non amorti','-']:/BATIMENT|IMMEUBLE|EDIFICE/.test(n)?['Dégressif','4 %']:/VEHICULE|AUTOMOBILE|MATERIEL ROULANT|CAMION/.test(n)?['Dégressif','30 %']:/ORDINATEUR|INFORMATIQUE|LOGICIEL/.test(n)?['Dégressif','55 %']:/AMELIORATION/.test(n)?['Linéaire','5 ans']:['Dégressif','20 %'];
function efModel(d){const M=MIS,E=M.ef,ARR=E.arr!==false,R=c=>ARR?Math.round((c||0)/100)*100:(c||0),hasP=!!d.prior,pIS=hasP&&d.priorIS;
  const cur=a=>d.cur.get(a)||0,pri=a=>hasP?(d.prior.get(a)||0):0;const nm=a=>accName(a),N=a=>norm(nm(a));
  const inSec=k=>d.accts.filter(a=>secOf(a)===k);const sumR=(L,f,sg)=>L.reduce((s,a)=>s+R(sg*f(a)),0);
  const isTax=a=>/IMPOTS? SUR LE REVENU/.test(N(a)),isAm=a=>/AMORTISSEMENT/.test(N(a));
  /* résultats */
  const rows=(L,sg)=>L.filter(a=>R(cur(a))||(pIS&&R(pri(a)))).map(a=>({t:'l',l:nm(a),a:R(sg*cur(a)),b:pIS?R(sg*pri(a)):null,ind:1}));
  const rv=inSec('10'),cs=inSec('20'),ch=[...inSec('30'),...inSec('40')].filter(a=>!isTax(a)).sort((a,b)=>(isAm(a)-isAm(b))||(Math.abs(cur(b))-Math.abs(cur(a)))),tx=d.accts.filter(a=>+String(a)[0]>=5&&isTax(a));
  const T=(L,f,sg)=>sumR(L,f,sg);const rvA=T(rv,cur,-1),rvB=T(rv,pri,-1),csA=T(cs,cur,1),csB=T(cs,pri,1),chA=T(ch,cur,1),chB=T(ch,pri,1),txA=T(tx,cur,1),txB=T(tx,pri,1);
  const niA=rvA-csA-chA-txA,niB=pIS?rvB-csB-chB-txB:null;
  const IS=[{t:'g',l:'Produits'},...rows(rv,-1)];if(rv.length>1)IS.push({t:'s',a:rvA,b:pIS?rvB:null});
  if(cs.length){IS.push({t:'sp'},{t:'g',l:'Coût des ventes'},...rows(cs,1),{t:'s',a:csA,b:pIS?csB:null},{t:'l',l:'Bénéfice brut',a:rvA-csA,b:pIS?rvB-csB:null,bold:1})}
  IS.push({t:'sp'},{t:'g',l:E.chLbl||'Frais d’administration'},...rows(ch,1),{t:'s',a:chA,b:pIS?chB:null});
  if(tx.length)IS.push({t:'sp'},{t:'l',l:'Bénéfice (perte) avant impôts',a:rvA-csA-chA,b:pIS?rvB-csB-chB:null,bold:1},{t:'l',l:'Impôts sur le revenu',a:txA,b:pIS?txB:null,ind:1});
  IS.push({t:'sp'},{t:'n',l:'Bénéfice net (perte nette)',a:niA,b:niB});
  /* bénéfices non répartis */
  const HH=inSec('HH'),divA=R(d.accts.filter(isDiv).reduce((s,a)=>s+cur(a),0)-Object.entries(d.x.ouv?.s||{}).filter(([a])=>isDiv(a)).reduce((s,[,c])=>s+c,0));
  const divB=d.pOuv?R(d.accts.filter(isDiv).reduce((s,a)=>s+pri(a),0)-Object.entries(d.pOuv.s||{}).filter(([a])=>isDiv(a)).reduce((s,[,c])=>s+c,0)):0;
  const debOf=o=>o?R(-Object.entries(o.s||{}).filter(([a])=>secOf(a)==='HH'||+String(a)[0]>=4).reduce((s,[,c])=>s+c,0)):null;
  const reBS=(f,ni)=>-HH.reduce((s,a)=>s+f(a),0)+ni;
  const finB=hasP?R(reBS(pri,pIS?(niB!=null?-[...d.prior].filter(([a])=>+String(a)[0]>=4).reduce((s,[,c])=>s+c,0):0):0)):null;
  const debA=finB!=null?finB:debOf(d.x.ouv);const othA=R(reBS(cur,-[...d.cur].filter(([a])=>+String(a)[0]>=4).reduce((s,[,c])=>s+c,0)))-(debA+niA-divA);
  const finA=debA+niA-divA+othA;const debB=d.pOuv?debOf(d.pOuv):(finB!=null&&niB!=null?finB-niB+divB:null),othB=finB!=null&&debB!=null&&niB!=null?finB-(debB+niB-divB):0;
  const RE=[{t:'l',l:'Solde au début',a:debA,b:debB,bold:1},{t:'l',l:'Bénéfice net (perte nette)',a:niA,b:niB,ind:1}];
  if(divA||divB)RE.push({t:'l',l:'Dividendes',a:-divA,b:hasP?-divB:null,ind:1});if(othA||othB)RE.push({t:'l',l:'Redressements',a:othA,b:hasP?othB:null,ind:1});
  RE.push({t:'n',l:'Solde à la fin'+(finA<0?' (déficit)':''),a:finA,b:finB});
  /* bilan */
  const S=(k,f,sg=1)=>R(sg*inSec(k).reduce((s,a)=>s+f(a),0));const both=(k,sg)=>[S(k,cur,sg),hasP?S(k,pri,sg):null];
  let[cA,cB]=both('A',1);const[bA,bB]=both('B',1),[cl0,cl1]=both('C',1),[dA,dB]=both('D',1),[eA,eB]=both('E',1),[fA,fB]=both('F',1),[gA,gB]=both('G',1);
  let[aaA,aaB]=both('AA',-1),[bbA,bbB]=both('BB',-1);const[ccA,ccB]=both('CC',-1),[eeA,eeB]=both('EE',-1),[capA,capB]=both('GG',-1);
  let ovA=0,ovB=0,trA=0,trB=0;if(cA<0){ovA=-cA;cA=0}if(cB<0){ovB=-cB;cB=0}if(bbA<0){trA=-bbA;bbA=0}if(bbB<0){trB=-bbB;bbB=0}
  const dd=inSec('DD').map(a=>({l:nm(a),a:R(-cur(a)),b:hasP?R(-pri(a)):null})).filter(x=>x.a||x.b);
  const lA=dd.reduce((s,x)=>s+x.a,0)+eeA,lB=dd.reduce((s,x)=>s+(x.b||0),0)+(eeB||0);
  const clA=ovA+aaA+bbA+ccA,clB=ovB+(aaB||0)+(bbB||0)+(ccB||0),eqA=capA+finA,eqB=(capB||0)+(finB||0);
  let caA=cA+bA+cl0+trA+dA+eA,caB=(cB||0)+(bB||0)+(cl1||0)+trB+(dB||0)+(eB||0);
  const adjA=(clA+lA+eqA)-(caA+fA+gA),adjB=hasP?(clB+lB+eqB)-(caB+(fB||0)+(gB||0)):0;cA+=adjA;caA+=adjA;if(hasP){cB=(cB||0)+adjB;caB+=adjB}
  const L=(l,a,b,ind=1)=>(a||b)?{t:'l',l,a,b,ind}:null;const NO={};let n=2;
  if(fA||fB)NO.F=++n;if(E.nDette&&dd.length)NO.DD=++n;if(E.nAct&&(eeA||eeB))NO.EE=++n;if(capA||capB)NO.GG=++n;
  const BS=[{t:'h',l:'ACTIF'},{t:'sp'},{t:'g',l:'Court terme'},L('Encaisse',cA,cB),L('Placements',bA,bB),L('Comptes clients',cl0,cl1),L('Taxes à recevoir',trA,trB),L('Stocks',dA,dB),L('Frais payés d’avance',eA,eB),{t:'s',a:caA,b:hasP?caB:null},{t:'sp'},
    (fA||fB)?{t:'k',l:'Immobilisations corporelles',note:NO.F,a:fA,b:fB}:null,(gA||gB)?{t:'k',l:'Autres actifs',a:gA,b:gB}:null,{t:'t',a:caA+fA+gA,b:hasP?caB+(fB||0)+(gB||0):null},{t:'sp'},
    {t:'h',l:'PASSIF'},{t:'sp'},{t:'g',l:'Court terme'},L('Découvert bancaire',ovA,ovB),L('Fournisseurs et charges à payer',aaA,aaB),L('Taxes à payer',bbA,bbB),L('Impôts sur le revenu à payer',ccA,ccB),{t:'s',a:clA,b:hasP?clB:null}];
  if(lA||lB)BS.push({t:'sp'},{t:'g',l:'Long terme'},...dd.map(x=>({t:'l',l:x.l+(NO.DD&&x===dd[dd.length-1]?'':''),a:x.a,b:x.b,ind:1})),L('Somme due à l’actionnaire',eeA,eeB),{t:'s',a:lA,b:hasP?lB:null});
  BS.push({t:'s',a:clA+lA,b:hasP?clB+lB:null},{t:'sp'},{t:'h',l:'CAPITAUX PROPRES'},{t:'sp'},{t:'k',l:'Capital-actions',note:NO.GG,a:capA,b:capB},{t:'k',l:'Bénéfices non répartis'+((finA<0||finB<0)?' (déficit)':''),a:finA,b:finB},{t:'s',a:eqA,b:hasP?eqB:null},{t:'t',a:clA+lA+eqA,b:hasP?clB+lB+eqB:null});
  /* notes */
  const notes=[{n:1,t:'STATUT ET NATURE DES ACTIVITÉS',p:[E.statut||`La société a été constituée le ${E.constit?dLong(E.constit):'[date]'} en vertu de la Loi sur les sociétés par actions du Québec. Elle oeuvre dans ${M.ent.activites?M.ent.activites.replace(/\.$/,''):'[secteur d’activité]'}.`]}];
  const F=inSec('F'),acc=F.filter(isAm),cost=F.filter(a=>!isAm(a));
  const pair=c=>acc.filter(a=>{const x=N(a),y=N(c).replace(/^(COUT|COÛT)\s*-?\s*/,'');return x.includes(y)||y.split(' ').filter(w=>w.length>3).some(w=>x.includes(w))});
  const used=new Set();const cats=cost.map(c=>{const ac=pair(c).filter(a=>!used.has(a));ac.forEach(a=>used.add(a));return{l:nm(c).replace(/^co[uû]t\s*-?\s*/i,''),n:N(c),c:R(cur(c)),am:R(-ac.reduce((s,a)=>s+cur(a),0)),pb:R(pri(c)+ac.reduce((s,a)=>s+pri(a),0))}});
  acc.filter(a=>!used.has(a)).forEach(a=>cats.push({l:nm(a),n:N(a),c:0,am:R(-cur(a)),pb:R(pri(a))}));
  if(M.ent.base==='ex'||!M.ent.base){const bl=[];if(cl0||cl1)bl.push('Comptes clients, déduction faite d’une provision pour créances douteuses;');if(dA||dB)bl.push('Stocks évalués au moindre du coût et de la valeur nette de réalisation;');if(eA||eB)bl.push('Frais payés d’avance;');
    if(cats.length)bl.push({t:`Immobilisations corporelles amorties sur leur durée de vie utile estimative selon les méthodes et les taux indiqués ci-dessous.${cats.some(c=>/TERRAIN/.test(c.n))?' Le terrain n’est pas amorti.':''}`,tab:cats.filter(c=>!/TERRAIN/.test(c.n)&&c.c).map(c=>{const k=c.l.replace(/[^\w]/g,'_'),o=(E.amo||{})[k]||{},df=AMO_DEF(c.n);return[c.l,o.m||df[0],o.t||df[1],k]})});
    if(aaA||aaB||bbA||bbB)bl.push('Comptes fournisseurs et charges à payer;');const lt=[dd.length?(dd.length===1?dd[0].l.toLowerCase():'emprunts'):'',(eeA||eeB)?'somme due à l’actionnaire':''].filter(Boolean);if(lt.length){const s=lt.join(' et ')+'.';bl.push(s[0].toUpperCase()+s.slice(1))}
    notes.push({n:2,t:'MÉTHODE DE COMPTABILITÉ',p:(M.ent.note1||NOTE2_INTRO).split('\n'),bl})}
  else notes.push({n:2,t:'MÉTHODE DE COMPTABILITÉ',p:M.ent.note1.split('\n')});
  if(NO.F)notes.push({n:NO.F,t:'IMMOBILISATIONS CORPORELLES',fa:{cats,hasP,tot:[cats.reduce((s,c)=>s+c.c,0),cats.reduce((s,c)=>s+c.am,0),fA,fB]}});
  if(NO.DD)notes.push({n:NO.DD,t:'DETTE À LONG TERME',p:E.dette.split('\n')});if(NO.EE)notes.push({n:NO.EE,t:'SOMME DUE À L’ACTIONNAIRE',p:E.act.split('\n')});
  if(NO.GG)notes.push({n:NO.GG,t:'CAPITAL-ACTIONS',cap:{lbl:E.actions||'[nombre] actions ordinaires',a:capA,b:capB,hasP,aut:E.capAut||''}});
  const fin=dLong(d.x.fin);
  return{nom:C.nom,fin,N:d.x.fin.slice(0,4),N1:String(+d.x.fin.slice(0,4)-1),hasP,pIS,
    pages:[{k:'cover'},{k:'toc'},{k:'rap'},{k:'fs',t:'RÉSULTATS',s:`Exercice terminé le ${fin}`,rows:IS},{k:'fs',t:'BÉNÉFICES NON RÉPARTIS',s:`Exercice terminé le ${fin}`,rows:RE},
      {k:'fs',t:'BILAN',s:`Au ${fin}`,rows:BS.filter(Boolean),sig:1},{k:'notes',t:'NOTES AFFÉRENTES AUX INFORMATIONS FINANCIÈRES',s:`Au ${fin}`,notes}]}}
function rapParas(m){const M=MIS,E=M.ef,je=E.nous?0:1,nom=m.nom,f=m.fin;
  return[je?`J'ai compilé, à partir des informations fournies par la direction, le bilan de la société ${nom} au ${f}, les états des résultats et des bénéfices non répartis pour l'exercice terminé à cette date ainsi que la note 2, qui décrit la méthode de comptabilité appliquée à la préparation des informations financières compilées et, s'il y a lieu, d'autres informations explicatives (les « informations financières »).`
      :`Nous avons compilé, à partir des informations fournies par la direction, le bilan de la société ${nom} au ${f}, les états des résultats et des bénéfices non répartis pour l'exercice terminé à cette date ainsi que la note 2, qui décrit la méthode de comptabilité appliquée à la préparation des informations financières compilées et, s'il y a lieu, d'autres informations explicatives (les « informations financières »).`,
    `La responsabilité des informations financières ci-jointes, y compris de l'exactitude et de l'exhaustivité des informations sous-jacentes ayant servi à leur compilation, et de la sélection de la méthode de comptabilité, incombe à la direction.`,
    je?`J'ai réalisé la mission conformément à la Norme canadienne de services connexes (NCSC) 4200, Missions de compilation, qui exige que je me conforme aux règles de déontologie pertinentes. Ma responsabilité consiste à assister la direction dans la préparation des informations financières.`
      :`Nous avons réalisé la mission conformément à la Norme canadienne de services connexes (NCSC) 4200, Missions de compilation, qui exige que nous nous conformions aux règles de déontologie pertinentes. Notre responsabilité consiste à assister la direction dans la préparation des informations financières.`,
    je?`Je n'ai pas réalisé une mission d'audit ou d'examen et n'étais pas tenu de mettre en œuvre des procédures pour vérifier l'exactitude et l'exhaustivité des informations fournies par la direction. Par conséquent, je n'exprime pas une opinion d'audit ni une conclusion de mission d'examen, ni ne fournis une quelconque forme d'assurance à l'égard des informations financières.`
      :`Nous n'avons pas réalisé une mission d'audit ou d'examen et n'étions pas tenus de mettre en œuvre des procédures pour vérifier l'exactitude et l'exhaustivité des informations fournies par la direction. Par conséquent, nous n'exprimons pas une opinion d'audit ni une conclusion de mission d'examen, ni ne fournissons une quelconque forme d'assurance à l'égard des informations financières.`,
    `Le lecteur doit garder à l'esprit que les informations financières risquent de ne pas convenir à ses besoins.`,
    ...(M.indep==='non'?[`${je?'Je ne suis pas indépendant':'Nous ne sommes pas indépendants'} de la société ${nom}${M.indepRaison?' : '+M.indepRaison:''}.`]:[])]}
const fd=c=>{if(c==null)return'';if(!c)return'-';const s=new Intl.NumberFormat('fr-CA',{maximumFractionDigits:MIS.ef.arr!==false?0:2,minimumFractionDigits:MIS.ef.arr!==false?0:2}).format(Math.abs(c)/100);return c<0?`(${s})`:s};
function efPreview(m){const E=MIS.ef,h=(t,s)=>`<div class="ehd"><strong>${esc(m.nom)}</strong><em>${esc(t)}</em><b>${esc(s)}</b></div>`;
  const yr=`<tr class="yr"><td></td><td class="num"><b>${m.N}</b><br>$</td>${m.hasP?`<td class="num">${m.N1}<br>$</td>`:''}</tr>`;
  const row=r=>{if(r.t==='sp')return'<tr class="sp"><td colspan="3"></td></tr>';if(r.t==='h')return `<tr><td colspan="3"><em>${esc(r.l)}</em></td></tr>`;if(r.t==='g')return `<tr><td colspan="3"><strong>${esc(r.l)}</strong></td></tr>`;
    const lbl=r.t==='k'?`<strong>${esc(r.l)}</strong>${r.note?` (note ${r.note})`:''}`:r.t==='n'||r.bold?`<strong>${esc(r.l)}</strong>`:esc(r.l||'');
    return `<tr class="${r.t}"><td${r.ind?' class="ind"':''}>${lbl}</td><td class="num"><b>${fd(r.a)}</b></td>${m.hasP?`<td class="num">${fd(r.b)}</td>`:''}</tr>`};
  let x=`<div class="pg ecov"><hr><p><strong><em>${esc(m.nom)}</em></strong></p><p><strong>INFORMATIONS FINANCIÈRES</strong></p><p><strong>${esc(m.fin)}</strong></p><hr></div>`;
  x+=`<div class="pg">${h('TABLE DES MATIÈRES',m.fin)}<table class="etoc"><tr><td></td><td class="num"><b>Page</b></td></tr><tr><td><b>Rapport de mission de compilation</b></td><td class="num">2</td></tr><tr><td><b>Informations financières</b></td><td></td></tr><tr><td class="ind">Résultats</td><td class="num">3</td></tr><tr><td class="ind">Bénéfices non répartis</td><td class="num">4</td></tr><tr><td class="ind">Bilan</td><td class="num">5</td></tr><tr><td class="ind">Notes afférentes aux informations financières</td><td class="num">6</td></tr></table></div>`;
  x+=`<div class="pg"><p class="c"><strong><em>RAPPORT DE MISSION DE COMPILATION</em></strong></p><p><strong><em>À la direction de</em><br>${esc(m.nom)}</strong></p>${rapParas(m).map(p=>`<p class="j">${esc(p).replace('Missions de compilation','<em>Missions de compilation</em>')}</p>`).join('')}
    <p style="margin-top:40px">______________________________<sup>1</sup></p><p style="margin-top:20px">${esc(E.ville||'Laval')}, le ${esc(dLong(E.dateRapport))}</p><p style="margin-top:40px;font-size:12px"><sup>1</sup> Par ${esc(MIS.approb.prep||'______________________')}, CPA, permis de CPA nº ${esc(E.permis||'__________')}</p></div>`;
  m.pages.filter(p=>p.k==='fs').forEach(p=>{x+=`<div class="pg">${h(p.t,p.s)}<table class="efs">${yr}${p.rows.map(row).join('')}</table>${p.sig?'<p style="margin-top:30px"><strong>POUR LE CONSEIL D’ADMINISTRATION,</strong></p><p style="margin-top:26px">______________________________, administrateur</p><p style="margin-top:20px">______________________________, administrateur</p>':''}</div>`});
  const np=m.pages.find(p=>p.k==='notes');x+=`<div class="pg">${h(np.t,np.s)}${np.notes.map(nt=>`<p class="nt"><strong>${nt.n}.&nbsp;&nbsp;${esc(nt.t)}</strong></p><div class="nb">${(nt.p||[]).map(p=>`<p class="j">${esc(p)}</p>`).join('')}
    ${nt.bl?`<ul>${nt.bl.map(b=>typeof b==='string'?`<li>${esc(b)}</li>`:`<li>${esc(b.t)}${b.tab.length?`<table class="efs" style="max-width:420px"><tr><td></td><td><b>Méthodes</b></td><td><b>Taux</b></td></tr>${b.tab.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</table>`:''}</li>`).join('')}</ul>`:''}
    ${nt.fa?`<table class="efs"><tr class="yr"><td></td><td class="num" colspan="3"><b>${m.N}</b></td>${nt.fa.hasP?`<td class="num">${m.N1}</td>`:''}</tr><tr class="yr"><td></td><td class="num">Coût<br>$</td><td class="num">Amortissement cumulé<br>$</td><td class="num">Valeur nette<br>$</td>${nt.fa.hasP?'<td class="num">Valeur nette<br>$</td>':''}</tr>${nt.fa.cats.map(c=>`<tr><td>${esc(c.l)}</td><td class="num"><b>${fd(c.c)}</b></td><td class="num"><b>${fd(c.am)}</b></td><td class="num"><b>${fd(c.c-c.am)}</b></td>${nt.fa.hasP?`<td class="num">${fd(c.pb)}</td>`:''}</tr>`).join('')}<tr class="t"><td></td><td class="num"><b>${fd(nt.fa.tot[0])}</b></td><td class="num"><b>${fd(nt.fa.tot[1])}</b></td><td class="num"><b>${fd(nt.fa.tot[2])}</b></td>${nt.fa.hasP?`<td class="num">${fd(nt.fa.tot[3])}</td>`:''}</tr></table>`:''}
    ${nt.cap?`<table class="efs">${yr}${nt.cap.aut?`<tr><td colspan="3">${esc(nt.cap.aut)}</td></tr>`:''}<tr><td>Émis et payé :</td><td></td>${nt.cap.hasP?'<td></td>':''}</tr><tr class="s"><td class="ind">${esc(nt.cap.lbl)}</td><td class="num"><b>${fd(nt.cap.a)}</b></td>${nt.cap.hasP?`<td class="num">${fd(nt.cap.b)}</td>`:''}</tr></table>`:''}</div>`).join('')}</div>`;
  return x}
async function efPdf(m,file){if(!downloads)throw{code:'nodl'};
  if(!window.jspdf)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  const{jsPDF}=window.jspdf;const doc=new jsPDF({unit:'pt',format:'letter'});const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),X=72,XR=W-72;
  const cl=t=>String(t??'').replace(/[   ]/g,' ').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/…/g,'...');
  const F=(st,sz)=>{doc.setFont('helvetica',st);doc.setFontSize(sz)};const C1=XR-80,C2=XR;let y=0,pg=0;
  const line=(x1,x2,yy,w=.5)=>{doc.setLineWidth(w);doc.line(x1,yy,x2,yy)};
  const newPage=()=>{if(pg++)doc.addPage();y=72};
  const hdr=(t,s)=>{F('bold',11);doc.text(cl(m.nom),X,y);y+=11;F('bolditalic',7.5);doc.text(cl(t),X,y);y+=9;F('bold',7.5);doc.text(cl(s),X,y);y+=6;line(X,XR,y,1.4);y+=24};
  const para=(t,o={})=>{F(o.st||'normal',o.sz||9.5);const L=doc.splitTextToSize(cl(t),(o.w||XR-X));if(y+L.length*12>H-70){newPage()}
    if(o.just&&L.length>1){L.forEach((ln,i)=>{const last=i===L.length-1;if(last){doc.text(ln,o.x||X,y)}else doc.text(ln,o.x||X,y,{maxWidth:o.w||XR-X,align:'justify'});y+=12})}else{doc.text(L,o.c?W/2:(o.x||X),y,{align:o.c?'center':'left'});y+=L.length*12}y+=o.after??8};
  const amt=(a,b,hasP,bold=true)=>{F(bold?'bold':'normal',9);if(a!=null)doc.text(cl(fd(a)),hasP?C1:C2,y,{align:'right'});F('normal',9);if(hasP&&b!=null)doc.text(cl(fd(b)),C2,y,{align:'right'})};
  const yrs=(hasP)=>{F('bold',9);doc.text(m.N,hasP?C1:C2,y,{align:'right'});if(hasP){F('normal',9);doc.text(m.N1,C2,y,{align:'right'})}y+=10;F('bold',9);doc.text('$',hasP?C1:C2,y,{align:'right'});if(hasP){F('normal',9);doc.text('$',C2,y,{align:'right'})}y+=16};
  const cols=hasP=>hasP?[C1-62,C2-62]:[C2-62];
  // couverture
  newPage();y=300;line(X+20,W/2+70,y,1.2);y+=24;F('bolditalic',10);doc.text(cl(m.nom),(X+20+W/2+70)/2,y,{align:'center'});y+=18;F('bold',7.5);doc.text('INFORMATIONS FINANCIÈRES',(X+20+W/2+70)/2,y,{align:'center'});y+=18;doc.text(cl(m.fin),(X+20+W/2+70)/2,y,{align:'center'});y+=24;line(X+20,W/2+70,y,1.2);
  // table des matières
  newPage();hdr('TABLE DES MATIÈRES',m.fin);y+=60;F('bold',9);doc.text('Page',XR,y,{align:'right'});y+=20;
  [['Rapport de mission de compilation','2',1,0],['Informations financières','',1,0],['Résultats','3',0,1],['Bénéfices non répartis','4',0,1],['Bilan','5',0,1],['Notes afférentes aux informations financières','6',0,1]].forEach(([l,p,b,i])=>{F(b?'bold':'normal',9);doc.text(cl(l),X+(i?18:0),y);F('normal',9);if(p)doc.text(p,XR,y,{align:'right'});y+=20});
  // rapport
  newPage();y=110;F('bolditalic',12);doc.text('RAPPORT DE MISSION DE COMPILATION',W/2,y,{align:'center'});y+=36;F('bolditalic',9.5);doc.text('À la direction de',X,y);y+=12;F('bold',9.5);doc.text(cl(m.nom),X,y);y+=30;
  rapParas(m).forEach(p=>para(p,{just:1,after:9}));y+=50;line(X,X+170,y,.5);F('normal',6);doc.text('1',X+173,y-3);y+=40;F('normal',9.5);doc.text(cl(`${MIS.ef.ville||'Laval'}, le ${dLong(MIS.ef.dateRapport)}`),X,y);
  y=H-90;line(X,X+170,y,.5);y+=12;F('normal',6);doc.text('1',X,y-3);F('normal',8.5);doc.text(cl(`Par ${MIS.approb.prep||'______________________'}, CPA, permis de CPA nº ${MIS.ef.permis||'__________'}`),X+5,y);
  // états
  const drawRows=(rows,hasP)=>{rows.forEach(r=>{if(y>H-80){newPage()}
    if(r.t==='sp'){y+=6;return}if(r.t==='h'){F('bolditalic',9);doc.text(cl(r.l),X,y);y+=15;return}if(r.t==='g'){F('bold',9);doc.text(cl(r.l),X,y);y+=13;return}
    const xs=cols(hasP);if(r.t==='s'||r.t==='t'){doc.setDrawColor(0);xs.forEach(x=>line(x,x+62,y-9,.6));}
    if(r.t==='n'){line(X,XR,y-9,.6)}if(r.t==='k'){}
    if(r.l){if(r.t==='k'){F('bold',9);doc.text(cl(r.l),X,y);if(r.note){const w=doc.getTextWidth(cl(r.l));F('normal',9);doc.text(` (note ${r.note})`,X+w,y)}}else{F(r.t==='n'||r.bold?'bold':'normal',9);doc.text(cl(r.l),X+(r.ind?16:0),y)}}
    amt(r.a,r.b,hasP);
    if(r.t==='k')line(X,XR,y+4,.5);
    if(r.t==='t'||r.t==='n'){xs.forEach(x=>{line(r.t==='n'?X:x,x+62,y+4,.6);line(r.t==='n'?X:x,x+62,y+6.5,.6)});if(r.t==='n')line(X,XR,y+4,.6)}
    y+=r.t==='s'||r.t==='t'||r.t==='n'?16:13})};
  m.pages.filter(p=>p.k==='fs').forEach(p=>{newPage();hdr(p.t,p.s);yrs(m.hasP);drawRows(p.rows,m.hasP);
    if(p.sig){y+=40;F('bold',8.5);doc.text('POUR LE CONSEIL D’ADMINISTRATION,'.replace('’',"'"),X,y);y+=36;F('normal',8.5);doc.text('______________________________, administrateur',X,y);y+=30;doc.text('______________________________, administrateur',X,y)}});
  // notes
  const np=m.pages.find(p=>p.k==='notes');newPage();hdr(np.t,np.s);const NX=X+28;
  np.notes.forEach(nt=>{if(y>H-130)newPage();F('bold',8.5);doc.text(nt.n+'.',X,y);doc.text(cl(nt.t),NX,y);y+=16;
    (nt.p||[]).forEach(p=>para(p,{x:NX,w:XR-NX,just:1}));
    (nt.bl||[]).forEach(b=>{const t=typeof b==='string'?b:b.t;F('normal',9.5);doc.text('-',NX,y);const L=doc.splitTextToSize(cl(t),XR-NX-22);doc.text(L,NX+22,y);y+=L.length*12+6;
      if(typeof b!=='string'&&b.tab.length){F('bold',8.5);doc.text('Méthodes',NX+200,y);doc.text('Taux',NX+300,y);y+=12;F('normal',8.5);b.tab.forEach(r=>{doc.text(cl(r[0]),NX+22,y);doc.text(cl(r[1]),NX+200,y);doc.text(cl(r[2]),NX+300,y);y+=12});y+=8}});
    if(nt.fa){const fa=nt.fa,cx=fa.hasP?[XR-230,XR-160,XR-90,XR]:[XR-160,XR-90,XR];y+=4;F('bold',8.5);doc.text(m.N,fa.hasP?cx[1]-20:cx[1]-20,y,{align:'center'});if(fa.hasP){F('normal',8.5);doc.text(m.N1,cx[3],y,{align:'right'})}y+=4;line(cx[0]-50,cx[2],y,.5);y+=10;
      [['','Amortissement','Valeur','Valeur'],['Coût','cumulé','nette','nette'],['$','$','$','$']].forEach(rw=>{rw.forEach((t,i)=>{if(i===3&&!fa.hasP)return;F(i<3?'bold':'normal',8.5);doc.text(t,cx[i],y,{align:'right'})});y+=10});y+=6;
      fa.cats.forEach((c,i)=>{F('normal',8.5);doc.text(cl(c.l),NX+10,y);F('bold',8.5);[c.c,c.am,c.c-c.am].forEach((v,j)=>doc.text(cl(fd(v)),cx[j],y,{align:'right'}));if(fa.hasP){F('normal',8.5);doc.text(cl(fd(c.pb)),cx[3],y,{align:'right'})}if(i===fa.cats.length-1)line(NX+10,XR,y+4,.5);y+=13});
      F('bold',8.5);fa.tot.slice(0,3).forEach((v,j)=>doc.text(cl(fd(v)),cx[j],y,{align:'right'}));if(fa.hasP){F('normal',8.5);doc.text(cl(fd(fa.tot[3])),cx[3],y,{align:'right'})}line(cx[0]-50,XR,y+4,.6);line(cx[0]-50,XR,y+6.5,.6);y+=24}
    if(nt.cap){const c=nt.cap;y+=2;yrs(c.hasP);if(c.aut)para(c.aut,{x:NX,w:XR-NX});F('normal',8.5);doc.text('Émis et payé :',NX+10,y);y+=13;doc.text(cl(c.lbl),NX+20,y);amt(c.a,c.b,c.hasP);cols(c.hasP).forEach(x=>line(x,x+62,y+4,.6));y+=24}
    y+=6});
  const n=doc.getNumberOfPages();for(let i=4;i<=n;i++){doc.setPage(i);F('normal',8);doc.text(String(i-1),W/2,H-36,{align:'center'})}
  await downloads.save({filename:file.replace(/[^\w.-]+/g,'_'),data:new Uint8Array(doc.output('arraybuffer'))})}

/* --- rendu de l'onglet --- */
/* Mission de compilation : réservée au CPA (le technicien consulte et télécharge, sans modifier) */
function lockMis(){if(estCPA())return;const box=document.getElementById('tMis');if(!box)return;
  box.querySelectorAll('#misBody input,#misBody textarea,#misBody select,#misBody button,#misHead button').forEach(x=>{if(!/^(misEfPdf|misWpPdf)$/.test(x.id)&&!x.dataset.ms&&!/PDF|Télécharger|Imprimer/i.test(x.textContent))x.disabled=true});
  if(!document.getElementById('misRO'))document.getElementById('misHead')?.insertAdjacentHTML('afterbegin','<p class="msg err" id="misRO" style="margin:10px 0 0">Mission de compilation réservée au CPA : vous pouvez la consulter et télécharger les PDF, mais pas la créer ni la modifier.</p>')}
async function renderMis(){const x=curEx();$('misMsg').textContent='';setTimeout(lockMis,0);
  if(!x){$('misSub').textContent='';$('misHead').innerHTML='<p class="note" style="margin-top:10px">Définissez d’abord l’exercice (début et fin) dans Réglages.</p>';$('misBody').innerHTML='';return}
  $('misSub').textContent=`${C.nom} · exercice du ${dLong(x.deb)} au ${dLong(x.fin)}`;
  if(!MIS||MIS.ex!==x.id){$('misHead').innerHTML='<p class="note">Chargement…</p>';try{await loadMis()}catch(e){$('misHead').innerHTML='<p class="msg err">Lecture impossible pour le moment.</p>';return}}
  if(!MIS){$('misBody').innerHTML='';$('misHead').innerHTML=`<div style="margin-top:14px"><button class="pri big" id="misNew">Créer le dossier de mission de compilation pour cet exercice</button>
    <p class="note" style="margin-top:10px">Lettre de mission, feuilles de travail, ajustements, états financiers compilés avec notes, conciliation fiscale et liste d’achèvement, tirés des livres de l’exercice. L’IA propose ensuite les ajustements et les questions au client.</p></div>`;return}
  const done=stepDone();$('misHead').innerHTML=`<div class="row" style="margin-top:10px;justify-content:space-between"><div class="row"><span class="pill ${MIS.statut==='terminée'?'ok':''}">${MIS.statut==='terminée'?'Mission terminée':'En cours'}</span><strong>${Object.values(done).filter(Boolean).length} / ${STEPS.length} étapes</strong></div>
    <div class="row"><button class="sm danger" id="misCancel" title="Supprime ce dossier de mission ; les livres ne sont pas touchés">Annuler la mission</button><button class="sm pri" id="misEfPdf">États financiers (PDF)</button><button class="sm" id="misWpPdf">Dossier de travail (PDF)</button>${sampleFn?'<button class="sm" id="misIa">Analyse IA</button>':''}</div></div>
    <div class="steps">${STEPS.map(([k,l])=>`<button data-ms="${k}" aria-pressed="${k===mStep}" class="${done[k]?'done':''}"><span class="dot"></span>${l}</button>`).join('')}</div>`;
  await renderStep()}
function stepDone(){const M=MIS;return{acc:ACC.every((_,i)=>M.acc['q'+i])&&!!M.acc.prep,let:!!M.lettre.signee,ent:!!(M.ent.activites&&M.ent.note1),q:QS.every((_,i)=>M.quest['q'+i]?.r),
  bv:!!M.bvOk,ws:!!(M.secs||[]).length&&M.secs.every(k=>M.ws[k]?.prep),aje:!!M.ajeDone,ef:!!M.ef.revu,fis:!!M.fisc.ok,dec:!!M.decl.signee,fin:M.statut==='terminée'}}
async function renderStep(){setTimeout(lockMis,0);const el=$('misBody');let d=null;
  if(['bv','ws','aje','ef','fis'].includes(mStep)){el.innerHTML='<div class="panel"><p class="note">Calcul…</p></div>';try{d=await misCalc()}catch(e){el.innerHTML='<div class="panel"><p class="msg err">Lecture des données impossible.</p></div>';return}}
  el.innerHTML=`<div class="panel">${stepHtml(mStep,d)}</div>`}
function stepHtml(k,d){const M=MIS;
  if(k==='acc')return `<h2>1. Acceptation ou maintien de la relation client</h2><p class="note">À remplir avant d’accepter la mission (NCSC 4200 : règles de déontologie, conditions de la mission convenues).</p>
    <table class="qa stack"><thead><tr><th>Point</th><th style="width:110px">Réponse</th><th>Commentaire</th></tr></thead><tbody>${ACC.map((q,i)=>`<tr><td>${esc(q)}</td><td>${mYn('acc.q'+i)}</td><td><input data-mk="acc.c${i}" value="${esc(M.acc['c'+i]||'')}"></td></tr>`).join('')}</tbody></table>
    <h3 style="margin-top:16px">Indépendance</h3><div class="row"><label class="row" style="gap:6px"><input type="radio" name="ind" data-mk="indep" value="oui" data-rr${M.indep!=='non'?' checked':''}> Le cabinet est indépendant de l’entité</label><label class="row" style="gap:6px"><input type="radio" name="ind" data-mk="indep" value="non" data-rr${M.indep==='non'?' checked':''}> Non indépendant (sera mentionné dans le rapport)</label></div>
    ${M.indep==='non'?mIn('indepRaison','Raison (facultatif dans le rapport, ex. tenue des livres par le cabinet)',{st:'margin-top:8px'}):''}${sign('acc')}`;
  if(k==='let')return `<h2>2. Lettre de mission</h2><div class="mgrid">${mIn('lettre.date','Date de la lettre',{type:'date',rr:1})}${mIn('lettre.ville','Ville',{rr:1})}${mIn('lettre.honoraires','Honoraires (texte, facultatif)',{rr:1})}</div>
    ${mTa('lettre.usage','Utilisation prévue des informations financières (« destinées à… »)',60,1)}${mCk('lettre.fiscal','Inclure la préparation des déclarations T2 et CO-17')}
    <div class="row" style="margin-top:10px"><button class="sm pri" data-pdf="let">Lettre de mission (PDF)</button></div><div class="paper"><div class="pg">${letHtml()}</div></div>${mCk('lettre.signee','Lettre signée par le client et classée au dossier')}`;
  if(k==='ent')return `<h2>3. Connaissance de l’entité et méthode de comptabilité</h2>${mTa('ent.activites','Nature des activités, principaux clients et fournisseurs, employés',80,1)}
    <div class="mgrid">${mIn('ent.forme','Forme juridique')}${mIn('ent.utilisateurs','Utilisateurs prévus')}</div>
    <label class="f" style="margin-top:8px">Méthode de comptabilité<select data-mk="ent.base" data-rr data-base>${[['ex','Comptabilité d’exercice, coût historique'],['caisse','Comptabilité de caisse'],['fisc','Base fiscale'],['perso','Personnalisée']].map(([v,l])=>`<option value="${v}"${M.ent.base===v?' selected':''}>${l}</option>`).join('')}</select></label>
    ${mTa('ent.note1','Note 1 des états financiers (modifiable)',120)}<p class="note">La NCSC 4200 exige que les informations compilées décrivent la méthode de comptabilité appliquée. Adaptez le texte à la situation du client.</p>`;
  if(k==='q')return `<h2>4. Questionnaire de fin d’exercice</h2><p class="note">Envoyez-le au client (PDF), puis inscrivez ses réponses. Les réponses « Oui » mènent souvent à un ajustement (étape 7).</p>
    <div class="row" style="margin:8px 0"><button class="sm pri" data-pdf="q">Questionnaire à envoyer au client (PDF)</button></div>
    <table class="qa stack"><thead><tr><th>Question</th><th style="width:110px">Réponse</th><th>Détails</th></tr></thead><tbody>${QS.map((q,i)=>`<tr><td>${i+1}. ${esc(q)}</td><td>${mYn('quest.q'+i+'.r')}</td><td><input data-mk="quest.q${i}.d" value="${esc(M.quest['q'+i]?.d||'')}"></td></tr>`).join('')}
    ${M.qx.map((q,i)=>`<tr><td>${QS.length+i+1}. ${esc(q.q)} <span class="pill">IA</span></td><td>${mYn('qx.'+i+'.r')}</td><td><input data-mk="qx.${i}.d" value="${esc(q.d||'')}"></td></tr>`).join('')}</tbody></table>`;
  if(k==='bv'){let D=0,K=0;const bal=d.accts.reduce((s,a)=>s+(d.cur.get(a)||0),0);M.bvOk=!d.todo&&!bal&&d.accts.length>0;saveMis();
    const rows=d.accts.map(a=>{const c=d.cur.get(a)||0,p=d.pre.get(a)||0;c>0?D+=c:K-=c;return `<tr><td><select data-map="${esc(a)}" style="min-height:32px;padding:2px 4px">${SECS.map(s=>`<option value="${s[0]}"${secOf(a)===s[0]?' selected':''}>${s[0]}</option>`).join('')}</select></td><td>${esc(a)} ${esc(accName(a))}</td><td class="num">${fmtN(d.prior?.get(a)||0)}</td><td class="num">${fmtN(p)}</td><td class="num">${fmtN(c-p)}</td><td class="num"><strong>${fmtN(c)}</strong></td></tr>`}).join('');
    return `<h2>5. Balance de vérification de travail au ${esc(d.x.fin)}</h2><p class="note">Préliminaire = livres avant ajustements; AJE = écritures d’ajustement de l’exercice; Final = base des états financiers. Débit positif, crédit négatif. La colonne Section relie chaque compte à sa feuille de travail; changez-la au besoin.</p>
    ${d.todo?`<p class="msg err">${d.todo} transaction(s) encore au compte transitoire ${esc(C.tr)} dans cet exercice : classez-les avant de finaliser.</p>`:''}
    <div class="scroll"><table class="rep"><tr class="sec"><td>Section</td><td>Compte</td><td class="num">N-1</td><td class="num">Préliminaire</td><td class="num">AJE</td><td class="num">Final</td></tr>${rows}
    <tr class="tot"><td></td><td>Total débits / crédits</td><td></td><td></td><td></td><td class="num">${fmtN(D)} / ${fmtN(K)}</td></tr></table></div><p class="${bal?'bad-b':'ok-b'}">${bal?'La balance ne balance pas : vérifiez les soldes d’ouverture.':'Débits = crédits.'}</p>`}
  if(k==='ws'){const secs=M.secs||[];if(!mSec||!secs.includes(mSec))mSec=secs[0]||'';if(!mSec)return '<h2>6. Feuilles de travail</h2><p class="note">Aucun solde dans cet exercice.</p>';
    const A=d.accts.filter(a=>secOf(a)===mSec),sg=['1','5','6','7','8','9'].includes(String(A[0]||'1')[0])?1:-1;let t=[0,0,0];
    const rows=A.map(a=>{const p=sg*(d.prior?.get(a)||0),c=sg*(d.cur.get(a)||0),pr=sg*(d.pre.get(a)||0),v=c-p,pc=p?v/Math.abs(p)*100:null,fl=Math.abs(v)>=100000&&(pc==null||Math.abs(pc)>=10);t[0]+=p;t[1]+=pr;t[2]+=c;
      return `<tr><td>${esc(a)} ${esc(accName(a))}</td><td class="num">${fmtP(p)}</td><td class="num">${fmtP(pr)}</td><td class="num">${fmtP(c-pr)}</td><td class="num"><strong>${fmtP(c)}</strong></td><td class="num${fl?' flag':''}">${fmtP(v)}</td><td class="num${fl?' flag':''}">${pc==null?'—':pc.toFixed(0)+' %'}</td></tr>`}).join('');
    const W=M.ws[mSec]||{};
    return `<h2>6. Feuilles de travail</h2><div class="steps">${secs.map(s=>`<button data-sec="${s}" aria-pressed="${s===mSec}" class="${M.ws[s]?.prep?'done':''}"><span class="dot"></span>${s} ${esc(SECN[s])}</button>`).join('')}</div>
    <h3 style="margin-top:16px">${mSec} — ${esc(SECN[mSec])} : sommaire</h3><div class="scroll"><table class="rep"><tr class="sec"><td>Compte</td><td class="num">N-1</td><td class="num">Préliminaire</td><td class="num">AJE</td><td class="num">Final</td><td class="num">Variation</td><td class="num">%</td></tr>${rows}
    <tr class="tot"><td>Total ${mSec}</td><td class="num">${fmtP(t[0])}</td><td class="num">${fmtP(t[1])}</td><td class="num">${fmtP(t[2]-t[1])}</td><td class="num">${fmtP(t[2])}</td><td class="num">${fmtP(t[2]-t[0])}</td><td></td></tr></table></div>
    <p class="note">En rouge : variations d’au moins 1 000 $ et 10 % à expliquer.</p><h3>Travaux</h3>${(PROC[mSec]||[]).map((p,i)=>mCk(`ws.${mSec}.p${i}`,esc(p),false)).join('')}
    ${mTa(`ws.${mSec}.expl`,'Explications des variations, pièces obtenues et conclusions',100)}${sign('ws.'+mSec)}`}
  if(k==='aje'){const ia=M.ia;let n=0;
    const rows=d.aje.map(e=>{n++;const ni=-e.lines.filter(([a])=>+String(a)[0]>=4).reduce((s,[,c])=>s+c,0);
      return `<tr><td class="d">${esc(e.date)}</td><td>${esc(e.ref)}</td><td>${esc(e.desc)}<div class="note">${e.lines.map(([a,c])=>`${esc(a)} ${esc(accName(a))} : ${c>0?'Dt '+fmtN(c):'Ct '+fmtN(-c)}`).join(' · ')}</div></td><td class="num">${fmtP(ni)}</td><td><label class="row" style="gap:6px"><input type="checkbox" data-mk="ajeOk.${esc(e.id)}"${M.ajeOk[e.id]?' checked':''}> Approuvée</label></td></tr>`}).join('');
    return `<h2>7. Écritures d’ajustement de fin d’exercice (AJE)</h2><p class="note">Les AJE sont des écritures de journal de type « Ajustement de fin d’exercice », datées dans l’exercice. Elles mettent à jour la balance, les feuilles de travail et les états financiers.</p>
    <div class="row" style="margin:8px 0"><button class="sm pri" id="ajeNew">Nouvelle écriture d’ajustement</button>${sampleFn?'<button class="sm" id="misIa2">Proposer les ajustements avec l’IA</button>':''}</div>
    <div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Réf.</th><th>Écriture</th><th class="num">Effet sur le bénéfice</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="5" class="empty">Aucune écriture d’ajustement pour l’instant.</td></tr>'}</tbody></table></div>
    ${ia&&ia.aje?.length?`<h3 style="margin-top:16px">Ajustements proposés par l’IA (${esc((ia.date||'').slice(0,10))})</h3><ul class="chk">${ia.aje.map((a,i)=>`<li class="warn"><div><strong>${esc(a.desc||'')}</strong><span>${esc(a.raison||'')}${(a.lignes||[]).length?' — '+a.lignes.map(l=>`${esc(l.compte)} ${l.debit?'Dt '+esc(l.debit):''}${l.credit?'Ct '+esc(l.credit):''}`).join(' · '):''}</span></div><button class="sm" data-iaje="${i}">Préparer l’écriture</button></li>`).join('')}</ul>`:''}
    ${mCk('ajeDone','Toutes les écritures d’ajustement ont été passées en revue et approuvées par la direction')}`}
  if(k==='ef'){const m=efModel(d),fa=m.pages[6].notes.find(n=>n.bl)?.bl.find(b=>typeof b!=='string');
    return `<h2>8. États financiers compilés</h2><p class="note">Format du cabinet : page titre, table des matières, rapport de mission de compilation, résultats, bénéfices non répartis, bilan et notes, montants arrondis au dollar.</p>
    <div class="mgrid">${mIn('ef.dateRapport','Date du rapport',{type:'date',rr:1})}${mIn('ef.ville','Ville',{rr:1})}${mIn('approb.prep','CPA signataire (nom)',{rr:1})}${mIn('ef.permis','Permis de CPA nº',{rr:1})}${mIn('ef.constit','Date de constitution',{type:'date',rr:1})}${mIn('ef.actions','Actions émises et payées (ex. 100 actions ordinaires)',{rr:1})}${mIn('ef.chLbl','Titre des charges à l’état des résultats',{rr:1})}</div>
    ${mTa('ent.activites','Nature des activités (note 1 : « Elle oeuvre dans… »), ex. la location d’immeubles',50,1)}
    <div class="row">${mCk('ef.arr','Arrondir au dollar')}${mCk('ef.nous','Rapport au « nous » (plusieurs associés)')}${mCk('ef.nDette','Note Dette à long terme')}${mCk('ef.nAct','Note Somme due à l’actionnaire')}</div>
    <details style="margin-top:8px"><summary>Textes des notes, méthodes d’amortissement et chiffres comparatifs</summary>${mTa('ef.statut','Note 1 en entier (laisser vide pour le texte automatique)',50,1)}${mTa('ent.note1','Note 2 : introduction',60,1)}
    ${fa&&fa.tab.length?`<table class="qa" style="margin-top:8px"><tr><th>Immobilisation</th><th>Méthode</th><th>Taux</th></tr>${fa.tab.map(r=>`<tr><td>${esc(r[0])}</td><td><input data-mk="ef.amo.${r[3]}.m" value="${esc(r[1])}" data-rr></td><td><input data-mk="ef.amo.${r[3]}.t" value="${esc(r[2])}" data-rr></td></tr>`).join('')}</table>`:''}
    ${mTa('ef.capAut','Capital-actions : texte « Autorisé » (facultatif)',40,1)}${mTa('ef.dette','Dette à long terme : modalités',50,1)}${mTa('ef.act','Somme due à l’actionnaire',40,1)}
    ${d.priorIS?'':mTa('ef.prevIS','Résultats de l’exercice précédent (un compte par ligne : numéro puis montant, débit positif, crédit négatif) — pour les chiffres comparatifs',90,1)}</details>
    <div class="row" style="margin-top:10px"><button class="sm pri" data-pdf="ef">Télécharger les états financiers (PDF)</button></div>
    <div class="paper efp" id="efPaper">${efPreview(m)}</div>${mCk('ef.revu','États financiers lus en entier et comparés à l’exercice précédent')}`}
  if(k==='fis'){const f=fsCalc(d),sumA=re=>d.accts.filter(a=>+String(a)[0]>=5&&re.test(norm(accName(a)))).reduce((s,a)=>s+(d.cur.get(a)||0),0);
    const am=sumA(/AMORTISSEMENT/),rep=Math.round(sumA(/REPAS|REPRESENTATION|DIVERTISSEMENT/)/2),pen=sumA(/AMENDE|PENALITE/),imp=sumA(/IMPOTS? SUR LE REVENU/),dons=sumA(/\bDONS?\b|BIENFAISANCE/);
    const dpa=(M.fisc.dpa||[]).map(r=>{const f0=cents(r.fnacc),ac=cents(r.acq),di=cents(r.disp),t=parseFloat(String(r.taux).replace(',','.'))/100||0,fa=parseFloat(String(r.f||'1').replace(',','.'))||1,net=ac-di,base=f0+(net>0?net*fa:net),x=Math.max(0,Math.round(base*t));return{...r,f0,ac,di,x,fin:f0+net-x,rec:f0+net<0}});
    const tDpa=dpa.reduce((s,r)=>s+r.x,0),aut=(M.fisc.autres||[]).reduce((s,r)=>s+cents(r.m),0),ri=f.cur.ni+am+rep+pen+imp+dons-tDpa+aut,tx=parseFloat(String(M.fisc.taux).replace(',','.'))||0;
    const L=(l,c,k)=>`<tr${k?` class="${k}"`:''}><td${k?'':' class="ind"'}>${l}</td><td class="num">${fmtP(c)}</td></tr>`;
    return `<h2>9. Conciliation fiscale et DPA</h2><h3>Conciliation du bénéfice net et du revenu imposable (annexe 1 / CO-17)</h3><table class="rep">${L('Bénéfice net (perte) selon les états financiers',f.cur.ni,'sub')}
      ${L('Plus : amortissement comptable',am)}${L('Plus : 50 % des repas et frais de représentation',rep)}${L('Plus : amendes et pénalités',pen)}${L('Plus : impôts sur le revenu',imp)}${L('Plus : dons (déduits séparément)',dons)}${L('Moins : déduction pour amortissement (DPA)',-tDpa)}
      ${(M.fisc.autres||[]).map((r,i)=>`<tr><td class="ind"><input data-mk="fisc.autres.${i}.l" value="${esc(r.l||'')}" placeholder="Autre ajustement"></td><td class="num"><input data-mk="fisc.autres.${i}.m" value="${esc(r.m||'')}" data-rr inputmode="decimal" style="width:120px;text-align:right"></td></tr>`).join('')}
      ${L('Revenu imposable estimé',ri,'tot')}</table><button class="sm" data-add="autres">+ Autre ajustement</button>
      <div class="row" style="margin-top:10px;align-items:flex-end">${mIn('fisc.taux','Taux combiné d’impôt (%) — facultatif',{st:'width:220px',rr:1})}${tx?`<strong>Impôt estimé : ${fmtN(Math.round(Math.max(0,ri)*tx/100))} $</strong>`:''}</div>
      <p class="note">Vérifiez les taux applicables (déduction pour petite entreprise, revenu de placement, etc.) avant de vous fier à cette estimation.</p>
      <h3 style="margin-top:16px">Tableau de la DPA (annexe 8)</h3><div class="scroll"><table class="rep"><tr class="sec"><td>Catégorie</td><td>Description</td><td class="num">FNACC début</td><td class="num">Acquisitions</td><td class="num">Dispositions</td><td class="num">Taux %</td><td class="num">Facteur 1re année</td><td class="num">DPA</td><td class="num">FNACC fin</td></tr>
      ${dpa.map((r,i)=>`<tr>${['cl','desc','fnacc','acq','disp','taux','f'].map(q=>`<td><input data-mk="fisc.dpa.${i}.${q}" value="${esc(r[q]??(q==='f'?'1':''))}" data-rr style="width:${q==='desc'?'150':'90'}px;min-height:30px;padding:2px 6px"${q!=='desc'&&q!=='cl'?' inputmode="decimal"':''}></td>`).join('')}<td class="num">${fmtN(r.x)}</td><td class="num${r.rec?' flag':''}">${fmtP(r.fin)}</td></tr>`).join('')}
      <tr class="tot"><td colspan="7">Total de la DPA</td><td class="num">${fmtN(tDpa)}</td><td></td></tr></table></div><button class="sm" data-add="dpa">+ Catégorie</button>
      <p class="note">Facteur 1re année appliqué aux acquisitions nettes : 0,5 (règle de la demi-année), 1 (aucun ajustement) ou 1,5 (incitatif à l’investissement accéléré). Vérifiez la règle en vigueur pour la date de mise en service. Un FNACC négatif (en rouge) indique une récupération d’amortissement.</p>
      <h3 style="margin-top:16px">Conciliation des bénéfices non répartis</h3><table class="rep">${L('Solde au début',f.cur.deb||0)}${L('Bénéfice net',f.cur.ni)}${L('Dividendes',f.cur.div?-f.cur.div:0)}${L('Redressements et autres',f.cur.oth)}${L('Solde à la fin',f.cur.re,'tot')}</table>
      <div class="row" style="margin-top:10px"><button class="sm" id="toGifi">Ouvrir le rapport IGRF (T2)</button></div>${mCk('fisc.ok','Conciliation fiscale, DPA et IGRF révisées')}`}
  if(k==='dec')return `<h2>10. Déclaration de la direction</h2><div class="mgrid">${mIn('decl.date','Date (habituellement celle du rapport)',{type:'date',rr:1})}</div>
    <div class="row" style="margin-top:10px"><button class="sm pri" data-pdf="dec">Lettre de déclaration (PDF)</button></div><div class="paper"><div class="pg">${decHtml()}</div></div>${mCk('decl.signee','Déclaration signée par la direction et classée au dossier')}`;
  if(k==='fin'){const done=stepDone();return `<h2>11. Achèvement et approbation</h2><ul class="chk">${STEPS.slice(0,-1).map(([s,l])=>`<li class="${done[s]?'ok':'warn'}"><div><strong>${l}</strong><span>${done[s]?'Complétée':'À compléter'}</span></div><button class="sm" data-ms="${s}">Ouvrir</button></li>`).join('')}</ul>
    <h3 style="margin-top:14px">Liste d’achèvement</h3>${FINCHK.map((p,i)=>mCk('ach.c'+i,esc(p),false)).join('')}
    <div class="row" style="margin-top:10px;align-items:flex-end">${mIn('approb.prep','Préparé par (CPA)',{st:'width:180px'})}${mIn('approb.prepDate','Date',{type:'date'})}${mIn('approb.rev','Révisé par',{st:'width:180px'})}${mIn('approb.revDate','Date',{type:'date'})}${mIn('approb.dirDate','Approbation des états financiers par la direction',{type:'date'})}</div>
    <div class="row" style="margin-top:12px">${MIS.statut==='terminée'?'<button id="misReopen">Rouvrir la mission</button>':'<button class="pri" id="misDone">Terminer la mission</button>'}<button class="sm" id="misToClose">Fermer l’exercice (Paramètres)</button><button class="sm danger" id="misDel">Supprimer le dossier de mission</button></div>
    <p class="note">Une fois la mission terminée, fermez l’exercice pour verrouiller les livres et reporter les soldes à l’exercice suivant.</p>`}
  return ''}

/* --- événements --- */
$('tMis').addEventListener('input',e=>{const p=e.target.dataset.mk;if(!p||!MIS||e.target.type==='checkbox'||e.target.type==='radio'||e.target.tagName==='SELECT')return;sp(MIS,p,e.target.value);saveMis()});
$('tMis').addEventListener('change',async e=>{const t=e.target;if(!MIS)return;
  if(t.dataset.map){if(t.value===secAuto(t.dataset.map))delete MIS.map[t.dataset.map];else MIS.map[t.dataset.map]=t.value;saveMis();renderStep();return}
  const p=t.dataset.mk;if(!p)return;const v=t.type==='checkbox'?t.checked:t.value;if(t.type==='radio'&&!t.checked)return;sp(MIS,p,v);
  if(t.dataset.base!=null&&NOTE1[v])MIS.ent.note1=NOTE1[v];saveMis();if(t.dataset.rr!=null){const y=window.scrollY;await renderMis();window.scrollTo(0,y)}});
$('tMis').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='misNew'){b.disabled=true;$('misMsg').textContent='Création du dossier…';const x=curEx();MIS=newMis(x);if(C.notes)MIS.ent.activites=C.notes;MIS.ef.dateRapport='';mStep='acc';
    try{await misCalc()}catch(err){}saveMis();await renderMis();$('misMsg').textContent='Dossier créé : toutes les étapes sont prêtes.'+(sampleFn?' Analyse de la balance par l’IA…':'');if(sampleFn)iaMis();return}
  if(b.dataset.ms){mStep=b.dataset.ms;await renderMis();navPush();return}
  if(b.dataset.sec){mSec=b.dataset.sec;renderStep();return}
  if(b.dataset.add==='dpa'){MIS.fisc.dpa.push({cl:'',desc:'',fnacc:'',acq:'',disp:'',taux:'',f:'1'});saveMis();renderStep();return}
  if(b.dataset.add==='autres'){MIS.fisc.autres.push({l:'',m:''});saveMis();renderStep();return}
  if(b.dataset.pdf){misPdf(b.dataset.pdf,b);return}
  if(b.id==='misEfPdf'){misPdf('ef',b);return}if(b.id==='misWpPdf'){misPdf('wp',b);return}
  if(b.id==='misIa'||b.id==='misIa2'){iaMis();return}
  if(b.id==='ajeNew'){const x=curEx();const n=(LED||[]).filter(e=>e.aje&&e.date>=x.deb&&e.date<=x.fin).length+1;setTab('je');jeOpen({ref:'AJE-'+String(n).padStart(2,'0'),date:x.fin,type:'aje',desc:''});return}
  if(b.dataset.iaje!=null){const a=MIS.ia.aje[+b.dataset.iaje],x=curEx();const n=(LED||[]).filter(e=>e.aje&&e.date>=x.deb&&e.date<=x.fin).length+1;
    const lines=(a.lignes||[]).map(l=>({a:String(l.compte||''),d:Math.round((+l.debit||0)*100),c:Math.round((+l.credit||0)*100)}));setTab('je');
    jeOpen({ref:'AJE-'+String(n).padStart(2,'0'),date:x.fin,type:'aje',desc:String(a.desc||'').slice(0,120),lines:lines.length?lines:[{},{}]});
    $('jeErr').textContent=lines.some(l=>l.a&&!PLAN.some(p=>p[0]===l.a))?'Un compte proposé n’existe pas au plan : choisissez-en un autre ou créez-le.':'Vérifiez les comptes et les montants, puis enregistrez.';return}
  if(b.id==='toGifi'){REP='gifi';setTab('rep');document.querySelectorAll('[data-r]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.r==='gifi'));runRep(true);return}
  if(b.id==='misDone'){MIS.statut='terminée';MIS.termineLe=new Date().toISOString();saveMis();renderMis();return}
  if(b.id==='misReopen'){MIS.statut='en cours';saveMis();renderMis();return}
  if(b.id==='misToClose'){setTab('set');$('yearEnd').scrollIntoView({behavior:'smooth',block:'center'});return}
  if(b.id==='misDel'||b.id==='misCancel')confirm2(b,'',async()=>{try{if(local)delete(LOCAL.mis||{})[C.id+'/'+C.exCur];else await db.collection('clients').doc(C.id).collection('missions').doc(C.exCur).delete();MIS=null;renderMis()}catch(err){b.textContent='Erreur'}})});

/* --- IA --- */
async function iaMis(){if(!sampleFn||!MIS)return;const say=t=>$('misMsg').textContent=t;say('L’IA analyse la balance de l’exercice…');
  try{const d=await misCalc();const bv=d.accts.map(a=>`${a} ${accName(a)} [${secOf(a)}] | N-1 ${((d.prior?.get(a)||0)/100).toFixed(2)} | N ${((d.cur.get(a)||0)/100).toFixed(2)}`).join('\n');
    const qa=QS.map((q,i)=>MIS.quest['q'+i]?.r?`- ${q} → ${MIS.quest['q'+i].r} ${MIS.quest['q'+i].d||''}`:'').filter(Boolean).join('\n');
    const r=await sampleFn.json(`Tu es un CPA québécois qui prépare une mission de compilation (NCSC 4200) pour ${C.nom}, exercice du ${d.x.deb} au ${d.x.fin}.
Balance de vérification (débit positif, crédit négatif; [section de feuille de travail]) :
${bv}
${d.todo?`Attention : ${d.todo} transactions sont encore au compte transitoire ${C.tr}.`:''}
Notes du dossier : ${C.notes||'aucune'}
Réponses du client au questionnaire :
${qa||'aucune pour l’instant'}
Plan comptable disponible :
${PLAN.filter(([n,t])=>!isHeader(n,t)).map(p=>p.join(' ')).join('\n')}

1) Propose les écritures d’ajustement de fin d’exercice probables (amortissement, frais payés d’avance, charges à payer dont les honoraires de compilation, reclassements de soldes anormaux, salaire ou dividende de l’actionnaire, TPS/TVQ, impôts). Utilise uniquement des numéros de comptes du plan. Mets un montant seulement s’il se calcule à partir des données; sinon montant 0 et explique ce qu’il faut obtenir.
2) Liste au plus 8 questions précises à poser au client, qui ne répètent pas le questionnaire standard.
3) Pour chaque section qui présente une variation importante, une explication courte des causes probables à confirmer.
Réponds uniquement en JSON : {"ajustements":[{"desc":"","raison":"","lignes":[{"compte":"","debit":0,"credit":0}]}],"questions":[""],"variations":{"A":""}}`,{modelTier:'complex'});
    MIS.ia={date:new Date().toISOString(),aje:(r?.ajustements||[]).slice(0,15)};
    const known=new Set(MIS.qx.map(q=>q.q));(r?.questions||[]).slice(0,8).forEach(q=>{q=String(q||'').trim();if(q&&!known.has(q))MIS.qx.push({q,r:'',d:''})});
    Object.entries(r?.variations||{}).forEach(([s,t])=>{if(SECN[s]&&t){MIS.ws[s]=MIS.ws[s]||{};if(!MIS.ws[s].expl)MIS.ws[s].expl='[Proposé par l’IA — à confirmer] '+String(t)}});
    saveMis();await renderMis();say(`Analyse terminée : ${MIS.ia.aje.length} ajustement(s) proposé(s) (étape 7), ${MIS.qx.length} question(s) ajoutée(s) au questionnaire (étape 4), explications des variations dans les feuilles de travail (étape 6). Tout est à valider.`)}
  catch(e){say('Analyse par l’IA impossible pour le moment. Le dossier reste complet; vous pourrez relancer l’analyse.')}}

/* --- PDF --- */
async function pdfOf(root,file){if(!downloads)throw{code:'nodl'};
  if(!window.jspdf)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');if(!window.jspdf.jsPDF.API.autoTable)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
  const{jsPDF}=window.jspdf;const doc=new jsPDF({unit:'pt',format:'letter'});const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),X=60,TW=W-2*X;
  const cl=t=>String(t||'').replace(/[   ]/g,' ').replace(/[✓✗→⚠]/g,'').replace(/[’‘]/g,"'").replace(/[“”«»]/g,'"').replace(/[–—]/g,'-').replace(/œ/g,'oe').replace(/Œ/g,'OE').replace(/…/g,'...').replace(/\s+/g,' ').trim();
  let y=64;const room=n=>{if(y+n>H-60){doc.addPage();y=64}};const foots=[];
  [...root.children].forEach((pg,pi)=>{if(pi>0){doc.addPage();y=64}const p0=doc.getNumberOfPages();
    const walk=el=>{for(const n of el.children){const tg=n.tagName,c=n.classList.contains('c');
      if(tg==='TABLE'){const ncol=Math.max(...[...n.rows].map(r=>[...r.cells].reduce((s,x)=>s+x.colSpan,0)));
        const body=[...n.rows].map(r=>{const k=r.className;return[...r.cells].map(x=>({content:cl(x.querySelector('input,select')?.value??x.textContent),colSpan:x.colSpan,styles:{halign:x.classList.contains('num')?'right':'left',fontStyle:/sec|grp|sub|tot/.test(k)?'bold':'normal',cellPadding:{top:2.5,bottom:2.5,left:x.classList.contains('ind')?16:4,right:4},fillColor:/sec/.test(k)&&!n.classList.contains('fs')?[238,241,246]:false}}))});
        const fs=n.classList.contains('fs');doc.autoTable({startY:y,body,theme:'plain',margin:{left:fs?X+30:X,right:fs?X+30:X},styles:{fontSize:fs?9.5:8.5,textColor:20},columnStyles:fs?{1:{cellWidth:90},2:{cellWidth:90}}:{},
          didDrawCell:dd=>{const k=n.rows[dd.row.index]?.className||'';if(dd.column.index===0&&ncol>1)return;if(/tot/.test(k)&&(dd.cell.raw.content||'')!==''){doc.setDrawColor(0);doc.setLineWidth(.7);doc.line(dd.cell.x+4,dd.cell.y,dd.cell.x+dd.cell.width,dd.cell.y);doc.line(dd.cell.x+4,dd.cell.y+dd.cell.height-1,dd.cell.x+dd.cell.width,dd.cell.y+dd.cell.height-1);doc.line(dd.cell.x+4,dd.cell.y+dd.cell.height+1,dd.cell.x+dd.cell.width,dd.cell.y+dd.cell.height+1)}else if(/sub/.test(k)&&(dd.cell.raw.content||'')!==''){doc.setDrawColor(0);doc.setLineWidth(.5);doc.line(dd.cell.x+4,dd.cell.y,dd.cell.x+dd.cell.width,dd.cell.y)}}});
        y=doc.lastAutoTable.finalY+12;continue}
      if(tg==='H1'||tg==='H2'||tg==='H3'){const sz=tg==='H1'?15:tg==='H2'?12.5:11;room(sz*2.4);y+=tg==='H3'?6:4;doc.setFont('helvetica','bold');doc.setFontSize(sz);const L=doc.splitTextToSize(cl(n.textContent),TW);doc.text(L,c?W/2:X,y,{align:c?'center':'left'});y+=L.length*sz*1.25+4;continue}
      if(n.classList.contains('sig')){room(56);y+=30;doc.setDrawColor(0);doc.setLineWidth(.6);doc.line(X,y,X+220,y);doc.setFont('helvetica','normal');doc.setFontSize(9);const L=n.innerHTML.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').split('\n').map(x=>cl(x.replace(/&amp;/g,'&'))).filter(Boolean);doc.text(L,X,y+12);y+=L.length*11+16;continue}
      if(tg==='P'||tg==='LI'||tg==='LABEL'){const t=cl(n.textContent);if(!t)continue;const it=n.classList.contains('i'),b=!!n.querySelector('strong')&&cl(n.querySelector('strong').textContent)===t;doc.setFont('helvetica',b?'bold':it?'italic':'normal');doc.setFontSize(10);
        const pre=tg==='LI'?(n.parentElement.tagName==='OL'?([...n.parentElement.children].indexOf(n)+1)+'. ':'- '):'';const ind=tg==='LI'?14:0;const L=doc.splitTextToSize(pre+t,TW-ind);room(L.length*13+6);doc.text(L,c?W/2:X+ind,y+9,{align:c?'center':'left'});y+=L.length*13+7;continue}
      if(tg==='DIV'&&!n.children.length){const h=parseInt(n.style.height)||0;if(h){y+=h*0.75;continue}}
      if(n.children.length)walk(n)}};
    walk(pg);foots.push([p0,doc.getNumberOfPages(),pg.dataset.foot||'']);});
  const nP=doc.getNumberOfPages();for(let i=1;i<=nP;i++){doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(120);
    const f=foots.find(([a,b])=>i>=a&&i<=b);if(f&&f[2])doc.text(cl(f[2]),W/2,H-28,{align:'center'});doc.text(`${cl(C.nom)} · ${i} / ${nP}`,W-X,H-28,{align:'right'});doc.setTextColor(0)}
  await downloads.save({filename:file.replace(/[^\w.-]+/g,'_'),data:new Uint8Array(doc.output('arraybuffer'))})}
function wpHtml(d){const M=MIS,pg=(t,b,f='')=>`<div class="pg"${f?` data-foot="${esc(f)}"`:''}><h2>${t}</h2>${b}</div>`,ans=v=>esc(v||'—'),done=stepDone(),nom=esc(C.nom);
  const so=o=>`<p>Préparé par : ${esc(o?.prep||'____')} le ${esc(o?.prepD||'____')} · Révisé par : ${esc(o?.rev||'____')} le ${esc(o?.revD||'____')}</p>`;
  let h=`<div class="pg"><div style="height:100px"></div><h1 class="c">${nom}</h1><p class="c">Dossier de travail — mission de compilation (NCSC 4200)</p><p class="c">Exercice du ${dLong(M.deb)} au ${dLong(M.fin)}</p><div style="height:40px"></div>
    <h3>Index</h3><table class="rep">${STEPS.map(([k,l])=>`<tr><td>${l}</td><td class="num">${done[k]?'Complétée':'À compléter'}</td></tr>`).join('')}</table></div>`;
  h+=pg('1. Acceptation ou maintien',`<table class="rep"><tr class="sec"><td>Point</td><td>Réponse</td><td>Commentaire</td></tr>${ACC.map((q,i)=>`<tr><td>${esc(q)}</td><td>${ans(M.acc['q'+i])}</td><td>${esc(M.acc['c'+i]||'')}</td></tr>`).join('')}</table><p>Indépendance : ${M.indep==='non'?'non indépendant'+(M.indepRaison?' ('+esc(M.indepRaison)+')':''):'indépendant'}</p>${so(M.acc)}`);
  h+=`<div class="pg"><h2>2. Lettre de mission</h2>${letHtml()}<p>Statut : ${M.lettre.signee?'signée et classée':'non signée'}</p></div>`;
  h+=pg('3. Entité et méthode de comptabilité',`<h3>Activités</h3><p>${ans(M.ent.activites)}</p><p>Forme juridique : ${esc(M.ent.forme)}</p><p>Utilisateurs prévus : ${esc(M.ent.utilisateurs)}</p><h3>Note 1</h3><p>${esc(M.ent.note1)}</p>`);
  h+=pg('4. Questionnaire de fin d’exercice',`<table class="rep"><tr class="sec"><td>Question</td><td>Réponse</td><td>Détails</td></tr>${QS.map((q,i)=>`<tr><td>${i+1}. ${esc(q)}</td><td>${ans(M.quest['q'+i]?.r)}</td><td>${esc(M.quest['q'+i]?.d||'')}</td></tr>`).join('')}${M.qx.map((q,i)=>`<tr><td>${QS.length+i+1}. ${esc(q.q)}</td><td>${ans(q.r)}</td><td>${esc(q.d||'')}</td></tr>`).join('')}</table>`);
  h+=pg('5. Balance de vérification de travail',`<table class="rep"><tr class="sec"><td>Sect.</td><td>Compte</td><td class="num">N-1</td><td class="num">Préliminaire</td><td class="num">AJE</td><td class="num">Final</td></tr>${d.accts.map(a=>{const c=d.cur.get(a)||0,p=d.pre.get(a)||0;return `<tr><td>${secOf(a)}</td><td>${esc(a)} ${esc(accName(a))}</td><td class="num">${fmtN(d.prior?.get(a)||0)}</td><td class="num">${fmtN(p)}</td><td class="num">${fmtN(c-p)}</td><td class="num">${fmtN(c)}</td></tr>`}).join('')}</table>`);
  (M.secs||[]).forEach(s=>{const A=d.accts.filter(a=>secOf(a)===s),sg=['1','5','6','7','8','9'].includes(String(A[0]||'1')[0])?1:-1,W=M.ws[s]||{};
    h+=pg(`6. Feuille ${s} — ${esc(SECN[s])}`,`<table class="rep"><tr class="sec"><td>Compte</td><td class="num">N-1</td><td class="num">Préliminaire</td><td class="num">AJE</td><td class="num">Final</td><td class="num">Variation</td></tr>${A.map(a=>{const p=sg*(d.prior?.get(a)||0),c=sg*(d.cur.get(a)||0),pr=sg*(d.pre.get(a)||0);return `<tr><td>${esc(a)} ${esc(accName(a))}</td><td class="num">${fmtP(p)}</td><td class="num">${fmtP(pr)}</td><td class="num">${fmtP(c-pr)}</td><td class="num">${fmtP(c)}</td><td class="num">${fmtP(c-p)}</td></tr>`}).join('')}</table>
      <h3>Travaux</h3><ul>${(PROC[s]||[]).map((p,i)=>`<li>[${W['p'+i]?'X':' '}] ${esc(p)}</li>`).join('')}</ul><h3>Explications et conclusions</h3><p>${ans(W.expl)}</p>${so(W)}`)});
  h+=pg('7. Écritures d’ajustement',`<table class="rep"><tr class="sec"><td>Réf.</td><td>Compte</td><td class="num">Débit</td><td class="num">Crédit</td></tr>${d.aje.map(e=>`<tr class="grp"><td>${esc(e.ref)}</td><td colspan="3">${esc(e.date)} — ${esc(e.desc)} ${M.ajeOk[e.id]?'(approuvée)':'(à approuver)'}</td></tr>${e.lines.map(([a,c])=>`<tr><td></td><td>${esc(a)} ${esc(accName(a))}</td><td class="num">${c>0?fmtN(c):''}</td><td class="num">${c<0?fmtN(-c):''}</td></tr>`).join('')}`).join('')||'<tr><td colspan="4">Aucune écriture d’ajustement.</td></tr>'}</table>`);
  const tmp=document.createElement('div');tmp.innerHTML=stepHtml('fis',d);tmp.querySelectorAll('button,.note,label').forEach(x=>x.remove());
  h+=`<div class="pg"><h2>9. Conciliation fiscale et DPA</h2>${[...tmp.querySelectorAll('h3,table')].map(x=>x.outerHTML).join('')}</div>`;
  h+=`<div class="pg"><h2>10. Déclaration de la direction</h2>${decHtml()}<p>Statut : ${M.decl.signee?'signée et classée':'non signée'}</p></div>`;
  h+=pg('11. Achèvement',`<ul>${FINCHK.map((p,i)=>`<li>[${M.ach?.['c'+i]?'X':' '}] ${esc(p)}</li>`).join('')}</ul><p>Préparé par : ${esc(M.approb.prep||'____')} le ${esc(M.approb.prepDate||'____')} · Révisé par : ${esc(M.approb.rev||'____')} le ${esc(M.approb.revDate||'____')}</p><p>États financiers approuvés par la direction le ${esc(M.approb.dirDate||'____')}</p><p>Statut de la mission : ${esc(M.statut)}</p>`);
  return h}
async function misPdf(kind,btn){const say=t=>$('misMsg').textContent=t;if(!downloads){say('Téléchargement indisponible dans cette vue.');return}btn.disabled=true;say('Préparation du PDF…');
  try{const root=document.createElement('div');let name=C.nom+'_';const fy=MIS.fin;
    if(kind==='let'){root.innerHTML=`<div class="pg">${letHtml()}</div>`;name+='Lettre_de_mission_'+fy}
    else if(kind==='dec'){root.innerHTML=`<div class="pg">${decHtml()}</div>`;name+='Declaration_de_la_direction_'+fy}
    else if(kind==='q'){root.innerHTML=`<div class="pg"><h1>${esc(C.nom)}</h1><h2>Questionnaire de fin d’exercice — exercice clos le ${dLong(MIS.fin)}</h2><p>Merci de répondre à chaque question et de joindre les documents demandés.</p><table class="rep"><tr class="sec"><td>Question</td><td>Oui / Non</td><td>Détails</td></tr>${[...QS,...MIS.qx.map(q=>q.q)].map((q,i)=>`<tr><td>${i+1}. ${esc(q)}</td><td>${esc((i<QS.length?MIS.quest['q'+i]?.r:MIS.qx[i-QS.length]?.r)||'')}</td><td>${esc((i<QS.length?MIS.quest['q'+i]?.d:MIS.qx[i-QS.length]?.d)||'')}</td></tr>`).join('')}</table><div class="sig">Signature de la direction et date</div></div>`;name+='Questionnaire_'+fy}
    else{const d=await misCalc();if(kind==='ef'){await efPdf(efModel(d),name+'Informations_financieres_'+fy+'.pdf');say('PDF enregistré.');btn.disabled=false;return}else{root.innerHTML=wpHtml(d);name+='Dossier_de_travail_'+fy}}
    await pdfOf(root,name+'.pdf');say('PDF enregistré.')}
  catch(e){say(e?.code==='declined'?'Téléchargement annulé.':'Création du PDF impossible.')}btn.disabled=false}

$('perAll').onchange=loadPeriods;$('jeAll').onchange=renderJe;


