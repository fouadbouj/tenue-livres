/* ---------- lecture de fichiers ---------- */
const loadScript=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ko;document.head.appendChild(s)});
function decode(buf){let s=new TextDecoder('utf-8').decode(buf);if(s.includes(String.fromCharCode(0xFFFD)))s=new TextDecoder('windows-1252').decode(buf);return s.replace(/^﻿/,'')}
function parseCSV(text){const first=text.split(/\r?\n/).slice(0,8).join('\n');const d=[';',',','\t'].map(c=>[c,first.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const rows=[];let row=[],cell='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
    else if(c==='"')q=true;else if(c===d){row.push(cell);cell=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row.map(x=>x.trim()));row=[];cell=''}
    else cell+=c}
  row.push(cell);if(row.some(x=>x.trim()))rows.push(row.map(x=>x.trim()));return rows}
async function readXlsx(f){if(!window.XLSX)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
  const wb=XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:true});const ws=wb.Sheets[wb.SheetNames[0]];
  /* une cellule date formatée « m/j/aa » (format américain par défaut d'Excel et de QuickBooks) sortait en « 1/15/26 » malgré dateNF :
     on écrit toujours les dates en AAAA-MM-JJ (+30 s : SheetJS arrondit parfois à 23:59:59 la veille) */
  const isoL=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  for(const k in ws){const c=ws[k];if(k[0]!=='!'&&c&&c.t==='d'&&c.v instanceof Date&&!isNaN(c.v))c.w=isoL(new Date(c.v.getTime()+30000))}
  return XLSX.utils.sheet_to_json(ws,{header:1,raw:false,dateNF:'yyyy-mm-dd',defval:''}).map(r=>r.map(x=>String(x).trim())).filter(r=>r.some(Boolean))}
const PDFDOC=new WeakMap();
async function pdfImage(f,n){const doc=PDFDOC.get(f);const pg=await doc.getPage(n);const vp=pg.getViewport({scale:2});const cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;
  await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;const b=await new Promise(ok=>cv.toBlob(ok,'image/jpeg',0.85));return new File([b],'page'+n+'.jpg',{type:'image/jpeg'})}
async function pdfPages(f){const V='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  if(!window.pdfjsLib){await loadScript(V+'pdf.worker.min.js');await loadScript(V+'pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc=V+'pdf.worker.min.js'}
  let doc;try{doc=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise}catch(e){throw new Error(/password/i.test(e?.name+e?.message)?'le PDF est protégé par un mot de passe':'le fichier PDF ne s’ouvre pas ('+(e?.message||e)+')')}
  PDFDOC.set(f,doc);const pages=[];
  for(let p=1;p<=doc.numPages;p++){const tc=await(await doc.getPage(p)).getTextContent();const rows=new Map();
    tc.items.forEach(it=>{const y=Math.round(it.transform[5]/3);(rows.get(y)||rows.set(y,[]).get(y)).push(it)});
    pages.push([...rows].sort((a,b)=>b[0]-a[0]).map(([,it])=>it.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ').replace(/\s+/g,' ').trim()).filter(Boolean).join('\n'))}
  return pages}
const rowsOf=async f=>/\.xlsx?$/i.test(f.name)?readXlsx(f):parseCSV(decode(await f.arrayBuffer()));

