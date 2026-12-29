/* Fichier d'essai Desjardins (CPA-005) : paramètres enregistrés, débits fictifs, rien n'est écrit dans la base. Vérifie la structure avant de télécharger. */
let ESSM=['',''];const essMsg=(h,c)=>{ESSM=[h,c];const m=$('essM');if(m){m.innerHTML=h;m.className='msg '+c}};
function verif005(txt){const L=txt.split('\r\n').filter(Boolean),err=[];if(L.some(l=>l.length!==1464))err.push('une ligne n’a pas 1 464 caractères');
  if(L[0]?.[0]!=='A')err.push('l’en-tête (A) manque');if(L.at(-1)?.[0]!=='Z')err.push('le total (Z) manque');
  L.forEach((l,i)=>{if(+l.slice(1,10)!==i+1)err.push(`numéro d’enregistrement ${i+1} invalide`)});
  let n=0,tot=0;L.filter(l=>l[0]==='D').forEach(l=>{for(let k=0;k<6;k++){const g=l.slice(24+k*240,24+(k+1)*240);if(!g.trim())continue;n++;tot+=+g.slice(3,13)}});
  const z=L.at(-1)||'';if(+z.slice(24,38)!==tot)err.push('le total du Z ne correspond pas');if(+z.slice(38,46)!==n)err.push('le nombre du Z ne correspond pas');
  return{err,n,tot:tot/100,lignes:L.length}}
document.addEventListener('click',e=>{if(e.target.id!=='essGo')return;essFichier().catch(err=>essMsg('Erreur : '+esc(err.message||err),'err'))});
async function essFichier(){const p=PAR;
  const need=[['organisme',/^\d{10}$/,'numéro d’organisme (10 chiffres)'],['nomCourt',/./,'nom abrégé'],['nomLong',/./,'nom complet'],['transitRetour',/^\d{5}$/,'transit du compte de retour'],['compteRetour',/^[\d-]{5,12}$/,'compte de retour'],['codeEnt',/^\d{3}$/,'code de transaction (entreprise)']].filter(([k,re])=>!re.test(String(p[k]||'').replace(/[\s-]/g,'')));
  if(need.length){essMsg('Enregistrez d’abord ces paramètres Desjardins (plus haut) : '+esc(need.map(x=>x[2]).join(', '))+'.','err');return}
  const FDx=$('essD').value;if(!/^\d{4}-\d\d-\d\d$/.test(FDx)){essMsg('Choisissez une date.','err');return}
  if(!ouvrable(FDx)){essMsg(`Le ${dl(FDx)} n’est pas un jour ouvrable (fin de semaine ou férié). Choisissez une autre date.`,'err');return}
  const mt=Math.round(parseFloat(String($('essMt')?.value||'1').replace(/\s/g,'').replace(',','.'))*100)/100;if(!(mt>0&&mt<=100)){essMsg('Montant d’essai entre 0,01 $ et 100 $.','err');return}
  const sel=[...document.querySelectorAll('[data-essa]:checked')].map(x=>x.dataset.essa);if(!sel.length){essMsg('Cochez au moins un compte.','err');return}
  const CPT=await dpaComptes();
  const tx=sel.map((id,i)=>{const ac=ACCD.find(a=>a.id===id);return ac?{montant:mt,institution:ac.institution,transit:ac.transit,compte:String(CPT.get(ac.id)??ac.compte).replace(/\D/g,''),nom:ac.titulaire,categorie:ac.categorie,reference:'ESSAI-'+String(i+1).padStart(3,'0'),info:'FICHIER ESSAI'}
    :{montant:mt,institution:'815',transit:p.transitRetour,compte:String(p.compteRetour).replace(/\D/g,''),nom:String(p.nomLong||'BOUJRAD CPA INC'),categorie:'entreprise',reference:'ESSAI-'+String(i+1).padStart(3,'0'),info:'FICHIER ESSAI'}});
  const ac=null,noms=tx.map(t=>t.nom).join(', ');
  const no=Math.max(0,...LOTS.map(l=>+l.numero_fichier||0))+1;
  let txt;try{txt=F().fichier005(p,no,jourISO(),FDx,tx)}catch(err){essMsg('Fichier invalide : '+esc(err.message),'err');return}
  const v=verif005(txt);if(v.err.length){essMsg('Problème dans le fichier : '+esc(v.err.join(', ')),'err');return}
  telecharger(`DPA-Desjardins-ESSAI-${String(no).padStart(4,'0')}-${FDx}.txt`,txt);
  essMsg(`✓ Fichier d’essai créé et téléchargé : ${v.lignes} enregistrements (A, ${v.lignes-2} D, Z), ${v.n} débit(s), ${fmt(v.tot)}, comptes : ${esc(noms)}, numéro de fichier ${String(no).padStart(4,'0')}, organisme ${esc(p.organisme)}. Structure vérifiée : longueurs, numérotation et totaux OK.`,'ok');notify('Fichier d’essai Desjardins téléchargé')}

