// CapSup — emails aux comptes (dates clés Parcoursup, nouveautés).
// Les emails partent du Gmail de CapSup : un script Google vient chercher les messages prêts sur /api/emails.
// Personne ne reçoit ces emails sans avoir (1) coché la case, puis (2) confirmé son adresse (double accord).
//   q/<id>  message en attente { c, uid, k, essais }      m/<sha jeton>  lien de confirmation / désabonnement { c, uid }
//   n/<id>  email « nouveautés » écrit par Eloi            camp/<id>      campagne déjà mise en file
import { magasin, sha, aleatoire, modifier, JOUR } from "./comptes.mjs";

const SITE = "https://capsup.org";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Calendrier officiel Parcoursup 2027 (parcoursup.gouv.fr, octobre 2026), le même que la page calendrier-parcoursup.
// du : jour d'envoi ; au : dernier jour où l'email a encore un sens.
const DATES = [
  { id: "ps27-ouverture", du: "2027-01-17", au: "2027-01-24", sujet: "Parcoursup ouvre le 18 janvier", titre: "Tu peux bientôt formuler tes vœux",
    texte: "Les inscriptions Parcoursup ouvrent le lundi 18 janvier 2027. Tu as jusqu'au jeudi 11 mars pour formuler jusqu'à 10 vœux, plus 10 en apprentissage.", faire: ["Crée ton dossier sur parcoursup.gouv.fr", "Passe tes favoris en « Vœu prévu » : ton espace CapSup affiche alors les tâches de chaque vœu", "Commence tes lettres de motivation dans l'onglet Parcoursup de ton espace"] },
  { id: "ps27-voeux-7j", du: "2027-03-04", au: "2027-03-09", sujet: "Plus qu'une semaine pour formuler tes vœux", titre: "Dernier jour : jeudi 11 mars",
    texte: "Après le jeudi 11 mars 2027, tu ne pourras plus ajouter de vœu en formation sous statut étudiant.", faire: ["Vérifie que tous tes vœux sont bien enregistrés sur Parcoursup", "Regarde l'équilibre de ta liste entre formations très sélectives et plus accessibles", "Avance tes lettres de motivation : ton espace CapSup garde tes brouillons"] },
  { id: "ps27-voeux-veille", du: "2027-03-10", au: "2027-03-11", sujet: "Demain, fin des vœux Parcoursup", titre: "Tes vœux se terminent jeudi 11 mars",
    texte: "Jeudi 11 mars 2027 est le dernier jour pour formuler tes vœux sur Parcoursup.", faire: ["Connecte-toi sur parcoursup.gouv.fr et relis ta liste"] },
  { id: "ps27-confirmation", du: "2027-03-25", au: "2027-03-31", sujet: "Confirme tes vœux avant le 1er avril", titre: "Un vœu non confirmé n'est pas examiné",
    texte: "Tu as jusqu'au jeudi 1er avril 2027 pour compléter ton dossier et confirmer chacun de tes vœux.", faire: ["Relis tes lettres dans ton espace CapSup, puis copie-les dans ton dossier Parcoursup", "Vérifie les pièces demandées pour chaque vœu", "Confirme chaque vœu, un par un, sur Parcoursup"] },
  { id: "ps27-admission", du: "2027-05-30", au: "2027-06-03", sujet: "Les réponses Parcoursup arrivent le 1er juin", titre: "La phase d'admission commence mardi 1er juin",
    texte: "Tu vas recevoir les réponses des formations à partir du mardi 1er juin 2027. Chaque proposition a un délai de réponse : vérifie-le sur Parcoursup.", faire: ["Note les réponses reçues dans ton compte CapSup", "Du 4 au 7 juin, classe tes vœux en attente sur Parcoursup"] },
  { id: "ps27-complementaire", du: "2027-06-09", au: "2027-06-14", sujet: "La phase complémentaire ouvre le 10 juin", titre: "Encore des places à partir du 10 juin",
    texte: "Si tu n'as pas de proposition qui te convient, la phase complémentaire permet jusqu'à 10 nouveaux vœux dans les formations qui ont encore des places. Elle se termine le 9 septembre 2027.", faire: ["Repère les formations avec des places sur Parcoursup"] },
];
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

const btn = (url, t) => `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:22px auto 6px"><tr><td style="background:#2B55E8;border-radius:12px"><a href="${esc(url)}" style="display:inline-block;padding:14px 28px;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">${esc(t)}</a></td></tr></table>`;
const P = 'style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#3d4452;margin:0 0 12px"';
export function gabarit({ sur, titre, corps, pied }) {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f8f5ee"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f5ee"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 18px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td valign="middle" style="padding-right:12px"><img src="${SITE}/logo-capsup-1109.png" width="44" height="44" alt="CapSup" style="display:block;border:0;width:44px;height:44px;border-radius:50%"></td><td valign="middle" style="font-family:Arial,sans-serif;font-size:28px;font-weight:bold;color:#141B33">CapSup</td></tr></table></td></tr>
<tr><td style="background:#ffffff;border:1.5px solid #c9d4f6;border-radius:20px;padding:28px 24px"><div style="font-family:Arial,sans-serif;font-size:13px;font-weight:bold;color:#2B55E8">${esc(sur)}</div><div style="font-family:Arial,sans-serif;font-size:24px;line-height:1.25;font-weight:bold;color:#1e232a;padding:6px 0 14px">${esc(titre)}</div>${corps}</td></tr>
<tr><td style="padding:18px 8px;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#717680;text-align:center">${pied}<br>CapSup &middot; capsup.org &middot; contact@capsup.org</td></tr></table></td></tr></table></body></html>`;
}
export const paragraphes = t => String(t || "").trim().split(/\n\s*\n/).map(p => `<p ${P}>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
const lienPage = (j, l) => `${SITE}/api/emails?j=${j}&l=${l}`;
const pied = (j, l, nom) => `Tu reçois cet email car tu as activé « ${nom} » dans ton compte.<br><a href="${lienPage(j, l)}" style="color:#717680">Ne plus recevoir ces emails</a>`;

// Prépare le message d'une entrée de la file, ou null s'il ne doit plus partir.
async function preparer(st, e) {
  const c = await st.get(e.c, { type: "json" });
  if (!c || c.uid !== e.uid) return null;
  const salut = `<p ${P}>Salut ${esc(c.prenom)},</p>`;
  if (e.k === "confirmation") {
    if (c.verifie || (c.confs || 0) >= 3 || !Object.values(c.prefs || {}).some(p => p && p.on)) return null; // 3 demandes au plus par compte
    await modifier(st, e.c, x => { x.confs = (x.confs || 0) + 1; });
    const j = await jetonEmail(st, e.c, c);
    return { to: c.email, sujet: "Confirme ton adresse pour recevoir les rappels CapSup", html: gabarit({ sur: "Ton compte CapSup", titre: "Une dernière étape", corps: salut
      + `<p ${P}>Tu as demandé à recevoir des emails de CapSup. Confirme que cette adresse est bien la tienne pour les activer.</p>` + btn(lienPage(j, "ok"), "Confirmer mon adresse"),
      pied: "Tu n'es pas à l'origine de cette demande ? Ignore cet email : tu ne recevras rien d'autre." }) };
  }
  const liste = e.k.startsWith("ps27-") ? "dates" : "nouveautes";
  if (!c.verifie || !(c.prefs[liste] && c.prefs[liste].on) || (c.envois || {})[e.k]) return null;
  const j = await jetonEmail(st, e.c, c);
  let m;
  if (liste === "dates") {
    const d = DATES.find(x => x.id === e.k);
    if (!d || aujourdhui() > d.au) return null;
    m = { to: c.email, sujet: d.sujet, html: gabarit({ sur: "Dates clés Parcoursup 2027", titre: d.titre, corps: salut + `<p ${P}>${esc(d.texte)}</p>`
      + `<table role="presentation" cellpadding="0" cellspacing="0">${d.faire.map(f => `<tr><td width="26" valign="top" style="padding:4px 0;font-family:Arial,sans-serif;font-size:16px;color:#2B55E8">&#10003;</td><td style="padding:4px 0;font-family:Arial,sans-serif;font-size:15px;line-height:1.45;color:#1e232a">${esc(f)}</td></tr>`).join("")}</table>`
      + btn(SITE + "/?utm_source=email&utm_campaign=" + d.id + "#compte", "Ouvrir mon espace"), pied: pied(j, "dates", "Dates clés Parcoursup") + "<br>Dates : calendrier officiel Parcoursup 2027, à vérifier sur parcoursup.gouv.fr." }) };
  } else {
    const n = await st.get("n/" + e.k, { type: "json" });
    if (!n) return null;
    m = { to: c.email, sujet: n.sujet, html: gabarit({ sur: "Nouveautés CapSup", titre: n.sujet, corps: salut + paragraphes(n.texte) + btn(SITE + "/?utm_source=email&utm_campaign=nouveautes", "Voir sur CapSup"), pied: pied(j, "nouveautes", "Nouveautés CapSup") }) };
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
  const { blobs } = await st.list({ prefix: "q/" }), sortie = [];
  for (const b of blobs.sort((x, y) => x.key.localeCompare(y.key))) { // confirmations d'abord (q/a-…)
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
  if (!/^q\/[ab]-[A-Za-z0-9_-]{5,160}$/.test(String(id)) || !ref || (ref.essais || 0) >= 2) return;
  const c = await st.get(String(ref.c), { type: "json" });
  if (!c || c.uid !== ref.uid) return;
  if (ref.k !== "confirmation") await modifier(st, ref.c, x => { if (x.envois) delete x.envois[ref.k]; });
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
export { magasin };
