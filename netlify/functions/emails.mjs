// CapSup — /api/emails
// POST { phrase, action: "a-envoyer" | "echecs" } : appelé par le script Google du Gmail de CapSup (phrase = BILAN_TOKEN).
// GET  ?avis=<jeton chiffré> : bouton « programmer la demande d'avis », ouvert par Eloi depuis l'alerte « Bilan à relire ».
// GET  ?j=<jeton>&l=ok|dates|nouveautes : page « confirmer mon adresse » ou « me désabonner » ouverte depuis un email.
import { timingSafeEqual } from "node:crypto";
import { magasin, sha, modifier } from "../lib/comptes.mjs";
import { aEnvoyer, echec, prevoirAvis, lireLienAvis } from "../lib/emails.mjs";

export const config = { path: "/api/emails", method: ["GET", "POST"], rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] } };

const TEXTES = {
  ok: { t: "Confirmer ton adresse", s: "Tu recevras les emails que tu as choisis dans ton compte CapSup.", b: "Confirmer mon adresse", f: "C'est confirmé", fs: "Tu recevras uniquement les emails choisis dans ton compte." },
  dates: { t: "Arrêter les rappels Parcoursup", s: "Tu ne recevras plus les emails « Dates clés Parcoursup ».", b: "Ne plus recevoir ces emails", f: "C'est fait", fs: "Tu ne recevras plus ces emails. Tu peux les réactiver dans ton compte." },
  nouveautes: { t: "Arrêter les nouveautés CapSup", s: "Tu ne recevras plus les emails « Nouveautés CapSup ».", b: "Ne plus recevoir ces emails", f: "C'est fait", fs: "Tu ne recevras plus ces emails. Tu peux les réactiver dans ton compte." },
};
const page = (t, s, form = "", status = 200) => new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${t} · CapSup</title>
<style>@font-face{font-family:Outfit;src:url(/assets/fonts/outfit-latin-wght-normal.woff2) format("woff2");font-weight:100 900}@font-face{font-family:"Plus Jakarta Sans";src:url(/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2) format("woff2");font-weight:200 800}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f8f5ee;color:#1e232a;font:16px/1.5 "Plus Jakarta Sans",system-ui,sans-serif}main{max-width:420px;margin:24px 16px;background:#fff;border:1px solid #e7e0d2;border-radius:26px;padding:32px 28px}img{border-radius:50%}h1{font:700 1.6rem/1.2 Outfit,sans-serif;margin:16px 0 8px}p{color:#575d68;margin:0 0 20px}button,a.b{display:inline-block;background:#3b52d9;color:#fff;border:0;border-radius:999px;padding:13px 24px;font:600 1rem "Plus Jakarta Sans",sans-serif;cursor:pointer;text-decoration:none}</style></head>
<body><main><img src="/logo-capsup-1109.png" width="56" height="56" alt=""><h1>${t}</h1><p>${s}</p>${form}</main></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
const retour = '<a class="b" href="/#compte">Ouvrir mon espace</a>';

export default async (req) => {
  try {
    const u = new URL(req.url), type = req.headers.get("content-type") || "", st = magasin();
    // Script Google
    if (req.method === "POST" && !type.includes("form-urlencoded")) {
      const d = JSON.parse((await req.text()).slice(0, 200000) || "{}"), T = process.env.BILAN_TOKEN;
      if (!T || !timingSafeEqual(Buffer.from(sha(d.phrase || "")), Buffer.from(sha(T)))) {
        await new Promise(r => setTimeout(r, 1500));
        return Response.json({ ok: false, erreur: "phrase secrète incorrecte" }, { status: 403 });
      }
      if (d.action === "echecs") { for (const x of (d.liste || []).slice(0, 50)) await echec(st, x.id, x.ref); return Response.json({ ok: true }); }
      return Response.json({ ok: true, ...(await aEnvoyer(st, Math.min(20, Math.max(0, +d.max || 0)))) }, { headers: { "cache-control": "no-store" } });
    }
    // Liens des emails : un bouton à toucher, pour qu'un antivirus qui ouvre les liens ne valide rien à la place de l'élève
    const f = req.method === "POST" ? new URLSearchParams(await req.text()) : u.searchParams;
    if (f.has("avis")) {
      const x = process.env.BILAN_TOKEN ? lireLienAvis(f.get("avis")) : null, accueil = '<a class="b" href="/.netlify/functions/abonnes">Page Emails CapSup</a>';
      if (!x) return page("Lien non reconnu", "Ce lien n'est plus valable : il fonctionne pendant 30 jours.", accueil, 404);
      if (req.method === "GET") return page("Demander un avis", "À toucher seulement après avoir envoyé le bilan. La demande d'avis partira toute seule dans 3 jours.", `<form method="post"><input type="hidden" name="avis" value="${String(f.get("avis")).replace(/[^A-Za-z0-9_-]/g, "")}"><button>Programmer la demande d'avis</button></form>`);
      return await prevoirAvis(st, x.e, x.p) ? page("C'est programmé", "L'élève recevra la demande d'avis dans 3 jours.", accueil) : page("Déjà fait", "Une demande d'avis a déjà été prévue ou envoyée à cette adresse.", accueil);
    }
    const j = String(f.get("j") || ""), l = Object.hasOwn(TEXTES, f.get("l") || "") ? f.get("l") : "", T = TEXTES[l];
    const m = l && /^[A-Za-z0-9_-]{20,60}$/.test(j) ? await st.get("m/" + sha(j), { type: "json" }) : null;
    const c = m && await st.get(m.c, { type: "json" });
    if (!c || c.uid !== m.uid) return page("Lien non reconnu", "Ce lien n'est plus valable, ou le compte a été supprimé.", retour, 404);
    if (req.method === "GET") return page(T.t, T.s, `<form method="post"><input type="hidden" name="j" value="${j}"><input type="hidden" name="l" value="${l}"><button>${T.b}</button></form>`);
    const le = new Date().toISOString();
    await modifier(st, m.c, x => { if (l === "ok") x.verifie = x.verifie || le; else x.prefs[l] = { on: false, le }; });
    return page(T.f, T.fs, retour);
  } catch (e) {
    console.log("Emails : erreur", e && e.message);
    return page("Service indisponible", "Réessaie dans quelques minutes.", retour, 500);
  }
};
