/* ---------- sauvegarde ---------- */
const SUBS=['periodes','ecritures','factures','missions','paies','audit'];
$('bkExp').onclick=async()=>{const say=t=>$('bkMsg').textContent=t;say('Préparation…');
  try{const out={format:'tenue-livres-v1',date:new Date().toISOString(),clients:[]};
    const L=local?Object.entries(LOCAL.clients).map(([id,d])=>({id,d})):(await db.collection('clients').get()).docs.map(x=>({id:x.id,d:x.data()}));
    for(const{id,d}of L){const c={id,data:d};for(const sub of SUBS){if(local){const src=sub==='periodes'?LOCAL.periodes:sub==='ecritures'?(LOCAL.je||{}):sub==='missions'?(LOCAL.mis||{}):sub==='paies'?(LOCAL.pay||{}):(LOCAL.inv||{});c[sub]=Object.entries(src).filter(([k])=>k.startsWith(id+'/')).map(([k,v])=>({id:k.split('/')[1],data:v}))}
        else c[sub]=(await db.collection('clients').doc(id).collection(sub).get()).docs.map(x=>({id:x.id,data:x.data()}))}out.clients.push(c);say(`Lecture : ${out.clients.length}/${L.length} dossier(s)…`)}
    const json=JSON.stringify(out);if(downloads)await downloads.save({filename:`sauvegarde_dossiers_${new Date().toISOString().slice(0,10)}.json`,data:json});else await navigator.clipboard.writeText(json);
    say(`${out.clients.length} dossier(s) exporté(s).`)}catch(e){say(e?.code==='declined'?'Téléchargement annulé.':'Exportation impossible.')}};
$('bkImp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const say=t=>$('bkMsg').textContent=t;
  try{const j=JSON.parse(await f.text());if(j.format!=='tenue-livres-v1')throw 0;let n=0;
    for(const c of j.clients){if(local){LOCAL.clients[c.id]=c.data;for(const sub of SUBS)(c[sub]||[]).forEach(x=>{const t=sub==='periodes'?LOCAL.periodes:sub==='ecritures'?(LOCAL.je=LOCAL.je||{}):sub==='missions'?(LOCAL.mis=LOCAL.mis||{}):sub==='paies'?(LOCAL.pay=LOCAL.pay||{}):(LOCAL.inv=LOCAL.inv||{});t[c.id+'/'+x.id]=x.data})}
      else{await db.collection('clients').doc(c.id).set(c.data);for(const sub of SUBS)for(const x of c[sub]||[])await db.collection('clients').doc(c.id).collection(sub).doc(x.id).set(x.data)}
      n++;say(`Import : ${n}/${j.clients.length} dossier(s)…`)}
    const noms=j.clients.map(c=>c.data?.nom||c.id);$('bkMsg').innerHTML=`<span style="display:inline-block;background:#e6f4ef;border:1px solid #9fd3c0;color:#14664a;border-radius:8px;padding:6px 12px;font-weight:600">✓ ${n} dossier(s) restauré(s) : ${esc(noms.join(', '))}. Les données remplacent celles qui existaient sous le même dossier. Ouvrez le dossier pour vérifier.</span>`;renderList()}catch(err){say('Fichier de sauvegarde invalide ou import impossible.')}};

/* ---------- démarrage ---------- */
renderList();
const goLocal=why=>{if(db||local)return;local=true;$('dbStatus').textContent=why;renderList()};
const start=setTimeout(()=>goLocal('Base de données injoignable : les dossiers ne seront gardés que pendant cette session.'),10000);
if(window.claude?.use){
  claude.use('db').then(d=>{if(!d){clearTimeout(start);goLocal('Connectez-vous à Claude pour enregistrer les dossiers. En attendant, rien n’est gardé après la fermeture.');return}
    db=d;let first=true;
    db.collection('clients').onSnapshot(s=>{if(first){first=false;clearTimeout(start)}if(local)return;
      CLIENTS=s.docs.map(x=>({id:x.id,...x.data()}));$('dbStatus').textContent=`${CLIENTS.filter(c=>!c.deleted).length} dossier(s) · enregistrés pour le cabinet`;renderList()},
      e=>{clearTimeout(start);$('dbStatus').textContent=e.code==='revoked'?'Accès retiré.':'Base de données indisponible pour le moment.'});
  }).catch(()=>goLocal('Base de données indisponible.'));
  claude.use('sample').then(f=>{sampleFn=f;iaInit();if(C){render();renderChat()}}).catch(()=>{});
  claude.use('dictation').then(dc=>{if(!dc)return;const mic=$('mic');mic.hidden=false;let lang='fr';
    dc.onFinal(({text})=>{const el=$('chatIn');el.value=el.value?el.value+text:text.replace(/^\s+/,'')});
    dc.onPartial(({text})=>{$('chatMsg').textContent=text?'… '+text:''});
    dc.onState(({state,reason})=>{const on=state!=='idle';mic.setAttribute('aria-pressed',on);$('micT').textContent=on?'Arrêter':'Parler';
      if(!on){$('chatMsg').textContent=reason==='not_granted'?'Micro refusé. Vous pouvez l’autoriser dans les permissions de la page.':reason==='rate_limited'?'Micro occupé, réessayez dans un instant.':reason==='upstream_error'?'Le micro a eu un problème, réessayez.':'';
        if(reason==='unavailable'){if(lang){lang=null;$('chatMsg').textContent='Dictée en français indisponible : réessayez, la langue du navigateur sera utilisée.'}else mic.hidden=true}}});
    mic.onclick=()=>{if(dc.active()){dc.stop().catch(()=>{});return}
      dc.start(lang?{language:lang}:undefined).catch(e=>{if(e.code==='not_granted')$('chatMsg').textContent='Micro refusé.';else if(e.code==='unavailable'&&lang){lang=null;$('chatMsg').textContent='Dictée en français indisponible : cliquez de nouveau.'}})}}).catch(()=>{});
  claude.use('downloads').then(d=>{downloads=d;$('dl').hidden=!d}).catch(()=>{});
}else goLocal('Base de données indisponible ici : les dossiers ne seront gardés que pendant cette session.');
