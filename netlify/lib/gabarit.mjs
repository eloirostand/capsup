// CapSup — habillage commun à tous les emails : bloc bleu, chemin vers le drapeau, cartes blanches.
// Mise en page en tableaux et styles dans les balises : lisible partout, même images bloquées.
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const FM = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;", IMG = "https://capsup.org/assets/email/";
export const TBL = '<table role="presentation" cellpadding="0" cellspacing="0"', PLEIN = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"';
export const VIDE = '<tr><td style="height:16px;line-height:16px;font-size:0">\u00a0</td></tr>';
export const boutonMail = (url, t, fond, coul, cote = ' align="center"') => `${TBL}${cote}><tr><td bgcolor="${fond}" style="background:${fond};border-radius:999px"><a href="${esc(url)}" style="display:inline-block;padding:15px 32px;border-radius:999px;${FM}font-size:16px;font-weight:bold;color:${coul};text-decoration:none">${t}</a></td></tr></table>`;
export const titreMail = (t, s) => `<div style="${FM}font-size:22px;line-height:1.25;font-weight:bold;color:#1e232a">${t}</div>${s ? `<div style="${FM}font-size:15px;line-height:1.5;color:#4a5160;padding-top:6px">${s}</div>` : ""}`;
export const carte = (corps, attr = "", marge = "32px 34px") => `<tr><td class="c"${attr} style="background:#ffffff;border:1px solid #ece6da;border-radius:30px;padding:${marge}">\n${corps}\n</td></tr>`;

// Bloc bleu du haut. jaune : prénom ou date ; titre et texte : HTML déjà échappé.
export function hero({ jaune, titre, texte, url, bouton, taille = 46, marge = 34 }) {
  return `<tr><td bgcolor="#3b52d9" style="background-color:#3b52d9;background-image:linear-gradient(170deg,#2a3bb0 0%,#3b52d9 55%,#4f46e5 100%);border-radius:30px;overflow:hidden">${PLEIN}>
<tr><td class="c" style="padding:28px ${marge}px 0">${TBL}><tr><td valign="middle" style="padding-right:10px"><img src="https://capsup.org/logo-capsup-1109.png" width="38" height="38" alt="" style="display:block;border:0;border-radius:50%"></td><td valign="middle" style="${FM}font-size:21px;font-weight:bold;color:#ffffff">CapSup</td></tr></table></td></tr>
<tr><td class="c" style="padding:34px ${marge}px 0"><div class="g" style="${FM}font-size:${taille}px;line-height:1.08;font-weight:bold;letter-spacing:-1px;color:#ffffff">${jaune ? `<span style="color:#ffc46b">${jaune}</span><br>` : ""}${titre}</div>
<div style="${FM}font-size:16px;line-height:1.55;color:#e3e7ff;padding:16px 0 26px">${texte}</div>
${boutonMail(url, bouton, "#ffffff", "#2a3bb0", "")}</td></tr>
<tr><td style="padding:14px 0 18px"><img src="${IMG}chemin.png" width="560" alt="" style="display:block;border:0;width:100%;max-width:560px;height:auto"></td></tr></table></td></tr>`;
}
// Espaces insécables : jamais de « : », « ? » ou guillemet seul en début de ligne
const insecable = h => h.replace(/« /g, "«\u00a0").replace(/ ([»?!:;])/g, "\u00a0$1");
// Page complète. lignes : blocs <tr> déjà prêts, séparés par un espace.
export function enveloppe({ tete = "", apercu, lignes, pied }) {
  return insecable(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">${tete}</head><body style="margin:0;padding:0;background:#f8f5ee"><div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:#f8f5ee">${apercu}</div>
${PLEIN} style="background:#f8f5ee"><tr><td align="center" style="padding:24px 10px">${PLEIN} style="max-width:560px">
${lignes.filter(Boolean).join("\n" + VIDE + "\n")}
<tr><td align="center" style="padding:22px 14px 6px;${FM}font-size:12px;line-height:1.65;color:#6a7080">${pied}<br>CapSup · Ton nouveau conseiller d'orientation · <a href="https://capsup.org/" style="color:#6a7080">capsup.org</a></td></tr></table></td></tr></table></body></html>`);
}
