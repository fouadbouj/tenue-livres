/* Centre clients — intranet : rappels TPS/TVQ, documents reçus, soumissions du portail client */
/* FICHIER CONSTRUIT : ne pas modifier ici. Modifier src/gestion/*.js puis lancer « python3 build-gestion.py ». */
(()=>{
const cfg=window.CONFIG||{},sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
/* Aujourd'hui (AAAA-MM-JJ, heure locale) et maintenant (horodatage ISO, UTC) */
const jourISO=()=>new Date().toLocaleDateString('fr-CA'),instantISO=()=>new Date().toISOString();
/* Journal d'activité : chaque création, modification ou suppression faite dans la Gestion est notée (qui, quoi, quand) dans cc_journal.
   Les valeurs sensibles (compte bancaire, NAS, codes) ne sont jamais copiées : seulement les noms des champs changés. */
/* Numéros de compte complets des accords de DPA : ils sont chiffrés dans la base (supabase/chiffrement_dpa.sql) et ne se lisent
   qu'avec cc_dpa_comptes(). Avant la migration, la colonne « compte » contient encore le numéro en clair. */
/* documents reçus avec un message : « Nouveau » tant qu'ils ne sont pas téléchargés (les envois de plus de 45 jours ne comptent plus comme nouveaux) */
/* preuves de réception (cc_consultations) : ouvertures par le client des contrats, factures et documents envoyés */
let CONS=[];
const consOf=(objet,id)=>CONS.filter(x=>x.objet===objet&&x.objet_id===id);
const consHeure=v=>new Date(v.le).toLocaleString('fr-CA',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
function consTag(objet,id,envoye){const V=consOf(objet,id).sort((a,b)=>String(a.le).localeCompare(String(b.le)));
  if(!V.length)return envoye?`<br><small class="sub">✉ pas encore consulté</small>`:'';
  return`<br><small class="sub" title="${esc(V.map(v=>consHeure(v)+' · '+(v.via==='lien'?'lien du courriel':'portail')+(v.courriel?' · '+v.courriel:'')).join('\n'))}">👁 consulté ${V.length} fois · 1<sup>re</sup> fois le ${esc(consHeure(V[0]))}</small>`}
const msgDocNouveau=m=>!DOCMSG[m.id]&&(Date.now()-new Date(m.created_at))/864e5<=45;
async function dpaComptes(){try{const r=await sb.rpc('cc_dpa_comptes');if(!r.error&&Array.isArray(r.data)){const m=new Map(r.data.map(x=>[x.id,x.compte]));ACCD.forEach(a=>{if(!m.has(a.id))m.set(a.id,a.compte)});return m}}catch(_){}
  return new Map(ACCD.map(a=>[a.id,a.compte]))}
const JT={cc_clients:'Fiche client',cc_factures:'Facture',pc_soumissions:'Impôts perso',cc_publications:'Document publié',cc_contrats:'Contrat',cc_dpa_accords:'Accord DPA',cc_acces:'Accès au portail',cc_taches:'Tâche',cc_echeances:'Échéance',cc_demandes:'Demande TPS/TVQ',cc_services:'Questionnaire',cc_messages:'Message au client',cc_lots_dpa:'Lot Desjardins',cc_parametres:'Paramètres',cc_rendezvous:'Rendez-vous'};
const JSENS=/compte|transit|institution|nas|code|jeton|specimen|secret|mot_de_passe/i,JACT={insert:'a créé',update:'a modifié',upsert:'a enregistré',delete:'a supprimé'};
const jFrom=sb.from.bind(sb);
function jEcrire(t,m,vals,q){try{if(t==='cc_parametres'&&/relances_jour|configuration/.test(JSON.stringify(vals?.cle||'')))return;
  const V=Array.isArray(vals)?vals:[vals||{}],u=q&&q.url?new URL(String(q.url)):null,f=k=>{const x=u?.searchParams.get(k);return x&&/^eq\./.test(x)?x.slice(3):null};
  const id=f('id')||V[0]?.id||null,cid=V[0]?.client_id||f('client_id')||(t==='cc_clients'?id:null)||(t==='cc_factures'?FAC.find(x=>x.id===id)?.client_id:null)||(t==='cc_publications'?PUB.find(x=>x.id===id)?.client_id:null)||null;
  const nomC=t==='cc_clients'?(V[0]?.nom||CLI.find(c=>c.id===id)?.nom):cid?CLI.find(c=>c.id===cid)?.nom:'';
  const champs=m==='delete'?'':Object.keys(V[0]||{}).filter(k=>!['updated_at','created_at','id','client_id'].includes(k));
  const JN={checklist:'étapes d’ouverture',telephone:'téléphone',registre:'registre (REQ)',personnes_charge:'personnes à charge',contacts:'autres personnes',note_cabinet:'note au client',envoye_le:'envoi',derniere_relance:'relance',fin_exercice:'fin d’exercice',no_entreprise:'numéro d’entreprise',paye_le:'date de paiement',signe_le:'signature',lignes:'lignes',adresse:'adresse',courriel:'courriel'};
  const det=champs?champs.map(k=>k==='statut'?`statut → ${V[0][k]}`:(JN[k]||k.replace(/_/g,' '))).slice(0,8).join(', '):'';
  const obj=t==='cc_factures'?(FAC.find(x=>x.id===id)?.numero||V[0]?.numero||''):t==='pc_soumissions'?(()=>{const s=PCS.find(x=>x.id===id);return s?`${s.formulaire?.prenom||''} ${s.formulaire?.nom||''} ${s.annee}`.trim():''})():'';
  const texte=`${JACT[m]||m} : ${JT[t]}${obj?' '+obj:''}${nomC&&t!=='cc_clients'?' ('+nomC+')':t==='cc_clients'&&nomC?' '+nomC:''}${V.length>1?` (${V.length} lignes)`:''}${det?' — '+det:''}`;
  jFrom('cc_journal').insert({qui:who(),table_nom:t,action:m,client_id:cid,objet_id:id?String(id):null,texte:texte.slice(0,500)}).then(()=>{},()=>{})}catch(e){}}
sb.from=t=>{const q=jFrom(t);if(!JT[t])return q;for(const m of ['insert','update','upsert','delete']){const o=q[m];if(typeof o!=='function')continue;
  q[m]=(...a)=>{const r=o.apply(q,a);try{const ot=r.then.bind(r);r.then=(ok,ko)=>ot(res=>{if(!res?.error)jEcrire(t,m,a[0],r);return ok?ok(res):res},ko)}catch(e){}return r}}return q};

const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* Dates : un seul formateur et un cache (toLocaleDateString recrée un formateur à chaque appel, très lent sur 10 000 dates) */
const DLF=new Intl.DateTimeFormat('fr-CA',{day:'numeric',month:'short',year:'numeric'}),DLC=new Map(),MLF=new Intl.DateTimeFormat('fr-CA',{month:'long',year:'numeric',timeZone:'UTC'});
const SITE=cfg.APP_URL||location.origin,dl=x=>{if(!x)return'—';let r=DLC.get(x);if(r===undefined){const d=new Date(x.length===10?x+'T12:00':x);r=isNaN(d)?'Invalid Date':DLF.format(d);if(DLC.size>20000)DLC.clear();DLC.set(x,r)}return r};
let CMD=[],CMDERR='',CMDV=null,CMDF='atraiter',PCM=[],SVC=[],ACC=[],PUB=[],MSG=[],CLI=[],DEM=[],PCS=[],TAB=location.hash==='#paiements'?'pay':location.hash==='#services'?'dt':location.hash==='#commandes'?'cmd':location.hash==='#echeancier'?'board':'acc',PAYF='',NEWPAY=new Set(),EDIT=null,FILT='atraiter',PCY=null;
window.ccClients=()=>CLI; /* pour cherche.js : reconnaître les menus de clients */
const notify=(m,err)=>{let t=document.getElementById('ntf');if(!t){t=document.createElement('div');t.id='ntf';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=(err?'':'✓ ')+m;t.className=(err?'err ':'')+'on';clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),4200)};
window.CCsb=sb;window.CCnotify=(m,e)=>notify(m,e);
window.tlGuideFn=n=>sb.functions.invoke('guide',{body:{nom:n}});
const fn=async(name,body)=>{const{data,error}=await sb.functions.invoke(name,{body});if(error){let m=error.message;try{m=(await error.context.json()).error||m}catch(e){}throw new Error(m)}if(data?.error)throw new Error(data.error);return data};

/* périodes terminées (même logique que la fonction cc-rappels) */
const iso=d=>d.toISOString().slice(0,10),finMois=(y,m)=>new Date(Date.UTC(y,m,0));
function periodes(c,auj=new Date()){const pas=c.frequence==='mensuelle'?1:c.frequence==='trimestrielle'?3:12,M=+String(c.tps_fin_exercice||'').slice(0,2)||(pas===1?12:0),dep=new Date(c.depuis+'T00:00:00Z'),out=[];if(!M)return out;   /* fin d'exercice TPS/TVQ distincte de celle de l'impôt : sans elle (trimestriel ou annuel), aucune période */
  for(let y=dep.getUTCFullYear()-1;y<=auj.getUTCFullYear();y++)for(let m=1;m<=12;m++){if(pas>1&&((m-M)%pas+pas)%pas!==0)continue;const fin=finMois(y,m);if(fin>=auj||fin<dep)continue;
    out.push({periode:`${pas===1?'M':pas===3?'T':'A'}-${iso(fin)}`,debut:iso(new Date(Date.UTC(y,m-pas,1))),fin:iso(fin),echeance:iso(pas===12?finMois(y,m+3):finMois(y,m+1))})}return out}
const STP={'à envoyer':'g','envoyée':'g','reçue':'ok','apportée au bureau':'ok','traitée':'','annulée':''};

/* Supabase renvoie au plus 1000 lignes par requête : on lit par tranches de 1000 pour ne jamais perdre de données quand le cabinet grandit */
async function tout(mk){let out=[];for(let i=0;;i+=1000){const q=mk(),r=q.range?await q.range(i,i+999):await q;if(r.error)return r;const L=r.data||[];out=out.concat(L);if(!q.range||L.length!==1000||i>=200000)return{data:out,error:null}}}
/* Un seul rechargement à la fois : les appels rapprochés (plusieurs clics) sont regroupés en un seul rechargement de plus */
let LDP=null,LDA=false;
function load(){if(LDP){LDA=true;return LDP}LDP=(async()=>{try{do{LDA=false;await load0()}while(LDA)}finally{LDP=null}})();return LDP}
async function load0(){const T=(t,o,asc)=>tout(()=>{const q=sb.from(t).select('*');return o?q.order(o,{ascending:!!asc}):q});
  const[a,b,c,d,e,f,g,h,k,l,m1,m2,m3,m4,m5,m6,m7,m8,m9]=await Promise.all([T('cc_clients','nom',1),T('cc_demandes','fin'),T('pc_soumissions','updated_at'),T('cc_acces'),T('cc_publications','created_at'),T('cc_messages','created_at',1),T('cc_contrats'),T('cc_taches'),T('cc_notes','created_at'),T('cc_echeances'),T('cc_dpa_accords'),T('cc_factures'),T('cc_lots_dpa'),T('cc_parametres'),T('cc_services','created_at'),T('pc_messages','created_at'),T('cc_commandes','created_at'),T('cc_correspondances','recu_le'),T('cc_consultations','le')]);CONS=m9?.error?[]:(m9?.data||[]);COR=m8.error?null:(m8.data||[]);CMD=m7.error?[]:(m7.data||[]);CMDERR=m7.error?m7.error.message:'';PCM=(m6.data||[]).filter(x=>!x.traite_le);
  ACC=d.data||[];PUB=e.data||[];MSG=f.data||[];CTR=g.data||[];TCH=h.data||[];NOT=k.data||[];ECH=l.data||[];ACCD=m1.data||[];FAC=m2.data||[];LOTS=m3.data||[];SVC=m5.data||[];MDLP=(m4.data||[]).find(x=>x.cle==='courriels')?.valeur||{};window.COURRIELS?.charger(MDLP);PAR=(m4.data||[]).find(x=>x.cle==='facturation')?.valeur||{};REPR=(m4.data||[]).find(x=>x.cle==='representant')?.valeur||{};CAB=(m4.data||[]).find(x=>x.cle==='cabinet')?.valeur||{};CONF=(m4.data||[]).find(x=>x.cle==='configuration')?.valeur||{};SAUVP=(m4.data||[]).find(x=>x.cle==='sauvegarde')?.valeur||null;DOCMSG=(m4.data||[]).find(x=>x.cle==='docs_messages')?.valeur?.ids||{};setTimeout(fixEmetteurs,0);
  if(a.error){$('tdem').innerHTML=`<div class="card"><p class="msg err">Lecture impossible : ${esc(a.error.message)}. Avez-vous exécuté le fichier supabase/portail_centre.sql?</p></div>`;return}
  CLI=a.data||[];DEM=b.data||[];PCS=c.data||[];render()}
/* Rôles : un employé (« membre ») ne voit pas la facturation, les paiements, la sauvegarde ni la configuration */
let ADMIN=true,ME=null;const ADM_TABS=['fact','pay','sauv','conf'];
function render(){if(TAB==='sauv'){TAB='conf';BOPEN.confsauvCard=true}if(!ADMIN&&ADM_TABS.includes(TAB))TAB='board';document.querySelectorAll('#tabs button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.t===TAB);if(ADM_TABS.includes(b.dataset.t))b.hidden=!ADMIN});['acc','board','dem','cli','pay','tache','corr','pc','fact','dt','cmd','conf','rdv'].forEach(k=>$('t'+k).hidden=k!==TAB);badge();confBan();({board:rBoard,dem:rDem,cli:rCli,pay:rPay,tache:rTache,corr:rCorr,pc:rPc,rdv:rRdv,fact:rFact,dt:rDt,cmd:rCmd,acc:rAcc,conf:rConf,sauv:()=>window.rSauv&&window.rSauv()})[TAB]()}

/* ---------- documents à recevoir ---------- */
function rDem(){const nm=id=>CLI.find(c=>c.id===id)?.nom||'?';
  const manquantes=CLI.filter(c=>c.actif).flatMap(c=>periodes(c).filter(p=>(Date.now()-new Date(p.fin))/864e5<=120&&!DEM.some(d=>d.client_id===c.id&&d.periode===p.periode)).map(p=>({...p,client_id:c.id})));
  /* Boîte de réception des documents : « Nouveau » = déposé dans le portail et pas encore téléchargé; le ZIP le marque téléchargé (statut traitée) */
  if(!['recus','ouvertes','toutes'].includes(FILT))FILT='recus';
  const GR={recus:['reçue','apportée au bureau','traitée'],ouvertes:['à envoyer','envoyée']};
  /* documents déposés avec un message (portail › Autres documents) : même boîte de réception */
  const MD=MSG.filter(m=>m.auteur==='client'&&(m.fichiers||[]).length),mdNouv=msgDocNouveau;
  const nNouv=DEM.filter(d=>d.statut==='reçue').length+MD.filter(mdNouv).length;
  const lim30=new Date(Date.now()-30*864e5).toISOString(),recent=d=>d.statut==='reçue'||String(d.recu_le||'')>=lim30;
  const L=DEM.filter(d=>FILT==='toutes'||(GR[FILT]||[]).includes(d.statut)&&(FILT!=='recus'||recent(d))).sort((a,b)=>FILT==='recus'?(b.statut==='reçue')-(a.statut==='reçue')||String(b.recu_le||'').localeCompare(String(a.recu_le||'')):0);
  $('tdem').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><div class="row">${[['recus','Documents reçus'],['ouvertes','Demandes envoyées'],['toutes','Toutes']].map(([k,l])=>`<button class="sm${FILT===k?' pri':''}" data-f="${k}"${k==='ouvertes'?' title="Historique des courriels envoyés : aucun suivi à faire, le système envoie la demande et un seul rappel"':''}>${l}${k==='recus'&&nNouv?` <span class="pill${FILT!==k?' ok':''}" style="margin-left:4px${FILT===k?';background:rgba(255,255,255,.22);color:#fff':''}" title="Déposés dans le portail, pas encore téléchargés">${nNouv} nouveau${nNouv>1?'x':''}</span>`:''}</button>`).join('')}</div>
    <div class="row">${manquantes.length?`<button class="sm" id="gen" title="Normalement fait automatiquement chaque nuit">Créer les demandes manquantes (${manquantes.length})</button>`:''}<button class="sm" id="tour" title="Normalement fait automatiquement chaque matin">Envoyer maintenant les courriels prévus aujourd’hui</button></div></div>
    <p class="sub" style="margin:10px 0 0;font-size:14px">Automatique : le <strong>1<sup>er</sup> du mois</strong> qui suit la fin d’une période, le client reçoit la demande de documents, attendus <strong>au plus tard le 10</strong>. S’ils ne sont pas déposés dans le portail : <strong>un seul rappel, le 10</strong> (« si vous nous les avez déjà remis, veuillez ignorer ce rappel »). Ensuite, plus aucun envoi : <strong>2 courriels au plus par période</strong>. Le rappel ne part pas si le client a déposé ses documents dans le portail. Les documents déposés dans le portail arrivent ici (« Documents reçus », marqués <strong>Nouveau</strong>) et vous recevez un courriel. Téléchargez-les d’un coup avec <strong>⬇ ZIP</strong> : ils sont alors marqués « téléchargés » et restent dans cette liste 30 jours, puis seulement dans « Toutes » et dans la fiche du client (onglet Portail et documents). Le suivi du travail (déclarations, échéances) se fait dans l’Échéancier et les Tâches. Un client qui fonctionne toujours sur papier : décochez « Envoyer automatiquement les demandes de documents » dans sa fiche.</p><div class="msg" id="dM"></div>
    <div class="scroll"><table style="margin-top:8px"><thead><tr><th>Client</th><th>Période</th><th>Échéance</th><th>Statut</th><th>Rappels</th><th>Documents</th><th></th></tr></thead><tbody>
    ${L.map(d=>`<tr><td><strong>${esc(nm(d.client_id))}</strong></td><td>${dl(d.debut)} au ${dl(d.fin)}</td><td>${dl(d.echeance)}</td><td><span class="pill ${d.statut==='reçue'?'r':STP[d.statut]||''}">${esc({'apportée au bureau':'reçue hors portail','reçue':'Nouveau','traitée':'téléchargé'}[d.statut]||d.statut)}</span>${d.recu_le?`<br><small class="sub">${dl(d.recu_le)}</small>`:''}</td><td>${d.rappels}${d.dernier_rappel?`<br><small class="sub">${dl(d.dernier_rappel)}</small>`:''}</td>
      <td>${(d.fichiers||[]).length?`<div class="row" style="gap:6px;align-items:center;flex-wrap:nowrap"><strong style="white-space:nowrap">${d.fichiers.length} document${d.fichiers.length>1?'s':''}</strong><button class="sm${d.statut==='reçue'?' pri':''}" data-demzip="${d.id}" title="Télécharger tous les documents en un fichier .zip">⬇ ZIP</button></div><details style="margin-top:4px"><summary style="cursor:pointer;font-size:13px" class="sub">Voir la liste</summary>${d.fichiers.map(f=>`<a href="#" data-file="${esc(f.path)}" style="display:block;font-size:13px">${esc(f.nom)}</a>`).join('')}</details>`:'—'}</td>
      <td><div class="row" style="gap:6px">${['à envoyer','envoyée'].includes(d.statut)?`<button class="sm" data-send="${d.id}">Envoyer</button>`:''}<button class="sm" data-link="${d.id}">Copier le lien</button>${['à envoyer','envoyée'].includes(d.statut)?`<button class="sm danger" data-st="${d.id}" data-v="annulée">Annuler</button>`:''}</div></td></tr>`).join('')||'<tr><td colspan="7" class="sub">Aucune demande.</td></tr>'}${FILT==='ouvertes'?'':MD.filter(m=>FILT==='toutes'||mdNouv(m)||String(m.created_at)>=lim30).sort((a,b)=>mdNouv(b)-mdNouv(a)||String(b.created_at).localeCompare(String(a.created_at))).map(m=>`<tr><td><strong>${esc(nm(m.client_id))}</strong></td><td>Autres documents<br><small class="sub">${esc(String(m.texte||'').split('\n')[0].slice(0,60))}</small></td><td>—</td><td><span class="pill ${mdNouv(m)?'r':''}">${mdNouv(m)?'Nouveau':'téléchargé'}</span><br><small class="sub">${dl(m.created_at)}</small></td><td>—</td>
      <td><div class="row" style="gap:6px;align-items:center;flex-wrap:nowrap"><strong style="white-space:nowrap">${m.fichiers.length} document${m.fichiers.length>1?'s':''}</strong><button class="sm${mdNouv(m)?' pri':''}" data-msgzip="${m.id}" title="Télécharger tous les documents en un fichier .zip">⬇ ZIP</button></div><details style="margin-top:4px"><summary style="cursor:pointer;font-size:13px" class="sub">Voir la liste</summary>${m.fichiers.map(f=>`<a href="#" data-file="${esc(f.path)}" style="display:block;font-size:13px">${esc(f.nom)}</a>`).join('')}</details></td>
      <td></td></tr>`).join('')}</tbody></table></div></div>`}

/* ---------- dossiers clients ---------- */
const FORMES=['Société par actions','Entreprise individuelle','Société de personnes','OBNL','Fiducie','Particulier'];
const CHK=[['contrat','Contrat de services signé',1],['identite','Identité du client vérifiée (pièce d’identité)'],['conflits','Vérification des conflits d’intérêts'],['procRQ','Procuration Revenu Québec (représentant professionnel)'],['procARC','Autorisation ARC (Représenter un client)'],['portail','Accès au portail client créé',1],['intranet','Dossier comptable ouvert dans l’intranet'],['anterieurs','Documents des années antérieures reçus (états financiers, déclarations, avis de cotisation)']];
const STC={prospect:'g',actif:'ok',inactif:''};
let COR=[],FT='fiche',CQ='',CS='actif',CT='ent',CN=100,CTR=[],TCH=[],NOT=[],ECH=[],CED=null;
const societe=c=>c.type!=='particulier'&&!/individuelle|personnes|Particulier/.test(c.forme||'');
/* Client sans contrat (honoraires inclus dans une autre société, société du cabinet…) : checklist.sansContrat={raison,inclus} */
const sansCtr=c=>c?.checklist?.sansContrat||null;
const sansCtrTxt=c=>{const s=sansCtr(c);if(!s)return'';const k=s.inclus&&CLI.find(x=>x.id===s.inclus);return s.raison==='inclus'?`honoraires inclus dans ${k?k.nom:'une autre société'}`:s.raison==='cabinet'?'société du cabinet':(s.note||'pas de contrat requis')};
const chkAuto=(c,k)=>k==='contrat'?(!!sansCtr(c)||CTR.some(x=>x.client_id===c.id&&x.statut==='signé')):k==='portail'?ACC.some(a=>a.client_id===c.id&&a.user_id):false;
function rCli(){if(EDIT)return rFiche();
  const q=CQ.toLowerCase(),estP=c=>c.type==='particulier',L=CLI.filter(c=>(CS==='tous'||(c.statut||'actif')===CS)&&(CT==='tous'||(CT==='part')===estP(c))&&(!q||[c.nom,c.registre?.nom2,c.contact,c.courriel,c.neq,c.no_entreprise,c.groupe,c.telephone,...(c.contacts||[]).map(k=>k.nom)].some(v=>(v||'').toLowerCase().includes(q))));
  const nb=k=>CLI.filter(c=>(c.statut||'actif')===k&&(CT==='tous'||(CT==='part')===estP(c))).length,nt=k=>CLI.filter(c=>(CS==='tous'||(c.statut||'actif')===CS)&&(k==='tous'||(k==='part')===estP(c))).length;
  const ong=(k,l)=>`<button data-ct="${k}" style="border:0;background:none;padding:8px 2px;margin-right:18px;font-weight:700;font-size:16px;cursor:pointer;color:${CT===k?'var(--ink,#14213d)':'var(--mute,#6b7a90)'};border-bottom:3px solid ${CT===k?'var(--gold,#c99d45)':'transparent'}">${l} <span style="font-weight:500;color:var(--mute,#6b7a90)">${nt(k)}</span></button>`;
  $('tcli').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);margin-bottom:12px"><span>${ong('ent','Entreprises')+ong('part','Particuliers')}</span><span class="row" style="gap:8px"><button class="sm" id="t2Imp" title="Compléter les fiches existantes à partir du tableau tiré des T2/CO-17 (NE, NEQ, adresse, fin d’exercice)">Compléter les fiches (T2)</button><button class="sm" id="reqImp" title="Importer l’échéancier des mises à jour annuelles (Excel) : NEQ, contact, date limite et mot de passe clicSÉQUR dans le coffre">Importer l’échéancier REQ</button><button class="sm" id="cImp" title="Liste des entreprises à imprimer, pour suivre l’envoi des trousses et des contrats">🖨 Liste de suivi à imprimer</button>${CTR.some(k=>k.statut==='envoyé')?`<button class="sm" id="kMaj" title="Remplace le texte des contrats envoyés et pas encore signés par la version actuelle (accord de DPA, etc.), sans envoyer de nouveau courriel">↻ Mettre à jour les contrats non signés (${CTR.filter(k=>k.statut==='envoyé').length})</button>`:''}<button class="pri" id="cNew">+ Nouveau client</button></span></div>
    <div class="row" style="gap:8px;align-items:center"><input id="cQ" value="${esc(CQ)}" placeholder="Rechercher : nom, courriel, téléphone, groupe…" style="flex:1;max-width:420px">
      <select id="cS" title="Statut" style="width:auto">${[['actif','Actifs'],['prospect','Prospects'],['inactif','Inactifs'],['tous','Tous les statuts']].map(([k,l])=>`<option value="${k}"${CS===k?' selected':''}>${l}${k!=='tous'?` (${nb(k)})`:''}</option>`).join('')}</select>${(()=>{const n=ADMIN?dbls().reduce((x,g)=>x+g.length-1,0):0;return n?`<button class="sm" id="cDbl" title="Même nom : garde la fiche la plus complète, supprime les autres si rien n’y est rattaché">🧹 ${n} doublon${n>1?'s':''} — nettoyer</button>`:''})()}</div>
    <style>.tpart th:nth-child(2),.tpart td:nth-child(2),.tpart th:nth-child(4),.tpart td:nth-child(4),.tpart th:nth-child(5),.tpart td:nth-child(5){display:none}</style><div class="scroll" style="margin-top:12px"><table class="${CT==='part'?'tpart':''}"><thead><tr><th>Client</th><th>Type</th><th>Coordonnées</th><th>Fin d’exercice</th><th title="Ce que le cabinet produit pour ce client : TPS/TVQ (et sa fréquence), paie et remises de DAS">Obligations</th><th>Dossier</th><th></th></tr></thead><tbody>
    ${L.slice(0,CN).map(c=>{const ck=CHK.filter(([k])=>chkAuto(c,k)||c.checklist?.[k]).length,unread=MSG.filter(m=>m.client_id===c.id&&m.auteur==='client'&&!m.lu).length,ct=CTR.filter(x=>x.client_id===c.id&&x.statut!=='annulé').sort((a,b)=>b.created_at.localeCompare(a.created_at))[0];
      const mq=manquants(c),cj=c.type==='particulier'&&(c.contacts||[]).find(k=>/conjoint|epoux|époux/i.test(k.role||''));return `<tr><td><strong>${esc(c.nom)}${cj?' et '+esc(cj.nom):''}</strong>${c.registre?.nom2?`<br><small class="sub">« ${esc(c.registre.nom2)} »</small>`:''}${mq.m.length||mq.fmt.length?` <span class="pill r" title="${esc([...mq.m.map(x=>CHAMPS[x]),...mq.fmt.map(([x,w])=>CHAMPS[x]+' ('+w+')')].join(', '))}">Fiche incomplète</span>`:''}${c.groupe?`<br><small class="sub">Groupe : ${esc(c.groupe)}</small>`:''}${c.contact&&c.contact!==c.nom?`<br><small class="sub">${esc(c.contact)}</small>`:''}</td><td>${c.type==='particulier'?'Particulier':esc(c.forme||'Entreprise')}<br><span class="pill ${STC[c.statut||'actif']}">${esc(c.statut||'actif')}</span></td>
      <td>${esc(c.courriel||'—')}${c.telephone?`<br><small>${esc(c.telephone)}</small>`:''}</td><td>${c.type==='particulier'?'—':esc(c.fin_exercice)}</td>
      <td>${[c.tps_tvq!==false&&c.type!=='particulier'?`TPS/TVQ ${esc(c.frequence)}`:'',c.employeur?'Employeur (paie, DAS)':''].filter(Boolean).join('<br>')||'—'}</td>
      <td><small title="${esc(CHK.map(([k,t])=>(chkAuto(c,k)||c.checklist?.[k]?'✓ ':'☐ ')+t).join('\n'))}" style="cursor:help;border-bottom:1px dotted currentColor">Ouverture : ${ck}/${CHK.length}</small><br>${ct?`<span class="pill ${ct.statut==='signé'?'ok':'g'}">Contrat ${esc(ct.statut)}</span>`:(c.type==='particulier'?'':sansCtr(c)?`<span class="pill" title="${esc(sansCtrTxt(c))}">Sans contrat</span>`:'<span class="pill r">Pas de contrat</span>')}${unread?` <span class="pill r">${unread} message(s)</span>`:''}</td>
      <td style="white-space:nowrap"><button class="sm" data-edit="${c.id}">Ouvrir</button>${ADMIN?` <button class="sm danger" data-cdel="${c.id}" title="Supprimer cette fiche (seulement si rien n’y est rattaché)">✕</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="7" class="sub">Aucun client.</td></tr>'}</tbody></table></div>
    <div class="row" style="justify-content:space-between;align-items:center;margin-top:10px"><span>${L.length>CN?`<button class="sm" id="cPlus">Afficher plus (${L.length-CN} autres)</button>`:''}</span>${ADMIN?'':'<!--'}<a href="#" id="cImp" class="sub" style="font-size:13px" title="Liste de clients exportée de TaxCycle (Gestionnaire de clients › Exporter les coordonnées) ou fichier Excel/CSV">Importer des clients…</a>${ADMIN?'':'-->'}</div></div>`}

/* -- courriel : demande d'autorisation comme représentant (ARC) -- */
/* Nom que l'ARC affiche quand le client entre notre numéro d'entreprise (dénomination encore enregistrée à l'ARC) */
const nomArc=()=>String(REPR.nomArc||'Services professionnels Boujrad inc.').trim();
const arcNomFr=()=>{const n=nomArc();return /^boujrad cpa/i.test(n)?`« ${n} »`:`« ${n} » : c’est bien notre cabinet (Boujrad CPA Inc.), l’ARC affiche encore notre ancienne dénomination`};
const arcNomEn=()=>{const n=nomArc();return /^boujrad cpa/i.test(n)?`“${n}”`:`“${n}”: this is our firm (Boujrad CPA Inc.), the CRA still shows our former legal name`};
function repTexte(c){if(c?.langue==='en')return repTexteEn(c);const soc=societe(c),k=REPR.affiche&&REPR[REPR.affiche]?REPR.affiche:['ne','idgroupe','idrep'].find(x=>REPR[x]);
  const lab={ne:'notre numéro d’entreprise (NE)',idgroupe:'notre ID Groupe',idrep:'notre ID Rep'}[k]||'notre identifiant';const val=k?REPR[k]:'[identifiant du cabinet]';
  const ct=(c.contact||'').split(' ')[0],ent=soc?c.nom.replace(/\.$/,''):'',ne=String(c.no_entreprise||c.no_tps||'').replace(/\D/g,'').slice(0,9);
  const rq=c.checklist?.procRQ?'Revenu Québec : nous détenons déjà votre procuration. Vous n’avez aucune démarche à faire.':'Revenu Québec : si le cabinet ne détient pas encore de procuration à votre nom, nous vous en ferons parvenir une à signer en ligne dans votre portail client. Aucune démarche n’est requise de votre part d’ici là.';
  return`Bonjour${ct?' '+ct:''},

J’espère que vous allez bien!

Afin de pouvoir communiquer avec l’Agence du revenu du Canada (ARC) en votre nom (obtenir vos feuillets et avis, répondre à la correspondance et corriger votre dossier au besoin), nous vous demandons de nous autoriser comme représentant dans votre compte de l’ARC${ent?' pour '+ent:''}.

Selon votre situation :

${soc?`A) Vous avez déjà accès à Mon dossier d’entreprise pour ${ent}
1. Connectez-vous à Mon dossier d’entreprise de l’ARC.
2. Sélectionnez « Autoriser ou gérer les représentants », puis « Autoriser un représentant ».
3. Entrez ${lab} : ${val}. Le nom affiché sera ${arcNomFr()}.
4. Choisissez le niveau 2, aucune date de fin et l’accès en ligne pour l’ensemble du numéro d’entreprise, puis confirmez.

B) Vous avez un compte de l’ARC personnel, mais l’entreprise n’y est pas ajoutée
1. Connectez-vous à l’ARC avec vos identifiants habituels et choisissez Mon dossier d’entreprise.
2. Sélectionnez l’option pour ajouter une entreprise (entreprise existante).
3. Entrez le numéro d’entreprise (NE) à 9 chiffres${ne?` : ${ne}`:''}.
4. Dans la plupart des cas, l’accès est immédiat. L’ARC peut toutefois vous demander des renseignements supplémentaires (par exemple une ligne de la dernière déclaration T2 ou la date de fin d’exercice). Dans ce cas, communiquez avec nous et nous vous les fournirons.
5. Une fois l’entreprise ajoutée, suivez les étapes du point A.

C) Vous n’avez pas de compte de l’ARC
Le compte se crée en ligne avec vos renseignements personnels ou par l’intermédiaire de votre institution financière (partenaire de connexion). L’ARC peut vous envoyer un code de sécurité par la poste avant d’activer l’accès complet. Les étapes sont décrites ici : https://www.boujradcpa.com/guides/compte-arc.html
Une fois le compte créé, ajoutez l’entreprise (point B), puis autorisez le cabinet (point A).`:`A) Vous avez déjà un compte de l’ARC (Mon dossier)
1. Connectez-vous à Mon dossier.
2. Allez dans Profil, puis « Représentants », et sélectionnez « Autoriser un représentant ».
3. Entrez ${lab} : ${val}. Le nom affiché sera ${arcNomFr()}.
4. Choisissez le niveau 2, aucune date de fin et l’accès en ligne, puis confirmez.

B) Vous n’avez pas de compte de l’ARC
Le compte se crée en ligne avec vos renseignements personnels ou par l’intermédiaire de votre institution financière (partenaire de connexion). L’ARC peut vous envoyer un code de sécurité par la poste avant d’activer l’accès complet. Les étapes sont décrites ici : https://www.boujradcpa.com/guides/compte-arc.html
Une fois le compte créé, suivez les étapes du point A.`}

Guide détaillé de l’autorisation : https://www.boujradcpa.com/guides/autoriser-representant.html

${rq}

Vous pouvez retirer cette autorisation en tout temps dans votre compte de l’ARC. Merci de nous confirmer par retour de courriel lorsque l’autorisation sera faite. Pour toute question, n’hésitez pas à communiquer avec nous.

Merci beaucoup!

Cordialement,`}
function repDlg(c){let d=$('repDlg');if(!d){d=document.createElement('dialog');d.id='repDlg';d.style.cssText='max-width:640px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  const k=['ne','idgroupe','idrep'].some(x=>REPR[x]);
  d.innerHTML=`<h2 style="margin:0 0 6px">Demande de représentant — ${esc(c.nom)}</h2>${k?'':'<div class="alert" style="margin:8px 0">Le numéro d’entreprise du cabinet n’est pas encore inscrit : ajoutez-le dans Facturation › Paramètres › Représentant auprès des gouvernements, sinon le courriel contiendra « [identifiant du cabinet] ».</div>'}
    <label class="f"><b>À</b><input id="rdTo" type="email" value="${esc(c.courriel||'')}"></label>
    <label class="f" style="margin-top:8px"><b>Objet</b><input id="rdS" value="${esc(repSuj(c))}"></label>
    <label class="f" style="margin-top:8px"><b>Message</b><textarea id="rdT" style="min-height:300px;font-size:14px">${esc(repTexte(c))}</textarea></label>
    <p class="sub" style="font-size:13px;margin:4px 0 0">La signature du cabinet est ajoutée automatiquement.</p>
    <div class="row" style="margin-top:12px"><button class="pri" id="rdGo">Envoyer</button><button id="rdX">Annuler</button><span class="msg" id="rdM"></span></div>`;
  d.querySelector('#rdX').onclick=()=>d.close();
  d.querySelector('#rdGo').onclick=async()=>{const to=$('rdTo').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)){$('rdM').textContent='Courriel invalide.';return}
    const b=$('rdGo');b.disabled=true;$('rdM').textContent='Envoi…';
    try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:$('rdS').value,text:$('rdT').value});await sb.from('cc_notes').insert({client_id:c.id,type:'courriel',texte:`Demande d’autorisation comme représentant (ARC) envoyée à ${to}`,auteur:who()});
      d.close();notify(`Demande de représentant envoyée à ${to}`);await reopen();if(FT==='trousse')rCli()}catch(e){$('rdM').textContent='Envoi impossible : '+(e.message||e);b.disabled=false}};
  d.showModal()}
/* Compléter les fiches existantes à partir du tableau tiré des T2/CO-17 (Fiches_T2_entreprises.xlsx).
   Seulement les fiches qui existent déjà (relier par NEQ, NE ou nom); jamais de création. Champs vides seulement,
   sauf la fin d'exercice laissée à la valeur par défaut (12-31) quand la T2 en indique une autre. */
function t2Lignes(wb){const ws=wb.Sheets[wb.SheetNames[0]],R=XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:''});const h=(R[0]||[]).map(x=>sansAcc(x));
  const col=re=>h.findIndex(x=>re.test(x)),C={nom:col(/^nom$/),ne:col(/^ne$/),neq:col(/^neq$/),nid:col(/identification/),tps:col(/tps/),tvq:col(/tvq/),ad:col(/^adresse/),vi:col(/^ville/),pr:col(/^province/),cp:col(/code postal/),fe:col(/fin d/),dos:col(/^dossier$/)};
  return R.slice(1).map(r=>({nom:String(r[C.nom]||'').trim(),ne:String(r[C.ne]||'').replace(/\D/g,''),neq:String(r[C.neq]||'').replace(/\D/g,''),nid:String(r[C.nid]||'').replace(/\D/g,''),tps:String(r[C.tps]||'').trim(),tvq:String(r[C.tvq]||'').trim(),adresse:String(r[C.ad]||'').trim(),ville:String(r[C.vi]||'').trim(),province:String(r[C.pr]||'').trim(),code_postal:String(r[C.cp]||'').trim(),fe:String(r[C.fe]||'').trim(),dossier:C.dos>=0?String(r[C.dos]||'').trim():''})).filter(x=>x.nom&&(x.ne||x.neq))}
function t2Changements(c,x){const u={},vide=k=>!String(c[k]||'').trim();
  if(vide('neq')&&x.neq.length===10)u.neq=x.neq;if(vide('no_entreprise')&&x.ne.length===9)u.no_entreprise=x.ne;
  if((vide('adresse')||adrBloc(c))&&x.adresse)u.adresse=x.adresse;if(vide('ville')&&x.ville)u.ville=x.ville;if(vide('province')&&x.province)u.province=x.province;if(vide('code_postal')&&x.code_postal)u.code_postal=x.code_postal;
  if(/^\d\d-\d\d$/.test(x.fe)&&(vide('fin_exercice')||(c.fin_exercice==='12-31'&&x.fe!=='12-31')))u.fin_exercice=x.fe;
  if(c.tps_tvq){if(vide('no_tps')&&x.tps)u.no_tps=x.tps;if(vide('no_tvq')&&x.tvq)u.no_tvq=x.tvq}
  if(x.nid.length===10&&!c.registre?.nid)u.registre={...(c.registre||{}),nid:x.nid};
  return u}
async function t2Ouvrir(){let d=$('t2Dlg');if(!d){d=document.createElement('dialog');d.id='t2Dlg';d.style.cssText='max-width:1080px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Compléter les fiches à partir des T2</h2><p class="sub" style="margin:0 0 10px;font-size:14px">Choisissez le fichier <b>Fiches_T2_entreprises.xlsx</b>. Chaque ligne est reliée à une fiche <b>existante</b> par le NEQ, le NE ou le nom; les entreprises sans fiche sont ignorées. Seuls les champs vides sont remplis (NEQ, NE, adresse, ville, province, code postal, numéro d’identification RQ). La fin d’exercice est remplacée seulement si la fiche a encore la valeur par défaut 12-31. Les numéros de TPS/TVQ (déduits) ne sont inscrits que si la fiche est cochée « Inscrit à la TPS/TVQ ».</p>
    <label class="f"><b>Fichier (.xlsx)</b><input type="file" id="t2F" accept=".xlsx,.xls"></label><div id="t2R" style="margin-top:12px"></div>
    <div class="row" style="margin-top:12px;gap:8px"><button class="pri" id="t2Go" disabled>Compléter les fiches cochées</button><button id="t2X">Fermer</button><span class="msg" id="t2M"></span></div>`;
  d.showModal();$('t2X').onclick=()=>d.close();let L=[];
  $('t2F').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('t2R').innerHTML='<p class="sub">Lecture…</p>';
    try{const X=await chargerXLSX(),wb=X.read(await f.arrayBuffer(),{type:'array'});const T=t2Lignes(wb);
      const nq=v=>String(v||'').replace(/\D/g,''),parNeq=new Map(CLI.filter(c=>c.neq).map(c=>[nq(c.neq),c])),parNe=new Map(CLI.flatMap(c=>[nq(c.no_entreprise).slice(0,9),nq(c.no_tps).slice(0,9)].filter(v=>v.length===9).map(v=>[v,c]))),parNom=new Map(CLI.filter(c=>c.type!=='particulier').map(c=>[cleNom(c),c]));
      L=T.map(x=>{const c=(x.neq&&parNeq.get(x.neq))||(x.ne&&parNe.get(x.ne))||parNom.get(cleNom({nom:x.nom}))||null;return{...x,c,u:c?t2Changements(c,x):{}}});
      const avec=L.filter(x=>x.c),ign=L.filter(x=>!x.c),aMaj=avec.filter(x=>Object.keys(x.u).length),vus=new Set(avec.map(x=>x.c.id)),sansT2=CLI.filter(c=>c.type!=='particulier'&&!vus.has(c.id)).sort((a,b)=>String(a.nom).localeCompare(String(b.nom),'fr'));
      const lib={neq:'NEQ',no_entreprise:'NE',adresse:'adresse',ville:'ville',province:'province',code_postal:'code postal',fin_exercice:'fin d’exercice',no_tps:'TPS',no_tvq:'TVQ',registre:'no identification RQ'};
      $('t2R').innerHTML=`<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="pill ok">${avec.length} reliées à une fiche</span><span class="pill">${aMaj.length} à compléter</span><span class="pill">${ign.length} sans fiche : ignorées</span></div>
        <div style="max-height:420px;overflow:auto;border:1px solid var(--line);border-radius:10px"><table style="font-size:13px"><thead><tr><th></th><th>Entreprise (T2)</th><th>Fiche</th><th>Ce qui sera rempli</th></tr></thead><tbody>
        ${avec.map(x=>{const i=L.indexOf(x),k=Object.keys(x.u);return`<tr><td>${k.length?`<input type="checkbox" data-t2="${i}" checked>`:''}</td><td>${esc(x.nom)}</td><td><small>${esc(x.c.nom)}</small></td><td>${k.length?k.map(z=>z==='fin_exercice'?`<b>fin d’exercice ${esc(x.c.fin_exercice||'—')} → ${esc(x.u.fin_exercice)}</b>`:esc(lib[z])).join(', '):'<small class="sub">déjà complète</small>'}</td></tr>`}).join('')}</tbody></table></div>
        ${ign.length?`<details style="margin-top:8px"><summary style="cursor:pointer;font-size:14px"><b>Dans le fichier, mais pas dans votre système</b> (ignorées, aucune fiche créée) : ${ign.length}</summary><p class="sub" style="font-size:13px">${ign.map(x=>esc(x.nom)+(x.dossier?` <small>(${esc(x.dossier)})</small>`:'')).join(' · ')}</p></details>`:''}
        ${sansT2.length?`<details style="margin-top:6px"><summary style="cursor:pointer;font-size:14px"><b>Dans votre système, mais absentes du fichier</b> (aucune T2 trouvée) : ${sansT2.length}</summary><p class="sub" style="font-size:13px">${sansT2.map(c=>`<a href="#" data-cli="${c.id}">${esc(c.nom)}</a>`).join(' · ')}</p></details>`:''}
        <div class="row" style="margin-top:8px"><button class="sm" id="t2Csv">Télécharger les deux listes (Excel)</button></div>`;
      $('t2Csv').onclick=async()=>{const X=await chargerXLSX(),wb=X.utils.book_new();
        X.utils.book_append_sheet(wb,X.utils.json_to_sheet(avec.map(x=>({'Entreprise (T2)':x.nom,'Fiche dans le système':x.c.nom,NEQ:x.neq,NE:x.ne,'À compléter':Object.keys(x.u).map(z=>lib[z]).join(', ')||'déjà complète'}))),'Reliées');
        X.utils.book_append_sheet(wb,X.utils.json_to_sheet(ign.map(x=>({'Entreprise (T2)':x.nom,NEQ:x.neq,NE:x.ne,Dossier:x.dossier||''}))),'Pas dans le système');
        X.utils.book_append_sheet(wb,X.utils.json_to_sheet(sansT2.map(c=>({'Fiche':c.nom,NEQ:c.neq||'',NE:c.no_entreprise||'',Statut:c.statut||''}))),'Sans T2');
        X.writeFile(wb,'Appariement_T2_fiches.xlsx')};
      $('t2Go').disabled=!aMaj.length}
    catch(err){$('t2R').innerHTML=`<p class="msg err">Fichier illisible : ${esc(err.message||err)}</p>`}};
  $('t2Go').onclick=async()=>{const sel=[...d.querySelectorAll('[data-t2]:checked')].map(c=>L[+c.dataset.t2]);if(!sel.length){$('t2M').textContent='Cochez au moins une ligne.';return}
    if(!confirm(`Compléter ${sel.length} fiche(s)?`))return;$('t2Go').disabled=true;let n=0;const err=[];
    for(const x of sel){try{const r=await sb.from('cc_clients').update({...x.u,updated_at:instantISO()}).eq('id',x.c.id);if(r.error)throw r.error;n++;$('t2M').textContent=`${n} / ${sel.length}…`}catch(e2){err.push(`${x.nom} : ${e2.message||e2}`)}}
    await load();$('t2R').innerHTML=`<p class="msg ok">${n} fiche(s) complétée(s).</p>${err.length?`<p class="msg err">${err.map(esc).join('<br>')}</p>`:''}`;$('t2M').textContent='';notify(`${n} fiche(s) complétée(s) à partir des T2`,!!err.length);render()}}
document.addEventListener('click',e=>{if(e.target.closest('#t2Imp'))t2Ouvrir()});
/* Importation de l'échéancier du Registraire (Excel du cabinet) : relie chaque ligne à sa fiche par le NEQ (ou le nom),
   complète les champs vides, inscrit la date limite de la mise à jour annuelle, et range chaque mot de passe clicSÉQUR
   directement dans le coffre-fort chiffré (fonction tl-2fa) : les mots de passe ne sont jamais enregistrés ailleurs. */
/* Adresse écrite d'un bloc (« 957 rue des Amarantes Laval (Québec) H7Y2G9 Canada ») → rue, ville, province, code postal,
   pour que chaque morceau aille dans sa case de la fiche. */
function adrDecouper(s0){let s=String(s0||'').replace(/\s+/g,' ').replace(/(^|[\s\d])Canada\.?(?=\s|$)/i,'$1').trim(),cp='',prov='';
  const m=s.match(/([A-Za-z]\d[A-Za-z])\s?(\d[A-Za-z]\d)\s*$/)||s.match(/([A-Za-z]\d[A-Za-z])\s?(\d[A-Za-z]\d)/);if(m){cp=(m[1]+' '+m[2]).toUpperCase();s=(s.slice(0,m.index)+s.slice(m.index+m[0].length)).trim()}
  s=s.replace(/[\s,]*\(?\b(Qu[ée]bec|QC|Qc|PQ)\b\)?[\s,.]*$/i,()=>{prov='QC';return''}).replace(/[\s,]*\(?\b(Ontario|ON)\b\)?[\s,.]*$/,()=>{prov=prov||'ON';return''}).trim().replace(/[,\s]+$/,'');
  s=s.replace(/([a-zà-ÿ])([A-ZÀ-Ý][a-zà-ÿ])/g,'$1, $2');     // « LindosoBlainville » → « Lindoso, Blainville »
  let rue=s,ville='';const i=s.lastIndexOf(',');
  if(i>0){rue=s.slice(0,i).trim();ville=s.slice(i+1).trim()}else if(cp||prov){const w=s.split(' ');if(w.length>2){ville=w.pop();rue=w.join(' ')}}   /* sans virgule ni code postal : on ne devine pas la ville */
  return{adresse:rue.replace(/[,\s]+$/,''),ville,province:prov||(cp?'QC':''),code_postal:cp}}
const adrBloc=c=>!!c.adresse&&!c.ville&&(/[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d/.test(c.adresse)||/,|\(Qu[ée]bec\)/i.test(c.adresse));
const MOIS_FR=['JANVIER','FEVRIER','MARS','AVRIL','MAI','JUIN','JUILLET','AOUT','SEPTEMBRE','OCTOBRE','NOVEMBRE','DECEMBRE'];
function reqLignes(wb){const out=[];
  for(const nom of wb.SheetNames){const n=sansAcc(nom),cat=/^req/.test(n)?'actif':/confirm/.test(n)?'confirmer':/effectu/.test(n)?'client':/fermer/.test(n)?'fermer':/ancien/.test(n)?'ancien':null;if(!cat)continue;
    const ws=wb.Sheets[nom];if(!ws['!ref'])continue;const rg=XLSX.utils.decode_range(ws['!ref']);rg.s.c=0;rg.s.r=0;   // toujours à partir de la colonne A
    const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null,range:rg});
    rows.forEach(r=>{const nm=String(r[1]??'').trim();if(!nm||/^nom de l/i.test(nm))return;let neq=String(r[4]??'').replace(/\D/g,'');if(neq.length!==10)neq='';
      if(!neq&&!r[5]&&!r[2])return;
      const pv=r[8];let ech='',mois='';if(pv instanceof Date){const t=new Date(),d=new Date(t.getFullYear(),pv.getMonth(),pv.getDate());if(d<new Date(t.getFullYear(),t.getMonth(),t.getDate()))d.setFullYear(d.getFullYear()+1);ech=d.toLocaleDateString('fr-CA')}
      else if(pv){const m=sansAcc(String(pv)).toUpperCase().trim();if(MOIS_FR.includes(m))mois=m.charAt(0)+m.slice(1).toLowerCase()}
      const cons=r[3] instanceof Date?r[3].toLocaleDateString('fr-CA'):String(r[3]??'').trim();
      out.push({feuille:nom,cat,etat:/^\d*$/.test(String(r[0]??'').trim())?'':String(r[0]).trim(),nom:String(r[1]).trim().replace(/\s+/g,' '),contact:String(r[2]??'').trim(),cons,neq,mdp:r[5]!=null&&String(r[5]).trim()?String(r[5]).trim():'',adresse:String(r[6]??'').trim().replace(/\s+/g,' '),tel:String(r[7]??'').trim(),ech,mois})})}
  return out}
async function reqOuvrir(){let d=$('reqDlg');if(!d){d=document.createElement('dialog');d.id='reqDlg';d.style.cssText='max-width:1020px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Importer l’échéancier du Registraire (Excel)</h2>
    <p class="sub" style="margin:0 0 10px;font-size:14px">Chaque ligne est reliée à la fiche du client par son NEQ (sinon par son nom). Les champs vides de la fiche sont complétés (NEQ, contact, adresse, téléphone), la date limite de la mise à jour annuelle est inscrite, et le <b>mot de passe clicSÉQUR va directement dans le coffre-fort chiffré</b> : il n’est conservé nulle part ailleurs. Les champs déjà remplis ne sont pas remplacés.</p>
    <label class="f"><b>Fichier (.xlsx)</b><input type="file" id="reqF" accept=".xlsx,.xls"></label><div id="reqR" style="margin-top:12px"></div>
    <label class="opt" style="margin-top:8px"><input type="checkbox" id="reqSep" checked> <span>Marquer ces mises à jour comme <b>non jumelées</b> (produites dans Mon bureau du Registraire, avec la date limite du fichier)</span></label>
    <div class="row" style="margin-top:12px;gap:8px"><button class="pri" id="reqGo" disabled>Importer</button><button id="reqX">Fermer</button><span class="msg" id="reqM"></span></div>`;
  d.showModal();$('reqX').onclick=()=>d.close();let L=[];
  $('reqF').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('reqR').innerHTML='<p class="sub">Lecture…</p>';
    try{const X=await chargerXLSX(),wb=X.read(await f.arrayBuffer(),{type:'array',cellDates:true});L=reqLignes(wb);
      const parNeq=new Map(CLI.filter(c=>c.neq).map(c=>[String(c.neq).replace(/\D/g,''),c])),parNom=new Map(CLI.map(c=>[cleNom(c),c]));
      L.forEach(x=>{x.c=(x.neq&&parNeq.get(x.neq))||parNom.get(cleNom({nom:x.nom}))||null});
      const CAT={actif:'Échéancier (REQ)',confirmer:'À confirmer avec le client',client:'Le client produit lui-même',fermer:'À fermer',ancien:'Anciens clients (faillite, fermé)'};
      const coche=x=>['actif','confirmer','client'].includes(x.cat);
      $('reqR').innerHTML=`<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="pill ok">${L.filter(x=>x.c).length} reliées à une fiche</span><span class="pill">${L.filter(x=>!x.c).length} sans fiche (cochez pour la créer)</span><span class="pill">${L.filter(x=>x.mdp).length} mots de passe pour le coffre</span></div>
        <div style="max-height:400px;overflow:auto;border:1px solid var(--line);border-radius:10px"><table style="font-size:13px"><thead><tr><th><input type="checkbox" id="reqTout"></th><th>Entreprise</th><th>NEQ</th><th>Feuille</th><th>Fiche</th><th>Date limite</th><th>Mot de passe</th></tr></thead><tbody>
        ${L.map((x,i)=>`<tr><td><input type="checkbox" data-req="${i}" ${coche(x)?'checked':''}></td><td>${esc(x.nom)}${x.etat?` <small class="sub">(${esc(x.etat)})</small>`:''}</td><td>${x.neq?esc(x.neq):'<small class="sub">absent</small>'}</td><td><small>${esc(CAT[x.cat])}</small></td><td>${x.c?`<small>${esc(x.c.nom)}</small>`:'<span class="pill">à créer</span>'}</td><td>${x.ech?dl(x.ech):x.mois?esc(x.mois):'—'}</td><td>${x.mdp?'🔒 au coffre':'—'}</td></tr>`).join('')}</tbody></table></div>
        <p class="sub" style="font-size:13px;margin:6px 0 0">Cochées d’office : l’échéancier, « à confirmer » et « le client produit lui-même ». Les feuilles « à fermer » et « anciens clients » sont décochées. La feuille Corporations Canada n’est pas importée. Les mots de passe ne sont pas affichés ici.</p>`;
      $('reqTout').onchange=ev=>d.querySelectorAll('[data-req]').forEach(c=>c.checked=ev.target.checked);$('reqGo').disabled=!L.length}
    catch(err){$('reqR').innerHTML=`<p class="msg err">Fichier illisible : ${esc(err.message||err)}</p>`}};
  $('reqGo').onclick=async()=>{const sel=[...d.querySelectorAll('[data-req]:checked')].map(c=>L[+c.dataset.req]);if(!sel.length){$('reqM').textContent='Cochez au moins une ligne.';return}
    if(!confirm(`Importer ${sel.length} entreprise(s)? ${sel.filter(x=>!x.c).length} fiche(s) seront créées, et ${sel.filter(x=>x.mdp).length} mot(s) de passe iront au coffre.`))return;
    $('reqGo').disabled=true;let n=0,cr=0,mp=0;const err=[];const sep=$('reqSep').checked;
    for(const x of sel){try{let c=x.c||(x.neq&&CLI.find(k=>String(k.neq||'').replace(/\D/g,'')===x.neq))||CLI.find(k=>cleNom(k)===cleNom({nom:x.nom}))||null;
        const reg={...(c?.registre||{})};if(sep&&(x.ech||x.mois))reg.mode='separee';if(x.ech&&!reg.ech)reg.ech=x.ech;if(x.mois&&!reg.mois)reg.mois=x.mois;if(x.cons&&!reg.constituee)reg.constituee=x.cons;if(x.cat==='client')reg.client=true;if(x.cat==='confirmer')reg.a_confirmer=true;
        const A=adrDecouper(x.adresse);if(!c){const row={nom:x.nom,type:'entreprise',statut:'actif',...(/^22/.test(x.neq)?{forme:'Entreprise individuelle'}:/^33/.test(x.neq)?{forme:'Société de personnes'}:/^11/.test(x.neq)?{forme:'Société par actions'}:{}),contact:x.contact||null,neq:x.neq||null,adresse:A.adresse||null,ville:A.ville||null,code_postal:A.code_postal||null,telephone:x.tel||null,province:A.province||'QC',langue:'fr',registre:reg,notes:`Importé de l’échéancier du Registraire (${x.feuille})`};
          const r=await sb.from('cc_clients').insert(row).select().single();if(r.error)throw r.error;c=r.data;CLI.push(c);x.c=c;cr++}
        else{const u={registre:reg,updated_at:instantISO()};if(!c.neq&&x.neq)u.neq=x.neq;if(!c.contact&&x.contact)u.contact=x.contact;if((!c.adresse||adrBloc(c))&&A.adresse){u.adresse=A.adresse;if(!c.ville&&A.ville)u.ville=A.ville;if(!c.code_postal&&A.code_postal)u.code_postal=A.code_postal;if(!c.province&&A.province)u.province=A.province}if(!c.telephone&&x.tel)u.telephone=x.tel;
          const r=await sb.from('cc_clients').update(u).eq('id',c.id);if(r.error)throw r.error}
        if(x.mdp){await window.deuxFacteursAppel(sb,{action:'secret_ecrire',client_id:c.id,valeur:x.mdp});mp++}
        n++;$('reqM').textContent=`${n} / ${sel.length} importées…`}
      catch(e2){err.push(`${x.nom} : ${e2.message||e2}`)}}
    L.forEach(x=>{x.mdp=''});
    await load();$('reqR').innerHTML=`<p class="msg ok">${n} entreprise(s) importée(s) : ${cr} fiche(s) créée(s), ${mp} mot(s) de passe rangé(s) dans le coffre.</p>${err.length?`<p class="msg err">${err.length} erreur(s) :<br>${err.map(esc).join('<br>')}</p>`:''}`;$('reqM').textContent='';notify(`Échéancier importé : ${n} entreprise(s)`,!!err.length);render()}}
document.addEventListener('click',e=>{if(e.target.closest('#reqImp'))reqOuvrir()});
/* Liste de suivi à imprimer : toutes les entreprises actives, avec l'état actuel et des cases à cocher à la main */
document.addEventListener('click',e=>{if(!e.target.closest('#cImp'))return;
  const L=CLI.filter(c=>societe(c)&&!['inactif','prospect'].includes(c.statut||'actif')).sort((a,b)=>(a.nom||'').localeCompare(b.nom||'','fr'));
  const st=c=>{const k=CTR.filter(x=>x.client_id===c.id&&x.statut!=='annulé').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0];
    return{tr:NOT.some(n=>n.client_id===c.id&&/Trousse d’accueil envoyée/.test(n.texte||'')),env:!!sansCtr(c)||!!k&&['envoyé','signé'].includes(k.statut),sig:!!sansCtr(c)||k?.statut==='signé',por:ACC.some(a=>a.client_id===c.id&&a.user_id)}};
  const cb=v=>v?'☑':'☐',e2=t=>String(t??'').replace(/[&<>]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]));
  const rows=L.map((c,i)=>{const x=st(c);return`<tr><td>${i+1}</td><td><b>${e2(c.nom)}</b>${c.neq?`<br><small>NEQ ${e2(c.neq)}</small>`:''}</td><td>${e2(c.contact||'')}<br><small>${e2(c.courriel||'')}${c.telephone?' · '+e2(c.telephone):''}</small></td><td class="c">${!manquants(c).m.length?'☑':'☐'}</td><td class="c">${cb(x.tr)}</td><td class="c">${cb(x.por)}</td><td class="c">${cb(x.env)}</td><td class="c">${cb(x.sig)}</td><td></td></tr>`}).join('');
  const w=window.open('','_blank');if(!w){notify('Autorisez les fenêtres surgissantes pour imprimer la liste',1);return}
  w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Suivi des contrats — entreprises</title><style>
    body{font:12px Arial,sans-serif;margin:18px;color:#111}h1{font-size:18px;margin:0}p{margin:4px 0 12px;color:#444}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:6px 5px;vertical-align:top}th{background:#eee;font-size:11px;text-align:left}
    td.c{text-align:center;font-size:16px;width:58px}td:last-child{width:22%}tr{page-break-inside:avoid}small{color:#444}
    @media print{button{display:none}@page{size:letter landscape;margin:12mm}}</style></head><body>
    <h1>Suivi des contrats de services — clients entreprises (${L.length})</h1>
    <p>Boujrad CPA Inc. · imprimé le ${new Date().toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'})} · ☑ = déjà fait dans la Gestion au moment de l’impression · objectif : contrats signés et débits préautorisés avant le 31 décembre</p>
    <button onclick="print()" style="margin-bottom:10px;padding:6px 12px">Imprimer</button>
    <table><thead><tr><th>#</th><th>Entreprise</th><th>Contact</th><th>Fiche à jour</th><th>Trousse envoyée</th><th>Portail activé</th><th>Contrat envoyé</th><th>Contrat signé</th><th>Notes</th></tr></thead><tbody>${rows||'<tr><td colspan="9">Aucune entreprise active.</td></tr>'}</tbody></table></body></html>`);
  w.document.close()});
/* ---------- trousse d'accueil d'un nouveau client : tout ce qu'il faut obtenir de lui, envoyé en un seul courriel ---------- */
let TRMR=null;
function trEtat(c){const soc=societe(c),acc=ACC.filter(a=>a.client_id===c.id),svc=SVC.filter(x=>x.client_id===c.id&&x.service==='nouveau'&&x.statut!=='annulée').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0],
  k=CTR.filter(x=>x.client_id===c.id&&x.statut!=='annulé').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0],
  mr=PUB.filter(p=>p.client_id===c.id&&p.signature_requise&&/MR-69|procuration/i.test(p.titre+' '+p.type)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0],
  arcEnv=NOT.some(n=>n.client_id===c.id&&/représentant \(ARC\)/.test(n.texte||''));
  return[
   {k:'portail',t:'Accès au portail client',ok:acc.some(a=>a.user_id),etat:acc.some(a=>a.user_id)?'Compte lié':acc.length?'Code créé, en attente du client':'À créer (automatique à l’envoi)'},
   {k:'contrat',t:'Contrat de services (et accord de DPA)',ok:k?.statut==='signé'||!!sansCtr(c),etat:sansCtr(c)&&k?.statut!=='signé'?'Pas de contrat : '+sansCtrTxt(c):!k?'Pas encore préparé : préparez-le dans l’onglet « Contrat de services »':k.statut==='signé'?'Signé le '+dl(k.signe_le):k.statut==='envoyé'?'Envoyé, en attente de signature':'Brouillon : envoyez-le depuis l’onglet Contrat',lien:k?.statut==='signé'?null:'contrat'},
   {k:'arc',t:'Autorisation ARC (le client nous ajoute avec notre numéro d’entreprise)',ok:!!c.checklist?.procARC,etat:c.checklist?.procARC?'Nous sommes représentant autorisé':(c.checklist?.arcDemande||arcEnv)?'Instructions envoyées : quand le client nous voit dans Représenter un client, cliquez « Autorisation confirmée »':'Envoyez-lui les instructions : il nous ajoute lui-même dans son compte de l’ARC avec notre numéro d’entreprise',chk:(c.checklist?.arcDemande||arcEnv)?'procARC':'arcDemande'},
   {k:'mr69',t:'Procuration Revenu Québec (MR-69) à signer',ok:!!mr?.signe_le||!!c.checklist?.procRQ,etat:mr?.signe_le?'Signée le '+dl(mr.signe_le):mr?'Envoyée, en attente de signature':TRMR?`Prête à envoyer : ${TRMR.name}`:'Produisez-la dans Mon dossier pour les représentants professionnels, puis joignez le PDF ici',file:!mr},
   {k:'identite',t:'Identité vérifiée et conflits d’intérêts',ok:!!(c.checklist?.identite&&c.checklist?.conflits),etat:c.checklist?.identite&&c.checklist?.conflits?'Faits':'À cocher dans la fiche après vérification',lien:'fiche'}]}
function trTexte(c,o,nouveau=false){if(c?.langue==='en')return trTexteEn(c,o,nouveau);const ct=(c.contact||'').split(' ')[0],soc=societe(c),nom=soc&&c.nom?c.nom.replace(/\.$/,''):'';
  const acces=o.invite?`Pour activer votre accès :
1. Ouvrez ce lien : ${o.invite}
2. Sélectionnez « Créer un compte » avec la présente adresse courriel (ou connectez-vous si vous avez déjà un compte).
3. Si on vous le demande, entrez votre code d’invitation : ${o.code}`:`Votre accès est déjà actif : ${SITE}/portail.html`;
  return`Bonjour${ct?' '+ct:''},

J’espère que vous allez bien!

${nouveau?`Bienvenue chez Boujrad CPA Inc., et merci de votre confiance!

Votre dossier${nom?' de '+nom:''} sera géré au moyen de notre portail client sécurisé.`:`Dans le cadre de la réorganisation de nos services, Boujrad CPA Inc. a mis en place un portail client sécurisé. Ce portail sera désormais notre principal outil d’échange${nom?' pour le dossier de '+nom:''}.`}

Le portail vous permet notamment de :
• déposer vos documents (relevés, factures et pièces justificatives) de façon sécurisée, plutôt que par courriel;
• consulter les documents préparés par le cabinet (déclarations produites, états financiers) et signer en ligne les documents qui le requièrent;
• voir les montants à payer à l’ARC et à Revenu Québec, avec la date limite, le code de paiement et la marche à suivre selon votre institution financière; un rappel vous est envoyé avant chaque date limite;
• communiquer avec nous par messagerie sécurisée, ce qui est préférable au courriel pour vos renseignements confidentiels;
• consulter votre contrat de services et vos factures.

${acces}

Vous recevrez également, dans des courriels distincts :
• votre contrat de services, à signer dans le portail avant la fin de décembre, accompagné de l’accord de débits préautorisés pour les services récurrents, prélevés au début de chaque mois à compter de janvier;
• les instructions pour les autorisations dont nous avons besoin afin d’agir en votre nom auprès de l’ARC et de Revenu Québec.

Pour toute question, vous pouvez répondre à ce courriel ou nous écrire dans la section « Messages » du portail.

Au plaisir de poursuivre notre collaboration!

Cordialement,`}
function fTrousse(){const c=EDIT,soc=societe(c),E=trEtat(c),G=k=>E.filter(e=>k.includes(e.k)),dejà=NOT.some(n=>n.client_id===c.id&&/Trousse d’accueil envoyée/.test(n.texte||'')),
    mr=PUB.find(p=>p.client_id===c.id&&p.signature_requise&&!p.signe_le&&/MR-69|procuration/i.test(p.titre+' '+p.type)),mrEnv=NOT.some(n=>n.client_id===c.id&&/MR-69\) à signer envoyée/.test(n.texte||''));
  const carte=e=>`<div style="border:1px solid var(--line);border-radius:12px;padding:12px 14px;${e.ok?'background:#f1faf4':''}"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><strong>${e.ok?'✓ ':''}${esc(e.t)}</strong><span class="pill ${e.ok?'ok':'g'}">${e.ok?'Fait':'À faire'}</span></div>
      <div class="sub" style="font-size:14px;margin:4px 0 0">${esc(e.etat)}</div>${((B)=>B.trim()?`<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${B}</div>`:'')(`${!e.ok&&e.lien?`<button class="sm" data-ft="${e.lien}">${e.lien==='contrat'?'Préparer ou envoyer le contrat':'Ouvrir la fiche'}</button>`:''}${e.annuler?`<button class="sm danger" data-svxq="${e.annuler}">Annuler le questionnaire (le retirer du portail du client)</button>`:''}${!e.ok&&e.chk?`<button class="sm" data-trchk="${e.chk}">${e.chk==='arcDemande'?'Instructions déjà envoyées':'Autorisation confirmée'}</button>`:''}${e.k==='arc'&&!e.ok&&c.checklist?.arcDemande?`<button class="sm pri" data-trsend="arc">✉ Envoyer au client le courriel ARC</button>`:''}${e.k==='arc'&&(c.checklist?.procARC||c.checklist?.arcDemande)?`<button class="sm" data-trun="${c.checklist?.procARC?'procARC':'arcDemande'}">↩ Annuler (${c.checklist?.procARC?'pas encore confirmée':'demande pas encore soumise'})</button>`:''}${e.file?`<label class="sm" style="display:inline-block;cursor:pointer;border:1px solid var(--line);border-radius:8px;padding:5px 10px;font-size:14px">${TRMR?'Changer le PDF':'Joindre le PDF de la procuration'}<input type="file" id="trMr" accept=".pdf" hidden></label>`:''}${e.k==='mr69'&&!e.ok&&(mr||TRMR)?`<button class="sm pri" data-trsend="mr69">✉ ${mrEnv?'Renvoyer':'Envoyer'} la procuration à signer</button>`:''}`)}</div>`;
  const sec=(t,d,L,pied='')=>L.length?`<h3 style="margin:18px 0 4px;font-size:16px">${t}</h3><p class="sub" style="margin:0 0 8px;font-size:14px">${d}</p><div style="display:grid;gap:8px">${L.map(carte).join('')}</div>${pied}`:'';
  const acc=G(['portail']),resteAcc=acc.filter(e=>!e.ok);
  $('fBody').innerHTML=(c.checklist?.procNA?`<div class="info" style="margin-bottom:12px">Procurations marquées « pas nécessaires » le ${esc(c.checklist.procNA)} : ce client n’apparaît pas dans « Procurations à obtenir ». <button class="sm" data-procre="${c.id}">Remettre dans le suivi</button></div>`:'')+(soc?sec('1. Bienvenue et nouveau portail','Courriel de bienvenue : présente le portail client et donne son accès. À envoyer en premier : le client en a besoin pour signer le contrat et la procuration.',acc,
      resteAcc.length?`<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="pri" id="trGo">${dejà?'Relancer le client (étapes restantes)':'Envoyer la trousse d’accueil'}</button><span class="sub" style="font-size:13px">Vous verrez le courriel avant l’envoi.</span></div>`:`<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="sm" id="trGo" data-tout="1">Envoyer le courriel de bienvenue quand même</button><span class="sub" style="font-size:13px">Son accès au portail est déjà actif : le courriel présente le portail et lui rappelle le lien. Vous le verrez avant l’envoi.</span></div>`)
    :`<p class="sub" style="margin-top:0">Particulier : pas de trousse ni de courriel de bienvenue. Envoyez seulement les autorisations nécessaires; l’accès au portail est inclus au besoin dans le courriel de la procuration.</p>${sec('Accès au portail','',G(['portail']))}`)
   +sec(`${soc?'2. ':''}Autorisations`,'Indépendantes de la trousse : envoyez-les quand vous êtes prêt. Le courriel ARC donne les étapes pour vous ajouter comme représentant et annonce un autre courriel pour Revenu Québec; la procuration MR-69 part dans son propre courriel, quand vous l’avez produite.',G(['arc','mr69']))
   +sec(`${soc?'3. ':''}Contrat de services et débits préautorisés`,'Préparez le contrat dans l’onglet « Contrat de services », puis envoyez-le : le client reçoit un courriel qui explique les débits préautorisés et le signe dans son portail, avec ses informations bancaires.',G(['contrat','identite']))
   +(E.every(e=>e.ok)?'<p class="info" style="margin-top:14px">✓ Dossier ouvert : tout est reçu.</p>':'');
  $('trMr')?.addEventListener('change',e=>{TRMR=e.target.files[0]||null;fTrousse()})}
/* ks : ce que le courriel doit contenir. Trousse = accès au portail (+ questionnaire d'ouverture pour une société);
   procuration MR-69 = courriel séparé (avec l'accès au portail si le client n'en a pas encore, pour pouvoir la signer). */
async function trPreparer(c,ks){const E=trEtat(c),todo=k=>ks.includes(k)&&E.some(e=>e.k===k&&!e.ok),o={};
  let a=ACC.find(x=>x.client_id===c.id&&!x.user_id)||null;if(ks.includes('portail')&&!ACC.some(x=>x.client_id===c.id&&x.user_id)){if(!a){const r=await sb.from('cc_acces').insert({client_id:c.id,courriel:c.courriel||null}).select().single();if(r.error)throw r.error;a=r.data}o.invite=`${SITE}/portail.html?invite=${a.code}`;o.code=a.code}
  if(todo('quest')){let sv=SVC.find(x=>x.client_id===c.id&&x.service==='nouveau'&&['envoyée','en cours'].includes(x.statut));if(!sv){const r=await sb.from('cc_services').insert({client_id:c.id,service:'nouveau',titre:QL().nouveau?.nom||'Ouverture de dossier',courriel:c.courriel,contact:c.contact||null}).select().single();if(r.error)throw r.error;sv=r.data}o.quest=svcUrl(sv)}
  if(todo('mr69')){const mr=PUB.find(p=>p.client_id===c.id&&p.signature_requise&&!p.signe_le&&/MR-69|procuration/i.test(p.titre+' '+p.type));
    if(mr)o.mr69=true;else if(TRMR){const path=`c/${c.id}/cabinet/${Date.now()}-${TRMR.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120)}`;const up=await sb.storage.from('documents').upload(path,TRMR,{contentType:'application/pdf'});if(up.error)throw up.error;
      const r=await sb.from('cc_publications').insert({client_id:c.id,titre:'Procuration Revenu Québec (MR-69)',type:'Procuration Revenu Québec (MR-69)',organisme:'Aucun paiement',fichiers:[{path,nom:TRMR.name,taille:TRMR.size}],signature_requise:true}).select('id').single();if(r.error)throw r.error;TRMR=null;o.mr69=true}
    else throw new Error('joignez d’abord le PDF de la procuration MR-69')}
  return o}
function mrTexte(c,o){if(c?.langue==='en')return mrTexteEn(c,o);const ct=(c.contact||'').split(' ')[0];
  return`Bonjour${ct?' '+ct:''},

J’espère que vous allez bien!

Afin de pouvoir agir en votre nom auprès de Revenu Québec${societe(c)?' pour '+c.nom.replace(/\.$/,''):''} (obtenir vos relevés et avis, répondre à la correspondance et corriger votre dossier au besoin), nous avons besoin de votre procuration (formulaire MR-69). Le formulaire est prêt : il ne reste qu’à le signer en ligne.

${o.invite?`1. Activez d’abord votre accès au portail client : sélectionnez « Créer un compte » avec la présente adresse courriel, puis entrez votre code.
   Code d’invitation : ${o.code}
   ${o.invite}

2. Dans le portail, ouvrez la procuration et cliquez sur « Lire et signer ».`:`1. Connectez-vous à votre portail client : ${SITE}/portail.html

2. Ouvrez la procuration et cliquez sur « Lire et signer ».`}

Nous la transmettrons ensuite à Revenu Québec. Vous pouvez révoquer cette procuration en tout temps.

Pour toute question, n’hésitez pas à communiquer avec nous. Merci!

Cordialement,`}
function repTexteEn(c){const soc=societe(c),k=REPR.affiche&&REPR[REPR.affiche]?REPR.affiche:['ne','idgroupe','idrep'].find(x=>REPR[x]);
  const lab={ne:'our business number (BN)',idgroupe:'our Group ID',idrep:'our RepID'}[k]||'our identifier';const val=k?REPR[k]:'[firm identifier]';
  const ct=(c.contact||'').split(' ')[0],ent=soc?c.nom.replace(/\.$/,''):'',ne=String(c.no_entreprise||c.no_tps||'').replace(/\D/g,'').slice(0,9);
  const rq=c.checklist?.procRQ?'Revenu Québec: we already hold your authorization. There is nothing for you to do.':'Revenu Québec: if the firm does not yet hold an authorization in your name, we will send you one to sign online in your client portal. Nothing is required from you until then.';
  return`Hello${ct?' '+ct:''},

I hope you are doing well!

So that we can deal with the Canada Revenue Agency (CRA) on your behalf (obtain your slips and notices, answer correspondence and correct your file when needed), we ask that you authorize us as your representative in your CRA account${ent?' for '+ent:''}.

Depending on your situation:

${soc?`A) You already have access to My Business Account for ${ent}
1. Sign in to the CRA’s My Business Account.
2. Select “Authorize or manage representatives”, then “Authorize a representative”.
3. Enter ${lab}: ${val}. The name shown will be ${arcNomEn()}.
4. Choose level 2, no end date and online access for the whole business number, then confirm.

B) You have a personal CRA account, but the business has not been added to it
1. Sign in to the CRA with your usual credentials and choose My Business Account.
2. Select the option to add a business (existing business).
3. Enter the 9-digit business number (BN)${ne?`: ${ne}`:''}.
4. In most cases, access is immediate. However, the CRA may ask you for additional information (for example a line from the last T2 return or the fiscal year-end date). If so, contact us and we will provide it.
5. Once the business has been added, follow the steps in point A.

C) You do not have a CRA account
The account is created online with your personal information or through your financial institution (sign-in partner). The CRA may mail you a security code before activating full access. The steps are described here (in French): https://www.boujradcpa.com/guides/compte-arc.html
Once the account is created, add the business (point B), then authorize the firm (point A).`:`A) You already have a CRA account (My Account)
1. Sign in to My Account.
2. Go to Profile, then “Representatives”, and select “Authorize a representative”.
3. Enter ${lab}: ${val}. The name shown will be ${arcNomEn()}.
4. Choose level 2, no end date and online access, then confirm.

B) You do not have a CRA account
The account is created online with your personal information or through your financial institution (sign-in partner). The CRA may mail you a security code before activating full access. The steps are described here (in French): https://www.boujradcpa.com/guides/compte-arc.html
Once the account is created, follow the steps in point A.`}

Detailed authorization guide (in French): https://www.boujradcpa.com/guides/autoriser-representant.html

${rq}

You can withdraw this authorization at any time in your CRA account. Please let us know by reply email once the authorization has been completed. If you have any questions, do not hesitate to contact us.

Thank you very much!`}
function trTexteEn(c,o,nouveau=false){const ct=(c.contact||'').split(' ')[0],soc=societe(c),nom=soc&&c.nom?c.nom.replace(/\.$/,''):'';
  const acces=o.invite?`To activate your access:
1. Open this link: ${o.invite}
2. Select “Create an account” with this email address (or sign in if you already have an account).
3. If asked, enter your invitation code: ${o.code}`:`Your access is already active: ${SITE}/portail.html`;
  return`Hello${ct?' '+ct:''},

I hope you are doing well!

${nouveau?`Welcome to Boujrad CPA Inc., and thank you for your trust!

Your file${nom?' for '+nom:''} will be managed through our secure client portal.`:`As part of the reorganization of our services, Boujrad CPA Inc. has set up a secure client portal. This portal will now be our main tool for exchanges${nom?' for the '+nom+' file':''}.`}

The portal allows you to:
• upload your documents (statements, invoices and supporting documents) securely, rather than by email;
• view the documents prepared by the firm (filed returns, financial statements) and sign online the documents that require it;
• see the amounts to pay to the CRA and Revenu Québec, with the due date, the payment code and the steps for your financial institution; a reminder is sent to you before each due date;
• communicate with us through secure messaging, which is preferable to email for your confidential information;
• view your service agreement and your invoices.

(The portal is currently displayed in French.)

${acces}

You will also receive, in separate emails:
• your service agreement, to be signed in the portal before the end of December, along with the pre-authorized debit agreement for recurring services, debited at the beginning of each month starting in January;
• the instructions for the authorizations we need in order to act on your behalf with the CRA and Revenu Québec.

If you have any questions, you can reply to this email or write to us in the “Messages” section of the portal.

We look forward to continuing our collaboration!

Best regards,`}
function mrTexteEn(c,o){const ct=(c.contact||'').split(' ')[0];
  return`Hello${ct?' '+ct:''},

I hope you are doing well!

So that we can act on your behalf with Revenu Québec${societe(c)?' for '+c.nom.replace(/\.$/,''):''} (obtain your slips and notices, answer correspondence and correct your file when needed), we need your authorization (form MR-69). The form is ready: it only needs to be signed online.

${o.invite?`1. First activate your client portal access: select “Create an account” with this email address, then enter your code.
   Invitation code: ${o.code}
   ${o.invite}

2. In the portal, open the authorization and click “Lire et signer” (Read and sign).`:`1. Sign in to your client portal: ${SITE}/portail.html

2. Open the authorization and click “Lire et signer” (Read and sign).`}

We will then send it to Revenu Québec. You can revoke this authorization at any time.

If you have any questions, do not hesitate to contact us. Thank you!

Best regards,`}
const TR_SUJ_EN={trousse:'Boujrad CPA Inc. — your new client portal',trousseN:'Welcome to Boujrad CPA Inc. — your client portal',relance:'Reminder: your client portal access — Boujrad CPA Inc.',mr69:'Your Revenu Québec authorization to sign — Boujrad CPA Inc.'},REP_SUJ_EN='Your CRA and Revenu Québec authorizations — Boujrad CPA Inc.',trSuj=c=>c?.langue==='en'?TR_SUJ_EN:TR_SUJ,repSuj=c=>c?.langue==='en'?REP_SUJ_EN:REP_SUJ;
const TR_SUJ={trousse:'Boujrad CPA Inc. — votre nouveau portail client',trousseN:'Bienvenue chez Boujrad CPA Inc. — votre portail client',relance:'Rappel : votre accès au portail client — Boujrad CPA Inc.',mr69:'Votre procuration Revenu Québec à signer — Boujrad CPA Inc.'},REP_SUJ='Vos autorisations ARC et Revenu Québec — Boujrad CPA Inc.';
function trDialogue(c,mode,o,b){const TS=trSuj(c),T={trousse:['Trousse d’accueil',TS.trousse,trTexte(c,o)],relance:['Relance',TS.relance,trTexte(c,o)],mr69:['Procuration Revenu Québec (MR-69)',TS.mr69,mrTexte(c,o)]}[mode];
  let d=$('trDlg');if(!d){d=document.createElement('dialog');d.id='trDlg';d.style.cssText='max-width:680px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">${T[0]} — ${esc(c.nom)}</h2><label class="f"><b>À</b><input id="trTo" type="email" value="${esc(c.courriel||'')}"></label>
${mode!=='mr69'?`<label class="opt" style="margin-top:8px"><input type="checkbox" id="trNv"> <span>Nouveau client (sinon : client actuel, annonce du nouveau portail)</span></label>`:''}
    <label class="f" style="margin-top:8px"><b>Objet</b><input id="trS" value="${esc(T[1])}"></label>
    <label class="f" style="margin-top:8px"><b>Message</b><textarea id="trT" style="min-height:340px;font-size:14px">${esc(T[2])}</textarea></label><p class="sub" style="font-size:13px;margin:4px 0 0">La signature du cabinet est ajoutée automatiquement.${mode==='mr69'?'':' Une tâche de suivi est créée dans 7 jours.'}</p>
    <div class="row" style="margin-top:12px"><button class="pri" id="trSend">Envoyer</button><button id="trX">Annuler</button><span class="msg" id="trM"></span></div>`;
  d.querySelector('#trX').onclick=()=>{d.close();b.disabled=false};d.showModal();
  d.querySelector('#trNv')?.addEventListener('change',e=>{const nv=e.target.checked;$('trT').value=trTexte(c,o,nv);$('trS').value=mode==='relance'?TS.relance:nv?TS.trousseN:TS.trousse});
  d.querySelector('#trSend').onclick=async()=>{const to=$('trTo').value.trim();if(!okMail(to)){$('trM').textContent='Courriel invalide.';return}$('trSend').disabled=true;$('trM').textContent='Envoi…';
    try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:$('trS').value,text:$('trT').value});
      if(mode==='mr69')await sb.from('cc_notes').insert({client_id:c.id,type:'courriel',texte:`Procuration Revenu Québec (MR-69) à signer envoyée à ${to}${o.invite?' (avec l’accès au portail)':''}`,auteur:who()});
      else{await sb.from('cc_notes').insert({client_id:c.id,type:'courriel',texte:`${mode==='relance'?'Relance de la trousse d’accueil':'Trousse d’accueil envoyée'} à ${to} : bienvenue et nouveau portail${o.invite?' (avec l’accès)':''}`,auteur:who()});
        await sb.from('cc_taches').insert({client_id:c.id,titre:`Suivi de la trousse d’accueil — ${c.nom}`,echeance:new Date(Date.now()+7*864e5).toLocaleDateString('fr-CA'),priorite:'normale'})}
      d.close();notify(`${T[0]} envoyée à ${to}`);await reopen();FT='trousse';rCli()}
    catch(err){$('trM').textContent='Envoi impossible : '+(err.message||err);$('trSend').disabled=false}}}
document.addEventListener('click',async e=>{const b=e.target.closest('#trGo,[data-trchk],[data-trun],[data-trsend]');if(!b||!EDIT)return;const c=EDIT;
  if(b.dataset.trun){const chk={...(c.checklist||{})};delete chk[b.dataset.trun];const{error}=await sb.from('cc_clients').update({checklist:chk}).eq('id',c.id);if(error){notify(error.message,1);return}c.checklist=chk;notify('Étape remise à faire');fTrousse();return}
  if(b.dataset.trchk){const chk={...(c.checklist||{}),[b.dataset.trchk]:jourISO()};const{error}=await sb.from('cc_clients').update({checklist:chk}).eq('id',c.id);if(error){notify(error.message,1);return}c.checklist=chk;notify('Marqué comme confirmé');fTrousse();return}
  if(b.dataset.trsend==='arc'){repDlg(c);return}
  if(!c.courriel){notify('Ajoutez d’abord le courriel du client dans sa fiche.',1);return}
  const mode=b.dataset.trsend==='mr69'?'mr69':/Relancer/.test(b.textContent)?'relance':'trousse';
  b.disabled=true;let o;try{o=await trPreparer(c,mode==='mr69'?['portail','mr69']:['portail'])}catch(err){notify('Préparation impossible : '+(err.message||err),1);b.disabled=false;return}
  trDialogue(c,mode,o,b)});
/* Famille et sociétés liées : liens entre fiches (dans les deux sens) et personnes à charge, visibles ensemble dans la fiche */
const LIENS=[['Conjoint(e)','Conjoint(e)'],['Enfant','Parent'],['Parent','Enfant'],['Actionnaire','Société'],['Société','Actionnaire'],['Société mère (holding)','Filiale'],['Filiale','Société mère (holding)'],['Associé(e)','Associé(e)'],['Autre lien','Autre lien']];
const lienInv=r=>(LIENS.find(x=>x[0]===r)||['','Autre lien'])[1];
function liensAjout(c){const box=$('fBody');if(!box||$('lnCard'))return;const L=(c.liens||[]).map(l=>({...l,k:CLI.find(x=>x.id===l.id)})).filter(l=>l.k),P=c.personnes_charge||[];
  const conj=(c.contacts||[]).filter(k=>/conjoint|époux|epoux/i.test(k.role||''));
  box.insertAdjacentHTML('beforeend',`<div class="card" id="lnCard" style="box-shadow:none;border:1px solid var(--line);margin-top:16px"><h3 style="margin-top:0">Famille et sociétés liées</h3>
    ${L.length||conj.length?`<div style="display:grid;gap:6px">${conj.filter(k=>!L.some(l=>cleP(l.k.nom)===cleP(k.nom))).map(k=>`<div class="row" style="gap:8px;align-items:center"><span class="pill">Conjoint(e)</span> ${esc(k.nom)} <small class="sub">(dans les autres personnes, sans fiche)</small></div>`).join('')}
      ${L.map(l=>`<div class="row" style="gap:8px;align-items:center"><span class="pill g">${esc(l.role)}</span> <a href="#" data-cli="${l.k.id}"><strong>${esc(l.k.nom)}</strong></a> <small class="sub">${l.k.type==='particulier'?'particulier':'entreprise'}${(l.k.statut||'actif')!=='actif'?' · '+esc(l.k.statut):''}</small> <button class="sm" data-lndel="${l.id}" title="Retirer le lien">✕</button></div>`).join('')}</div>`:'<p class="sub" style="margin:0">Aucun lien pour l’instant.</p>'}
    <div class="row" style="gap:8px;margin-top:10px;align-items:flex-end;flex-wrap:wrap"><label class="f" style="width:230px"><b>L’autre fiche est son/sa…</b><select id="lnR">${LIENS.map(x=>`<option>${x[0]}</option>`).join('')}</select></label>
      <label class="f" style="flex:1;min-width:240px"><b>Fiche à relier</b><input id="lnQ" list="lnList" placeholder="Tapez un nom…"><datalist id="lnList">${CLI.filter(x=>x.id!==c.id).map(x=>`<option value="${esc(x.nom)}">`).join('')}</datalist></label><button class="sm pri" id="lnAdd">Relier</button></div>
    <h3>Personnes à charge</h3><div id="pcgL">${P.map((p,i)=>pcgRow(p)).join('')}</div><div class="row" style="gap:8px;margin-top:6px"><button class="sm" id="pcgAdd">+ Personne à charge</button><button class="sm pri" id="pcgSave">Enregistrer les personnes à charge</button></div>
    <p class="sub" style="font-size:13px;margin:6px 0 0">Prénom, année de naissance et lien seulement. Jamais le NAS ici : il reste dans le portail du client.</p></div>`)}
const pcgRow=(p={})=>`<div class="row pcgr" style="gap:8px;margin-top:6px;flex-wrap:nowrap;align-items:center"><input data-g="prenom" value="${esc(p.prenom||'')}" placeholder="Prénom" style="flex:1;min-width:0"><input data-g="annee" value="${esc(p.annee||'')}" placeholder="Année de naissance" inputmode="numeric" style="width:170px"><select data-g="lien" style="width:160px">${['Enfant','Petit-enfant','Parent','Autre'].map(o=>`<option${p.lien===o?' selected':''}>${o}</option>`).join('')}</select><button class="sm" data-pcgdel title="Retirer" style="flex:0 0 auto">✕</button></div>`;
async function lienMaj(id,liens){const{error}=await sb.from('cc_clients').update({liens}).eq('id',id);if(error)throw new Error(/liens|column/i.test(error.message)?'la base de données n’est pas à jour : exécutez supabase/gestion_suivi.sql':error.message);const k=CLI.find(x=>x.id===id);if(k)k.liens=liens}
document.addEventListener('click',async e=>{const b=e.target.closest('#lnAdd,[data-lndel],#pcgAdd,[data-pcgdel],#pcgSave');if(!b||!EDIT?.id)return;const c=EDIT;
  try{if(b.id==='lnAdd'){const q=$('lnQ').value.trim(),k=CLI.find(x=>x.id!==c.id&&x.nom===q)||CLI.find(x=>x.id!==c.id&&cleP(x.nom)===cleP(q));if(!k){notify('Choisissez une fiche existante dans la liste.',1);return}const r=$('lnR').value;
      await lienMaj(c.id,[...(c.liens||[]).filter(l=>l.id!==k.id),{id:k.id,role:r}]);await lienMaj(k.id,[...(k.liens||[]).filter(l=>l.id!==c.id),{id:c.id,role:lienInv(r)}]);notify(`${c.nom} relié à ${k.nom}`);rFiche();return}
    if(b.dataset.lndel){const k=CLI.find(x=>x.id===b.dataset.lndel);await lienMaj(c.id,(c.liens||[]).filter(l=>l.id!==b.dataset.lndel));if(k)await lienMaj(k.id,(k.liens||[]).filter(l=>l.id!==c.id));notify('Lien retiré');rFiche();return}
    if(b.id==='pcgAdd'){$('pcgL').insertAdjacentHTML('beforeend',pcgRow());return}if(b.dataset.pcgdel!=null){b.closest('.pcgr').remove();return}
    if(b.id==='pcgSave'){const P=[...document.querySelectorAll('.pcgr')].map(r=>Object.fromEntries([...r.querySelectorAll('[data-g]')].map(i=>[i.dataset.g,i.value.trim()]))).filter(p=>p.prenom);
      const{error}=await sb.from('cc_clients').update({personnes_charge:P}).eq('id',c.id);if(error)throw new Error(/personnes_charge|column/i.test(error.message)?'la base de données n’est pas à jour : exécutez supabase/gestion_suivi.sql':error.message);c.personnes_charge=P;notify('Personnes à charge enregistrées')}}
  catch(err){notify(err.message||String(err),1)}});
function rFiche(){const c=EDIT,neuf=!c.id;if(neuf)FT='fiche';
  const tabs=[['fiche','Fiche'],['trousse',societe(c)?'Accueil et autorisations':'Autorisations'],['contrat','Contrat de services'],...(ADMIN?[['factu','Facturation']]:[]),['portail','Portail et documents'],['corr','Correspondance'],['suivi','Tâches et journal']];if(!ADMIN&&['factu','fin'].includes(FT))FT='fiche';
  $('tcli').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><div><button class="sm" id="cCancel">← Tous les clients</button></div>${c.id?`<div class="row" style="gap:6px;align-items:center"><span class="pill ${STC[c.statut||'actif']}">${esc(c.statut||'actif')}</span><details class="envmenu" style="position:relative"><summary class="btn sm pri" style="list-style:none;cursor:pointer;padding:6px 12px;border-radius:8px;background:var(--night);color:#fff;font-size:14px">Envoyer au client ▾</summary><div style="position:absolute;right:0;top:calc(100% + 6px);z-index:30;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.12);padding:6px;min-width:300px;display:grid">
  <button class="sm" data-env="trousse" style="text-align:left;border:0">🎒 ${societe(c)?'Trousse d’accueil et autorisations':'Autorisations (ARC, Revenu Québec)'} <small class="sub" style="display:block">${societe(c)?'Bienvenue et portail, puis ARC et MR-69 séparément':'Demande ARC, procuration MR-69'}</small></button>
  <button class="sm" id="cDt" style="text-align:left;border:0">📋 Demande de documents ou questionnaire <small class="sub" style="display:block">Demandes types et questionnaires en ligne</small></button>
  <button class="sm" data-env="publier" style="text-align:left;border:0">📄 Document à publier ou à faire signer <small class="sub" style="display:block">Déclaration, avis, MR-69, états financiers…</small></button>
  <button class="sm" id="cMail" style="text-align:left;border:0">✉ Courriel <small class="sub" style="display:block">À partir d’un modèle : relance, demande de documents, état de compte…</small></button>
  <button class="sm" id="cRep" style="text-align:left;border:0">🏛 Demande de représentant (ARC) <small class="sub" style="display:block">Nous ajouter dans son compte de l’ARC, avec notre numéro d’entreprise</small></button></div></details><a class="sm" href="portail.html?apercu=${c.id}" target="_blank" rel="noopener" title="Voir le portail exactement comme ce client le voit (lecture seule)" style="display:inline-flex;align-items:center;padding:6px 12px;border:1px solid var(--line);border-radius:8px;text-decoration:none;color:inherit;font-weight:600">👁 Voir son portail</a>${ADMIN&&(c.statut||'actif')!=='inactif'?'<button class="sm danger" id="cFin">Fin de mandat</button>':''}</div>`:''}</div>
    <h2 style="margin:12px 0 4px">${neuf?'Nouveau client':esc(c.nom)}</h2>${c.id?`<nav class="tabs">${tabs.map(([k,l])=>`<button data-ft="${k}" aria-pressed="${FT===k}">${l}</button>`).join('')}</nav>`:''}<div id="fBody" style="margin-top:14px"></div></div>`;
  ({fin:fFin,fiche:fFiche,trousse:fTrousse,contrat:fContrat,factu:fFact,portail:()=>{$('fBody').innerHTML=portalPanel(c).replace(/<div class="card">/g,'<div class="card" style="box-shadow:none;border:1px solid var(--line)">');if($('pTy'))syncPub(c,'type');comptesAcces(c)},suivi:fSuivi,corr:fCorr})[FT]();if(FT==='fiche'&&c.id)liensAjout(c)}

function fFiche(){const c={type:'entreprise',statut:'actif',forme:'Société par actions',province:'QC',frequence:'trimestrielle',fin_exercice:'12-31',depuis:jourISO(),ouverture:jourISO(),tps_tvq:true,spcc_dpe:true,actif:true,contacts:[],checklist:{},documents:'Relevés bancaires et de cartes de crédit, factures de ventes et factures d’achats de la période.',...EDIT};
  const v=k=>esc(c[k]??''),inp=(id,l,k,t='text',ph='')=>`<label class="f"><b>${l}</b><input id="${id}" type="${t}" value="${v(k)}"></label>`,sel=(id,l,k,o)=>`<label class="f"><b>${l}</b><select id="${id}">${o.map(x=>{const[val,lab]=Array.isArray(x)?x:[x,x];return `<option value="${val}"${String(c[k]??'')===val?' selected':''}>${lab}</option>`}).join('')}</select></label>`;
  const grp=c.groupe?CLI.filter(x=>x.groupe===c.groupe&&x.id!==c.id):[];
  $('fBody').innerHTML=`<h3>Identification</h3><div class="grid">${sel('cTy','Type','type',[['entreprise','Entreprise'],['particulier','Particulier']])}<label class="f"><b class="req">Nom (raison sociale ou nom complet)</b><input id="cN" value="${v('nom')}"></label><label class="f cEntNom"${c.type==='particulier'?' hidden':''}><b>Nom d’usage (facultatif)</b><input id="cN2" value="${esc(c.registre?.nom2||'')}" placeholder="Ex. : Clinique Vimont, pour 9169-9694 Québec inc."><small class="sub">Nom commercial ou nom connu : sert à la recherche.</small></label>
    ${sel('cFo','Forme juridique','forme',FORMES)}${sel('cSt','Statut du dossier','statut',[['prospect','Prospect'],['actif','Actif'],['inactif','Inactif']])}
    ${inp('cGr','Groupe (sociétés liées)','groupe','text','Ex. Famille Tremblay')}${inp('cRe','Responsable au cabinet','responsable','text','Ex. Fouad')}${inp('cOu','Client depuis','ouverture','date')}${sel('cLa','Langue','langue',[['fr','Français'],['en','Anglais']])}</div>
    ${grp.length?`<p class="sub" style="font-size:14px">Même groupe : ${grp.map(x=>`<a href="#" data-cli="${x.id}">${esc(x.nom)}</a>`).join(', ')}</p>`:''}
    <h3>Coordonnées</h3><div class="grid">${inp('cC','Personne-ressource principale','contact')}${inp('cE','Courriel','courriel','email')}${inp('cTel','Téléphone','telephone','tel')}${inp('cAd','Adresse','adresse')}${inp('cVi','Ville','ville')}${inp('cPr','Province','province')}${inp('cCp','Code postal','code_postal')}</div>
    <h3>Autres personnes</h3><div id="cPers">${(c.contacts||[]).map(pRow).join('')}</div><button class="sm" id="cPAdd" style="margin-top:6px">+ Ajouter une personne</button>
    <div id="cEntBloc"${c.type==='particulier'?' hidden':''}><h3>Numéros et fiscalité</h3><div class="row" style="gap:8px;align-items:center;margin:-4px 0 8px"><button class="sm" id="cNeqGo" type="button">Remplir à partir du NEQ (Registraire des entreprises)</button><span class="msg" id="cNeqM"></span></div><div class="grid">${inp('cNeq','NEQ','neq')}${inp('cBn','Numéro d’entreprise (NE)','no_entreprise','text','9 chiffres')}${inp('cTps','Numéro de TPS','no_tps','text','123456789 RT0001')}${inp('cTvq','Numéro de TVQ','no_tvq','text','1234567890 TQ0001')}
      <label class="f"><b>Fin d’exercice (mm-jj)</b><input id="cX" value="${v('fin_exercice')}"></label></div>
      <label class="opt"><input type="checkbox" id="cDpe"${c.spcc_dpe?' checked':''}> <span>SPCC admissible à la déduction pour petite entreprise (solde fédéral payable 3 mois après la fin d’exercice; Québec : 2 mois)</span></label><label class="opt"><input type="checkbox" id="cSol"${c.checklist?.sansSolde?'':' checked'}> <span>Suivre le paiement du solde d’impôt dans l’échéancier <small class="sub">(décocher si le client paie toujours lui-même ou n’a jamais de solde)</small></span></label>
      <label class="opt"><input type="checkbox" id="cEmp"${c.employeur?' checked':''}> <span>Employeur (remises de DAS, T4/RL-1, CNESST)</span></label>
      <div class="grid" id="cDasBloc"${c.employeur?'':' hidden'}><label class="f"><b>Fréquence des remises de DAS</b><select id="cDasF">${[['mensuelle','Mensuelle — le 15 du mois suivant'],['trimestrielle','Trimestrielle — le 15 du mois suivant le trimestre'],['annuelle','Annuelle (Québec, petites retenues) — le 15 janvier']].map(([k,t])=>`<option value="${k}"${(c.das_frequence||'mensuelle')===k?' selected':''}>${t}</option>`).join('')}</select><small class="sub">Selon l’avis de Revenu Québec et de l’ARC. La fréquence annuelle n’existe qu’au Québec : au fédéral, inscrivez l’échéance dans une tâche.</small></label></div>
      <label class="opt"><input type="checkbox" id="cTx"${c.tps_tvq!==false?' checked':''}> <span>Inscrit à la TPS/TVQ</span></label>
      <div class="grid" id="cTxBloc"${c.tps_tvq===false?' hidden':''}>${sel('cF','Fréquence de déclaration TPS/TVQ','frequence',['mensuelle','trimestrielle','annuelle'])}<label class="f"><b>Fin d’exercice TPS/TVQ</b><input id="cTxX" value="${esc(c.tps_fin_exercice||'')}" maxlength="5"><small class="sub">MM-JJ (ex. 12-31), selon l’avis d’inscription. Distincte de la fin d’exercice de l’impôt, même si c’est souvent la même date. Inutile en mensuel.</small></label><label class="f"><b>Demander les documents à partir du</b><input id="cD" type="date" value="${v('depuis')}"><small class="sub">Première période suivie par le cabinet.</small></label></div>
      <p class="sub" id="cTxAide"${c.tps_tvq===false?' hidden':''} style="font-size:13px;margin:4px 0 0">Les périodes de TPS/TVQ sont calculées à partir de la <strong>fin d’exercice TPS/TVQ</strong> seulement (jamais celle de l’impôt). Tant qu’elle n’est pas inscrite, en trimestriel ou en annuel, aucune période n’est suivie ni demandée. Exemple : exercice terminé le 31 mars en trimestriel → périodes finissant en juin, septembre, décembre et mars. Vérifiez sur l’avis d’inscription ou dans Mon dossier.</p>
      <div id="cTxBloc2"${c.tps_tvq===false?' hidden':''}><label class="f" style="margin-top:10px"><b>Documents demandés (texte du courriel de rappel)</b><textarea id="cT">${v('documents')}</textarea></label>
      <label class="opt"><input type="checkbox" id="cA"${c.actif?' checked':''}> <span>Envoyer automatiquement les demandes de documents TPS/TVQ et leurs rappels <small class="sub">(décocher si le client apporte ou envoie toujours ses documents autrement; les avis de paiement publiés et leurs rappels partent quand même)</small></span></label></div>
      <h3 style="margin-top:16px">Registraire des entreprises — mise à jour annuelle</h3>
      <div class="grid"><label class="f"><b>Production de la mise à jour annuelle</b><select id="cRgM"><option value="jumelee"${(c.registre?.mode||'jumelee')==='jumelee'?' selected':''}>Jumelée à la déclaration de revenus (CO-17 ligne 39 / TP-1 ligne 436)</option><option value="separee"${c.registre?.mode==='separee'?' selected':''}>Non jumelée (produite dans Mon bureau du Registraire)</option></select></label>
        <label class="opt" style="align-self:end"><input type="checkbox" id="cRgC"${c.registre?.client?' checked':''}> <span>Le client produit lui-même sa mise à jour (pas dans l’échéancier du cabinet)</span></label>
        ${c.no_tvq?'':`<label class="f"><b>Numéro d’identification (Revenu Québec)</b><input id="cRgN" value="${esc(c.registre?.nid||'')}" placeholder="10 chiffres"><small class="sub">Rempli automatiquement à partir du numéro de TVQ quand il est inscrit.</small></label>`}
        <label class="f"><b>Identifiant clicSÉQUR (Entreprises ou Express)</b><input id="cRgId" value="${esc(c.registre?.id||'')}" autocomplete="off"></label>
        ${c.id?`<div class="f"><b>Mot de passe clicSÉQUR</b><div id="cSec" data-cid="${c.id}" style="min-height:44px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="sub">Chargement…</span></div><small class="sub">Chiffré dans un coffre-fort. Votre mot de passe est redemandé pour l’afficher, et chaque consultation est notée au journal.</small></div>`:''}
        <label class="f"><b>Date limite de cette année (facultatif)</b><input id="cRgE" type="date" value="${esc(c.registre?.ech||'')}"><small class="sub">Celle de l’état des renseignements, si elle diffère du calcul.${c.registre?.constituee?` Constituée le ${esc(/^\d{4}-\d\d-\d\d$/.test(c.registre.constituee)?dl(c.registre.constituee):c.registre.constituee)}.`:''}${c.registre?.a_confirmer?' <b>À confirmer avec le client.</b>':''}</small></label>
        <label class="f"><b>Dernière mise à jour annuelle produite le</b><input id="cRgF" type="date" value="${esc(c.registre?.fait||'')}"></label></div>
      ${c.id?(()=>{const y=new Date().getFullYear(),o=obligations(c,y-1,y+1).filter(o=>o.type==='REQ'&&!etatOb(o).ok).sort((a,b)=>a.date.localeCompare(b.date))[0];return o?`<p class="info" style="margin:6px 0 0">Prochaine mise à jour annuelle : <strong>${dl(o.date)}</strong> — ${esc(o.info)}</p>`:''})():''}</div>
    <h3>Ouverture du dossier</h3><div style="display:grid;gap:4px">${CHK.map(([k,l,auto])=>{const ok=auto?chkAuto(c,k):!!c.checklist?.[k];return `<label class="opt"><input type="checkbox" data-chk="${k}"${ok?' checked':''}${auto?' disabled':''}> <span>${l}${auto?' <small class="sub">(automatique)</small>':typeof c.checklist?.[k]==='string'?` <small class="sub">(${dl(c.checklist[k])})</small>`:''}</span></label>`}).join('')}</div>
    ${c.id?`<h3>Documents du dossier</h3><p class="sub" style="font-size:13px;margin:0 0 8px">Documents permanents : statuts de constitution, résolutions, convention entre actionnaires, registre des valeurs mobilières, baux, contrats de prêt… Visibles par le cabinet seulement, jamais dans le portail du client.</p>
    <div class="row" style="gap:8px;align-items:center"><input type="file" id="dosF" multiple style="width:auto;min-height:0;padding:6px"><button class="sm" id="dosUp" data-cid="${c.id}">Téléverser</button><span class="msg" id="dosM"></span></div><div id="dosL" style="margin-top:8px"><p class="sub" style="font-size:13px">Chargement…</p></div>`:''}
    <label class="f" style="margin-top:12px"><b>Description de l’entreprise</b><small class="sub" style="font-weight:400">Activités, clientèle, employés, véhicules, particularités. L’IA s’en sert pour proposer le plan comptable et classer les transactions.</small><textarea id="cDs">${v('description')}</textarea></label>
    <label class="f" style="margin-top:12px"><b>Notes internes</b><textarea id="cNo">${v('notes')}</textarea></label>
    <p class="sub" style="font-size:13px;margin:12px 0 0">Obligatoires : nom, personne-ressource et courriel; pour une société : forme juridique, fin d’exercice et adresse; si le client est inscrit à la TPS/TVQ et ne produit pas chaque mois : la fin d’exercice TPS/TVQ. Le NEQ, le numéro d’entreprise et les numéros de taxes sont facultatifs (à compléter quand vous les avez). (Un prospect : nom et courriel ou téléphone.)</p>
    <div class="row" style="margin-top:8px"><button class="pri" id="cSave">${c.id?'Enregistrer':'Créer le client'}</button>${c.id?'<button class="sm danger" id="cDel">Supprimer le client</button>':''}<span class="msg" id="cM"></span></div>`;marqueReq();if(c.id){dosCharger(c.id);secCharger(c.id)}}
const pRow=(p={})=>`<div class="row pers" style="gap:8px;margin-bottom:6px;align-items:flex-end">${[['nom','Nom'],['role','Rôle (actionnaire, conjoint…)'],['courriel','Courriel'],['telephone','Téléphone']].map(([k,l])=>`<label class="f" style="flex:1;min-width:150px"><b>${l}</b><input data-p="${k}" value="${esc(p[k]||'')}"></label>`).join('')}<button class="sm danger" data-pdel>Retirer</button></div>`;
/* ---------- pré-remplir la fiche à partir du NEQ : l'IA consulte le Registraire des entreprises (recherche Web), vous vérifiez ---------- */
async function neqRemplir(){const neq=($('cNeq').value||'').replace(/\D/g,''),nom=$('cN').value.trim(),m=$('cNeqM');
  if(neq.length!==10&&!nom){m.textContent='Inscrivez le NEQ (10 chiffres) ou le nom de l’entreprise.';return}
  $('cNeqGo').disabled=true;m.textContent='Recherche au Registraire des entreprises… (20 à 40 secondes)';
  try{const d=await fn(cfg.FONCTION_IA||'ai',{tier:'default',web:true,prompt:`Trouve l'état de renseignements du Registraire des entreprises du Québec pour l'entreprise ${neq.length===10?`de NEQ ${neq}`:''}${nom?` « ${nom} »`:''}. Cherche d'abord sur le site du Registraire (registreentreprises.gouv.qc.ca / quebec.ca), sinon sur des sites qui reprennent ses données publiques. Ne retiens que des renseignements qui concernent bien cette entreprise${neq.length===10?' (même NEQ)':''}.
Réponds uniquement en JSON : {"trouve":true,"neq":"1234567890","nom":"nom légal exact","autres_noms":["..."],"forme":"Société par actions|Entreprise individuelle|Société de personnes|OBNL|Fiducie","statut":"Immatriculée|Radiée|...","date_immatriculation":"aaaa-mm-jj","adresse":"numéro, rue, bureau","ville":"","province":"QC","code_postal":"A1A 1A1","activite":"secteur d'activité principal","actionnaires":["Nom Prénom"],"administrateurs":[{"nom":"Nom Prénom","fonction":"Président"}],"source":"URL consultée"}. Si tu ne trouves pas : {"trouve":false,"raison":"..."}.`});
    const t=String(d?.text||'').replace(/\`\`\`json|\`\`\`/g,''),i=t.indexOf('{'),j=t.lastIndexOf('}');if(i<0||j<i)throw new Error('réponse illisible');const r=JSON.parse(t.slice(i,j+1));
    if(!r.trouve){m.textContent='Introuvable : '+(r.raison||'aucun résultat')+'. Remplissez à la main.';return}
    const put=(id,v)=>{const e=$(id);if(e&&v&&!e.value.trim()){e.value=v;e.style.background='#eef7f1';return 1}return 0};let n=0;
    n+=put('cN',r.nom);n+=put('cNeq',r.neq);n+=put('cAd',r.adresse);n+=put('cVi',r.ville);n+=put('cPr',r.province);n+=put('cCp',r.code_postal);
    if(r.forme&&FORMES.includes(r.forme)&&$('cFo')){$('cFo').value=r.forme;n++}
    const ds=$('cDs');if(ds&&r.activite&&!ds.value.trim()){ds.value=r.activite;ds.style.background='#eef7f1';n++}
    const deja=new Set([...document.querySelectorAll('#cPers [data-p="nom"]')].map(x=>x.value.trim().toLowerCase()));
    const pers=[...(r.administrateurs||[]).map(a=>({nom:a.nom,role:a.fonction||'Administrateur'})),...(r.actionnaires||[]).map(a=>({nom:typeof a==='string'?a:a.nom,role:'Actionnaire'}))];const vus=new Map();
    pers.forEach(p=>{const k=String(p.nom||'').trim().toLowerCase();if(!k||deja.has(k))return;vus.set(k,vus.has(k)?{...vus.get(k),role:vus.get(k).role+', '+p.role}:p)});
    vus.forEach(p=>{$('cPers').insertAdjacentHTML('beforeend',pRow(p));n++});
    m.innerHTML=`✓ ${n} champ(s) rempli(s) (en vert) d’après le Registraire${r.statut?` · statut : ${esc(r.statut)}`:''}${r.date_immatriculation?` · immatriculée le ${esc(r.date_immatriculation)}`:''}${r.source?` · <a href="${esc(r.source)}" target="_blank" rel="noopener">source</a>`:''}. Vérifiez avant d’enregistrer.`}
  catch(e){m.textContent='Recherche impossible : '+e.message}finally{$('cNeqGo').disabled=false}}
/* ---------- fiche client : champs obligatoires ---------- */
const CHAMPS={cTxX:'Fin d’exercice TPS/TVQ',cN:'Nom',cC:'Personne-ressource',cE:'Courriel',cTel:'Téléphone',cFo:'Forme juridique',cNeq:'NEQ',cBn:'Numéro d’entreprise (ARC)',cX:'Fin d’exercice',cAd:'Adresse',cVi:'Ville',cCp:'Code postal',cTps:'Numéro de TPS',cTvq:'Numéro de TVQ'};
/* astérisque rouge sur les champs obligatoires de la fiche, selon le type, la forme, le statut et l'inscription aux taxes */
function marqueReq(){if(!$('cN'))return;const r={type:$('cTy')?.value,forme:$('cFo')?.value,statut:$('cSt')?.value},ids=new Set(manquants(r).m);
  if(r.type!=='particulier'&&!/individuelle|personnes|Particulier/.test(r.forme||'')&&!['prospect','inactif'].includes(r.statut))ids.add('cFo');
  Object.keys(CHAMPS).forEach(id=>{const b=$(id)?.closest('label')?.querySelector('b');if(b)b.classList.toggle('req',ids.has(id))})}
document.addEventListener('change',e=>{if(['cTy','cFo','cSt','cTx','cF'].includes(e.target.id))marqueReq()});
function manquants(r){const m=[],fmt=[],v=x=>String(x||'').trim(),soc=r.type!=='particulier'&&!/individuelle|personnes|Particulier/.test(r.forme||''),pros=r.statut==='prospect';
  if(!v(r.nom))m.push('cN');
  /* client inactif : seul le nom est obligatoire */
  if(r.statut==='inactif'){}
  else if(pros){if(!v(r.courriel)&&!v(r.telephone))m.push('cE')}
  else{if(!v(r.contact))m.push('cC');if(!v(r.courriel))m.push('cE');
    if(soc){if(!v(r.forme))m.push('cFo');if(!/^\d\d-\d\d$/.test(v(r.fin_exercice)))m.push('cX');if(!v(r.adresse))m.push('cAd');if(!v(r.ville))m.push('cVi');if(!v(r.code_postal))m.push('cCp')}
    /* NEQ, NE, numéros de TPS et de TVQ, fin d'exercice TPS/TVQ : facultatifs (souvent obtenus après le contrat) */}
  if(v(r.courriel)&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v(r.courriel)))fmt.push(['cE','adresse invalide']);
  if(v(r.neq)&&!/^\d{10}$/.test(v(r.neq).replace(/\s/g,'')))fmt.push(['cNeq','10 chiffres']);
  if(v(r.no_entreprise)&&!/^\d{9}/.test(v(r.no_entreprise).replace(/\s/g,'')))fmt.push(['cBn','9 chiffres']);
  if(v(r.no_tps)&&!/^\d{9}\s*RT\s*\d{4}$/i.test(v(r.no_tps)))fmt.push(['cTps','ex. 123456789 RT0001']);
  if(v(r.no_tvq)&&!/^\d{10}\s*TQ\s*\d{4}$/i.test(v(r.no_tvq)))fmt.push(['cTvq','ex. 1234567890 TQ0001']);
  if(v(r.code_postal)&&!/^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/.test(v(r.code_postal)))fmt.push(['cCp','ex. H7G 2V9']);
  return{m,fmt:r.statut==='inactif'?[]:fmt}}
async function saveFiche(){const c=EDIT,g=id=>$(id)?.value.trim()||null,tx=$('cTx')?.checked!==false&&$('cTy').value!=='particulier',st=$('cSt').value;
  const chk={...(c.checklist||{})};document.querySelectorAll('[data-chk]:not([disabled])').forEach(x=>{if(x.checked)chk[x.dataset.chk]=chk[x.dataset.chk]||jourISO();else delete chk[x.dataset.chk]});if($('cSol')){if($('cSol').checked)delete chk.sansSolde;else chk.sansSolde=true}
  const row={type:$('cTy').value,nom:g('cN'),forme:$('cFo').value,statut:st,groupe:g('cGr'),responsable:g('cRe'),ouverture:g('cOu'),langue:$('cLa').value,contact:g('cC'),courriel:g('cE'),telephone:g('cTel'),adresse:g('cAd'),ville:g('cVi'),province:g('cPr'),code_postal:g('cCp'),
    neq:g('cNeq'),no_entreprise:g('cBn'),no_tps:g('cTps'),no_tvq:g('cTvq'),fin_exercice:/^\d\d-\d\d$/.test($('cX')?.value||'')?$('cX').value:'12-31',spcc_dpe:!!$('cDpe')?.checked,employeur:!!$('cEmp')?.checked,tps_fin_exercice:/^\d\d-\d\d$/.test($('cTxX')?.value.trim()||'')?$('cTxX').value.trim():null,...($('cEmp')?.checked?{das_frequence:$('cDasF')?.value||'mensuelle'}:{}),tps_tvq:tx,
    frequence:$('cF')?.value||'trimestrielle',depuis:g('cD')||jourISO(),documents:g('cT')||c.documents||'Relevés bancaires et de cartes de crédit, factures de ventes et factures d’achats de la période.',actif:tx&&st==='actif'&&!!$('cA')?.checked,
    contacts:[...document.querySelectorAll('.pers')].map(r=>Object.fromEntries([...r.querySelectorAll('[data-p]')].map(i=>[i.dataset.p,i.value.trim()]))).filter(p=>p.nom||p.courriel),checklist:chk,notes:g('cNo'),description:g('cDs'),updated_at:instantISO()};
  if($('cRgM'))row.registre={...(c.registre||{}),nom2:g('cN2')||'',mode:$('cRgM').value,nid:g('cRgN')||String(g('cTvq')||'').replace(/\D/g,'').slice(0,10)||c.registre?.nid||'',id:g('cRgId')||'',ech:g('cRgE')||'',fait:g('cRgF')||'',client:!!$('cRgC')?.checked};
  document.querySelectorAll('#fBody .manq').forEach(x=>{x.classList.remove('manq');x.style.borderColor=''});
  {const{m,fmt}=manquants(row);const all=[...m.map(id=>[id,'obligatoire']),...fmt];if(all.length){all.forEach(([id])=>{const el=$(id);if(el){el.classList.add('manq');el.style.borderColor='#c0392b'}});
    $('cM').innerHTML=`<strong>À compléter avant d’enregistrer :</strong> ${all.map(([id,w])=>`${esc(CHAMPS[id]||id)} (${w})`).join(' · ')}`;$('cM').className='msg err';$(all[0][0])?.focus();$('cSave').disabled=false;return}}
  const sv=x=>c.id?sb.from('cc_clients').update(x).eq('id',c.id).select().single():sb.from('cc_clients').insert(x).select().single();
  let r=await sv(row);if(r.error&&/das_frequence|tps_fin_exercice/.test(r.error.message||'')){const{das_frequence:_d,tps_fin_exercice:_t,...rest}=row;r=await sv(rest);if(!r.error)notify('Fiche enregistrée, sauf la fréquence des DAS et la fin d’exercice TPS/TVQ : exécutez d’abord supabase/clients_das.sql dans Supabase.',1)}
  if(r.error&&/registre/.test(r.error.message||'')){const{registre:_,...rest}=row;r=await sv(rest);if(!r.error)notify('Fiche enregistrée, sauf la mise à jour annuelle du Registraire : exécutez d’abord registre.sql dans Supabase.',1)}
  if(r.error&&/description/.test(r.error.message||'')){const{description:_,...rest}=row;r=await sv(rest);if(!r.error)notify('Fiche enregistrée, sauf la description : exécutez d’abord la mise à jour SQL (centre_dossiers.sql).',1)}
  if(r.error){$('cM').textContent=r.error.message;$('cM').className='msg err';return}
  await load();EDIT=CLI.find(x=>x.id===r.data.id)||r.data;TAB='cli';if(!c.id&&(row.statut||'actif')!=='prospect')FT='trousse';render();if($('cM')){$('cM').textContent=c.id?'Enregistré.':'Client créé.';$('cM').className='msg ok'}notify(c.id?'Fiche client enregistrée':'Client créé : voici sa trousse d’accueil — préparez le contrat et la procuration, puis envoyez-la.')}

/* ---------- contrat de services ---------- */
const UN=window.CONTRAT?.UNITES||{};
function fContrat(){const c=EDIT,L=CTR.filter(x=>x.client_id===c.id).sort((a,b)=>b.created_at.localeCompare(a.created_at));
  if(CED)return ctrEditor();
  $('fBody').innerHTML=`<div class="row" style="justify-content:space-between"><p class="sub" style="margin:0;font-size:14px">Répondez au questionnaire, cochez les services et inscrivez les tarifs : le contrat complet se rédige tout seul. Envoyez-le ensuite au client pour signature électronique dans son portail, ou imprimez-le.</p><button class="pri" id="kNew">+ Nouveau contrat</button></div>
    ${(()=>{const sc=sansCtr(c)||{},autres=CLI.filter(x=>x.id!==c.id&&x.type!=='particulier').sort((a,b)=>a.nom.localeCompare(b.nom)),pref=[...(c.liens||[]).map(l=>l.id),...(c.groupe?CLI.filter(x=>x.groupe===c.groupe).map(x=>x.id):[])];
      return `<div class="card" style="box-shadow:none;border:1px dashed var(--line);padding:10px 14px;margin:12px 0 0"><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="scOn"${sansCtr(c)?' checked':''}> Pas de contrat pour ce client</label>
      <div id="scBox" style="margin-top:8px${sansCtr(c)?'':';display:none'}"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="f" style="min-width:220px"><b>Raison</b><select id="scR"><option value="inclus"${sc.raison==='inclus'||!sc.raison?' selected':''}>Honoraires inclus dans une autre société</option><option value="cabinet"${sc.raison==='cabinet'?' selected':''}>Société du cabinet</option><option value="autre"${sc.raison==='autre'?' selected':''}>Autre raison</option></select></label>
        <label class="f" id="scIw" style="min-width:240px;flex:1${sc.raison&&sc.raison!=='inclus'?';display:none':''}"><b>Inclus dans le contrat de</b><select id="scI"><option value="">— Choisir —</option>${[...autres].sort((a,b)=>pref.includes(b.id)-pref.includes(a.id)).map(x=>`<option value="${x.id}"${sc.inclus===x.id?' selected':''}>${esc(x.nom)}</option>`).join('')}</select></label>
        <label class="f" id="scNw" style="min-width:240px;flex:1${sc.raison==='autre'?'':';display:none'}"><b>Précision</b><input id="scN" value="${esc(sc.note||'')}"></label><button class="sm pri" id="scSave">Enregistrer</button></div>
        <small class="sub">Le client n’apparaît plus comme « Pas de contrat » ni dans les clients sans débit préautorisé. Les services restent facturés à la société indiquée.</small></div></div>`})()}
    <table style="margin-top:12px"><thead><tr><th>Contrat</th><th title="Ce que le cabinet produit pour ce client : TPS/TVQ (et sa fréquence), paie et remises de DAS">Obligations</th><th>Statut</th><th></th></tr></thead><tbody>${L.map(k=>{const n=Object.values(k.donnees?.services||{}).filter(s=>s.on).length;return `<tr><td><strong>${esc(k.numero||'—')}</strong><br><small class="sub">Créé le ${dl(k.created_at)}</small></td><td>${n} service(s)${k.donnees?.mode==='forfait'&&k.donnees.forfait?`<br><small>Forfait ${Number(k.donnees.forfait).toLocaleString('fr-CA',{style:'currency',currency:'CAD'})}/mois</small>`:''}</td>
      <td><span class="pill ${k.statut==='signé'?'ok':k.statut==='envoyé'?'g':k.statut==='annulé'?'':'g'}">${esc(k.statut)}</span>${k.envoye_le?`<br><small class="sub">Envoyé le ${dl(k.envoye_le)}</small>`:''}${consTag('contrat',k.id,!!k.envoye_le)}${k.signe_le?`<br><small class="sub">Signé le ${dl(k.signe_le)} par ${esc(k.signe_nom)}</small>`:''}</td>
      <td><div class="row" style="gap:6px">${k.statut==='brouillon'?`<button class="sm" data-kedit="${k.id}">Modifier</button>`:''}${k.statut==='envoyé'?`<button class="sm" data-kreouv="${k.id}" title="Corriger le contrat (adresse, services…) puis le renvoyer">Modifier et renvoyer</button>`:''}<button class="sm" data-kprint="${k.id}">Imprimer / PDF</button>${k.statut==='brouillon'?`<button class="sm pri" data-ksend="${k.id}">Envoyer pour signature</button>`:''}${['brouillon','envoyé'].includes(k.statut)?`<button class="sm danger" data-kcancel="${k.id}">Annuler</button>`:''}${k.statut!=='brouillon'?`<button class="sm" data-kcopy="${k.id}">Dupliquer</button>`:''}</div></td></tr>`}).join('')||'<tr><td colspan="4" class="sub">Aucun contrat pour ce client.</td></tr>'}</tbody></table><div class="msg" id="kM"></div>`}
function ctrEditor(){const c=EDIT,d=CED.d,S=window.CONTRAT.SERVICES,cats=[...new Set(S.map(s=>s.cat))];
  const yn=(k,l,extra='')=>`<div class="kq"><span>${l}</span><div class="row" style="gap:6px"><button class="sm${d[k]?' pri':''}" data-yn="${k}" data-v="1">Oui</button><button class="sm${!d[k]?' pri':''}" data-yn="${k}" data-v="0">Non</button>${d[k]?extra:''}</div></div>`;
  const ni=(k,w=90,ph='')=>`<input data-k="${k}" value="${esc(d[k]??'')}" style="width:${w}px">`;
  $('fBody').innerHTML=`<div class="kgrid"><div>
    <h3 style="margin-top:0">1. Services</h3>${cats.map(cat=>`<p style="margin:12px 0 4px"><strong>${cat}</strong></p>${S.filter(s=>s.cat===cat).map(s=>{const x=d.services[s.id]||{};return `<div class="ksv"><label class="opt" style="flex:1"><input type="checkbox" data-sv="${s.id}"${x.on?' checked':''}> <span>${s.nom}</span></label>${x.on&&(d.mode==='service'||s.unite==='heure')?`<input data-svt="${s.id}" value="${esc(x.tarif??'')}" placeholder="${s.unite==='heure'?esc(d.horaire):'Tarif'}" style="width:90px"> <select data-svu="${s.id}">${Object.entries(UN).map(([k,l])=>`<option value="${k}"${(x.unite||s.unite)===k?' selected':''}>${l}</option>`).join('')}</select>`:''}</div>`}).join('')}`).join('')}
    <p style="margin:14px 0 4px"><strong>Autres services (personnalisés)</strong> <small class="sub">— le nom et la description sont repris tels quels dans le contrat</small></p>
    ${(d.perso||[]).map((p,i)=>`<div style="border:1px solid var(--line);border-radius:8px;padding:8px;margin:6px 0"><div class="row" style="gap:6px"><input data-kp="${i}" data-pf="nom" value="${esc(p.nom||'')}" placeholder="Nom du service" style="flex:1"><input data-kp="${i}" data-pf="tarif" value="${esc(p.tarif??'')}" placeholder="Tarif" style="width:80px"><select data-kp="${i}" data-pf="unite">${Object.entries(UN).map(([k,l])=>`<option value="${k}"${(p.unite||'mandat')===k?' selected':''}>${l}</option>`).join('')}</select><button class="sm" data-kpdel="${i}" title="Retirer">✕</button></div><textarea data-kp="${i}" data-pf="desc" rows="2" placeholder="Description (ce qui est inclus)" style="width:100%;margin-top:6px">${esc(p.desc||'')}</textarea></div>`).join('')}
    <button class="sm" data-kpadd>+ Ajouter un service personnalisé</button>
    <h3>2. Tarification</h3><div class="row" style="gap:6px"><button class="sm${d.mode==='forfait'?' pri':''}" data-mode="forfait">Forfait mensuel</button><button class="sm${d.mode==='service'?' pri':''}" data-mode="service">Tarif par service</button></div>
    ${d.mode==='forfait'?`<div class="kq"><span>Montant du forfait mensuel ($, avant taxes)</span>${ni('forfait',110,'0,00')}</div>`:''}${Array.isArray(d.niveaux)?`<p style="margin:12px 0 4px"><strong>Taux horaires par niveau</strong> <small class="sub">(travaux hors forfait, conseils, services exclus)</small></p>${d.niveaux.map((n,i)=>`<div class="kq"><span>${esc(n.nom)}</span><input data-kniv="${i}" value="${esc(n.taux||'')}" style="width:90px"></div>`).join('')}`:`<div class="kq"><span>Taux horaire (travaux hors forfait, représentation, conseils)</span>${ni('horaire',90)}</div>`}
    <h3>3. Paiement</h3>${yn('dpa','Paiement par débits préautorisés mensuels (accord signé avec le contrat)?')}
    ${d.dpa?`<div class="kq"><span>Montant prélevé chaque mois, avant taxes</span>${ni('dpaMontant',110,d.forfait||'0,00')}</div><div class="kq"><span>Jour du prélèvement (1 à 28)</span>${ni('dpaJour',60)}</div><div class="kq"><span>Premier prélèvement</span><input type="date" data-k="dpaDebut" value="${esc(d.dpaDebut||'')}"></div>${yn('dpaRenonce','Le client renonce au préavis de 10 jours avant le premier prélèvement?')}
    <p class="sub" style="font-size:13px;margin:4px 0">Avec un contrat annuel de 3 600 $, inscrivez 300 $ : le client paie 344,93 $ par mois, taxes incluses.</p>`:''}
    <h3>4. Questions</h3>
    <div class="kq"><span>Date d’entrée en vigueur</span><input type="date" data-k="date" value="${esc(d.date)}"></div>
    <div class="kq"><span>Signataire du client</span><div class="row" style="gap:6px">${ni('sigNom',170,'Nom')}${ni('sigTitre',120,'Titre')}</div></div>
    ${d.services.tdl?.on?`<div class="kq"><span>Fréquence de la tenue de livres</span><select data-k="frequenceTdl">${['mensuelle','trimestrielle','annuelle'].map(o=>`<option${d.frequenceTdl===o?' selected':''}>${o}</option>`).join('')}</select></div>`:''}
    ${d.services.tdl?.on||d.services.tps?.on?`<div class="kq"><span>Documents à remettre au plus tard le … jour suivant la fin de période</span>${ni('delaiDocs',60)}</div>`:''}
    ${d.services.t1?.on?`<div class="kq"><span>Particuliers visés par les déclarations T1/TP-1</span>${ni('particuliers',220,'Ex. Jean Tremblay et Marie Roy')}</div>`:''}
    <div class="kq"><span>Durée du contrat</span><select data-k="duree"><option value="indeterminee"${d.duree==='indeterminee'?' selected':''}>Indéterminée</option><option value="12mois"${d.duree==='12mois'?' selected':''}>12 mois, renouvelable</option></select></div>
    <div class="kq"><span>Préavis de résiliation (jours)</span>${ni('preavis',60)}</div>
    <div class="kq"><span>Modes de paiement acceptés</span><div class="row" style="gap:8px">${[['prelevement','Prélèvement'],['virement','Virement'],['cheque','Chèque'],['carte','Carte'],['comptant','Comptant']].map(([k,l])=>`<label class="opt" style="margin:0"><input type="checkbox" data-pay="${k}"${d.paiement.includes(k)?' checked':''}> <span>${l}</span></label>`).join('')}</div></div>
    <div class="kq"><span>Factures payables en (jours; 0 = sur réception)</span>${ni('echeance',60)}</div>
    ${yn('interets','Intérêts sur les factures en retard?',`${ni('taux',50)} % par année`)}
    ${yn('avance','Avance à la signature?',`${ni('avanceMontant',90,'$')}`)}
    ${yn('indexation','Indexation annuelle des honoraires?',`max. ${ni('indexTaux',50)} %`)}
    ${yn('portail','Le client transmet ses documents par le portail client?')}
    ${yn('procurations','Procurations Revenu Québec et ARC requises?')}
    ${yn('electronique','Communications et acceptation électroniques?')}
    <label class="f" style="margin-top:10px"><b>Dispositions particulières (facultatif)</b><textarea data-k="clauses" style="min-height:70px">${esc(d.clauses||'')}</textarea></label>
    <div class="row" style="margin-top:12px"><button class="pri" id="kSave">Enregistrer le brouillon</button><button id="kPrev">Imprimer / PDF</button><button class="sm" id="kBack">Fermer</button><span class="msg" id="kM"></span></div>
    <p class="sub" style="font-size:12.5px;margin-top:10px">Modèle de contrat à faire valider une première fois par votre conseiller juridique ou l’Ordre avant usage courant.</p>
  </div><div><h3 style="margin-top:0">Aperçu</h3><iframe id="kFrame" title="Aperçu du contrat" style="width:100%;height:900px;border:1px solid var(--line);border-radius:10px;background:#fff"></iframe></div></div>`;
  kPreview()}
const kData=()=>{const d=CED.d;return{...d,dpaMontant:d.dpa?(d.dpaMontant||d.forfait||''):'',signataire:{nom:d.sigNom||'',titre:d.sigTitre||''},cabInfo:{courriel:CAB.courriel||'',telephone:CAB.telephone||''}}};
const kClient=()=>({...EDIT,numero:CED.numero});
function kPreview(){const f=$('kFrame');if(f)f.srcdoc=window.CONTRAT.html(kClient(),kData())}
const withSig=(h,k)=>k.signe_le?h.replace('</body>',`<div style="border:2px solid #1d7a4f;background:#eef8f2;padding:12px;margin:24px 0;font-size:10.5pt">Contrat accepté électroniquement par <strong>${esc(k.signe_nom)}</strong>${k.signe_titre?', '+esc(k.signe_titre):''}, le ${new Date(k.signe_le).toLocaleString('fr-CA',{dateStyle:'long',timeStyle:'short'})}, au moyen du portail client de Boujrad CPA Inc.</div></body>`):h;
function kPrint(h){const w=window.open('','_blank');if(!w){alert('Autorisez les fenêtres surgissantes pour imprimer.');return}w.document.open();w.document.write(h.replace('</body>','<script>setTimeout(()=>print(),300)<\/script></body>'));w.document.close()}
async function kSave(){const d=kData(),row={client_id:EDIT.id,numero:CED.numero,donnees:d,updated_at:instantISO()};
  const r=CED.id?await sb.from('cc_contrats').update(row).eq('id',CED.id).select().single():await sb.from('cc_contrats').insert({...row,statut:'brouillon'}).select().single();
  if(r.error){$('kM').textContent=r.error.message;$('kM').className='msg err';return null}CED.id=r.data.id;const i=CTR.findIndex(x=>x.id===r.data.id);i>=0?CTR[i]=r.data:CTR.push(r.data);$('kM').textContent='Brouillon enregistré.';$('kM').className='msg ok';notify('Brouillon du contrat enregistré');return r.data}
function kNew(src){const c=EDIT,yr=new Date().getFullYear(),n=CTR.filter(x=>(x.numero||'').startsWith(`C-${yr}-`)).length+1;
  const base=src?JSON.parse(JSON.stringify(src.donnees)):window.CONTRAT.defauts(c);if(!src){const h=prixCat('conseil');if(h)base.horaire=String(h);base.niveaux=niveaux().filter(n=>n.taux).map(n=>({k:n.k,nom:n.nom,taux:n.taux}))}base.sigNom=base.signataire?.nom||'';base.sigTitre=base.signataire?.titre||'';base.date=jourISO();
  if(!src){base.services={};if(c.type==='particulier')base.services.t1={on:true};else{['tdl','tps','compil','t2'].forEach(k=>base.services[k]={on:true});if(c.employeur)['paie','releves'].forEach(k=>base.services[k]={on:true});base.services.conseil={on:true}}}
  CED={id:null,numero:`C-${yr}-${String(n).padStart(3,'0')}`,d:base};fContrat()}
document.addEventListener('input',e=>{const t=e.target;if(!CED||!$('kFrame'))return;
  if(t.dataset.kp!=null&&t.dataset.pf){(CED.d.perso[+t.dataset.kp]||{})[t.dataset.pf]=t.value;kPreview();return}
  if(t.dataset.k){CED.d[t.dataset.k]=t.value;kPreview()}else if(t.dataset.kniv!=null&&Array.isArray(CED.d.niveaux)){CED.d.niveaux[+t.dataset.kniv].taux=t.value;kPreview()}else if(t.dataset.svt){CED.d.services[t.dataset.svt].tarif=t.value;kPreview()}});
document.addEventListener('change',e=>{const t=e.target;if(!CED||!$('kFrame'))return;
  if(t.dataset.kp!=null&&t.dataset.pf){(CED.d.perso[+t.dataset.kp]||{})[t.dataset.pf]=t.value;kPreview();return}
  if(t.dataset.k){CED.d[t.dataset.k]=t.value;t.tagName==='SELECT'?ctrEditor():kPreview()}else if(t.dataset.sv){const x=CED.d.services[t.dataset.sv]||{};x.on=t.checked;if(t.checked&&(x.tarif==null||x.tarif==='')){const p=prixCat(t.dataset.sv);if(p)x.tarif=String(p).replace('.',',')}CED.d.services[t.dataset.sv]=x;ctrEditor()}
  else if(t.dataset.svu){CED.d.services[t.dataset.svu].unite=t.value;kPreview()}else if(t.dataset.pay){CED.d.paiement=[...document.querySelectorAll('[data-pay]:checked')].map(x=>x.dataset.pay);
    /* client qui paie comptant : pas de débits préautorisés */
    if(t.dataset.pay==='comptant'&&t.checked){CED.d.dpa=false;CED.d.paiement=CED.d.paiement.filter(x=>x!=='prelevement');ctrEditor();notify('Paiement comptant : les débits préautorisés sont retirés de ce contrat.');return}
    kPreview()}});

/* ---------- tâches et journal ---------- */
const PRI={haute:'r',normale:'',basse:'g'};
const tRow=(t,cli)=>{const ret=t.statut!=='fait'&&t.echeance&&t.echeance<jourISO();return `<tr${t.statut==='fait'?' style="opacity:.55"':''}><td><strong>${esc(t.titre)}</strong>${t.source==='ia'?' <span class="pill" title="Créée automatiquement à partir d’un courriel">IA</span>':''}${t.courriel_id||t.courriel_lien?` <a href="#" data-tmail="${t.id}"><small>Ouvrir le courriel ↗</small></a>`:''}${t.details?`<br><small class="sub">${esc(t.details)}</small>`:''}${cli&&t.client_id?`<br><a href="#" data-cli="${t.client_id}"><small>${esc(CLI.find(c=>c.id===t.client_id)?.nom||'')}</small></a>`:''}</td><td><input type="date" data-tmod="echeance" data-tid="${t.id}" value="${esc(t.echeance||'')}" aria-label="Échéance" style="width:150px;min-height:34px;padding:4px 6px${ret?';border-color:#c0392b;color:#c0392b':''}"></td><td><select data-tmod="responsable" data-tid="${t.id}" aria-label="Responsable" style="width:auto;min-width:120px;min-height:34px;padding:4px 6px">${respOptions(t.responsable||'\u0000')}</select></td><td><select data-tmod="priorite" data-tid="${t.id}" aria-label="Priorité" style="width:auto;min-width:112px;min-height:34px;padding:4px 6px">${['basse','normale','haute'].map(p=>`<option${t.priorite===p?' selected':''}>${p}</option>`).join('')}</select></td><td><div class="row" style="gap:6px">${t.statut==='fait'?`<button class="sm" data-tdo="${t.id}" data-v="à faire">Rouvrir</button>`:`<button class="sm pri" data-tdo="${t.id}" data-v="fait">Fait</button>`}<button class="sm danger" data-tdel="${t.id}">×</button></div></td></tr>`};
const tForm=p=>`<div class="row" style="gap:8px;align-items:flex-end;margin-top:10px"><label class="f" style="flex:2;min-width:200px"><b>Nouvelle tâche</b><input id="${p}T"></label><label class="f"><b>Échéance</b><input id="${p}E" type="date"></label><label class="f" style="width:140px"><b>Responsable</b><select id="${p}R">${respOptions()}</select></label><label class="f"><b>Priorité</b><select id="${p}P"><option>normale</option><option>haute</option><option>basse</option></select></label><button class="pri" data-tadd="${p}">Ajouter</button></div>`;
function fSuivi(){const c=EDIT,T=TCH.filter(t=>t.client_id===c.id).sort((a,b)=>(a.statut==='fait')-(b.statut==='fait')||(a.echeance||'9').localeCompare(b.echeance||'9')),N=NOT.filter(n=>n.client_id===c.id);
  $('fBody').innerHTML=`<h3 style="margin-top:0">Tâches</h3><table><thead><tr><th>Tâche</th><th>Échéance</th><th>Responsable</th><th>Priorité</th><th></th></tr></thead><tbody>${T.map(t=>tRow(t)).join('')||'<tr><td colspan="5" class="sub">Aucune tâche.</td></tr>'}</tbody></table>${tForm('f')}
    <h3>Journal du dossier</h3><div class="row" style="gap:8px;align-items:flex-end"><label class="f"><b>Type</b><select id="nTy"><option value="note">Note</option><option value="appel">Appel</option><option value="rencontre">Rencontre</option><option value="courriel">Courriel</option></select></label><label class="f" style="flex:1"><b>Ce qui s’est dit ou fait</b><input id="nTx"></label><button class="pri" id="nAdd">Ajouter</button></div>
    <div style="display:grid;gap:8px;margin-top:12px">${N.map(n=>`<div style="border-left:3px solid var(--gold);padding:4px 12px"><small class="sub">${new Date(n.created_at).toLocaleString('fr-CA',{dateStyle:'medium',timeStyle:'short'})} · ${esc(n.type)}${n.auteur?' · '+esc(n.auteur):''}</small><div style="white-space:pre-wrap">${esc(n.texte)}</div></div>`).join('')||'<p class="sub">Aucune entrée.</p>'}</div>`}
let TF='ouvertes',TRESP=null,EQN=[];
/* Responsables proposés : les membres de l'équipe (prénom tiré du courriel) et ceux déjà utilisés dans les tâches */
const prenomMail=m=>{const x=String(m||'').split('@')[0].split(/[._-]/)[0];return x?x.charAt(0).toUpperCase()+x.slice(1).toLowerCase():''};
const respOptions=(sel='')=>{const L=[...new Set([moiNom(),...EQN,...TCH.map(t=>String(t.responsable||'').trim())].filter(Boolean))].sort((a,b)=>a.localeCompare(b));const v=sel||moiNom();return `<option value="">— Personne —</option>${L.map(n=>`<option${n===v?' selected':''}>${esc(n)}</option>`).join('')}`};
/* « Mes tâches » : le responsable est un prénom libre (ex. Fouad); on le rapproche du courriel de la personne connectée */
const iaResp=r=>{const x=String(r??'').trim();if(!x||/^(moi|me|myself|je)$/i.test(x))return moiNom();const L=[...new Set([moiNom(),...EQN,...TCH.map(t=>String(t.responsable||'').trim())])].filter(Boolean);return L.find(n=>n.toLowerCase()===x.toLowerCase())||L.find(n=>n.toLowerCase().startsWith(x.toLowerCase().split(' ')[0]))||x};
const moiNom=()=>{const m=($('whoE')?.textContent||'').split('@')[0].split(/[._-]/)[0];return m?m.charAt(0).toUpperCase()+m.slice(1).toLowerCase():''};
const estMoi=r=>{const n=moiNom().toLowerCase(),x=String(r||'').trim().toLowerCase();return !!n&&!!x&&(x===n||x.startsWith(n+' ')||x===($('whoE')?.textContent||'').toLowerCase())};
function rTache(){const auj=jourISO();
  const resp=[...new Set(TCH.map(t=>String(t.responsable||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  if(TRESP===null)TRESP=TCH.some(t=>t.statut!=='fait'&&estMoi(t.responsable))?'moi':'';
  const okR=t=>!TRESP||(TRESP==='moi'?estMoi(t.responsable)||!String(t.responsable||'').trim():TRESP==='aucun'?!String(t.responsable||'').trim():String(t.responsable||'').trim()===TRESP);
  const L=TCH.filter(t=>okR(t)&&(TF==='toutes'||(TF==='faites'?t.statut==='fait':t.statut!=='fait'))).sort((a,b)=>(a.echeance||'9').localeCompare(b.echeance||'9'));
  const ret=TCH.filter(t=>okR(t)&&t.statut!=='fait'&&t.echeance&&t.echeance<auj).length;
  $('ttache').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div class="row" style="gap:6px;align-items:center">${[['ouvertes','À faire'],['faites','Faites'],['toutes','Toutes']].map(([k,l])=>`<button class="sm${TF===k?' pri':''}" data-tf="${k}">${l}</button>`).join('')}
      <select id="tResp" style="width:auto;min-height:36px;padding-top:5px;padding-bottom:5px" aria-label="Responsable"><option value=""${!TRESP?' selected':''}>Tout le cabinet</option>${moiNom()?`<option value="moi"${TRESP==='moi'?' selected':''}>Mes tâches (${esc(moiNom())} et sans responsable)</option>`:''}${resp.filter(r=>!estMoi(r)).map(r=>`<option value="${esc(r)}"${TRESP===r?' selected':''}>${esc(r)}</option>`).join('')}<option value="aucun"${TRESP==='aucun'?' selected':''}>Sans responsable</option></select>
      ${ret?`<span class="pill r">${ret} en retard</span>`:''}</div><button class="pri" id="tNew">+ Nouvelle tâche</button></div>
    <div id="tNewBox" hidden style="border:1px solid var(--line);border-radius:12px;padding:4px 14px 14px;margin-top:12px">${tForm('g')}<label class="f" style="max-width:320px;margin-top:8px"><b>Client (facultatif)</b><select id="gC"><option value="">— Tâche du cabinet —</option>${CLI.map(c=>`<option value="${c.id}">${esc(c.nom)}</option>`).join('')}</select></label></div>
    <div class="scroll" style="margin-top:10px"><table><thead><tr><th>Tâche</th><th>Échéance</th><th>Responsable</th><th>Priorité</th><th></th></tr></thead><tbody>${L.map(t=>tRow(t,1)).join('')||`<tr><td colspan="5" class="sub">${TRESP==='moi'?'Aucune tâche à votre nom. Choisissez « Tout le cabinet » pour tout voir.':'Aucune tâche.'}</td></tr>`}</tbody></table></div></div>`}
document.addEventListener('change',e=>{if(e.target.id==='tResp'){TRESP=e.target.value;rTache()}});
/* modifier une tâche directement dans la liste (échéance, responsable, priorité) */
document.addEventListener('change',async e=>{const x=e.target.closest?.('[data-tmod]');if(!x)return;const t=TCH.find(y=>y.id===x.dataset.tid);if(!t)return;const k=x.dataset.tmod,v=x.value||null;
  const{error}=await sb.from('cc_taches').update({[k]:v}).eq('id',t.id);if(error){notify('Modification impossible : '+error.message,1);x.value=t[k]||'';return}
  t[k]=v;notify(k==='responsable'?`Tâche assignée à ${v||'personne'}`:k==='echeance'?`Échéance : ${v?dl(v):'aucune'}`:`Priorité : ${v}`);});
/* Ouvrir le courriel d'une tâche : le lien est redemandé à Outlook (le courriel a pu être archivé ou classé depuis) */
document.addEventListener('click',async e=>{const a=e.target.closest('[data-tmail]');if(!a)return;e.preventDefault();const w=window.open('about:blank','_blank');
  try{const r=await fn('cc-courriels',{action:'lien',tache_id:a.dataset.tmail});if(w)w.location=r.lien;else location.href=r.lien}catch(err){w?.close();notify(err.message,1)}});
document.addEventListener('click',e=>{if(e.target.id==='tNew'){const x=$('tNewBox');x.hidden=!x.hidden;if(!x.hidden){$('gR').innerHTML=respOptions($('gR').value);$('gT').focus()}}});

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
/* ---------- configuration du cabinet : guide pas à pas des informations obligatoires ---------- */
const okMail=v=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v||''),okTps=v=>/^\d{9}\s*RT\s*\d{4}$/i.test(v||''),okTvq=v=>/^\d{10}\s*TQ\s*\d{4}$/i.test(v||''),okNe=v=>/^\d{9}$/.test(String(v||'').replace(/\s/g,''));
function confEtapes(){const P=PAR||{},R=REPR||{},C_=CONF||{};
  return[
  {k:'cab',t:'Numéros de taxes et courriel du cabinet',oblig:true,ok:okTps(P.tps)&&okTvq(P.tvq)&&okMail(P.courriel),why:'Imprimés sur toutes vos factures; le courriel reçoit les réponses des clients.',
    f:[['par','tps','Numéro de TPS du cabinet','123456789 RT0001',okTps,'Format : 9 chiffres, RT, 4 chiffres'],['par','tvq','Numéro de TVQ du cabinet','1234567890 TQ0001',okTvq,'Format : 10 chiffres, TQ, 4 chiffres'],['par','courriel','Courriel de facturation','admin@boujradcpa.com',okMail,'']]},
  {k:'pay',t:'Comment vos clients vous paient',oblig:true,ok:okMail(P.interac),why:'Indiqué dans chaque courriel de facture et sur la page de paiement en ligne.',
    f:[['par','interac','Courriel pour les virements Interac','paiement@boujradcpa.com',okMail,'Adresse inscrite au dépôt automatique de votre banque'],['par','interacNote','Précision Interac (facultatif)','Dépôt automatique : aucune question de sécurité',null,'']]},
  {k:'rep',t:'Votre numéro de représentant (ARC)',oblig:true,ok:okNe(R.ne)||!!R.idgroupe||!!R.idrep,why:'Envoyé aux clients pour qu’ils vous autorisent dans leur compte de l’ARC (bouton « Demande de représentant »).',
    f:[['rep','ne','Numéro d’entreprise du cabinet (9 chiffres)','123456789',okNe,''],['rep','rq','No de représentant professionnel Revenu Québec (facultatif)','',null,'']]},
  {k:'dpa',t:'Débits préautorisés Desjardins',oblig:false,ok:!!(P.organisme&&P.nomCourt)||C_.dpa==='non',why:'Seulement si vous prélevez vos clients par débit préautorisé. Les détails viennent de votre caisse (AccèsD Affaires).',lien:['fact','par','Remplir dans Facturation › Paramètres'],non:'Je n’utilise pas le DPA'},
  {k:'mail',t:'Courriel d’essai',oblig:true,ok:!!C_.mailTest,why:'Vérifie que les courriels partent bien de votre adresse, avec la signature du cabinet.',btn:['confMail','M’envoyer un courriel d’essai']},
  {k:'team',t:'Votre équipe',oblig:false,ok:!!C_.equipe,why:'Invitez vos employés et choisissez leur rôle (CPA ou technicien) dans Intranet › Paramètres du cabinet.',lienExt:['intranet.html#parametres','Ouvrir les utilisateurs'],non:'Je travaille seul pour l’instant',fait:'C’est fait'},
  {k:'sauv',t:'Première sauvegarde complète',oblig:true,ok:!!SAUVP,why:'Un fichier ZIP protégé, avec toutes vos données, à garder sur une clé USB. Un rappel vous le redemande chaque mois.',lien:['sauv',null,'Faire la sauvegarde']}]}
function confBan(){const el=$('confBan');if(!el)return;const E=confEtapes().filter(e=>e.oblig),n=E.filter(e=>e.ok).length;
  el.innerHTML=n<E.length&&TAB!=='conf'?`<div class="alert" style="margin:0 0 12px;display:flex;gap:12px;align-items:center;justify-content:space-between;background:#fbf4e4;border-color:var(--gold);color:#5c430c"><span><strong>Configuration du cabinet : ${n} étape${n>1?'s':''} sur ${E.length}.</strong> Quelques informations sont nécessaires pour vos factures, vos courriels et vos clients.</span><button class="sm pri" data-confgo="1">Continuer la configuration</button></div>`:''}
function rConf(){sb.from('cc_parametres').select('valeur').eq('cle','sauvegarde').maybeSingle().then(({data})=>{if(!!data!==!!SAUVP){SAUVP=data?.valeur||null;if(TAB==='conf'){rConf();confBan()}}}).catch(()=>{});const L=confEtapes(),E=L.filter(e=>e.oblig),n=E.filter(e=>e.ok).length;const val=(src,k)=>esc((src==='par'?PAR:REPR)[k]||'');
  {const ts=$('tsauv'),tc=$('tconf');if(ts&&tc.contains(ts)){ts.hidden=true;tc.after(ts)}}
  $('tconf').innerHTML=`<div id="cEtat"></div><div class="card" id="cfgCard"><h2 style="margin-top:0">Configuration du cabinet</h2><p class="sub">Les informations nécessaires au bon fonctionnement : factures, courriels, portail client, sauvegardes. ${n===E.length?'<strong style="color:#1d7a4f">✓ Tout ce qui est obligatoire est fait.</strong>':`${n} sur ${E.length} étapes obligatoires faites.`}</p>
    <div style="height:8px;background:var(--soft);border-radius:8px;overflow:hidden;margin:6px 0 16px"><div style="height:100%;width:${Math.round(n/E.length*100)}%;background:var(--gold)"></div></div>
    ${L.map((e,i)=>`<div data-step="${e.k}" style="border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin:10px 0;${e.ok?'background:#f1faf4':''}">
      <div class="row" style="justify-content:space-between;align-items:center"><strong>${e.ok?'✓':i+1+'.'} ${esc(e.t)}</strong><span class="pill ${e.ok?'ok':e.oblig?'r':''}">${e.ok?'Fait':e.oblig?'Obligatoire':'Facultatif'}</span></div>
      <p class="sub" style="font-size:14px;margin:4px 0 8px">${esc(e.why)}</p>
      ${e.f?`<div class="grid">${e.f.map(([src,k,l,ph,chk,h])=>`<label class="f"><b>${esc(l)}</b><input data-conf="${src}:${k}" value="${val(src,k)}"${chk&&val(src,k)&&!chk((src==='par'?PAR:REPR)[k])?' style="border-color:#c0392b"':''}>${h?`<small class="sub">${esc(h)}</small>`:''}</label>`).join('')}</div><div class="row" style="margin-top:8px"><button class="sm pri" data-confsave="${e.k}">Enregistrer</button><span class="msg" id="confM_${e.k}"></span></div>`:''}
      ${e.lien?`<button class="sm${e.ok?'':' pri'}" data-conflien="${e.lien[0]}|${e.lien[1]||''}">${esc(e.lien[2])}</button> `:''}${e.lienExt?`<a class="btn sm" href="${e.lienExt[0]}" target="_blank" rel="noopener" style="display:inline-block;padding:6px 12px;border:1px solid var(--line);border-radius:8px">${esc(e.lienExt[1])} ↗</a> `:''}${e.btn?`<button class="sm${e.ok?'':' pri'}" id="${e.btn[0]}">${esc(e.btn[1])}</button><span class="msg" id="confM_mail" style="margin-left:8px"></span> `:''}${!e.ok&&e.fait?`<button class="sm" data-confflag="${e.k}:fait">${esc(e.fait)}</button> `:''}${!e.ok&&e.non?`<button class="sm" data-confflag="${e.k}:non">${esc(e.non)}</button>`:''}
    </div>`).join('')}</div>${window.COURRIELS?modelesCarte():''}<div class="card" id="dfCard"><h2 style="margin-top:0">Double authentification</h2><p class="sub">Chargement…</p></div><div class="card" id="ciaCard"><h2 style="margin-top:0">Courriels → tâches (IA)</h2><p class="sub">Chargement…</p></div><div class="card" id="eqCard"><h2 style="margin-top:0">Équipe et rôles</h2><p class="sub">Chargement…</p></div><div class="card" id="jrCard"><h2 style="margin-top:0">Journal d’activité</h2><p class="sub">Chargement…</p></div><div class="card" id="parCard"><h2 style="margin-top:0">Facturation : prix des services, taxes et paiements</h2><div id="fvBody"></div></div><div class="card" id="rdvCard"><h2 style="margin-top:0">Rendez-vous en ligne : disponibilités</h2><p class="sub">Chargement…</p></div><div class="card" id="relCard"><h2 style="margin-top:0">Relances automatiques</h2><div id="relBody"></div><div class="row" style="margin-top:12px"><button class="pri" id="relSave">Enregistrer les relances</button></div></div><div class="card" id="sauvCard"><h2 style="margin-top:0">Sauvegarde</h2><div id="sauvBody"></div></div><div class="card" id="testCard"><h2 style="margin-top:0">Trousse de test des courriels</h2><p class="sub">Chargement…</p></div>`;
  sb.from('cc_parametres').select('valeur').eq('cle','rdv').maybeSingle().then(({data})=>{RDVC={...RDVDEF,...(data?.valeur||{})};const el=$('rdvCard');if(el)el.innerHTML=rdvReglages().replace(/^<div class="card">/,'<div>')}).catch(()=>{});
  {const tf=$('tfact');if(tf)tf.innerHTML=''}FV='par';vPar();
  /* relances : sorties de la facturation vers « Les automatisations » (même enregistrement) */
  {const fb=$('fvBody'),h=[...(fb?.querySelectorAll('h3')||[])].find(x=>/Relances automatiques/.test(x.textContent)),rb=$('relBody');if(h&&rb){const L=[];let n=h;while(n&&!n.querySelector?.('#parSave')&&n.id!=='parSave'){L.push(n);n=n.nextElementSibling}L.slice(1).forEach(x=>rb.appendChild(x));h.remove()}}
  /* sauvegarde : la section existante s'affiche dans ⚙ */
  {const ts=$('tsauv'),sb_=$('sauvBody');if(ts&&sb_){sb_.appendChild(ts);ts.hidden=false;window.rSauv&&window.rSauv()}}
  confReplier();confGroupes();confEtat();testCharger();dfCharger();ciaCharger();eqCharger();jrCharger()}
/* ⚙ : chaque carte se replie (titre cliquable), état mémorisé dans ce navigateur; la configuration reste ouverte tant qu'elle n'est pas complète */
function confReplier(){const T=$('tconf');if(!T)return;[...T.children].filter(x=>x.classList.contains('card')).forEach((c,i)=>{const h=c.querySelector('h2');if(!h)return;
  const k='conf'+(c.id||i),d=document.createElement('details');d.className='card bsec';d.dataset.sec=k;d.open=bOuvert(k,i===0&&!/Tout ce qui est obligatoire est fait/.test(c.textContent));
  d.innerHTML=`<summary><h2 style="margin:0;display:inline;font-size:20px">${esc(h.textContent)}</h2></summary>`;c.classList.remove('card');c.classList.add('bsin');c.style.marginTop='12px';c.replaceWith(d);d.appendChild(c)})}
/* Équipe et rôles (⚙) : administrateur = tout; employé = sans facturation, paiements, sauvegarde ni configuration */
async function eqEnvoyer(m){try{const r=await fn('cc-avis',{action:'invitation',email:m});return !(r&&r.error)}catch(_){return false}}
async function eqCharger(){const el=$('eqCard');if(!el)return;const[{data,error},inv]=await Promise.all([sb.from('tl_membres').select('user_id,email,role').order('email'),sb.from('tl_invitations').select('email,role').order('email').then(r=>r,()=>({data:[]}))]);
  el.innerHTML=`<h2 style="margin-top:0">Équipe et rôles</h2><p class="sub" style="font-size:14px">« Administrateur » voit et fait tout. « Employé » travaille dans les clients, les impôts perso, les demandes, l’échéancier et les tâches, mais ne voit pas la facturation, les paiements, la sauvegarde ni cette configuration. Un employé peut quand même mettre un dossier d’impôts « terminé » : la facture est créée « à approuver » pour un administrateur. </p>
  ${error?`<p class="msg err">${esc(error.message)}</p>`:`<table><thead><tr><th>Membre</th><th>Rôle</th><th title="Taux horaire facturé (⚙ › Facturation › Taux horaires par niveau)">Niveau facturé</th></tr></thead><tbody>${(data||[]).map(m=>`<tr><td>${esc(m.email)}${m.user_id===ME?' <span class="pill">vous</span>':''}</td><td><select data-role="${m.user_id}"${m.user_id===ME?' disabled title="Vous ne pouvez pas changer votre propre rôle"':''} style="width:auto"><option value="admin"${m.role==='admin'?' selected':''}>Administrateur</option><option value="membre"${m.role==='membre'?' selected':''}>Employé</option></select></td><td><select data-niveau="${m.user_id}" style="width:auto"><option value="">—</option>${niveaux().map(n=>`<option value="${n.k}"${(PAR.membresNiveau||{})[m.user_id]===n.k?' selected':''}>${esc(n.nom)}${n.taux?` · ${esc(n.taux)} $`:''}</option>`).join('')}</select></td></tr>`).join('')}${(inv.data||[]).map(i=>`<tr><td>${esc(i.email)} <span class="pill g">invitation en attente</span></td><td>${i.role==='admin'?'Administrateur':'Employé'} <button class="sm" data-eqr="${esc(i.email)}">Renvoyer le courriel</button> <button class="sm" data-eqx="${esc(i.email)}">Annuler</button></td><td></td></tr>`).join('')}</tbody></table>`}
  <div class="row" style="gap:8px;align-items:flex-end;margin-top:14px;flex-wrap:wrap"><label class="f" style="flex:1;min-width:220px;margin:0"><b>Inviter un membre (courriel)</b><input type="email" id="eqMail" autocomplete="off"></label><label class="f" style="margin:0"><b>Rôle</b><select id="eqRole" style="width:auto"><option value="membre">Employé</option><option value="admin">Administrateur</option></select></label><button class="pri" id="eqGo">+ Inviter</button></div>
  <p class="sub" style="font-size:13px;margin:8px 0 0">La personne invitée crée son compte sur ${esc(SITE.replace(/^https?:\/\//,''))} avec ce courriel (« Première connexion : créer mon mot de passe ») et reçoit automatiquement son rôle. Un courriel d’invitation lui est envoyé avec les instructions.</p><p class="msg" id="eqM"></p>`}
document.addEventListener('click',async e=>{const b=e.target.closest('#eqGo,[data-eqx],[data-eqr]');if(!b)return;
  if(b.id==='eqGo'){const m=$('eqMail').value.trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)){$('eqM').textContent='Courriel invalide.';return}const{error}=await sb.from('tl_invitations').upsert({email:m,role:$('eqRole').value});if(error){$('eqM').textContent='Invitation impossible : '+error.message;return}eqCharger();const env=await eqEnvoyer(m);notify(env?`${m} invité : courriel envoyé`:`${m} invité, mais le courriel n’est pas parti : avisez-le vous-même`,!env);return}
  if(b.dataset.eqr){b.disabled=true;const env=await eqEnvoyer(b.dataset.eqr);b.disabled=false;notify(env?'Invitation renvoyée':'Courriel non envoyé',!env);return}
  if(!confirm(`Annuler l’invitation de ${b.dataset.eqx}?`))return;const{error}=await sb.from('tl_invitations').delete().eq('email',b.dataset.eqx);if(error){notify(error.message,1);return}eqCharger()});
document.addEventListener('change',async e=>{const id=e.target.dataset?.role;if(!id)return;const{error}=await sb.from('tl_membres').update({role:e.target.value}).eq('user_id',id);if(error){notify('Rôle non changé : '+error.message,1);eqCharger();return}
  jFrom('cc_journal').insert({qui:who(),table_nom:'tl_membres',action:'update',texte:`a modifié : rôle de ${e.target.closest('tr').querySelector('td').textContent.replace(' vous','')} → ${e.target.value==='admin'?'administrateur':'employé'}`}).then(()=>{},()=>{});notify('Rôle enregistré')});
/* Journal d'activité (⚙, administrateurs) : 300 dernières actions, filtre par texte ou par personne */
let JRQ='';
async function jrCharger(){const el=$('jrCard');if(!el)return;const q0=jFrom('cc_journal').select('*').order('created_at',{ascending:false}),{data,error}=await (q0.limit?q0.limit(300):q0);
  const L=(data||[]).filter(j=>!JRQ||`${j.qui} ${j.texte}`.toLowerCase().includes(JRQ.toLowerCase()));
  el.innerHTML=`<h2 style="margin-top:0">Journal d’activité</h2><p class="sub" style="font-size:14px">Qui a fait quoi et quand dans la Gestion. Personne ne peut le modifier ni l’effacer.</p>
  ${error?`<p class="msg err">${/cc_journal|relation|exist/i.test(error.message)?'Le journal n’est pas encore activé : exécutez supabase/gestion_suivi.sql dans Supabase.':esc(error.message)}</p>`:`<input id="jrQ" value="${esc(JRQ)}" placeholder="Rechercher : nom d’un client, d’une personne, facture…" style="max-width:420px">
  <div class="scroll" style="max-height:520px;overflow:auto;margin-top:8px"><table><thead><tr><th>Quand</th><th>Qui</th><th>Quoi</th></tr></thead><tbody>${L.map(j=>`<tr><td style="white-space:nowrap">${new Date(j.created_at).toLocaleString('fr-CA',{dateStyle:'medium',timeStyle:'short'})}</td><td>${esc(j.qui||'')}</td><td>${j.client_id?`<a href="#" data-cli="${j.client_id}">${esc(j.texte||'')}</a>`:esc(j.texte||'')}</td></tr>`).join('')||'<tr><td colspan="3" class="sub">Rien pour l’instant.</td></tr>'}</tbody></table></div>`}`}
document.addEventListener('input',e=>{if(e.target.id==='jrQ'){JRQ=e.target.value;clearTimeout(window._jrT);window._jrT=setTimeout(async()=>{await jrCharger();const q=$('jrQ');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}},300)}});
async function confSet(k,v){CONF={...CONF,[k]:v};await sb.from('cc_parametres').upsert({cle:'configuration',valeur:CONF,updated_at:instantISO()})}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-confgo],[data-confsave],[data-conflien],[data-confflag],#confMail');if(!b)return;
  if(b.dataset.confgo){TAB='conf';render();window.scrollTo(0,0);return}
  if(b.dataset.conflien){const[t,sub]=b.dataset.conflien.split('|');TAB=t;if(sub)FV=sub;render();window.scrollTo(0,0);return}
  if(b.dataset.confflag){const[k,v]=b.dataset.confflag.split(':');await confSet(k==='team'?'equipe':k,v);rConf();confBan();return}
  if(b.id==='confMail'){const to=PAR.courriel||who();if(!okMail(to)){$('confM_mail').textContent='Inscrivez d’abord le courriel du cabinet (étape 1).';return}b.disabled=true;$('confM_mail').textContent='Envoi…';
    try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:'Courriel d’essai — intranet Boujrad CPA',text:'Bonjour,\n\nCeci est un courriel d’essai envoyé depuis l’intranet. Si vous le recevez avec la signature du cabinet, l’envoi des courriels fonctionne.\n\nBonne journée,'});await confSet('mailTest',instantISO());notify(`Courriel d’essai envoyé à ${to} : vérifiez votre boîte de réception`);rConf();confBan()}
    catch(err){$('confM_mail').textContent='Envoi impossible : '+(err.message||err);b.disabled=false}return}
  if(b.dataset.confsave){const ins=b.closest('[data-step]').querySelectorAll('[data-conf]');const np={...PAR},nr={...REPR};let bad='';
    ins.forEach(i=>{const[src,k]=i.dataset.conf.split(':');const v=i.value.trim();(src==='par'?np:nr)[k]=v});
    const e_=confEtapes().find(x=>x.k===b.dataset.confsave);e_.f.forEach(([src,k,l,ph,chk])=>{const v=(src==='par'?np:nr)[k];if(chk&&v&&!chk(v))bad+=`${l} : format à vérifier. `});
    if(bad){$('confM_'+e_.k).textContent=bad;$('confM_'+e_.k).className='msg err';return}
    const ops=[];if(JSON.stringify(np)!==JSON.stringify(PAR))ops.push(sb.from('cc_parametres').upsert({cle:'facturation',valeur:np,updated_at:instantISO()}));if(JSON.stringify(nr)!==JSON.stringify(REPR))ops.push(sb.from('cc_parametres').upsert({cle:'representant',valeur:{affiche:'ne',...nr},updated_at:instantISO()}));
    const rs=await Promise.all(ops);const er=rs.find(r=>r.error);if(er){$('confM_'+e_.k).textContent=er.error.message;return}PAR=np;REPR={affiche:'ne',...nr};notify('Enregistré');rConf();confBan()}});
/* Procurations : état ARC et Revenu Québec de chaque client actif (tableau de bord). Rappels automatiques : voir relances. */
function procEtat(c){const k=c.checklist||{},mr=PUB.filter(p=>p.client_id===c.id&&p.signature_requise&&/MR-69|procuration/i.test(p.titre+' '+p.type)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0];
  const arc=k.procARC?{ok:1,t:'Confirmée'}:k.arcDemande?{t:`Instructions envoyées, en attente du client${k.arcRel?` · ${k.arcRel} rappel(s)`:''}`,w:1}:{t:'À envoyer au client',r:1};
  const rq=k.procRQ||mr?.signe_le?{ok:1,t:mr?.signe_le?'Signée le '+dl(mr.signe_le):'En vigueur'}:mr?{t:`Envoyée à signer${mr.relances?` · ${mr.relances} rappel(s)`:''}`,w:1}:{t:'À préparer et envoyer',r:1};return{arc,rq}}
/* Trousse : « Remettre dans le suivi » un client dont les procurations étaient marquées « pas nécessaires » */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-procre]');if(!b)return;const c=CLI.find(x=>x.id===b.dataset.procre);if(!c)return;const chk={...(c.checklist||{})};delete chk.procNA;const{error}=await sb.from('cc_clients').update({checklist:chk}).eq('id',c.id);if(error){notify(error.message,1);return}c.checklist=chk;notify('Remis dans le suivi des procurations');fTrousse()});
/* Échéancier : les échéances du mois regroupées par sorte d'obligation */
const ECHG=[['das','Retenues à la source (DAS)'],['tps','TPS/TVQ'],['soldeqc','Paiement du solde d’impôt — Québec'],['soldefed','Paiement du solde d’impôt — fédéral'],['t2','Déclarations T2 et CO-17'],['t1','Déclarations T1 et TP-1'],['rel','Feuillets T4 et relevés RL-1'],['cnesst','Déclaration des salaires CNESST'],['req','Mises à jour annuelles (Registraire)'],['autre','Autres']];
function echCat(o){const p=String(o.cle).split(':')[0];return p==='das'?'das':p==='tps'?'tps':p==='soldeqc'?'soldeqc':p==='soldefed'?'soldefed':p==='t2'?'t2':(p==='t1'||p==='t1ind')?'t1':p==='t4'?'rel':p==='cnesst'?'cnesst':p==='dma'?'req':'autre'}
function rBoard(){const[y,m]=EM.split('-').map(Number),deb=`${EM}-01`,fin=ymd(fMois(y,m)),auj=jourISO();
  const ALL=CLI.flatMap(c=>obligations(c,y-1,y+1)),mois=ALL.filter(o=>o.date>=deb&&o.date<=fin).sort((a,b)=>a.date.localeCompare(b.date)),
    retard=ALL.filter(o=>o.date<deb&&o.date>=ymd(new Date(Date.UTC(y,m-7,1)))&&o.date<auj&&!etatOb(o).ok).sort((a,b)=>a.date.localeCompare(b.date));
  const types=[...new Set(mois.map(o=>o.type))],nom=id=>CLI.find(c=>c.id===id)?.nom||'?';
  /* Alerte DMA : déclarations de mise à jour (Registraire) dues dans les 30 prochains jours et pas faites; pour une DMA jumelée, la CO-17 doit être produite à temps, sinon produire la DMA à part */
  const j30=ymd(new Date(Date.now()+30*864e5)),dmaA=ALL.filter(o=>o.type==='REQ'&&o.date>=auj&&o.date<=j30&&!etatOb(o).ok).map(o=>{const c=CLI.find(x=>x.id===o.client_id),jum=(c?.registre?.mode||'jumelee')==='jumelee',t2=jum&&societe(c)?ALL.find(x=>x.client_id===o.client_id&&x.type==='T2/CO-17'&&x.date===o.date):null;return{o,c,jum,t2,t2ok:t2?!!etatOb(t2).ok:null}}).sort((a,b)=>a.o.date.localeCompare(b.o.date));
  const fins=CLI.filter(c=>c.type!=='particulier'&&(c.statut||'actif')==='actif'&&+String(c.fin_exercice).slice(0,2)===m),
    tch=TCH.filter(t=>t.statut!=='fait'&&t.echeance&&t.echeance<=fin).sort((a,b)=>a.echeance.localeCompare(b.echeance)),
    unread=MSG.filter(x=>x.auteur==='client'&&!x.lu).length,signes=CTR.filter(k=>k.signe_le&&(Date.now()-new Date(k.signe_le))/864e5<15),attente=CTR.filter(k=>k.statut==='envoyé');
  const row=o=>{const e=etatOb(o),late=!e.ok&&o.date<auj;return `<tr style="background:${e.ok?'#e6f5ec':late?'#fdecea':'transparent'}"><td style="white-space:nowrap"><strong>${dl(o.date)}</strong></td><td><a href="#" data-cli="${o.client_id}"><strong>${esc(nom(o.client_id))}</strong></a></td><td><span class="pill">${esc(o.type)}</span> ${esc(o.titre)}<br><small class="sub">${esc(o.info)}</small></td><td>${e.txt?`<small>${esc(e.txt)}</small>`:'—'}</td><td>${ECH.some(x=>x.client_id===o.client_id&&x.cle===o.cle)?`<button class="sm" data-undo="${o.client_id}|${o.cle}">Annuler</button>`:e.ok?'':`<button class="sm pri" data-done="${o.client_id}|${o.cle}">Fait</button>`}</td></tr>`};
  const nm=new Date(Date.UTC(y,m-1,15)).toLocaleDateString('fr-CA',{month:'long',year:'numeric'});
  /* Retards regroupés par client */
  const parCli=[...retard.reduce((M,o)=>M.set(o.client_id,[...(M.get(o.client_id)||[]),o]),new Map())].sort((a,b)=>b[1].length-a[1].length||nom(a[0]).localeCompare(nom(b[0])));
  const nProc=CLI.filter(c=>(c.statut||'actif')==='actif'&&!c.checklist?.procNA).map(procEtat).filter(x=>!x.arc.ok||!x.rq.ok).length,nQ=SVC.filter(x=>x.statut==='reçue').length,nImp=FAC.filter(f=>['rejetée','à payer'].includes(f.statut)).length,nSansDpa=CLI.filter(c=>(c.statut||'actif')==='actif'&&c.type!=='particulier'&&!acActif(c.id)).length,
    sansFinTps=CLI.filter(c=>(c.statut||'actif')==='actif'&&c.type!=='particulier'&&c.tps_tvq&&c.frequence!=='mensuelle'&&!/^\d\d-\d\d$/.test(String(c.tps_fin_exercice||'').trim())).sort((a,b)=>String(a.nom).localeCompare(String(b.nom),'fr'));
  const sec=(k,titre,n,corps,o={})=>`<details class="card bsec" data-sec="${k}"${bOuvert(k,o.def)?' open':''}${o.style?` style="${o.style}"`:''}><summary><h2 style="margin:0;display:inline;font-size:20px${o.color?';color:'+o.color:''}">${titre}</h2> <span class="pill${o.pill?' '+o.pill:''}" style="margin-left:6px">${n}</span></summary><div style="margin-top:12px">${corps}</div></details>`;
  $('tboard').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><div class="row" style="align-items:center;gap:8px"><button class="sm" data-em="-1">←</button><h2 style="margin:0;text-transform:capitalize">${nm}</h2><button class="sm" data-em="1">→</button>${EM!==auj.slice(0,7)?'<button class="sm" data-em="0">Mois courant</button>':''}</div><div class="row" style="gap:6px"><button class="sm" id="bMail">Envoyer le sommaire du mois par courriel</button><button class="sm" id="bPrint">Imprimer</button></div></div><div class="msg" id="bM"></div>
    <div class="kpis">${[['mois','Échéances du mois',mois.length],['mois','Faites',mois.filter(o=>etatOb(o).ok).length],['retard','En retard (mois précédents)',retard.length],['@tache','Tâches dues',tch.length]].map(([k,l,v])=>`<button type="button" class="kpi" data-bgo="${k}" style="text-align:left;cursor:pointer;border:0;font:inherit"><b>${v}</b><span>${l}</span></button>`).join('')}</div>
    <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">${[[nQ,'Questionnaires reçus','@dt','ok'],[unread,'Messages non lus','@cli','r'],[attente.length,'Contrats à signer','@cli',''],[nImp,'Factures impayées','@fact','r'],[nSansDpa,'Entreprises sans DPA','@fact','']].filter(x=>x[0]).map(([n,l,k,c])=>`<button class="sm" data-bgo="${k}">${l} <span class="pill ${c}" style="margin-left:4px">${n}</span></button>`).join('')}</div></div>
    ${PCM.length?`<div class="card" style="border:2px solid var(--gold,#c99d45)"><h2 style="margin-top:0">Messages du portail — clients sans dossier (${PCM.length})</h2><p class="sub" style="font-size:14px;margin:0 0 6px">Écrits par des personnes qui ont un compte au portail mais aucune fiche reliée. « Créer la fiche » crée un dossier de particulier et le relie à son compte.</p>${PCM.map(m=>`<div style="padding:8px 0;border-top:1px solid var(--line)"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div><strong>${esc(m.nom||m.courriel||'')}</strong> <small class="sub">${esc(m.courriel||'')} · ${dl(m.created_at)}</small></div><div class="row" style="gap:6px">${CLI.some(c=>(c.courriel||'').toLowerCase()===(m.courriel||'').toLowerCase())?'':`<button class="sm pri" data-pcmcli="${m.id}">Créer la fiche</button>`}<button class="sm" data-pcmok="${m.id}">Marquer traité</button></div></div>${m.texte?`<div style="white-space:pre-wrap;margin-top:4px">${esc(m.texte)}</div>`:''}${(m.fichiers||[]).map(f=>`<a href="#" data-file="${esc(f.path)}" style="margin-right:10px">📎 ${esc(f.nom)}</a>`).join('')}</div>`).join('')}</div>`:''}
    ${sansFinTps.length?`<details class="card" style="border:2px solid #c99d45"><summary style="cursor:pointer"><h2 style="margin:0;display:inline;font-size:20px">⚠ Fin d’exercice TPS/TVQ à inscrire</h2> <span class="pill r" style="margin-left:6px">${sansFinTps.length}</span></summary><p class="sub" style="font-size:14px;margin:8px 0">Ces clients sont inscrits à la TPS/TVQ (trimestriel ou annuel), mais leur fiche n’a pas de fin d’exercice TPS/TVQ. Le système ne la déduit plus de celle de l’impôt : <strong>aucune période n’est suivie ni demandée</strong> tant qu’elle n’est pas inscrite (voir l’avis d’inscription ou Mon dossier).</p><div class="row" style="gap:6px;flex-wrap:wrap">${sansFinTps.map(c=>`<a href="#" class="pill" data-cli="${c.id}" style="text-decoration:none">${esc(c.nom)} · ${esc(c.frequence||'?')}${c.fin_exercice?` · impôt ${esc(c.fin_exercice)}`:''}</a>`).join('')}</div></details>`:''}
    ${dmaA.length?`<div class="card" style="border:2px solid #c99d45"><h2 style="margin-top:0">⚠ Mises à jour annuelles (Registraire) dans les 30 prochains jours (${dmaA.length})</h2><p class="sub" style="font-size:14px;margin:4px 0 8px">Deux mises à jour annuelles non produites de suite peuvent mener à la radiation d’office de l’entreprise. Quand elle est jumelée à la CO-17 et que la T2/CO-17 ne sera pas prête à temps, produisez la DMA à part dans Mon bureau.</p><div class="scroll"><table><tbody>${dmaA.map(x=>`<tr><td style="white-space:nowrap"><strong>${dl(x.o.date)}</strong></td><td><a href="#" data-cli="${x.o.client_id}"><strong>${esc(x.c?.nom||'?')}</strong></a></td><td>${x.jum?(x.t2?(x.t2ok?'<span class="pill ok">T2/CO-17 produite : DMA faite avec</span>':'<span class="pill r">T2/CO-17 pas encore produite</span>'):'<span class="pill">jumelée à la déclaration de revenus</span>'):'<span class="pill g">DMA à produire à part</span>'}</td></tr>`).join('')}</tbody></table></div></div>`:''}
    ${retard.length?sec('retard','En retard',retard.length,`<p class="sub" style="font-size:13px;margin:0 0 8px">Regroupés par client : ouvrez un client pour voir ses retards et les marquer faits.</p>${parCli.map(([id,L])=>`<details class="bcli" style="border-top:1px solid var(--line);padding:8px 0"><summary style="cursor:pointer"><strong>${esc(nom(id))}</strong> <span class="pill r" style="margin-left:4px">${L.length}</span> <small class="sub">${esc([...new Set(L.map(o=>o.type))].join(', '))} · plus ancien : ${dl(L[0].date)}</small></summary><div class="row" style="gap:6px;margin:8px 0"><a href="#" data-cli="${id}" class="sm">Fiche client</a>${L.length>1?`<button class="sm pri" data-alldone="${esc(L.map(o=>o.client_id+'|'+o.cle).join(';'))}">Tout marquer fait (${L.length})</button>`:''}</div><div class="scroll"><table><tbody>${L.map(row).join('')}</tbody></table></div></details>`).join('')}`,{color:'var(--red)',pill:'r'}):''}
    ${sec('mois',`Échéances de ${nm}`,mois.length,`${mois.length?ECHG.map(([k,l])=>{const L=mois.filter(o=>echCat(o)===k);if(!L.length)return'';const f=L.filter(o=>etatOb(o).ok).length,r=L.filter(o=>!etatOb(o).ok&&o.date<auj).length,dts=[...new Set(L.map(o=>o.date))];return `<details class="bgrp" data-sec="g:${k}"${bOuvert('g:'+k,false)?' open':''} style="border-top:1px solid var(--line);padding:10px 0"><summary style="cursor:pointer"><strong>${esc(l)}</strong> <span class="pill${f===L.length?' ok':r?' r':''}" style="margin-left:4px">${f} / ${L.length} faites</span> <small class="sub">${dts.length===1?'le '+dl(dts[0]):dts.length+' dates, du '+dl(dts[0])+' au '+dl(dts[dts.length-1])}${r?` · ${r} en retard`:''}</small></summary><div class="scroll" style="margin-top:8px"><table><thead><tr><th>Date</th><th>Client</th><th>Obligation</th><th>Suivi</th><th></th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>${L.length-f>1?`<div class="row" style="margin-top:6px"><button class="sm" data-alldone="${esc(L.filter(o=>!etatOb(o).ok).map(o=>o.client_id+'|'+o.cle).join(';'))}">Tout marquer fait (${L.length-f})</button></div>`:''}</details>`}).join(''):'<p class="sub">Aucune échéance ce mois-ci.</p>'}
    <p class="sub" style="font-size:13px">Calculé à partir des fiches clients : fréquence TPS/TVQ, fin d’exercice, SPCC avec DPE, employeur et type de client. Solde d’impôt : 2 mois au Québec; 3 mois au fédéral pour une SPCC qui a droit à la DPE, sinon 2 mois. T2 et CO-17 : 6 mois. Pour ne plus suivre le solde d’impôt d’un client, décochez l’option dans sa fiche.</p>`,{def:true})}
    ${fins.length?sec('fins','Fins d’exercice ce mois-ci',fins.length,`${fins.map(c=>`<div class="row" style="justify-content:space-between;align-items:center;border-top:1px solid var(--line);padding:6px 0"><div><a href="#" data-cli="${c.id}"><strong>${esc(c.nom)}</strong></a> <small class="sub">· fin d’exercice ${esc(c.fin_exercice)}</small></div><button class="sm" data-finex="${c.id}">Demander les documents de fin d’année</button></div>`).join('')}`,{}):''}`}
/* Sections de l'échéancier : ouvertes ou fermées (mémorisé dans ce navigateur) */
let BOPEN=(()=>{try{return JSON.parse(localStorage.getItem('bOpen')||'{}')}catch(_){return{}}})();
const bOuvert=(k,def)=>k in BOPEN?BOPEN[k]:!!def;
document.addEventListener('toggle',e=>{const d=e.target;if(!d.classList?.contains('bsec')&&!d.classList?.contains('bgrp'))return;BOPEN[d.dataset.sec]=d.open;try{localStorage.setItem('bOpen',JSON.stringify(BOPEN))}catch(_){}},true);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-bgo],[data-finex],[data-alldone]');if(!b)return;e.preventDefault();
  if(b.dataset.finex){DTM='finexercice';DTC=b.dataset.finex;DTE=false;DTV=null;TAB='dt';render();window.scrollTo(0,0);return}
  if(b.dataset.alldone){const L=b.dataset.alldone.split(';').map(x=>{const[client_id,...r]=x.split('|');return{client_id,cle:r.join('|'),par:who()}});if(!confirm(`Marquer ${L.length} obligation(s) comme faites?`))return;
    const{error}=await sb.from('cc_echeances').insert(L);if(error){notify(error.message,1);return}notify(`${L.length} obligation(s) marquée(s) faite(s)`);await load();return}
  const k=b.dataset.bgo;if(k.startsWith('@')){TAB=k.slice(1);render();window.scrollTo(0,0);return}
  const d=document.querySelector(`.bsec[data-sec="${k}"]`);if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})}});

/* ---------- impôts personnels (portail) ---------- */
const LAB={prenom:'Prénom',nom:'Nom',ddn:'Date de naissance',nas:'NAS',tel:'Téléphone',courriel:'Courriel',langue:'Langue',adresse:'Adresse',app:'App.',ville:'Ville',prov:'Province',cp:'Code postal',adresse31:'Adresse au 31 décembre',arrivee:'Arrivée au Canada/Québec',citoyen:'Citoyen canadien',elections:'Élections Canada',
  etat:'État civil',date_etat:'Date du changement',c_prenom:'Conjoint : prénom',c_nom:'Conjoint : nom',c_ddn:'Conjoint : naissance',c_nas:'Conjoint : NAS',cj_nas:'Conjoint : nouveau NAS',nas_chg:'NAS changé',cj_nas_chg:'NAS du conjoint changé',cj_meme:'Conjoint aussi (comme l’an dernier)',c_revenu:'Conjoint : revenu net',c_client:'Déclaration du conjoint par le cabinet',
  logement:'Logement au 31 décembre',rl31:'No de logement (RL-31)',seul:'Vit seul(e)',assur:'Assurance médicaments',mois_ramq:'Mois RAMQ',situ_detail:'Précisions',banque:'Dépôt direct',representant:'Autorise la représentation',cj_tel:'Conjoint : téléphone',cj_courriel:'Conjoint : courriel',cj_langue:'Conjoint : langue',cj_adresse:'Conjoint : adresse',cj_arrivee:'Conjoint : arrivée au Canada/Québec',cj_citoyen:'Conjoint : citoyen canadien',cj_elections:'Conjoint : Élections Canada',cj_assur:'Conjoint : assurance médicaments',cj_mois_ramq:'Conjoint : mois RAMQ',cj_situ_detail:'Conjoint : précisions',cj_banque:'Conjoint : dépôt direct',cj_representant:'Conjoint : autorise la représentation',commentaires:'Commentaires'};
const CHGL={c_adresse:'adresse',c_etat:'état civil',c_conjoint:'conjoint',c_enfants:'enfants',c_logement:'logement',c_banque:'compte bancaire',c_aucun:'aucun changement'};
/* Onglets d'Impôts perso : chaque dossier est à un seul endroit. Les terminés restent visibles tant que la facture n'est pas payée. */
let PCF='recue';
/* Après « terminée » : deux conditions avant de transmettre (paiement reçu, autorisations T183/TP-1000 signées) au lieu de quatre dossiers */
const pcPaye=s=>pcFac(s)?.statut==='payée',pcSigne=s=>!!s.signe_le,pcRecu=s=>s.recu_le||s.updated_at;
const PCTAB=[['recue','À traiter',s=>['reçue','en traitement'].includes(s.statut)],['paie','Terminés — en attente',s=>s.statut==='terminée'&&!s.transmis_le&&!(pcPaye(s)&&pcSigne(s))],['pret','Prêts à transmettre',s=>s.statut==='terminée'&&!s.transmis_le&&pcPaye(s)&&pcSigne(s)],['ferme','Transmis',s=>!!s.transmis_le],['brouillon','Pas encore envoyés par le client',s=>s.statut==='brouillon'],['tous','Tous',()=>true]];
const pcAge=s=>{const r=pcRecu(s);if(!r)return'';const j=Math.floor((Date.now()-new Date(r))/864e5);return `<br><small style="font-weight:600;color:${j>30?'#b42318':j>14?'#b54708':'#5b6475'}">${j===0?'aujourd’hui':j===1?'depuis 1 jour':`depuis ${j} jours`}</small>`};
function rPc(){const ys=[...new Set(PCS.map(s=>s.annee))].sort((a,b)=>b-a);if(PCY===null)PCY=String(ys[0]||'');const B=PCS.filter(s=>!PCY||String(s.annee)===PCY),T=PCTAB.find(t=>t[0]===PCF)||PCTAB[0];
  const L=B.filter(T[2]).sort((a,b)=>PCF==='recue'?String(pcRecu(a)).localeCompare(String(pcRecu(b))):String(b.updated_at).localeCompare(String(a.updated_at)));
  /* Autres années avec des dossiers à traiter ou prêts : visibles sans changer d'année */
  const aut=PCY?ys.filter(y=>String(y)!==PCY).map(y=>({y,n:PCS.filter(s=>s.annee===y&&(PCTAB[0][2](s)||PCTAB[2][2](s))).length})).filter(x=>x.n):[];
  $('tpc').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><label class="f" style="width:200px"><b>Année</b><select id="pcY"><option value="">Toutes</option>${ys.map(y=>`<option${String(y)===PCY?' selected':''}>${y}</option>`).join('')}</select></label>
    </div>${aut.length?`<p class="info" style="margin:10px 0 0">⚠ Aussi à traiter ou prêts à transmettre : ${aut.map(x=>`<button class="sm" data-pcy="${x.y}">${x.y} (${x.n})</button>`).join(' ')}</p>`:''}
    <div class="row" style="gap:6px;margin:10px 0 4px;flex-wrap:wrap">${PCTAB.map(([k,l,fx])=>{const n=B.filter(fx).length;return `<button class="sm${PCF===k?' pri':''}" data-pcf="${k}">${l}${n&&k!=='tous'?` (${n})`:''}</button>`}).join('')}</div>
    <p class="sub" style="font-size:14px;margin:4px 0">${{recue:'Premier arrivé, premier servi : le plus ancien en haut, avec le nombre de jours depuis la réception. « Commencé » : quelqu’un s’en occupe.',paie:'Déclaration terminée. On ne transmet pas tant que les deux conditions ne sont pas remplies : 💳 facture payée (automatique) et ✍ autorisations T183/TP-1000 signées (à cocher).',pret:'Payé et signé : la déclaration peut être transmise. Cliquez « Transmise » une fois envoyée à l’ARC et à Revenu Québec.',ferme:'Déclarations transmises.',brouillon:'Le client a commencé à remplir le formulaire du portail mais n’a pas encore cliqué « Envoyer ». Rien à faire de notre côté, sauf une relance au besoin.',tous:'Tous les dossiers de l’année.'}[T[0]]}</p>
    <div class="scroll"><table><thead><tr><th>${PCF==='recue'?'#':''}</th><th>Client</th><th>Année</th><th>Type</th><th>Statut</th><th>Reçu le</th><th>Documents</th><th></th></tr></thead><tbody>
    ${L.map((s,i)=>{const f=s.formulaire||{};return `<tr><td class="sub">${PCF==='recue'?i+1:''}</td><td><strong>${esc((f.prenom||'')+' '+(f.nom||''))}</strong>${f.c_client==='Oui'?`<br><span class="pill g">+ conjoint : ${esc(f.c_prenom||'')}</span>`:''}<br><small class="sub">${esc(f.courriel||'')}</small>${pcFiche(s)?`<br><a href="#" data-cli="${pcFiche(s).id}" style="font-size:13px">Fiche client</a>`:''}</td><td>${s.annee}</td><td>${s.type==='nouveau'?'Nouveau':'Existant'}</td><td><span class="pill ${s.statut==='reçue'?'g':s.statut==='terminée'?'ok':''}">${s.statut==='en traitement'?'commencé':esc(s.statut)}</span>${s.statut==='terminée'?`<br><span class="pill ${pcPaye(s)?'ok':'r'}">💳 ${pcPaye(s)?'payé':'à payer'}</span> <span class="pill ${pcSigne(s)?'ok':'r'}">✍ ${pcSigne(s)?'signé':'à signer'}</span>${s.transmis_le?` <span class="pill ok">transmise le ${dl(s.transmis_le)}</span>`:''}`:pcFac(s)?'<br>'+pcPayPill(s):''}</td><td>${s.statut==='brouillon'?'—':dl(pcRecu(s))+(['reçue','en traitement'].includes(s.statut)?pcAge(s):'')}</td><td>${(s.fichiers||[]).length}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap">${s.statut==='terminée'&&!s.transmis_le&&ADMIN&&pcFac(s)&&!pcPaye(s)&&pcFac(s).statut!=='annulée'?`<button class="sm" data-pcpay="${s.id}" title="Payé comptant, par chèque ou autrement : marque la facture payée">💳 Payée</button>`:''}${s.statut==='terminée'&&!s.transmis_le?`<button class="sm" data-pcsig="${s.id}" title="Autorisations T183 et TP-1000 signées par le client (TaxFolder)">${pcSigne(s)?'✍ Annuler signé':'✍ Signé'}</button>`:''}${s.statut==='terminée'&&!s.transmis_le&&pcPaye(s)&&pcSigne(s)?`<button class="sm pri" data-pctr="${s.id}">Transmise</button>`:''}<button class="sm" data-pc="${s.id}">Ouvrir</button></div></td></tr>`}).join('')||'<tr><td colspan="8" class="sub">Aucun dossier ici.</td></tr>'}</tbody></table></div></div><div id="pcD"></div>`}
/* « Tout télécharger » met les documents dans un .zip (le statut se change à la main dans la fenêtre du dossier) */
const PCST=['brouillon','reçue','en traitement','terminée'];
const ZIP_URL='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
const chargerZip=()=>window.JSZip?Promise.resolve(window.JSZip):new Promise((ok,ko)=>{const t=document.createElement('script');t.src=ZIP_URL;t.onload=()=>ok(window.JSZip);t.onerror=()=>ko(new Error('outil .zip introuvable (connexion Internet?)'));document.head.appendChild(t)});
const nomFic=x=>String(x||'').replace(/[\\/:*?"<>|]+/g,'_').trim()||'document';
async function pcZip(id,btn){const s=PCS.find(x=>x.id===id);const F=s?.fichiers||[];if(!F.length)return;const lbl=btn.textContent;btn.disabled=true;
  try{const Z=new(await chargerZip())(),vus=new Set();let n=0;
    for(const x of F){btn.textContent=`${++n}/${F.length}…`;const{data,error}=await sb.storage.from('documents').download(x.path);if(error||!data)throw new Error((x.nom||x.path)+' : '+(error?.message||'introuvable'));
      let nm=nomFic(x.nom||x.path.split('/').pop());if(vus.has(nm.toLowerCase())){const i=nm.lastIndexOf('.'),b0=i>0?nm.slice(0,i):nm,ext=i>0?nm.slice(i):'';let k=2;while(vus.has(`${b0} (${k})${ext}`.toLowerCase()))k++;nm=`${b0} (${k})${ext}`}vus.add(nm.toLowerCase());Z.file(nm,data)}
    const blob=await Z.generateAsync({type:'blob'}),f=s.formulaire||{},a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nomFic(`${[f.nom,f.prenom].filter(Boolean).join(' ')||'Client'} - impôts ${s.annee}.zip`);document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
    notify(`${F.length} document(s) téléchargé(s)`)}
  catch(err){notify('Téléchargement impossible : '+err.message,1)}finally{if(btn.isConnected){btn.disabled=false;btn.textContent=lbl}}}
/* Dossier d'impôts « terminée » : confirmation, puis facture « à approuver » reliée au dossier (lignes devinées du formulaire, prix du catalogue).
   À l'approbation (Facturation), le client reçoit UN courriel : déclaration prête + facture + paiement exigé avant la transmission + mode d'emploi TaxFolder. */
const pcFac=s=>FAC.find(f=>f.soumission_id===s.id&&f.statut!=='annulée');
const pcPayPill=s=>{const f=pcFac(s);if(!f)return s.statut==='terminée'?'<span class="pill">sans facture</span>':'';
  return f.statut==='payée'?`<span class="pill ok">✓ Payée · prêt à transmettre</span>`:f.statut==='à approuver'?`<span class="pill g">Facture à approuver</span>`:`<span class="pill r">Non payée · ne pas transmettre</span>`};
function pcLignes(s){const f=s.formulaire||{},cat=catalogue(),an=s.annee,situ=new Set([...(f.situ||[]),...(f.c_client==='Oui'?f.cj_situ||[]:[])]),L=[];
  const pr=re=>cat.find(x=>re.test(x.d));const add=(x,txt)=>L.push({description:x?`${x.d} — ${an}`:txt,montant:x?.m?String(x.m):''});
  add(f.c_client==='Oui'?pr(/couple/i):pr(/particulier/i),`Déclaration de revenus ${an}`);
  if([...situ].some(k=>/autonome|entreprise/i.test(k)))add(pr(/autonome/i),`Revenus de travail autonome — ${an}`);
  if([...situ].some(k=>/locati|loyer/i.test(k)))add(pr(/location/i),`Revenus de location — ${an}`);
  return L}
const cleP=x=>cleNom({nom:x}).split(' ').filter(Boolean).sort().join(' ');
async function pcClient(s){const f=s.formulaire||{},mail=String(f.courriel||'').trim().toLowerCase(),nomP=[f.prenom,f.nom].filter(Boolean).join(' ').trim();
  const part=c=>c.type!=='entreprise';
  const a=ACC.find(x=>x.user_id===s.user_id&&CLI.some(c=>c.id===x.client_id&&part(c)));if(a)return CLI.find(c=>c.id===a.client_id);
  let c=mail&&CLI.find(c=>part(c)&&(String(c.courriel||'').trim().toLowerCase()===mail||(c.contacts||[]).some(p=>String(p.courriel||'').trim().toLowerCase()===mail)));
  if(!c&&nomP)c=CLI.find(c=>part(c)&&(cleP(c.nom)===cleP(nomP)||cleP(c.contact||'')===cleP(nomP)));
  if(!c){const adr=[f.app?`${f.app}-${f.adresse||''}`:f.adresse].filter(Boolean)[0]||null;
    const{data,error}=await sb.from('cc_clients').insert({nom:nomP||mail||'Client du portail',contact:nomP||null,courriel:f.courriel||null,telephone:f.tel||null,adresse:adr,ville:f.ville||null,province:f.prov||'QC',code_postal:f.cp||null,
      contacts:f.c_prenom||f.c_nom?[{nom:[f.c_prenom,f.c_nom].filter(Boolean).join(' '),role:'Conjoint(e)',courriel:f.cj_courriel||'',telephone:f.cj_tel||''}]:[],
      type:'particulier',statut:'actif',actif:false,tps_tvq:false,ouverture:jourISO(),notes:`Fiche créée automatiquement à la réception de la déclaration ${s.annee} déposée dans le portail.`}).select().single();
    if(error)throw error;CLI.push(data);c=data;c._nouveau=true}
  if(!ACC.some(x=>x.user_id===s.user_id&&x.client_id===c.id)){const r=await sb.from('cc_acces').insert({client_id:c.id,courriel:f.courriel||null,user_id:s.user_id,joint_le:instantISO()}).select().single();if(!r.error&&r.data)ACC.push(r.data)}
  return c}
/* Dès qu'un particulier envoie sa déclaration dans le portail : sa fiche client est trouvée (compte, courriel ou nom) et reliée, sinon créée. Fait à l'ouverture de la Gestion. */
let PCLIE=false;
async function pcLierFiches(){if(PCLIE)return;PCLIE=true;let crees=0,lies=0;
  try{for(const s of PCS.filter(s=>s.statut!=='brouillon'&&!ACC.some(x=>x.user_id===s.user_id&&CLI.some(c=>c.id===x.client_id&&c.type!=='entreprise')))){
      try{const c=await pcClient(s);c._nouveau?crees++:lies++;delete c._nouveau}catch(err){console.warn('fiche portail',err)}}
    if(crees||lies){notify([crees?`${crees} fiche(s) client créée(s)`:'',lies?`${lies} dossier(s) relié(s) à une fiche existante`:''].filter(Boolean).join(' · ')+' (impôts perso)');await load()}}
  finally{PCLIE=false}}
const pcFiche=s=>{const a=ACC.find(x=>x.user_id===s.user_id&&CLI.some(c=>c.id===x.client_id&&c.type!=='entreprise'));return a?CLI.find(c=>c.id===a.client_id):null};
const lnRow=(l={})=>`<div class="row pfl" style="gap:8px;margin-top:6px"><input data-l="d" value="${esc(l.description||'')}" placeholder="Description" style="flex:1"><input data-l="m" value="${esc(String(l.montant||'').replace('.',','))}" placeholder="Prix avant taxes" inputmode="decimal" style="width:150px"><button class="sm" data-ldel title="Retirer">✕</button></div>`;
const lnLire=box=>[...box.querySelectorAll('.pfl')].map(r=>({description:r.querySelector('[data-l=d]').value.trim(),montant:F().r2(parseFloat(r.querySelector('[data-l=m]').value.replace(/\s/g,'').replace(',','.'))||0)})).filter(l=>l.description);
document.addEventListener('click',e=>{const b=e.target.closest('[data-ldel],[data-ladd]');if(!b)return;if(b.dataset.ladd!=null){b.closest('dialog').querySelector('.pflBox').insertAdjacentHTML('beforeend',lnRow())}else b.closest('.pfl').remove()});
function dlgPcFin(s,note){const f=s.formulaire||{},qui=[f.prenom,f.nom].filter(Boolean).join(' ')+(f.c_client==='Oui'?` et ${f.c_prenom||''}`:''),deja=pcFac(s);
  let d=$('pfDlg');if(!d){d=document.createElement('dialog');d.id='pfDlg';d.style.cssText='max-width:720px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Êtes-vous sûr d’avoir terminé ce dossier?</h2><p style="margin:0 0 12px">Déclaration ${s.annee} de <strong>${esc(qui)}</strong>.</p>
    ${deja?`<p class="sub">Une facture existe déjà pour ce dossier (${esc(deja.numero||'')}, ${esc(deja.statut)}) : aucune nouvelle facture ne sera créée.</p>`:`<h3 style="margin:8px 0 2px">Facture à préparer</h3><p class="sub" style="font-size:14px;margin:0">Elle sera « à approuver » dans Facturation : rien n’est envoyé au client avant l’approbation. Prix avant taxes, modifiables.</p>
    <div class="pflBox">${pcLignes(s).map(lnRow).join('')}</div><button class="sm" data-ladd style="margin-top:6px">+ Ligne</button>
    <p class="sub" style="font-size:14px;margin:12px 0 0">À l’approbation, le client recevra un seul courriel : sa déclaration est prête, la facture, le <strong>paiement exigé avant la transmission</strong> et comment signer et retrouver ses copies dans TaxFolder.</p>`}
    <div class="row" style="margin-top:16px;gap:8px"><button class="pri" id="pfOk">Oui, le dossier est terminé</button><button id="pfX">Annuler</button><span class="msg" id="pfM"></span></div>`;
  $('pfX').onclick=()=>d.close();
  $('pfOk').onclick=async()=>{const b=$('pfOk');b.disabled=true;$('pfM').textContent='Enregistrement…';
    try{if(!deja){const lignes=lnLire(d);if(!lignes.length)throw new Error('ajoutez au moins une ligne à la facture');
        const c=await pcClient(s),tax=F().taxes(lignes.reduce((t,l)=>t+l.montant,0),true),auj=jourISO();
        const{error}=await sb.from('cc_factures').insert({client_id:c.id,lignes,...tax,mode:'autre',statut:'à approuver',echeance:auj,date:auj,emetteur:emetteur(),soumission_id:s.id,envoi:{type:'impots',annee:s.annee,prenom:f.prenom||'',couple:f.c_client==='Oui'}});
        if(error)throw new Error(/check|statut|soumission_id|envoi|column/i.test(error.message)?'la base de données n’est pas à jour : exécutez supabase/impots_facture.sql dans Supabase':error.message)}
      const{error}=await sb.from('pc_soumissions').update({statut:'terminée',note_cabinet:note,updated_at:instantISO()}).eq('id',s.id);if(error)throw error;
      d.close();notify(deja?'Dossier terminé':'Dossier terminé · facture à approuver dans Facturation');await load();TAB='pc';render();pcOpen(s.id)}
    catch(err){$('pfM').textContent='Impossible : '+(err.message||err);b.disabled=false}};
  d.showModal()}
/* Approuver une facture préparée : prix modifiables, puis la fenêtre « Vérifier et envoyer » avec le courriel de fin de dossier */
function msgImpotsEn(f,c,pay){const e=f.envoi||{},sing=!e.couple,nb=sing?'your income tax return':'your income tax returns',m=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(+f.total||0);
  return `Hello${e.prenom?' '+e.prenom:''},

Good news: ${nb} for ${e.annee||''} ${sing?'is':'are'} complete.

Before we file ${sing?'it':'them'} with the governments, we need two things from you.

1. Payment of the attached invoice (${f.numero}, ${m} taxes included). ${sing?'Your return is':'Your returns are'} filed only once payment is received.
${[pay.lien&&pay.carte?`• Credit card: pay securely online at ${pay.lien}`:'',pay.interac?`• Interac e-Transfer: send the amount to ${pay.interac}, indicating invoice number ${f.numero} in the message${pay.interacNote?' ('+pay.interacNote+')':''}`:''].filter(Boolean).join('\n')||'• Contact us for the payment method'}

2. Your electronic signature of the filing authorizations (federal and Quebec), in TaxFolder.

TaxFolder is our secure platform. You will receive an email from TaxFolder. To get in:
• Open that email and click the link it contains.
• The first time, create your password. After that, sign in with your email address and that password.
• Sign the documents indicated.
• Download your copies of the return and keep them in a safe place.

Can’t find the TaxFolder email? Check your junk mail. Can’t sign in? Simply reply to this email and we will help you.

Thank you for your trust!

Boujrad CPA Inc.`}
function msgImpots(f,c,pay){if(c?.langue==='en')return msgImpotsEn(f,c,pay);const e=f.envoi||{},nb=e.couple?'vos déclarations de revenus':'votre déclaration de revenus',sing=!e.couple;
  return `Bonjour${e.prenom?' '+e.prenom:''},

Bonne nouvelle : ${nb} ${e.annee||''} ${sing?'est terminée':'sont terminées'}.

Avant de ${sing?'la':'les'} transmettre aux gouvernements, nous avons besoin de deux choses de votre part.

1. Le paiement de la facture ci-jointe (${f.numero}, ${F().money(f.total).replace(/ | /g,' ')} taxes incluses). ${sing?'Votre déclaration est transmise':'Vos déclarations sont transmises'} seulement après la réception du paiement.
${[pay.lien&&pay.carte?`• Carte de crédit : payez en ligne en toute sécurité au ${pay.lien}`:'',pay.interac?`• Virement Interac : envoyez le montant à ${pay.interac} en indiquant le numéro de facture ${f.numero} dans le message${pay.interacNote?' ('+pay.interacNote+')':''}`:''].filter(Boolean).join('\n')||'• Communiquez avec nous pour le mode de paiement'}

2. Votre signature électronique des autorisations de transmission (fédéral et Québec), dans TaxFolder.

TaxFolder est notre plateforme sécurisée. Vous allez recevoir un courriel de TaxFolder. Pour y entrer :
• Ouvrez ce courriel et cliquez sur le lien qu’il contient.
• La première fois, créez votre mot de passe. Les fois suivantes, connectez-vous avec votre adresse courriel et ce mot de passe.
• Signez les documents indiqués.
• Téléchargez vos copies de déclaration et gardez-les en lieu sûr.

Vous ne trouvez pas le courriel de TaxFolder? Vérifiez vos courriels indésirables. Vous n’arrivez pas à vous connecter? Répondez simplement à ce courriel : nous vous aiderons.

Merci de votre confiance!

Boujrad CPA Inc.`}
function dlgApprouver(f){const c=CLI.find(x=>x.id===f.client_id)||{};let d=$('pfDlg');if(!d){d=document.createElement('dialog');d.id='pfDlg';d.style.cssText='max-width:720px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Approuver la facture ${esc(f.numero||'')}</h2><p style="margin:0 0 8px">${esc(c.nom||'')}${f.envoi?.type==='impots'?` · déclaration ${esc(String(f.envoi.annee||''))}`:''}</p><p class="sub" style="font-size:14px;margin:0">Prix avant taxes, modifiables. Ensuite, vous vérifiez le courriel avant l’envoi.</p>
    <div class="pflBox">${(f.lignes||[]).map(lnRow).join('')}</div><button class="sm" data-ladd style="margin-top:6px">+ Ligne</button>
    <label class="row" style="gap:6px;align-items:center;margin-top:10px"><input type="checkbox" id="paT"${+f.tps>0||!(f.lignes||[]).length?' checked':''}> TPS et TVQ</label>
    <div class="row" style="margin-top:16px;gap:8px"><button class="pri" id="paOk">Approuver et vérifier le courriel</button><button id="paX">Annuler</button><span class="msg" id="paM"></span></div>`;
  $('paX').onclick=()=>d.close();
  $('paOk').onclick=async()=>{const lignes=lnLire(d).filter(l=>l.montant>0);if(!lignes.length||lnLire(d).some(l=>!l.montant)){$('paM').textContent='Chaque ligne doit avoir un prix.';return}$('paOk').disabled=true;
    const auj=jourISO(),t=F().taxes(lignes.reduce((s,l)=>s+l.montant,0),$('paT').checked);
    const{data,error}=await sb.from('cc_factures').update({lignes,...t,statut:'à payer',date:auj,echeance:auj}).eq('id',f.id).select().single();if(error){$('paM').textContent=error.message;$('paOk').disabled=false;return}
    d.close();await load();const g=FAC.find(x=>x.id===f.id)||data;const pay=payInfo(g);
    await dlgEnvoiFacture(g,g.envoi?.type==='impots'?{objet:c.langue==='en'?`${g.envoi.couple?'Your '+g.envoi.annee+' income tax returns are ready':'Your '+g.envoi.annee+' income tax return is ready'} — invoice ${g.numero}`:`${g.envoi.couple?'Vos déclarations de revenus '+g.envoi.annee+' sont prêtes':'Votre déclaration de revenus '+g.envoi.annee+' est prête'} — facture ${g.numero}`,texte:msgImpots(g,c,pay)}:{});render()};
  d.showModal()}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-fappr]');if(!b)return;const f=FAC.find(x=>x.id===b.dataset.fappr);if(f)dlgApprouver(f)});
const SITUL=Object.fromEntries([['pareil','Même situation que l’an dernier'],['emploi','Revenus d’emploi (T4 / relevé 1)'],['autonome','Travail autonome ou commissions'],['location','Revenus de location d’un immeuble'],['placements','Intérêts, dividendes ou placements (T5, T3, relevés 3 et 16)'],
  ['vente','Vente d’actions, de fonds ou de cryptomonnaies'],['immeuble','Vente d’un immeuble ou de votre résidence'],['habitation','Achat d’une première habitation ou CELIAPP'],['reer','Cotisations REER, CELIAPP ou régime de pension'],
  ['prestations','Prestations : assurance-emploi, RQAP, CNESST, SAAQ'],['retraite','Pension, rente de retraite, RRQ ou Sécurité de la vieillesse'],['garde','Frais de garde d’enfants'],['medicaux','Frais médicaux ou dentaires'],
  ['dons','Dons de bienfaisance ou contributions politiques'],['etudes','Études postsecondaires (frais de scolarité, T2202 / relevé 8)'],['demenagement','Déménagement de plus de 40 km pour le travail ou les études'],
  ['emploidep','Dépenses d’emploi ou télétravail (T2200 / TP-64.3)'],['pension','Pension alimentaire payée ou reçue'],['etranger','Biens à l’étranger de plus de 100 000 $ ou revenus étrangers'],
  ['handicap','Personne handicapée ou proche aidant'],['aines','Aîné de 70 ans ou plus (maintien à domicile)'],['acomptes','Acomptes provisionnels versés'],['autre','Autre situation (précisez plus bas)'],['aucune','Aucune de ces situations (seulement les documents de base)']]);
async function pcOpen(id){const s=PCS.find(x=>x.id===id);if(!s)return;const f=s.formulaire||{};
  const kv=Object.entries(LAB).filter(([k])=>f[k]!=null&&f[k]!=='').map(([k,l])=>`<dt>${esc(l)}</dt><dd>${esc(f[k])}</dd>`).join('');
  const sit=(f.situ||[]).map(k=>SITUL[k]||k).join(' · ');const chg=Object.entries(CHGL).filter(([k])=>f[k]).map(([,l])=>l).join(', ');
  const enf=(f.enfants||[]).map(e=>`<li>${esc(e.prenom)} ${esc(e.nom)} · ${esc(e.ddn)} · ${esc(e.lien||'')} · ${esc(e.garde||'')}${e.nas?' · NAS '+esc(e.nas):''}${e.handicap?' · handicap':''}</li>`).join('');
  $('pcD').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc((f.prenom||'')+' '+(f.nom||''))}${f.c_client==='Oui'?` et ${esc((f.c_prenom||'')+' '+(f.c_nom||''))}`:''} · ${s.annee}</h2><button class="sm" id="pcX">Fermer</button></div>
    ${s.type==='existant'?`<div style="margin:12px 0;padding:12px 16px;border-radius:8px;background:${chg&&chg!=='aucun changement'?'#fff4d6;border:2px solid #c99d45':'#f1f4f8'}"><strong>Changements déclarés par le client :</strong> ${esc(chg||'—')}</div>`:''}<dl class="kv">${kv}</dl>${enf?`<h3>Personnes à charge</h3><ul>${enf}</ul>`:''}<h3>Situations de l’année</h3><p>${esc(sit||'—')}</p>${f.c_client==='Oui'?`<h3>Situations de l’année du conjoint (${esc(f.c_prenom||'')})</h3><p>${esc((f.cj_situ||[]).map(k=>SITUL[k]||k).join(' · ')||'—')}</p>`:''}
    <div class="row" style="justify-content:space-between;align-items:center"><h3>Documents</h3>${(s.fichiers||[]).length?`<button class="sm pri" data-pczip="${s.id}">⬇ Tout télécharger (${(s.fichiers||[]).length}, .zip)</button>`:''}</div><ul>${(s.fichiers||[]).map(x=>`<li><a href="#" data-file="${esc(x.path)}">${esc(x.nom)}</a></li>`).join('')||'<li>—</li>'}</ul>
    <div class="grid" style="margin-top:10px"><label class="f"><b>Statut</b><select id="pcS">${['brouillon','reçue','en traitement','terminée'].map(o=>`<option${s.statut===o?' selected':''}>${o}</option>`).join('')}</select></label>
    <label class="f" style="grid-column:span 2"><b>Note visible par le client</b><input id="pcN" value="${esc(s.note_cabinet||'')}"></label></div>
    <div class="row" style="margin-top:10px"><button class="pri" id="pcSave" data-id="${s.id}">Enregistrer</button><span class="msg" id="pcM"></span></div></div>`;$('pcD').scrollIntoView({behavior:'smooth'})}


/* ---------- portail entreprise : accès, documents publiés, messages ---------- */
function portalPanel(c){{const sv=PUB.filter(p=>p.client_id===c.id&&p.signe_le&&!p.signe_vu);if(sv.length)sb.from('cc_publications').update({signe_vu:true}).in('id',sv.map(p=>p.id)).then(()=>{sv.forEach(p=>p.signe_vu=true);badge()})}const A=ACC.filter(a=>a.client_id===c.id),P=PUB.filter(p=>p.client_id===c.id),Ms=MSG.filter(m=>m.client_id===c.id),D=DEM.filter(d=>d.client_id===c.id&&(d.fichiers||[]).length);
  const unread=Ms.filter(m=>m.auteur==='client'&&!m.lu);if(unread.length)sb.from('cc_messages').update({lu:true}).in('id',unread.map(m=>m.id)).then(()=>unread.forEach(m=>m.lu=true));
  return `<div class="card"><h2>Accès au portail client</h2><p class="sub" style="font-size:14px">Remettez un code à chaque personne de l’entreprise qui doit accéder à l’espace Entreprise du portail. Le code ne sert qu’une fois.</p>
    <table><thead><tr><th>Courriel</th><th>Code</th><th>Statut</th><th></th></tr></thead><tbody>${A.map(a=>`<tr><td>${esc(a.courriel||'—')}</td><td style="font-family:monospace">${esc(a.code)}</td><td>${a.user_id?`<span class="pill ok">Lié le ${dl(a.joint_le)}</span><small class="sub" id="accU-${a.id}" style="display:block;margin-top:4px"></small>`:'<span class="pill g">En attente</span>'}</td><td><div class="row" style="gap:6px">${a.user_id?'':`<button class="sm pri" data-invm="${a.id}">Envoyer l’invitation par courriel</button><button class="sm" data-inv="${a.id}">Copier l’invitation</button>`}<button class="sm danger" data-accdel="${a.id}">Retirer</button></div></td></tr>`).join('')||'<tr><td colspan="4" class="sub">Aucun accès.</td></tr>'}</tbody></table>
    <div class="row" style="margin-top:10px;align-items:flex-end"><label class="f" style="width:300px"><b>Courriel de la personne</b><input id="aCo" type="email" value="${esc(c.courriel||'')}"></label><button id="aNew">Créer un code d’accès</button><button id="aLie" title="Le client a déjà un compte du portail : le relier directement à ce dossier, sans code">Relier son compte existant</button></div><div class="msg" id="aMsg"></div><p class="sub" style="font-size:13px;margin:6px 0 0">Le client a déjà un compte du portail? Entrez l’adresse avec laquelle il se connecte et cliquez « Relier son compte existant » : le dossier apparaît dans son portail, sans code ni courriel.</p></div>
  <div class="card"><h2>Publier un document pour le client</h2><p class="sub" style="font-size:14px">Ex. la déclaration de TPS/TVQ produite, avec le montant à payer, la date limite et le code de paiement. Le client la voit dans son portail.</p>
    <div class="grid"><label class="f"><b>Type</b><select id="pTy">${TYPES.map(o=>`<option>${o}</option>`).join('')}</select></label>
      <label class="f"><b>Période</b><select id="pPs">${perOpts(c)}</select></label>
      <label class="f"><b class="req">Titre</b><input id="pT"></label><label class="f"><b>Payable à</b><select id="pOr">${['Revenu Québec','ARC','Aucun paiement'].map(o=>`<option>${o}</option>`).join('')}</select></label>
      <label class="f"><b>Montant à payer ($)</b><input id="pMo" inputmode="decimal"></label><label class="f"><b>Date limite</b><input id="pEc" type="date"></label>
      <label class="f"><b id="pCoL">Code de paiement (20 caractères)</b><input id="pCo" autocomplete="off"></label>
      <label class="f" id="pRbL" hidden><b>Rémunération brute de la période ($)</b><input id="pRb" inputmode="decimal" placeholder="ex. 12 500,00"></label>
      <label class="f" id="pNeL" hidden><b>Nombre d’employés (dernière paie de la période)</b><input id="pNe" inputmode="numeric" placeholder="ex. 4"></label></div>
    <p class="sub" id="pAide" style="font-size:13px;margin:6px 0 0"></p>
    <label class="f" style="margin-top:10px"><b>Comment payer (envoyé au client, modifiable)</b><textarea id="pIn" style="min-height:150px"></textarea></label>
    <label class="f" style="margin-top:10px"><b>Fichier(s)</b><input type="file" id="pF" multiple></label>
    <label class="opt" style="margin-top:10px"><input type="checkbox" id="pSig"> <span><strong>Demander la signature du client</strong> : il lit le document et le signe électroniquement dans son portail; le PDF signé vous revient ici et vous êtes avisé (ex. procuration MR-69 sortie de Mon dossier pour les représentants professionnels).</span></label>
    <label class="opt" style="margin-top:6px"><input type="checkbox" id="pAv" checked> <span>Aviser le client par courriel (sans le montant ni le code : il les voit dans son portail)</span></label><div class="row" style="margin-top:10px"><button class="pri" id="pGo">Publier</button><span class="msg" id="pMsg"></span></div>
    <h3>Publiés</h3><table><thead><tr><th>Document</th><th>Montant</th><th>Date limite</th><th>Client</th><th></th></tr></thead><tbody>${P.map(p=>`<tr><td><strong>${esc(p.titre)}</strong><br><small class="sub">${esc(p.type)} · ${dl(p.created_at)}</small>${(p.fichiers||[]).map(f=>`<br><a href="#" data-file="${esc(f.path)}">${esc(f.nom)}</a>`).join('')}</td><td>${p.montant!=null?Number(p.montant).toLocaleString('fr-CA',{style:'currency',currency:'CAD'}):'—'}</td><td>${dl(p.echeance)}</td>
      <td>${p.signature_requise?(p.signe_le?`<span class="pill ok">✓ Signé le ${dl(p.signe_le)}</span><br><small>par ${esc(p.signe_nom||'')}${p.signe_titre?', '+esc(p.signe_titre):''}</small>${p.signe_fichier?.path?`<br><a href="#" data-file="${esc(p.signe_fichier.path)}"><strong>📄 PDF signé</strong></a>`:''}`:`<span class="pill g">✍ En attente de signature</span>`)+'<br>':''}${p.paye_le?`<span class="pill ok">Payé (${dl(p.paye_le)})</span>`:p.vu_le?`<span class="pill">Vu ${dl(p.vu_le)}</span>`:'<span class="pill g">Pas encore vu</span>'}<br><small class="sub">${p.avise_le?'Avisé par courriel le '+dl(p.avise_le):'Pas avisé par courriel'}${p.rappel_le?' · rappel le '+dl(p.rappel_le):''}</small></td><td><div class="row" style="gap:6px"><button class="sm" data-pubmod="${p.id}">Modifier</button><button class="sm" data-avis="${p.id}">${p.avise_le?'Renvoyer l’avis':'Aviser'}</button><button class="sm danger" data-pubdel="${p.id}">Retirer</button></div></td></tr>`).join('')||'<tr><td colspan="5" class="sub">Rien de publié.</td></tr>'}</tbody></table></div>
  ${(()=>{const V=CONS.filter(x=>x.client_id===c.id).sort((a,b)=>String(b.le).localeCompare(String(a.le)));return`<div class="card"><h2>Preuves de réception</h2><p class="sub" style="margin:0 0 8px;font-size:14px">Chaque ouverture par le client d’un contrat, d’une facture ou d’un document envoyé par le cabinet : date, heure, personne et moyen.</p>${V.length?`<div class="scroll" style="max-height:300px;overflow:auto"><table><thead><tr><th>Date et heure</th><th>Consulté</th><th>Par</th><th>Moyen</th></tr></thead><tbody>${V.slice(0,300).map(v=>`<tr><td style="white-space:nowrap">${esc(consHeure(v))}</td><td>${esc(v.titre||v.objet)}</td><td>${esc(v.courriel||'—')}</td><td>${v.via==='lien'?'Lien du courriel':'Portail'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="sub">Aucune consultation notée pour l’instant.</p>'}</div>`})()}
  <div class="card"><h2>Messages et documents reçus</h2><div style="display:grid;gap:10px;max-height:420px;overflow:auto">${Ms.map(m=>`<div style="justify-self:${m.auteur==='cabinet'?'end':'start'};max-width:80%;background:${m.auteur==='cabinet'?'var(--soft)':'#fbf4e4'};border-radius:12px;padding:10px 14px"><small class="sub">${m.auteur==='cabinet'?'Cabinet':'Client'} · ${dl(m.created_at)}</small><div style="white-space:pre-wrap">${esc(m.texte)}</div>${(m.fichiers||[]).length>1?`<button class="sm pri" data-msgzip="${m.id}" style="margin:6px 0">⬇ Tout télécharger (${m.fichiers.length}, .zip)</button><br>`:''}${(m.fichiers||[]).map(f=>`<a href="#" data-file="${esc(f.path)}">${esc(f.nom)}</a>`).join('<br>')}</div>`).join('')||'<p class="sub">Aucun message.</p>'}</div>
    <label class="f" style="margin-top:12px"><b>Répondre au client</b><textarea id="rTx" style="min-height:70px"></textarea></label><div class="row" style="margin-top:8px"><button class="pri" id="rGo">Envoyer</button></div>
    ${D.length?`<h3>Documents TPS/TVQ déposés</h3><ul>${D.map(d=>`<li>${dl(d.debut)} au ${dl(d.fin)} : ${(d.fichiers||[]).map(f=>`<a href="#" data-file="${esc(f.path)}">${esc(f.nom)}</a>`).join(', ')}</li>`).join('')}</ul>`:''}</div>`}

/* ---------- publication : périodes, instructions de paiement ---------- */
const TYPES=['Procuration Revenu Québec (MR-69)','Document à signer','Déclaration TPS/TVQ','Remise de DAS (Québec)','Remise de DAS (fédéral)','Solde d’impôt de la société (Québec)','Solde d’impôt de la société (fédéral)','Acomptes provisionnels','Avis de cotisation','États financiers','Lettre ou avis','Autre'];
const dLong=x=>new Date(x+'T12:00').toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'});
function perList(c){const L=periodes(c).reverse().slice(0,8);DEM.filter(d=>d.client_id===c.id).forEach(d=>{if(!L.some(p=>p.fin===d.fin))L.push(d)});return L.sort((a,b)=>b.fin.localeCompare(a.fin))}
const perLbl=p=>`${dLong(p.debut)} au ${dLong(p.fin)}`;
function perOpts(c){return perList(c).map((p,i)=>`<option value="${p.fin}"${i===0?' selected':''}>${perLbl(p)}</option>`).join('')+'<option value="">Aucune période</option>'}
function perOf(c,fin){const p=perList(c).find(x=>x.fin===fin);return p?{fin:p.fin,lbl:perLbl(p),echeance:p.echeance,debut:p.debut}:null}
/* Numéro de compte ARC (15 caractères) tiré du numéro d'entreprise au dossier : RP pour les DAS, RT pour la TPS, RC pour l'impôt des sociétés */
function compteARC(c,type){const ne=String(c?.no_entreprise||'').replace(/\D/g,'').slice(0,9);if(ne.length!==9)return'';return ne+(/DAS/.test(type)?'RP0001':/TPS/.test(type)?'RT0001':'RC0001')}
const compteLisible=x=>x?x.slice(0,9)+' '+x.slice(9,11)+' '+x.slice(11):'';
function instr(org,type,compte,x={}){
  if(org==='Revenu Québec'){const das=/DAS/.test(type),tps=/TPS/.test(type),acompte=/Acomptes/.test(type);
    const quoi=das?'retenues à la source et cotisations de l’employeur':tps?'TPS et TVQ':acompte?'acomptes provisionnels de la société':'solde d’impôt de la société';
    const sans=das?{dj:'« Retenues à la source et cotisations de l’employeur » (formulaire TPZ-1015.R.14.1, .2, .3 ou .4 selon votre fréquence de paiement)',gb:'« Quebec Payroll Source Deductions » (mensuel ou trimestriel, selon votre fréquence)',no:'votre numéro d’identification de 10 chiffres suivi de RS0001',per:'la période (année et mois des salaires)'}
      :tps?{dj:'« TPS/TVH et TVQ » (déclaration ou paiement)',gb:'« Quebec Combined GST + QST Remittance »',no:'votre numéro d’identification de 10 chiffres suivi de TQ0001',per:'la période de déclaration'}
      :{dj:`« Impôt sur le revenu, taxe sur le capital ou cotisation payés par une société » (${acompte?'acompte provisionnel':'solde'})`,gb:'« Quebec Corporate Remittance Income Tax »',no:'votre numéro d’identification de 10 chiffres suivi de IC0001',per:acompte?'la date de fin de l’exercice en cours':'la date de fin de l’exercice visé'};
    return `Comment payer à Revenu Québec (${quoi}) dans les services bancaires en ligne de l’entreprise.
Le montant et le code de paiement de 20 caractères sont indiqués dans votre portail et sur le document joint.${x.per?'\nPériode : '+x.per:''}
${tps?'La TPS et la TVQ se paient ensemble, en un seul paiement à Revenu Québec (pas à l’ARC).\n':''}
AVEC LE CODE DE PAIEMENT (la façon la plus simple, dans toutes les banques)
Le code identifie à lui seul l’entreprise, le type de paiement et la période : il n’y a rien d’autre à choisir.

DESJARDINS (AccèsD Affaires)
   • Payer › Factures › Ajouter une facture › cherchez « Revenu Québec – Code de paiement ». Si elle n’y est pas : Payer › Remises gouvernementales – Desjardins.

BANQUE NATIONALE (services bancaires en ligne pour entreprises)
   • Paiements › Ajouter un fournisseur › cherchez « Revenu Québec – Code de paiement » (ou menu Transferts de fonds › Remises gouvernementales).

RBC, TD, BMO, BANQUE SCOTIA, CIBC
   • Dans le service de paiement des taxes (le même que pour l’ARC) : Ajouter un type de paiement › catégorie Provincial › Québec › le type « Payment Code » ou « Revenu Québec – Code de paiement ».
   • Ou, plus simplement : Payer des factures › Ajouter un fournisseur (bénéficiaire) › « Revenu Québec – Code de paiement ».

Ensuite, partout :
   • Comme numéro de compte, inscrivez le code de paiement (20 caractères, sans espaces).
   • Inscrivez le montant exact, la date du paiement et le compte à débiter, puis confirmez.
   • Notez le numéro de confirmation : c’est votre preuve de paiement.
   • Le code ne sert qu’une fois. La prochaine fois, modifiez le numéro de compte de ce fournisseur avec le nouveau code (ou ajoutez-le de nouveau) : un ancien code envoie le paiement au mauvais endroit.

SI VOUS N’AVEZ PAS DE CODE DE PAIEMENT
   • Desjardins : Payer › Remises gouvernementales – Desjardins › formulaire ${sans.dj} › Saisir.
   • Grandes banques, service de paiement des taxes : type ${sans.gb}.
   • Inscrivez ${sans.no}, ${sans.per}, le montant, puis la date et le compte, et confirmez.
   • En cas de doute, écrivez-nous plutôt que de deviner : un paiement mal imputé est long à faire corriger.

Payez quelques jours ouvrables avant la date limite : Revenu Québec considère le paiement reçu à la date où votre institution le lui transmet. Un retard entraîne des intérêts et des pénalités.`}
  if(org==='ARC'){const das=/DAS/.test(type),f=das?'« Retenues sur la paye fédérales – Régulier ou trimestriel – EMPTX (PD7A) » (ou « Seuil 1 » / « Seuil 2 » si c’est votre cas)':/Acomptes/.test(type)?'« Fédéral – Paiements de l’impôt des sociétés – TXINS »':/TPS/.test(type)?'« Fédéral – Déclaration de la TPS/TVH – GST34 »':'« Fédéral – Solde de l’impôt sur le revenu des sociétés dû – TXBAL »';
    const no=compte?`${compteLisible(compte)} (sans espaces : ${compte})`:'votre numéro d’entreprise de 15 caractères, indiqué dans le portail';
    const info=das?[x.per?`Période de paie : ${x.per}`:'',x.rb?`Rémunération brute de la période : ${x.rb} $`:'',x.ne?`Nombre d’employés (dernière paie de la période) : ${x.ne}`:''].filter(Boolean):[];
    return `Comment payer à l’Agence du revenu du Canada (ARC) dans les services bancaires en ligne de l’entreprise.
Numéro de compte à inscrire : ${no}
Montant à payer : indiqué dans votre portail.${info.length?'\n'+info.join('\n'):''}

DESJARDINS (AccèsD Affaires)
1. Menu Payer › Remises gouvernementales – Desjardins.
2. Section Gouvernement du Canada : choisissez le formulaire ${das?'« Versement de retenues à la source courantes (PD7A) »':/Acomptes/.test(type)?'« Impôt des sociétés – acompte provisionnel » (bordereau RC160)':/TPS/.test(type)?'« TPS/TVH – paiement » (ou « Déclaration de TPS/TVH » si vous produisez la déclaration en même temps)':'« Impôt des sociétés – solde dû » (bordereau RC177)'}, puis Saisir.
3. Inscrivez le numéro de compte, la période et le montant, puis validez.
4. Choisissez la date du paiement et le compte à débiter, puis validez.
5. Notez le numéro de confirmation : c’est votre preuve de paiement.

BANQUE NATIONALE (services bancaires en ligne pour entreprises)
1. Menu de gauche › Transferts de fonds › Remises gouvernementales.
2. Choisissez le formulaire fédéral ${das?'« Retenues à la source fédérales (PD7A) »':/Acomptes/.test(type)?'« Impôt des sociétés – acomptes provisionnels »':/TPS/.test(type)?'« TPS/TVH – paiement »':'« Impôt des sociétés – solde dû »'}.
3. Remplissez les champs (numéro de compte, période, montant), choisissez la date et le compte, puis confirmez.
4. Notez le numéro de confirmation.
(La première fois, la banque doit avoir votre numéro d’entreprise fédéral : demandez-le-lui par la section Nous joindre.)

${(()=>{/* nom exact du type de paiement dans le service de taxes des grandes banques (souvent affiché en anglais) */
  const solde=!das&&!/Acomptes/.test(type)&&!/TPS/.test(type),acompte=/Acomptes/.test(type),tps=/TPS/.test(type);
  const T=das?{rbc:'Federal Payroll Deductions – Regular/Quarterly (PD7A)',td:'0013 – Federal Payroll Deductions – Regular/Quarterly',bmo:'Federal Payroll Deductions – Monthly',sco:'Payroll Source Deductions – Regular/Quarterly',cibc:'Federal – Payroll Deductions – Regular/Quarterly'}
    :acompte?{rbc:'Federal – Corporation Tax Payments – TXINS',td:'0020 – Federal – Corporation Tax Payments',bmo:'Federal – Corporation Tax Payments',sco:'Corporate Tax Payments',cibc:'Federal – Corporation Tax Payments'}
    :tps?{rbc:'Federal – GST/HST Payment – GST-P',td:'Federal – GST/HST Payment',bmo:'Federal – GST/HST Payment',sco:'GST/HST Remittance',cibc:'Federal – GST/HST Payment Only'}
    :{rbc:'Federal – Corporation Income Tax Balance Due – TXBAL',td:'Federal – Corporation Income Tax Balance Due » ou, s’il n’existe pas, « 0020 – Federal – Corporation Tax Payments',bmo:'Federal – Corporation Income Tax Balance Due » ou, s’il n’existe pas, « Federal – Corporation Tax Payments',sco:'Corporation Income Tax Balance Due',cibc:'Federal – Corporation Income Tax Balance Due'};
  const per=das?'la période de paie (le mois des salaires)':solde?'la date de fin de l’exercice visé par le paiement':acompte?'la date de fin de l’exercice en cours':'la période de déclaration';
  const fin=`   • Inscrivez ${per}, le montant exact et la date du paiement, choisissez le compte à débiter, puis Soumettre.
   • Notez le numéro de confirmation : c’est votre preuve de paiement.`;
  const ajout=(nom)=>`   • Première fois seulement : inscrivez l’entreprise au service (bouton d’inscription, acceptation des conditions).
   • « Ajouter un type de paiement » (ou « Ajouter un bénéficiaire ») › catégorie Fédéral › choisissez « ${nom} » › Suivant.
   • Inscrivez le numéro de compte ci-dessus (15 caractères, sans espaces), puis Enregistrer. Ce type de paiement reste dans votre liste pour les fois suivantes.
   • Sélectionnez-le › Payer (ou Produire et payer).`;
  return`LES GRANDES BANQUES (service de paiement des taxes; les noms des types de paiement sont souvent en anglais)

RBC (Banque en direct pour entreprises)
   • Payer des factures et transférer des fonds › Télédéclaration des revenus (Online Tax Filing).
${ajout(T.rbc)}
${fin}

TD (BanqueNet pour entreprises)
   • Paiement de factures › Service de paiement et de déclaration de taxes.
${ajout(T.td)}
${fin}

BMO (Services bancaires en ligne pour entreprises)
   • Paiements et recettes › Paiement de taxes et de factures (Tax Filing).
${ajout(T.bmo)}
${fin}

BANQUE SCOTIA (Banque Scotia en direct pour entreprises)
   • Paiements › Payer et produire les taxes d’entreprise (Business Tax Payment).
${ajout(T.sco)}
${fin}

CIBC (Services bancaires CIBC en direct pour entreprises)
   • Paiements › Service de paiement et de déclaration au gouvernement (Government Payment and Filing).
${ajout(T.cibc)}
${fin}
${solde?`
Important pour un solde d’impôt : ne choisissez pas « Acomptes » (TXINS) si « Balance Due » (TXBAL) existe; sinon l’ARC applique le paiement comme acompte de l’année suivante. Si votre banque n’offre que « Corporation Tax Payments », indiquez la date de fin de l’exercice visé, ou écrivez-nous : nous ferons préciser l’imputation par l’ARC.
`:''}
`})()}AUTRES BANQUES ET CAISSES
1. Paiement de factures › Ajouter un fournisseur (ou « bénéficiaire »).
2. Cherchez ${f}. Le nom peut varier légèrement.
3. Comme numéro de compte, inscrivez le numéro ci-dessus, puis le montant exact, et confirmez.
Si vous ne trouvez pas, appelez le soutien aux entreprises de votre banque ou écrivez-nous.
${das&&!(x.rb&&x.ne)?'\nSi votre banque demande la rémunération brute ou le nombre d’employés de la période et qu’ils ne sont pas indiqués ci-dessus, écrivez-nous : nous vous les donnerons.\n':''}
Payez quelques jours ouvrables avant la date limite : le paiement peut prendre quelques jours à paraître à l’ARC.`}
  return ''}
function syncPub(c,force){const ty=$('pTy').value,per=perOf(c,$('pPs').value);
  if(force==='type'){$('pOr').value=/fédéral/.test(ty)?'ARC':/États|Lettre|Avis de cotisation|Autre|Procuration|Document à signer/.test(ty)?'Aucun paiement':'Revenu Québec'}
  const org=$('pOr').value;$('pCoL').textContent=org==='ARC'?'Numéro de compte ARC (15 caractères)':org==='Revenu Québec'?'Code de paiement (20 caractères)':'Code ou référence';
  $('pMo').disabled=$('pCo').disabled=org==='Aucun paiement';
  const short=/TPS/.test(ty)?'Déclaration de TPS/TVQ':ty;if(!$('pT').dataset.touched)$('pT').value=per?`${short} — ${per.lbl}`:short;
  if(ty==='Déclaration TPS/TVQ'&&per&&!$('pEc').dataset.touched)$('pEc').value=per.echeance;
  if(org==='ARC'&&!$('pCo').dataset.touched){const k=compteARC(c,ty);if(k)$('pCo').value=k}
  if(org!=='ARC'&&!$('pCo').dataset.touched&&/^\d{9}R[PTC]\d{4}$/.test($('pCo').value))$('pCo').value='';
  const dasF=org==='ARC'&&/DAS/.test(ty);$('pRbL').hidden=$('pNeL').hidden=!dasF;
  $('pAide').textContent=org==='Revenu Québec'?'Revenu Québec : joignez la déclaration produite. Le montant et le code de paiement sont facultatifs ici (le client les trouve sur la déclaration), mais le montant permet de suivre le paiement dans Taxes à payer.':dasF?'ARC : le numéro de compte vient du numéro d’entreprise de la fiche. Inscrivez le montant, la rémunération brute et le nombre d’employés : le client en a besoin dans sa banque.':'';
  const rb=$('pRb').value.trim(),ne=$('pNe').value.trim();
  if(!$('pIn').dataset.touched)$('pIn').value=instr(org,ty,org==='ARC'?($('pCo').value||'').replace(/\s/g,'').toUpperCase():'',{rb,ne,per:per?.lbl||''})}
document.addEventListener('input',e=>{if(['pRb','pNe'].includes(e.target.id)&&EDIT?.id)syncPub(EDIT)});
/* Déclaration jointe (PDF) : l'IA lit le montant à payer, le code de paiement et la date limite, et remplit les champs vides.
   Rien n'est publié tant que vous n'avez pas vérifié et cliqué « Publier ». */
/* Le vrai compte relié à chaque accès (adresse de connexion), pour repérer un compte d'essai relié par erreur */
async function comptesAcces(c){try{const{data,error}=await sb.rpc('cc_acces_comptes',{p_client:c.id});if(error)return;
  (data||[]).forEach(x=>{const el=$('accU-'+x.acces_id);if(!el)return;const a=ACC.find(y=>y.id===x.acces_id),diff=a?.courriel&&x.email&&a.courriel.toLowerCase()!==x.email.toLowerCase();
    el.innerHTML=`Compte : <b>${esc(x.email||'?')}</b>${x.nom?` (${esc(x.nom)})`:''}${x.derniere_connexion?` · dernière connexion ${dl(x.derniere_connexion)}`:''}${diff?' <span class="pill r" title="Le code a été utilisé par un autre compte que l’adresse invitée">⚠ autre adresse que l’invitation</span>':''}`})}catch(_){}}
async function extraireDecl(data,org){
  const d=await fn(cfg.FONCTION_IA||'ai',{tier:'default',documents:[{media_type:'application/pdf',data}],prompt:`Ce PDF est une déclaration ou un bordereau produit pour un client (${org}). Trouve-y seulement ce qui est écrit, sans rien inventer :
- montant : le montant total à payer (nombre, point décimal, sans $), ou null s'il n'y a rien à payer ou si tu ne le trouves pas;
- code : le code de paiement de Revenu Québec (20 caractères, lettres et chiffres, sans espaces) ou, pour l'ARC, le numéro de compte de 15 caractères (ex. 123456789RP0001); null si absent;
- echeance : la date limite de paiement (AAAA-MM-JJ) ou null;
- periode : la période visée, en mots (ex. « novembre 2026 ») ou null.
Réponds uniquement par un objet JSON : {"montant":…,"code":…,"echeance":…,"periode":…}`});
    const t=String(d?.text||''),i=t.indexOf('{'),j=t.lastIndexOf('}');const o=JSON.parse(t.slice(i,j+1));
  return o}
async function lireDeclaration(c){const f=[...($('pF')?.files||[])].find(x=>/\.pdf$/i.test(x.name)||x.type==='application/pdf');const org=$('pOr')?.value;
  if(!f||!['Revenu Québec','ARC'].includes(org))return;if(f.size>9e6){$('pAide').textContent='Déclaration trop lourde pour la lecture automatique : entrez le montant et le code vous-même.';return}
  const aide=$('pAide'),avant=aide.textContent;aide.textContent='🤖 Lecture de la déclaration en cours (montant, code de paiement, date limite)…';
  try{const data=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(f)});
    const o=await extraireDecl(data,org);const fait=[];
    const mo=o.montant!=null?Number(String(o.montant).replace(/[^\d.,-]/g,'').replace(',','.')):NaN;
    if(!$('pMo').value.trim()&&isFinite(mo)&&mo>0){$('pMo').value=mo.toFixed(2).replace('.',',');fait.push('montant '+mo.toLocaleString('fr-CA',{style:'currency',currency:'CAD'}))}
    const co=String(o.code||'').replace(/\s|-/g,'').toUpperCase();
    if(co&&(!$('pCo').value.trim()||!$('pCo').dataset.touched)&&(org==='Revenu Québec'?/^[A-Z0-9]{20}$/.test(co):/^\d{9}R[A-Z]\d{4}$/.test(co))){$('pCo').value=co;$('pCo').dataset.touched='1';fait.push((org==='ARC'?'numéro de compte ':'code de paiement ')+co)}
    if(!$('pEc').value&&/^\d{4}-\d\d-\d\d$/.test(String(o.echeance||''))){$('pEc').value=o.echeance;fait.push('date limite '+o.echeance)}
    syncPub(c);aide.textContent=fait.length?`🤖 Lu dans la déclaration : ${fait.join(' · ')}. Vérifiez avant de publier.`:'🤖 Je n’ai rien trouvé de sûr dans la déclaration : entrez le montant et le code vous-même.'}
  catch(err){aide.textContent=avant+' (Lecture automatique impossible : '+(err.message||err)+')'}}
document.addEventListener('change',e=>{if(e.target.id==='pF'&&EDIT?.id)lireDeclaration(EDIT)});
document.addEventListener('input',e=>{if(['pT','pEc','pIn','pCo'].includes(e.target.id))e.target.dataset.touched='1'});
document.addEventListener('change',e=>{if(!EDIT?.id)return;if(e.target.id==='pTy')syncPub(EDIT,'type');else if(['pPs','pOr','pCo'].includes(e.target.id))syncPub(EDIT)});

/* ---------- suivi des paiements ---------- */
const money=v=>v==null?'—':Number(v).toLocaleString('fr-CA',{style:'currency',currency:'CAD'});
function badge(){{const bc=document.querySelector('#tabs [data-t=corr]');if(bc&&Array.isArray(COR)){const o=COR.filter(x=>['à traiter','en cours'].includes(x.statut)),ret=o.filter(x=>x.date_limite&&x.date_limite<jourISO()).length,nv=o.filter(x=>x.statut==='à traiter').length;bc.innerHTML='Correspondance'+(ret?` <span class="pill r" style="margin-left:4px" title="Date limite passée">${ret} en retard</span>`:nv?` <span class="pill" style="margin-left:4px" title="À traiter">${nv}</span>`:'')}}{const nd=DEM.filter(d=>d.statut==='reçue').length+MSG.filter(m=>m.auteur==='client'&&(m.fichiers||[]).length&&msgDocNouveau(m)).length,bt=document.querySelector('#tabs [data-t=dem]');if(bt)bt.innerHTML='Documents'+(nd?` <span class="pill ok" style="margin-left:4px" title="Documents reçus à traiter">${nd} reçu${nd>1?'s':''}</span>`:'')}{const nc=CMD.filter(x=>['reçue','à évaluer'].includes(x.statut)&&!x.vu).length,bc=document.querySelector('#tabs [data-t=cmd]');if(bc)bc.innerHTML='Commandes'+(nc?` <span class="pill ok" style="margin-left:4px">${nc} nouvelle${nc>1?'s':''}</span>`:'')}const ns=SVC.filter(x=>x.statut==='reçue'&&!x.vu).length,bd=document.querySelector('#tabs [data-t=dt]');if(bd)bd.innerHTML='Questionnaires'+(ns?` <span class="pill ok" style="margin-left:4px">${ns} reçu${ns>1?'s':''}</span>`:'');
  const n=PUB.filter(p=>p.paye_le&&!p.paye_vu).length,bt=document.querySelector('#tabs [data-t=pay]');if(bt)bt.innerHTML='Taxes à payer'+(n?` <span class="pill ok" style="margin-left:4px">${n} nouveau${n>1?'x':''}</span>`:'');
  const sg=PUB.filter(p=>p.signe_le&&!p.signe_vu);const t=$('toast');if(t){const h=[n&&TAB!=='pay'?`<span><strong>${n} client${n>1?'s ont':' a'} confirmé ${n>1?'leurs paiements':'son paiement'}.</strong> <button class="sm" data-t="pay">Voir les paiements</button></span>`:'',...sg.map(p=>`<span><strong>✍ ${esc(CLI.find(c=>c.id===p.client_id)?.nom||'Un client')} a signé « ${esc(p.titre)} ».</strong> <button class="sm" data-sigvoir="${p.client_id}">Voir le document signé</button></span>`)].filter(Boolean);t.hidden=!h.length;t.innerHTML=h.join('')}}
function rPay(){const P=PUB.filter(p=>p.organisme&&p.organisme!=='Aucun paiement'&&(p.montant>0||p.montant==null)&&!p.signature_requise);
  const cles=[...new Set(P.map(p=>p.periode_fin||(p.echeance||'').slice(0,7)||'—'))].sort().reverse();if(!PAYF||!cles.includes(PAYF))PAYF=cles[0]||'';
  const lbl=k=>/^\d{4}-\d\d-\d\d$/.test(k)?'Périodes se terminant le '+dLong(k):/^\d{4}-\d\d$/.test(k)?'Date limite en '+new Date(k+'-15T12:00').toLocaleDateString('fr-CA',{month:'long',year:'numeric'}):'Sans date';
  const L=P.filter(p=>(p.periode_fin||(p.echeance||'').slice(0,7)||'—')===PAYF).sort((a,b)=>(!!a.paye_le-!!b.paye_le)||(a.echeance||'').localeCompare(b.echeance||''));
  const auj=jourISO(),nP=L.filter(p=>p.paye_le).length,tot=L.reduce((s,p)=>s+ +p.montant,0),totP=L.filter(p=>p.paye_le).reduce((s,p)=>s+ +p.montant,0);
  const nouv=PUB.filter(p=>p.paye_le&&!p.paye_vu);nouv.forEach(p=>NEWPAY.add(p.id));if(nouv.length)sb.from('cc_publications').update({paye_vu:true}).in('id',nouv.map(p=>p.id)).then(()=>{nouv.forEach(p=>p.paye_vu=true);badge()});
  const nom=id=>CLI.find(c=>c.id===id)?.nom||'—';
  $('tpay').innerHTML=`<div class="card"><div class="row" style="gap:8px;align-items:flex-end;flex-wrap:wrap"><label class="f" style="flex:1;min-width:220px;margin:0"><b>Publier un montant à payer pour</b><select id="payCli"><option value="">Choisir le client…</option>${CLI.filter(c=>!c.archive).slice().sort((a,b)=>(a.nom||'').localeCompare(b.nom||'','fr')).map(c=>`<option value="${c.id}">${esc(c.nom||'')}</option>`).join('')}</select></label><button class="primary" id="payPub">+ Publier un paiement</button></div>
    <p class="sub" style="font-size:13px;margin:6px 0 0">Ouvre la fiche du client à « Portail et documents » : choisissez le type (ex. déclaration de TPS/TVQ), la période, « Payable à », le montant, la date limite et le code de paiement, joignez la déclaration, puis cliquez « Publier ». Le client le voit dans son portail et le paiement apparaît ici.</p></div>
  <div class="card"><div class="row" style="justify-content:space-between;align-items:flex-end"><label class="f" style="width:440px;max-width:100%"><b>Période</b><select id="payF">${cles.map(k=>`<option value="${k}"${k===PAYF?' selected':''}>${lbl(k)}</option>`).join('')||'<option>Aucun paiement publié</option>'}</select></label>
    <div style="text-align:right"><strong style="font-size:22px;color:var(--ok)">${nP} sur ${L.length} payé${nP>1?'s':''}</strong><br><span class="sub" style="font-size:14px">${money(totP)} sur ${money(tot)}</span></div></div>
    <div class="scroll" style="margin-top:14px"><table><thead><tr><th>Client</th><th>Document</th><th>Montant</th><th>Date limite</th><th>Statut</th></tr></thead><tbody>${L.map(p=>{const ret=!p.paye_le&&p.echeance&&p.echeance<auj;
      return `<tr style="background:${p.paye_le?'#e6f5ec':ret?'#fdecea':'transparent'}"><td><a href="#" data-cli="${p.client_id}"><strong>${esc(nom(p.client_id))}</strong></a></td><td>${esc(p.titre)}<br><small class="sub">${esc(p.organisme)}</small>${!p.paye_le&&p.difficulte_le?`<br><span class="pill g" title="${esc(p.difficulte?.message||'')}">⚠ Ne pourra pas payer à temps : ${esc(p.difficulte?.choix||'')}</span>${p.difficulte?.message?`<br><small class="sub">« ${esc(p.difficulte.message)} »</small>`:''}`:''}</td><td>${p.montant!=null?money(p.montant):'<small class="sub">Sur la déclaration</small>'}</td><td>${dl(p.echeance)}</td>
      <td>${p.paye_le?`<span class="pill ok">✓ Payé le ${dl(p.paye_le)}</span>${NEWPAY.has(p.id)?' <span class="pill g">Nouveau</span>':''}`:ret?'<span class="pill r">En retard</span>':p.vu_le?`<span class="pill">Vu le ${dl(p.vu_le)}, pas payé</span>`:p.avise_le?'<span class="pill g">Avisé, pas encore vu</span>':'<span class="pill g">Pas avisé</span>'}</td></tr>`}).join('')||'<tr><td colspan="5" class="sub">Aucun paiement publié pour cette période. Utilisez « + Publier un paiement » ci-dessus.</td></tr>'}</tbody></table></div>
    <p class="sub" style="font-size:13px;margin-top:10px">Vert : le client a cliqué sur « J’ai fait le paiement ». Rouge : date limite passée sans confirmation. Un rappel part automatiquement 5 jours avant la date limite si le rappel quotidien est activé.</p></div>`}
document.addEventListener('change',e=>{if(e.target.id==='payF'){PAYF=e.target.value;rPay()}});
document.addEventListener('click',e=>{if(e.target.closest('#payPub')){const id=$('payCli')?.value;if(!id){notify('Choisissez d’abord le client',1);$('payCli')?.focus();return}EDIT=CLI.find(c=>c.id===id);FT='portail';CED=null;TAB='cli';render();window.scrollTo(0,0);return}
  const a=e.target.closest('a[data-cli]');if(!a)return;e.preventDefault();EDIT=CLI.find(c=>c.id===a.dataset.cli);FT='fiche';CED=null;TAB='cli';render();window.scrollTo(0,0)});
setInterval(async()=>{if($('app').hidden||document.hidden)return;const{data}=await sb.from('cc_publications').select('*').order('created_at',{ascending:false});if(!data)return;
  const avant=PUB.filter(p=>p.paye_le).length;PUB=data;badge();if(TAB==='pay'&&PUB.filter(p=>p.paye_le).length!==avant)rPay()},60000);
const reopen=async()=>{const id=EDIT?.id;await load();EDIT=CLI.find(c=>c.id===id)||null;TAB='cli';render()};
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!EDIT?.id)return;const c=EDIT;
  if(b.id==='aLie'){const em=$('aCo').value.trim();if(!okMail(em)){$('aMsg').textContent='Entrez l’adresse avec laquelle le client se connecte au portail.';return}b.disabled=true;$('aMsg').textContent='Liaison…';
    const{data,error}=await sb.rpc('cc_relier_compte',{p_client:c.id,p_email:em});b.disabled=false;
    if(error){$('aMsg').textContent=/function|schema cache/i.test(error.message)?'Exécutez d’abord supabase/relier_compte.sql dans Supabase.':'Impossible : '+error.message;return}
    await reopen();notify(data==='déjà relié'?'Ce compte était déjà relié à ce dossier':'Compte relié : le dossier apparaît dans son portail');return}
  if(b.id==='aNew'){const{error}=await sb.from('cc_acces').insert({client_id:c.id,courriel:$('aCo').value.trim()||null});if(error){$('aMsg').textContent=error.message;return}await reopen();notify('Code d’accès créé : copiez l’invitation pour le client');return}
  if(b.dataset.svxq){if(!confirm('Annuler ce questionnaire? Il disparaît du portail du client et le lien ne fonctionnera plus.'))return;b.disabled=true;const{error}=await sb.from('cc_services').update({statut:'annulée',updated_at:instantISO()}).eq('id',b.dataset.svxq);if(error){notify('Annulation impossible : '+error.message,1);b.disabled=false;return}notify('Questionnaire annulé : il n’apparaît plus dans le portail du client');await reopen();return}
  if(b.dataset.invm){const a=ACC.find(x=>x.id===b.dataset.invm);if(!a)return;
    await dlgCourriel(c,'portail_invitation',{lien:`${SITE}/portail.html?invite=${a.code}`,code:a.code},{titre:'Envoyer l’invitation au portail',to:a.courriel||c.courriel||'',sous:c.nom});
    return}
  if(b.dataset.inv){const a=ACC.find(x=>x.id===b.dataset.inv);const txt=invTexte(c,a.code);
    try{await navigator.clipboard.writeText(txt);b.textContent='Copiée';notify('Invitation copiée : collez-la dans un courriel au client')}catch(err){prompt('Copiez l’invitation :',txt)}return}
  if(b.dataset.accdel){await sb.from('cc_acces').delete().eq('id',b.dataset.accdel);reopen();return}
  if(b.id==='pGo'){const titre=$('pT').value.trim();if(!titre){$('pMsg').textContent='Titre requis.';return}b.disabled=true;$('pMsg').textContent='Publication…';const fich=[];
    for(const f of $('pF').files){const path=`c/${c.id}/cabinet/${Date.now()}-${f.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120)}`;const{error}=await sb.storage.from('documents').upload(path,f,{contentType:f.type||undefined});if(error){$('pMsg').textContent='Envoi du fichier impossible : '+error.message;b.disabled=false;return}fich.push({path,nom:f.name,taille:f.size})}
    const mo=$('pMo').value.trim()?parseFloat($('pMo').value.replace(/\s/g,'').replace(',','.')):null;
    const per=perOf(c,$('pPs').value),sig=!!$('pSig')?.checked,org=sig?'Aucun paiement':$('pOr').value;if(sig&&![...$('pF').files].some(f=>/\.pdf$/i.test(f.name))){$('pMsg').textContent='Pour une signature, joignez le document en PDF.';b.disabled=false;return}
    const{data:ins,error}=await sb.from('cc_publications').insert({client_id:c.id,titre,type:$('pTy').value,periode:per?.lbl||null,periode_fin:per?.fin||null,organisme:org,montant:org==='Aucun paiement'||isNaN(mo)?null:mo,echeance:$('pEc').value||null,code_paiement:$('pCo').value.trim()||null,instructions:sig?null:($('pIn').value.trim()||null),fichiers:fich,...(sig?{signature_requise:true}:{})}).select('id').single();
    if(error){$('pMsg').textContent=error.message;b.disabled=false;return}
    let note='Publié.';if($('pAv').checked){try{const r=await fn(cfg.FONCTION_AVIS||'cc-avis',{action:'publication',publication_id:ins.id});note=`Publié. Avis envoyé à ${r.envoye_a.join(', ')}.`}catch(err){note='Publié, mais le courriel n’a pas pu partir : '+err.message}}
    await reopen();$('pMsg')&&($('pMsg').textContent=note);notify(note,/pas pu/.test(note));return}
  if(b.dataset.pubmod){const p=PUB.find(x=>x.id===b.dataset.pubmod);if(!p)return;let d=$('pmDlg');if(!d){d=document.createElement('dialog');d.id='pmDlg';d.style.cssText='max-width:640px;width:calc(100% - 24px);border:0;border-radius:12px;padding:20px';document.body.appendChild(d)}
    const paie=p.organisme&&p.organisme!=='Aucun paiement';
    d.innerHTML=`<h2 style="margin-top:0">Modifier la publication</h2><p class="sub" style="margin-top:-6px">${esc(p.titre)}</p>
      <label class="f"><b>Titre</b><input id="pmT" value="${esc(p.titre||'')}"></label>
      ${paie?`<div class="grid"><label class="f"><b>Montant à payer ($)</b><input id="pmMo" inputmode="decimal" value="${p.montant!=null?String(p.montant).replace('.',','):''}"></label><label class="f"><b>Date limite</b><input id="pmEc" type="date" value="${p.echeance||''}"></label>
      <label class="f"><b>${p.organisme==='ARC'?'Numéro de compte ARC':'Code de paiement'}</b><input id="pmCo" value="${esc(p.code_paiement||'')}"></label></div>
      ${(p.fichiers||[]).some(f=>/\.pdf$/i.test(f.nom||f.path))&&['Revenu Québec','ARC'].includes(p.organisme)?`<div class="row" style="gap:8px;align-items:center;margin:6px 0"><button class="sm" id="pmIA" type="button">🤖 Lire la déclaration jointe</button><span class="sub" id="pmIAm" style="font-size:13px">Remplit le montant, le code et la date limite à partir du PDF publié.</span></div>`:''}
      <label class="f"><b>Comment payer</b> <button class="sm" type="button" id="pmRe" title="Remplace le texte par la version à jour des instructions (garde le numéro de compte, la rémunération et le nombre d’employés)">↻ Mettre les instructions à jour</button><textarea id="pmIn" style="min-height:140px">${esc(p.instructions||'')}</textarea></label>`:''}
      <label class="opt" style="margin-top:8px"><input type="checkbox" id="pmAv" ${p.avise_le?'checked':''}> <span>Envoyer un nouvel avis au client après l’enregistrement (« Mise à jour : … »)</span></label>
      <div class="row" style="margin-top:12px;gap:8px"><button class="pri" id="pmGo">Enregistrer</button><button id="pmX">Annuler</button><span class="msg" id="pmM"></span></div>`;
    d.showModal();$('pmX').onclick=()=>d.close();
    if($('pmRe'))$('pmRe').onclick=()=>{const old=p.instructions||'',g=r=>(old.match(r)||[])[1]||'';const per=g(/Période de paie : ([^\n]+)/);
      $('pmIn').value=instr(p.organisme,p.type||'',p.organisme==='ARC'?($('pmCo').value||'').replace(/\s/g,'').toUpperCase():'',{rb:g(/Rémunération brute de la période : ([^\n$]+?)\s*\$/),ne:g(/Nombre d’employés[^:]*: ([^\n]+)/),per:per||p.periode||''});notify('Instructions mises à jour : vérifiez, puis Enregistrer')};
    if($('pmIA'))$('pmIA').onclick=async()=>{const f=(p.fichiers||[]).find(x=>/\.pdf$/i.test(x.nom||x.path)),m=$('pmIAm');$('pmIA').disabled=true;m.textContent='Lecture de la déclaration en cours…';
      try{const{data:bl,error}=await sb.storage.from('documents').download(f.path);if(error)throw error;
        const data=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(bl)});
        const o=await extraireDecl(data,p.organisme),fait=[];const mo=o.montant!=null?Number(String(o.montant).replace(/[^\d.,-]/g,'').replace(',','.')):NaN;
        if(isFinite(mo)&&mo>0){$('pmMo').value=mo.toFixed(2).replace('.',',');fait.push('montant '+mo.toLocaleString('fr-CA',{style:'currency',currency:'CAD'}))}
        const co=String(o.code||'').replace(/\s|-/g,'').toUpperCase();if(co&&(p.organisme==='Revenu Québec'?/^[A-Z0-9]{20}$/.test(co):/^\d{9}R[A-Z]\d{4}$/.test(co))){$('pmCo').value=co;fait.push('code '+co)}
        if(/^\d{4}-\d\d-\d\d$/.test(String(o.echeance||''))){$('pmEc').value=o.echeance;fait.push('date limite '+o.echeance)}
        m.textContent=fait.length?'Lu : '+fait.join(' · ')+'. Vérifiez, puis Enregistrer.':'Rien de sûr trouvé dans la déclaration : entrez-les vous-même.'}
      catch(err){m.textContent='Lecture impossible : '+(err.message||err)}finally{$('pmIA').disabled=false}};
    $('pmGo').onclick=async()=>{const t=$('pmT').value.trim();if(!t){$('pmM').textContent='Titre requis.';return}
      const maj={titre:t};if(paie){const mv=$('pmMo').value.trim();const mo=mv?parseFloat(mv.replace(/\s/g,'').replace(',','.')):null;if(mv&&isNaN(mo)){$('pmM').textContent='Montant invalide.';return}
        Object.assign(maj,{montant:mo,echeance:$('pmEc').value||null,code_paiement:$('pmCo').value.trim()||null,instructions:$('pmIn').value.trim()||null});
        if(maj.echeance!==p.echeance)maj.rappel_le=null}
      $('pmGo').disabled=true;$('pmM').textContent='Enregistrement…';
      const{error}=await sb.from('cc_publications').update(maj).eq('id',p.id);if(error){$('pmM').textContent='Impossible : '+error.message;$('pmGo').disabled=false;return}
      Object.assign(p,maj);let av='';
      if($('pmAv').checked){try{await fn('cc-avis',{action:'publication',publication_id:p.id,maj:true});p.avise_le=instantISO();av=' et nouvel avis envoyé'}catch(err){av=' (avis non envoyé : '+(err.message||err)+')'}}
      d.close();notify('Publication corrigée'+av);reopen();if(TAB==='pay')rPay()};
    return}
  if(b.dataset.avis){b.disabled=true;try{const r=await fn(cfg.FONCTION_AVIS||'cc-avis',{action:'publication',publication_id:b.dataset.avis});await reopen();$('pMsg').textContent='Avis envoyé à '+r.envoye_a.join(', ')+'.';notify('Avis envoyé à '+r.envoye_a.join(', '))}catch(err){$('pMsg').textContent='Envoi impossible : '+err.message;b.disabled=false}return}
  if(b.dataset.pubdel){await sb.from('cc_publications').delete().eq('id',b.dataset.pubdel);reopen();return}
  if(b.id==='rGo'){const t=$('rTx').value.trim();if(!t)return;const{error}=await sb.from('cc_messages').insert({client_id:c.id,auteur:'cabinet',texte:t.slice(0,5000)});if(!error){await reopen();notify('Réponse envoyée dans le portail du client')}else notify('Envoi impossible : '+error.message,1)}});

/* ---------- événements ---------- */
document.addEventListener('change',e=>{if(e.target.id==='pcY'){PCY=e.target.value;rPc()}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pcy],[data-pcsig],[data-pctr],[data-pcpay]');if(!b)return;
  if(b.dataset.pcpay){const s=PCS.find(x=>x.id===b.dataset.pcpay),f=s&&pcFac(s);if(!f)return;if(!confirm(`Marquer la facture ${f.numero} (${fmt(f.total)}) payée aujourd’hui (comptant, chèque ou autre)?`))return;
    const{error}=await sb.from('cc_factures').update({statut:'payée',paye_le:jourISO()}).eq('id',f.id);if(error){notify(error.message,1);return}notify(`Facture ${f.numero} marquée payée`);await load();return}
  if(b.dataset.pcy){PCY=b.dataset.pcy;PCF='recue';rPc();return}
  const id=b.dataset.pcsig||b.dataset.pctr,s=PCS.find(x=>x.id===id);if(!s)return;
  const ch=b.dataset.pcsig?{signe_le:s.signe_le?null:instantISO()}:{transmis_le:instantISO()};
  if(b.dataset.pctr&&!confirm('Confirmer que la déclaration a été transmise à l’ARC et à Revenu Québec?'))return;
  const{error}=await sb.from('pc_soumissions').update(ch).eq('id',id);
  if(error){notify(/signe_le|transmis_le/.test(error.message)?'Exécutez d’abord supabase/impots_suivi.sql dans Supabase.':error.message,1);return}
  Object.assign(s,ch);notify(b.dataset.pctr?'Déclaration marquée transmise':s.signe_le?'Autorisations marquées signées':'Signature retirée');rPc()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-pcf]');if(!b)return;PCF=b.dataset.pcf;rPc()});
document.addEventListener('click',async e=>{const b=e.target.closest('button,a[data-file]');if(!b)return;
  if(b.dataset.t){if(b.dataset.t==='cli'&&TAB==='cli'){EDIT=null;CED=null}if(b.dataset.t!==TAB)CORV=null;TAB=b.dataset.t;render();return}if(b.dataset.f){FILT=b.dataset.f;rDem();return}
  if(b.dataset.file){e.preventDefault();const{data,error}=await sb.storage.from('documents').createSignedUrl(b.dataset.file,300);if(error){alert('Ouverture impossible : '+error.message);return}window.open(data.signedUrl,'_blank','noopener');return}
  if(b.id==='gen'){b.disabled=true;const rows=CLI.filter(c=>c.actif).flatMap(c=>periodes(c).filter(p=>(Date.now()-new Date(p.fin))/864e5<=120&&!DEM.some(d=>d.client_id===c.id&&d.periode===p.periode)).map(p=>({...p,client_id:c.id})));
    const{error}=await sb.from('cc_demandes').insert(rows);$('dM').textContent=error?'Création impossible : '+error.message:`${rows.length} demande(s) créée(s).`;load();return}
  if(b.id==='tour'){b.disabled=true;$('dM').textContent='Envoi des rappels…';try{const r=await fn(cfg.FONCTION_RAPPELS||'cc-rappels',{});$('dM').textContent=`${r.crees} demande(s) créée(s), ${r.envoyes} courriel(s) envoyé(s).`+(r.erreurs?.length?' Erreurs : '+r.erreurs.join(' · '):'');load()}catch(err){$('dM').textContent='Envoi impossible : '+err.message;notify('Envoi impossible : '+err.message,1);b.disabled=false}return}
  if(b.dataset.send){b.disabled=true;try{await fn(cfg.FONCTION_RAPPELS||'cc-rappels',{demande_id:b.dataset.send});$('dM').textContent='Courriel envoyé.';notify('Demande de documents envoyée au client');load()}catch(err){$('dM').textContent='Envoi impossible : '+err.message;notify('Envoi impossible : '+err.message,1);b.disabled=false}return}
  if(b.dataset.link){const u=`${SITE}/portail.html?depot=${b.dataset.link}`;try{await navigator.clipboard.writeText(u);$('dM').textContent='Lien copié : '+u}catch(err){$('dM').textContent=u}return}
  if(b.dataset.st){const v=b.dataset.v;const{error}=await sb.from('cc_demandes').update({statut:v,...(v==='apportée au bureau'?{recu_le:instantISO()}:{})}).eq('id',b.dataset.st);$('dM').textContent=error?(/check|statut/i.test(error.message)&&v==='traitée'?'Exécutez d’abord supabase/deux_facteurs.sql dans Supabase (statut « traitée »).':error.message):'Statut mis à jour.';if(!error&&v==='traitée')notify('Documents traités');load();return}
  if(b.dataset.sigvoir){EDIT=CLI.find(c=>c.id===b.dataset.sigvoir);FT='portail';CED=null;TAB='cli';render();window.scrollTo(0,0);return}
  if(b.dataset.edit){EDIT=CLI.find(c=>c.id===b.dataset.edit);FT='fiche';CED=null;rCli();window.scrollTo(0,0);return}
  if(b.id==='cCancel'){EDIT=null;CED=null;rCli();return}
  if(b.dataset.pczip){pcZip(b.dataset.pczip,b);return}
  if(b.dataset.pc){pcOpen(b.dataset.pc);return}if(b.id==='pcX'){$('pcD').innerHTML='';return}
  if(b.id==='pcSave'){const s0=PCS.find(x=>x.id===b.dataset.id);if(s0&&$('pcS').value==='terminée'&&s0.statut!=='terminée'){dlgPcFin(s0,$('pcN').value.trim()||null);return}const{error}=await sb.from('pc_soumissions').update({statut:$('pcS').value,note_cabinet:$('pcN').value.trim()||null,updated_at:instantISO()}).eq('id',b.dataset.id);$('pcM').textContent=error?error.message:'Enregistré.';if(!error){notify('Dossier mis à jour');const id=b.dataset.id;await load();TAB='pc';render();pcOpen(id)}}});


/* ---------- facturation et débits préautorisés ---------- */
let CONF={},SAUVP=null,DOCMSG={},REPR={},CAB={},ACCD=[],FAC=[],LOTS=[],PAR={},FV='prel',FF='ouvertes',FD='';
const F=()=>window.FACTURE;
const fmt=v=>F().money(v);
const acOf=id=>ACCD.filter(a=>a.client_id===id).sort((a,b)=>b.created_at.localeCompare(a.created_at))[0];
const acActif=id=>ACCD.find(a=>a.client_id===id&&a.statut==='actif');
const STF={'à approuver':'g','à prélever':'g','transmise':'g','payée':'ok','rejetée':'r','à payer':'r','annulée':''};
/* identité du cabinet : Intranet › Paramètres du cabinet (repli sur les anciennes valeurs) */
/* numéros de taxes du cabinet : Paramètres du cabinet, sinon Facturation, sinon la fiche du cabinet lui-même dans la liste des clients */
/* factures enregistrées sans les numéros de TPS/TVQ du cabinet (émises avant qu'ils soient inscrits) : on les complète une fois */
let FIXE=false;async function fixEmetteurs(){if(FIXE||!ADMIN)return;const e=emetteur();if(!e.tps&&!e.tvq)return;FIXE=true;
  const L=FAC.filter(f=>(e.tps&&!vrai(f.emetteur?.tps))||(e.tvq&&!vrai(f.emetteur?.tvq)));for(const f of L){const em={...(f.emetteur||{}),tps:vrai(f.emetteur?.tps)||e.tps,tvq:vrai(f.emetteur?.tvq)||e.tvq};const r=await sb.from('cc_factures').update({emetteur:em}).eq('id',f.id);if(!r.error)f.emetteur=em}}
window.emetteurActuel=()=>emetteur();
const ficheCab=()=>CLI.find(c=>/boujrad\s*cpa/i.test(c.nom||'')&&(c.no_tps||c.no_tvq));
const vrai=v=>{const d=String(v||'').replace(/\D/g,'');return d.length>=9&&!/^0+$/.test(d)?String(v).trim():''};
const emetteur=()=>({nom:CAB.nom||'Boujrad CPA Inc.',adresse:CAB.adresse||'220-672, boulevard des Laurentides',ville:CAB.ville||'Laval (Québec) H7G 2V9',tps:vrai(CAB.tps)||vrai(PAR.tps)||vrai(ficheCab()?.no_tps)||'',tvq:vrai(CAB.tvq)||vrai(PAR.tvq)||vrai(ficheCab()?.no_tvq)||'',courriel:CAB.courrielFact||CAB.courriel||PAR.courriel||'',telephone:CAB.telephone||''});
const nomC=id=>CLI.find(c=>c.id===id)?.nom||'?';
/* Jours sans traitement des paiements (Québec) : fin de semaine et fériés bancaires; un férié qui tombe la fin de semaine est reporté au lundi */
const FERC=new Map();
function feries(y){if(FERC.has(y))return FERC.get(y);const iso=d=>d.toLocaleDateString('fr-CA'),D=(m,j)=>new Date(y,m-1,j,12),obs=d=>{if(d.getDay()===6)d.setDate(d.getDate()+2);else if(d.getDay()===0)d.setDate(d.getDate()+1);return d};
  const nieme=(m,wd,n)=>{const d=D(m,1);while(d.getDay()!==wd)d.setDate(d.getDate()+1);d.setDate(d.getDate()+7*(n-1));return d};
  const a=y%19,b=Math.floor(y/100),c=y%100,dd=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-dd-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),jo=(h+l-7*m+114)%31+1;
  const vend=D(mo,jo);vend.setDate(vend.getDate()-2);const vic=D(5,24);while(vic.getDay()!==1)vic.setDate(vic.getDate()-1);
  const S=new Set([obs(D(1,1)),vend,vic,obs(D(6,24)),obs(D(7,1)),nieme(9,1,1),obs(D(9,30)),nieme(10,1,2),obs(D(11,11))].map(iso));
  const n25=D(12,25),n26=D(12,26);if(n25.getDay()===6){S.add(iso(D(12,27)));S.add(iso(D(12,28)))}else if(n25.getDay()===0){S.add(iso(D(12,26)));S.add(iso(D(12,27)))}else if(n25.getDay()===5){S.add(iso(n25));S.add(iso(D(12,28)))}else{S.add(iso(n25));S.add(iso(n26))}
  FERC.set(y,S);return S}
const ouvrable=s=>{const d=new Date(s+'T12:00');return d.getDay()%6!==0&&!feries(d.getFullYear()).has(s)};
/* date réelle du prélèvement pour un accord au jour j du mois per : le jour même, ou le jour ouvrable suivant */
function dateEff(per,j){const d=new Date(+per.slice(0,4),+per.slice(5,7)-1,Math.min(28,Math.max(1,j)),12);while(!ouvrable(d.toLocaleDateString('fr-CA')))d.setDate(d.getDate()+1);return d.toLocaleDateString('fr-CA')}
function prochainJour(j){const n=new Date(),auj=n.toLocaleDateString('fr-CA');let per=auj.slice(0,7),d=dateEff(per,j);if(d<=auj){const x=new Date(n.getFullYear(),n.getMonth()+1,1);per=x.toLocaleDateString('fr-CA').slice(0,7);d=dateEff(per,j)}return d}
const accDate=(a,FDx)=>{const per=FDx.slice(0,7),prev=new Date(+per.slice(0,4),+per.slice(5,7)-2,1).toLocaleDateString('fr-CA').slice(0,7);return dateEff(per,a.jour)===FDx||dateEff(prev,a.jour)===FDx};
function joursOuvrables(a,b){let n=0;const d=new Date(a+'T12:00');const e=new Date(b+'T12:00');while(d<e){d.setDate(d.getDate()+1);if(ouvrable(d.toLocaleDateString('fr-CA')))n++}return n}
function rFact(){const tabs=[['prel','Prélèvements du mois'],['fac','Factures'],['cc','Comptes clients']];if(!tabs.some(t=>t[0]===FV))FV='prel';{const pc=$('parCard');if(pc)pc.innerHTML=''}
  $('tfact').innerHTML=`<div class="card"><nav class="tabs">${tabs.map(([k,l])=>`<button data-fv="${k}" aria-pressed="${FV===k}">${l}</button>`).join('')}</nav><div id="fvBody" style="margin-top:14px"></div></div>`;
  ({prel:vPrel,fac:vFac,cc:vCC,par:vPar})[FV]()}

/* -- prélèvements -- */
function vPrel(){if(!FD)FD=prochainJour(+(PAR.jour||1));const per=FD.slice(0,7),jr=+FD.slice(8,10),auj=jourISO(),lim=new Date(Date.now()+10*864e5).toLocaleDateString('fr-CA');
  const actifs=ACCD.filter(a=>a.statut==='actif'&&(CLI.find(c=>c.id===a.client_id)?.statut||'actif')==='actif');
  const rows=actifs.map(a=>{const pre=!a.renonce_preavis&&a.signe_le&&new Date(a.signe_le)>new Date(new Date(FD+'T12:00')-10*864e5),avant=a.debut>FD,autreJour=!accDate(a,FD);
    const fm=FAC.find(f=>f.client_id===a.client_id&&f.periode===per&&f.mode==='dpa'&&f.statut!=='annulée'),extra=FAC.filter(f=>f.client_id===a.client_id&&f.mode==='dpa'&&f.statut==='à prélever'&&f!==fm&&f.date<=FD);
    return{a,pre,avant,autreJour,fm,extra,ok:!pre&&!avant&&!autreJour}});
  const ok=rows.filter(r=>r.ok),aFact=ok.filter(r=>!r.fm),pret=ok.filter(r=>r.fm?.statut==='à prélever'||r.extra.length);
  const total=pret.reduce((s,r)=>s+(r.fm?.statut==='à prélever'?+r.fm.total:0)+r.extra.reduce((x,f)=>x+ +f.total,0),0);
  const sans=CLI.filter(c=>(c.statut||'actif')==='actif'&&c.type!=='particulier'&&!acActif(c.id)&&!sansCtr(c));  // pas de DPA pour les particuliers
  const bus=joursOuvrables(auj,FD),days=(new Date(FD)-new Date(auj))/864e5;
  $('fvBody').innerHTML=`<div class="row" style="align-items:flex-end;gap:12px"><label class="f"><b>Date du prélèvement</b><input type="date" id="fdD" value="${FD}"></label>
    <div class="sub" style="font-size:14px;padding-bottom:10px">Facturation de ${F().MOIS(per)} · accords au ${jr}${jr===1?'er':'e'} du mois${[...new Set(actifs.filter(a=>a.jour!==jr&&accDate(a,FD)).map(a=>a.jour))].map(j=>` et au ${j}${j===1?'er':'e'} (jour férié ou fin de semaine, reporté au ${dl(FD)})`).join('')}</div></div>${ouvrable(FD)?'':`<div class="alert" style="margin-top:10px"><strong>${dl(FD)} n’est pas un jour ouvrable.</strong>Choisissez le jour ouvrable suivant : les accords prévus ce jour-là y sont reportés automatiquement.</div>`}
    ${bus<2?`<div class="alert" style="margin-top:10px"><strong>Trop tard pour cette date.</strong>Desjardins doit recevoir le fichier au plus tard à midi, 2 jours ouvrables avant la date du prélèvement.</div>`:days>14?`<div class="info" style="margin-top:10px">Desjardins accepte un fichier au plus 14 jours avant la date du prélèvement : générez-le à partir du ${new Date(new Date(FD)-14*864e5).toLocaleDateString('fr-CA',{day:'numeric',month:'long'})}.</div>`:''}
    <div class="kpis"><div class="kpi"><b>${ok.length}</b><span>Accords à prélever à cette date</span></div><div class="kpi"><b>${aFact.length}</b><span>Factures du mois à créer</span></div><div class="kpi"><b>${fmt(total)}</b><span>Total prêt à prélever</span></div><div class="kpi"><b style="color:${sans.length?'var(--red)':'var(--navy)'}">${sans.length}</b><span>Clients actifs sans accord DPA</span></div></div>
    <div class="row" style="margin-top:14px"><button class="pri" id="fdFac"${aFact.length?'':' disabled'}>1. Créer les factures de ${F().MOIS(per)} (${aFact.length})</button><button class="pri" id="fdGen"${pret.length&&bus>=2&&days<=14?'':' disabled'}>2. Générer le fichier Desjardins (${pret.length})</button><button id="rtExp" title="Fichiers d’import des clients et des prélèvements mensuels pour Rotessa (débits préautorisés)">⬇ Exporter pour Rotessa</button></div><div class="msg" id="fdM"></div>
    <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Client</th><th>Accord</th><th>Facture du mois</th><th>Autres montants</th><th>Statut</th></tr></thead><tbody>${rows.map(r=>`<tr${r.ok?'':' style="opacity:.6"'}><td><a href="#" data-cli="${r.a.client_id}">${esc(nomC(r.a.client_id))}</a></td><td>${fmt(r.a.montant)} + taxes · le ${r.a.jour}<br><small class="sub">${esc(r.a.titulaire)} · ${esc(r.a.institution)}-${esc(r.a.transit)} · •••${esc(String(r.a.compte).slice(-3))}</small></td>
      <td>${r.fm?`${esc(r.fm.numero)} · ${fmt(r.fm.total)}`:'—'}</td><td>${r.extra.map(f=>`${esc(f.numero)} · ${fmt(f.total)}`).join('<br>')||'—'}</td>
      <td>${r.autreJour?`<small>Prélevé le ${r.a.jour} du mois</small>`:r.avant?`<small>Premier prélèvement le ${dl(r.a.debut)}</small>`:r.pre?'<span class="pill r">Préavis de 10 jours non écoulé</span>':r.fm?`<span class="pill ${STF[r.fm.statut]}">${esc(r.fm.statut)}</span>`:'<span class="pill g">Facture à créer</span>'}</td></tr>`).join('')||'<tr><td colspan="5" class="sub">Aucun accord de DPA actif. Les accords se signent avec le contrat dans le portail, ou se saisissent dans la fiche du client (onglet Facturation).</td></tr>'}</tbody></table></div>
    ${sans.length?`<details class="fold" style="margin-top:12px"><summary><span>Clients actifs sans accord de DPA (${sans.length})</span></summary><p>${sans.map(c=>`<a href="#" data-cli="${c.id}">${esc(c.nom)}</a>`).join(' · ')}</p></details>`:''}
    <h3>Fichiers transmis</h3><div class="scroll"><table><thead><tr><th>Fichier</th><th>Date du prélèvement</th><th>Débits</th><th>Total</th><th>Statut</th><th></th></tr></thead><tbody>${LOTS.slice().sort((a,b)=>b.created_at.localeCompare(a.created_at)).map(l=>`<tr><td>No ${String(l.numero_fichier).padStart(4,'0')}<br><small class="sub">${dl(l.created_at)}</small></td><td>${dl(l.date_prelevement)}</td><td>${l.nb}</td><td>${fmt(l.total)}</td><td><span class="pill ${l.statut==='traité'?'ok':l.statut==='annulé'?'':'g'}">${esc(l.statut)}</span></td>
      <td><div class="row" style="gap:6px">${l.contenu&&l.statut!=='annulé'?`<button class="sm" data-ldl="${l.id}">Télécharger</button>`:''}${l.statut==='généré'?`<button class="sm" data-lst="${l.id}" data-v="transmis">Transmis à Desjardins</button>`:''}${['généré','transmis'].includes(l.statut)?`<button class="sm pri" data-lst="${l.id}" data-v="traité">Prélèvements reçus</button><button class="sm danger" data-lst="${l.id}" data-v="annulé">Annuler</button>`:''}</div></td></tr>`).join('')||'<tr><td colspan="6" class="sub">Aucun fichier.</td></tr>'}</tbody></table></div>
    <p class="sub" style="font-size:13px">Étapes : créez les factures (elles apparaissent dans le portail des clients), générez le fichier, puis déposez-le dans AccèsD Affaires (Transmission de données – dépôt ou retrait direct) au plus tard à midi, 2 jours ouvrables avant la date du prélèvement. Quand l’argent est reçu, cliquez sur « Prélèvements reçus ». Un débit refusé se marque dans l’onglet Factures.</p>`}
async function creerFactures(){const per=FD.slice(0,7),jr=+FD.slice(8,10),rows=ACCD.filter(a=>a.statut==='actif'&&a.jour===jr&&a.debut<=FD&&(CLI.find(c=>c.id===a.client_id)?.statut||'actif')==='actif'&&!(!a.renonce_preavis&&a.signe_le&&new Date(a.signe_le)>new Date(new Date(FD+'T12:00')-10*864e5))&&!FAC.some(f=>f.client_id===a.client_id&&f.periode===per&&f.mode==='dpa'&&f.statut!=='annulée'));
  const ins=rows.map(a=>{const k=CTR.find(x=>x.id===a.contrat_id),t=F().taxes(a.montant);return{client_id:a.client_id,periode:per,date:jourISO(),mode:'dpa',statut:'à prélever',emetteur:emetteur(),
    lignes:[{description:`Honoraires professionnels — ${F().MOIS(per)}${k?` (contrat ${k.numero})`:''}`,montant:+a.montant}],...t}});
  if(!ins.length)return;const{error}=await sb.from('cc_factures').insert(ins);const msg=error?'Création impossible : '+error.message:`${ins.length} facture(s) créée(s). Elles sont visibles dans le portail des clients.`;await load();$('fdM')&&($('fdM').textContent=msg);notify(msg,!!error)}
async function genererFichier(){const p=PAR,need=[['organisme',/^\d{10}$/,'numéro d’organisme Desjardins (10 chiffres)'],['nomCourt',/./,'nom abrégé'],['nomLong',/./,'nom complet'],['transitRetour',/^\d{5}$/,'transit du compte de retour'],['compteRetour',/^[\d-]{5,12}$/,'compte de retour']].filter(([k,re])=>!re.test(String(p[k]||'').replace(/[\s-]/g,'')));
  if(need.length){$('fdM').textContent='Complétez les paramètres : '+need.map(x=>x[2]).join(', ')+'.';$('fdM').className='msg err';setTimeout(()=>{TAB='conf';render();const d=document.querySelector('[data-sec="confparCard"]');if(d){d.open=true;d.scrollIntoView()}},1500);return}
  const acc=ACCD.filter(a=>a.statut==='actif'&&accDate(a,FD)),tx=[],ids=[];const CPT=await dpaComptes();
  for(const a of acc){const fs=FAC.filter(f=>f.client_id===a.client_id&&f.mode==='dpa'&&f.statut==='à prélever'&&f.date<=FD);if(!fs.length)continue;
    const tot=F().r2(fs.reduce((s,f)=>s+ +f.total,0));tx.push({montant:tot,institution:a.institution,transit:a.transit,compte:CPT.get(a.id)??a.compte,nom:a.titulaire,categorie:a.categorie,reference:fs.length===1?fs[0].numero:fs[0].numero+'+'+(fs.length-1),info:'HON '+FD.slice(0,7)});ids.push(...fs.map(f=>f.id))}
  if(!tx.length)return;if(!confirm(`Générer le fichier Desjardins : ${tx.length} débit(s), ${fmt(tx.reduce((s,t)=>s+t.montant,0))}, le ${dl(FD)}?`))return;
  const tot=F().r2(tx.reduce((s,t)=>s+t.montant,0));const{data:lot,error}=await sb.from('cc_lots_dpa').insert({date_prelevement:FD,nb:tx.length,total:tot,statut:'généré'}).select().single();
  if(error){$('fdM').textContent=error.message;return}
  let txt;try{txt=F().fichier005(p,lot.numero_fichier,jourISO(),FD,tx)}catch(err){$('fdM').textContent='Fichier invalide : '+err.message;await sb.from('cc_lots_dpa').delete().eq('id',lot.id);return}
  await sb.from('cc_lots_dpa').update({contenu:txt}).eq('id',lot.id);await sb.from('cc_factures').update({statut:'transmise',lot_id:lot.id}).in('id',ids);
  telecharger(`DPA-Desjardins-${String(lot.numero_fichier).padStart(4,'0')}-${FD}.txt`,txt);await load();$('fdM').textContent='Fichier généré et téléchargé. Déposez-le dans AccèsD Affaires.';$('fdM').className='msg ok';notify('Fichier Desjardins généré et téléchargé')}
function telecharger(nom,txt){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/plain'}));a.download=nom;document.body.appendChild(a);a.click();a.remove()}

/* -- factures -- */
function vFac(){const aujF=jourISO(),retardF=f=>f.statut==='rejetée'||f.statut==='à payer'&&f.echeance&&f.echeance<aujF;
  const flt={appr:f=>f.statut==='à approuver',ouvertes:f=>['à prélever','transmise','rejetée','à payer'].includes(f.statut),impayees:retardF,payees:f=>f.statut==='payée',toutes:()=>true}[FF];
  const L=FAC.filter(flt).sort((a,b)=>(b.numero||'').localeCompare(a.numero||''));
  $('fvBody').innerHTML=`<div class="row" style="justify-content:space-between"><div class="row" style="gap:6px">${[['appr',`À approuver${FAC.some(f=>f.statut==='à approuver')?` (${FAC.filter(f=>f.statut==='à approuver').length})`:''}`,'Factures préparées par un membre de l’équipe, à vérifier par un administrateur avant l’envoi'],['ouvertes',`Non payées (${FAC.filter(f=>['à prélever','transmise','rejetée','à payer'].includes(f.statut)).length})`,'Toutes les factures pas encore payées : débits à venir ou en cours, et factures envoyées'],['impayees',`En retard (${FAC.filter(retardF).length})`,'Date limite dépassée ou débit préautorisé refusé : à relancer'],['payees','Payées',''],['toutes','Toutes','']].map(([k,l,t])=>`<button class="sm${FF===k?' pri':''}${k==='appr'&&FAC.some(f=>f.statut==='à approuver')&&FF!==k?' warn':''}" data-ff="${k}"${t?` title="${t}"`:''}>${l}</button>`).join('')}</div><button class="pri" data-fnew="">+ Nouvelle facture</button></div>
    <div id="fnBox"></div><div class="scroll" style="margin-top:12px">${facTable(L,1)}</div>`}
const facTable=(L,cli)=>`<table><thead><tr><th>Facture</th>${cli?'<th>Client</th>':''}<th>Description</th><th class="r">Total</th><th>Paiement</th><th>Statut</th><th></th></tr></thead><tbody>${L.map(f=>`<tr><td><strong>${esc(f.numero||'')}</strong><br><small class="sub">${dl(f.date)}</small></td>${cli?`<td><a href="#" data-cli="${f.client_id}">${esc(nomC(f.client_id))}</a></td>`:''}<td>${esc((f.lignes||[]).map(l=>l.description).join(' · ')).slice(0,90)}</td><td class="r">${fmt(f.total)}</td><td>${f.mode==='dpa'?'Débit préautorisé':f.paye_par==='carte'?'Carte de crédit':f.paye_par==='interac'?'Interac':'Interac ou carte'}${f.echeance&&f.mode==='autre'?`<br><small class="sub">dû le ${dl(f.echeance)}</small>`:''}${f.envoye_le?`<br><small class="sub">envoyée le ${dl(f.envoye_le)}</small>`:''}${f.relances?`<br><small class="sub">${f.relances} relance(s), dernière le ${dl(f.derniere_relance)}</small>`:''}</td>
  <td><span class="pill ${STF[f.statut]}">${esc(f.statut)}</span>${f.paye_le?`<br><small class="sub">${dl(f.paye_le)}</small>`:''}${facVues(f)}</td><td><div class="row" style="gap:6px"><button class="sm" data-fprint="${f.id}">Voir</button>${f.statut==='à approuver'?`<button class="sm pri" data-fappr="${f.id}">Approuver</button><button class="sm danger" data-fst="${f.id}" data-v="annulée">Annuler</button>`:''}${f.mode==='autre'&&['à payer','rejetée'].includes(f.statut)?`<button class="sm" data-fsend="${f.id}">${f.envoye_le?'Renvoyer':'Envoyer'}</button>`:''}${f.mode==='autre'&&f.envoye_le&&['à payer','rejetée'].includes(f.statut)?`<button class="sm" data-frel="${f.id}">Relancer</button>`:''}${['transmise','à payer','rejetée','à prélever'].includes(f.statut)?`<button class="sm pri" data-fst="${f.id}" data-v="payée">Payée</button>`:''}${f.statut==='transmise'?`<button class="sm danger" data-fst="${f.id}" data-v="rejetée">Débit refusé</button>`:''}${f.statut==='rejetée'&&acActif(f.client_id)?`<button class="sm" data-fst="${f.id}" data-v="à prélever">Reprélever</button>`:''}${['à prélever','à payer','rejetée'].includes(f.statut)?`<button class="sm danger" data-fst="${f.id}" data-v="annulée">Annuler</button>`:''}</div></td></tr>`).join('')||`<tr><td colspan="${cli?7:6}" class="sub">Aucune facture.</td></tr>`}</tbody></table>`;
function facForm(cid){const c=CLI.find(x=>x.id===cid);return `<div class="card" style="box-shadow:none;border:1px solid var(--line);margin-top:12px"><h3 style="margin-top:0">Nouvelle facture</h3><div class="grid">
  <label class="f"><b class="req">Client</b><select id="fnC"><option value="__nouveau">+ Nouveau client…</option>${CLI.map(x=>`<option value="${x.id}"${x.id===cid?' selected':''}>${esc(x.nom)}</option>`).join('')}</select></label>
  <label class="f fnNv" hidden><b class="req">Nom du nouveau client</b><input id="fnNom"></label><label class="f fnNv" hidden><b class="req">Courriel du nouveau client</b><input id="fnMail" type="email"></label>
  <label class="f"><b>Paiement</b><select id="fnM"><option value="dpa"${acActif(cid)?' selected':''}>Débit préautorisé (prochain fichier)</option><option value="autre"${acActif(cid)?'':' selected'}>Virement ou autre</option></select></label><label class="f"><b>Payable au plus tard le</b><input type="date" id="fnE" value="${jourISO()}"></label></div>
  <div id="fnL">${[0,1].map(()=>fnRow()).join('')}</div><button class="sm" id="fnAdd">+ Ligne</button>
  <label class="opt"><input type="checkbox" id="fnT" checked> <span>Taxable (TPS et TVQ)</span></label><label class="opt"><input type="checkbox" id="fnSend" checked> <span>Envoyer la facture au client par courriel (PDF et modes de paiement)</span></label><label class="f"><b>Note sur la facture (facultatif)</b><input id="fnN"></label>
  <div class="row" style="margin-top:10px"><button class="pri" id="fnGo">Créer la facture</button><button class="sm" id="fnX">Annuler</button><span class="msg" id="fnMsg"></span></div>
  ${c&&c.statut!=='actif'?'':`<p class="sub" style="font-size:13px">Une facture prélevée par DPA en dehors du montant mensuel exige un avis écrit de 10 jours au client : la facture déposée dans son portail tient lieu d’avis si elle est créée au moins 10 jours avant le prélèvement.</p>`}</div>`}
/* Services préétablis (Facturation › Paramètres), par groupe : description et prix habituels, choisis en un clic dans « Nouvelle facture ».
   Un service ajouté ici après l'enregistrement du catalogue apparaît une fois dans le catalogue enregistré (PAR.servicesVus retient ceux déjà proposés). */
const SVC_GROUPES=[
  ["Particuliers",["Déclaration de revenus T1/TP1 — particulier", "Déclarations de revenus T1/TP1 — couple", "Déclaration de revenus — étudiant", "Déclaration de revenus — retraité (pensions, FERR, partage de pension)", "Déclaration de revenus des années antérieures (par année)", "Déclaration modifiée (T1-ADJ / TP-1.R)", "Gain en capital : vente d’immeuble ou de placements (annexe 3 / annexe G)", "Biens étrangers (T1135)", "Déclaration de départ du Canada ou de non-résident", "Calcul des acomptes provisionnels", "Demande de crédit pour personnes handicapées (T2201 / TP-752.0.14)", "Demandes d’allocations pour enfants (ACE et Allocation famille)", "Demandes de rentes de retraite (RRQ, Sécurité de la vieillesse, SRG)", "Conseil REER, CELI, CELIAPP ou RAP"]],
  ["Travailleurs autonomes et immeubles",["Déclaration de travailleur autonome (T2125 / TP-80)", "Déclaration de revenus de location (T776 / TP-128)", "Immatriculation d’une entreprise individuelle (Registraire des entreprises)", "Remboursement de TPS/TVQ — habitation ou immeuble locatif neuf", "Tenue de livres annuelle — travailleur autonome"]],
  ["Sociétés",["Incorporation complète — Québec (Registraire des entreprises)", "Incorporation complète — fédérale (Corporations Canada)", "États financiers et déclarations de société (T2 / CO-17)", "États financiers — mission d’examen", "Déclarations de société inactive (T2 / CO-17)", "Déclarations de société de gestion (T2 / CO-17)", "Feuillets T5 et relevés 3 (dividendes)", "Déclaration de société de personnes (T5013 / TP-600)", "Mise à jour annuelle au Registraire des entreprises", "Déclaration de mise à jour courante (adresse, administrateurs, actionnaires)", "Registre des particuliers ayant un contrôle important", "Résolutions annuelles et tenue du livre de la société", "Dissolution ou liquidation d’une société", "Organisme sans but lucratif — états financiers et déclarations", "Déclaration de fiducie (T3 / TP-646)"]],
  ["Tenue de livres",["Tenue de livres — mensuelle", "Tenue de livres — trimestrielle", "Rattrapage de tenue de livres (par mois)", "Conciliations bancaires", "Analyse des comptes et régularisations de fin d’exercice", "Mise en place du logiciel comptable", "États financiers intermédiaires et rapports de gestion"]],
  ["Taxes de vente",["Inscription à la TPS et à la TVQ", "Déclarations TPS/TVQ", "Déclaration TPS/TVQ annuelle", "Choix de la méthode rapide de comptabilité", "Annulation de l’inscription à la TPS et à la TVQ"]],
  ["Paie et CNESST",["Inscription aux retenues à la source (ARC et Revenu Québec)", "Traitement de la paie — mensuel", "Traitement de la paie — aux deux semaines", "Relevés T4 / RL-1 de fin d’année", "Feuillets T4A (honoraires et autres revenus)", "Relevé d’emploi (RE)", "Inscription à la CNESST", "Déclaration des salaires à la CNESST", "Sommaire des retenues et des cotisations (RLZ-1.S)"]],
  ["Représentation et gouvernement",["Autorisation de représentant (ARC et Revenu Québec)", "Réponse à une demande de renseignements (ARC ou Revenu Québec)", "Accompagnement lors d’une vérification fiscale", "Avis d’opposition", "Divulgation volontaire", "Demande d’annulation de pénalités et d’intérêts", "Entente de paiement", "Attestation de Revenu Québec", "Certificat de décharge (succession ou liquidation)"]],
  ["Successions",["Déclaration finale d’une personne décédée (T1 / TP-1)", "Déclaration de succession (T3 / TP-646)", "Déclaration de droits ou de biens"]],
  ["Conseils et planification",["Consultation fiscale (taux horaire)", "Planification de la rémunération (salaire ou dividendes)", "Planification fiscale de fin d’année", "Budget et prévisions financières", "États prévisionnels pour une demande de financement", "Préparation à la vente d’une entreprise (normalisation des résultats)", "Analyse d’un achat d’entreprise", "Roulement (T2057 / TP-518)", "Gel successoral et réorganisation", "Conseil au démarrage (choix de la structure)"]]];
const SVC_DEF=SVC_GROUPES.flatMap(([g,L])=>L.map(d=>({d,m:'',g})));
const INCORP={d:'Constitution d’une société par actions (Québec)',m:'',f:397,fd:'Frais du Registraire des entreprises — certificat de constitution'};
const SVC_GRP=d=>SVC_DEF.find(x=>x.d===d)?.g||(/constitution|incorporation/i.test(d)?'Sociétés':'');
const catalogue=()=>{if(!Array.isArray(PAR.services))return[...SVC_DEF,{...INCORP,g:'Sociétés'}];const vus=new Set([...(PAR.servicesVus||[]),...PAR.services.map(x=>x.d)]);
  return[...PAR.services.map(x=>({...x,g:x.g||SVC_GRP(x.d)})),...SVC_DEF.filter(x=>!vus.has(x.d))]};
/* Prix du catalogue (⚙ › Facturation) proposés dans le contrat : modifiables ensuite pour chaque client */
const CAT_MOTS={tdl:/tenue de livres/i,tps:/TPS/i,paie:/paie/i,releves:/T4|relevés? (de fin|T4)|RL-1/i,cnesst:/CNESST/i,compil:/compilation|états financiers/i,examen:/examen/i,regul:/régularisation|analyse des comptes/i,t2:/\bT2\b/i,t1:/\bT1\b/i,remun:/rémunération/i,req:/registraire|mise à jour annuelle/i,demarrage:/démarrage|inscription/i,repres:/horaire/i,conseil:/horaire/i};
const prixCat=id=>{const r=CAT_MOTS[id];const x=r&&catalogue().find(x=>r.test(x.d)&&+x.m>0);return x?+x.m:0};
const fnRow=()=>`<div class="row fnr" style="gap:8px;margin-top:6px"><select data-fl="s" style="width:230px" title="Service préétabli : remplit la description et le prix"><option value="">Service…</option>${(()=>{const C=catalogue(),gs=[...new Set(C.map(x=>x.g||'Autres services'))];return gs.map(g=>`<optgroup label="${esc(g)}">${C.map((x,i)=>[x,i]).filter(([x])=>(x.g||'Autres services')===g).map(([x,i])=>`<option value="${i}">${esc(x.d)}${x.m?' — '+fmt(+x.m)+({h:' l’heure',mois:' par mois',unite:' l’unité'}[x.u]||''):''}</option>`).join('')}</optgroup>`).join('')})()}${niveaux().filter(n=>+String(n.taux).replace(',','.')>0).length?`<optgroup label="Travaux à l’heure">${niveaux().filter(n=>+String(n.taux).replace(',','.')>0).map(n=>`<option value="h:${n.k}">${esc(n.nom)} — ${esc(n.taux)} $ l’heure</option>`).join('')}</optgroup>`:''}</select><input data-fl="d" placeholder="Description" style="flex:1"><input data-fl="m" placeholder="Montant" inputmode="decimal" style="width:120px"><label class="opt" style="margin:0;white-space:nowrap" title="Frais gouvernementaux refacturés tels quels : pas de TPS ni de TVQ"><input type="checkbox" data-fl="nt" style="width:auto"> <small>non taxable</small></label></div>`;

/* -- comptes clients -- */
function vCC(){const L=CLI.map(c=>{const fs=FAC.filter(f=>f.client_id===c.id&&f.statut!=='annulée'),imp=fs.filter(f=>['rejetée','à payer'].includes(f.statut)),enc=fs.filter(f=>['à prélever','transmise'].includes(f.statut));
    const vieux=imp.map(f=>f.mode==='autre'?f.echeance||f.date:f.date).sort()[0];return{c,imp:imp.reduce((s,f)=>s+ +f.total,0),enc:enc.reduce((s,f)=>s+ +f.total,0),paye:fs.filter(f=>f.statut==='payée'&&f.date.slice(0,4)===String(new Date().getFullYear())).reduce((s,f)=>s+ +f.total,0),vieux,a:acActif(c.id)}}).filter(x=>x.imp||x.enc||x.paye||x.a);
  const mensuel=ACCD.filter(a=>a.statut==='actif').reduce((s,a)=>s+ +a.montant,0),imp=L.reduce((s,x)=>s+x.imp,0);
  /* contrats envoyés avec débit préautorisé, pas encore signés : ce qui s'ajoutera aux prélèvements à la signature */
  const mtK=k=>+String(k.donnees?.dpaMontant||k.donnees?.forfait||0).replace(/\s/g,'').replace(',','.')||0;
  const kEnv=CTR.filter(k=>k.statut==='envoyé'&&k.donnees?.dpa),envM=kEnv.reduce((s,k)=>s+mtK(k),0);
  $('fvBody').innerHTML=`<div class="kpis"><div class="kpi"><b>${fmt(mensuel)}</b><span>Prélevé chaque mois par débit préautorisé (total des ententes, avant taxes)</span></div><div class="kpi"><b>${fmt(mensuel*12)}</b><span>Revenu annuel prévu des débits préautorisés (× 12 mois)</span></div><div class="kpi"><b>${fmt(envM)}</b><span>${kEnv.length} contrat(s) envoyé(s) avec débit préautorisé, pas encore signé(s) (par mois, avant taxes) · si tous signent : ${fmt(mensuel+envM)} par mois</span></div><div class="kpi"><b style="color:${imp?'var(--red)':'var(--navy)'}">${fmt(imp)}</b><span>À payer par les clients (factures envoyées et débits refusés)</span></div><div class="kpi"><b>${fmt(L.reduce((s,x)=>s+x.paye,0))}</b><span>Payé depuis le 1<sup>er</sup> janvier</span></div></div>
    <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Client</th><th>Débit préautorisé</th><th class="r">Prélèvement en cours</th><th class="r">À payer</th><th>Plus vieille facture à payer</th><th class="r">Payé cette année</th></tr></thead><tbody>${L.sort((a,b)=>b.imp-a.imp||a.c.nom.localeCompare(b.c.nom)).map(x=>{const j=x.vieux?Math.floor((Date.now()-new Date(x.vieux))/864e5):0;return `<tr><td><a href="#" data-cli="${x.c.id}">${esc(x.c.nom)}</a></td><td>${x.a?`<span class="pill ok">${fmt(x.a.montant)}/mois</span>`:x.c.type==='particulier'?'<span class="sub">—</span>':'<span class="pill">Aucun</span>'}</td><td class="r">${x.enc?fmt(x.enc):'—'}</td><td class="r">${x.imp?`<strong style="color:var(--red)">${fmt(x.imp)}</strong>`:'—'}</td><td>${x.vieux?`${dl(x.vieux)} <small class="sub">(${j} j)</small>`:'—'}</td><td class="r">${x.paye?fmt(x.paye):'—'}</td></tr>`}).join('')}</tbody></table></div>`}

/* -- paramètres -- */

/* --- factures envoyées par courriel : PDF + modes de paiement (Interac, carte via payer.html) --- */
async function nouveauClient(nom,courriel){const{data,error}=await sb.from('cc_clients').insert({nom,courriel,type:'particulier',statut:'actif',actif:false,tps_tvq:false,ouverture:jourISO()}).select().single();if(error)throw error;CLI.push(data);return data}
/* consultations de la facture par le client (lien du courriel ou portail) : preuves de réception */
const facVues=f=>consTag('facture',f.id,!!f.envoye_le);
const payInfo=f=>({interac:PAR.interac||'',interacNote:PAR.interacNote||'',carte:PAR.carte==='oui',lien:f.jeton?`${SITE}/payer.html?f=${f.jeton}`:''});
async function envoyerFacture(f,to,objet,texte){const c=CLI.find(x=>x.id===f.client_id)||{};to=to||c.courriel;if(!to)throw new Error('aucun courriel au dossier du client');
  const pay=payInfo(f),pdf=await F().facturePdf(f,c,pay);
  await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:objet||`Facture ${f.numero} — Boujrad CPA Inc.`,text:texte||F().courrielFacture(f,c,pay),attachments:[{filename:`Facture-${f.numero}.pdf`,content:pdf,contentType:'application/pdf'}]});
  await sb.from('cc_factures').update({envoye_le:instantISO()}).eq('id',f.id);await sb.from('cc_notes').insert({client_id:f.client_id,type:'courriel',texte:`Facture ${f.numero} (${fmt(f.total)}) envoyée à ${to}`,auteur:who()});
  await load();notify(`Facture ${f.numero} envoyée à ${to}`)}
/* Vérifier avant d'envoyer : la facture telle que le client la recevra, le courriel (destinataire modifiable, objet, message), puis « Envoyer ».
   Utilisée partout : facture créée par l'assistant IA, nouvelle facture, bouton « Envoyer » de la liste. Annuler = la facture reste créée, non envoyée. */
function dlgEnvoiFacture(f,o={}){return new Promise(fin=>{const c=CLI.find(x=>x.id===f.client_id)||{},pay=payInfo(f);
  let d=$('feDlg');if(!d){d=document.createElement('dialog');d.id='feDlg';d.style.cssText='max-width:1100px;width:calc(100% - 32px);border:0;border-radius:16px;padding:20px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 4px">Vérifier et envoyer la facture ${esc(f.numero||'')}</h2><p class="sub" style="margin:0 0 10px;font-size:14px">${esc(c.nom||'')} · total <strong>${fmt(f.total)}</strong>. Le PDF ci-dessous est joint au courriel.</p>
    <div style="display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;align-items:start">
      <iframe id="feF" sandbox="allow-same-origin" style="width:100%;height:560px;border:1px solid var(--line);border-radius:10px;background:#fff"></iframe>
      <div><label class="f"><b>À</b><input id="feTo" type="email" value="${esc(c.courriel||'')}" placeholder="courriel du client"></label>
        <label class="row" style="gap:6px;align-items:center;margin:6px 0 0;font-size:14px" id="feMajL" hidden><input type="checkbox" id="feMaj" checked> Enregistrer ce courriel dans la fiche du client</label>
        <label class="f" style="margin-top:8px"><b>Objet</b><input id="feS" value="${esc(o.objet||(c.langue==='en'?`Invoice ${f.numero} — Boujrad CPA Inc.`:`Facture ${f.numero} — Boujrad CPA Inc.`))}"></label>
        <label class="f" style="margin-top:8px"><b>Message</b><textarea id="feT" style="min-height:300px;font-size:14px">${esc(o.texte||F().courrielFacture(f,c,pay))}</textarea></label>
        <p class="sub" style="font-size:13px;margin:4px 0 0">La signature du cabinet est ajoutée automatiquement.</p>
        <div class="row" style="margin-top:10px;gap:8px"><button class="pri" id="feGo">Envoyer</button><button id="feX">Ne pas envoyer maintenant</button><span class="msg" id="feM"></span></div></div></div>`;
  $('feF').srcdoc=F().factureHtml(f,c);
  const maj=()=>{$('feMajL').hidden=$('feTo').value.trim().toLowerCase()===(c.courriel||'').toLowerCase()};$('feTo').oninput=maj;maj();
  $('feX').onclick=()=>{d.close();notify(`Facture ${f.numero} créée, non envoyée (bouton « Envoyer » dans Facturation)`);fin(false)};
  $('feGo').onclick=async()=>{const to=$('feTo').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)){$('feM').textContent='Courriel invalide.';return}$('feGo').disabled=true;$('feM').textContent='Envoi…';
    try{if(!$('feMajL').hidden&&$('feMaj').checked&&c.id){await sb.from('cc_clients').update({courriel:to}).eq('id',c.id);c.courriel=to}
      await envoyerFacture(f,to,$('feS').value.trim(),$('feT').value);d.close();fin(true)}
    catch(err){$('feM').textContent='Envoi impossible : '+(err.message||err);$('feGo').disabled=false}};
  d.showModal()})}
document.addEventListener('change',e=>{if(e.target.dataset?.fl==='s'&&String(e.target.value).startsWith('h:')){const n=niveaux().find(x=>x.k===e.target.value.slice(2)),r=e.target.closest('.fnr');if(!n||!r)return;
    const h=+String(prompt(`Nombre d’heures (${n.nom}, ${n.taux} $ l’heure)`,'1')||'0').replace(',','.')||0;if(!h){e.target.value='';return}const t=+String(n.taux).replace(',','.');
    r.querySelector('[data-fl=d]').value=`Travaux à l’heure — ${n.nom} : ${String(h).replace('.',',')} h à ${String(n.taux).replace('.',',')} $`;r.querySelector('[data-fl=m]').value=(Math.round(h*t*100)/100).toFixed(2).replace('.',',');return}
  if(e.target.dataset?.fl==='s'){const x=catalogue()[+e.target.value],r=e.target.closest('.fnr');if(x&&r){if(x.m&&(x.u==='h'||x.u==='unite')){const q=+String(prompt(x.u==='h'?`Nombre d’heures (${x.d}, ${String(x.m).replace('.',',')} $ l’heure)`:`Quantité (${x.d}, ${String(x.m).replace('.',',')} $ l’unité)`,'1')||'0').replace(',','.')||0;if(!q){e.target.value='';return}
      r.querySelector('[data-fl=d]').value=`${x.d} : ${String(q).replace('.',',')} ${x.u==='h'?'h':'×'} à ${String(x.m).replace('.',',')} $`;r.querySelector('[data-fl=m]').value=(Math.round(q*x.m*100)/100).toFixed(2).replace('.',',')}
    else{r.querySelector('[data-fl=d]').value=x.d;if(x.m)r.querySelector('[data-fl=m]').value=String(x.m).replace('.',',')}
    if(x.f){r.insertAdjacentHTML('afterend',fnRow());const r2=r.nextElementSibling;r2.querySelector('[data-fl=d]').value=x.fd||'Frais gouvernementaux';r2.querySelector('[data-fl=m]').value=String(x.f).replace('.',',');r2.querySelector('[data-fl=nt]').checked=true}}return}if(e.target.id==='fnC'){document.querySelectorAll('.fnNv').forEach(x=>x.hidden=e.target.value!=='__nouveau');if(e.target.value==='__nouveau'){$('fnM').value='autre'}}});
document.addEventListener('click',async e=>{const b=e.target.closest('button[data-fsend]');if(!b)return;const f=FAC.find(x=>x.id===b.dataset.fsend),c=CLI.find(x=>x.id===f?.client_id)||{};
  if(f)dlgEnvoiFacture(f)});
const catRow=x=>`${x?.g&&x.g!==catRow.g?`<h3 style="margin:14px 0 2px;font-size:14px;color:var(--mute)">${esc(catRow.g=x.g)}</h3>`:''}<div class="catr" data-g="${esc(x?.g||'')}" style="border-top:1px solid var(--line);padding:8px 0"><div class="row" style="gap:8px"><input data-cat="d" value="${esc(x?.d||'')}" placeholder="Description sur la facture" style="flex:1"><input data-cat="m" value="${esc(x?.m?String(x.m).replace('.',','):'')}" placeholder="Prix (avant taxes)" inputmode="decimal" style="width:150px"><select data-cat="u" style="width:130px" title="Comment ce prix s’applique">${[['','forfait'],['h','l’heure'],['mois','par mois'],['unite','par unité']].map(([k,l])=>`<option value="${k}"${(x?.u||'')===k?' selected':''}>${l}</option>`).join('')}</select><button class="sm" data-catdel title="Retirer">✕</button></div>
  <div class="row" style="gap:8px;margin-top:6px"><small class="sub" style="width:150px">+ frais non taxables</small><input data-cat="fd" value="${esc(x?.fd||'')}" placeholder="Description (ex. Frais du Registraire des entreprises)" style="flex:1"><input data-cat="f" value="${esc(x?.f?String(x.f).replace('.',','):'')}" placeholder="Montant" inputmode="decimal" style="width:150px"><span style="width:38px"></span></div>
  <div class="row" style="gap:8px;margin-top:6px;align-items:flex-start"><label class="opt" style="width:150px;margin:0" title="Le client peut commander ce service dans son portail"><input type="checkbox" data-cat="en"${x?.en?' checked':''}> <span>Offert en ligne</span></label><div class="catEn" style="flex:1;display:${x?.en?'grid':'none'};gap:6px"><input data-cat="dl" value="${esc(x?.dl||'')}" placeholder="Délai habituel (ex. 5 jours ouvrables)"><textarea data-cat="inc" rows="2" placeholder="Ce qui est inclus (vu par le client)">${esc(x?.inc||'')}</textarea><textarea data-cat="docs" rows="3" placeholder="Documents à fournir, un par ligne">${esc(x?.docs||'')}</textarea></div><span style="width:38px"></span></div></div>`;
/* taux horaires par niveau (annexe A du contrat, factures à l'heure) : par niveau, pas par nom; seul un titulaire de permis est au niveau « Associé, CPA » */
const NIV_DEF=[{k:'associe',nom:'Associé, CPA',taux:'175'},{k:'pro',nom:'Professionnel (candidat à la profession de CPA, comptable)',taux:'125'},{k:'tech',nom:'Technicien comptable',taux:'85'},{k:'admin',nom:'Soutien administratif',taux:'55'}];
const niveaux=()=>{const P=PAR.niveaux;return NIV_DEF.map(n=>({...n,...((Array.isArray(P)?P:[]).find(x=>x.k===n.k)||{})}))};
function vPar(){const p=PAR,i=(k,l,ph='',hint='')=>`<label class="f"><b>${l}</b><input data-par="${k}" value="${esc(p[k]||'')}">${hint?`<small class="sub">${hint}</small>`:''}</label>`;
  const e=emetteur();$('fvBody').innerHTML=`<h3 style="margin-top:0">Cabinet (sur les factures)</h3><p class="sub" style="font-size:14px">${esc(e.nom)} · ${esc(e.adresse)}, ${esc(e.ville)} · TPS ${esc(e.tps||'—')} · TVQ ${esc(e.tvq||'—')} · ${esc(e.courriel||'—')}<br>Ces renseignements se modifient dans <a href="intranet.html#parametres">Intranet › Paramètres du cabinet</a> (administrateurs).</p><div class="grid">${i('jour','Jour de prélèvement par défaut','1','Entre 1 et 28')}</div>
    <h3>Desjardins — retrait direct (débits préautorisés)</h3><p class="sub" style="font-size:14px">Ces renseignements vous sont remis par votre caisse lors de l’adhésion au service de retrait direct dans AccèsD Affaires.</p>
    <div class="grid">${i('organisme','Numéro d’organisme (10 chiffres)','0000000000','Remis par la caisse')}${i('nomCourt','Nom abrégé (15 caractères)','BOUJRAD CPA','Apparaît sur le relevé du client')}${i('nomLong','Nom complet (30 caractères)','BOUJRAD CPA INC.')}${i('transitRetour','Transit de votre caisse (5 chiffres)','','Compte où les montants sont déposés et les retours imputés')}${i('compteRetour','Numéro de folio (compte)','')}${i('codeEnt','Code de transaction — DPA d’entreprise','700','700 = DPA d’entreprise')}${i('codePers','Code de transaction — DPA personnel','','À confirmer avec Desjardins pour les particuliers')}</div>
    <h3>Paiement des factures (clients sans débit préautorisé)</h3><p class="sub" style="font-size:14px">Ces modes de paiement figurent dans le courriel de facture, sur la facture en PDF et sur la page de paiement du client.</p>
    <div class="grid">${i('interac','Courriel pour les virements Interac','paiement@boujradcpa.com','Adresse inscrite au dépôt automatique de votre banque')}${i('interacNote','Précision Interac (facultatif)','Dépôt automatique : aucune question de sécurité')}
    <label class="f"><b>Paiement par carte de crédit</b><select data-par="carte"><option value="non"${p.carte!=='oui'?' selected':''}>Non offert pour l’instant</option><option value="oui"${p.carte==='oui'?' selected':''}>Offert (Stripe configuré)</option></select><small class="sub">Exige un compte Stripe : voir les instructions dans la conversation.</small></label></div>
    <h3>Relances automatiques</h3><p class="sub" style="font-size:14px">Un courriel poli au client quand une facture envoyée n’est pas payée (modèles « Relance » dans ⚙ › Modèles de courriel), et un rappel aux 7 jours tant qu’une procuration MR-69 n’est pas signée ou qu’une autorisation ARC n’est pas confirmée. Chaque relance est notée dans le journal du client.</p>
    <div class="grid"><label class="f"><b>Relances des factures impayées</b><select data-rel="actif"><option value="oui"${(p.relances?.actif||'oui')!=='non'?' selected':''}>Oui</option><option value="non"${p.relances?.actif==='non'?' selected':''}>Non</option></select></label>
    ${[['j1','1re relance (jours après l’envoi)',7],['j2','2e relance',14],['j3','Dernier rappel',30]].map(([k,l,d])=>`<label class="f"><b>${l}</b><input data-rel="${k}" inputmode="numeric" value="${esc(String(p.relances?.[k]||d))}"></label>`).join('')}
    <label class="f"><b>Rappels des contrats à signer (chaque jour)</b><select data-rel="contrats"><option value="oui"${(p.relances?.contrats||'oui')!=='non'?' selected':''}>Oui</option><option value="non"${p.relances?.contrats==='non'?' selected':''}>Non</option></select></label><label class="f"><b>Rappels des procurations (MR-69, ARC)</b><select data-rel="procurations"><option value="oui"${(p.relances?.procurations||'oui')!=='non'?' selected':''}>Oui</option><option value="non"${p.relances?.procurations==='non'?' selected':''}>Non</option></select></label></div>
    <div class="row" style="margin-top:12px"><button class="pri" id="parSave">Enregistrer</button><span class="msg" id="parM"></span></div>
    <h3>Taux horaires par niveau</h3><p class="sub" style="font-size:14px">Repris à l’annexe A des contrats et pour les travaux facturés à l’heure. Le niveau de chaque personne se choisit dans ⚙ › Équipe et rôles. Seule une personne titulaire du permis de CPA peut être au niveau « Associé, CPA ».</p>
    <div class="grid">${niveaux().map(n=>`<label class="f"><b>${esc(n.nom)}</b><input data-niv="${n.k}" value="${esc(n.taux)}" inputmode="decimal" placeholder="$ l’heure"></label>`).join('')}</div>
    <h3>Représentant auprès des gouvernements</h3><p class="sub" style="font-size:14px">Ces identifiants s’affichent à vos clients <strong>connectés</strong> dans le portail (carte « Nous autoriser comme représentant »), jamais sur le site public.</p>
    <div class="grid">${[['ne','Numéro d’entreprise du cabinet (ARC)','123456789'],['idgroupe','ID Groupe (ARC, facultatif)','G12345'],['idrep','ID Rep (ARC, facultatif)','A1B2C3D'],['rq','No de représentant professionnel (Revenu Québec, interne)',''],['nomArc','Nom affiché par l’ARC quand le client entre notre numéro','Services professionnels Boujrad inc.']].map(([k,l,ph])=>`<label class="f"><b>${l}</b><input data-rep="${k}" value="${esc(REPR[k]||(k==='nomArc'?ph:''))}"${k==='nomArc'?' placeholder="'+esc(ph)+'"':''}></label>`).join('')}
    <label class="f"><b>Identifiant montré aux clients</b><select data-rep="affiche">${[['ne','Numéro d’entreprise'],['idgroupe','ID Groupe'],['idrep','ID Rep']].map(([k,l])=>`<option value="${k}"${(REPR.affiche||'ne')===k?' selected':''}>${l}</option>`).join('')}</select></label></div>
    <div class="row" style="margin-top:12px"><button class="pri" id="repSave">Enregistrer les identifiants</button><span class="msg" id="repM"></span></div>
    <div class="card" style="box-shadow:none;border:1px dashed var(--line);margin-top:12px"><h3 style="margin-top:0">Fichier d’essai Desjardins</h3>
    <p class="sub" style="font-size:13px;margin:4px 0 8px">Avant le premier vrai fichier, Desjardins doit valider le format. Ce bouton crée un fichier d’essai avec vos paramètres enregistrés : sur le compte d’un client qui a signé un accord de débits préautorisés (par exemple Top Marquage), et/ou sur le compte du cabinet. Rien n’est enregistré : aucune facture, aucun lot, le numéro de fichier n’est pas consommé. Envoyez-le au soutien Desjardins (retrait direct / AccèsD Affaires) en précisant que c’est un <strong>fichier d’essai</strong> à valider, pas à traiter.</p>
    <div class="row" style="gap:8px;align-items:flex-end;flex-wrap:wrap"><div style="flex-basis:100%"><b style="font-size:14px">Comptes à débiter (un débit par compte coché)</b><div style="margin-top:4px;line-height:1.9"><label style="display:block"><input type="checkbox" data-essa="" checked> Compte du cabinet (Boujrad CPA, ${esc(PAR.transitRetour||'')}-${esc(PAR.compteRetour||'')})</label>${ACCD.filter(a=>a.statut!=='annulé').map(a=>{const c=CLI.find(x=>x.id===a.client_id);return{a,n:c?.nom||a.titulaire}}).sort((x,y)=>(/top\s*marquage/i.test(y.n)-/top\s*marquage/i.test(x.n))||x.n.localeCompare(y.n)).map(({a,n})=>`<label style="display:block"><input type="checkbox" data-essa="${a.id}"${/top\s*marquage/i.test(n)?' checked':''}> ${esc(n)} — compte se terminant par ${esc(String(a.compte).slice(-3))} (${a.categorie==='personnel'?'personnel':'entreprise'})</label>`).join('')}</div></div><label class="f" style="width:110px"><b>Montant ($)</b><input id="essMt" value="5,00"></label><label class="f" style="width:170px"><b>Date du prélèvement</b><input type="date" id="essD" value="${new Date(Date.now()+7*864e5).toLocaleDateString('fr-CA')}"></label><button class="sm pri" id="essGo">Créer le fichier d’essai</button></div>
    <div id="essM" class="msg ${ESSM[1]||''}" style="margin-top:8px">${ESSM[0]||''}</div></div>
    <details id="catBox"${window.__catOpen?' open':''} ontoggle="window.__catOpen=this.open" style="margin-top:18px;border-top:1px solid var(--line);padding-top:10px"><summary style="cursor:pointer;font-weight:700;font-size:17px">Services préétablis (${catalogue().length}) — prix des services pour « Nouvelle facture »</summary>
    <p class="sub" style="font-size:14px">Vos services et leurs prix habituels. Dans « Nouvelle facture », choisissez le service : la description et le montant se remplissent (modifiables). Laissez le montant vide s’il varie. Choisissez <strong>l’heure</strong> ou <strong>par unité</strong> pour un service facturé au temps ou à la quantité : la facture demande alors le nombre d’heures ou la quantité et calcule le montant.</p><p class="sub" style="font-size:14px">Cochez <strong>Offert en ligne</strong> pour qu’un service puisse être commandé dans le portail client et sur la page publique <a href="services.html" target="_blank">Services en ligne</a>. Avec un prix au forfait, le client accepte le devis et enregistre sa carte, débitée seulement à la livraison. Sans prix, ou avec un prix à l’heure, le service est « sur évaluation » (le taux est affiché) : le client décrit sa demande et vous lui envoyez un prix (onglet Commandes).</p>
    <div id="catL">${(catRow.g='',(()=>{const C=catalogue(),gs=[...new Set(C.map(x=>x.g||''))];return gs.flatMap(g=>C.filter(x=>(x.g||'')===g)).map(x=>catRow(x)).join('')})())}</div><div class="row" style="gap:8px;margin-top:6px"><button class="sm" id="catAdd">+ Service</button><button class="sm" id="catEnDef" title="Coche « Offert en ligne » pour une vingtaine de services courants et remplit le délai, ce qui est inclus et les documents à fournir">Proposer les services en ligne courants</button><button class="pri" id="catSave">Enregistrer les services</button><span class="msg" id="catM"></span></div>
    </details>`}

/* -- fiche client : facturation -- */
function fFact(){const c=EDIT,a=acOf(c.id),fs=FAC.filter(f=>f.client_id===c.id).sort((x,y)=>(y.numero||'').localeCompare(x.numero||'')),imp=fs.filter(f=>['rejetée','à payer'].includes(f.statut)).reduce((s,f)=>s+ +f.total,0);
  const t=a?F().taxes(a.montant):null;
  $('fBody').innerHTML=`<h3 style="margin-top:0">Accord de débits préautorisés</h3>${a?`<div class="info"><div class="row" style="justify-content:space-between"><div><span class="pill ${a.statut==='actif'?'ok':'r'}">${esc(a.statut)}</span> <strong>${fmt(a.montant)}</strong> + taxes = <strong>${fmt(t.total)}</strong> le ${a.jour}${a.jour===1?'er':'e'} de chaque mois, à compter du ${dl(a.debut)}</div></div>
      <div style="margin-top:6px">Titulaire : ${esc(a.titulaire)} · Institution ${esc(a.institution)} · Transit ${esc(a.transit)} · Compte <span id="acNo">•••${esc(String(a.compte).slice(-3))}</span> <button class="sm" data-acshow="${a.id}">Afficher</button></div>
      <small class="sub">${a.source==='papier'?'Accord papier':'Signé dans le portail'}${a.signe_le?` le ${dl(a.signe_le)} par ${esc(a.signe_nom||'')}`:''} · DPA ${esc(a.categorie)}${a.renonce_preavis?' · renonciation au préavis de 10 jours':''}${a.specimen?.path?` · <a href="#" data-file="${esc(a.specimen.path)}">spécimen de chèque</a>`:''}</small>
      <div class="row" style="gap:6px;margin-top:8px">${a.statut==='actif'?`<button class="sm" data-acst="${a.id}" data-v="suspendu">Suspendre</button>`:''}${a.statut==='suspendu'?`<button class="sm" data-acst="${a.id}" data-v="actif">Réactiver</button>`:''}${a.statut!=='annulé'?`<button class="sm danger" data-acst="${a.id}" data-v="annulé">Annuler l’accord (révocation)</button>`:''}</div></div>`:'<p class="sub">Aucun accord. Il se signe avec le contrat dans le portail (contrat avec « Paiement par débits préautorisés »), ou saisissez ci-dessous un accord signé sur papier.</p>'}
    <details class="fold" style="margin-top:10px"${a?'':' open'}><summary><span>${a?'Remplacer par un accord papier':'Saisir un accord signé sur papier'}</span></summary><div class="grid" style="margin-top:8px">
      <label class="f"><b class="req">Titulaire du compte</b><input id="apT" value="${esc(c.nom)}"></label><label class="f"><b class="req">Institution (3 chiffres)</b><input id="apI" maxlength="3"></label><label class="f"><b class="req">Transit (5 chiffres)</b><input id="apR" maxlength="5"></label><label class="f"><b class="req">Compte</b><input id="apC" maxlength="12"></label>
      <label class="f"><b class="req">Montant mensuel avant taxes</b><input id="apM" inputmode="decimal"></label><label class="f"><b>Jour du mois</b><input id="apJ" value="${esc(PAR.jour||'1')}"></label><label class="f"><b>Premier prélèvement</b><input id="apD" type="date" value="${prochainJour(+(PAR.jour||1))}"></label><label class="f"><b>Date de signature</b><input id="apS" type="date" value="${jourISO()}"></label></div>
      <label class="opt"><input type="checkbox" id="apP"> <span>Le client a renoncé au préavis de 10 jours avant le premier prélèvement</span></label><div class="row" style="margin-top:8px"><button class="pri" id="apGo">Enregistrer l’accord</button><span class="msg" id="apMsg"></span></div></details>
    <div class="row" style="justify-content:space-between;margin-top:18px"><h3 style="margin:0">Factures${imp?` · <span style="color:var(--red)">impayé ${fmt(imp)}</span>`:''}</h3><div class="row" style="gap:6px">${fs.some(f=>!['annulée','à approuver'].includes(f.statut))?`<button class="sm" data-ecv="${c.id}">État de compte</button><button class="sm" data-ecm="${c.id}">Envoyer l’état de compte</button>`:''}<button class="pri" data-fnew="${c.id}">+ Nouvelle facture</button></div></div><div id="fnBox"></div><div class="scroll" style="margin-top:8px">${facTable(fs)}</div>`}
/* État de compte : factures des 12 derniers mois et toutes les impayées, solde à payer; à imprimer (PDF) ou à envoyer par courriel */
const IMPAYE=['à payer','rejetée','à prélever','transmise'];
function ecLignes(c){const lim=new Date(Date.now()-365*864e5).toLocaleDateString('fr-CA');return FAC.filter(f=>f.client_id===c.id&&!['annulée','à approuver'].includes(f.statut)&&(f.date>=lim||IMPAYE.includes(f.statut))).sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.numero).localeCompare(String(b.numero)))}
const ecSolde=L=>L.filter(f=>['à payer','rejetée'].includes(f.statut)).reduce((s,f)=>s+ +f.total,0);
function ecHtml(c){const L=ecLignes(c),e=emetteur(),auj=new Date().toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}),sol=ecSolde(L);
  const etat=f=>f.statut==='payée'?`Payée${f.paye_le?' le '+dl(f.paye_le):''}`:['à prélever','transmise'].includes(f.statut)?'Prélèvement prévu':f.statut==='rejetée'?'Débit refusé : à payer':'À payer';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>État de compte — ${esc(c.nom)}</title><style>body{font:13px/1.5 Arial,sans-serif;color:#0b1626;margin:40px}h1{font-size:22px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{padding:7px 8px;border-bottom:1px solid #d5deeb;text-align:left}th{background:#f1f4f8}.r{text-align:right}.tot td{font-weight:700;border-top:2px solid #0b1626;border-bottom:0}.top{display:flex;justify-content:space-between;gap:20px;border-bottom:3px solid #c99d45;padding-bottom:14px}</style></head><body>
  <div class="top"><div><strong>${esc(e.nom)}</strong><br>${esc(e.adresse)}<br>${esc(e.ville)}${e.courriel?'<br>'+esc(e.courriel):''}</div><div style="text-align:right"><h1>État de compte</h1>Au ${auj}</div></div>
  <p style="margin-top:16px"><strong>${esc(c.nom)}</strong>${c.adresse?'<br>'+esc(c.adresse):''}${c.ville?'<br>'+esc(c.ville):''}</p>
  <table><thead><tr><th>Date</th><th>Facture</th><th>Description</th><th class="r">Montant</th><th>État</th></tr></thead><tbody>${L.map(f=>`<tr><td>${dl(f.date)}</td><td>${esc(f.numero||'')}</td><td>${esc((f.lignes||[]).map(l=>l.description).join(', ').slice(0,80))}</td><td class="r">${fmt(f.total)}</td><td>${etat(f)}</td></tr>`).join('')||'<tr><td colspan="5">Aucune facture.</td></tr>'}
  <tr class="tot"><td colspan="3">Solde à payer</td><td class="r">${fmt(sol)}</td><td></td></tr></tbody></table>
  ${sol?`<p style="margin-top:16px">Payez en ligne (carte de crédit ou Interac) à partir du lien de chaque facture${PAR.interac?`, ou par virement Interac à ${esc(PAR.interac)} en indiquant le numéro de facture`:''}.</p>`:'<p style="margin-top:16px">Merci, votre compte est à jour.</p>'}</body></html>`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ecv],[data-ecm]');if(!b)return;const c=CLI.find(x=>x.id===(b.dataset.ecv||b.dataset.ecm));if(!c)return;
  if(b.dataset.ecv){kPrint(ecHtml(c));return}
  const L=ecLignes(c).filter(f=>['à payer','rejetée'].includes(f.statut)),sol=ecSolde(L);
  const liste=L.map(f=>`• Facture ${f.numero} du ${dl(f.date)} : ${fmt(f.total)}${payInfo(f).lien?` — payer : ${payInfo(f).lien}`:''}`).join('\n')||'• Aucune facture à payer';
  await dlgCourriel(c,'etat_compte',{liste,montant:fmt(sol)},{titre:'Envoyer l’état de compte',sous:`solde ${fmt(sol)}`})});

/* ---------- événements : facturation ---------- */
document.addEventListener('change',e=>{const t=e.target;if(t.id==='fdD'){FD=t.value;vPrel()}});
document.addEventListener('click',async e=>{const a=e.target.closest('a[data-acshow]');const b=e.target.closest('button');if(!b)return;const ds=b.dataset;
  if(ds.fv){FV=ds.fv;rFact();return}
  if(ds.ff){FF=ds.ff;vFac();return}
  if(b.id==='fdFac'){b.disabled=true;await creerFactures();return}
  if(b.id==='fdGen'){b.disabled=true;await genererFichier();return}
  if(ds.ldl){const l=LOTS.find(x=>x.id===ds.ldl);telecharger(`DPA-Desjardins-${String(l.numero_fichier).padStart(4,'0')}-${l.date_prelevement}.txt`,l.contenu);return}
  if(ds.lst){const l=LOTS.find(x=>x.id===ds.lst),v=ds.v;
    if(v==='annulé'&&!confirm('Annuler ce fichier? Les factures redeviennent « à prélever ». Ne le faites que si le fichier n’a pas été traité par Desjardins.'))return;
    if(v==='traité'&&!confirm(`Confirmer que les prélèvements du ${dl(l.date_prelevement)} ont été reçus? Les factures passent à « payée ». Marquez ensuite les débits refusés, s’il y a lieu.`))return;
    await sb.from('cc_lots_dpa').update({statut:v}).eq('id',l.id);
    if(v==='traité')await sb.from('cc_factures').update({statut:'payée',paye_le:l.date_prelevement}).eq('lot_id',l.id).eq('statut','transmise');
    if(v==='annulé')await sb.from('cc_factures').update({statut:'à prélever',lot_id:null}).eq('lot_id',l.id).eq('statut','transmise');
    await load();notify({transmis:'Fichier marqué comme transmis',traité:'Prélèvements reçus : factures payées',annulé:'Fichier annulé'}[v]);return}
  if(ds.fprint){const f=FAC.find(x=>x.id===ds.fprint);kPrint(F().factureHtml(f,CLI.find(c=>c.id===f.client_id)||{}));return}
  if(ds.fst){const f=FAC.find(x=>x.id===ds.fst),v=ds.v;
    if(v==='annulée'&&!confirm(`Annuler la facture ${f.numero}?`))return;
    const up={statut:v};if(v==='payée')up.paye_le=jourISO();if(v==='à prélever')up.lot_id=null;
    await sb.from('cc_factures').update(up).eq('id',f.id);
    if(v==='rejetée')await sb.from('cc_taches').insert({client_id:f.client_id,titre:`Débit refusé — facture ${f.numero} (${fmt(f.total)})`,details:'Communiquer avec le client, confirmer son compte, puis cliquer sur « Reprélever » dans la facture.',echeance:new Date(Date.now()+3*864e5).toLocaleDateString('fr-CA'),priorite:'haute'});
    await load();notify({payée:'Facture marquée payée',rejetée:'Débit refusé : une tâche de relance a été créée',annulée:'Facture annulée','à prélever':'Facture remise au prochain prélèvement'}[v]);return}
  if('fnew' in ds){$('fnBox').innerHTML=facForm(ds.fnew||CLI[0]?.id);return}
  if(b.id==='fnAdd'){$('fnL').insertAdjacentHTML('beforeend',fnRow());return}
  if(b.id==='fnX'){$('fnBox').innerHTML='';return}
  if(b.id==='fnGo'){const lignes=[...document.querySelectorAll('.fnr')].map(r=>({description:r.querySelector('[data-fl=d]').value.trim(),montant:F().r2(parseFloat(r.querySelector('[data-fl=m]').value.replace(/\s/g,'').replace(',','.'))||0),...(r.querySelector('[data-fl=nt]')?.checked?{nt:true}:{})})).filter(l=>l.description&&l.montant);
    if(!lignes.length){$('fnMsg').textContent='Ajoutez au moins une ligne avec un montant.';return}let cid=$('fnC').value;const m=$('fnM').value;
    if(cid==='__nouveau'){const nom=$('fnNom').value.trim(),mail=$('fnMail').value.trim();if(!nom||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)){$('fnMsg').textContent='Inscrivez le nom et un courriel valide du nouveau client.';return}
      try{cid=(await nouveauClient(nom,mail)).id}catch(err){$('fnMsg').textContent=err.message;return}}
    if(m==='dpa'&&!acActif(cid)){$('fnMsg').textContent='Ce client n’a pas d’accord de DPA actif : choisissez « Virement ou autre ».';return}
    const t=F().taxesL(lignes,$('fnT').checked);b.disabled=true;
    const{error}=await sb.from('cc_factures').insert({client_id:cid,lignes,...t,mode:m,statut:m==='dpa'?'à prélever':'à payer',echeance:m==='autre'?$('fnE').value||null:null,emetteur:emetteur(),note:$('fnN').value.trim()||null,date:jourISO()});
    if(error){$('fnMsg').textContent=error.message;b.disabled=false;return}const envoyer=$('fnSend')?.checked&&m==='autre';await load();
    if(envoyer){const f=FAC.filter(x=>x.client_id===cid).sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''))[0];if(f)dlgEnvoiFacture(f)}else notify('Facture créée');return}
  if(b.id==='repSave'){const v={};document.querySelectorAll('[data-rep]').forEach(i=>v[i.dataset.rep]=i.value.trim());const{error}=await sb.from('cc_parametres').upsert({cle:'representant',valeur:v,updated_at:instantISO()});$('repM').textContent=error?error.message:'Enregistré : vos clients le voient dans leur portail.';if(!error)REPR=v;return}
  if(b.id==='catEnDef'){const D=window.EN_LIGNE_DEF||{};let n=0;document.querySelectorAll('.catr').forEach(r=>{const x=D[r.querySelector('[data-cat=d]').value.trim()],k=r.querySelector('[data-cat=en]');if(!x||!k||k.checked)return;k.checked=true;k.dispatchEvent(new Event('change',{bubbles:true}));n++});
    $('catM').textContent=n?`${n} service(s) cochés « Offert en ligne ». Inscrivez leurs prix (vide = sur évaluation), puis enregistrez.`:'Les services courants sont déjà cochés.';return}
  if(b.id==='catAdd'){$('catL').insertAdjacentHTML('beforeend',catRow());return}
  if(b.dataset.catdel!==undefined){b.closest('.catr').remove();return}
  if(b.id==='catSave'){const n=(r,k)=>F().r2(+(r.querySelector(`[data-cat=${k}]`)?.value||'').replace(/\s/g,'').replace(',','.'))||'';const L=[...document.querySelectorAll('.catr')].map(r=>({d:r.querySelector('[data-cat=d]').value.trim(),m:n(r,'m'),...(r.dataset.g?{g:r.dataset.g}:{}),...(r.querySelector('[data-cat=u]')?.value?{u:r.querySelector('[data-cat=u]').value}:{}),...(n(r,'f')?{f:n(r,'f'),fd:r.querySelector('[data-cat=fd]').value.trim()||'Frais gouvernementaux'}:{}),...(r.querySelector('[data-cat=en]')?.checked?{en:true,dl:r.querySelector('[data-cat=dl]').value.trim(),inc:r.querySelector('[data-cat=inc]').value.trim(),docs:r.querySelector('[data-cat=docs]').value.trim()}:{})})).filter(x=>x.d);
    const v={...PAR,services:L,servicesVus:[...new Set([...(PAR.servicesVus||[]),...SVC_DEF.map(x=>x.d)])]};const{error}=await sb.from('cc_parametres').upsert({cle:'facturation',valeur:v,updated_at:instantISO()});$('catM').textContent=error?error.message:'Enregistré.';if(!error){PAR=v;notify('Services préétablis enregistrés')}return}
  if(b.id==='parSave'){const v={...PAR};document.querySelectorAll('[data-par]').forEach(i=>v[i.dataset.par]=i.value.trim());const rl={...(PAR.relances||{})};document.querySelectorAll('[data-rel]').forEach(i=>rl[i.dataset.rel]=i.value.trim());if(document.querySelector('[data-rel]'))v.relances=rl;if(document.querySelector('[data-niv]'))v.niveaux=niveaux().map(n=>({k:n.k,nom:n.nom,taux:(document.querySelector(`[data-niv="${n.k}"]`)?.value||'').trim()}));
    if(v.organisme&&!/^\d{10}$/.test(v.organisme)){$('parM').textContent='Le numéro d’organisme doit avoir 10 chiffres.';return}
    const{error}=await sb.from('cc_parametres').upsert({cle:'facturation',valeur:v,updated_at:instantISO()});$('parM').textContent=error?error.message:'Enregistré.';if(!error){PAR=v;notify('Paramètres de facturation enregistrés')}return}
  if(ds.acshow){const a=ACCD.find(x=>x.id===ds.acshow);$('acNo').textContent=(await dpaComptes()).get(a.id)??a.compte;b.remove();return}
  if(ds.acst){const v=ds.v;if(v==='annulé'&&!confirm('Annuler l’accord de DPA? Aucun prélèvement ne sera plus fait pour ce client.'))return;
    await sb.from('cc_dpa_accords').update({statut:v,...(v==='annulé'?{annule_le:instantISO()}:{})}).eq('id',ds.acst);await load();return}
  if(b.id==='apGo'){const g=id=>$(id).value.trim(),m=parseFloat(g('apM').replace(',','.')),j=parseInt(g('apJ'))||1;
    if(!/^\d{3}$/.test(g('apI'))||!/^\d{5}$/.test(g('apR'))||!/^[\d-]{5,12}$/.test(g('apC'))||!(m>0)||j<1||j>28){$('apMsg').textContent='Vérifiez : institution 3 chiffres, transit 5 chiffres, compte 5 à 12 chiffres, montant et jour (1 à 28).';$('apMsg').className='msg err';return}
    if(!confirm('Enregistrer cet accord? L’accord actif actuel, s’il y en a un, sera remplacé.'))return;
    await sb.from('cc_dpa_accords').update({statut:'annulé',annule_le:instantISO(),note:'Remplacé'}).eq('client_id',EDIT.id).eq('statut','actif');
    const{error}=await sb.from('cc_dpa_accords').insert({client_id:EDIT.id,categorie:EDIT.type==='particulier'?'personnel':'entreprise',titulaire:g('apT'),institution:g('apI'),transit:g('apR'),compte:g('apC'),montant:m,jour:j,debut:g('apD'),renonce_preavis:$('apP').checked,signe_le:g('apS')+'T12:00:00',signe_nom:g('apT'),source:'papier',statut:'actif'});
    if(error){$('apMsg').textContent=error.message;return}await load();notify('Accord de débits préautorisés enregistré');return}});

/* ---------- demandes de service : questionnaire en ligne (recommandé) ou courriel avec la liste ---------- */
let DTC='',DTM='incorporation',DTE=false,MOV={},DTQ=true,DTV=null,DTF='';
const QL=()=>window.QUEST?.liste||{},enLigne=()=>DTQ&&!!QL()[DTM],LIEN='{LIEN DU QUESTIONNAIRE}';
const SST={'envoyée':['g','Envoyé, pas encore ouvert'],'en cours':['g','En cours de remplissage'],'reçue':['ok','Reçu — à traiter'],'traitée':['','Traité'],'annulée':['','Annulé']};
const svcUrl=s=>`${SITE}/portail.html?service=${s.jeton}`;
const invTexte=(c,code)=>{const lien=`${SITE}/portail.html?invite=${code}`;if(c?.langue==='en')return `Hello,\n\nYour Business space for ${c.nom} is ready on the Boujrad CPA Inc. client portal. You will be able to upload your documents, view your returns and the amounts to pay, and write to us.\n\n1. Open ${lien}\n2. Create your account (or sign in).\n3. Your invitation code: ${code}\n\nBest regards,\nBoujrad CPA Inc.`;return `Bonjour,\n\nVotre espace Entreprise pour ${c.nom} est prêt sur le portail client de Boujrad CPA Inc. Vous pourrez y déposer vos documents, consulter vos déclarations et les montants à payer, et nous écrire.\n\n1. Ouvrez ${lien}\n2. Créez votre compte (ou connectez-vous).\n3. Votre code d’invitation : ${code}\n\nCordialement,\nBoujrad CPA Inc.`};
const svcRappelTexte=(s,ct,lg)=>lg==='en'?`Hello${ct?' '+ct:''},

A quick reminder: your questionnaire “${s.titre}” is not finished yet. You can complete it and upload the requested documents in your client portal:

${svcUrl(s)}

The answers you already entered are saved.

Best regards,

Boujrad CPA Inc.`:`Bonjour${ct?' '+ct:''},

Petit rappel : votre questionnaire « ${s.titre} » n’est pas encore terminé. Vous pouvez le remplir et déposer les pièces demandées dans votre portail client :

${svcUrl(s)}

Vos réponses déjà saisies sont conservées.

Cordialement,

Boujrad CPA Inc.`;
function dtBody(){const m=window.MODELES.liste.find(x=>x.id===DTM),c=CLI.find(x=>x.id===DTC);
  if(enLigne())return{sujet:`${QL()[DTM].nom} — questionnaire à remplir${c?` — ${c.nom}`:''}`,texte:window.QUEST.courriel(DTM,c,LIEN)};
  const o=MOV[DTM];if(o)return{sujet:o.sujet,texte:o.corps.replace('{CONTACT}',c?.contact?' '+c.contact:'')};return{sujet:m.sujet+(c?` — ${c.nom}`:''),texte:window.MODELES.texte(m,c)}}
async function rDt(){if(!window.MODELES){$('tdt').innerHTML='<div class="card"><p class="msg err">Modèles indisponibles.</p></div>';return}
  if(DTV){const s=SVC.find(x=>x.id===DTV);if(s)return rSvc(s);DTV=null}
  const{data}=await sb.from('cc_parametres').select('valeur').eq('cle','modeles').maybeSingle();MOV=data?.valeur||{};
  const c=CLI.find(x=>x.id===DTC),b=dtBody(),q=!!QL()[DTM];DTE=false;
  if(!DTF)DTF=SVC.some(x=>x.statut==='reçue')?'recues':'attente';
  const LS=SVC.filter(x=>DTF==='toutes'||(DTF==='attente'?['envoyée','en cours'].includes(x.statut):DTF==='recues'?x.statut==='reçue':x.statut==='traitée')),nom=x=>CLI.find(k=>k.id===x.client_id)?.nom||x.contact||x.courriel||'—';
  $('tdt').innerHTML=`<div class="card" id="svList"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Questionnaires envoyés</h2><div class="row">${[['recues','Reçus à traiter',SVC.filter(x=>x.statut==='reçue').length],['attente','En attente du client',SVC.filter(x=>['envoyée','en cours'].includes(x.statut)).length],['traites','Traités'],['toutes','Tous']].map(([k,l,n])=>`<button class="sm${DTF===k?' pri':''}" data-svf="${k}">${l}${n?` (${n})`:''}</button>`).join('')}</div></div>
    <div class="scroll"><table style="margin-top:10px"><thead><tr><th>Envoyé le</th><th>Client</th><th>Service</th><th>Statut</th><th></th></tr></thead><tbody>${LS.map(x=>`<tr${x.statut==='reçue'&&!x.vu?' style="background:#e6f5ec"':''}><td style="white-space:nowrap">${dl(x.created_at)}</td><td><strong>${esc(nom(x))}</strong><br><small class="sub">${esc(x.courriel||'')}</small></td><td>${esc(x.titre)}</td>
      <td><span class="pill ${SST[x.statut][0]}">${SST[x.statut][1]}</span>${x.statut==='reçue'&&!x.vu?' <span class="pill r">Nouveau</span>':''}${x.recu_le?`<br><small class="sub">Reçu le ${dl(x.recu_le)}</small>`:x.relance_le?`<br><small class="sub">Relancé le ${dl(x.relance_le)}</small>`:''}</td>
      <td style="white-space:nowrap">${['reçue','traitée'].includes(x.statut)?`<button class="sm pri" data-svv="${x.id}">Voir les réponses</button>`:['envoyée','en cours'].includes(x.statut)?`<button class="sm" data-svr="${x.id}">Relancer</button> <button class="sm" data-svl="${x.id}">Copier le lien</button> <button class="sm danger" data-svx="${x.id}">Annuler</button>`:''}</td></tr>`).join('')||'<tr><td colspan="5" class="sub">Aucun questionnaire.</td></tr>'}</tbody></table></div></div>
    <div class="card"><h2>Nouvelle demande au client</h2><p class="sub" style="font-size:14px">Choisissez le service et le client. Avec le questionnaire en ligne, le client reçoit un lien sécurisé vers son portail : il répond aux questions et dépose les pièces au même endroit, et vous êtes avisé dès qu’il a terminé.</p>
    <div class="grid"><label class="f"><b>Service</b><select id="dtM">${window.MODELES.liste.map(m=>`<option value="${m.id}"${m.id===DTM?' selected':''}>${esc(m.nom)}${QL()[m.id]?'':' (courriel seulement)'}</option>`).join('')}</select></label>
      <label class="f"><b>Client</b><select id="dtC"><option value="">— Pas encore client (courriel libre) —</option>${CLI.filter(x=>(x.statut||'actif')!=='inactif').map(x=>`<option value="${x.id}"${x.id===DTC?' selected':''}>${esc(x.nom)}</option>`).join('')}</select></label>
      <label class="f"><b class="req">Courriel</b><input id="dtE" type="email" value="${esc(c?.courriel||'')}"></label></div>
    ${q?`<div class="row" style="margin-top:10px;gap:4px 22px"><label class="opt"><input type="radio" name="dtq" value="1"${DTQ?' checked':''}> <span><strong>Questionnaire en ligne dans le portail</strong> (recommandé)</span></label><label class="opt"><input type="radio" name="dtq" value="0"${DTQ?'':' checked'}> <span>Courriel avec la liste, à nous retourner</span></label></div>`:''}
    <label class="f" style="margin-top:10px"><b>Objet</b><input id="dtS" value="${esc(b.sujet)}"></label>
    <label class="f" style="margin-top:10px"><b>Message</b><textarea id="dtT" style="min-height:${enLigne()?300:420}px;font-size:14px;line-height:1.5">${esc(b.texte)}</textarea></label>
    ${enLigne()?`<p class="sub" style="font-size:13px;margin:6px 0 0">${esc(LIEN)} sera remplacé à l’envoi par un lien sécurisé propre à cette demande.</p>`:''}
    <div class="row" style="margin-top:10px"><button class="pri" id="dtGo">${enLigne()?'Envoyer le questionnaire':'Envoyer'}</button>${enLigne()?'':`<button id="dtCp">Copier le message</button><button class="sm" id="dtSv">Enregistrer ce texte comme modèle</button>${MOV[DTM]?'<button class="sm" id="dtRs">Revenir au modèle d’origine</button>':''}`}<span class="msg" id="dtMsg"></span></div>
    <p class="sub" style="font-size:13px">Le courriel part de admin@boujradcpa.com avec la signature du cabinet. Pour un client existant, l’envoi est noté dans son journal et une tâche de suivi est créée pour dans 7 jours.</p></div>`;
  if(location.hash==='#services'){history.replaceState(null,'',location.pathname);$('svList')?.scrollIntoView()}}

/* --- réponses reçues --- */
async function rSvc(s){if(!s.vu&&s.statut==='reçue'){s.vu=true;sb.from('cc_services').update({vu:true}).eq('id',s.id).then(()=>badge())}
  const cl=CLI.find(x=>x.id===s.client_id),n=(s.fichiers||[]).length;
  $('tdt').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><button class="sm" data-svb>← Tous les questionnaires</button><div class="row" style="gap:6px">
    ${cl?`<a href="#" data-cli="${cl.id}" class="sm" style="align-self:center">Fiche de ${esc(cl.nom)}</a>`:'<button class="sm pri" data-svcli>Créer la fiche client</button>'}
    ${s.statut==='reçue'?'<button class="sm pri" data-svt>Marquer comme traité</button>':s.statut==='traitée'?'<button class="sm" data-svat>Remettre « à traiter »</button>':''}
    <button class="sm" data-svo>Rouvrir pour le client</button><button class="sm" data-svp>Imprimer ou PDF</button></div></div>
    <h2 style="margin-bottom:4px">${esc(s.titre)}</h2><p class="sub" style="margin-top:0">${esc(cl?.nom||s.contact||'')} ${esc(s.courriel||'')} · reçu le ${dl(s.recu_le)} · ${n} document${n>1?'s':''} · <span class="pill ${SST[s.statut][0]}">${SST[s.statut][1]}</span></p>
    ${!cl?'<div class="info" style="margin-bottom:10px">Futur client : « Créer la fiche client » remplit sa fiche à partir des réponses et lui donne accès à son entreprise dans le portail (avec le même compte).</div>':''}
    <div id="svR">${window.QUEST.resumeHtml(s.service,s.reponses||{},s.fichiers||[],esc)}</div><div class="msg" id="svM"></div></div>`}
function svcPrint(s){const h=$('svR').innerHTML.replace(/<button[^>]*>([^<]*)<\/button>/g,'$1');const w=window.open('','_blank');if(!w)return;
  w.document.write(`<!DOCTYPE html><html lang="fr-CA"><head><meta charset="utf-8"><title>${esc(s.titre)}</title><style>body{font:11pt/1.45 Arial,sans-serif;max-width:760px;margin:30px auto;color:#111}h1{font-size:16pt}h3{margin:18px 0 6px;font-size:12pt;border-bottom:1px solid #999}table{width:100%;border-collapse:collapse}th{text-align:left;font-weight:normal;color:#444;width:38%;vertical-align:top;padding:4px 8px 4px 0}td{padding:4px 0}.pill{color:#b00}</style></head><body><h1>${esc(s.titre)}</h1><p>${esc(CLI.find(x=>x.id===s.client_id)?.nom||s.contact||'')} ${esc(s.courriel||'')} · reçu le ${dl(s.recu_le)}</p>${h}<script>setTimeout(()=>print(),300)<\/script></body></html>`);w.document.close()}
async function svcSet(s,patch,msg){const{error}=await sb.from('cc_services').update({...patch,updated_at:instantISO()}).eq('id',s.id);if(error){notify('Modification impossible : '+error.message,1);return false}Object.assign(s,patch);if(msg)notify(msg);return true}

document.addEventListener('input',e=>{if(e.target.id==='dtT'||e.target.id==='dtS')DTE=true});
document.addEventListener('change',e=>{const t=e.target;if(t.id!=='dtM'&&t.id!=='dtC'&&t.name!=='dtq')return;
  if(DTE&&!confirm('Remplacer le message modifié par le texte du modèle?')){if(t.id==='dtM')t.value=DTM;else if(t.id==='dtC')t.value=DTC;else document.querySelector(`input[name=dtq][value="${DTQ?1:0}"]`).checked=true;return}
  if(t.id==='dtM')DTM=t.value;else if(t.id==='dtC')DTC=t.value;else DTQ=t.value==='1';rDt()});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const S_=id=>SVC.find(x=>x.id===id),cur=()=>S_(DTV);
  if(b.dataset.svgo){DTV=b.dataset.svgo;TAB='dt';render();window.scrollTo(0,0);return}
  if(b.dataset.svf){DTF=b.dataset.svf;rDt();return}
  if(b.dataset.svv){DTV=b.dataset.svv;rDt();window.scrollTo(0,0);return}
  if(b.hasAttribute('data-svb')){DTV=null;rDt();return}
  if(b.dataset.svl){try{await navigator.clipboard.writeText(svcUrl(S_(b.dataset.svl)));notify('Lien copié : collez-le dans un courriel ou un texto')}catch(err){prompt('Lien du questionnaire',svcUrl(S_(b.dataset.svl)))}return}
  if(b.dataset.svx){if(!confirm('Annuler ce questionnaire? Le lien ne fonctionnera plus.'))return;if(await svcSet(S_(b.dataset.svx),{statut:'annulée'},'Questionnaire annulé'))rDt();return}
  if(b.dataset.svr){const s=S_(b.dataset.svr),cl=CLI.find(x=>x.id===s.client_id),ct=cl?.contact||s.contact;b.disabled=true;
    const lgq=CLI.find(x=>x.id===s.client_id)?.langue;try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to:s.courriel,subject:lgq==='en'?`Reminder: ${s.titre} — questionnaire to complete`:`Rappel : ${s.titre} — questionnaire à remplir`,text:svcRappelTexte(s,ct,lgq)});await svcSet(s,{relance_le:instantISO()},`Rappel envoyé à ${s.courriel}`);rDt()}catch(err){notify('Envoi impossible : '+err.message,1);b.disabled=false}return}
  if(b.hasAttribute('data-svt')){if(await svcSet(cur(),{statut:'traitée',traite_le:instantISO()},'Questionnaire marqué comme traité'))rSvc(cur());return}
  if(b.hasAttribute('data-svat')){if(await svcSet(cur(),{statut:'reçue',traite_le:null},'Remis à traiter'))rSvc(cur());return}
  if(b.hasAttribute('data-svo')){if(!confirm('Rouvrir le questionnaire pour que le client le complète ou le corrige? Il pourra le renvoyer avec le même lien.'))return;if(await svcSet(cur(),{statut:'en cours'},'Questionnaire rouvert pour le client')){DTV=null;rDt()}return}
  if(b.hasAttribute('data-svp')){svcPrint(cur());return}
  if(b.hasAttribute('data-svcli')){const s=cur(),d=window.QUEST.fiche(s.service,s.reponses||{}),auj=jourISO();
    if(!confirm(`Créer la fiche client « ${d.nom} » à partir des réponses?`))return;b.disabled=true;
    const{data:c,error}=await sb.from('cc_clients').insert({...d,courriel:d.courriel||s.courriel,statut:'actif',actif:false,tps_tvq:false,depuis:auj,ouverture:auj}).select().single();
    if(error){notify('Création impossible : '+error.message,1);b.disabled=false;return}
    await sb.from('cc_services').update({client_id:c.id}).eq('id',s.id);s.client_id=c.id;
    if(s.user_id)await sb.from('cc_acces').insert({client_id:c.id,courriel:s.courriel,user_id:s.user_id,joint_le:instantISO()});
    await sb.from('cc_notes').insert({client_id:c.id,type:'note',texte:`Fiche créée à partir du questionnaire « ${s.titre} » reçu le ${dl(s.recu_le)}.`,auteur:who()});
    notify(`Fiche « ${c.nom} » créée${s.user_id?' et accès au portail donné':''}. Complétez-la au besoin.`);await load();return}
  if(b.id==='dtGo'){const to=$('dtE').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)){$('dtMsg').textContent='Entrez une adresse courriel valide.';$('dtMsg').className='msg err';return}
    b.disabled=true;const m=window.MODELES.liste.find(x=>x.id===DTM),cl=CLI.find(x=>x.id===DTC),q=enLigne()?QL()[DTM]:null;let txt=$('dtT').value,svc=null;
    try{if(q){const r=await sb.from('cc_services').insert({client_id:DTC||null,service:DTM,titre:q.nom,courriel:to,contact:cl?.contact||null}).select().single();if(r.error)throw r.error;svc=r.data;
        txt=txt.includes(LIEN)?txt.split(LIEN).join(svcUrl(svc)):txt+'\n\n'+svcUrl(svc)}
      try{await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:$('dtS').value,text:txt})}catch(err){if(svc)await sb.from('cc_services').delete().eq('id',svc.id);throw err}
      if(DTC){await sb.from('cc_notes').insert({client_id:DTC,type:'courriel',texte:`${q?'Questionnaire en ligne envoyé':'Demande type envoyée'} : ${m.nom} (à ${to})`,auteur:who()});
        await sb.from('cc_taches').insert({client_id:DTC,titre:`Suivi : ${m.nom} — renseignements attendus`,echeance:new Date(Date.now()+7*864e5).toLocaleDateString('fr-CA'),priorite:'normale'})}
      notify(q?`Questionnaire « ${q.nom} » envoyé à ${to}`:`Demande « ${m.nom} » envoyée à ${to}`);DTE=false;if(q)DTF='attente';await load()}catch(err){$('dtMsg').textContent='Envoi impossible : '+err.message;$('dtMsg').className='msg err';notify('Envoi impossible',1)}b.disabled=false;return}
  if(b.id==='dtCp'){try{await navigator.clipboard.writeText($('dtT').value);notify('Message copié')}catch(err){$('dtT').select()}return}
  if(b.id==='dtSv'){const corps=$('dtT').value.replace(/^Bonjour[^,\n]*,/,'Bonjour{CONTACT},');MOV[DTM]={sujet:$('dtS').value.replace(/ — [^—]+$/,''),corps};
    const{error}=await sb.from('cc_parametres').upsert({cle:'modeles',valeur:MOV,updated_at:instantISO()});if(!error){notify('Modèle enregistré pour les prochaines demandes');DTE=false;rDt()}return}
  if(b.id==='dtRs'){if(!confirm('Revenir au texte d’origine de ce modèle?'))return;delete MOV[DTM];await sb.from('cc_parametres').upsert({cle:'modeles',valeur:MOV,updated_at:instantISO()});notify('Modèle d’origine rétabli');DTE=false;rDt();return}
  if(b.dataset.env){b.closest('details')?.removeAttribute('open');FT=b.dataset.env==='trousse'?'trousse':'portail';rCli();if(b.dataset.env==='publier')setTimeout(()=>{const t=$('pT');if(t){t.scrollIntoView({behavior:'smooth',block:'center'});t.focus()}},150);return}
  if(b.id==='cRep'){b.closest('details')?.removeAttribute('open');repDlg(EDIT);return}
  if(b.id==='cDt'){DTC=EDIT.id;DTE=false;DTV=null;TAB='dt';render();window.scrollTo(0,0);return}});

/* Relances : la Gestion demande la tournée une fois par jour (le premier membre qui l'ouvre); la fonction cc-rappels fait les envois */
async function relancesDuJour(){const auj=jourISO();try{const{data}=await sb.from('cc_parametres').select('valeur').eq('cle','relances_jour').maybeSingle();if(data?.valeur?.date===auj)return;
  await sb.from('cc_parametres').upsert({cle:'relances_jour',valeur:{date:auj,par:who()},updated_at:instantISO()});const r=await fn('cc-rappels',{relances:true});
  const n=(r?.factures||0)+(r?.mr69||0)+(r?.arc||0);if(n){notify(`Relances du jour envoyées : ${[r.factures?r.factures+' facture(s)':'',r.mr69?r.mr69+' MR-69':'',r.arc?r.arc+' ARC':''].filter(Boolean).join(', ')}`);await load()}}catch(e){console.warn('relances',e)}}
async function relancerFacture(f){const c=CLI.find(x=>x.id===f.client_id)||{},pay=payInfo(f),n=f.relances||0;
  const ok=await dlgCourriel(c,n>=2?'relance_facture_finale':'relance_facture',{numero:f.numero,montant:fmt(f.total),lien:pay.lien||'',echeance:f.echeance?dl(f.echeance):''},{titre:`Relancer la facture ${f.numero}`,sous:fmt(f.total)});
  if(ok){await sb.from('cc_factures').update({relances:n+1,derniere_relance:instantISO()}).eq('id',f.id);await load()}}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-frel]');if(!b)return;const f=FAC.find(x=>x.id===b.dataset.frel);if(f)relancerFacture(f)});
/* ---------- rendez-vous en ligne : liste, réglages des disponibilités, lien à partager ---------- */
let RDV=[],RDVP=false,RDVC=null;
const RDVDEF={actif:'oui',duree:30,delai_h:24,horizon_j:30,jours:{1:['09:00','16:00'],2:['09:00','16:00'],3:['09:00','16:00'],4:['09:00','16:00'],5:['09:00','12:00']},pause:['12:00','13:00'],motifs:['Déclaration de revenus (particulier)','Démarrage ou incorporation d’une entreprise','Comptabilité ou taxes d’une entreprise','Autre question'],modes:['bureau','telephone','visio'],bloques:[]};
const RMODES={bureau:'À notre bureau',telephone:'Par téléphone',visio:'En vidéoconférence'};
const JSEM=[['1','Lundi'],['2','Mardi'],['3','Mercredi'],['4','Jeudi'],['5','Vendredi'],['6','Samedi'],['0','Dimanche']];
async function rRdv(){const el=$('trdv');const[r1,r2]=await Promise.all([sb.from('cc_rendezvous').select('*').order('debut',{ascending:true}),sb.from('cc_parametres').select('valeur').eq('cle','rdv').maybeSingle()]);
  if(r1.error){el.innerHTML=`<div class="card"><h2 style="margin-top:0">Rendez-vous</h2><p class="msg err">${/cc_rendezvous|relation|exist/i.test(r1.error.message)?'La prise de rendez-vous n’est pas encore activée : exécutez supabase/gestion_suivi.sql dans Supabase.':esc(r1.error.message)}</p></div>`;return}
  RDV=r1.data||[];RDVC={...RDVDEF,...(r2.data?.valeur||{})};const now=instantISO(),L=RDV.filter(r=>RDVP?r.debut<now:r.debut>=now&&r.statut==='confirmé');if(RDVP)L.reverse();
  const lien=`${SITE}/rdv.html`,quand=r=>new Date(r.debut).toLocaleString('fr-CA',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  el.innerHTML=`${rdvCal()}<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Liste des rendez-vous</h2><div class="row" style="gap:6px"><button class="sm${RDVP?'':' pri'}" data-rdvp="0">À venir (${RDV.filter(r=>r.debut>=now&&r.statut==='confirmé').length})</button><button class="sm${RDVP?' pri':''}" data-rdvp="1">Passés et annulés</button></div></div>
    <p class="sub" style="font-size:14px">Les clients réservent eux-mêmes au <a href="${lien}" target="_blank" rel="noopener">${esc(lien)}</a> <button class="sm" id="rdvCp">Copier le lien</button>. Ils reçoivent une confirmation avec un lien pour annuler; vous recevez un avis par courriel.</p>
    <div class="scroll"><table><thead><tr><th>Quand</th><th>Personne</th><th>Sujet</th><th>Comment et avec qui</th><th></th></tr></thead><tbody>${L.map(r=>`<tr${r.statut==='annulé'?' style="opacity:.6"':''}><td style="white-space:nowrap"><strong>${quand(r)}</strong>${r.statut==='annulé'?`<br><span class="pill r">annulé${r.annule_par==='client'?' par le client':''}</span>`:''}</td>
      <td>${r.client_id&&CLI.some(c=>c.id===r.client_id)?`<a href="#" data-cli="${r.client_id}"><strong>${esc(r.nom)}</strong></a>`:`<strong>${esc(r.nom)}</strong>`}<br><small class="sub">${esc(r.courriel)}${r.telephone?' · '+esc(r.telephone):''}</small>${r.message?`<br><small>${esc(r.message.slice(0,160))}</small>`:''}</td>
      <td>${esc(r.motif||'—')}</td><td>${esc(RMODES[r.mode]||r.mode)}${r.conseiller?`<br><small class="sub">avec ${esc(r.conseiller)}</small>`:''}${r.lien_visio?`<br><a href="${esc(r.lien_visio)}" target="_blank" rel="noopener" style="font-size:13px">Lien Teams</a>`:''}</td><td>${r.statut==='confirmé'&&r.debut>=now?`<button class="sm danger" data-rdvx="${r.id}">Annuler</button>`:''}</td></tr>`).join('')||`<tr><td colspan="5" class="sub">${RDVP?'Aucun.':'Aucun rendez-vous à venir.'}</td></tr>`}</tbody></table></div></div>
  ${ADMIN?`<p style="margin-top:12px"><button class="sm" id="rdvGoConf">⚙ Réglages : heures d’ouverture, motifs, conseillers, journées fermées</button></p>`:''}`}
function rdvReglages(){const C=RDVC,i=(k,l,v,h='')=>`<label class="f"><b>${l}</b><input data-rdvc="${k}" value="${esc(String(v??''))}">${h?`<small class="sub">${h}</small>`:''}</label>`;
  return `<div class="card"><h2 style="margin-top:0">Disponibilités</h2><div class="grid"><label class="f"><b>Prise de rendez-vous en ligne</b><select data-rdvc="actif"><option value="oui"${C.actif!=='non'?' selected':''}>Ouverte</option><option value="non"${C.actif==='non'?' selected':''}>Fermée</option></select></label>
    ${i('duree','Durée d’un rendez-vous (minutes)',C.duree)}${i('delai_h','Délai minimum (heures)',C.delai_h,'Pas de réservation à la dernière minute')}${i('horizon_j','Jusqu’à (jours à l’avance)',C.horizon_j)}</div>
    <h3>Heures par jour</h3><div style="display:grid;gap:6px;max-width:520px">${JSEM.map(([k,l])=>{const h=C.jours?.[k]||[];return `<div class="row" style="gap:8px;align-items:center;flex-wrap:nowrap"><label class="opt" style="width:130px"><input type="checkbox" data-rdvj="${k}"${h[0]?' checked':''}> ${l}</label><input type="time" data-rdvd="${k}" value="${esc(h[0]||'09:00')}" style="width:150px"> à <input type="time" data-rdva="${k}" value="${esc(h[1]||'17:00')}" style="width:150px"></div>`}).join('')}</div>
    <div class="grid" style="margin-top:8px">${i('pause0','Pause du midi : début',C.pause?.[0]||'')}${i('pause1','Pause du midi : fin',C.pause?.[1]||'')}</div>
    <label class="f" style="margin-top:8px"><b>Personnes qui reçoivent les rendez-vous (adresses Microsoft 365, une par ligne)</b><textarea data-rdvc="conseillers" style="min-height:80px" placeholder="fouad.boujrad@boujradcpa.com">${esc((C.conseillers||[]).join('\n'))}</textarea><small class="sub">Le client voit une plage dès qu’au moins une de ces personnes est libre dans son agenda Outlook, sans choisir avec qui. Le rendez-vous va à une personne libre (celle qui en a le moins) et s’ajoute à son agenda, avec un lien Teams en vidéoconférence. Laissez vide pour un seul agenda, selon les heures ci-dessus.</small></label>
    <label class="f" style="margin-top:8px"><b>Sujets proposés (un par ligne)</b><textarea data-rdvc="motifs" style="min-height:110px">${esc((C.motifs||[]).join('\n'))}</textarea></label>
    <div class="row" style="gap:14px;margin-top:8px">${Object.entries(RMODES).map(([k,l])=>`<label class="opt"><input type="checkbox" data-rdvm="${k}"${(C.modes||[]).includes(k)?' checked':''}> ${l}</label>`).join('')}</div>
    <label class="f" style="margin-top:8px"><b>Journées fermées (vacances, fériés)</b><input data-rdvc="bloques" value="${esc((C.bloques||[]).join(', '))}" placeholder="2026-12-24, 2026-12-25, 2026-12-31"><small class="sub">Dates AAAA-MM-JJ, séparées par des virgules</small></label>
    <div class="row" style="margin-top:12px"><button class="pri" id="rdvSave">Enregistrer les disponibilités</button><span class="msg" id="rdvM"></span></div></div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-rdvp],[data-rdvx],#rdvSave,#rdvCp,#rdvGoConf');if(!b)return;
  if(b.id==='rdvGoConf'){BOPEN.confrdvCard=true;TAB='conf';render();setTimeout(()=>document.querySelector('[data-sec="confrdvCard"]')?.scrollIntoView({behavior:'smooth'}),300);return}
  if(b.dataset.rdvp!=null){RDVP=b.dataset.rdvp==='1';rRdv();return}
  if(b.id==='rdvCp'){await navigator.clipboard?.writeText(`${SITE}/rdv.html`).catch(()=>{});notify('Lien copié');return}
  if(b.dataset.rdvx){const r=RDV.find(x=>x.id===b.dataset.rdvx);if(!r||!confirm(`Annuler le rendez-vous de ${r.nom}? Pensez à le prévenir (un courriel vous sera proposé).`))return;
    try{await fn(cfg.FONCTION_RDV||'cc-rdv',{action:'annuler',jeton:r.jeton,par:'cabinet',qui:who()})}catch(err){const{error}=await sb.from('cc_rendezvous').update({statut:'annulé',annule_le:instantISO(),annule_par:who()}).eq('id',r.id);if(error){notify(error.message,1);return}}
    const c=CLI.find(x=>x.id===r.client_id)||{nom:r.nom,courriel:r.courriel,type:'particulier'};
    const quand=new Date(r.debut).toLocaleString('fr-CA',{timeZone:'America/Toronto',weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit'}).replace(' h ',' h ');
    await dlgCourriel(c,'rdv_annulation',{date:quand,lien:`${SITE}/rdv.html`,prenom:String(r.nom||'').trim().split(/\s+/)[0]},{titre:'Prévenir la personne',to:r.courriel,sous:'rendez-vous annulé',seul:true});rRdv();return}
  if(b.id==='rdvSave'){const g=k=>document.querySelector(`[data-rdvc="${k}"]`)?.value.trim(),C={...RDVC,actif:g('actif'),duree:Math.max(10,+g('duree')||30),delai_h:Math.max(0,+g('delai_h')||0),horizon_j:Math.min(120,Math.max(1,+g('horizon_j')||30)),
      pause:[g('pause0')||'',g('pause1')||''],conseillers:g('conseillers').split(/[\s,;]+/).map(x=>x.trim().toLowerCase()).filter(x=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)),motifs:g('motifs').split('\n').map(x=>x.trim()).filter(Boolean),bloques:g('bloques').split(/[,\s]+/).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x)),
      modes:Object.keys(RMODES).filter(k=>document.querySelector(`[data-rdvm="${k}"]`)?.checked),jours:Object.fromEntries(JSEM.filter(([k])=>document.querySelector(`[data-rdvj="${k}"]`)?.checked).map(([k])=>[k,[document.querySelector(`[data-rdvd="${k}"]`).value,document.querySelector(`[data-rdva="${k}"]`).value]]))};
    if(!C.modes.length){$('rdvM').textContent='Cochez au moins une façon de se rencontrer.';return}
    const{error}=await sb.from('cc_parametres').upsert({cle:'rdv',valeur:C,updated_at:instantISO()});$('rdvM').textContent=error?error.message:'Enregistré.';if(!error){RDVC=C;notify('Disponibilités enregistrées')}}});
/* ---------- modèles de courriel : écrire au client à partir d'un modèle; modifier les modèles (⚙) ---------- */
const prenomDe=c=>{const ct=String(c?.contact||'').trim();if(ct)return ct.split(/\s+/)[0];return c?.type==='particulier'?String(c.nom||'').trim().split(/\s+/)[0]:''};
/* dernière fin d'exercice passée du client (fin_exercice « MM-JJ »), en toutes lettres */
const finExo=c=>{const m=/^(\d\d)-(\d\d)$/.exec(c?.fin_exercice||'');if(!m)return'';const a=new Date();let d=new Date(a.getFullYear(),+m[1]-1,+m[2]);if(d>a)d=new Date(a.getFullYear()-1,+m[1]-1,+m[2]);return d.toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}).replace(/^1 /,'1er ')};
const varsDe=(c,x={})=>({prenom:prenomDe(c),client:c?.nom||'',date:new Date().toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}),annee:String(new Date().getFullYear()-1),fin_exercice:finExo(c),nom_arc:c?.langue==='en'?arcNomEn():arcNomFr(),...x});
async function courrielClient(c,to,objet,texte,note){await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:objet,text:texte});
  if(c?.id)await sb.from('cc_notes').insert({client_id:c.id,type:'courriel',texte:note||`Courriel « ${objet} » envoyé à ${to}`,auteur:who()})}
function dlgCourriel(c,cle='libre',vars={},o={}){return new Promise(fin=>{const L=window.COURRIELS.liste().filter(m=>!/automatiques/.test(m.g||'')||m.cle===cle);let d=$('mlDlg');if(!d){d=document.createElement('dialog');d.id='mlDlg';d.style.cssText='max-width:760px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  const V=varsDe(c,vars),lg=c?.langue==='en'?'en':'fr',pose=k=>{const m=window.COURRIELS.get(k,lg)||L[0];$('mlS').value=window.COURRIELS.remplir(m.objet,V,lg);$('mlT').value=window.COURRIELS.remplir(m.texte,V,lg)};
  d.innerHTML=`<h2 style="margin:0 0 4px">${esc(o.titre||'Écrire au client')}</h2><p class="sub" style="margin:0 0 10px;font-size:14px">${esc(c?.nom||'')}${o.sous?' · '+esc(o.sous):''}${lg==='en'?' · <strong>en anglais</strong> (langue du client)':''}</p>
    <div class="grid"><label class="f"${o.seul?' hidden':''}><b>Modèle</b><select id="mlM">${[...new Set(L.map(m=>m.g||'Courriels du cabinet'))].map(g=>`<optgroup label="${esc(g)}">${L.filter(m=>(m.g||'Courriels du cabinet')===g).map(m=>`<option value="${esc(m.cle)}"${m.cle===cle?' selected':''}>${esc(m.nom)}</option>`).join('')}</optgroup>`).join('')}</select></label><label class="f"><b>À</b><input id="mlTo" type="email" value="${esc(o.to||c?.courriel||'')}"></label></div>
    <label class="f" style="margin-top:8px"><b>Objet</b><input id="mlS"></label><label class="f" style="margin-top:8px"><b>Message</b><textarea id="mlT" style="min-height:300px;font-size:14px;line-height:1.5"></textarea></label>
    <p class="sub" style="font-size:13px;margin:4px 0 0">La signature du cabinet est ajoutée automatiquement. Les mots entre accolades, comme {lien}, restés dans le texte sont à compléter.</p>
    <div class="row" style="margin-top:12px;gap:8px"><button class="pri" id="mlGo">${esc(o.bouton||'Envoyer')}</button><button id="mlX">Annuler</button><span class="msg" id="mlMs"></span></div>`;
  pose(cle);$('mlM').onchange=e=>pose(e.target.value);$('mlX').onclick=()=>{d.close();fin(false)};
  if(o.seul){const t=$('mlT'),k=t.value.indexOf('\n\n\n\n');if(k>0)setTimeout(()=>{t.focus();t.setSelectionRange(k+2,k+2)},50)}
  $('mlGo').onclick=async()=>{const to=$('mlTo').value.trim(),s=$('mlS').value.trim(),t=$('mlT').value;if(!okMail(to)){$('mlMs').textContent='Courriel invalide.';return}if(!s){$('mlMs').textContent='Inscrivez un objet.';return}
    if(/\{\w+\}/.test(s+t)&&!confirm('Le message contient encore des mots entre accolades (ex. {lien}). Envoyer quand même?'))return;
    $('mlGo').disabled=true;$('mlMs').textContent='Envoi…';try{await (o.envoyer?o.envoyer(to,s,t):courrielClient(c,to,s,t));d.close();notify('Courriel envoyé à '+to);fin(true)}catch(err){$('mlMs').textContent='Envoi impossible : '+(err.message||err);$('mlGo').disabled=false}};
  d.showModal()})}
// Version anglaise d'un modèle (clients dont la langue est l'anglais) : clé « cle@en »
function mdlEn(m){const k=m.cle+'@en',P=MDLP[k],e=P||window.COURRIELS_EN?.[m.cle];if(!e&&!m.ajoute)return'';const v=e||{objet:'',texte:'Hello {prenom},\n\n\n\nThank you and have a great day,'};
  return `<details style="margin-top:12px;border-top:1px dashed var(--line);padding-top:8px"><summary style="cursor:pointer">Version anglaise (clients en anglais)${P?' <span class="pill">modifié</span>':''}</summary><div data-mdl="${esc(k)}" style="margin-top:8px"><label class="f"><b>Subject</b><input data-mf="objet" value="${esc(v.objet||'')}"></label><label class="f" style="margin-top:6px"><b>Message</b><textarea data-mf="texte" style="min-height:200px;font-size:14px;line-height:1.5">${esc(v.texte||'')}</textarea></label>
  <div class="row" style="gap:8px;margin-top:8px"><button class="sm pri" data-mdlsave="${esc(k)}">Enregistrer la version anglaise</button>${P?`<button class="sm" data-mdlreset="${esc(k)}">Rétablir le texte d’origine</button>`:''}</div></div></details>`}
function modelesCarte(){const L=window.COURRIELS.liste();return `<div class="card" id="mdlCard"><h2 style="margin-top:0">Modèles de courriel</h2><p class="sub" style="font-size:14px">Les textes proposés quand vous écrivez à un client (fiche › Envoyer au client › Courriel), et ceux des relances automatiques. Variables remplacées à l’envoi : {prenom}, {client}, {numero}, {montant}, {lien}, {echeance}, {annee}, {date}, {liste}, {quoi} (accusé de réception).</p>
  ${L.map(m=>`<details style="border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:8px 0"><summary style="cursor:pointer;font-weight:600">${esc(m.nom)}${m.perso?' <span class="pill">modifié</span>':''}</summary>
    <div data-mdl="${esc(m.cle)}" style="margin-top:8px">${m.ajoute?`<label class="f"><b>Nom du modèle</b><input data-mf="nom" value="${esc(m.nom)}"></label>`:''}<label class="f"><b>Objet</b><input data-mf="objet" value="${esc(m.objet||'')}"></label><label class="f" style="margin-top:6px"><b>Message</b><textarea data-mf="texte" style="min-height:220px;font-size:14px;line-height:1.5">${esc(m.texte||'')}</textarea></label>
    <div class="row" style="gap:8px;margin-top:8px"><button class="sm pri" data-mdlsave="${esc(m.cle)}">Enregistrer</button>${m.perso?`<button class="sm" data-mdlreset="${esc(m.cle)}">${m.ajoute?'Supprimer':'Rétablir le texte d’origine'}</button>`:''}</div>${mdlEn(m)}</div></details>`).join('')}
  <button class="sm" id="mdlNew">+ Nouveau modèle</button></div>`}
async function modelesSauver(P){const{error}=await sb.from('cc_parametres').upsert({cle:'courriels',valeur:P,updated_at:instantISO()});if(error){notify(error.message,1);return false}window.COURRIELS.charger(P);MDLP=P;return true}
let MDLP={};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-mdlsave],[data-mdlreset],#mdlNew,#cMail');if(!b)return;
  if(b.id==='cMail'){b.closest('details')?.removeAttribute('open');if(EDIT?.id)await dlgCourriel(EDIT,'libre');if(FT==='suivi')rFiche();return}
  if(b.id==='mdlNew'){const k='perso_'+Date.now().toString(36);if(await modelesSauver({...MDLP,[k]:{nom:'Nouveau modèle',objet:'',texte:'Bonjour {prenom},\n\n\n\nMerci et bonne journée,'}})){rConf();setTimeout(()=>{const x=document.querySelector(`[data-mdl="${k}"]`);x?.closest('details')?.setAttribute('open','');x?.scrollIntoView({block:'center'})},50)}return}
  const k=b.dataset.mdlsave||b.dataset.mdlreset,P={...MDLP};
  if(b.dataset.mdlreset!=null){delete P[k];if(await modelesSauver(P)){notify('Modèle rétabli');rConf()}return}
  const box=document.querySelector(`[data-mdl="${CSS.escape(k)}"]`),g=f=>box.querySelector(`[data-mf="${f}"]`)?.value;P[k]={...(P[k]||{}),objet:g('objet'),texte:g('texte'),...(g('nom')!=null?{nom:g('nom')}:{})};
  if(await modelesSauver(P)){notify('Modèle enregistré');rConf();setTimeout(()=>document.querySelector(`[data-mdl="${CSS.escape(k)}"]`)?.closest('details')?.setAttribute('open',''),50)}});
/* ---------- fin de mandat ---------- */
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\b(inc|ltee|ltd|enr|senc)\b\.?/g,'').replace(/[^a-z0-9]+/g,' ').trim();
async function fFin(){const c=EDIT,a=acActif(c.id),fp=FAC.filter(f=>f.client_id===c.id&&f.statut==='à prélever'),acc=ACC.filter(x=>x.client_id===c.id);
  let tl=[];try{const{data}=await sb.from('tl_docs').select('id,data').eq('coll','clients');tl=(data||[]).filter(r=>{const n=nrm(r.data?.nom);return n&&(n===nrm(c.nom)||(c.groupe&&nrm(r.data?.nom).includes(nrm(c.groupe))))})}catch(e){}
  if(FT!=='fin'||EDIT!==c||!$('fBody'))return;
  $('fBody').innerHTML=`<div class="alert" style="margin-bottom:14px"><strong>Fin de mandat</strong>Le client nous quitte : arrêtez les prélèvements et les rappels, puis remettez-lui son dossier (ou à son nouveau comptable).</div>
    <h3 style="margin-top:0">1. Remettre le dossier</h3>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="pri" id="finZip">Télécharger le dossier du client (ZIP)</button><span class="sub" style="font-size:13px;align-self:center">Fiche, contrats signés, factures, accord de DPA et échanges du portail.</span></div>
    <p style="margin:12px 0 4px"><strong>Comptabilité</strong> : dans le logiciel comptable, ouvrez le dossier, puis <em>Exporter > Archive du dossier en PDF</em>, choisissez « Tous les exercices » et cochez « Inclure les données ». Le nouveau comptable reçoit tous les rapports, états financiers et le grand livre.</p>
    ${tl.length?tl.map(r=>`<a class="btn sm" href="index.html#c=${encodeURIComponent(r.id)}&t=exp" target="_blank" rel="noopener" style="display:inline-block;margin:4px 8px 0 0">Ouvrir le dossier comptable « ${esc(r.data.nom)} »</a>`).join(''):'<p class="sub" style="font-size:13px">Aucun dossier comptable au même nom trouvé : ouvrez-le depuis le logiciel comptable.</p>'}
    <h3>2. Fermer le dossier</h3><div style="display:grid;gap:6px">
      <label class="opt"><input type="checkbox" id="fin1" checked> <span>Mettre le dossier « inactif » et arrêter les demandes de documents et les rappels</span></label>
      ${a?`<label class="opt"><input type="checkbox" id="fin2" checked> <span>Annuler l’accord de débits préautorisés (${fmt(a.montant)} + taxes par mois) : aucun prélèvement ne sera plus fait</span></label>`:''}
      ${fp.length?`<label class="opt"><input type="checkbox" id="fin3"> <span>Annuler aussi les ${fp.length} facture(s) « à prélever » non transmises (${fmt(fp.reduce((s,f)=>s+ +f.total,0))}) — laissez décoché pour facturer le travail déjà fait</span></label>`:''}
      ${acc.length?`<label class="opt"><input type="checkbox" id="fin4"> <span>Retirer l’accès au portail client (${acc.length} accès) — laissez décoché quelques semaines s’il doit récupérer ses documents</span></label>`:''}</div>
    <div class="grid" style="margin-top:10px"><label class="f"><b>Date de fin du mandat</b><input type="date" id="finD" value="${jourISO()}"></label><label class="f"><b>Motif (interne)</b><input id="finR"></label></div>
    <h3>3. Lettre de fin de mandat</h3><p class="sub" style="font-size:14px;margin:0 0 6px">Confirme la date de fin au client, lui rappelle de retirer nos autorisations (ARC, Revenu Québec) et que le travail déjà fait reste payable. Le texte se modifie avant l’envoi (modèle « Lettre de fin de mandat »).</p>
    <div class="row" style="gap:8px"><button class="sm" id="finLet">Envoyer la lettre par courriel</button><button class="sm" id="finLetP">Imprimer la lettre</button></div>
    <div class="row" style="margin-top:12px"><button class="pri" id="finGo">Confirmer la fin de mandat</button><button class="sm" id="finX">Annuler</button></div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!EDIT?.id)return;const c=EDIT;
  if(b.id==='cFin'){FT='fin';rFiche();return}
  if(b.id==='finX'){FT='fiche';rFiche();return}
  if(b.id==='finLet'||b.id==='finLetP'){const d=$('finD')?.value||jourISO(),V={date:new Date(d+'T12:00').toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'})};
    if(b.id==='finLet'){await dlgCourriel(c,'fin_mandat',V,{titre:'Lettre de fin de mandat'});return}
    const lg=c?.langue==='en'?'en':'fr',m=window.COURRIELS.get('fin_mandat',lg),vv=varsDe(c,V),e_=emetteur(),txt=window.COURRIELS.remplir(m.texte,vv,lg);
    kPrint(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Fin de mandat — ${esc(c.nom)}</title><style>body{font:14px/1.6 Arial,sans-serif;color:#0b1626;margin:56px}.top{border-bottom:3px solid #c99d45;padding-bottom:12px;margin-bottom:28px}p{white-space:pre-wrap;margin:0 0 12px}</style></head><body><div class="top"><strong>${esc(e_.nom)}</strong><br>${esc(e_.adresse)}<br>${esc(e_.ville)}</div><p>${esc(new Date().toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}))}</p><p><strong>${esc(c.nom)}</strong>${c.adresse?'\n'+esc(c.adresse):''}${c.ville?'\n'+esc(c.ville):''}</p><p><strong>Objet : ${esc(window.COURRIELS.remplir(m.objet,vv))}</strong></p>${txt.split(/\n\s*\n/).map(x=>`<p>${esc(x)}</p>`).join('')}<p>${esc(e_.nom)}</p></body></html>`);return}
  if(b.id==='finZip'){b.disabled=true;try{await window.dossierClientZip(c,{contrats:CTR.filter(x=>x.client_id===c.id),factures:FAC.filter(x=>x.client_id===c.id),accords:ACCD.filter(x=>x.client_id===c.id),messages:MSG.filter(x=>x.client_id===c.id),publications:PUB.filter(x=>x.client_id===c.id),demandes:DEM.filter(x=>x.client_id===c.id)});notify('Dossier du client téléchargé')}catch(err){notify('Téléchargement impossible : '+err.message,1)}b.disabled=false;return}
  if(b.id==='finGo'){if(!confirm(`Confirmer la fin du mandat de ${c.nom}?`))return;b.disabled=true;const d=$('finD').value,now=instantISO();
    try{if($('fin1')?.checked)await sb.from('cc_clients').update({statut:'inactif',actif:false,updated_at:now}).eq('id',c.id);
      if($('fin2')?.checked)await sb.from('cc_dpa_accords').update({statut:'annulé',annule_le:now,note:'Fin de mandat le '+d}).eq('client_id',c.id).eq('statut','actif');
      if($('fin3')?.checked)await sb.from('cc_factures').update({statut:'annulée',note:'Fin de mandat'}).eq('client_id',c.id).eq('statut','à prélever');
      if($('fin4')?.checked)await sb.from('cc_acces').delete().eq('client_id',c.id);
      await sb.from('cc_demandes').update({statut:'annulée'}).eq('client_id',c.id).in('statut',['à envoyer','envoyée']);
      await sb.from('cc_notes').insert({client_id:c.id,type:'note',texte:`Fin de mandat le ${d}.${$('finR').value.trim()?' Motif : '+$('finR').value.trim():''}`,auteur:who()});
      await load();EDIT=CLI.find(x=>x.id===c.id)||null;FT='fiche';TAB='cli';render();notify(`Fin de mandat enregistrée pour ${c.nom}`)}catch(err){notify('Impossible : '+err.message,1);b.disabled=false}}});

/* ---------- événements : dossiers, contrats, tâches, échéancier ---------- */
const who=()=>$('whoE')?.textContent||'';
document.addEventListener('change',e=>{if(e.target.id==='cS'){CS=e.target.value;CN=100;rCli()}});
document.addEventListener('input',e=>{if(e.target.id==='cQ'){CQ=e.target.value;CN=100;const p=e.target.selectionStart;rCli();const q=$('cQ');q.focus();q.setSelectionRange(p,p)}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='cTy'){$('cEntBloc').hidden=t.value==='particulier';document.querySelectorAll('.cEntNom').forEach(x=>x.hidden=t.value==='particulier');if(t.value==='particulier')$('cFo').value='Particulier'}
  if(t.id==='cTx'){$('cTxBloc').hidden=$('cTxBloc2').hidden=!t.checked;if($('cTxAide'))$('cTxAide').hidden=!t.checked}
  if(t.id==='cEmp'&&$('cDasBloc'))$('cDasBloc').hidden=!t.checked});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const ds=b.dataset;
  if(b.id==='cNew'){EDIT={};FT='fiche';CED=null;rCli();window.scrollTo(0,0);return}
  if(ds.cs){CS=ds.cs;rCli();return}
  if(ds.ct){CT=ds.ct;CN=100;rCli();return}
  if(b.id==='cPlus'){CN+=200;rCli();return}
  if(ds.ft){FT=ds.ft;CED=null;CORV=null;rFiche();return}
  if(b.id==='cNeqGo'){neqRemplir();return}
  if(b.id==='cPAdd'){$('cPers').insertAdjacentHTML('beforeend',pRow());return}
  if('pdel' in ds){b.closest('.pers').remove();return}
  if(b.id==='cSave'){b.disabled=true;await saveFiche();return}
  if(b.id==='cDel'){if(!confirm(`Supprimer définitivement ${EDIT.nom} et tout son dossier (demandes, documents publiés, messages, contrats, tâches)?`))return;const{error}=await sb.from('cc_clients').delete().eq('id',EDIT.id);if(error){$('cM').textContent=error.message;return}EDIT=null;await load();return}
  /* contrats */
  if(b.id==='kNew'){kNew();return}
  if(ds.kreouv){const k=CTR.find(x=>x.id===ds.kreouv);if(!k||k.statut!=='envoyé')return;
    if(!confirm(`Modifier le contrat ${k.numero||''}?\n\nIl est retiré du portail du client le temps des modifications (le client ne peut plus le signer), puis vous le renvoyez avec « Envoyer ». Le client reçoit un nouvel avis.\n\nPour corriger l’adresse ou le nom du client, modifiez d’abord la fiche : le contrat reprend les renseignements de la fiche.`))return;
    const{data:pubs}=await sb.from('cc_publications').select('id,signe_le').eq('contrat_id',k.id);
    if((pubs||[]).some(p=>p.signe_le)){notify('Ce contrat vient d’être signé : il ne peut plus être modifié.',1);await load();return}
    const pid=(pubs||[]).map(p=>p.id);if(pid.length){const d1=await sb.from('cc_publications').delete().in('id',pid);if(d1.error){notify(d1.error.message,1);return}}
    const u=await sb.from('cc_contrats').update({statut:'brouillon',envoye_le:null,html:null,updated_at:instantISO()}).eq('id',k.id).eq('statut','envoyé');if(u.error){notify(u.error.message,1);return}
    await sb.from('cc_notes').insert({client_id:k.client_id,type:'note',texte:`Contrat ${k.numero||''} retiré du portail pour modification`,auteur:who()});
    await load();const k2=CTR.find(x=>x.id===k.id)||{...k,statut:'brouillon'};CED={id:k2.id,numero:k2.numero,d:{...k2.donnees,sigNom:k2.donnees?.signataire?.nom||'',sigTitre:k2.donnees?.signataire?.titre||''}};fContrat();notify('Contrat rouvert : modifiez-le, puis cliquez sur Envoyer');return}
  if(ds.kedit){const k=CTR.find(x=>x.id===ds.kedit);CED={id:k.id,numero:k.numero,d:{...k.donnees,sigNom:k.donnees.signataire?.nom||'',sigTitre:k.donnees.signataire?.titre||''}};fContrat();return}
  if(ds.kcopy){kNew(CTR.find(x=>x.id===ds.kcopy));return}
  if(ds.kprint){const k=CTR.find(x=>x.id===ds.kprint),h=k.html||window.CONTRAT.html({...EDIT,numero:k.numero},k.donnees);kPrint(k.statut==='signé'&&window.CONTRAT.signer?window.CONTRAT.signer(h,k,ACCD.filter(a=>a.contrat_id===k.id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0]||null):withSig(h,k));return}
  if(b.id==='kPrev'){kPrint(window.CONTRAT.html(kClient(),kData()));return}
  if(b.id==='kSave'){if(await kSave()){}return}
  if(b.id==='kBack'){CED=null;fContrat();return}
  if(ds.yn){CED.d[ds.yn]=ds.v==='1';if(ds.yn==='dpa'&&CED.d.dpa)CED.d.paiement=(CED.d.paiement||[]).filter(x=>x!=='comptant').concat((CED.d.paiement||[]).includes('prelevement')?[]:['prelevement']);ctrEditor();return}
  if(ds.mode){CED.d.mode=ds.mode;ctrEditor();return}
  if(b.hasAttribute('data-kpadd')&&CED){(CED.d.perso=CED.d.perso||[]).push({nom:'',desc:'',tarif:'',unite:'mandat'});ctrEditor();return}
  if(ds.kpdel!=null&&CED){CED.d.perso.splice(+ds.kpdel,1);ctrEditor();return}
  if(ds.kcancel){if(!confirm('Annuler ce contrat? Le client ne pourra plus le signer.'))return;await sb.from('cc_contrats').update({statut:'annulé',updated_at:instantISO()}).eq('id',ds.kcancel);await sb.from('cc_publications').delete().eq('contrat_id',ds.kcancel);await load();return}
  if(ds.ksend){const k=CTR.find(x=>x.id===ds.ksend),c=EDIT;
    if(!ACC.some(a=>a.client_id===c.id)){$('kM').textContent='Créez d’abord un accès au portail pour ce client (onglet Portail et documents), ou imprimez le contrat pour une signature sur papier.';$('kM').className='msg err';return}
    if(k.donnees?.dpa&&!(parseFloat(String(k.donnees.dpaMontant).replace(',','.'))>0)){$('kM').textContent='Inscrivez le montant mensuel du débit préautorisé dans le contrat (Modifier), puis enregistrez.';$('kM').className='msg err';return}
    b.disabled=true;let ap=null;try{ap=await fn(cfg.FONCTION_AVIS||'cc-avis',{action:'apercu_contrat',client_id:c.id,contrat_id:k.id})}catch(_){}
    if(!await new Promise(ok=>{let d=$('ctApDlg');if(!d){d=document.createElement('dialog');d.id='ctApDlg';d.style.cssText='max-width:700px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
      d.innerHTML=`<h2 style="margin:0 0 6px">Envoyer le contrat ${esc(k.numero)} — ${esc(c.nom)}</h2><p class="sub" style="margin:0 0 10px">Voici le courriel que le client recevra. Le contrat ne pourra plus être modifié après l’envoi.</p>
        ${ap?`<label class="f"><b>À</b><input readonly value="${esc((ap.a||[]).join(', '))}"></label><label class="f" style="margin-top:8px"><b>Objet</b><input readonly value="${esc(ap.sujet)}"></label><label class="f" style="margin-top:8px"><b>Message</b><textarea readonly style="min-height:380px;font-size:14px">${esc(ap.texte)}</textarea></label><p class="sub" style="font-size:13px;margin:4px 0 0">La signature du cabinet est ajoutée automatiquement.</p>`:'<p class="alert">Aperçu indisponible : le courriel standard du contrat sera envoyé.</p>'}
        <div class="row" style="margin-top:12px"><button class="pri" id="ctApGo">Envoyer le contrat</button><button id="ctApX">Annuler</button></div>`;
      d.querySelector('#ctApGo').onclick=()=>{d.close();ok(true)};d.querySelector('#ctApX').onclick=()=>{d.close();ok(false)};d.oncancel=()=>ok(false);d.showModal()})){b.disabled=false;return}
    const h=window.CONTRAT.html({...c,numero:k.numero},k.donnees),now=instantISO();
    let r=await sb.from('cc_contrats').update({statut:'envoyé',html:h,envoye_le:now,updated_at:now}).eq('id',k.id);if(r.error){$('kM').textContent=r.error.message;b.disabled=false;return}
    const{data:pub,error}=await sb.from('cc_publications').insert({client_id:c.id,titre:`Contrat de services ${k.numero} à signer`,type:'Contrat de services',organisme:'Aucun paiement',contrat_id:k.id,fichiers:[]}).select('id').single();
    let note='Contrat envoyé dans le portail du client.';if(!error){try{const a=await fn(cfg.FONCTION_AVIS||'cc-avis',{action:'publication',publication_id:pub.id});note+=` Avis envoyé à ${a.envoye_a.join(', ')}.`}catch(err){note+=' Le courriel d’avis n’a pas pu partir : '+err.message}}
    await load();$('kM')&&($('kM').textContent=note);notify(note,/pas pu/.test(note));return}
  /* tâches et journal */
  if(ds.tadd){const p=ds.tadd,ti=$(p+'T').value.trim();if(!ti)return;const{error}=await sb.from('cc_taches').insert({titre:ti,echeance:$(p+'E').value||null,responsable:$(p+'R').value.trim()||null,priorite:$(p+'P').value,client_id:p==='f'?EDIT.id:($('gC').value||null)});if(!error){await load();notify('Tâche ajoutée')}return}
  if(ds.tdo){await sb.from('cc_taches').update({statut:ds.v,fait_le:ds.v==='fait'?instantISO():null}).eq('id',ds.tdo);const tt=TCH.find(x=>x.id===ds.tdo);if(ds.v==='fait'&&tt?.courriel_id)fn('cc-courriels',{action:'archiver',tache_id:tt.id}).catch(e=>notify('Courriel non archivé : '+e.message,1));await load();notify(ds.v==='fait'?'Tâche terminée':'Tâche rouverte');return}
  if(ds.tdel){if(!confirm('Supprimer cette tâche?'))return;await sb.from('cc_taches').delete().eq('id',ds.tdel);await load();return}
  if(ds.tf){TF=ds.tf;rTache();return}
  if(b.id==='nAdd'){const tx=$('nTx').value.trim();if(!tx)return;const{error}=await sb.from('cc_notes').insert({client_id:EDIT.id,type:$('nTy').value,texte:tx.slice(0,5000),auteur:who()});if(!error){await load();notify('Ajouté au journal du dossier')}return}
  /* échéancier */
  if(ds.em){if(ds.em==='0')EM=jourISO().slice(0,7);else{const[y,m]=EM.split('-').map(Number),d=new Date(Date.UTC(y,m-1+ +ds.em,1));EM=d.toISOString().slice(0,7)}rBoard();return}
  if(ds.done){const[cid,cle]=ds.done.split('|');b.disabled=true;const{error}=await sb.from('cc_echeances').insert({client_id:cid,cle,par:who()});if(!error){await load();notify('Échéance marquée comme faite')}return}
  if(ds.undo){const[cid,cle]=ds.undo.split('|');await sb.from('cc_echeances').delete().eq('client_id',cid).eq('cle',cle);await load();return}
  if(b.id==='bPrint'){window.print();return}
  if(b.id==='bMail'){b.disabled=true;$('bM').textContent='Envoi…';try{const r=await fn(cfg.FONCTION_RAPPELS||'cc-rappels',{sommaire:true});$('bM').textContent=typeof r.sommaire==='number'?`Sommaire envoyé (${r.sommaire} échéance(s), ${r.retard} en retard).`:'Envoi impossible : '+r.sommaire;notify($('bM').textContent,typeof r.sommaire!=='number')}catch(err){$('bM').textContent='Envoi impossible : '+err.message}b.disabled=false;return}});

/* ---------- connexion (membres du cabinet seulement) ---------- */


/* ---------- historique du navigateur : le bouton Précédent suit les onglets, les fiches et les sous-onglets ---------- */
let NAVC=false;const hashC=()=>`#t=${TAB}`+(TAB==='cli'&&EDIT?.id?`&c=${EDIT.id}&f=${FT}`:'')+(TAB==='fact'?`&v=${FV}`:'')+(TAB==='dt'&&DTV?`&sv=${DTV}`:'');
function navC(){if(NAVC||!CLI.length&&TAB==='board'&&!location.hash||/nouveau=/.test(location.hash))return;const h=hashC();if(location.hash===h)return;try{history[location.hash&&/^#t=/.test(location.hash)?'pushState':'replaceState'](null,'',h)}catch(e){}}
function lireHash(){const q=new URLSearchParams(location.hash.slice(1));
  /* depuis la Comptabilité : « Créer la fiche client » ouvre une fiche neuve déjà remplie (nom, fin d'exercice, description, taxes) */
  if(q.get('nouveau')){const nom=q.get('nom')||'',n=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(inc|ltee|ltd|enr|senc)\b\.?/g,'').replace(/[^a-z0-9]+/g,' ').trim();
    const ex=CLI.find(x=>n(x.nom)===n(nom));TAB='cli';FT='fiche';CED=null;
    EDIT=ex||{nom,type:'entreprise',...(q.get('fin')?{fin_exercice:q.get('fin')}:{}),...(q.get('desc')?{description:q.get('desc')}:{}),...(q.get('tx')?{tps_tvq:q.get('tx')==='1'}:{}),...(q.get('neq')?{neq:q.get('neq')}:{})};
    try{history.replaceState(null,'',location.pathname)}catch(e){}if(ex)setTimeout(()=>notify(`La fiche de ${ex.nom} existe déjà : la voici.`),300);return true}
  if(!q.get('t'))return false;TAB=q.get('t');const c=q.get('c');EDIT=c?CLI.find(x=>x.id===c)||null:null;if(EDIT)FT=q.get('f')||'fiche';else if(TAB==='cli')EDIT=null;if(q.get('v'))FV=q.get('v');DTV=q.get('sv')||null;return true}
window.addEventListener('popstate',()=>{if(!lireHash())return;NAVC=true;try{render();window.scrollTo(0,0)}finally{NAVC=false}});
render=(o=>function(){const r=o.apply(this,arguments);navC();return r})(render);
rFact=(o=>function(){const r=o.apply(this,arguments);navC();return r})(rFact);
rFiche=(o=>function(){const r=o.apply(this,arguments);navC();return r})(rFiche);
rCli=(o=>function(){const r=o.apply(this,arguments);navC();return r})(rCli);
rDt=(o=>async function(){const r=await o.apply(this,arguments);navC();return r})(rDt);
/* ---------- Assistant IA (bouton flottant) : gestion du cabinet ---------- */
const IA_CHAMPS={nom:'Nom',description:'Description de l’entreprise',courriel:'Courriel',telephone:'Téléphone',adresse:'Adresse',ville:'Ville',code_postal:'Code postal',contact:'Personne-ressource',statut:'Statut',forme:'Forme juridique',fin_exercice:'Fin d’exercice (MM-JJ)',frequence:'Fréquence TPS/TVQ',responsable:'Responsable',groupe:'Groupe',neq:'NEQ',no_entreprise:'No d’entreprise',no_tps:'No TPS',no_tvq:'No TVQ',langue:'Langue',employeur:'Employeur',tps_tvq:'Inscrit TPS/TVQ'};
const iaCli=id=>CLI.find(c=>c.id===id);
async function iaContexteC(){const auj=jourISO(),[y,m]=auj.split('-').map(Number),deb=auj.slice(0,8)+'01',fin=ymd(fMois(y,m));
  const ALL=CLI.flatMap(c=>obligations(c,y-1,y+1)),ob=ALL.filter(o=>!etatOb(o).ok&&o.date<=fin&&o.date>=ymd(new Date(Date.UTC(y,m-4,1)))).sort((a,b)=>a.date.localeCompare(b.date));
  const nom=id=>iaCli(id)?.nom||'—';
  return `Onglet affiché : ${TAB}${EDIT?` · fiche ouverte : ${EDIT.nom} (${EDIT.id})`:''}.
Clients (id | nom | langue | statut | type/forme | fin d'exercice | TPS/TVQ | courriel | responsable | groupe | description) :
${CLI.map(c=>[c.id,c.nom,c.langue==='en'?'ANGLAIS':'fr',c.statut||'actif',[c.type,c.forme].filter(Boolean).join('/'),c.fin_exercice,c.tps_tvq?c.frequence:'non inscrit',c.courriel||'',c.responsable||'',c.groupe||'',(c.description||'').replace(/\s+/g,' ').slice(0,160)].join(' | ')).join('\n')}

Tâches ouvertes (id | titre | client | échéance | priorité | responsable) :
${TCH.filter(t=>t.statut!=='fait').map(t=>[t.id,t.titre,t.client_id?nom(t.client_id):'cabinet',t.echeance||'',t.priorite,t.responsable||''].join(' | ')).join('\n')||'aucune'}

Échéances non faites jusqu’à la fin du mois (client_id | client | clé | titre | date) :
${ob.slice(0,250).map(o=>[o.client_id,nom(o.client_id),o.cle,o.titre,o.date].join(' | ')).join('\n')||'aucune'}

Correspondance des gouvernements ouverte (client | organisme | type | objet | date limite | statut) :
${(COR||[]).filter(x=>['à traiter','en cours'].includes(x.statut)).map(x=>[nom(x.client_id),x.organisme,x.type,x.objet||'',x.date_limite||'',x.statut].join(' | ')).join('\n')||'aucune'}

Questionnaires de service reçus à traiter : ${SVC.filter(x=>x.statut==='reçue').map(x=>x.titre+' — '+(nom(x.client_id)!=='—'?nom(x.client_id):x.courriel)).join(' ; ')||'aucun'}.
Services offerts en demande (id : nom) : ${window.MODELES?.liste.map(x=>x.id+' : '+x.nom).join(' ; ')}.`}
function iaInitC(){if(!window.ASSISTANT||iaInitC.ok)return;iaInitC.ok=1;
  window.ASSISTANT.init({id:'centre',nom:'Gestion du cabinet',tts:async(t,v)=>{const{data,error}=await sb.functions.invoke('ia-voix',{body:{texte:t,voix:v}});if(error){const e=new Error(error.message);e.status=error.context?.status;throw e}return data},contexte:async()=>(await iaContexteC())+`

Services préétablis (description | prix habituel avant taxes; vide = le prix varie) :
${catalogue().map(x=>`${x.d} | ${x.m||''}`).join('\n')}`,
    ask:async p=>{const d=await fn(cfg.FONCTION_IA||'ai',{prompt:p,tier:'default'});const t=String(d?.text||'').replace(/```json|```/g,'');const i=t.indexOf('{'),j=t.lastIndexOf('}');if(i<0||j<i){if(t.trim())return{message:t.trim()};throw new Error(d?.truncated?'réponse trop longue':'réponse vide')}try{return jsonTolerant(t.slice(i,j+1))}catch(e){return{message:t.slice(0,i).trim()||'Je n’ai pas bien formulé ma réponse : pouvez-vous répéter votre demande?'}}},
    accueil:'Bonjour! Je suis votre secrétaire : j’écris et j’envoie des courriels aux clients, je facture et j’envoie les factures, créer et terminer des tâches, ajouter des notes, mettre à jour une fiche client, marquer des échéances comme faites, préparer une demande de service et répondre sur vos clients et vos échéances. Je vous montre toujours la modification avant de l’appliquer.',
    exemples:['Écris à Gestion Tremblay pour qu’il nous envoie ses factures pour la déclaration de TPS/TVQ','Facture Marie Tremblay pour sa déclaration de revenus 2026 : 75 $ plus taxes','Qu’est-ce qui est dû ce mois-ci?','Crée une tâche pour vendredi : appeler Gestion Tremblay pour ses relevés','Change le courriel de Gestion Tremblay pour info@tremblay.ca','Envoie le questionnaire d’incorporation à un nouveau client'],
    guide:`Tu travailles dans Gestion du cabinet (clients, échéances, tâches, demandes de service, facturation).
ACTIONS (après confirmation, sauf mention) :
- {"type":"tache","client_id":"uuid ou null","titre":"...","echeance":"AAAA-MM-JJ","priorite":"basse|normale|haute","responsable":"prénom (« moi » = la personne qui vous parle; omis = elle aussi)","details":"..."}  — équipe : ${[...new Set([moiNom(),...EQN])].filter(Boolean).join(', ')||'(non définie)'}
- {"type":"tache_faite","id":"uuid de la tâche"}
- {"type":"note","client_id":"uuid","texte":"..."} — note au journal du dossier.
- {"type":"modifier_client","client_id":"uuid","champs":{"courriel":"..."}} — champs permis : ${Object.keys(IA_CHAMPS).join(', ')}. statut : actif|inactif|prospect. frequence : mensuelle|trimestrielle|annuelle. fin_exercice au format MM-JJ.
- {"type":"echeance_faite","client_id":"uuid","cle":"clé de l'échéance du contexte"}
- {"type":"modifier_clients","clients":"entreprises"|"particuliers"|"tous"|["uuid",...],"champs":{...}} — même champs que modifier_client, pour plusieurs clients en une seule action (jamais une action par client quand plusieurs clients sont visés).
- {"type":"creer_client","nom":"...","type_client":"entreprise|particulier","courriel":"...","telephone":"...","contact":"...","fin_exercice":"MM-JJ","neq":"...","no_entreprise":"..."} — nouvelle fiche (statut actif).
- {"type":"facture_statut","numero":"F-2026-00031","statut":"payée|annulée"} — marquer une facture payée (date d'aujourd'hui) ou l'annuler.
- {"type":"ouvrir","client_id":"uuid","onglet":"fiche|trousse|contrat|factu|portail|suivi"} — ouvre la fiche du client sur l'onglet voulu (sans confirmation), pour les envois qui se vérifient à l'écran : trousse d'accueil, demande ARC, procuration MR-69, contrat.
- {"type":"ouverture","clients":"entreprises"|"particuliers"|"tous"|["uuid",...],"etapes":["identite","conflits","procRQ","procARC","intranet","anterieurs"],"fait":true} — coche (ou décoche avec "fait":false) des étapes d'ouverture de dossier pour un ou plusieurs clients d'un coup (clients actifs seulement). Étapes : identite (identité vérifiée), conflits (conflits d'intérêts), procRQ (procuration Revenu Québec), procARC (autorisation ARC), intranet (dossier comptable ouvert), anterieurs (documents des années antérieures reçus). Le contrat et le portail se cochent seuls.
- {"type":"demande","client_id":"uuid ou null","service":"id du service","courriel":"..."} — ouvre le formulaire d'envoi prérempli; l'utilisateur relit et envoie lui-même (sans confirmation).
- {"type":"ouvrir_client","client_id":"uuid"} — ouvre la fiche (sans confirmation).
- {"type":"courriel","client_id":"uuid ou null","a":"adresse si pas de client ou autre adresse","objet":"...","message":"...","suivi_jours":7} — rédige et envoie un courriel au nom du cabinet (tu agis comme secrétaire). Style : français québécois professionnel, cordial et concis; commence par « Bonjour [prénom ou nom de la personne-ressource], », paragraphes courts séparés par une ligne vide, listes avec « • » au besoin, termine par « Merci et bonne journée, » ou « Cordialement, » SANS signature (elle est ajoutée automatiquement). LANGUE : si la langue du client est ANGLAIS dans la liste des clients, écris l'objet et le message entièrement en anglais professionnel (« Hello [first name], » … « Thank you and have a great day, » ou « Best regards, »), même si on te parle en français. Ne demande jamais de NAS ni de documents d'identité par courriel : invite plutôt le client à les déposer dans son portail client (https://app.boujradcpa.com/portail.html). "suivi_jours" crée une tâche de suivi (facultatif).
- {"type":"facture","client_id":"uuid ou null","nouveau":{"nom":"...","courriel":"..."},"courriel":"autre adresse facultative","lignes":[{"description":"Préparation de la déclaration de revenus 2026","montant":75}],"taxable":true,"echeance":"AAAA-MM-JJ","envoyer":true} — crée une facture payable par Interac ou par carte et l'envoie au client par courriel (PDF + modes de paiement). Les montants sont AVANT taxes. Quand on nomme un service sans donner de prix (ex. « facture X, déclaration d'impôt 2025 »), prends la description et le prix des services préétablis du contexte, en ajoutant l'année à la description; si ce service n'a pas de prix, demande le montant avant de préparer la facture. Un prix dit par l'utilisateur l'emporte toujours. Si le client n'est pas dans la liste, demande d'abord son nom complet et son courriel, puis utilise "nouveau". Si le client existe sans courriel, demande-le et mets-le dans "courriel". Échéance par défaut : 15 jours.
Les dates relatives (« vendredi », « dans deux semaines ») sont calculées à partir de la date du jour.`,
    actions:{
      tache:{titre:a=>'Nouvelle tâche',verifier:a=>!String(a.titre||'').trim()?'Titre manquant.':a.client_id&&!iaCli(a.client_id)?'Client introuvable.':a.echeance&&!/^\d{4}-\d{2}-\d{2}$/.test(a.echeance)?'Date invalide.':null,
        apercu:a=>`<table><tr><td>Titre</td><td><strong>${esc(a.titre)}</strong></td></tr><tr><td>Client</td><td>${esc(a.client_id?iaCli(a.client_id)?.nom:'Cabinet')}</td></tr><tr><td>Échéance</td><td>${a.echeance?dl(a.echeance):'—'}</td></tr><tr><td>Responsable</td><td>${esc(iaResp(a.responsable)||'—')}</td></tr><tr><td>Priorité</td><td>${esc(a.priorite||'normale')}</td></tr>${a.details?`<tr><td>Détails</td><td>${esc(a.details)}</td></tr>`:''}</table>`,
        executer:async a=>{const resp=iaResp(a.responsable);const{error}=await sb.from('cc_taches').insert({client_id:a.client_id||null,titre:String(a.titre).slice(0,200),details:a.details||null,echeance:a.echeance||null,responsable:resp||null,priorite:['basse','normale','haute'].includes(a.priorite)?a.priorite:'normale'});if(error)throw error;
          if(TRESP==='moi'&&resp&&!estMoi(resp))TRESP='';await load();return`Tâche créée${resp?' pour '+resp:''} : voir l’onglet Tâches`}},
      tache_faite:{titre:a=>'Terminer la tâche',verifier:a=>!TCH.find(t=>t.id===a.id)?'Tâche introuvable.':null,apercu:a=>{const t=TCH.find(x=>x.id===a.id);return `<p style="margin:0">${esc(t?.titre)}${t?.client_id?' — '+esc(iaCli(t.client_id)?.nom):''}</p>`},
        executer:async a=>{const{error}=await sb.from('cc_taches').update({statut:'fait',fait_le:instantISO()}).eq('id',a.id);if(error)throw error;await load();return'Tâche terminée'}},
      note:{titre:a=>'Note au dossier de '+(iaCli(a.client_id)?.nom||'?'),verifier:a=>!iaCli(a.client_id)?'Client introuvable.':!String(a.texte||'').trim()?'Note vide.':null,apercu:a=>`<p style="margin:0;white-space:pre-wrap">${esc(a.texte)}</p>`,
        executer:async a=>{const{error}=await sb.from('cc_notes').insert({client_id:a.client_id,type:'note',texte:String(a.texte).slice(0,4000),auteur:who()});if(error)throw error;await load();return'Note ajoutée'}},
      modifier_clients:{titre:a=>`Modifier ${ouvCibles(a).length} fiche(s) : ${Object.keys(a.champs||{}).map(k=>IA_CHAMPS[k]||k).join(', ')}`,
        verifier:a=>{if(!ouvCibles(a).length)return'Aucun client visé.';const k=Object.keys(a.champs||{});if(!k.length)return'Aucun changement.';const bad=k.filter(x=>!IA_CHAMPS[x]);if(bad.length)return'Champ non permis : '+bad.join(', ');if(k.includes('nom')||k.includes('courriel'))return'Le nom et le courriel se modifient un client à la fois.'},
        apercu:a=>{const L=ouvCibles(a);return`<table>${Object.entries(a.champs||{}).map(([k,v])=>`<tr><td>${esc(IA_CHAMPS[k]||k)}</td><td><strong>${esc(v)}</strong></td></tr>`).join('')}</table><p style="margin:6px 0 0">${L.length} client(s) : ${L.slice(0,12).map(c=>esc(c.nom)).join(', ')}${L.length>12?` et ${L.length-12} autre(s)`:''}.</p>`},
        executer:async a=>{const ch={...a.champs};['employeur','tps_tvq'].forEach(k=>{if(k in ch)ch[k]=ch[k]===true||ch[k]==='true'||ch[k]==='oui'});let n=0;
          for(const c of ouvCibles(a)){const{error}=await sb.from('cc_clients').update({...ch,updated_at:instantISO()}).eq('id',c.id);if(error)throw error;n++}await load();return`${n} fiche(s) mise(s) à jour`}},
      creer_client:{titre:a=>`Nouveau client : ${a.nom||'?'}`,
        verifier:a=>{if(!String(a.nom||'').trim())return'Nom requis.';if(a.courriel&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.courriel))return'Courriel invalide.';if(CLI.some(c=>cleNom(c)===cleNom({nom:a.nom})))return'Ce client existe déjà.'},
        apercu:a=>`<table>${['nom','type_client','courriel','telephone','contact','fin_exercice','neq','no_entreprise'].filter(k=>a[k]).map(k=>`<tr><td>${esc(k==='type_client'?'Type':IA_CHAMPS[k]||k)}</td><td><strong>${esc(a[k])}</strong></td></tr>`).join('')}</table>`,
        executer:async a=>{const part=a.type_client==='particulier',row={nom:a.nom.trim(),type:part?'particulier':'entreprise',statut:'actif',actif:false,tps_tvq:false,ouverture:jourISO()};
          ['courriel','telephone','contact','neq','no_entreprise','adresse','ville','code_postal'].forEach(k=>{if(a[k])row[k]=String(a[k]).trim()});if(!part&&/^\d{2}-\d{2}$/.test(a.fin_exercice||''))row.fin_exercice=a.fin_exercice;
          const{error}=await sb.from('cc_clients').insert(row);if(error)throw error;await load();return`Fiche de ${row.nom} créée`}},
      facture_statut:{titre:a=>`Facture ${a.numero} : ${a.statut}`,
        verifier:a=>{if(!ADMIN)return'Seuls les administrateurs peuvent changer une facture.';const f=FAC.find(x=>x.numero===a.numero);if(!f)return'Facture introuvable.';if(!['payée','annulée'].includes(a.statut))return'Statut : payée ou annulée.';if(f.statut===a.statut)return'Déjà '+a.statut+'.'},
        apercu:a=>{const f=FAC.find(x=>x.numero===a.numero);return`<p style="margin:0">${esc(nomC(f.client_id))} · ${fmt(f.total)} · actuellement « ${esc(f.statut)} » → <strong>${esc(a.statut)}</strong>${a.statut==='payée'?' (payée aujourd’hui)':''}</p>`},
        executer:async a=>{const f=FAC.find(x=>x.numero===a.numero),up={statut:a.statut};if(a.statut==='payée')up.paye_le=jourISO();const{error}=await sb.from('cc_factures').update(up).eq('id',f.id);if(error)throw error;await load();return`Facture ${f.numero} : ${a.statut}`}},
      ouvrir:{titre:a=>`Ouvrir ${iaCli(a.client_id)?.nom||'?'}`,auto:true,
        verifier:a=>iaCli(a.client_id)?'':'Client introuvable.',
        executer:async a=>{const c=iaCli(a.client_id);EDIT=c;FT=['fiche','trousse','contrat','factu','portail','suivi'].includes(a.onglet)?a.onglet:'fiche';CED=null;TAB='cli';render();window.scrollTo(0,0);return`Fiche de ${c.nom} ouverte`}},
      ouverture:{titre:a=>{const L=ouvCibles(a);return`Ouverture de dossier : ${(a.etapes||[]).map(k=>CHK.find(c=>c[0]===k)?.[1]||k).join(', ')} — ${a.fait===false?'décocher':'cocher'} pour ${L.length} client(s)`},
        verifier:a=>{const E=(a.etapes||[]).filter(k=>CHK.some(c=>c[0]===k&&!c[2]));if(!E.length)return'Aucune étape valide (identite, conflits, procRQ, procARC, intranet, anterieurs).';if(!ouvCibles(a).length)return'Aucun client visé.'},
        apercu:a=>{const L=ouvCibles(a);return`<p style="margin:0">${L.length} client(s) : ${L.slice(0,12).map(c=>esc(c.nom)).join(', ')}${L.length>12?` et ${L.length-12} autre(s)`:''}.</p>`},
        executer:async a=>{const E=(a.etapes||[]).filter(k=>CHK.some(c=>c[0]===k&&!c[2])),auj=jourISO();let n=0;
          for(const c of ouvCibles(a)){const chk={...(c.checklist||{})};E.forEach(k=>{if(a.fait===false)delete chk[k];else chk[k]=chk[k]||auj});const{error}=await sb.from('cc_clients').update({checklist:chk}).eq('id',c.id);if(error)throw error;c.checklist=chk;n++}
          await load();return`Étapes d’ouverture mises à jour pour ${n} client(s)`}},
      modifier_client:{titre:a=>'Modifier la fiche de '+(iaCli(a.client_id)?.nom||'?'),
        verifier:a=>{const c=iaCli(a.client_id);if(!c)return'Client introuvable.';const k=Object.keys(a.champs||{});if(!k.length)return'Aucun changement.';const bad=k.filter(x=>!IA_CHAMPS[x]);if(bad.length)return'Champ non permis : '+bad.join(', ');
          const v=a.champs;if(v.statut&&!['actif','inactif','prospect'].includes(v.statut))return'Statut invalide.';if(v.frequence&&!['mensuelle','trimestrielle','annuelle'].includes(v.frequence))return'Fréquence invalide.';if(v.fin_exercice&&!/^\d{2}-\d{2}$/.test(v.fin_exercice))return'Fin d’exercice : format MM-JJ.';if(v.courriel&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.courriel))return'Courriel invalide.'},
        capture:a=>{const c=iaCli(a.client_id)||{};return Object.fromEntries(Object.keys(a.champs||{}).map(k=>[k,c[k]??null]))},
        apercu:a=>{const c=a._avant||iaCli(a.client_id)||{};return `<table><tr><th>Champ</th><th>Avant</th><th>Après</th></tr>${Object.entries(a.champs||{}).map(([k,v])=>`<tr><td>${esc(IA_CHAMPS[k]||k)}</td><td>${esc(c[k]??'—')}</td><td><strong>${esc(v)}</strong></td></tr>`).join('')}</table>`},
        executer:async a=>{const ch={...a.champs,updated_at:instantISO()};['employeur','tps_tvq'].forEach(k=>{if(k in ch)ch[k]=ch[k]===true||ch[k]==='true'||ch[k]==='oui'});
          const{error}=await sb.from('cc_clients').update(ch).eq('id',a.client_id);if(error)throw error;await sb.from('cc_notes').insert({client_id:a.client_id,type:'note',texte:'Fiche modifiée par l’assistant : '+Object.keys(a.champs).map(k=>IA_CHAMPS[k]).join(', '),auteur:who()});await load();return'Fiche mise à jour'}},
      echeance_faite:{titre:a=>'Marquer l’échéance comme faite',verifier:a=>!iaCli(a.client_id)?'Client introuvable.':!a.cle?'Échéance manquante.':null,apercu:a=>`<p style="margin:0">${esc(iaCli(a.client_id)?.nom)} — ${esc(a.cle)}</p>`,
        executer:async a=>{const{error}=await sb.from('cc_echeances').insert({client_id:a.client_id,cle:a.cle,par:who()});if(error)throw error;await load();return'Échéance marquée comme faite'}},

      facture:{titre:a=>`Facture à ${a.client_id?iaCli(a.client_id)?.nom:a.nouveau?.nom||'?'}${a.envoyer!==false?' — envoi par courriel':''}`,
        capture:a=>({courriel:a.courriel||(a.client_id?iaCli(a.client_id)?.courriel:a.nouveau?.courriel)||''}),
        verifier:a=>{if(!ADMIN)return'Seuls les administrateurs peuvent facturer.';const L=(a.lignes||[]).filter(l=>String(l.description||'').trim()&&+l.montant>0);if(!L.length)return'Aucune ligne de facture.';const ok=m=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m||'');
          if(a.client_id){if(!iaCli(a.client_id))return'Client introuvable.'}else if(!a.nouveau?.nom||!ok(a.nouveau?.courriel))return'Nom et courriel du nouveau client requis.';
          const to=a.courriel||(a.client_id?iaCli(a.client_id)?.courriel:a.nouveau?.courriel);if(a.envoyer!==false&&!ok(to))return'Aucun courriel valide pour envoyer la facture : précisez-le.';if(a.echeance&&!/^\d{4}-\d{2}-\d{2}$/.test(a.echeance))return'Échéance invalide.'},
        apercu:a=>{const L=(a.lignes||[]).filter(l=>+l.montant>0),t=F().taxes(L.reduce((s,l)=>s+ +l.montant,0),a.taxable!==false),to=a._avant?.courriel||a.courriel;
          return `<table>${a.nouveau?`<tr><td colspan="2"><strong>Nouveau client :</strong> ${esc(a.nouveau.nom)} (${esc(a.nouveau.courriel)})</td></tr>`:''}${L.map(l=>`<tr><td>${esc(l.description)}</td><td class="n">${fmt(+l.montant)}</td></tr>`).join('')}<tr><td>TPS</td><td class="n">${fmt(t.tps)}</td></tr><tr><td>TVQ</td><td class="n">${fmt(t.tvq)}</td></tr><tr><td><strong>Total</strong></td><td class="n"><strong>${fmt(t.total)}</strong></td></tr></table>
          <p style="margin:6px 0 0">Payable par ${[PAR.interac?'Interac':'',PAR.carte==='oui'?'carte de crédit':''].filter(Boolean).join(' ou ')||'— (ajoutez le courriel Interac dans Facturation > Paramètres)'}${a.echeance?' · échéance '+dl(a.echeance):' · payable sur réception'}${a.envoyer!==false?`<br>Après la création, la facture et le courriel s’ouvrent pour vérification : vous pourrez changer le destinataire (${esc(to)}) avant d’envoyer.`:'<br>Non envoyée.'}</p>`},
        executer:async a=>{let cid=a.client_id;if(!cid)cid=(await nouveauClient(a.nouveau.nom.trim(),a.nouveau.courriel.trim())).id;
          const lignes=(a.lignes||[]).filter(l=>+l.montant>0).map(l=>({description:String(l.description).trim().slice(0,200),montant:F().r2(+l.montant)})),t=F().taxes(lignes.reduce((s,l)=>s+l.montant,0),a.taxable!==false);
          const{data:f,error}=await sb.from('cc_factures').insert({client_id:cid,lignes,...t,mode:'autre',statut:'à payer',echeance:a.echeance||jourISO(),emetteur:emetteur(),date:jourISO()}).select().single();if(error)throw error;
          FAC.push(f);await load();if(a.envoyer===false)return`Facture ${f.numero} créée (${fmt(f.total)})`;
          if(a.courriel&&!iaCli(cid)?.courriel){await sb.from('cc_clients').update({courriel:a.courriel}).eq('id',cid);const c=CLI.find(x=>x.id===cid);if(c)c.courriel=a.courriel}
          else if(a.courriel){const c=CLI.find(x=>x.id===cid);if(c&&c.courriel!==a.courriel)setTimeout(()=>{const i=$('feTo');if(i){i.value=a.courriel;i.dispatchEvent(new Event('input'))}},50)}
          const envoyee=await dlgEnvoiFacture(FAC.find(x=>x.id===f.id)||f);return envoyee?`Facture ${f.numero} (${fmt(f.total)}) vérifiée et envoyée`:`Facture ${f.numero} (${fmt(f.total)}) créée, non envoyée`}},
      courriel:{titre:a=>`Courriel à ${a.client_id?iaCli(a.client_id)?.nom:a.a||'?'}`,
        capture:a=>({to:a.a||(a.client_id?iaCli(a.client_id)?.courriel:'')||''}),
        verifier:a=>{const to=a._avant?.to||a.a||(a.client_id?iaCli(a.client_id)?.courriel:'');if(a.client_id&&!iaCli(a.client_id))return'Client introuvable.';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to||''))return'Aucun courriel valide pour ce destinataire : précisez l’adresse.';if(!String(a.objet||'').trim()||!String(a.message||'').trim())return'Objet ou message manquant.'},
        apercu:a=>`<table><tr><td>À</td><td><strong>${esc(a._avant?.to||a.a||iaCli(a.client_id)?.courriel||'')}</strong></td></tr><tr><td>Objet</td><td>${esc(a.objet)}</td></tr></table><div style="white-space:pre-wrap;margin-top:8px;padding:8px 10px;background:#f6f7fa;border-radius:8px;font-size:13px">${esc(a.message)}</div><p style="margin:6px 0 0;font-size:12.5px;color:#667085">La signature du cabinet avec le logo est ajoutée automatiquement.</p>`,
        executer:async a=>{const to=a._avant?.to||a.a||iaCli(a.client_id)?.courriel;await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:String(a.objet).slice(0,200),text:String(a.message).replace(/\n*Boujrad CPA Inc\.?\s*$/,'')+'\n\nBoujrad CPA Inc.'});
          if(a.client_id){await sb.from('cc_notes').insert({client_id:a.client_id,type:'courriel',texte:`Courriel envoyé à ${to} : ${a.objet}`,auteur:who()});if(a.suivi_jours>0)await sb.from('cc_taches').insert({client_id:a.client_id,titre:`Suivi : ${a.objet}`,echeance:new Date(Date.now()+a.suivi_jours*864e5).toLocaleDateString('fr-CA'),priorite:'normale'});await load()}
          return`Courriel envoyé à ${to}${a.client_id&&a.suivi_jours>0?` · suivi dans ${a.suivi_jours} jours`:''}`}},
      demande:{auto:true,titre:()=>'',apercu:()=>'',executer:async a=>{if(!window.MODELES?.liste.some(x=>x.id===a.service))throw new Error('service inconnu');DTM=a.service;DTC=a.client_id&&iaCli(a.client_id)?a.client_id:'';DTE=false;DTV=null;DTQ=true;TAB='dt';render();
        setTimeout(()=>{if(a.courriel&&$('dtE'))$('dtE').value=a.courriel;$('dtGo')?.scrollIntoView({block:'center'})},400);return'Formulaire de demande ouvert : relisez puis cliquez sur Envoyer'}},
      ouvrir_client:{auto:true,titre:()=>'',apercu:()=>'',executer:async a=>{const c=iaCli(a.client_id);if(!c)throw new Error('client introuvable');EDIT=c;FT='fiche';CED=null;TAB='cli';render();window.scrollTo(0,0);return'Fiche ouverte : '+c.nom}}}})}
async function start(s){$('auth').hidden=true;if(window.deuxFacteurs)await window.deuxFacteurs(sb);const{data:m}=await sb.from('tl_membres').select('role').eq('user_id',s.user.id).maybeSingle();
  if(!m){$('auth').hidden=false;$('aM').textContent='Ce compte n’est pas autorisé dans l’intranet. Les clients utilisent le Portail client.';$('aM').className='msg err';await sb.auth.signOut();return}
  $('auth').hidden=true;$('app').hidden=false;$('who').hidden=false;$('whoE').textContent=s.user.email;ME=s.user.id;ADMIN=m.role!=='membre';sb.from('tl_membres').select('email').then(({data})=>{EQN=[...new Set((data||[]).map(x=>prenomMail(x.email)).filter(Boolean))]}).catch(()=>{});load().then(()=>{if(lireHash()){NAVC=true;try{render()}finally{NAVC=false}}iaInitC();pcLierFiches();relancesDuJour()})}
$('aF').onsubmit=async e=>{e.preventDefault();$('aM').textContent='Connexion…';const{data,error}=await sb.auth.signInWithPassword({email:$('aE').value.trim(),password:$('aP').value});if(error){$('aM').textContent='Courriel ou mot de passe invalide.';$('aM').className='msg err';return}start(data.session)};
$('out').onclick=()=>sb.auth.signOut().then(()=>location.reload());
(async()=>{const{data:{session}}=await sb.auth.getSession();session?start(session):$('auth').hidden=false;
  /* même navigateur : une connexion au portail client (autre onglet) remplace la session du cabinet. On le détecte tout de suite
     au lieu de laisser échouer les enregistrements (« row-level security ») */
  const uid0=session?.user?.id;sb.auth.onAuthStateChange((ev,s)=>{if(!uid0||ev==='TOKEN_REFRESHED'||ev==='INITIAL_SESSION')return;if(s?.user?.id!==uid0){
    alert('Votre session du cabinet a été remplacée : un autre compte s’est connecté dans ce navigateur (par exemple un essai du portail client).\n\nLa page va se recharger : reconnectez-vous avec votre compte du cabinet. Pour tester le portail client, utilisez une fenêtre de navigation privée.');location.reload()}})})();
/* messages du portail de clients sans dossier : créer la fiche (et la relier au compte) ou marquer traité */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pcmok],[data-pcmcli]');if(!b)return;const m=PCM.find(x=>x.id===(b.dataset.pcmok||b.dataset.pcmcli));if(!m)return;b.disabled=true;
  try{if(b.dataset.pcmcli){const c=await nouveauClient(m.nom||m.courriel,m.courriel);const r=await sb.from('cc_acces').insert({client_id:c.id,courriel:m.courriel,user_id:m.user_id,joint_le:instantISO()});if(r.error)throw r.error;
      await sb.from('cc_notes').insert({client_id:c.id,type:'note',texte:`Message du portail (${dl(m.created_at)}) : ${m.texte||''}${(m.fichiers||[]).length?` — ${(m.fichiers||[]).length} document(s) : `+m.fichiers.map(f=>f.nom).join(', '):''}`,auteur:who()})}
    const{error}=await sb.from('pc_messages').update({traite_le:instantISO(),traite_par:who()}).eq('id',m.id);if(error)throw error;
    notify(b.dataset.pcmcli?'Fiche créée et reliée à son compte du portail':'Marqué traité');if(b.dataset.pcmcli){EDIT={id:CLI[CLI.length-1].id};FT='fiche';await reopen()}else{await load();render()}}
  catch(err){notify('Impossible : '+(err.message||err),1);b.disabled=false}});
/* ---------- import de clients (export TaxCycle « Coordonnées », ou tout Excel/CSV avec Nom, Prénom, Courriel…) ----------
   Crée des fiches de particuliers. Ignore les personnes à charge, le NAS et tout numéro d'identification (jamais lus).
   Une seule fiche par personne (nom + date de naissance, sinon nom + courriel); ce qui existe déjà au dossier n'est pas touché. */
const XLSX_URL='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
const chargerXLSX=()=>window.XLSX?Promise.resolve(window.XLSX):new Promise((ok,ko)=>{const t=document.createElement('script');t.src=XLSX_URL;t.onload=()=>ok(window.XLSX);t.onerror=()=>ko(new Error('lecteur Excel introuvable (connexion Internet?)'));document.head.appendChild(t)});
const sansAcc=x=>String(x??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9@.]+/g,' ').trim();
const casse=x=>{x=String(x??'').trim().replace(/\s+/g,' ');return x&&x===x.toUpperCase()&&/[A-Z]/.test(x)?x.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()):x};
const IMPCOL={nom:['last name','nom de famille','nom'],prenom:['first name','prenom'],courriel:['email address','email','courriel','adresse courriel'],mobile:['mobile','cellulaire','cell'],tel:['home','telephone','tel','phone'],
  app:['apartment','app','appartement','suite','bureau'],rue:['street','adresse','rue'],ville:['city','ville'],cp:['postal code','code postal'],prov:['province'],naiss:['birth date','date de naissance','naissance'],
  langue:['preferred language','langue','language'],menage:['household','menage'],role:['taxpayer type','taxpayer','type de contribuable'],cjp:['spouse first name'],cjn:['spouse last name']};
/* rapport des déclarations T2 du Gestionnaire de clients de TaxCycle : une fiche d'entreprise par société
   (nom, numéro d'entreprise de la référence « 123456789 RC0001 », fin d'exercice de la dernière déclaration, province) */
function impSocietes(rows){const H=Object.keys(rows[0]||{}),k=re=>H.find(h=>re.test(sansAcc(h)));
  const cEnt=k(/^entity name$|^nom de l.?entreprise$/),cNom=cEnt&&rows.some(r=>String(r[cEnt]||'').trim())?cEnt:k(/^nom$|^name$/),cRef=k(/^reference/)||k(/^number$|^numero$/),cApp=k(/^apartment$|^suite$|^app/),cFe=k(/^fin d.?exercice$|^year end$/),cPr=k(/^province dec 31$|^province$/);
  /* colonnes facultatives (selon la mise en page choisie dans le Gestionnaire de clients) */
  const cMail=k(/courriel|e ?mail/),cTel=k(/telephone|^phone|^tel$|^work$|^bureau$/)||k(/^mobile$|^home$/),cRue=k(/^adresse$|^street$|^rue$|adresse postale/),cVil=k(/^ville$|^city$/),cCp=k(/code postal|postal code/),
    cNeq=k(/^neq$|numero d.entreprise du quebec|quebec enterprise/),cNid=k(/identification.*quebec|numero d.identification|^nid$|quebec id/),cTvq=k(/tvq|qst/),cTps=k(/^tps|gst/),cCt=k(/personne.ressource|^contact$|signataire/)||(cNom===cEnt?k(/^name$/):null);
  if(!cNom||!(cFe||cRef&&rows.some(r=>/RC\d{4}/i.test(String(r[cRef]||'')))))return null;
  const M=new Map();for(const r of rows){const nom=String(r[cNom]||'').trim().replace(/\.{2,}$/,'.');if(!nom)continue;
    const ref=String(r[cRef]||'').trim(),ne=/^(\d{9})\s*RC\d{4}$/i.test(ref)?ref.slice(0,9):'';/* jamais un NAS : seulement un numéro d'entreprise « RC » */
    const fe=cFe?String(r[cFe]||'').slice(0,10):'',cle=sansAcc(nom).replace(/[.@]/g,' ').replace(/\b(inc|ltee|limitee|corp|corporation)\b/g,'').replace(/\s+/g,' ').trim(),o=M.get(cle)||{nom,no_entreprise:null,fe:'',prov:'',x:{}};if(ne&&!o.no_entreprise)o.no_entreprise=ne;
    if(/^\d{4}-\d{2}-\d{2}$/.test(fe)&&fe>o.fe){o.fe=fe;o.nom=nom}if(cPr&&r[cPr])o.prov=String(r[cPr]);
    const pr=(c,f,t=x=>x)=>{const v=c?String(r[c]??'').trim():'';if(v&&!o.x[f])o.x[f]=t(v)};
    pr(cMail,'courriel',x=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.toLowerCase())?x.toLowerCase():'');pr(cTel,'telephone');pr(cRue,'adresse',x=>{const ap=cApp?String(r[cApp]||'').trim():'';return ap?`${ap}-${casse(x)}`:casse(x)});pr(cVil,'ville',casse);pr(cCp,'code_postal',x=>{const c=x.toUpperCase().replace(/\s+/g,'');return/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(c)?c.slice(0,3)+' '+c.slice(3):x});
    pr(cNeq,'neq',x=>(x.match(/\b(\d{10})\b/)||[])[1]||'');pr(cNid,'_nid',x=>(x.match(/\b(\d{10})\b/)||[])[1]||'');pr(cTvq,'no_tvq');pr(cTps,'no_tps');pr(cCt,'contact',casse);
    M.set(cle,o)}
  return{L:[...M.values()].map(o=>({nom:o.nom,contact:o.x.contact||null,courriel:o.x.courriel||null,telephone:o.x.telephone||null,adresse:o.x.adresse||null,ville:o.x.ville||null,code_postal:o.x.code_postal||null,
    province:/quebec|^qc$/.test(sansAcc(o.prov))||!o.prov?'QC':/ontario/.test(sansAcc(o.prov))?'ON':o.prov.slice(0,20),langue:'fr',neq:o.x.neq||null,no_tps:o.x.no_tps||null,no_tvq:o.x.no_tvq||null,_nid:o.x._nid||'',
    _ent:1,no_entreprise:o.no_entreprise,fin_exercice:o.fe?o.fe.slice(5):'12-31',_fe:o.fe,_conj:null})),charge:0}}
/* fiches déjà au dossier : on complète seulement les champs vides (rien n'est remplacé) */
const IMP_COMPL=['contact','courriel','telephone','adresse','ville','code_postal','neq','no_entreprise','no_tps','no_tvq'];
function impComplements(L){const out=[];for(const x of L){if(!x._existe)continue;const c=CLI.find(c=>(x.no_entreprise&&c.no_entreprise===x.no_entreprise)||sansAcc(c.nom)===sansAcc(x.nom));if(!c)continue;
    const u={};IMP_COMPL.forEach(f=>{if(x[f]&&!c[f])u[f]=x[f]});if(x._fe&&!c.fin_exercice)u.fin_exercice=x.fin_exercice;if(x._nid&&!c.registre?.nid)u.registre={...(c.registre||{}),nid:x._nid};
    if(Object.keys(u).length)out.push({c,u})}return out}
function impLignes(rows){const H=Object.keys(rows[0]||{}),col=k=>H.find(h=>IMPCOL[k].includes(sansAcc(h)));const C=Object.fromEntries(Object.keys(IMPCOL).map(k=>[k,col(k)]));
  if(!C.nom&&!C.prenom)throw new Error('colonnes « Nom » et « Prénom » introuvables');
  const v=(r,k)=>C[k]?r[C[k]]:'',iso=d=>d instanceof Date&&!isNaN(d)?new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10):/^\d{4}-\d{2}-\d{2}/.test(String(d||''))?String(d).slice(0,10):'';
  const pers=r=>{const prenom=casse(v(r,'prenom')),nomF=casse(v(r,'nom')),nom=[prenom,nomF].filter(Boolean).join(' '),courriel=String(v(r,'courriel')||'').trim().toLowerCase();
    return{nom,courriel:/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(courriel)?courriel:null,telephone:String(v(r,'mobile')||v(r,'tel')||'').trim()||null,naiss:iso(v(r,'naiss'))}};
  /* le conjoint n'a pas sa propre fiche : il est ajouté comme « autre personne » dans la fiche du contribuable principal */
  const role=r=>sansAcc(v(r,'role')),estConj=r=>/partner|conjoint|epoux/.test(role(r)),cj=r=>sansAcc([v(r,'cjp'),v(r,'cjn')].filter(Boolean).join(' '));
  const conjs=rows.filter(estConj).map(r=>({r,p:pers(r)}));let charge=0;const vus=new Map(),out=[];
  for(const r of rows){if(/dependant|charge/.test(role(r))){charge++;continue}if(estConj(r))continue;
    const p=pers(r);if(!p.nom)continue;const cle=sansAcc(p.nom)+'|'+(p.naiss||p.courriel);if(vus.has(cle))continue;vus.set(cle,1);
    const k=cj(r),q=k?conjs.find(x=>!x.pris&&sansAcc(x.p.nom)===k):null;if(q)q.pris=1;
    const conj=q?{nom:q.p.nom,role:'Conjoint(e)',courriel:q.p.courriel&&q.p.courriel!==p.courriel?q.p.courriel:'',telephone:q.p.telephone&&q.p.telephone!==p.telephone?q.p.telephone:'',_naiss:q.p.naiss}:k?{nom:[casse(v(r,'cjp')),casse(v(r,'cjn'))].filter(Boolean).join(' '),role:'Conjoint(e)',courriel:'',telephone:''}:null;
    const cp=String(v(r,'cp')||'').toUpperCase().replace(/\s+/g,''),prov=sansAcc(v(r,'prov')),app=String(v(r,'app')||'').trim(),rue=casse(v(r,'rue'));
    out.push({nom:p.nom,contact:p.nom,courriel:p.courriel,telephone:p.telephone,adresse:rue?(app?`${app}-${rue}`:rue):null,ville:casse(v(r,'ville'))||null,code_postal:/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(cp)?cp.slice(0,3)+' '+cp.slice(3):(cp||null),
      province:/quebec|^qc$/.test(prov)?'QC':/ontario|^on$/.test(prov)?'ON':prov?String(v(r,'prov')).slice(0,20):'QC',langue:/^(en|english|anglais)/.test(sansAcc(v(r,'langue')))?'en':'fr',_naiss:p.naiss,_conj:conj})}
  /* conjoint sans contribuable principal dans le fichier : sa propre fiche */
  conjs.filter(x=>!x.pris&&x.p.nom).forEach(({r,p})=>{const cle=sansAcc(p.nom)+'|'+(p.naiss||p.courriel);if(vus.has(cle))return;vus.set(cle,1);out.push({nom:p.nom,contact:p.nom,courriel:p.courriel,telephone:p.telephone,adresse:casse(v(r,'rue'))||null,ville:casse(v(r,'ville'))||null,code_postal:null,province:'QC',langue:'fr',_naiss:p.naiss,_conj:null})});
  return{L:out,charge}}
/* un ancien import a créé une fiche par conjoint : on la retire (si rien n'y est rattaché) et on ajoute le conjoint à la fiche du principal */
/* doublons : même nom (sans « inc. », accents ni ponctuation) */
const cleNom=c=>sansAcc(c.nom).replace(/[.@]/g,' ').replace(/\b(inc|ltee|limitee|corp|corporation)\b/g,'').replace(/\s+/g,' ').trim();
function dbls(){const M=new Map();CLI.forEach(c=>{const k=c.type+'|'+cleNom(c);M.set(k,[...(M.get(k)||[]),c])});return[...M.values()].filter(g=>g.length>1)}
const complet=c=>['courriel','telephone','adresse','neq','no_entreprise','no_tps','no_tvq','contact'].filter(f=>c[f]).length+(ficheVide(c.id)?0:100);
/* clients visés par une action « ouverture » de l'assistant */
const ouvCibles=a=>Array.isArray(a.clients)?CLI.filter(c=>a.clients.includes(c.id)):CLI.filter(c=>(c.statut||'actif')==='actif'&&(a.clients==='tous'||(a.clients==='particuliers')===(c.type==='particulier')));
/* JSON de l'IA coupé ou mal fermé : on retire le dernier élément incomplet et on referme */
function jsonTolerant(t){try{return JSON.parse(t)}catch(e){}let x=t;for(let k=0;k<200&&x.length>2;k++){const cut=Math.max(x.lastIndexOf('},'),x.lastIndexOf('}]'));if(cut<0)break;x=x.slice(0,cut+1);
    const ouv=[];let str=false,esc_=false;for(const ch of x){if(str){if(esc_)esc_=false;else if(ch==='\\')esc_=true;else if(ch==='"')str=false;continue}if(ch==='"')str=true;else if(ch==='{'||ch==='[')ouv.push(ch);else if(ch==='}'||ch===']')ouv.pop()}
    const fin=ouv.reverse().map(c=>c==='{'?'}':']').join('');try{const o=JSON.parse(x+fin);if(o&&typeof o==='object'){o.message=(o.message||'')+' (réponse incomplète : seules les actions complètes sont proposées)';return o}}catch(e){}}
  throw new Error('réponse de l’IA illisible')}
const ficheVide=id=>![ACC,FAC,CTR,PUB,NOT,TCH,SVC,MSG,DEM].some(T=>(T||[]).some(x=>x.client_id===id));
function impFusions(L){const out=[];for(const x of L){if(!x._conj)continue;const pr=CLI.find(c=>c.type==='particulier'&&sansAcc(c.nom)===sansAcc(x.nom)),sp=CLI.find(c=>c.type==='particulier'&&c.id!==pr?.id&&sansAcc(c.nom)===sansAcc(x._conj.nom)&&/^Importé de TaxCycle/.test(c.notes||''));
    if(pr&&sp&&ficheVide(sp.id)&&!(pr.contacts||[]).some(k=>sansAcc(k.nom)===sansAcc(sp.nom)))out.push({pr,sp,conj:{...x._conj,courriel:sp.courriel&&sp.courriel!==pr.courriel?sp.courriel:x._conj.courriel,telephone:sp.telephone&&sp.telephone!==pr.telephone?sp.telephone:x._conj.telephone}})}return out}
async function impOuvrir(){let d=$('impDlg');if(!d){d=document.createElement('dialog');d.id='impDlg';d.style.cssText='max-width:980px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=`<h2 style="margin:0 0 6px">Importer des clients</h2><p class="sub" style="margin:0 0 10px;font-size:14px">Dans TaxCycle : Gestionnaire de clients › menu Exporter › <b>Exporter les coordonnées vers un classeur Excel</b>. Un fichier Excel ou CSV avec les colonnes Nom, Prénom et Courriel fonctionne aussi.<br>Les personnes à charge et le NAS sont ignorés : le NAS n’est jamais lu ni enregistré.</p>
    <label class="f"><b>Fichier (.xlsx, .xls, .csv)</b><input type="file" id="impF" accept=".xlsx,.xls,.csv"></label><div id="impR" style="margin-top:12px"></div>
    <div class="row" style="margin-top:12px;gap:8px"><button class="pri" id="impGo" disabled>Créer les fiches</button><button id="impX">Fermer</button><span class="msg" id="impM"></span></div>`;
  d.showModal();$('impX').onclick=()=>d.close();let L=[],FUS=[],CMP=[];
  $('impF').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('impR').innerHTML='<p class="sub">Lecture…</p>';$('impGo').disabled=true;
    try{const X=await chargerXLSX(),wb=X.read(await f.arrayBuffer(),{type:'array',cellDates:true}),rows=X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
      const r=impSocietes(rows)||impLignes(rows);L=r.L;
      const exM=new Set(CLI.map(c=>(c.courriel||'').toLowerCase()).filter(Boolean)),exN=new Set(CLI.map(c=>sansAcc(c.nom)));
      const exB=new Set(CLI.map(c=>c.no_entreprise).filter(Boolean));L.forEach(x=>{x._existe=(x.no_entreprise&&exB.has(x.no_entreprise))||exN.has(sansAcc(x.nom))||(x.courriel&&exM.has(x.courriel)&&CLI.some(c=>(c.courriel||'').toLowerCase()===x.courriel&&sansAcc(c.nom)===sansAcc(x.nom)))});FUS=impFusions(L);CMP=impComplements(L);
      const neufs=L.filter(x=>!x._existe),sansM=neufs.filter(x=>!x.courriel).length;
      $('impR').innerHTML=`<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="pill ok">${neufs.length} fiche${neufs.length>1?'s':''} à créer</span><span class="pill">${L.length-neufs.length} déjà au dossier (non modifiées)</span>${r.charge?`<span class="pill">${r.charge} personne${r.charge>1?'s':''} à charge ignorée${r.charge>1?'s':''}</span>`:''}${sansM&&!L[0]?._ent?`<span class="pill g">${sansM} sans courriel</span>`:''}${L[0]?._ent?'<span class="pill g">À compléter dans chaque fiche : NEQ, personne-ressource, courriel, TPS/TVQ, employeur</span>':''}</div>${FUS.length?`<div class="msg" style="margin:0 0 10px;padding:10px 12px;border:2px solid var(--gold,#c99d45);border-radius:10px"><strong>${FUS.length} conjoint${FUS.length>1?'s ont':' a'} sa propre fiche</strong> (import précédent) : ils seront ajoutés comme « autre personne » dans la fiche du contribuable principal, et leur fiche séparée retirée (seulement si rien n’y est rattaché). <button class="pri sm" id="impFus">Regrouper les couples</button></div>`:''}${CMP.length?`<div class="msg" style="margin:0 0 10px;padding:10px 12px;border:2px solid var(--gold,#c99d45);border-radius:10px"><strong>${CMP.length} fiche${CMP.length>1?'s':''} déjà au dossier à compléter</strong> avec ce fichier (${[...new Set(CMP.flatMap(x=>Object.keys(x.u)))].map(f=>({contact:'personne-ressource',courriel:'courriel',telephone:'téléphone',adresse:'adresse',ville:'ville',code_postal:'code postal',neq:'NEQ',no_entreprise:'NE',no_tps:'TPS',no_tvq:'TVQ',fin_exercice:'fin d’exercice',registre:'no d’identification Québec'}[f]||f)).join(', ')}) : seuls les champs vides sont remplis, rien n’est remplacé. <button class="pri sm" id="impCmp">Compléter les fiches</button></div>`:''}
        <div style="max-height:380px;overflow:auto;border:1px solid var(--line);border-radius:10px"><table style="font-size:13px"><thead><tr><th><input type="checkbox" id="impTout" checked></th><th>Nom</th>${L[0]?._ent?'<th>Numéro d’entreprise</th><th>Fin d’exercice</th><th>Dernière déclaration</th><th></th>':'<th>Courriel</th><th>Téléphone</th><th>Adresse</th><th>Conjoint</th>'}</tr></thead><tbody>
        ${L.map((x,i)=>`<tr${x._existe?' style="opacity:.5"':''}><td><input type="checkbox" data-imp="${i}" ${x._existe?'disabled':'checked'}></td><td>${esc(x.nom)}${x._existe?' <small class="sub">(déjà au dossier)</small>':''}</td>${x._ent?`<td>${esc(x.no_entreprise||'— (à compléter)')}</td><td>${esc(x.fin_exercice)}</td><td>${x._fe?dl(x._fe):'—'}</td><td></td>`:`<td>${esc(x.courriel||'—')}</td><td>${esc(x.telephone||'')}</td><td>${esc([x.adresse,x.ville,x.code_postal].filter(Boolean).join(', '))}</td><td>${esc(x._conj?.nom||'')}</td>`}</tr>`).join('')}</tbody></table></div>
        <p class="sub" style="font-size:13px;margin:6px 0 0">Une fiche par ménage : le contribuable principal, avec son conjoint dans « Autres personnes ». Les personnes à charge ne sont pas importées. Avec le même courriel que sa fiche, le client sera relié tout seul quand il créera son accès au portail.</p>`;
      $('impTout').onchange=ev=>d.querySelectorAll('[data-imp]:not(:disabled)').forEach(c=>c.checked=ev.target.checked);
      $('impGo').disabled=!neufs.length;$('impM').textContent='';
      $('impCmp')?.addEventListener('click',async ev=>{ev.target.disabled=true;let n=0;
        try{for(const{c,u}of CMP){let r=await sb.from('cc_clients').update({...u,updated_at:instantISO()}).eq('id',c.id);if(r.error&&/registre/.test(r.error.message||'')){const{registre:_,...v}=u;r=await sb.from('cc_clients').update({...v,updated_at:instantISO()}).eq('id',c.id)}if(r.error)throw r.error;n++;$('impM').textContent=`${n} / ${CMP.length} fiches complétées…`}
          notify(`${n} fiche(s) complétée(s)`);await load();d.close();render()}catch(err){$('impM').textContent=`Arrêt après ${n} fiche(s) : ${err.message||err}`;await load()}});
      $('impFus')?.addEventListener('click',async ev=>{if(!confirm(`Regrouper ${FUS.length} couple(s)? Les fiches séparées des conjoints seront supprimées (elles n’ont aucune facture, aucun contrat, aucun document ni accès au portail).`))return;ev.target.disabled=true;let n=0;
        try{for(const f of FUS){const contacts=[...(f.pr.contacts||[]),{nom:f.conj.nom,role:'Conjoint(e)',courriel:f.conj.courriel||'',telephone:f.conj.telephone||''}];
            const u=await sb.from('cc_clients').update({contacts,groupe:null,updated_at:instantISO()}).eq('id',f.pr.id);if(u.error)throw u.error;
            const dl_=await sb.from('cc_clients').delete().eq('id',f.sp.id);if(dl_.error)throw dl_.error;n++;$('impM').textContent=`${n} / ${FUS.length} couples regroupés…`}
          notify(`${n} couple(s) regroupé(s)`);await load();d.close();render()}
        catch(err){$('impM').textContent=`Arrêt après ${n} couple(s) : ${err.message||err}. Relancez : les couples déjà regroupés sont reconnus.`;await load()}})}
    catch(err){$('impR').innerHTML=`<p class="msg err">Lecture impossible : ${esc(err.message||String(err))}</p>`}};
  $('impGo').onclick=async()=>{const choix=[...d.querySelectorAll('[data-imp]:checked:not(:disabled)')].map(c=>L[+c.dataset.imp]);if(!choix.length){$('impM').textContent='Aucune fiche cochée.';return}
    if(!confirm(`Créer ${choix.length} fiche${choix.length>1?'s':''} ${choix[0]?._ent?'d’entreprise':'de particulier'}${choix.length>1?'s':''}?`))return;$('impGo').disabled=true;
    const auj=jourISO();let n=0;
    try{for(let i=0;i<choix.length;i+=100){const lot=choix.slice(i,i+100).map(x=>({nom:x.nom,contact:x.contact,courriel:x.courriel,telephone:x.telephone,adresse:x.adresse,ville:x.ville,province:x.province,code_postal:x.code_postal,langue:x.langue,contacts:x._conj?[{nom:x._conj.nom,role:'Conjoint(e)',courriel:x._conj.courriel||'',telephone:x._conj.telephone||''}]:[],
          ...(x._ent?{no_entreprise:x.no_entreprise,fin_exercice:x.fin_exercice,forme:'Société par actions',neq:x.neq,no_tps:x.no_tps,no_tvq:x.no_tvq,...(x._nid?{registre:{nid:x._nid}}:{})}:{}),type:x._ent?'entreprise':'particulier',statut:'actif',actif:false,tps_tvq:false,ouverture:auj,notes:`Importé de TaxCycle le ${auj}.${x._ent?' À compléter : NEQ, personne-ressource, courriel, TPS/TVQ, employeur.':''}${x._naiss?' Date de naissance : '+x._naiss+'.':''}${x._conj?._naiss?' Conjoint(e) né(e) le '+x._conj._naiss+'.':''}`}));
        let{data,error}=await sb.from('cc_clients').insert(lot).select('id');if(error&&/registre/.test(error.message||'')){({data,error}=await sb.from('cc_clients').insert(lot.map(({registre:_,...v})=>v)).select('id'))}if(error)throw error;n+=(data||lot).length;$('impM').textContent=`${n} / ${choix.length} fiches créées…`}
      d.close();notify(`${n} fiche${n>1?'s':''} de client${n>1?'s':''} importée${n>1?'s':''}`);await load();render()}
    catch(err){$('impM').textContent=`Arrêt après ${n} fiche(s) : ${err.message||err}. Relancez l’import : les fiches déjà créées seront reconnues.`;$('impGo').disabled=false;await load()}}}
document.addEventListener('click',e=>{if(e.target.closest('#cImp')){e.preventDefault();impOuvrir()}});
/* nettoyage (temporaire) : ✕ par fiche, et doublons */
document.addEventListener('click',async e=>{const x=e.target.closest('[data-cdel]');if(x){const c=CLI.find(k=>k.id===x.dataset.cdel);if(!c)return;
    if(!ficheVide(c.id)){notify(`${c.nom} : des factures, contrats, documents ou notes y sont rattachés. Ouvrez la fiche pour la supprimer.`,1);return}
    if(!confirm(`Supprimer la fiche « ${c.nom} »?`))return;x.disabled=true;const{error}=await sb.from('cc_clients').delete().eq('id',c.id);if(error){notify(error.message,1);x.disabled=false;return}
    CLI=CLI.filter(k=>k.id!==c.id);notify(`Fiche « ${c.nom} » supprimée`);rCli();return}
  if(e.target.closest('#cDbl')){const G=dbls(),del=[];G.forEach(g=>{const keep=[...g].sort((a,b)=>complet(b)-complet(a))[0];g.filter(c=>c!==keep&&ficheVide(c.id)).forEach(c=>{
      /* ce que le doublon a de plus passe dans la fiche gardée */
      const u={};['courriel','telephone','adresse','ville','code_postal','neq','no_entreprise','no_tps','no_tvq','contact','fin_exercice'].forEach(f=>{if(c[f]&&!keep[f])u[f]=keep[f]=c[f]});del.push({c,keep,u})})});
    if(!del.length){notify('Les doublons ont des données rattachées : ouvrez-les pour choisir.',1);return}
    if(!confirm(`Supprimer ${del.length} doublon(s)? Pour chaque nom, la fiche la plus complète est gardée et reçoit ce que l’autre avait de plus.`))return;let n=0;
    for(const{c,keep,u}of del){if(Object.keys(u).length){const r=await sb.from('cc_clients').update(u).eq('id',keep.id);if(r.error){notify(r.error.message,1);break}}const{error}=await sb.from('cc_clients').delete().eq('id',c.id);if(error){notify(error.message,1);break}n++}
    notify(`${n} doublon(s) supprimé(s)`);await load();render()}});

/* Courriels → tâches (IA) (⚙) : boîtes Outlook analysées toutes les 15 minutes par la fonction cc-courriels */
/* État de l'analyse : l'automatique (aux 15 minutes) doit avoir roulé depuis moins de 40 minutes */
function ciaEtat(C,E){if(!C.actif)return`<p class="msg" style="background:#fdecea;padding:8px 12px;border-radius:8px">⏸ <b>Désactivé</b> : aucun courriel n’est lu. Cochez « Activé » et enregistrez.</p>`;
  const age=E.auto_le?(Date.now()-new Date(E.auto_le))/6e4:null,er=(E.bilan||[]).filter(x=>x.erreur),q=t=>t<60?`${Math.round(t)} min`:t<2880?`${Math.round(t/60)} h`:`${Math.round(t/1440)} jours`;
  const auto=age===null?`<b>L’analyse automatique n’a jamais roulé.</b> Exécutez <code>supabase/courriels_ia_cron.sql</code> dans Supabase.`:age>40?`<b>L’analyse automatique est arrêtée</b> depuis ${q(age)}. Exécutez <code>supabase/courriels_ia_cron.sql</code> dans Supabase.`:`Analyse automatique : dernière il y a ${q(age)}.`;
  const ok=age!==null&&age<=40&&!er.length;
  return`<p class="msg" style="background:${ok?'#e6f5ec':'#fdecea'};padding:8px 12px;border-radius:8px">${ok?'✅':'⚠️'} ${auto}${er.length?`<br>Erreur à la dernière analyse (${E.le?dl(E.le):''}) : ${er.map(x=>esc(x.boite+' : '+x.erreur)).join(' · ')}`:''}<br><small>Cliquez « Diagnostic » pour vérifier chaque étape.</small></p>`}
let CIA=null;
async function ciaCharger(){const el=$('ciaCard');if(!el)return;const[{data:p},q,{data:pe}]=await Promise.all([sb.from('cc_parametres').select('valeur').eq('cle','courriels_ia').maybeSingle(),(()=>{const q0=sb.from('cc_courriels_ia').select('*').order('created_at',{ascending:false});return q0.limit?q0.limit(40):q0})(),sb.from('cc_parametres').select('valeur').eq('cle','courriels_ia_etat').maybeSingle().then(r=>r,()=>({data:null}))]);const ET=pe?.valeur||{};
  CIA=p?.valeur||{actif:false,boites:[]};const L=q.data||[],DEC={tache:['Tâche','ok'],info:['Info',''],ignore:['Ignoré',''],erreur:['Erreur','r']};
  el.innerHTML=`<h2 style="margin-top:0">Courriels → tâches (IA)</h2><p class="sub" style="font-size:14px">Toutes les 15 minutes, l’IA lit les nouveaux courriels de la boîte de réception, reconnaît le client, crée une tâche marquée « IA » et prépare un <strong>brouillon de réponse</strong> dans Outlook. Rien n’est jamais envoyé : vous relisez le brouillon et cliquez Envoyer. Quand la tâche est « Fait », le courriel est archivé. Publicités et infolettres sont ignorées.</p>
  ${ciaEtat(CIA,ET)}
  <label class="row" style="gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="ciaOn"${CIA.actif?' checked':''} style="width:auto"> <b>Activé</b></label>
  <label class="f"><b>Boîtes à analyser</b><textarea id="ciaB" rows="3" placeholder="fouad.boujrad@boujradcpa.com | Fouad Boujrad">${esc((CIA.boites||[]).map(b=>`${b.adresse} | ${b.nom||''}`).join('\n'))}</textarea><small class="sub">Une boîte par ligne : adresse | nom utilisé pour signer les brouillons. Ajoutez une boîte seulement avec l’accord de la personne.</small></label>
  <div class="row" style="margin-top:8px;gap:8px"><button class="sm pri" id="ciaSave">Enregistrer</button><button class="sm" id="ciaGo">Analyser maintenant</button><button class="sm" id="ciaDiag">Diagnostic</button><span class="sub" style="font-size:13px;margin-left:8px">ou les courriels déjà reçus depuis le</span><input type="date" id="ciaD" style="width:auto"><button class="sm" id="ciaRat">Rattraper</button><span class="msg" id="ciaM"></span></div>
  ${q.error?`<p class="msg err">${/cc_courriels_ia|relation|exist/i.test(q.error.message)?'Pas encore activé : exécutez supabase/courriels_ia.sql dans Supabase.':esc(q.error.message)}</p>`:`<div class="scroll" style="max-height:420px;overflow:auto;margin-top:12px"><table><thead><tr><th>Reçu</th><th>De</th><th>Objet</th><th>Résultat</th></tr></thead><tbody>${L.map(c=>`<tr><td style="white-space:nowrap">${c.recu_le?new Date(c.recu_le).toLocaleString('fr-CA',{dateStyle:'short',timeStyle:'short'}):''}</td><td>${esc(c.expediteur||'')}${c.client_id?`<br><a href="#" data-cli="${c.client_id}"><small>${esc(CLI.find(x=>x.id===c.client_id)?.nom||'')}</small></a>`:''}</td><td>${esc(c.objet||'')}${c.resume?`<br><small class="sub">${esc(c.resume)}</small>`:''}</td><td><span class="pill ${(DEC[c.decision]||['',''])[1]}">${esc((DEC[c.decision]||[c.decision])[0])}</span>${c.brouillon?'<br><small class="sub">brouillon prêt</small>':''}</td></tr>`).join('')||'<tr><td colspan="4" class="sub">Aucun courriel analysé pour l’instant.</td></tr>'}</tbody></table></div>`}`}
document.addEventListener('click',async e=>{const b=e.target.closest('#ciaSave,#ciaGo,#ciaRat,#ciaDiag');if(!b)return;const M=$('ciaM');
  if(b.id==='ciaDiag'){b.disabled=true;M.textContent='Vérification en cours…';try{const r=await fn('cc-courriels',{action:'diagnostic'});M.innerHTML=`<span style="display:block;margin-top:8px">${(r.etapes||[]).map(x=>`<span style="display:block">${x.ok?'✅':'❌'} <b>${esc(x.etape)}</b> : ${esc(x.detail)}</span>`).join('')}</span>`}catch(x){M.textContent='Diagnostic impossible : '+x.message}finally{b.disabled=false}return}
  if(b.id==='ciaSave'){const boites=$('ciaB').value.split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(([a])=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a||'')).map(([adresse,nom])=>({adresse:adresse.toLowerCase(),nom:nom||''}));
    const v={actif:$('ciaOn').checked,boites};const{error}=await sb.from('cc_parametres').upsert({cle:'courriels_ia',valeur:v,updated_at:instantISO()});M.textContent=error?error.message:'Enregistré.';if(!error){CIA=v;notify('Courriels → tâches enregistré')}return}
  const dep=b.id==='ciaRat'?$('ciaD').value:'';if(b.id==='ciaRat'&&!dep){M.textContent='Choisissez une date.';return}b.disabled=true;M.textContent=dep?'Rattrapage en cours (environ 2 minutes)…':'Analyse en cours…';try{const r=await fn('cc-courriels',dep?{action:'analyser',depuis:dep}:{action:'analyser'});const er=(r.bilan||[]).filter(x=>x.erreur);M.textContent=r.message==='désactivé'?'Activez et enregistrez d’abord.':er.length?er.map(x=>`${x.boite} : ${x.erreur}`).join(' · '):`${(r.bilan||[]).reduce((s,x)=>s+x.traites,0)} courriel(s) analysé(s), ${(r.bilan||[]).reduce((s,x)=>s+x.taches,0)} tâche(s) créée(s).${r.reste?' Il en reste : cliquez de nouveau sur « Rattraper ».':''}`;await load();ciaCharger()}catch(x){M.textContent=x.message}finally{b.disabled=false}});

/* Documents du dossier (fiche client) : stockés dans « documents/dossier/<client>/ », accessibles au cabinet seulement */
const DOSP=id=>`dossier/${id}/`;
async function dosCharger(id){const el=$('dosL');if(!el)return;const{data,error}=await sb.storage.from('documents').list(DOSP(id).slice(0,-1),{limit:200,sortBy:{column:'created_at',order:'desc'}});
  if(error){el.innerHTML=`<p class="msg err">${esc(error.message)}</p>`;return}const L=(data||[]).filter(f=>f.name&&!f.name.startsWith('.'));
  el.innerHTML=L.length?`<table><tbody>${L.map(f=>{const nom=f.name.replace(/^\d{13}-/,'');return `<tr><td>📄 <a href="#" data-dosv="${esc(f.name)}" data-cid="${id}">${esc(nom)}</a></td><td class="sub" style="white-space:nowrap">${f.created_at?dl(f.created_at):''}</td><td style="text-align:right">${ADMIN?`<button class="sm" data-dosx="${esc(f.name)}" data-cid="${id}" title="Supprimer">✕</button>`:''}</td></tr>`}).join('')}</tbody></table>`:'<p class="sub" style="font-size:13px">Aucun document pour l’instant.</p>'}
document.addEventListener('click',async e=>{const b=e.target.closest('#dosUp,[data-dosv],[data-dosx]');if(!b)return;e.preventDefault();const id=b.dataset.cid;
  if(b.id==='dosUp'){const fs=[...($('dosF')?.files||[])],M=$('dosM');if(!fs.length){M.textContent='Choisissez un ou plusieurs fichiers.';return}b.disabled=true;let ok=0;
    for(const f of fs){if(f.size>50e6){notify(`${f.name} : plus de 50 Mo`,1);continue}const nom=f.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\- ]+/g,'_');
      const{error}=await sb.storage.from('documents').upload(DOSP(id)+Date.now()+'-'+nom,f,{contentType:f.type||'application/octet-stream'});if(error)notify(`${f.name} : ${error.message}`,1);else ok++}
    b.disabled=false;$('dosF').value='';M.textContent=ok?`${ok} document(s) ajouté(s).`:'';dosCharger(id);return}
  if(b.dataset.dosv){const w=window.open('','_blank');const{data,error}=await sb.storage.from('documents').createSignedUrl(DOSP(id)+b.dataset.dosv,300);if(error||!data?.signedUrl){w?.close();notify(error?.message||'Ouverture impossible',1);return}if(w)w.location=data.signedUrl;else location.href=data.signedUrl;return}
  if(b.dataset.dosx){if(!confirm(`Supprimer « ${b.dataset.dosx.replace(/^\d{13}-/,'')} » du dossier? Cette action est définitive.`))return;const{error}=await sb.storage.from('documents').remove([DOSP(id)+b.dataset.dosx]);if(error){notify(error.message,1);return}notify('Document supprimé');dosCharger(id)}});

/* Mot de passe clicSÉQUR (fiche client) : coffre-fort Supabase Vault, lu et écrit seulement par la fonction serveur tl-2fa */
async function secCharger(id){const el=$('cSec');if(!el)return;const{data,error}=await sb.from('cc_secrets').select('maj_le,maj_par').eq('client_id',id).maybeSingle();
  if(error){el.innerHTML=`<span class="sub">${/cc_secrets|relation|exist/i.test(error.message)?'Pas encore activé : exécutez supabase/deux_facteurs.sql dans Supabase.':esc(error.message)}</span>`;return}
  el.innerHTML=data?`<span style="font-size:20px;letter-spacing:3px">••••••••</span><button type="button" class="sm" data-secv="${id}">Voir</button><button type="button" class="sm" data-secw="${id}">Changer</button><small class="sub">modifié le ${dl(data.maj_le)}${data.maj_par?' par '+esc(data.maj_par):''}</small>`
    :`<span class="sub">Aucun</span><button type="button" class="sm" data-secw="${id}">Ajouter</button>`}
function secDlg(html){let d=$('secDlg');if(!d){d=document.createElement('dialog');d.id='secDlg';d.style.cssText='max-width:440px;width:calc(100% - 32px);border:0;border-radius:16px;padding:22px';document.body.appendChild(d)}
  d.innerHTML=html;d.addEventListener('close',()=>{d.innerHTML=''},{once:true});d.showModal();return d}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-secv],[data-secw]');if(!b)return;e.preventDefault();const id=b.dataset.secv||b.dataset.secw,c=CLI.find(x=>x.id===id)||{};
  if(b.dataset.secv){const d=secDlg(`<form method="dialog"><h2 style="margin-top:0">Mot de passe clicSÉQUR</h2><p class="sub">${esc(c.nom||'')}</p><label class="f"><b>Votre mot de passe (Gestion)</b><input type="password" id="secP" autocomplete="current-password" required></label><p class="msg" id="secM"></p><div class="row" style="gap:8px;margin-top:8px"><button class="pri" id="secGo" value="">Afficher</button><button class="sm" value="x" formnovalidate>Fermer</button></div></form>`);
    d.querySelector('#secP').focus();
    d.querySelector('#secGo').onclick=async ev=>{ev.preventDefault();const M=d.querySelector('#secM');M.className='msg';M.textContent='Vérification…';
      try{const r=await window.deuxFacteursAppel(sb,{action:'secret_voir',client_id:id,mot_de_passe:d.querySelector('#secP').value});
        const f=d.querySelector('form');f.innerHTML=`<h2 style="margin-top:0">Mot de passe clicSÉQUR</h2><p class="sub">${esc(c.nom||'')}${c.registre?.id?` · identifiant : <strong>${esc(c.registre.id)}</strong>`:''}</p><input id="secV" readonly value="${esc(r.valeur)}" style="font-family:monospace;font-size:18px"><p class="sub" id="secT" style="font-size:13px">Caché dans 30 secondes.</p><div class="row" style="gap:8px"><button type="button" class="pri" id="secCp">Copier</button><button class="sm" value="x">Fermer</button></div>`;
        f.querySelector('#secCp').onclick=()=>{navigator.clipboard?.writeText(r.valeur).then(()=>notify('Mot de passe copié'),()=>{f.querySelector('#secV').select()})};
        let n=30;const t=setInterval(()=>{n--;const T=d.querySelector('#secT');if(!T||!d.open){clearInterval(t);return}T.textContent=`Caché dans ${n} secondes.`;if(n<=0){clearInterval(t);d.close()}},1000)}
      catch(err){M.className='msg err';M.textContent=err.message}};return}
  const d=secDlg(`<form method="dialog"><h2 style="margin-top:0">${b.textContent.trim()==='Ajouter'?'Ajouter':'Changer'} le mot de passe clicSÉQUR</h2><p class="sub">${esc(c.nom||'')}</p><label class="f"><b>Mot de passe clicSÉQUR du client</b><input type="password" id="secN" autocomplete="new-password"></label><label class="opt" style="margin-top:6px"><input type="checkbox" id="secA" style="width:auto"> <span>Afficher en clair</span></label><p class="msg" id="secM"></p><div class="row" style="gap:8px;margin-top:8px"><button class="pri" id="secOk" value="">Enregistrer</button>${b.textContent.trim()==='Changer'?'<button class="sm danger" id="secDel" value="">Effacer</button>':''}<button class="sm" value="x" formnovalidate>Annuler</button></div></form>`);
  d.querySelector('#secN').focus();d.querySelector('#secA').onchange=ev=>{d.querySelector('#secN').type=ev.target.checked?'text':'password'};
  const go=async(valeur)=>{const M=d.querySelector('#secM');M.className='msg';M.textContent='Enregistrement…';try{await window.deuxFacteursAppel(sb,{action:'secret_ecrire',client_id:id,valeur});d.close();notify(valeur?'Mot de passe clicSÉQUR enregistré':'Mot de passe clicSÉQUR effacé');secCharger(id)}catch(err){M.className='msg err';M.textContent=err.message}};
  d.querySelector('#secOk').onclick=ev=>{ev.preventDefault();const v=d.querySelector('#secN').value;if(!v){d.querySelector('#secM').textContent='Inscrivez le mot de passe.';return}go(v)};
  const x=d.querySelector('#secDel');if(x)x.onclick=ev=>{ev.preventDefault();if(confirm('Effacer le mot de passe clicSÉQUR de ce client?'))go('')}});
/* ⚙ Double authentification par courriel : activer ou désactiver pour tout le cabinet */
async function dfCharger(){const el=$('dfCard');if(!el)return;const r=await sb.rpc('tl_2fa_etat');
  if(r.error){el.innerHTML=`<h2 style="margin-top:0">Double authentification</h2><p class="sub">Pas encore installée : exécutez supabase/deux_facteurs.sql dans Supabase.</p>`;return}const E=r.data||{};
  el.innerHTML=`<h2 style="margin-top:0">Double authentification</h2><p class="sub" style="font-size:14px">À chaque connexion (Gestion, Comptabilité et intranet), un code à 6 chiffres est envoyé au courriel du membre. Sans ce code, aucune donnée n’est accessible, même avec le bon mot de passe.</p>
  <p><span class="pill ${E.requis?'ok':''}">${E.requis?'Activée pour tout le cabinet':'Désactivée'}</span></p>
  ${E.requis?`<button class="sm danger" id="dfOff">Désactiver</button>`:`<div id="dfOn"><button class="sm pri" id="dfGo">Activer (un code vous sera envoyé pour confirmer)</button></div>`}<p class="msg" id="dfMs"></p>`}
document.addEventListener('click',async e=>{const b=e.target.closest('#dfGo,#dfVal,#dfOff');if(!b)return;const M=$('dfMs');
  try{if(b.id==='dfGo'){b.disabled=true;const r=await window.deuxFacteursAppel(sb,{action:'envoyer'});$('dfOn').innerHTML=`<p>Code envoyé à <strong>${esc(r.courriel)}</strong>.</p><div class="row" style="gap:8px"><input id="dfCo" inputmode="numeric" maxlength="6" style="width:160px;letter-spacing:6px;text-align:center"><button class="sm pri" id="dfVal">Confirmer et activer</button></div>`;$('dfCo').focus();return}
    if(b.id==='dfVal'){await window.deuxFacteursAppel(sb,{action:'verifier',code:$('dfCo').value});const{error}=await sb.rpc('tl_2fa_regler',{p_actif:true});if(error)throw error;notify('Double authentification activée pour tout le cabinet');dfCharger();return}
    if(b.id==='dfOff'){if(!confirm('Désactiver la double authentification pour tout le cabinet?'))return;const{error}=await sb.rpc('tl_2fa_regler',{p_actif:false});if(error)throw error;notify('Double authentification désactivée',1);dfCharger()}}
  catch(err){if(M){M.className='msg err';M.textContent=err.message}b.disabled=false}});

/* ---------- Rendez-vous : calendrier du mois; chaque journée s'ouvre ou se ferme, et chaque heure aussi, sans passer par les réglages ----------
   RDVC.special[jour] = 'ferme' | {h:['09:00','12:00']} (heures de cette journée seulement); RDVC.fermes[jour] = ['10:00', …] (créneaux fermés) */
let RDVM=jourISO().slice(0,7),RDVJ=null;
const rMin=t=>{const[a,b]=String(t).split(':').map(Number);return a*60+(b||0)},rHH=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
function rdvHeures(j){const C=RDVC,sp=C.special?.[j];if((C.bloques||[]).includes(j)||sp==='ferme')return null;if(sp?.h)return sp.h;const h=C.jours?.[String(new Date(j+'T12:00:00Z').getUTCDay())];return h&&h[0]&&h[1]?h:null}
function rdvCreneaux(j){const h=rdvHeures(j),dur=+RDVC.duree||30,L=[];if(!h)return L;for(let m=rMin(h[0]);m+dur<=rMin(h[1]);m+=dur){const P=RDVC.pause;if(P?.[0]&&P?.[1]&&m<rMin(P[1])&&m+dur>rMin(P[0]))continue;L.push(rHH(m))}return L}
const rdvDuJour=j=>RDV.filter(r=>r.statut==='confirmé'&&new Date(r.debut).toLocaleDateString('fr-CA')===j).sort((a,b)=>a.debut.localeCompare(b.debut));
/* Agenda Outlook des conseillers dans le calendrier (lecture seule; les rendez-vous pris ici n'y sont pas en double) */
let RDVO={m:null,ev:[],err:'',enCours:false};
const rdvOutJour=j=>RDVO.ev.filter(e=>e.journee?(e.debut.slice(0,10)<=j&&j<e.fin.slice(0,10)):new Date(e.debut).toLocaleDateString('fr-CA')===j).sort((a,b)=>a.debut.localeCompare(b.debut));
async function rdvOutCharger(){if(RDVO.enCours||RDVO.m===RDVM||!(RDVC.conseillers||[]).length)return;RDVO.enCours=true;const m=RDVM,[y,mo]=m.split('-').map(Number);
  try{const r=await fn(cfg.FONCTION_RDV||'cc-rdv',{action:'agenda',de:new Date(y,mo-1,1).toISOString(),a:new Date(y,mo,1).toISOString()});RDVO={m,ev:r.evenements||[],err:(r.erreurs||[]).join(' · '),enCours:false}}
  catch(e){RDVO={m,ev:[],err:e.message,enCours:false}}
  if(RDVM===m){const c=$('trdv')?.querySelector('.card');if(c&&!$('trdv').hidden)c.outerHTML=rdvCal()}}
const rdvOutOcc=(j,t)=>{const a=new Date(`${j}T${t}:00`).getTime(),b=a+(+RDVC.duree||30)*60e3;return RDVO.m===j.slice(0,7)&&(RDVC.conseillers||[]).length===1&&RDVO.ev.some(e=>e.journee?(e.debut.slice(0,10)<=j&&j<e.fin.slice(0,10)):a<Date.parse(e.fin)&&b>Date.parse(e.debut))};
const hm=d=>new Date(d).toLocaleTimeString('fr-CA',{hour:'2-digit',minute:'2-digit'});
function rdvCal(){setTimeout(rdvOutCharger,0);const[y,m]=RDVM.split('-').map(Number),prem=new Date(Date.UTC(y,m-1,1)),nb=new Date(Date.UTC(y,m,0)).getUTCDate(),dec=(prem.getUTCDay()+6)%7,auj=jourISO();
  const nomM=prem.toLocaleDateString('fr-CA',{month:'long',year:'numeric',timeZone:'UTC'}),cases=[];for(let i=0;i<dec;i++)cases.push('<div></div>');
  for(let d=1;d<=nb;d++){const j=`${RDVM}-${String(d).padStart(2,'0')}`,h=rdvHeures(j),R=rdvDuJour(j),sp=RDVC.special?.[j],nf=(RDVC.fermes?.[j]||[]).length,passe=j<auj;
    cases.push(`<button type="button" class="rcal${j===RDVJ?' sel':''}${!h?' ferme':''}${passe?' passe':''}" data-rdvjour="${j}" aria-label="${dl(j)}"><span class="rn${j===auj?' auj':''}">${d}</span>${!h?'<small class="sub">Fermé</small>':`<small class="sub">${sp?.h?'⚑ ':''}${h[0].replace(':00','h').replace(':','h')}–${h[1].replace(':00','h').replace(':','h')}${nf?` · ${nf} fermé${nf>1?'s':''}`:''}</small>`}${(()=>{const O=rdvOutJour(j),T=[...R.map(r=>({t:r.debut,h:`<span class="rr">${hm(r.debut)} ${esc((r.nom||'').split(' ')[0])}</span>`})),...O.map(e=>({t:e.journee?'':e.debut,h:`<span class="rr ro" title="Agenda Outlook">${e.journee?'Journée':hm(e.debut)} ${esc(e.titre.slice(0,14))}</span>`}))].sort((a,b)=>a.t.localeCompare(b.t));return T.slice(0,3).map(x=>x.h).join('')+(T.length>3?`<span class="rr">+${T.length-3}</span>`:'')})()}</button>`)}
  return `<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><div class="row" style="align-items:center;gap:8px"><button class="sm" data-rdvm="-1" aria-label="Mois précédent">←</button><h2 style="margin:0;text-transform:capitalize">${nomM}</h2><button class="sm" data-rdvm="1" aria-label="Mois suivant">→</button></div><small class="sub">Cliquez une journée pour voir ses rendez-vous, la fermer, changer ses heures ou fermer une heure précise.${(RDVC.conseillers||[]).length?' <span class="rr" style="display:inline-block">Rendez-vous pris ici</span> <span class="rr ro" style="display:inline-block">Agenda Outlook</span>':''}</small></div>${RDVO.err&&RDVO.m===RDVM?`<p class="msg err" style="font-size:13px">Agenda Outlook illisible : ${esc(RDVO.err)}</p>`:''}
    <div class="rgrid">${['lun','mar','mer','jeu','ven','sam','dim'].map(x=>`<div class="rh">${x}</div>`).join('')}${cases.join('')}</div>${RDVJ&&RDVJ.slice(0,7)===RDVM?rdvJour(RDVJ):''}</div>`}
function rdvJour(j){const h=rdvHeures(j),R=rdvDuJour(j),C=rdvCreneaux(j),F=new Set(RDVC.fermes?.[j]||[]),sp=RDVC.special?.[j],pris=new Set(R.map(r=>new Date(r.debut).toLocaleTimeString('fr-CA',{hour:'2-digit',minute:'2-digit',hour12:false}).replace(' h ',':')));
  return `<div style="border-top:1px solid var(--line);margin-top:14px;padding-top:14px"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${new Date(j+'T12:00:00Z').toLocaleDateString('fr-CA',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})}</h3><button class="sm" data-rdvjx aria-label="Masquer le détail de la journée">Masquer ✕</button></div>
    ${R.length?`<div style="margin:10px 0">${R.map(r=>`<div style="padding:4px 0"><strong>${new Date(r.debut).toLocaleTimeString('fr-CA',{hour:'2-digit',minute:'2-digit'})}</strong> — ${esc(r.nom)} <small class="sub">· ${esc(r.motif||'')} · ${esc(RMODES[r.mode]||r.mode)}${r.conseiller?' · avec '+esc(r.conseiller):''}</small></div>`).join('')}</div>`:'<p class="sub" style="margin:8px 0">Aucun rendez-vous pris en ligne cette journée.</p>'}
    ${rdvOutJour(j).length?`<div style="margin:6px 0 10px"><small class="sub">Dans l’agenda Outlook</small>${rdvOutJour(j).map(e=>`<div style="padding:4px 0"><strong>${e.journee?'Toute la journée':hm(e.debut)+'–'+hm(e.fin)}</strong> — ${e.lien?`<a href="${esc(e.lien)}" target="_blank" rel="noopener">${esc(e.titre)}</a>`:esc(e.titre)} <small class="sub">${e.lieu?'· '+esc(e.lieu)+' ':''}${(RDVC.conseillers||[]).length>1?'· '+esc(e.qui):''}${e.statut==='tentative'?' · provisoire':''}</small></div>`).join('')}</div>`:''}
    <div class="row" style="gap:8px;align-items:flex-end;flex-wrap:wrap;margin-top:6px">${h?`<button class="sm danger" data-rdvf="${j}">Fermer toute la journée</button>`:`<button class="sm pri" data-rdvo="${j}">Ouvrir cette journée</button>`}
      <label class="f" style="width:120px;margin:0"><b>De</b><input type="time" id="rdvD" value="${(h||sp?.h||['09:00'])[0]}" step="900"></label><label class="f" style="width:120px;margin:0"><b>À</b><input type="time" id="rdvA" value="${(h||sp?.h||['09:00','16:00'])[1]}" step="900"></label><button class="sm" data-rdvh="${j}">Appliquer ces heures</button>${sp?`<button class="sm" data-rdvr="${j}" title="Revenir aux heures habituelles de ce jour de semaine">Heures habituelles</button>`:''}</div>
    ${C.length?`<p class="sub" style="font-size:13px;margin:12px 0 6px">Créneaux : cliquez pour fermer ou rouvrir une heure.</p><div class="row" style="gap:6px;flex-wrap:wrap">${C.map(t=>pris.has(t)?`<span class="pill g" title="Rendez-vous réservé">${t} · réservé</span>`:rdvOutOcc(j,t)?`<span class="pill" title="Occupé dans l’agenda Outlook : non offert aux clients">${t} · Outlook</span>`:`<button type="button" class="sm${F.has(t)?'':' pri'}" data-rdvc2="${j}|${t}" title="${F.has(t)?'Fermé : cliquer pour rouvrir':'Ouvert : cliquer pour fermer'}">${t}${F.has(t)?' · fermé':''}</button>`).join('')}</div>`:''}</div>`}
async function rdvSauver(maj){const C={...RDVC,special:{...(RDVC.special||{})},fermes:{...(RDVC.fermes||{})}};maj(C);
  const auj=jourISO();for(const k of Object.keys(C.special))if(k<auj)delete C.special[k];for(const k of Object.keys(C.fermes))if(k<auj||!C.fermes[k].length)delete C.fermes[k];
  const{error}=await sb.from('cc_parametres').upsert({cle:'rdv',valeur:C,updated_at:instantISO()});if(error){notify(error.message,1);return}RDVC=C;const el=$('trdv');const c=el?.querySelector('.card');if(c)c.outerHTML=rdvCal()}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-rdvm],[data-rdvjour],[data-rdvjx],[data-rdvf],[data-rdvo],[data-rdvh],[data-rdvr],[data-rdvc2]');if(!b||!$('trdv')?.contains(b))return;e.preventDefault();
  const redo=()=>{const c=$('trdv').querySelector('.card');if(c)c.outerHTML=rdvCal()};
  if(b.dataset.rdvm){const[y,m]=RDVM.split('-').map(Number),d=new Date(Date.UTC(y,m-1+(+b.dataset.rdvm),1));RDVM=d.toISOString().slice(0,7);redo();return}
  if(b.dataset.rdvjour){RDVJ=RDVJ===b.dataset.rdvjour?null:b.dataset.rdvjour;redo();return}
  if(b.dataset.rdvjx!==undefined){RDVJ=null;redo();return}
  if(b.dataset.rdvf){const j=b.dataset.rdvf;if(rdvDuJour(j).length&&!confirm('Des rendez-vous sont déjà réservés cette journée : ils restent, mais plus personne ne pourra réserver. Continuer?'))return;await rdvSauver(C=>{C.special[j]='ferme'});notify('Journée fermée');return}
  if(b.dataset.rdvo){const j=b.dataset.rdvo;await rdvSauver(C=>{C.bloques=(C.bloques||[]).filter(x=>x!==j);const hab=C.jours?.[String(new Date(j+'T12:00:00Z').getUTCDay())];if(hab&&hab[0]&&hab[1])delete C.special[j];else C.special[j]={h:[$('rdvD').value||'09:00',$('rdvA').value||'16:00']}});notify('Journée ouverte');return}
  if(b.dataset.rdvh){const j=b.dataset.rdvh,d=$('rdvD').value,a=$('rdvA').value;if(!d||!a||d>=a){notify('Heures invalides',1);return}await rdvSauver(C=>{C.bloques=(C.bloques||[]).filter(x=>x!==j);C.special[j]={h:[d,a]}});notify(`Heures du ${dl(j)} : ${d} à ${a}`);return}
  if(b.dataset.rdvr){const j=b.dataset.rdvr;await rdvSauver(C=>{delete C.special[j]});notify('Heures habituelles rétablies');return}
  if(b.dataset.rdvc2){const[j,t]=b.dataset.rdvc2.split('|');await rdvSauver(C=>{const L=new Set(C.fermes[j]||[]);L.has(t)?L.delete(t):L.add(t);C.fermes[j]=[...L].sort()});return}});

/* ⚙ : trois blocs (le cabinet, l'équipe et la sécurité, les automatisations) et un résumé de l'état du cabinet en haut */
function confGroupes(){const T=$('tconf');if(!T)return;const G=[['Le cabinet',['cfgCard','parCard','rdvCard','mdlCard']],['L’équipe et la sécurité',['eqCard','dfCard','sauvCard','jrCard']],['Les automatisations',['ciaCard','relCard']],['Essais',['testCard']]];
  G.forEach(([t,ids])=>{const h=document.createElement('h2');h.className='cgrp';h.textContent=t;T.appendChild(h);ids.forEach(id=>{const d=T.querySelector(`[data-sec="conf${id}"]`);if(d)T.appendChild(d)})})}
async function confEtat(){const el=$('cEtat');if(!el)return;const E=confEtapes().filter(e=>e.oblig),okCfg=E.every(e=>e.ok);
  const[r2,ia,rdv]=await Promise.all([sb.rpc('tl_2fa_etat').then(r=>r,()=>({})),sb.from('cc_parametres').select('valeur').eq('cle','courriels_ia').maybeSingle().then(r=>r,()=>({})),sb.from('cc_parametres').select('valeur').eq('cle','rdv').maybeSingle().then(r=>r,()=>({}))]);
  const jS=SAUVP?.date?Math.floor((Date.now()-new Date(SAUVP.date))/864e5):null;
  const L=[[okCfg,okCfg?'Configuration complète':`Configuration : ${E.filter(e=>!e.ok).length} étape(s) à faire`,'cfgCard'],
    [!!r2?.data?.requis,r2?.data?.requis?'Double authentification activée':'Double authentification désactivée','dfCard'],
    [jS!==null&&jS<=31,jS===null?'Aucune sauvegarde':jS<=31?`Sauvegarde faite il y a ${jS} j`:`Sauvegarde vieille de ${jS} j`,'sauvCard'],
    [PAR.carte==='oui',PAR.carte==='oui'?'Paiement par carte offert':'Paiement par carte non offert','parCard'],
    [!!ia?.data?.valeur?.actif,ia?.data?.valeur?.actif?'IA des courriels active':'IA des courriels inactive','ciaCard'],
    [!!(rdv?.data?.valeur?.conseillers||[]).length,(rdv?.data?.valeur?.conseillers||[]).length?'Agendas des conseillers inscrits':'Agendas Outlook non reliés','rdvCard']];
  el.innerHTML=`<div class="card" style="padding:14px 18px"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><strong style="margin-right:6px">État du cabinet</strong>${L.map(([ok,t,id])=>`<button class="sm" data-cetat="${id}" style="border-color:${ok?'#9fd3b4':'#f0b9b4'};background:${ok?'#eef8f2':'#fdf1f0'}">${ok?'✓':'⚠'} ${esc(t)}</button>`).join('')}</div></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cetat],#relSave');if(!b)return;if(b.id==='relSave'){$('parSave')?.click();return}const d=document.querySelector(`[data-sec="conf${b.dataset.cetat}"]`);if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})}});

/* ⚙ › Trousse de test : adresses choisies par le cabinet (jamais inscrites dans le code), client d'essai,
   et envoi en lot de tous les courriels qu'un client peut recevoir, sans attendre les dates (objet préfixé « [TEST] »). */
let TST={courriels:[],client_id:null};
async function testCharger(){const el=$('testCard');if(!el)return;const{data}=await sb.from('cc_parametres').select('valeur').eq('cle','test').maybeSingle().then(r=>r,()=>({}));TST={courriels:[],client_id:null,...(data?.valeur||{})};
  const c=CLI.find(x=>x.id===TST.client_id);
  el.innerHTML=`<h2 style="margin-top:0">Trousse de test des courriels</h2><p class="sub" style="font-size:14px">Recevez d’un coup tous les courriels qu’un client peut recevoir (demandes, rappels, factures, avis de paiement, rendez-vous…), pour les relire. Rien n’est envoyé à vos clients : tout part aux adresses ci-dessous, avec « [TEST] » au début de l’objet.</p>
  <label class="f"><b>Adresses de test (une par ligne, 5 au plus)</b><textarea id="tstMails" style="min-height:70px" autocomplete="off">${esc((TST.courriels||[]).join('\n'))}</textarea></label>
  <div class="row" style="margin-top:8px"><button id="tstSave">Enregistrer les adresses</button></div>
  <h3 style="margin:18px 0 6px">Client d’essai</h3>
  ${c?`<p style="margin:0 0 8px">✓ <strong>${esc(c.nom)}</strong> (${esc(c.courriel||'sans courriel')}). Utilisez-le pour essayer les vrais parcours : demandes, factures, portail… Les courriels arrivent à son adresse.</p><div class="row"><button class="sm" data-tstouvrir>Ouvrir la fiche</button></div>`
     :`<p class="sub" style="font-size:14px;margin:0 0 8px">Une fiche « Entreprise Essai inc. » avec des valeurs d’exemple et la première adresse de test, sans les champs obligatoires à remplir.</p><div class="row"><button data-tstcli>Créer le client d’essai</button></div>`}
  <h3 style="margin:18px 0 6px">Envoi en lot</h3><div class="row"><button class="pri" id="tstGo">Envoyer tous les courriels de test</button><span class="msg" id="tstM"></span></div>`}
const tstAdr=()=>[...new Set(($('tstMails')?.value||'').split(/[\s,;]+/).map(x=>x.trim().toLowerCase()).filter(Boolean))];
function tstClient(){const c=CLI.find(x=>x.id===TST.client_id);return{nom:'Entreprise Essai inc.',contact:'Prénom',courriel:TST.courriels[0]||'',type:'entreprise',...(c||{})}}
function tstListe(){const c=tstClient(),L=[],ex=`${SITE}/portail.html?service=essai`,inv=`${SITE}/portail.html?invite=ESSAI123`,auj=jourISO();
  const add=(s,t,pj)=>L.push({s,t,pj});
  for(const m of window.MODELES?.liste||[]){const q=QL()[m.id];if(q)add(`${q.nom} — questionnaire à remplir — ${c.nom}`,window.QUEST.courriel(m.id,c,ex));else add(m.sujet,window.MODELES.texte(m,c))}
  add('Rappel : Ouverture de dossier — questionnaire à remplir',svcRappelTexte({titre:'Ouverture de dossier',jeton:'essai'},c.contact));
  add(TR_SUJ.trousse,trTexte(c,{invite:inv,code:'ESSAI123',quest:ex,mr69:true}));add(TR_SUJ.relance,trTexte(c,{invite:inv,code:'ESSAI123'}));add(TR_SUJ.mr69,mrTexte(c,{invite:inv,code:'ESSAI123'}));
  add(REP_SUJ,repTexte(c));add('Votre accès au portail client — Boujrad CPA Inc.',invTexte(c,'ESSAI123'));
  const SRV=['libre','relance_facture','relance_facture_finale','relance_mr69','relance_arc','accuse_reception','rdv_confirmation','commande_recue','commande_prix','commande_livree'],v={prenom:String(c.contact||'').split(/\s+/)[0],client:c.nom,numero:'F-ESSAI-001',montant:F().money(287.44),lien:`${SITE}/payer.html?f=essai`,echeance:DLF?DLF.format(new Date(Date.now()+30*864e5)):'',annee:String(new Date().getFullYear()-1),date:new Date().toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}),fin_exercice:finExo(c)||'31 décembre 2025',jours:'30',liste:'• Facture F-ESSAI-001 du '+auj+' : 287,44 $'};
  for(const m of window.COURRIELS?.liste()||[])if(!SRV.includes(m.cle)&&m.texte)add(window.COURRIELS.remplir(m.objet||m.nom,v),window.COURRIELS.remplir(m.texte,v)+'\n\nBoujrad CPA Inc.');
  {const vc={...v,numero:'CMD-ESSAI-001',service:'Inscription à la TPS et à la TVQ',montant:F().money(172.46),carte:'Visa •••• 4242',facture:'F-ESSAI-001',livres:', avec les documents livrés',lien:`${SITE}/portail.html?commande=essai`,message:'Le prix comprend l’analyse de votre avis et la préparation de l’avis d’opposition.',suite:`Montant convenu : ${F().money(172.46)}, taxes incluses. Votre carte Visa •••• 4242 est enregistrée, mais elle ne sera débitée qu’à la livraison du travail.`};
   for(const k of ['commande_recue','commande_prix','commande_livree']){const m=window.COURRIELS?.get(k);if(m)add(window.COURRIELS.remplir(m.objet,vc),window.COURRIELS.remplir(m.texte,vc)+'\n\nBoujrad CPA Inc.')}}
  const lignes=[{description:'Tenue de livres — décembre 2026',montant:250},{description:'Frais du Registraire des entreprises (exemple)',montant:0.01,nt:true}].slice(0,1),f={numero:'F-ESSAI-001',date:auj,echeance:new Date(Date.now()+30*864e5).toLocaleDateString('fr-CA'),lignes,...F().taxesL(lignes),emetteur:emetteur(),jeton:'essai',mode:'autre',statut:'à payer'};
  L.push({s:`Facture ${f.numero} — Boujrad CPA Inc.`,facture:f,c});return L}
document.addEventListener('click',async e=>{const b=e.target.closest('#tstSave,[data-tstcli],[data-tstouvrir],#tstGo');if(!b)return;const M=$('tstM');
  if(b.id==='tstSave'||b.id==='tstGo'){const A=tstAdr();if(A.some(x=>!okMail(x))){notify('Adresse invalide : '+A.find(x=>!okMail(x)),1);return}if(A.length>5){notify('5 adresses au plus',1);return}
    if(A.join()!==(TST.courriels||[]).join()){TST.courriels=A;const{error}=await sb.from('cc_parametres').upsert({cle:'test',valeur:TST});if(error){notify('Enregistrement impossible : '+error.message,1);return}if(b.id==='tstSave'){notify('Adresses de test enregistrées');return}}else if(b.id==='tstSave'){notify('Adresses de test enregistrées');return}}
  if(b.hasAttribute('data-tstouvrir')){EDIT=CLI.find(c=>c.id===TST.client_id);FT='fiche';CED=null;TAB='cli';render();window.scrollTo(0,0);return}
  if(b.hasAttribute('data-tstcli')){if(!TST.courriels?.length){notify('Enregistrez d’abord au moins une adresse de test',1);return}b.disabled=true;const auj=jourISO();
    const{data:c,error}=await sb.from('cc_clients').insert({nom:'Entreprise Essai inc.',type:'entreprise',forme:'Société par actions',contact:'Prénom',courriel:TST.courriels[0],telephone:'450 000-0000',adresse:'1, rue de l’Essai, Laval (Québec) H7G 0A0',statut:'actif',actif:false,tps_tvq:false,frequence:'trimestrielle',fin_exercice:'12-31',ouverture:auj,depuis:auj}).select().single();
    if(error){notify('Création impossible : '+error.message,1);b.disabled=false;return}
    TST.client_id=c.id;await sb.from('cc_parametres').upsert({cle:'test',valeur:TST});await sb.from('cc_notes').insert({client_id:c.id,type:'note',texte:'Client d’essai (⚙ › Trousse de test). À supprimer quand les essais seront terminés.',auteur:who()});
    notify('Client d’essai créé');await load();testCharger();return}
  if(b.id==='tstGo'){if(!TST.courriels?.length){notify('Inscrivez au moins une adresse de test',1);return}const L=tstListe(),nS=10+7+1,tot=L.length+nS;
    if(!confirm(`${tot} courriels de test vont partir${TST.courriels.length>1?`, chacun à ces ${TST.courriels.length} adresses`:''} : ${TST.courriels.join(', ')}. Continuer?`))return;b.disabled=true;let n=0;const err=[];
    for(const x of L){M.textContent=`Envoi ${++n} sur ${tot}…`;try{
      if(x.facture){const pay=payInfo(x.facture),pdf=await F().facturePdf(x.facture,x.c,pay);for(const to of TST.courriels)await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:'[TEST] '+x.s,text:F().courrielFacture(x.facture,x.c,pay),attachments:[{filename:`Facture-${x.facture.numero}.pdf`,content:pdf,contentType:'application/pdf'}]})}
      else for(const to of TST.courriels)await fn(cfg.FONCTION_COURRIEL||'tl-email',{to,subject:'[TEST] '+x.s,text:x.t})}catch(er){err.push(x.s+' : '+er.message)}}
    for(const[f_,body,lib]of[['cc-avis',{action:'test'},'avis de paiement et documents'],['cc-rappels',{test:true},'demandes TPS/TVQ et relances'],['cc-rdv',{action:'test'},'rendez-vous']]){M.textContent=`Envoi : ${lib}…`;try{const r=await fn(f_,body);n+=r?.envoyes||0}catch(er){err.push(lib+' : '+er.message)}}
    b.disabled=false;M.textContent=err.length?`${err.length} erreur(s) : ${err.slice(0,3).join(' · ')}`:`✓ Courriels de test envoyés.`;M.className='msg'+(err.length?' err':'');notify(err.length?'Envoi terminé avec des erreurs':'Courriels de test envoyés',err.length?1:0)}});

/* niveau facturé d'un membre (⚙ › Équipe et rôles) : gardé dans les paramètres de facturation */
document.addEventListener('change',async e=>{const el=e.target.closest('[data-niveau]');if(!el)return;const v={...PAR,membresNiveau:{...(PAR.membresNiveau||{}),[el.dataset.niveau]:el.value}};if(!el.value)delete v.membresNiveau[el.dataset.niveau];
  const{error}=await sb.from('cc_parametres').upsert({cle:'facturation',valeur:v,updated_at:instantISO()});if(error){notify('Enregistrement impossible : '+error.message,1);return}PAR=v;notify('Niveau enregistré')});
/* ---------- Tableau de bord : ce qui demande votre attention aujourd'hui, sur une page ----------
   Tout vient des données déjà chargées (clients, échéances, factures, commandes, tâches, messages). Les montants sont réservés aux administrateurs. */
function rAcc(){const z=$('tacc'),auj=jourISO(),j7=ymd(new Date(Date.now()+7*864e5)),j60=ymd(new Date(Date.now()-60*864e5)),y=+auj.slice(0,4),mo=auj.slice(0,7);
  const nom=id=>CLI.find(c=>c.id===id)?.nom||'',lien=id=>nom(id)?`<a href="#" data-cli="${id}">${esc(nom(id))}</a>`:'',jours=d=>Math.round((new Date(auj+'T12:00')-new Date(d+'T12:00'))/864e5);
  const OB=CLI.flatMap(c=>obligations(c,y-1,y+1)),sem=OB.filter(o=>o.date>=auj&&o.date<=j7&&!etatOb(o).ok).sort((a,b)=>a.date.localeCompare(b.date)),
    ret=OB.filter(o=>o.date<auj&&o.date>=j60&&!etatOb(o).ok).sort((a,b)=>a.date.localeCompare(b.date));
  const cmd=CMD.filter(c=>['reçue','à évaluer','paiement refusé'].includes(c.statut)),svc=SVC.filter(x=>x.statut==='reçue'&&!x.vu),msg=MSG.filter(x=>x.auteur==='client'&&!x.lu),
    dem=DEM.filter(d=>d.statut==='reçue'),tch=TCH.filter(t=>t.statut!=='fait'&&t.echeance&&t.echeance<=j7).sort((a,b)=>a.echeance.localeCompare(b.echeance));
  const imp=FAC.filter(f=>['à payer','rejetée'].includes(f.statut)),enr=imp.filter(f=>f.echeance&&f.echeance<auj).sort((a,b)=>a.echeance.localeCompare(b.echeance)),som=L=>L.reduce((s,f)=>s+(+f.total||0),0);
  const fac=FAC.filter(f=>f.statut!=='annulée'&&String(f.date||f.created_at||'').slice(0,7)===mo),enc=FAC.filter(f=>f.statut==='payée'&&String(f.paye_le||'').slice(0,7)===mo);
  const M12=[...Array(12)].map((_,i)=>{const d=new Date(y,+auj.slice(5,7)-12+i,1),k=d.toLocaleDateString('fr-CA').slice(0,7);return{k,l:d.toLocaleDateString('fr-CA',{month:'short'}).replace('.',''),v:som(FAC.filter(f=>f.statut==='payée'&&String(f.paye_le||'').slice(0,7)===k))}}),mx=Math.max(1,...M12.map(x=>x.v));
  const atr=cmd.length+svc.length+msg.length+dem.length;
  const kpi=(v,l,t,ton)=>`<button class="kpi" data-accgo="${t}" style="text-align:left;border:0;cursor:pointer;font:inherit${ton?';outline:2px solid '+ton:''}"><b>${v}</b><span>${l}</span></button>`;
  const bloc=(titre,L,vide,t)=>`<div class="card" style="margin:0"><div class="row" style="justify-content:space-between;align-items:baseline"><h3 style="margin:0">${titre}</h3>${t?`<button class="sm" data-accgo="${t}">Tout voir</button>`:''}</div>${L.length?`<ul style="list-style:none;padding:0;margin:8px 0 0">${L.join('')}</ul>`:`<p class="sub" style="margin:8px 0 0">${vide}</p>`}</div>`;
  const li=(a,b2)=>`<li style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 10px;padding:7px 0;border-top:1px solid var(--line)"><span style="min-width:0;flex:1 1 200px;overflow-wrap:anywhere">${a}</span><span class="sub" style="white-space:nowrap;margin-left:auto">${b2}</span></li>`;
  const quand=d=>d===auj?'aujourd’hui':dl(d);
  z.innerHTML=`<div class="card"><h2 style="margin:0">Bonjour${(n=>n&&!/^(admin|info|contact|bureau|comptabilite|compta)$/i.test(n)?' '+esc(n.replace(/^\w/,x=>x.toUpperCase())):'')(String(who()).split(/[\s@.]/)[0])}</h2><p class="sub" style="margin:4px 0 0">${new Date().toLocaleDateString('fr-CA',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>
    <div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${kpi(atr,'à traiter','cmd',atr?'var(--gold)':'')}${kpi(sem.length,'échéances dans les 7 prochains jours','board')}${kpi(ret.length,'échéances passées non faites (60 jours)','board',ret.length?'#c0392b':'')}${kpi(tch.length,'tâches dues cette semaine','tache')}
      ${ADMIN?kpi(fmt(som(fac)),'facturé ce mois-ci','fact')+kpi(fmt(som(enc)),'encaissé ce mois-ci','fact')+kpi(fmt(som(enr)),`en retard (${enr.length} facture${enr.length>1?'s':''})`,'fact',enr.length?'#c0392b':''):''}</div></div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:14px;margin-top:14px">
    ${bloc('À traiter',[...cmd.map(c=>li(`🛒 ${esc(c.service)} — ${esc(c.contact?.pour||c.contact?.nom||'')}`,`<a href="#" data-acccmd="${c.id}">${esc(({reçue:'nouvelle commande','à évaluer':'prix à proposer','paiement refusé':'paiement refusé'})[c.statut])}</a>`)),
      ...svc.map(x=>li(`📋 ${esc(x.titre||'Questionnaire')}${lien(x.client_id)?' — '+lien(x.client_id):''}`,'questionnaire reçu')),...dem.map(d=>li(`📄 ${esc(d.titre||'Documents')} — ${lien(d.client_id)}`,'documents reçus')),
      ...msg.slice(0,8).map(m=>li(`💬 ${lien(m.client_id)} : ${esc(String(m.texte||'').slice(0,60))}`,dl(m.created_at)))],'Rien en attente. Bravo!','')}
    ${bloc('Échéances des 7 prochains jours',sem.slice(0,12).map(o=>li(`${lien(o.client_id)} — ${esc(o.titre||o.type)}`,quand(o.date))),'Aucune échéance cette semaine.','board')}
    ${ret.length?bloc('Échéances passées, pas marquées faites',ret.slice(0,10).map(o=>li(`${lien(o.client_id)} — ${esc(o.titre||o.type)}`,`<span style="color:#c0392b">${dl(o.date)}</span>`)),'','board'):''}
    ${bloc('Tâches de la semaine',tch.slice(0,10).map(t=>li(`${t.echeance<auj?'⚠️ ':''}${esc(t.titre)}${t.client_id?' — '+lien(t.client_id):''}`,`${t.responsable?esc(t.responsable)+' · ':''}${quand(t.echeance)}`)),'Aucune tâche due cette semaine.','tache')}
    ${ADMIN?bloc('Factures en retard',enr.slice(0,10).map(f=>li(`${lien(f.client_id)} — ${esc(f.numero||'')}`,`${fmt(+f.total)} · ${jours(f.echeance)} j`)),'Aucune facture en retard.','fact'):''}
    ${ADMIN?`<div class="card" style="margin:0"><h3 style="margin:0">Encaissements des 12 derniers mois</h3><div style="display:flex;align-items:flex-end;gap:6px;height:150px;margin-top:12px" role="img" aria-label="Encaissements par mois">${M12.map(x=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%" title="${x.l} : ${fmt(x.v)}"><div style="width:100%;max-width:34px;background:${x.k===mo?'var(--gold,#c99d45)':'var(--navy,#1d3557)'};border-radius:4px 4px 0 0;height:${Math.max(x.v?3:0,Math.round(x.v/mx*120))}px"></div><small class="sub" style="font-size:11px;margin-top:4px">${x.l}</small></div>`).join('')}</div><p class="sub" style="font-size:13px;margin:8px 0 0">Total : ${fmt(M12.reduce((s,x)=>s+x.v,0))} · factures payées, par date de paiement.</p></div>`:''}
  </div>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-accgo],[data-acccmd]');if(!t||!t.closest('#tacc'))return;e.preventDefault();
  if(t.dataset.acccmd){CMDV=t.dataset.acccmd;TAB='cmd'}else TAB=t.dataset.accgo;render();window.scrollTo(0,0)});
/* ---------- Commandes de services en ligne (portail client) ----------
   Le client commande un service « offert en ligne » : il décrit sa demande, dépose ses documents, accepte le devis et enregistre sa carte (Stripe, sans débit).
   Ici : on associe la commande à une fiche client, on propose un prix (services sur évaluation), puis « Terminer et débiter » crée la facture
   et débite la carte (fonction cc-commande), jamais plus que le devis accepté. Paiement refusé : la facture est envoyée au client comme d'habitude. */
const CST={brouillon:['','Commencée par le client'],'à évaluer':['g','Prix à proposer'],'prix proposé':['','Prix envoyé : attente du client'],reçue:['ok','Nouvelle : à traiter'],'en cours':['g','En cours'],terminée:['ok','Terminée et payée'],'paiement refusé':['r','Paiement refusé'],annulée:['','Annulée']};
const CGR={atraiter:['à évaluer','reçue','en cours','paiement refusé'],attente:['prix proposé','brouillon'],faites:['terminée'],annulees:['annulée']};
const cQui=c=>c.contact?.pour||c.contact?.nom||c.contact?.courriel||'—';
const cTot=c=>c.devis?.total!=null?+c.devis.total:+c.prix>0?F().taxesL([{montant:+c.prix},...(+c.frais?[{montant:+c.frais,nt:true}]:[])]).total:null;
function rCmd(){const z=$('tcmd');if(CMDV){const c=CMD.find(x=>x.id===CMDV);if(c)return rCmdUn(c);CMDV=null}
  const nb=k=>CMD.filter(c=>CGR[k].includes(c.statut)).length,L=CMD.filter(c=>CMDF==='toutes'||(CGR[CMDF]||[]).includes(c.statut));
  const offerts=catalogue().filter(x=>x.en).length;
  z.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><div class="row">${[['atraiter','À traiter'],['attente','En attente du client'],['faites','Terminées'],['annulees','Annulées'],['toutes','Toutes']].map(([k,l])=>`<button class="sm${CMDF===k?' pri':''}" data-cmdf="${k}">${l}${k!=='toutes'?` <span class="pill" style="margin-left:4px${CMDF===k?';background:rgba(255,255,255,.22);color:#fff':''}">${nb(k)}</span>`:''}</button>`).join('')}</div>
    <a class="sm" href="services.html" target="_blank" style="align-self:center">Voir la page publique des services en ligne</a></div>
    ${CMDERR?`<p class="msg err">Les commandes ne sont pas encore activées : exécutez le fichier supabase/commandes.sql dans Supabase › SQL Editor (${esc(CMDERR)}).</p>`:''}
    ${!offerts?`<div class="info" style="margin-top:12px">Aucun service n’est encore offert en ligne. Dans ⚙ Facturation › Paramètres › Services préétablis, cochez « Offert en ligne » et inscrivez le prix des services que vos clients peuvent commander.</div>`:`<p class="sub" style="font-size:14px">${offerts} service${offerts>1?'s':''} offert${offerts>1?'s':''} en ligne. La carte du client est enregistrée à la commande et débitée seulement quand vous cliquez sur « Terminer et débiter ».</p>`}
    ${L.length?`<div class="scroll"><table><thead><tr><th>Commande</th><th>Client</th><th>Service</th><th class="r">Montant</th><th>Statut</th><th></th></tr></thead><tbody>${L.map(c=>`<tr${c.vu||!['reçue','à évaluer'].includes(c.statut)?'':' style="font-weight:600"'}><td>${esc(c.numero||'')}<br><small class="sub">${dl(c.recu_le||c.created_at)}</small></td><td>${esc(cQui(c))}<br><small class="sub">${esc(c.contact?.courriel||'')}</small></td><td>${esc(c.service)}</td><td class="r">${cTot(c)!=null?fmt(cTot(c)):'<span class="sub">sur évaluation</span>'}</td><td><span class="pill ${CST[c.statut]?.[0]||''}">${esc(CST[c.statut]?.[1]||c.statut)}</span></td><td><button class="sm" data-cmdo="${c.id}">Ouvrir</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="sub">Aucune commande ici.</p>'}</div>`}
function rCmdUn(c){if(!c.vu&&['reçue','à évaluer'].includes(c.statut)){c.vu=true;sb.from('cc_commandes').update({vu:true}).eq('id',c.id).then(()=>badge())}
  const cl=CLI.find(x=>x.id===c.client_id),f=FAC.find(x=>x.id===c.facture_id),mail=String(c.contact?.courriel||'').toLowerCase(),sug=CLI.find(x=>String(x.courriel||'').toLowerCase()===mail);
  const d=c.devis,ouvert=['reçue','en cours','paiement refusé'].includes(c.statut),M=d||(+c.prix>0?{lignes:[{description:c.service,montant:+c.prix},...(+c.frais?[{description:c.frais_desc||'Frais gouvernementaux',montant:+c.frais,nt:true}]:[])],...F().taxesL([{montant:+c.prix},...(+c.frais?[{montant:+c.frais,nt:true}]:[])])}:null);
  $('tcmd').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><button class="sm" data-cmdb>← Toutes les commandes</button><div class="row" style="gap:6px">
    ${c.statut==='reçue'?'<button class="sm" data-cmdst="en cours">Commencer le travail</button>':''}
    ${!['terminée','annulée'].includes(c.statut)&&!(f&&f.statut==='payée')?'<button class="sm" data-cmdx>Annuler la commande</button>':''}
    ${c.statut==='paiement refusé'&&f?.statut==='payée'?'<button class="sm pri" data-cmdst="terminée">Facture payée : marquer terminée</button>':''}</div></div>
    <h2 style="margin-bottom:4px">${esc(c.service)}</h2><p class="sub" style="margin-top:0">${esc(c.numero||'')} · commencée le ${dl(c.created_at)}${c.recu_le?` · envoyée le ${dl(c.recu_le)}`:''} · <span class="pill ${CST[c.statut]?.[0]||''}">${esc(CST[c.statut]?.[1]||c.statut)}</span></p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px">
    <div><h3>Client</h3><p style="margin:0">${esc(c.contact?.nom||'')}${c.contact?.pour&&c.contact.pour!==c.contact.nom?` — pour <strong>${esc(c.contact.pour)}</strong>`:''}<br><small class="sub">${esc(c.contact?.courriel||'')}${c.contact?.telephone?' · '+esc(c.contact.telephone):''}</small></p>
      ${cl?`<p style="margin:8px 0 0">Fiche : <a href="#" data-cli="${cl.id}">${esc(cl.nom)}</a></p>`:`<div class="info" style="margin-top:8px">Associez la commande à une fiche client : c’est nécessaire pour facturer.</div>
        <div class="row" style="gap:6px;margin-top:8px"><select id="cmdCl" style="max-width:260px"><option value="">Fiche existante…</option>${CLI.map(x=>`<option value="${x.id}"${sug&&sug.id===x.id?' selected':''}>${esc(x.nom)}</option>`).join('')}</select><button class="sm" data-cmdlie>Associer</button><button class="sm pri" data-cmdnew>Créer la fiche</button></div>`}</div>
    <div><h3>Montant</h3>${M?`<table style="font-size:14px;width:100%"><tbody>${M.lignes.map(l=>`<tr><td>${esc(l.description)}${l.nt?' <small class="sub">(non taxable)</small>':''}</td><td class="r">${fmt(l.montant)}</td></tr>`).join('')}<tr><td>TPS</td><td class="r">${fmt(M.tps)}</td></tr><tr><td>TVQ</td><td class="r">${fmt(M.tvq)}</td></tr><tr><td><strong>Total</strong></td><td class="r"><strong>${fmt(M.total)}</strong></td></tr></tbody></table>`:'<p class="sub" style="margin:0">Service sur évaluation : prix à proposer.</p>'}
      ${d?`<p class="sub" style="font-size:13px;margin:6px 0 0">Devis accepté le ${new Date(d.accepte_le).toLocaleString('fr-CA',{dateStyle:'long',timeStyle:'short'})} par ${esc(d.courriel||'')}. Carte : ${esc(c.carte||'—')}.</p>`:c.statut==='prix proposé'?'<p class="sub" style="font-size:13px;margin:6px 0 0">Prix envoyé : en attente de l’acceptation du client.</p>':''}
      ${f?`<p style="margin:8px 0 0">Facture ${esc(f.numero||'')} <span class="pill ${STF[f.statut]||''}">${esc(f.statut)}</span> <button class="sm" data-cmdvf="${f.id}">Voir la facture</button></p>`:''}</div></div>
    <h3>Sa demande</h3>${c.details?`<p style="white-space:pre-wrap;margin:0">${esc(c.details)}</p>`:'<p class="sub" style="margin:0">Aucune précision.</p>'}
    <h3>Documents (${(c.fichiers||[]).length})</h3>${(c.fichiers||[]).length?`<div class="row" style="gap:6px;flex-wrap:wrap">${c.fichiers.map(x=>`<button class="sm" data-file="${esc(x.path)}">📄 ${esc(x.name)}</button>`).join('')}</div>`:'<p class="sub" style="margin:0">Aucun document déposé.</p>'}
    ${['à évaluer','prix proposé'].includes(c.statut)?`<h3>${c.statut==='à évaluer'?'Proposer un prix':'Modifier le prix proposé'}</h3><div class="grid"><label class="f"><b class="req">Honoraires (avant taxes)</b><input id="cpP" inputmode="decimal" value="${+c.prix>0?String(c.prix).replace('.',','):''}"></label><label class="f"><b>Frais gouvernementaux non taxables</b><input id="cpF" inputmode="decimal" value="${+c.frais>0?String(c.frais).replace('.',','):''}"></label><label class="f"><b>Description des frais</b><input id="cpFD" value="${esc(c.frais_desc||'')}" placeholder="ex. Droits du Registraire des entreprises"></label></div>
      <label class="f" style="margin-top:8px"><b>Message au client (ce qui est inclus, délai)</b><textarea id="cpM" style="min-height:110px">${esc(c.proposition||'')}</textarea></label>
      <div class="row" style="margin-top:8px"><button class="pri" data-cmdprix>Envoyer le prix au client</button><span class="msg" id="cpMsg"></span></div>`:''}
    ${ouvert?`<h3>Livraison</h3>${c.stripe_pm?`<p class="sub" style="font-size:14px;margin:0 0 8px">Quand le travail est livré (documents publiés dans le portail ou transmis), créez la facture et débitez la carte ${esc(c.carte||'')}. Le montant ne peut pas dépasser ${fmt(d?.total||0)}, le total accepté par le client.</p>
      <div class="row" style="gap:8px;align-items:flex-end">${c.facture_id&&f&&['à payer','rejetée'].includes(f.statut)?`<button class="pri" data-cmddeb="${f.id}">Réessayer le débit de ${fmt(f.total)}</button><button class="sm" data-cmdenv="${f.id}">Envoyer la facture au client</button>`:`<label class="f" style="width:220px"><b>Honoraires facturés (avant taxes)</b><input id="cdH" inputmode="decimal" value="${String(d?.sous_total??c.prix??'').replace('.',',')}"></label><label class="f" style="flex:1;min-width:240px"><b>Documents livrés (facultatif)</b><input type="file" id="cdF" multiple><small class="sub">Publiés dans le portail du client avec la facture : confirmation d’inscription, preuve de transmission…</small></label><button class="pri" data-cmdfin>Terminer, facturer et débiter</button>`}<span class="msg" id="cdMsg"></span></div>`:'<p class="msg err">Aucune carte enregistrée : facturez le client comme d’habitude.</p>'}`:''}
  </div>`}
async function cmdSet(c,patch,msg){const{error}=await sb.from('cc_commandes').update({...patch,updated_at:instantISO()}).eq('id',c.id);if(error){notify('Modification impossible : '+error.message,1);return false}Object.assign(c,patch);if(msg)notify(msg);return true}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!$('tcmd')||$('tcmd').hidden&&!b.dataset.cmdo)return;const c=CMD.find(x=>x.id===CMDV),ds=b.dataset;
  if(ds.cmdf){CMDF=ds.cmdf;rCmd();return}
  if(ds.cmdo){CMDV=ds.cmdo;TAB='cmd';render();window.scrollTo(0,0);return}
  if('cmdb' in ds){CMDV=null;rCmd();return}
  if(!c)return;
  if(ds.cmdst){if(await cmdSet(c,{statut:ds.cmdst,...(ds.cmdst==='terminée'?{termine_le:instantISO()}:{})},ds.cmdst==='terminée'?'Commande terminée':'Commande en cours'))rCmd();return}
  if('cmdx' in ds){if(!confirm(`Annuler la commande ${c.numero}? Rien ne sera débité. Pensez à prévenir le client.`))return;if(await cmdSet(c,{statut:'annulée'},'Commande annulée'))rCmd();return}
  if('cmdlie' in ds){const id=$('cmdCl').value;if(!id){notify('Choisissez une fiche',1);return}const cl=CLI.find(x=>x.id===id);
    if(await cmdSet(c,{client_id:id})){if(c.user_id&&!ACC.some(a=>a.client_id===id&&a.user_id===c.user_id))await sb.from('cc_acces').insert({client_id:id,courriel:c.contact?.courriel||'',user_id:c.user_id,joint_le:instantISO()});
      notify(`Commande associée à ${cl.nom}`);await load()}return}
  if('cmdnew' in ds){const nom=prompt('Nom de la fiche client (personne ou entreprise)',c.contact?.pour||c.contact?.nom||'');if(!nom)return;b.disabled=true;
    try{const cl=await nouveauClient(nom.trim(),c.contact?.courriel||'');if(c.contact?.telephone)await sb.from('cc_clients').update({telephone:c.contact.telephone,contact:c.contact?.nom||null}).eq('id',cl.id);
      await cmdSet(c,{client_id:cl.id});if(c.user_id)await sb.from('cc_acces').insert({client_id:cl.id,courriel:c.contact?.courriel||'',user_id:c.user_id,joint_le:instantISO()});
      await sb.from('cc_notes').insert({client_id:cl.id,type:'note',texte:`Fiche créée à partir de la commande en ligne ${c.numero} (${c.service}).`,auteur:who()});notify(`Fiche « ${cl.nom} » créée et accès au portail donné`);await load()}catch(err){notify('Création impossible : '+err.message,1);b.disabled=false}return}
  if('cmdprix' in ds){const n=v=>F().r2(+String(v||'').replace(/\s/g,'').replace(',','.')||0),prix=n($('cpP').value);if(!(prix>0)){$('cpMsg').textContent='Inscrivez les honoraires.';return}
    b.disabled=true;try{await fn('cc-commande',{action:'proposer',id:c.id,prix,frais:n($('cpF').value),frais_desc:$('cpFD').value.trim(),message:$('cpM').value.trim()});notify('Prix envoyé au client : il l’accepte dans son portail');await load()}catch(err){$('cpMsg').textContent=err.message;b.disabled=false}return}
  if('cmdfin' in ds||ds.cmddeb){if(!c.client_id){$('cdMsg').textContent='Associez d’abord la commande à une fiche client.';return}const d=c.devis||{};let f=ds.cmddeb?FAC.find(x=>x.id===ds.cmddeb):null;
    if(!f){const h=F().r2(+String($('cdH').value||'').replace(/\s/g,'').replace(',','.')||0);if(!(h>0)){$('cdMsg').textContent='Inscrivez les honoraires.';return}
      const lignes=[{description:`${c.service} — commande ${c.numero}`,montant:h},...(d.lignes||[]).filter(l=>l.nt)],t=F().taxesL(lignes);
      if(t.total>+d.total+0.005){$('cdMsg').textContent=`Le total (${fmt(t.total)}) dépasse le montant accepté (${fmt(d.total)}).`;return}
      if(!confirm(`Créer la facture de ${fmt(t.total)} et débiter la carte ${c.carte||''} du client?`))return;b.disabled=true;
      const auj=jourISO();
      // documents livrés : publiés dans « Mes dossiers » du client avant le débit (le travail est livré, payé ou non)
      const LF=[...($('cdF')?.files||[])];if(LF.length){$('cdMsg').textContent='Publication des documents…';const fich=[];
        for(const x of LF){const path=`c/${c.client_id}/cabinet/${Date.now()}-${x.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120)}`;const up=await sb.storage.from('documents').upload(path,x,{contentType:x.type||undefined});if(up.error){$('cdMsg').textContent='Envoi du document impossible : '+up.error.message;b.disabled=false;return}fich.push({path,nom:x.name,taille:x.size})}
        const pu=await sb.from('cc_publications').insert({client_id:c.client_id,titre:`${c.service} — commande ${c.numero}`,type:'Document livré',organisme:'Aucun paiement',fichiers:fich,instructions:'Documents livrés pour votre commande en ligne. Gardez-les avec vos dossiers.'});
        if(pu.error){$('cdMsg').textContent='Publication impossible : '+pu.error.message;b.disabled=false;return}c._livres=LF.length}
      const r=await sb.from('cc_factures').insert({client_id:c.client_id,lignes,...t,mode:'autre',statut:'à payer',echeance:auj,emetteur:emetteur(),note:`Commande en ligne ${c.numero}`,date:auj}).select().single();
      if(r.error){$('cdMsg').textContent=r.error.message;b.disabled=false;return}f=r.data}
    else{if(!confirm(`Débiter ${fmt(f.total)} sur la carte ${c.carte||''}?`))return;b.disabled=true}
    $('cdMsg').textContent='Débit en cours…';
    try{const o=await fn('cc-commande',{action:'debiter',id:c.id,facture_id:f.id,livres:c._livres||0});await load();
      if(o.ok)notify(`Carte débitée : ${fmt(f.total)}. Le reçu est parti au client.`);else{notify('Paiement refusé : '+o.refuse,1);const m=$('cdMsg');if(m)m.textContent='Paiement refusé : '+o.refuse}}
    catch(err){$('cdMsg').textContent=err.message;b.disabled=false;await load()}return}
  if(ds.cmdenv){const f=FAC.find(x=>x.id===ds.cmdenv);if(f)dlgEnvoiFacture(f);return}
  if(ds.cmdvf){const f=FAC.find(x=>x.id===ds.cmdvf);if(f)kPrint(F().factureHtml(f,CLI.find(x=>x.id===f.client_id)||{}));return}
});
/* Catalogue : « Offert en ligne » montre le délai, ce qui est inclus et les documents à fournir; textes proposés pour les services courants (en-ligne.js) */
document.addEventListener('change',e=>{const t=e.target;if(t.dataset?.cat!=='en')return;const r=t.closest('.catr'),z=r.querySelector('.catEn');z.style.display=t.checked?'grid':'none';
  if(t.checked){const D=(window.EN_LIGNE_DEF||{})[r.querySelector('[data-cat=d]').value.trim()]||{};['dl','inc','docs','fd'].forEach(k=>{const el=r.querySelector(`[data-cat=${k}]`);if(el&&!el.value.trim()&&D[k])el.value=D[k]})}});

/* ---------- Correspondance des gouvernements : lettres, avis, demandes de renseignements, vérifications ----------
   Table cc_correspondances (supabase/correspondances.sql). PDF dans documents/dossier/<client>/correspondance/ (cabinet seulement).
   Une date limite crée une tâche « Répondre à … » liée, fermée automatiquement quand la correspondance est répondue ou fermée. */
const COR_ORG=['Revenu Québec','ARC','CNESST','Registraire des entreprises','Retraite Québec','Service Canada','Municipalité','Autre'];
const COR_TYPES=['Avis de cotisation','Avis de nouvelle cotisation','Demande de renseignements','Vérification ou examen','Avis de remboursement','Relevé de compte ou solde dû','Recouvrement ou mise en demeure','Confirmation ou accusé de réception','Avis de pénalité ou d’intérêts','Lettre','Autre'];
const COR_ST={'à traiter':'r','en cours':'','répondu':'ok','fermé':'ok'};
let CORF='ouvertes',CORQ='',CORV=null,CORD=null,CORFILES=[];
const corOuverte=x=>['à traiter','en cours'].includes(x.statut);
const corJours=d=>d?Math.round((new Date(d+'T12:00')-new Date(jourISO()+'T12:00'))/864e5):null;
function corLimite(x){if(!x.date_limite)return'<span class="sub">—</span>';const j=corJours(x.date_limite);
  return `${dl(x.date_limite)}${corOuverte(x)?`<br><span class="pill ${j<0?'r':j<=7?'r':j<=14?'':'ok'}">${j<0?`en retard de ${-j} j`:j===0?'aujourd’hui':`dans ${j} j`}</span>`:''}`}
function corTable(L,avecClient=true){const nm=id=>CLI.find(c=>c.id===id)?.nom||'—';
  return `<table><thead><tr><th>Reçue</th>${avecClient?'<th>Client</th>':''}<th>Organisme et type</th><th>Objet</th><th>Date limite</th><th>Statut</th><th>Responsable</th><th></th></tr></thead><tbody>${L.map(x=>`<tr>
    <td style="white-space:nowrap">${dl(x.recu_le)}</td>${avecClient?`<td>${x.client_id?`<a href="#" data-cli="${x.client_id}">${esc(nm(x.client_id))}</a>`:'<span class="sub">—</span>'}</td>`:''}
    <td><strong>${esc(x.organisme)}</strong><br><small>${esc(x.type)}</small></td><td>${esc(x.objet||'')}${x.reference?`<br><small class="sub">Réf. ${esc(x.reference)}</small>`:''}${+x.montant?`<br><small>${fmt(+x.montant)}</small>`:''}${(x.fichiers||[]).length?` <small title="PDF joint">📎</small>`:''}</td>
    <td style="white-space:nowrap">${corLimite(x)}</td><td><span class="pill ${COR_ST[x.statut]||''}">${esc(x.statut)}</span>${x.repondu_le?`<br><small class="sub">le ${dl(x.repondu_le)}</small>`:''}</td><td>${esc(x.responsable||'')}</td>
    <td><button class="sm" data-corv="${x.id}">Ouvrir</button></td></tr>`).join('')||`<tr><td colspan="${avecClient?8:7}" class="sub">Aucune correspondance.</td></tr>`}</tbody></table>`}
const corManque=()=>`<div class="info">Le suivi de la correspondance n’est pas encore activé : exécutez le fichier <strong>supabase/correspondances.sql</strong> dans Supabase › SQL Editor, puis rechargez la page.</div>`;
function rCorr(){const el=$('tcorr');if(!el)return;
  if(CORV){corEditeur(el,CORV==='new'?{client_id:null}:COR.find(x=>x.id===CORV),()=>{CORV=null;rCorr()});return}
  if(COR===null){el.innerHTML=`<div class="card"><h2 style="margin-top:0">Correspondance des gouvernements</h2>${corManque()}</div>`;return}
  const q=CORQ.trim().toLowerCase(),nm=id=>CLI.find(c=>c.id===id)?.nom||'';
  const L=COR.filter(x=>(CORF==='toutes'||(CORF==='ouvertes'?corOuverte(x):!corOuverte(x)))&&(!q||[nm(x.client_id),x.organisme,x.type,x.objet,x.reference,x.responsable,x.notes].join(' ').toLowerCase().includes(q)))
    .sort((a,b)=>CORF==='ouvertes'?(a.date_limite||'9999').localeCompare(b.date_limite||'9999')||String(a.recu_le).localeCompare(String(b.recu_le)):String(b.recu_le).localeCompare(String(a.recu_le)));
  const ouv=COR.filter(corOuverte),ret=ouv.filter(x=>x.date_limite&&corJours(x.date_limite)<0).length,sem=ouv.filter(x=>x.date_limite&&corJours(x.date_limite)>=0&&corJours(x.date_limite)<=7).length;
  el.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Correspondance des gouvernements</h2><button class="pri" data-corv="new">+ Nouvelle correspondance</button></div>
    <p class="sub" style="font-size:14px;margin:6px 0 10px">Lettres, avis de cotisation, demandes de renseignements et vérifications reçus pour les clients (ARC, Revenu Québec, CNESST…). Joignez le PDF : l’IA peut remplir les champs. Une date limite crée une tâche de réponse.</p>
    ${ret||sem?`<p class="msg ${ret?'err':''}" style="margin:0 0 10px">${ret?`<strong>${ret} en retard</strong>`:''}${ret&&sem?' · ':''}${sem?`${sem} à répondre dans les 7 prochains jours`:''}</p>`:''}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${[['ouvertes',`À traiter et en cours (${ouv.length})`],['fermees','Répondues et fermées'],['toutes','Toutes']].map(([k,l])=>`<button class="sm${CORF===k?' pri':''}" data-corf="${k}">${l}</button>`).join('')}<input id="corQ" placeholder="Chercher (client, référence, objet…)" value="${esc(CORQ)}" style="flex:1;min-width:200px"></div>
    ${corTable(L)}</div>`}
function fCorr(){const c=EDIT,el=$('fBody');if(!el)return;
  if(CORV){corEditeur(el,CORV==='new'?{client_id:c.id}:COR.find(x=>x.id===CORV),()=>{CORV=null;fCorr()},true);return}
  if(COR===null){el.innerHTML=corManque();return}
  const L=COR.filter(x=>x.client_id===c.id).sort((a,b)=>corOuverte(b)-corOuverte(a)||String(b.recu_le).localeCompare(String(a.recu_le)));
  el.innerHTML=`<div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">Correspondance des gouvernements</h3><button class="sm pri" data-corv="new">+ Nouvelle correspondance</button></div>
    <p class="sub" style="font-size:14px">Lettres et avis reçus pour ce client, avec la date limite de réponse et le PDF.</p>${corTable(L,false)}`}
function corEditeur(el,x,retour,fiche=false){if(!x){retour();return}CORD={...x};CORFILES=[];
  const o=(L,v)=>L.map(k=>`<option${k===v?' selected':''}>${esc(k)}</option>`).join('');
  const cliOpt=`<option value="">— Choisir un client —</option>${[...CLI].sort((a,b)=>a.nom.localeCompare(b.nom)).map(c=>`<option value="${c.id}"${c.id===x.client_id?' selected':''}>${esc(c.nom)}</option>`).join('')}`;
  el.innerHTML=`<div class="${fiche?'':'card'}"><button class="sm" id="corBack">← ${fiche?'Correspondance du client':'Toute la correspondance'}</button>
    <h2 style="margin:12px 0 8px">${x.id?'Correspondance':'Nouvelle correspondance'}</h2>
    <div class="card" style="box-shadow:none;border:1px dashed var(--line);padding:10px 14px;margin:0 0 12px"><label class="f" style="margin:0"><b>Lettre ou avis (PDF ou photo)</b><input type="file" id="corF" accept=".pdf,image/*" multiple></label>
      <div class="row" style="gap:8px;margin-top:6px;align-items:center"><button class="sm" id="corIA" disabled>🤖 Lire la lettre et remplir les champs</button><span class="sub" id="corIAm" style="font-size:13px">Joignez le PDF, puis l’IA remplit ce qu’elle trouve. Vérifiez avant d’enregistrer.</span></div>
      ${(x.fichiers||[]).length?`<div style="margin-top:8px">${x.fichiers.map((f,i)=>`<div class="row" style="gap:8px;align-items:center">📄 <a href="#" data-corfile="${esc(f.path)}">${esc(f.nom||f.path.split('/').pop())}</a><button class="sm" data-cordelf="${i}" title="Retirer ce fichier">✕</button></div>`).join('')}</div>`:''}</div>
    <div class="grid">
      ${fiche?'':`<label class="f"><b>Client</b><select id="corC">${cliOpt}</select></label>`}
      <label class="f"><b>Organisme</b><select id="corO">${o(COR_ORG,x.organisme||'Revenu Québec')}</select></label>
      <label class="f"><b>Type</b><select id="corT">${o(COR_TYPES,x.type||'Lettre')}</select></label>
      <label class="f"><b>Reçue le</b><input type="date" id="corR" value="${esc(x.recu_le||jourISO())}"></label>
      <label class="f"><b>Date de la lettre</b><input type="date" id="corDL" value="${esc(x.date_lettre||'')}"></label>
      <label class="f"><b>Date limite de réponse</b><input type="date" id="corLim" value="${esc(x.date_limite||'')}"></label>
      <label class="f"><b>Référence ou numéro de dossier</b><input id="corRef" value="${esc(x.reference||'')}"></label>
      <label class="f"><b>Année ou période visée</b><input id="corAn" value="${esc(x.annee||'')}" placeholder="Ex. 2025, T4-2026"></label>
      <label class="f"><b>Montant en cause ($)</b><input id="corM" value="${x.montant!=null?esc(x.montant):''}" placeholder="Solde dû, remboursement…"></label>
      <label class="f"><b>Statut</b><select id="corS">${o(Object.keys(COR_ST),x.statut||'à traiter')}</select></label>
      <label class="f"><b>Répondu le</b><input type="date" id="corRep" value="${esc(x.repondu_le||'')}"></label>
      <label class="f"><b>Responsable</b><select id="corResp">${respOptions(x.responsable||'')}</select></label>
    </div>
    <label class="f" style="margin-top:8px"><b>Objet</b><input id="corObj" value="${esc(x.objet||'')}" placeholder="Ex. Demande de pièces justificatives — frais de véhicule 2025"></label>
    <label class="f" style="margin-top:8px"><b>Notes et suivi</b><textarea id="corN" rows="6" placeholder="Ce qui est demandé, ce qu’on a fait, appels avec l’agent…">${esc(x.notes||'')}</textarea></label>
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="pri" id="corSave">Enregistrer</button>${x.id?`<button id="corDel">Supprimer</button>`:''}<span id="corMsg" class="msg"></span></div></div>`;
  CORD._retour=retour;CORD._fiche=fiche}
/* IA : lit la lettre (PDF ou image) et propose les champs; ne remplit que ce qui est vide, sauf l'organisme et le type */
async function corLireIA(){const f=CORFILES[0];if(!f)return;const m=$('corIAm');if(f.size>9e6){m.textContent='Fichier trop lourd pour la lecture automatique (9 Mo max) : remplissez les champs vous-même.';return}
  m.textContent='🤖 Lecture de la lettre en cours…';$('corIA').disabled=true;
  try{const data=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(f)});
    const mt=/pdf/i.test(f.type)||/\.pdf$/i.test(f.name)?'application/pdf':(f.type||'image/jpeg');
    const d=await fn(cfg.FONCTION_IA||'ai',{tier:'default',documents:[{media_type:mt,data}],prompt:`Ce document est une lettre ou un avis d'un gouvernement ou d'un organisme public, reçu pour un client d'un cabinet comptable au Québec. Trouve seulement ce qui y est écrit, sans rien inventer :
- organisme : un de ${JSON.stringify(COR_ORG)} (« ARC » pour l'Agence du revenu du Canada);
- type : un de ${JSON.stringify(COR_TYPES)};
- destinataire : le nom de la personne ou de l'entreprise à qui la lettre est adressée;
- neq : le NEQ (10 chiffres) s'il figure, sinon null; ne : le numéro d'entreprise de l'ARC (9 premiers chiffres) s'il figure, sinon null;
- date_lettre : la date de la lettre (AAAA-MM-JJ) ou null;
- date_limite : la date limite pour répondre, envoyer des documents ou payer (AAAA-MM-JJ). Si la lettre donne un délai (ex. « dans les 30 jours »), calcule-la à partir de la date de la lettre. null si aucune;
- reference : le numéro de référence, de dossier ou de l'avis, ou null;
- annee : l'année d'imposition ou la période visée, ou null;
- montant : le montant en cause (solde dû, remboursement, cotisation), nombre avec point décimal, ou null;
- objet : l'objet en une phrase courte, en français;
- resume : en 2 à 4 phrases en français, ce que l'organisme demande ou annonce et ce qu'il faut faire.
Réponds uniquement par un objet JSON avec ces clés.`});
    const t=String(d?.text||''),i=t.indexOf('{'),j=t.lastIndexOf('}');const r=JSON.parse(t.slice(i,j+1)),fait=[];
    const set=(id,v,force=false)=>{const e=$(id);if(!e||v==null||v==='')return;if(force||!String(e.value||'').trim()){if(e.tagName==='SELECT'&&![...e.options].some(op=>op.value===v||op.textContent===v))return;e.value=v;fait.push(id)}};
    set('corO',COR_ORG.includes(r.organisme)?r.organisme:null,true);set('corT',COR_TYPES.includes(r.type)?r.type:null,true);
    if(/^\d{4}-\d\d-\d\d$/.test(r.date_lettre||''))set('corDL',r.date_lettre);if(/^\d{4}-\d\d-\d\d$/.test(r.date_limite||''))set('corLim',r.date_limite);
    set('corRef',r.reference);set('corAn',r.annee!=null?String(r.annee):null);if(r.montant!=null&&!isNaN(+r.montant))set('corM',String(+r.montant));set('corObj',r.objet);
    if(r.resume){const n=$('corN');n.value=(n.value.trim()?n.value.trim()+'\n\n':'')+'Résumé (IA) : '+r.resume;fait.push('corN')}
    /* client : par NEQ, numéro d'entreprise ou nom du destinataire, seulement si aucun n'est choisi */
    let trouve='';const sel=$('corC');if(sel&&!sel.value){const n=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(inc|ltee|ltd|enr|senc)\b\.?/g,'').replace(/[^a-z0-9]/g,'');
      const c=CLI.find(c=>r.neq&&String(c.neq||'').replace(/\D/g,'')===String(r.neq).replace(/\D/g,''))||CLI.find(c=>r.ne&&String(c.no_entreprise||'').replace(/\D/g,'').slice(0,9)===String(r.ne).replace(/\D/g,'').slice(0,9))||(r.destinataire&&CLI.find(c=>n(c.nom)&&n(c.nom)===n(r.destinataire)));
      if(c){sel.value=c.id;trouve=` Client trouvé : ${c.nom}.`}else if(r.destinataire)trouve=` Destinataire : ${r.destinataire} (client à choisir).`}
    m.textContent=`✓ ${fait.length} champ(s) rempli(s).${trouve} Vérifiez avant d’enregistrer.`}
  catch(e){m.textContent='Lecture impossible : '+(e.message||e)+'. Remplissez les champs vous-même.'}finally{$('corIA').disabled=false}}
async function corSauver(){const x=CORD,msg=$('corMsg'),cid=$('corC')?$('corC').value:x.client_id;const v=id=>$(id)?.value.trim()||null;
  if(!cid){msg.textContent='Choisissez le client.';msg.className='msg err';return}
  const mo=v('corM')?Number(String(v('corM')).replace(/[^\d.,-]/g,'').replace(',','.')):null;
  const row={client_id:cid,organisme:v('corO'),type:v('corT'),recu_le:v('corR')||jourISO(),date_lettre:v('corDL'),date_limite:v('corLim'),reference:v('corRef'),annee:v('corAn'),montant:isNaN(mo)?null:mo,
    statut:v('corS')||'à traiter',repondu_le:v('corRep'),responsable:v('corResp'),objet:v('corObj'),notes:v('corN'),updated_at:instantISO()};
  if(row.statut==='répondu'&&!row.repondu_le)row.repondu_le=jourISO();
  $('corSave').disabled=true;msg.textContent='Enregistrement…';msg.className='msg';
  try{const fich=[...(x.fichiers||[])];
    for(const f of CORFILES){if(f.size>50e6)throw new Error(`${f.name} : plus de 50 Mo`);const path=`dossier/${cid}/correspondance/${Date.now()}-${f.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120)}`;
      const{error}=await sb.storage.from('documents').upload(path,f,{contentType:f.type||'application/octet-stream'});if(error)throw new Error(`${f.name} : ${error.message}`);fich.push({path,nom:f.name,taille:f.size})}
    row.fichiers=fich;
    /* tâche de réponse liée */
    const cli=CLI.find(c=>c.id===cid),titre=`Répondre à ${row.organisme} : ${row.objet||row.type}${cli?' — '+cli.nom:''}`.slice(0,200),ouverte=['à traiter','en cours'].includes(row.statut);
    let tid=x.tache_id||null;const t=tid&&TCH.find(t=>t.id===tid);
    if(ouverte&&row.date_limite){const j=corJours(row.date_limite),tr={client_id:cid,titre,echeance:row.date_limite,priorite:j<=14?'haute':'normale',responsable:row.responsable,details:`${row.type} reçu(e) le ${row.recu_le}${row.reference?` · réf. ${row.reference}`:''}. Voir Correspondance.`};
      if(t){if(t.statut!=='fait')await sb.from('cc_taches').update(tr).eq('id',tid)}else{const r=await sb.from('cc_taches').insert(tr).select('id').single();if(!r.error)tid=r.data.id}}
    else if(!ouverte&&t&&t.statut!=='fait')await sb.from('cc_taches').update({statut:'fait',fait_le:instantISO()}).eq('id',tid);
    row.tache_id=tid;
    const r=x.id?await sb.from('cc_correspondances').update(row).eq('id',x.id).select().single():await sb.from('cc_correspondances').insert({...row,auteur:who()}).select().single();
    if(r.error)throw new Error(/cc_correspondances|relation|schema cache/i.test(r.error.message)?'exécutez d’abord supabase/correspondances.sql dans Supabase':r.error.message);
    if(!x.id)await sb.from('cc_notes').insert({client_id:cid,type:'note',texte:`Correspondance reçue de ${row.organisme} (${row.type}) le ${row.recu_le}${row.objet?' : '+row.objet:''}${row.date_limite?` — réponse avant le ${row.date_limite}`:''}`,auteur:who()});
    else if(x.statut!==row.statut)await sb.from('cc_notes').insert({client_id:cid,type:'note',texte:`Correspondance ${row.organisme} (${row.objet||row.type}) : ${x.statut} → ${row.statut}`,auteur:who()});
    notify('Correspondance enregistrée');CORV=null;await load()}
  catch(e){msg.textContent=e.message||String(e);msg.className='msg err';$('corSave').disabled=false}}
document.addEventListener('change',e=>{if(e.target.id!=='corF')return;CORFILES=[...e.target.files];$('corIA').disabled=!CORFILES.length;if(CORFILES.length&&!CORD?.id)corLireIA()});
document.addEventListener('input',e=>{if(e.target.id!=='corQ')return;CORQ=e.target.value;const p=e.target.selectionStart;rCorr();const q=$('corQ');q.focus();q.setSelectionRange(p,p)});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-corv],[data-corf],[data-corfile],[data-cordelf],#corBack,#corSave,#corDel,#corIA');if(!b)return;const ds=b.dataset;
  const reRender=()=>TAB==='corr'?rCorr():fCorr();
  if(ds.corv){e.preventDefault();CORV=ds.corv;reRender();window.scrollTo(0,0);return}
  if(ds.corf){CORF=ds.corf;rCorr();return}
  if(ds.corfile){e.preventDefault();const w=window.open('','_blank');const{data,error}=await sb.storage.from('documents').createSignedUrl(ds.corfile,300);if(error||!data?.signedUrl){w?.close();notify('Ouverture impossible : '+(error?.message||''),1);return}w.location=data.signedUrl;return}
  if(ds.cordelf!=null&&CORD?.id){if(!confirm('Retirer ce fichier de la correspondance?'))return;const F=[...(CORD.fichiers||[])],[f]=F.splice(+ds.cordelf,1);const{error}=await sb.from('cc_correspondances').update({fichiers:F}).eq('id',CORD.id);if(error){notify(error.message,1);return}await sb.storage.from('documents').remove([f.path]).catch(()=>{});await load();return}
  if(b.id==='corBack'){CORV=null;reRender();return}
  if(b.id==='corIA'){await corLireIA();return}
  if(b.id==='corSave'){await corSauver();return}
  if(b.id==='corDel'){if(!confirm('Supprimer cette correspondance et ses fichiers? C’est définitif.'))return;const x=CORD;await sb.storage.from('documents').remove((x.fichiers||[]).map(f=>f.path)).catch(()=>{});
    const{error}=await sb.from('cc_correspondances').delete().eq('id',x.id);if(error){notify(error.message,1);return}if(x.tache_id)await sb.from('cc_taches').update({statut:'fait',fait_le:instantISO()}).eq('id',x.tache_id).eq('statut','à faire');notify('Correspondance supprimée');CORV=null;await load()}});

/* Fichier d'essai Desjardins (CPA-005) : paramètres enregistrés, débits fictifs, rien n'est écrit dans la base. Vérifie la structure avant de télécharger. */
let ESSM=['',''];const essMsg=(h,c)=>{ESSM=[h,c];const m=$('essM');if(m){m.innerHTML=h;m.className='msg '+c}};
function verif005(txt){const L=txt.split('\r\n').filter(Boolean),err=[];if(L.some(l=>l.length!==1464))err.push('une ligne n’a pas 1 464 caractères');
  if(L[0]?.[0]!=='A')err.push('l’en-tête (A) manque');if(L.at(-1)?.[0]!=='Z')err.push('le total (Z) manque');
  L.forEach((l,i)=>{if(+l.slice(1,10)!==i+1)err.push(`numéro d’enregistrement ${i+1} invalide`)});
  let n=0,tot=0;L.filter(l=>l[0]==='D').forEach(l=>{for(let k=0;k<6;k++){const g=l.slice(24+k*240,24+(k+1)*240);if(!g.trim())continue;n++;tot+=+g.slice(3,13)}});
  const z=L.at(-1)||'';if(+z.slice(24,38)!==tot)err.push('le total du Z ne correspond pas');if(+z.slice(38,46)!==n)err.push('le nombre du Z ne correspond pas');
  return{err,n,tot:tot/100,lignes:L.length}}
document.addEventListener('click',e=>{if(e.target.id!=='essGo')return;essFichier().catch(err=>essMsg('Erreur : '+esc(err.message||err),'err'))});
async function essFichier(){const p=PAR;
  const need=[['organisme',/^\d{10}$/,'numéro d’organisme (10 chiffres)'],['nomCourt',/./,'nom abrégé'],['nomLong',/./,'nom complet'],['transitRetour',/^\d{5}$/,'transit du compte de retour'],['compteRetour',/^[\d-]{5,12}$/,'compte de retour'],['codeEnt',/^\d{3}$/,'code de transaction (entreprise)']].filter(([k,re])=>!re.test(String(p[k]||'').replace(/[\s-]/g,'')));
  if(need.length){essMsg('Enregistrez d’abord ces paramètres Desjardins (plus haut) : '+esc(need.map(x=>x[2]).join(', '))+'.','err');return}
  const FDx=$('essD').value;if(!/^\d{4}-\d\d-\d\d$/.test(FDx)){essMsg('Choisissez une date.','err');return}
  if(!ouvrable(FDx)){essMsg(`Le ${dl(FDx)} n’est pas un jour ouvrable (fin de semaine ou férié). Choisissez une autre date.`,'err');return}
  const mt=Math.round(parseFloat(String($('essMt')?.value||'1').replace(/\s/g,'').replace(',','.'))*100)/100;if(!(mt>0&&mt<=100)){essMsg('Montant d’essai entre 0,01 $ et 100 $.','err');return}
  const sel=[...document.querySelectorAll('[data-essa]:checked')].map(x=>x.dataset.essa);if(!sel.length){essMsg('Cochez au moins un compte.','err');return}
  const CPT=await dpaComptes();
  const tx=sel.map((id,i)=>{const ac=ACCD.find(a=>a.id===id);return ac?{montant:mt,institution:ac.institution,transit:ac.transit,compte:String(CPT.get(ac.id)??ac.compte).replace(/\D/g,''),nom:ac.titulaire,categorie:ac.categorie,reference:'ESSAI-'+String(i+1).padStart(3,'0'),info:'FICHIER ESSAI'}
    :{montant:mt,institution:'815',transit:p.transitRetour,compte:String(p.compteRetour).replace(/\D/g,''),nom:String(p.nomLong||'BOUJRAD CPA INC'),categorie:'entreprise',reference:'ESSAI-'+String(i+1).padStart(3,'0'),info:'FICHIER ESSAI'}});
  const ac=null,noms=tx.map(t=>t.nom).join(', ');
  const no=Math.max(0,...LOTS.map(l=>+l.numero_fichier||0))+1;
  let txt;try{txt=F().fichier005(p,no,jourISO(),FDx,tx)}catch(err){essMsg('Fichier invalide : '+esc(err.message),'err');return}
  const v=verif005(txt);if(v.err.length){essMsg('Problème dans le fichier : '+esc(v.err.join(', ')),'err');return}
  telecharger(`DPA-Desjardins-ESSAI-${String(no).padStart(4,'0')}-${FDx}.txt`,txt);
  essMsg(`✓ Fichier d’essai créé et téléchargé : ${v.lignes} enregistrements (A, ${v.lignes-2} D, Z), ${v.n} débit(s), ${fmt(v.tot)}, comptes : ${esc(noms)}, numéro de fichier ${String(no).padStart(4,'0')}, organisme ${esc(p.organisme)}. Structure vérifiée : longueurs, numérotation et totaux OK.`,'ok');notify('Fichier d’essai Desjardins téléchargé')}

/* « Pas de contrat pour ce client » (onglet Contrat de la fiche) */
document.addEventListener('change',e=>{const t=e.target;if(t.id==='scOn'){const b=$('scBox');if(b)b.style.display=t.checked?'':'none';if(!t.checked&&sansCtr(EDIT))scEnregistrer(null)}
  if(t.id==='scR'){$('scIw').style.display=t.value==='inclus'?'':'none';$('scNw').style.display=t.value==='autre'?'':'none'}});
document.addEventListener('click',e=>{if(e.target.id!=='scSave')return;const r=$('scR').value,v={raison:r,inclus:r==='inclus'?$('scI').value||null:null,note:r==='autre'?$('scN').value.trim():'',le:jourISO()};
  if(r==='inclus'&&!v.inclus){notify('Choisissez la société dont le contrat inclut ce client.',1);return}scEnregistrer(v)});
async function scEnregistrer(v){const c=EDIT;if(!c)return;const chk={...(c.checklist||{})};if(v)chk.sansContrat=v;else delete chk.sansContrat;
  const{error}=await sb.from('cc_clients').update({checklist:chk}).eq('id',c.id);if(error){notify(error.message,1);return}c.checklist=chk;
  await sb.from('cc_notes').insert({client_id:c.id,type:'note',texte:v?`Pas de contrat pour ce client : ${sansCtrTxt(c)}`:'« Pas de contrat » retiré : un contrat est requis',auteur:who()});notify(v?'Enregistré : pas de contrat pour ce client':'Contrat de nouveau requis');await load()}

/* Contrats envoyés, pas encore signés : remplacer le texte figé par la version actuelle (sans nouvel avis au client) */
document.addEventListener('click',async e=>{const b=e.target.closest('#kMaj');if(!b)return;const L=CTR.filter(k=>k.statut==='envoyé');if(!L.length)return;
  if(!confirm(`Mettre à jour le texte de ${L.length} contrat(s) envoyé(s) et pas encore signé(s)?\n\nLe texte (incluant l’accord de débits préautorisés) est remplacé par la version actuelle, avec les renseignements actuels des fiches. Le client signera cette version. Aucun nouveau courriel n’est envoyé; les rappels quotidiens continuent.\n\nLes contrats déjà signés ne changent pas.`))return;
  b.disabled=true;let n=0;const err=[];
  for(const k of L){const c=CLI.find(x=>x.id===k.client_id);if(!c){err.push(k.numero||k.id);continue}
    const d={...k.donnees,cabInfo:{courriel:CAB.courriel||'',telephone:CAB.telephone||''}};const h=window.CONTRAT.html({...c,numero:k.numero},d);
    const r=await sb.from('cc_contrats').update({html:h,donnees:d,updated_at:instantISO()}).eq('id',k.id).eq('statut','envoyé');if(r.error)err.push(`${c.nom} : ${r.error.message}`);else n++}
  notify(`${n} contrat(s) mis à jour${err.length?` — ${err.length} erreur(s) : ${err.join('; ')}`:''}`,err.length?1:0);await load()});

/* Documents reçus : tout télécharger en .zip; une demande « reçue » devient « téléchargée » (statut traitée) */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-demzip]');if(!b)return;const d=DEM.find(x=>x.id===b.dataset.demzip),F=d?.fichiers||[];if(!F.length)return;
  const lbl=b.textContent;b.disabled=true;const c=CLI.find(x=>x.id===d.client_id);
  try{const Z=new(await chargerZip())(),vus=new Set();let n=0;
    for(const x of F){b.textContent=`${++n}/${F.length}…`;const{data,error}=await sb.storage.from('documents').download(x.path);if(error||!data)throw new Error((x.nom||x.path)+' : '+(error?.message||'introuvable'));
      let nm=nomFic(x.nom||x.path.split('/').pop());if(vus.has(nm.toLowerCase())){const i=nm.lastIndexOf('.'),b0=i>0?nm.slice(0,i):nm,ext=i>0?nm.slice(i):'';let k=2;while(vus.has(`${b0} (${k})${ext}`.toLowerCase()))k++;nm=`${b0} (${k})${ext}`}vus.add(nm.toLowerCase());Z.file(nm,data)}
    const blob=await Z.generateAsync({type:'blob'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nomFic(`${c?.nom||'Client'} - documents ${d.debut} au ${d.fin}.zip`);document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
    if(d.statut==='reçue'){await sb.from('cc_demandes').update({statut:'traitée'}).eq('id',d.id);d.statut='traitée'}
    notify(`${F.length} document(s) téléchargé(s)`);rDem();badge()}
  catch(err){notify('Téléchargement impossible : '+err.message,1)}finally{if(b.isConnected){b.disabled=false;b.textContent=lbl}}});

/* Documents envoyés par le client avec un message (portail › Déposer des documents › Autres documents) :
   ZIP de tous les fichiers du message; une fois téléchargés, ils ne sont plus « Nouveau » (suivi dans cc_parametres « docs_messages »). */
async function msgDocsVus(id){DOCMSG[id]=jourISO();await sb.from('cc_parametres').upsert({cle:'docs_messages',valeur:{ids:DOCMSG},updated_at:instantISO()})}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-msgzip]');if(!b)return;const m=MSG.find(x=>x.id===b.dataset.msgzip),F=m?.fichiers||[];if(!F.length)return;
  const lbl=b.textContent;b.disabled=true;const c=CLI.find(x=>x.id===m.client_id);
  try{const Z=new(await chargerZip())(),vus=new Set();let n=0;
    for(const x of F){b.textContent=`${++n}/${F.length}…`;const{data,error}=await sb.storage.from('documents').download(x.path);if(error||!data)throw new Error((x.nom||x.path)+' : '+(error?.message||'introuvable'));
      let nm=nomFic(x.nom||x.path.split('/').pop());if(vus.has(nm.toLowerCase())){const i=nm.lastIndexOf('.'),b0=i>0?nm.slice(0,i):nm,ext=i>0?nm.slice(i):'';let k=2;while(vus.has(`${b0} (${k})${ext}`.toLowerCase()))k++;nm=`${b0} (${k})${ext}`}vus.add(nm.toLowerCase());Z.file(nm,data)}
    const blob=await Z.generateAsync({type:'blob'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nomFic(`${c?.nom||'Client'} - documents du ${String(m.created_at).slice(0,10)}.zip`);document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
    if(!DOCMSG[m.id])await msgDocsVus(m.id);notify(`${F.length} document(s) téléchargé(s)`);if(!$('tdem').hidden)rDem();badge()}
  catch(err){notify('Téléchargement impossible : '+err.message,1)}finally{if(b.isConnected){b.disabled=false;b.textContent=lbl}}});
/* ---------- Rotessa (débits préautorisés par un fournisseur, au lieu d'un fichier bancaire) ----------
   « ⬇ Exporter pour Rotessa » (Facturation › Prélèvements) crée deux fichiers CSV à importer dans Rotessa :
   1. les clients (nom, identifiant, courriel, type, banque) des accords de DPA actifs signés dans le portail;
   2. les prélèvements mensuels (montant taxes incluses, jour du mois, date du premier débit).
   Les noms de colonnes suivent les modèles d'import de Rotessa (RT_COLS ci-dessous) : à ajuster s'ils changent.
   Les fichiers contiennent des numéros de compte : les supprimer de l'ordinateur après l'import. */
const RT_COLS={
  clients:['Customer Identifier','Name','Email','Phone','customer_type','authorization_type','Institution Number','Transit Number','Account Number','Address 1','City','Province Code','Postal Code'],
  prelev:['Customer Identifier','Amount','Frequency','Process Date','Installments','Comment']};
const rtId=c=>'BCPA-'+String(c.id).replace(/-/g,'').slice(0,10).toUpperCase();
const rtCsv=(cols,rows)=>[cols,...rows].map(r=>r.map(v=>{const x=String(v??'');return /[",\n;]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x}).join(',')).join('\r\n')+'\r\n';
const rtMDY=iso=>`${iso.slice(5,7)}/${iso.slice(8,10)}/${iso.slice(0,4)}`;
function rtTelecharger(nom,txt){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+txt],{type:'text/csv;charset=utf-8'}));a.download=nom;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
/* Suivi des exports : cc_parametres « rotessa » garde, pour chaque accord exporté, une empreinte de ce qui compte pour Rotessa
   (banque, montant, jour). Au prochain export, on propose de n'envoyer que les accords nouveaux ou modifiés, pour éviter les doublons. */
const rtEmpreinte=a=>[a.institution,a.transit,String(a.compte||'').slice(-4),a.montant,a.jour,a.categorie].map(v=>String(v??'').replace(/\s/g,'')).join('|');
document.addEventListener('click',async e=>{if(!e.target.closest('#rtExp'))return;
  let L=ACCD.filter(a=>a.statut==='actif').map(a=>({a,c:CLI.find(x=>x.id===a.client_id)})).filter(x=>x.c);
  if(!L.length){notify('Aucun accord de débits préautorisés actif à exporter.',1);return}
  let suivi={};try{const{data}=await sb.from('cc_parametres').select('valeur').eq('cle','rotessa').maybeSingle();suivi=data?.valeur?.exportes||{}}catch(_){}
  const neufs=L.filter(({a})=>suivi[a.id]!==rtEmpreinte(a));
  if(neufs.length<L.length){
    if(!neufs.length){if(!confirm(`Les ${L.length} accords actifs ont déjà été exportés pour Rotessa, sans changement depuis.\n\nOK : tout exporter de nouveau (attention aux doublons dans Rotessa).\nAnnuler : ne rien faire.`))return}
    else if(confirm(`${L.length-neufs.length} accord(s) déjà exporté(s) sans changement, ${neufs.length} nouveau(x) ou modifié(s).\n\nOK : exporter seulement les ${neufs.length} nouveau(x) ou modifié(s).\nAnnuler : tout exporter de nouveau.`))L=neufs}
  const auj=jourISO(),err=[];const CPT=await dpaComptes();
  const clients=[],prelev=[];
  for(const{a,c}of L){
    const inst=String(a.institution||'').replace(/\D/g,'').padStart(3,'0'),tr=String(a.transit||'').replace(/\D/g,''),cpt=String(CPT.get(a.id)??a.compte??'').replace(/\D/g,'');
    if(!/^\d{3}$/.test(inst)||!/^\d{5}$/.test(tr)||!/^\d{5,12}$/.test(cpt)){err.push(c.nom);continue}
    const id=rtId(c);
    clients.push([id,c.nom,c.courriel||'',c.telephone||'',a.categorie==='personnel'?'Personal':'Business','Online',inst,tr,cpt,c.adresse||'',c.ville||'',c.province||'QC',c.code_postal||'']);
    /* premier débit : le jour prévu à l'accord (Rotessa reporte lui-même un jour férié ou une fin de semaine au jour ouvrable suivant
       et garde ce jour du mois pour les mois suivants), au plus tôt à la date de début de l'accord et après aujourd'hui */
    const j=String(Math.min(28,Math.max(1,+a.jour||1))).padStart(2,'0');let per=(a.debut&&a.debut>auj?a.debut:auj).slice(0,7),d=`${per}-${j}`;
    while(d<=auj||(a.debut&&d<a.debut)){const x=new Date(+per.slice(0,4),+per.slice(5,7),1,12);per=x.toLocaleDateString('fr-CA').slice(0,7);d=`${per}-${j}`}
    const mt=F().taxes(+a.montant||0,true).total;
    const k=CTR.find(x=>x.client_id===c.id&&x.statut==='signé');
    prelev.push([id,mt.toFixed(2),'Monthly',rtMDY(d),'',`Honoraires mensuels${k?.numero?' — contrat '+k.numero:''}`]);
  }
  if(!clients.length){notify('Aucun accord exportable : coordonnées bancaires incomplètes ('+err.join(', ')+').',1);return}
  const exp={...suivi};for(const{a,c}of L)if(!err.includes(c.nom))exp[a.id]=rtEmpreinte(a);
  sb.from('cc_parametres').upsert({cle:'rotessa',valeur:{exportes:exp},updated_at:instantISO()}).then(({error})=>{if(error)console.warn('suivi Rotessa',error)});
  rtTelecharger(`Rotessa-1-clients-${auj}.csv`,rtCsv(RT_COLS.clients,clients));
  setTimeout(()=>rtTelecharger(`Rotessa-2-prelevements-${auj}.csv`,rtCsv(RT_COLS.prelev,prelev)),600);
  const m=$('fdM');if(m){m.innerHTML=`✓ ${clients.length} client(s) exporté(s) pour Rotessa, en deux fichiers : importez d’abord <strong>Rotessa-1-clients</strong> (Customers › New › New Customer › CSV Upload), puis <strong>Rotessa-2-prelevements</strong> (Customers › New › New Transaction › CSV Upload). Les fichiers contiennent des numéros de compte : supprimez-les après l’import.${err.length?` <br>Non exportés (coordonnées bancaires incomplètes) : ${esc(err.join(', '))}`:''}`;m.className='msg ok'}
});
})();
