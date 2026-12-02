/* ---------- révision du mois : un mois révisé reste tel quel; le modifier demande une confirmation et retire la révision ---------- */
const revTxt=r=>`Révisé le ${new Date(r.le).toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'})}${r.par?' par '+r.par:''}`;
function revUI(){const b=$('pRev');if(!b)return;const ok=P&&!P.multi&&P.tx.length;b.hidden=!ok;$('pRevI').textContent='';if(!ok)return;
  if(P.revise){b.textContent='Retirer la révision';$('pRevI').innerHTML=`<span class="pill ok">✓ ${esc(revTxt(P.revise))}</span>`}else b.textContent='✓ Marquer ce mois révisé'}
function revOk(){if(!P||P.multi||!P.revise)return true;if(!confirm(`${moisLbl(P.mois)} (${P.src}) : ${revTxt(P.revise)}.\n\nModifier quand même? Le mois devra être révisé de nouveau.`))return false;
  audit('Modification d’un mois révisé',`${moisLbl(P.mois)} · ${P.src} (${revTxt(P.revise)}) : révision retirée`);P.revise=null;revUI();savePer();return true}
/* enregistrement d'une transaction : TOUT ce qui compte, y compris le lien d'un virement entre comptes (pair, mirror, aConf).
   Sans ces champs, chaque enregistrement du mois effaçait l'appariement : le virement comptait deux fois et la conciliation sortait du vert. */
const txSer=t=>({date:t.date,desc:t.desc,amt:t.amt,acct:t.acct,tax:!!t.tax,st:t.st,why:t.why||'',unk:!!t.unk,inv:t.inv||'',...(t.rel?{rel:t.rel}:{}),...(t.pj?.length?{pj:t.pj}:{}),...(t.pair?{pair:t.pair}:{}),...(t.mirror?{mirror:true}:{}),...(t.aConf?{aConf:t.aConf}:{}),...(t.nopair?{nopair:1}:{}),...(t.noinv?{noinv:1}:{}),...(t.nolien?{nolien:1}:{}),...(t.verif?{verif:1}:{}),...(t.lien?{lien:t.lien}:{}),...(t.frais?{frais:t.frais,fraisA:t.fraisA||''}:{}),...(t.tiers?{tiers:String(t.tiers).slice(0,100)}:{})});
function savePer(){if(!P)return;LED=null;clearTimeout(pTimer);setSave('Modifications en attente…');pTimer=setTimeout(()=>{
  pTimer=null;enforceLock(P);if(P.multi){flushMulti();return}
  const snap={mois:P.mois,src:P.src,statut:P.statut||'en cours',exported:P.exported||'',chk:P.chk||{},verif:P.verif||{},...(P.revise?{revise:P.revise}:{}),tx:P.tx.map(txSer),n:P.tx.length,todo:P.tx.filter(aCl).length,updated:new Date().toISOString()};
  const pid=P.mois+'_'+P.src;
  if(local){LOCAL.periodes[C.id+'/'+pid]=snap;setSave('Enregistré (session seulement)');if((C.last||'')<P.mois){C.last=P.mois;saveClient()}return}
  pWriting=pWriting.then(()=>db.collection('clients').doc(C.id).collection('periodes').doc(pid).set(snap)).then(()=>{setSave('Enregistré');if((C.last||'')<P.mois){C.last=P.mois;saveClient()}}).catch(e=>setSave(e.code==='quota_exceeded'?'Base pleine : enregistrement impossible':'Erreur d’enregistrement',true));
},900)}
const setSave=(t,err)=>{$('saveState').textContent=t;$('saveState').style.color=err?'var(--claret)':''};

