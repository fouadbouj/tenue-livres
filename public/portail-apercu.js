/* Portail client — aperçu par le cabinet (portail.html?apercu=<id du client>)
   Un membre du cabinet, déjà connecté à la Gestion, voit le portail exactement comme le client, en LECTURE SEULE :
   - on ne se connecte jamais au compte du client : les lectures passent par la session du membre (accès cabinet),
     limitées au dossier de ce client et, pour l'espace personnel, au compte relié au client;
   - toute écriture (enregistrer, déposer, signer, payer, commander, envoyer) est bloquée et rien n'est transmis;
   - rien n'est marqué « vu » : le client ne remarque aucune différence. */
(function(){
  const CID=new URLSearchParams(location.search).get('apercu');
  if(!CID||!window.supabase)return;
  window.PORTAIL_APERCU=CID;
  const RO_MSG='Aperçu du cabinet : lecture seule, rien n’a été enregistré ni envoyé.';
  const RO={data:null,error:{message:RO_MSG}};
  const avis=()=>{let t=document.getElementById('apercuAvis');if(!t){t=document.createElement('div');t.id='apercuAvis';t.setAttribute('role','status');t.style.cssText='position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#8a5a00;color:#fff;padding:10px 16px;border-radius:10px;z-index:9999;font:600 14px system-ui,sans-serif;max-width:92vw';document.body.appendChild(t)}t.textContent='🔒 '+RO_MSG;t.hidden=false;clearTimeout(t._h);t._h=setTimeout(()=>t.hidden=true,3500)};
  /* Requête d'écriture factice : accepte toutes les méthodes en chaîne et répond « lecture seule » */
  const bloque=()=>{avis();const p=new Proxy(function(){},{get:(o,k)=>k==='then'?(ok,ko)=>Promise.resolve(RO).then(ok,ko):()=>p,apply:()=>p});return p};
  const orig=window.supabase.createClient.bind(window.supabase);
  const PAR_CLIENT=['cc_publications','cc_contrats','cc_messages','cc_factures','cc_demandes','cc_dpa_accords','cc_acces'];
  const PAR_COMPTE=['pc_soumissions','pc_dossiers','pc_messages','cc_commandes','cc_services'];
  let INIT=null,FAUX=null,CLIENT=null,ERR='';

  window.supabase.createClient=function(...a){
    const vrai=orig(...a);
    const init=()=>INIT||(INIT=(async()=>{
      const{data:{session}}=await vrai.auth.getSession();
      if(!session){ERR='Connectez-vous d’abord à la Gestion du cabinet, puis rouvrez l’aperçu.';return}
      const m=await vrai.from('tl_membres').select('user_id').eq('user_id',session.user.id).maybeSingle();
      if(!m.data){ERR='Aperçu réservé aux membres du cabinet.';return}
      const c=await vrai.from('cc_clients').select('id,nom,contact,courriel').eq('id',CID).maybeSingle();
      if(!c.data){ERR='Client introuvable.';return}CLIENT=c.data;
      const acc=await vrai.from('cc_acces').select('user_id,courriel,joint_le').eq('client_id',CID).not('user_id','is',null).order('joint_le',{ascending:true});
      const a0=(acc.data||[])[0];
      FAUX={id:a0?.user_id||'00000000-0000-0000-0000-000000000000',email:a0?.courriel||CLIENT.courriel||'',user_metadata:{nom:CLIENT.contact||''},apercu:true};
      try{const k=await vrai.rpc('cc_acces_comptes',{p_client:CID});const x=(k.data||[]).find(y=>y.user_id===FAUX.id);if(x?.email)FAUX.email=x.email}catch(_){} /* adresse réelle du compte relié */
    })());
    const filtre=(t,b)=>!FAUX?b:PAR_CLIENT.includes(t)?b.eq('client_id',CID):PAR_COMPTE.includes(t)?b.eq('user_id',FAUX.id):t==='cc_clients'?b.eq('id',CID):b;
    const depuis=t=>{const q=vrai.from(t);return{select:(...x)=>filtre(t,q.select(...x)),insert:bloque,update:bloque,upsert:bloque,delete:bloque}};
    const rpc=(f,args={})=>{
      if(f==='pc_mes_entreprises')return Promise.resolve({data:FAUX?[CID]:[],error:null});
      if(f==='pc_lier_par_courriel')return Promise.resolve({data:0,error:null});
      if(f==='pc_catalogue_en_ligne')return vrai.rpc(f,args);
      if(f==='pc_mon_dpa')return vrai.from('cc_dpa_accords').select('statut,montant,jour,debut,signe_le,institution,compte').eq('client_id',args.p_client).order('created_at',{ascending:false})
        .then(r=>({data:(r.data||[]).slice(0,1).map(x=>({...x,compte_fin:String(x.compte||'').slice(-3),compte:undefined})),error:r.error}));
      if(f==='pc_mon_accord')return vrai.from('cc_dpa_accords').select('titulaire,institution,transit,compte,signe_le').eq('contrat_id',args.p_contrat).order('created_at',{ascending:false})
        .then(r=>({data:(r.data||[]).slice(0,1).map(x=>({...x,compte_fin:String(x.compte||'').slice(-3),compte:undefined})),error:r.error}));
      return bloque()};
    const stock={from:b=>{const s=vrai.storage.from(b);return{createSignedUrl:(...x)=>s.createSignedUrl(...x),download:(...x)=>s.download(...x),list:(...x)=>s.list(...x),getPublicUrl:(...x)=>s.getPublicUrl(...x),upload:()=>bloque(),remove:()=>bloque(),update:()=>bloque(),move:()=>bloque()}}};
    return{
      from:depuis,rpc,storage:stock,functions:{invoke:()=>bloque()},
      auth:{
        getSession:async()=>{await init();if(ERR){erreur();return{data:{session:null}}}bandeau();return{data:{session:{user:FAUX}}}},
        getUser:async()=>{await init();return{data:{user:FAUX}}},
        onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
        signOut:async()=>{fermer();return{error:null}},
        signInWithPassword:async()=>RO,signUp:async()=>RO,updateUser:async()=>RO,resetPasswordForEmail:async()=>RO}
    }};

  function fermer(){window.close();setTimeout(()=>{location.href='centre.html'},150)}
  function erreur(){const go=()=>{document.body.innerHTML=`<div style="max-width:560px;margin:80px auto;padding:24px;font:16px system-ui,sans-serif;border:1px solid #ddd;border-radius:12px"><h2 style="margin-top:0">Aperçu du portail</h2><p>${ERR}</p><p><a href="centre.html">Retour à la Gestion</a></p></div>`};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go()}
  function bandeau(){const go=()=>{if(document.getElementById('apercuBand'))return;const b=document.createElement('div');b.id='apercuBand';
    b.style.cssText='position:sticky;top:0;z-index:9998;background:#fff4d6;border-bottom:2px solid #c99d45;padding:10px 16px;font:15px system-ui,sans-serif;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap';
    const n=String(CLIENT?.nom||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    b.innerHTML=`<span>👁 <b>Aperçu du portail de ${n}</b> — vous voyez ce que le client voit. Lecture seule : rien n’est enregistré, envoyé ni marqué comme vu.${FAUX?.id?.startsWith('00000000')?' <i>Aucun compte client n’est encore relié : l’espace personnel est vide.</i>':''}</span><button type="button" id="apercuX" style="padding:6px 12px;border-radius:8px;border:1px solid #9a7224;background:#fff;cursor:pointer;font-weight:600">Fermer l’aperçu</button>`;
    document.body.prepend(b);document.getElementById('apercuX').onclick=fermer;
    const out=document.getElementById('out');if(out)out.textContent='Fermer l’aperçu'};
    document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go()}
})();
