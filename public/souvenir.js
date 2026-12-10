/* « Se souvenir de mon courriel » : sur tous les écrans de connexion (portail, Gestion, intranet, comptabilité).
   Seul le courriel est gardé dans ce navigateur (jamais le mot de passe). À la prochaine visite, il est déjà inscrit
   et le curseur est dans le mot de passe. Décocher la case l'oublie (ordinateur partagé). */
(()=>{
const K='bcpa-courriel';
const lire=()=>{try{return localStorage.getItem(K)||''}catch(e){return''}};
const ecrire=v=>{try{v?localStorage.setItem(K,v):localStorage.removeItem(K)}catch(e){}};
function prep(){const e=document.getElementById('aE'),p=document.getElementById('aP');if(!e||!p||e.dataset.souv)return;e.dataset.souv='1';
  const f=e.closest('form'),m=lire(),apres=p.closest('label')||p;
  const lb=document.createElement('label');lb.className='souv';lb.style.cssText='display:flex;gap:8px;align-items:center;font-size:14px;font-weight:400;cursor:pointer;margin:0';
  lb.innerHTML='<input type="checkbox" id="aSouv" style="width:18px;height:18px;min-height:0;margin:0;padding:0"> <span>Se souvenir de mon courriel sur cet appareil</span>';
  apres.after(lb);const c=lb.querySelector('input');c.checked=true;
  if(m&&!e.value){e.value=m;if(document.activeElement===document.body||document.activeElement===e||!document.activeElement)setTimeout(()=>{if(!e.closest('[hidden]'))p.focus()},50)}
  // courriel retenu : un clic dans le champ le sélectionne, pour qu'une autre personne tape le sien par-dessus
  e.addEventListener('focus',()=>{const m2=lire();if(m2&&e.value===m2)e.select()});e.addEventListener('mouseup',ev=>{const m2=lire();if(m2&&e.value===m2&&e.selectionStart===e.selectionEnd)ev.preventDefault()});
  if(f)f.addEventListener('submit',()=>{const v=e.value.trim();ecrire(c.checked&&v?v:'')},true);
  c.addEventListener('change',()=>{if(!c.checked)ecrire('')})}
prep();document.addEventListener('DOMContentLoaded',prep);
new MutationObserver(prep).observe(document.documentElement,{childList:true,subtree:true});
})();
