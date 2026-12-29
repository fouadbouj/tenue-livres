/* ---------- Rotessa (débits préautorisés par un fournisseur, au lieu d'un fichier bancaire) ----------
   « ⬇ Exporter pour Rotessa » (Facturation › Prélèvements) crée deux fichiers CSV à importer dans Rotessa :
   1. les clients (nom, identifiant, courriel, type, banque) des accords de DPA actifs signés dans le portail;
   2. les prélèvements mensuels (montant taxes incluses, jour du mois, date du premier débit).
   Les noms de colonnes suivent les modèles d'import de Rotessa (RT_COLS ci-dessous) : à ajuster s'ils changent.
   Les fichiers contiennent des numéros de compte : les supprimer de l'ordinateur après l'import. */
const RT_COLS={
  clients:['Customer Identifier','Name','Email','Phone','customer_type','authorization_type','Institution Number','Transit Number','Account Number','Address 1','City','Province Code','Postal Code'],
  prelev:['Customer Identifier','Amount','Frequency','Process Date','Installments','Comment']};
const rtId=c=>'BCPA-'+String(c.id).replace(/-/g,'').slice(0,10).toUpperCase();
const rtCsv=(cols,rows)=>[cols,...rows].map(r=>r.map(v=>{const x=String(v??'');return /[",\n;]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x}).join(',')).join('\r\n')+'\r\n';
const rtMDY=iso=>`${iso.slice(5,7)}/${iso.slice(8,10)}/${iso.slice(0,4)}`;
function rtTelecharger(nom,txt){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+txt],{type:'text/csv;charset=utf-8'}));a.download=nom;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
/* Suivi des exports : cc_parametres « rotessa » garde, pour chaque accord exporté, une empreinte de ce qui compte pour Rotessa
   (banque, montant, jour). Au prochain export, on propose de n'envoyer que les accords nouveaux ou modifiés, pour éviter les doublons. */
const rtEmpreinte=a=>[a.institution,a.transit,String(a.compte||'').slice(-4),a.montant,a.jour,a.categorie].map(v=>String(v??'').replace(/\s/g,'')).join('|');
document.addEventListener('click',async e=>{if(!e.target.closest('#rtExp'))return;
  let L=ACCD.filter(a=>a.statut==='actif').map(a=>({a,c:CLI.find(x=>x.id===a.client_id)})).filter(x=>x.c);
  if(!L.length){notify('Aucun accord de débits préautorisés actif à exporter.',1);return}
  let suivi={};try{const{data}=await sb.from('cc_parametres').select('valeur').eq('cle','rotessa').maybeSingle();suivi=data?.valeur?.exportes||{}}catch(_){}
  const neufs=L.filter(({a})=>suivi[a.id]!==rtEmpreinte(a));
  if(neufs.length<L.length){
    if(!neufs.length){if(!confirm(`Les ${L.length} accords actifs ont déjà été exportés pour Rotessa, sans changement depuis.\n\nOK : tout exporter de nouveau (attention aux doublons dans Rotessa).\nAnnuler : ne rien faire.`))return}
    else if(confirm(`${L.length-neufs.length} accord(s) déjà exporté(s) sans changement, ${neufs.length} nouveau(x) ou modifié(s).\n\nOK : exporter seulement les ${neufs.length} nouveau(x) ou modifié(s).\nAnnuler : tout exporter de nouveau.`))L=neufs}
  const auj=jourISO(),err=[];const CPT=await dpaComptes();
  const clients=[],prelev=[];
  for(const{a,c}of L){
    const inst=String(a.institution||'').replace(/\D/g,'').padStart(3,'0'),tr=String(a.transit||'').replace(/\D/g,''),cpt=String(CPT.get(a.id)??a.compte??'').replace(/\D/g,'');
    if(!/^\d{3}$/.test(inst)||!/^\d{5}$/.test(tr)||!/^\d{5,12}$/.test(cpt)){err.push(c.nom);continue}
    const id=rtId(c);
    clients.push([id,c.nom,c.courriel||'',c.telephone||'',a.categorie==='personnel'?'Personal':'Business','Online',inst,tr,cpt,c.adresse||'',c.ville||'',c.province||'QC',c.code_postal||'']);
    /* premier débit : le jour prévu à l'accord (Rotessa reporte lui-même un jour férié ou une fin de semaine au jour ouvrable suivant
       et garde ce jour du mois pour les mois suivants), au plus tôt à la date de début de l'accord et après aujourd'hui */
    const j=String(Math.min(28,Math.max(1,+a.jour||1))).padStart(2,'0');let per=(a.debut&&a.debut>auj?a.debut:auj).slice(0,7),d=`${per}-${j}`;
    while(d<=auj||(a.debut&&d<a.debut)){const x=new Date(+per.slice(0,4),+per.slice(5,7),1,12);per=x.toLocaleDateString('fr-CA').slice(0,7);d=`${per}-${j}`}
    const mt=F().taxes(+a.montant||0,true).total;
    const k=CTR.find(x=>x.client_id===c.id&&x.statut==='signé');
    prelev.push([id,mt.toFixed(2),'Monthly',rtMDY(d),'',`Honoraires mensuels${k?.numero?' — contrat '+k.numero:''}`]);
  }
  if(!clients.length){notify('Aucun accord exportable : coordonnées bancaires incomplètes ('+err.join(', ')+').',1);return}
  const exp={...suivi};for(const{a,c}of L)if(!err.includes(c.nom))exp[a.id]=rtEmpreinte(a);
  sb.from('cc_parametres').upsert({cle:'rotessa',valeur:{exportes:exp},updated_at:instantISO()}).then(({error})=>{if(error)console.warn('suivi Rotessa',error)});
  rtTelecharger(`Rotessa-1-clients-${auj}.csv`,rtCsv(RT_COLS.clients,clients));
  setTimeout(()=>rtTelecharger(`Rotessa-2-prelevements-${auj}.csv`,rtCsv(RT_COLS.prelev,prelev)),600);
  const m=$('fdM');if(m){m.innerHTML=`✓ ${clients.length} client(s) exporté(s) pour Rotessa, en deux fichiers : importez d’abord <strong>Rotessa-1-clients</strong> (Customers › New › New Customer › CSV Upload), puis <strong>Rotessa-2-prelevements</strong> (Customers › New › New Transaction › CSV Upload). Les fichiers contiennent des numéros de compte : supprimez-les après l’import.${err.length?` <br>Non exportés (coordonnées bancaires incomplètes) : ${esc(err.join(', '))}`:''}`;m.className='msg ok'}
});
