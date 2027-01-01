// CapSup — emails aux comptes (dates clés Parcoursup, nouveautés).
// Les emails partent du Gmail de CapSup : un script Google vient chercher les messages prêts sur /api/emails.
// Personne ne reçoit ces emails sans avoir (1) coché la case, puis (2) confirmé son adresse (double accord).
//   q/<id>  message en attente { c, uid, k, essais }      m/<sha jeton>  lien de confirmation / désabonnement { c, uid }
//   q/c-avis-<moment>-<empreinte>  demande d'avis prévue 3 jours après un bilan { k, email, prenom, essais }
//   av/<empreinte>/<date>  demande d'avis déjà prévue pour cette adresse (gardé 6 mois, sans l'adresse)
//   n/<id>  email « nouveautés » écrit par Eloi            camp/<id>      campagne déjà mise en file
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { magasin, sha, aleatoire, modifier, normEmail, JOUR } from "./comptes.mjs";
import { esc, FM, IMG, TBL, PLEIN, boutonMail, titreMail, carte, hero, enveloppe } from "./gabarit.mjs";

const SITE = "https://capsup.org";

// Calendrier officiel Parcoursup 2027 (parcoursup.gouv.fr, octobre 2026), le même que la page calendrier-parcoursup.
// du : jour d'envoi ; au : dernier jour où l'email a encore un sens ; n : étape de FRISE mise en avant.
const DATES = [
  { id: "ps27-ouverture", n: 0, du: "2027-01-17", au: "2027-01-24", sujet: "Parcoursup ouvre le 18 janvier", titre: "Parcoursup ouvre : prépare tes vœux.",
    texte: "Les inscriptions Parcoursup ouvrent le lundi 18 janvier 2027. Tu as jusqu'au jeudi 11 mars pour formuler jusqu'à 10 vœux, plus 10 en apprentissage.", faire: ["Crée ton dossier sur parcoursup.gouv.fr", "Passe tes favoris en « Vœu prévu » : ton espace CapSup affiche alors les tâches de chaque vœu", "Commence tes lettres de motivation dans l'onglet Parcoursup de ton espace"] },
  { id: "ps27-voeux-7j", n: 1, du: "2027-03-04", au: "2027-03-09", sujet: "Plus qu'une semaine pour formuler tes vœux", titre: "Dernier jour pour formuler tes vœux.",
    texte: "Après le jeudi 11 mars 2027, tu ne pourras plus ajouter de vœu en formation sous statut étudiant.", faire: ["Vérifie que tous tes vœux sont bien enregistrés sur Parcoursup", "Regarde l'équilibre de ta liste entre formations très sélectives et plus accessibles", "Avance tes lettres de motivation : ton espace CapSup garde tes brouillons"] },
  { id: "ps27-voeux-veille", n: 1, du: "2027-03-10", au: "2027-03-11", sujet: "Demain, fin des vœux Parcoursup", titre: "Dernier jour pour formuler tes vœux.",
    texte: "Jeudi 11 mars 2027 est le dernier jour pour formuler tes vœux sur Parcoursup.", faire: ["Connecte-toi sur parcoursup.gouv.fr et relis ta liste"] },
  { id: "ps27-confirmation", n: 2, du: "2027-03-25", au: "2027-03-31", sujet: "Confirme tes vœux avant le 1er avril", titre: "Un vœu non confirmé n'est pas examiné.",
    texte: "Tu as jusqu'au jeudi 1er avril 2027 pour compléter ton dossier et confirmer chacun de tes vœux.", faire: ["Relis tes lettres dans ton espace CapSup, puis copie-les dans ton dossier Parcoursup", "Vérifie les pièces demandées pour chaque vœu", "Confirme chaque vœu, un par un, sur Parcoursup"] },
  { id: "ps27-admission", n: 3, du: "2027-05-30", au: "2027-06-03", sujet: "Les réponses Parcoursup arrivent le 1er juin", titre: "Les premières réponses arrivent.",
    texte: "Tu vas recevoir les réponses des formations à partir du mardi 1er juin 2027. Chaque proposition a un délai de réponse : vérifie-le sur Parcoursup.", faire: ["Note les réponses reçues dans ton compte CapSup", "Du 4 au 7 juin, classe tes vœux en attente sur Parcoursup"] },
  { id: "ps27-complementaire", n: 4, du: "2027-06-09", au: "2027-06-14", sujet: "La phase complémentaire ouvre le 10 juin", titre: "Il reste des places.",
    texte: "Si tu n'as pas de proposition qui te convient, la phase complémentaire permet jusqu'à 10 nouveaux vœux dans les formations qui ont encore des places. Elle se termine le 9 septembre 2027.", faire: ["Repère les formations avec des places sur Parcoursup"] },
];
// Les cinq repères de l'année, montrés sur une ligne en bas des rappels
const FRISE = [["18 janvier", "18", "janv.", "Début des vœux"], ["11 mars", "11", "mars", "Fin des vœux"], ["1er avril", "1er", "avril", "Dossier complet"], ["1er juin", "1er", "juin", "Réponses"], ["10 juin", "10", "juin", "Autres places"]];
const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const heure = () => +new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit" }).slice(0, 2);

// Jeton personnel des liens « confirmer » et « me désabonner », gardé dans le compte.
async function jetonEmail(st, cle, c) {
  if (c.lien) return c.lien;
  const j = aleatoire(24), n = await modifier(st, cle, x => { if (!x.lien) x.lien = j; });
  await st.setJSON("m/" + sha(n.lien), { c: cle, uid: c.uid });
  return n.lien;
}
export async function demanderConfirmation(st, cle, c) {
  if (c.verifie) return;
  await st.setJSON("q/a-conf-" + c.uid, { c: cle, uid: c.uid, k: "confirmation", essais: 0 });
}

// Mot de passe oublié : « 0mdp » passe avant les autres emails de la file. Le lien n'est créé qu'au moment de l'envoi.
export async function demanderMotdepasse(st, cle, c) {
  await st.setJSON("q/a-0mdp-" + c.uid, { c: cle, uid: c.uid, k: "motdepasse", essais: 0, t: Date.now() });
}

// Demande d'avis : une seule par adresse sur 6 mois, 3 jours après l'envoi du bilan, entre 9 h et 21 h.
const empreinteAvis = email => sha("avis:" + normEmail(email)).slice(0, 32);
export async function prevoirAvis(st, email, prenom, delai = 3 * JOUR) {
  const h = empreinteAvis(email), limite = new Date(Date.now() - 180 * JOUR).toISOString().slice(0, 10);
  const { blobs } = await st.list({ prefix: "av/" }), vieux = b => b.key.split("/")[2] < limite;
  await Promise.all(blobs.filter(vieux).map(b => st.delete(b.key)));
  if (blobs.some(b => b.key.startsWith(`av/${h}/`) && !vieux(b))) return false;
  await st.setJSON(`av/${h}/${aujourdhui()}`, {});
  await st.setJSON(`q/c-avis-${Date.now() + delai}-${h}`, { k: "avis", email: normEmail(email), prenom: String(prenom || "").trim().slice(0, 40), essais: 0 });
  return true;
}
export async function annulerAvis(st, email) {
  const h = empreinteAvis(email), { blobs } = await st.list({ prefix: "q/c-avis-" });
  await Promise.all(blobs.filter(b => b.key.endsWith("-" + h)).map(b => st.delete(b.key)));
}
// Bilan relu puis envoyé à la main : lien chiffré joint à l'alerte « Bilan à relire », rien n'est stocké avant le clic.
const cleAvis = () => Buffer.from(sha("lien-avis:" + process.env.BILAN_TOKEN), "hex");
export function lienAvis(email, prenom) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", cleAvis(), iv);
  const t = Buffer.concat([c.update(JSON.stringify({ e: email, p: prenom, t: Date.now() }), "utf8"), c.final()]);
  return `${SITE}/api/emails?avis=` + Buffer.concat([iv, c.getAuthTag(), t]).toString("base64url");
}
export function lireLienAvis(j) {
  try {
    const b = Buffer.from(String(j), "base64url"), d = createDecipheriv("aes-256-gcm", cleAvis(), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    const x = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"));
    return Date.now() - x.t < 30 * JOUR ? x : null;
  } catch (e) { return null; }
}

// ---------- Mise en forme (le script Google retire les balises pour la version texte : pas de bloc <style> ici) ----------
const PIED_CONTACT = "Une question ? Écris à contact@capsup.org.";
const paragraphes = t => String(t || "").trim().split(/\n\s*\n/).map((p, i, l) => `<p style="${FM}font-size:16px;line-height:1.6;color:#3d4452;margin:0 0 ${i < l.length - 1 ? 14 : 0}px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
const etapes = (l, puce) => `${PLEIN} style="margin:18px 0 0">${l.map((f, i) => `<tr><td width="36" valign="top" style="width:36px;padding:0 0 ${i < l.length - 1 ? 16 : 0}px">${TBL}><tr><td align="center" valign="middle" width="36" height="36" bgcolor="#e8ecff" style="width:36px;height:36px;background:#e8ecff;border-radius:18px;${FM}font-size:16px;font-weight:bold;color:#3b52d9">${puce || i + 1}</td></tr></table></td><td valign="top" style="padding:6px 0 ${i < l.length - 1 ? 16 : 0}px 14px;${FM}font-size:16px;line-height:1.5;color:#1e232a">${esc(f)}</td></tr>`).join("")}</table>`;
const frise = n => `${PLEIN} style="margin:18px 0 0;table-layout:fixed"><tr>${FRISE.map(([, j, m, t], i) => { const ici = i === n, avant = i < n; return `<td width="20%" align="center" valign="top" style="padding:0 2px">${PLEIN}><tr><td align="center" bgcolor="${ici ? "#3b52d9" : "#f8f5ee"}" style="background:${ici ? "#3b52d9" : "#f8f5ee"};border-radius:16px;padding:12px 2px 11px;${FM}color:${ici ? "#ffffff" : avant ? "#6a7080" : "#1e232a"}"><div style="font-size:20px;line-height:1.1;font-weight:bold${ici ? ";color:#ffc46b" : ""}">${j}</div><div style="font-size:12px;line-height:1.4;font-weight:bold">${m}</div></td></tr></table><div style="${FM}font-size:11px;line-height:1.3;color:${ici ? "#2a3bb0;font-weight:bold" : "#6a7080"};padding-top:7px">${t}</div></td>`; }).join("")}</tr></table>`;
const page = (h, cartes, apercu, pied) => enveloppe({ apercu: esc(apercu), lignes: [hero({ marge: 28, taille: 40, ...h }), ...cartes.map(c => carte(c, "", "30px 24px"))], pied: pied + "<br>" + PIED_CONTACT });

export const mailConfirmation = (prenom, prefs, url) => page(
  { jaune: esc(prenom) + ",", titre: "une dernière étape.", texte: "Tu as demandé à recevoir des emails de CapSup. Confirme que cette adresse est bien la tienne pour les activer.", url, bouton: "Confirmer mon adresse" },
  [titreMail("Ce que tu as choisi") + etapes([prefs.dates && prefs.dates.on ? "Dates clés Parcoursup : un rappel avant chaque échéance, de janvier à juin." : "", prefs.nouveautes && prefs.nouveautes.on ? "Nouveautés CapSup : les nouvelles fonctions du site." : ""].filter(Boolean), "&#10003;")
    + `<div style="${FM}font-size:14px;line-height:1.5;color:#4a5160;padding-top:18px">Tu pourras changer d'avis quand tu veux, dans ton compte ou en bas de chaque email.</div>`],
  "Confirme ton adresse pour activer tes emails.", "Tu n'es pas à l'origine de cette demande ? Ignore cet email : tu ne recevras rien d'autre.");
export const mailMotdepasse = (prenom, url) => page(
  { jaune: esc(prenom) + ",", titre: "choisis un nouveau mot de passe.", texte: "Tu as demandé à changer le mot de passe de ton compte CapSup. Ce lien marche une seule fois, pendant une heure.", url, bouton: "Changer mon mot de passe" },
  [titreMail("Tu n'as rien demandé ?", "Ignore cet email : ton mot de passe actuel reste le même et personne n'a accès à ton compte.")],
  "Ton lien pour changer de mot de passe, valable une heure.", "Nous ne te demanderons jamais ton mot de passe par email.");
export const mailDate = (prenom, d, url, pied) => page(
  { jaune: FRISE[d.n][0], titre: esc(d.titre), texte: `Salut ${esc(prenom)}, ${esc(d.texte.charAt(0).toLowerCase() + d.texte.slice(1))}`, url, bouton: "Ouvrir mon espace" },
  [titreMail("À faire maintenant") + etapes(d.faire), titreMail("Ton année Parcoursup") + frise(d.n)], d.texte, pied);
export const mailNouveautes = (prenom, sujet, texte, url, pied) => page(
  { titre: esc(sujet), taille: 34, texte: `Salut ${esc(prenom)}, il y a du nouveau sur CapSup.`, url, bouton: "Voir sur CapSup" },
  [paragraphes(texte)], String(texte).slice(0, 110), pied);
// Demande d'avis : une conversation sur fond jaune et cinq visages à toucher (pas de chemin ici).
export const sujetAvis = prenom => prenom ? `${prenom}, ton bilan t'a aidé ?` : "Ton bilan t'a aidé ?";
export function mailAvis(prenom) {
  const url = n => `${SITE}/avis/?${n ? `note=${n}&` : ""}src=email-bilan`, nom = esc(prenom);
  const visage = (n, t) => `<td width="20%" align="center" valign="top" style="padding:0 3px"><a href="${esc(url(n))}" style="display:block;text-decoration:none;${FM}font-size:17px;line-height:1.3;font-weight:bold;color:#2a3bb0"><img src="${IMG}avis-${n}.png" width="56" alt="" style="display:block;border:0;width:100%;max-width:56px;height:auto;margin:0 auto 8px">${n}</a> <div style="${FM}font-size:12px;line-height:1.3;color:#4a5160;padding-top:2px">${t}</div></td>`;
  const point = (t, s, fond) => `<tr><td style="padding:0 0 10px">${PLEIN}><tr><td bgcolor="${fond}" style="background:${fond};border-radius:20px;padding:16px 20px;${FM}font-size:15px;line-height:1.5;color:#3d4452"><strong style="color:#1e232a">${t}</strong><br>${s}</td></tr></table></td></tr>`;
  return enveloppe({
    apercu: "Touche un visage, ajoute quelques mots : c'est tout.",
    lignes: [
      `<tr><td bgcolor="#ffc46b" style="background:#ffc46b;border-radius:30px;overflow:hidden">${PLEIN}><tr><td><img src="${IMG}avis.png" width="560" alt="CapSup : alors, ce bilan ?" style="display:block;border:0;width:100%;max-width:560px;height:auto;border-radius:30px 30px 0 0;${FM}font-size:20px;font-weight:bold;color:#141b33"></td></tr>
<tr><td style="padding:10px 28px 32px"><div style="${FM}font-size:40px;line-height:1.08;font-weight:bold;letter-spacing:-1px;color:#141b33">${nom ? `<span style="color:#2a3bb0">${nom},</span><br>à` : "À"} toi la parole.</div>
<div style="${FM}font-size:16px;line-height:1.55;color:#3a2c12;padding-top:14px">Tu as reçu ton bilan d'orientation CapSup. Dis-nous ce qui t'a aidé, et surtout ce qui t'a manqué.</div></td></tr></table></td></tr>`,
      carte(`<div align="center">${titreMail("Ton bilan t'a-t-il aidé ?", "Touche un visage pour commencer.")}</div>
${PLEIN} style="margin:22px 0 26px;table-layout:fixed"><tr>${[[1, "Pas du tout"], [2, "Un peu"], [3, "Moyen"], [4, "Oui"], [5, "Beaucoup"]].map(x => visage(...x)).join("")}</tr></table>
${boutonMail(url(), "Écrire mon avis", "#3b52d9", "#ffffff")}`, ' align="center"', "30px 16px 32px"),
      carte(`${titreMail("Ce que devient ton avis")}${PLEIN} style="margin:16px 0 0">${point("Nous le lisons", "Il nous sert à améliorer les prochains bilans.", "#eef0ff")}${point("Positif ou négatif, même règle", "Les deux sont publiés de la même façon.", "#fff3df")}${point("Ton email reste privé", "Il n'est jamais publié, et tu peux signer d'un pseudo.", "#e7f6ec")}</table>`, "", "30px 24px 20px"),
    ],
    pied: "Une erreur dans ton bilan, une question sur tes vœux ? Réponds simplement à cet email.<br>Tu reçois cet email car tu as demandé un bilan sur CapSup. Nous ne t'enverrons pas de relance.",
  });
}
const lienPage = (j, l) => `${SITE}/api/emails?j=${j}&l=${l}`;
const pied = (j, l, nom) => `Tu reçois cet email car tu as activé « ${nom} » dans ton compte.<br><a href="${lienPage(j, l)}" style="color:#6a7080">Ne plus recevoir ces emails</a>`;

// Prépare le message d'une entrée de la file, ou null s'il ne doit plus partir.
async function preparer(st, e) {
  if (e.k === "avis") { const p = e.prenom && e.prenom.charAt(0).toUpperCase() + e.prenom.slice(1); return { to: e.email, sujet: sujetAvis(p), html: mailAvis(p) }; }
  const c = await st.get(e.c, { type: "json" });
  if (!c || c.uid !== e.uid) return null;
  if (e.k === "confirmation") {
    if (c.verifie || (c.confs || 0) >= 3 || !Object.values(c.prefs || {}).some(p => p && p.on)) return null; // 3 demandes au plus par compte
    await modifier(st, e.c, x => { x.confs = (x.confs || 0) + 1; });
    const j = await jetonEmail(st, e.c, c);
    return { to: c.email, sujet: "Confirme ton adresse pour recevoir les rappels CapSup", html: mailConfirmation(c.prenom, c.prefs || {}, lienPage(j, "ok")) };
  }
  if (e.k === "motdepasse") {
    if (e.t && Date.now() - e.t > JOUR) return null; // demande trop ancienne (script Google arrêté)
    const j = aleatoire(32), h = sha(j);
    await st.setJSON("o/" + h, { c: e.c, uid: c.uid });
    let ancien = null;
    await modifier(st, e.c, x => { ancien = x.oubli && x.oubli.h; x.oubli = { h, exp: Date.now() + 3600e3 }; });
    if (ancien) await st.delete("o/" + ancien);
    return { to: c.email, sujet: "Ton nouveau mot de passe CapSup", html: mailMotdepasse(c.prenom, SITE + "/#mdp/" + j) };
  }
  const liste = e.k.startsWith("ps27-") ? "dates" : "nouveautes";
  if (!c.verifie || !(c.prefs[liste] && c.prefs[liste].on) || (c.envois || {})[e.k]) return null;
  const j = await jetonEmail(st, e.c, c);
  let m;
  if (liste === "dates") {
    const d = DATES.find(x => x.id === e.k);
    if (!d || aujourdhui() > d.au) return null;
    m = { to: c.email, sujet: d.sujet, html: mailDate(c.prenom, d, SITE + "/?utm_source=email&utm_campaign=" + d.id + "#compte", pied(j, "dates", "Dates clés Parcoursup") + "<br>Dates : calendrier officiel Parcoursup 2027, à vérifier sur parcoursup.gouv.fr.") };
  } else {
    const n = await st.get("n/" + e.k, { type: "json" });
    if (!n) return null;
    m = { to: c.email, sujet: n.sujet, html: mailNouveautes(c.prenom, n.sujet, n.texte, SITE + "/?utm_source=email&utm_campaign=nouveautes", pied(j, "nouveautes", "Nouveautés CapSup")) };
  }
  // Marqué avant l'envoi : en cas de panne, un email peut manquer mais ne part jamais deux fois.
  await modifier(st, e.c, x => { x.envois = { ...(x.envois || {}), [e.k]: new Date().toISOString() }; });
  return m;
}

// Met en file les campagnes du jour (une seule fois chacune).
async function programmer(st) {
  const j = aujourdhui(), h = heure();
  if (h < 9 || h >= 21) return; // pas d'email de rappel la nuit
  const dues = DATES.filter(d => d.du <= j && j <= d.au).map(d => ({ k: d.id, liste: "dates", au: d.au }));
  for (const b of (await st.list({ prefix: "n/" })).blobs) dues.push({ k: b.key.slice(2), liste: "nouveautes" });
  for (const d of dues) {
    if (await st.get("camp/" + d.k)) continue;
    const { blobs } = await st.list({ prefix: "c/" });
    for (let i = 0; i < blobs.length; i += 25) await Promise.all(blobs.slice(i, i + 25).map(async b => {
      const c = await st.get(b.key, { type: "json" });
      if (c && c.verifie && c.prefs[d.liste] && c.prefs[d.liste].on && !(c.envois || {})[d.k])
        await st.setJSON(`q/b-${d.k}-${c.uid}`, { c: b.key, uid: c.uid, k: d.k, essais: 0 }, { onlyIfNew: true });
    }));
    await st.set("camp/" + d.k, new Date().toISOString());
  }
}

export async function aEnvoyer(st, max) {
  await st.setJSON("emails-actifs", { t: Date.now() });
  await programmer(st);
  const h = heure(), sortie = [];
  const blobs = (await st.list({ prefix: "q/" })).blobs.filter(b => !b.key.startsWith("q/c-avis-") || (h >= 9 && h < 21 && +b.key.split("-")[2] <= Date.now()));
  for (const b of blobs.sort((x, y) => x.key.localeCompare(y.key))) { // mots de passe, puis confirmations, puis le reste
    if (sortie.length >= max) break;
    const e = await st.get(b.key, { type: "json" });
    if (!e) continue;
    const m = await preparer(st, e);
    await st.delete(b.key);
    if (m) sortie.push({ id: b.key, e, ...m });
  }
  return { messages: sortie.map(({ e, ...m }) => ({ ...m, ref: e })), reste: Math.max(0, blobs.length - sortie.length) };
}
// Un envoi refusé par Gmail est remis en file, 3 essais au plus.
export async function echec(st, id, ref) {
  if (!/^q\/[abc]-[A-Za-z0-9_-]{5,160}$/.test(String(id)) || !ref || (ref.essais || 0) >= 2) return;
  if (ref.k === "avis") { if (String(id).startsWith("q/c-avis-")) await st.setJSON(id, { k: "avis", email: String(ref.email), prenom: String(ref.prenom || ""), essais: (ref.essais || 0) + 1 }); return; }
  const c = await st.get(String(ref.c), { type: "json" });
  if (!c || c.uid !== ref.uid) return;
  if (ref.k !== "confirmation" && ref.k !== "motdepasse") await modifier(st, ref.c, x => { if (x.envois) delete x.envois[ref.k]; });
  await st.setJSON(id, { c: ref.c, uid: ref.uid, k: String(ref.k), essais: (ref.essais || 0) + 1 });
}
export async function emailsActifs(st) {
  const e = await st.get("emails-actifs", { type: "json" });
  return !!e && Date.now() - e.t < JOUR;
}
export async function abonnes(st, liste) {
  const { blobs } = await st.list({ prefix: "c/" }), l = [];
  for (let i = 0; i < blobs.length; i += 25)
    for (const c of await Promise.all(blobs.slice(i, i + 25).map(b => st.get(b.key, { type: "json" }))))
      if (c && c.verifie && c.prefs && c.prefs[liste] && c.prefs[liste].on) l.push(c);
  return { l, total: blobs.length };
}
// Chiffres de la page privée : des totaux seulement, aucun nom ni adresse.
export async function chiffres(st) {
  const [cs, bs, fs, q, actif] = await Promise.all([st.list({ prefix: "c/" }), st.list({ prefix: "b/" }), st.list({ prefix: "f/" }), st.list({ prefix: "q/" }), st.get("emails-actifs", { type: "json" })]);
  const l = [], uids = b => new Set(b.blobs.map(x => x.key.split("/")[1])).size;
  for (let i = 0; i < cs.blobs.length; i += 25) l.push(...(await Promise.all(cs.blobs.slice(i, i + 25).map(b => st.get(b.key, { type: "json" })))).filter(Boolean));
  const depuis = j => l.filter(c => Date.now() - new Date(c.cree) < j * JOUR).length, veut = (c, k) => !!(c.prefs && c.prefs[k] && c.prefs[k].on);
  return { comptes: l.length, jour: depuis(1), semaine: depuis(7), mois: depuis(30), amis: l.reduce((t, c) => t + (c.amis || 0), 0),
    dates: l.filter(c => c.verifie && veut(c, "dates")).length, nouveautes: l.filter(c => c.verifie && veut(c, "nouveautes")).length,
    attente: l.filter(c => !c.verifie && (veut(c, "dates") || veut(c, "nouveautes"))).length,
    bilans: bs.blobs.length, avecBilan: uids(bs), favoris: fs.blobs.length, avecFavori: uids(fs), file: q.blobs.filter(b => !b.key.startsWith("q/c-")).length, avis: q.blobs.filter(b => b.key.startsWith("q/c-")).length, script: actif ? actif.t : 0 };
}
export { magasin, DATES };
