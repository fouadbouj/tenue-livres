/* ---------- import d'écritures de journal (Excel ou CSV) ----------
   Une ligne par compte : Date, Réf., Description, Compte, Débit, Crédit. Les lignes qui se suivent avec la même date et la même
   référence forment une écriture (chacune doit balancer). Le compte peut être un numéro du plan ou un nom; un nom inconnu
   se fait associer à un compte du plan avant l'import. Sert aux migrations (QuickBooks, Sage) et aux dépenses payées personnellement. */
let JEIMP=null;
const jiNum=s=>{const t=String(s||'').replace(/\s|\$/g,'').replace(/[()]/g,'');if(!t)return 0;const neg=/^\(|^-/.test(String(s).trim());
  const c=toCents(t.replace(/^-/,''));return c==null?NaN:(neg?-c:c)};
function jiDate(s){s=String(s||'').trim();let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return`${m[1]}-${m[2]}-${m[3]}`;
  m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);if(m)return`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;return''}
function jiCompte(v){const s=String(v||'').trim();if(!s)return null;const code=s.match(/^(\d{3,6})\b/)?.[1];if(code&&PLAN.some(p=>p[0]===code))return code;
  const nn=x=>norm(x).replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim();const n=nn(s.replace(/^\d{3,6}\s*/,''));const p=PLAN.find(([no,t])=>nn(t)===n);return p?p[0]:null}
async function jeImporter(f){const rows=await rowsOf(f);const H=i=>norm(i).toLowerCase();let h=-1,col={};
  for(let i=0;i<Math.min(rows.length,15);i++){const r=rows[i].map(H);const f2=k=>r.findIndex(x=>k.test(x));
    const c={date:f2(/^date/),ref:f2(/^(ref|no|num|#)/),desc:f2(/^(desc|libel|memo)/),compte:f2(/^(compte|account)/),d:f2(/^(debit|dt)/),c:f2(/^(credit|ct)/)};
    if(c.date>=0&&c.compte>=0&&c.d>=0&&c.c>=0){h=i;col=c;break}}
  if(h<0)throw new Error('colonnes Date, Compte, Débit et Crédit introuvables dans la première feuille');
  const L=[];rows.slice(h+1).forEach((r,k)=>{const date=jiDate(r[col.date]);const d=jiNum(r[col.d]),c=jiNum(r[col.c]);if(!r[col.compte]&&!d&&!c)return;
    L.push({ligne:h+2+k,date,ref:col.ref>=0?String(r[col.ref]||'').slice(0,20):'',desc:col.desc>=0?String(r[col.desc]||'').slice(0,120):'',nom:String(r[col.compte]||'').trim(),d,c})});
  const err=L.filter(x=>!x.date||isNaN(x.d)||isNaN(x.c)).map(x=>`ligne ${x.ligne}`);if(err.length)throw new Error('date ou montant illisible : '+err.slice(0,5).join(', '));
  const E=[];L.forEach(x=>{const k=x.date+'|'+x.ref;const last=E.at(-1);if(last&&last.k===k&&(x.ref||last.bal!==0)){last.l.push(x);last.bal+=x.d-x.c}else E.push({k,date:x.date,ref:x.ref,desc:x.desc,l:[x],bal:x.d-x.c})});
  const deseq=E.filter(e=>e.bal!==0);if(deseq.length)throw new Error(`${deseq.length} écriture(s) ne balancent pas (ex. ${deseq[0].date} ${deseq[0].ref})`);
  const ferm=E.filter(e=>lk(e.date));if(ferm.length)throw new Error(`${ferm.length} écriture(s) dans un exercice fermé : rouvrez-le d’abord`);
  const inconnus=[...new Set(L.filter(x=>!jiCompte(x.nom)).map(x=>x.nom))];JEIMP={f:f.name,E,inconnus};jiPanneau()}
function jiPanneau(){const p=$('jeImpBox'),{E,inconnus,f}=JEIMP;const tot=E.reduce((s,e)=>s+e.l.reduce((a,x)=>a+x.d,0),0);p.hidden=false;
  p.innerHTML=`<b>${esc(f)}</b> : ${E.length} écriture(s), ${fmt(tot)} au débit.${inconnus.length?`<p class="note">Associez ces comptes à un compte du plan :</p>${inconnus.map((n,i)=>`<div class="row" style="gap:8px;margin:4px 0"><span style="min-width:280px">${esc(n)}</span><select data-jimap="${i}"><option value="">— choisir —</option>${OPTS}</select></div>`).join('')}`:''}
    <div class="row" style="margin-top:10px"><button class="pri" id="jeImpGo">Importer les ${E.length} écritures</button><button id="jeImpNo">Annuler</button><span class="msg" id="jeImpMsg"></span></div>`;
  $('jeImpNo').onclick=()=>{p.hidden=true;JEIMP=null};
  $('jeImpGo').onclick=async()=>{const map={};let manque=0;p.querySelectorAll('[data-jimap]').forEach(s=>{if(s.value)map[inconnus[+s.dataset.jimap]]=s.value;else manque++});
    if(manque){$('jeImpMsg').textContent=`Associez les ${manque} compte(s) restant(s).`;return}
    $('jeImpGo').disabled=true;let n=0;const col=local?null:await jeCol();
    try{for(const e of E){const lines=e.l.map(x=>({a:jiCompte(x.nom)||map[x.nom],d:x.d>0?x.d:(x.c<0?-x.c:0),c:x.c>0?x.c:(x.d<0?-x.d:0)}));
        const doc={date:e.date,ref:e.ref,desc:e.desc||e.l.find(x=>x.desc)?.desc||'',type:'je',ex:exOf(e.date),lines,import:f,updated:new Date().toISOString()};
        if(local){LOCAL.je=LOCAL.je||{};LOCAL.je[C.id+'/ji'+Date.now()+'_'+n]=doc}else await col.doc().set(doc);n++;$('jeImpMsg').textContent=`${n} / ${E.length}…`}
      audit('Écritures importées',`${f} : ${n} écriture(s), ${fmt(tot)} au débit`);p.hidden=true;JEIMP=null;LED=null;renderJe();showToast(`${n} écriture(s) importée(s) de ${esc(f)}.`)}
    catch(err){$('jeImpMsg').textContent=`Arrêt après ${n} écriture(s) : ${err.message||err}`;$('jeImpGo').disabled=false}}}
$('jeImp').onclick=()=>$('jeImpFile').click();
$('jeImpFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!C)return;const p=$('jeImpBox');
  try{await jeImporter(f)}catch(err){p.hidden=false;p.innerHTML=`<span class="msg err">${esc(f.name)} : ${esc(err.message||String(err))}</span>`}};
