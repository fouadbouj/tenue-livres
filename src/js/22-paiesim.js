/* ---------- simulation de paie : mêmes formules et taux que le journal de paie, sans rien inscrire au dossier ---------- */
let PSIM=null;
const psLire=()=>{try{return JSON.parse(localStorage.getItem('paieSim')||'null')}catch(_){return null}},psEcrire=v=>{try{localStorage.setItem('paieSim',JSON.stringify(v))}catch(_){}};
function psDef(){const y=new Date().getFullYear(),ys=Object.keys(PR).map(Number),an=ys.includes(y)?y:Math.max(...ys);const S=C?.paie||{};
  return{y:an,f:26,d:psPremier(an,26),fss:String(S.fss??1.65).replace('.',','),cn:S.cnesst?String(S.cnesst).replace('.',','):'',L:[{nom:'',mode:'annuel',m:'',h:'40',act:false}]}}
function psPremier(y,f){if(f===12)return`${y}-01-31`;if(f===24)return`${y}-01-15`;const d=new Date(Date.UTC(y,0,1));while(d.getUTCDay()!==5)d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)} /* premier vendredi de janvier */
function psUI(){if(!PSIM)PSIM=psLire()||psDef();const P=PSIM;
  $('psY').innerHTML=Object.keys(PR).sort().map(y=>`<option${+y===+P.y?' selected':''}>${y}</option>`).join('');$('psF').value=String(P.f);$('psD').value=P.d;$('psFss').value=P.fss;$('psCn').value=P.cn;
  $('psL').innerHTML=P.L.map((x,i)=>`<tr><td><input data-ps="${i}" data-k="nom" value="${esc(x.nom)}" placeholder="Nom" style="min-width:150px"></td>
    <td><select data-ps="${i}" data-k="mode"><option value="annuel"${x.mode==='annuel'?' selected':''}>Salaire annuel</option><option value="horaire"${x.mode==='horaire'?' selected':''}>Taux horaire</option><option value="paie"${x.mode==='paie'?' selected':''}>Montant par paie</option></select></td>
    <td><input data-ps="${i}" data-k="m" value="${esc(x.m)}" inputmode="decimal" placeholder="${x.mode==='horaire'?'$ / heure':x.mode==='paie'?'$ par paie':'$ par année'}" style="width:120px"></td>
    <td>${x.mode==='horaire'?`<input data-ps="${i}" data-k="h" value="${esc(x.h)}" inputmode="decimal" style="width:80px">`:'<span class="note">—</span>'}</td>
    <td><input type="checkbox" data-ps="${i}" data-k="act"${x.act?' checked':''} style="width:auto"></td>
    <td>${P.L.length>1?`<button class="sm danger" data-psx="${i}">Retirer</button>`:''}</td></tr>`).join('')}
function psLireUI(){const P=PSIM;P.y=+$('psY').value;P.f=+$('psF').value;P.d=$('psD').value||psPremier(P.y,P.f);P.fss=$('psFss').value;P.cn=$('psCn').value;
  $('psL').querySelectorAll('[data-ps]').forEach(el=>{const x=P.L[+el.dataset.ps];x[el.dataset.k]=el.type==='checkbox'?el.checked:el.value});psEcrire(P)}
/* brut d'une paie (en cents) selon le mode */
/* salaire annuel : réparti sur le nombre réel de paies de l'année (26 ou 27 aux deux semaines, par exemple) pour que le total de l'année corresponde */
const psBrut=(x,f,n)=>x.mode==='horaire'?Math.round(num(x.m)*num(x.h)*52/f*100):x.mode==='paie'?mt(x.m):Math.round(num(x.m)/(n||f)*100);
function psCalcul(){const P=PSIM,f=P.f,fss=num(P.fss),cn=num(P.cn),dates=[];let d=P.d;
  if(!d||d.slice(0,4)!==String(P.y))d=psPremier(P.y,f);
  while(d.slice(0,4)===String(P.y)&&dates.length<f+2){dates.push(d);d=payNext(d,f)}
  const sauve=PAY;const sim=[];PAY=sim;const res=[];
  try{P.L.forEach((x,i)=>{const b=psBrut(x,f,dates.length);if(!b)return;const emp={id:'sim'+i,freq:f,act:!!x.act},R=[];
    for(const dt of dates){const c=payCalc(emp,dt,b);c.fss=Math.round(c.brut*fss/100);c.cnesst=Math.round(c.brut*cn/100);c.emp=c.eRrq+c.eRqap+c.eAe+c.fss+c.cnt+c.cnesst;
      sim.push({emp:emp.id,date:dt,c});R.push({date:dt,c})}
    res.push({x,nom:x.nom||`Personne ${i+1}`,R})})}finally{PAY=sauve}
  return{dates,res}}
const psS=(R,k)=>R.reduce((s,r)=>s+(typeof k==='function'?k(r.c):r.c[k]),0);
const psRQ=c=>c.impQ+c.rrq+c.rrq2+c.eRrq+c.rqap+c.eRqap+c.fss+c.cnesst,psARC=c=>c.impF+c.ae+c.eAe;
function psRendu(){const{dates,res}=psCalcul(),P=PSIM;if(!res.length){$('psOut').innerHTML='<p class="msg">Inscrivez au moins une rémunération.</p>';return}
  const f$=c=>fmtN(c)||'0,00',FR={52:'hebdomadaire',26:'aux deux semaines',24:'bimensuelle',12:'mensuelle'}[P.f];
  /* 1. une paie type (la première) par personne */
  const t1=`<h3 style="margin:18px 0 6px">Une paie ${FR}, par personne</h3><p class="note" style="margin:0 0 6px">Première paie de l’année. Le RRQ, le RQAP et l’AE s’arrêtent quand le maximum annuel est atteint : les dernières paies d’un haut salaire peuvent donner un net plus élevé.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Personne</th><th class="num">Brut</th><th class="num">Impôt fédéral</th><th class="num">Impôt du Québec</th><th class="num">RRQ</th><th class="num">RQAP</th><th class="num">AE</th><th class="num">Net</th><th class="num">Coût employeur en plus</th></tr></thead><tbody>
    ${res.map(r=>{const c=r.R[0].c;return`<tr><td><strong>${esc(r.nom)}</strong></td><td class="num">${f$(c.brut)}</td><td class="num">${f$(c.impF)}</td><td class="num">${f$(c.impQ)}</td><td class="num">${f$(c.rrq+c.rrq2)}</td><td class="num">${f$(c.rqap)}</td><td class="num">${f$(c.ae)}</td><td class="num"><strong>${f$(c.net)}</strong></td><td class="num">${f$(c.emp)}</td></tr>`}).join('')}</tbody></table></div>`;
  /* 2. l'année par personne */
  const tot=res.map(r=>({nom:r.nom,brut:psS(r.R,'brut'),ded:psS(r.R,'ded'),net:psS(r.R,'net'),emp:psS(r.R,'emp'),cnt:psS(r.R,'cnt')}));const T=k=>tot.reduce((s,x)=>s+x[k],0);
  const t2=`<h3 style="margin:18px 0 6px">L’année ${P.y} (${dates.length} paies)</h3><div class="scroll"><table class="stack"><thead><tr><th>Personne</th><th class="num">Salaire brut</th><th class="num">Retenues sur la paie</th><th class="num">Net reçu</th><th class="num">Cotisations de l’employeur</th><th class="num">Coût total pour l’employeur</th></tr></thead><tbody>
    ${tot.map(x=>`<tr><td><strong>${esc(x.nom)}</strong></td><td class="num">${f$(x.brut)}</td><td class="num">${f$(x.ded)}</td><td class="num">${f$(x.net)}</td><td class="num">${f$(x.emp)}</td><td class="num"><strong>${f$(x.brut+x.emp)}</strong></td></tr>`).join('')}
    <tr class="tot"><td>Total</td><td class="num">${f$(T('brut'))}</td><td class="num">${f$(T('ded'))}</td><td class="num">${f$(T('net'))}</td><td class="num">${f$(T('emp'))}</td><td class="num">${f$(T('brut')+T('emp'))}</td></tr></tbody></table></div>`;
  /* 3. les remises mois par mois (selon la date de paie) */
  const M=[...Array(12)].map((_,m)=>{const L=res.flatMap(r=>r.R.filter(x=>+x.date.slice(5,7)===m+1));return{m,n:new Set(L.map(x=>x.date)).size,brut:psS(L,'brut'),rq:psS(L,psRQ),arc:psS(L,psARC),net:psS(L,'net')}});
  const nomM=m=>new Date(Date.UTC(2000,m,1)).toLocaleDateString('fr-CA',{month:'long',timeZone:'UTC'}),suiv=m=>m===11?`15 janvier ${P.y+1}`:`15 ${nomM(m+1)}`;
  const cntT=T('cnt');
  const t3=`<h3 style="margin:18px 0 6px">DAS à remettre chaque mois</h3><p class="note" style="margin:0 0 6px">Pour un remettant mensuel : les sommes des paies d’un mois se remettent au plus tard le 15 du mois suivant. Revenu Québec : impôt du Québec, RRQ, RQAP (employé et employeur), FSS et CNESST. ARC : impôt fédéral et assurance-emploi (employé et employeur).</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Mois des paies</th><th class="num">Paies</th><th class="num">Salaires bruts</th><th class="num">Revenu Québec</th><th class="num">ARC</th><th class="num">Total des DAS</th><th>À remettre au plus tard le</th></tr></thead><tbody>
    ${M.map(x=>`<tr><td style="text-transform:capitalize">${nomM(x.m)}</td><td class="num">${x.n}</td><td class="num">${f$(x.brut)}</td><td class="num">${f$(x.rq)}</td><td class="num">${f$(x.arc)}</td><td class="num"><strong>${f$(x.rq+x.arc)}</strong></td><td>${suiv(x.m)}</td></tr>`).join('')}
    <tr class="tot"><td>Année</td><td class="num">${dates.length}</td><td class="num">${f$(M.reduce((s,x)=>s+x.brut,0))}</td><td class="num">${f$(M.reduce((s,x)=>s+x.rq,0))}</td><td class="num">${f$(M.reduce((s,x)=>s+x.arc,0))}</td><td class="num">${f$(M.reduce((s,x)=>s+x.rq+x.arc,0))}</td><td></td></tr></tbody></table></div>
    <p class="note">En plus : cotisation aux normes du travail (CNT) de ${f$(cntT)} $, payée une fois par année avec le sommaire des relevés 1 (fin février ${P.y+1}).${num(P.cn)?'':' La CNESST n’est pas incluse : inscrivez le taux de l’employeur pour l’ajouter.'}</p>`;
  $('psOut').innerHTML=`<div id="psRes">${t1}${t2}${t3}</div><div class="row" style="margin-top:12px;gap:8px"><button class="sm" id="psCopy">Copier les tableaux (Excel)</button><button class="sm" id="psPrint">Imprimer ou enregistrer en PDF</button><span class="msg" id="psMsg"></span></div>`}
$('pySim').addEventListener('toggle',()=>{if($('pySim').open)psUI()});
$('pySim').addEventListener('change',e=>{if(!PSIM)return;const el=e.target;if(el.id==='psF'||el.id==='psY'){PSIM.y=+$('psY').value;PSIM.f=+$('psF').value;$('psD').value=psPremier(PSIM.y,PSIM.f)}psLireUI();if(el.dataset.k==='mode')psUI()});
$('pySim').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!PSIM)return;psLireUI();
  if(b.id==='psAdd'){PSIM.L.push({nom:'',mode:'annuel',m:'',h:'40',act:false});psEcrire(PSIM);psUI();return}
  if(b.dataset.psx){PSIM.L.splice(+b.dataset.psx,1);psEcrire(PSIM);psUI();return}
  if(b.id==='psImp'){const E=C?.emp||[];if(!E.length){$('psOut').innerHTML='<p class="msg">Aucun employé dans ce dossier.</p>';return}
    PSIM.L=E.map(x=>{const m=modeOf(x);return m==='horaire'?{nom:x.nom,mode:'horaire',m:((x.taux||0)/100).toFixed(2).replace('.',','),h:String(Math.round(num(x.heures)*(+x.freq||26)/52*10)/10||40).replace('.',','),act:!!x.act}
      :m==='annuel'?{nom:x.nom,mode:'annuel',m:String(x.an||'').replace('.',','),h:'',act:!!x.act}:{nom:x.nom,mode:'paie',m:((x.def||0)/100).toFixed(2).replace('.',','),h:'',act:!!x.act}});
    if(E[0]?.freq&&[52,26,24,12].includes(+E[0].freq)){PSIM.f=+E[0].freq;PSIM.d=psPremier(PSIM.y,PSIM.f)}psEcrire(PSIM);psUI();return}
  if(b.id==='psGo'){psRendu();return}
  if(b.id==='psCopy'){const t=[...$('psRes').querySelectorAll('h3,table')].map(el=>el.tagName==='H3'?el.textContent:[...el.rows].map(r=>[...r.cells].map(c=>c.textContent.trim()).join('\t')).join('\n')).join('\n\n');
    try{await navigator.clipboard.writeText(t);$('psMsg').textContent='✓ Copié : collez dans Excel.'}catch(_){$('psMsg').textContent='Copie impossible dans ce navigateur.'}return}
  if(b.id==='psPrint'){const w=window.open('','_blank');if(!w)return;const P=PSIM;
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Simulation de paie ${P.y}${C?.nom?' — '+esc(C.nom):''}</title><style>body{font-family:Arial,sans-serif;font-size:12px;color:#0b1626;margin:24px}h1{font-size:18px;margin:0}h3{font-size:14px;margin:18px 0 6px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left}.num{text-align:right}.tot td{font-weight:bold;border-top:2px solid #0b1626}.note{color:#555;font-size:11px}</style></head><body>
      <h1>Simulation de paie ${P.y}${C?.nom?' — '+esc(C.nom):''}</h1><p class="note">Boujrad CPA Inc. · Estimation selon les taux ${P.y}, à titre indicatif. Hypothèses : montants personnels de base seulement, FSS ${esc(P.fss)} %, CNESST ${esc(P.cn||'non incluse')}${P.cn?' %':''}.</p>${$('psRes').innerHTML}<script>print()<\/script></body></html>`);w.document.close()}});
