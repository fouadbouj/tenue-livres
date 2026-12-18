/* ---------- factures ---------- */
let INV=[],invF='ouv',invEdit=null;
const cfAcc=()=>C.cf||findAcc(/COMPTES FOURNISSEURS|FOURNISSEURS A PAYER|COMPTES A PAYER/)||'2100';
const ccAcc=()=>C.cc||findAcc(/COMPTES CLIENTS|CLIENTS A RECEVOIR|COMPTES A RECEVOIR/)||'1200';
const addDays=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
async function invCol(){return db?db.collection('clients').doc(C.id).collection('factures'):null}
async function loadInv(){INV=[];try{if(local)INV=Object.entries(LOCAL.inv||{}).filter(([k])=>k.startsWith(C.id+'/')).map(([k,v])=>({id:k.split('/')[1],...v}));
  else{const s=await(await invCol()).get();INV=s.docs.map(d=>({id:d.id,...d.data()}))}}catch(e){}INV.sort((a,b)=>b.date.localeCompare(a.date));return INV}
async function saveInv(i){LED=null;const{id,...doc}=i;doc.updated=new Date().toISOString();
  if(local){LOCAL.inv=LOCAL.inv||{};const k=id||'i'+Date.now()+Math.random().toString(36).slice(2,6);LOCAL.inv[C.id+'/'+k]=doc;i.id=k;return}
  const col=await invCol();const ref=id?col.doc(id):col.doc();i.id=ref.id;await ref.set(doc)}
/* ---------- fournisseurs et clients ---------- */
const TXL={sus:'TPS et TVQ en sus',incl:'TPS et TVQ incluses',tps:'TPS seulement',exo:'Aucune taxe'};
const tiersDe=(nom,type)=>{const k=norm(nom||'');return k?(C.tiers||[]).find(x=>norm(x.nom)===k&&(!type||x.type===type)):null};
const tiersMots=x=>String(x.mots||x.nom||'').split(',').map(w=>norm(w).trim()).filter(w=>w.length>=3);
const tiersTx=d=>{const n=norm(d||'');return(C.tiers||[]).find(x=>tiersMots(x).some(w=>n.includes(w)))};
/* nom du fournisseur ou du client tiré d'une description de relevé (ex. « Achat / SHERWIN-WILLIAMS768715 » → Sherwin-Williams) */
/* grandes chaînes : un seul fournisseur, peu importe la succursale (« RONA+ STE-DOROTHEE », « RONA + CARREFOUR LAVAL » → Rona) */
const MARQUES=[['ESSO','Esso'],['SHELL','Shell'],['PETRO-?CANADA|PETRO CANADA','Petro-Canada'],['ULTRAMAR','Ultramar'],['COUCHE-?TARD|COUCHETARD','Couche-Tard'],['IRVING','Irving'],['CANADIAN TIRE','Canadian Tire'],['PRINCESS AUTO','Princess Auto'],['COSTCO','Costco'],['DOLLARAMA','Dollarama'],['TIM HORTON','Tim Hortons'],['BUREAU EN GROS|STAPLES','Bureau en Gros'],['AMAZON','Amazon'],['APPLE\\.COM|ITUNES','Apple'],['MICROSOFT|MSFT','Microsoft'],['GOOGLE','Google'],['ADOBE','Adobe'],['INTUIT|QBOOKS|QUICKBOOKS','Intuit QuickBooks'],['HOME DEPOT','Home Depot'],['RENO-?DEPOT','Réno-Dépôt'],['RONA','Rona'],['CANAC','Canac'],['BMR','BMR'],['LOWE','Lowe’s'],['HOME HARDWARE','Home Hardware'],['SHERWIN','Sherwin-Williams'],['LAMAISONSIMONS|SIMONS','Simons'],['WALMART|WAL-MART','Walmart'],['IKEA','IKEA'],['BEST BUY','Best Buy'],['PIZZA PIZZA','Pizza Pizza'],['KRISPY KREME','Krispy Kreme'],['MCDONALD','McDonald’s'],['STARBUCKS','Starbucks'],['SUBWAY','Subway'],['UBER','Uber'],['TESLA','Tesla'],['U-?HAUL','U-Haul'],['JEAN COUTU','Jean Coutu'],['PHARMAPRIX','Pharmaprix'],['IGA','IGA'],['SUPER C','Super C'],['MAXI','Maxi'],['PROVIGO','Provigo'],['METRO','Metro'],['BELL','Bell'],['VIDEOTRON','Vidéotron'],['ROGERS','Rogers'],['TELUS','Telus'],['FIDO','Fido'],['HYDRO-?QUEBEC','Hydro-Québec'],['ENERGIR','Énergir'],['SAAQ','SAAQ'],['A25|CONCESSION A25','Concession A25'],['A30 EXPRESS','A30 Express']].map(([r,nom])=>[new RegExp('(^|[^A-Z])('+r+')([^A-Z]|$)'),nom]);
const VILLES=/\s+-?\s*(LAVAL|MONTREAL|MTL|LONGUEUIL|BROSSARD|TERREBONNE|BLAINVILLE|BOISBRIAND|MIRABEL|ST-?JEROME|REPENTIGNY|QUEBEC|GATINEAU|SHERBROOKE|STE-?DOROTHEE|ST-?LAURENT|ANJOU|KIRKLAND|DORVAL|POINTE-CLAIRE|VAUDREUIL|CHOMEDEY|ROSEMERE|STE-?THERESE)\b.*$/;
function tiersNomTx(desc,amt,brut){const n=norm(desc||'');const x=brut?null:tiersTx(desc);if(x)return x.nom;
  /* retraits au guichet, frais et intérêts de la banque : pas de fournisseur ni de client */
  if(/RETRAIT.*\bGA\b|GUICHET|^FRAIS|\/FRAIS|INTERETS?\b|^BONI\b|^BONUS|REMISE EN ARGENT|^SOLDE|^CORRECTION/.test(n))return'';
  {const m=MARQUES.find(([r])=>r.test(n));if(m&&!VIR.test(n))return m[1]}
  const TYPE=/^(ACHAT( PREAUTORISE)?|PAIEMENT( PREAUTORISE| FACTURE| DIVERS)?|DEPOT( DIRECT| MOBILE)?|VIREMENT( INTERAC)?( A| DE)?|RETOUR PAIEMENT DIRECT|RETRAIT( AU GA)?|FRAIS.*|EDI RECEPTION.*|RECEPTION.*|TRANSFERT DE FONDS.*|ACCESD.*|INTERNET|MOBILE|INTERNAT\.?|NAT\.?|\d+)$/;
  /* format « Type / Nom/ » (Desjardins, RBC) : le nom est le segment après le type */
  const seg=n.split('/').map(x=>x.replace(/\s*-\s*$/,'').trim()).filter(x=>/[A-Z]{3}/.test(x)&&!TYPE.test(x)&&!/^(PAIEMENT|AVANCE|DEPOT DE LA|VISA|MARGE)/.test(x));
  let k=(seg.length&&n.includes('/')?seg[seg.length-1]:n.replace(/^(ACHAT PREAUTORISE|ACHAT|PAIEMENT PREAUTORISE|PAIEMENT|DEPOT DIRECT|DEPOT MOBILE|DEPOT|VIREMENT INTERAC (A|DE)|VIREMENT|RETOUR PAIEMENT DIRECT|RETRAIT)\s*\/?\s*/,''));
  if(!n.includes('/')&&AMBIG.test(n)&&!/INTERAC/.test(n))return'';if(VIR.test(n)&&!/INTERAC/.test(n)&&!seg.length)return'';
  {const q=k.match(/^(\d{4}-\d{4}) QUEB/);if(q)return q[1]+' Québec inc.'}
  k=k.replace(/^([^*#]*[A-Z]{3}[^*#]*?)\s*[*#].*$/,'$1').replace(/[#*]/g,' ').replace(/\d{3,}.*$/,'').replace(VILLES,'').replace(/\s+-\s+.*$/,'').replace(/\b(INC|LTEE|LTD|QC|ON|CA)\b\.?/g,'').replace(/[\/]+.*$/,'').replace(/\s+/g,' ').trim();
  k=k.replace(/^(SQ|SP|TST|PP|ZTL|FS|PAYPAL)\s+/,'').replace(/\(.*$/,'').replace(/(\s[A-Z0-9])+$/,'').replace(/[\s&(\-.,]+$/,'').trim();if(k.length<3||TYPE.test(k)||/^(PLUS|BILL|LES ENTREPRISES?|DETTE.*)$/.test(k))return'';return k.toLowerCase().replace(/(^|[\s\-'.])\S/g,c=>c.toUpperCase()).slice(0,60)}
function tiersAssurer(nom,type,acct,tax){if(!nom||tiersDe(nom,type))return;C.tiers=[...(C.tiers||[]),{id:'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),nom:nom.slice(0,100),type,acct:acct&&acct!==C.tr?acct:'',taxe:tax?'incl':'exo',mots:nom,adr:'',dev:'CAD'}];saveClient()}
/* liste des fournisseurs et clients bâtie à partir des transactions déjà classées : compte le plus fréquent, taxes, devise */
/* prêts, avances, actionnaires, capital, intérêts : ce ne sont pas des fournisseurs ni des clients */
const tiersHors=a=>{const nm=norm(accName(a)||'');return /^3/.test(String(a))||/ACTIONNAIRE|ADMINISTRATEUR|PRET|AVANCE|DETTE|EMPRUNT|DIVIDENDE|CAPITAL|APPORT|\bDU A\b|INTERET|RISTOURNE|IMPOT|TPS|TVQ|DAS\b|RETENUE/.test(nm)};
/* liste créée par une version précédente : succursales regroupées (« Rona+ Laval » → Rona), noms de banque retirés (« Plus », retraits au guichet),
   prêts d'actionnaires retirés. Seules les fiches jamais modifiées à la main sont touchées. */
function tiersNettoyer(){if(C.tiersV>=2)return 0;C.tiersV=2;const L=C.tiers||[];if(!L.length)return 0;const auto=x=>!x.adr&&String(x.mots||'')===x.nom,out=[],vu=new Map();let n=0;
  for(const x of L){if(!auto(x)){out.push(x);vu.set(x.type+'|'+norm(x.nom),x);continue}
    const c=x.acct&&tiersHors(x.acct)?'':tiersNomTx(x.nom,0,true)||'';if(!c){n++;continue}const ty=x.type==='vente'&&/^[5-9]/.test(String(x.acct||''))?'achat':x.type,k=ty+'|'+norm(c);
    if(vu.has(k)){n++;continue}const y=c!==x.nom||ty!==x.type?{...x,nom:c,mots:c,type:ty}:x;if(y!==x)n++;out.push(y);vu.set(k,y)}
  /* noms coupés : « Rba Constructi » sous « Rba Construction » s'il existe */
  const coupe=x=>auto(x)&&norm(x.nom).length>=6&&out.some(y=>y!==x&&y.type===x.type&&norm(y.nom).length>norm(x.nom).length&&norm(y.nom).startsWith(norm(x.nom)));
  const fin=out.filter(x=>!coupe(x));n+=out.length-fin.length;
  C.tiers=fin;saveClient();if(n)audit('Fournisseurs et clients nettoyés',`${n} fiche(s) regroupée(s), renommée(s) ou retirée(s)`);return n}
async function tiersDepuisTx(){let L=[];try{L=await iaPeriodes()}catch(e){return 0}const M=new Map();
  const horsTiers=tiersHors;
  L.forEach(p=>(p.tx||[]).forEach(t=>{if(t.mirror||t.pair||isTr(t)||srcAccounts().some(x=>x[0]===String(t.acct))||(!t.tiers&&horsTiers(t.acct)))return;const nom=t.tiers||tiersNomTx(t.desc,t.amt);if(!nom)return;/* un remboursement d'un fournisseur (montant positif dans une charge) reste un fournisseur */
    const c1=String(t.acct||'')[0],type=c1==='4'?'vente':(t.amt<0||c1>='5')?'achat':'vente',k=type+'|'+norm(nom);
    const m=M.get(k)||{nom,type,ac:new Map(),tx:0,n:0,usd:devOf(p.src)==='USD'};m.n++;m.tx+=t.tax?1:0;m.ac.set(t.acct,(m.ac.get(t.acct)||0)+1);M.set(k,m)}));
  /* noms coupés par la banque (« RBA CONSTRUCTI » / « RBA CONSTRUCTION ») : regroupés sous le nom le plus long */
  const K=[...M.keys()].sort((a,b)=>b.length-a.length);for(const k of K){const m=M.get(k);if(!m)continue;const[ty,nk]=k.split('|');if(nk.length<6)continue;
    for(const k2 of K){if(k2===k||!M.has(k2))continue;const[ty2,nk2]=k2.split('|');if(ty2===ty&&nk2.length>nk.length&&nk2.startsWith(nk)){const o=M.get(k2);o.n+=m.n;o.tx+=m.tx;m.ac.forEach((v,a)=>o.ac.set(a,(o.ac.get(a)||0)+v));M.delete(k);break}}}
  let n=0;for(const m of M.values()){if(m.n<2&&!(L.some(p=>(p.tx||[]).some(t=>t.tiers&&norm(t.tiers)===norm(m.nom)))))continue;if(tiersDe(m.nom,m.type))continue;
    const acct=[...m.ac].sort((a,b)=>b[1]-a[1])[0][0];C.tiers=[...(C.tiers||[]),{id:'t'+Date.now().toString(36)+n,nom:m.nom,type:m.type,acct,taxe:m.tx>m.n/2?'incl':'exo',mots:m.nom,adr:'',dev:m.usd?'USD':'CAD'}];n++}
  if(n){saveClient();audit('Fournisseurs et clients créés',`${n} à partir des transactions`)}return n}
let TIED=null;
function renderTiers(){const L=[...(C.tiers||[])].sort((a,b)=>a.type.localeCompare(b.type)||a.nom.localeCompare(b.nom,'fr'));$('tiSub').textContent=L.length?`${L.filter(x=>x.type==='achat').length} fournisseur(s), ${L.filter(x=>x.type==='vente').length} client(s)`:'Nom, compte par défaut et taxes : remplis automatiquement dans les factures';
  $('tiList').innerHTML=L.length?`<tr class="grp"><td>Nom</td><td>Type</td><td>Compte par défaut</td><td>Taxes</td><td>Devise</td><td></td></tr>`+L.map(x=>`<tr><td><strong>${esc(x.nom)}</strong>${x.adr?`<div class="why">${esc(x.adr)}</div>`:''}</td><td>${x.type==='achat'?'Fournisseur':'Client'}</td><td>${x.acct?esc(x.acct+' '+accName(x.acct)):'—'}</td><td>${TXL[x.taxe]||''}</td><td>${esc(x.dev||'CAD')}</td>
    <td style="white-space:nowrap;text-align:right"><button class="sm" data-tie="${esc(x.id)}" title="Modifier">✏️</button> <button class="sm" data-tid="${esc(x.id)}" title="Retirer">✕</button></td></tr>`).join(''):'<tr><td class="empty">Aucun fournisseur ni client. Ils s’ajoutent aussi tout seuls quand vous enregistrez une facture.</td></tr>';
  cbxRender()}
/* liste déroulante des fournisseurs / clients : s'ouvre au clic n'importe où dans le champ, filtre en tapant, et propose d'ajouter le nom tapé */
function cbxRender(){const box=$('tiersDL'),q=norm($('ifTiers').value||''),ty=$('ifType').value,mot=ty==='vente'?'client':'fournisseur';
  const L=(C.tiers||[]).filter(x=>x.type===ty&&(!q||norm(x.nom).includes(q))).sort((a,b)=>a.nom.localeCompare(b.nom,'fr')).slice(0,80),exact=L.some(x=>norm(x.nom)===q);
  box.innerHTML=L.map(x=>`<button type="button" data-cb="${esc(x.nom)}">${esc(x.nom)}${x.acct?`<small>${esc(x.acct)} ${esc(accName(x.acct)||'')}</small>`:''}</button>`).join('')+
    ($('ifTiers').value.trim()&&!exact?`<button type="button" class="nouv" data-cbn="1">+ Ajouter « ${esc($('ifTiers').value.trim())} » comme nouveau ${mot}</button>`:(!L.length?`<div class="note" style="padding:8px 10px">Tapez le nom d’un nouveau ${mot}.</div>`:''))}
{const inp=$('ifTiers'),box=$('tiersDL'),ouvrir=()=>{cbxRender();box.hidden=false},fermer=()=>setTimeout(()=>{box.hidden=true},150);
  inp.addEventListener('focus',ouvrir);inp.addEventListener('click',ouvrir);inp.addEventListener('input',ouvrir);inp.addEventListener('blur',fermer);
  inp.addEventListener('keydown',e=>{const B=[...box.querySelectorAll('button')];if(!B.length)return;let k=B.findIndex(b=>b.classList.contains('on'));
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(box.hidden)ouvrir();B[k]?.classList.remove('on');k=e.key==='ArrowDown'?Math.min(B.length-1,k+1):Math.max(0,k-1);B[k].classList.add('on');B[k].scrollIntoView({block:'nearest'})}
    else if(e.key==='Enter'&&k>=0&&!box.hidden){e.preventDefault();B[k].dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))}else if(e.key==='Escape')box.hidden=true});
  box.addEventListener('mousedown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();
    if(b.dataset.cbn){const nom=inp.value.trim().slice(0,100),ty=$('ifType').value;if(nom&&!tiersDe(nom,ty)){C.tiers=[...(C.tiers||[]),{id:'t'+Date.now().toString(36),nom,type:ty,acct:$('ifAcct').value||'',taxe:$('ifTx').value||'incl',mots:nom,adr:'',dev:'CAD'}];saveClient();audit(ty==='vente'?'Client ajouté':'Fournisseur ajouté',nom);renderTiers?.()}
      $('ifErr').textContent=`✓ ${nom} ajouté à la liste des ${ty==='vente'?'clients':'fournisseurs'}.`}
    else inp.value=b.dataset.cb;box.hidden=true;inp.dispatchEvent(new Event('change',{bubbles:true}))})}
function tiForm(x){TIED=x?.id||null;$('tiForm').hidden=false;$('tiAdd').hidden=true;$('tiAcct').innerHTML='<option value="">—</option>'+OPTS;$('tiNom').value=x?.nom||'';$('tiType').value=x?.type||$('invType').value;$('tiAcct').value=x?.acct||'';
  $('tiTx').value=x?.taxe||(C.profil?.tx===false?'exo':'sus');$('tiMots').value=x?.mots||'';$('tiAdr').value=x?.adr||'';$('tiDev').value=x?.dev||'CAD';$('tiNom').focus()}
const tiFermer=()=>{TIED=null;$('tiForm').hidden=true;$('tiAdd').hidden=false};
$('tiAdd').onclick=()=>{$('tiMsg').textContent='';tiForm(null)};
$('tiAuto').onclick=async()=>{$('tiMsg').textContent='Lecture des transactions…';const n=await tiersDepuisTx();renderTiers();$('tiBox').open=true;$('tiMsg').textContent=n?`✓ ${n} fournisseur(s) et client(s) créé(s). Vérifiez le compte et les taxes de chacun.`:'Aucun nouveau fournisseur ou client à créer.'};$('tiX').onclick=tiFermer;
$('tiOk').onclick=()=>{const x={nom:$('tiNom').value.trim().slice(0,100),type:$('tiType').value,acct:$('tiAcct').value,taxe:$('tiTx').value,mots:$('tiMots').value.trim(),adr:$('tiAdr').value.trim(),dev:$('tiDev').value};if(!x.nom){$('tiMsg').textContent='Nom requis.';return}
  const dbl=(C.tiers||[]).find(y=>y.id!==TIED&&norm(y.nom)===norm(x.nom)&&y.type===x.type);if(dbl){$('tiMsg').textContent='Ce nom existe déjà.';return}
  C.tiers=TIED?(C.tiers||[]).map(y=>y.id===TIED?{...y,...x}:y):[...(C.tiers||[]),{id:'t'+Date.now().toString(36),...x}];saveClient();audit(TIED?'Tiers modifié':'Tiers ajouté',x.nom);$('tiMsg').textContent=`✓ ${x.nom} ${TIED?'modifié':'ajouté'}.`;tiFermer();renderTiers()};
$('tiList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.tie){$('tiMsg').textContent='';tiForm((C.tiers||[]).find(x=>x.id===b.dataset.tie));return}
  if(b.dataset.tid)confirm2(b,'',()=>{C.tiers=(C.tiers||[]).filter(x=>x.id!==b.dataset.tid);saveClient();renderTiers()})});
/* calcul des taxes de la facture : le montant tapé (avant taxes ou total) commande les autres */
let IFDRV='ht';const m2=c=>(c/100).toFixed(2);
function ifCalc(){const md=$('ifTx').value,ht0=cents($('ifHt').value),tot0=cents($('ifTot').value);let ht,tps,tvq,tot;
  const r={sus:[.05,.09975],incl:[.05,.09975],tps:[.05,0],exo:[0,0]}[md]||[.05,.09975];
  if(IFDRV==='tot'||!ht0&&tot0){if(!tot0)return;tot=tot0;ht=Math.round(tot/(1+r[0]+r[1]));tps=Math.round(ht*r[0]);tvq=Math.round(ht*r[1]);ht=tot-tps-tvq}
  else{if(!ht0)return;ht=ht0;tps=Math.round(ht*r[0]);tvq=Math.round(ht*r[1]);tot=ht+tps+tvq}
  $('ifHt').value=m2(ht);$('ifTps').value=m2(tps);$('ifTvq').value=m2(tvq);$('ifTot').value=m2(tot)}
$('ifHt').addEventListener('input',()=>{IFDRV='ht'});$('ifTot').addEventListener('input',()=>{IFDRV='tot'});
$('ifHt').addEventListener('change',ifCalc);$('ifTot').addEventListener('change',ifCalc);$('ifTx').addEventListener('change',ifCalc);
$('ifType').addEventListener('change',renderTiers);
$('ifTiers').addEventListener('change',()=>{const x=tiersDe($('ifTiers').value,$('ifType').value);if(!x)return;if(x.acct)$('ifAcct').value=x.acct;if(x.taxe){$('ifTx').value=x.taxe;ifCalc()}});
/* rapport par fournisseur / client : factures et transactions des relevés, regroupées par tiers (liste) ou par nom du marchand */
function ptHtml(E,f,t,quoi){const G={dep:new Map(),rev:new Map()};
  E.filter(e=>(!f||e.date>=f)&&(!t||e.date<=t)&&e.kind!=='je').forEach(e=>{const L=e.lines||[];const dep=L.filter(([a])=>+String(a)[0]>=5).reduce((s,[,c])=>s+c,0),rev=-L.filter(([a])=>String(a)[0]==='4').reduce((s,[,c])=>s+c,0);
    if(!dep&&!rev)return;const desc=String(e.desc||'').split(/\n/)[0];const ti=e.tiers?{nom:e.tiers,liste:true}:e.kind==='inv'?(tiersDe(desc.split(' — ')[0])||{nom:desc.split(' — ')[0]}):tiersTx(desc)||(tiersNomTx(desc)?{nom:tiersNomTx(desc)}:null);const nom=ti?ti.nom:(rev&&!dep?'Dépôts non identifiés':'Paiements non identifiés')||((keyOf(desc)||norm(desc)).replace(/^(VIREMENT (ENVOYE|RECU|INTERAC)( A| DE)?|PAIEMENT DIVERS|PAIEMENT|ACHAT|RETRAIT|DEPOT|PREAUTORISE)\s+/,'')||desc).replace(/\b\w/g,c=>c.toUpperCase()).toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
    const add=(M,v)=>{if(!v)return;const k=norm(nom);const x=M.get(k)||{nom,liste:!!ti,tot:0,L:[]};x.tot+=v;x.L.push([e.date,desc,v]);M.set(k,x)};add(G.dep,dep);add(G.rev,rev)});
  const tab=(M,tit)=>{const L=[...M.values()].sort((a,b)=>b.tot-a.tot),T=L.reduce((s,x)=>s+x.tot,0);if(!L.length)return'';
    return`<h3 style="margin:14px 0 6px">${tit}</h3><table class="rep"><tr class="grp"><td>Nom</td><td class="num">Transactions</td><td class="num">Total</td></tr>${L.map(x=>`<tr><td><details><summary style="cursor:pointer">${esc(x.nom)}${x.liste?'':' <span class="why">(nom du relevé)</span>'}</summary><table class="rep" style="margin:4px 0 6px">${x.L.sort((a,b)=>a[0].localeCompare(b[0])).map(r=>`<tr><td class="d">${esc(r[0])}</td><td>${esc(r[1])}</td><td class="num">${fmtPar(r[2])}</td></tr>`).join('')}</table></details></td><td class="num">${x.L.length}</td><td class="num">${fmtPar(x.tot)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td class="num">${L.reduce((s,x)=>s+x.L.length,0)}</td><td class="num">${fmtPar(T)}</td></tr></table>`};
  return quoi==='rev'?`<h2>Ventes par client, du ${esc(f||'')} au ${esc(t)}</h2>${tab(G.rev,'')||'<p class="note">Aucune vente dans la période.</p>'}`:`<h2>Achats par fournisseur, du ${esc(f||'')} au ${esc(t)}</h2>${tab(G.dep,'')||'<p class="note">Aucun achat dans la période.</p>'}`}
function invLines(i){const cf=cfAcc(),cc=methodeEff()==='adeposer'&&adepAcc()?adepAcc():ccAcc();let L=i.type==='achat'?[[i.acct,i.ht],[C.tpsA,i.tps],[C.tvqA,i.tvq],[cf,-i.total]]:[[cc,i.total],[i.acct,-i.ht],[C.tpsV,-i.tps],[C.tvqV,-i.tvq]];
  L=L.filter(l=>l[1]);const s=L.reduce((a,l)=>a+l[1],0);if(s){const k=L.findIndex(l=>l[0]===i.acct);if(k>=0)L[k][1]-=s}return L}
function matchInvoices(txs){if(!INV.length)return 0;const cf=cfAcc(),cc=ccAcc();
  txs.forEach(t=>{if(t.st==='facture'&&!INV.some(i=>i.id===t.inv)){t.st='transit';t.inv='';classify(t)}});
  const used=new Set(txs.filter(t=>t.st==='facture').map(t=>t.inv));let n=0;const ch=[];
  INV.filter(i=>!used.has(i.id)&&!i.pay&&i.total).forEach(inv=>{const want=inv.type==='achat'?-inv.total:inv.total;const tw=norm(inv.tiers).split(' ').filter(w=>w.length>2&&!GENW.test(w));
    const sc=t=>tw.filter(w=>norm(t.desc).includes(w)).length*1000-dd(t.date,inv.date);
    const c=txs.filter(t=>t.amt===want&&!t.noinv&&['transit','auto','suggere'].includes(t.st)&&t.date>=addDays(inv.date,-5)&&t.date<=addDays(inv.date,150)).sort((a,b)=>sc(b)-sc(a))[0];
    if(!c)return;Object.assign(c,{acct:inv.type==='achat'?cf:cc,tax:false,st:'facture',inv:inv.id,unk:false,why:`Paiement de la facture ${inv.no||''} ${inv.tiers}`.replace(/\s+/g,' ')});inv.pay={date:c.date,desc:c.desc};ch.push(inv);n++});
  ch.forEach(i=>saveInv(i).catch(()=>{}));return n}
function renderInv(){const q=norm($('invQ').value);$('ifAcct').innerHTML=OPTS;tiersNettoyer();renderTiers();if(!(C.tiers||[]).length&&!C.tiersAuto){C.tiersAuto=1;tiersDepuisTx().then(n=>{if(n){renderTiers();$('tiMsg').textContent=`✓ ${n} fournisseur(s) et client(s) créé(s) à partir des transactions.`}})}
  const L=INV.filter(i=>(invF==='all'||(invF==='ouv'&&!i.pay)||(invF==='pay'&&i.pay))&&(!q||norm(i.tiers+' '+(i.no||'')).includes(q)));
  $('invList').innerHTML=L.length?L.map(i=>`<tr><td class="d">${esc(i.date)}</td><td><strong>${esc(i.tiers)}</strong><div class="why">${i.type==='achat'?'Achat':'Vente'}${i.desc?' · '+esc(i.desc):''}</div></td><td>${esc(i.no||'')}</td><td>${esc(i.acct)} ${esc(accName(i.acct))}</td><td class="num">${fmtN(i.total)}</td><td>${i.pay?`<span class="pill ok">Payée le ${esc(i.pay.date)}</span>`:`<span class="pill todo">Ouverte</span>${i.ech&&i.ech<new Date().toISOString().slice(0,10)?'<div class="why" style="color:var(--claret)">Échue</div>':''}`}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="sm" data-ie="${esc(i.id)}">Modifier</button>${i.pay?`<button class="sm" data-iu="${esc(i.id)}">Non payée</button>`:`<button class="sm pri" data-ipay="${esc(i.id)}">${i.type==='achat'?'Payer':'Encaisser'}</button>`}<button class="sm danger" data-del="inv-${esc(i.id)}">Supprimer</button></div></td></tr>`).join('')
    :'<tr><td colspan="7" class="empty">Aucune facture.</td></tr>'}
document.querySelectorAll('[data-if]').forEach(b=>b.onclick=()=>{invF=b.dataset.if;document.querySelectorAll('[data-if]').forEach(x=>x.setAttribute('aria-pressed',x===b));renderInv()});
$('invQ').oninput=renderInv;
function invOpen(i){invEdit=i||null;$('invForm').hidden=false;$('ifErr').textContent='';$('ifAcct').innerHTML=OPTS;
  $('ifType').value=i?.type||$('invType').value;$('ifTiers').value=i?.tiers||'';$('ifNo').value=i?.no||'';$('ifDate').value=i?.date||'';$('ifEch').value=i?.ech||'';
  $('ifAcct').value=i?.acct||'';$('ifHt').value=i?(i.ht/100).toFixed(2):'';$('ifTps').value=i?(i.tps/100).toFixed(2):'';$('ifTvq').value=i?(i.tvq/100).toFixed(2):'';$('ifTot').value=i?(i.total/100).toFixed(2):'';$('ifDesc').value=i?.desc||'';
  $('ifTx').value=i?.taxe||(i?(i.tps||i.tvq?(i.tvq?'sus':'tps'):'exo'):(C.profil?.tx===false?'exo':'sus'));IFDRV='ht';renderTiers();
  $('invForm').scrollIntoView({behavior:'smooth',block:'nearest'})}
$('invNew').onclick=()=>invOpen();$('ifCancel').onclick=()=>{$('invForm').hidden=true};
$('invForm').onsubmit=async e=>{e.preventDefault();const tot=cents($('ifTot').value),tps=cents($('ifTps').value),tvq=cents($('ifTvq').value);let ht=cents($('ifHt').value);if(!ht)ht=tot-tps-tvq;
  if(!tot||!$('ifAcct').value){$('ifErr').textContent='Total et compte requis.';return}
  if(lk($('ifDate').value)||(invEdit&&lk(invEdit.date))){$('ifErr').textContent='Date dans un exercice fermé : rouvrez l’exercice d’abord.';return}
  const i={...(invEdit||{}),type:$('ifType').value,tiers:$('ifTiers').value.trim(),no:$('ifNo').value.trim(),date:$('ifDate').value,ech:$('ifEch').value,acct:$('ifAcct').value,ht,tps,tvq,total:tot,taxe:$('ifTx').value,desc:$('ifDesc').value.trim()};
  if(i.tiers&&!tiersDe(i.tiers,i.type)){C.tiers=[...(C.tiers||[]),{id:'t'+Date.now().toString(36),nom:i.tiers.slice(0,100),type:i.type,acct:i.acct,taxe:i.taxe,mots:'',adr:''}];saveClient()}
  if(invEdit&&invEdit.total!==tot)delete i.pay;
  try{await saveInv(i);if(!invEdit)INV.unshift(i);else Object.assign(invEdit,i);$('invForm').hidden=true;afterInv()}catch(err){$('ifErr').textContent='Enregistrement impossible.'}};
function afterInv(){INV.sort((a,b)=>b.date.localeCompare(a.date));if(P&&matchInvoices(P.tx)){render();savePer()}LED=null;renderInv()}
$('invList').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.ie){invOpen(INV.find(i=>i.id===b.dataset.ie));return}
  if(b.dataset.iu){const i=INV.find(x=>x.id===b.dataset.iu);if(i){if(i.pay?.je){try{if(local)delete LOCAL.je?.[C.id+'/'+i.pay.je];else await(await jeCol()).doc(i.pay.je).delete()}catch(err){}audit('Paiement de facture annulé',`${i.tiers} ${i.no||''}`)}
    else if(i.pay){/* payée par une transaction de relevé : on la détache (elle revient au transitoire pour être reclassée) */try{if(!LED)LED=await loadLedger();const t=LED.find(e=>e.kind==='rel'&&e.st==='facture'&&e.date===i.pay.date&&e.desc===i.pay.desc&&Math.abs(e.amt)===i.total);
      if(t){await majTx(t.mois,t.src,t.i,x=>{Object.assign(x,{acct:C.tr,st:'transit',unk:true,why:`Détachée de la facture ${i.no||''} ${i.tiers} : à reclasser`.replace(/\s+/g,' ')});delete x.inv});audit('Facture détachée du relevé',`${i.tiers} ${i.no||''} ↔ ${t.date} ${t.desc}`)}}catch(err){console.warn(err)}}
    delete i.pay;saveInv(i);LED=null;renderInv()}return}
  if(b.dataset.ipay){const i=INV.find(x=>x.id===b.dataset.ipay);if(i)invPayer(i,b.closest('tr'));return}
  if(b.dataset.del?.startsWith('inv-'))confirm2(b,'',async()=>{await invSupprimer(b.dataset.del.slice(4)).catch(()=>{});renderInv()})});
async function readInvoice(f,type){let text='',imgs=null;
  if(/\.pdf$/i.test(f.name)){const pg=await pdfPages(f);text=pg.join('\n\n').slice(0,12000);
    /* PDF sans texte (page Web enregistrée en PDF, numérisation) : l'IA lit l'image des pages */
    if(text.replace(/\s/g,'').length<120){text='';imgs=[];for(let n=1;n<=Math.min(pg.length||1,3);n++)imgs.push(await pdfImage(f,n))}}
  else{const lim=sampleFn.limits?await sampleFn.limits().catch(()=>null):null;if(!lim?.images)throw new Error('photos');imgs=[f]}
  const prompt=`Facture ${type==='achat'?'reçue d’un fournisseur par':'émise à un client par'} l'entreprise « ${C.nom} » (Québec). Plan comptable :\n${PLAN.filter(([n])=>/^[45-9]/.test(n)).map(p=>p.join(' ')).join('\n')}\n${text?'\nTexte de la facture :\n'+text:'\nLa facture est dans l’image jointe.'}\n\nRéponds uniquement en JSON : {"tiers":"nom du ${type==='achat'?'fournisseur':'client'}","numero":"","date":"AAAA-MM-JJ","echeance":"AAAA-MM-JJ ou null","avant_taxes":0.00,"tps":0.00,"tvq":0.00,"total":0.00,"description":"5 mots max","compte":"numéro du plan le plus probable (${type==='achat'?'dépense':'revenu'})"}`;
  const r=await sampleFn.json(prompt,imgs?{images:imgs,modelTier:'default'}:{modelTier:'default'});
  const c=v=>Math.round(Number(v||0)*100);const tot=c(r?.total);if(!tot)throw new Error('vide');const tps=c(r.tps),tvq=c(r.tvq);let ht=c(r.avant_taxes);if(!ht)ht=tot-tps-tvq;
  const acct=PLAN.some(p=>p[0]===String(r.compte))?String(r.compte):'';
  return{type,tiers:String(r.tiers||'').slice(0,80)||'(inconnu)',no:String(r.numero||'').slice(0,30),date:toISO(String(r.date||''))||new Date().toISOString().slice(0,10),ech:toISO(String(r.echeance||''))||'',acct:acct||C.tr,ht,tps,tvq,total:tot,desc:String(r.description||'').slice(0,60),src:f.name}}
async function handleInv(files){if(!sampleFn){$('invMsg').textContent='La lecture des factures demande l’IA, indisponible ici. Utilisez « Nouvelle facture ».';return}
  const type=$('invType').value;let ok=0,bad=[];
  for(const [k,f] of files.entries()){$('invMsg').textContent=`L'IA lit ${f.name} (${k+1}/${files.length})…`;
    try{const i=await readInvoice(f,type);const dup=INV.find(x=>x.tiers===i.tiers&&x.total===i.total&&x.date===i.date);if(dup){bad.push(f.name+' (déjà entrée)');continue}await saveInv(i);INV.unshift(i);ok++}
    catch(err){bad.push(f.name+(err.message==='photos'?' (photos non prises en charge ici : utilisez un PDF)':''))}}
  afterInv();$('invMsg').textContent=`${ok} facture(s) lue(s) et inscrite(s). Vérifiez le compte de chacune.${bad.length?' Non lues : '+bad.join(', ')+'.':''}`}
$('invFile').onchange=e=>{const f=[...e.target.files];e.target.value='';handleInv(f)};dropzone($('invDrop'),handleInv);
function agingHtml(type,to){const L=INV.filter(i=>i.type===type&&i.date<=to&&(!i.pay||i.pay.date>to));const by=new Map();
  L.forEach(i=>{const age=dd(i.ech||i.date,to)*(to>=(i.ech||i.date)?1:-1);const b=age<=30?0:age<=60?1:age<=90?2:3;const o=by.get(i.tiers)||[0,0,0,0,0];o[b]+=i.total;o[4]+=i.total;by.set(i.tiers,o)});
  const T=[0,0,0,0,0];let x='';[...by].sort((a,b)=>b[1][4]-a[1][4]).forEach(([n,o])=>{o.forEach((v,k)=>T[k]+=v);x+=`<tr><td>${esc(n)}</td>${o.map(v=>`<td class="num">${fmtN(v)}</td>`).join('')}</tr>`});
  return `<h2>${type==='achat'?'Comptes fournisseurs':'Comptes clients'} au ${esc(to)} : âge des comptes</h2><table class="rep"><tr class="sec"><td>${type==='achat'?'Fournisseur':'Client'}</td><td class="num">0-30 j</td><td class="num">31-60 j</td><td class="num">61-90 j</td><td class="num">90+ j</td><td class="num">Total</td></tr>${x||'<tr><td colspan="6" class="empty">Aucune facture ouverte.</td></tr>'}<tr class="tot"><td>Total</td>${T.map(v=>`<td class="num">${fmtN(v)||'0,00'}</td>`).join('')}</tr></table>`}


/* Payer une facture d'achat (ou encaisser une vente) sans transaction bancaire : payée par la carte ou le compte personnel d'un actionnaire, en argent, etc.
   Écriture : achat Dt comptes fournisseurs / Ct compte choisi; vente Dt compte choisi / Ct comptes clients. « Non payée » la retire. */
function invPayer(i,tr){const nx=tr.nextElementSibling;if(nx?.classList.contains('ipayrow')){nx.remove();return}
  const ach=i.type==='achat',def=C.invPayAcc||findAcc(/AVANCES? .*ACTIONNAIRE|PRETS? DES? PROPRIETAIRES?|ACTIONNAIRE/)||'';
  const row=document.createElement('tr');row.className='ipayrow';row.innerHTML=`<td colspan="7"><div class="row" style="gap:8px;align-items:flex-end;flex-wrap:wrap;background:var(--soft);padding:10px 12px;border-radius:10px">
    <label class="f" style="margin:0;min-width:280px;flex:1">${ach?'Payée avec (compte d’où vient l’argent)':'Encaissée dans'}<select class="ipA"><option value="">— choisir —</option>${OPTS}</select><small class="note">${ach?'Ex. le compte de l’actionnaire qui l’a payée de sa poche, une carte de crédit, la petite caisse.':'Ex. la petite caisse pour un paiement comptant.'}</small></label>
    <label class="f" style="margin:0">Date du paiement<input type="date" class="ipD" value="${esc(i.date)}"></label>
    <button class="pri ipOk">Enregistrer le paiement</button><span class="msg ipM"></span></div></td>`;tr.after(row);
  const sel=row.querySelector('.ipA');if(def)sel.value=def;
  row.querySelector('.ipOk').onclick=async()=>{const a=sel.value,d=row.querySelector('.ipD').value;const M=row.querySelector('.ipM');
    if(!a){M.textContent='Choisissez le compte.';return}if(!d){M.textContent='Date requise.';return}if(lk(d)){M.textContent='Exercice fermé à cette date.';return}
    /* compte bancaire ou carte déjà versé par relevé : le paiement y est sans doute déjà (souvent classé en dépense). L'écriture le compterait deux fois : on lie plutôt la transaction du relevé à la facture. */
    try{if(!LED){LED=await loadLedger();i=INV.find(x=>x.id===i.id)||i}const m0=i.total*(ach?-1:1);const cand=LED.filter(e=>e.kind==='rel'&&e.src===a&&e.amt===m0&&Math.abs(dd(e.date,d))<=20&&e.st!=='facture').sort((x,y)=>Math.abs(dd(x.date,d))-Math.abs(dd(y.date,d)));
      if(cand.length){const t=cand[0];if(confirm(`Ce paiement est déjà dans le relevé du compte ${a} : ${t.date} « ${t.desc} » ${fmt(Math.abs(t.amt))}, classé en ${t.acct||'?'} ${accName(t.acct||'')}.\n\nOK : lier cette transaction à la facture (elle passe au compte ${ach?'fournisseurs':'clients'}; pas de double dépense).\nAnnuler : ne rien faire.`)){
        const ctr0=ach?cfAcc():ccAcc();await majTx(t.mois,t.src,t.i,x=>Object.assign(x,{acct:ctr0,tax:false,st:'facture',inv:i.id,unk:false,why:`Paiement de la facture ${i.no||''} ${i.tiers}`.replace(/\s+/g,' ')}));
        i.pay={date:t.date,desc:t.desc};await saveInv(i);audit('Facture liée au relevé',`${i.tiers} ${i.no||''} ${fmt(i.total)} ↔ ${t.date} ${t.desc}`);LED=null;renderInv()}return}}catch(e){console.warn(e)}
    const ctr=ach?cfAcc():ccAcc(),m=i.total;const lines=ach?[{a:ctr,d:m,c:0},{a,d:0,c:m}]:[{a,d:m,c:0},{a:ctr,d:0,c:m}];
    const doc={date:d,ref:'PAI',desc:`Paiement ${ach?'de la facture':'reçu, facture'} ${i.no||''} ${i.tiers} — ${accName(a)}`.replace(/\s+/g,' ').slice(0,120),type:'je',ex:exOf(d),lines,inv:i.id,updated:new Date().toISOString()};
    try{let id;if(local){id='j'+Date.now();LOCAL.je=LOCAL.je||{};LOCAL.je[C.id+'/'+id]=doc}else{const r=(await jeCol()).doc();id=r.id;await r.set(doc)}
      i.pay={date:d,desc:`Payée par ${a} ${accName(a)}`,je:id,acct:a};await saveInv(i);C.invPayAcc=a;saveClient();audit('Facture payée (écriture)',`${i.tiers} ${i.no||''} ${fmt(m)} par ${a}`);LED=null;renderInv()}
    catch(err){M.textContent='Enregistrement impossible : '+(err.message||err)}}}
/* supprimer une facture au complet, avec l'écriture de son paiement (si elle a été payée hors relevé) */
async function invSupprimer(id){await loadInv();const iv=INV.find(x=>x.id===id);if(!iv)throw new Error('Facture introuvable.');if(lk(iv.date))throw new Error('Cet exercice est fermé : rouvrez-le pour supprimer la facture.');
  audit('Facture supprimée',`${iv.type==='achat'?'Achat':'Vente'} ${iv.no||''} ${iv.tiers} ${iv.date} ${fmt(iv.total||0)}`);
  if(iv.pay?.je){try{if(local)delete LOCAL.je?.[C.id+'/'+iv.pay.je];else await(await jeCol()).doc(iv.pay.je).delete()}catch(e){}}
  else if(iv.pay){/* payée par une transaction de relevé (peut-être dans un autre mois) : elle revient au transitoire, à reclasser */try{if(!LED)LED=await loadLedger();const t=LED.find(e=>e.kind==='rel'&&e.st==='facture'&&(e.inv===id||(e.date===iv.pay.date&&e.desc===iv.pay.desc&&Math.abs(e.amt)===iv.total)));
    if(t){await majTx(t.mois,t.src,t.i,x=>{Object.assign(x,{acct:C.tr,st:'transit',unk:true,why:`Facture ${iv.no||''} ${iv.tiers} supprimée : à reclasser`.replace(/\s+/g,' ')});delete x.inv})}}catch(e){console.warn(e)}}
  if(local)delete LOCAL.inv[C.id+'/'+id];else await(await invCol()).doc(id).delete();
  INV=INV.filter(i=>i.id!==id);if(P&&P.tx.some(t=>t.inv===id)){P.tx.forEach(t=>{if(t.inv===id)delete t.inv});matchInvoices(P.tx);render();savePer()}LED=null}
