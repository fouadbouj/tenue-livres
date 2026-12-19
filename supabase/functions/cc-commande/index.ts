import { MODELES_EN } from "../_shared/courriels_en.ts";
// Fonction serveur « cc-commande » : commandes de services en ligne (portail client) et débit de la carte à la livraison.
// Client connecté (portail) :
// - { action: "carte", id } : session Stripe Checkout en mode « setup » : la carte est enregistrée, rien n'est débité.
// - { action: "carte_ok", id } : au retour de Stripe, note la carte (marque et 4 derniers chiffres seulement).
// - { action: "envoyer", id, accepte } : envoie la commande (devis accepté, avec la date, l'heure et le navigateur) ou la demande d'évaluation.
// Membre du cabinet (Gestion) :
// - { action: "proposer", id, prix, frais, frais_desc, message } : prix d'un service sur évaluation, envoyé au client.
// - { action: "debiter", id, facture_id } : débite la carte du montant de la facture, jamais plus que le devis accepté.
// Le cabinet ne détient jamais d'avance d'honoraires : la carte est débitée seulement à la livraison.
// Secrets : STRIPE_SECRET_KEY (clé restreinte : Checkout Sessions, Customers, SetupIntents, PaymentMethods et PaymentIntents en écriture),
// SITE_URL, NOTIF_CABINET et les secrets d'envoi de courriel (MS_* ou RESEND_API_KEY).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const money = (v: number) => new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(v);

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

const admin = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const site = () => (Deno.env.get("SITE_URL") || "https://app.boujradcpa.com").replace(/\/$/, "");
const r2 = (v: number) => Math.round((+v + Number.EPSILON) * 100) / 100;
const TPS = 0.05, TVQ = 0.09975;

// Montants du devis : honoraires taxables + frais gouvernementaux non taxables (même calcul que facture.js)
function montants(c: any) {
  const st = r2(+c.prix || 0), fr = r2(+c.frais || 0), tps = r2(st * TPS), tvq = r2(st * TVQ);
  const lignes = [{ description: c.service, montant: st }, ...(fr ? [{ description: c.frais_desc || "Frais gouvernementaux", montant: fr, nt: true }] : [])];
  return { lignes, sous_total: st, tps, tvq, total: r2(st + tps + tvq + fr) };
}

async function stripe(chemin: string, corps?: URLSearchParams, methode = "POST") {
  const cle = (Deno.env.get("STRIPE_SECRET_KEY") || "").trim();
  if (!/^(sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(cle)) throw new Error("Le paiement par carte n'est pas disponible pour le moment.");
  const r = await fetch("https://api.stripe.com/v1/" + chemin, {
    method: methode, headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/x-www-form-urlencoded" }, body: corps,
  });
  const out = await r.json();
  if (!r.ok) { const e: any = new Error(out?.error?.message || "Stripe : erreur " + r.status); e.stripe = out?.error; throw e; }
  return out;
}

// Modèles de courriel (modifiables dans Gestion › ⚙ › Modèles de courriel)
const DEF: Record<string, { objet: string; texte: string }> = {
  commande_recue: { objet: "Nous avons bien reçu votre commande {numero}", texte: "Bonjour {prenom},\n\nNous avons bien reçu votre commande {numero} : {service}.\n\n{suite}\n\nVous pouvez suivre votre commande dans votre portail client : {lien}\n\nMerci de votre confiance," },
  commande_prix: { objet: "Votre prix : {service}", texte: "Bonjour {prenom},\n\nNous avons examiné votre demande {numero} ({service}).\n\nPrix proposé : {montant}, taxes incluses.\n\n{message}\n\nPour accepter ce prix et lancer le travail, ouvrez votre portail client : {lien}\nVotre carte sera enregistrée, mais elle ne sera débitée qu’à la livraison du travail. Aucun travail ne commence avant votre accord.\n\nMerci et bonne journée," },
  commande_livree: { objet: "Votre commande {numero} est terminée", texte: "Bonjour {prenom},\n\nLe travail de votre commande {numero} ({service}) est terminé.\n\nNous avons débité {montant} sur votre carte {carte}. Votre facture {facture} est dans votre portail client{livres} : {lien}\n\nMerci de votre confiance," },
};
async function modele(cle: string, v: Record<string, string>, en = false) {
  const { data } = await admin().from("cc_parametres").select("valeur").eq("cle", "courriels").maybeSingle();
  const m = en ? ((data?.valeur as any)?.[cle + "@en"] || MODELES_EN[cle] || DEF[cle]) : ((data?.valeur as any)?.[cle] || DEF[cle]);
  const r = (t: string) => String(t || "").replace(/\{(\w+)\}/g, (x, k) => (v[k] != null ? v[k] : x)).replace(/Bonjour ,/, "Bonjour,").replace(/Hello ,/, "Hello,").replace(/\n{3,}/g, "\n\n");
  return { sujet: r(m.objet || DEF[cle].objet), texte: r(m.texte || DEF[cle].texte) };
}
const moneyEn = (v: number) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(v);
// Langue de correspondance : celle de la fiche du client (cc_clients.langue)
// deno-lint-ignore no-explicit-any
async function estEn(c: any) { if (c.contact?.langue === "en") return true; if (!c.client_id) return false; const { data } = await admin().from("cc_clients").select("langue").eq("id", c.client_id).maybeSingle(); return data?.langue === "en"; }
const prenomDe = (c: any) => String(c.contact?.nom || "").trim().split(/\s+/)[0] || "";
async function auClient(c: any, cle: string, v: Record<string, string>) {
  const to = String(c.contact?.courriel || "").trim(); if (!to) return;
  const en = await estEn(c);
  if (en && v._en) Object.assign(v, JSON.parse(v._en));
  delete v._en;
  const m = await modele(cle, { prenom: prenomDe(c), numero: c.numero, service: c.service, lien: `${site()}/portail.html?commande=${c.id}`, ...v }, en);
  await envoyerCourriel({ to: [to], subject: m.sujet, text: m.texte, replyTo: Deno.env.get("NOTIF_CABINET") || null });
}
async function auCabinet(sujet: string, texte: string) {
  const notif = Deno.env.get("NOTIF_CABINET"); if (!notif) return;
  await envoyerCourriel({ to: [notif], subject: sujet, text: texte }).catch(() => {});
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ error: "Connectez-vous à votre portail." }, 401);
    const body = await req.json().catch(() => ({}));
    const A = admin();
    const { data: c } = await A.from("cc_commandes").select("*").eq("id", String(body.id || "")).maybeSingle();
    if (!c) return json({ error: "Commande introuvable." }, 404);

    // ---------- actions du client ----------
    if (["carte", "carte_ok", "envoyer"].includes(body.action)) {
      if (c.user_id !== user.id) return json({ error: "Commande introuvable." }, 404);
      const ouverte = c.statut === "brouillon" || c.statut === "prix proposé";

      if (body.action === "carte") {
        if (!ouverte || !(+c.prix > 0)) return json({ error: "Cette commande n'attend pas de carte." }, 400);
        let cust = c.stripe_client;
        if (!cust) {
          const { data: av } = await A.from("cc_commandes").select("stripe_client").eq("user_id", user.id).not("stripe_client", "is", null).limit(1).maybeSingle();
          cust = av?.stripe_client;
        }
        if (!cust) cust = (await stripe("customers", new URLSearchParams({ email: user.email || "", name: String(c.contact?.nom || ""), "metadata[user_id]": user.id }))).id;
        const s = await stripe("checkout/sessions", new URLSearchParams({
          mode: "setup", locale: "fr-CA", currency: "cad", customer: cust, "payment_method_types[0]": "card",
          "metadata[commande_id]": c.id, "setup_intent_data[metadata][commande_id]": c.id,
          "setup_intent_data[description]": `Commande ${c.numero} — ${c.service}`.slice(0, 200),
          success_url: `${site()}/portail.html?commande=${c.id}&carte=ok`, cancel_url: `${site()}/portail.html?commande=${c.id}`,
        }));
        await A.from("cc_commandes").update({ stripe_client: cust, stripe_session: s.id, updated_at: new Date().toISOString() }).eq("id", c.id);
        return json({ url: s.url });
      }

      if (body.action === "carte_ok") {
        if (!c.stripe_session) return json({ ok: false });
        const s = await stripe(`checkout/sessions/${c.stripe_session}?expand[]=setup_intent.payment_method`, undefined, "GET");
        const si = s.setup_intent, pm = si?.payment_method;
        if (s.status !== "complete" || si?.status !== "succeeded" || !pm?.id) return json({ ok: false });
        const marque = String(pm.card?.brand || "carte").replace(/^\w/, (x: string) => x.toUpperCase());
        const carte = `${marque} •••• ${pm.card?.last4 || ""}`.trim();
        await A.from("cc_commandes").update({ stripe_pm: pm.id, stripe_client: s.customer || c.stripe_client, carte, updated_at: new Date().toISOString() }).eq("id", c.id);
        return json({ ok: true, carte });
      }

      // envoyer
      if (!ouverte) return json({ error: "Cette commande a déjà été envoyée." }, 400);
      const quand = new Date().toISOString(), qui = c.contact?.pour || c.contact?.nom || user.email;
      if (c.statut === "brouillon" && c.mode === "évaluation") {
        if (!String(c.details || "").trim()) return json({ error: "Décrivez votre demande avant de l'envoyer." }, 400);
        await A.from("cc_commandes").update({ statut: "à évaluer", recu_le: quand, vu: false, updated_at: quand }).eq("id", c.id);
        await auClient({ ...c }, "commande_recue", { montant: "", carte: "", suite: "Nous examinons votre demande et vous enverrons un prix dans votre portail, habituellement en un ou deux jours ouvrables. Aucun travail ne commence et rien ne vous est facturé avant que vous acceptiez ce prix.", _en: JSON.stringify({ suite: "We are reviewing your request and will send you a price in your portal, usually within one or two business days. No work begins and nothing is charged until you accept that price." }) }).catch(() => {});
        await auCabinet(`Demande de prix : ${c.service} — ${qui}`, `${qui} (${user.email}) demande un prix pour « ${c.service} » (commande ${c.numero}).\n\nSa demande :\n${c.details}\n\nDocuments déposés : ${(c.fichiers || []).length}\n\nProposer un prix : ${site()}/centre.html#commandes`);
        return json({ ok: true, statut: "à évaluer" });
      }
      if (!(+c.prix > 0)) return json({ error: "Prix manquant." }, 400);
      if (!body.accepte) return json({ error: "Acceptez le devis pour envoyer la commande." }, 400);
      if (!c.stripe_pm) return json({ error: "Enregistrez votre carte pour envoyer la commande." }, 400);
      const M = montants(c);
      const texte = `${c.service} : honoraires de ${money(M.sous_total)}${M.lignes[1] ? ` et ${M.lignes[1].description.toLowerCase()} de ${money(M.lignes[1].montant)}` : ""}, plus TPS (${money(M.tps)}) et TVQ (${money(M.tvq)}), pour un total de ${money(M.total)}. `
        + `La carte enregistrée sera débitée à la livraison du travail, d'un montant qui ne dépassera pas ce total. Si le dossier demande plus de travail que prévu, le cabinet vous écrira avant de le faire : rien de plus ne sera facturé sans votre accord. `
        + `Vous pouvez annuler sans frais tant que le travail n'est pas commencé.`;
      const devis = { ...M, texte, accepte_le: quand, courriel: user.email, ip: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim(), navigateur: (req.headers.get("user-agent") || "").slice(0, 300) };
      await A.from("cc_commandes").update({ statut: "reçue", devis, recu_le: quand, vu: false, updated_at: quand }).eq("id", c.id);
      if (c.client_id) await A.from("cc_taches").insert({ client_id: c.client_id, titre: `Commande en ligne ${c.numero} : ${c.service}`.slice(0, 200), details: `Commandée dans le portail le ${new Date(quand).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" })}. Montant accepté : ${money(M.total)}. Voir Gestion › Commandes.`, echeance: new Date(Date.now() + 5 * 864e5).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" }), priorite: "normale" });
      await auClient(c, "commande_recue", { montant: money(M.total), carte: c.carte || "", suite: `Montant convenu : ${money(M.total)}, taxes incluses. Votre carte ${c.carte || ""} est enregistrée, mais elle ne sera débitée qu’à la livraison du travail. Si un document ou un renseignement manque, nous vous écrirons.`, _en: JSON.stringify({ montant: moneyEn(M.total), suite: `Agreed amount: ${moneyEn(M.total)}, taxes included. Your card ${c.carte || ""} is on file, but it will only be charged when the work is delivered. If a document or some information is missing, we will write to you.` }) }).catch(() => {});
      await auCabinet(`Nouvelle commande ${c.numero} : ${c.service} — ${qui}`, `${qui} (${user.email}) a commandé « ${c.service} » dans le portail.\n\nMontant accepté : ${money(M.total)} (carte ${c.carte || ""} enregistrée, débitée à la livraison)\nDocuments déposés : ${(c.fichiers || []).length}\n${c.details ? `\nSa demande :\n${c.details}\n` : ""}\nVoir la commande : ${site()}/centre.html#commandes`);
      return json({ ok: true, statut: "reçue" });
    }

    // ---------- actions du cabinet ----------
    const { data: membre } = await sb.rpc("tl_est_membre");
    if (!membre) return json({ error: "Réservé au cabinet." }, 403);

    if (body.action === "proposer") {
      if (!["à évaluer", "prix proposé"].includes(c.statut)) return json({ error: "Cette commande n'attend pas de prix." }, 400);
      const prix = r2(+body.prix || 0), frais = r2(+body.frais || 0);
      if (!(prix > 0)) return json({ error: "Inscrivez un prix." }, 400);
      const maj = { prix, frais: frais || null, frais_desc: frais ? String(body.frais_desc || "Frais gouvernementaux").slice(0, 160) : null, proposition: String(body.message || "").slice(0, 4000), statut: "prix proposé", updated_at: new Date().toISOString() };
      await A.from("cc_commandes").update(maj).eq("id", c.id);
      const M = montants({ ...c, ...maj });
      await auClient({ ...c, ...maj }, "commande_prix", { montant: money(M.total), message: maj.proposition, _en: JSON.stringify({ montant: moneyEn(M.total) }) });
      return json({ ok: true });
    }

    if (body.action === "debiter") {
      if (!["reçue", "en cours", "paiement refusé"].includes(c.statut)) return json({ error: "Cette commande ne peut pas être débitée." }, 400);
      if (!c.stripe_pm || !c.stripe_client) return json({ error: "Aucune carte enregistrée pour cette commande." }, 400);
      const { data: f } = await A.from("cc_factures").select("*").eq("id", String(body.facture_id || "")).maybeSingle();
      if (!f || f.client_id !== c.client_id) return json({ error: "Facture introuvable pour ce client." }, 400);
      if (!["à payer", "rejetée"].includes(f.statut)) return json({ error: "Cette facture n'est pas à payer." }, 400);
      const plafond = +(c.devis?.total || 0);
      if (+f.total > plafond + 0.005) return json({ error: `La facture (${money(+f.total)}) dépasse le montant accepté par le client (${money(plafond)}). Débitez au plus ${money(plafond)}, ou envoyez la facture au client pour qu'il la paie lui-même.` }, 400);
      try {
        const pi = await stripe("payment_intents", new URLSearchParams({
          amount: String(Math.round(+f.total * 100)), currency: "cad", customer: c.stripe_client, payment_method: c.stripe_pm,
          off_session: "true", confirm: "true", description: `Facture ${f.numero} — commande ${c.numero}`,
          "metadata[facture_id]": f.id, "metadata[commande_id]": c.id,
        }));
        if (pi.status !== "succeeded") throw Object.assign(new Error("Paiement non confirmé (" + pi.status + ")."), { stripe: { code: pi.status } });
        const auj = new Date().toLocaleDateString("fr-CA", { timeZone: "America/Toronto" }), quand = new Date().toISOString();
        await A.from("cc_factures").update({ statut: "payée", paye_le: auj, paye_par: "carte" }).eq("id", f.id);
        await A.from("cc_commandes").update({ statut: "terminée", stripe_pi: pi.id, facture_id: f.id, termine_le: quand, updated_at: quand }).eq("id", c.id);
        await auClient(c, "commande_livree", { montant: money(+f.total), carte: c.carte || "", facture: f.numero, livres: +body.livres > 0 ? ", avec les documents livrés" : "", _en: JSON.stringify({ montant: moneyEn(+f.total), livres: +body.livres > 0 ? ", along with the delivered documents" : "" }) }).catch(() => {});
        return json({ ok: true });
      } catch (e: any) {
        await A.from("cc_commandes").update({ statut: "paiement refusé", facture_id: f.id, updated_at: new Date().toISOString() }).eq("id", c.id);
        const auth = e?.stripe?.code === "authentication_required" || e?.stripe?.decline_code === "authentication_required";
        return json({ ok: false, refuse: auth ? "La banque du client demande une confirmation : envoyez-lui la facture, il la paiera par carte en ligne." : (e?.message || String(e)) });
      }
    }
    return json({ error: "action inconnue" }, 400);
  } catch (e: any) {
    return json({ error: e?.message || String(e) }, 500);
  }
});
