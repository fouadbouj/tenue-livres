/* Mot de passe : un œil à droite de chaque champ pour afficher ou cacher ce qu'on tape (tous les champs, même ajoutés plus tard) */
(function(){
  const st=document.createElement('style');
  st.textContent='.oeil-w{position:relative;display:block}.oeil-w>input{padding-right:42px!important;width:100%;box-sizing:border-box}.oeil-b{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;cursor:pointer;padding:4px 6px;min-height:0;line-height:0;color:#5b6475;border-radius:6px}.oeil-b:hover{color:#0b1626;background:#eef1f5}.oeil-b svg{width:20px;height:20px}';
  document.head.appendChild(st);
  const vu='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const cache='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-7 0-11-7-11-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/></svg>';
  function equiper(el){if(el.dataset.oeil)return;el.dataset.oeil='1';
    const w=document.createElement('span');w.className='oeil-w';el.parentNode.insertBefore(w,el);w.appendChild(el);
    const b=document.createElement('button');b.type='button';b.className='oeil-b';b.innerHTML=vu;b.title='Afficher le mot de passe';b.setAttribute('aria-label','Afficher le mot de passe');
    b.onclick=()=>{const v=el.type==='password';el.type=v?'text':'password';b.innerHTML=v?cache:vu;const t=v?'Cacher le mot de passe':'Afficher le mot de passe';b.title=t;b.setAttribute('aria-label',t);el.focus()};
    w.appendChild(b)}
  const scan=r=>{(r.querySelectorAll?r.querySelectorAll('input[type=password]'):[]).forEach(equiper);if(r.matches&&r.matches('input[type=password]'))equiper(r)};
  const go=()=>{scan(document);new MutationObserver(M=>M.forEach(m=>m.addedNodes.forEach(n=>n.nodeType===1&&scan(n)))).observe(document.body,{childList:true,subtree:true})};
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go();
})();
