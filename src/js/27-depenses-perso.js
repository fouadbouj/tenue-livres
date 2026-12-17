/* ---------- dépenses de l'entreprise payées personnellement par un actionnaire ----------
   Relevés personnels (photos ou PDF) : l'IA ne lit que les lignes surlignées; on vérifie, puis chaque dépense devient une écriture :
   Dt dépense (et TPS/TVQ si réclamées) / Ct compte dû à l'actionnaire. */
let DP=[];
function dpCptDe(q){q=norm(q||'').split(' ')[0];if(q.length<3)return'';const p=PLAN.find(([n,t])=>/^2/.test(n)&&/ACTIONNAIRE|PROPRIETAIRE|AVANCE|PRET/.test(norm(t))&&norm(t).includes(q));return p?p[0]:''}
function dpInit(){const garde=$('dpCpt').value;$('dpCpt').innerHTML='<option value="">— choisir —</option>'+OPTS;if(garde){$('dpCpt').value=garde}else{const v=dpCptDe($('dpQui').value)||C?.dpCpt||findAcc(/AVANCES? (DE L.?|DES |D.?UN )?ACTIONNAIRES?|DU A (UN |L.?)?ACTIONNAIRES?|COMPTE COURANT.*ACTIONNAIRE|ACTIONNAIRE|PRETS? DES? PROPRIETAIRES?|PROPRIETAIRE/);if(v)$('dpCpt').value=v;}
  if(!$('dpAn').value){const f=C?.exFin||'';$('dpAn').value=(f||new Date().toISOString()).slice(0,4)}if(!$('dpQui').value&&C?.dpQui)$('dpQui').value=C.dpQui}
$('dpPanel').addEventListener('toggle',()=>{if($('dpPanel').open)dpInit()});
$('dpQui').addEventListener('change',()=>{const c=dpCptDe($('dpQui').value);if(c)$('dpCpt').value=c});
/* un PDF devient une image par page (les surlignages ne sont pas dans le texte) */
async function dpImages(f){if(!/\.pdf$/i.test(f.name))return[f];await pdfPages(f).catch(()=>null);const doc=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise,L=[];
  for(let i=1;i<=Math.min(doc.numPages,12);i++){const pg=await doc.getPage(i),vp=pg.getViewport({scale:2}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
    const b=await new Promise(ok=>cv.toBlob(ok,'image/jpeg',0.85));L.push(new File([b],`${f.name} p${i}.jpg`,{type:'image/jpeg'}))}return L}
async function dpLire(img,an){const comptes=PLAN.filter(([n,t])=>/^[5-9]/.test(n)&&!isHeader(n,t)).map(p=>p.join(' ')).join('\n');
  let prompt=`Image d'un relevé bancaire ou de carte de crédit PERSONNEL d'un actionnaire de l'entreprise « ${C.nom} » (Québec). Certaines lignes sont MARQUÉES : surlignées (fond jaune ou d'une autre couleur) ou encadrées d'un trait de couleur. Ce sont des dépenses de l'entreprise.
Relève UNIQUEMENT les lignes marquées. Ignore toutes les lignes non marquées, même si elles ressemblent à des dépenses d'affaires.
Pour chaque ligne marquée (une transaction peut s'étendre sur deux lignes de texte) : la date de transaction (${(()=>{const b=exBornes();return b?`l'exercice comptable va du ${b[0]} au ${b[1]} : choisis l'année qui place la date dans cette période si elle n'est pas écrite (ex. décembre = ${b[0].slice(0,4)} si l'exercice commence en ${b[0].slice(0,7)})`:`année ${an} si elle n'est pas écrite`})()}; si le relevé chevauche deux années, déduis-la), la description telle qu'écrite, le montant en dollars canadiens tel qu'il apparaît dans la colonne du montant (positif pour un achat, négatif si c'est un crédit ou un remboursement marqué CR ou « - »), et le compte de dépense le plus probable dans ce plan :
${comptes}
Réponds uniquement en JSON : {"lignes":[{"date":"AAAA-MM-JJ","description":"","montant":0.00,"compte":"numéro"}],"illisible":false}. S'il n'y a aucune ligne marquée, réponds {"lignes":[]}.`;
  if(($('dpMode')?.value||'marquees')==='tout'){const regles=(typeof gestL==='function'?gestL():[]).join('\n')||'(aucune consigne)';
    prompt=`Image d'un relevé de carte de crédit ou bancaire PERSONNEL d'un actionnaire de l'entreprise « ${C.nom} » (Québec). L'actionnaire paie certaines dépenses de l'entreprise avec cette carte.
Relève TOUTES les transactions d'achat de l'image (pas les paiements reçus, ni les soldes). Pour chacune, décide si c'est une dépense de l'ENTREPRISE ou une dépense PERSONNELLE, selon ces consignes du dossier :
${regles}
À défaut de consigne : personnel = épicerie, restaurants, vêtements, activités et écoles des enfants, tutorat, école de conduite, gym, pharmacie, essence de la voiture personnelle; intérêts et frais annuels d'une carte personnelle = personnels (non déductibles). Entreprise = logiciels et abonnements professionnels, formation, cellulaire et Internet d'affaires, fournitures, voyages d'affaires (frais de déplacement), selon les consignes ci-dessus qui ont priorité.
Pour chaque transaction : la date (${(()=>{const b=exBornes();return b?`l'exercice va du ${b[0]} au ${b[1]} : choisis l'année qui place la date dans cette période`:`année ${an} si elle n'est pas écrite`})()}), la description telle qu'écrite, le montant en dollars canadiens (positif pour un achat, négatif pour un crédit), "entreprise": true ou false, "incertaine": true si tu n'es pas sûr (voyages, cellulaire, repas, achats en ligne… quand les consignes ne le disent pas), et pour une dépense d'entreprise le compte le plus probable dans ce plan :
${comptes}
Réponds uniquement en JSON : {"lignes":[{"date":"AAAA-MM-JJ","description":"","montant":0.00,"entreprise":true,"incertaine":false,"compte":"numéro"}],"illisible":false}.`}
  const r=await sampleFn.json(prompt,{images:[img],modelTier:'default'});return(r?.lignes||[]).map(l=>({date:toISO(String(l.date||''))||'',desc:String(l.description||'').replace(/\s+/g,' ').trim().slice(0,90),m:Math.round(Number(l.montant||0)*100),acct:PLAN.some(p=>p[0]===String(l.compte))?String(l.compte):'',src:img.name,ok:l.entreprise!==false,perso:l.entreprise===false,doute:!!l.incertaine})).filter(l=>l.m&&l.date)}
async function dpFichiers(files){if(!sampleFn){$('dpMsg').textContent='La lecture des relevés demande l’IA, indisponible ici.';return}if(!C)return;dpInit();const an=+$('dpAn').value||new Date().getFullYear();let bad=[],n=0;
  const imgs=[];for(const f of files){try{imgs.push(...await dpImages(f))}catch(e){bad.push(f.name)}}
  for(const[k,img]of imgs.entries()){$('dpMsg').textContent=`L’IA lit ${img.name} (${k+1}/${imgs.length})…`;
    try{const L=await dpLire(img,an);L.forEach(l=>{if(!DP.some(x=>x.date===l.date&&x.m===l.m&&x.desc===l.desc)){DP.push(l);n++}})}catch(e){console.warn(e);bad.push(img.name)}}
  /* année mal devinée (relevé de décembre lu avec l'année suivante, etc.) : si la date tombe hors des exercices mais qu'un an de moins ou de plus y entre, on corrige */
  let corA=0;DP.forEach(x=>{if(x.date&&!exOf(x.date)){for(const k of[-1,1]){const d=String(+x.date.slice(0,4)+k)+x.date.slice(4);if(exOf(d)){x.date=d;corA++;break}}}if(x.date&&!exOf(x.date))x.hors=true});
  DP.sort((a,b)=>a.date.localeCompare(b.date));
  if(($('dpMode')?.value)==='tout'&&DP.length&&window.ASSISTANT?.amorcer)setTimeout(()=>window.ASSISTANT.amorcer(`[Dépenses perso] J'ai lu ${DP.length} ligne(s) de relevés personnels : ${DP.filter(x=>x.ok).length} gardées comme dépenses de l'entreprise, ${DP.filter(x=>x.doute).length} incertaines (voir DÉPENSES PAYÉES PERSONNELLEMENT dans le contexte). Résume par grandes catégories avec les montants, puis pose-moi ta première question sur ce qui est incertain.`),400);$('dpMsg').textContent=`${n} ligne(s) surlignée(s) trouvée(s) dans ${imgs.length} image(s).${bad.length?' Non lus : '+bad.join(', ')+'.':''} Vérifiez chaque ligne avec l’image avant d’inscrire.${corA?` ${corA} date(s) ramenée(s) dans l’exercice (année corrigée).`:''}${DP.some(x=>x.hors)?' Lignes en rouge : date hors de tout exercice, à vérifier.':''}`;dpRendu()}
function dpRendu(){if(!DP.length){$('dpOut').innerHTML='';return}const tot=DP.filter(x=>x.ok).reduce((s,x)=>s+x.m,0);
  $('dpOut').innerHTML=`<div class="scroll" style="margin-top:10px"><table class="stack"><thead><tr><th></th><th>Date</th><th>Description</th><th class="num">Montant</th><th>Compte de dépense</th><th>Image</th></tr></thead><tbody>
    ${DP.map((x,i)=>`<tr${x.ok?(x.hors?' style="background:#fdecec"':x.doute?' style="background:#fff7e0" title="Incertaine : à confirmer (l’assistant vous pose la question)"':''):' style="opacity:.45"'}><td><input type="checkbox" data-dpok="${i}"${x.ok?' checked':''} style="width:auto"></td><td><input type="date" data-dp="${i}" data-k="date" value="${esc(x.date)}" style="width:145px"></td><td><input data-dp="${i}" data-k="desc" value="${esc(x.desc)}" style="min-width:220px"></td>
      <td class="num"><input data-dp="${i}" data-k="m" value="${(x.m/100).toFixed(2).replace('.',',')}" inputmode="decimal" style="width:100px;text-align:right"></td><td><select data-dp="${i}" data-k="acct"><option value="">— choisir —</option>${OPTS}</select></td><td class="why">${esc(x.src)}</td></tr>`).join('')}
    <tr class="tot"><td></td><td colspan="2">${DP.filter(x=>x.ok).length} dépense(s) retenue(s)</td><td class="num">${fmtN(tot)||'0,00'}</td><td colspan="2"></td></tr></tbody></table></div>
    <div class="row" style="margin-top:10px;gap:8px"><button class="pri" id="dpGo">Inscrire les écritures</button><button class="sm" id="dpVider">Vider la liste</button></div>`;
  DP.forEach((x,i)=>{const s=$('dpOut').querySelector(`select[data-dp="${i}"]`);if(s)s.value=x.acct})}
$('dpFile').onchange=e=>{const f=[...e.target.files];e.target.value='';dpFichiers(f)};dropzone($('dpDrop'),dpFichiers);
$('dpOut').addEventListener('change',e=>{const el=e.target;if(el.dataset.dpok!=null){DP[+el.dataset.dpok].ok=el.checked;dpRendu();return}
  const i=el.dataset.dp;if(i==null)return;const x=DP[+i],k=el.dataset.k;x[k]=k==='m'?cents(el.value):el.value;if(k==='m')dpRendu()});
$('dpOut').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='dpVider'){DP=[];dpRendu();$('dpMsg').textContent='';return}
  if(b.id!=='dpGo')return;const cpt=$('dpCpt').value,qui=$('dpQui').value.trim(),tx=$('dpTx').value==='oui',L=DP.filter(x=>x.ok);
  if(!cpt){$('dpMsg').textContent='Choisissez le compte à créditer (dû à l’actionnaire).';return}if(!qui){$('dpMsg').textContent='Inscrivez le nom de la personne qui a payé.';return}
  const manque=L.filter(x=>!x.acct||!x.date);if(manque.length){$('dpMsg').textContent=`${manque.length} ligne(s) sans compte ou sans date.`;return}
  const ferme=L.filter(x=>lk(x.date));if(ferme.length){$('dpMsg').textContent=`${ferme.length} ligne(s) dans un exercice fermé : rouvrez-le d’abord.`;return}
  if(tx&&(!C.tpsA||!C.tvqA)){$('dpMsg').textContent='Comptes de TPS et TVQ à recevoir introuvables dans les paramètres.';return}
  if(b.disabled)return;b.disabled=true;
  /* l'autre personne dans le nom du compte (ex. « … - Yanick » pour Pira) : on demande */
  {const nm=norm(accName(cpt)),q=norm(qui).split(' ')[0];const autre=PLAN.some(([n,t])=>n!==cpt&&/^2/.test(n)&&norm(t).includes(q))&&!nm.includes(q);if(autre&&!confirm(`Le compte ${cpt} « ${accName(cpt)} » ne semble pas être celui de ${qui}. Inscrire quand même?`)){b.disabled=false;return}}
  await loadJe();let n=0,dbl=0;const vus=new Set();
  for(const x of L){const desc=`Payé par ${qui} — ${x.desc}`.slice(0,120);
    const cle=x.date+'|'+desc+'|'+x.m;if(vus.has(cle)||JE.some(j=>j.ref==='DP'&&j.date===x.date&&j.desc===desc&&(j.lines||[]).some(l=>/^2/.test(l.a)&&(l.c||0)-(l.d||0)===x.m))){dbl++;continue}vus.add(cle);
    const neg=x.m<0,m=Math.abs(x.m);let lines;
    if(tx){const ht=Math.round(m/1.14975),tps=Math.round(ht*0.05),tvq=m-ht-tps;lines=[{a:x.acct,d:ht,c:0},{a:C.tpsA,d:tps,c:0},{a:C.tvqA,d:tvq,c:0},{a:cpt,d:0,c:m}]}
    else lines=[{a:x.acct,d:m,c:0},{a:cpt,d:0,c:m}];
    if(neg)lines=lines.map(l=>({a:l.a,d:l.c,c:l.d}));
    const doc={date:x.date,ref:'DP',desc,type:'je',ex:exOf(x.date),lines,updated:new Date().toISOString()};
    try{if(local){LOCAL.je=LOCAL.je||{};LOCAL.je[C.id+'/j'+Date.now()+n]=doc}else await(await jeCol()).doc().set(doc);n++}catch(err){}}
  audit('Dépenses payées personnellement',`${n} écriture(s), ${qui}, au compte ${cpt}`);C.dpCpt=cpt;C.dpQui=qui;saveClient();
  b.disabled=false;DP=[];dpRendu();LED=null;JE=null;renderJe();dpLots();$('dpMsg').textContent=`✓ ${n} écriture(s) inscrite(s) au crédit du compte ${cpt}.${dbl?` ${dbl} déjà inscrite(s), ignorée(s).`:''}`});

/* écritures « Payé par … » déjà inscrites : par personne et compte, pour vérifier ou retirer un lot (doublons, mauvais compte, mauvaise année) */
async function dpLots(){const el=$('dpLots');if(!el||!C)return;await loadJe();const G=new Map();
  JE.filter(j=>j.ref==='DP').forEach(j=>{const qui=(j.desc.match(/^Payé par (.+?) —/)||[])[1]||'?',cpt=(j.lines||[]).find(l=>/^2/.test(l.a)&&(l.c||l.d))?.a||'?',k=qui+'|'+cpt;const g=G.get(k)||{qui,cpt,n:0,t:0,min:'9',max:'0',ids:[],cles:new Map()};g.n++;g.t+=(j.lines||[]).filter(l=>l.a===cpt).reduce((a,l)=>a+(l.c||0)-(l.d||0),0);if(j.date<g.min)g.min=j.date;if(j.date>g.max)g.max=j.date;g.ids.push(j.id);const c=j.date+'|'+j.desc+'|'+JSON.stringify(j.lines);g.cles.set(c,(g.cles.get(c)||0)+1);G.set(k,g)});
  if(!G.size){el.innerHTML='';return}
  el.innerHTML=`<h3 style="margin:16px 0 6px">Déjà inscrites</h3><div class="scroll"><table class="stack"><thead><tr><th>Payées par</th><th>Compte crédité</th><th class="num">Écritures</th><th>Du</th><th>Au</th><th class="num">Total</th><th></th></tr></thead><tbody>${[...G.values()].map(g=>{const dbl=[...g.cles.values()].reduce((a,v)=>a+v-1,0);const hors=JE.filter(j=>g.ids.includes(j.id)&&!exOf(j.date)).length;return`<tr><td>${esc(g.qui)}</td><td>${esc(g.cpt)} ${esc(accName(g.cpt))}</td><td class="num">${g.n}${dbl?`<div class="why" style="color:var(--claret)">${dbl} en double</div>`:''}${hors?`<div class="why" style="color:var(--claret)">${hors} hors exercice</div>`:''}</td><td>${esc(g.min)}</td><td>${esc(g.max)}</td><td class="num">${fmtN(g.t)}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap">${dbl?`<button class="sm" data-dpdbl="${esc(g.qui+'|'+g.cpt)}">Retirer les doublons</button>`:''}<button class="sm danger" data-dplot="${esc(g.qui+'|'+g.cpt)}">Supprimer le lot</button></div></td></tr>`}).join('')}</tbody></table></div>`;
  el.querySelectorAll('[data-dplot],[data-dpdbl]').forEach(b=>b.onclick=async()=>{const k=b.dataset.dplot||b.dataset.dpdbl,g=G.get(k);if(!g)return;const seuls=!!b.dataset.dpdbl;
    let ids=g.ids;if(seuls){const vus=new Set();ids=[];JE.filter(j=>g.ids.includes(j.id)).sort((a,b)=>a.id.localeCompare(b.id)).forEach(j=>{const c=j.date+'|'+j.desc+'|'+JSON.stringify(j.lines);if(vus.has(c))ids.push(j.id);else vus.add(c)})}
    if(JE.some(j=>ids.includes(j.id)&&lk(j.date))){showToast('Des écritures sont dans un exercice fermé : rouvrez-le d’abord.');return}
    if(!confirm(seuls?`Retirer ${ids.length} écriture(s) en double (payées par ${g.qui}, compte ${g.cpt})?`:`Supprimer les ${ids.length} écriture(s) payées par ${g.qui} au compte ${g.cpt} (${fmtN(g.t)} $)? Vous pourrez verser les relevés de nouveau.`))return;
    b.disabled=true;for(const id of ids){try{if(local)delete LOCAL.je[C.id+'/'+id];else await(await jeCol()).doc(id).delete()}catch(e){}}
    audit(seuls?'Doublons retirés (dépenses payées personnellement)':'Lot supprimé (dépenses payées personnellement)',`${ids.length} écriture(s), ${g.qui}, compte ${g.cpt}`);JE=null;LED=null;await dpLots();renderJe&&renderJe()})}
$('dpPanel').addEventListener('toggle',()=>{if($('dpPanel').open)dpLots()});
