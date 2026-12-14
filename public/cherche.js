/* Listes longues (clients, services…) : un champ de recherche au-dessus de chaque menu de plus de 12 choix.
   On tape n'importe quelle partie du nom (« finn » trouve « Finnect inc. »), sans tenir compte des accents ni des majuscules;
   le menu ne garde que les choix qui correspondent et le premier est choisi. */
(function(){
  const norm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  function ajouter(sel){
    if(sel.dataset.cherche||sel.multiple||sel.closest('[data-sans-cherche]'))return;
    let clients=false;try{const ids=new Set((window.ccClients?window.ccClients():[]).map(c=>c.id));clients=[...sel.options].some(o=>o.value&&ids.has(o.value))}catch(_){}
    if(sel.options.length<=(clients?4:12))return;
    sel.dataset.cherche='1';
    const tous=[...sel.options].map(o=>({v:o.value,t:o.textContent,d:o.disabled}));
    const vide=tous.find(o=>o.v==='');
    const champ=document.createElement('input');champ.type='search';champ.placeholder='Rechercher (tapez une partie du nom)…';champ.autocomplete='off';
    champ.className='cherche-liste';champ.style.cssText='display:block;width:100%;box-sizing:border-box;margin:0 0 4px;';
    champ.setAttribute('aria-label','Rechercher dans la liste');
    sel.parentNode.insertBefore(champ,sel);
    champ.addEventListener('input',()=>{
      const q=norm(champ.value).trim(),mots=q.split(/\s+/).filter(Boolean),avant=sel.value;
      const L=tous.filter(o=>o.v===''||!mots.length||mots.every(m=>norm(o.t).includes(m)));
      sel.innerHTML='';
      L.forEach(o=>{const e=document.createElement('option');e.value=o.v;e.textContent=o.t;e.disabled=o.d;sel.appendChild(e)});
      const trouves=L.filter(o=>o.v!=='');
      if(!trouves.length){const e=document.createElement('option');e.value='';e.textContent='Aucun résultat pour « '+champ.value+' »';e.disabled=true;sel.appendChild(e);if(!vide)sel.selectedIndex=-1}
      const garde=trouves.find(o=>o.v===avant);
      sel.value=mots.length?(garde?avant:(trouves[0]?.v??'')):avant;
      if(sel.value!==avant)sel.dispatchEvent(new Event('change',{bubbles:true}));
    });
    champ.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();sel.focus()}});
  }
  const balayer=r=>(r.querySelectorAll?r.querySelectorAll('select'):[]).forEach(ajouter);
  new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;if(n.tagName==='SELECT')ajouter(n);else balayer(n)}))).observe(document.documentElement,{childList:true,subtree:true});
  document.addEventListener('DOMContentLoaded',()=>balayer(document));
})();
