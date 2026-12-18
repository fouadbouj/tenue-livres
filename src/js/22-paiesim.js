/* ---------- simulation de paie : mêmes formules et taux que le journal de paie, sans rien inscrire au dossier ---------- */
/* chaque personne a sa rémunération, sa fréquence, sa première paie et son exemption d'AE; le brut peut être calculé à partir du net voulu */
let PSIM=null;
const PSF={52:'Hebdomadaire',26:'Aux deux semaines',24:'Bimensuelle',12:'Mensuelle'};
/* une simulation par dossier : changer de client repart de la sienne (ou d'une simulation vide) */
const psCle=()=>'paieSim:'+(C?.id||'aucun');
const psLire=()=>{try{return JSON.parse(localStorage.getItem(psCle())||'null')}catch(_){return null}},psEcrire=v=>{try{localStorage.setItem(psCle(),JSON.stringify(v))}catch(_){}};
try{localStorage.removeItem('paieSim')}catch(_){}
function psPremier(y,f){if(f===12)return`${y}-01-31`;if(f===24)return`${y}-01-15`;const j=PSIM?.j;if(j&&j.slice(0,4)===String(y))return j;const d=new Date(Date.UTC(y,0,1));while(d.getUTCDay()!==5)d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)} /* premier vendredi de janvier */
const psLigne=(y,f=26)=>({nom:'',mode:'annuel',m:'',h:'40',f,mois:1,act:false});
const MOISL=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
function psDef(){const y=new Date().getFullYear(),ys=Object.keys(PR).map(Number),an=ys.includes(y)?y:Math.max(...ys);const S=C?.paie||{};
  return{y:an,fss:String(S.fss??1.65).replace('.',','),cn:S.cnesst?String(S.cnesst).replace('.',','):'',L:[psLigne(an)]}}
/* anciennes simulations (fréquence et première paie communes) : reprises pour chaque personne */
function psMigrer(P){P.L=(P.L||[]).map(x=>{const d=x.d||P.d;const o={...psLigne(P.y,+P.f||26),...x,f:+(x.f||P.f||26)};if(!x.mois)o.mois=d?+d.slice(5,7):1;delete o.d;return o});delete P.f;delete P.d;return P}
function psUI(){if(PSIM&&PSIM._c!==(C?.id||''))PSIM=null;if(!PSIM){PSIM=psMigrer(psLire()||psDef());PSIM._c=C?.id||''}const P=PSIM;
  $('psY').innerHTML=Object.keys(PR).sort().map(y=>`<option${+y===+P.y?' selected':''}>${y}</option>`).join('');$('psFss').value=P.fss;$('psJ').value=P.j||psPremier(P.y,26);$('psCn').value=P.cn;
  const ph={annuel:'$ par année',horaire:'$ / heure',paie:'brut par paie',net:'net par paie'};
  $('psL').innerHTML=P.L.map((x,i)=>`<tr><td><input data-ps="${i}" data-k="nom" value="${esc(x.nom)}" placeholder="Nom" style="min-width:130px"></td>
    <td><select data-ps="${i}" data-k="mode"><option value="annuel"${x.mode==='annuel'?' selected':''}>Salaire annuel</option><option value="horaire"${x.mode==='horaire'?' selected':''}>Taux horaire</option><option value="paie"${x.mode==='paie'?' selected':''}>Brut par paie</option><option value="net"${x.mode==='net'?' selected':''}>Net voulu par paie</option></select></td>
    <td><input data-ps="${i}" data-k="m" value="${esc(x.m)}" inputmode="decimal" placeholder="${ph[x.mode]||''}" style="width:110px"><div class="why" data-psv="${i}">${psVoir(x)}</div></td>
    <td>${x.mode==='horaire'?`<input data-ps="${i}" data-k="h" value="${esc(x.h)}" inputmode="decimal" style="width:70px">`:'<span class="note">—</span>'}</td>
    <td><select data-ps="${i}" data-k="f">${[52,26,24,12].map(f=>`<option value="${f}"${+x.f===f?' selected':''}>${PSF[f]}</option>`).join('')}</select></td>
    <td><select data-ps="${i}" data-k="mois" title="Mois de la première paie : les paies suivent ensuite le calendrier de la fréquence">${MOISL.map((m,k)=>`<option value="${k+1}"${+x.mois===k+1?' selected':''}>${k===0?'Toute l’année':'dès '+m}</option>`).join('')}</select></td>
    <td><input type="checkbox" data-ps="${i}" data-k="act"${x.act?' checked':''} style="width:auto"></td>
    <td>${P.L.length>1?`<button class="sm danger" data-psx="${i}">Retirer</button>`:''}</td></tr>`).join('')}
function psLireUI(){const P=PSIM;P.y=+$('psY').value;P.j=$('psJ').value&&$('psJ').value.slice(0,4)===String(P.y)?$('psJ').value:'';P.fss=$('psFss').value;P.cn=$('psCn').value;
  $('psL').querySelectorAll('[data-ps]').forEach(el=>{const x=P.L[+el.dataset.ps];if(!x)return;const k=el.dataset.k;x[k]=el.type==='checkbox'?el.checked:k==='f'||k==='mois'?+el.value:el.value});psEcrire(P);P.L.forEach((x,i)=>{const v=$('psL').querySelector(`[data-psv="${i}"]`);if(v)v.textContent=psVoir(x)})}
/* ce que le montant inscrit veut dire, en clair */
function psVoir(x){const f=+x.f||26,per={52:'chaque semaine',26:'aux deux semaines',24:'deux fois par mois',12:'chaque mois'}[f],n=num(x.m);if(!n)return'';const $$=v=>new Intl.NumberFormat('fr-CA',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v)+' $';
  if(x.mode==='annuel')return`≈ ${$$(n/f)} brut ${per}`;if(x.mode==='horaire')return num(x.h)?`≈ ${$$(n*num(x.h)*52/f)} brut ${per}`:'inscrire les heures';if(x.mode==='net')return`${$$(n)} net ${per} · ≈ ${$$(n*f)} net par année`;return`${$$(n)} brut ${per} · ${$$(n*f)} par année`}
/* dates de paie d'une personne dans l'année : de sa première paie au 31 décembre */
function psDates(mois,f,y){const L=[];let d=psPremier(y,f);while(d.slice(0,4)===String(y)&&L.length<f+2){if(+d.slice(5,7)>=(+mois||1))L.push(d);d=payNext(d,f)}return L}
/* brut d'une paie (en cents) : un salaire annuel est réparti sur les paies d'une année complète */
const psBrut=(x,f,nAn)=>x.mode==='horaire'?Math.round(num(x.m)*num(x.h)*52/f*100):x.mode==='paie'?mt(x.m):Math.round(num(x.m)/(nAn||f)*100);
/* brut qui donne le net voulu (recherche par dichotomie : le net augmente avec le brut) */
function psBrutDuNet(emp,dt,net){let lo=net,hi=Math.max(net*3,net+100000);for(let k=0;k<50&&hi-lo>1;k++){const mid=Math.round((lo+hi)/2);if(payCalc(emp,dt,mid).net<net)lo=mid;else hi=mid}return hi}
function psCalcul(){const P=PSIM,fss=num(P.fss),cn=num(P.cn);const sauve=PAY;const sim=[];PAY=sim;const res=[];
  try{P.L.forEach((x,i)=>{const f=+x.f||26,dates=psDates(x.mois,f,P.y),nAn=psDates(1,f,P.y).length,emp={id:'sim'+i,freq:f,act:!!x.act},R=[];
    const fixe=x.mode==='net'?0:psBrut(x,f,nAn),netV=x.mode==='net'?mt(x.m):0;if(!fixe&&!netV)return;
    for(const dt of dates){const b=x.mode==='net'?psBrutDuNet(emp,dt,netV):fixe,c=payCalc(emp,dt,b);c.fss=Math.round(c.brut*fss/100);c.cnesst=Math.round(c.brut*cn/100);c.emp=c.eRrq+c.eRqap+c.eAe+c.fss+c.cnt+c.cnesst;
      sim.push({emp:emp.id,date:dt,c});R.push({date:dt,c})}
    res.push({x,f,nom:x.nom||`Personne ${i+1}`,R})})}finally{PAY=sauve}
  return{res}}
const psS=(R,k)=>R.reduce((s,r)=>s+(typeof k==='function'?k(r.c):r.c[k]),0);
const psRQ=c=>c.impQ+c.rrq+c.rrq2+c.eRrq+c.rqap+c.eRqap+c.fss+c.cnesst,psARC=c=>c.impF+c.ae+c.eAe;
function psRendu(){const{res}=psCalcul(),P=PSIM;const vides=res.filter(r=>!r.R.length);res.splice(0,res.length,...res.filter(r=>r.R.length));if(!res.length){$('psOut').innerHTML='<p class="msg">Inscrivez au moins une rémunération.</p>';return}
  const f$=c=>fmtN(c)||'0,00',dl=d=>new Date(d+'T12:00:00').toLocaleDateString('fr-CA',{day:'numeric',month:'short'});
  /* 1. une paie type (la première) par personne */
  const t1=`<h3 style="margin:18px 0 6px">Une paie type, par personne</h3>${vides.length?`<p class="msg">Aucune paie en ${P.y} pour : ${vides.map(r=>esc(r.nom)).join(', ')}.</p>`:''}<p class="note" style="margin:0 0 6px">Première paie de chaque personne. Le RRQ, le RQAP et l’AE s’arrêtent quand le maximum annuel est atteint : plus tard dans l’année, le net d’un haut salaire augmente (ou, pour un net voulu, le brut baisse).</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Personne</th><th>Fréquence</th><th class="num">Brut</th><th class="num">Impôt fédéral</th><th class="num">Impôt du Québec</th><th class="num">RRQ</th><th class="num">RQAP</th><th class="num">AE</th><th class="num">Net</th><th class="num">Coût employeur en plus</th></tr></thead><tbody>
    ${res.map(r=>{const c=r.R[0].c;return`<tr><td><strong>${esc(r.nom)}</strong>${r.x.mode==='net'?'<div class="why">brut calculé à partir du net</div>':''}</td><td>${PSF[r.f]}</td><td class="num">${f$(c.brut)}</td><td class="num">${f$(c.impF)}</td><td class="num">${f$(c.impQ)}</td><td class="num">${f$(c.rrq+c.rrq2)}</td><td class="num">${f$(c.rqap)}</td><td class="num">${f$(c.ae)}</td><td class="num"><strong>${f$(c.net)}</strong></td><td class="num">${f$(c.emp)}</td></tr>`}).join('')}</tbody></table></div>`;
  /* 2. l'année par personne */
  const tot=res.map(r=>({nom:r.nom,n:r.R.length,du:r.R[0].date,brut:psS(r.R,'brut'),ded:psS(r.R,'ded'),net:psS(r.R,'net'),emp:psS(r.R,'emp'),cnt:psS(r.R,'cnt')}));const T=k=>tot.reduce((s,x)=>s+x[k],0);
  const t2=`<h3 style="margin:18px 0 6px">L’année ${P.y}, par personne</h3><div class="scroll"><table class="stack"><thead><tr><th>Personne</th><th class="num">Paies</th><th>À partir du</th><th class="num">Salaire brut</th><th class="num">Retenues sur la paie</th><th class="num">Net reçu</th><th class="num">Cotisations de l’employeur</th><th class="num">Coût total pour l’employeur</th></tr></thead><tbody>
    ${tot.map(x=>`<tr><td><strong>${esc(x.nom)}</strong></td><td class="num">${x.n}</td><td>${dl(x.du)}</td><td class="num">${f$(x.brut)}</td><td class="num">${f$(x.ded)}</td><td class="num">${f$(x.net)}</td><td class="num">${f$(x.emp)}</td><td class="num"><strong>${f$(x.brut+x.emp)}</strong></td></tr>`).join('')}
    <tr class="tot"><td>Total</td><td class="num">${T('n')}</td><td></td><td class="num">${f$(T('brut'))}</td><td class="num">${f$(T('ded'))}</td><td class="num">${f$(T('net'))}</td><td class="num">${f$(T('emp'))}</td><td class="num">${f$(T('brut')+T('emp'))}</td></tr></tbody></table></div>`;
  /* 3. les remises mois par mois (selon la date de paie) */
  const M=[...Array(12)].map((_,m)=>{const L=res.flatMap(r=>r.R.filter(x=>+x.date.slice(5,7)===m+1));return{m,n:L.length,brut:psS(L,'brut'),rq:psS(L,psRQ),arc:psS(L,psARC)}});
  const nomM=m=>new Date(Date.UTC(2000,m,1)).toLocaleDateString('fr-CA',{month:'long',timeZone:'UTC'}),suiv=m=>m===11?`15 janvier ${P.y+1}`:`15 ${nomM(m+1)}`;
  const t3=`<h3 style="margin:18px 0 6px">DAS à remettre chaque mois</h3><p class="note" style="margin:0 0 6px">Pour un remettant mensuel : les sommes des paies d’un mois se remettent au plus tard le 15 du mois suivant. Revenu Québec : impôt du Québec, RRQ, RQAP (employé et employeur), FSS et CNESST. ARC : impôt fédéral et assurance-emploi (employé et employeur).</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Mois des paies</th><th class="num">Paies versées</th><th class="num">Salaires bruts</th><th class="num">Revenu Québec</th><th class="num">ARC</th><th class="num">Total des DAS</th><th>À remettre au plus tard le</th></tr></thead><tbody>
    ${M.map(x=>`<tr><td style="text-transform:capitalize">${nomM(x.m)}</td><td class="num">${x.n}</td><td class="num">${f$(x.brut)}</td><td class="num">${f$(x.rq)}</td><td class="num">${f$(x.arc)}</td><td class="num"><strong>${f$(x.rq+x.arc)}</strong></td><td>${x.n?suiv(x.m):''}</td></tr>`).join('')}
    <tr class="tot"><td>Année</td><td class="num">${M.reduce((s,x)=>s+x.n,0)}</td><td class="num">${f$(M.reduce((s,x)=>s+x.brut,0))}</td><td class="num">${f$(M.reduce((s,x)=>s+x.rq,0))}</td><td class="num">${f$(M.reduce((s,x)=>s+x.arc,0))}</td><td class="num">${f$(M.reduce((s,x)=>s+x.rq+x.arc,0))}</td><td></td></tr></tbody></table></div>
    <p class="note">En plus : cotisation aux normes du travail (CNT) de ${f$(T('cnt'))} $, payée une fois par année avec le sommaire des relevés 1 (fin février ${P.y+1}).${num(P.cn)?'':' La CNESST n’est pas incluse : inscrivez le taux de l’employeur pour l’ajouter.'}</p>`;
  $('psOut').innerHTML=`<div id="psRes">${t1}${t2}${t3}</div><div class="row" style="margin-top:12px;gap:8px"><button class="sm" id="psCopy">Copier les tableaux (Excel)</button><button class="sm" id="psPrint">Imprimer ou enregistrer en PDF</button><span class="msg" id="psMsg"></span></div>`}
$('pySim').addEventListener('toggle',()=>{if($('pySim').open)psUI()});
$('pySim').addEventListener('change',e=>{if(!PSIM)return;const el=e.target,i=el.dataset.ps;psLireUI();
  if(el.dataset.k==='mode')psUI()});
$('pySim').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!PSIM)return;psLireUI();
  if(b.id==='psAdd'){const z=PSIM.L[PSIM.L.length-1];PSIM.L.push(psLigne(PSIM.y,+(z?.f||26)));psEcrire(PSIM);psUI();return}
  if(b.dataset.psx){PSIM.L.splice(+b.dataset.psx,1);psEcrire(PSIM);psUI();return}
  if(b.id==='psImp'){const E=C?.emp||[];if(!E.length){$('psOut').innerHTML='<p class="msg">Aucun employé dans ce dossier.</p>';return}
    PSIM.L=E.map(x=>{const m=modeOf(x),f=[52,26,24,12].includes(+x.freq)?+x.freq:26,base={nom:x.nom,f,mois:1,act:!!x.act,h:''};
      return m==='horaire'?{...base,mode:'horaire',m:((x.taux||0)/100).toFixed(2).replace('.',','),h:String(Math.round(num(x.heures)*f/52*10)/10||40).replace('.',',')}
        :m==='annuel'?{...base,mode:'annuel',m:String(x.an||'').replace('.',',')}:{...base,mode:'paie',m:((x.def||0)/100).toFixed(2).replace('.',',')}});
    psEcrire(PSIM);psUI();return}
  if(b.id==='psGo'){psRendu();return}
  if(b.id==='psCopy'){const t=[...$('psRes').querySelectorAll('h3,table')].map(el=>el.tagName==='H3'?el.textContent:[...el.rows].map(r=>[...r.cells].map(c=>c.textContent.trim()).join('\t')).join('\n')).join('\n\n');
    try{await navigator.clipboard.writeText(t);$('psMsg').textContent='✓ Copié : collez dans Excel.'}catch(_){$('psMsg').textContent='Copie impossible dans ce navigateur.'}return}
  if(b.id==='psPrint'){const w=window.open('','_blank');if(!w)return;const P=PSIM;
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Simulation de paie ${P.y}${C?.nom?' — '+esc(C.nom):''}</title><style>body{font-family:Arial,sans-serif;font-size:12px;color:#0b1626;margin:24px}h1{font-size:18px;margin:0}h3{font-size:14px;margin:18px 0 6px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left}.num{text-align:right}.tot td{font-weight:bold;border-top:2px solid #0b1626}.note,.why{color:#555;font-size:11px}</style></head><body>
      <h1>Simulation de paie ${P.y}${C?.nom?' — '+esc(C.nom):''}</h1><p class="note">Boujrad CPA Inc. · Estimation selon les taux ${P.y}, à titre indicatif. Hypothèses : montants personnels de base seulement, FSS ${esc(P.fss)} %, CNESST ${esc(P.cn||'non incluse')}${P.cn?' %':''}.</p>${$('psRes').innerHTML}<script>print()<\/script></body></html>`);w.document.close()}});
