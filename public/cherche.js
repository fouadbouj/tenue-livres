/* Clients : on trouve aussi par courriel (« baomagic »), personne-ressource ou NEQ.
   Listes longues (clients, services…) : le menu déroulant devient un champ où l'on tape, avec la liste des choix juste en dessous.
   On tape n'importe quelle partie du nom (« finn » trouve « Finnect inc. »), sans tenir compte des accents ni des majuscules;
   rien n'est choisi tant qu'on n'a pas cliqué (ou pris avec les flèches et Entrée) un choix de la liste.
   Le vrai <select> reste dans la page (caché) : le reste du code lit sa valeur et reçoit son événement « change » comme avant. */
(function(){
  const norm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  const OUVERTS=new Set();addEventListener('scroll',()=>OUVERTS.forEach(f=>f()),true);addEventListener('resize',()=>OUVERTS.forEach(f=>f()));
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  if(!document.getElementById('cherche-css')){const st=document.createElement('style');st.id='cherche-css';st.textContent=`
    .cb-boite{position:relative;width:100%}
    .cb-champ{display:block;width:100%;box-sizing:border-box;padding-right:34px!important;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%2341506a' stroke-width='1.8'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center}
    .cb-liste{position:fixed;z-index:2147483000;max-height:300px;box-sizing:border-box;overflow:auto;background:#fff;border:1px solid #cfd6e0;border-radius:10px;box-shadow:0 10px 30px rgba(11,22,38,.16);padding:4px;margin:0;list-style:none}
    .cb-liste li{padding:9px 10px;border-radius:7px;cursor:pointer;font-size:15px;line-height:1.3;color:#0b1626}
    .cb-liste li.actif{background:#e8eef7}
    .cb-liste li.choisi{font-weight:700}
    .cb-liste li.off{color:#8a94a6;cursor:default;font-size:13px}
    .cb-liste li mark{background:#fde9b8;color:inherit;border-radius:2px}`;document.head.appendChild(st)}
  function ajouter(sel){
    if(sel.dataset.cherche||sel.multiple||sel.closest('[data-sans-cherche]'))return;
    let clients=false;try{const ids=new Set((window.ccClients?window.ccClients():[]).map(c=>c.id));clients=[...sel.options].some(o=>o.value&&ids.has(o.value))}catch(_){}
    if(sel.options.length<=(clients?4:12))return;
    sel.dataset.cherche='1';
    const boite=document.createElement('div');boite.className='cb-boite';
    const champ=document.createElement('input');champ.type='text';champ.autocomplete='off';champ.spellcheck=false;
    champ.className=(sel.className?sel.className+' ':'')+'cb-champ';champ.setAttribute('role','combobox');champ.setAttribute('aria-expanded','false');
    champ.setAttribute('aria-label',sel.getAttribute('aria-label')||sel.closest('label')?.querySelector('b')?.textContent||'Rechercher dans la liste');
    if(sel.style.cssText)champ.style.cssText=sel.style.cssText;
    const liste=document.createElement('ul');liste.className='cb-liste';liste.setAttribute('role','listbox');liste.hidden=true;
    sel.parentNode.insertBefore(boite,sel);boite.appendChild(champ);boite.appendChild(liste);boite.appendChild(sel);sel.style.display='none';
    const extra=v=>{if(!clients||!v)return'';try{const c=(window.ccClients?window.ccClients():[]).find(x=>x.id===v);return c?' '+[c.courriel,c.contact,c.neq,c.no_entreprise].filter(Boolean).join(' '):''}catch(_){return''}};
    const opts=()=>[...sel.options].map(o=>({v:o.value,t:o.textContent.trim(),d:o.disabled,k:norm(o.textContent+extra(o.value))}));   // clients : on cherche aussi par courriel, personne-ressource et NEQ
    const texteChoisi=()=>{const o=sel.options[sel.selectedIndex];return o&&o.value!==''?o.textContent.trim():''};
    const placeholder=()=>{const o=[...sel.options].find(x=>x.value==='');return o?o.textContent.trim():'Tapez une partie du nom…'};
    const montrerChoix=()=>{champ.value=texteChoisi();champ.placeholder=/choisir|sélectionn|—/i.test(placeholder())?placeholder()+' (tapez pour chercher)':'Tapez une partie du nom…';champ.disabled=sel.disabled};
    let L=[],act=-1,ouvert=false,tape=false;
    const surligne=(t,mots)=>{let h=esc(t);mots.forEach(m=>{const i=norm(t).indexOf(m);if(i>=0){const a=t.slice(0,i),b=t.slice(i,i+m.length),c=t.slice(i+m.length);h=esc(a)+'<mark>'+esc(b)+'</mark>'+esc(c)}});return h};
    function dessiner(){const q=tape?norm(champ.value).trim():'',mots=q.split(/\s+/).filter(Boolean);
      L=opts().filter(o=>o.v!==''&&(!mots.length||mots.every(m=>o.k.includes(m))));
      const max=80,vus=L.slice(0,max);if(act>=vus.length)act=vus.length-1;
      liste.innerHTML=vus.map((o,i)=>`<li role="option" data-i="${i}" class="${o.d?'off':''}${i===act?' actif':''}${o.v===sel.value?' choisi':''}">${mots.length?surligne(o.t,[mots[0]]):esc(o.t)}</li>`).join('')
        +(!L.length?`<li class="off">Aucun résultat pour « ${esc(champ.value)} »</li>`:'')+(L.length>max?`<li class="off">${L.length-max} autres : précisez la recherche</li>`:'');
      liste.querySelector('.actif')?.scrollIntoView({block:'nearest'})}
    /* liste en position fixe, calée sur le champ : jamais coupée par un tableau qui défile ou une fenêtre; au-dessus du champ s'il manque de place en bas */
    function placer(){if(!ouvert)return;const r=champ.getBoundingClientRect(),bas=innerHeight-r.bottom-8,haut=r.top-8,h=Math.min(300,Math.max(bas,haut));
      liste.style.left=Math.max(4,r.left)+'px';liste.style.width=Math.max(r.width,240)+'px';liste.style.maxHeight=Math.max(120,h)+'px';
      if(bas<200&&haut>bas){liste.style.top='';liste.style.bottom=(innerHeight-r.top+4)+'px'}else{liste.style.bottom='';liste.style.top=(r.bottom+4)+'px'}
      if(r.bottom<0||r.top>innerHeight)fermer()}
    function ouvrir(){if(sel.disabled)return;ouvert=true;liste.hidden=false;champ.setAttribute('aria-expanded','true');dessiner();OUVERTS.add(placer);placer()}
    function fermer(){OUVERTS.delete(placer);ouvert=false;liste.hidden=true;champ.setAttribute('aria-expanded','false');tape=false;act=-1;montrerChoix()}
    function choisir(o){if(!o||o.d)return;const avant=sel.value;sel.value=o.v;fermer();if(sel.value!==avant)sel.dispatchEvent(new Event('change',{bubbles:true}))}
    champ.addEventListener('focus',()=>{champ.select();ouvrir()});
    champ.addEventListener('click',()=>{if(!ouvert)ouvrir()});
    champ.addEventListener('input',()=>{tape=true;act=champ.value.trim()?0:-1;if(!ouvert)ouvrir();else dessiner()});
    champ.addEventListener('keydown',e=>{
      if(e.key==='ArrowDown'){e.preventDefault();if(!ouvert)ouvrir();act=Math.min(act+1,Math.min(L.length,80)-1);dessiner()}
      else if(e.key==='ArrowUp'){e.preventDefault();act=Math.max(act-1,0);dessiner()}
      else if(e.key==='Enter'){if(ouvert){e.preventDefault();if(act>=0)choisir(L[act])}}
      else if(e.key==='Escape'){if(ouvert){e.preventDefault();e.stopPropagation();fermer()}}
      else if(e.key==='Tab'){if(ouvert&&tape&&act>=0)choisir(L[act]);else fermer()}});
    liste.addEventListener('mousedown',e=>{e.preventDefault();const li=e.target.closest('li[data-i]');if(li)choisir(L[+li.dataset.i])});
    champ.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==champ)fermer()},120));
    /* le code peut changer la valeur ou la liste du menu caché : on suit */
    sel.addEventListener('change',()=>{if(!ouvert)montrerChoix()});
    new MutationObserver(()=>{if(ouvert)dessiner();else montrerChoix()}).observe(sel,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
    let der=sel.value;const tm=setInterval(()=>{if(!boite.isConnected){clearInterval(tm);return}if(sel.value!==der){der=sel.value;if(!ouvert)montrerChoix()}},400);
    montrerChoix();
  }
  const balayer=r=>(r.querySelectorAll?r.querySelectorAll('select'):[]).forEach(ajouter);
  new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;if(n.tagName==='SELECT')ajouter(n);else balayer(n)}))).observe(document.documentElement,{childList:true,subtree:true});
  document.addEventListener('DOMContentLoaded',()=>balayer(document));
})();
