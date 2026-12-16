/* Assistant IA de l'intranet : bouton flottant + conversation.
   L'application fournit : ask(prompt) -> texte, contexte() -> texte, guide (actions permises), outils (lecture, exécutés seuls) et actions (modifications, exécutées après confirmation).
   Protocole : l'IA répond en JSON {"message": "...", "outils": [...], "actions": [...]} */
(()=>{
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const css=`#iaBtn{position:fixed;right:22px;bottom:22px;z-index:900;width:56px;height:56px;border-radius:50%;border:0;background:#0b1626;color:#fff;box-shadow:0 8px 26px rgba(11,22,38,.35);cursor:pointer;display:grid;place-items:center;padding:0;min-height:0}
#iaBtn:hover{transform:translateY(-2px)}#iaBtn svg{width:26px;height:26px}#iaBtn .dot{position:absolute;top:6px;right:6px;width:11px;height:11px;border-radius:50%;background:#c99d45;border:2px solid #0b1626}
#iaPan{position:fixed;right:22px;bottom:90px;z-index:901;width:min(440px,calc(100vw - 24px));height:min(640px,calc(100vh - 120px));background:#fff;border:1px solid #dfe3ea;border-radius:16px;box-shadow:0 20px 60px rgba(11,22,38,.28);display:flex;flex-direction:column;overflow:hidden;font:14.5px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#0b1626}
#iaPan[hidden]{display:none}#iaPan header{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#0b1626;color:#fff}#iaPan header b{font-size:15px}#iaPan header small{opacity:.7;font-size:12px;display:block}
#iaPan header button{margin-left:auto;background:transparent;border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:8px;padding:4px 10px;font-size:12.5px;cursor:pointer;min-height:0}#iaPan header button+button{margin-left:6px}
#iaLog{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#f6f7fa}
.iam{max-width:90%;padding:9px 12px;border-radius:12px;white-space:pre-wrap;word-wrap:break-word}.iam.me{align-self:flex-end;background:#0b1626;color:#fff;border-bottom-right-radius:4px}.iam.ai{align-self:flex-start;background:#fff;border:1px solid #e3e6ec;border-bottom-left-radius:4px}
.iam.sys{align-self:center;background:transparent;color:#667085;font-size:12.5px;padding:2px}.iact{align-self:stretch;background:#fff;border:1px solid #d7c08a;border-left:4px solid #c99d45;border-radius:10px;padding:10px 12px}
.iact h4{margin:0 0 6px;font-size:14px}.iact table{width:100%;border-collapse:collapse;font-size:13px}.iact td,.iact th{padding:3px 4px;border-bottom:1px solid #eef0f3;text-align:left}.iact .n{text-align:right;white-space:nowrap}
.iact .err{color:#b42318;font-size:13px;margin-top:6px}.iact .row2{display:flex;gap:8px;margin-top:8px;align-items:center}.iact button{border-radius:8px;padding:5px 12px;font-size:13px;cursor:pointer;border:1px solid #0b1626;background:#fff;color:#0b1626;min-height:0}
.iact button.ok{background:#0b1626;color:#fff}.iact .st{font-size:12.5px;font-weight:600}.iact .st.g{color:#067647}.iact .st.r{color:#b42318}
#iaSug{display:flex;flex-wrap:wrap;gap:6px}#iaSug button{background:#fff;border:1px solid #d0d5dd;border-radius:999px;padding:5px 10px;font-size:12.5px;cursor:pointer;color:#0b1626;min-height:0;text-align:left}
#iaF{display:flex;gap:8px;padding:10px;border-top:1px solid #e3e6ec;background:#fff;align-items:stretch;margin:0}#iaPan #iaIn{flex:1;resize:none;height:46px!important;min-height:0!important;max-height:140px;border:1px solid #d0d5dd!important;border-radius:10px;padding:11px 12px;font:inherit;font-size:14.5px;box-shadow:none;outline-offset:0}
#iaPan #iaGo{border:0;border-radius:10px;background:#0b1626;color:#fff;padding:0 16px;cursor:pointer;font-weight:600;font-size:14px;min-height:0!important;height:46px!important}#iaGo:disabled{opacity:.5}
.iadots{display:inline-flex;gap:4px}.iadots i{width:6px;height:6px;border-radius:50%;background:#98a2b3;animation:iab 1s infinite}.iadots i:nth-child(2){animation-delay:.15s}.iadots i:nth-child(3){animation-delay:.3s}@keyframes iab{0%,80%{opacity:.3}40%{opacity:1}}
#iaPan header #iaMic,#iaPan header #iaMin{margin-left:6px}#iaPan #iaDic{width:46px;min-width:46px;height:46px;min-height:0;padding:0;border-radius:10px;border:1px solid #d0d5dd;background:#fff;font-size:18px;cursor:pointer}#iaPan #iaDic.on{background:#c0392b;border-color:#c0392b;color:#fff;font-size:13px;font-weight:700;width:auto;padding:0 12px;animation:iab 1.2s infinite}#iaDicEtat{display:none;padding:6px 12px;font-size:13px;background:#fdecea;color:#8e2a1f;border-top:1px solid #f5c6c0}#iaDicEtat.on{display:block}#iaDicEtat.fin{display:block;background:#eaf6ee;color:#1e6b3a;border-color:#bfe3cc}#iaPan header #iaMic.on{background:#c0392b;border-color:#c0392b}
#iaVoix{display:none;align-items:center;gap:8px;padding:6px 12px;background:#fff7e6;border-top:1px solid #f0dcae;font-size:12.5px;color:#7a5a12}#iaPan.voix #iaVoix{display:flex}
#iaVoix i{width:9px;height:9px;border-radius:50%;background:#c0392b;animation:iab 1.2s infinite}#iaVoix span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#iaVoix label{display:flex;gap:4px;align-items:center;cursor:pointer;white-space:nowrap}#iaPan #iaVoix input{width:14px!important;height:14px!important;min-height:0!important;margin:0}
#iaPan.mini{height:auto!important}#iaPan.mini #iaLog{max-height:150px;flex:none}#iaPan.mini #iaSug{display:none}
#iaBtn.ecoute{background:#c0392b}
@media print{#iaBtn,#iaPan{display:none!important}}`;
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9.4 13.8 11.2 12 16 10.2 11.2 5.5 9.4 10.2 7.6z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';

let A=null,LOG=[],BUSY=false;
const key=()=>'ia-'+(A?.id||'x');
const save=()=>{try{sessionStorage.setItem(key(),JSON.stringify(LOG.slice(-40)))}catch(e){}};
const load=()=>{try{LOG=JSON.parse(sessionStorage.getItem(key())||'[]')}catch(e){LOG=[]}};
const $=id=>document.getElementById(id);

function render(){const l=$('iaLog');if(!l)return;
  l.innerHTML=(LOG.length?'':`<div class="iam ai">${esc(A.accueil)}</div><div id="iaSug">${A.exemples.map(x=>`<button type="button" data-ex="${esc(x)}">${esc(x)}</button>`).join('')}</div>`)+
   LOG.map((m,i)=>m.cache?'':m.r==='me'?`<div class="iam me">${esc(m.t)}</div>`:m.r==='tool'?`<div class="iam sys">🔍 ${esc((m.t.match(/(\d+) résultat/)||[])[1]?m.t.match(/(\d+) résultat/)[1]+' résultat(s) trouvé(s)':'Recherche effectuée')}</div>`:m.r==='sys'?`<div class="iam sys">${esc(m.t)}</div>`:m.r==='act'?carte(m,i):`<div class="iam ai">${esc(m.t)}</div>`).join('')+
   (BUSY?'<div class="iam ai"><span class="iadots"><i></i><i></i><i></i></span></div>':'');l.scrollTop=1e6}
function carte(m,i){const d=A.actions[m.a.type];let prev='',err='';try{const v=d.verifier?d.verifier(m.a):null;if(v)err=v;prev=d.apercu(m.a)}catch(e){err=e.message}
  return `<div class="iact"><h4>${esc(d.titre(m.a))}</h4>${prev}${err?`<div class="err">${esc(err)}</div>`:''}<div class="row2">${m.s==='ok'?`<span class="st g">✓ ${esc(m.res||'Fait')}</span>`:m.s==='no'?'<span class="st r">Annulé</span>':m.s==='err'?`<span class="st r">${esc(m.res)}</span>`:m.s==='run'?'<span class="st">En cours…</span>':err?`<button type="button" data-no="${i}">Ignorer</button>`:`<button type="button" class="ok" data-ok="${i}">Confirmer</button><button type="button" data-no="${i}">Annuler</button>`}</div></div>`}

function prompt(extra){const h=LOG.filter(m=>m.r!=='sys').slice(-24).map(m=>m.r==='me'?(m.v?'Utilisateur (dicté à voix haute, transcription automatique : des mots ou des noms de clients peuvent être mal écrits; interprète selon le contexte et la liste des clients, et demande seulement si c’est vraiment ambigu) : ':'Utilisateur : ')+m.t:m.r==='act'?`(Action proposée ${m.a.type} — ${m.s==='ok'?'confirmée et exécutée : '+(m.res||''):m.s==='no'?'refusée':m.s==='err'?'échouée : '+m.res:'en attente'})`:m.r==='tool'?'Résultat de recherche :\n'+m.t:'Assistant : '+m.t).join('\n');
  return `Tu es l'assistant IA de Boujrad CPA Inc. (cabinet comptable au Québec) dans ${A.nom}. Date du jour : ${new Date().toLocaleDateString('fr-CA')}.
Tu es un comptable CPA d'expérience qui travaille avec l'équipe : tu parles comme un collègue, en français québécois naturel, chaleureux et direct, en phrases simples et courtes (pas de listes à puces, pas de formules toutes faites comme « Je comprends votre demande » ou « N'hésitez pas »). Tu tutoies si l'utilisateur tutoie. Tu peux répondre aux questions, chercher des données et proposer des actions.
DICTÉE VOCALE : les messages arrivent souvent dictés à voix haute, avec des erreurs de reconnaissance. Comprends l'intention, pas les mots exacts : « TPS-TVK »/« TPS TV cas » = TPS-TVQ, « dix soixante »/« 10 60 »/« 10,60 » = compte 1060, « AMEX »/« à mex » = American Express, « BNR »/« bénéfice non réparti » = 3500, « acompte »/« à compte » = acompte d'impôt, « Elavon »/« et la von » = Elavon, « PayPal »/« pépal » = PayPal, « régul »/« régularisation », « CTI »/« c'est t'y » = crédit de taxe. Si un mot ne fait aucun sens, devine d'après l'écran et le contexte; ne demande de répéter que si deux lectures mènent à des actions différentes.
FAÇON DE TRAVAILLER : avant de proposer une modification, vérifie dans le contexte (ou avec un outil) les soldes et les transactions touchées, et explique en une phrase l'effet (ex. « le 2340 retombe à zéro »). Si tu n'es pas sûr d'un fait (qui a payé, à quoi sert un virement), dis-le et pose UNE question précise au lieu de deviner.

${A.guide}

RÈGLES
- Réponds UNIQUEMENT avec un objet JSON : {"message":"texte court pour l'utilisateur","outils":[...],"actions":[...]}. Les tableaux peuvent être vides.
- "outils" : recherches en lecture seule. Elles sont exécutées tout de suite et leurs résultats te sont renvoyés : n'écris alors qu'un court message d'attente. N'utilise un outil que si l'information n'est pas déjà dans le contexte.
- "actions" : modifications. Elles ne sont exécutées qu'après la confirmation de l'utilisateur; dans "message", résume ce que tu proposes.
- N'invente jamais un compte, un client, une transaction ou un identifiant : utilise seulement ceux du contexte ou des résultats de recherche. S'il manque une information, pose la question sans proposer d'action.
- Les montants sont en dollars avec un point décimal (ex. 1234.56).

CONTEXTE ACTUEL
${extra.contexte}

CONVERSATION
${h}`}

async function tour(){BUSY=true;render();$('iaGo').disabled=true;
  try{for(let k=0;k<4;k++){const ctx=await A.contexte();const r=await A.ask(prompt({contexte:ctx}));
      const outils=Array.isArray(r?.outils)?r.outils:[],actions=Array.isArray(r?.actions)?r.actions:[];
      if(outils.length&&k<3){const res=[];for(const o of outils.slice(0,3)){const f=A.outils[o?.type];{const x=f?await f(o).catch(e=>'Erreur : '+e.message):'Outil inconnu : '+o?.type;res.push(`Résultat de l’outil ${o?.type} :\n`+(typeof x==='string'?x:JSON.stringify(x)))}}
        if(r.message)LOG.push({r:'sys',t:r.message});LOG.push({r:'tool',t:res.join('\n\n').slice(0,40000)});render();continue}
      if(r?.message)LOG.push({r:'ai',t:String(r.message)});
      for(const a of actions){if(!a||!A.actions[a.type])continue;if(A.actions[a.type].auto){try{const res=await A.actions[a.type].executer(a);LOG.push({r:'sys',t:res||'Fait'});try{A.apres&&A.apres()}catch(e){}}catch(e){LOG.push({r:'sys',t:'Impossible : '+e.message})}}else{try{if(A.actions[a.type].capture)a._avant=A.actions[a.type].capture(a)}catch(e){}LOG.push({r:'act',a,s:''})}}
      break}}
  catch(e){LOG.push({r:'ai',t:'Je n’ai pas pu répondre ('+(e.message||'erreur')+'). Réessayez dans un instant.'})}
  BUSY=false;save();render();$('iaGo').disabled=false;if(!VOIX)$('iaIn').focus();
  if(VOIX){const last=[...LOG].reverse().find(m=>m.r==='ai');const att=LOG.some(m=>m.r==='act'&&!m.s);const t=(last?last.t:'')+(att?' Dites « confirme » pour appliquer, ou « annule ».':'');if(t)dire(t);else ecouter()}}


/* ---------- mode vocal : reconnaissance continue (fr-CA) + réponses lues à voix haute ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let REC=null,VOIX=false,PARLE=false,tampon='',minuterie=null;
const CONF=/^(oui|ok|confirme|confirmer|vas-y|vas y|go|c'est bon|parfait|approuve|applique)\b/i,ANNU=/^(non|annule|annuler|laisse faire|oublie)\b/i;
/* voix : les voix françaises de l'appareil, les plus naturelles d'abord (Microsoft « Natural/Online », Google); le choix est retenu */
const voixFr=()=>{const sc=v=>(/natural|online|neural/i.test(v.name)?0:/google/i.test(v.name)?1:2)*10+(/fr-CA/i.test(v.lang)?0:1);return(window.speechSynthesis?speechSynthesis.getVoices():[]).filter(v=>/^fr/i.test(v.lang)).sort((a,b)=>sc(a)-sc(b))};
/* voix naturelles du Québec (Azure, par la fonction ia-voix) : proposées en premier; si elles ne sont pas configurées, la voix de l'appareil prend le relais */
const NAT=[['fr-CA-SylvieNeural','Sylvie (Québec)'],['fr-CA-AntoineNeural','Antoine (Québec)'],['fr-CA-JeanNeural','Jean (Québec)'],['fr-CA-ThierryNeural','Thierry (Québec)']];let NATOK=true,AUD=null;
const choixVoix=()=>{let n='';try{n=localStorage.getItem('tlVoix')||''}catch(e){}return n};
const natChoisie=()=>{if(!NATOK||!A?.tts)return null;const n=choixVoix();return n.startsWith('az:')?n.slice(3):n?null:NAT[0][0]};
function voixChoisie(){const L=voixFr(),n=choixVoix();return L.find(v=>v.name===n)||L[0]||null}
function remplirVoix(){const sel=$('iaVoixSel');if(!sel)return;const L=voixFr(),c=voixChoisie(),na=natChoisie();sel.innerHTML=(NATOK&&A?.tts?`<optgroup label="Voix naturelles">${NAT.map(([k,l])=>`<option value="az:${k}"${na===k?' selected':''}>${l} ✦</option>`).join('')}</optgroup><optgroup label="Voix de l’appareil">`:'')+L.map(v=>`<option value="${v.name.replace(/"/g,'&quot;')}"${c&&v.name===c.name?' selected':''}>${v.name.replace(/^Microsoft |^Google /,'').replace(/</g,'&lt;')}${/natural|online|neural/i.test(v.name)?' ★':''}</option>`).join('')||'<option>Voix de l’appareil</option>'}
if(window.speechSynthesis)speechSynthesis.onvoiceschanged=remplirVoix;
const pourDire=t=>String(t).replace(/[*_#`>|]/g,'').replace(/\p{Extended_Pictographic}/gu,'').replace(/\s+/g,' ').trim();
let DIT='',DITQ=0;const norm=x=>String(x).toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const echo=x=>{const a=norm(x);if(!a||Date.now()-DITQ>20000)return false;const b=norm(DIT);if(b.includes(a))return true;const w=a.split(' '),n=w.filter(m=>b.split(' ').includes(m)).length;return w.length>=3&&n/w.length>=.8};
async function dire(t){if(!$('iaTts')?.checked)return;t=pourDire(t);if(!t)return;DIT=t;DITQ=Date.now();etatV('🔊 Je réponds… le micro reprend après.');
  const na=natChoisie();if(na){PARLE=true;try{REC&&REC.abort()}catch(e){}speechSynthesis?.cancel();try{AUD?.pause()}catch(e){}
    try{const b=await A.tts(t.slice(0,900),na);const u=URL.createObjectURL(b);AUD=new Audio(u);const fin=()=>{URL.revokeObjectURL(u);DITQ=Date.now();setTimeout(()=>{PARLE=false;if(VOIX)ecouter()},450)};AUD.onended=fin;AUD.onerror=fin;await AUD.play();return}
    catch(e){PARLE=false;if(e?.status===503||/non configurée/.test(e?.message||'')){NATOK=false;remplirVoix()}}}
  if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(t.slice(0,600));u.lang='fr-CA';u.rate=1.05;
  const v=voixChoisie();if(v){u.voice=v;u.lang=v.lang}
  PARLE=true;try{REC&&REC.abort()}catch(e){}u.onend=u.onerror=()=>{DITQ=Date.now();setTimeout(()=>{PARLE=false;if(VOIX)ecouter()},450)};speechSynthesis.cancel();speechSynthesis.speak(u)}
const etatV=t=>{const h=$('iaHeard');if(h&&VOIX)h.textContent=t};
function ecouter(){if(!SR||!VOIX||PARLE||BUSY)return;try{REC.start()}catch(e){}if(!tampon)etatV('🔴 Je vous écoute… parlez, puis faites une courte pause.')}
function voix(on){if(on&&!SR){LOG.push({r:'sys',t:'La reconnaissance vocale n’est pas offerte par ce navigateur : utilisez Chrome ou Edge.'});render();return}
  VOIX=on;try{sessionStorage.setItem('ia-voix',on?'1':'')}catch(e){}$('iaPan').classList.toggle('voix',on);$('iaMic').classList.toggle('on',on);$('iaMic').setAttribute('aria-pressed',on);$('iaBtn').classList.toggle('ecoute',on);
  if(on){if(!REC){REC=new SR();REC.lang='fr-CA';REC.continuous=true;REC.interimResults=true;
      REC.onresult=e=>{let fin='',tmp='';for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)fin+=r[0].transcript;else tmp+=r[0].transcript}
        if(fin&&!echo(fin))tampon=(tampon+' '+fin).trim();$('iaHeard').textContent=(tampon+' '+tmp).trim()||'Je vous écoute…';
        clearTimeout(minuterie);if(tampon&&!tmp)minuterie=setTimeout(()=>{const t=tampon;tampon='';$('iaHeard').textContent='…';envoyer(t,1)},1300)};
      REC.onend=()=>{if(VOIX&&!PARLE&&!BUSY)setTimeout(ecouter,250)};REC.onerror=e=>{if(e.error==='not-allowed'){voix(false);LOG.push({r:'sys',t:'Le micro est bloqué : autorisez-le dans le navigateur.'});render()}}}
    ecouter()}else{try{REC&&REC.abort()}catch(e){}speechSynthesis?.cancel();try{AUD?.pause()}catch(e){}clearTimeout(minuterie);tampon=''}}
/* ---------- dictée : un clic pour parler, un clic pour arrêter; le texte s'écrit dans la zone, on le vérifie, puis on l'envoie ---------- */
let DREC=null,DIC=false,DBASE='',DFIN='';
const grandir=()=>{const x=$('iaIn');if(!x)return;x.style.setProperty('height','46px','important');x.style.setProperty('height',Math.min(140,Math.max(46,x.scrollHeight+2))+'px','important')};
function dicEtat(t,cl){const e=$('iaDicEtat');if(!e)return;e.textContent=t||'';e.className=cl||''}
function dictee(on){const b=$('iaDic');if(on&&!SR){dicEtat('La dictée n’est pas offerte par ce navigateur : utilisez Chrome ou Edge.','on');return}
  if(on){if(VOIX)voix(false);DIC=true;DBASE=$('iaIn').value.trim();DFIN='';b.classList.add('on');b.textContent='■ Arrêter';b.setAttribute('aria-pressed','true');
    dicEtat('🔴 J’écoute… parlez normalement. Cliquez sur « Arrêter » quand vous avez fini.','on');
    DREC=new SR();DREC.lang='fr-CA';DREC.continuous=true;DREC.interimResults=true;
    DREC.onresult=e=>{let tmp='';for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)DFIN=(DFIN+' '+r[0].transcript).trim();else tmp+=r[0].transcript}
      $('iaIn').value=[DBASE,DFIN,tmp.trim()].filter(Boolean).join(' ');grandir();$('iaIn').scrollTop=1e6};
    DREC.onerror=e=>{if(e.error==='not-allowed'){dicEtat('Le micro est bloqué : autorisez-le dans le navigateur (icône du cadenas, à gauche de l’adresse).','on');DIC=false}else if(e.error==='no-speech')dicEtat('Je n’entends rien… vérifiez le micro, puis parlez.','on')};
    DREC.onend=()=>{if(DIC){try{DREC.start()}catch(x){dictee(false)}}else finDictee()};
    try{DREC.start()}catch(x){}}
  else{DIC=false;try{DREC&&DREC.stop()}catch(x){finDictee()}}}
function coupeDictee(){DIC=false;const r=DREC;if(r){r.onresult=null;r.onend=null;r.onerror=null;try{r.abort()}catch(x){}}DREC=null;const b=$('iaDic');if(b){b.classList.remove('on');b.textContent='🎤';b.setAttribute('aria-pressed','false')}dicEtat('','')}
function finDictee(){const b=$('iaDic');if(!b)return;b.classList.remove('on');b.textContent='🎤';b.setAttribute('aria-pressed','false');DREC=null;
  const t=$('iaIn').value.trim();dicEtat(t?'✓ Voici ce que j’ai compris. Corrigez au besoin, puis cliquez sur « Envoyer ».':'',t?'fin':'');$('iaIn').focus();
  setTimeout(()=>{if($('iaDicEtat')?.className==='fin'&&!DIC)dicEtat('','')},12000)}
function confirmerTout(oui){const P=LOG.map((m,i)=>[m,i]).filter(([m])=>m.r==='act'&&!m.s);if(!P.length)return false;
  (async()=>{for(const[m]of P){if(!oui){m.s='no';continue}m.s='run';render();try{m.res=await A.actions[m.a.type].executer(m.a)||'Fait';m.s='ok';try{A.apres&&A.apres()}catch(e){}}catch(err){m.res='Impossible : '+(err.message||err);m.s='err'}}save();render();
    const r=P.map(([m])=>m.s==='ok'?m.res:m.s==='no'?'Annulé':m.res).join('. ');if(VOIX)dire(r)})();return true}
function envoyer(t,vocal){t=String(t||'').trim();if(!t||BUSY)return;setTimeout(grandir,0);etatV('⏳ J’ai compris : « '+t.slice(0,80)+(t.length>80?'…':'')+' ». Je réfléchis…');LOG.push({r:'me',t,...(vocal?{v:1}:{})});$('iaIn').value='';
  if(t.length<40&&(CONF.test(t)||ANNU.test(t))&&confirmerTout(CONF.test(t))){save();render();return}
  tour()}

function init(cfg){A={exemples:[],outils:{},actions:{},accueil:'Bonjour! Que puis-je faire pour vous?',...cfg};load();
  if(!$('iaBtn')){const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
    document.body.insertAdjacentHTML('beforeend',`<button id="iaBtn" type="button" aria-label="Assistant IA" title="Assistant IA">${ICON}</button>
    <section id="iaPan" hidden role="dialog" aria-label="Assistant IA"><header>${ICON.replace('<svg','<svg width="20" height="20"')}<div><b>Assistant IA</b><small id="iaSub"></small></div><button type="button" id="iaNew">Nouvelle</button><button type="button" id="iaMic" title="Mode conversation : l’assistant écoute en continu et répond à voix haute" aria-pressed="false">🗣️ Conversation</button><button type="button" id="iaMin" title="Réduire pour naviguer">▁</button><button type="button" id="iaX" aria-label="Fermer">✕</button></header>
    <div id="iaLog"></div><div id="iaVoix"><i></i><span id="iaHeard">Je vous écoute… naviguez librement dans l’intranet et parlez-moi.</span><label><input type="checkbox" id="iaTts" checked> Réponses à voix haute</label><select id="iaVoixSel" title="Voix de l’assistant (★ = voix naturelle)" style="width:auto;max-width:170px;font-size:12px;padding:2px 4px;margin-left:6px"></select></div><div id="iaDicEtat" role="status" aria-live="polite"></div><form id="iaF"><button type="button" id="iaDic" title="Dicter : parlez, puis cliquez sur Arrêter. Le texte s’écrit ici, vous le vérifiez, puis vous l’envoyez." aria-pressed="false">🎤</button><textarea id="iaIn" placeholder="Demandez quelque chose…" aria-label="Message à l’assistant"></textarea><button id="iaGo">Envoyer</button></form></section>`);
    $('iaBtn').onclick=()=>{const p=$('iaPan');p.hidden=!p.hidden;if(!p.hidden){render();$('iaIn').focus()}};
    $('iaX').onclick=()=>{$('iaPan').hidden=true};
    $('iaNew').onclick=()=>{if(BUSY)return;LOG=[];save();render()};
    remplirVoix();$('iaVoixSel').onchange=e=>{try{localStorage.setItem('tlVoix',e.target.value)}catch(x){}const t=$('iaTts');if(t&&!t.checked)t.checked=true;dire('Bonjour, voici ma nouvelle voix.')};
    $('iaMic').onclick=()=>{if(DIC)dictee(false);voix(!VOIX)};$('iaDic').onclick=()=>dictee(!DIC);$('iaIn').addEventListener('input',grandir);$('iaMin').onclick=()=>$('iaPan').classList.toggle('mini');
    $('iaF').onsubmit=e=>{e.preventDefault();coupeDictee();envoyer($('iaIn').value)};
    $('iaIn').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();coupeDictee();envoyer($('iaIn').value)}};
    $('iaLog').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.ex){envoyer(b.dataset.ex);return}
      if(b.dataset.no){LOG[+b.dataset.no].s='no';save();render();return}
      if(b.dataset.ok){const m=LOG[+b.dataset.ok];m.s='run';render();try{m.res=await A.actions[m.a.type].executer(m.a)||'Fait';m.s='ok';try{A.apres&&A.apres()}catch(e){}}catch(err){m.res='Impossible : '+(err.message||err);m.s='err'}save();render()}}}
  $('iaSub').textContent=A.nom;render();
  try{if(sessionStorage.getItem('ia-voix')==='1'&&SR){$('iaPan').hidden=false;$('iaPan').classList.add('mini');voix(true)}}catch(e){}}
window.ASSISTANT={init,refresh:()=>render(),demander:t=>{const p=$('iaPan');if(!p)return;p.hidden=false;render();envoyer(t)},
  /* l'IA prend la parole la première (ex. questions de la boîte de dépôt) : la consigne n'est pas affichée */
  amorcer:t=>{const p=$('iaPan');if(!p||BUSY)return;p.hidden=false;p.classList.remove('mini');LOG.push({r:'me',t:String(t),cache:1});save();render();tour()}};
})();
