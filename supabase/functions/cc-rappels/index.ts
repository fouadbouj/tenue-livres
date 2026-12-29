import { MODELES_EN } from "../_shared/courriels_en.ts";
// Fonction serveur « cc-rappels » : rappels automatiques du Centre clients (TPS/TVQ) et relances (factures impayées, MR-69, ARC).
// - { relances: true } (membre connecté) : relances du jour; la Gestion l'appelle une fois par jour.
// - { sommaire: true } : envoie au cabinet (NOTIF_CABINET) la liste des échéances du mois (cron le 1er du mois).
// - Appel automatique quotidien (pg_cron) avec l'en-tête x-cron-secret = CRON_SECRET :
//   crée les demandes des périodes terminées et envoie le premier courriel, puis un seul rappel le 10 du mois suivant la fin de période.
// - Appel manuel depuis l'intranet (membre connecté) : { demande_id } envoie le courriel tout de suite.
// Secrets requis : MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, COURRIEL_EXPEDITEUR (ou RESEND_API_KEY), CRON_SECRET. Facultatifs : COURRIEL_EXPEDITEUR, COURRIEL_REPONSE, SITE_URL.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const finMois = (y: number, m: number) => new Date(Date.UTC(y, m, 0)); // m : 1-12
const longue = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/^1 /, "1er ");

type Client = { id: string; nom: string; contact: string | null; courriel: string | null; frequence: string; fin_exercice: string; depuis: string; documents: string; actif: boolean };
type Periode = { periode: string; debut: string; fin: string; echeance: string };

// Périodes terminées d'un client, de « depuis » jusqu'à aujourd'hui
export function periodes(c: Client, aujourdhui: Date): Periode[] {
  const pas = c.frequence === "mensuelle" ? 1 : c.frequence === "trimestrielle" ? 3 : 12, out: Periode[] = [];
  // fin d'exercice TPS/TVQ distincte de celle de l'impôt : sans elle (trimestriel ou annuel), on ne devine pas
  const M = +String((c as any).tps_fin_exercice || "").slice(0, 2) || (pas === 1 ? 12 : 0);
  if (!M) return out;
  const dep = new Date(c.depuis + "T00:00:00Z");
  for (let y = dep.getUTCFullYear() - 1; y <= aujourdhui.getUTCFullYear(); y++) {
    for (let m = 1; m <= 12; m++) {
      if (pas > 1 && ((m - M) % pas + pas) % pas !== 0) continue;
      const fin = finMois(y, m);
      if (fin >= aujourdhui || fin < dep) continue;
      const deb = new Date(Date.UTC(y, m - pas, 1));
      const ech = pas === 12 ? finMois(y, m + 3) : finMois(y, m + 1);
      const lettre = pas === 1 ? "M" : pas === 3 ? "T" : "A";
      out.push({ periode: `${lettre}-${iso(fin)}`, debut: iso(deb), fin: iso(fin), echeance: iso(ech) });
    }
  }
  return out;
}

// ---- Envoi de courriel : Microsoft 365 (boîte Outlook du cabinet) ou, à défaut, Resend ----
// Microsoft 365 : secrets MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET et COURRIEL_EXPEDITEUR (ex. admin@boujradcpa.com).
// Le courriel part de cette boîte et apparaît dans ses Éléments envoyés. Resend : secret RESEND_API_KEY.
// Corps HTML propre (paragraphes, liens) + signature du cabinet avec le logo
function corpsHtml(text: string) {
  const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
  const e = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  const lignes = text.replace(/\r/g, "").trim().split("\n");
  if ((lignes[lignes.length - 1] || "").trim() === "Boujrad CPA Inc.") { lignes.pop(); while (lignes.length && !lignes[lignes.length - 1].trim()) lignes.pop(); }
  const lien = (t: string) => e(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1f3d6e">$1</a>');
  const paras = lignes.join("\n").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const L = p.split("\n"), puces = L.filter((l) => /^[•\-] /.test(l.trim()));
    if (puces.length && puces.length >= L.length - 1) {
      const titre = L.length > puces.length ? L[0].trim() : "";
      const t = titre ? `<p style="margin:0 0 4px;font-weight:700;color:#0b1626">${lien(titre)}</p>` : "";
      return `${t}<ul style="margin:0 0 14px;padding-left:22px">${puces.map((l) => `<li style="margin:0 0 3px">${lien(l.trim().slice(2))}</li>`).join("")}</ul>`;
    }
    return `<p style="margin:0 0 14px">${lien(p).replace(/\n/g, "<br>")}</p>`;
  }).join("");
  const nom = Deno.env.get("SIGNATURE_NOM") || "Administration";
  const tel = Deno.env.get("SIGNATURE_TEL");
  const mail = (Deno.env.get("COURRIEL_EXPEDITEUR") || "admin@boujradcpa.com").replace(/^.*<|>.*$/g, "").trim();
  const sig = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:22px;border-top:2px solid #c99d45;padding-top:14px"><tr>
    <td style="padding:14px 16px 0 0;vertical-align:top"><img src="${site}/logo-courriel.png" width="96" height="38" alt="bCPA." style="display:block;border:0"></td>
    <td style="padding:12px 0 0 16px;border-left:1px solid #d5deeb;vertical-align:top;font-size:13px;line-height:1.5;color:#41506a">
      <strong style="color:#0b1626;font-size:14px">${e(nom)}</strong><br><strong style="color:#0b1626">Boujrad CPA Inc.</strong><br>220-672, boulevard des Laurentides<br>Laval (Québec) H7G 2V9<br>
      ${tel ? e(tel) + "<br>" : ""}<a href="mailto:${e(mail)}" style="color:#1f3d6e">${e(mail)}</a> · <a href="https://www.boujradcpa.com" style="color:#1f3d6e">www.boujradcpa.com</a></td></tr></table>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#0b1626;max-width:640px">${paras}${sig}</div>`;
}

let jetonMS: { v: string; exp: number } | null = null;
async function envoyerCourriel(o: { to: string[]; subject: string; text: string; replyTo?: string | null }) {
  const html = corpsHtml(o.text);
  const exp = (Deno.env.get("COURRIEL_EXPEDITEUR") || "admin@boujradcpa.com").trim();
  const adresse = (exp.match(/<([^>]+)>/)?.[1] || exp).trim();
  const tenant = Deno.env.get("MS_TENANT_ID"), id = Deno.env.get("MS_CLIENT_ID"), secret = Deno.env.get("MS_CLIENT_SECRET");
  if (tenant && id && secret) {
    if (!jetonMS || jetonMS.exp < Date.now() + 60000) {
      const t = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: id, client_secret: secret, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }),
      });
      const j = await t.json();
      if (!t.ok) throw new Error("Microsoft (connexion) : " + (j.error_description || j.error || t.status).toString().slice(0, 200));
      jetonMS = { v: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
    }
    const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(adresse)}/sendMail`, {
      method: "POST", headers: { Authorization: `Bearer ${jetonMS.v}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          subject: o.subject.slice(0, 250), body: { contentType: "HTML", content: html },
          toRecipients: o.to.map((a) => ({ emailAddress: { address: a } })),
          ...(o.replyTo ? { replyTo: [{ emailAddress: { address: o.replyTo } }] } : {}),
        },
        saveToSentItems: true,
      }),
    });
    if (!r.ok) throw new Error("Microsoft (envoi) : " + (await r.text()).slice(0, 250));
    return;
  }
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Error("service de courriel non configuré (secrets MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET)");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: exp.includes("<") ? exp : `Boujrad CPA Inc. <${adresse}>`, to: o.to, subject: o.subject.slice(0, 250), text: o.text, html, ...(o.replyTo ? { reply_to: o.replyTo } : {}) }),
  });
  if (!r.ok) throw new Error("Resend : " + (await r.text()).slice(0, 200));
}

// Accès au portail : si personne de l'entreprise n'a encore de compte lié, on joint un code d'invitation (créé au besoin)
// deno-lint-ignore no-explicit-any
async function codeInvitation(admin: any, c: Client): Promise<string | null> {
  const { data: acc } = await admin.from("cc_acces").select("*").eq("client_id", c.id);
  if ((acc || []).some((a: { user_id: string | null }) => a.user_id)) return null;
  const libre = (acc || []).find((a: { user_id: string | null; courriel: string | null }) => !a.user_id && (a.courriel || "").toLowerCase() === (c.courriel || "").toLowerCase()) || (acc || []).find((a: { user_id: string | null }) => !a.user_id);
  if (libre) return libre.code;
  const { data: n } = await admin.from("cc_acces").insert({ client_id: c.id, courriel: c.courriel }).select("code").single();
  return n?.code || null;
}

// deno-lint-ignore no-explicit-any
async function envoyer(admin: any, c: Client, d: { id: string; periode: string; debut: string; fin: string; echeance: string | null; rappels: number }, o?: { to: string[]; prefixe: string; code: string | null }) {
  const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
  const code = o ? o.code : await codeInvitation(admin, c);
  const lien = `${site}/portail.html?depot=${d.id}${code ? `&invite=${code}` : ""}`;
  if ((c as any).langue === "en") {
    const sujetEn = `${d.rappels > 0 ? "Reminder: " : ""}documents for your GST/QST returns — period from ${longueEn(d.debut)} to ${longueEn(d.fin)}`;
    const texteEn = `Hello${c.contact ? " " + c.contact : ""},

${d.rappels > 0 ? "Unless we are mistaken, we have not yet received your documents. If you have already sent them (at the office, by email or in the portal), please disregard this reminder.\n\n" : ""}To prepare the GST and QST returns of ${c.nom} for the period from ${longueEn(d.debut)} to ${longueEn(d.fin)}${d.echeance ? ` (filing deadline: ${longueEn(d.echeance)})` : ""}, please send us${d.rappels > 0 ? " as soon as possible" : ` no later than ${longueEn(iso(new Date(new Date(d.fin + "T12:00:00Z").getTime() + 10 * 864e5)))}`}:

${c.documents}

Upload them securely to your client portal (the right period opens directly):
${lien}
${code ? `
First visit? Create your account with this email address, then enter your invitation code: ${code}
(The code is already filled in if you use the link above.)
` : `
Sign in with your usual account.
`}

You can also drop them off at our office: 220-672, boulevard des Laurentides, Laval (Québec) H7G 2V9.

Thank you very much!

Best regards,

Boujrad CPA Inc.`;
    await envoyerCourriel({ to: o ? o.to : [c.courriel!], subject: (o ? o.prefixe : "") + sujetEn, text: texteEn, replyTo: Deno.env.get("COURRIEL_REPONSE") });
    return;
  }
  const rappel = d.rappels > 0 ? "Rappel : " : "";
  const sujet = `${rappel}documents pour vos déclarations de TPS/TVQ — période du ${longue(d.debut)} au ${longue(d.fin)}`;
  const texte = `Bonjour${c.contact ? " " + c.contact : ""},

${d.rappels > 0 ? "Sauf erreur de notre part, nous n'avons pas encore reçu vos documents. Si vous nous les avez déjà remis (au bureau, par courriel ou dans le portail), veuillez ignorer ce rappel.\n\n" : ""}Afin de préparer les déclarations de TPS et de TVQ de ${c.nom} pour la période du ${longue(d.debut)} au ${longue(d.fin)}${d.echeance ? ` (date limite de production : ${longue(d.echeance)})` : ""}, merci de nous transmettre${d.rappels > 0 ? " dès que possible" : ` au plus tard le ${longue(iso(new Date(new Date(d.fin + "T12:00:00Z").getTime() + 10 * 864e5)))}`} :

${c.documents}

Déposez-les en toute sécurité dans votre portail client (la bonne période s'ouvre directement) :
${lien}
${code ? `
Première visite? Créez votre compte avec cette adresse courriel, puis entrez votre code d'invitation : ${code}
(Le code est déjà inscrit si vous passez par le lien ci-dessus.)
` : `
Connectez-vous avec votre compte habituel.
`}

Vous pouvez aussi les déposer à notre bureau : 220-672, boulevard des Laurentides, Laval (Québec) H7G 2V9.

Merci beaucoup!

Cordialement,

Boujrad CPA Inc.`;
  await envoyerCourriel({ to: o ? o.to : [c.courriel!], subject: (o ? o.prefixe : "") + sujet, text: texte, replyTo: Deno.env.get("COURRIEL_REPONSE") });
}



// ---- Trousse de test (⚙ › Trousse de test) : adresses choisies par le cabinet, client d'essai ----
// deno-lint-ignore no-explicit-any
async function trousseTest(A: any) {
  const { data } = await A.from("cc_parametres").select("valeur").eq("cle", "test").maybeSingle();
  const v = data?.valeur || {};
  const to = [...new Set((v.courriels || []).map((x: unknown) => String(x).trim().toLowerCase()))].filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x as string)).slice(0, 5) as string[];
  let cli: any = null;
  if (v.client_id) cli = (await A.from("cc_clients").select("*").eq("id", v.client_id).maybeSingle()).data;
  return { to, cli: { id: "essai", nom: "Entreprise Essai inc.", contact: "Prénom", courriel: to[0] || null, ...(cli || {}) } };
}
// deno-lint-ignore no-explicit-any
// Rôle vérifié avec le jeton de l'utilisateur : tl_est_admin()/tl_est_membre() exigent aussi la double authentification
// (une vérification avec la clé de service la contournerait).
async function roleOk(req: Request, fn: "tl_est_admin" | "tl_est_membre") {
  const u = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data } = await u.rpc(fn); return data === true;
}

// ---- Relances automatiques : factures impayées, procurations MR-69 à signer, autorisations ARC à confirmer ----
// Textes : modèles de courriel du cabinet (cc_parametres « courriels »), sinon ces textes par défaut (mêmes clés que public/courriels.js).
const MODELES_DEF: Record<string, { objet: string; texte: string }> = {
  relance_facture: { objet: "Rappel : facture {numero}", texte: "Bonjour {prenom},\n\nSauf erreur de notre part, la facture {numero} de {montant} n’a pas encore été payée.\n\nVous pouvez la payer en ligne, par carte de crédit ou par virement Interac, au {lien}\n\nSi le paiement a déjà été fait, merci de ne pas tenir compte de ce message.\n\nMerci et bonne journée," },
  relance_facture_finale: { objet: "Dernier rappel : facture {numero}", texte: "Bonjour {prenom},\n\nMalgré nos rappels, la facture {numero} de {montant} est toujours impayée.\n\nMerci de la régler dès que possible au {lien}. Si vous éprouvez une difficulté, répondez simplement à ce courriel : nous trouverons une solution ensemble.\n\nMerci de votre collaboration," },
  relance_contrat: {"objet": "Rappel : votre contrat de services à signer", "texte": "Bonjour {prenom},\n\nVotre contrat de services avec Boujrad CPA Inc. n’est pas encore signé{echeance}.\n\nIl se lit et se signe en quelques minutes dans votre portail client : {lien}\n(section « À payer et documents du cabinet », bouton « Lire et signer le contrat »)\n\nVous recevrez ce rappel chaque jour jusqu’à la signature. Une question? Répondez simplement à ce courriel.\n\nMerci et bonne journée,"},
  relance_mr69: { objet: "Rappel : procuration Revenu Québec à signer", texte: "Bonjour {prenom},\n\nLa procuration pour Revenu Québec (MR-69) qui nous permet de vous représenter n’est pas encore signée.\n\nElle se signe en quelques secondes dans votre portail client : {lien}\n\nMerci et bonne journée," },
  relance_arc: { objet: "Rappel : nous ajouter comme représentant dans votre compte de l’ARC", texte: "Bonjour {prenom},\n\nNous vous rappelons que, pour que nous puissions vous représenter auprès de l’Agence du revenu du Canada, il reste à nous ajouter comme représentant dans votre compte de l’ARC.\n\n1. Connectez-vous à Mon dossier d’entreprise (ou Mon dossier pour un particulier).\n2. Allez dans « Autoriser ou gérer les représentants » (Mon dossier : Profil › Représentants), puis « Autoriser un représentant ».\n3. Entrez notre numéro d’entreprise : {ne}, et le nom affiché sera {nom_arc}.\n4. Choisissez le niveau 2, aucune date de fin et l’accès en ligne (pour une entreprise : le numéro d’entreprise au complet), puis confirmez.\n\nMerci de nous confirmer par retour de courriel lorsque ce sera fait! Si l’entreprise n’apparaît pas dans votre compte ou si l’ARC vous demande des renseignements supplémentaires, communiquez avec nous.\n\nCordialement," },
};
const remplir = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null && v[k] !== "" ? v[k] : m));
const longueEn = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const argent = (v: number) => new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(v).replace(/[  ]/g, " ");
const prenomDe = (c: any) => { const ct = String(c?.contact || "").trim(); if (ct) return ct.split(/\s+/)[0]; return c?.type === "particulier" ? String(c?.nom || "").trim().split(/\s+/)[0] : ""; };
const jours = (d: string | null | undefined, auj: Date) => (d ? (auj.getTime() - new Date(d).getTime()) / 864e5 : 9999);

/* Jours fériés du Québec (date de Montréal) : aucune relance automatique ces jours-là (Noël, Jour de l'An, etc.).
   Les relances reprennent le jour suivant; les délais (7, 14, 30 jours) restent les mêmes. */
export function jourFerieQc(isoJour: string): boolean {
  const y = +isoJour.slice(0, 4), D = (m: number, j: number) => new Date(Date.UTC(y, m - 1, j, 12)), f = (d: Date) => d.toISOString().slice(0, 10);
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, g0 = Math.floor((b + 8) / 25), g = Math.floor((b - g0 + 1) / 3),
    h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), jo = (h + l - 7 * m + 114) % 31 + 1;
  const paques = D(mo, jo), vend = new Date(paques.getTime() - 2 * 864e5), lundiP = new Date(paques.getTime() + 864e5);
  const lundiAvant = (m: number, j: number) => { const d = D(m, j); while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() - 1); return d; };
  const nieme = (m: number, n: number) => { const d = D(m, 1); while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1); d.setUTCDate(d.getUTCDate() + 7 * (n - 1)); return d; };
  return new Set([D(1, 1), D(1, 2), vend, lundiP, lundiAvant(5, 24), D(6, 24), D(7, 1), nieme(9, 1), nieme(10, 2), D(12, 24), D(12, 25), D(12, 26), D(12, 31)].map(f)).has(isoJour);
}
const jourMontreal = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: "America/Toronto" });

export async function relances(admin: any) {
  const auj = new Date(), site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
  const { data: pr } = await admin.from("cc_parametres").select("cle,valeur").in("cle", ["facturation", "courriels"]);
  const P = (pr || []).find((x: any) => x.cle === "facturation")?.valeur || {}, M = { ...MODELES_DEF, ...((pr || []).find((x: any) => x.cle === "courriels")?.valeur || {}) };
  const R = P.relances || {};
  const out = { factures: 0, contrats: 0, mr69: 0, arc: 0, erreurs: [] as string[] };
  if (jourFerieQc(jourMontreal(auj))) return { ...out, ferie: jourMontreal(auj) };
  // numéro d'entreprise du cabinet (⚙ › Représentant auprès des gouvernements), à donner au client pour qu'il nous ajoute
  let NE: string | null = null;
  // Nom affiché par l'ARC pour notre numéro (dénomination encore enregistrée à l'ARC), réglé dans Configuration › Représentant
  let NOMARC: string | null = null;
  const nomArcTxt = async (en: boolean) => { if (NOMARC === null) { const { data } = await admin.from("cc_parametres").select("valeur").eq("cle", "representant").maybeSingle(); NOMARC = String(data?.valeur?.nomArc || "Services professionnels Boujrad inc.").trim(); }
    return /^boujrad cpa/i.test(NOMARC) ? (en ? `“${NOMARC}”` : `« ${NOMARC} »`) : (en ? `“${NOMARC}”: this is our firm (Boujrad CPA Inc.), the CRA still shows our former legal name` : `« ${NOMARC} » : c’est bien notre cabinet (Boujrad CPA Inc.), l’ARC affiche encore notre ancienne dénomination`); };
  const neCabinet = async () => { if (NE === null) { const { data } = await admin.from("cc_parametres").select("valeur").eq("cle", "representant").maybeSingle(); NE = String(data?.valeur?.ne || data?.valeur?.idgroupe || data?.valeur?.idrep || "(voir votre courriel d’accueil)"); } return NE; };
  const envoi = async (c: any, cle: string, v: Record<string, string>, note: string) => {
    const en = c.langue === "en";
    const m = en ? (M[cle + "@en"] || MODELES_EN[cle] || M[cle] || MODELES_DEF[cle]) : (M[cle] || MODELES_DEF[cle]); const vars = { prenom: prenomDe(c), client: c.nom || "", ...v };
    await envoyerCourriel({ to: [c.courriel], subject: remplir(m.objet, vars).replace(/\{echeance\}/g, ""), text: remplir(m.texte.replace(/(vérifiez que le nom affiché est|check that the name shown is) Boujrad CPA Inc\./gi, (_x: string, d: string) => /check/i.test(d) ? "the name shown will be {nom_arc}." : "le nom affiché sera {nom_arc}."), vars).replace(/\{echeance\}/g, ""), replyTo: Deno.env.get("COURRIEL_REPONSE") });
    await admin.from("cc_notes").insert({ client_id: c.id, type: "courriel", texte: note, auteur: "Relance automatique" });
  };
  // 1. Factures envoyées et impayées : relances aux jours choisis après l'envoi (par défaut 7, 14 et 30)
  if (R.actif !== "non") {
    const J = [R.j1, R.j2, R.j3].map((x: any, i: number) => +x || [7, 14, 30][i]);
    const { data: fs } = await admin.from("cc_factures").select("*, cc_clients(*)").eq("mode", "autre").in("statut", ["à payer", "rejetée"]).not("envoye_le", "is", null).lt("relances", 3);
    for (const f of fs || []) {
      const c = f.cc_clients; const n = f.relances || 0;
      if (!c?.courriel || (c.statut || "actif") === "inactif" || jours(f.envoye_le, auj) < J[n] || jours(f.derniere_relance, auj) < 3) continue;
      try {
        await envoi(c, n >= 2 ? "relance_facture_finale" : "relance_facture", { numero: f.numero, montant: argent(+f.total), lien: `${site}/payer.html?f=${f.jeton}`, echeance: f.echeance ? (c.langue === "en" ? longueEn(f.echeance) : longue(f.echeance)) : "", ...(c.langue === "en" ? { montant: new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(+f.total) } : {}) },
          `${n >= 2 ? "Dernier rappel" : "Relance " + (n + 1)} de la facture ${f.numero} (${argent(+f.total)}) envoyé(e) à ${c.courriel}`);
        await admin.from("cc_factures").update({ relances: n + 1, derniere_relance: auj.toISOString() }).eq("id", f.id); out.factures++;
      } catch (e) { out.erreurs.push(`${f.numero} : ${String(e)}`); }
    }
  }
  // 1b. Contrats de services envoyés et pas encore signés : rappel CHAQUE JOUR jusqu'à la signature (ou l'annulation du contrat).
  //     Après 14 rappels, une tâche « appeler le client » est créée une seule fois; les rappels continuent.
  if (R.contrats !== "non") {
    const { data: ps } = await admin.from("cc_publications").select("*, cc_clients(*)").not("contrat_id", "is", null).is("signe_le", null);
    const ids = [...new Set((ps || []).map((p: any) => p.contrat_id))];
    const { data: ks } = ids.length ? await admin.from("cc_contrats").select("id,statut,numero,donnees").in("id", ids) : { data: [] };
    for (const p of ps || []) {
      const c = p.cc_clients, k = (ks || []).find((x: any) => x.id === p.contrat_id);
      if (!c?.courriel || (c.statut || "actif") === "inactif" || !k || k.statut !== "envoyé") continue;
      if (jours(p.created_at, auj) < 0.5 || (p.derniere_relance && jours(p.derniere_relance, auj) < 0.5)) continue;
      const en = c.langue === "en", debut = String(k.donnees?.dpaDebut || "");
      const veille = k.donnees?.dpa && /^\d{4}-\d\d-\d\d$/.test(debut) ? new Date(Date.parse(debut + "T12:00:00Z") - 864e5).toISOString().slice(0, 10) : "";
      const ech = veille && veille >= iso(auj) ? (en ? ` (it must be signed by ${longueEn(veille)}, before the first pre-authorized debit)` : ` (il doit être signé au plus tard le ${longue(veille)}, avant le premier prélèvement)`) : "";
      try {
        await envoi(c, "relance_contrat", { lien: `${site}/portail.html`, echeance: ech }, `Rappel : contrat de services ${k.numero || ""} à signer, envoyé à ${c.courriel}`);
        const n = (p.relances || 0) + 1;
        await admin.from("cc_publications").update({ relances: n, derniere_relance: auj.toISOString() }).eq("id", p.id); out.contrats++;
        if (n === 14) await admin.from("cc_taches").insert({ client_id: c.id, titre: `Contrat ${k.numero || ""} non signé après 14 rappels : appeler ${c.nom}`.slice(0, 200), echeance: iso(auj), priorite: "haute" });
      } catch (e) { out.erreurs.push(`Contrat ${c.nom} : ${String(e)}`); }
    }
  }
  // 2. Procurations MR-69 publiées et pas encore signées : rappel aux 7 jours, 4 fois au plus
  if (R.procurations !== "non") {
    const { data: ps } = await admin.from("cc_publications").select("*, cc_clients(*)").eq("signature_requise", true).is("signe_le", null).lt("relances", 4);
    for (const p of ps || []) {
      const c = p.cc_clients; if (!c?.courriel || (c.statut || "actif") === "inactif" || !/MR-69|procuration/i.test(`${p.titre} ${p.type}`)) continue;
      if (jours(p.created_at, auj) < 7 || jours(p.derniere_relance, auj) < 7) continue;
      try { await envoi(c, "relance_mr69", { lien: `${site}/portail.html` }, `Rappel : procuration MR-69 à signer, envoyé à ${c.courriel}`); await admin.from("cc_publications").update({ relances: (p.relances || 0) + 1, derniere_relance: auj.toISOString() }).eq("id", p.id); out.mr69++; }
      catch (e) { out.erreurs.push(`MR-69 ${c.nom} : ${String(e)}`); }
    }
    // 3. Autorisation ARC demandée, pas encore confirmée par le client : rappel aux 7 jours, 4 fois au plus
    const { data: cs } = await admin.from("cc_clients").select("*").neq("statut", "inactif");
    for (const c of cs || []) {
      const k = c.checklist || {}; if (!k.arcDemande || k.procARC || !c.courriel || (k.arcRel || 0) >= 4) continue;
      if (!k.arcRelLe) { await admin.from("cc_clients").update({ checklist: { ...k, arcRelLe: auj.toISOString() } }).eq("id", c.id); continue; } // le compte à rebours part de la première tournée
      if (jours(k.arcRelLe, auj) < 7) continue;
      try { await envoi(c, "relance_arc", { ne: await neCabinet(), nom_arc: await nomArcTxt(c.langue === "en") }, `Rappel : ajouter le cabinet comme représentant (ARC), envoyé à ${c.courriel}`); await admin.from("cc_clients").update({ checklist: { ...k, arcRel: (k.arcRel || 0) + 1, arcRelLe: auj.toISOString() } }).eq("id", c.id); out.arc++; }
      catch (e) { out.erreurs.push(`ARC ${c.nom} : ${String(e)}`); }
    }
  }
  return out;
}

// ---- Sommaire mensuel des échéances du cabinet (même calcul que l'onglet Échéancier du Centre clients) ----
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const court = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
function plusMois(fe: string, n: number) {
  const [y, m, d] = fe.split("-").map(Number), fin = finMois(y, m).getUTCDate() === d;
  return fin ? ymd(finMois(y, m + n)) : ymd(new Date(Date.UTC(y, m - 1 + n, Math.min(d, finMois(y, m + n).getUTCDate()))));
}
type Ob = { cle: string; type: string; titre: string; date: string; info: string; client_id: string };
// deno-lint-ignore no-explicit-any
function obligations(c: any, y1: number, y2: number): Ob[] {
  const out: Ob[] = [], st = c.statut || "actif";
  if (st !== "actif") return out;
  const add = (cle: string, type: string, titre: string, date: string, info: string) => out.push({ cle, type, titre, date, info, client_id: c.id });
  const mmdd = c.fin_exercice || "12-31", societe = c.type !== "particulier" && !/individuelle|personnes|Particulier/.test(c.forme || "");
  for (let y = y1 - 1; y <= y2; y++) {
    if (c.type !== "particulier") {
      const fe = `${y}-${mmdd}`;
      if (c.tps_tvq !== false) {
        const pas = c.frequence === "mensuelle" ? 1 : c.frequence === "trimestrielle" ? 3 : 12, M = +String(c.tps_fin_exercice || "").slice(0, 2) || (pas === 1 ? 12 : 0);
        for (let m = 1; M && m <= 12; m++) {
          if (pas > 1 && ((m - M) % pas + pas) % pas !== 0) continue;
          const fin = ymd(finMois(y, m));
          add("tps:" + fin, "TPS/TVQ", "Déclaration et paiement de TPS/TVQ", ymd(pas === 12 ? finMois(y, m + 3) : finMois(y, m + 1)), `période se terminant le ${court(fin)}`);
        }
      }
      if (societe) {
        add("soldeqc:" + fe, "Impôt", "Solde d'impôt — Québec", plusMois(fe, 2), `exercice terminé le ${court(fe)}`);
        add("soldefed:" + fe, "Impôt", "Solde d'impôt — fédéral", plusMois(fe, c.spcc_dpe ? 3 : 2), `exercice terminé le ${court(fe)}`);
        add("t2:" + fe, "T2/CO-17", "Production T2 et CO-17", plusMois(fe, 6), `exercice terminé le ${court(fe)}`);
      } else add("t1ind:" + y, "T1/TP-1", "Production T1 et TP-1 (travailleur autonome)", `${y + 1}-06-15`, `année ${y}`);
    } else add("t1:" + y, "T1/TP-1", "Déclarations T1 et TP-1 et paiement", `${y + 1}-04-30`, `année ${y}`);
    if (c.employeur) {
      for (let m = 1; m <= 12; m++) add(`das:${y}-${String(m).padStart(2, "0")}`, "DAS", "Remise des DAS", `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-15`, `paies du mois ${m}/${y}`);
      add("t4:" + y, "Relevés", "T4 et RL-1", ymd(finMois(y + 1, 2)), `année ${y}`);
      add("cnesst:" + y, "Relevés", "Déclaration des salaires CNESST", `${y + 1}-03-15`, `année ${y}`);
    }
  }
  const dep = c.depuis || c.ouverture;
  return out.filter((o) => !dep || o.date >= dep);
}
// deno-lint-ignore no-explicit-any
async function sommaire(admin: any) {
  const notif = Deno.env.get("NOTIF_CABINET");
  if (!notif) return { sommaire: "NOTIF_CABINET non défini" };
  const auj = new Date(), y = auj.getUTCFullYear(), m = auj.getUTCMonth() + 1;
  const deb = ymd(new Date(Date.UTC(y, m - 1, 1))), fin = ymd(finMois(y, m)), depuis6 = ymd(new Date(Date.UTC(y, m - 7, 1)));
  const [{ data: cli }, { data: ech }, { data: pub }] = await Promise.all([
    admin.from("cc_clients").select("*"), admin.from("cc_echeances").select("client_id,cle"), admin.from("cc_publications").select("client_id,periode_fin,paye_le,montant"),
  ]);
  const fait = (o: Ob) => (ech || []).some((e: { client_id: string; cle: string }) => e.client_id === o.client_id && e.cle === o.cle) ||
    (o.type === "TPS/TVQ" && (pub || []).some((p: { client_id: string; periode_fin: string; paye_le: string; montant: number }) => p.client_id === o.client_id && p.periode_fin === o.cle.slice(4) && p.paye_le));
  // deno-lint-ignore no-explicit-any
  const nom = (id: string) => (cli || []).find((c: any) => c.id === id)?.nom || "?";
  const tout = (cli || []).flatMap((c: unknown) => obligations(c, y - 1, y + 1));
  const mois = tout.filter((o) => o.date >= deb && o.date <= fin).sort((a, b) => a.date.localeCompare(b.date));
  const retard = tout.filter((o) => o.date < deb && o.date >= depuis6 && !fait(o)).sort((a, b) => a.date.localeCompare(b.date));
  // deno-lint-ignore no-explicit-any
  const fins = (cli || []).filter((c: any) => c.type !== "particulier" && (c.statut || "actif") === "actif" && +String(c.fin_exercice).slice(0, 2) === m);
  const ligne = (o: Ob) => `- ${court(o.date)} · ${nom(o.client_id)} · ${o.titre} (${o.info})${fait(o) ? " — fait" : ""}`;
  const nomMois = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("fr-CA", { month: "long", year: "numeric", timeZone: "UTC" });
  const parType = [...new Set(mois.map((o) => o.type))].map((t) => `${t} : ${mois.filter((o) => o.type === t).length}`).join(" · ");
  const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
  const { data: sv } = await admin.from("cc_parametres").select("valeur").eq("cle", "sauvegarde").maybeSingle();
  const svJ = sv?.valeur?.date ? Math.floor((Date.now() - new Date(sv.valeur.date).getTime()) / 864e5) : null;
  const svTxt = svJ == null ? "SAUVEGARDE : aucune sauvegarde complète n'a encore été faite. Gestion du cabinet > Sauvegarde." : `SAUVEGARDE : la dernière sauvegarde complète date de ${svJ} jour(s). Faites celle du mois (Gestion du cabinet > Sauvegarde) et rangez-la sur le disque externe.`;
  const texte = `Échéances de ${nomMois}

${mois.length} échéance(s) ce mois-ci${parType ? " (" + parType + ")" : ""}.
${retard.length ? `\nEN RETARD (mois précédents, non marquées comme faites) : ${retard.length}\n${retard.map(ligne).join("\n")}\n` : ""}
CE MOIS-CI
${mois.map(ligne).join("\n") || "Aucune échéance."}
${fins.length ? `\nFINS D'EXERCICE CE MOIS-CI (prévoir les documents de fin d'année)\n${fins.map((c: { nom: string; fin_exercice: string }) => `- ${c.nom} (${c.fin_exercice})`).join("\n")}\n` : ""}
Rappel : solde d'impôt à 2 mois au Québec; au fédéral, 3 mois pour une SPCC qui a droit à la DPE, sinon 2 mois; T2 et CO-17 à 6 mois. Une échéance qui tombe un jour non ouvrable est reportée au jour ouvrable suivant.

${svTxt}

Échéancier complet et suivi : ${site}/centre.html`;
  await envoyerCourriel({ to: [notif], subject: `Échéances de ${nomMois} — ${mois.length} à traiter${retard.length ? `, ${retard.length} en retard` : ""}`, text: texte });
  return { sommaire: mois.length, retard: retard.length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json().catch(() => ({}));
    const cron = req.headers.get("x-cron-secret");
    if (cron) {
      if (cron !== Deno.env.get("CRON_SECRET")) return json({ error: "secret invalide" }, 401);
    } else {
      const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      });
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return json({ error: "non connecté" }, 401);
      const { data: m } = await sb.from("tl_membres").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!m) return json({ error: "non autorisé" }, 403);
    }

    // Trousse de test : demandes de documents TPS/TVQ (demande et rappel) et relances (facture, MR-69, ARC)
    if (body.test) {
      const { data: { user } } = await createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } }).auth.getUser();
      if (!user || !(await roleOk(req, "tl_est_admin"))) return json({ error: "réservé aux administrateurs (double authentification requise)" }, 403);
      const { to, cli } = await trousseTest(admin);
      if (!to.length) return json({ error: "aucune adresse de test (⚙ › Trousse de test)" }, 400);
      const c = { ...cli, documents: cli.documents || "• Relevés bancaires et de cartes de crédit de la période\n• Factures de ventes et d'achats\n• Reçus de dépenses" } as Client;
      const d = { id: "essai", periode: "T4-2026", debut: "2026-10-01", fin: "2026-12-31", echeance: "2027-01-31", rappels: 0 };
      let n = 0;
      for (const r of [0, 1]) { await envoyer(admin, c, { ...d, rappels: r }, { to, prefixe: "[TEST] ", code: r === 0 ? "ESSAI123" : null }); n++; }
      const { data: pr } = await admin.from("cc_parametres").select("valeur").eq("cle", "courriels").maybeSingle();
      const M = { ...MODELES_DEF, ...(pr?.valeur || {}) }, site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
      const rep = (await admin.from("cc_parametres").select("valeur").eq("cle", "representant").maybeSingle()).data?.valeur || {};
      const v = { nom_arc: `« ${String(rep.nomArc || "Services professionnels Boujrad inc.").trim()} »`, ne: String(rep.ne || rep.idgroupe || rep.idrep || ""), prenom: prenomDe(c), client: c.nom, numero: "F-ESSAI-001", montant: argent(287.44), lien: `${site}/payer.html?f=essai`, echeance: "" };
      for (const k of ["relance_facture", "relance_facture_finale", "relance_contrat", "relance_mr69", "relance_arc"]) {
        const m = M[k] || MODELES_DEF[k], vv = k === "relance_mr69" || k === "relance_contrat" ? { ...v, lien: `${site}/portail.html`, echeance: "" } : v;
        await envoyerCourriel({ to, subject: "[TEST] " + remplir(m.objet, vv), text: remplir(m.texte, vv).replace(/\{echeance\}/g, ""), replyTo: Deno.env.get("COURRIEL_REPONSE") }); n++;
      }
      return json({ ok: true, envoyes: n, a: to });
    }

    // Envoi manuel d'une demande précise
    if (body.demande_id) {
      const { data: d } = await admin.from("cc_demandes").select("*, cc_clients(*)").eq("id", body.demande_id).single();
      if (!d) return json({ error: "demande introuvable" }, 404);
      if (!d.cc_clients?.courriel) return json({ error: "le client n'a pas de courriel" }, 400);
      await envoyer(admin, d.cc_clients, d);
      await admin.from("cc_demandes").update({ statut: d.statut === "à envoyer" ? "envoyée" : d.statut, rappels: d.rappels + 1, dernier_rappel: new Date().toISOString() }).eq("id", d.id);
      return json({ ok: true });
    }

    // Relances (factures, MR-69, ARC) : demandées par la Gestion une fois par jour, ou faites par la tournée automatique
    if (body.relances) return json({ ok: true, ...(await relances(admin)) });

    // Sommaire mensuel des échéances (cron du 1er du mois, ou bouton du Centre clients)
    if (body.sommaire) return json({ ok: true, ...(await sommaire(admin)) });

    // Tournée automatique
    const auj = new Date();
    const { data: clients } = await admin.from("cc_clients").select("*").eq("actif", true);
    let crees = 0, envoyes = 0;
    const erreurs: string[] = [];
    for (const c of (clients || []) as Client[]) {
      // pas inscrit à la TPS/TVQ ou dossier inactif : aucune demande de documents TPS/TVQ
      if ((c as any).tps_tvq === false || ((c as any).statut || "actif") === "inactif") continue;
      const recentes = periodes(c, auj).filter((p) => (auj.getTime() - new Date(p.fin).getTime()) / 864e5 <= 120);
      for (const p of recentes) {
        const { error } = await admin.from("cc_demandes").insert({ client_id: c.id, ...p }).select().maybeSingle();
        if (!error) crees++;
      }
      if (!c.courriel) continue;
      const { data: dem } = await admin.from("cc_demandes").select("*").eq("client_id", c.id).in("statut", ["à envoyer", "envoyée"]);
      for (const d of dem || []) {
        // Calendrier : 2 envois seulement. La demande le lendemain de la fin de période (1er du mois suivant, documents
        // attendus le 10), puis un seul rappel le 10 (« veuillez ignorer si déjà remis »). Ensuite, plus rien.
        if (d.rappels >= 2) continue;
        const plus = (iso0: string, n: number) => { const x = new Date(iso0 + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x; };
        const prevu = [plus(d.fin, 1), plus(d.fin, 10)][d.rappels];
        const jours = d.dernier_rappel ? (auj.getTime() - new Date(d.dernier_rappel).getTime()) / 864e5 : 999;
        if (auj < prevu || jours < 5) continue;   // demande envoyée en retard : le rappel attend au moins 5 jours
        try {
          await envoyer(admin, c, d);
          await admin.from("cc_demandes").update({ statut: "envoyée", rappels: d.rappels + 1, dernier_rappel: auj.toISOString() }).eq("id", d.id);
          envoyes++;
        } catch (e) { erreurs.push(`${c.nom} : ${String(e)}`); }
      }
    }
    const rel = await relances(admin).catch((e) => ({ erreur: String(e) }));
    return json({ ok: true, crees, envoyes, erreurs, relances: rel });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
