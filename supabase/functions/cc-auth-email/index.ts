// Courriels de connexion du portail (confirmation d'inscription, mot de passe oublié, lien de connexion, invitation, changement d'adresse)
// envoyés par la boîte Microsoft 365 du cabinet au lieu du service par défaut de Supabase (qui n'envoie qu'aux membres du projet, 2 par heure).
// Branchement : Supabase › Authentication › Hooks › « Send Email » → HTTPS → cette fonction (cc-auth-email);
// copier le secret généré (v1,whsec_…) dans le secret de fonction SEND_EMAIL_HOOK_SECRET.
// Secrets utilisés : MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, COURRIEL_EXPEDITEUR (comme tl-email), SEND_EMAIL_HOOK_SECRET.
import { Webhook } from "npm:standardwebhooks@1.0.0";

function corpsHtml(text: string) {
  const site = Deno.env.get("SITE_URL") || "https://app.boujradcpa.com";
  const e = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  const lignes = text.replace(/\r/g, "").trim().split("\n");
  if ((lignes[lignes.length - 1] || "").trim() === "Boujrad CPA Inc.") { lignes.pop(); while (lignes.length && !lignes[lignes.length - 1].trim()) lignes.pop(); }
  const lien = (t: string) => e(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1f3d6e">$1</a>');
  // bouton pour un lien seul sur sa ligne
  const bouton = (u: string) => {
    const lib = /type=recovery/.test(u) ? "Choisir un nouveau mot de passe" : /type=magiclink/.test(u) ? "Me connecter" : /type=invite/.test(u) ? "Accepter l’invitation" : /type=email_change/.test(u) ? "Confirmer cette adresse" : /auth\/v1\/verify/.test(u) ? "Confirmer mon courriel" : /invite=/.test(u) ? "Créer mon accès au portail" : /service=/.test(u) ? "Ouvrir le questionnaire" : /guides?\//.test(u) ? "Voir le guide" : /payer|facture/.test(u) ? "Voir et payer" : "Ouvrir le lien";
    return `<a href="${e(u)}" style="display:inline-block;background:#0b1626;color:#ffffff;padding:9px 18px;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px;margin:6px 0 2px">${lib}</a>`;
  };
  // ligne d'une étape : lien seul → bouton; « Code … : XXX » → code bien visible; « Pas de … ? » → note discrète
  const ligneEtape = (l: string) => {
    const t = l.trim();
    if (/^https?:\/\/\S+$/.test(t)) return `<div>${bouton(t)}</div>`;
    const code = t.match(/^((?:Code|Numéro|Identifiant|ID|NE)\b[^:]*:)\s*(\S+)$/);
    if (code) return `<div style="margin:4px 0">${e(code[1])} <strong style="font-family:Consolas,Menlo,monospace;font-size:16px;letter-spacing:1px;background:#ffffff;border:1px solid #d5deeb;border-radius:6px;padding:2px 8px">${e(code[2])}</strong></div>`;
    if (/^(Pas de|Vous ne|Si vous ne)/.test(t)) return `<div style="margin:10px 0 4px;font-weight:700">${lien(t)}</div>`;
    const kv = t.match(/^([A-ZÉÈÀ][^:]{1,40}) : (.{1,40})$/);
    if (kv) return `<div style="margin:2px 0">${e(kv[1])} : <strong>${e(kv[2])}</strong></div>`;
    return `<div style="margin:2px 0">${lien(t)}</div>`;
  };
  const paras = lignes.join("\n").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const L = p.split("\n");
    const et = L[0].match(/^(\d+)\.\s+(.*)$/);
    if (et) {
      return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 12px;background:#f4f6f9;border-radius:10px;border-left:4px solid #c99d45"><tr>
        <td width="44" valign="top" style="padding:14px 0 14px 14px"><div style="width:28px;height:28px;border-radius:14px;background:#0b1626;color:#ffffff;text-align:center;line-height:28px;font-weight:700;font-size:14px">${et[1]}</div></td>
        <td valign="top" style="padding:14px 16px 14px 8px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#0b1626"><div style="font-weight:700;margin:3px 0 4px">${lien(et[2])}</div>${L.slice(1).map(ligneEtape).join("")}</td></tr></table>`;
    }
    const puces = L.filter((l) => /^[•\-] /.test(l.trim()));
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
type PJ = { filename: string; contentType: string; content: string };
async function envoyerCourriel(o: { to: string[]; subject: string; text: string; replyTo?: string | null; attachments?: PJ[] }) {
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
          ...(o.attachments?.length ? { attachments: o.attachments.map((a) => ({ "@odata.type": "#microsoft.graph.fileAttachment", name: a.filename, contentType: a.contentType, contentBytes: a.content })) } : {}),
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
    body: JSON.stringify({ from: exp.includes("<") ? exp : `Boujrad CPA Inc. <${adresse}>`, to: o.to, subject: o.subject.slice(0, 250), text: o.text, html, ...(o.replyTo ? { reply_to: o.replyTo } : {}), ...(o.attachments?.length ? { attachments: o.attachments.map((a) => ({ filename: a.filename, content: a.content })) } : {}) }),
  });
  if (!r.ok) throw new Error("Resend : " + (await r.text()).slice(0, 200));
}


const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const erreur = (m: string, s = 500) => json({ error: { http_code: s, message: m } }, s);

function texteEn(type: string, lien: string, nom: string) {
  const hello = nom ? `Hello ${nom},` : "Hello,";
  const fin = "If you did not make this request, simply ignore this email.\n\nThank you!";
  switch (type) {
    case "signup": return { sujet: "Confirm your email: Boujrad CPA client portal", corps: `${hello}\n\nThank you for creating your access to the Boujrad CPA client portal. To activate it, confirm your email address:\n\n${lien}\n\nThen return to the portal and sign in with your email and password.\n\n${fin}` };
    case "recovery": return { sujet: "New password: Boujrad CPA client portal", corps: `${hello}\n\nYou asked to change your client portal password. Click the link to choose a new one:\n\n${lien}\n\nThe link is valid for a limited time.\n\n${fin}` };
    case "magiclink": return { sujet: "Your sign-in link: Boujrad CPA client portal", corps: `${hello}\n\nHere is your link to sign in to the client portal:\n\n${lien}\n\nThe link is valid for a limited time and can be used only once.\n\n${fin}` };
    case "invite": return { sujet: "Invitation to the Boujrad CPA client portal", corps: `${hello}\n\nBoujrad CPA invites you to its client portal, to upload your documents and follow your files securely:\n\n${lien}\n\nThank you!` };
    case "email_change": return { sujet: "Confirm your new address: Boujrad CPA client portal", corps: `${hello}\n\nTo confirm the email address change for your client portal access, click the link:\n\n${lien}\n\n${fin}` };
    case "reauthentication": return { sujet: "Verification code: Boujrad CPA client portal", corps: `${hello}\n\nHere is your verification code:\n\n${lien}\n\n${fin}` };
    default: return { sujet: "Boujrad CPA client portal", corps: `${hello}\n\n${lien}\n\n${fin}` };
  }
}
// Langue : celle choisie à l'inscription (métadonnées) ou celle de la fiche du client qui a cette adresse
// deno-lint-ignore no-explicit-any
async function langueDe(u: any): Promise<string> {
  const m = String(u.user_metadata?.langue || "").toLowerCase(); if (m === "en" || m === "fr") return m;
  const url = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, ""), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const em = String(u.email || "").toLowerCase(); if (!url || !key || !em) return "fr";
  try {
    const h = { apikey: key, Authorization: `Bearer ${key}` };
    const q = async (path: string) => { const r = await fetch(`${url}/rest/v1/${path}`, { headers: h }); return r.ok ? await r.json() : []; };
    let c = await q(`cc_clients?select=langue&courriel=ilike.${encodeURIComponent(em)}&limit=1`);
    if (!c.length) { const a = await q(`cc_acces?select=cc_clients(langue)&courriel=ilike.${encodeURIComponent(em)}&limit=1`); c = a.map((x: any) => x.cc_clients || {}); }
    return c[0]?.langue === "en" ? "en" : "fr";
  } catch (_) { return "fr"; }
}
function texte(type: string, lien: string, nom: string, lg = "fr") {
  if (lg === "en") return texteEn(type, lien, nom);
  const bonjour = nom ? `Bonjour ${nom},` : "Bonjour,";
  const fin = "Si vous n’êtes pas à l’origine de cette demande, ignorez simplement ce courriel.\n\nMerci!";
  switch (type) {
    case "signup": return { sujet: "Confirmez votre courriel : portail client Boujrad CPA", corps: `${bonjour}\n\nMerci d’avoir créé votre accès au portail client de Boujrad CPA. Pour l’activer, confirmez votre adresse courriel :\n\n${lien}\n\nEnsuite, revenez au portail et connectez-vous avec votre courriel et votre mot de passe.\n\n${fin}` };
    case "recovery": return { sujet: "Nouveau mot de passe : portail client Boujrad CPA", corps: `${bonjour}\n\nVous avez demandé à changer votre mot de passe du portail client. Cliquez sur le lien pour en choisir un nouveau :\n\n${lien}\n\nLe lien est valide pour une durée limitée.\n\n${fin}` };
    case "magiclink": return { sujet: "Votre lien de connexion : portail client Boujrad CPA", corps: `${bonjour}\n\nVoici votre lien pour vous connecter au portail client :\n\n${lien}\n\nLe lien est valide pour une durée limitée et ne sert qu’une fois.\n\n${fin}` };
    case "invite": return { sujet: "Invitation au portail client Boujrad CPA", corps: `${bonjour}\n\nBoujrad CPA vous invite à son portail client, pour déposer vos documents et suivre vos dossiers en toute sécurité :\n\n${lien}\n\nMerci!` };
    case "email_change": return { sujet: "Confirmez votre nouvelle adresse : portail client Boujrad CPA", corps: `${bonjour}\n\nPour confirmer le changement d’adresse courriel de votre accès au portail client, cliquez sur le lien :\n\n${lien}\n\n${fin}` };
    case "reauthentication": return { sujet: "Code de vérification : portail client Boujrad CPA", corps: `${bonjour}\n\nVoici votre code de vérification :\n\n${lien}\n\n${fin}` };
    default: return { sujet: "Portail client Boujrad CPA", corps: `${bonjour}\n\n${lien}\n\n${fin}` };
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return erreur("méthode", 405);
  const brut = await req.text();
  const sec = (Deno.env.get("SEND_EMAIL_HOOK_SECRET") || "").replace(/^v1,whsec_/, "");
  if (!sec) return erreur("SEND_EMAIL_HOOK_SECRET manquant", 500);
  let p: any;
  try { p = new Webhook(sec).verify(brut, Object.fromEntries(req.headers)); } catch (_) { return erreur("signature invalide", 401); }
  try {
    const u = p.user || {}, d = p.email_data || {};
    const base = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
    const lien = (th: string) => `${base}/auth/v1/verify?token=${encodeURIComponent(th)}&type=${encodeURIComponent(d.email_action_type)}&redirect_to=${encodeURIComponent(d.redirect_to || d.site_url || "")}`;
    const nom = (u.user_metadata?.nom || u.user_metadata?.name || "").toString().trim().split(/\s+/)[0] || "";
    const t = d.email_action_type;
    const lg = await langueDe(u);
    if (t === "reauthentication") { const m = texte(t, lg === "en" ? `Code: ${d.token}` : `Code : ${d.token}`, nom, lg); await envoyerCourriel({ to: [u.email], subject: m.sujet, text: m.corps }); return json({}); }
    if (t === "email_change") {
      // deux confirmations possibles : l'ancienne adresse (token_hash) et la nouvelle (token_hash_new)
      if (d.token_hash_new && u.new_email) { const m = texte(t, lien(d.token_hash_new), nom, lg); await envoyerCourriel({ to: [u.new_email], subject: m.sujet, text: m.corps }); }
      if (d.token_hash) { const m = texte(t, lien(d.token_hash), nom, lg); await envoyerCourriel({ to: [u.email], subject: m.sujet, text: m.corps }); }
      return json({});
    }
    const m = texte(t, lien(d.token_hash), nom, lg);
    await envoyerCourriel({ to: [u.email], subject: m.sujet, text: m.corps });
    return json({});
  } catch (e) { return erreur(String((e as Error)?.message || e).slice(0, 300), 500); }
});
