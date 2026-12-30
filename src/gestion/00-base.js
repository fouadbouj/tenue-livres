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

