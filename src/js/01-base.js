const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
const money=new Intl.NumberFormat('fr-CA',{style:'currency',currency:'CAD'});
const fmt=c=>money.format(c/100);
const AMBIG=/\b(INTERAC|VIREMENT|VIR|DEPOT|DEP|TRANSFERT|TRANSFER|E-TRANSFER|ETRANSFER|RETRAIT|GAB|DAB|ATM|CHEQUE|CHQ|PAIEMENT|PMT|PAIE|TRF|TFR)\b/;
const MOISN=['janv.','févr.','mars','avr.','mai','juin','juill.','août','sept.','oct.','nov.','déc.'];
const moisLbl=m=>{const[y,mm]=String(m||'').split('-');return mm?`${MOISN[+mm-1]} ${y}`:'—'};

/* Catégories : retrouvent le bon compte dans n'importe quel plan */
const isTr=t=>t.st==='transit'||(!!C&&!!C.tr&&t.acct===C.tr);
/* À classer « maintenant » : recalculé avec les règles actuelles (le chiffre enregistré avec la période peut dater d’avant une règle). */
/* « À classer » = jamais classée (st transit). Une transaction mise volontairement au compte transitoire est classée, mais reste « à régulariser ». */
/* « à classer » : jamais classées, et suggestions de l'IA pas encore confirmées */
const aCl=t=>t.st==='transit'||t.st==='suggere';
const enTr=t=>t.st!=='transit'&&!!C&&!!C.tr&&t.acct===C.tr;
const todoNow=p=>{if(!Array.isArray(p.tx))return +p.todo||0;const L=p.tx.map(t=>{const c={...t};try{classify(c,p.src)}catch(e){}return c});p.trn=L.filter(enTr).length;return p.todo=L.filter(aCl).length};
const CAT={carb:/CARBURANT|ESSENCE|\bGAZ\b|FUEL|COMBUSTIBLE|VEHICULE/,elec:/ELECTRICITE|HYDRO|ENERGIE|CHAUFFAGE|SERVICES PUBLICS/,tel:/TELECOM|TELEPHON|INTERNET|CELLULAIRE|COMMUNICATION/,fb:/FRAIS BANC|FRAIS DE BANQUE|FRAIS DE SERVICE|BANK/,int:/INTERET|FRAIS FINANCIERS/,rep:/REPAS|REPRESENTATION|DIVERTISSEMENT/,log:/LOGICIEL|ABONNEMENT|INFORMATIQUE/,four:/FOURNITURES? DE BUREAU|PAPETERIE|FRAIS DE BUREAU|^FOURNITURES?$/,ass:/ASSURANCE(?!S?[- ]?EMPLOI)(?!.*A PAYER)/,imm:/IMMATRICUL|PERMIS|LICENCE/,veh:/ENTRETIEN.*VEHICULE|VEHICULE|DEPENSES? (DE |D')?(VEHICULE|AUTOMOBILE)|FRAIS DE VEHICULE|AUTOMOBILE/,pub:/PUBLICITE|MARKETING|PROMOTION/,ach:/MATERIAUX|^ACHATS?$|^ACHATS? DE MARCHANDISES|PETITS? (EQUIPEMENTS|OUTILS)/};
const BASE=[["PETRO-CANADA","carb",1],["PETRO CANADA","carb",1],["ESSO","carb",1],["SHELL","carb",1],["ULTRAMAR","carb",1],["COUCHE-TARD","carb",1],["CREVIER","carb",1],["IRVING","carb",1],["HYDRO-QUEBEC","elec",1],["HYDRO QUEBEC","elec",1],["ENERGIR","elec",1],["VIDEOTRON","tel",1],["BELL CANADA","tel",1],["BELL MOBILITE","tel",1],["ROGERS","tel",1],["FIDO","tel",1],["TELUS","tel",1],["KOODO","tel",1],["FRAIS MENSUELS","fb",0],["FRAIS DE SERVICE","fb",0],["FRAIS BANCAIRES","fb",0],["FRAIS D'UTILISATION","fb",0],["INTERETS","int",0],["TIM HORTONS","rep",1],["MCDONALD","rep",1],["STARBUCKS","rep",1],["UBER EATS","rep",1],["ADOBE","log",1],["MICROSOFT","log",1],["GOOGLE","log",1],["INTUIT","log",1],["ZOOM","log",1],["BUREAU EN GROS","four",1],["STAPLES","four",1],["INTACT","ass",0],["DESJARDINS ASSURANCES","ass",0],["LA CAPITALE","ass",0],["BELAIR","ass",0],["SAAQ","imm",0],["CANADIAN TIRE","veh",1],["FACEBK","pub",1],["META ADS","pub",1],["PIONEER", "carb", 1],["SONIC", "carb", 1],["HARNOIS", "carb", 1],["OLCO", "carb", 1],["GLOBAL FUEL", "carb", 1],["CHEVRON", "carb", 1],["A&W", "rep", 1],["SUBWAY", "rep", 1],["BURGER KING", "rep", 1],["WENDY", "rep", 1],["KFC", "rep", 1],["HARVEY", "rep", 1],["POULET FRIT", "rep", 1],["ST-HUBERT", "rep", 1],["ST HUBERT", "rep", 1],["SECOND CUP", "rep", 1],["VAN HOUTTE", "rep", 1],["DUNKIN", "rep", 1],["PIZZA", "rep", 1],["SUSHI", "rep", 1],["RESTAURANT", "rep", 1],["RESTO ", "rep", 1],["BISTRO", "rep", 1],["BRASSERIE", "rep", 1],["CAFE ", "rep", 1],["BOULANGERIE", "rep", 1],["DOORDASH", "rep", 1],["SKIP THE DISHES", "rep", 1],["SKIPTHEDISHES", "rep", 1],["TIM HORTON", "rep", 1],["DOMINO", "rep", 1],["BENNY", "rep", 1],["CHEZ CORA", "rep", 1],["CORA ", "rep", 1],["MCDO", "rep", 1],["POPEYES", "rep", 1],["DAIRY QUEEN", "rep", 1],["PANERA", "rep", 1],["THAI EXPRESS", "rep", 1],["MANCHU WOK", "rep", 1],["BOSTON PIZZA", "rep", 1],["SCORES", "rep", 1],["LA CAGE", "rep", 1],["DEL FRISCO", "rep", 1],["CHIPOTLE", "rep", 1],["PIZZA HUT", "rep", 1],["PIZZERIA", "rep", 1],["SHAWARMA", "rep", 1],["FRITE ALORS", "rep", 1],["LAFLEUR", "rep", 1],["VALENTINE", "rep", 1],["BEST BUY", "four", 1],["BESTBUY", "four", 1],["STAPLES", "four", 1],["BUREAU EN GROS", "four", 1],["DOLLARAMA", "four", 1],["COGECO", "tel", 1],["EBOX", "tel", 1],["VIRGIN PLUS", "tel", 1],["VIRGIN MOBILE", "tel", 1],["FREEDOM MOBILE", "tel", 1],["PUBLIC MOBILE", "tel", 1],["CHATR", "tel", 1],["OXIO", "tel", 1],["FRAIS VIREMENT INTERAC", "fb", 0],["FRAIS INTERAC", "fb", 0],["FRAIS D'ADMINISTRATION", "fb", 0],["FRAIS DE TRANSACTION", "fb", 0],["FRAIS MENSUEL", "fb", 0],["FRAIS FIXES", "fb", 0],["FRAIS DE TENUE", "fb", 0],["FRAIS GUICHET", "fb", 0],["FRAIS ATM", "fb", 0],["FRAIS DE RETRAIT", "fb", 0],["FRAIS CHEQUE", "fb", 0],["FRAIS PAIEMENT", "fb", 0],["FRAIS POUR", "fb", 0],["FRAIS D'OPERATION", "fb", 0],["SERVICE CHARGE", "fb", 0],["MONTHLY FEE", "fb", 0],["NSF", "fb", 0],["APPLE.COM", "log", 1],["DROPBOX", "log", 1],["CANVA", "log", 1],["OPENAI", "log", 1],["CHATGPT", "log", 1],["ANTHROPIC", "log", 1],["CLAUDE.AI", "log", 1],["QUICKBOOKS", "log", 1],["WIX", "log", 1],["GODADDY", "log", 1],["NAMECHEAP", "log", 1],["SLACK", "log", 1],["NOTION", "log", 1],["ZOOM.US", "log", 1],["DOCUSIGN", "log", 1],["GOOGLE ADS", "pub", 1],["GOOGLE *ADS", "pub", 1],["TIKTOK ADS", "pub", 1],["LINKEDIN ADS", "pub", 1]].map(([p,c,t])=>({p:norm(p),c,t:!!t}));
const DEF_PLAN=`1000 ACTIF
1020 Trans. au comptant à déposer
1030 Retraits d'encaisse
1040 Compte transitoire
1050 Petite caisse
1055 Compte d'épargne
1060 Compte courant
1065 Compte courant (2e compte)
1067 Compte bancaire en devises US
1088 Paiements clients en ligne
1100 Investissements
1200 Comptes clients
1205 Provision pour créances douteuses
1210 Autres comptes à recevoir
1220 Avances et prêts
1250 Impôts sur le revenu à recevoir
1300 Achats prépayés
1310 Biens et services non facturés
1320 Charges prépayées
1325 Taxes TPS/TVQ à recevoir
1520 Stock A
1530 Stock B
1540 Stock C
1810 Améliorations locatives
1820 Équipement et matériel
1825 Amortissement cumulé - équipement et matériel
1840 Matériel roulant
1845 Amortissement cumulé - matériel roulant
1910 Logiciel ordinateur
1920 Achalandage
1930 Frais de constitution
2000 PASSIF
2100 Comptes fournisseurs
2115 Salaires à payer
2120 Emprunt bancaire - portion courante
2125 DAS à payer
2130 Taxes TPS/TVQ à payer
2133 Visa à payer
2134 MasterCard à payer
2136 Marge de crédit
2140 Autres cartes de crédit à payer
2160 Impôts sur les sociétés à payer
2170 Vacances à payer
2180 Assurance-emploi à payer
2185 RPC à payer
2190 Impôt fédéral à payer
2200 RRQ à payer
2205 Impôt du Québec à payer
2210 FSSQ à payer
2212 RQAP à payer
2230 CNESST à payer
2234 Chg 1 à payer définie par usager
2235 Chg 2 à payer définie par usager
2236 Chg 3 à payer définie par usager
2237 Chg 4 à payer définie par usager
2238 Chg 5 à payer définie par usager
2240 Retenue A à payer
2250 Retenue B à payer
2260 Retenue C à payer
2270 Retenue D à payer
2280 Retenue E à payer
2310 TPS/TVH perçue sur les ventes
2315 TPS/TVH payée sur les achats
2340 TVQ perçue sur les ventes
2345 TVQ payée sur les achats
2460 Ventes prépayées/Acomptes
2465 Marchandises reçues - non facturées
2620 Emprunts bancaires
2630 Hypothèque à payer
2640 Avances de l'actionnaire
3000 CAPITAUX PROPRES
3010 Capital-actions
3560 Bénéfices non répartis - exercices précédents
3580 Dividendes
4000 PRODUITS
4200 Ventes
4220 Retours sur ventes
4240 Paiement anticipé et remise sur ventes
4420 Produit de transport
4425 Gains/pertes si facturés : BL
4428 Gains/pertes si facturés : BR
4440 Revenus d'intérêts
4460 Produits divers
5000 CHARGES
5020 Petits équipements
5030 Location d'équipements
5040 Frais de carburant
5100 Écart des prix de stock
5120 Coûts de l'assemblage des articles
5130 Radiation d'ajustement
5140 Coûts de transfert
5190 Sous-contrats
5195 Frais de voyage
5200 Achats
5220 Retours sur achats
5240 Paiement anticipé et remise sur achats
5300 Frais de transport
5410 Salaires et traitements
5420 Charge de A-E
5425 Charge du RQAP
5430 Charge du RRC
5440 Charge CNESST
5450 Charge du RRQ
5455 Charge du FSSQ
5464 Chg 1 à débiter déf. par usager
5465 Chg 2 à débiter déf. par usager
5466 Chg 3 à débiter déf. par usager
5467 Chg 4 à débiter déf. par usager
5468 Chg 5 à débiter déf. par usager
5470 Avantages sociaux
5610 Frais comptables et juridiques
5615 Publicité et promotions
5620 Créances irrécouvrables
5625 Frais et licences d'affaires
5640 Courrier et frais postaux
5645 Frais de carte de crédit
5660 Amortissement de l'exercice
5680 Impôts sur le revenu
5685 Assurance
5690 Intérêts et frais bancaires
5700 Fournitures de bureau
5705 Frais de bureau
5720 Impôts fonciers
5750 Gains/pertes de change réalisés
5760 Loyer
5765 Réparations et entretien
5780 Téléphone
5784 Frais de représentation
5790 Uniformes
5898 Frais de paiement en ligne`;

let db=null,sampleFn=null,downloads=null,local=false;
let SEL=new Set(),idFilter=null,PREV=[],AIITEMS=[];let CLIENTS=[],C=null,PLAN=[],OPTS='',P=null,filter='todo',tab='home',parsed=null,toastT=null,seq=0;
const LOCAL={clients:{},periodes:{}};

