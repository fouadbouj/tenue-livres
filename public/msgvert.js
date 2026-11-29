/* messages de confirmation en vert, partout : quand un message (.msg) annonce que l'action a réussi */
(function(){const OK=/^\s*✓|\b(enregistr[ée]+s?|ajouté|ajoutée|ajoutés|modifié|modifiée|mis à jour|mise à jour|importé|importés|créé|créée|créés|supprimé|supprimée|rétablis?|envoyé|envoyée|copié|sauvegardé|validé|concilié|terminé)\b/i,
  NON=/impossible|erreur|échec|requis|introuvable|inscrivez|choisissez|annulé|aucun|manque|refus|attention|vérifiez d/i;
  const st=document.createElement('style');st.textContent='.msg.vert{color:#13794a!important;font-weight:600}';document.head.appendChild(st);
  const maj=el=>{const t=el.textContent||'';el.classList.toggle('vert',!!t.trim()&&OK.test(t)&&!NON.test(t))};
  new MutationObserver(M=>{for(const m of M){const n=m.target.nodeType===1?m.target:m.target.parentElement;const el=n&&n.closest&&n.closest('.msg');if(el)maj(el)}})
    .observe(document.documentElement,{subtree:true,childList:true,characterData:true})})();
