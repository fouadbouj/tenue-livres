/* Recherche : un ✕ à droite de chaque champ de recherche pour tout effacer d'un clic (tous les champs, même ajoutés plus tard) */
(function(){
  const st=document.createElement('style');
  st.textContent='input.eff-i{padding-right:46px!important}input.eff-i::-webkit-search-cancel-button{display:none}.eff-b{position:relative;z-index:1;margin-left:-42px!important;margin-right:14px!important;width:28px;height:28px;min-height:0;padding:0;border:0;border-radius:50%;background:transparent;color:#5b6475;cursor:pointer;font-size:16px;line-height:28px;align-self:center;flex:0 0 auto;visibility:hidden}.eff-b:hover{background:#eef1f5;color:#0b1626}.eff-b.on{visibility:visible}';
  document.head.appendChild(st);
  const estRech=i=>i.type==='search'||/^(rechercher|chercher)/i.test(i.placeholder||'');
  const maj=i=>{const b=i.nextElementSibling;if(b&&b.classList.contains('eff-b'))b.classList.toggle('on',!!i.value)};
  function equiper(i){if(i.dataset.eff||!estRech(i))return;i.dataset.eff='1';i.classList.add('eff-i');
    const b=document.createElement('button');b.type='button';b.className='eff-b';b.setAttribute('aria-label','Effacer la recherche');b.title='Effacer';b.textContent='✕';
    b.addEventListener('mousedown',e=>e.preventDefault());
    b.addEventListener('click',()=>{i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('search',{bubbles:true}));const n=i.id?document.getElementById(i.id):i;(n||i).focus();maj(n||i)});
    i.after(b);maj(i)}
  const tout=r=>(r.querySelectorAll?r:document).querySelectorAll('input').forEach(equiper);
  document.addEventListener('input',e=>{if(e.target.dataset?.eff)maj(e.target)},true);
  const go=()=>{tout(document);new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;if(n.tagName==='INPUT')equiper(n);else tout(n)}))).observe(document.body,{childList:true,subtree:true})};
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go();
})();
