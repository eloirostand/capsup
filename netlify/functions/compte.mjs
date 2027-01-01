// CapSup — comptes élèves : inscription, connexion, favoris, bilans, abonnements emails.
// Appels : POST /api/compte, corps JSON { action, … }. Session dans un cookie illisible par les scripts de la page.
// Les mots de passe ne sont jamais stockés en clair (scrypt). Mot de passe oublié : lien envoyé par email, valable une fois pendant une heure.
import { magasin, sha, aleatoire, normEmail, cleCompte, hacher, verifier, ajouterBilan, modifier, JOUR } from "../lib/comptes.mjs";
import { demanderConfirmation, demanderMotdepasse, annulerAvis, emailsActifs } from "../lib/emails.mjs";
import { adresseRefusee } from "./verifier-email.mjs";

export const config = {
  path: "/api/compte",
  method: ["GET", "POST"],
  rateLimit: { windowLimit: 100, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

const DUREE = 60 * JOUR, COOKIE = "cs_session", ESSAIS = 8, BLOCAGE = 15 * 60e3, MAX_FAVORIS = 200;
const PREFS = ["dates", "nouveautes"];
const STATUTS = ["", "voeu", "confirme", "attente", "oui", "non"]; // "" = à étudier
const ETAPES = ["dossier", "contacts", "voeux", "lettres", "projets", "activites", "droit", "boursier", "bourse", "confirmer", "reponses", "classer"];
const TACHES = ["fiche", "echange", "voeu", "pieces"]; // par formation ; la lettre et la confirmation ont leur propre état
const ETATS_LETTRE = ["", "relue", "deposee", "non"]; // "" = à écrire ou brouillon, "non" = non demandée
const MAX_LETTRES = 60, MAX_TEXTE = 5000, MAX_RAPPELS = 60;
// f : statut et note, t : étapes du dossier, k : tâches par formation, p : rappels personnels
const suiviVide = () => ({ f: {}, t: {}, k: {}, p: [] }), complet = v => ({ ...suiviVide(), ...(v || {}) });
const resume = l => Object.fromEntries(Object.entries(l || {}).map(([i, x]) => [i, { s: x.s, n: x.t.length }]));
const veutEmails = c => PREFS.some(k => c.prefs[k] && c.prefs[k].on);
const cookie = (v, sec) => `${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${sec}`;
const rep = (corps, status = 200, entetes = {}) =>
  new Response(JSON.stringify(corps), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...entetes } });
class Refus extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

const prenomPropre = p => String(p || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40);
const idOk = i => typeof i === "string" && /^[a-z0-9-]{2,120}$/.test(i);
function mdpOk(m) {
  if (typeof m !== "string" || m.length < 8) throw new Refus("Ton mot de passe doit faire au moins 8 caractères.");
  if (m.length > 200) throw new Refus("Mot de passe trop long.");
}
const lirePrefs = p => Object.fromEntries(PREFS.map(k => [k, { on: !!(p && p[k]), le: new Date().toISOString() }]));

async function ouvrirSession(st, cle, c) {
  const j = aleatoire();
  await st.setJSON("s/" + sha(j), { c: cle, uid: c.uid, v: c.v, exp: Date.now() + DUREE });
  return { "set-cookie": cookie(j, DUREE / 1000) };
}
const jeton = req => ((req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([A-Za-z0-9_-]+)")) || [])[1];
async function session(st, req) {
  const j = jeton(req);
  if (!j) return null;
  const s = await st.get("s/" + sha(j), { type: "json" });
  if (!s) return null;
  const c = s.exp > Date.now() ? await st.get(s.c, { type: "json" }) : null;
  if (!c || c.uid !== s.uid || c.v !== s.v) { await st.delete("s/" + sha(j)); return null; }
  return { cle: s.c, c };
}

async function etat(st, c) {
  const [f, b, v, l, actif] = await Promise.all([st.list({ prefix: `f/${c.uid}/` }), st.list({ prefix: `b/${c.uid}/` }), st.get("v/" + c.uid, { type: "json" }), st.get("l/" + c.uid, { type: "json" }), emailsActifs(st)]);
  const bilans = (await Promise.all(b.blobs.map(async x => {
    const d = await st.get(x.key, { type: "json" });
    return d && { id: x.key.split("/").pop(), ...d };
  }))).filter(Boolean).sort((x, y) => String(y.date || y.ajoute).localeCompare(String(x.date || x.ajoute)));
  return {
    compte: { prenom: c.prenom, email: c.email, cree: c.cree, prefs: Object.fromEntries(PREFS.map(k => [k, !!(c.prefs[k] && c.prefs[k].on)])), verifie: !!c.verifie, amis: c.amis || 0, emailsActifs: actif },
    suivi: complet(v), lettres: resume(l),
    favoris: f.blobs.map(x => x.key.split("/").pop()), bilans,
  };
}
async function ajouterFavoris(st, uid, ids) {
  const l = [...new Set((Array.isArray(ids) ? ids : []).filter(idOk))].slice(0, MAX_FAVORIS);
  await Promise.all(l.map(i => st.set(`f/${uid}/${i}`, "1")));
}

// Vérifie le mot de passe avec blocage temporaire après trop d'échecs.
async function controler(st, cle, c, champ, secret, msg) {
  if (c.bloque > Date.now()) throw new Refus("Trop d'essais. Réessaie dans 15 minutes.", 429);
  if (await verifier(secret, c[champ])) {
    if (c.echecs) await modifier(st, cle, x => { x.echecs = 0; x.bloque = 0; });
    return;
  }
  await modifier(st, cle, x => { x.echecs = (x.echecs || 0) + 1; if (x.echecs >= ESSAIS) { x.bloque = Date.now() + BLOCAGE; x.echecs = 0; } });
  throw new Refus(msg, 401);
}
const LEURRE = { sel: "00", h: "0".repeat(64) }; // même durée de réponse quand le compte n'existe pas

const PUBLIQUES = {
  async inscription(st, d) {
    const email = normEmail(d.email), prenom = prenomPropre(d.prenom);
    if (!prenom) throw new Refus("Indique ton prénom.");
    if (email.length > 160 || !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(email)) throw new Refus("Adresse email invalide.");
    mdpOk(d.motdepasse);
    if (d.accord !== true) throw new Refus("Coche la case pour créer ton compte.");
    let refusee = false;
    try { refusee = await adresseRefusee(email.split("@").pop()); } catch (e) { /* DNS indisponible : on accepte */ }
    if (refusee) throw new Refus("Cette adresse ne reçoit pas d'emails. Vérifie la partie après le @.");
    const cle = cleCompte(email), mdp = await hacher(d.motdepasse);
    const c = { uid: aleatoire(12), v: 1, email, prenom, mdp, cree: new Date().toISOString(), accord: new Date().toISOString(),
      prefs: lirePrefs(d.prefs), echecs: 0, bloque: 0 };
    const r = await st.setJSON(cle, c, { onlyIfNew: true });
    if (!r.modified) throw new Refus("Un compte existe déjà avec cette adresse. Connecte-toi.", 409);
    await ajouterFavoris(st, c.uid, d.favoris);
    if (veutEmails(c)) await demanderConfirmation(st, cle, c);
    // Lien d'un ami : on compte l'inscription, sans garder qui a invité qui
    if (/^[a-z0-9]{8}$/.test(String(d.parrain || ""))) {
      const p = await st.get("p/" + d.parrain, { type: "json" });
      if (p) await modifier(st, p.c, x => { if (x.uid === p.uid) x.amis = (x.amis || 0) + 1; });
    }
    return rep({ ok: true, ...(await etat(st, c)) }, 200, await ouvrirSession(st, cle, c));
  },
  async connexion(st, d) {
    const cle = cleCompte(d.email), c = await st.get(cle, { type: "json" }), msg = "Email ou mot de passe incorrect.";
    if (!c) { await verifier(String(d.motdepasse || ""), LEURRE); throw new Refus(msg, 401); }
    await controler(st, cle, c, "mdp", String(d.motdepasse || "").slice(0, 200), msg);
    if (c.code) await modifier(st, cle, x => { delete x.code; }); // ancien code de secours (jusqu'à la v116) : effacé
    await ajouterFavoris(st, c.uid, d.favoris);
    return rep({ ok: true, ...(await etat(st, c)) }, 200, await ouvrirSession(st, cle, c));
  },
  // Même réponse que le compte existe ou non. Un email toutes les 2 minutes et 5 par jour au plus.
  async oubli(st, d) {
    const email = normEmail(d.email);
    if (email.length > 160 || !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(email)) throw new Refus("Adresse email invalide.");
    if (!(await emailsActifs(st))) throw new Refus("L'envoi des emails est en pause. Écris-nous à contact@capsup.org depuis l'adresse de ton compte.", 503);
    const cle = cleCompte(email), jour = new Date().toISOString().slice(0, 10);
    let envoyer = false;
    await modifier(st, cle, x => {
      const o = x.oublis && x.oublis.j === jour ? x.oublis : { j: jour, n: 0, t: (x.oublis || {}).t || 0 };
      envoyer = o.n < 5 && Date.now() - o.t > 2 * 60e3;
      if (envoyer) x.oublis = { j: jour, n: o.n + 1, t: Date.now() };
    }).then(c => c && envoyer && demanderMotdepasse(st, cle, c));
    return rep({ ok: true });
  },
  // Lien reçu par email : nouveau mot de passe, puis connexion. Les autres appareils sont déconnectés.
  async "nouveau-mdp"(st, d) {
    mdpOk(d.motdepasse);
    const perime = () => new Refus("Ce lien n'est plus valable. Demande-en un nouveau ci-dessous.", 410);
    const h = /^[A-Za-z0-9_-]{40,60}$/.test(String(d.jeton || "")) ? sha(d.jeton) : "", o = h && await st.get("o/" + h, { type: "json" });
    if (!o) throw perime();
    const mdp = await hacher(d.motdepasse);
    const n = await modifier(st, o.c, x => {
      if (x.uid !== o.uid || !x.oubli || x.oubli.h !== h || x.oubli.exp < Date.now()) throw perime();
      x.mdp = mdp; x.v++; x.echecs = 0; x.bloque = 0; delete x.oubli; delete x.code;
    });
    await st.delete("o/" + h);
    if (!n) throw perime();
    return rep({ ok: true, ...(await etat(st, n)) }, 200, await ouvrirSession(st, o.c, n));
  },
  async deconnexion(st, d, req) {
    const j = jeton(req);
    if (j) await st.delete("s/" + sha(j));
    return rep({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  },
};

const PRIVEES = {
  async moi(st, { c, cle }) {
    // Case cochée avant l'arrivée des envois (v100) : la demande de confirmation est mise en file ici
    if (veutEmails(c) && !c.verifie && !c.confs) await demanderConfirmation(st, cle, c);
    return rep({ ok: true, ...(await etat(st, c)) });
  },
  async favori(st, { c }, d) {
    if (!idOk(d.id)) throw new Refus("Formation inconnue.");
    const cle = `f/${c.uid}/${d.id}`;
    if (d.on) {
      if ((await st.list({ prefix: `f/${c.uid}/` })).blobs.length >= MAX_FAVORIS) throw new Refus("Tu as atteint 200 favoris.");
      await st.set(cle, "1");
    } else {
      await st.delete(cle);
      await modifier(st, "v/" + c.uid, x => { delete x.f[d.id]; if (x.k) delete x.k[d.id]; }); // la note et les tâches partent avec le favori, pas la lettre
    }
    return rep({ ok: true });
  },
  async "bilan-ajouter"(st, { c }, d) {
    const b = await ajouterBilan(st, c.uid, d.raw);
    if (!b) throw new Refus("Ce bilan ne peut pas être enregistré.");
    return rep({ ok: true, deja: !!b.deja, ...(await etat(st, c)) });
  },
  async "bilan-supprimer"(st, { c }, d) {
    if (!/^[a-f0-9]{24}$/.test(String(d.id || ""))) throw new Refus("Bilan inconnu.");
    await st.delete(`b/${c.uid}/${d.id}`);
    return rep({ ok: true });
  },
  // Référence à joindre au formulaire du bilan : le bilan envoyé sera rangé dans ce compte.
  async "bilan-reference"(st, { c, cle }) {
    const ref = aleatoire(32);
    await st.setJSON("r/" + sha(ref), { c: cle, uid: c.uid, exp: Date.now() + 30 * JOUR });
    return rep({ ok: true, ref });
  },
  async preferences(st, { cle }, d) {
    await modifier(st, cle, x => { for (const k of PREFS) if (typeof d[k] === "boolean" && (!x.prefs[k] || x.prefs[k].on !== d[k])) x.prefs[k] = { on: d[k], le: new Date().toISOString() }; }).then(n => veutEmails(n) && demanderConfirmation(st, cle, n));
    return rep({ ok: true });
  },
  // Suivi d'une formation favorite : statut du vœu et note personnelle
  async suivi(st, { c }, d) {
    if (!idOk(d.id) || !STATUTS.includes(d.statut)) throw new Refus("Formation inconnue.");
    const note = String(d.note || "").replace(/[\u0000-\u0009\u000b-\u001f]/g, "").trim().slice(0, 500);
    const v = await modifier(st, "v/" + c.uid, x => {
      if (d.statut || note) x.f[d.id] = { s: d.statut, n: note }; else delete x.f[d.id];
      if (Object.keys(x.f).length > MAX_FAVORIS) throw new Refus("Tu as atteint 200 formations suivies.");
    }, suiviVide);
    return rep({ ok: true, suivi: complet(v) });
  },
  async etape(st, { c }, d) {
    if (!ETAPES.includes(d.k)) throw new Refus("Étape inconnue.");
    return rep({ ok: true, suivi: complet(await modifier(st, "v/" + c.uid, x => { if (d.on) x.t[d.k] = 1; else delete x.t[d.k]; }, suiviVide)) });
  },
  // Tâche cochée pour une formation
  async tache(st, { c }, d) {
    if (!idOk(d.id) || !TACHES.includes(d.k)) throw new Refus("Tâche inconnue.");
    const v = await modifier(st, "v/" + c.uid, x => {
      const k = x.k = x.k || {}, l = Object.hasOwn(k, d.id) ? k[d.id] : {};
      if (d.on) l[d.k] = 1; else delete l[d.k];
      if (Object.keys(l).length) k[d.id] = l; else delete k[d.id];
      if (Object.keys(k).length > MAX_FAVORIS) throw new Refus("Tu as atteint 200 formations suivies.");
    }, suiviVide);
    return rep({ ok: true, suivi: complet(v) });
  },
  // Rappel personnel : ajout (sans id), modification ou suppression
  async rappel(st, { c }, d) {
    const titre = String(d.titre || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 120), neuf = aleatoire(6);
    const date = /^20\d\d-\d\d-\d\d$/.test(String(d.date || "")) && !isNaN(new Date(d.date)) ? d.date : "";
    if (!d.suppr && !titre) throw new Refus("Écris ce que tu dois faire.");
    const v = await modifier(st, "v/" + c.uid, x => {
      const p = x.p = x.p || [];
      if (d.suppr) { x.p = p.filter(r => r.id !== d.id); return; }
      const n = { t: titre, d: date, f: idOk(d.formation) ? d.formation : "", ok: d.fait ? 1 : 0 }, e = d.id && p.find(r => r.id === d.id);
      if (d.id && !e) throw new Refus("Ce rappel n'existe plus.");
      if (e) return Object.assign(e, n);
      if (p.length >= MAX_RAPPELS) throw new Refus("Tu as atteint 60 rappels. Supprimes-en un pour continuer.");
      p.push({ id: neuf, ...n });
    }, suiviVide);
    return rep({ ok: true, suivi: complet(v) });
  },
  // Lettres et textes de l'élève. Seul l'élève y accède : ils ne servent à rien d'autre.
  async lettres(st, { c }) {
    return rep({ ok: true, lettres: (await st.get("l/" + c.uid, { type: "json" })) || {} });
  },
  async lettre(st, { c }, d) {
    if (!idOk(d.id) || !ETATS_LETTRE.includes(d.statut)) throw new Refus("Lettre inconnue.");
    const t = String(d.texte || "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f]/g, "");
    if (t.length > MAX_TEXTE) throw new Refus("Ton texte dépasse 5 000 caractères.");
    let conflit = null, m = 0;
    const l = await modifier(st, "l/" + c.uid, x => {
      const a = Object.hasOwn(x, d.id) ? x[d.id] : null; conflit = null;
      // Texte modifié entre-temps sur un autre appareil : on n'écrase rien sans l'accord de l'élève
      if (a && a.t !== t && a.m !== d.m && !d.force) { conflit = a; return; }
      if (!t.trim() && !d.statut) { delete x[d.id]; m = 0; return; }
      m = Math.max(Date.now(), a ? a.m + 1 : 0); x[d.id] = { t, s: d.statut, m };
      if (Object.keys(x).length > MAX_LETTRES) throw new Refus("Tu as atteint 60 textes. Supprimes-en un pour continuer.");
    }, () => ({}));
    if (conflit) return rep({ ok: false, erreur: "Ce texte a été modifié sur un autre appareil.", conflit }, 409);
    return rep({ ok: true, m, lettres: resume(l) });
  },
  async parrainage(st, { c, cle }) {
    let code = c.parrain;
    if (!code) {
      const A = "abcdefghjkmnpqrstuvwxyz23456789", o = crypto.getRandomValues(new Uint8Array(8)), neuf = [...o].map(x => A[x % A.length]).join("");
      code = (await modifier(st, cle, x => { if (!x.parrain) x.parrain = neuf; })).parrain;
      await st.setJSON("p/" + code, { c: cle, uid: c.uid });
    }
    return rep({ ok: true, code, amis: c.amis || 0 });
  },
  async profil(st, { cle }, d) {
    const prenom = prenomPropre(d.prenom);
    if (!prenom) throw new Refus("Indique ton prénom.");
    await modifier(st, cle, x => { x.prenom = prenom; });
    return rep({ ok: true, prenom });
  },
  async motdepasse(st, { c, cle }, d) {
    mdpOk(d.nouveau);
    await controler(st, cle, c, "mdp", String(d.ancien || "").slice(0, 200), "Mot de passe actuel incorrect.");
    const mdp = await hacher(d.nouveau);
    const n = await modifier(st, cle, x => { x.mdp = mdp; x.v++; delete x.oubli; });
    return rep({ ok: true }, 200, await ouvrirSession(st, cle, n));
  },
  async supprimer(st, { c, cle }, d) {
    await controler(st, cle, c, "mdp", String(d.motdepasse || "").slice(0, 200), "Mot de passe incorrect.");
    for (const p of [`f/${c.uid}/`, `b/${c.uid}/`]) {
      const { blobs } = await st.list({ prefix: p });
      await Promise.all(blobs.map(b => st.delete(b.key)));
    }
    await st.delete("v/" + c.uid);
    await st.delete("l/" + c.uid);
    if (c.parrain) await st.delete("p/" + c.parrain);
    if (c.lien) await st.delete("m/" + sha(c.lien));
    await st.delete("q/a-conf-" + c.uid);
    await st.delete("q/a-0mdp-" + c.uid);
    await annulerAvis(st, c.email);
    if (c.oubli) await st.delete("o/" + c.oubli.h);
    await st.delete(cle); // les sessions et références restantes deviennent inutilisables
    return rep({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  },
};

export default async (req) => {
  try {
    // GET : contrôle de bon fonctionnement du stockage (écrit puis relit l'heure ; aucune donnée d'élève)
    if (req.method === "GET") {
      const st = magasin(), t = Date.now();
      await st.setJSON("etat", { t });
      const ok = ((await st.get("etat", { type: "json" })) || {}).t >= t;
      return Response.json({ ok }, { status: ok ? 200 : 500, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
    }
    // Requête venant d'un autre site : refusée
    const o = req.headers.get("origin");
    if (!o || new URL(o).host !== new URL(req.url).host) return rep({ ok: false, erreur: "Origine refusée." }, 403);
    const texte = await req.text();
    if (texte.length > 80000) throw new Refus("Requête trop longue.", 413);
    let d; try { d = JSON.parse(texte); } catch (e) { throw new Refus("Requête invalide."); }
    const st = magasin(), a = String((d && d.action) || "");
    if (Object.hasOwn(PUBLIQUES, a)) return await PUBLIQUES[a](st, d, req);
    if (!Object.hasOwn(PRIVEES, a)) throw new Refus("Action inconnue.");
    const s = await session(st, req);
    if (!s) return rep({ ok: false, erreur: "Connecte-toi pour continuer.", deconnecte: true }, 401, { "set-cookie": cookie("", 0) });
    return await PRIVEES[a](st, s, d);
  } catch (e) {
    if (e instanceof Refus) return rep({ ok: false, erreur: e.message }, e.status);
    console.log("Compte : erreur", e && e.message);
    return rep({ ok: false, erreur: "Service indisponible pour le moment. Réessaie dans quelques minutes." }, 500);
  }
};
