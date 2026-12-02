/* Saisie d'adresse avec suggestions, partout dans le logiciel.
   Dès qu'on tape dans un champ « Adresse », une liste d'adresses réelles s'affiche
   (Adresses Québec, gouvernement du Québec; ailleurs au Canada : OpenStreetMap / Photon).
   En choisissant, la rue va dans le champ Adresse, et la ville, la province et le code postal
   vont dans leurs champs s'ils existent à côté (ou dans un champ combiné « Ville, province, code postal »). */
(function(){
  const nrm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
  const titre=el=>{const l=el.closest('label');if(!l)return el.getAttribute('aria-label')||'';const b=l.querySelector('b,strong');if(b)return b.textContent;
    return[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ')};
  const estAdr=el=>el.tagName==='INPUT'&&(!el.type||el.type==='text'||el.type==='search')&&!el.dataset.adrNon&&(()=>{const t=nrm(titre(el));return /^adresse\b/.test(t)&&!/courriel|e-?mail|web|ip\b/.test(t)})();
  const PROV={QC:'Québec',ON:'Ontario',NB:'Nouveau-Brunswick',NS:'Nouvelle-Écosse',PE:'Île-du-Prince-Édouard',NL:'Terre-Neuve-et-Labrador',MB:'Manitoba',SK:'Saskatchewan',AB:'Alberta',BC:'Colombie-Britannique',YT:'Yukon',NT:'Territoires du Nord-Ouest',NU:'Nunavut'};
  const PRV={'quebec':'QC','ontario':'ON','new brunswick':'NB','nouveau-brunswick':'NB','nova scotia':'NS','nouvelle-ecosse':'NS','prince edward island':'PE','newfoundland and labrador':'NL','manitoba':'MB','saskatchewan':'SK','alberta':'AB','british columbia':'BC','colombie-britannique':'BC','yukon':'YT','northwest territories':'NT','nunavut':'NU'};
  const cpF=c=>{c=String(c||'').replace(/\s/g,'').toUpperCase();return /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(c)?c.slice(0,3)+' '+c.slice(3):c};
  async function chercher(q){const R=[];
    try{const r=await fetch('https://geoegl.msp.gouv.qc.ca/apis/icherche/geocode?type=adresses&limit=6&geometry=false&q='+encodeURIComponent(q));const j=await r.json();
      (j.features||[]).forEach(f=>{const n=f.properties?.nom||'';const m=n.match(/^(.*?),\s*(.*?)\s+([A-Z]\d[A-Z]\s?\d[A-Z]\d)$/);
        if(m)R.push({rue:m[1].replace(/\s*\([^)]*\)/,'').trim(),ville:m[2].trim(),prov:'QC',cp:cpF(m[3]),txt:n})})}catch(e){}
    if(R.length<2){try{const r=await fetch('https://photon.komoot.io/api/?limit=6&lang=fr&bbox=-141,41.6,-52.6,83.2&q='+encodeURIComponent(q));const j=await r.json();
      (j.features||[]).forEach(f=>{const p=f.properties||{};if(p.countrycode&&p.countrycode!=='CA')return;if(!p.street&&!p.name)return;const rue=[p.housenumber,p.street||p.name].filter(Boolean).join(' ');
        const ville=p.city||p.town||p.village||p.county||'',prov=PRV[nrm(p.state)]||'',cp=cpF(p.postcode);const txt=`${rue}, ${ville}${prov?' ('+(PROV[prov]||prov)+')':''}${cp?' '+cp:''}`;
        if(!R.some(x=>nrm(x.txt)===nrm(txt)))R.push({rue,ville,prov,cp,txt})})}catch(e){}}
    return R.slice(0,6)}
  const st=document.createElement('style');st.textContent='.adr-l{position:absolute;z-index:9999;background:#fff;border:1px solid #cfd6df;border-radius:8px;box-shadow:0 8px 24px rgba(15,30,50,.15);max-height:260px;overflow:auto;font-size:14px}.adr-l div{padding:8px 12px;cursor:pointer;line-height:1.35}.adr-l div:hover,.adr-l div.on{background:#eef3f8}';document.head.appendChild(st);
  let L=null,cible=null,R=[],sel=-1,T=null,tok=0;
  const fermer=()=>{if(L){L.remove();L=null}R=[];sel=-1};
  const poser=(el,v)=>{if(!el||v==null)return;el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};
  /* bureau, appartement, suite : gardés depuis ce qui a été tapé (« 220-672 boul… », « … bureau 220 », « app. 4 ») */
  const unite=q=>{const m=q.match(/\b(bureau|bur\.?|app(?:artement)?\.?|apt\.?|suite|local|unité|unite)\s*#?\s*([\w-]+)/i);if(m){const t=nrm(m[1]).replace('.','');const lib=/^bur/.test(t)?'bureau':/^app|^apt/.test(t)?'app.':/^loc/.test(t)?'local':/^suite/.test(t)?'suite':'unité';return`${lib} ${m[2]}`}
    const d=q.match(/^\s*(\w{1,6})\s*-\s*\d+/);return d?`bureau ${d[1]}`:''};
  function choisir(a){const el=cible;const u=unite(el.value||'');if(u&&!nrm(a.rue).includes(nrm(u)))a={...a,rue:`${a.rue}, ${u}`};fermer();const zone=el.closest('form,dialog,.grid,.mgrid,.cols,fieldset,.panel,details')||document.body;
    const champs=[...zone.querySelectorAll('input,select')].filter(x=>x!==el),de=re=>champs.find(x=>re.test(nrm(titre(x))));
    const comb=de(/^ville.*(province|code)/),ville=comb?null:de(/^ville\b/),prov=de(/^province\b/),cp=de(/^code postal\b/);
    const ligne=`${a.ville}${a.prov?' ('+(PROV[a.prov]||a.prov)+')':''}${a.cp?' '+a.cp:''}`.trim();
    if(comb){poser(el,a.rue);poser(comb,ligne)}
    else if(ville||cp){poser(el,a.rue);poser(ville,a.ville);if(prov){if(prov.tagName==='SELECT'){const o=[...prov.options].find(o=>nrm(o.value)===nrm(a.prov)||nrm(o.textContent)===nrm(PROV[a.prov]||''));if(o)poser(prov,o.value)}else poser(prov,PROV[a.prov]||a.prov)}poser(cp,a.cp)}
    else poser(el,`${a.rue}, ${ligne}`);el.focus()}
  function montrer(el){if(L){L.remove();L=null}if(!R.length)return;L=document.createElement('div');L.className='adr-l';const b=el.getBoundingClientRect();
    L.style.left=(b.left+window.scrollX)+'px';L.style.top=(b.bottom+window.scrollY+2)+'px';L.style.width=Math.max(b.width,320)+'px';
    L.innerHTML=R.map((a,i)=>`<div data-i="${i}">${a.txt.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])}</div>`).join('');
    L.addEventListener('mousedown',e=>{const d=e.target.closest('[data-i]');if(d){e.preventDefault();choisir(R[+d.dataset.i])}});
    (el.closest('dialog')||document.body).appendChild(L);if(el.closest('dialog')){L.style.position='fixed';L.style.left=b.left+'px';L.style.top=(b.bottom+2)+'px'}}
  document.addEventListener('input',e=>{const el=e.target;if(!estAdr(el)||e.isTrusted===false)return;cible=el;el.setAttribute('autocomplete','off');clearTimeout(T);const q=el.value.trim();
    if(q.length<4||!/\d/.test(q)){fermer();return}const k=++tok;T=setTimeout(async()=>{const r=await chercher(q.replace(/\b(bureau|bur\.?|app(?:artement)?\.?|apt\.?|suite|local|unité|unite)\s*#?\s*[\w-]+/i,'').replace(/^\s*\w{1,6}\s*-\s*(?=\d)/,'').trim());if(k!==tok||document.activeElement!==el)return;R=r;sel=-1;montrer(el)},280)},true);
  document.addEventListener('keydown',e=>{if(!L||e.target!==cible)return;const d=[...L.children];
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:-1)+d.length)%d.length;d.forEach((x,i)=>x.classList.toggle('on',i===sel))}
    else if(e.key==='Enter'&&sel>=0){e.preventDefault();choisir(R[sel])}else if(e.key==='Escape')fermer()},true);
  document.addEventListener('focusout',e=>{if(e.target===cible)setTimeout(fermer,150)},true);
  window.addEventListener('scroll',()=>{if(L&&cible&&!cible.closest('dialog'))montrer(cible)},{passive:true});
})();

/* Champ « App./bureau » à côté de chaque champ Adresse (fiche client, portail, contrat, paie…).
   Rien à changer dans la base : l'adresse est enregistrée au format postal « 220-672, boulevard … »
   (app./bureau, trait d'union, numéro civique). En lecture, le champ Adresse renvoie l'adresse complète;
   à l'affichage, l'app./bureau est séparé dans sa propre case. Ignoré là où un champ « App. » existe déjà. */
(function(){
  const nrm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
  const D=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  const titre=el=>{const l=el.closest('label');if(!l)return'';const b=l.querySelector('b,strong');return b?b.textContent:[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ')};
  const estAdr=el=>el.tagName==='INPUT'&&(!el.type||el.type==='text')&&!el.dataset.adrNon&&!el.dataset.appOk&&el.closest('label')&&/^adresse\b/.test(nrm(titre(el)))&&!/courriel|e-?mail|web|ip\b|complete/.test(nrm(titre(el)));
  const dejaApp=el=>{const z=el.closest('form,.grid,fieldset,.card,dialog')||el.parentElement;return[...z.querySelectorAll('label')].some(l=>l!==el.closest('label')&&/^(app\b|app\.|appartement|bureau|unite|no d.app)/.test(nrm(l.textContent)))};
  /* « 220-672 boul… », « 672 boul…, bureau 220 », « 672 boul… app. 3 » → [app, rue] */
  const separer=v=>{v=String(v??'');let m=v.match(/^\s*([A-Za-z]?\d{1,5}[A-Za-z]?)\s*-\s*(\d+[A-Za-z]?\b.*)$/);if(m)return[m[1],m[2].trim()];
    m=v.match(/^(.*?\d.*?)[,\s]+(?:app(?:artement)?\.?|apt\.?|bureau|bur\.|suite|local|unit[ée])\s*#?\s*([A-Za-z0-9]{1,6})\s*$/i);if(m)return[m[2],m[1].replace(/,\s*$/,'').trim()];return['',v]};
  function equiper(el){if(el.dataset.appOk||dejaApp(el))return;el.dataset.appOk='1';
    const a=document.createElement('input');a.type='text';a.placeholder='App./bureau';a.setAttribute('aria-label','App./bureau');a.dataset.adrNon='1';a.className='adr-app';a.autocomplete='off';
    a.style.cssText='width:104px;flex:0 0 104px;min-width:0';const w=document.createElement('span');w.style.cssText='display:flex;gap:6px;align-items:stretch;width:100%';
    el.parentNode.insertBefore(w,el);w.appendChild(el);w.appendChild(a);el.style.flex='1 1 auto';el.style.minWidth='0';
    const tb=el.closest('label')?.querySelector('b,strong');if(tb&&!tb.querySelector('.adr-h')){const h=document.createElement('span');h.className='adr-h';h.textContent=' · app./bureau à droite';h.style.cssText='font-weight:400;color:#6b7a90;font-size:.9em';tb.appendChild(h)}
    /* dans une grille, l'adresse prend deux colonnes pour garder la rue lisible */
    const lb=el.closest('label'),g=lb&&lb.parentElement;if(g&&getComputedStyle(g).display==='grid'&&getComputedStyle(g).gridTemplateColumns.split(' ').length>=3)lb.style.gridColumn='span 2';
    if(el.disabled||el.readOnly){a.disabled=el.disabled;a.readOnly=el.readOnly}
    const ecrire=v=>{const[ap,rue]=separer(v);if(ap||!String(v??'').trim())D.set.call(a,ap);D.set.call(el,rue)};
    ecrire(D.get.call(el));
    Object.defineProperty(el,'value',{configurable:true,get(){const r=D.get.call(el).trim(),ap=D.get.call(a).trim().replace(/^(app(?:artement)?\.?|apt\.?|bureau|bur\.|suite|#)\s*/i,'');return r&&ap?`${ap}-${r.replace(/^\s*[A-Za-z]?\d{1,5}[A-Za-z]?\s*-\s*(?=\d)/,'')}`:r},set(v){ecrire(v)}});
    /* collage d'une adresse complète avec app. : on sépare tout de suite */
    el.addEventListener('change',()=>{const[ap]=separer(D.get.call(el));if(ap)ecrire(D.get.call(el))});
    a.addEventListener('input',()=>el.dispatchEvent(new Event('input',{bubbles:true})));a.addEventListener('change',()=>el.dispatchEvent(new Event('change',{bubbles:true})))}
  const tout=r=>{(r.querySelectorAll?r.querySelectorAll('label input'):[]).forEach(el=>{if(estAdr(el))equiper(el)})};
  const go=()=>{tout(document);new MutationObserver(L=>{for(const m of L)for(const n of m.addedNodes)if(n.nodeType===1){if(n.tagName==='INPUT'&&estAdr(n))equiper(n);else tout(n)}}).observe(document.documentElement,{childList:true,subtree:true})};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
  window.ADR_APP={separer};
})();
