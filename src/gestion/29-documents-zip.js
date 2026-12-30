/* Documents reçus : tout télécharger en .zip; une demande « reçue » devient « téléchargée » (statut traitée) */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-demzip]');if(!b)return;const d=DEM.find(x=>x.id===b.dataset.demzip),F=d?.fichiers||[];if(!F.length)return;
  const lbl=b.textContent;b.disabled=true;const c=CLI.find(x=>x.id===d.client_id);
  try{const Z=new(await chargerZip())(),vus=new Set();let n=0;
    for(const x of F){b.textContent=`${++n}/${F.length}…`;const{data,error}=await sb.storage.from('documents').download(x.path);if(error||!data)throw new Error((x.nom||x.path)+' : '+(error?.message||'introuvable'));
      let nm=nomFic(x.nom||x.path.split('/').pop());if(vus.has(nm.toLowerCase())){const i=nm.lastIndexOf('.'),b0=i>0?nm.slice(0,i):nm,ext=i>0?nm.slice(i):'';let k=2;while(vus.has(`${b0} (${k})${ext}`.toLowerCase()))k++;nm=`${b0} (${k})${ext}`}vus.add(nm.toLowerCase());Z.file(nm,data)}
    const blob=await Z.generateAsync({type:'blob'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nomFic(`${c?.nom||'Client'} - documents ${d.debut} au ${d.fin}.zip`);document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
    if(d.statut==='reçue'){await sb.from('cc_demandes').update({statut:'traitée'}).eq('id',d.id);d.statut='traitée'}
    notify(`${F.length} document(s) téléchargé(s)`);rDem();badge()}
  catch(err){notify('Téléchargement impossible : '+err.message,1)}finally{if(b.isConnected){b.disabled=false;b.textContent=lbl}}});

/* Documents envoyés par le client avec un message (portail › Déposer des documents › Autres documents) :
   ZIP de tous les fichiers du message; une fois téléchargés, ils ne sont plus « Nouveau » (suivi dans cc_parametres « docs_messages »). */
async function msgDocsVus(id){DOCMSG[id]=jourISO();await sb.from('cc_parametres').upsert({cle:'docs_messages',valeur:{ids:DOCMSG},updated_at:instantISO()})}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-msgzip]');if(!b)return;const m=MSG.find(x=>x.id===b.dataset.msgzip),F=m?.fichiers||[];if(!F.length)return;
  const lbl=b.textContent;b.disabled=true;const c=CLI.find(x=>x.id===m.client_id);
  try{const Z=new(await chargerZip())(),vus=new Set();let n=0;
    for(const x of F){b.textContent=`${++n}/${F.length}…`;const{data,error}=await sb.storage.from('documents').download(x.path);if(error||!data)throw new Error((x.nom||x.path)+' : '+(error?.message||'introuvable'));
      let nm=nomFic(x.nom||x.path.split('/').pop());if(vus.has(nm.toLowerCase())){const i=nm.lastIndexOf('.'),b0=i>0?nm.slice(0,i):nm,ext=i>0?nm.slice(i):'';let k=2;while(vus.has(`${b0} (${k})${ext}`.toLowerCase()))k++;nm=`${b0} (${k})${ext}`}vus.add(nm.toLowerCase());Z.file(nm,data)}
    const blob=await Z.generateAsync({type:'blob'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nomFic(`${c?.nom||'Client'} - documents du ${String(m.created_at).slice(0,10)}.zip`);document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
    if(!DOCMSG[m.id])await msgDocsVus(m.id);notify(`${F.length} document(s) téléchargé(s)`);if(!$('tdem').hidden)rDem();badge()}
  catch(err){notify('Téléchargement impossible : '+err.message,1)}finally{if(b.isConnected){b.disabled=false;b.textContent=lbl}}});
