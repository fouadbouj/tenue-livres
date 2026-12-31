/* Test de fumée de la Gestion et du portail : node tests/fumee.js
   Sert public/ sans réseau, remplace Supabase par tests/faux-supabase.js, clique chaque onglet et chaque volet de fiche,
   et échoue si une erreur JavaScript apparaît. */
const path=require('path'),fs=require('fs');
let puppeteer;try{puppeteer=require('puppeteer-core')}catch(_){puppeteer=require('/opt/npm-tools/node_modules/puppeteer-core')}
const PUB=path.join(__dirname,'..','public'),FAUX=fs.readFileSync(path.join(__dirname,'faux-supabase.js'),'utf8');
const TYPES={js:'application/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',png:'image/png',json:'application/json'};
async function page(browser,erreurs){const p=await browser.newPage();await p.setViewport({width:1400,height:900});
  await p.setRequestInterception(true);
  p.on('request',r=>{const u=new URL(r.url());
    if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('supabase-js'))return r.respond({status:200,contentType:TYPES.js,body:FAUX});
    if(u.hostname==='gestion.test'){let f=decodeURIComponent(u.pathname);if(f.endsWith('/'))f+='index.html';
      if(f==='/deux-facteurs.js')return r.respond({status:200,contentType:TYPES.js,body:'window.deuxFacteurs=null'});
      const fp=path.join(PUB,f);if(fs.existsSync(fp))return r.respond({status:200,contentType:TYPES[f.split('.').pop()]||'text/plain',body:fs.readFileSync(fp)});
      return r.respond({status:404,body:''})}
    if(['image','font','stylesheet','media'].includes(r.resourceType()))return r.respond({status:200,body:''});
    return r.respond({status:200,contentType:'application/json',body:'{}'})});
  p.on('pageerror',e=>erreurs.push('pageerror: '+e.message));
  p.on('dialog',d=>d.dismiss());
  p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR|insecure connection/.test(m.text()))erreurs.push('console: '+m.text())});
  return p}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
  let echecs=0;const etape=async(nom,f)=>{const e=[];try{await f(e)}catch(x){e.push('exception: '+x.message)}
    if(e.length){echecs++;console.log('ÉCHEC',nom);e.slice(0,5).forEach(x=>console.log('   ',x))}else console.log('ok   ',nom)};
  // Gestion : chaque onglet
  const errG=[];const g=await page(browser,errG);
  await etape('Gestion : chargement',async e=>{await g.goto('http://gestion.test/centre.html',{waitUntil:'networkidle0'});await pause(800);
    if(await g.$eval('#app',x=>x.hidden))e.push('#app reste caché');e.push(...errG.splice(0))});
  const onglets=await g.$$eval('#tabs button[data-t]',b=>b.map(x=>x.dataset.t));
  for(const t of onglets)await etape('Gestion : onglet '+t,async e=>{await g.click(`#tabs button[data-t="${t}"]`);await pause(300);
    if(await g.$eval('#t'+t,x=>x.hidden||!x.innerHTML.trim()))e.push('onglet vide');e.push(...errG.splice(0))});
  // Fiche client : ouvrir chaque client et cliquer chaque volet
  for(const c of ['c1','c2','c3','c4']){
    await etape(`Fiche ${c} : ouverture`,async e=>{await g.click('#tabs button[data-t="cli"]');await pause(200);const ct=await g.$(c==='c4'?'[data-ct="part"]':'[data-ct="ent"]');if(ct){await ct.click();await pause(200)}await g.select('#cS','tous');await pause(200);
      const b=await g.$(`[data-edit="${c}"]`);if(!b){e.push('bouton Ouvrir introuvable');return}await b.click();await pause(300);e.push(...errG.splice(0))});
    const volets=await g.$$eval('[data-ft]',b=>b.map(x=>x.dataset.ft));
    for(const ft of volets)await etape(`Fiche ${c} : volet ${ft}`,async e=>{const b=await g.$(`[data-ft="${ft}"]`);if(!b){e.push('volet disparu');return}
      await b.click();await pause(250);e.push(...errG.splice(0))});
  }
  await etape('Documents : envois avec message',async e=>{await g.click('#tabs button[data-t="dem"]');await pause(300);
    const t=await g.$eval('#tdem',x=>x.innerText);if(!/Autres documents/.test(t)||!/Nouveau/.test(t))e.push('documents du message absents de la boîte');
    if(!await g.$('[data-msgzip="m1"]'))e.push('bouton ZIP absent');e.push(...errG.splice(0))});
  // Export Rotessa : premier export complet, puis un second ne propose que les nouveaux
  await etape('Rotessa : export',async e=>{
    await g.evaluate(()=>{window.__CSV=[];const o=URL.createObjectURL;URL.createObjectURL=b=>{b.text().then(t=>window.__CSV.push(t));return o.call(URL,b)}});
    await g.click('#tabs button[data-t="fact"]');await pause(300);
    const b=await g.$('#rtExp');if(!b){e.push('bouton #rtExp introuvable');return}
    await b.click();await pause(1500);
    const csv=await g.evaluate(()=>window.__CSV);
    if(csv.length!==2)e.push('2 fichiers attendus, reçu '+csv.length);
    else{if(!/^\ufeff?Customer Identifier,Name/.test(csv[0]))e.push('en-tête clients inattendu');
      const l=csv[1].trim().split('\r\n')[1]||'';if(!/,344\.93,Monthly,\d\d\/01\/20\d\d,/.test(l))e.push('ligne prélèvement inattendue : '+l)}
    const suivi=await g.evaluate(()=>(window.__DB.cc_parametres.find(r=>r.cle==='rotessa')||{}).valeur);
    if(!suivi||!suivi.exportes||!suivi.exportes.a1)e.push('suivi des exports non enregistré');
    // second export : tout est déjà exporté, la boîte de confirmation est annulée → aucun fichier
    const msgs=[];g.once('dialog',d=>{msgs.push(d.message())});
    await g.evaluate(()=>{window.__CSV=[]});await b.click();await pause(1200);
    if(!msgs.length||!/déjà été exportés/.test(msgs[0]))e.push('pas de confirmation au 2e export');
    if((await g.evaluate(()=>window.__CSV)).length)e.push('fichiers créés malgré l’annulation');
    e.push(...errG.splice(0))});
  // Portail client
  const errP=[];const pp=await page(browser,errP);
  await etape('Portail : chargement',async e=>{await pp.goto('http://gestion.test/portail.html',{waitUntil:'networkidle0'});await pause(800);e.push(...errP.splice(0))});
  // Portail : chaque section du menu principal
  const navP=await pp.$$eval('nav button, .nav button, [data-sec], [data-vue]',b=>b.filter(x=>x.offsetParent).map((x,i)=>i));
  for(const i of navP)await etape('Portail : section '+i,async e=>{const bs=await pp.$$('nav button, .nav button, [data-sec], [data-vue]');const vis=[];for(const b of bs)if(await b.evaluate(x=>!!x.offsetParent))vis.push(b);
    if(!vis[i])return;const lib=await vis[i].evaluate(x=>x.textContent.trim().slice(0,30));e.nom=lib;await vis[i].click();await pause(400);e.push(...errP.splice(0))});
  // Portail : espace entreprise (dossier relié dans le faux Supabase) : chaque sous-onglet, puis la signature
  for(const lib of ['À payer','Déposer','Factures','Échéancier','Messages','À payer'])await etape('Portail entreprise : '+lib,async e=>{
    await pp.evaluate(()=>{const b=[...document.querySelectorAll('nav button')].find(x=>/entreprise/i.test(x.textContent));if(b&&!document.querySelector('#ent')?.offsetParent)b.click()});await pause(500);
    const ok=await pp.evaluate(l=>{const b=[...document.querySelectorAll('#ent button')].find(x=>x.offsetParent&&x.textContent.trim().startsWith(l));if(b){b.click();return true}return false},lib);
    if(!ok)e.push('sous-onglet introuvable');await pause(500);e.push(...errP.splice(0))});
  await etape('Portail entreprise : publication à payer affichée',async e=>{const t=await pp.$eval('#ent',x=>x.innerText);
    if(!/1\s234,56/.test(t)||!/ABCDEFGHIJ1234567890/.test(t))e.push('montant ou code de paiement absent');e.push(...errP.splice(0))});
  await etape('Portail entreprise : ouvrir « Lire et signer »',async e=>{const ok=await pp.evaluate(()=>{const b=[...document.querySelectorAll('#ent button')].find(x=>x.offsetParent&&/Lire et signer/.test(x.textContent));if(b){b.click();return true}return false});
    if(!ok)e.push('bouton absent');await pause(600);e.push(...errP.splice(0))});
  await etape('Portail entreprise : « J’ai fait le paiement » avec numéro de confirmation',async e=>{
    await pp.evaluate(()=>{window.__P=0;window.prompt=()=>{window.__P++;return 'C12345'};const b=[...document.querySelectorAll('nav button')].find(x=>/entreprise/i.test(x.textContent));b&&b.click()});await pause(500);
    await pp.evaluate(()=>{const b=[...document.querySelectorAll('#ent button')].find(x=>x.offsetParent&&x.textContent.trim().startsWith('À payer'));b&&b.click()});await pause(500);
    const ok=await pp.evaluate(()=>{const b=document.querySelector('[data-pay="p1"][data-v="payé"]');if(!b)return false;b.click();return true});if(!ok){e.push('bouton absent');return}await pause(800);
    const m=await pp.evaluate(()=>window.__DB.cc_messages.find(x=>/C12345/.test(x.texte||'')));if(!m)e.push('numéro de confirmation non transmis au cabinet : '+JSON.stringify(await pp.evaluate(()=>[window.__DB.cc_messages.map(x=>x.texte),window.__DB.cc_publications.map(p=>p.paye_le),!!document.querySelector('[data-pay]'),window.__APPELS.slice(-5),window.__P])));
    else if(!/TPS\/TVQ T4 2026/.test(m.texte))e.push('titre absent du message : '+m.texte);e.push(...errP.splice(0))});
  // Comptabilité
  const errA=[];const pa=await page(browser,errA);
  await etape('Comptabilité : chargement',async e=>{await pa.goto('http://gestion.test/index.html',{waitUntil:'networkidle0'});await pause(800);e.push(...errA.splice(0))});
  // Comptabilité : créer un dossier, puis ouvrir chaque section
  await etape('Comptabilité : création d’un dossier',async e=>{await pa.type('#newName','Dossier test inc.');await pa.click('#newForm button');await pause(800);
    const go=await pa.$('#pdGo');if(go&&await go.evaluate(x=>!!x.offsetParent)){await go.click();await pause(1200)}
    if(!await pa.$('.snav [data-t="home"]'))e.push('sections du dossier absentes');e.push(...errA.splice(0))});
  const secA=await pa.$$eval('.snav [data-t]',b=>b.map(x=>x.dataset.t));
  for(const t of secA)await etape('Comptabilité : section '+t,async e=>{const b=await pa.$(`.snav [data-t="${t}"]`);if(!b){e.push('section disparue');return}
    if(await b.evaluate(x=>!x.offsetParent))return;await b.click();await pause(400);e.push(...errA.splice(0))});
  // Comptabilité avec des données : import d'écritures (CSV), puis chaque section et chaque rapport
  await etape('Comptabilité : import d’écritures',async e=>{await pa.evaluate(()=>{const b=document.querySelector('.snav [data-t="je"]');b&&b.click()});await pause(400);
    const banque='1060',dep='5030',rev='4200',cap='3010';
    const csv=['Date,Réf.,Description,Compte,Débit,Crédit',`2026-01-05,A1,Apport,${banque},1000,`,`2026-01-05,A1,Apport,${cap},,1000`,`2026-02-10,V1,Vente,${banque},500,`,`2026-02-10,V1,Vente,${rev},,500`,`2026-03-01,D1,Loyer,${dep},300,`,`2026-03-01,D1,Loyer,Compte inconnu,,300`].join('\n');
    const fp=require('os').tmpdir()+'/fumee-ecritures.csv';fs.writeFileSync(fp,csv);const inp=await pa.$('#jeImpFile');if(!inp){e.push('#jeImpFile absent');return}await inp.uploadFile(fp);await pause(800);
    const box=await pa.$eval('#jeImpBox',x=>x.innerText);if(!/3 écritures/.test(box))e.push('aperçu inattendu : '+box.slice(0,200));
    await pa.evaluate(b=>{document.querySelectorAll('[data-jimap]').forEach(s=>s.value=b);document.getElementById('jeImpGo').click()},banque);await pause(1500);
    const fin=await pa.evaluate(()=>[document.getElementById('jeImpMsg')?.textContent||'',document.getElementById('jeImpBox')?.hidden]);if(fin[0]!=='3 / 3…'||!fin[1])e.push('import incomplet : '+fin.join(' / '));console.log('   JE>',(await pa.evaluate(()=>document.querySelector('#tje, #vJe, [id^="t"][id$="je"]')?.innerText||document.body.innerText)).slice(0,1200).replace(/\n/g,' | '));
    e.push(...errA.splice(0))});
  for(const t of secA)await etape('Comptabilité (avec données) : section '+t,async e=>{const b=await pa.$(`.snav [data-t="${t}"]`);if(!b||await b.evaluate(x=>!x.offsetParent))return;await b.click();await pause(500);
    if(t==='rep'){const rs=await pa.$$eval('#tRep button, [data-rep], [data-r]',x=>x.filter(y=>y.offsetParent).length);for(let i=0;i<rs;i++){await pa.evaluate(i=>{const v=[...document.querySelectorAll('#tRep button, [data-rep], [data-r]')].filter(y=>y.offsetParent);v[i]&&v[i].click()},i);await pause(300)}}
    e.push(...errA.splice(0))});
  await browser.close();
  console.log(echecs?`\n${echecs} échec(s)`:'\nTout passe');process.exit(echecs?1:0)})();
