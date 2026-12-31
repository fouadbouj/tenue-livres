/* Faux Supabase pour les tests de fumée : base en mémoire, aucune requête réseau. */
(function(){
  const today=new Date().toLocaleDateString('fr-CA');
  const uid='00000000-0000-0000-0000-000000000001';
  const C=(i,o)=>Object.assign({id:'c'+i,nom:'Client test '+i,courriel:'client'+i+'@exemple.test',statut:'actif',type:'entreprise',langue:i%2?'fr':'en',fin_exercice:'12-31',checklist:{},created_at:'2026-01-0'+(i%9+1)+'T12:00:00Z'},o||{});
  const DB=window.__DB={
    tl_membres:[{user_id:uid,role:'admin',email:'fouad@boujradcpa.com'}],
    cc_clients:[C(1),C(2,{statut:'prospect'}),C(3,{statut:'inactif',courriel:null}),C(4,{type:'particulier',langue:'en'})],
    cc_parametres:[],cc_notes:[{id:'n1',client_id:'c1',type:'note',texte:'Note de test',auteur:'Fouad',created_at:'2026-12-01T12:00:00Z'}],
    cc_factures:[{id:'f1',client_id:'c1',numero:'2026-001',lignes:[{description:'Tenue de livres',montant:300}],sous_total:300,tps:15,tvq:29.93,total:344.93,statut:'à payer',date:today,echeance:today,mode:'autre'}],
    documents:[],cc_taches:[{id:'t1',client_id:'c1',titre:'Appeler le client',echeance:today,priorite:'normale',statut:'ouverte'}],
    cc_publications:[{id:'p1',client_id:'c1',titre:'TPS/TVQ T4 2026',type:'Déclaration TPS/TVQ',organisme:'Revenu Québec',montant:1234.56,echeance:today,code_paiement:'ABCDEFGHIJ1234567890',instructions:'Comment payer…',fichiers:[{path:'c/c1/pub/1-decl.pdf',nom:'decl.pdf'}],statut:'à payer',created_at:'2026-12-01T12:00:00Z'},{id:'p2',client_id:'c1',titre:'Procuration MR-69',type:'Procuration Revenu Québec (MR-69)',organisme:'Aucun paiement',signature_requise:true,fichiers:[{path:'c/c1/pub/2-mr69.pdf',nom:'mr69.pdf'}],created_at:'2026-12-02T12:00:00Z'}],cc_acces:[],cc_services:[],cc_contrats:[{id:'k1',client_id:'c1',statut:'envoyé',donnees:{services:['tenue'],montant:300},created_at:'2026-12-01T12:00:00Z'}],
    cc_lots_dpa:[],cc_echeances:[],cc_dpa_accords:[{id:'a1',client_id:'c1',statut:'actif',montant:300,jour:1,debut:'2027-01-01',institution:'815',transit:'12345',compte:'1234567',categorie:'entreprise'}],
    cc_demandes:[],cc_correspondances:[],tl_invitations:[],pc_soumissions:[],cc_rendezvous:[],cc_messages:[{id:'m1',client_id:'c1',auteur:'client',texte:'Relevés RBC\nFactures',fichiers:[{path:'c/c1/divers/1-a.pdf',nom:'a.pdf'},{path:'c/c1/divers/2-b.pdf',nom:'b.pdf'}],created_at:new Date().toISOString()}],cc_commandes:[],tl_docs:[],pc_messages:[],cc_secrets:[],cc_courriels_ia:[]
  };
  let seq=100;
  function Q(table){
    const st={table,op:'select',filters:[],single:null,payload:null};
    const rows=()=>{DB[table]=DB[table]||[];return DB[table]};
    const match=r=>st.filters.every(f=>f(r));
    const run=()=>{let data,error=null;const all=rows();
      if(st.op==='upsert'&&!Array.isArray(st.payload)&&(st.payload.cle||st.payload.id)&&all.find(r=>st.payload.cle?r.cle===st.payload.cle:r.id===st.payload.id)){const r=all.find(r=>st.payload.cle?r.cle===st.payload.cle:r.id===st.payload.id);Object.assign(r,st.payload);data=[r]}
      else if(st.op==='insert'||st.op==='upsert'){const arr=(Array.isArray(st.payload)?st.payload:[st.payload]).map(x=>Object.assign({id:'x'+(seq++),created_at:new Date().toISOString(),numero:'2026-'+seq},x));all.push(...arr);data=arr}
      else if(st.op==='update'){data=all.filter(match);data.forEach(r=>Object.assign(r,st.payload))}
      else if(st.op==='delete'){data=all.filter(match);DB[table]=all.filter(r=>!match(r))}
      else data=all.filter(match);
      data=JSON.parse(JSON.stringify(data));
      if(st.single==='one'){if(!data.length)error={message:'no rows',code:'PGRST116'};data=data[0]||null}
      else if(st.single==='maybe')data=data[0]||null;
      return {data,error,count:Array.isArray(data)?data.length:data?1:0}};
    const p=new Proxy(function(){},{get(_,k){
      if(k==='then')return(res,rej)=>Promise.resolve(run()).then(res,rej);
      if(k==='catch')return f=>Promise.resolve(run()).catch(f);
      if(k==='finally')return f=>Promise.resolve(run()).finally(f);
      if(['insert','update','upsert','delete'].includes(k))return v=>{st.op=k;st.payload=v;return p};
      if(k==='eq')return(c,v)=>{st.filters.push(r=>r[c]==v);return p};
      if(k==='neq')return(c,v)=>{st.filters.push(r=>r[c]!=v);return p};
      if(k==='in')return(c,v)=>{st.filters.push(r=>(v||[]).includes(r[c]));return p};
      if(k==='is')return(c,v)=>{st.filters.push(r=>(r[c]??null)===v);return p};
      if(k==='single')return()=>{st.single='one';return p};
      if(k==='maybeSingle')return()=>{st.single='maybe';return p};
      return()=>p}});
    return p}
  const bucket=()=>({list:async()=>({data:[],error:null}),upload:async()=>({data:{path:'x'},error:null}),download:async()=>({data:new Blob(['x']),error:null}),
    remove:async()=>({data:[],error:null}),createSignedUrl:async()=>({data:{signedUrl:'about:blank'},error:null}),createSignedUrls:async()=>({data:[],error:null}),getPublicUrl:()=>({data:{publicUrl:'about:blank'}})});
  const session={access_token:'t',user:{id:uid,email:'fouad@boujradcpa.com',last_sign_in_at:new Date().toISOString()}};
  window.__APPELS=[];
  const client={from:Q,
    rpc:async(n,a)=>{window.__APPELS.push(['rpc',n]);if(n==='pc_mes_entreprises')return{data:['c1'],error:null};if(n==='pc_mes_fiches')return{data:JSON.parse(JSON.stringify(DB.cc_clients.filter(c=>c.id==='c1'))),error:null};const listes=['cc_acces_comptes','pc_catalogue_en_ligne','pc_mes_entreprises','pc_mes_fiches','cc_dpa_comptes'];return{data:listes.includes(n)?[]:n==='pc_mon_accord'||n==='pc_mon_dpa'?null:true,error:null}},
    functions:{invoke:async(n,o)=>{window.__APPELS.push(['fn',n,o&&o.body&&o.body.action]);return{data:{ok:true},error:null}}},
    storage:{from:bucket},
    channel:()=>{const c={on:()=>c,subscribe:()=>c,unsubscribe:()=>{}};return c},removeChannel:()=>{},
    auth:{getSession:async()=>({data:{session},error:null}),getUser:async()=>({data:{user:session.user},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
      signOut:async()=>({}),signInWithPassword:async()=>({data:{session},error:null}),
      mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal2',nextLevel:'aal2'}})}}};
  window.supabase={createClient:()=>client};
})();
