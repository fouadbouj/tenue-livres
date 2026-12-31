// Fonction serveur « wa-agent » : la secrétaire WhatsApp du cabinet.
// Elle lit toute la Gestion (factures, tâches, contrats, paiements gouvernementaux, messages, notes, rendez-vous, agenda Outlook)
// pour répondre aux questions; elle crée tâches et notes directement (internes); tout le reste (facture, courriel, message au portail,
// facture payée ou annulée, nouveau client, agenda bloqué) passe par un aperçu et attend « OK ».
// Un associé écrit ou envoie un vocal au numéro WhatsApp du cabinet (« envoie une facture de 40 $ à Finnect pour la mise à jour REQ »,
// « écris à Karim que ses T4 sont prêts »). L'IA comprend, trouve le client, prépare la facture ou le courriel, et renvoie un APERÇU.
// Rien ne part avant que l'associé réponde « OK ». « Non » annule; toute autre réponse corrige l'aperçu.
//
// Sécurité : seuls les numéros inscrits dans WA_UTILISATEURS sont écoutés (les autres sont ignorés et notés au journal);
// chaque requête de Meta est vérifiée par sa signature (WA_APP_SECRET). Fonction déployée sans JWT (Meta n'en envoie pas).
//
// Secrets : WA_TOKEN (jeton permanent de l'utilisateur système Meta), WA_PHONE_ID (identifiant du numéro WhatsApp),
//   WA_VERIFY_TOKEN (mot choisi pour la vérification du webhook), WA_APP_SECRET (clé secrète de l'application Meta),
//   WA_UTILISATEURS : {"15145551234":{"nom":"Fouad Boujrad","courriel":"fouad.boujrad@boujradcpa.com"}, ...}
//   ANTHROPIC_API_KEY, MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, COURRIEL_EXPEDITEUR (déjà en place).
//   Vocaux : OPENAI_API_KEY (transcription). Facultatif : MODELE_WA, MODELE_TRANSCRIPTION.
import { createClient } from "npm:@supabase/supabase-js@2";

const GRAPH_META = "https://graph.facebook.com/v21.0";
const MODELE = Deno.env.get("MODELE_WA") || "claude-opus-5-6";
const SITE = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
const TPS = 0.05, TVQ = 0.09975;
const r2 = (v: number) => Math.round((+v + Number.EPSILON) * 100) / 100;
const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const argent = (v: number, en = false) => new Intl.NumberFormat(en ? "en-CA" : "fr-CA", { style: "currency", currency: "CAD" }).format(+v || 0).replace(/[\u202f\u00a0]/g, " ");
const aujourdhui = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
const dLong = (x: string, en = false) => new Date(x.slice(0, 10) + "T12:00").toLocaleDateString(en ? "en-CA" : "fr-CA", en ? { month: "long", day: "numeric", year: "numeric" } : { day: "numeric", month: "long", year: "numeric" });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
type Associe = { nom: string; courriel: string; titre?: string };
function associes(): Record<string, Associe> {
  try { return JSON.parse(Deno.env.get("WA_UTILISATEURS") || "{}"); } catch { return {}; }
}
const numeroPropre = (n: string) => String(n || "").replace(/\D/g, "");

// ---------------- WhatsApp (API Cloud de Meta) ----------------
async function signatureOk(brut: string, entete: string | null) {
  const secret = Deno.env.get("WA_APP_SECRET");
  if (!secret || !entete?.startsWith("sha256=")) return false;
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(brut)));
  const hex = [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
  const attendu = entete.slice(7);
  if (hex.length !== attendu.length) return false;
  let d = 0; for (let i = 0; i < hex.length; i++) d |= hex.charCodeAt(i) ^ attendu.charCodeAt(i);
  return d === 0;
}
async function waEnvoyer(a: string, texte: string) {
  // WhatsApp limite un message à 4096 caractères
  for (let i = 0; i < texte.length; i += 4000) {
    const r = await fetch(`${GRAPH_META}/${Deno.env.get("WA_PHONE_ID")}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("WA_TOKEN")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: a, type: "text", text: { preview_url: false, body: texte.slice(i, i + 4000) } }),
    });
    if (!r.ok) throw new Error("WhatsApp (envoi) : " + (await r.text()).slice(0, 200));
  }
  await journal(a, "envoyé", texte);
}
async function waLu(id: string) {
  await fetch(`${GRAPH_META}/${Deno.env.get("WA_PHONE_ID")}/messages`, {
    method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("WA_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", status: "read", message_id: id }),
  }).catch(() => {});
}
async function transcrire(mediaId: string, indices: string) {
  const cle = Deno.env.get("OPENAI_API_KEY");
  if (!cle) throw new Error("VOCAUX_INACTIFS");
  const tok = Deno.env.get("WA_TOKEN");
  const m = await (await fetch(`${GRAPH_META}/${mediaId}`, { headers: { Authorization: `Bearer ${tok}` } })).json();
  if (!m.url) throw new Error("vocal introuvable chez WhatsApp");
  const audio = await (await fetch(m.url, { headers: { Authorization: `Bearer ${tok}` } })).blob();
  const fd = new FormData();
  fd.append("file", new File([audio], "vocal.ogg", { type: m.mime_type || "audio/ogg" }));
  fd.append("model", Deno.env.get("MODELE_TRANSCRIPTION") || "gpt-4o-transcribe");
  // les noms de clients aident la transcription à bien les écrire
  fd.append("prompt", `Cabinet comptable au Québec (Boujrad CPA). Français québécois mêlé d'anglais. Noms possibles : ${indices}`.slice(0, 900));
  const r = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${cle}` }, body: fd });
  const j = await r.json();
  if (!r.ok) throw new Error("transcription : " + (j.error?.message || r.status));
  return String(j.text || "").trim();
}

// ---------------- Microsoft 365 (courriels) ----------------
let jetonMS: { v: string; exp: number } | null = null;
async function jeton() {
  if (jetonMS && jetonMS.exp > Date.now() + 60000) return jetonMS.v;
  const t = await fetch(`https://login.microsoftonline.com/${Deno.env.get("MS_TENANT_ID")}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: Deno.env.get("MS_CLIENT_ID")!, client_secret: Deno.env.get("MS_CLIENT_SECRET")!, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }),
  });
  const j = await t.json();
  if (!j.access_token) throw new Error("connexion Microsoft refusée");
  jetonMS = { v: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return jetonMS.v;
}
function signatureHtml(a: Associe) {
  const s = "font-size:13px;line-height:18px;color:#41506a";
  return `<br><table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;color:#0b1626;border-collapse:collapse">
 <tr><td style="padding:2px 18px 0 0;vertical-align:top;border-right:3px solid #c99d45"><a href="https://www.boujradcpa.com" style="text-decoration:none"><img src="${SITE}/courriel/bcpa.png" width="96" height="38" alt="bCPA. — Boujrad CPA" style="display:block;border:0"></a></td>
  <td style="padding:0 0 0 16px;vertical-align:top">
   <div style="font-size:16px;font-weight:bold;line-height:20px;color:#0b1626">${esc(a.nom)}</div>${a.titre ? `<div style="${s}">${esc(a.titre)}</div>` : ""}
   <div style="${s}"><a href="https://www.boujradcpa.com" style="color:#41506a;text-decoration:none">Boujrad CPA Inc. · Comptables professionnels agréés</a></div>
   <div style="${s};padding-top:6px">220-672, boulevard des Laurentides, Laval (Québec) H7G 2V9</div>
   <div style="font-size:13px;line-height:18px;padding-top:2px"><a href="mailto:${esc(a.courriel)}" style="color:#0b1626;text-decoration:none">${esc(a.courriel)}</a></div>
   <div style="font-size:13px;line-height:18px;padding-top:2px"><a href="https://www.boujradcpa.com" style="color:#0b1626;text-decoration:none;font-weight:bold">www.boujradcpa.com</a></div>
   <div style="font-size:13px;line-height:18px;padding-top:8px"><a href="${SITE}/rdv.html" style="color:#9a7224;text-decoration:none;font-weight:bold">Prendre rendez-vous</a> &nbsp;·&nbsp; <a href="${SITE}/portail.html" style="color:#9a7224;text-decoration:none;font-weight:bold">Portail client</a></div></td></tr>
 <tr><td colspan="2" style="padding-top:12px;font-size:10px;line-height:14px;color:#8a94a6;max-width:560px"><strong>CONFIDENTIEL</strong> — Ce courriel peut contenir des renseignements confidentiels destinés uniquement à son destinataire. Si vous l’avez reçu par erreur, merci de nous en aviser et de le supprimer. Pour votre sécurité, n’envoyez jamais votre numéro d’assurance sociale par courriel : déposez-le dans votre portail client.<br><strong>CONFIDENTIAL</strong> — This e-mail may contain confidential information intended only for its addressee. If you received it in error, please notify us and delete it.</td></tr></table>`;
}
function corpsHtml(texte: string, a: Associe) {
  const lien = (t: string) => esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1f3d6e">$1</a>');
  const paras = texte.replace(/\r/g, "").trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 12px">${p.split("\n").map(lien).join("<br>")}</p>`).join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;color:#0b1626">${paras}</div>${signatureHtml(a)}`;
}
// Envoie depuis la boîte de l'associé. Si Microsoft refuse l'envoi (permission Mail.Send pas donnée pour cette boîte),
// le courriel est laissé en brouillon dans son Outlook : rien n'est perdu, il l'envoie d'un clic.
async function courriel(boite: string, a: Associe, o: { a: string[]; cc?: string[]; objet: string; texte: string }) {
  const message = {
    subject: o.objet.slice(0, 250), body: { contentType: "HTML", content: corpsHtml(o.texte, a) },
    toRecipients: o.a.map((x) => ({ emailAddress: { address: x } })),
    ccRecipients: (o.cc || []).map((x) => ({ emailAddress: { address: x } })),
  };
  const h = { Authorization: `Bearer ${await jeton()}`, "Content-Type": "application/json" };
  const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(boite)}/sendMail`, { method: "POST", headers: h, body: JSON.stringify({ message, saveToSentItems: true }) });
  if (r.ok) return "envoyé";
  const err = await r.text();
  if (r.status === 403 || r.status === 401) {
    const b = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(boite)}/messages`, { method: "POST", headers: h, body: JSON.stringify(message) });
    if (b.ok) return "brouillon";
  }
  throw new Error("Microsoft : " + err.slice(0, 200));
}

// ---------------- Données du cabinet ----------------
async function parametres() {
  const { data } = await admin.from("cc_parametres").select("cle,valeur").in("cle", ["cabinet", "facturation"]);
  const g = (k: string) => (data || []).find((x) => x.cle === k)?.valeur || {};
  return { CAB: g("cabinet") as Record<string, any>, PAR: g("facturation") as Record<string, any> };
}
const sansAccent = (s: string) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// distance d'édition (fautes de frappe, vocaux mal transcrits : « finect » → Finnect)
function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const VIDES = new Set(["inc", "ltee", "ltd", "les", "des", "and", "the", "cie", "enr", "senc", "corp", "pour", "facture", "courriel"]);
async function chercherClients(texte: string) {
  const { data } = await admin.from("cc_clients").select("id,nom,contact,courriel,langue,actif,contacts").limit(3000);
  const mots = sansAccent(texte).split(/[^a-z0-9@.]+/).filter((m) => m.length > 1 && !VIDES.has(m));
  const note = (c: any) => {
    const h = sansAccent([c.nom, c.contact, c.courriel, ...(Array.isArray(c.contacts) ? c.contacts.map((x: any) => `${x.nom || ""} ${x.courriel || ""}`) : [])].join(" "));
    const jetons = h.split(/[^a-z0-9@.]+/).filter(Boolean);
    let n = 0;
    for (const m of mots) {
      if (h.includes(m)) { n += m.length; continue; }
      if (m.length < 4) continue;
      const tol = m.length >= 8 ? 2 : 1;
      if (jetons.some((t) => distance(m, t) <= tol || (t.length >= 5 && distance(m, t.slice(0, m.length)) <= tol))) n += m.length - 1;
    }
    return n + (c.actif === false ? -1 : 0);
  };
  return (data || []).map((c) => ({ c, n: note(c) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 8)
    .map(({ c }) => ({ id: c.id, nom: c.nom, contact: c.contact, courriel: c.courriel, langue: c.langue || "fr", actif: c.actif !== false }));
}
async function nomsClients() {
  const { data } = await admin.from("cc_clients").select("nom").eq("actif", true).limit(400);
  return (data || []).map((c) => c.nom).join(", ");
}

// ---------------- Factures ----------------
type Ligne = { description: string; montant: number; nt?: boolean };
function calculer(lignes: Ligne[], taxable = true) {
  const st = r2(lignes.filter((l) => !l.nt).reduce((s, l) => s + +l.montant, 0)), nt = r2(lignes.filter((l) => l.nt).reduce((s, l) => s + +l.montant, 0));
  const tps = taxable ? r2(st * TPS) : 0, tvq = taxable ? r2(st * TVQ) : 0;
  return { sous_total: st, tps, tvq, total: r2(st + tps + tvq + nt) };
}
function texteFacture(f: any, c: any, PAR: any) {
  const en = c.langue === "en", qui = (c.contact || c.nom || "").trim(), lien = `${SITE}/payer.html?f=${f.jeton}`;
  const desc = (f.lignes || []).map((l: Ligne) => String(l.description).replace(/\.$/, "")).map((d: string) => en ? d : d.charAt(0).toLowerCase() + d.slice(1)).join(", ");
  const modes = [PAR.carte === "oui" ? (en ? `• Credit card: pay securely online at ${lien}` : `• Carte de crédit : payez en ligne en toute sécurité au ${lien}`) : "",
    PAR.interac ? (en ? `• Interac e-Transfer: send the amount to ${PAR.interac}, indicating invoice number ${f.numero} in the message` : `• Virement Interac : envoyez le montant à ${PAR.interac} en indiquant le numéro de facture ${f.numero} dans le message`) + (PAR.interacNote ? ` (${PAR.interacNote})` : "") : ""].filter(Boolean).join("\n");
  const ech = f.echeance && f.echeance > f.date ? (en ? `\nDue by: ${dLong(f.echeance, true)}` : `\nPayable au plus tard le : ${dLong(f.echeance)}`) : (en ? "\nPayable upon receipt" : "\nPayable sur réception");
  return en
    ? `Hello${qui ? " " + qui : ""},\n\nThank you for choosing Boujrad CPA Inc. Here is our invoice ${f.numero}${desc ? ` (${desc})` : ""}.\n\nTotal amount: ${argent(f.total, true)} (taxes included)${ech}\n\nPayment methods:\n${modes || "• Contact us for the payment method"}\n\nYour invoice online (to view, print or pay): ${lien}\n\nPlease do not hesitate to write to us if you have any questions.\n\nThank you for your trust!`
    : `Bonjour${qui ? " " + qui : ""},\n\nMerci d’avoir fait confiance à Boujrad CPA Inc. Voici notre facture ${f.numero}${desc ? ` (${desc})` : ""}.\n\nMontant total : ${argent(f.total)} (taxes incluses)${ech}\n\nModes de paiement :\n${modes || "• Communiquez avec nous pour le mode de paiement"}\n\nVotre facture en ligne (pour la voir, l’imprimer ou la payer) : ${lien}\n\nN’hésitez pas à nous écrire si vous avez des questions.\n\nMerci de votre confiance!`;
}

// ---------------- Lecture de la Gestion (sans rien modifier) ----------------
// Tables que la secrétaire peut lire. Jamais : numéros de compte bancaire, NAS, jetons de liens, HTML des contrats, mots de passe.
const TABLES: Record<string, { tri: string; desc: string }> = {
  cc_clients: { tri: "nom", desc: "dossiers clients (nom, contact, courriel, téléphone, type, forme, fin d'exercice, fréquences TPS/TVQ et DAS, NEQ, responsable, actif)" },
  cc_factures: { tri: "date", desc: "factures (numero, date, lignes, total, statut : à payer, payée, à prélever, transmise…, échéance, envoye_le, paye_le)" },
  cc_taches: { tri: "echeance", desc: "tâches (titre, détails, échéance, responsable, priorité, statut à faire/fait)" },
  cc_contrats: { tri: "created_at", desc: "lettres de mission / contrats (statut brouillon, envoyé, signé, annulé; envoye_le, signe_le, signe_nom)" },
  cc_publications: { tri: "echeance", desc: "documents et paiements gouvernementaux publiés au portail (titre, type, organisme, montant, échéance, vu_le, paye_le)" },
  cc_messages: { tri: "created_at", desc: "messages du portail (auteur client ou cabinet, texte, lu)" },
  cc_notes: { tri: "created_at", desc: "notes et historique du dossier (type, texte, auteur)" },
  cc_rendezvous: { tri: "debut", desc: "rendez-vous pris par les clients (début, fin, nom, motif, mode, statut, conseiller)" },
  cc_demandes: { tri: "fin", desc: "demandes de documents de tenue de livres par période (période, statut, échéance, reçu_le)" },
  cc_services: { tri: "created_at", desc: "questionnaires de service envoyés (service, titre, statut, reçu_le)" },
  cc_echeances: { tri: "fait_le", desc: "échéances marquées faites (clé, fait_le, par)" },
  cc_consultations: { tri: "created_at", desc: "preuves que le client a ouvert un contrat, une facture ou un document" },
};
const SENSIBLE = /^(?!lien_paiement$).*(compte|transit|institution|folio|nas|sin\b|jeton|html|mot_?de_?passe|password|secret|cle_|token|stripe)/i;
function nettoyer(o: any): any {
  if (Array.isArray(o)) return o.map(nettoyer);
  if (o && typeof o === "object") { const r: any = {}; for (const [k, v] of Object.entries(o)) if (!SENSIBLE.test(k)) r[k] = nettoyer(v); return r; }
  return typeof o === "string" && o.length > 600 ? o.slice(0, 600) + "…" : o;
}
async function consulter(i: any) {
  const t = TABLES[i.table];
  if (!t) return { erreur: "table inconnue", tables: Object.keys(TABLES) };
  let q: any = admin.from(i.table).select("*");
  if (i.client_id) q = q.eq(i.table === "cc_clients" ? "id" : "client_id", i.client_id);
  if (i.statut) q = q.eq("statut", i.statut);
  if (i.depuis) q = q.gte(t.tri, i.depuis);
  if (i.jusqua) q = q.lte(t.tri, i.jusqua);
  q = q.order(t.tri, { ascending: !!i.croissant }).limit(Math.min(+i.limite || 25, 100));
  const { data, error } = await q;
  if (error) return { erreur: error.message };
  if (i.table === "cc_factures") for (const f of data || []) if (f.jeton) f.lien_paiement = `${SITE}/payer.html?f=${f.jeton}`;
  return nettoyer(data);
}
// Tableau de bord : ce qui demande de l'attention
async function resume() {
  const auj = aujourdhui(), dans7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const [f, t, k, p, r] = await Promise.all([
    admin.from("cc_factures").select("numero,total,echeance,statut,client_id,envoye_le").in("statut", ["à payer", "rejetée"]).limit(500),
    admin.from("cc_taches").select("titre,echeance,priorite,responsable,client_id").eq("statut", "à faire").order("echeance", { ascending: true }).limit(200),
    admin.from("cc_contrats").select("numero,envoye_le,client_id").eq("statut", "envoyé").limit(200),
    admin.from("cc_publications").select("titre,montant,echeance,client_id,paye_le").is("paye_le", null).not("montant", "is", null).limit(300),
    admin.from("cc_rendezvous").select("debut,nom,motif,mode,conseiller").eq("statut", "confirmé").gte("debut", new Date().toISOString()).lte("debut", dans7 + "T23:59:59").order("debut", { ascending: true }),
  ]);
  const { data: cl } = await admin.from("cc_clients").select("id,nom").limit(3000);
  const nom = (id: string) => (cl || []).find((c) => c.id === id)?.nom || "";
  const fac = (f.data || []);
  return {
    aujourdhui: auj,
    factures_impayees: { nombre: fac.length, total: r2(fac.reduce((s, x) => s + +x.total, 0)), en_retard: fac.filter((x) => x.echeance && x.echeance < auj).map((x) => ({ ...x, client: nom(x.client_id) })).slice(0, 15) },
    taches_en_retard_ou_7_jours: (t.data || []).filter((x) => x.echeance && x.echeance <= dans7).map((x) => ({ ...x, client: nom(x.client_id) })).slice(0, 25),
    contrats_envoyes_non_signes: (k.data || []).map((x) => ({ ...x, client: nom(x.client_id) })),
    paiements_gouvernement_non_confirmes: (p.data || []).filter((x) => !x.echeance || x.echeance <= dans7).map((x) => ({ ...x, client: nom(x.client_id) })).slice(0, 25),
    rendez_vous_7_jours: r.data || [],
  };
}
async function agenda(a: Associe, de: string, au: string) {
  const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(a.courriel)}/calendarView?startDateTime=${de}T00:00:00&endDateTime=${au}T23:59:59&$select=subject,start,end,location,showAs,isAllDay&$orderby=start/dateTime&$top=60`,
    { headers: { Authorization: `Bearer ${await jeton()}`, Prefer: 'outlook.timezone="America/Toronto"' } });
  if (!r.ok) return { erreur: r.status === 403 ? "accès à l'agenda Outlook refusé par Microsoft pour cette boîte" : "agenda illisible (" + r.status + ")" };
  const j = await r.json();
  return (j.value || []).map((e: any) => ({ sujet: e.subject, debut: e.start?.dateTime?.slice(0, 16), fin: e.end?.dateTime?.slice(0, 16), lieu: e.location?.displayName || "", journee: e.isAllDay, occupe: e.showAs }));
}

// ---------------- Actions proposées puis exécutées après « OK » ----------------
type Attente =
  | { type: "facture"; client_id: string; client_nom: string; courriel: string | null; lignes: Ligne[]; taxable: boolean; echeance: string | null; envoyer: boolean; note?: string | null }
  | { type: "courriel"; a: string[]; cc: string[]; objet: string; texte: string; client_id: string | null; client_nom: string | null }
  | { type: "facture_payee"; facture_id: string; numero: string; total: number; client_nom: string; date: string; mode: string }
  | { type: "message_portail"; client_id: string; client_nom: string; texte: string }
  | { type: "bloquer_agenda"; sujet: string; debut: string; fin: string; journee: boolean }
  | { type: "nouveau_client"; nom: string; contact: string | null; courriel: string | null; telephone: string | null; type_client: string; langue: string }
  | { type: "annuler_facture"; facture_id: string; numero: string; total: number; client_nom: string };

const MODES_PAIEMENT: Record<string, string> = { interac: "Virement Interac", cheque: "Chèque", comptant: "Comptant", carte: "Carte de crédit", virement: "Virement bancaire", dpa: "Débit préautorisé", autre: "Autre" };
const heure = (x: string) => x.replace("T", " à ").slice(0, 18).replace(/:00$/, "");
function apercu(x: Attente) {
  const fin = "\n\nRéponds OK pour confirmer, ou dis-moi quoi changer.";
  switch (x.type) {
    case "facture": {
      const t = calculer(x.lignes, x.taxable);
      return `🧾 FACTURE — ${x.client_nom}\n${x.lignes.map((l) => `• ${l.description} : ${argent(l.montant)}${l.nt ? " (non taxable)" : ""}`).join("\n")}\nSous-total ${argent(t.sous_total)}${x.taxable ? ` · TPS ${argent(t.tps)} · TVQ ${argent(t.tvq)}` : " · sans taxes"}\nTOTAL ${argent(t.total)}${x.echeance ? `\nPayable au plus tard le ${dLong(x.echeance)}` : "\nPayable sur réception"}${x.note ? `\nNote : ${x.note}` : ""}\n${x.envoyer ? (x.courriel ? `Envoyée par courriel à ${x.courriel}, avec le lien pour payer.` : "⚠️ Aucun courriel au dossier : la facture sera créée sans être envoyée.") : "Créée seulement (pas envoyée)."}${fin}`;
    }
    case "courriel": return `✉️ COURRIEL\nÀ : ${x.a.join(", ")}${x.cc.length ? `\nCc : ${x.cc.join(", ")}` : ""}\nObjet : ${x.objet}\n\n${x.texte}\n\n(+ ta signature)${fin}`;
    case "facture_payee": return `💵 Marquer la facture ${x.numero} de ${x.client_nom} (${argent(x.total)}) comme PAYÉE le ${dLong(x.date)} (${MODES_PAIEMENT[x.mode] || x.mode}).${fin}`;
    case "message_portail": return `💬 MESSAGE DANS LE PORTAIL de ${x.client_nom} (il le verra à sa prochaine connexion) :\n\n${x.texte}${fin}`;
    case "bloquer_agenda": return `📅 BLOQUER TON AGENDA (Outlook, donc aussi les plages de prise de rendez-vous du site)\n${x.sujet}\n${x.journee ? `Journée(s) complète(s) : du ${dLong(x.debut)} au ${dLong(x.fin)}` : `Du ${heure(x.debut)} au ${heure(x.fin)}`}${fin}`;
    case "nouveau_client": return `👤 NOUVEAU DOSSIER CLIENT\n${x.nom} (${x.type_client})${x.contact ? `\nContact : ${x.contact}` : ""}${x.courriel ? `\nCourriel : ${x.courriel}` : ""}${x.telephone ? `\nTéléphone : ${x.telephone}` : ""}\nLangue : ${x.langue === "en" ? "anglais" : "français"}${fin}`;
    case "annuler_facture": return `🗑️ ANNULER la facture ${x.numero} de ${x.client_nom} (${argent(x.total)}). Elle reste dans l'historique, marquée annulée.${fin}`;
  }
}
async function executer(x: Attente, a: Associe): Promise<string> {
  switch (x.type) {
    case "facture": {
      const { CAB, PAR } = await parametres();
      const emetteur = { nom: CAB.nom || "Boujrad CPA Inc.", adresse: CAB.adresse || "220-672, boulevard des Laurentides", ville: CAB.ville || "Laval (Québec) H7G 2V9", tps: CAB.tps || PAR.tps || "", tvq: CAB.tvq || PAR.tvq || "", courriel: CAB.courrielFact || CAB.courriel || PAR.courriel || "", telephone: CAB.telephone || "" };
      const t = calculer(x.lignes, x.taxable);
      const { data: f, error } = await admin.from("cc_factures").insert({ client_id: x.client_id, lignes: x.lignes, ...t, mode: "autre", statut: "à payer", echeance: x.echeance, emetteur, note: x.note || null, date: aujourdhui() }).select("*").single();
      if (error) throw new Error("création de la facture : " + error.message);
      await admin.from("cc_notes").insert({ client_id: x.client_id, type: "note", texte: `Facture ${f.numero} (${argent(f.total)}) créée par WhatsApp`, auteur: a.nom });
      if (!x.envoyer || !x.courriel) return `✅ Facture ${f.numero} créée (${argent(f.total)}). Elle est dans Facturation et dans le portail du client${x.envoyer ? ", mais pas envoyée : aucun courriel au dossier" : ""}.`;
      const { data: c } = await admin.from("cc_clients").select("*").eq("id", x.client_id).single();
      const en = c?.langue === "en";
      // envoyée de la boîte du cabinet, comme les factures envoyées depuis la Gestion
      const boite = Deno.env.get("COURRIEL_EXPEDITEUR") || a.courriel;
      const etat = await courriel(boite, a, { a: [x.courriel], objet: en ? `Invoice ${f.numero} — Boujrad CPA Inc.` : `Facture ${f.numero} — Boujrad CPA Inc.`, texte: texteFacture(f, c || {}, PAR) });
      if (etat === "envoyé") {
        await admin.from("cc_factures").update({ envoye_le: new Date().toISOString() }).eq("id", f.id);
        await admin.from("cc_notes").insert({ client_id: x.client_id, type: "courriel", texte: `Facture ${f.numero} (${argent(f.total)}) envoyée à ${x.courriel} (WhatsApp)`, auteur: a.nom });
        return `✅ Facture ${f.numero} (${argent(f.total)}) créée et envoyée à ${x.courriel}.`;
      }
      return `✅ Facture ${f.numero} créée. Le courriel est en brouillon dans Outlook (${boite}) : Microsoft n'a pas permis l'envoi direct.`;
    }
    case "courriel": {
      const etat = await courriel(a.courriel, a, { a: x.a, cc: x.cc, objet: x.objet, texte: x.texte });
      if (x.client_id) await admin.from("cc_notes").insert({ client_id: x.client_id, type: "courriel", texte: `Courriel « ${x.objet} » ${etat === "envoyé" ? "envoyé" : "préparé en brouillon"} à ${x.a.join(", ")} (WhatsApp)`, auteur: a.nom });
      return etat === "envoyé" ? `✅ Courriel envoyé à ${x.a.join(", ")}.` : `📝 Microsoft n'a pas permis l'envoi direct depuis ${a.courriel} : le courriel t'attend en brouillon dans Outlook, prêt à envoyer.`;
    }
    case "facture_payee": {
      const { error } = await admin.from("cc_factures").update({ statut: "payée", paye_le: x.date, paye_par: x.mode }).eq("id", x.facture_id);
      if (error) throw new Error(error.message);
      const { data: f } = await admin.from("cc_factures").select("client_id").eq("id", x.facture_id).single();
      if (f) await admin.from("cc_notes").insert({ client_id: f.client_id, type: "note", texte: `Facture ${x.numero} marquée payée le ${x.date} (${MODES_PAIEMENT[x.mode] || x.mode}) par WhatsApp`, auteur: a.nom });
      return `✅ Facture ${x.numero} marquée payée.`;
    }
    case "annuler_facture": {
      const { error } = await admin.from("cc_factures").update({ statut: "annulée" }).eq("id", x.facture_id);
      if (error) throw new Error("annulation : " + error.message);
      const { data: f } = await admin.from("cc_factures").select("client_id").eq("id", x.facture_id).single();
      if (f) await admin.from("cc_notes").insert({ client_id: f.client_id, type: "note", texte: `Facture ${x.numero} annulée par WhatsApp`, auteur: a.nom });
      return `✅ Facture ${x.numero} annulée.`;
    }
    case "message_portail": {
      const { error } = await admin.from("cc_messages").insert({ client_id: x.client_id, auteur: "cabinet", user_id: null, texte: x.texte });
      if (error) throw new Error(error.message);
      return `✅ Message publié dans le portail de ${x.client_nom}.`;
    }
    case "bloquer_agenda": {
      const corps = x.journee
        ? { subject: x.sujet, isAllDay: true, start: { dateTime: x.debut.slice(0, 10) + "T00:00:00", timeZone: "America/Toronto" }, end: { dateTime: new Date(new Date(x.fin.slice(0, 10) + "T12:00:00Z").getTime() + 864e5).toISOString().slice(0, 10) + "T00:00:00", timeZone: "America/Toronto" }, showAs: "oof", isReminderOn: false }
        : { subject: x.sujet, start: { dateTime: x.debut, timeZone: "America/Toronto" }, end: { dateTime: x.fin, timeZone: "America/Toronto" }, showAs: "busy", isReminderOn: true, reminderMinutesBeforeStart: 15 };
      const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(a.courriel)}/events`, { method: "POST", headers: { Authorization: `Bearer ${await jeton()}`, "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      if (!r.ok) throw new Error(r.status === 403 ? "Microsoft refuse l'accès à ton agenda (permission Calendars.ReadWrite pour ta boîte)" : "agenda : " + (await r.text()).slice(0, 150));
      return `✅ C'est bloqué dans ton agenda Outlook : ${x.sujet}. Le site ne proposera pas ces plages.`;
    }
    case "nouveau_client": {
      const { data, error } = await admin.from("cc_clients").insert({ nom: x.nom, contact: x.contact, courriel: x.courriel, telephone: x.telephone, type: x.type_client, langue: x.langue }).select("id").single();
      if (error) throw new Error(error.message);
      await admin.from("cc_notes").insert({ client_id: data.id, type: "note", texte: "Dossier créé par WhatsApp", auteur: a.nom });
      return `✅ Dossier « ${x.nom} » créé dans la Gestion. Pour le contrat, l'invitation au portail et la trousse d'accueil, ouvre sa fiche.`;
    }
  }
}

// ---------------- L'IA ----------------
const OUTILS = [
  { name: "chercher_clients", description: "Cherche des clients du cabinet par nom d'entreprise, nom de personne ou courriel (tolère les fautes). Renvoie id, nom, contact, courriel, langue.", input_schema: { type: "object", properties: { texte: { type: "string" } }, required: ["texte"] } },
  { name: "resume_cabinet", description: "Ce qui demande de l'attention : factures impayées (total, en retard), tâches en retard ou dans 7 jours, contrats envoyés non signés, paiements gouvernementaux non confirmés, rendez-vous des 7 prochains jours.", input_schema: { type: "object", properties: {} } },
  { name: "consulter", description: "Lit les données de la Gestion (lecture seulement). Tables : " + Object.entries(TABLES).map(([k, v]) => `${k} = ${v.desc}`).join("; ") + ". Filtres facultatifs : client_id, statut (valeur exacte), depuis / jusqua (AAAA-MM-JJ, sur la date principale de la table), croissant, limite (25 par défaut).", input_schema: { type: "object", properties: { table: { type: "string", enum: Object.keys(TABLES) }, client_id: { type: "string" }, statut: { type: "string" }, depuis: { type: "string" }, jusqua: { type: "string" }, croissant: { type: "boolean" }, limite: { type: "number" } }, required: ["table"] } },
  { name: "agenda", description: "Lit l'agenda Outlook de l'associé qui écrit, entre deux dates (AAAA-MM-JJ).", input_schema: { type: "object", properties: { de: { type: "string" }, au: { type: "string" } }, required: ["de", "au"] } },
  { name: "creer_tache", description: "Crée une tâche dans la Gestion (interne : faite tout de suite, sans OK).", input_schema: { type: "object", properties: { titre: { type: "string" }, details: { type: "string" }, client_id: { type: "string" }, echeance: { type: "string", description: "AAAA-MM-JJ" }, priorite: { type: "string", enum: ["basse", "normale", "haute"] }, responsable: { type: "string", description: "nom de la personne; par défaut l'associé qui écrit" } }, required: ["titre"] } },
  { name: "terminer_tache", description: "Marque une tâche comme faite (interne, sans OK). Trouve d'abord son id avec consulter(cc_taches).", input_schema: { type: "object", properties: { tache_id: { type: "string" } }, required: ["tache_id"] } },
  { name: "ajouter_note", description: "Ajoute une note au dossier d'un client (appel, rencontre, info) : interne, faite tout de suite sans OK.", input_schema: { type: "object", properties: { client_id: { type: "string" }, texte: { type: "string" }, type: { type: "string", enum: ["note", "appel", "rencontre"] } }, required: ["client_id", "texte"] } },
  { name: "proposer_facture", description: "Prépare une facture d'honoraires (montants AVANT taxes). TPS et TVQ sur les honoraires; frais payés pour le client à un organisme (ex. droits du Registraire) : nt: true. Aperçu, puis création seulement après OK.", input_schema: { type: "object", properties: { client_id: { type: "string" }, lignes: { type: "array", items: { type: "object", properties: { description: { type: "string" }, montant: { type: "number" }, nt: { type: "boolean" } }, required: ["description", "montant"] } }, taxable: { type: "boolean" }, echeance: { type: "string", description: "AAAA-MM-JJ, seulement si une date limite est donnée" }, envoyer: { type: "boolean", description: "true par défaut" }, courriel: { type: "string" }, note: { type: "string" } }, required: ["client_id", "lignes"] } },
  { name: "proposer_courriel", description: "Prépare un courriel envoyé de la boîte de l'associé, avec sa signature (ne l'écris pas). Texte professionnel, chaleureux, clair, dans la langue du destinataire, orthographe corrigée. Sert aussi aux relances : facture impayée (numéro, montant, date, et le lien_paiement donné par consulter(cc_factures)); contrat non signé ou documents à déposer (invite à se connecter au portail client : " + SITE + "/portail.html). Aperçu, puis envoi seulement après OK.", input_schema: { type: "object", properties: { a: { type: "array", items: { type: "string" } }, cc: { type: "array", items: { type: "string" } }, objet: { type: "string" }, texte: { type: "string" }, client_id: { type: "string" } }, required: ["a", "objet", "texte"] } },
  { name: "proposer_facture_payee", description: "Marque une facture comme payée (après OK). Trouve-la avec consulter(cc_factures).", input_schema: { type: "object", properties: { facture_id: { type: "string" }, date: { type: "string", description: "AAAA-MM-JJ, aujourd'hui par défaut" }, mode: { type: "string", enum: Object.keys(MODES_PAIEMENT) } }, required: ["facture_id"] } },
  { name: "proposer_annuler_facture", description: "Annule une facture (après OK) : elle reste dans l'historique.", input_schema: { type: "object", properties: { facture_id: { type: "string" } }, required: ["facture_id"] } },
  { name: "proposer_message_portail", description: "Écrit un message au client dans son portail (après OK). Vouvoiement, court, clair.", input_schema: { type: "object", properties: { client_id: { type: "string" }, texte: { type: "string" } }, required: ["client_id", "texte"] } },
  { name: "proposer_bloquer_agenda", description: "Bloque une plage dans l'agenda Outlook de l'associé (vacances, chalet, rendez-vous perso…) : le site de prise de rendez-vous ne proposera plus ces plages. Après OK.", input_schema: { type: "object", properties: { sujet: { type: "string" }, debut: { type: "string", description: "AAAA-MM-JJTHH:MM, ou AAAA-MM-JJ si journée complète" }, fin: { type: "string", description: "AAAA-MM-JJTHH:MM, ou AAAA-MM-JJ (dernier jour inclus) si journée complète" }, journee: { type: "boolean" } }, required: ["sujet", "debut", "fin"] } },
  { name: "proposer_nouveau_client", description: "Crée un nouveau dossier client dans la Gestion (après OK). Vérifie d'abord avec chercher_clients qu'il n'existe pas déjà.", input_schema: { type: "object", properties: { nom: { type: "string" }, contact: { type: "string" }, courriel: { type: "string" }, telephone: { type: "string" }, type_client: { type: "string", enum: ["entreprise", "particulier"] }, langue: { type: "string", enum: ["fr", "en"] } }, required: ["nom"] } },
];
function systeme(a: Associe, attente: Attente | null) {
  return `Tu es la secrétaire de direction de Boujrad CPA Inc., cabinet comptable à Laval (Québec). Tu parles par WhatsApp avec ${a.nom} (${a.courriel}), associé du cabinet. Nous sommes le ${aujourdhui()} (${new Date().toLocaleDateString("fr-CA", { weekday: "long", timeZone: "America/Toronto" })}), heure de Montréal ${new Date().toLocaleTimeString("fr-CA", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit" })}.
Tu comprends le français québécois parlé, l'anglais et le mélange des deux, les fautes, les abréviations et les vocaux mal transcrits : devine l'intention comme une adjointe d'expérience. Tu penses en comptable : honoraires, TPS/TVQ, DAS, fins d'exercice, déclarations T1/TP-1/T2/CO-17, REQ, T4/RL-1, ARC, Revenu Québec, CNESST.
Tu as accès à toute la Gestion du cabinet en lecture (resume_cabinet, consulter, agenda, chercher_clients) et à des actions.
Règles :
- Pour une question (« est-ce que X a payé? », « c'est quoi ma semaine? », « qui n'a pas signé? »), va chercher la réponse dans les données et réponds précisément, avec les chiffres; ne devine jamais un fait que tu n'as pas lu.
- Trouve le client avec chercher_clients avant toute action. Si plusieurs ou aucun ne correspondent, demande lequel en une phrase avec les choix.
- Les tâches et les notes sont internes : fais-les tout de suite et confirme. Tout ce qui touche un client, l'argent ou l'agenda passe par un outil proposer_… : un aperçu part à l'associé, et rien n'est fait avant son OK. Une seule proposition à la fois.
- Un montant dicté pour une facture est AVANT taxes, sauf « taxes incluses » (alors montant / 1,14975, arrondi au cent).
- Descriptions de facture propres et avec majuscule (ex. « Mise à jour annuelle au Registraire des entreprises »).
- Courriels et messages : vouvoiement avec les clients sauf tutoiement évident; court, poli; jamais de NAS ni de renseignement d'un autre client; ne promets ni montant ni délai non donné.
- Ce que tu ne peux pas faire d'ici (publier une déclaration avec son PDF, envoyer un contrat, prendre un rendez-vous au nom d'un client, faire un paiement ou un virement, la comptabilité des clients) : dis-le en une phrase et indique où le faire dans la Gestion.
- Réponds en français, court, comme un texto professionnel; listes courtes si utile. Dates en clair (ex. « lundi 5 janvier »).${attente ? `\nAPERÇU EN ATTENTE (pas encore confirmé) : ${JSON.stringify(attente)}\nSi le message le corrige, rappelle le même outil avec la version corrigée.` : ""}`;
}
async function claude(messages: any[], sys: string) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELE, max_tokens: 2500, system: sys, tools: OUTILS, messages }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("IA : " + (j.error?.message || r.status));
  return j;
}
const ISO = /^\d{4}-\d{2}-\d{2}$/;
async function nomClient(id: string) { const { data } = await admin.from("cc_clients").select("id,nom,courriel").eq("id", id).maybeSingle(); return data; }
async function comprendre(texte: string, a: Associe, historique: any[], attente: Attente | null): Promise<{ reponse: string; attente?: Attente; faits?: string[] }> {
  const messages: any[] = [...historique.slice(-12), { role: "user", content: texte }];
  const faits: string[] = [];
  for (let tour = 0; tour < 10; tour++) {
    const j = await claude(messages, systeme(a, attente));
    messages.push({ role: "assistant", content: j.content });
    const outils = (j.content || []).filter((b: any) => b.type === "tool_use");
    if (!outils.length) return { reponse: (j.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n").trim() || "Je n'ai pas compris, peux-tu reformuler?", faits };
    const resultats: any[] = [];
    const res = (o: any, contenu: unknown, erreur = false) => resultats.push({ type: "tool_result", tool_use_id: o.id, content: typeof contenu === "string" ? contenu : JSON.stringify(contenu).slice(0, 30000), ...(erreur ? { is_error: true } : {}) });
    for (const o of outils) {
      const i = o.input || {};
      try {
        switch (o.name) {
          case "chercher_clients": res(o, await chercherClients(i.texte)); break;
          case "resume_cabinet": res(o, nettoyer(await resume())); break;
          case "consulter": res(o, await consulter(i)); break;
          case "agenda": res(o, await agenda(a, i.de, i.au)); break;
          case "creer_tache": {
            const { error } = await admin.from("cc_taches").insert({ titre: String(i.titre).slice(0, 300), details: i.details || null, client_id: i.client_id || null, echeance: ISO.test(i.echeance || "") ? i.echeance : null, priorite: ["basse", "normale", "haute"].includes(i.priorite) ? i.priorite : "normale", responsable: i.responsable || a.nom });
            if (error) res(o, error.message, true); else { faits.push(`tâche « ${i.titre} »`); res(o, "tâche créée"); }
            break;
          }
          case "terminer_tache": {
            const { error } = await admin.from("cc_taches").update({ statut: "fait", fait_le: new Date().toISOString() }).eq("id", i.tache_id);
            if (error) res(o, error.message, true); else { faits.push("tâche terminée"); res(o, "tâche marquée faite"); }
            break;
          }
          case "ajouter_note": {
            const { error } = await admin.from("cc_notes").insert({ client_id: i.client_id, type: ["note", "appel", "rencontre"].includes(i.type) ? i.type : "note", texte: String(i.texte), auteur: a.nom });
            if (error) res(o, error.message, true); else { faits.push("note ajoutée au dossier"); res(o, "note ajoutée"); }
            break;
          }
          case "proposer_facture": {
            const c = await nomClient(i.client_id); if (!c) { res(o, "client_id inconnu : utilise chercher_clients", true); break; }
            const lignes = (i.lignes || []).filter((l: any) => l.description && isFinite(+l.montant) && +l.montant !== 0).map((l: any) => ({ description: String(l.description), montant: r2(+l.montant), ...(l.nt ? { nt: true } : {}) }));
            if (!lignes.length) { res(o, "aucune ligne avec un montant", true); break; }
            return { reponse: "", faits, attente: { type: "facture", client_id: c.id, client_nom: c.nom, courriel: i.courriel || c.courriel || null, lignes, taxable: i.taxable !== false, echeance: ISO.test(i.echeance || "") ? i.echeance : null, envoyer: i.envoyer !== false, note: i.note || null } };
          }
          case "proposer_courriel": {
            const ok = (x: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x);
            const dest = (i.a || []).filter(ok), cc = (i.cc || []).filter(ok);
            if (!dest.length) { res(o, "aucune adresse valide : trouve le courriel avec chercher_clients ou demande-le", true); break; }
            const c = i.client_id ? await nomClient(i.client_id) : null;
            return { reponse: "", faits, attente: { type: "courriel", a: dest, cc, objet: String(i.objet), texte: String(i.texte), client_id: c?.id || null, client_nom: c?.nom || null } };
          }
          case "proposer_facture_payee": case "proposer_annuler_facture": {
            const { data: f } = await admin.from("cc_factures").select("id,numero,total,client_id,statut").eq("id", i.facture_id).maybeSingle();
            if (!f) { res(o, "facture introuvable : utilise consulter(cc_factures)", true); break; }
            const c = await nomClient(f.client_id);
            if (o.name === "proposer_annuler_facture") return { reponse: "", faits, attente: { type: "annuler_facture", facture_id: f.id, numero: f.numero, total: +f.total, client_nom: c?.nom || "" } };
            if (f.statut === "payée") { res(o, "cette facture est déjà payée", true); break; }
            return { reponse: "", faits, attente: { type: "facture_payee", facture_id: f.id, numero: f.numero, total: +f.total, client_nom: c?.nom || "", date: ISO.test(i.date || "") ? i.date : aujourdhui(), mode: MODES_PAIEMENT[i.mode] ? i.mode : "interac" } };
          }
          case "proposer_message_portail": {
            const c = await nomClient(i.client_id); if (!c) { res(o, "client_id inconnu", true); break; }
            return { reponse: "", faits, attente: { type: "message_portail", client_id: c.id, client_nom: c.nom, texte: String(i.texte) } };
          }
          case "proposer_bloquer_agenda": {
            const journee = !!i.journee || (ISO.test(i.debut || "") && ISO.test(i.fin || ""));
            const ok = journee ? ISO.test(String(i.debut).slice(0, 10)) && ISO.test(String(i.fin).slice(0, 10)) : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(i.debut || "") && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(i.fin || "");
            if (!ok || String(i.fin) < String(i.debut)) { res(o, "dates invalides : debut et fin en AAAA-MM-JJTHH:MM, ou AAAA-MM-JJ pour des journées complètes", true); break; }
            return { reponse: "", faits, attente: { type: "bloquer_agenda", sujet: String(i.sujet).slice(0, 200), debut: journee ? String(i.debut).slice(0, 10) : String(i.debut).slice(0, 16), fin: journee ? String(i.fin).slice(0, 10) : String(i.fin).slice(0, 16), journee } };
          }
          case "proposer_nouveau_client": {
            if (!i.nom) { res(o, "nom requis", true); break; }
            return { reponse: "", faits, attente: { type: "nouveau_client", nom: String(i.nom), contact: i.contact || null, courriel: i.courriel || null, telephone: i.telephone || null, type_client: i.type_client === "particulier" ? "particulier" : "entreprise", langue: i.langue === "en" ? "en" : "fr" } };
          }
          default: res(o, "outil inconnu", true);
        }
      } catch (e) { res(o, "erreur : " + ((e as Error).message || e), true); }
    }
    messages.push({ role: "user", content: resultats });
  }
  return { reponse: "C'est plus compliqué que prévu : peux-tu préciser ce que tu veux?", faits };
}

// ---------------- Mémoire, journal ----------------
async function journal(numero: string, sens: string, texte: string | null, action: unknown = null, wa_id: string | null = null) {
  const { error } = await admin.from("cc_wa_journal").insert({ numero, sens, texte: texte?.slice(0, 8000) ?? null, action, wa_id });
  return !error;
}
async function memoire(numero: string) {
  const { data } = await admin.from("cc_wa_conversations").select("*").eq("numero", numero).maybeSingle();
  // un aperçu de plus de 24 h n'est plus valable
  const vieux = data?.maj && Date.now() - new Date(data.maj).getTime() > 24 * 3600 * 1000;
  return { historique: vieux ? [] : (data?.historique || []) as any[], attente: vieux ? null : (data?.attente || null) as Attente | null };
}
async function retenir(numero: string, historique: any[], attente: Attente | null) {
  await admin.from("cc_wa_conversations").upsert({ numero, historique: historique.slice(-12), attente, maj: new Date().toISOString() });
}
const OUI = /^\s*(ok(ay)?|oui|ouais|yes|yep|go|vas[- ]?y|envoie[- ]?(la|le)?|confirme|parfait|c'?est beau|d'?accord|👍|✅)[\s.!]*$/i;
const NON = /^\s*(non|no|annule|annuler|laisse faire|stop|cancel|oublie (ça|ca))[\s.!]*$/i;

async function traiter(msg: any) {
  const numero = numeroPropre(msg.from), a = associes()[numero];
  if (!a) { await journal(numero, "erreur", "numéro non autorisé (ignoré)", null, msg.id); return; }
  let texte = "";
  if (msg.type === "text") texte = msg.text?.body || "";
  else if (msg.type === "interactive") texte = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || "";
  else if (msg.type === "button") texte = msg.button?.text || "";
  if (!(await journal(numero, "reçu", texte || `[${msg.type}]`, null, msg.id))) return; // déjà traité (Meta renvoie parfois un message)
  await waLu(msg.id);
  try {
    if (msg.type === "audio") {
      try { texte = await transcrire(msg.audio.id, await nomsClients()); }
      catch (e) {
        if ((e as Error).message === "VOCAUX_INACTIFS") return await waEnvoyer(numero, "Les vocaux ne sont pas encore activés (transcription à configurer). Écris-moi ton message pour l'instant.");
        throw e;
      }
      await admin.from("cc_wa_journal").update({ texte: "🎤 " + texte }).eq("wa_id", msg.id);
    }
    if (!texte.trim()) return await waEnvoyer(numero, "Je lis les messages texte et les vocaux. Pour une pièce jointe, dépose-la dans la Gestion.");
    const { historique, attente } = await memoire(numero);
    const entendu = msg.type === "audio" ? `🎤 J'ai compris : « ${texte} »\n\n` : "";
    if (attente && OUI.test(texte)) {
      await retenir(numero, [...historique, { role: "user", content: texte }, { role: "assistant", content: "(action exécutée)" }], null);
      const r = await executer(attente, a);
      await journal(numero, "action", r, attente);
      return await waEnvoyer(numero, r);
    }
    if (attente && NON.test(texte)) {
      await retenir(numero, [...historique, { role: "user", content: texte }, { role: "assistant", content: "(annulé)" }], null);
      return await waEnvoyer(numero, "Annulé, rien n'a été envoyé.");
    }
    const r = await comprendre(texte, a, historique, attente);
    if (r.attente) {
      const ap = apercu(r.attente);
      await retenir(numero, [...historique, { role: "user", content: texte }, { role: "assistant", content: "Aperçu proposé :\n" + ap }], r.attente);
      return await waEnvoyer(numero, entendu + ap);
    }
    await retenir(numero, [...historique, { role: "user", content: texte }, { role: "assistant", content: r.reponse }], attente);
    return await waEnvoyer(numero, entendu + r.reponse);
  } catch (e) {
    const m = (e as Error).message || String(e);
    await journal(numero, "erreur", m);
    await waEnvoyer(numero, `⚠️ Je n'ai pas pu le faire : ${m}. Rien n'a été envoyé au client${/facture/.test(m) ? "" : " (vérifie dans la Gestion si besoin)"}.`).catch(() => {});
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  // vérification du webhook par Meta (une seule fois, à la configuration)
  if (req.method === "GET") {
    if (url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === Deno.env.get("WA_VERIFY_TOKEN") && Deno.env.get("WA_VERIFY_TOKEN"))
      return new Response(url.searchParams.get("hub.challenge") || "", { status: 200 });
    return new Response("interdit", { status: 403 });
  }
  if (req.method !== "POST") return new Response("ok");
  const brut = await req.text();
  if (!(await signatureOk(brut, req.headers.get("x-hub-signature-256")))) return new Response("signature invalide", { status: 401 });
  let corps: any; try { corps = JSON.parse(brut); } catch { return new Response("ok"); }
  const messages = (corps.entry || []).flatMap((e: any) => (e.changes || []).flatMap((c: any) => c.value?.messages || []));
  // Meta veut une réponse rapide : le travail continue après la réponse
  const travail = (async () => { for (const m of messages) await traiter(m); })();
  // @ts-ignore EdgeRuntime existe dans les fonctions Supabase
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(travail); else await travail;
  return new Response("ok");
});
