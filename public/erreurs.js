/* Alerte d'erreur du portail client : quand une erreur JavaScript survient chez un client, le cabinet reçoit un courriel
   (fonction cc-avis, action « erreur_portail »). Limité ici à 3 alertes par page et à 1 fois l'heure pour la même erreur
   (le serveur limite aussi). Les erreurs sans détail (extensions du navigateur, autres sites) et les coupures réseau sont ignorées. */
(()=>{
  const cfg=window.CONFIG||{};if(!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY)return;
  let n=0;const vues=new Set();
  const ignorer=m=>!m||/^Script error\.?$/i.test(m)||/ResizeObserver loop|Failed to fetch|Load failed|NetworkError|network error|AbortError|The user aborted|chrome-extension|moz-extension|safari-extension/i.test(m);
  const jeton=()=>{try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){const v=JSON.parse(localStorage.getItem(k)||'{}');return v.access_token||v.currentSession?.access_token||''}}}catch(_){}return''};
  function signaler(o){try{
    const msg=String(o.message||'').slice(0,500);if(ignorer(msg)||(o.source&&ignorer(o.source)))return;
    if(o.source&&!String(o.source).startsWith(location.origin)&&!/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/.test(o.source))return;
    const cle=msg+'|'+(o.source||'')+'|'+(o.ligne||'');if(vues.has(cle)||n>=3)return;vues.add(cle);
    try{const t=+localStorage.getItem('errAlerte:'+cle)||0;if(Date.now()-t<3600e3)return;localStorage.setItem('errAlerte:'+cle,String(Date.now()))}catch(_){}
    n++;const tk=jeton();
    fetch(cfg.SUPABASE_URL+'/functions/v1/'+(cfg.FONCTION_AVIS||'cc-avis'),{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',apikey:cfg.SUPABASE_ANON_KEY,Authorization:'Bearer '+(tk||cfg.SUPABASE_ANON_KEY)},
      body:JSON.stringify({action:'erreur_portail',message:msg,source:o.source||'',ligne:o.ligne||'',col:o.col||'',pile:String(o.pile||'').slice(0,3000),page:location.pathname+location.search.replace(/([?&](invite|service|r|code)=)[^&]+/g,'$1…'),navigateur:navigator.userAgent})}).catch(()=>{});
  }catch(_){}}
  window.addEventListener('error',e=>{if(e.target&&e.target!==window&&!e.message)return;signaler({message:e.message,source:e.filename,ligne:e.lineno,col:e.colno,pile:e.error?.stack})});
  window.addEventListener('unhandledrejection',e=>{const r=e.reason;signaler({message:r?.message||String(r||''),pile:r?.stack,source:''})});
})();
