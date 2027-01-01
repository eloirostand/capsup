/* CapSup v111 — comptes : favoris et suivi des vœux, bilans, invitations, abonnements. Parle à /api/compte (session dans un cookie non lisible ici).
   Les tâches Parcoursup, les rappels et les lettres sont dans plan-1260.js (écriture guidée : pas-1260.js), chargé à l'ouverture de l'espace.
   Sans compte, les favoris restent dans ce navigateur ; ils rejoignent le compte à l'inscription ou à la connexion. */
/* Icônes : invisibles tant que leur police n'est pas prête (sinon leur nom s'affiche en toutes lettres) */
if (document.fonts && document.fonts.load) document.fonts.load('24px "Material Symbols Outlined"').then(function (f) { if (f.length) document.documentElement.classList.add("cs-icones"); }, function () {});
else document.documentElement.classList.add("cs-icones");

(function () {
  "use strict";
  var LS = { fav: "cs_favoris", on: "cs_compte", raw: "cs_bilan_attente", ami: "cs_ami", deja: "cs_deja", inv: "cs_invit" };
  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ecrire(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
  function locaux() { try { var l = JSON.parse(lire(LS.fav) || "[]"); return Array.isArray(l) ? l.filter(function (x) { return typeof x === "string"; }) : []; } catch (e) { return []; } }

  function vierge() { return { f: {}, t: {}, k: {}, p: [] }; }
  var U = null, favs = locaux(), bilans = [], suivi = vierge(), lettres = {}, P = null, pret = !lire(LS.on), pre = {}, vue = null, nav = null, refus = {};
  // Lien « mot de passe oublié » reçu par email (/#mdp/…) : le jeton est retiré de l'adresse avant toute mesure d'audience
  var jetonMdp = null;
  function lienMdp() { var m = location.hash.match(/^#mdp\/([A-Za-z0-9_-]{40,60})$/); if (!m) return; jetonMdp = m[1]; location.replace("#compte"); if (vue) dessiner(); }
  lienMdp(); window.addEventListener("hashchange", lienMdp);
  var doux = function () { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };
  function dire() { window.dispatchEvent(new Event("cs-compte")); }

  function api(action, d, fin) { // fin : envoi en quittant la page
    return fetch("/api/compte", { method: "POST", keepalive: !!fin, credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.assign({ action: action }, d || {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j.ok) return j;
        if (j.deconnecte) fermer();
        var x = new Error(j.erreur || (r.status === 429 ? "Trop de demandes. Réessaie dans une minute." : "Service indisponible pour le moment. Réessaie dans quelques minutes.")); x.j = j; throw x;
      }); }, function () { throw new Error("Pas de connexion internet. Réessaie dans un instant."); });
  }
  function charger(j) { U = j.compte; favs = j.favoris || []; bilans = j.bilans || []; suivi = j.suivi || vierge(); lettres = j.lettres || {}; pret = true; ecrire(LS.on, "1"); ecrire(LS.deja, "1"); ecrire(LS.fav, null); dire(); }
  function fermer() { var avait = U; U = null; bilans = []; suivi = vierge(); lettres = {}; favs = locaux(); pret = true; ecrire(LS.on, null); dire(); if (avait && vue) accueil(); }
  function deposerAttente() { var r = null; try { r = sessionStorage.getItem(LS.raw); sessionStorage.removeItem(LS.raw); } catch (e) {} return r ? C.ajouterBilan(r) : Promise.resolve(); }

  var C = window.csCompte = {
    compte: function () { return U; },
    estFavori: function (id) { return favs.indexOf(id) >= 0; },
    basculer: function (id) {
      var on = favs.indexOf(id) < 0;
      favs = on ? favs.concat(id) : favs.filter(function (x) { return x !== id; });
      if (!on) { delete suivi.f[id]; delete suivi.k[id]; }
      if (!U) { ecrire(LS.fav, JSON.stringify(favs)); if (on) bulle("Ajoutée à tes favoris, sur cet appareil", "Créer mon compte", "compte"); else bulle("Retirée de tes favoris"); dire(); return; }
      bulle(on ? "Ajoutée à tes favoris" : "Retirée de tes favoris", on ? "Voir" : null, "compte"); dire();
      api("favori", { id: id, on: on }).catch(function (e) {
        favs = on ? favs.filter(function (x) { return x !== id; }) : favs.concat(id); bulle(e.message); dire();
      });
    },
    aBilan: function (raw) { return bilans.some(function (b) { return b.raw === raw; }); },
    ajouterBilan: function (raw) {
      if (refus[raw]) return Promise.resolve(); refus[raw] = 1;
      return api("bilan-ajouter", { raw: raw }).then(charger, function (e) { bulle(e.message); });
    },
    apres: function (raw) { try { sessionStorage.setItem(LS.raw, raw); } catch (e) {} },
    // Barre du haut : ouvre tout de suite la création du compte, ou la connexion
    ouvrir: function (login) {
      if (!U) mesurer(login ? "connexion-ouverte" : "invitation-acceptee", { ou: "barre" });
      if (U || !vue) return versCompte("", login);
      pre = login ? { direct: 1, login: 1 } : { direct: 1 }; dessiner(); window.scrollTo({ top: 0, behavior: "instant" });
    },
    preremplir: function (p, m) { pre = { prenom: p || "", email: m || "" }; },
    reference: function () { return U ? api("bilan-reference").then(function (j) { return j.ref; }, function () { return ""; }) : Promise.resolve(""); },
    monter: function (el, n) {
      vue = el; nav = n; var o = document.querySelector(".cs-bulle"); if (o) o.remove(); dessiner();
      return function () { if (P) P.quitter(); if (vue === el) vue = null; };
    },
    vitrine: vitrine,
    vitrineBilan: vitrineBilan,
    garderBilan: garderBilan,
    // Bouton « garder mon bilan » de l'email (/?garder=1#bilan/…) : création du compte, ou simple lecture si l'élève est connecté
    depuisEmail: function (raw, p) {
      if (!pret || !/[?&]garder=1\b/.test(location.search)) return;
      history.replaceState(history.state, "", location.pathname + location.hash);
      if (!U) garderBilan(raw, p, "email");
    },
    monterListe: function (el, n) {
      var f = function () { listePartagee(el, n); }; f(); window.addEventListener("hashchange", f);
      return function () { window.removeEventListener("hashchange", f); };
    }
  };

  /* ---------- petits outils ---------- */
  function h(t, a) {
    var e = document.createElement(t), k, i;
    for (k in a || {}) { if (a[k] == null || a[k] === false) continue; if (k === "on") for (i in a.on) e.addEventListener(i, a.on[i]); else if (k === "cls") e.className = a[k]; else e.setAttribute(k, a[k] === true ? "" : a[k]); }
    for (i = 2; i < arguments.length; i++) (Array.isArray(arguments[i]) ? arguments[i] : [arguments[i]]).forEach(function (c) { if (c != null && c !== false) e.appendChild(typeof c === "object" ? c : document.createTextNode(c)); });
    return e;
  }
  function ic(n, c) { return h("span", { cls: "material-symbols-outlined" + (c ? " " + c : ""), "aria-hidden": "true" }, n); }
  function svg(s, c) { var d = h("div", { cls: c || "", "aria-hidden": "true" }); d.innerHTML = s; return d; } // dessins fixes uniquement
  function btn(t, f, c, i) { return h("button", { type: "button", cls: "cpt-btn " + (c || ""), on: { click: f } }, i ? ic(i) : null, h("span", null, t)); }
  function dateFr(d) { d = new Date(String(d).length === 10 ? d + "T12:00:00" : d); return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); }
  function pose(e, foc) { vue.replaceChildren(e); if (foc) { var f = e.querySelector(foc); if (f) f.focus({ preventScroll: true }); } }
  var tb;
  function bulle(txt, act, page) {
    var o = document.querySelector(".cs-bulle"); if (o) o.remove(); clearTimeout(tb);
    var b = h("div", { cls: "cs-bulle", role: "status" }, h("span", null, txt), act ? h("button", { type: "button", on: { click: function () { b.remove(); location.hash = page; } } }, act) : null);
    document.body.appendChild(b); tb = setTimeout(function () { b.remove(); }, act ? 5000 : 2600);
  }

  /* ---------- décor : un chemin qui se trace vers un drapeau ---------- */
  var DECOR = '<svg viewBox="0 0 420 460" fill="none"><defs><linearGradient id="cpg" x1="40" y1="430" x2="360" y2="60" gradientUnits="userSpaceOnUse"><stop stop-color="#3b52d9"/><stop offset=".55" stop-color="#4f46e5"/><stop offset="1" stop-color="#e07a12"/></linearGradient></defs>'
    + '<path d="M60 420C60 330 210 350 210 270S90 220 120 150 270 130 330 72" stroke="#e7e0d2" stroke-width="10" stroke-linecap="round"/>'
    + '<path class="dc-l" pathLength="1" d="M60 420C60 330 210 350 210 270S90 220 120 150 270 130 330 72" stroke="url(#cpg)" stroke-width="10" stroke-linecap="round"/>'
    + '<g class="dc-f"><path d="M330 72V22" stroke="#141B33" stroke-width="5" stroke-linecap="round"/><path class="dc-v" d="M332 24h44l-12 13 12 13h-44Z" fill="#e07a12"/></g>'
    + '<g class="dc-p" style="--d:.1s"><circle cx="60" cy="420" r="13" fill="#fff" stroke="#3b52d9" stroke-width="6"/></g></svg>';
  function decor() {
    function c(cls, i, t, s) { return h("div", { cls: "dc-c " + cls }, h("span", { cls: "dc-i" }, ic(i)), h("div", null, h("strong", null, t), h("span", null, s))); }
    return h("div", { cls: "dc", "aria-hidden": "true" }, svg(DECOR, "dc-s"), c("dc-1", "favorite", "Mes vœux", "Statut et notes, un par un"), c("dc-2", "assignment", "Mes bilans", "Relis-les quand tu veux"), c("dc-3", "event", "Mes échéances", "Les dates Parcoursup 2027"));
  }
  // Venu d'un bilan : on rappelle qu'il sera rangé dans le compte
  function cadre(contenu) { var a = null; try { a = sessionStorage.getItem(LS.raw); } catch (e) {} return h("div", { cls: "cpt-porte" }, decor(), h("div", { cls: "cpt-carte" }, a ? h("p", { cls: "inv-sur cpt-garde" }, ic("bookmark_added"), "Ton bilan se rangera ici tout seul") : null, contenu)); }

  /* ---------- invitation à créer un compte : encadré et section de l'accueil ---------- */
  function mesurer(n, d) { try { if (window.umami && umami.track) umami.track(n, d); } catch (e) {} }
  // icône, titre, détail, couleur. L'encadré montre les 3 premiers, l'accueil les montre tous.
  var ATOUTS = [["fact_check", "Tes tâches, vœu par vœu", "Quoi faire et avant quelle date, les plus urgentes en premier.", 0], ["edit_note", "Tes lettres de motivation", "Écris-les pas à pas, avec des conseils et des exemples.", 2], ["event", "Tes dates et tes rappels", "Compte à rebours, portes ouvertes, oraux, et des emails au choix.", 1],
    ["favorite", "Tes vœux suivis", "Un statut et une note privée pour chacun.", 0], ["assignment", "Tes bilans gardés", "Relis-les quand tu veux, sur tous tes appareils.", 2], ["group", "Ta liste à montrer", "Un lien pour tes proches, sans tes notes ni tes lettres.", 3]];
  var ATOUTS_BILAN = [["assignment", "Ton bilan toujours là", "Relis-le quand tu veux, sur tous tes appareils, même sans l'email.", 2], ["fact_check", "Tes tâches, vœu par vœu", "Ajoute une formation à tes favoris : tu vois quoi faire et avant quelle date.", 0], ["edit_note", "Tes lettres de motivation", "Écris-les pas à pas, avec des conseils et des exemples.", 2],
    ["event", "Tes dates et tes rappels", "Compte à rebours Parcoursup, et des emails si tu le choisis.", 1], ["group", "Ta liste à montrer", "Un lien pour tes proches, sans tes notes ni tes lettres.", 3]];
  function atouts(n, L) { return h("ul", { cls: "inv-at" }, (L || ATOUTS).slice(0, n).map(function (a, i) { return h("li", { style: "--i:" + i }, h("span", { cls: "inv-i inv-i" + a[3] }, ic(a[0])), h("div", null, h("strong", null, a[1]), h("span", null, a[2]))); })); }
  // Aperçu animé de l'espace : un exemple, sans donnée réelle
  function apercu() {
    var j = new Date().toLocaleDateString("sv-SE"), p = DATES.filter(function (x) { return x[0] >= j; })[0], n = p && Math.round((new Date(p[0] + "T12:00:00") - new Date(j + "T12:00:00")) / 864e5);
    function ligne(i, t, s, a, b) { return h("div", { cls: "inv-l", style: "--i:" + i }, h("span", { cls: "inv-co" }, ic("favorite")), h("div", null, h("strong", null, t), h("span", null, s)), h("span", { cls: "inv-st" }, h("i", { cls: "inv-" + a[0] }, a[1]), b ? h("i", { cls: "inv-b inv-" + b[0] }, b[1]) : null)); }
    return h("div", { cls: "inv-ap", "aria-hidden": "true" },
      h("div", { cls: "inv-c" }, h("div", { cls: "inv-h" }, h("span", { cls: "inv-av" }, "L"), h("div", null, h("strong", null, "Salut Léa"), h("span", null, "Exemple d'espace CapSup")), p ? h("span", { cls: "inv-j" }, n ? "J-" + n : "Jour J") : null),
        ligne(0, "Licence Droit", "Paris-Panthéon-Assas", ["v", "Vœu prévu"], ["ok", "Confirmé"]), ligne(1, "CPGE ECG", "Lycée Henri-IV", ["o", "Lettre en cours"], ["ok", "Lettre relue"]), ligne(2, "Licence de droit", "Lyon 3", ["e", "À étudier"], ["v", "Vœu prévu"]),
        h("div", { cls: "inv-pr" }, h("span", null, "Tâches Parcoursup"), h("b", null, h("i")))),
      h("div", { cls: "inv-fl" }, h("span", { cls: "inv-i inv-i2" }, ic("edit_note")), h("div", null, h("strong", null, "Ta lettre"), h("span", null, "Enregistrée toute seule"))));
  }
  function deg(t) { var i = t.lastIndexOf(" "); return [t.slice(0, i + 1), h("span", { cls: "cs-deg" }, t.slice(i + 1))]; }
  function versCompte(p, login) { pre = login ? { direct: 1, login: 1 } : p ? { prenom: p } : { direct: 1 }; if (location.pathname === "/") { location.hash = "compte"; setTimeout(function () { window.scrollTo({ top: 0, behavior: "instant" }); }, 60); } else { try { sessionStorage.setItem("cs_pre", JSON.stringify(pre)); } catch (e) {} location.href = "/#compte"; } }
  try { pre = JSON.parse(sessionStorage.getItem("cs_pre") || "{}"); sessionStorage.removeItem("cs_pre"); } catch (e) {}

  function vitrine(el) {
    function f() {
      if (U || lire(LS.on)) return el.replaceChildren();
      if (el.firstChild) return;
      el.replaceChildren(h("section", { cls: "inv-v", "aria-labelledby": "inv-v-t" }, h("div", { cls: "inv-v-c" }, apercu(), h("div", { cls: "inv-v-t" },
        h("p", { cls: "inv-sur" }, "Nouveau"), h("h2", { id: "inv-v-t" }, deg("Ton espace CapSup")), h("p", { cls: "inv-so" }, "Un compte gratuit pour préparer Parcoursup, de la première idée à la confirmation de tes vœux."), atouts(6),
        h("div", { cls: "inv-ac" }, btn("Créer mon compte", function () { mesurer("invitation-acceptee", { ou: "accueil" }); versCompte(); }, "cpt-p", "person_add"), h("button", { type: "button", cls: "inv-lien", on: { click: function () { versCompte("", true); } } }, "J'ai déjà un compte"))))));
    }
    f(); window.addEventListener("cs-compte", f);
    return function () { window.removeEventListener("cs-compte", f); };
  }

  /* ---------- page du bilan : le garder dans un compte ---------- */
  function garderBilan(raw, p, ou, login) { C.apres(raw); mesurer("invitation-acceptee", { ou: ou }); versCompte(p, login); }
  // Aperçu avec les vraies formations du bilan affiché ; F : fiches des formations proposées
  function apercuBilan(p, F) {
    return h("div", { cls: "inv-ap", "aria-hidden": "true" },
      h("div", { cls: "inv-c" }, h("div", { cls: "inv-h" }, h("span", { cls: "inv-av" }, p ? p.slice(0, 1).toUpperCase() : ic("person")), h("div", null, h("strong", null, p ? "Bilan de " + p : "Ton bilan"), h("span", null, F.length + (F.length > 1 ? " formations proposées" : " formation proposée")))),
        F.slice(0, 3).map(function (f, i) { return h("div", { cls: "inv-l", style: "--i:" + i }, h("div", null, h("strong", null, f.name), h("span", null, f.university)), h("span", { cls: "inv-st" }, h("i", { cls: "inv-e" }, "Dans l'email"), h("i", { cls: "inv-b inv-ok" }, "Gardée"))); }),
        F.length > 3 ? h("p", { cls: "inv-pr" }, "Et " + (F.length - 3) + (F.length > 4 ? " autres" : " autre")) : null),
      h("div", { cls: "inv-fl" }, h("span", { cls: "inv-i inv-i2" }, ic("edit_note")), h("div", null, h("strong", null, "Et ensuite, ta lettre"), h("span", null, "Étape par étape"))));
  }
  function vitrineBilan(el, raw, p, F) {
    function f() {
      if (U || !pret) return el.replaceChildren();
      if (el.firstChild) return;
      el.replaceChildren(h("section", { cls: "inv-v inv-bil", "aria-labelledby": "inv-b-t" }, h("div", { cls: "inv-v-c" }, apercuBilan(p, F), h("div", { cls: "inv-v-t" },
        h("p", { cls: "inv-sur" }, "Compte gratuit"), h("h2", { id: "inv-b-t" }, "Garde ton bilan, ", h("span", { cls: "cs-deg" }, "et passe à la suite")), h("p", { cls: "inv-so" }, "Pour l'instant, il n'existe que dans ton email. Avec un compte, tu le retrouves partout et tu prépares tes vœux au même endroit."), atouts(5, ATOUTS_BILAN),
        h("div", { cls: "inv-ac" }, btn("Garder mon bilan", function () { garderBilan(raw, p, "bilan"); }, "cpt-p", "bookmark_add"), h("button", { type: "button", cls: "inv-lien", on: { click: function () { garderBilan(raw, "", "bilan", true); } } }, "J'ai déjà un compte"))))));
    }
    f(); window.addEventListener("cs-compte", f);
    return function () { window.removeEventListener("cs-compte", f); };
  }

  function inviter() {
    if (document.querySelector("dialog.inv")) return;
    var n = favs.length, fic = /^#formation\//.test(location.hash) || /^\/formations\/./.test(location.pathname), ctx = n ? "favoris" : fic ? "fiche" : "visite", oui = false;
    var T = { favoris: [n > 1 ? "Garde tes " + n + " favoris" : "Garde ton favori", n > 1 ? "Ils ne sont enregistrés que sur cet appareil. Avec un compte, tu les retrouves partout, avec les tâches de chaque vœu." : "Il n'est enregistré que sur cet appareil. Avec un compte, tu le retrouves partout, avec ses tâches Parcoursup."],
      fiche: ["Une formation te plaît ? Garde-la", "Avec un compte gratuit, tu vois quoi faire pour en faire un vœu, et tu y prépares ta lettre."], visite: ["Ton orientation, réunie au même endroit", "Tes vœux, tes tâches Parcoursup, tes lettres et tes bilans dans un espace gratuit."] }[ctx];
    if (ctx === "visite") T[2] = [T[0].slice(0, 17), h("span", { cls: "cs-deg" }, "réunie au même endroit")];
    var i = h("input", { cls: "cpt-in", name: "prenom", type: "text", maxlength: 40, autocomplete: "given-name", placeholder: "Ton prénom", "aria-label": "Ton prénom" });
    var d = h("dialog", { cls: "inv", "aria-labelledby": "inv-t" }, h("div", { cls: "inv-g" }, apercu()),
      h("div", { cls: "inv-d" }, h("h2", { id: "inv-t", tabindex: "-1", autofocus: true }, T[2] || deg(T[0])), h("p", { cls: "inv-so" }, T[1]), atouts(3),
        h("form", { cls: "inv-f", novalidate: true, on: { submit: function (ev) { ev.preventDefault(); oui = true; mesurer("invitation-acceptee", { ou: ctx }); d.close(); versCompte(i.value.trim()); } } }, i, h("button", { type: "submit", cls: "cpt-btn cpt-p" }, h("span", null, "Créer mon compte"), ic("arrow_forward"))),
        h("p", { cls: "inv-pt" }, "Gratuit, sans carte bancaire. ", h("button", { type: "button", cls: "inv-lien", on: { click: function () { oui = true; d.close(); versCompte("", true); } } }, "J'ai déjà un compte"))),
      h("button", { type: "button", cls: "inv-x", "aria-label": "Fermer", on: { click: function () { d.close(); } } }, ic("close")));
    d.addEventListener("click", function (ev) { if (ev.target === d) d.close(); }); // clic à côté
    d.addEventListener("close", function () { document.documentElement.classList.remove("inv-on"); d.remove(); if (!oui) mesurer("invitation-fermee", { ou: ctx }); });
    var v = vuInvit(); ecrire(LS.inv, JSON.stringify({ n: v.n + 1, t: Date.now() }));
    document.body.appendChild(d); document.documentElement.classList.add("inv-on"); d.showModal(); mesurer("invitation-affichee", { ou: ctx });
  }
  function vuInvit() { try { var v = JSON.parse(lire(LS.inv) || "{}"); return { n: +v.n || 0, t: +v.t || 0 }; } catch (e) { return { n: 0, t: 0 }; } }
  // Au bon moment seulement : 12 s de visite et un premier geste, ou un 2e favori. Jamais pendant le bilan, une saisie ou une fenêtre ouverte.
  // Fermée : pas avant 14 jours, puis 30, et 3 fois au plus.
  (function () {
    if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
    var s = 0, geste = false, g = function () { geste = true; }, depart = favs.length;
    ["scroll", "pointerdown", "keydown"].forEach(function (x) { window.addEventListener(x, g, { passive: true, once: true }); });
    var t = setInterval(function () {
      if (U || lire(LS.on) || lire(LS.deja)) return clearInterval(t);
      if (document.hidden) return; s++;
      var v = vuInvit(); if (v.n >= 3 || (v.n && Date.now() - v.t < (v.n > 1 ? 30 : 14) * 864e5)) return clearInterval(t);
      if (!(s >= 12 && geste) && !(favs.length >= 2 && favs.length > depart)) return;
      if (/^#(compte|liste|bilan|mon-bilan|avis|contact|mentions-legales|politique-de-confidentialite|charte-de-neutralite)/.test(location.hash) || /^\/avis/.test(location.pathname) || document.body.classList.contains("g-ecrit")) return;
      var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || document.querySelector('[role="dialog"],dialog[open],header [aria-expanded="true"],.cs-bulle')) return;
      inviter();
    }, 1000);
  })();

  /* ---------- entrée ---------- */
  function dessiner() { if (!vue) return; if (jetonMdp) { if (!vue.querySelector("#cpt-mdp")) nouveauMdp(); return; } if (!pret) return pose(h("div", { cls: "cpt-att" }, h("span", { cls: "cpt-rond" }), "Ouverture de ton espace…")); U ? espace() : accueil(); }
  function accueil() {
    if (!vue) return;
    if (pre.email || pre.prenom || pre.direct) return pre.login ? connecter() : inscrire();
    var n = favs.length;
    pose(cadre(h("div", { cls: "cpt-ecran" },
      h("img", { src: "/logo-capsup-1109.png", alt: "", width: 64, height: 64, cls: "cpt-logo" }),
      h("h1", null, "Ton espace ", h("span", { cls: "cpt-deg" }, "CapSup")),
      h("p", { cls: "cpt-sous" }, n ? "Tu as " + n + (n > 1 ? " favoris" : " favori") + " sur cet appareil. Crée ton compte pour " + (n > 1 ? "les" : "le") + " retrouver partout et suivre tes tâches Parcoursup." : "Tes vœux, tes tâches Parcoursup, tes lettres de motivation et tes bilans au même endroit. Gratuit."),
      btn("Créer mon compte", inscrire, "cpt-p", "person_add"), btn("Me connecter", connecter, "cpt-s", "login"))));
  }
  function champ(o) {
    var i = h("input", Object.assign({ cls: "cpt-in", id: "cpt-" + o.name, "aria-describedby": "cpt-err" }, o));
    var oeil = o.type === "password" ? h("button", { type: "button", cls: "cpt-oeil", "aria-label": "Afficher le mot de passe", on: { click: function () { var v = i.type === "password"; i.type = v ? "text" : "password"; oeil.firstChild.textContent = v ? "visibility_off" : "visibility"; oeil.setAttribute("aria-label", v ? "Masquer le mot de passe" : "Afficher le mot de passe"); i.focus(); } } }, ic("visibility")) : null;
    return h("div", { cls: "cpt-champ" }, i, oeil);
  }
  function coche(id, txt, on) { return h("label", { cls: "cpt-coche" }, h("input", { type: "checkbox", id: id, checked: on }), h("span", { cls: "cpt-case" }, svg('<svg viewBox="0 0 24 24"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>')), h("span", null, txt)); }
  function secouer(form, msg) { var e = form.querySelector(".cpt-err"); e.textContent = msg; form.classList.remove("cpt-non"); void form.offsetWidth; form.classList.add("cpt-non"); }
  function occupe(form, oui) { var b = form.querySelector("[type=submit]"); b.disabled = oui; b.classList.toggle("cpt-charge", oui); }

  /* ---------- inscription : une question par écran ---------- */
  function inscrire() {
    var d = { prenom: pre.prenom || "", email: pre.email || "", motdepasse: "", accord: false, dates: false, nouveautes: false }, e = 0;
    var ETAPES = [
      { t: "Comment tu t'appelles ?", s: "Ton prénom suffit.", c: function () { return champ({ name: "prenom", type: "text", maxlength: 40, autocomplete: "given-name", placeholder: "Ton prénom", "aria-label": "Prénom", value: d.prenom }); },
        v: function (f) { d.prenom = f.prenom.value.trim(); return d.prenom ? null : "Indique ton prénom."; } },
      { t: function () { return "Salut " + d.prenom + " ! Ton email ?"; }, s: "Utilise la même adresse que pour ton bilan si tu en as fait un.", c: function () { return champ({ name: "email", type: "email", maxlength: 160, autocomplete: "email", inputmode: "email", placeholder: "prenom.nom@gmail.com", "aria-label": "Adresse email", value: d.email }); },
        v: function (f) { d.email = f.email.value.trim(); return window.csVerifEmail ? window.csVerifEmail(d.email).then(function (r) { return r.ok ? null : r.msg; }) : null; } },
      { t: "Choisis un mot de passe", s: "8 caractères minimum. Une petite phrase, c'est facile à retenir.", c: function () {
          var c = champ({ name: "mdp", type: "password", maxlength: 200, autocomplete: "new-password", placeholder: "Mot de passe", "aria-label": "Mot de passe", value: d.motdepasse }), j = h("div", { cls: "cpt-force", "aria-live": "polite" }, h("i"), h("i"), h("i"), h("i"), h("span", null, "")), i = c.querySelector("input");
          i.addEventListener("input", function () { var v = i.value, n = v.length < 8 ? (v ? 1 : 0) : v.length >= 14 ? 4 : v.length >= 10 || /[^a-z]/i.test(v) && /[a-z]/i.test(v) ? 3 : 2; j.dataset.n = n; j.lastChild.textContent = ["", "Trop court", "Correct", "Bien", "Solide"][n]; });
          return h("div", null, c, j); },
        v: function (f) { d.motdepasse = f.mdp.value; return d.motdepasse.length >= 8 ? null : "Encore " + (8 - d.motdepasse.length) + " caractère" + (8 - d.motdepasse.length > 1 ? "s" : "") + "."; } },
      { t: "Dernière étape", s: "Les emails sont facultatifs et tu peux changer d'avis quand tu veux.", c: function () {
          return h("div", { cls: "cpt-coches" }, coche("cpt-dates", "M'écrire pour les dates clés Parcoursup", d.dates), coche("cpt-nouv", "M'écrire pour les nouveautés CapSup", d.nouveautes),
            coche("cpt-ok", h("span", null, "J'ai 15 ans ou plus, ou l'accord d'un parent, et j'accepte la ", h("a", { href: "#politique-de-confidentialite", target: "_blank", rel: "noopener" }, "politique de confidentialité"), "."), d.accord)); },
        v: function (f) { d.dates = f["cpt-dates"].checked; d.nouveautes = f["cpt-nouv"].checked; d.accord = f["cpt-ok"].checked; return d.accord ? null : "Coche la dernière case pour créer ton compte."; } }
    ];
    var pts = h("div", { cls: "cpt-pts", role: "progressbar", "aria-valuemin": 1, "aria-valuemax": ETAPES.length, "aria-label": "Étape" }, h("i", { cls: "cpt-pts-l" }), ETAPES.map(function () { return h("b"); }));
    var zone = h("div", { cls: "cpt-zone" });
    pose(cadre(h("div", null, pts, zone)));
    function aller(n, sens) {
      e = n; var E = ETAPES[n], dern = n === ETAPES.length - 1;
      pts.style.setProperty("--p", n / (ETAPES.length - 1)); pts.setAttribute("aria-valuenow", n + 1);
      pts.querySelectorAll("b").forEach(function (b, i) { b.className = i < n ? "fait" : i === n ? "ici" : ""; });
      var f = h("form", { cls: "cpt-ecran cpt-g " + (sens < 0 ? "cpt-dg" : "cpt-dd"), novalidate: true, on: { submit: function (ev) {
        ev.preventDefault(); if (f.dataset.o) return; f.dataset.o = "1"; f.querySelector(".cpt-err").textContent = ""; occupe(f, true);
        Promise.resolve(E.v(f.elements)).then(function (err) {
          if (err) throw new Error(err);
          if (!dern) return aller(n + 1, 1);
          return api("inscription", { prenom: d.prenom, email: d.email, motdepasse: d.motdepasse, accord: d.accord, prefs: { dates: d.dates, nouveautes: d.nouveautes }, favoris: locaux(), parrain: ami() })
            .then(function (j) { pre = {}; try { sessionStorage.removeItem(LS.ami); } catch (e) {} charger(j); mesurer("compte-cree"); deposerAttente(); reussite("Bienvenue, " + j.compte.prenom + " !", espace); });
        }).catch(function (x) { delete f.dataset.o; occupe(f, false); secouer(f, x.message); });
      } } },
        h("h1", { cls: "cpt-q" }, typeof E.t === "function" ? E.t() : E.t), h("p", { cls: "cpt-sous" }, E.s), E.c(), h("p", { cls: "cpt-err", id: "cpt-err", role: "alert" }),
        h("div", { cls: "cpt-act" }, h("button", { type: "button", cls: "cpt-ret", "aria-label": "Étape précédente", on: { click: function () { n ? aller(n - 1, -1) : (pre = {}, accueil()); } } }, ic("arrow_back")),
          h("button", { type: "submit", cls: "cpt-btn cpt-p" }, h("span", null, dern ? "Créer mon compte" : "Continuer"), ic(dern ? "check" : "arrow_forward"))),
        n === 0 ? h("p", { cls: "cpt-alt" }, "Déjà un compte ? ", h("button", { type: "button", on: { click: connecter } }, "Me connecter")) : null);
      zone.replaceChildren(f); var i = f.querySelector("input"); if (i && !dern) i.focus({ preventScroll: true });
    }
    aller(pre.prenom && !pre.email ? 1 : 0, 1); // prénom déjà donné dans l'invitation : on passe à l'email
  }

  /* ---------- connexion et mot de passe oublié ---------- */
  function formulaire(o) {
    var f = h("form", { cls: "cpt-ecran cpt-g cpt-dd", novalidate: true, on: { submit: function (ev) {
      ev.preventDefault(); if (f.dataset.o) return; f.dataset.o = "1"; f.querySelector(".cpt-err").textContent = ""; occupe(f, true);
      o.envoi(f.elements).catch(function (x) { delete f.dataset.o; occupe(f, false); secouer(f, x.message); });
    } } }, h("h1", { cls: "cpt-q" }, o.t), h("p", { cls: "cpt-sous" }, o.s), o.champs, h("p", { cls: "cpt-err", id: "cpt-err", role: "alert" }),
      h("div", { cls: "cpt-act" }, h("button", { type: "button", cls: "cpt-ret", "aria-label": "Retour", on: { click: o.retour } }, ic("arrow_back")), h("button", { type: "submit", cls: "cpt-btn cpt-p" }, h("span", null, o.b), ic("arrow_forward"))), o.bas);
    pose(cadre(f), "input");
  }
  function connecter() {
    pre = {};
    formulaire({ t: "Content de te revoir", s: "Connecte-toi pour retrouver ton espace.", b: "Me connecter", retour: accueil,
      champs: [champ({ name: "email", type: "email", autocomplete: "username", placeholder: "Adresse email", "aria-label": "Adresse email" }), champ({ name: "mdp", type: "password", autocomplete: "current-password", placeholder: "Mot de passe", "aria-label": "Mot de passe" })],
      bas: h("p", { cls: "cpt-alt" }, h("button", { type: "button", on: { click: function () { oubli(vue.querySelector("#cpt-email").value); } } }, "Mot de passe oublié ?"), " · ", h("button", { type: "button", on: { click: inscrire } }, "Créer un compte")),
      envoi: function (f) { return api("connexion", { email: f.email.value, motdepasse: f.mdp.value, favoris: locaux() }).then(function (j) { charger(j); deposerAttente(); reussite("Salut " + j.compte.prenom + " !", espace); }); } });
  }
  function oubli(email) {
    formulaire({ t: "Mot de passe oublié ?", s: "Donne l'adresse de ton compte : nous t'envoyons un lien pour en choisir un nouveau.", b: "Recevoir le lien", retour: connecter,
      champs: [champ({ name: "email", type: "email", maxlength: 160, autocomplete: "username", inputmode: "email", placeholder: "Adresse email", "aria-label": "Adresse email", value: email || "" })],
      envoi: function (f) { var m = f.email.value.trim(); return api("oubli", { email: m }).then(function () { lienEnvoye(m); }); } });
  }
  function lienEnvoye(email) {
    var re = btn("Renvoyer l'email", function () { re.disabled = true; api("oubli", { email: email }).then(function () { bulle("C'est noté : un nouvel email part au plus toutes les 2 minutes"); }, function (x) { bulle(x.message); }).then(function () { re.disabled = false; }); }, "cpt-s", "mark_email_unread");
    pose(cadre(h("div", { cls: "cpt-ecran cpt-g cpt-dd" }, h("span", { cls: "cpt-cle" }, ic("mark_email_unread")), h("h1", { cls: "cpt-q" }, "Regarde tes emails"),
      h("p", { cls: "cpt-sous" }, "Si un compte existe avec ", h("strong", null, email), ", le lien arrive en une dizaine de minutes. Il marche une seule fois, pendant une heure."),
      h("p", { cls: "cpt-sous" }, "Rien reçu ? Regarde tes spams et vérifie l'adresse."),
      btn("Retour à la connexion", connecter, "cpt-p", "login"), re)));
  }
  function nouveauMdp() {
    formulaire({ t: "Choisis un nouveau mot de passe", s: "8 caractères minimum. Tes autres appareils seront déconnectés.", b: "Enregistrer", retour: function () { jetonMdp = null; dessiner(); },
      champs: [champ({ name: "mdp", type: "password", maxlength: 200, autocomplete: "new-password", placeholder: "Nouveau mot de passe", "aria-label": "Nouveau mot de passe" })],
      bas: h("p", { cls: "cpt-alt" }, h("button", { type: "button", on: { click: function () { jetonMdp = null; oubli(U ? U.email : ""); } } }, "Demander un nouveau lien")),
      envoi: function (f) {
        if (f.mdp.value.length < 8) return Promise.reject(new Error("Ton mot de passe doit faire au moins 8 caractères."));
        return api("nouveau-mdp", { jeton: jetonMdp, motdepasse: f.mdp.value }).then(function (j) { jetonMdp = null; pre = {}; charger(j); deposerAttente(); reussite("Mot de passe changé", espace); });
      } });
  }

  /* ---------- animation de réussite ---------- */
  function reussite(txt, suite) {
    var o = h("div", { cls: "cpt-fx", role: "status" }, h("div", { cls: "cpt-fx-c" }, svg('<svg viewBox="0 0 24 24"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>', "cpt-fx-r"), h("p", null, txt)));
    if (!doux()) { var co = ["#3b52d9", "#e07a12", "#FFB020", "#4f46e5", "#22a06b"], r = o.querySelector(".cpt-fx-r"); for (var i = 0; i < 26; i++) { var a = i / 26 * 6.283, l = 110 + (i * 37 % 90); r.appendChild(h("i", { style: "--x:" + Math.round(Math.cos(a) * l) + "px;--y:" + Math.round(Math.sin(a) * l) + "px;--r:" + (i * 83 % 360) + "deg;background:" + co[i % 5] })); } }
    document.body.appendChild(o); setTimeout(function () { if (vue) suite(); }, 750); setTimeout(function () { o.remove(); }, 1500);
  }

  /* ---------- plan Parcoursup (fichier chargé à la demande) ---------- */
  var planCharge = null;
  function chargerPlan() {
    return planCharge = planCharge || new Promise(function (ok) {
      var s = h("script", { src: "/assets/plan-1260.js" }), g = h("script", { src: "/assets/pas-1260.js" });
      s.onload = function () { try { P = window.csPlan({ h: h, ic: ic, btn: btn, api: api, coche: coche, bulle: bulle, reussite: reussite, logo: logo, fiche: fiche, doux: doux, dateFr: dateFr, garder: garder,
        etat: function (j) { if (j) { if (j.suivi) suivi = j.suivi; if (j.lettres) lettres = j.lettres; } return { U: U, favs: favs, suivi: suivi, lettres: lettres }; },
        nav: function () { return nav; }, montrer: function (o) { espace.montrer(o); }, retour: function () { onglet = "etapes"; espace.montrer("etapes"); }, poser: function (e) { espace.poser(e); } }); } catch (e) { planCharge = null; } ok(); }; // en cas d'échec, le reste de l'espace s'ouvre quand même
      g.onerror = s.onerror = function () { planCharge = null; g.remove(); s.remove(); ok(); };
      g.onload = function () { document.head.appendChild(s); };
      document.head.appendChild(g);
    });
  }

  /* ---------- espace personnel ---------- */
  var onglet = lire("cs_guide_texte") ? "etapes" : "favoris"; // un brouillon venu d'un guide attend d'être rangé
  function espace() {
    if (!vue || !U) return;
    if (!P && !espace.essai) { espace.essai = 1; pose(h("div", { cls: "cpt-att" }, h("span", { cls: "cpt-rond" }), "Ouverture de ton espace…")); return chargerPlan().then(espace); }
    espace.essai = 0;
    var corps = h("div", { cls: "cpt-corps", role: "tabpanel" }), T = [["favoris", "favorite", "Mes vœux"], ["etapes", "event", "Parcoursup"], ["bilans", "assignment", "Bilans"], ["inviter", "group_add", "Inviter"], ["abos", "notifications", "Abonnements"], ["reglages", "settings", "Réglages"]];
    // Le fond de l'onglet actif suit sa taille réelle (police chargée plus tard, écran tourné)
    function caler() { var b = barre.querySelector('[aria-selected="true"]'), l = barre.firstChild; if (!b) return; l.style.width = b.offsetWidth + "px"; l.style.height = b.offsetHeight + "px"; l.style.transform = "translate(" + b.offsetLeft + "px," + b.offsetTop + "px)"; }
    var barre = h("div", { cls: "cpt-ong", role: "tablist", "aria-label": "Mon compte" }, h("i", { cls: "cpt-ong-l" }), T.map(function (t) { return h("button", { type: "button", role: "tab", "data-o": t[0], on: { click: function () { montrer(t[0]); } } }, ic(t[1]), h("span", null, t[2])); }));
    if (window.ResizeObserver) { var ro = new ResizeObserver(caler); barre.querySelectorAll("button").forEach(function (b) { ro.observe(b); }); }
    function montrer(o) {
      if (P) P.quitter(); onglet = o; barre.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.o === o); }); caler();
      corps.replaceChildren(({ favoris: pFavoris, etapes: pEtapes, bilans: pBilans, inviter: pInviter, abos: pAbos, reglages: pReglages })[o]());
    }
    function stat(n, t, o) { var s = h("strong", null, "0"); if (doux() || !n) s.textContent = n; else { var d = performance.now(); (function f(x) { var p = Math.min(1, (x - d) / 600); s.textContent = Math.max(0, Math.round(n * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(f); })(d); } return h("button", { type: "button", cls: "cpt-stat", on: { click: function () { montrer(o); } } }, s, h("span", null, t)); }
    var abo = (U.prefs.dates ? 1 : 0) + (U.prefs.nouveautes ? 1 : 0);
    pose(h("div", { cls: "cpt-esp" }, h("header", { cls: "cpt-tete" }, h("span", { cls: "cpt-av", "aria-hidden": "true" }, U.prenom.slice(0, 1).toUpperCase()), h("div", { cls: "cpt-tete-t" }, h("h1", null, "Salut ", h("span", { cls: "cpt-deg" }, U.prenom)), h("p", null, "Ton espace d'orientation")),
      h("div", { cls: "cpt-stats" }, stat(favs.length, favs.length > 1 ? "favoris" : "favori", "favoris"), stat(bilans.length, bilans.length > 1 ? "bilans" : "bilan", "bilans"), stat(abo, abo > 1 ? "emails activés" : "email activé", "abos"))), barre, corps));
    espace.montrer = montrer; espace.poser = function (e) { corps.replaceChildren(e); window.scrollTo({ top: Math.max(0, barre.getBoundingClientRect().top + window.scrollY - 90), behavior: "instant" }); var t = e.querySelector("[tabindex]"); if (t) t.focus({ preventScroll: true }); }; montrer(onglet);
  }
  function vide(i, t, s, b, p) { return h("div", { cls: "cpt-vide" }, h("span", { cls: "cpt-vide-i" }, ic(i)), h("h2", null, t), h("p", null, s), btn(b, function () { nav.aller(p); }, "cpt-p", "arrow_forward")); }
  function logo(f) {
    var ini = String(f.university || f.name).replace(/^(Lycée|Université|École|Ecole)\s+(de\s+|du\s+|des\s+)?/i, "").replace(/[^A-Za-zÀ-ÿ0-9 ]/g, " ").trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase(), d = (f.legacy || {}).logo_domain, i;
    var s = h("span", { cls: "cmp-logo", "aria-hidden": "true" }, h("span", { cls: "cmp-logo-t" }, ini || "?"));
    if (d) { i = h("img", { src: "https://www.google.com/s2/favicons?domain=" + d + "&sz=64", alt: "", loading: "lazy" }); i.onload = function () { if (i.naturalWidth <= 16) i.style.display = "none"; }; i.onerror = function () { i.style.display = "none"; }; s.appendChild(i); }
    return s;
  }
  function pFavoris() {
    var F = favs.map(fiche).filter(Boolean), sel = [];
    if (!F.length) return vide("favorite", "Pas encore de favori", "Touche le cœur d'une formation pour la retrouver ici, voir ses tâches Parcoursup et préparer ta lettre.", "Explorer les formations", "explorer");
    var rang = ["oui", "confirme", "voeu", "attente", "", "non"];
    F.sort(function (a, b) { return rang.indexOf(sv(a.id).s) - rang.indexOf(sv(b.id).s); });
    var cmp = btn("Comparer", function () { nav.comparer(sel); }, "cpt-p cpt-cmp", "compare_arrows"), aide = h("p", { cls: "cpt-aide" }), eq = h("div");
    function maj() { cmp.disabled = sel.length < 2; aide.textContent = sel.length ? sel.length + " sur 4 sélectionnée" + (sel.length > 1 ? "s" : "") : F.length > 1 ? "Sélectionne 2 à 4 formations pour les comparer." : ""; }
    function majEq() { eq.replaceChildren(equilibre(F)); }
    var g = h("div", { cls: "cpt-grille" }, F.map(function (f, i) {
      var st = h("select", { cls: "cpt-stat-s", "aria-label": "Statut de " + f.name, "data-s": sv(f.id).s || "etude", on: { change: function () { st.dataset.s = st.value || "etude"; garder(f.id, st.value, note.value).then(function () { majEq(); tAv(); }, function () { st.value = sv(f.id).s; st.dataset.s = st.value || "etude"; }); } } }, STATUTS.map(function (x) { return h("option", { value: x[0], selected: sv(f.id).s === x[0] }, x[1]); }));
      var note = h("textarea", { cls: "cpt-note", rows: 3, maxlength: 500, "aria-label": "Note sur " + f.name, placeholder: "Portes ouvertes, points à vérifier, idées pour la lettre…", on: { change: function () { garder(f.id, st.value, note.value).then(function () { tn(); bulle("Note enregistrée"); }, function () {}); } } });
      note.value = sv(f.id).n;
      var av = h("div", { cls: "cpt-av-z" }), tAv = function () { var x = P && P.avance(f); av.hidden = !x; av.replaceChildren(); if (x) av.appendChild(x); }, ti = h("span"), tn = function () { ti.textContent = note.value.trim() ? "Ma note" : "Ajouter une note"; }; tn(); tAv();
      var c = h("article", { cls: "cpt-fav", style: "--i:" + Math.min(i, 12) }, h("div", { cls: "cpt-fav-h" }, logo(f), h("div", null, h("h2", null, f.name), h("p", null, f.university + " · " + f.city)),
        h("button", { type: "button", cls: "cs-fav cs-fav-on", "aria-label": "Retirer " + f.name + " des favoris", on: { click: function (ev) {
          var b = ev.currentTarget; if (note.value.trim() && !b.dataset.s) { b.dataset.s = 1; return bulle("Ta note sera effacée. Touche encore le cœur pour confirmer."); }
          c.classList.add("cpt-part"); setTimeout(function () { C.basculer(f.id); if (vue && U) espace(); }, doux() ? 0 : 260); } } }, svg('<svg viewBox="0 0 24 24"><path d="M12 20.5S3.5 15.6 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.3-8.5 11.2-8.5 11.2Z"/></svg>'))),
        st, h("dl", null, h("div", null, h("dt", null, "Sélectivité"), h("dd", null, taux(f))), h("div", null, h("dt", null, "Frais"), h("dd", null, f.feesDisplay || "Non disponible"))),
        av, h("details", { cls: "cpt-det", open: !!note.value }, h("summary", null, ic("edit_note"), ti), note),
        h("div", { cls: "cpt-fav-a" }, h("button", { type: "button", cls: "cpt-sel", "aria-pressed": "false", on: { click: function (ev) { var k = sel.indexOf(f.id); if (k >= 0) sel.splice(k, 1); else if (sel.length < 4) sel.push(f.id); else return bulle("4 formations au maximum"); ev.currentTarget.setAttribute("aria-pressed", k < 0); ev.currentTarget.lastChild.textContent = k < 0 ? "Sélectionnée" : "Sélectionner"; maj(); } } }, ic("check"), h("span", null, "Sélectionner")),
          h("a", { href: "#formation/" + f.id, on: { click: function (ev) { ev.preventDefault(); nav.fiche(f.id); } } }, "Voir la fiche")));
      return c;
    }));
    maj(); majEq(); return h("div", null, eq, F.length > 1 ? h("div", { cls: "cpt-outils" }, aide, cmp) : null, g);
  }

  /* ---------- suivi des vœux ---------- */
  var STATUTS = [["", "À étudier"], ["voeu", "Vœu prévu"], ["confirme", "Vœu confirmé"], ["attente", "En liste d'attente"], ["oui", "Proposition reçue"], ["non", "Refusé ou abandonné"]];
  function fiche(id) { return window.csFormation && window.csFormation(id); }
  function sv(id) { return suivi.f[id] || { s: "", n: "" }; }
  function taux(f) { return f.selectivityRate == null ? "Non disponible" : String(Math.round(f.selectivityRate * 10) / 10).replace(".", ",") + " %"; }
  function garder(id, s, n) { return api("suivi", { id: id, statut: s, note: n }).then(function (j) { suivi = j.suivi; }, function (e) { bulle(e.message); throw e; }); }
  // Mêmes seuils que les fiches : < 6 très sélectif, 6-12 sélectif, 12-25 modérée, > 25 accessible
  function equilibre(F) {
    var V = F.filter(function (f) { return ["voeu", "confirme", "attente", "oui"].indexOf(sv(f.id).s) >= 0 && !(f.legacy && f.legacy.parcoursup === false); }), n = [0, 0, 0, 0, 0];
    if (!V.length) return h("div", { cls: "cpt-eq cpt-eq-v" }, ic("balance"), h("p", null, "Passe une formation en « Vœu prévu » pour voir l'équilibre de ta liste Parcoursup."));
    V.forEach(function (f) { var t = f.selectivityRate; n[t == null ? 4 : t < 6 ? 0 : t < 12 ? 1 : t <= 25 ? 2 : 3]++; });
    var L = ["Très sélectif", "Sélectif", "Sélectivité modérée", "Accessible", "Taux non disponible"], dur = n[0] + n[1];
    return h("section", { cls: "cpt-eq" }, h("div", { cls: "cpt-eq-h" }, h("h2", null, V.length + (V.length > 1 ? " vœux Parcoursup prévus" : " vœu Parcoursup prévu")), h("p", null, "10 vœux au maximum, plus 10 en apprentissage")),
      h("div", { cls: "cpt-eq-b", "aria-hidden": "true" }, n.map(function (x, i) { return x ? h("i", { cls: "eq" + i, style: "flex:" + x }) : null; })),
      h("ul", null, n.map(function (x, i) { return x ? h("li", null, h("b", { cls: "eq" + i }), h("strong", null, x), L[i]) : null; })),
      V.length > 1 && dur === V.length ? h("p", { cls: "cpt-eq-a" }, "Toutes ces formations ont moins de 12 places pour 100 candidats. Ajoute au moins une option plus accessible.") : null);
  }

  /* ---------- étapes Parcoursup (calendrier officiel 2027) ---------- */
  var DATES = [["2027-01-18", "Ouverture des inscriptions et des vœux"], ["2027-03-11", "Dernier jour pour formuler tes vœux"], ["2027-04-01", "Dernier jour pour confirmer tes vœux"], ["2027-06-01", "Début de la phase d'admission"], ["2027-06-04", "Classement des vœux en attente"], ["2027-06-10", "Début de la phase complémentaire"], ["2027-07-10", "Fin de la phase principale"], ["2027-09-09", "Fin de la phase complémentaire"]];
  function pEtapes() {
    var n = new Date(), auj = new Date(n.getFullYear(), n.getMonth(), n.getDate()), d = DATES.filter(function (x) { return new Date(x[0] + "T00:00:00") >= auj; })[0], j = d && Math.round((new Date(d[0] + "T00:00:00") - auj) / 864e5);
    var carte = h("section", { cls: "cpt-bloc cpt-offre cpt-jour" }, d ? [h("p", null, "Prochaine date"), h("strong", { cls: "cpt-j" }, j ? "J-" + j : "Jour J"), h("h2", null, d[1]), h("p", null, dateFr(d[0]))] : h("h2", null, "La procédure Parcoursup 2027 est terminée"),
        h("div", { cls: "cpt-jour-a" }, h("a", { href: "/parcoursup-2027.ics", cls: "cpt-btn cpt-blanc" }, ic("calendar_add_on"), h("span", null, "Ajouter les dates à mon agenda")), U.prefs.dates ? null : btn("Me prévenir par email", function () { espace.montrer("abos"); }, "cpt-verre", "notifications")),
        h("p", { cls: "cpt-src" }, "Source : calendrier officiel Parcoursup 2027."));
    return P ? P.panneau(carte) : h("div", { cls: "cpt-deux" }, carte, h("section", { cls: "cpt-bloc" }, h("h2", null, "Tes tâches n'ont pas pu s'afficher"), h("p", null, "Vérifie ta connexion internet, puis réessaie."), btn("Réessayer", espace, "cpt-s", "restart_alt")));
  }

  /* ---------- inviter un ami, partager sa liste ---------- */
  function b64(o) { return btoa(String.fromCharCode.apply(null, new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function partage(txt, lien) {
    var cp = btn("Copier le lien", function () { (navigator.clipboard ? navigator.clipboard.writeText(lien) : Promise.reject()).then(function () { bulle("Lien copié"); }, function () { champL.select(); bulle("Copie le lien affiché"); }); }, "cpt-s", "content_copy");
    var champL = h("input", { cls: "cpt-in cpt-lienc", readonly: true, value: lien, "aria-label": "Lien à partager", on: { focus: function () { champL.select(); } } });
    return [champL, h("div", { cls: "cpt-duo" }, cp, navigator.share ? btn("Envoyer", function () { navigator.share({ text: txt, url: lien }).catch(function () {}); }, "cpt-p", "send") : h("a", { cls: "cpt-btn cpt-p", target: "_blank", rel: "noopener", href: "https://wa.me/?text=" + encodeURIComponent(txt + " " + lien) }, ic("send"), h("span", null, "WhatsApp")))];
  }
  function pInviter() {
    var z = h("div", { cls: "cpt-att cpt-att-p" }, h("span", { cls: "cpt-rond" })), am = h("strong", { cls: "cpt-j" }, String(U.amis || 0)), aml = h("p", null, "");
    var compteAmis = function () { am.textContent = U.amis || 0; aml.textContent = U.amis > 1 ? "amis ont créé leur compte avec ton lien" : U.amis ? "ami a créé son compte avec ton lien" : "Personne n'a encore utilisé ton lien"; }; compteAmis();
    api("parrainage").then(function (j) { U.amis = j.amis; compteAmis(); z.replaceWith(h("div", { cls: "cpt-part-z" }, partage("Je prépare mes vœux Parcoursup sur CapSup : 343 formations comparées, un bilan d'orientation gratuit et un espace pour suivre ses tâches et écrire ses lettres.", location.origin + "/?p=" + j.code))); }, function (e) { z.textContent = e.message; });
    var F = favs.map(fiche).filter(Boolean).slice(0, 40), lien = location.origin + "/#liste/" + b64({ v: 1, p: U.prenom, f: F.map(function (f) { return [f.id, STATUTS.map(function (x) { return x[0]; }).indexOf(sv(f.id).s)]; }) });
    return h("div", { cls: "cpt-deux" }, h("section", { cls: "cpt-bloc" }, h("h2", null, "Invite tes amis"), h("p", null, "Tu envoies ton lien toi-même : nous ne demandons jamais leurs adresses."), h("div", { cls: "cpt-amis" }, am, aml), z),
      h("section", { cls: "cpt-bloc" }, h("h2", null, "Montre ta liste à un parent ou à un prof"), F.length ? [h("p", null, "La personne voit ton prénom, tes " + F.length + " formations et leur statut. Tes notes restent privées. Le lien montre ta liste telle qu'elle est maintenant."), h("div", { cls: "cpt-part-z" }, partage("Voici les formations que je regarde pour l'an prochain :", lien))] : h("p", null, "Ajoute d'abord des formations à tes favoris.")));
  }
  function ami() { try { return sessionStorage.getItem(LS.ami) || ""; } catch (e) { return ""; } }
  function listePartagee(el, n) {
    var m = location.hash.match(/^#liste\/([A-Za-z0-9_-]{8,12000})$/), d = null;
    if (m) try { var b = atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); d = JSON.parse(new TextDecoder().decode(u)); } catch (e) {}
    if (!m && location.hash.indexOf("#liste") !== 0) return;
    var F = d && Array.isArray(d.f) ? d.f.slice(0, 40).map(function (x) { return { f: Array.isArray(x) && fiche(String(x[0])), s: (Array.isArray(x) && STATUTS[x[1]]) || STATUTS[0] }; }).filter(function (x) { return x.f; }) : [];
    var bas = h("section", { cls: "cpt-bloc cpt-offre cpt-cta" }, h("div", null, h("h2", null, "Et toi, quelles formations regardes-tu ?"), h("p", null, "Compare 343 formations et suis tes vœux gratuitement.")), h("button", { type: "button", cls: "cpt-btn cpt-blanc", on: { click: function () { n.aller("explorer"); } } }, ic("arrow_forward"), h("span", null, "Explorer les formations")));
    if (!F.length) return el.replaceChildren(h("div", { cls: "cpt-esp" }, h("header", { cls: "cpt-tete" }, h("div", { cls: "cpt-tete-t" }, h("h1", null, "Liste introuvable"), h("p", null, "Le lien est incomplet. Demande à la personne de te le renvoyer."))), bas));
    var p = String(d.p || "").replace(/[<>\u0000-\u001f]/g, "").slice(0, 40);
    el.replaceChildren(h("div", { cls: "cpt-esp" }, h("header", { cls: "cpt-tete" }, h("span", { cls: "cpt-av", "aria-hidden": "true" }, (p || "?").slice(0, 1).toUpperCase()), h("div", { cls: "cpt-tete-t" }, h("h1", null, p ? "La liste de " : "Une liste de formations", p ? h("span", { cls: "cpt-deg" }, p) : null), h("p", null, F.length + (F.length > 1 ? " formations suivies" : " formation suivie") + " sur CapSup"))),
      h("div", { cls: "cpt-grille" }, F.map(function (x, i) { var f = x.f; return h("article", { cls: "cpt-fav", style: "--i:" + Math.min(i, 12) }, h("div", { cls: "cpt-fav-h" }, logo(f), h("div", null, h("h2", null, f.name), h("p", null, f.university + " · " + f.city))), h("span", { cls: "cpt-stat-s", "data-s": x.s[0] || "etude" }, x.s[1]),
        h("dl", null, h("div", null, h("dt", null, "Sélectivité"), h("dd", null, taux(f))), h("div", null, h("dt", null, "Frais"), h("dd", null, f.feesDisplay || "Non disponible"))), h("div", { cls: "cpt-fav-a" }, h("a", { href: "#formation/" + f.id, on: { click: function (ev) { ev.preventDefault(); n.fiche(f.id); } } }, "Voir la fiche"))); })), bas));
  }
  function pBilans() {
    if (!bilans.length) return vide("assignment", "Pas encore de bilan ici", "Tu en as déjà reçu un par email ? Ouvre son lien sur cet appareil en restant connecté : il se rangera ici.", "Faire mon bilan", "mon-bilan");
    return h("div", { cls: "cpt-liste" }, bilans.map(function (b, i) {
      var noms = (b.voies || []).map(function (id) { var f = window.csFormation && window.csFormation(id); return f && f.name + " · " + f.university; }).filter(Boolean), sup = h("button", { type: "button", cls: "cpt-lien cpt-rouge", on: { click: function () {
        if (!sup.dataset.s) { sup.dataset.s = 1; sup.textContent = "Confirmer la suppression"; return; }
        api("bilan-supprimer", { id: b.id }).then(function () { bilans = bilans.filter(function (x) { return x !== b; }); refus[b.raw] = 0; dire(); espace(); }, function (e) { bulle(e.message); }); } } }, "Supprimer");
      return h("article", { cls: "cpt-bil", style: "--i:" + i }, h("div", { cls: "cpt-bil-d" }, ic("assignment"), h("div", null, h("h2", null, b.date ? "Bilan du " + dateFr(b.date) : "Bilan"), h("p", null, b.n + (b.n > 1 ? " formations proposées" : " formation proposée")))),
        noms.length ? h("ol", null, noms.map(function (n) { return h("li", null, n); })) : null, h("div", { cls: "cpt-bil-a" }, h("a", { href: "#bilan/" + b.raw, cls: "cpt-btn cpt-p" }, h("span", null, "Relire ce bilan"), ic("arrow_forward")), sup));
    }));
  }
  var majInfo = function () {};
  function inter(k, t, s) {
    var i = h("input", { type: "checkbox", role: "switch", checked: U.prefs[k], on: { change: function () { var v = i.checked, o = {}; o[k] = v; U.prefs[k] = v; api("preferences", o).then(function () { bulle(v ? "Emails activés" : "Emails désactivés"); majInfo(); }, function (e) { U.prefs[k] = i.checked = !v; bulle(e.message); }); } } });
    return h("label", { cls: "cpt-inter" }, h("span", null, h("strong", null, t), h("small", null, s)), i, h("i", { "aria-hidden": "true" }));
  }
  function pAbos() {
    var infoE = h("p", { cls: "cpt-info" });
    majInfo = function () { var on = U.prefs.dates || U.prefs.nouveautes; infoE.hidden = !on; infoE.textContent = !U.emailsActifs ? "Ces envois n'ont pas encore commencé : ton choix est gardé et sera appliqué dès le premier." : U.verifie ? "Adresse confirmée : " + U.email : "Ouvre l'email de confirmation envoyé à " + U.email + " (il arrive en une dizaine de minutes ; regarde aussi tes spams)."; };
    majInfo();
    return h("div", { cls: "cpt-deux" }, h("section", { cls: "cpt-bloc cpt-offre" }, h("span", { cls: "cpt-puce" }, "Actif"), h("h2", null, "CapSup gratuit"), h("p", null, "Aucun paiement et aucune carte enregistrée."), h("ul", null, ["Toutes les fiches formation", "Comparateur et favoris", "Suivi des vœux, tâches et lettres Parcoursup", "Bilan d'orientation, gratuit pendant le lancement"].map(function (x) { return h("li", null, ic("check"), x); }))),
      h("section", { cls: "cpt-bloc" }, h("h2", null, "Mes emails"), h("p", null, "Tu peux tout arrêter ici ou depuis chaque email. Les emails de tes bilans ne sont pas concernés."), infoE, inter("dates", "Dates clés Parcoursup", "Des rappels avant les grandes échéances"), inter("nouveautes", "Nouveautés CapSup", "Nouvelles formations et fonctionnalités")));
  }
  function mini(t, champs, b, envoi, cls) {
    var f = h("form", { cls: "cpt-bloc " + (cls || ""), novalidate: true, on: { submit: function (ev) { ev.preventDefault(); f.querySelector(".cpt-err").textContent = ""; occupe(f, true); envoi(f.elements, f).then(function () { occupe(f, false); }, function (e) { occupe(f, false); secouer(f, e.message); }); } } }, h("h2", null, t), champs, h("p", { cls: "cpt-err", role: "alert" }), h("button", { type: "submit", cls: "cpt-btn " + (cls ? "cpt-dan" : "cpt-s") }, h("span", null, b)));
    return f;
  }
  function pReglages() {
    return h("div", { cls: "cpt-deux cpt-regl" },
      mini("Mon profil", [h("p", null, U.email), champ({ name: "prenom", type: "text", value: U.prenom, maxlength: 40, "aria-label": "Prénom" })], "Enregistrer", function (f) { return api("profil", { prenom: f.prenom.value }).then(function (j) { U.prenom = j.prenom; dire(); espace(); bulle("Prénom enregistré"); }); }),
      mini("Mot de passe", [champ({ name: "ancien", type: "password", autocomplete: "current-password", placeholder: "Mot de passe actuel", "aria-label": "Mot de passe actuel" }), champ({ name: "nouveau", type: "password", autocomplete: "new-password", placeholder: "Nouveau mot de passe", "aria-label": "Nouveau mot de passe" }), h("button", { type: "button", cls: "cpt-lien", on: { click: function () { api("oubli", { email: U.email }).then(function () { bulle("Un lien part vers " + U.email); }, function (x) { bulle(x.message); }); } } }, "Mot de passe actuel oublié ?")], "Changer", function (f, el) { return api("motdepasse", { ancien: f.ancien.value, nouveau: f.nouveau.value }).then(function () { el.reset(); bulle("Mot de passe changé"); }); }),
      h("section", { cls: "cpt-bloc" }, h("h2", null, "Mes données"), h("p", null, "Télécharge tout ce que contient ton compte, ou déconnecte cet appareil."), h("div", { cls: "cpt-duo" }, btn("Télécharger", function () { api("lettres").then(function (j) { var a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify({ compte: U, favoris: favs, suivi: suivi, lettres: j.lettres, bilans: bilans }, null, 2)], { type: "application/json" })), download: "capsup-mes-donnees.json" }); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }, function (e) { bulle(e.message); }); }, "cpt-s", "download"), btn("Me déconnecter", function () { api("deconnexion").then(function () { onglet = "favoris"; try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf("cs_brouillon_") === 0) sessionStorage.removeItem(k); }); } catch (e) {} fermer(); }, function (e) { bulle(e.message); }); }, "cpt-s", "logout"))),
      mini("Supprimer mon compte", [h("p", null, "Tes favoris, tes notes, tes tâches, tes lettres, tes bilans et tes abonnements seront effacés définitivement."), champ({ name: "mdp", type: "password", autocomplete: "current-password", placeholder: "Mot de passe pour confirmer", "aria-label": "Mot de passe pour confirmer" })], "Supprimer définitivement", function (f) { return api("supprimer", { motdepasse: f.mdp.value }).then(function () { onglet = "favoris"; fermer(); bulle("Compte supprimé"); }); }, "cpt-zd"));
  }

  document.addEventListener("input", function (ev) { var f = ev.target.closest && ev.target.closest(".cpt form"), e = f && f.querySelector(".cpt-err"); if (e) e.textContent = ""; });

  (function () {
    var p = new URLSearchParams(location.search).get("p");
    if (!p || !/^[a-z0-9]{8}$/.test(p)) return;
    try { sessionStorage.setItem(LS.ami, p); if (!sessionStorage.getItem("cs_utm")) sessionStorage.setItem("cs_utm", "source=parrainage"); } catch (e) {}
    if (!lire(LS.on)) setTimeout(function () { bulle("Un ami t'invite à préparer tes vœux et tes lettres avec CapSup", "Créer mon compte", "compte"); }, 1500);
  })();

  if (!pret) api("moi").then(charger, function (e) { if (!pret) { pret = true; dire(); } }).then(dessiner);
})();
