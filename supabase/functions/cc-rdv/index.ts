import { MODELES_EN } from "../_shared/courriels_en.ts";
// Fonction serveur « cc-rdv » : prise de rendez-vous en ligne (page publique rdv.html).
// - { action: "dispos" } : motifs, modes et plages libres des prochains jours (heure de Montréal).
// - { action: "reserver", debut: "AAAA-MM-JJTHH:MM", nom, courriel, telephone, motif, mode, message } : réserve, confirme au client et avise le cabinet.
// - { action: "info", jeton } / { action: "annuler", jeton } : voir ou annuler son rendez-vous (lien du courriel de confirmation).
// Disponibilités : Gestion › Rendez-vous (cc_parametres « rdv »). Avec des « conseillers » (adresses Microsoft 365), une plage est offerte si au moins une personne est libre
// dans son agenda Outlook; le rendez-vous lui est attribué et ajouté à son agenda (lien Teams en visio). Permission d'application Graph requise : Calendars.ReadWrite.
// Secrets : SUPABASE_SERVICE_ROLE_KEY (fourni), SITE_URL, NOTIF_CABINET, envoi de courriel (MS_* ou RESEND_API_KEY).
// Déployée avec --no-verify-jwt : la page est publique.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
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
const TZ = "America/Toronto";
const MODES_EN: Record<string, string> = { bureau: "At our office", telephone: "By phone", visio: "By video conference (Teams)" };
const MODES: Record<string, string> = { bureau: "À notre bureau", telephone: "Par téléphone", visio: "En vidéoconférence (Teams)" };
const DEF = {
  actif: "oui", duree: 30, delai_h: 24, horizon_j: 30,
  jours: { "1": ["09:00", "16:00"], "2": ["09:00", "16:00"], "3": ["09:00", "16:00"], "4": ["09:00", "16:00"], "5": ["09:00", "12:00"] } as Record<string, string[]>,
  pause: ["12:00", "13:00"], motifs: ["Déclaration de revenus (particulier)", "Démarrage ou incorporation d'une entreprise", "Comptabilité ou taxes d'une entreprise", "Autre question"],
  modes: ["bureau", "telephone", "visio"], bloques: [] as string[],
};
// Heure de Montréal → instant UTC (gère l'heure avancée)
function versUTC(jour: string, hhmm: string): Date {
  const [y, m, d] = jour.split("-").map(Number), [h, mi] = hhmm.split(":").map(Number), g = Date.UTC(y, m - 1, d, h, mi);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(g)).map((x) => [x.type, x.value]));
  const vu = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(g - (vu - g));
}
const jourLocal = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const longue = (d: Date) => new Intl.DateTimeFormat("fr-CA", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d).replace(" h ", " h ").replace(/(\s)1 (?=[a-zéû])/, "$11er ");
const min = (h: string) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
const hh = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

async function config(A: any) {
  const { data } = await A.from("cc_parametres").select("cle,valeur").in("cle", ["rdv", "cabinet", "courriels"]);
  const g = (k: string) => (data || []).find((x: any) => x.cle === k)?.valeur || {};
  return { R: { ...DEF, ...g("rdv") }, cab: g("cabinet"), M: g("courriels") };
}
// ---- Agendas Outlook des personnes qui reçoivent les rendez-vous (Microsoft Graph, permission d'application Calendars.ReadWrite) ----
async function jeton(): Promise<string | null> {
  const tenant = Deno.env.get("MS_TENANT_ID"), id = Deno.env.get("MS_CLIENT_ID"), secret = Deno.env.get("MS_CLIENT_SECRET");
  if (!tenant || !id || !secret) return null;
  if (!jetonMS || jetonMS.exp < Date.now() + 60000) {
    const t = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: id, client_secret: secret, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }) });
    const j = await t.json(); if (!t.ok) throw new Error("Microsoft (connexion) : " + String(j.error_description || j.error || t.status).slice(0, 200));
    jetonMS = { v: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  }
  return jetonMS.v;
}
async function graph(chemin: string, init: RequestInit = {}) {
  const t = await jeton(); if (!t) throw new Error("Microsoft 365 non configuré");
  const r = await fetch(`https://graph.microsoft.com/v1.0${chemin}`, { ...init, headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (r.status === 204) return null; const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`Microsoft (${r.status}) : ${j?.error?.message || ""}`.slice(0, 300)); return j;
}
const conseillers = (R: any): string[] => (R.conseillers || []).map((x: string) => String(x).trim().toLowerCase()).filter((x: string) => /@/.test(x));
// Occupations de chaque conseiller : agenda Outlook (occupé, provisoire, absent) + rendez-vous déjà pris ici
async function occupations(A: any, R: any, de: Date, a: Date): Promise<Record<string, number[][]> | null> {
  const C = conseillers(R); if (!C.length) return null;
  const out: Record<string, number[][]> = Object.fromEntries(C.map((c) => [c, []]));
  try {
    const iso = (d: Date) => d.toISOString().slice(0, 19);
    const r = await graph(`/users/${encodeURIComponent(C[0])}/calendar/getSchedule`, { method: "POST", body: JSON.stringify({ schedules: C, startTime: { dateTime: iso(de), timeZone: "UTC" }, endTime: { dateTime: iso(a), timeZone: "UTC" }, availabilityViewInterval: 30 }) });
    for (const sc of r?.value || []) {
      const k = String(sc.scheduleId || "").toLowerCase(); if (!out[k]) continue;
      if (sc.error) { out[k].push([0, 8.64e15]); continue; } // agenda illisible : on ne propose pas cette personne
      for (const it of sc.scheduleItems || []) if (it.status !== "free") out[k].push([Date.parse(it.start.dateTime + "Z"), Date.parse(it.end.dateTime + "Z")]);
    }
  } catch (e) { console.error("agendas Outlook", e); return null; } // sans accès aux agendas : un seul agenda, comme avant
  const { data: pris } = await A.from("cc_rendezvous").select("debut,fin,conseiller").eq("statut", "confirmé").gte("fin", de.toISOString()).lte("debut", a.toISOString());
  for (const x of pris || []) { const k = String(x.conseiller || "").toLowerCase(); if (out[k]) out[k].push([Date.parse(x.debut), Date.parse(x.fin)]); }
  return out;
}
const libres = (occ: Record<string, number[][]>, t: number, dur: number) => Object.keys(occ).filter((k) => !occ[k].some(([a, b]) => t < b && t + dur * 60e3 > a));

async function plages(A: any, R: any) {
  const auj = new Date(), dur = +R.duree || 30, debutMin = auj.getTime() + (+R.delai_h || 0) * 3600e3;
  const fin = new Date(auj.getTime() + ((+R.horizon_j || 30) + 1) * 864e5);
  const parPers = await occupations(A, R, auj, fin);
  const { data: pris } = parPers ? { data: [] } : await A.from("cc_rendezvous").select("debut,fin").eq("statut", "confirmé").gte("debut", auj.toISOString()).lte("debut", fin.toISOString());
  const occ = (pris || []).map((x: any) => [new Date(x.debut).getTime(), new Date(x.fin).getTime()]);
  const out: { jour: string; heures: string[] }[] = [];
  for (let i = 0; i <= (+R.horizon_j || 30); i++) {
    const j = jourLocal(new Date(auj.getTime() + i * 864e5));
    // Journée fermée (réglages ou calendrier), heures propres à cette journée, créneaux fermés à la main
    const sp = R.special?.[j];
    if ((R.bloques || []).includes(j) || sp === "ferme" || out.some((x) => x.jour === j)) continue;
    const wd = String(new Date(j + "T12:00:00Z").getUTCDay()), h = sp?.h || R.jours?.[wd]; if (!h || !h[0] || !h[1]) continue;
    const fermes = new Set<string>(R.fermes?.[j] || []);
    const L: string[] = [];
    for (let m = min(h[0]); m + dur <= min(h[1]); m += dur) {
      if (R.pause?.[0] && R.pause?.[1] && m < min(R.pause[1]) && m + dur > min(R.pause[0])) continue;
      if (fermes.has(hh(m))) continue;
      const t = versUTC(j, hh(m)).getTime(); if (t < debutMin) continue;
      if (parPers ? !libres(parPers, t, dur).length : occ.some(([a, b]: number[]) => t < b && t + dur * 60e3 > a)) continue;
      L.push(hh(m));
    }
    if (L.length) out.push({ jour: j, heures: L });
  }
  return { plages: out, parPers };
}
const remplir = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null && v[k] !== "" ? v[k] : m));
const MODELE = { objet: "Confirmation de votre rendez-vous — {date}", texte: "Bonjour {prenom},\n\nVotre rendez-vous avec Boujrad CPA Inc. est confirmé :\n\n{liste}\n\nPour annuler ou changer l’heure : {lien}\n\nÀ bientôt!" };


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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const A = admin(), b = await req.json().catch(() => ({})), { R, cab, M } = await config(A);
    if (R.actif === "non" && b.action !== "info" && b.action !== "annuler" && b.action !== "test" && b.action !== "agenda") return json({ error: "La prise de rendez-vous en ligne n'est pas offerte pour le moment. Écrivez-nous ou appelez-nous." }, 400);
    // Trousse de test : confirmation de rendez-vous (aux adresses de test, réservé aux administrateurs)
    if (b.action === "test") {
      const { data: { user } } = await createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } }).auth.getUser();
      if (!user || !(await roleOk(req, "tl_est_admin"))) return json({ error: "réservé aux administrateurs (double authentification requise)" }, 403);
      const { to, cli } = await trousseTest(A);
      if (!to.length) return json({ error: "aucune adresse de test (⚙ › Trousse de test)" }, 400);
      const debut = new Date(Date.now() + 3 * 864e5), quand = longue(debut);
      const lieu = `${cab.adresse || "220-672, boulevard des Laurentides"}, ${cab.ville || "Laval (Québec) H7G 2V9"}`;
      const liste = `• Quand : ${quand} (${+R.duree || 30} minutes)\n• Comment : ${MODES.bureau}\n• Où : ${lieu}\n• Sujet : ${(R.motifs || DEF.motifs)[0]}`;
      const m = M.rdv_confirmation || MODELE, v = { prenom: String(cli.contact || "").split(/\s+/)[0], client: cli.nom, date: quand, liste, lien: `${site()}/rdv.html?r=essai` };
      await envoyerCourriel({ to, subject: "[TEST] " + remplir(m.objet || MODELE.objet, v), text: remplir(m.texte || MODELE.texte, v), replyTo: Deno.env.get("COURRIEL_REPONSE") });
      return json({ ok: true, envoyes: 1, a: to });
    }
    // Agenda Outlook des conseillers, affiché dans la Gestion (membres du cabinet seulement) : les rendez-vous pris ailleurs qu'ici
    if (b.action === "agenda") {
      const { data: { user } } = await createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } }).auth.getUser();
      if (!user) return json({ error: "connexion requise" }, 401);
      if (!(await roleOk(req, "tl_est_membre"))) return json({ error: "réservé au cabinet (double authentification requise)" }, 403);
      const { data: mb } = await A.from("tl_membres").select("role").eq("user_id", user.id).maybeSingle();
      const de = new Date(String(b.de || "")), a = new Date(String(b.a || ""));
      if (isNaN(+de) || isNaN(+a) || a <= de || +a - +de > 62 * 864e5) return json({ error: "période invalide" }, 400);
      const C = conseillers(R); if (!C.length) return json({ evenements: [], conseillers: 0 });
      const { data: nous } = await A.from("cc_rendezvous").select("evenement_id").not("evenement_id", "is", null);
      const ici = new Set((nous || []).map((x: any) => x.evenement_id));
      const ev: any[] = [], erreurs: string[] = [];
      for (const c of C) {
        try {
          let url: string | null = `/users/${encodeURIComponent(c)}/calendarView?startDateTime=${de.toISOString()}&endDateTime=${a.toISOString()}&$select=id,subject,start,end,sensitivity,showAs,isAllDay,isCancelled,location,webLink&$orderby=start/dateTime&$top=250`;
          for (let n = 0; url && n < 4; n++) {
            const r: any = await graph(url, { headers: { Prefer: 'outlook.timezone="UTC"' } });
            for (const e of r?.value || []) {
              if (e.isCancelled || ici.has(e.id) || e.showAs === "free") continue;
              const prive = e.sensitivity === "private" || e.sensitivity === "confidential";
              ev.push({ qui: c, debut: e.start.dateTime + "Z", fin: e.end.dateTime + "Z", journee: !!e.isAllDay, titre: prive ? "Occupé (privé)" : (e.subject || "(sans objet)"), lieu: prive ? "" : (e.location?.displayName || ""), statut: e.showAs, lien: prive ? "" : e.webLink });
            }
            url = r?.["@odata.nextLink"] ? String(r["@odata.nextLink"]).replace("https://graph.microsoft.com/v1.0", "") : null;
          }
        } catch (e) { erreurs.push(`${c} : ${(e as Error).message}`); }
      }
      return json({ evenements: ev, conseillers: C.length, erreurs });
    }
    if (b.action === "dispos") return json({ duree: +R.duree || 30, motifs: R.motifs || DEF.motifs, modes: (R.modes || DEF.modes).map((k: string) => ({ k, l: MODES[k] || k })), plages: (await plages(A, R)).plages });

    if (b.action === "reserver") {
      if (b.site_web) return json({ ok: true }); // pot de miel anti-robots
      const nom = String(b.nom || "").trim().slice(0, 120), courriel = String(b.courriel || "").trim().toLowerCase().slice(0, 160), tel = String(b.telephone || "").trim().slice(0, 40);
      if (!nom || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(courriel)) return json({ error: "Inscrivez votre nom et une adresse courriel valide." }, 400);
      const [j, h] = String(b.debut || "").split("T"); if (!/^\d{4}-\d\d-\d\d$/.test(j || "") || !/^\d\d:\d\d$/.test(h || "")) return json({ error: "Choisissez une date et une heure." }, 400);
      const P = await plages(A, R); if (!P.plages.some((x) => x.jour === j && x.heures.includes(h))) return json({ error: "Cette plage vient d'être prise. Choisissez-en une autre." }, 409);
      const { count } = await A.from("cc_rendezvous").select("id", { count: "exact", head: true }).eq("courriel", courriel).eq("statut", "confirmé").gte("debut", new Date().toISOString());
      if ((count || 0) >= 3) return json({ error: "Vous avez déjà trois rendez-vous à venir. Écrivez-nous pour en ajouter un autre." }, 400);
      const debut = versUTC(j, h), fin = new Date(debut.getTime() + (+R.duree || 30) * 60e3), mode = (R.modes || DEF.modes).includes(b.mode) ? b.mode : (R.modes || DEF.modes)[0];
      // Le rendez-vous va à une personne libre à cette heure : celle qui en a le moins dans les 30 prochains jours
      let conseiller: string | null = null;
      if (P.parPers) { const L = libres(P.parPers, debut.getTime(), +R.duree || 30); if (!L.length) return json({ error: "Cette plage vient d'être prise. Choisissez-en une autre." }, 409);
        const { data: c30 } = await A.from("cc_rendezvous").select("conseiller").eq("statut", "confirmé").gte("debut", new Date().toISOString());
        const n = (k: string) => (c30 || []).filter((x: any) => String(x.conseiller || "").toLowerCase() === k).length; conseiller = L.sort((x, y) => n(x) - n(y))[0]; }
      const { data: cli } = await A.from("cc_clients").select("id,langue").ilike("courriel", courriel).limit(1);
      const en = cli?.[0]?.langue === "en" || b.langue === "en";
      const ligne: Record<string, unknown> = { debut: debut.toISOString(), fin: fin.toISOString(), nom, courriel, telephone: tel || null, motif: String(b.motif || "").slice(0, 160) || null, mode, message: String(b.message || "").slice(0, 2000) || null, client_id: cli?.[0]?.id || null, statut: "confirmé", conseiller };
      let { data: r, error } = await A.from("cc_rendezvous").insert(ligne).select().single();
      // Base pas tout à fait à jour (gestion_suivi.sql pas exécuté) : on réessaie sans la colonne manquante plutôt que de refuser le client
      if (error && /conseiller|schema cache|column/i.test(error.message)) { const { conseiller: _c, ...sans } = ligne; ({ data: r, error } = await A.from("cc_rendezvous").insert(sans).select().single()); }
      if (error && !/unique|duplicate/i.test(error.message)) {
        const notifE = Deno.env.get("NOTIF_CABINET");
        if (notifE) await envoyerCourriel({ to: [notifE], subject: `⚠️ Rendez-vous en ligne refusé : ${nom}`, text: `${nom} (${courriel}${tel ? ", " + tel : ""}) a voulu prendre rendez-vous le ${j} à ${h}, mais l'enregistrement a échoué.\n\nErreur technique : ${error.message}\n\nRappelez cette personne. Si l'erreur parle d'une colonne ou d'une table, exécutez supabase/gestion_suivi.sql dans Supabase › SQL Editor.` }).catch(() => {});
      }
      if (error) return /unique|duplicate/i.test(error.message) ? json({ error: "Cette plage vient d'être prise. Choisissez-en une autre." }, 409)
        : json({ error: "La réservation n'a pas pu être enregistrée. Écrivez-nous ou réessayez plus tard.", detail: error.message }, 500);
      let teams = "";
      if (conseiller) {
        try {
          const ev = await graph(`/users/${encodeURIComponent(conseiller)}/events`, { method: "POST", body: JSON.stringify({
            subject: `Rendez-vous : ${nom}${r.motif ? " — " + r.motif : ""}`, showAs: "busy",
            body: { contentType: "text", content: `${nom}\n${courriel}${tel ? "\n" + tel : ""}\n\nComment : ${MODES[mode] || mode}${r.motif ? "\nSujet : " + r.motif : ""}${r.message ? "\n\nMessage :\n" + r.message : ""}\n\nRéservé en ligne (Gestion du cabinet › Rendez-vous).` },
            start: { dateTime: debut.toISOString().slice(0, 19), timeZone: "UTC" }, end: { dateTime: fin.toISOString().slice(0, 19), timeZone: "UTC" },
            location: { displayName: MODES[mode] || mode }, ...(mode === "visio" ? { isOnlineMeeting: true, onlineMeetingProvider: "teamsForBusiness" } : {}) }) });
          teams = ev?.onlineMeeting?.joinUrl || "";
          await A.from("cc_rendezvous").update({ evenement_id: ev?.id || null, lien_visio: teams || null }).eq("id", r.id);
        } catch (e) { console.error("agenda Outlook", e); }
      }
      const lieu = mode === "bureau" ? `${cab.adresse || "220-672, boulevard des Laurentides"}, ${cab.ville || "Laval (Québec) H7G 2V9"}` : mode === "telephone" ? `Nous vous appellerons au ${tel || "numéro que vous nous indiquerez"}` : (teams ? `Lien de la vidéoconférence Teams : ${teams}` : "Le lien de la vidéoconférence vous sera envoyé avant le rendez-vous");
      const quand = longue(debut), liste = `• Quand : ${quand} (${+R.duree || 30} minutes)\n• Comment : ${MODES[mode] || mode}\n• ${mode === "bureau" ? "Où" : "Détail"} : ${lieu}${r.motif ? `\n• Sujet : ${r.motif}` : ""}`;
      let m = M.rdv_confirmation || MODELE, v = { prenom: nom.split(/\s+/)[0], client: nom, date: quand, liste, lien: `${site()}/rdv.html?r=${r.jeton}` };
      if (en) {
        const quandEn = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }).format(debut);
        const lieuEn = mode === "bureau" ? lieu : mode === "telephone" ? `We will call you at ${tel || "the number you give us"}` : (teams ? `Teams video conference link: ${teams}` : "The video conference link will be sent to you before the appointment");
        m = M["rdv_confirmation@en"] || MODELES_EN.rdv_confirmation || m;
        v = { ...v, date: quandEn, liste: `• When: ${quandEn} (${+R.duree || 30} minutes)\n• How: ${MODES_EN[mode] || mode}\n• ${mode === "bureau" ? "Where" : "Details"}: ${lieuEn}${r.motif ? `\n• Topic: ${r.motif}` : ""}` };
      }
      await envoyerCourriel({ to: [courriel], subject: remplir(m.objet || MODELE.objet, v), text: remplir(m.texte || MODELE.texte, v), replyTo: Deno.env.get("COURRIEL_REPONSE") }).catch(() => {});
      const notif = Deno.env.get("NOTIF_CABINET");
      if (notif) await envoyerCourriel({ to: [notif], subject: `Nouveau rendez-vous : ${nom} — ${quand}`, text: `${nom} (${courriel}${tel ? ", " + tel : ""}) a pris rendez-vous${conseiller ? ` avec ${conseiller} (ajouté à son agenda Outlook)` : ""}.\n\n${liste}${r.message ? `\n\nMessage :\n${r.message}` : ""}\n\nVoir dans Gestion du cabinet › Rendez-vous.` }).catch(() => {});
      return json({ ok: true, quand, mode: MODES[mode] || mode, lieu, jeton: r.jeton });
    }

    if (b.action === "info" || b.action === "annuler") {
      const jeton = String(b.jeton || ""); if (!/^[0-9a-f]{16,64}$/.test(jeton)) return json({ error: "Lien invalide." }, 400);
      const { data: r } = await A.from("cc_rendezvous").select("*").eq("jeton", jeton).maybeSingle(); if (!r) return json({ error: "Rendez-vous introuvable." }, 404);
      const info = { quand: longue(new Date(r.debut)), mode: MODES[r.mode] || r.mode, motif: r.motif, statut: r.statut, passe: new Date(r.debut) < new Date() };
      if (b.action === "info") return json(info);
      if (r.statut !== "confirmé" || info.passe) return json({ error: "Ce rendez-vous ne peut plus être annulé en ligne." }, 400);
      const parCab = b.par === "cabinet" && String(b.qui || "").length > 0;
      await A.from("cc_rendezvous").update({ statut: "annulé", annule_le: new Date().toISOString(), annule_par: parCab ? String(b.qui).slice(0, 80) : "client" }).eq("id", r.id);
      if (r.conseiller && r.evenement_id) await graph(`/users/${encodeURIComponent(r.conseiller)}/events/${encodeURIComponent(r.evenement_id)}`, { method: "DELETE" }).catch((e) => console.error("agenda Outlook", e));
      if (parCab) return json({ ok: true, ...info, statut: "annulé" });
      const notif = Deno.env.get("NOTIF_CABINET");
      if (notif) await envoyerCourriel({ to: [notif], subject: `Rendez-vous annulé : ${r.nom} — ${info.quand}`, text: `${r.nom} (${r.courriel}) a annulé son rendez-vous du ${info.quand}.` }).catch(() => {});
      return json({ ok: true, ...info, statut: "annulé" });
    }
    return json({ error: "action inconnue" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
