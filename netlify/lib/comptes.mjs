// CapSup — stockage des comptes (Netlify Blobs, région Union européenne : Francfort).
// c/<sha256 email>  compte            s/<sha256 jeton>  session
// f/<uid>/<id>      formation favorite  b/<uid>/<id>    bilan enregistré
// v/<uid>           suivi des vœux (statut, note, étapes, tâches, rappels)   p/<code>  lien de parrainage
// l/<uid>           lettres et textes écrits par l'élève
// k/<date>-<hasard> coût d'un bilan (montants seulement, rien de personnel)
// o/<sha256 jeton>  lien « mot de passe oublié » (une heure, une seule fois)
// r/<sha256 réf.>   référence jointe au formulaire du bilan (rattache le bilan envoyé au compte connecté)
import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { promisify } from "node:util";
import { getStore, connectLambda } from "./blobs.mjs";

const scrypt = promisify(_scrypt);
export const JOUR = 86400e3;
// Lecture « forte » par défaut ; indisponible dans les fonctions v1 (connectLambda) : y passer false.
export const magasin = (forte = true) => getStore({ name: "comptes", region: "eu-central-1", ...(forte ? { consistency: "strong" } : {}) });
export { connectLambda };

export const sha = s => createHash("sha256").update(String(s)).digest("hex");
export const aleatoire = (n = 32) => randomBytes(n).toString("base64url");
export const normEmail = e => String(e || "").trim().toLowerCase();
export const cleCompte = email => "c/" + sha("compte:" + normEmail(email));

export async function hacher(secret, sel = randomBytes(16).toString("hex")) {
  const h = await scrypt(String(secret).normalize("NFKC"), sel, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return { sel, h: h.toString("hex") };
}
export async function verifier(secret, ref) {
  const { h } = await hacher(secret, ref.sel);
  const a = Buffer.from(h, "hex"), b = Buffer.from(ref.h, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

// Décode le contenu d'un lien #bilan/… et refuse tout ce qui n'a pas la forme d'un bilan CapSup.
export function decoderBilan(raw) {
  raw = String(raw || "");
  if (raw.length < 20 || raw.length > 60000 || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  try {
    const d = JSON.parse(inflateRawSync(Buffer.from(raw, "base64url"), { maxOutputLength: 400000 }).toString("utf8"));
    if (!d || !d.b || !Array.isArray(d.b.voies) || !d.b.voies.length) return null;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(d.d || "")) ? d.d : null;
    return { prenom: String(d.p || "").slice(0, 60), date, n: d.b.voies.length,
      voies: d.b.voies.slice().sort((x, y) => (x.rang || 0) - (y.rang || 0)).slice(0, 3).map(v => String(v.id || "").slice(0, 120)) };
  } catch (e) { return null; }
}

export async function ajouterBilan(st, uid, raw) {
  const infos = decoderBilan(raw);
  if (!infos) return null;
  const { blobs } = await st.list({ prefix: `b/${uid}/` });
  const id = sha(raw).slice(0, 24), cle = `b/${uid}/${id}`;
  if (blobs.some(b => b.key === cle)) return { id, ...infos, deja: true };
  if (blobs.length >= 30) return null;
  await st.setJSON(cle, { raw, ...infos, ajoute: new Date().toISOString() });
  return { id, ...infos };
}

// Appelée par la génération du bilan : la référence vient du formulaire envoyé par un élève connecté.
export async function rattacherBilan(ref, raw) {
  if (!/^[A-Za-z0-9_-]{30,80}$/.test(String(ref || ""))) return false;
  const st = magasin(false);
  const r = await st.get("r/" + sha(ref), { type: "json" });
  if (!r || r.exp < Date.now()) return false;
  const c = await st.get(r.c, { type: "json" });
  if (!c || c.uid !== r.uid) return false; // compte supprimé entre-temps
  return !!(await ajouterBilan(st, r.uid, raw));
}

// Écriture sans perte si deux requêtes modifient la même entrée en même temps.
export async function modifier(st, cle, fn, vide) {
  for (let i = 0; i < 5; i++) {
    const e = await st.getWithMetadata(cle, { type: "json" });
    if (!e && !vide) return null;
    const d = e ? e.data : vide();
    fn(d);
    const r = await st.setJSON(cle, d, e ? { onlyIfMatch: e.etag } : { onlyIfNew: true });
    if (r.modified) return d;
  }
  throw new Error("écriture concurrente");
}

// Coût de génération des bilans : montants et compteurs uniquement.
export async function noterCout(d) {
  const le = new Date().toISOString();
  await magasin(false).setJSON("k/" + le.slice(0, 10) + "-" + aleatoire(6), { le, ...d });
}
export async function couts(st) {
  const { blobs } = await st.list({ prefix: "k/" });
  const cles = blobs.map(b => b.key).sort().slice(-60), l = [];
  for (let i = 0; i < cles.length; i += 15) l.push(...await Promise.all(cles.slice(i, i + 15).map(k => st.get(k, { type: "json" }))));
  return l.filter(Boolean).reverse();
}
