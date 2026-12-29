import { MODELES_EN } from "../_shared/courriels_en.ts";
// Fonction serveur « cc-avis » : avis par courriel liés aux documents publiés dans le portail client (espace Entreprise).
// - { action: "apercu_contrat", client_id, contrat_id } (membre du cabinet) : sujet et texte du courriel du contrat, sans rien envoyer.
// - { action: "publication", publication_id, maj? } (membre du cabinet; maj = avis corrigé) : avise le client qu'un document ou un paiement l'attend.
// - { action: "service", service_id } (client connecté) : avise le cabinet qu'un questionnaire de service est rempli.
// - { action: "accuse", type: impots|depot|questionnaire|documents, ref } (client connecté) : accusé de réception au client (modèle « accuse_reception »).
// - { action: "paiement", publication_id } (client connecté au portail) : avise le cabinet (NOTIF_CABINET) qu'un client a payé.
// - { action: "signature", publication_id } (client) : avise le cabinet qu'un contrat de services a été signé.
// - { action: "invitation", email } (administrateur) : courriel d'invitation à un nouveau membre de l'équipe (tl_invitations).
// - { action: "rappels" } avec l'en-tête x-cron-secret : rappel 5 jours avant la date limite aux clients qui n'ont pas confirmé leur paiement.
// Secrets : MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, COURRIEL_EXPEDITEUR (ou RESEND_API_KEY), CRON_SECRET ; facultatifs : NOTIF_CABINET, COURRIEL_EXPEDITEUR, COURRIEL_REPONSE, SITE_URL.
// Le courriel au client ne contient ni le montant ni le code de paiement : le client les obtient dans son portail.
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
// alertes d'erreur du portail déjà envoyées (clé → heure), pour ne pas inonder la boîte du cabinet
const ALERTES = new Map<string, number>();
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const longue = (d: string) => new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/^1 /, "1er ");
const money = (v: number) => new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(v);
// clients dont la langue de correspondance est l'anglais
const longueEn = (d: string) => new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const moneyEn = (v: number) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(v);
// deno-lint-ignore no-explicit-any
const estEn = (cli: any) => cli?.langue === "en";
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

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
const courriel = (to: string[], subject: string, text: string) => envoyerCourriel({ to, subject, text, replyTo: Deno.env.get("COURRIEL_REPONSE") });

// Adresses du client : courriel de la fiche + personnes ayant un accès au portail
async function destinataires(admin: SupabaseClient, cli: { id: string; courriel: string | null }) {
  const set = new Set<string>();
  if (cli.courriel) set.add(cli.courriel.trim().toLowerCase());
  const { data: acc } = await admin.from("cc_acces").select("courriel,user_id").eq("client_id", cli.id);
  for (const a of acc || []) {
    if (a.courriel) set.add(a.courriel.trim().toLowerCase());
    if (a.user_id) { const { data } = await admin.auth.admin.getUserById(a.user_id); if (data?.user?.email) set.add(data.user.email.toLowerCase()); }
  }
  return [...set].filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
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
const ACCUSE_DEF = { objet: "Nous avons bien reçu vos documents", texte: "Bonjour {prenom},\n\nNous avons bien reçu {quoi}, merci!\n\nNotre équipe s’en occupe et les traitera dans les meilleurs délais. Nous vous écrirons si un renseignement ou un document manque.\n\nVous pouvez suivre votre dossier dans votre portail client : {lien}\n\nCordialement," };
// deno-lint-ignore no-explicit-any
function texteDPA(cli: any, k: any, acc2: any) {
  const ttc = Math.round(acc2.montant * 1.14975 * 100) / 100;
  if (estEn(cli)) return `Hello${cli.contact ? " " + cli.contact : ""},

We confirm your service agreement ${k?.numero || ""} and your pre-authorized debit agreement (${acc2.categorie === "personnel" ? "personal" : "business"} PAD):

- Account holder: ${acc2.titulaire}
- Institution ${acc2.institution}, transit ${acc2.transit}, account ending in ${String(acc2.compte).slice(-3)}
- Amount: ${moneyEn(ttc)} per month (${moneyEn(+acc2.montant)} plus GST and QST), on day ${acc2.jour} of each month (or the next business day)
- First debit: ${longueEn(acc2.debut)}${acc2.renonce_preavis ? "\n- You waived the 10-day period before the first debit." : ""}

An invoice is placed in your client portal before each debit. You may change or cancel this agreement at any time with 10 days’ written notice. You have certain recourse rights if a debit does not comply with the agreement, for example the right to be reimbursed. For more information on your rights, contact your financial institution or visit www.payments.ca.

A copy of the agreement is available at any time in your client portal.

Boujrad CPA Inc.`;
  return `Bonjour${cli.contact ? " " + cli.contact : ""},

Nous confirmons votre contrat de services ${k?.numero || ""} et votre accord de débits préautorisés (DPA ${acc2.categorie === "personnel" ? "personnel" : "d'entreprise"}) :

- Titulaire du compte : ${acc2.titulaire}
- Institution ${acc2.institution}, transit ${acc2.transit}, compte se terminant par ${String(acc2.compte).slice(-3)}
- Montant : ${money(ttc)} par mois (${money(+acc2.montant)} plus TPS et TVQ), le ${acc2.jour} de chaque mois (ou le jour ouvrable suivant)
- Premier débit : ${longue(acc2.debut)}${acc2.renonce_preavis ? "\n- Vous avez renoncé au délai de 10 jours avant le premier débit." : ""}

Une facture est déposée dans votre portail client avant chaque débit. Vous pouvez modifier ou révoquer cet accord en tout temps sur préavis écrit de 10 jours. Vous avez certains droits de recours si un débit n'est pas conforme à l'accord, par exemple le droit d'en obtenir le remboursement. Pour plus d'information sur vos droits, communiquez avec votre institution financière ou consultez www.paiements.ca.

Une copie du contrat et de l'accord est disponible en tout temps dans votre portail client.

Boujrad CPA Inc.`;
}

// deno-lint-ignore no-explicit-any
function messageEn(p: any, cli: any, rappel: boolean, jours: number | null, site: string) {
  const bonjour = `Hello${cli.contact ? " " + String(cli.contact).split(" ")[0] : ""},`;
  const portail = "(The portal is displayed in French: the section is « À payer et documents du cabinet », the button « Lire et signer » means Read and sign.)";
  if (p.signature_requise && !p.contrat_id) return {
    sujet: `Document to sign: ${p.titre} — Boujrad CPA Inc.`,
    texte: `${bonjour}

We have placed a document to sign in your client portal: “${p.titre}”.${/MR-69|procuration/i.test(p.titre + " " + (p.type || "")) ? "\n\nThis is the authorization that allows us to act for you with Revenu Québec (answer requests, correct your file). You can revoke it at any time." : ""}

To read and sign it electronically (about two minutes):
1. Sign in to your client portal: ${site}/portail.html
2. Business tab, section « À payer et documents du cabinet »
3. Button « Lire et signer » (Read and sign)

If you have any questions before signing, write to us in the “Messages” section of the portal.

Best regards,

Boujrad CPA Inc.`,
  };
  if (p.contrat_id) {
    const d = (p.contrat_donnees || {}) as Record<string, string | boolean>;
    const mt = parseFloat(String(d.dpaMontant || "").replace(",", "."));
    const debut = String(d.dpaDebut || "");
    const veille = /^\d{4}-\d\d-\d\d$/.test(debut) ? new Date(Date.parse(debut + "T12:00:00Z") - 864e5).toISOString().slice(0, 10) : "";
    const jour = String(d.dpaJour || "1");
    const dpa = !!d.dpa && mt > 0;
    const an = debut ? parseInt(debut.slice(0, 4)) - 1 : 0;
    return {
      sujet: dpa ? `Your service agreement and pre-authorized debits to sign${veille ? " by " + longueEn(veille) : ""} — Boujrad CPA Inc.` : `Your service agreement with Boujrad CPA Inc. is ready to sign`,
      texte: dpa ? `${bonjour}

As part of the reorganization of our firm, every client now has a formal service agreement. Yours is ready to sign in your client portal.

What changes as of ${longueEn(debut)}:

• Pre-authorized debits for recurring services. The services included in your agreement (for example bookkeeping, sales tax returns, financial statements and the corporate income tax return) are paid only by pre-authorized debit. Their annual cost is spread over 12 equal payments: ${moneyEn(mt)} plus taxes, debited at the beginning of each month (on day ${jour} of the month), starting ${longueEn(debut)}. This is now the only payment method for these services.

• The debits cover services from ${longueEn(debut)}. Services for the previous period are not included: invoices already issued, and work relating to ${an ? "the year " + an : "the previous period"} (for example the financial statements and income tax return for a year ended in ${an || "the year"}), are invoiced separately, as before, and payable upon receipt.

• An invoice before each debit, placed in your portal with the details.

• Other services are invoiced separately. Any service not included in the agreement (one-time work, a special request, catch-up work, etc.) is invoiced separately in your portal and payable upon receipt. These invoices are not debited automatically.

• If the agreement ends, we make an adjustment based on the services actually rendered: amounts debited for services not rendered are refunded to you, and services rendered but not yet covered by the debits are invoiced.

What we ask of you${veille ? ", no later than " + longueEn(veille) : ""}:
1. Sign in to your client portal: ${site}/portail.html
2. Section « À payer et documents du cabinet », button « Lire et signer le contrat » (Read and sign the agreement).
3. Read the agreement, sign it, then complete the pre-authorized debit agreement: name of your financial institution and the transit, institution and account numbers. A void cheque or your bank statement helps you find them.

You will receive an email confirmation once the agreement is recorded.

Any questions before signing? Reply to this email or write to us in the “Messages” section of the portal.

Thank you for your trust!

Boujrad CPA Inc.` : `${bonjour}

Your professional services agreement with Boujrad CPA Inc. is ready.

To read and sign it electronically, sign in to your client portal:
${site}/portail.html
(section « À payer et documents du cabinet », button « Lire et signer le contrat » — Read and sign the agreement)

If you have any questions before signing, write to us in the “Messages” section of the portal.

Thank you for your trust!

Boujrad CPA Inc.`,
    };
  }
  const paie = !!p.organisme && p.organisme !== "Aucun paiement" && !p.signature_requise && (p.montant > 0 || p.montant == null);
  const quoi = p.titre + (p.periode ? ` (${p.periode})` : "");
  const sujet = paie
    ? (jours !== null && jours < 0 ? `Overdue: ${p.titre} — payment was due on ${longueEn(p.echeance)}`
      : jours === 0 ? `Last day: ${p.titre} — payment due today`
      : jours === 1 ? `Reminder: ${p.titre} — payment due tomorrow`
      : `${rappel ? "Reminder: " : ""}${p.titre} — payment to make${p.echeance ? " by " + longueEn(p.echeance) : ""}${rappel && jours ? ` (in ${jours} days)` : ""}`)
    : `New document in your client portal: ${p.titre}`;
  const texte = `${bonjour}

${paie
  ? `${jours !== null && jours < 0 ? `The deadline for this payment passed ${-jours} day${jours < -1 ? "s" : ""} ago and we have not received your confirmation. Interest and penalties may apply: please make the payment as soon as possible. If you have already paid, simply click « J'ai fait le paiement » (I made the payment) in the portal. ` : jours === 0 ? "Today is the deadline and we have not yet received your payment confirmation. " : rappel ? "A quick reminder: we have not yet received your payment confirmation. " : ""}You have a payment to make for ${cli.nom}: ${quoi}${p.echeance ? `, due no later than ${longueEn(p.echeance)}` : ""}.

Sign in to your client portal to get the amount and the payment code:
${site}/portail.html
(section « À payer et documents du cabinet »)

Once the payment is made, click « J'ai fait le paiement » (I made the payment) in the portal to let us know.${p.instructions ? `

${p.instructions}` : ""}

The payment is made directly to the government (${p.organisme}), not to Boujrad CPA Inc.`
  : `A new document is available for ${cli.nom}: ${quoi}.

View it in your client portal:
${site}/portail.html
(Business tab)`}

If you have any questions, write to us in the “Messages” section of the portal.

${portail}

Best regards,

Boujrad CPA Inc.`;
  return { sujet, texte };
}
// deno-lint-ignore no-explicit-any
function message(p: any, cli: any, rappel: boolean, jours: number | null = null) {
  const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
  if (estEn(cli)) return messageEn(p, cli, rappel, jours, site);
  if (p.signature_requise && !p.contrat_id) return {
    sujet: `Document à signer : ${p.titre} — Boujrad CPA Inc.`,
    texte: `Bonjour${cli.contact ? " " + cli.contact : ""},

Nous avons déposé un document à signer dans votre portail client : « ${p.titre} ».${/MR-69|procuration/i.test(p.titre + " " + (p.type || "")) ? "\n\nIl s'agit de la procuration qui nous permet d'agir pour vous auprès de Revenu Québec (répondre aux demandes, corriger votre dossier). Vous pourrez la révoquer en tout temps." : ""}

Pour le lire et le signer électroniquement (environ deux minutes) :
1. Connectez-vous à votre portail client : ${site}/portail.html
2. Onglet « Entreprise », section « À payer et documents du cabinet »
3. Bouton « Lire et signer »

Si vous avez des questions avant de signer, écrivez-nous dans la section « Messages » du portail.

Cordialement,

Boujrad CPA Inc.`,
  };
  if (p.contrat_id) {
    // Contrat : explique les débits préautorisés quand le contrat en prévoit (montant, début, autres services, fin du contrat)
    const d = (p.contrat_donnees || {}) as Record<string, string | boolean>;
    const ct = String(cli.contact || "").split(" ")[0];
    const mt = parseFloat(String(d.dpaMontant || "").replace(",", "."));
    const debut = String(d.dpaDebut || "");
    const veille = /^\d{4}-\d\d-\d\d$/.test(debut) ? new Date(Date.parse(debut + "T12:00:00Z") - 864e5).toISOString().slice(0, 10) : "";
    const jour = String(d.dpaJour || "1");
    const dpa = !!d.dpa && mt > 0;
    return {
      sujet: dpa ? `Votre contrat de services et vos débits préautorisés à signer${veille ? " avant le " + longue(veille) : ""} — Boujrad CPA Inc.` : `Votre contrat de services avec Boujrad CPA Inc. est prêt à signer`,
      texte: dpa ? `Bonjour${ct ? " " + ct : ""},

Dans le cadre de la réorganisation de notre cabinet, chaque client a maintenant un contrat de services en bonne et due forme. Le vôtre est prêt à signer dans votre portail client.

Ce qui change à compter du ${longue(debut)} :

• Débits préautorisés pour les services récurrents. Les services prévus à votre contrat (par exemple la tenue de livres, les déclarations de taxes, les états financiers et la déclaration de revenus de la société) sont payés uniquement par débit préautorisé. Leur coût annuel est réparti en 12 versements égaux : ${money(mt)} plus taxes, prélevé au début de chaque mois (le ${jour === "1" ? "1er" : jour} du mois), à partir du ${longue(debut)}. C'est désormais le seul mode de paiement pour ces services.

• Les débits couvrent les services à partir du ${longue(debut)}. Les services de la période précédente ne sont pas inclus : vos factures déjà émises, et les travaux qui portent sur ${debut ? "l'année " + (parseInt(debut.slice(0, 4)) - 1) : "la période précédente"} (par exemple les états financiers et la déclaration de revenus d'un exercice terminé en ${debut ? parseInt(debut.slice(0, 4)) - 1 : "cours d'année"}), sont facturés à part, comme avant, et payables sur réception.

• Une facture avant chaque prélèvement. Elle est déposée dans votre portail, avec le détail.

• Les autres services sont facturés à part. Tout service qui n'est pas prévu au contrat (un travail ponctuel, une demande particulière, un rattrapage, etc.) fait l'objet d'une facture distincte dans votre portail, que vous payez sur réception. Ces factures ne sont pas prélevées automatiquement.

• Si le contrat prend fin, nous faisons un ajustement selon les services réellement rendus : les sommes prélevées pour des services non rendus vous sont remboursées, et les services rendus qui ne sont pas encore couverts par les prélèvements sont facturés.

Ce que nous vous demandons${veille ? ", au plus tard le " + longue(veille) : ""} :
1. Connectez-vous à votre portail client : ${site}/portail.html
2. Section « À payer et documents du cabinet », bouton « Lire et signer le contrat ».
3. Lisez le contrat, signez-le, puis remplissez l'accord de débits préautorisés : nom de votre institution financière et numéros de transit, d'institution et de compte. Un spécimen de chèque ou votre relevé bancaire vous aide à les trouver.

Vous recevrez une confirmation par courriel une fois l'accord enregistré.

Vous avez une question avant de signer? Répondez à ce courriel ou écrivez-nous dans la section « Messages » du portail.

Merci de votre confiance!

Boujrad CPA Inc.` : `Bonjour${cli.contact ? " " + cli.contact : ""},

Votre contrat de services professionnels avec Boujrad CPA Inc. est prêt.

Pour le lire et le signer électroniquement, connectez-vous à votre portail client :
${site}/portail.html
(section « À payer et documents du cabinet », bouton « Lire et signer le contrat »)

Si vous avez des questions avant de signer, écrivez-nous dans la section « Messages » du portail.

Merci de votre confiance!

Boujrad CPA Inc.`,
    };
  }
  // Paiement au gouvernement : avec un montant, ou sans montant quand il figure seulement sur la déclaration jointe
  const paie = !!p.organisme && p.organisme !== "Aucun paiement" && !p.signature_requise && (p.montant > 0 || p.montant == null);
  const quoi = p.titre + (p.periode ? ` (${p.periode})` : "");
  const sujet = paie
    ? (jours !== null && jours < 0 ? `En retard : ${p.titre} — paiement dû le ${longue(p.echeance)}`
      : jours === 0 ? `Dernier jour : ${p.titre} — paiement à faire aujourd'hui`
      : jours === 1 ? `Rappel : ${p.titre} — paiement à faire demain`
      : `${rappel ? "Rappel : " : ""}${p.titre} — paiement à faire${p.echeance ? " avant le " + longue(p.echeance) : ""}${rappel && jours ? ` (dans ${jours} jours)` : ""}`)
    : `Nouveau document dans votre portail client : ${p.titre}`;
  const texte = `Bonjour${cli.contact ? " " + cli.contact : ""},

${paie
  ? `${jours !== null && jours < 0 ? `La date limite de ce paiement est passée depuis ${-jours} jour${jours < -1 ? "s" : ""} et nous n'avons pas reçu votre confirmation. Des intérêts et des pénalités peuvent s'appliquer : faites le paiement le plus tôt possible. Si vous l'avez déjà fait, cliquez simplement sur « J'ai fait le paiement » dans le portail. ` : jours === 0 ? "C'est aujourd'hui la date limite et nous n'avons pas encore reçu votre confirmation de paiement. " : rappel ? "Petit rappel : nous n'avons pas encore reçu votre confirmation de paiement. " : ""}Vous avez un paiement à faire pour ${cli.nom} : ${quoi}${p.echeance ? `, à payer au plus tard le ${longue(p.echeance)}` : ""}.

Connectez-vous à votre portail client pour obtenir le montant et le code de paiement :
${site}/portail.html
(section « À payer et documents du cabinet »)

Une fois le paiement fait, cliquez sur « J'ai fait le paiement » dans le portail pour nous en informer.${p.instructions ? `

${p.instructions}` : ""}

Le paiement se fait directement au gouvernement (${p.organisme}), et non à Boujrad CPA Inc.`
  : `Un nouveau document est disponible pour ${cli.nom} : ${quoi}.

Consultez-le dans votre portail client :
${site}/portail.html
(onglet « Entreprise »)`}

Pour toute question, écrivez-nous dans la section « Messages » du portail.

Cordialement,

Boujrad CPA Inc.`;
  return { sujet, texte };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json().catch(() => ({}));

    // Rappels automatiques (pg_cron)
    const cron = req.headers.get("x-cron-secret");
    if (cron) {
      if (cron !== Deno.env.get("CRON_SECRET")) return json({ error: "secret invalide" }, 401);
      // Rappels de paiement (taxes à payer au gouvernement), tant que le client n'a pas confirmé :
      // 14 et 7 jours avant, puis CHAQUE JOUR les 5 derniers jours (5, 4, 3, 2, 1 et le jour même),
      // puis en retard : le lendemain, 3 jours et 7 jours après (et une tâche pour le cabinet le lendemain). Jamais deux le même jour.
      const JOURS = new Set([14, 7, 5, 4, 3, 2, 1, 0, -1, -3, -7]);
      const ymdT = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: "America/Toronto" });
      const auj = ymdT(new Date()), dec = (n: number) => ymdT(new Date(Date.now() + n * 864e5));
      const { data: L } = await admin.from("cc_publications").select("*, cc_clients(*)")
        .or("montant.gt.0,montant.is.null").is("paye_le", null).not("organisme", "is", null).neq("organisme", "Aucun paiement")
        .gte("echeance", dec(-7)).lte("echeance", dec(14));
      let n = 0;
      for (const p of (L || []).filter((x) => !x.signature_requise)) {
        const jours = Math.round((new Date(p.echeance + "T12:00:00Z").getTime() - new Date(auj + "T12:00:00Z").getTime()) / 864e5);
        if (!JOURS.has(jours)) continue;
        // Le client a dit qu'il ne pourra pas payer à temps : le cabinet s'en occupe, seul le rappel du jour même part
        if (p.difficulte_le && jours !== 0) continue;
        if (p.rappel_le && ymdT(new Date(p.rappel_le)) === auj) continue;
        // Publié il y a moins de 2 jours : l'avis de publication suffit
        if (jours > 5 && p.created_at && Date.now() - new Date(p.created_at).getTime() < 2 * 864e5) continue;
        const to = await destinataires(admin, p.cc_clients);
        if (to.length) {
          const m = message(p, p.cc_clients, true, jours);
          try { await courriel(to, m.sujet, m.texte); await admin.from("cc_publications").update({ rappel_le: new Date().toISOString() }).eq("id", p.id); n++; } catch (_) { /* on réessaiera demain */ }
        }
        if (jours === -1) {
          const titre = `Paiement non confirmé : ${p.titre}`;
          const { data: deja } = await admin.from("cc_taches").select("id").eq("client_id", p.client_id).eq("titre", titre).maybeSingle();
          if (!deja) await admin.from("cc_taches").insert({ client_id: p.client_id, titre, details: `Date limite passée le ${longue(p.echeance)} (${p.organisme}). Le client n'a pas confirmé son paiement : l'appeler.`, echeance: auj, priorite: "haute" });
        }
      }
      return json({ rappels: n });
    }

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    // Alerte : un client est tombé sur une erreur dans le portail (envoyée par public/erreurs.js, même avant la connexion).
    // Courriel au cabinet (COURRIEL_ALERTES, sinon l'expéditeur), limité : même erreur au plus 1 fois l'heure, 20 alertes l'heure en tout.
    if (body.action === "erreur_portail") {
      const orig = req.headers.get("origin") || "";
      let hote = ""; try { hote = orig ? new URL(orig).hostname : ""; } catch (_) { hote = "?"; }
      if (orig && !/boujradcpa\.com$|localhost|127\.0\.0\.1|netlify\.app$/.test(hote)) return json({ ok: false }, 403);
      const msg = String(body.message || "").slice(0, 500), page = String(body.page || "").slice(0, 300);
      const cle = msg + "|" + String(body.source || "").slice(0, 200) + "|" + String(body.ligne || "");
      const now = Date.now();
      for (const [k, t] of ALERTES) if (now - t > 3600e3) ALERTES.delete(k);
      if (!msg || ALERTES.has(cle) || ALERTES.size >= 20) return json({ ok: true, limite: true });
      ALERTES.set(cle, now);
      let qui = "non connecté";
      try { const { data: { user: u } } = await sb.auth.getUser(); if (u?.email) qui = u.email; } catch (_) { /* jeton absent ou expiré */ }
      const to = (Deno.env.get("COURRIEL_ALERTES") || (Deno.env.get("COURRIEL_EXPEDITEUR") || "admin@boujradcpa.com").replace(/.*<([^>]+)>.*/, "$1")).split(/[,;]\s*/).filter(Boolean);
      const texte = `Un utilisateur du portail client est tombé sur une erreur.

Utilisateur : ${qui}
Page : ${page}
Erreur : ${msg}
Fichier : ${String(body.source || "—").slice(0, 300)}${body.ligne ? ` (ligne ${body.ligne}${body.col ? `, colonne ${body.col}` : ""})` : ""}
Navigateur : ${String(body.navigateur || "—").slice(0, 300)}
Heure : ${new Date().toLocaleString("fr-CA", { timeZone: "America/Toronto" })}

Détail technique :
${String(body.pile || "—").slice(0, 3000)}

(Alerte automatique de la plateforme. La même erreur n'est signalée qu'une fois l'heure.)`;
      try { await envoyerCourriel({ to, subject: `⚠ Erreur dans le portail client : ${msg.slice(0, 80)}`, text: texte }); } catch (e) { return json({ ok: false, error: String(e) }, 500); }
      return json({ ok: true });
    }
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ error: "non connecté" }, 401);
    // Invitation d'un membre de l'équipe (administrateur seulement) : courriel avec le lien de création du compte
    if (body.action === "invitation") {
      if (!(await roleOk(req, "tl_est_admin"))) return json({ error: "réservé aux administrateurs (double authentification requise)" }, 403);
      const to = String(body.email || "").trim().toLowerCase();
      const { data: inv } = await admin.from("tl_invitations").select("email,role").eq("email", to).maybeSingle();
      if (!inv) return json({ error: "aucune invitation pour ce courriel" }, 404);
      const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
      const qui = String(user.user_metadata?.nom || user.user_metadata?.full_name || user.email || "Boujrad CPA");
      const role = inv.role === "admin" ? "administrateur" : "employé";
      await courriel([to], "Invitation : votre accès à la plateforme Boujrad CPA",
`Bonjour,

${qui} vous invite à rejoindre l'équipe de Boujrad CPA sur la plateforme du cabinet, avec le rôle ${role}.

Pour activer votre accès :
• Allez à ${site}
• Cliquez sur « Première connexion : créer mon mot de passe »
• Entrez cette adresse courriel : ${to}
• Suivez le lien que vous recevrez pour choisir votre mot de passe

Votre rôle s'applique automatiquement dès votre première connexion. Ensuite, la gestion du cabinet est à ${site}/centre.html.

Boujrad CPA Inc.`);
      return json({ ok: true });
    }
    // Accusé de réception au client : il a déposé des documents (impôts, TPS/TVQ, divers, questionnaire). Un seul courriel par dépôt, jamais deux en 2 heures.
    if (body.action === "accuse") {
      const to = String(user.email || "").toLowerCase(); if (!to) return json({ ok: true });
      const type = String(body.type || "documents"), ref = String(body.ref || "").slice(0, 80), cle = `${type}:${ref}`;
      let quoi = "vos documents", prenom = String(user.user_metadata?.nom || user.user_metadata?.full_name || "").split(/\s+/)[0] || "", en = false, qEn = "your documents";
      if (type === "impots") {
        const { data: s } = await admin.from("pc_soumissions").select("user_id,annee,statut,formulaire,fichiers").eq("id", ref).maybeSingle();
        if (!s || s.user_id !== user.id || s.statut === "brouillon") return json({ ok: true });
        prenom = s.formulaire?.prenom || prenom; quoi = `votre dossier pour la déclaration de revenus ${s.annee}${Array.isArray(s.fichiers) && s.fichiers.length ? ` et vos ${s.fichiers.length} document(s)` : ""}`;
        en = /angl|english|^en$/i.test(String(s.formulaire?.langue || "")); qEn = `your file for the ${s.annee} income tax return${Array.isArray(s.fichiers) && s.fichiers.length ? ` and your ${s.fichiers.length} document(s)` : ""}`;
      } else if (type === "depot") {
        const n = +body.n || 0; quoi = n ? `vos ${n} document(s)` : "vos documents"; qEn = n ? `your ${n} document(s)` : "your documents";
        if (body.client_id) { const { data: c } = await admin.from("cc_clients").select("nom,contact,langue").eq("id", body.client_id).maybeSingle(); if (c?.contact) prenom = String(c.contact).split(/\s+/)[0]; if (c?.nom) { quoi += ` pour ${c.nom}`; qEn += ` for ${c.nom}`; } en = c?.langue === "en"; }
      } else if (type === "questionnaire") { quoi = "votre questionnaire et vos documents"; qEn = "your questionnaire and your documents"; if (body.client_id) { const { data: c } = await admin.from("cc_clients").select("langue").eq("id", body.client_id).maybeSingle(); en = c?.langue === "en"; } }
      const { data: deja } = await admin.from("cc_accuses").select("envoye_le").eq("user_id", user.id).eq("cle", cle).gte("envoye_le", new Date(Date.now() - 2 * 3600e3).toISOString()).maybeSingle();
      if (deja) return json({ ok: true, deja: true });
      // Documents TPS/TVQ déposés pour une demande : avis au cabinet (NOTIF_CABINET), le seul suivi voulu
      if (type === "depot" && /^[0-9a-f-]{36}$/i.test(ref)) {
        const notif = Deno.env.get("NOTIF_CABINET");
        const { data: d } = await admin.from("cc_demandes").select("client_id,debut,fin,echeance,statut,fichiers,cc_clients(nom)").eq("id", ref).maybeSingle();
        if (notif && d && d.statut === "reçue" && (!body.client_id || d.client_id === body.client_id)) {
          const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com", n = Array.isArray(d.fichiers) ? d.fichiers.length : 0;
          const qui = (d as any).cc_clients?.nom || user.email;
          await courriel([notif], `Documents TPS/TVQ reçus : ${qui} — période au ${d.fin}`,
            `${qui} a déposé ses documents de TPS/TVQ dans le portail client.\n\nPériode : du ${d.debut} au ${d.fin}${d.echeance ? `\nDate limite de production : ${d.echeance}` : ""}\nDocuments : ${n}\nCompte du portail : ${user.email}\n\nÀ traiter : ${site}/centre.html#dem`).catch(() => {});
        }
      }
      const { data: pr } = await admin.from("cc_parametres").select("valeur").eq("cle", "courriels").maybeSingle();
      const m = en ? (pr?.valeur?.["accuse_reception@en"] || MODELES_EN.accuse_reception) : (pr?.valeur?.accuse_reception || ACCUSE_DEF);
      if (en) quoi = qEn;
      const v: Record<string, string> = { prenom, quoi, lien: `${Deno.env.get("SITE_URL") || "https://app.boujradcpa.com"}/portail.html` };
      const r = (t: string) => t.replace(/\{(\w+)\}/g, (x, k) => (v[k] != null && v[k] !== "" ? v[k] : x)).replace(/Bonjour ,/, "Bonjour,").replace(/Hello ,/, "Hello,");
      await courriel([to], r(m.objet || "Nous avons bien reçu vos documents"), r(m.texte || ""));
      await admin.from("cc_accuses").insert({ user_id: user.id, cle });
      return json({ ok: true });
    }
    // Le client a envoyé un questionnaire de service : avis au cabinet
    if (body.action === "service") {
      const { data: s } = await admin.from("cc_services").select("*, cc_clients(nom)").eq("id", body.service_id).maybeSingle();
      if (!s || s.user_id !== user.id) return json({ error: "non autorisé" }, 403);
      if (s.statut !== "reçue") return json({ ok: true });
      const notif = Deno.env.get("NOTIF_CABINET");
      if (notif) {
        const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
        const qui = s.cc_clients?.nom || s.contact || user.email;
        const n = Array.isArray(s.fichiers) ? s.fichiers.length : 0;
        await courriel([notif], `Questionnaire reçu : ${s.titre} — ${qui}`,
          `${qui} a rempli le questionnaire « ${s.titre} » dans le portail client.\n\nDocuments déposés : ${n}\nCompte du portail : ${user.email}\nReçu le : ${new Date(s.recu_le).toLocaleString("fr-CA", { timeZone: "America/Toronto" })}\n\nVoir les réponses : ${site}/centre.html#services`);
      }
      return json({ ok: true });
    }

    // Trousse de test : tous les courriels que ce module peut envoyer à un client, d'un coup, aux adresses de test (sans attendre les dates)
    if (body.action === "test") {
      if (!(await roleOk(req, "tl_est_admin"))) return json({ error: "réservé aux administrateurs (double authentification requise)" }, 403);
      const { to, cli } = await trousseTest(admin);
      if (!to.length) return json({ error: "aucune adresse de test (⚙ › Trousse de test)" }, 400);
      const T = "[TEST] ", ymdT = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" });
      // période volontairement fictive : les dates limites de l'essai sont calculées à partir d'aujourd'hui pour montrer chaque rappel (7 jours, 1 jour, le jour même, en retard)
      const base = { titre: "Déclaration de TPS/TVQ (exemple)", periode: "période d'exemple — dates fictives de l'essai", montant: 1234.56, organisme: "Revenu Québec", echeance: ymdT(7), instructions: "" };
      const L: { sujet: string; texte: string }[] = [
        message({ titre: "Procuration Revenu Québec (MR-69)", type: "Procuration Revenu Québec (MR-69)", signature_requise: true }, cli, false),
        message({ titre: "Contrat de services", signature_requise: true, contrat_id: "essai" }, cli, false),
        message({ titre: "États financiers 2025", montant: 0, organisme: "Aucun paiement" }, cli, false),
        message({ ...base, echeance: ymdT(14) }, cli, false),
        message(base, cli, true, 7), message(base, cli, true, 1), message(base, cli, true, 0), message(base, cli, true, -3),
      ];
      const { data: pr } = await admin.from("cc_parametres").select("valeur").eq("cle", "courriels").maybeSingle();
      const ma = pr?.valeur?.accuse_reception || ACCUSE_DEF, va: Record<string, string> = { prenom: String(cli.contact || "").split(/\s+/)[0], quoi: "vos 3 document(s) pour " + cli.nom, lien: `${Deno.env.get("SITE_URL") || "https://app.boujradcpa.com"}/portail.html` };
      const ra = (t: string) => t.replace(/\{(\w+)\}/g, (x, k) => (va[k] != null && va[k] !== "" ? va[k] : x)).replace(/Bonjour ,/, "Bonjour,");
      L.push({ sujet: ra(ma.objet || ACCUSE_DEF.objet), texte: ra(ma.texte || ACCUSE_DEF.texte) });
      L.push({ sujet: "Confirmation de votre accord de débits préautorisés — Boujrad CPA Inc.", texte: texteDPA(cli, { numero: "C-ESSAI" }, { categorie: "entreprise", titulaire: cli.nom, institution: "815", transit: "00000", compte: "0000000", montant: 100, jour: 15, debut: ymdT(20), renonce_preavis: false }) });
      for (const m of L) await courriel(to, T + m.sujet, m.texte);
      return json({ ok: true, envoyes: L.length, a: to });
    }

    // Aperçu du courriel du contrat, avant l'envoi (Gestion › Contrat de services › Envoyer)
    if (body.action === "apercu_contrat") {
      const { data: membre } = await admin.from("tl_membres").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!membre) return json({ error: "non autorisé" }, 403);
      const { data: cli } = await admin.from("cc_clients").select("*").eq("id", body.client_id).maybeSingle();
      const { data: k } = await admin.from("cc_contrats").select("id,numero,donnees").eq("id", body.contrat_id).maybeSingle();
      if (!cli || !k) return json({ error: "contrat introuvable" }, 404);
      const m = message({ contrat_id: k.id, titre: `Contrat de services ${k.numero} à signer`, contrat_donnees: k.donnees || {}, cc_clients: cli }, cli, false);
      return json({ ok: true, sujet: m.sujet, texte: m.texte, a: await destinataires(admin, cli) });
    }

    const { data: p } = await admin.from("cc_publications").select("*, cc_clients(*)").eq("id", body.publication_id).maybeSingle();
    if (!p) return json({ error: "document introuvable" }, 404);
    if (p.contrat_id) { const { data: k } = await admin.from("cc_contrats").select("donnees").eq("id", p.contrat_id).maybeSingle(); p.contrat_donnees = k?.donnees || {}; }

    if (body.action === "publication") {
      const { data: membre } = await admin.from("tl_membres").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!membre) return json({ error: "non autorisé" }, 403);
      const to = await destinataires(admin, p.cc_clients);
      if (!to.length) return json({ error: "aucun courriel pour ce client (ajoutez-en un dans sa fiche ou dans Accès au portail)" }, 400);
      const m = message(p, p.cc_clients, false);
      // Correction d'une publication déjà annoncée : l'avis le dit clairement et remplace le précédent
      const en = estEn(p.cc_clients);
      const sujet = body.maj ? `${en ? "Update" : "Mise à jour"} : ${m.sujet}`.replace("Update :", "Update:") : m.sujet;
      const texte = body.maj ? m.texte.replace(/^((?:Bonjour|Hello)[^\n]*\n\n)/, en ? "$1This notice replaces our previous message: we corrected some information (for example the deadline or the amount). Please rely on this one.\n\n" : "$1Cet avis remplace notre message précédent : nous avons corrigé une information (par exemple la date limite ou le montant). Fiez-vous à celui-ci.\n\n") : m.texte;
      await courriel(to, sujet, texte);
      await admin.from("cc_publications").update({ avise_le: new Date().toISOString() }).eq("id", p.id);
      return json({ ok: true, envoye_a: to });
    }

    if (body.action === "document_signe") {
      const { data: acc } = await admin.from("cc_acces").select("id").eq("client_id", p.client_id).eq("user_id", user.id).maybeSingle();
      if (!acc || !p.signe_le) return json({ error: "non autorisé" }, 403);
      const notif = Deno.env.get("NOTIF_CABINET");
      if (notif) {
        const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
        await courriel([notif], `Document signé : ${p.cc_clients.nom} — ${p.titre}`,
          `${p.cc_clients.nom} a signé électroniquement « ${p.titre} ».\n\nSignataire : ${p.signe_nom}${p.signe_titre ? ", " + p.signe_titre : ""}\nDate : ${new Date(p.signe_le).toLocaleString("fr-CA", { timeZone: "America/Toronto" })}\nCompte du portail : ${user.email}\n\nLe document signé (PDF) est dans la fiche du client, onglet « Portail et documents » : ${site}/centre.html`);
      }
      return json({ ok: true });
    }

    if (body.action === "signature") {
      const { data: acc } = await admin.from("cc_acces").select("id").eq("client_id", p.client_id).eq("user_id", user.id).maybeSingle();
      if (!acc || !p.contrat_id) return json({ error: "non autorisé" }, 403);
      const { data: k } = await admin.from("cc_contrats").select("*").eq("id", p.contrat_id).maybeSingle();
      const notif = Deno.env.get("NOTIF_CABINET");
      if (notif && k?.statut === "signé") {
        const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
        await courriel([notif], `Contrat signé : ${p.cc_clients.nom} (${k.numero || ""})`,
          `${p.cc_clients.nom} a signé électroniquement le contrat de services ${k.numero || ""}.\n\nSignataire : ${k.signe_nom}${k.signe_titre ? ", " + k.signe_titre : ""}\nDate : ${new Date(k.signe_le).toLocaleString("fr-CA", { timeZone: "America/Toronto" })}\nCompte du portail : ${user.email}\n\nDossier : ${site}/centre.html`);
      }
      // Confirmation écrite de l'accord de DPA au payeur (Règle H1)
      const { data: acc2 } = await admin.from("cc_dpa_accords").select("*").eq("contrat_id", p.contrat_id).eq("statut", "actif").maybeSingle();
      if (acc2) {
        const to = await destinataires(admin, p.cc_clients);
        if (to.length) await courriel(to, estEn(p.cc_clients) ? `Confirmation of your pre-authorized debit agreement — Boujrad CPA Inc.` : `Confirmation de votre accord de débits préautorisés — Boujrad CPA Inc.`, texteDPA(p.cc_clients, k, acc2));
      }
      return json({ ok: true });
    }

    if (body.action === "paiement") {
      const { data: acc } = await admin.from("cc_acces").select("id").eq("client_id", p.client_id).eq("user_id", user.id).maybeSingle();
      if (!acc) return json({ error: "non autorisé" }, 403);
      if (!p.paye_le) return json({ ok: true });
      const notif = Deno.env.get("NOTIF_CABINET");
      if (notif) {
        const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
        await courriel([notif], `Paiement confirmé : ${p.cc_clients.nom} — ${p.titre}`,
          `${p.cc_clients.nom} indique avoir fait le paiement suivant :\n\n${p.titre}${p.periode ? ` (${p.periode})` : ""}\nMontant : ${p.montant != null ? money(+p.montant) : "—"}\nDate limite : ${p.echeance ? longue(p.echeance) : "—"}\nConfirmé par : ${user.email}\n\nSuivi des paiements : ${site}/centre.html#paiements`);
      }
      return json({ ok: true });
    }
    return json({ error: "action inconnue" }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
