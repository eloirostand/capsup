// CapSup — emails aux abonnés (réservé à Eloi). Page : https://capsup.org/.netlify/functions/abonnes
// Phrase secrète : BILAN_TOKEN, comme la page de relance. Écrire un email « Nouveautés » ou télécharger une liste.
// Seules les personnes ayant coché la case ET confirmé leur adresse sont concernées.
import { timingSafeEqual } from "node:crypto";
import { sha, couts } from "../lib/comptes.mjs";
import { magasin, abonnes, emailsActifs, gabarit, paragraphes } from "../lib/emails.mjs";

const NOMS = { dates: "Dates clés Parcoursup", nouveautes: "Nouveautés CapSup" };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const phrase = '<label>Phrase secrète (BILAN_TOKEN)<input name="token" type="password" required autocomplete="current-password"></label>';
const ecrire = (s = "", t = "") => `<h2>Écrire aux abonnés « Nouveautés »</h2><form method="post">${phrase}<label>Objet<input name="sujet" maxlength="90" required value="${esc(s)}"></label>
<label>Texte (sans « Salut », ajouté tout seul)<textarea name="texte" rows="8" maxlength="4000" required>${esc(t)}</textarea></label><button name="a" value="apercu">Voir l'aperçu</button></form>`;
const page = (corps, status = 200) => new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Emails CapSup</title>
<style>body{font-family:system-ui,sans-serif;background:#f8f5ee;max-width:600px;margin:40px auto;padding:0 16px;color:#1e232a}label{display:block;margin:14px 0 4px;font-weight:600}input,select,textarea{display:block;margin-top:4px;width:100%;padding:10px;border:1px solid #c9d4f6;border-radius:8px;font:16px system-ui;box-sizing:border-box}
button{margin-top:18px;background:#3b52d9;color:#fff;border:0;border-radius:10px;padding:12px 20px;font-size:16px;cursor:pointer}.m{background:#fff;border:1px solid #c9d4f6;border-radius:10px;padding:12px;margin-bottom:16px}iframe{width:100%;height:560px;border:1px solid #c9d4f6;border-radius:10px;background:#fff}h2{margin-top:36px}</style></head><body><h1>Emails CapSup</h1>${corps}</body></html>`,
  { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
const accueil = msg => (msg ? `<div class="m">${msg}</div>` : "") + ecrire() + `<h2>Voir qui est abonné</h2><form method="post">${phrase}<label>Liste<select name="liste">${Object.entries(NOMS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label><button name="a" value="csv">Télécharger la liste (CSV)</button></form><h2>Coût des bilans</h2><form method="post">${phrase}<button name="a" value="couts">Voir le coût</button></form>`;

export default async (req) => {
  if (req.method !== "POST") return page(accueil());
  const f = new URLSearchParams(await req.text()), T = process.env.BILAN_TOKEN, a = f.get("a");
  if (!T || !timingSafeEqual(Buffer.from(sha(f.get("token") || "")), Buffer.from(sha(T)))) {
    await new Promise(r => setTimeout(r, 1500));
    return page(accueil("Phrase secrète incorrecte."), 403);
  }
  const st = magasin();
  if (a === "apercu" || a === "envoyer") {
    const sujet = (f.get("sujet") || "").replace(/\s+/g, " ").trim().slice(0, 90), texte = (f.get("texte") || "").replace(/\r/g, "").trim().slice(0, 4000);
    if (!sujet || !texte) return page(accueil("Il manque l'objet ou le texte."));
    const { l } = await abonnes(st, "nouveautes");
    if (a === "envoyer") {
      if (!l.length) return page(accueil("Aucun abonné confirmé pour l'instant : rien n'a été programmé."));
      // Même texte envoyé deux fois (double clic) : une seule campagne
      const r = await st.setJSON("n/nv-" + sha(sujet + "\n" + texte).slice(0, 16), { sujet, texte, cree: new Date().toISOString() }, { onlyIfNew: true });
      return page(accueil(r.modified ? `Email programmé pour ${l.length} abonné${l.length > 1 ? "s" : ""}. Les envois partent entre 9 h et 21 h, par petits groupes.` : "Cet email a déjà été programmé : rien n'est envoyé deux fois."));
    }
    const html = gabarit({ sur: "Nouveautés CapSup", titre: sujet, corps: paragraphes("Salut Léa,") + paragraphes(texte), pied: "Lien de désabonnement ajouté ici." });
    return page(`<div class="m">${l.length} abonné${l.length > 1 ? "s" : ""} recevr${l.length > 1 ? "ont" : "a"} cet email.${await emailsActifs(st) ? "" : " <strong>Attention :</strong> le script Google n'est pas actif, l'email attendra qu'il le soit."}</div>
<iframe title="Aperçu" sandbox srcdoc="${esc(html)}"></iframe><form method="post"><input type="hidden" name="sujet" value="${esc(sujet)}"><input type="hidden" name="texte" value="${esc(texte)}">${phrase}<button name="a" value="envoyer">Envoyer à ${l.length} abonné${l.length > 1 ? "s" : ""}</button></form><h2>Modifier</h2>${ecrire(sujet, texte)}`);
  }
  if (a === "couts") {
    const l = await couts(st), $ = n => n.toFixed(3).replace(".", ",") + " $", corr = l.filter(x => x.correction !== "aucune").length;
    return page(l.length ? `<div class="m"><strong>${$(l.reduce((t, x) => t + x.usd, 0) / l.length)} par bilan en moyenne</strong><br>${l.length} dernier${l.length > 1 ? "s" : ""} bilan${l.length > 1 ? "s" : ""}, dont ${corr} corrigé${corr > 1 ? "s" : ""}. Avant l'optimisation : environ 0,165 $.</div>
<table style="width:100%;border-collapse:collapse;font-size:14px;text-align:left"><tr><th>Date</th><th>Coût</th><th>Relu en cache</th><th>Recherches</th><th>Correction</th></tr>${l.map(x => `<tr style="border-top:1px solid #e7e0d2"><td style="padding:8px 0">${new Date(x.le).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}</td><td>${$(x.usd)}</td><td>${x.entree ? Math.round(100 * x.lus / x.entree) : 0} %</td><td>${x.recherches}</td><td>${esc(x.correction)}</td></tr>`).join("")}</table>` : '<div class="m">Aucun bilan généré depuis la mise en place du suivi (30 décembre 2026).</div>');
  }
  const k = Object.hasOwn(NOMS, f.get("liste") || "") ? f.get("liste") : "dates", { l } = await abonnes(st, k);
  // Apostrophe devant =, +, -, @ : un tableur ne doit pas exécuter un prénom comme une formule
  const cel = v => '"' + String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"';
  return new Response("\ufeffemail;prenom;consentement_le\r\n" + l.map(c => [c.email, c.prenom, c.prefs[k].le].map(cel).join(";")).join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store", "content-disposition": `attachment; filename="capsup-abonnes-${k}.csv"` } });
};
