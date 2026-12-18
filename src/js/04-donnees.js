/* ---------- base de données ---------- */
const cleanClient=c=>({ficheId:c.ficheId||null,ctlOk:c.ctlOk||{},comp:c.comp||null,recPt:c.recPt||{},methode:c.methode||'',dev:c.dev||{},taux:c.taux||{},tauxCouv:c.tauxCouv||null,aRegler:c.aRegler||[],arcSugg:c.arcSugg||'',nom:c.nom,plan:c.plan,tr:c.tr,tpsA:c.tpsA,tvqA:c.tvqA,tpsV:c.tpsV,tvqV:c.tvqV,dfmt:c.dfmt||'yy',notes:c.notes||'',desc:c.desc||'',profil:c.profil||null,ign:c.ign||{},sansAct:c.sansAct||[],chkOff:c.chkOff||[],sage50:!!c.sage50,ajeMemo:c.ajeMemo||[],lk2:!!c.lk2,lkAvant:c.lkAvant||'',lkLog:c.lkLog||[],gifiIa:c.gifiIa||{},immoOk:c.immoOk||{},verifTx:c.verifTx||{},attente:c.attente||[],attenteSt:c.attenteSt||[],rules:c.rules||[],gifi:c.gifi||{},cf:c.cf||'',cc:c.cc||'',stmts:(c.stmts||[]).slice(-600),exDeb:c.exDeb||'',exFin:c.exFin||'',ouv:c.ouv||null,ex:c.ex||[],exCur:c.exCur||'',emp:c.emp||[],paie:c.paie||{},email:c.email||'',demandes:c.demandes||[],links:(c.links||[]).map(l=>({id:l.id,nom:l.nom,acct:l.acct,...(l.dossier?{dossier:l.dossier,perso:l.perso||''}:{}),tx:(l.tx||[]).slice(-4000)})),conc:c.conc||{},tiers:(c.tiers||[]).slice(0,3000),tiersAuto:c.tiersAuto||0,tiersV:c.tiersV||0,relmap:c.relmap||{},relalias:c.relalias||{},gifiT2:c.gifiT2||null,chat:(c.chat||[]).slice(-20),sage:Array.isArray(c.sage)?c.sage:null,src:c.src||'',last:c.last||'',deleted:!!c.deleted,updated:new Date().toISOString()});
let cWriting=Promise.resolve();
function saveClient(){LED=null;audClient();const data=cleanClient(C);setSave('Enregistrement…');
  if(local){LOCAL.clients[C.id]=data;setSave('Enregistré (session seulement)');renderList();return}
  cWriting=cWriting.then(()=>db.collection('clients').doc(C.id).set(data)).then(()=>setSave('Enregistré')).catch(e=>setSave(e.code==='quota_exceeded'?'Base pleine : enregistrement impossible':'Erreur d’enregistrement',true))}
let pTimer=null,pWriting=Promise.resolve();
function flushMulti(p=P){p.parts.forEach(part=>{const tx=p.tx.filter(t=>t._m===part.mois);if(!tx.length&&!part.exists)return;part.exists=true;savePerFlush({...part,tx,chk:P.chk})});
  const last=p.parts.filter(x=>x.exists).map(x=>x.mois).sort().pop();if(last&&(C.last||'')<last){C.last=last;saveClient()}
  pWriting.then(()=>setSave(local?'Enregistré (session seulement)':'Enregistré'))}
/* ---------- piste de vérification : qui a changé quoi, quand, avant → après ---------- */
let AUDQ=[],AUDT=null;
function audit(quoi,detail){if(!C)return;const e={le:new Date().toISOString(),qui:(document.getElementById('whoE')?.textContent||'').trim(),quoi,detail:String(detail||'').slice(0,400)};AUDQ.push([C.id,e]);clearTimeout(AUDT);AUDT=setTimeout(audFlush,800)}
async function audFlush(){const q=AUDQ;AUDQ=[];for(const[cid,e]of q){try{if(local){LOCAL.audit=LOCAL.audit||{};LOCAL.audit[cid+'/'+e.le+Math.random()]=e}else await db.collection('clients').doc(cid).collection('audit').doc(e.le.replace(/[^0-9]/g,'')+Math.random().toString(36).slice(2,6)).set(e)}catch(x){}}}
const txTxt=t=>`${t.date} « ${String(t.desc).slice(0,50)} » ${fmt(t.amt)}`;
let AUDSNAP=null;
function audClient(){if(!C)return;const snap={rules:(C.rules||[]).map(r=>`« ${r.p} » → ${r.a}${r.t?' (taxable)':''}${r.d?' depuis '+r.d:''}`),plan:PLAN.map(p=>p.join(' ')),gifi:{...(C.gifi||{})},id:C.id};
  if(AUDSNAP&&AUDSNAP.id===C.id){const a=new Set(AUDSNAP.rules),b=new Set(snap.rules);snap.rules.filter(x=>!a.has(x)).forEach(x=>audit('Règle ajoutée',x));AUDSNAP.rules.filter(x=>!b.has(x)).forEach(x=>audit('Règle retirée',x));
    const pa=new Set(AUDSNAP.plan),pb=new Set(snap.plan);snap.plan.filter(x=>!pa.has(x)).forEach(x=>audit('Compte ajouté ou renommé',x));AUDSNAP.plan.filter(x=>!pb.has(x)).forEach(x=>audit('Compte retiré ou renommé',x));
    const ch=Object.keys({...AUDSNAP.gifi,...snap.gifi}).filter(k=>AUDSNAP.gifi[k]!==snap.gifi[k]);if(ch.length)audit('Codes IGRF modifiés',ch.slice(0,15).map(k=>`${k} : ${AUDSNAP.gifi[k]||'—'} → ${snap.gifi[k]||'—'}`).join(' · ')+(ch.length>15?` … (${ch.length})`:''))}
  AUDSNAP=snap}
async function audLire(){if(local)return Object.entries(LOCAL.audit||{}).filter(([k])=>k.startsWith(C.id+'/')).map(([,v])=>v);const q=await db.collection('clients').doc(C.id).collection('audit').get();return q.docs.map(d=>d.data())}
async function renderAudit(){const box=$('audList');if(!box||!C)return;box.innerHTML='<tr><td colspan="4" class="empty">Chargement…</td></tr>';await audFlush();
  let L=[];try{L=await audLire()}catch(e){box.innerHTML='<tr><td colspan="4" class="empty">Lecture impossible.</td></tr>';return}
  L.sort((a,b)=>b.le.localeCompare(a.le));AUDL=L;const q=norm($('audQ').value);const V=q?L.filter(e=>norm(e.quoi+' '+e.detail+' '+e.qui).includes(q)):L;
  box.innerHTML=V.length?V.slice(0,400).map(e=>`<tr><td class="d" style="white-space:nowrap">${esc(new Date(e.le).toLocaleString('fr-CA',{dateStyle:'short',timeStyle:'short'}))}</td><td>${esc(e.qui||'')}</td><td><strong>${esc(e.quoi)}</strong></td><td>${esc(e.detail||'')}</td></tr>`).join(''):'<tr><td colspan="4" class="empty">Aucune modification enregistrée pour l’instant.</td></tr>';
  $('audN').textContent=`${V.length} modification(s)${V.length>400?' · 400 plus récentes affichées':''}`}
let AUDL=[];
/* ---------- droits : CPA (administrateur) et technicien (membre) ---------- */
const estCPA=()=>!window.tlRole||window.tlRole==='admin';
/* ---------- pièces jointes (factures, reçus…) sur les transactions et les écritures ---------- */
const pjNom=f=>String(f.name||'piece').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-100);
async function pjEnvoyer(files,say){if(!window.tlFichiers)throw new Error('pièces jointes indisponibles dans cette vue');const out=[];
  for(const f of files){if(f.size>20*1024*1024){say&&say(`${f.name} : plus de 20 Mo, ignoré.`);continue}say&&say(`Envoi de ${f.name}…`);
    const c=`tl/${C.id}/${Date.now()}-${Math.random().toString(36).slice(2,6)}-${pjNom(f)}`;await window.tlFichiers.envoyer(c,f);out.push({n:f.name.slice(0,120),c,t:f.size,le:new Date().toISOString()})}return out}
async function pjOuvrir(c){try{const u=await window.tlFichiers.lien(c);window.open(u,'_blank','noopener')}catch(e){alert('Ouverture impossible : '+e.message)}}
const pjListe=(L,del)=>(L||[]).length?`<ul style="margin:4px 0 8px 18px;padding:0">${L.map((p,k)=>`<li><a href="#" data-pjo="${esc(p.c)}">📎 ${esc(p.n)}</a>${del?` <button type="button" class="sm" data-pjx="${k}" title="Retirer">✕</button>`:''}</li>`).join('')}</ul>`:'<p class="note" style="margin:4px 0 8px">Aucune pièce jointe.</p>';
document.addEventListener('click',e=>{const a=e.target.closest('[data-pjo]');if(a){e.preventDefault();pjOuvrir(a.dataset.pjo)}});
/* met à jour une transaction d'une période (ouverte ou enregistrée) */
/* retirer une transaction lue en trop (ligne en double à l'importation) : même chemin que majTx */
async function supTx(mois,src,i){if(P&&!P.multi&&P.mois===mois&&P.src===src){if(!P.tx[i])throw new Error('transaction introuvable');P.tx.splice(i,1);savePer();render();return}
  let doc;if(local)doc=LOCAL.periodes[C.id+'/'+mois+'_'+src];else{const q=await db.collection('clients').doc(C.id).collection('periodes').doc(mois+'_'+src).get();doc=q.exists?q.data():null}
  if(!doc||!doc.tx[i])throw new Error('transaction introuvable');doc.tx.splice(i,1);doc.updated=new Date().toISOString();
  if(local)LOCAL.periodes[C.id+'/'+mois+'_'+src]=doc;else await db.collection('clients').doc(C.id).collection('periodes').doc(mois+'_'+src).set(doc);LED=null}
async function majTx(mois,src,i,fn){if(P&&!P.multi&&P.mois===mois&&P.src===src){fn(P.tx[i]);savePer();render();return}
  let doc;if(local)doc=LOCAL.periodes[C.id+'/'+mois+'_'+src];else{const q=await db.collection('clients').doc(C.id).collection('periodes').doc(mois+'_'+src).get();doc=q.exists?q.data():null}
  if(!doc||!doc.tx[i])throw new Error('transaction introuvable');fn(doc.tx[i]);doc.updated=new Date().toISOString();
  if(local)LOCAL.periodes[C.id+'/'+mois+'_'+src]=doc;else await db.collection('clients').doc(C.id).collection('periodes').doc(mois+'_'+src).set(doc)}
/* retirer toutes les transactions d'un relevé (marquées rel = du_au) dans un compte, mois par mois */
async function supTxRel(src,rel,du,au){let n=0;const mois=[];for(let m=du.slice(0,7);m<=addDays(au,31).slice(0,7);m=addDays(m+'-28',5).slice(0,7))mois.push(m);
  for(const m of mois){if(P&&!P.multi&&P.mois===m&&P.src===src){const k=P.tx.length;P.tx=P.tx.filter(t=>t.rel!==rel);n+=k-P.tx.length;if(k!==P.tx.length){savePer();render()}continue}
    let doc;if(local)doc=LOCAL.periodes[C.id+'/'+m+'_'+src];else{const q=await db.collection('clients').doc(C.id).collection('periodes').doc(m+'_'+src).get();doc=q.exists?q.data():null}
    if(!doc?.tx)continue;const k=doc.tx.length;doc.tx=doc.tx.filter(t=>t.rel!==rel);if(doc.tx.length===k)continue;n+=k-doc.tx.length;doc.updated=new Date().toISOString();
    if(local)LOCAL.periodes[C.id+'/'+m+'_'+src]=doc;else await db.collection('clients').doc(C.id).collection('periodes').doc(m+'_'+src).set(doc)}
  LED=null;return n}
