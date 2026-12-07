/* Double authentification par courriel (Gestion, Comptabilité, intranet).
   window.deuxFacteurs(sb) : si le cabinet l'exige et que la session n'est pas encore vérifiée, affiche l'écran du code
   (envoyé automatiquement au courriel du membre) et se résout quand le bon code est entré. Sans objet sinon.
   La vraie protection est dans la base de données : tant que la session n'est pas vérifiée, aucune donnée n'est lisible. */
(function(){
  const FN=()=>(window.CONFIG&&window.CONFIG.FONCTION_2FA)||'tl-2fa';
  async function appel(sb,corps){const{data,error}=await sb.functions.invoke(FN(),{body:corps});
    if(error){let m=error.message;try{const j=await error.context?.json?.();if(j?.error)m=j.error}catch(_){}throw new Error(m)}if(data?.error)throw new Error(data.error);return data}
  window.deuxFacteursAppel=appel;
  /* Déconnexion automatique après 30 minutes sans activité (souris, clavier, défilement), dans tous les onglets du cabinet.
     Ordinateur fermé ou navigateur fermé plus de 30 minutes : au retour, le mot de passe est redemandé. */
  const INACTIF=30*60e3;let veille=false;
  async function veilleSession(sb){
    const{data:{session}}=await sb.auth.getSession();if(!session)return;
    const der=()=>Math.max(+localStorage.getItem('tl_activite')||0,Date.parse(session.user.last_sign_in_at||'')||0)||Date.now();
    const fin=async()=>{try{localStorage.removeItem('tl_activite');await sb.auth.signOut()}catch(_){}location.reload();return new Promise(()=>{})};
    if(Date.now()-der()>INACTIF)return fin();
    if(veille)return;veille=true;localStorage.setItem('tl_activite',String(Date.now()));let t0=0;
    const vu=()=>{const n=Date.now();if(n-t0>20e3){t0=n;localStorage.setItem('tl_activite',String(n))}};
    ['pointerdown','keydown','wheel','touchstart','mousemove','scroll'].forEach(e=>addEventListener(e,vu,{passive:true,capture:true}));
    const verif=()=>{if(Date.now()-der()>INACTIF)fin()};setInterval(verif,60e3);document.addEventListener('visibilitychange',()=>{if(!document.hidden)verif()});
  }
  window.veilleSession=veilleSession;
  window.deuxFacteurs=async function(sb){
    await veilleSession(sb);
    let etat;try{const r=await sb.rpc('tl_2fa_etat');if(r.error)return true;etat=r.data}catch(_){return true}   // fichier SQL pas encore exécuté : rien à faire
    if(!etat||!etat.membre||!etat.requis||etat.verifie)return true;
    return new Promise(fini=>{
      const o=document.createElement('div');o.id='deuxF';
      o.setAttribute('style','position:fixed;inset:0;z-index:99999;background:rgba(11,22,38,.72);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit');
      o.innerHTML=`<form role="dialog" aria-modal="true" aria-labelledby="dfT" style="box-sizing:border-box;font-family:inherit;background:#fff;color:#0b1626;border-radius:14px;max-width:420px;width:100%;padding:26px 24px;box-shadow:0 20px 60px rgba(0,0,0,.35)">
        <h2 id="dfT" style="margin:0 0 6px;font-size:22px">Vérification de connexion</h2>
        <p id="dfI" style="margin:0 0 16px;color:#41506a;font-size:15px;line-height:1.5">Envoi d’un code à votre courriel…</p>
        <label style="display:block;font-weight:600;font-size:14px;margin-bottom:6px" for="dfC">Code à 6 chiffres</label>
        <input id="dfC" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" style="box-sizing:border-box;width:100%;font-size:28px;letter-spacing:10px;text-align:center;padding:10px;border:1px solid #cfd6e0;border-radius:10px;min-height:56px">
        <p id="dfM" role="status" style="min-height:20px;margin:10px 0 0;font-size:14px;color:#b42318"></p>
        <button id="dfOk" type="submit" style="width:100%;margin-top:8px;background:#1f3d6e;color:#fff;border:0;border-radius:10px;padding:12px;font-size:16px;font-weight:600;cursor:pointer">Valider</button>
        <div style="display:flex;justify-content:space-between;margin-top:14px;font-size:14px">
          <button id="dfR" type="button" style="background:none;border:0;color:#1f3d6e;text-decoration:underline;cursor:pointer;padding:4px 0">Renvoyer un code</button>
          <button id="dfX" type="button" style="background:none;border:0;color:#5b6475;text-decoration:underline;cursor:pointer;padding:4px 0">Se déconnecter</button></div>
        <p style="margin:14px 0 0;font-size:12px;color:#5b6475">Vous ne recevez rien? Vérifiez vos courriels indésirables, puis cliquez « Renvoyer un code ».</p></form>`;
      document.body.appendChild(o);
      const $=id=>o.querySelector('#'+id),M=(t,ok)=>{$('dfM').textContent=t;$('dfM').style.color=ok?'#1e7a44':'#b42318'};
      const envoyer=async()=>{$('dfR').disabled=true;M('');try{const r=await appel(sb,{action:'envoyer'});$('dfI').innerHTML=`Un code vient d’être envoyé à <strong>${(r.courriel||'votre courriel').replace(/</g,'&lt;')}</strong>. Il est valide 10 minutes.`;$('dfC').focus()}
        catch(e){M(e.message)}finally{setTimeout(()=>{$('dfR').disabled=false},15000)}};
      $('dfC').addEventListener('input',()=>{$('dfC').value=$('dfC').value.replace(/\D/g,'').slice(0,6);if($('dfC').value.length===6)o.querySelector('form').requestSubmit()});
      o.querySelector('form').onsubmit=async e=>{e.preventDefault();const c=$('dfC').value;if(c.length!==6){M('Entrez les 6 chiffres du code.');return}
        $('dfOk').disabled=true;M('Vérification…',1);
        try{await appel(sb,{action:'verifier',code:c});M('✓ Connexion vérifiée',1);o.remove();fini(true)}catch(err){M(err.message);$('dfC').select()}finally{$('dfOk').disabled=false}};
      $('dfR').onclick=envoyer;
      $('dfX').onclick=()=>sb.auth.signOut().then(()=>location.reload());
      envoyer()})};
})();
