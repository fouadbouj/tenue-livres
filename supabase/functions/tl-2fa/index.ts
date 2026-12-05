// Fonction serveur « tl-2fa » : double authentification par courriel et coffre-fort des mots de passe clicSÉQUR.
// Toutes les actions exigent un membre du cabinet connecté (jeton Supabase).
// - { action: "envoyer" }              : envoie un code à 6 chiffres au courriel du membre (valide 10 minutes)
// - { action: "verifier", code }       : vérifie le code et marque la session de connexion comme vérifiée
// - { action: "secret_voir", client_id, mot_de_passe }      : révèle le mot de passe clicSÉQUR (mot de passe du membre redemandé)
// - { action: "secret_ecrire", client_id, valeur }          : enregistre ou efface le mot de passe clicSÉQUR
// Chaque consultation ou modification d'un mot de passe est notée au journal (cc_journal).
// Secrets : MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, COURRIEL_EXPEDITEUR (ou RESEND_API_KEY).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const sha = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const URL_ = Deno.env.get("SUPABASE_URL")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

let jetonMS: { v: string; exp: number } | null = null;
async function envoyerCourriel(to: string, subject: string, html: string, text: string) {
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
      if (!t.ok) throw new Error("connexion Microsoft refusée");
      jetonMS = { v: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
    }
    const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(adresse)}/sendMail`, {
      method: "POST", headers: { Authorization: `Bearer ${jetonMS.v}`, "Content-Type": "application/json" },
      // saveToSentItems: false : le code ne reste pas dans les Éléments envoyés de la boîte du cabinet
      body: JSON.stringify({ message: { subject, body: { contentType: "HTML", content: html }, toRecipients: [{ emailAddress: { address: to } }] }, saveToSentItems: false }),
    });
    if (!r.ok) throw new Error("envoi du courriel impossible (Microsoft " + r.status + ")");
    return;
  }
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Error("service de courriel non configuré");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: exp.includes("<") ? exp : `Boujrad CPA Inc. <${adresse}>`, to: [to], subject, text, html }),
  });
  if (!r.ok) throw new Error("envoi du courriel impossible");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: { user } } = await createClient(URL_, ANON, { global: { headers: { Authorization: auth } } }).auth.getUser();
    if (!user) return json({ error: "non connecté" }, 401);
    const { data: membre } = await admin.from("tl_membres").select("email,role").eq("user_id", user.id).maybeSingle();
    if (!membre) return json({ error: "non autorisé" }, 403);
    // Identifiant de la session de connexion (jeton déjà validé par getUser ci-dessus)
    let sid = "";
    try { sid = JSON.parse(atob(auth.replace(/^Bearer\s+/i, "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).session_id || ""; } catch { /* rien */ }
    if (!sid) return json({ error: "session introuvable : reconnectez-vous" }, 400);
    const corps = await req.json().catch(() => ({}));
    const courrielMembre = user.email || membre.email;

    if (corps.action === "envoyer") {
      const { data: ex } = await admin.from("tl_2fa_codes").select("envois,premier_envoi").eq("session_id", sid).maybeSingle();
      const fenetre = ex && Date.now() - new Date(ex.premier_envoi).getTime() < 30 * 60e3;
      if (fenetre && ex!.envois >= 5) return json({ error: "Trop de codes demandés. Réessayez dans 30 minutes." }, 429);
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
      await admin.from("tl_2fa_codes").upsert({
        session_id: sid, user_id: user.id, code_hash: await sha(code + "|" + sid), expire: new Date(Date.now() + 10 * 60e3).toISOString(),
        essais: 0, envois: fenetre ? ex!.envois + 1 : 1, premier_envoi: fenetre ? ex!.premier_envoi : new Date().toISOString(),
      });
      const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0b1626;max-width:520px">
        <p>Voici votre code de connexion à la Gestion du cabinet Boujrad CPA :</p>
        <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:18px 0">${code}</p>
        <p>Il est valide pendant 10 minutes. Ne le communiquez à personne : le cabinet ne vous le demandera jamais.</p>
        <p style="color:#5b6475;font-size:13px">Si vous n’êtes pas en train de vous connecter, quelqu’un connaît votre mot de passe : changez-le tout de suite et avisez l’administrateur.</p></div>`;
      await envoyerCourriel(courrielMembre, `${code} est votre code de connexion Boujrad CPA`, html, `Votre code de connexion : ${code} (valide 10 minutes).`);
      // Ménage : sessions de plus de 90 jours
      await admin.from("tl_2fa_sessions").delete().lt("verifie_le", new Date(Date.now() - 90 * 864e5).toISOString());
      return json({ ok: true, courriel: courrielMembre.replace(/^(.).*(@.*)$/, "$1•••$2") });
    }

    if (corps.action === "verifier") {
      const code = String(corps.code || "").replace(/\D/g, "");
      const { data: c } = await admin.from("tl_2fa_codes").select("*").eq("session_id", sid).maybeSingle();
      if (!c) return json({ error: "Aucun code en attente : demandez-en un nouveau." }, 400);
      if (new Date(c.expire).getTime() < Date.now()) return json({ error: "Ce code est expiré : demandez-en un nouveau." }, 400);
      if (c.essais >= 5) return json({ error: "Trop d’essais : demandez un nouveau code." }, 429);
      if (c.code_hash !== await sha(code + "|" + sid)) {
        await admin.from("tl_2fa_codes").update({ essais: c.essais + 1 }).eq("session_id", sid);
        return json({ error: `Code incorrect (${4 - c.essais} essai(s) restant(s)).` }, 400);
      }
      await admin.from("tl_2fa_sessions").upsert({ session_id: sid, user_id: user.id, verifie_le: new Date().toISOString() });
      await admin.from("tl_2fa_codes").delete().eq("session_id", sid);
      return json({ ok: true });
    }

    if (corps.action === "secret_voir" || corps.action === "secret_ecrire") {
      // Session vérifiée exigée si la double authentification est activée
      const { data: reg } = await admin.from("tl_securite").select("valeur").eq("cle", "deux_facteurs").maybeSingle();
      if (reg?.valeur?.actif) {
        const { data: ok } = await admin.from("tl_2fa_sessions").select("session_id").eq("session_id", sid).eq("user_id", user.id).maybeSingle();
        if (!ok) return json({ error: "Session non vérifiée : reconnectez-vous avec le code." }, 403);
      }
      const clientId = String(corps.client_id || "");
      const { data: cli } = await admin.from("cc_clients").select("id,nom").eq("id", clientId).maybeSingle();
      if (!cli) return json({ error: "client introuvable" }, 404);
      if (corps.action === "secret_voir") {
        // Mot de passe du membre redemandé : vérifié auprès de Supabase, puis la session de vérification est fermée aussitôt
        const t = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
          method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" },
          body: JSON.stringify({ email: courrielMembre, password: String(corps.mot_de_passe || "") }),
        });
        const tj = await t.json().catch(() => ({}));
        if (!t.ok || !tj.access_token) return json({ error: "Mot de passe incorrect." }, 403);
        await fetch(`${URL_}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${tj.access_token}` } }).catch(() => {});
        const { data: val, error } = await admin.rpc("cc_secret_lire", { p_client: clientId });
        if (error) throw error;
        await admin.from("cc_journal").insert({ user_id: user.id, qui: membre.email, table_nom: "cc_secrets", action: "voir", client_id: clientId, texte: `a consulté le mot de passe clicSÉQUR de ${cli.nom}` });
        return json({ ok: true, valeur: val || "" });
      }
      const valeur = String(corps.valeur ?? "").slice(0, 200);
      const { error } = await admin.rpc("cc_secret_ecrire", { p_client: clientId, p_valeur: valeur, p_par: membre.email });
      if (error) throw error;
      await admin.from("cc_journal").insert({ user_id: user.id, qui: membre.email, table_nom: "cc_secrets", action: valeur ? "update" : "delete", client_id: clientId, texte: `a ${valeur ? "enregistré" : "effacé"} le mot de passe clicSÉQUR de ${cli.nom}` });
      return json({ ok: true });
    }
    return json({ error: "action inconnue" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
