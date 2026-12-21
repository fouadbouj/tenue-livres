/* Facturation : factures, accord de DPA du payeur (Règle H1) et fichier de prélèvements Desjardins (norme 005 de Paiements Canada) */
(()=>{
const TPS=0.05,TVQ=0.09975;
const r2=v=>Math.round((+v+Number.EPSILON)*100)/100;
let EN=false;const lg=c=>{EN=c?.langue==='en'},T=(fr,en)=>EN?en:fr;
const money=v=>new Intl.NumberFormat(EN?'en-CA':'fr-CA',{style:'currency',currency:'CAD'}).format(+v||0);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const dLong=x=>x?new Date(String(x).slice(0,10)+'T12:00').toLocaleDateString(EN?'en-CA':'fr-CA',EN?{month:'long',day:'numeric',year:'numeric'}:{day:'numeric',month:'long',year:'numeric'}):'____________';
const MOIS=p=>{const[y,m]=p.split('-').map(Number);return new Date(Date.UTC(y,m-1,15)).toLocaleDateString('fr-CA',{month:'long',year:'numeric',timeZone:'UTC'})};
function taxes(st,taxable=true){st=r2(st);const tps=taxable?r2(st*TPS):0,tvq=taxable?r2(st*TVQ):0;return{sous_total:st,tps,tvq,total:r2(st+tps+tvq)}}
/* Lignes avec frais non taxables (ex. frais du Registraire des entreprises) : taxes seulement sur les honoraires; sous_total = honoraires taxables */
function taxesL(lignes,taxable=true){const nt=r2((lignes||[]).filter(l=>l.nt).reduce((s,l)=>s+ +l.montant,0)),t=taxes((lignes||[]).filter(l=>!l.nt).reduce((s,l)=>s+ +l.montant,0),taxable);return{...t,total:r2(t.total+nt)}}
const fraisNT=f=>r2((f.lignes||[]).filter(l=>l.nt).reduce((s,l)=>s+ +l.montant,0));

/* ---------- facture ---------- */
function factureHtml(f,c){lg(c);const a=(window.emetteurActuel&&window.emetteurActuel())||{},e={...(f.emetteur||{})};const vr=v=>{const d=String(v||'').replace(/\D/g,'');return d.length>=9&&!/^0+$/.test(d)};if(!vr(e.tps))e.tps=vr(a.tps)?a.tps:'';if(!vr(e.tvq))e.tvq=vr(a.tvq)?a.tvq:'';
  return `<!DOCTYPE html><html lang="${EN?'en-CA':'fr-CA'}"><head><meta charset="utf-8"><title>${T('Facture','Invoice')} ${esc(f.numero||'')}</title><style>
  @page{size:letter;margin:2cm}body{font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;color:#111;max-width:760px;margin:24px auto;padding:0 18px}
  .hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c99d45;padding-bottom:14px}.logo{font:800 26pt Georgia,serif;color:#0b1626}.logo i{color:#c99d45;font-style:normal}
  h1{font-size:20pt;margin:0;color:#1f3d6e;text-align:right}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{padding:8px;border-bottom:1px solid #ddd;text-align:left}th{background:#f2f4f8}.r{text-align:right;white-space:nowrap}
  .tot td{border:0;padding:4px 8px}.tot .g td{font-weight:700;font-size:12pt;border-top:2px solid #111}.box{background:#f6f7fa;border-radius:8px;padding:10px 14px;margin-top:18px}.muted{color:#555;font-size:9pt}
  </style></head><body>
  <div class="hd"><div><div class="logo">bCPA<i>.</i></div><div><strong>${esc(e.nom||'Boujrad CPA Inc.')}</strong><br>${esc(e.adresse||'220-672, boulevard des Laurentides')}<br>${esc(e.ville||'Laval (Québec) H7G 2V9')}${e.courriel?'<br>'+esc(e.courriel):''}</div></div>
  <div><h1>${T('FACTURE','INVOICE')}</h1><table style="margin-top:8px;width:auto;margin-left:auto"><tr><td>${T('Numéro','Number')}</td><td class="r"><strong>${esc(f.numero||T('(à l’enregistrement)','(on saving)'))}</strong></td></tr><tr><td>Date</td><td class="r">${dLong(f.date)}</td></tr>${f.mode==='autre'&&f.echeance?`<tr><td>${T('Payable au plus tard le','Due by')}</td><td class="r">${dLong(f.echeance)}</td></tr>`:''}</table></div></div>
  <p style="margin-top:18px"><strong>${T('Facturé à :','Bill to:')}</strong><br>${esc(c.nom)}${c.adresse?'<br>'+esc(c.adresse):''}${c.ville?'<br>'+esc(c.ville)+(c.code_postal?' '+esc(c.code_postal):''):''}</p>
  <table><thead><tr><th>Description</th><th class="r">${T('Montant','Amount')}</th></tr></thead><tbody>${(f.lignes||[]).map(l=>`<tr><td>${esc(l.description)}${l.nt?` <span class="muted">${T('(non taxable)','(non-taxable)')}</span>`:''}</td><td class="r">${money(l.montant)}</td></tr>`).join('')}</tbody></table>
  <table class="tot" style="width:320px;margin-left:auto"><tr><td>${fraisNT(f)?T('Honoraires','Fees'):T('Sous-total','Subtotal')}</td><td class="r">${money(f.sous_total)}</td></tr><tr><td>${T('TPS (5 %)','GST (5%)')}${e.tps?`<br><span class="muted">${esc(e.tps)}</span>`:''}</td><td class="r">${money(f.tps)}</td></tr><tr><td>${T('TVQ (9,975 %)','QST (9.975%)')}${e.tvq?`<br><span class="muted">${esc(e.tvq)}</span>`:''}</td><td class="r">${money(f.tvq)}</td></tr>${fraisNT(f)?`<tr><td>${T('Frais gouvernementaux (non taxables)','Government fees (non-taxable)')}</td><td class="r">${money(fraisNT(f))}</td></tr>`:''}<tr class="g"><td>Total</td><td class="r">${money(f.total)}</td></tr></table>
  <div class="box">${EN?(f.mode==='dpa'?`<strong>Payment by pre-authorized debit.</strong> The amount of ${money(f.total)} ${f.statut==='payée'?`was debited${f.paye_le?' on '+dLong(f.paye_le):''}`:'will be debited from your account'} in accordance with your pre-authorized debit agreement. No action is required on your part.`:`<strong>Payment terms:</strong> ${f.statut==='payée'?`paid${f.paye_le?' on '+dLong(f.paye_le):''}. Thank you!`:`payable${f.echeance?' by '+dLong(f.echeance):' upon receipt'} by Interac e-Transfer (autodeposit, no password) or bank transfer, indicating the invoice number in the transfer message.`}`):f.mode==='dpa'?`<strong>Paiement par débit préautorisé.</strong> Le montant de ${money(f.total)} ${f.statut==='payée'?`a été prélevé${f.paye_le?' le '+dLong(f.paye_le):''}`:'sera prélevé dans votre compte'} conformément à votre accord de débits préautorisés. Aucune action n’est requise de votre part.`:`<strong>Modalités de paiement :</strong> ${f.statut==='payée'?`payée${f.paye_le?' le '+dLong(f.paye_le):''}. Merci!`:`payable${f.echeance?' au plus tard le '+dLong(f.echeance):' sur réception'} par virement Interac (dépôt automatique, sans mot de passe) ou bancaire, en indiquant le numéro de facture dans le message du virement.`}`}</div>
  ${f.note?`<p class="muted">${esc(f.note)}</p>`:''}<p class="muted" style="margin-top:24px">${T('Merci de votre confiance. Pour toute question, écrivez-nous dans la section « Messages » de votre portail client.','Thank you for your trust. If you have any questions, write to us in the “Messages” section of your client portal.')}</p></body></html>`}

/* ---------- accord de DPA du payeur (annexe du contrat) ---------- */
const INSTITUTIONS={'001':'Banque de Montréal','002':'Banque Scotia','003':'Banque Royale du Canada','004':'Banque Toronto-Dominion','006':'Banque Nationale du Canada','010':'Banque CIBC','016':'Banque HSBC','030':'Banque canadienne de l’Ouest','039':'Banque Laurentienne','219':'ATB Financial','540':'Banque Manuvie','614':'Tangerine','621':'Banque KOHO','815':'Desjardins','829':'Desjardins Ontario','837':'Meridian','865':'Banque Equitable'};
/* Accord de DPA du payeur : modèle Desjardins CF-00002-031 (Règle H1 de Paiements Canada), éléments obligatoires 1 à 7 et 9 */
function accordHtml(c,d,acc){const pers=acc?.categorie?acc.categorie==='personnel':c.type==='particulier',mt=taxes(d.dpaMontant||0,true);
  const v=x=>x?`<strong>${esc(x)}</strong>`:'____________',cab=d.cabInfo||window.CAB_INFO||{},mail=cab.courriel||'admin@boujradcpa.com',tel=cab.telephone||'';
  const adr=[c.adresse,c.ville,c.code_postal].filter(Boolean).join(', ');
  return `<h2>Accord de débits préautorisés (DPA) du payeur</h2>
  <p><strong>Payeur :</strong> ${esc(c.nom)}${adr?`, ${esc(adr)}`:''}${c.telephone?`, tél. ${esc(c.telephone)}`:''} · <strong>Titulaire du compte :</strong> ${v(acc?.titulaire)} · <strong>Institution financière :</strong> ${acc?.institution?`<strong>${esc(INSTITUTIONS[acc.institution]||'')}${INSTITUTIONS[acc.institution]?' — ':''}n<sup>o</sup> ${esc(acc.institution)}</strong>`:'____________'} · <strong>Transit :</strong> ${v(acc?.transit)} · <strong>Compte :</strong> ${acc?.compte?'<strong>•••'+esc(String(acc.compte).slice(-3))+'</strong>':'____________'}</p>
  <p><strong>Organisme bénéficiaire :</strong> Boujrad CPA Inc., 220-672, boulevard des Laurentides, Laval (Québec) H7G 2V9 · courriel : ${esc(mail)}${tel?` · téléphone : ${esc(tel)}`:''}. Pour toute question, demande de renseignements ou recours, le payeur peut communiquer avec le bénéficiaire à ces coordonnées ou par la section « Messages » du portail client.</p>
  <p><strong>Autorisation de retrait :</strong> le payeur (le cas échéant, représenté par son ou ses représentants dûment autorisés) autorise le bénéficiaire à effectuer des débits préautorisés (DPA) dans son compte à l’institution financière désignée ci-dessus, pour le paiement des honoraires découlant du contrat de services auquel le présent accord est annexé.</p>
  <p><strong>Fréquence et montant :</strong> débit <strong>mensuel</strong>, le ${esc(d.dpaJour||'1')}<sup>${String(d.dpaJour||'1')==='1'?'er':'e'}</sup> jour de chaque mois (ou le jour ouvrable suivant), à compter du ${dLong(d.dpaDebut)}, d’un <strong>montant fixe de ${money(mt.total)}</strong>, soit ${money(mt.sous_total)} plus la TPS (${money(mt.tps)}) et la TVQ (${money(mt.tvq)}). Ce montant pourra être modifié, sans autre autorisation du payeur, pourvu que le bénéficiaire lui transmette un avis écrit au moins 10 jours avant la date d’échéance du paiement tel que modifié. Aucun avis ne sera transmis si le montant est réduit en raison d’un changement au taux de taxe.</p>
  <p><strong>Catégorie :</strong> le tout constitue un DPA <strong>${pers?'personnel':'d’entreprise'}</strong>.</p>
  <p><strong>Confirmation${d.dpaRenonce?' et renonciation':''} :</strong> le bénéficiaire confirme le présent accord par écrit au payeur, par courriel et dans le portail client. ${d.dpaRenonce?'<u><strong>Le payeur accuse réception d’une copie du présent accord et renonce au délai de 10 jours civils entre la confirmation du présent accord et le premier débit.</strong></u>':'Le premier débit aura lieu au moins 10 jours civils après cette confirmation.'}</p>
  <p><strong>Changement ou annulation :</strong> le payeur informera le bénéficiaire, dans un délai raisonnable, de tout changement aux présentes, notamment de tout changement de compte, au moins 10 jours civils avant le débit suivant. Le payeur peut révoquer son autorisation à tout moment, sur signification d’un préavis écrit de 10 jours civils transmis au bénéficiaire par courriel (${esc(mail)}) ou par la section « Messages » du portail client. Pour obtenir un spécimen de formulaire d’annulation ou pour plus d’information sur son droit d’annuler un accord de DPA, le payeur peut communiquer avec son institution financière ou consulter le site de Paiements Canada à l’adresse www.paiements.ca. Le payeur dégage l’institution financière de toute responsabilité si la révocation n’était pas respectée, à moins qu’il ne s’agisse d’une négligence grave de sa part. La révocation de l’accord ne met pas fin au contrat de services ni aux honoraires dus en vertu de celui-ci.</p>
  <p><strong>Remboursement et recours :</strong> le payeur a certains droits de recours si un débit n’est pas conforme au présent accord. Par exemple, il a le droit de recevoir le remboursement de tout DPA qui n’est pas autorisé ou qui n’est pas compatible avec le présent accord. Pour obtenir plus d’information sur ses droits de recours, le payeur peut communiquer avec son institution financière ou visiter www.paiements.ca. L’institution financière remboursera au payeur, au nom du bénéficiaire, les montants retirés par erreur dans les ${pers?'90 jours civils':'10 jours ouvrables'} du retrait pour un DPA ${pers?'personnel':'d’entreprise'}, dans la mesure où le remboursement est demandé pour une raison admissible, selon la procédure que l’institution financière lui fournira. Une demande de remboursement produite après ce délai devra être réglée entre le bénéficiaire et le payeur, sans responsabilité ni engagement de la part de l’institution financière.</p>
  <p><strong>Débit refusé :</strong> si un débit est refusé faute de provision suffisante ou pour une autre raison, le bénéficiaire peut présenter de nouveau le débit et réclamer les frais bancaires engagés.</p>
  <p><strong>Déclarations :</strong> le payeur convient que l’institution financière où il a son compte n’est pas tenue de vérifier que le paiement est prélevé conformément à son autorisation. Il atteste que toutes les personnes dont les signatures sont nécessaires pour le fonctionnement du compte identifié ci-dessus ont signé la présente autorisation. Il reconnaît que le fait de remettre la présente autorisation au bénéficiaire équivaut à la remettre à l’institution financière indiquée ci-dessus.</p>
  <p><strong>Consentement à la communication de renseignements :</strong> le payeur consent à ce que les renseignements contenus dans le présent accord soient communiqués à l’institution financière, dans la mesure où cette communication est directement reliée et nécessaire à la bonne mise en œuvre des règles applicables en matière de débits préautorisés.</p>
  <p><strong>Signature et date :</strong> le présent accord est signé électroniquement par le payeur dans son portail client; le nom du signataire et la date de la signature figurent ci-après.</p>`}

/* ---------- fichier de prélèvements Desjardins (norme 005, enregistrements de 1 464 caractères) ---------- */
const ascii=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\x20-\x7E]/g,' ').toUpperCase();
const A=(s,n)=>ascii(s).slice(0,n).padEnd(n,' '),N=(v,n)=>(typeof v==='string'?v.replace(/\D/g,''):String(Math.round(+v||0))).slice(-n).padStart(n,'0');
const jul=iso=>{const d=new Date(iso+'T12:00:00Z'),y=d.getUTCFullYear(),j=Math.floor((d-Date.UTC(y,0,1))/864e5)+1;return '0'+String(y).slice(-2)+String(j).padStart(3,'0')};
/* p : {organisme, nomCourt, nomLong, transitRetour, compteRetour, codeEnt, codePers}; tx : [{montant (total $), institution, transit, compte, nom, reference, info, categorie}] */
function fichier005(p,numero,creation,echeance,tx){const org=N(p.organisme,10),fno=N(numero,4),L=[];let seq=1;
  const rec=s=>{if(s.length!==1464)throw new Error('Longueur invalide : '+s.length);L.push(s)};
  rec(('A'+N(1,9)+org+fno+jul(creation)+'81510').padEnd(55,' ')+'CAD'.padEnd(1464-55,' '));
  for(let i=0;i<tx.length;i+=6){let r='D'+N(++seq,9)+org+fno;
    for(let k=0;k<6;k++){const t=tx[i+k];if(!t){r+=' '.repeat(240);continue}
      const code=t.categorie==='personnel'?(p.codePers||p.codeEnt):p.codeEnt;
      const seg=N(code,3)+N(Math.round(t.montant*100),10)+jul(echeance)+'0'+N(t.institution,3)+N(t.transit,5)+A(String(t.compte).replace(/\s/g,''),12)+'0'.repeat(22)+'000'
        +A(p.nomCourt,15)+A(t.nom,30)+A(p.nomLong,30)+org+A(t.reference,19)+'0815'+N(p.transitRetour,5)+A(p.compteRetour,12)+A(t.info,15)+' '.repeat(22)+'  '+'0'.repeat(11);
      if(seg.length!==240)throw new Error('Segment invalide');r+=seg}
    rec(r)}
  const tot=tx.reduce((s,t)=>s+Math.round(t.montant*100),0);
  rec(('Z'+N(++seq,9)+org+fno+N(tot,14)+N(tx.length,8)+N(0,14)+N(0,8)+'0'.repeat(44)).padEnd(1464,' '));
  return L.join('\r\n')+'\r\n'}


/* ---------- facture en PDF (jsPDF) et courriel de facture ---------- */
const charger=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>ko(new Error('chargement impossible'));document.head.appendChild(s)});
async function libsPdf(){if(!window.jspdf)await charger('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');if(!window.jspdf.jsPDF.API.autoTable)await charger('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')}
async function facturePdf(f,c,pay={}){await libsPdf();lg(c);const{jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'letter'}),W=doc.internal.pageSize.getWidth(),e=(()=>{const a=(window.emetteurActuel&&window.emetteurActuel())||{},x={...(f.emetteur||{})};const vr=v=>{const d=String(v||'').replace(/\D/g,'');return d.length>=9&&!/^0+$/.test(d)};if(!vr(x.tps))x.tps=vr(a.tps)?a.tps:'';if(!vr(x.tvq))x.tvq=vr(a.tvq)?a.tvq:'';return x})(),M=54,nav=[11,22,38],or=[201,157,69];
  const m$=v=>money(v).replace(/ | /g,' ');
  doc.setFont('helvetica','bold');doc.setFontSize(26);doc.setTextColor(...nav);doc.text('bCPA',M,70);doc.setTextColor(...or);doc.text('.',M+doc.getTextWidth('bCPA'),70);
  doc.setFontSize(10);doc.setTextColor(17,17,17);doc.text(e.nom||'Boujrad CPA Inc.',M,90);doc.setFont('helvetica','normal');doc.text([e.adresse||'220-672, boulevard des Laurentides',e.ville||'Laval (Québec) H7G 2V9',e.courriel||''].filter(Boolean),M,104);
  doc.setFont('helvetica','bold');doc.setFontSize(20);doc.setTextColor(31,61,110);doc.text(T('FACTURE','INVOICE'),W-M,70,{align:'right'});doc.setFontSize(10);doc.setTextColor(17,17,17);doc.setFont('helvetica','normal');
  const info=[[T('Numéro','Number'),f.numero||''],['Date',dLong(f.date)],...(f.mode!=='dpa'&&f.echeance?[(f.echeance<=f.date?[T('Payable','Payable'),T('sur réception','upon receipt')]:[T('Payable au plus tard le','Due by'),dLong(f.echeance)])]:[])];info.forEach(([a,b],i)=>{doc.text(a,W-M-150,92+i*14,{align:'right'});doc.setFont('helvetica','bold');doc.text(b,W-M,92+i*14,{align:'right'});doc.setFont('helvetica','normal')});
  doc.setDrawColor(...or);doc.setLineWidth(2);doc.line(M,138,W-M,138);
  doc.setFont('helvetica','bold');doc.text(T('Facturé à :','Bill to:'),M,162);doc.setFont('helvetica','normal');doc.text([c.nom||'',c.adresse||'',[c.ville,c.code_postal].filter(Boolean).join(' '),c.courriel||''].filter(Boolean),M,176);
  doc.autoTable({startY:230,margin:{left:M,right:M},head:[['Description',{content:T('Montant','Amount'),styles:{halign:'right'}}]],body:(f.lignes||[]).map(l=>[l.description+(l.nt?T(' (non taxable)',' (non-taxable)'):''),m$(l.montant)]),styles:{fontSize:10,cellPadding:6},headStyles:{fillColor:[242,244,248],textColor:17},columnStyles:{1:{halign:'right',cellWidth:110}}});
  let y=doc.lastAutoTable.finalY+8;const tot=[[fraisNT(f)?T('Honoraires','Fees'):T('Sous-total','Subtotal'),m$(f.sous_total)],[`${T('TPS (5 %)','GST (5%)')}${e.tps?' — '+e.tps:''}`,m$(f.tps)],[`${T('TVQ (9,975 %)','QST (9.975%)')}${e.tvq?' — '+e.tvq:''}`,m$(f.tvq)],...(fraisNT(f)?[[T('Frais gouvernementaux (non taxables)','Government fees (non-taxable)'),m$(fraisNT(f))]]:[])];
  tot.forEach(([a,b])=>{y+=16;doc.text(a,W-M-120,y,{align:'right'});doc.text(b,W-M,y,{align:'right'})});y+=8;doc.setLineWidth(1);doc.setDrawColor(17,17,17);doc.line(W-M-260,y,W-M,y);y+=16;doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Total',W-M-120,y,{align:'right'});doc.text(m$(f.total),W-M,y,{align:'right'});
  doc.setFont('helvetica','normal');doc.setFontSize(10);y+=34;
  const lignesPay=EN?(f.mode==='dpa'?[`Payment by pre-authorized debit: ${m$(f.total)} ${f.statut==='payée'?'debited':'will be debited'} in accordance with your agreement.`]:f.statut==='payée'?[`Invoice paid${f.paye_le?' on '+dLong(f.paye_le):''}. Thank you!`]:
    ['Payment methods:',...(pay.interac?[`• Interac e-Transfer to ${pay.interac} (autodeposit, no password: indicate number ${f.numero} in the message)${pay.interacNote?' — '+pay.interacNote:''}`]:[]),...(pay.lien&&pay.carte?[`• Credit card, online: ${pay.lien}`]:pay.lien?[`• Your invoice online: ${pay.lien}`]:[])]):f.mode==='dpa'?[`Paiement par débit préautorisé : ${m$(f.total)} ${f.statut==='payée'?'prélevé':'sera prélevé'} conformément à votre accord.`]:f.statut==='payée'?[`Facture payée${f.paye_le?' le '+dLong(f.paye_le):''}. Merci!`]:
    ['Modes de paiement :',...(pay.interac?[`• Virement Interac à ${pay.interac} (dépôt automatique, aucun mot de passe : indiquez le numéro ${f.numero} dans le message)${pay.interacNote?' — '+pay.interacNote:''}`]:[]),...(pay.lien&&pay.carte?[`• Carte de crédit, en ligne : ${pay.lien}`]:pay.lien?[`• Votre facture en ligne : ${pay.lien}`]:[])];
  doc.setFillColor(246,247,250);const hh=lignesPay.length*14+16;doc.roundedRect(M,y-14,W-2*M,hh,6,6,'F');doc.text(lignesPay.map(l=>doc.splitTextToSize(l,W-2*M-24)).flat(),M+12,y);y+=hh+10;
  if(f.note){doc.setTextColor(85,85,85);doc.text(doc.splitTextToSize(f.note,W-2*M),M,y);y+=20}
  doc.setTextColor(85,85,85);doc.setFontSize(9);doc.text(T('Merci de votre confiance.','Thank you for your trust.'),M,y+10);
  return doc.output('datauristring').split(',')[1]}
function courrielFacture(f,c,pay={}){lg(c);const qui=(c.contact||c.nom||'').trim();
  if(EN)return `Hello${qui?' '+qui:''},

Thank you for choosing Boujrad CPA Inc. Please find attached our invoice ${f.numero}${(f.lignes||[]).length?' ('+(f.lignes||[]).map(l=>String(l.description).replace(/\.$/,'')).join(', ')+')':''}.

Total amount: ${money(f.total).replace(/ | /g,' ')} (taxes included)${f.echeance?(f.echeance<=f.date?'\nPayable upon receipt':`
Due by: ${dLong(f.echeance)}`):''}

Payment methods:
${[pay.lien&&pay.carte?`• Credit card: pay securely online at ${pay.lien}`:'',pay.interac?`• Interac e-Transfer: send the amount to ${pay.interac}, indicating invoice number ${f.numero} in the message (autodeposit: no password or security question)${pay.interacNote?' ('+pay.interacNote+')':''}`:''].filter(Boolean).join('\n')||'• Contact us for the payment method'}${pay.lien&&!pay.carte?`

Your invoice online: ${pay.lien}`:''}

Please do not hesitate to write to us if you have any questions.

Thank you for your trust!

Boujrad CPA Inc.`;
  return `Bonjour${qui?' '+qui:''},

Merci d’avoir fait confiance à Boujrad CPA Inc. Vous trouverez ci-joint notre facture ${f.numero}${(f.lignes||[]).length?' ('+(f.lignes||[]).map(l=>String(l.description).replace(/\.$/,'')).map(d=>d.charAt(0).toLowerCase()+d.slice(1)).join(', ')+')':''}.

Montant total : ${money(f.total).replace(/ | /g,' ')} (taxes incluses)${f.echeance?(f.echeance<=f.date?'\nPayable sur réception':`
Payable au plus tard le : ${dLong(f.echeance)}`):''}

Modes de paiement :
${[pay.lien&&pay.carte?`• Carte de crédit : payez en ligne en toute sécurité au ${pay.lien}`:'',pay.interac?`• Virement Interac : envoyez le montant à ${pay.interac} en indiquant le numéro de facture ${f.numero} dans le message (dépôt automatique : aucun mot de passe ni question de sécurité)${pay.interacNote?' ('+pay.interacNote+')':''}`:''].filter(Boolean).join('\n')||'• Communiquez avec nous pour le mode de paiement'}${pay.lien&&!pay.carte?`

Votre facture en ligne : ${pay.lien}`:''}

N’hésitez pas à nous écrire si vous avez des questions.

Merci de votre confiance!

Boujrad CPA Inc.`}
window.FACTURE={TPS,TVQ,r2,taxes,taxesL,fraisNT,money,MOIS,factureHtml,accordHtml,fichier005,jul,facturePdf,courrielFacture,libsPdf};
})();
