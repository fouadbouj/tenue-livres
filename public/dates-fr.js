/* Dates en français : « 1er décembre », jamais « 1 décembre » (règle de l'Office québécois de la langue française).
   Corrige toutes les dates longues de la page au même endroit, quel que soit le code qui les affiche. */
(()=>{const corr=(s,l,o)=>String(l||'').startsWith('fr')&&o&&(o.month==='long'||o.dateStyle==='long'||o.dateStyle==='full')?s.replace(/(^|[\s(])1 (?=[a-zéû])/g,'$11er '):s;
const d=Date.prototype.toLocaleDateString,t=Date.prototype.toLocaleString;
Date.prototype.toLocaleDateString=function(l,o){return corr(d.call(this,l,o),l,o)};
Date.prototype.toLocaleString=function(l,o){return corr(t.call(this,l,o),l,o)};
// Intl.DateTimeFormat (dl() de Gestion, etc.)
try{const P=Intl.DateTimeFormat.prototype,g=Object.getOwnPropertyDescriptor(P,'format').get;Object.defineProperty(P,'format',{configurable:true,get(){const f=g.call(this),r=this.resolvedOptions();return r.locale.startsWith('fr')&&(r.month==='long'||r.dateStyle==='long'||r.dateStyle==='full')?x=>corr(f(x),r.locale,{month:'long'}):f}})}catch(e){}})();
