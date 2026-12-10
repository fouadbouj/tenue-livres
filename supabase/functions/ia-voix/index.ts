// Fonction serveur « ia-voix » : voix naturelle de l'assistant IA (synthèse vocale neuronale Azure, voix du Québec).
// Entrée (membre du cabinet connecté) : { texte, voix } → audio MP3 (application/octet-stream).
// Secrets : AZURE_SPEECH_KEY et AZURE_SPEECH_REGION (ex. canadacentral). Sans eux : 503, et l'assistant garde la voix du navigateur.
// Gratuit jusqu'à 0,5 million de caractères par mois (niveau F0 d'Azure Speech).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const VOIX = ["fr-CA-SylvieNeural", "fr-CA-AntoineNeural", "fr-CA-JeanNeural", "fr-CA-ThierryNeural"];
const xml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const cle = (Deno.env.get("AZURE_SPEECH_KEY") || "").trim(), region = (Deno.env.get("AZURE_SPEECH_REGION") || "").trim();
    if (!cle || !region) return json({ error: "Voix naturelle non configurée." }, 503);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ error: "Connectez-vous." }, 401);
    const { data: membre } = await sb.rpc("tl_est_membre");
    if (!membre) return json({ error: "Réservé au cabinet." }, 403);
    const b = await req.json().catch(() => ({}));
    const texte = String(b.texte || "").replace(/\s+/g, " ").trim().slice(0, 900);
    if (!texte) return json({ error: "Texte vide." }, 400);
    const voix = VOIX.includes(b.voix) ? b.voix : VOIX[0];
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="fr-CA"><voice name="${voix}"><prosody rate="+6%">${xml(texte)}</prosody></voice></speak>`;
    const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": cle, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "boujrad-intranet" },
      body: ssml,
    });
    if (!r.ok) return json({ error: `Azure : ${r.status} ${(await r.text()).slice(0, 200)}` }, 502);
    return new Response(await r.arrayBuffer(), { headers: { ...CORS, "Content-Type": "application/octet-stream" } });
  } catch (e: any) {
    return json({ error: e?.message || String(e) }, 500);
  }
});
