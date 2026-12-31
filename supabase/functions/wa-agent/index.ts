// Fonction serveur « wa-agent » : la secrétaire WhatsApp du cabinet.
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

// ---------------- Actions proposées puis exécutées après « OK » ----------------
type Attente =
  | { type: "facture"; client_id: string; client_nom: string; courriel: string | null; lignes: Ligne[]; taxable: boolean; echeance: string | null; envoyer: boolean; note?: string | null }
  | { type: "courriel"; a: string[]; cc: string[]; objet: string; texte: string; client_id: string | null; client_nom: string | null };

function apercu(x: Attente) {
  if (x.type === "facture") {
    const t = calculer(x.lignes, x.taxable);
    return `🧾 FACTURE — ${x.client_nom}\n${x.lignes.map((l) => `• ${l.description} : ${argent(l.montant)}${l.nt ? " (non taxable)" : ""}`).join("\n")}\nSous-total ${argent(t.sous_total)}${x.taxable ? ` · TPS ${argent(t.tps)} · TVQ ${argent(t.tvq)}` : " · sans taxes"}\nTOTAL ${argent(t.total)}${x.echeance ? `\nPayable au plus tard le ${dLong(x.echeance)}` : "\nPayable sur réception"}${x.note ? `\nNote : ${x.note}` : ""}\n${x.envoyer ? (x.courriel ? `Envoyée par courriel à ${x.courriel}, avec le lien pour payer.` : "⚠️ Aucun courriel au dossier : la facture sera créée sans être envoyée.") : "Créée seulement (pas envoyée)."}\n\nRéponds OK pour ${x.envoyer && x.courriel ? "créer et envoyer" : "la créer"}, ou dis-moi quoi changer.`;
  }
  return `✉️ COURRIEL\nÀ : ${x.a.join(", ")}${x.cc.length ? `\nCc : ${x.cc.join(", ")}` : ""}\nObjet : ${x.objet}\n\n${x.texte}\n\n(+ ta signature)\n\nRéponds OK pour l'envoyer, ou dis-moi quoi changer.`;
}
async function executer(x: Attente, a: Associe) {
  if (x.type === "facture") {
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
  const etat = await courriel(a.courriel, a, { a: x.a, cc: x.cc, objet: x.objet, texte: x.texte });
  if (x.client_id) await admin.from("cc_notes").insert({ client_id: x.client_id, type: "courriel", texte: `Courriel « ${x.objet} » ${etat === "envoyé" ? "envoyé" : "préparé en brouillon"} à ${x.a.join(", ")} (WhatsApp)`, auteur: a.nom });
  return etat === "envoyé" ? `✅ Courriel envoyé à ${x.a.join(", ")}.` : `📝 Microsoft n'a pas permis l'envoi direct depuis ${a.courriel} : le courriel t'attend en brouillon dans Outlook, prêt à envoyer.`;
}

// ---------------- L'IA ----------------
const OUTILS = [
  { name: "chercher_clients", description: "Cherche des clients du cabinet par nom d'entreprise, nom de personne ou courriel (tolère les fautes : essaie plusieurs mots ou une partie du nom). Renvoie id, nom, contact, courriel, langue.", input_schema: { type: "object", properties: { texte: { type: "string" } }, required: ["texte"] } },
  { name: "proposer_facture", description: "Prépare une facture d'honoraires pour un client (montants AVANT taxes). Le cabinet facture TPS et TVQ sur ses honoraires; les frais payés pour le client à un organisme (ex. droits du Registraire des entreprises) sont non taxables (nt: true). Un aperçu est envoyé à l'associé; rien n'est créé avant son OK.", input_schema: { type: "object", properties: { client_id: { type: "string" }, lignes: { type: "array", items: { type: "object", properties: { description: { type: "string" }, montant: { type: "number" }, nt: { type: "boolean" } }, required: ["description", "montant"] } }, taxable: { type: "boolean", description: "true par défaut" }, echeance: { type: "string", description: "AAAA-MM-JJ, seulement si l'associé donne une date limite" }, envoyer: { type: "boolean", description: "true par défaut : envoyer au client par courriel" }, courriel: { type: "string", description: "seulement si l'associé donne une autre adresse que celle du dossier" }, note: { type: "string" } }, required: ["client_id", "lignes"] } },
  { name: "proposer_courriel", description: "Prépare un courriel envoyé de la boîte de l'associé, avec sa signature (ne l'écris pas dans le texte). Rédige un texte professionnel, chaleureux et clair, dans la langue du client, en corrigeant l'orthographe et en complétant les formules de politesse. Un aperçu est envoyé à l'associé; rien ne part avant son OK.", input_schema: { type: "object", properties: { a: { type: "array", items: { type: "string" } }, cc: { type: "array", items: { type: "string" } }, objet: { type: "string" }, texte: { type: "string", description: "corps du courriel en texte, paragraphes séparés par une ligne vide, sans signature" }, client_id: { type: "string" } }, required: ["a", "objet", "texte"] } },
];
function systeme(a: Associe, attente: Attente | null) {
  return `Tu es la secrétaire de direction de Boujrad CPA Inc., cabinet comptable à Laval (Québec), et tu parles par WhatsApp avec ${a.nom} (${a.courriel}), associé du cabinet. Nous sommes le ${aujourdhui()} (heure de Montréal).
Tu comprends le français québécois parlé, l'anglais et le mélange des deux, les fautes de frappe, les abréviations et les vocaux mal transcrits : devine l'intention comme le ferait une adjointe d'expérience. Tu penses en comptable : honoraires, TPS/TVQ, DAS, fins d'exercice, déclarations, REQ, T4/RL-1, ARC et Revenu Québec.
Ce que tu sais faire : préparer une facture (proposer_facture) ou un courriel (proposer_courriel) après avoir trouvé le client (chercher_clients). Tu peux aussi répondre à une question simple.
Règles :
- Trouve toujours le client avec chercher_clients avant de proposer. Si plusieurs clients correspondent ou si aucun ne correspond, demande lequel en une phrase (avec les choix), sans rien proposer.
- Un montant dicté pour une facture est AVANT taxes, sauf si l'associé dit « taxes incluses » (alors calcule le montant avant taxes : total / 1,14975, arrondi au cent).
- Rédige les descriptions de facture proprement (ex. « Mise à jour annuelle au Registraire des entreprises »), avec majuscule.
- Courriel : vouvoiement avec les clients sauf si l'associé tutoie clairement le destinataire; texte court, poli, sans jargon inutile; jamais de numéro d'assurance sociale; ne promets ni montant d'impôt ni délai que l'associé n'a pas donné.
- Tu ne fais rien d'autre que proposer : l'envoi se fait seulement quand l'associé répond OK.
- Si on te demande une chose que tu ne sais pas encore faire (agenda, rendez-vous, paiement, recherche dans les dossiers…), dis-le simplement en une phrase.
- Réponds en français, court, comme un texto professionnel.${attente ? `\nAPERÇU EN ATTENTE (pas encore envoyé) : ${JSON.stringify(attente)}\nSi le message corrige cet aperçu (montant, texte, destinataire…), appelle de nouveau l'outil avec la version corrigée.` : ""}`;
}
async function claude(messages: any[], sys: string) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELE, max_tokens: 2000, system: sys, tools: OUTILS, messages }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("IA : " + (j.error?.message || r.status));
  return j;
}
async function comprendre(texte: string, a: Associe, historique: any[], attente: Attente | null): Promise<{ reponse: string; attente?: Attente }> {
  const messages: any[] = [...historique.slice(-12), { role: "user", content: texte }];
  for (let tour = 0; tour < 6; tour++) {
    const j = await claude(messages, systeme(a, attente));
    messages.push({ role: "assistant", content: j.content });
    const outils = (j.content || []).filter((b: any) => b.type === "tool_use");
    if (!outils.length) return { reponse: (j.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n").trim() || "Je n'ai pas compris, peux-tu reformuler?" };
    const resultats: any[] = [];
    for (const o of outils) {
      if (o.name === "chercher_clients") { resultats.push({ type: "tool_result", tool_use_id: o.id, content: JSON.stringify(await chercherClients(o.input.texte)) }); continue; }
      if (o.name === "proposer_facture") {
        const { data: c } = await admin.from("cc_clients").select("id,nom,courriel").eq("id", o.input.client_id).maybeSingle();
        if (!c) { resultats.push({ type: "tool_result", tool_use_id: o.id, is_error: true, content: "client_id inconnu : utilise chercher_clients" }); continue; }
        const lignes = (o.input.lignes || []).filter((l: any) => l.description && isFinite(+l.montant) && +l.montant !== 0).map((l: any) => ({ description: String(l.description), montant: r2(+l.montant), ...(l.nt ? { nt: true } : {}) }));
        if (!lignes.length) { resultats.push({ type: "tool_result", tool_use_id: o.id, is_error: true, content: "aucune ligne avec un montant" }); continue; }
        return { reponse: "", attente: { type: "facture", client_id: c.id, client_nom: c.nom, courriel: o.input.courriel || c.courriel || null, lignes, taxable: o.input.taxable !== false, echeance: /^\d{4}-\d{2}-\d{2}$/.test(o.input.echeance || "") ? o.input.echeance : null, envoyer: o.input.envoyer !== false, note: o.input.note || null } };
      }
      if (o.name === "proposer_courriel") {
        const ok = (x: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x);
        const dest = (o.input.a || []).filter(ok), cc = (o.input.cc || []).filter(ok);
        if (!dest.length) { resultats.push({ type: "tool_result", tool_use_id: o.id, is_error: true, content: "aucune adresse valide : trouve le courriel avec chercher_clients ou demande-le" }); continue; }
        let nom: string | null = null;
        if (o.input.client_id) { const { data: c } = await admin.from("cc_clients").select("nom").eq("id", o.input.client_id).maybeSingle(); nom = c?.nom || null; }
        return { reponse: "", attente: { type: "courriel", a: dest, cc, objet: String(o.input.objet), texte: String(o.input.texte), client_id: nom ? o.input.client_id : null, client_nom: nom } };
      }
      resultats.push({ type: "tool_result", tool_use_id: o.id, is_error: true, content: "outil inconnu" });
    }
    messages.push({ role: "user", content: resultats });
  }
  return { reponse: "C'est plus compliqué que prévu : peux-tu préciser le client et ce que tu veux?" };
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
