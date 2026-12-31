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
  // Portail client
  const errP=[];const pp=await page(browser,errP);
  await etape('Portail : chargement',async e=>{await pp.goto('http://gestion.test/portail.html',{waitUntil:'networkidle0'});await pause(800);e.push(...errP.splice(0))});
  // Portail : chaque section du menu principal
  const navP=await pp.$$eval('nav button, .nav button, [data-sec], [data-vue]',b=>b.filter(x=>x.offsetParent).map((x,i)=>i));
  for(const i of navP)await etape('Portail : section '+i,async e=>{const bs=await pp.$$('nav button, .nav button, [data-sec], [data-vue]');const vis=[];for(const b of bs)if(await b.evaluate(x=>!!x.offsetParent))vis.push(b);
    if(!vis[i])return;const lib=await vis[i].evaluate(x=>x.textContent.trim().slice(0,30));e.nom=lib;await vis[i].click();await pause(400);e.push(...errP.splice(0))});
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
  const bt=await pp.$$('nav button');for(const b of bt){const t=await b.evaluate(x=>x.textContent);if(/entreprise/i.test(t)){await b.click();await pause(800)}}
console.log(await pp.evaluate(()=>document.body.innerText.slice(0,1500)));console.log(await pp.evaluate(()=>[...document.querySelectorAll('#ent button')].filter(b=>b.offsetParent).map(b=>b.id+'|'+[...b.attributes].map(a=>a.name).join(',')+'|'+b.textContent.trim().slice(0,30)).join('\n')));
  await browser.close();
  console.log(echecs?`\n${echecs} échec(s)`:'\nTout passe');process.exit(echecs?1:0)})();
