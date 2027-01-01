// CapSup — emails aux abonnés (réservé à Eloi). Page : https://capsup.org/.netlify/functions/abonnes
// Phrase secrète : BILAN_TOKEN, comme la page de relance. Écrire un email « Nouveautés » ou télécharger une liste.
// Chiffres des comptes (totaux, avec la phrase) et aperçu des emails automatiques (?apercu=…, prénom fictif, sans phrase).
// Seules les personnes ayant coché la case ET confirmé leur adresse sont concernées.
import { timingSafeEqual } from "node:crypto";
import { sha, couts } from "../lib/comptes.mjs";
import { magasin, abonnes, emailsActifs, chiffres, DATES, mailConfirmation, mailMotdepasse, mailDate, mailNouveautes, mailAvis, prevoirAvis } from "../lib/emails.mjs";

const NOMS = { dates: "Dates clés Parcoursup", nouveautes: "Nouveautés CapSup" };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const phrase = '<label>Phrase secrète (BILAN_TOKEN)<input name="token" type="password" required autocomplete="current-password"></label>';
const ecrire = (s = "", t = "") => `<h2>Écrire aux abonnés « Nouveautés »</h2><form method="post">${phrase}<label>Objet<input name="sujet" maxlength="90" required value="${esc(s)}"></label>
<label>Texte (sans « Salut », ajouté tout seul)<textarea name="texte" rows="8" maxlength="4000" required>${esc(t)}</textarea></label><button name="a" value="apercu">Voir l'aperçu</button></form>`;
const demander = (l = "") => `<h2 id="avis">Demander un avis maintenant</h2><p>Pour les bilans envoyés à la main. Une personne par ligne : prénom ; email. Une adresse déjà sollicitée n'est pas relancée. <a href="?apercu=avis">Voir l'email</a></p><form method="post" action="?">${phrase}<label>Destinataires<textarea name="liste" rows="8" maxlength="4000" required placeholder="Léa ; lea@exemple.fr">${esc(l)}</textarea></label><button name="a" value="avis">Envoyer la demande d'avis</button></form>`;
const page = (corps, status = 200) => new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Emails CapSup</title>
<style>body{font-family:system-ui,sans-serif;background:#f8f5ee;max-width:600px;margin:40px auto;padding:0 16px;color:#1e232a}label{display:block;margin:14px 0 4px;font-weight:600}input,select,textarea{display:block;margin-top:4px;width:100%;padding:10px;border:1px solid #c9d4f6;border-radius:8px;font:16px system-ui;box-sizing:border-box}
button{margin-top:18px;background:#3b52d9;color:#fff;border:0;border-radius:10px;padding:12px 20px;font-size:16px;cursor:pointer}.m{background:#fff;border:1px solid #c9d4f6;border-radius:10px;padding:12px;margin-bottom:16px}iframe{width:100%;height:720px;border:1px solid #c9d4f6;border-radius:10px;background:#fff}h2{margin-top:36px}
.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.g div{background:#fff;border:1px solid #c9d4f6;border-radius:10px;padding:14px}.g b{display:block;font-size:30px;line-height:1.1;color:#3b52d9}.g small{color:#575d68}
.l{list-style:none;padding:0;margin:0}.l a{display:block;background:#fff;border:1px solid #c9d4f6;border-radius:10px;padding:12px 14px;margin-bottom:8px;color:#1e232a;text-decoration:none}.l a:hover,.l a:focus-visible,.l a[aria-current]{border-color:#3b52d9;background:#eef1ff}.l small{display:block;color:#575d68;margin-top:2px}</style></head><body><h1>Emails CapSup</h1>${corps}</body></html>`,
  { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
const jourFr = d => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
// Emails automatiques : [objet, quand, rendu avec un prénom fictif]
const PIED = "Lien de désabonnement ajouté ici.", ICI = "https://capsup.org/", on = { on: true };
const AUTO = {
  confirmation: ["Confirme ton adresse pour recevoir les rappels CapSup", "Dès qu'un élève active un abonnement", () => mailConfirmation("Léa", { dates: on, nouveautes: on }, ICI)],
  motdepasse: ["Ton nouveau mot de passe CapSup", "Quand un élève touche « Mot de passe oublié ? »", () => mailMotdepasse("Léa", ICI)],
  avis: ["Léa, ton bilan t'a aidé ?", "Trois jours après l'envoi du bilan, une seule fois", () => mailAvis("Léa")],
  ...Object.fromEntries(DATES.map(d => [d.id, [d.sujet, "Le " + jourFr(d.du) + ", aux abonnés « Dates clés Parcoursup »", () => mailDate("Léa", d, ICI, PIED)]])),
  nouveautes: ["L'objet que tu écris", "Quand tu l'envoies, aux abonnés « Nouveautés CapSup »", () => mailNouveautes("Léa", "L'objet que tu écris", "Ton texte apparaît ici.\n\nTu l'écris dans la rubrique « Écrire aux abonnés ».", ICI, PIED)],
};
const listeAuto = k => `<h2 id="auto">Les emails automatiques</h2><ul class="l">${Object.entries(AUTO).map(([i, [s, q]]) => `<li><a href="?apercu=${i}"${i === k ? ' aria-current="true"' : ""}><strong>${esc(s)}</strong><small>${esc(q)}</small></a></li>`).join("")}</ul>`;
const accueil = msg => (msg ? `<div class="m">${msg}</div>` : "") + `<h2>Les comptes en chiffres</h2><form method="post">${phrase}<button name="a" value="chiffres">Voir les chiffres</button></form>` + demander() + listeAuto() + ecrire() + `<h2>Voir qui est abonné</h2><form method="post">${phrase}<label>Liste<select name="liste">${Object.entries(NOMS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label><button name="a" value="csv">Télécharger la liste (CSV)</button></form><h2>Coût des bilans</h2><form method="post">${phrase}<button name="a" value="couts">Voir le coût</button></form>`;

export default async (req) => {
  if (req.method !== "POST") {
    const k = new URL(req.url).searchParams.get("apercu") || "";
    return page(Object.hasOwn(AUTO, k) ? `<p><a href="?">Retour</a></p><div class="m"><strong>${esc(AUTO[k][0])}</strong><br>${esc(AUTO[k][1])}</div><iframe title="Aperçu de l'email" sandbox srcdoc="${esc(AUTO[k][2]())}"></iframe>${listeAuto(k)}` : accueil());
  }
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
    const html = mailNouveautes("Léa", sujet, texte, "https://capsup.org/", "Lien de désabonnement ajouté ici.");
    return page(`<div class="m">${l.length} abonné${l.length > 1 ? "s" : ""} recevr${l.length > 1 ? "ont" : "a"} cet email.${await emailsActifs(st) ? "" : " <strong>Attention :</strong> le script Google n'est pas actif, l'email attendra qu'il le soit."}</div>
<iframe title="Aperçu" sandbox srcdoc="${esc(html)}"></iframe><form method="post"><input type="hidden" name="sujet" value="${esc(sujet)}"><input type="hidden" name="texte" value="${esc(texte)}">${phrase}<button name="a" value="envoyer">Envoyer à ${l.length} abonné${l.length > 1 ? "s" : ""}</button></form><h2>Modifier</h2>${ecrire(sujet, texte)}`);
  }
  if (a === "avis") {
    const lignes = (f.get("liste") || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0, 40), faux = [];
    let ok = 0, deja = 0;
    for (const x of lignes) {
      const i = x.lastIndexOf(";"), email = x.slice(i + 1).trim(), prenom = i < 0 ? "" : x.slice(0, i).trim();
      if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/i.test(email)) faux.push(x);
      else if (await prevoirAvis(st, email, prenom, 0)) ok++; else deja++;
    }
    const s = ok > 1 ? "s" : "";
    return page(`<p><a href="?">Retour</a></p><div class="m"><strong>${ok} demande${s} d'avis en cours d'envoi.</strong><br>${ok ? "Départ au prochain passage du script Google (toutes les 10 minutes, entre 9 h et 21 h)." : ""}${deja ? `<br>${deja} adresse${deja > 1 ? "s" : ""} déjà sollicitée${deja > 1 ? "s" : ""} : rien n'est renvoyé.` : ""}${faux.length ? "<br>À corriger ci-dessous : " + faux.length + "." : ""}${await emailsActifs(st) ? "" : "<br><strong>Attention :</strong> le script Google n'est pas actif, les emails attendront qu'il le soit."}</div>${faux.length ? demander(faux.join("\n")) : ""}`);
  }
  if (a === "chiffres") {
    const c = await chiffres(st), t = (n, x, s) => `<div><b>${n}</b>${x}${s ? `<br><small>${s}</small>` : ""}</div>`, s = (n, x = "s") => n > 1 ? x : "";
    return page(`<p><a href="?">Retour</a></p><h2>Comptes</h2><div class="g">${t(c.comptes, "compte" + s(c.comptes) + " au total")}${t(c.jour, "en 24 heures")}${t(c.semaine, "en 7 jours")}${t(c.mois, "en 30 jours")}</div>
<h2>Abonnés aux emails</h2><div class="g">${t(c.dates, "Dates clés Parcoursup", "adresse confirmée")}${t(c.nouveautes, "Nouveautés CapSup", "adresse confirmée")}${t(c.attente, "en attente", "case cochée, adresse pas encore confirmée")}</div>
<h2>Utilisation</h2><div class="g">${t(c.bilans, "bilan" + s(c.bilans) + " gardé" + s(c.bilans), "dans " + c.avecBilan + " compte" + s(c.avecBilan))}${t(c.favoris, "favori" + s(c.favoris), "dans " + c.avecFavori + " compte" + s(c.avecFavori))}${t(c.amis, "inscription" + s(c.amis) + " par un lien d'ami")}</div>
<h2>Envoi des emails</h2><div class="m">${c.script ? "Dernier passage du script Google : " + new Date(c.script).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" }) + "." + (Date.now() - c.script > 3600e3 ? " <strong>Attention :</strong> il passe normalement toutes les 10 minutes." : "") : "<strong>Le script Google n'est jamais passé.</strong>"}<br>${c.file} email${s(c.file)} en attente d'envoi.<br>${c.avis} demande${s(c.avis)} d'avis programmée${s(c.avis)}.</div>`);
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
