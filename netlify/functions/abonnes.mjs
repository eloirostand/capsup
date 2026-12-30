// CapSup — liste des comptes ayant accepté de recevoir des emails (réservé à Eloi).
// Page : https://capsup.org/.netlify/functions/abonnes — phrase secrète : BILAN_TOKEN, comme la page de relance.
// Seules les personnes ayant coché la case apparaissent : ce sont les seules à qui ces emails peuvent être envoyés.
import { timingSafeEqual } from "node:crypto";
import { magasin, sha } from "../lib/comptes.mjs";

const NOMS = { dates: "Dates clés Parcoursup", nouveautes: "Nouveautés CapSup" };
const page = (msg = "", status = 200) => new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Abonnés CapSup</title>
<style>body{font-family:system-ui,sans-serif;background:#f8f5ee;max-width:520px;margin:40px auto;padding:0 16px;color:#1e232a}
label{display:block;margin:14px 0 4px;font-weight:600}input,select{width:100%;padding:10px;border:1px solid #c9d4f6;border-radius:8px;font-size:16px;box-sizing:border-box}
button{margin-top:18px;background:#2B55E8;color:#fff;border:0;border-radius:10px;padding:12px 20px;font-size:16px;cursor:pointer}
.m{background:#fff;border:1px solid #c9d4f6;border-radius:10px;padding:12px;margin-bottom:16px}</style></head><body>
<h1>Abonnés aux emails</h1>${msg ? `<div class="m">${msg}</div>` : ""}
<form method="post"><label for="t">Phrase secrète (BILAN_TOKEN)</label><input id="t" name="token" type="password" required autocomplete="current-password">
<label for="l">Liste</label><select id="l" name="liste">${Object.entries(NOMS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
<button type="submit">Télécharger la liste (CSV)</button></form>
<p style="font-size:13px;color:#5b6476">Retélécharge la liste juste avant chaque envoi : une personne désabonnée n'y figure plus. Envoie toujours en copie cachée (Cci), avec un moyen de se désabonner dans l'email.</p>
</body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

export default async (req) => {
  if (req.method !== "POST") return page();
  const f = new URLSearchParams(await req.text()), T = process.env.BILAN_TOKEN;
  if (!T || !timingSafeEqual(Buffer.from(sha(f.get("token") || "")), Buffer.from(sha(T)))) {
    await new Promise(r => setTimeout(r, 1500));
    return page("Phrase secrète incorrecte.", 403);
  }
  const k = Object.hasOwn(NOMS, f.get("liste") || "") ? f.get("liste") : "dates", st = magasin();
  const { blobs } = await st.list({ prefix: "c/" }), lignes = [];
  for (let i = 0; i < blobs.length; i += 25)
    for (const c of await Promise.all(blobs.slice(i, i + 25).map(b => st.get(b.key, { type: "json" }))))
      if (c && c.prefs && c.prefs[k] && c.prefs[k].on) lignes.push([c.email, c.prenom, c.prefs[k].le]);
  // Apostrophe devant =, +, -, @ : un tableur ne doit pas exécuter un prénom comme une formule
  const cel = v => '"' + String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"';
  return new Response("\ufeffemail;prenom;consentement_le\r\n" + lignes.map(l => l.map(cel).join(";")).join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store", "content-disposition": `attachment; filename="capsup-abonnes-${k}.csv"` } });
};
