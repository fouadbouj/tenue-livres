/* ---------- dépenses de l'entreprise payées personnellement par un actionnaire ----------
   Relevés personnels (photos ou PDF) : l'IA ne lit que les lignes surlignées; on vérifie, puis chaque dépense devient une écriture :
   Dt dépense (et TPS/TVQ si réclamées) / Ct compte dû à l'actionnaire. */
let DP=[];
function dpInit(){$('dpCpt').innerHTML='<option value="">— choisir —</option>'+OPTS;const v=C?.dpCpt||findAcc(/AVANCES? (DE L.?|DES |D.?UN )?ACTIONNAIRES?|DU A (UN |L.?)?ACTIONNAIRES?|COMPTE COURANT.*ACTIONNAIRE|ACTIONNAIRE|PRETS? DES? PROPRIETAIRES?|PROPRIETAIRE/);if(v)$('dpCpt').value=v;
  if(!$('dpAn').value){const f=C?.exFin||'';$('dpAn').value=(f||new Date().toISOString()).slice(0,4)}if(!$('dpQui').value&&C?.dpQui)$('dpQui').value=C.dpQui}
$('dpPanel').addEventListener('toggle',()=>{if($('dpPanel').open)dpInit()});
$('dpQui').addEventListener('change',()=>{const q=norm($('dpQui').value).split(' ')[0];if(q.length<3)return;const p=PLAN.find(([n,t])=>/^2/.test(n)&&/ACTIONNAIRE|PROPRIETAIRE|AVANCE|PRET/.test(norm(t))&&norm(t).includes(q));if(p)$('dpCpt').value=p[0]});
/* un PDF devient une image par page (les surlignages ne sont pas dans le texte) */
async function dpImages(f){if(!/\.pdf$/i.test(f.name))return[f];await pdfPages(f).catch(()=>null);const doc=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise,L=[];
  for(let i=1;i<=Math.min(doc.numPages,12);i++){const pg=await doc.getPage(i),vp=pg.getViewport({scale:2}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
    const b=await new Promise(ok=>cv.toBlob(ok,'image/jpeg',0.85));L.push(new File([b],`${f.name} p${i}.jpg`,{type:'image/jpeg'}))}return L}
async function dpLire(img,an){const comptes=PLAN.filter(([n,t])=>/^[5-9]/.test(n)&&!isHeader(n,t)).map(p=>p.join(' ')).join('\n');
  const prompt=`Image d'un relevé bancaire ou de carte de crédit PERSONNEL d'un actionnaire de l'entreprise « ${C.nom} » (Québec). Certaines lignes sont MARQUÉES : surlignées (fond jaune ou d'une autre couleur) ou encadrées d'un trait de couleur. Ce sont des dépenses de l'entreprise.
Relève UNIQUEMENT les lignes marquées. Ignore toutes les lignes non marquées, même si elles ressemblent à des dépenses d'affaires.
Pour chaque ligne marquée (une transaction peut s'étendre sur deux lignes de texte) : la date de transaction (année ${an} si elle n'est pas écrite; si le relevé chevauche deux années, déduis-la), la description telle qu'écrite, le montant en dollars canadiens tel qu'il apparaît dans la colonne du montant (positif pour un achat, négatif si c'est un crédit ou un remboursement marqué CR ou « - »), et le compte de dépense le plus probable dans ce plan :
${comptes}
Réponds uniquement en JSON : {"lignes":[{"date":"AAAA-MM-JJ","description":"","montant":0.00,"compte":"numéro"}],"illisible":false}. S'il n'y a aucune ligne marquée, réponds {"lignes":[]}.`;
  const r=await sampleFn.json(prompt,{images:[img],modelTier:'default'});return(r?.lignes||[]).map(l=>({date:toISO(String(l.date||''))||'',desc:String(l.description||'').replace(/\s+/g,' ').trim().slice(0,90),m:Math.round(Number(l.montant||0)*100),acct:PLAN.some(p=>p[0]===String(l.compte))?String(l.compte):'',src:img.name,ok:true})).filter(l=>l.m&&l.date)}
async function dpFichiers(files){if(!sampleFn){$('dpMsg').textContent='La lecture des relevés demande l’IA, indisponible ici.';return}if(!C)return;dpInit();const an=+$('dpAn').value||new Date().getFullYear();let bad=[],n=0;
  const imgs=[];for(const f of files){try{imgs.push(...await dpImages(f))}catch(e){bad.push(f.name)}}
  for(const[k,img]of imgs.entries()){$('dpMsg').textContent=`L’IA lit ${img.name} (${k+1}/${imgs.length})…`;
    try{const L=await dpLire(img,an);L.forEach(l=>{if(!DP.some(x=>x.date===l.date&&x.m===l.m&&x.desc===l.desc)){DP.push(l);n++}})}catch(e){bad.push(img.name)}}
  DP.sort((a,b)=>a.date.localeCompare(b.date));$('dpMsg').textContent=`${n} ligne(s) surlignée(s) trouvée(s) dans ${imgs.length} image(s).${bad.length?' Non lus : '+bad.join(', ')+'.':''} Vérifiez chaque ligne avec l’image avant d’inscrire.`;dpRendu()}
function dpRendu(){if(!DP.length){$('dpOut').innerHTML='';return}const tot=DP.filter(x=>x.ok).reduce((s,x)=>s+x.m,0);
  $('dpOut').innerHTML=`<div class="scroll" style="margin-top:10px"><table class="stack"><thead><tr><th></th><th>Date</th><th>Description</th><th class="num">Montant</th><th>Compte de dépense</th><th>Image</th></tr></thead><tbody>
    ${DP.map((x,i)=>`<tr${x.ok?'':' style="opacity:.45"'}><td><input type="checkbox" data-dpok="${i}"${x.ok?' checked':''} style="width:auto"></td><td><input type="date" data-dp="${i}" data-k="date" value="${esc(x.date)}" style="width:145px"></td><td><input data-dp="${i}" data-k="desc" value="${esc(x.desc)}" style="min-width:220px"></td>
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
  await loadJe();b.disabled=true;let n=0,dbl=0;
  for(const x of L){const desc=`Payé par ${qui} — ${x.desc}`.slice(0,120);
    if(JE.some(j=>j.date===x.date&&j.desc===desc&&(j.lines||[]).some(l=>l.a===cpt&&(l.c||0)-(l.d||0)===x.m))){dbl++;continue}
    const neg=x.m<0,m=Math.abs(x.m);let lines;
    if(tx){const ht=Math.round(m/1.14975),tps=Math.round(ht*0.05),tvq=m-ht-tps;lines=[{a:x.acct,d:ht,c:0},{a:C.tpsA,d:tps,c:0},{a:C.tvqA,d:tvq,c:0},{a:cpt,d:0,c:m}]}
    else lines=[{a:x.acct,d:m,c:0},{a:cpt,d:0,c:m}];
    if(neg)lines=lines.map(l=>({a:l.a,d:l.c,c:l.d}));
    const doc={date:x.date,ref:'DP',desc,type:'je',ex:exOf(x.date),lines,updated:new Date().toISOString()};
    try{if(local){LOCAL.je=LOCAL.je||{};LOCAL.je[C.id+'/j'+Date.now()+n]=doc}else await(await jeCol()).doc().set(doc);n++}catch(err){}}
  audit('Dépenses payées personnellement',`${n} écriture(s), ${qui}, au compte ${cpt}`);C.dpCpt=cpt;C.dpQui=qui;saveClient();
  b.disabled=false;DP=[];dpRendu();LED=null;renderJe();$('dpMsg').textContent=`✓ ${n} écriture(s) inscrite(s) au crédit du compte ${cpt}.${dbl?` ${dbl} déjà inscrite(s), ignorée(s).`:''}`});
