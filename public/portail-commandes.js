/* Portail client — commander un service en ligne.
   Le client choisit un service du catalogue du cabinet (seulement ceux « offerts en ligne »), décrit sa demande, dépose ses documents,
   accepte le devis et enregistre sa carte chez Stripe : rien n'est débité avant la livraison du travail.
   Service sans prix (« sur évaluation ») : le client envoie sa demande, le cabinet répond avec un prix, que le client accepte ici.
   Lien du site : portail.html?commander=<service> (gardé le temps de se connecter ou de créer son compte). */
(()=>{
const $=id=>document.getElementById(id);
const notify=(m,err)=>{let t=$('ntf');if(!t){t=document.createElement('div');t.id='ntf';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=(err?'':'✓ ')+m;t.className=(err?'err ':'')+'on';clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),4500)};
const money=v=>new Intl.NumberFormat('fr-CA',{style:'currency',currency:'CAD'}).format(+v||0);
const r2=v=>Math.round((+v+Number.EPSILON)*100)/100;
/* date seule (AAAA-MM-JJ) lue à midi : sinon elle s'afficherait la veille (fuseau de l'Est) */
const dl=x=>x?new Date((String(x).length===10?x+'T12:00':x)).toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'}):'';
const safe=n=>n.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-120);
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const FN=()=>(window.CONFIG?.FONCTION_COMMANDE||'cc-commande');
let sb,U,esc,CAT=[],MES=[],CUR=null,FICH=[],T=null,ENVOI=false;

/* liens entrants : depuis le site (?commander=…) ou au retour de Stripe (?commande=…&carte=ok) */
const QS=new URLSearchParams(location.search);
if(QS.get('commander'))store.set('cmd-service',QS.get('commander'));
if(QS.get('commande'))store.set('cmd-ouvrir',QS.get('commande')+(QS.get('carte')==='ok'?'|carte':''));
if(QS.get('commander')||QS.get('commande')){history.replaceState(null,'',location.pathname);
  if($('aS')){$('aT').textContent='Commander un service';$('aS').textContent='Pour commander et déposer vos documents en toute sécurité, connectez-vous ou créez votre compte avec votre adresse courriel.'}}

const prixDe=s=>{const m=+String(s.m??'').replace(',','.')||0,f=+String(s.f??'').replace(',','.')||0;return m>0&&!s.u?{m,f}:null};
const tauxDe=s=>{const m=+String(s.m??'').replace(',','.')||0;return m>0&&s.u?`${money(m)} ${{h:'l’heure',mois:'par mois',unite:'l’unité'}[s.u]||''}, total sur évaluation`:''};
const montants=(prix,frais)=>{const st=r2(prix||0),fr=r2(frais||0),tps=r2(st*0.05),tvq=r2(st*0.09975);return{st,fr,tps,tvq,total:r2(st+tps+tvq+fr)}};
const ST={brouillon:['g','À terminer'],'à évaluer':['g','Demande envoyée : prix à venir'],'prix proposé':['g','Prix reçu : à accepter'],reçue:['ok','Commande reçue'],'en cours':['ok','En cours'],terminée:['ok','Terminée'],'paiement refusé':['r','Paiement à faire'],annulée:['','Annulée']};

async function charger(){const[a,b]=await Promise.all([sb.rpc('pc_catalogue_en_ligne'),sb.from('cc_commandes').select('*').eq('user_id',U.id).order('created_at',{ascending:false})]);
  CAT=a.error?[]:(a.data||[]);MES=b.error?[]:(b.data||[])}
window.PORTAIL_CMD=async()=>{({sb,U,esc}=window.PORTAIL);const z=$('cmd');z.innerHTML='<div class="card"><p class="sub">Chargement…</p></div>';
  try{await charger()}catch(e){z.innerHTML=`<div class="card"><p class="msg err">Les services en ligne n’ont pas pu se charger.</p></div>`;return}
  const o=store.get('cmd-ouvrir'),sv=store.get('cmd-service');store.set('cmd-ouvrir',null);store.set('cmd-service',null);
  if(o){const[id,carte]=o.split('|');const c=MES.find(x=>x.id===id);if(c){if(carte)await carteOk(c);return ouvrir(MES.find(x=>x.id===id)||c)}}
  if(sv){const s=CAT.find(x=>x.d===sv);if(s)return commander(s.d);notify('Ce service n’est plus offert en ligne : écrivez-nous.',1)}
  liste()};
window.PORTAIL_CMD_ATTENTE=()=>!!(store.get('cmd-ouvrir')||store.get('cmd-service'));

function liste(){CUR=null;const z=$('cmd'),act=MES.filter(c=>!['annulée'].includes(c.statut)&&!(c.statut==='terminée'&&(Date.now()-new Date(c.termine_le||c.updated_at))/864e5>90));
  const gs=[...new Set(CAT.map(s=>s.g||'Autres services'))];
  z.innerHTML=`${act.length?`<div class="card" style="border:2px solid ${act.some(c=>['brouillon','prix proposé','paiement refusé'].includes(c.statut))?'var(--gold)':'var(--line)'}"><h2 style="margin-top:0">Vos commandes</h2>
    ${act.map(c=>`<div class="row" style="justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line)"><div><strong>${esc(c.service)}</strong> <span class="pill ${ST[c.statut]?.[0]||''}">${esc(ST[c.statut]?.[1]||c.statut)}</span><br><small class="sub">${esc(c.numero||'')} · ${dl(c.recu_le||c.created_at)}</small></div><button class="sm${['brouillon','prix proposé'].includes(c.statut)?' pri':''}" data-cmdu="${c.id}">${c.statut==='brouillon'?'Continuer':c.statut==='prix proposé'?'Voir le prix':'Voir'}</button></div>`).join('')}</div>`:''}
  <div class="card"><h2 style="margin-top:0">Commander un service</h2>
    <p class="sub" style="margin-top:0">Le prix est connu d’avance. Votre carte est enregistrée à la commande, mais elle n’est débitée qu’à la livraison du travail. Pour un service « sur évaluation », décrivez votre demande : nous vous enverrons un prix à accepter avant de commencer.</p>
    ${CAT.length?gs.map(g=>`<h3>${esc(g)}</h3>${CAT.filter(s=>(s.g||'Autres services')===g).map(s=>{const p=prixDe(s);return `<div style="border-top:1px solid var(--line);padding:12px 0"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px"><div style="flex:1;min-width:220px"><strong>${esc(s.d)}</strong><br>
      <span>${p?`${money(p.m)} plus taxes${p.f?` <small class="sub">+ ${money(p.f)} ${esc(String(s.fd||'de frais gouvernementaux').toLowerCase())}</small>`:''}`:`<span class="sub">${tauxDe(s)||'Prix sur évaluation'}</span>`}</span>${s.dl&&!/évaluation/i.test(s.dl)?` <small class="sub">· délai habituel : ${esc(s.dl)}</small>`:''}
      ${s.inc?`<p class="sub" style="margin:6px 0 0;font-size:14px">${esc(s.inc)}</p>`:''}${s.docs?`<details style="margin-top:6px;font-size:14px"><summary>Documents à fournir</summary><ul style="margin:6px 0 0">${s.docs.split('\n').filter(x=>x.trim()).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`:''}</div>
      <button class="${p?'pri':'sm'}" data-cmdnew="${esc(s.d)}">${p?'Commander':'Demander un prix'}</button></div></div>`}).join('')}`).join(''):'<p class="sub">Aucun service n’est offert en ligne pour le moment. Écrivez-nous dans vos messages : nous vous répondrons rapidement.</p>'}
  </div>`}

async function commander(d){const ex=MES.find(c=>c.service===d&&c.statut==='brouillon');if(ex)return ouvrir(ex);
  const{data,error}=await sb.rpc('pc_commande_creer',{p_service:d});if(error){notify('Commande impossible : '+error.message,1);return liste()}
  await charger();const c=MES.find(x=>x.id===data);if(c)ouvrir(c);else liste()}

async function carteOk(c){try{const{data,error}=await sb.functions.invoke(FN(),{body:{action:'carte_ok',id:c.id}});if(!error&&data?.ok){c.carte=data.carte;c.stripe_pm='ok';notify('Carte enregistrée : '+data.carte+'. Rien n’a été débité.')}else notify('La carte n’a pas été enregistrée. Vous pouvez réessayer.',1)}catch(e){notify('La carte n’a pas été vérifiée : réessayez.',1)}}

function ouvrir(c){CUR=c;FICH=[...(c.fichiers||[])];ENVOI=false;window.PORTAIL_ESPACE&&window.PORTAIL_ESPACE('cmd',true);dessine();window.scrollTo(0,0)}
const svcDe=c=>CAT.find(s=>s.d===c.service)||{};
function dessine(){const c=CUR,s=svcDe(c),z=$('cmd'),edit=['brouillon','prix proposé'].includes(c.statut),M=+c.prix>0?montants(+c.prix,+c.frais):null,docs=String(s.docs||'').split('\n').filter(x=>x.trim());
  const entete=`<div class="row" style="justify-content:space-between"><button class="sm" data-cmdret>← Services en ligne</button><span class="msg" id="cmdSv"></span></div>
    <h2 style="margin-bottom:4px">${esc(c.service)}</h2><p class="sub" style="margin-top:0">${esc(c.numero||'')} · <span class="pill ${ST[c.statut]?.[0]||''}">${esc(ST[c.statut]?.[1]||c.statut)}</span></p>`;
  const devis=M?`<table style="width:100%;font-size:15px;max-width:480px"><tbody><tr><td>Honoraires</td><td class="r">${money(M.st)}</td></tr>${M.fr?`<tr><td>${esc(c.frais_desc||'Frais gouvernementaux')} <small class="sub">(non taxables)</small></td><td class="r">${money(M.fr)}</td></tr>`:''}<tr><td>TPS (5 %)</td><td class="r">${money(M.tps)}</td></tr><tr><td>TVQ (9,975 %)</td><td class="r">${money(M.tvq)}</td></tr><tr><td><strong>Total</strong></td><td class="r"><strong>${money(M.total)}</strong></td></tr></tbody></table>`:'';
  if(!edit){const msg={'à évaluer':'Merci! Nous examinons votre demande et vous enverrons un prix ici et par courriel, habituellement en un ou deux jours ouvrables. Aucun travail ne commence avant que vous acceptiez le prix.',reçue:'Merci! Votre commande est reçue. Votre carte est enregistrée et sera débitée seulement à la livraison du travail. Nous vous écrirons si un document ou un renseignement manque.','en cours':'Nous travaillons sur votre dossier. Votre carte sera débitée seulement à la livraison.',terminée:`Le travail est terminé${c.devis?' et la carte a été débitée':''}. Votre facture et les documents livrés sont dans votre dossier.`,'paiement refusé':'Le paiement par carte n’a pas fonctionné. Votre facture vous a été envoyée par courriel : vous pouvez la payer en ligne avec une autre carte ou par virement Interac.',annulée:'Cette commande est annulée. Rien n’a été débité.'}[c.statut]||'';
    z.innerHTML=`<div class="card">${entete}<div class="info" style="font-size:16px">${esc(msg)}</div>
      ${M&&c.devis?`<h3>Montant accepté le ${dl(c.devis.accepte_le)}</h3>${devis}<p class="sub" style="font-size:14px">Carte : ${esc(c.carte||'')}</p>`:''}
      <h3>Votre demande</h3>${c.details?`<p style="white-space:pre-wrap;margin:0">${esc(c.details)}</p>`:'<p class="sub" style="margin:0">Aucune précision.</p>'}
      <h3>Documents envoyés (${FICH.length})</h3>${FICH.length?`<ul>${FICH.map(f=>`<li>${esc(f.name)}</li>`).join('')}</ul>`:'<p class="sub" style="margin:0">Aucun.</p>'}
      ${['à évaluer','reçue'].includes(c.statut)?'<div class="row" style="margin-top:14px"><button class="sm" data-cmdann>Annuler ma commande</button></div>':''}</div>`;return}
  const eva=!M;
  z.innerHTML=`<div class="card">${entete}
    ${s.inc?`<p class="sub" style="margin-top:0">${esc(s.inc)}</p>`:''}
    ${c.statut==='prix proposé'?`<div class="info" style="font-size:15px;margin-bottom:6px"><strong>Notre prix pour votre demande : ${money(M.total)}, taxes incluses.</strong>${c.proposition?`<p style="white-space:pre-wrap;margin:8px 0 0">${esc(c.proposition)}</p>`:''}</div>`:''}
    <h3>1. Votre demande</h3>
    <div class="grid"><label class="f"><b class="req">Votre nom</b><input id="cnN" value="${esc(c.contact?.nom||'')}" autocomplete="name"></label>
      <label class="f"><b>Pour qui? (vous, un membre de la famille ou votre entreprise)</b><input id="cnP" value="${esc(c.contact?.pour||'')}" placeholder="ex. Mon entreprise inc."></label>
      <label class="f"><b>Téléphone</b><input id="cnT" type="tel" value="${esc(c.contact?.telephone||'')}" autocomplete="tel"></label></div>
    <label class="f" style="margin-top:10px"><b${eva?' class="req"':''}>${eva?'Décrivez votre situation et ce que vous attendez de nous':'Précisions utiles (facultatif)'}</b><textarea id="cnD" style="min-height:120px" placeholder="${eva?'ex. J’ai reçu un avis de cotisation pour 2024 et je ne suis pas d’accord avec…':'ex. années visées, dates importantes, questions'}">${esc(c.details||'')}</textarea></label>
    <p class="sub" style="font-size:13px;margin:4px 0 0">N’écrivez pas votre numéro d’assurance sociale ici : nous vous le demanderons de façon sécurisée au besoin.</p>
    <h3>2. Vos documents</h3>
    ${docs.length?`<ul style="margin-top:0">${docs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    <div class="drop" id="cmdDrop"><p style="margin:0 0 8px">Glissez vos fichiers ici ou</p><label class="sm" style="display:inline-block;cursor:pointer;border:1px solid var(--line);border-radius:8px;padding:8px 14px"><input type="file" id="cmdF" multiple hidden accept=".pdf,.jpg,.jpeg,.png,.heic,.xlsx,.xls,.csv,.doc,.docx">Choisir des fichiers</label></div>
    <div id="cmdL">${listeF()}</div>
    <h3>3. ${eva?'Envoi de la demande':'Votre prix et votre carte'}</h3>
    ${eva?`<p style="margin:0">Nous vous enverrons un prix dans votre portail et par courriel, habituellement en un ou deux jours ouvrables. Aucun travail ne commence et rien n’est facturé avant que vous l’acceptiez.</p>
      <div class="msg err" id="cmdE"></div><div class="row" style="margin-top:12px;gap:8px"><button class="pri" data-cmdgo>Envoyer ma demande de prix</button><button class="sm" data-cmdann>Annuler</button></div>`
    :`${devis}
      <div class="info" style="margin-top:10px">Votre carte est enregistrée de façon sécurisée par Stripe : nous ne voyons jamais son numéro. <strong>Rien n’est débité aujourd’hui.</strong> Nous débitons ${money(M.total)} au plus, à la livraison du travail. Si votre dossier demande plus de travail que prévu, nous vous écrirons avant de le faire : rien de plus ne sera facturé sans votre accord. Vous pouvez annuler sans frais tant que le travail n’est pas commencé.</div>
      <div class="row" style="margin-top:12px;gap:10px;align-items:center">${c.carte?`<span class="pill ok" style="font-size:14px">✓ ${esc(c.carte)} enregistrée</span><button class="sm" data-cmdcarte>Utiliser une autre carte</button>`:'<button class="pri" data-cmdcarte>Enregistrer ma carte</button>'}</div>
      <label class="opt" style="margin-top:10px"><input type="checkbox" id="cmdOk"> <span>J’accepte ce prix et les conditions ci-dessus, et j’autorise Boujrad CPA Inc. à débiter ma carte d’au plus ${money(M.total)} à la livraison du travail.</span></label>
      <div class="msg err" id="cmdE"></div><div class="row" style="margin-top:12px;gap:8px"><button class="pri" data-cmdgo${c.carte?'':' disabled title="Enregistrez d’abord votre carte"'}>Envoyer ma commande</button><button class="sm" data-cmdann>Annuler</button></div>`}
  </div>`}
const listeF=()=>FICH.length?`<ul style="list-style:none;padding:0;margin:10px 0 0">${FICH.map((f,i)=>`<li class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)"><span>📄 ${esc(f.name)}</span><button class="sm" data-cmdfx="${i}" aria-label="Retirer ${esc(f.name)}">Retirer</button></li>`).join('')}</ul>`:'';

function lire(){return{details:($('cnD')?.value||'').trim(),contact:{nom:($('cnN')?.value||'').trim(),pour:($('cnP')?.value||'').trim(),telephone:($('cnT')?.value||'').trim()}}}
async function sauver(){if(!CUR||!['brouillon','prix proposé'].includes(CUR.statut)||!$('cnD'))return true;const v=lire();
  const{error}=await sb.rpc('pc_commande_maj',{p_id:CUR.id,p_details:v.details,p_contact:v.contact,p_fichiers:FICH});
  if(error){$('cmdSv')&&($('cmdSv').textContent='Enregistrement impossible');return false}
  Object.assign(CUR,{details:v.details,contact:{...CUR.contact,...v.contact},fichiers:FICH});$('cmdSv')&&($('cmdSv').textContent='Enregistré');return true}
document.addEventListener('input',e=>{if(!e.target.closest?.('#cmd'))return;clearTimeout(T);$('cmdSv')&&($('cmdSv').textContent='');T=setTimeout(sauver,900)});

async function envoyerF(L){if(!CUR||!L.length)return;for(const f of L){if(f.size>25*1024*1024){notify(f.name+' : 25 Mo au maximum',1);continue}
    const path=`o/${CUR.id}/${Date.now()}_${safe(f.name)}`;$('cmdSv')&&($('cmdSv').textContent='Envoi de '+f.name+'…');
    const{error}=await sb.storage.from('documents').upload(path,f,{contentType:f.type||undefined});if(error){notify(f.name+' : envoi impossible',1);continue}FICH.push({path,name:f.name,taille:f.size})}
  $('cmdL').innerHTML=listeF();await sauver()}
document.addEventListener('change',e=>{if(e.target.id==='cmdF'){envoyerF([...e.target.files]);e.target.value=''}});
document.addEventListener('dragover',e=>{const d=e.target.closest?.('#cmdDrop');if(d){e.preventDefault();d.classList.add('over')}});
document.addEventListener('dragleave',e=>{e.target.closest?.('#cmdDrop')?.classList.remove('over')});
document.addEventListener('drop',e=>{const d=e.target.closest?.('#cmdDrop');if(d){e.preventDefault();d.classList.remove('over');envoyerF([...e.dataTransfer.files])}});

document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!b.closest('#cmd,#accueil'))return;const ds=b.dataset;
  if(ds.cmdnew){b.disabled=true;await commander(ds.cmdnew);return}
  if(!sb&&window.PORTAIL)({sb,U,esc}=window.PORTAIL);
  if(ds.cmdu){let c=MES.find(x=>x.id===ds.cmdu);if(!c){await charger();c=MES.find(x=>x.id===ds.cmdu)}if(c)ouvrir(c);return}
  if('cmdret' in ds){await sauver();await charger();liste();window.scrollTo(0,0);return}
  if(ds.cmdfx!=null){const f=FICH[+ds.cmdfx];if(!f)return;await sb.storage.from('documents').remove([f.path]);FICH.splice(+ds.cmdfx,1);$('cmdL').innerHTML=listeF();await sauver();return}
  if('cmdcarte' in ds){if(!lire().contact.nom){$('cmdE').textContent='Inscrivez votre nom.';return}b.disabled=true;if(!(await sauver())){b.disabled=false;return}
    try{const{data,error}=await sb.functions.invoke(FN(),{body:{action:'carte',id:CUR.id}});if(error||!data?.url){let m=data?.error||error?.message;try{m=(await error.context.json()).error||m}catch(_){}throw new Error(m||'réessayez')}location.href=data.url}
    catch(err){$('cmdE').textContent='Carte : '+err.message;b.disabled=false}return}
  if('cmdgo' in ds){const v=lire();if(!v.contact.nom){$('cmdE').textContent='Inscrivez votre nom.';return}
    if(!(+CUR.prix>0)&&!v.details){$('cmdE').textContent='Décrivez votre demande pour que nous puissions vous donner un prix.';return}
    if(+CUR.prix>0&&!$('cmdOk')?.checked){$('cmdE').textContent='Cochez la case pour accepter le prix et les conditions.';return}
    if(ENVOI)return;ENVOI=true;b.disabled=true;if(!(await sauver())){ENVOI=false;b.disabled=false;return}
    try{const{data,error}=await sb.functions.invoke(FN(),{body:{action:'envoyer',id:CUR.id,accepte:!!$('cmdOk')?.checked}});if(error||data?.error){let m=data?.error||error?.message;try{m=(await error.context.json()).error||m}catch(_){}throw new Error(m)}
      await charger();CUR=MES.find(x=>x.id===CUR.id)||CUR;FICH=[...(CUR.fichiers||[])];dessine();window.scrollTo(0,0);notify(+CUR.prix>0&&CUR.statut==='reçue'?'Commande envoyée. Merci!':'Demande envoyée. Merci!')}
    catch(err){$('cmdE').textContent='Envoi impossible : '+err.message;ENVOI=false;b.disabled=false}return}
  if('cmdann' in ds){if(!confirm('Annuler cette commande? Rien ne sera débité.'))return;const{error}=await sb.rpc('pc_commande_annuler',{p_id:CUR.id});if(error){notify(error.message,1);return}
    notify('Commande annulée');await charger();liste();return}
});
})();
