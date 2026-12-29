// Télécharge tous les fichiers du stockage Supabase (tous les compartiments) dans le dossier donné.
// Utilisé par la sauvegarde mensuelle (.github/workflows/sauvegarde-mensuelle.yml). Variables : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
import fs from 'node:fs'; import path from 'node:path';
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY, OUT = process.argv[2] || 'stockage';
if (!URL_ || !KEY) { console.error('SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY manquant'); process.exit(1); }
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY };
const j = async (u, o = {}) => { const r = await fetch(URL_ + u, { ...o, headers: { ...H, 'Content-Type': 'application/json', ...(o.headers || {}) } }); if (!r.ok) throw new Error(u + ' : ' + r.status + ' ' + await r.text()); return r.json(); };
let n = 0, octets = 0;
async function dossier(b, prefix) {
  for (let off = 0; ; off += 1000) {
    const L = await j(`/storage/v1/object/list/${b}`, { method: 'POST', body: JSON.stringify({ prefix, limit: 1000, offset: off, sortBy: { column: 'name', order: 'asc' } }) });
    for (const o of L) {
      const p = prefix ? prefix + '/' + o.name : o.name;
      if (!o.id) { await dossier(b, p); continue; }            // sans id = sous-dossier
      const r = await fetch(`${URL_}/storage/v1/object/${b}/${p.split('/').map(encodeURIComponent).join('/')}`, { headers: H });
      if (!r.ok) { console.error('Échec', b, p, r.status); continue; }
      const buf = Buffer.from(await r.arrayBuffer()), f = path.join(OUT, b, p);
      fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); n++; octets += buf.length;
    }
    if (L.length < 1000) break;
  }
}
for (const b of await j('/storage/v1/bucket')) await dossier(b.name, '');
console.log(`${n} fichier(s), ${(octets / 1048576).toFixed(1)} Mo`);
