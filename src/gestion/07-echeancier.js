/* ---------- échéancier du cabinet ---------- */
const ymd=d=>d.toISOString().slice(0,10),fMois=(y,m)=>new Date(Date.UTC(y,m,0));
function plusMois(fe,n){const[y,m,d]=fe.split('-').map(Number),fin=fMois(y,m).getUTCDate()===d;return fin?ymd(fMois(y,m+n)):ymd(new Date(Date.UTC(y,m-1+n,Math.min(d,fMois(y,m+n).getUTCDate()))))}
/* Les obligations ne dépendent que de la fiche : cache par client, invalidé dès que la fiche change */
const OBC=new Map();function obligations(c,y1,y2){const sig=JSON.stringify(c)+'|'+y1+'|'+y2,h=OBC.get(c.id);if(h&&h.sig===sig)return h.out;const out=obligations0(c,y1,y2);OBC.set(c.id,{sig,out});return out}
function obligations0(c,y1,y2){const out=[],st=c.statut||'actif';if(st==='inactif'||st==='prospect')return out;const add=(cle,type,titre,date,info)=>out.push({cle,type,titre,date,info,client_id:c.id});
  const mmdd=c.fin_exercice||'12-31';
  for(let y=y1-1;y<=y2;y++){
    if(c.type!=='particulier'){const fe=`${y}-${mmdd}`;
      if(c.tps_tvq!==false){const pas=c.frequence==='mensuelle'?1:c.frequence==='trimestrielle'?3:12,M=+String(c.tps_fin_exercice||'').slice(0,2)||(pas===1?12:0);if(M)
        for(let m=1;m<=12;m++){if(pas>1&&((m-M)%pas+pas)%pas!==0)continue;const fin=ymd(fMois(y,m));const ech=ymd(pas===12?fMois(y,m+3):fMois(y,m+1));add('tps:'+fin,'TPS/TVQ','Déclaration et paiement de TPS/TVQ',ech,`Période se terminant le ${dl(fin)}`)}}
      if(societe(c)){if(!c.checklist?.sansSolde){add('soldeqc:'+fe,'Impôt','Paiement du solde d’impôt — Québec',plusMois(fe,2),`Exercice terminé le ${dl(fe)} (2 mois)`);
        add('soldefed:'+fe,'Impôt','Paiement du solde d’impôt — fédéral',plusMois(fe,c.spcc_dpe?3:2),`Exercice terminé le ${dl(fe)} (${c.spcc_dpe?'3 mois, SPCC avec DPE':'2 mois'})`)}
        add('t2:'+fe,'T2/CO-17','Production des déclarations T2 et CO-17',plusMois(fe,6),`Exercice terminé le ${dl(fe)} (6 mois)`)}
      /* Registraire des entreprises : jumelée = avec la déclaration de revenus (société : 6 mois après la fin d'exercice; individuelle : 15 juin);
         non jumelée = personne morale du 15 mai au 15 novembre, entreprise individuelle ou société de personnes du 1er janvier au 15 juin */
      if((c.neq||c.registre?.mode)&&!c.registre?.client){const R=c.registre||{},soc=societe(c),jum=(R.mode||'jumelee')==='jumelee';
        let dt=jum?(soc?plusMois(fe,6):`${y+1}-06-15`):(soc?`${y}-11-15`:`${y}-06-15`);const an=dt.slice(0,4);if(R.ech&&R.ech.slice(0,4)===an)dt=R.ech;
        add('dma:'+an,'REQ','Déclaration de mise à jour annuelle — Registraire des entreprises',dt,(jum?(soc?`Jumelée à la CO-17 de l’exercice terminé le ${dl(fe)} : cocher la ligne 39 si rien n’a changé, sinon la produire dans Mon bureau`:`Jumelée à la TP-1 ${y} (ligne 436)`):(soc?`Période du 15 mai au 15 novembre ${an}`:`Période du 1er janvier au 15 juin ${an}`))+(R.id?` · clicSÉQUR : ${R.id}`:'')+' · en retard : pénalité de 50 % des droits annuels')}
      else add('t1ind:'+y,'T1/TP-1','Production des déclarations T1 et TP-1 (travailleur autonome)',`${y+1}-06-15`,`Année ${y} · solde payable le 30 avril`)}
    else add('t1:'+y,'T1/TP-1','Déclarations T1 et TP-1 et paiement du solde',`${y+1}-04-30`,`Année ${y}`);
    if(c.employeur){const dF=c.das_frequence||'mensuelle',moisN=m=>MLF.format(new Date(Date.UTC(y,m-1,15))).replace(/ \d{4}$/,'');
      if(dF==='annuelle')add(`das:${y}-an`,'DAS','Remise annuelle des retenues à la source (DAS) — Québec',`${y+1}-01-15`,`Paies de l’année ${y}`);
      else if(dF==='trimestrielle'){for(const m of [3,6,9,12])add(`das:${y}-T${m/3}`,'DAS','Remise trimestrielle des retenues à la source (DAS)',m===12?`${y+1}-01-15`:`${y}-${String(m+1).padStart(2,'0')}-15`,`Paies de ${moisN(m-2)} à ${moisN(m)} ${y}`)}
      else for(let m=1;m<=12;m++)add(`das:${y}-${String(m).padStart(2,'0')}`,'DAS','Remise des retenues à la source (DAS)',`${y}-${String(m+1>12?1:m+1).padStart(2,'0')}-15`.replace(/^\d{4}/,m===12?y+1:y),`Paies de ${MLF.format(new Date(Date.UTC(y,m-1,15)))}`);
      add('t4:'+y,'Relevés','Feuillets T4 et relevés RL-1 (et sommaires)',ymd(fMois(y+1,2)),`Année ${y}`);add('cnesst:'+y,'Relevés','Déclaration des salaires CNESST',`${y+1}-03-15`,`Année ${y}`)}}
  const dep=c.depuis||c.ouverture;return out.filter(o=>!dep||o.date>=dep)}
let EM=jourISO().slice(0,7);
/* Index pour etatOb (évite de parcourir ECH, PUB et DEM pour chacune des milliers d'obligations); reconstruits quand load() remplace les tableaux */
let IXO={};function ixo(){if(IXO.E===ECH&&IXO.P===PUB&&IXO.D===DEM&&IXO.C===CLI)return IXO;const E=new Map(),P=new Map(),D=new Map(),C=new Map();
  for(const e of ECH){const k=e.client_id+'|'+e.cle;if(!E.has(k))E.set(k,e)}for(const p of PUB)if(p.montant>0){const k=p.client_id+'|'+p.periode_fin;if(!P.has(k))P.set(k,p)}
  for(const d of DEM){const k=d.client_id+'|'+d.fin;if(!D.has(k))D.set(k,d)}for(const c of CLI)if(!C.has(c.id))C.set(c.id,c);return IXO={E:ECH,P:PUB,D:DEM,C:CLI,e:E,p:P,d:D,c:C}}
function etatOb(o){const X=ixo(),f=X.e.get(o.client_id+'|'+o.cle);if(f)return{ok:1,txt:`Fait le ${dl(f.fait_le)}`};
  if(o.type==='REQ'){const fa=X.c.get(o.client_id)?.registre?.fait;if(fa&&fa<=o.date&&fa>plusMois(o.date,-10))return{ok:1,txt:`Produite le ${dl(fa)}`}}
  if(o.type==='TPS/TVQ'){const fin=o.cle.slice(4),p=X.p.get(o.client_id+'|'+fin);if(p?.paye_le)return{ok:1,txt:'Payé par le client'};if(p)return{txt:'Déclaration publiée, paiement à confirmer'};const d=X.d.get(o.client_id+'|'+fin);if(d)return{txt:['reçue','apportée au bureau'].includes(d.statut)?'Documents reçus':'Documents : '+d.statut}}
  return{}}
