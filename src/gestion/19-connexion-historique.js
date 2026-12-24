/* ---------- connexion (membres du cabinet seulement) ---------- */


/* ---------- historique du navigateur : le bouton Précédent suit les onglets, les fiches et les sous-onglets ---------- */
let NAVC=false;const hashC=()=>`#t=${TAB}`+(TAB==='cli'&&EDIT?.id?`&c=${EDIT.id}&f=${FT}`:'')+(TAB==='fact'?`&v=${FV}`:'')+(TAB==='dt'&&DTV?`&sv=${DTV}`:'');
function navC(){if(NAVC||!CLI.length&&TAB==='board'&&!location.hash||/nouveau=/.test(location.hash))return;const h=hashC();if(location.hash===h)return;try{history[location.hash&&/^#t=/.test(location.hash)?'pushState':'replaceState'](null,'',h)}catch(e){}}
function lireHash(){const q=new URLSearchParams(location.hash.slice(1));
  /* depuis la Comptabilité : « Créer la fiche client » ouvre une fiche neuve déjà remplie (nom, fin d'exercice, description, taxes) */
  if(q.get('nouveau')){const nom=q.get('nom')||'',n=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(inc|ltee|ltd|enr|senc)\b\.?/g,'').replace(/[^a-z0-9]+/g,' ').trim();
    const ex=CLI.find(x=>n(x.nom)===n(nom));TAB='cli';FT='fiche';CED=null;
    EDIT=ex||{nom,type:'entreprise',...(q.get('fin')?{fin_exercice:q.get('fin')}:{}),...(q.get('desc')?{description:q.get('desc')}:{}),...(q.get('tx')?{tps_tvq:q.get('tx')==='1'}:{}),...(q.get('neq')?{neq:q.get('neq')}:{})};
    try{history.replaceState(null,'',location.pathname)}catch(e){}if(ex)setTimeout(()=>notify(`La fiche de ${ex.nom} existe déjà : la voici.`),300);return true}
  if(!q.get('t'))return false;TAB=q.get('t');const c=q.get('c');EDIT=c?CLI.find(x=>x.id===c)||null:null;if(EDIT)FT=q.get('f')||'fiche';else if(TAB==='cli')EDIT=null;if(q.get('v'))FV=q.get('v');DTV=q.get('sv')||null;return true}
window.addEventListener('popstate',()=>{if(!lireHash())return;NAVC=true;try{render();window.scrollTo(0,0)}finally{NAVC=false}});
render=(o=>function(){const r=o.apply(this,arguments);navC();return r})(render);
rFact=(o=>function(){const r=o.apply(this,arguments);navC();return r})(rFact);
rFiche=(o=>function(){const r=o.apply(this,arguments);navC();return r})(rFiche);
rCli=(o=>function(){const r=o.apply(this,arguments);navC();return r})(rCli);
rDt=(o=>async function(){const r=await o.apply(this,arguments);navC();return r})(rDt);
