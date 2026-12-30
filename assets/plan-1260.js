/* CapSup v111 — plan Parcoursup du compte : tâches par formation, dossier, rappels personnels et atelier des lettres.
   Chargé par compte.js quand un élève connecté ouvre son espace. Les lettres sont écrites par l'élève : aucun texte n'est généré ici.
   L'écriture guidée (pas-1260.js) est la même que dans les guides publics ; un brouillon commencé là-bas se range ici.
   Règles reprises des documents officiels Parcoursup (fiches élève « lettre de motivation » et « activités », FAQ « Compléter son dossier », présentation 2027). */
window.csPlan = function (O) {
  "use strict";
  var h = O.h, ic = O.ic, btn = O.btn, api = O.api, bulle = O.bulle, fiche = O.fiche, S = O.etat; // S : { U, favs, suivi, lettres }
  var OUV = "2027-01-18", VOEUX = "2027-03-11", CONF = "2027-04-01", ADM = "2027-06-01", MAXI = 1500, LIMITE = 5000;
  var ouverte = "", textes = null, enCours = null; // formation dépliée, textes complets, éditeur ouvert

  function mettre(z) { z.replaceChildren.apply(z, [].slice.call(arguments, 1).filter(Boolean)); }
  function jour() { return new Date().toLocaleDateString("sv-SE"); }
  function ecart(d) { return Math.round((new Date(d + "T12:00:00") - new Date(jour() + "T12:00:00")) / 864e5); }
  function court(d) { return new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }).replace(/^1 /, "1er "); }
  function delai(d, perso) { var n = ecart(d); return n < 0 ? "Passé depuis le " + court(d) : n === 0 ? "Aujourd'hui" : n === 1 ? "Demain" : n < 15 ? "Dans " + n + " jours" : (perso ? "Le " : "Jusqu'au ") + court(d); }
  function pl(n, s, p) { return n + " " + (n > 1 ? p || s + "s" : s); }
  function sv(id) { return S().suivi.f[id] || { s: "", n: "" }; }
  function hors(f) { return !!(f.legacy && f.legacy.parcoursup === false); }
  function let_(id) { return S().lettres[id]; }

  /* ---------- tâches ---------- */
  // La lettre est « faite » quand elle est déposée ou non demandée ; la confirmation suit le statut du vœu.
  function taches(f) {
    var s = sv(f.id).s, k = S().suivi.k[f.id] || {}, x = hors(f), L = let_(f.id), decide = s === "voeu" || s === "confirme";
    var T = [{ k: "fiche", t: x ? "Vérifier les dates et les pièces sur le site de l'école" : "Lire les critères d'examen de la formation", s: x ? "Elles sont propres à l'école" : "Sur sa fiche Parcoursup, rubrique des critères", fait: !!k.fiche, fin: x ? null : VOEUX },
      { k: "echange", t: "Poser mes questions à la formation", s: "Portes ouvertes, salon ou étudiant. Facultatif", fait: !!k.echange, opt: true }];
    if (!decide) return T;
    T.push({ k: "lettre", t: "Lettre de motivation", fait: !!L && (L.s === "deposee" || L.s === "non"), fin: x ? null : CONF });
    if (x) T.push({ k: "pieces", t: "Réunir les pièces du dossier", s: "Relevés de notes, tests de langue, selon l'école", fait: !!k.pieces }, { k: "voeu", t: "Envoyer ma candidature", s: "Directement à l'école, à ses propres dates", fait: !!k.voeu });
    else T.push({ k: "voeu", t: "Ajouter ce vœu dans Parcoursup", s: "Du 18 janvier au 11 mars inclus", fait: !!k.voeu || s === "confirme", des: OUV, fin: VOEUX }, { k: "pieces", t: "Vérifier les pièces et les épreuves demandées", s: "Ton dossier les liste pour chaque vœu", fait: !!k.pieces, des: OUV, fin: CONF },
      { k: "confirmer", t: "Confirmer ce vœu", s: "Avant le 1er avril inclus. Un vœu non confirmé n'est pas transmis", fait: s === "confirme", des: OUV, fin: CONF });
    return T;
  }
  // Les vœux d'abord, puis Parcoursup avant le reste
  function suivies() { return S().favs.map(fiche).filter(function (f) { return f && ["voeu", "confirme", ""].indexOf(sv(f.id).s) >= 0; }).sort(function (a, b) { return !sv(a.id).s - !sv(b.id).s || hors(a) - hors(b); }); }
  function decidees() { return suivies().filter(function (f) { return sv(f.id).s; }); }
  function dossier() {
    var t = S().suivi.t, d = decidees(), D = suivies().some(function (f) { return /licence/i.test((f.legacy || {}).type || "") && /\bdroit\b/i.test(f.name); });
    return [{ k: "dossier", t: "Créer mon dossier candidat", s: "Dès le 18 janvier, avec l'adresse email donnée au lycée", des: OUV, fin: VOEUX },
      { k: "contacts", t: "Ajouter mon portable et les coordonnées de mes parents", s: "Parcoursup leur envoie les mêmes alertes", des: OUV, fin: CONF },
      d.length ? null : { k: "voeux", t: "Formuler mes vœux", s: "Avant le 11 mars inclus", des: OUV, fin: VOEUX },
      { k: "projets", t: "Remplir la rubrique « Autres projets »", s: "Obligatoire. Elle n'est pas transmise aux formations", des: OUV, fin: CONF },
      { k: "activites", t: "Remplir « Activités et centres d'intérêt »", s: "Facultatif, conseillé par Parcoursup. Prépare-la plus bas", des: OUV, fin: CONF, opt: true },
      D ? { k: "droit", t: "Passer le questionnaire « Droit » et joindre l'attestation", s: "Obligatoire pour une licence de droit", des: OUV, fin: CONF } : null,
      { k: "boursier", t: "Vérifier que ma bourse de lycée est indiquée", s: "Si tu es boursier. Sinon, demande à ton lycée de l'ajouter", des: OUV, fin: CONF, opt: true },
      { k: "bourse", t: "Demander une bourse ou un logement Crous", s: "Si tu es concerné. Dates 2027 à confirmer ; en 2026, du 2 mars au 31 mai", opt: true },
      d.length ? null : { k: "confirmer", t: "Confirmer chaque vœu", s: "Avant le 1er avril inclus", des: OUV, fin: CONF },
      { k: "reponses", t: "Répondre à chaque proposition", s: "Dès le 1er juin, dans le délai indiqué", des: ADM },
      { k: "classer", t: "Classer mes vœux en attente", s: "Du 4 au 7 juin", des: "2027-06-04", fin: "2027-06-07" }
    ].filter(Boolean).map(function (x) { x.fait = !!t[x.k]; return x; });
  }
  function compte(T) { var o = T.filter(function (x) { return !x.opt; }); return [o.filter(function (x) { return x.fait; }).length, o.length]; }
  function etatLettre(id) {
    var L = let_(id); if (!L || (!L.n && !L.s)) return ["", "À écrire"];
    return { "": ["b", "Brouillon"], relue: ["r", "Relue"], deposee: ["d", "Déposée"], non: ["d", "Non demandée"] }[L.s];
  }

  /* ---------- envoi ---------- */
  function recu(j) { S(j); return j; }
  function cocher(f, t, on) {
    if (t.k === "confirmer") return O.garder(f.id, on ? "confirme" : "voeu", sv(f.id).n);
    return api("tache", { id: f.id, k: t.k, on: on }).then(recu, function (e) { bulle(e.message); throw e; });
  }
  function complet(f) { var c = compte(taches(f)); return c[1] > 1 && c[0] === c[1]; }

  /* ---------- à faire maintenant ---------- */
  function priorites() {
    var j = jour(), G = {}, L = [], N = { fiche: ["Lire les critères d'examen", "menu_book"], lettre: ["Avancer tes lettres de motivation", "edit_note"], voeu: ["Ajouter tes vœux dans Parcoursup", "add_circle"], pieces: ["Vérifier les pièces demandées", "fact_check"], confirmer: ["Confirmer tes vœux", "check_circle"] };
    suivies().forEach(function (f) { taches(f).forEach(function (t) { if (t.fait || t.opt || (t.des && t.des > j) || (t.fin && t.fin < j)) return; if (hors(f) && t.k === "voeu") return L.push({ t: "Envoyer ta candidature : " + f.university, i: "send", c: f.id }); (G[t.k] = G[t.k] || { t: N[t.k][0], i: N[t.k][1], l: [], d: null }).l.push(f); if (t.fin) G[t.k].d = t.fin; }); });
    Object.keys(G).forEach(function (k) { var g = G[k]; L.push({ t: g.t, i: g.i, d: g.d, s: g.l.length > 1 ? g.l.length + " formations" : g.l[0].name + " · " + g.l[0].university, c: g.l[0].id }); });
    dossier().forEach(function (t) { if (!t.fait && !t.opt && !(t.des > j) && !(t.fin && t.fin < j)) L.push({ t: t.t, i: "assignment", d: t.fin, w: t.k === "dossier" ? 1 : t.k === "reponses" ? 9 : 0, ancre: "pl-dossier" }); });
    S().suivi.p.forEach(function (r) { if (!r.ok) L.push({ t: r.t, i: "notifications", d: r.d || null, w: 2, perso: 1, ancre: "pl-rappels" }); });
    // Répondre à une proposition passe avant tout ; ensuite la date, puis les rappels de l'élève et la création du dossier
    return L.sort(function (a, b) { return (b.w === 9) - (a.w === 9) || (a.d || "9999").localeCompare(b.d || "9999") || (b.w || 0) - (a.w || 0); });
  }

  /* ---------- panneau ---------- */
  function panneau(jourJ) {
    quitter();
    var zP = h("section", { cls: "cpt-bloc pl-now" }), zF = h("div", { cls: "pl-forms" }), zD = h("div", { cls: "cpt-coches" }), cD = h("span"), zT = h("div", { cls: "pl-textes" }), zR = h("div");
    function entete(t, p, c) { return h("div", { cls: "pl-h" }, h("div", null, h("h2", null, t), p ? h("p", null, p) : null), c || null); }

    function rPrio() {
      var L = priorites(), A = [], c = [0, 0]; suivies().forEach(function (f) { A.push(compte(taches(f))); }); A.push(compte(dossier()));
      A.forEach(function (x) { c[0] += x[0]; c[1] += x[1]; });
      mettre(zP, h("div", { cls: "cpt-et-h" }, h("h2", null, "À faire maintenant"), h("span", null, c[0] + " sur " + c[1])), h("div", { cls: "cpt-et-b" }, h("i", { style: "width:" + c[0] / c[1] * 100 + "%" })),
        L.length ? h("ul", null, L.slice(0, 4).map(function (x, i) {
          var n = x.d ? ecart(x.d) : 99;
          return h("li", { style: "--i:" + i }, h("button", { type: "button", on: { click: function () { if (x.c) deplier(x.c); else vers(document.getElementById(x.ancre)); } } }, h("span", { cls: "pl-i" }, ic(x.i)), h("span", { cls: "pl-now-t" }, h("strong", null, x.t), x.s ? h("small", null, x.s) : null), x.d ? h("em", { cls: n < 0 ? "pl-tard" : n < 8 ? "pl-vite" : "" }, delai(x.d, x.perso)) : null));
        })) : h("p", { cls: "pl-rien" }, ic("task_alt"), jour() < OUV ? "Rien d'urgent. Les prochaines tâches s'ouvrent le 18 janvier." : "Rien d'urgent pour l'instant."),
        L.length > 4 ? h("p", { cls: "pl-reste" }, "Et " + pl(L.length - 4, "autre") + " plus bas") : null);
    }
    function vers(e) { if (e) { e.scrollIntoView({ behavior: O.doux() ? "auto" : "smooth", block: "start" }); var b = e.querySelector("summary,input,button"); if (b) b.focus({ preventScroll: true }); } }
    function deplier(id) { var d = zF.querySelector('[data-f="' + id + '"]'); if (!d) return; d.open = true; vers(d); }

    function ligne(t, id, change) {
      var c = O.coche(id, h("span", null, h("strong", null, t.t), t.s ? h("small", null, t.s) : null), t.fait), i = c.querySelector("input");
      i.addEventListener("change", function () { i.disabled = true; change(i.checked).then(function () { i.disabled = false; }, function () { i.checked = !i.checked; i.disabled = false; }); });
      return c;
    }
    function carte(f) {
      var T = taches(f), c = compte(T), s = sv(f.id).s, d;
      var corps = h("div", { cls: "pl-corps" }, h("div", { cls: "cpt-coches" }, T.map(function (t) {
        if (t.k === "lettre") { var e = etatLettre(f.id), L = let_(f.id); return h("div", { cls: "pl-let" + (t.fait ? " pl-ok" : "") }, h("span", { cls: "pl-i" }, ic(t.fait ? "check" : "edit_note")), h("div", null, h("strong", null, t.t), h("small", null, L && L.n && !t.fait ? pl(L.n, "caractère") : t.fait ? "" : "Seulement si la formation la demande")), h("span", { cls: "pl-e pl-e-" + e[0] }, e[1]), btn(L && L.n ? "Ouvrir" : t.fait ? "Modifier" : "Écrire", function () { atelier(f.id); }, "cpt-s")); }
        return ligne(t, "tk-" + f.id + "-" + t.k, function (on) { var avant = complet(f); return cocher(f, t, on).then(function () { rPrio(); fete(f, avant); var n = carte(f); n.open = true; d.replaceWith(n); var b = n.querySelector('[id="tk-' + f.id + "-" + t.k + '"]'); if (b) b.focus({ preventScroll: true }); }); });
      })), h("div", { cls: "pl-bas" }, s ? null : btn("En faire un vœu", function () { O.garder(f.id, "voeu", sv(f.id).n).then(function () { ouverte = f.id; tout(); bulle("Vœu prévu : ses tâches sont ajoutées"); }, function () {}); }, "cpt-p", "add"), h("a", { href: "#formation/" + f.id, on: { click: function (ev) { ev.preventDefault(); O.nav().fiche(f.id); } } }, "Voir la fiche CapSup")));
      d = h("details", { cls: "pl-f" + (c[0] === c[1] && s ? " pl-fini" : ""), "data-f": f.id, open: ouverte === f.id, on: { toggle: function () { if (d.open) ouverte = f.id; } } }, h("summary", null, O.logo(f), h("span", { cls: "pl-f-t" }, h("strong", null, f.name), h("small", null, f.university + " · " + f.city)), h("span", { cls: "cpt-stat-s", "data-s": s || "etude" }, s === "confirme" ? "Vœu confirmé" : s ? (hors(f) ? "Candidature prévue" : "Vœu prévu") : "À étudier"), h("span", { cls: "pl-n", "aria-label": c[0] + " tâches faites sur " + c[1] }, c[0] + "/" + c[1]), ic("expand_more")), corps);
      return d;
    }
    function rForm() {
      var F = suivies(); if (F.length && !F.some(function (f) { return f.id === ouverte; })) ouverte = F[0].id;
      zF.replaceChildren.apply(zF, F.length ? F.map(carte) : [h("div", { cls: "pl-vide" }, h("p", null, "Ajoute des formations à tes favoris : leurs tâches apparaîtront ici, lettre comprise."), btn("Explorer les formations", function () { O.nav().aller("explorer"); }, "cpt-p", "arrow_forward"))]);
    }
    function rDos() { var D = dossier(), c = compte(D); cD.textContent = c[0] + " sur " + c[1]; zD.replaceChildren.apply(zD, D.map(function (t) { return ligne(t, "et-" + t.k, function (on) { return api("etape", { k: t.k, on: on }).then(function (j) { recu(j); var c = compte(dossier()); cD.textContent = c[0] + " sur " + c[1]; rPrio(); }, function (e) { bulle(e.message); throw e; }); }); })); }
    function rTextes() {
      var orph = Object.keys(S().lettres).filter(function (id) { return !ACT[id] && !(fiche(id) && suivies().some(function (f) { return f.id === id && sv(id).s; })); });
      zT.replaceChildren.apply(zT, Object.keys(ACT).concat(orph).map(function (id) {
        var e = etatLettre(id), L = let_(id), f = !ACT[id] && fiche(id);
        return h("button", { type: "button", cls: "pl-tx", on: { click: function () { atelier(id); } } }, h("span", { cls: "pl-i" }, ic(ACT[id] ? ACT[id].i : "history_edu")), h("span", { cls: "pl-now-t" }, h("strong", null, ACT[id] ? ACT[id].t : "Lettre : " + (f ? f.name : "formation retirée")), h("small", null, L && L.n ? pl(L.n, "caractère") : ACT[id] ? ACT[id].c : f ? f.university : "")), h("span", { cls: "pl-e pl-e-" + e[0] }, ACT[id] && L && L.s === "non" ? "Laissée vide" : e[1]));
      }));
    }
    function rRap() {
      var P = S().suivi.p.slice().sort(function (a, b) { return a.ok - b.ok || (a.d || "9999").localeCompare(b.d || "9999"); });
      var ti = h("input", { cls: "cpt-in", name: "titre", type: "text", maxlength: 120, placeholder: "Ex. : portes ouvertes de Lyon 3", "aria-label": "Tâche à ajouter" }), da = h("input", { cls: "cpt-in", name: "date", type: "date", min: jour(), max: "2099-12-31", "aria-label": "Date (facultatif)" });
      var f = h("form", { cls: "pl-ra", novalidate: true, on: { submit: function (ev) { ev.preventDefault(); if (f.dataset.o) return; if (!ti.value.trim()) { ti.focus(); return bulle("Écris ce que tu dois faire."); } f.dataset.o = 1; api("rappel", { titre: ti.value, date: da.value }).then(function (j) { recu(j); rRap(); rPrio(); zR.querySelector("[name=titre]").focus({ preventScroll: true }); }, function (e) { delete f.dataset.o; bulle(e.message); }); } } }, ti, da, h("button", { type: "submit", cls: "cpt-btn cpt-p" }, ic("add"), h("span", null, "Ajouter")));
      var idees = h("div", { cls: "pl-idees" }, ["Portes ouvertes de ", "Faire relire ma lettre par ", "Préparer l'oral de "].map(function (x) { return h("button", { type: "button", on: { click: function () { ti.value = x; ti.focus(); } } }, x.trim() + "…"); }));
      mettre(zR, f, idees, P.length ? h("ul", { cls: "pl-rl" }, P.map(function (r) {
        function env(x) { return api("rappel", Object.assign({ id: r.id, titre: r.t, date: r.d, formation: r.f, fait: r.ok }, x)).then(recu); }
        var c = ligne({ t: r.t, s: r.d ? (r.ok ? court(r.d) : ecart(r.d) < 0 ? delai(r.d) : court(r.d) + (ecart(r.d) < 15 ? " · " + delai(r.d).toLowerCase() : "")) : "", fait: !!r.ok }, "ra-" + r.id, function (on) { return env({ fait: on }).then(function () { rRap(); rPrio(); }, function (e) { bulle(e.message); throw e; }); });
        return h("li", null, c, h("button", { type: "button", cls: "pl-x", "aria-label": "Supprimer : " + r.t, on: { click: function () { env({ suppr: true }).then(function () { rRap(); rPrio(); }, function (e) { bulle(e.message); }); } } }, ic("close")));
      })) : null, P.some(function (r) { return r.d && !r.ok; }) ? h("button", { type: "button", cls: "inv-lien pl-ics", on: { click: agenda } }, ic("calendar_add_on"), "Ajouter mes rappels datés à mon agenda") : null);
    }
    var zB = h("div");
    function rBrouillon() {
      var x = venu(), F = suivies(); if (!x) return zB.replaceChildren();
      function ranger(id) { atelier(id, x); }
      mettre(zB, h("section", { cls: "cpt-bloc pl-venu" }, h("div", null, h("span", { cls: "pl-i" }, ic("edit_note")), h("div", null, h("h2", null, ACT[x.type] ? "Ton texte du guide est prêt à ranger" : "À quelle formation est destinée ta lettre ?"), h("p", null, "« " + x.t.slice(0, 110).trim() + (x.t.length > 110 ? "…" : "") + " »"))),
        h("div", { cls: "pl-venu-l" }, ACT[x.type] ? btn("Ranger dans « " + ACT[x.type].t + " »", function () { ranger(x.type); }, "cpt-p") : F.length ? F.map(function (f) { return h("button", { type: "button", cls: "pl-choix", on: { click: function () { ranger(f.id); } } }, h("strong", null, f.name), h("small", null, f.university)); }) : [h("p", null, "Ajoute d'abord la formation à tes favoris. Ton brouillon t'attend ici, sur cet appareil."), btn("Trouver la formation", function () { O.nav().aller("explorer"); }, "cpt-p", "search")]),
        h("button", { type: "button", cls: "cpt-lien cpt-rouge", on: { click: function (ev) { var b = ev.currentTarget; if (!b.dataset.s) { b.dataset.s = 1; b.textContent = "Confirmer la suppression"; return; } venu(null); rBrouillon(); } } }, "Supprimer ce brouillon")));
    }
    function tout() { rBrouillon(); rPrio(); rForm(); rDos(); rTextes(); rRap(); }
    tout();
    return h("div", { cls: "pl" }, zB, h("div", { cls: "cpt-deux" }, jourJ, zP),
      h("section", null, entete("Mes formations", suivies().length ? "Une formation à étudier a une seule tâche. Passe-la en vœu pour voir les autres." : null), zF),
      h("div", { cls: "cpt-deux" }, h("section", { cls: "cpt-bloc", id: "pl-dossier" }, h("div", { cls: "cpt-et-h" }, h("h2", null, "Mon dossier"), cD), zD),
        h("div", { cls: "pl-col" }, h("section", { cls: "cpt-bloc", id: "pl-rappels" }, h("h2", null, "Mes rappels"), zR),
          h("section", { cls: "cpt-bloc" }, h("h2", null, "Activités et centres d'intérêt"), h("p", null, "Les quatre textes facultatifs de ton dossier, 1 500 caractères chacun. Prépare-les ici, puis copie-les dans Parcoursup."), zT))),
      h("p", { cls: "pl-src" }, "D'après le calendrier et la documentation officiels de Parcoursup. En cas de doute, ton dossier Parcoursup fait foi."));
  }
  function fete(f, avant) { if (!avant && complet(f)) O.reussite((sv(f.id).s ? "Tout est prêt : " : "C'est fait : ") + f.university, function () {}); }

  function agenda() {
    function t(x) { return String(x).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n"); }
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CapSup//Rappels//FR", "CALSCALE:GREGORIAN"], st = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    S().suivi.p.filter(function (r) { return r.d && !r.ok; }).forEach(function (r) { var d = new Date(r.d + "T12:00:00Z"), n = new Date(+d + 864e5).toISOString().slice(0, 10); L.push("BEGIN:VEVENT", "UID:" + r.id + "@capsup.org", "DTSTAMP:" + st, "DTSTART;VALUE=DATE:" + r.d.replace(/-/g, ""), "DTEND;VALUE=DATE:" + n.replace(/-/g, ""), "SUMMARY:" + t(r.t), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + t(r.t), "TRIGGER:-P1D", "END:VALARM", "END:VEVENT"); });
    var a = h("a", { href: URL.createObjectURL(new Blob([L.concat("END:VCALENDAR", "").join("\r\n")], { type: "text/calendar" })), download: "capsup-mes-rappels.ics" }); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  /* ---------- atelier : lettres et activités ---------- */
  var ACT = {
    "act-1": { i: "groups", t: "Mes expériences d'encadrement ou d'animation", c: "Tutorat, animation, club, soutien scolaire", q: [["Qui as-tu encadré ou aidé ?", "Des enfants, des élèves plus jeunes, une équipe : dis où et à quel rythme."], ["Quel était ton rôle exact ?", "Ce que tu faisais toi, pas seulement le nom de la structure."], ["Qu'as-tu appris ?", "Une qualité, avec le moment où tu en as eu besoin."]] },
    "act-2": { i: "handshake", t: "Mon engagement citoyen", c: "Association, conseil de la vie lycéenne, bénévolat", q: [["Pour quelle cause ou quel groupe t'engages-tu ?", "Association, vie du lycée, projet collectif."], ["Pourquoi celle-là ?", "Parcoursup t'invite à expliquer tes motivations."], ["Qu'as-tu fait concrètement ?", "Une action et son résultat valent mieux qu'une liste."]] },
    "act-3": { i: "work", t: "Mon expérience professionnelle", c: "Stage, job, observation en entreprise", q: [["Où et combien de temps ?", "Stage de seconde, job d'été, aide régulière."], ["Quelles tâches as-tu faites ?", "Cite celles qui parlent à la formation visée."], ["Qu'est-ce que cela t'a appris sur la suite ?", "Un métier confirmé, ou écarté : les deux comptent."]] },
    "act-4": { i: "public", t: "Ouverture au monde", c: "Sport, culture, langues, parcours particulier", q: [["Quelles pratiques sportives ou culturelles ?", "Depuis quand, à quel niveau, à quel rythme."], ["As-tu un parcours particulier ?", "Séjour à l'étranger, section, concours, projet personnel."], ["Quel lien avec tes études ?", "Régularité, curiosité, travail d'équipe : donne un exemple."]] }
  };
  var QL = [["Qu'est-ce qui t'attire dans cette formation ?", "Un cours, une méthode, un projet précis. « Votre formation réputée » ne dit rien de toi."], ["Qu'as-tu fait pour la connaître ?", "Portes ouvertes, échange avec un étudiant, lecture des attendus."], ["Quelles compétences as-tu déjà ?", "Relie-les aux attendus de la fiche, avec un exemple pour chacune."], ["Et après ?", "Une poursuite d'études ou un domaine qui t'intéresse, même si ce n'est pas figé."]];

  function net(t) { return String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  var VAGUE = " universite lycee ecole institut college faculte grande grandes ecoles sciences science school business university management commerce international campus saint sainte paris france superieure superieur nationale national privee public general licence bachelor programme economie gestion droit ";
  function mots(f) { var v = " " + net(f.city) + " "; return net(f.university).split(" ").filter(function (m) { return m.length > 4 && VAGUE.indexOf(" " + m + " ") < 0 && v.indexOf(" " + m + " ") < 0; }); }
  function extraits(f) { // phrases de la fiche CapSup qui parlent de la lettre, telles quelles
    var o = []; (function v(x) { if (typeof x === "string") x.split(/\n|(?:\.\s)/).forEach(function (p) { p = p.replace(/^[•\s-]+/, "").trim(); if (/lettres? de motivation|projet de formation motivé/i.test(p) && p.length < 420 && o.indexOf(p) < 0) o.push(p); }); else if (x && typeof x === "object") Object.keys(x).forEach(function (k) { v(x[k]); }); })(f);
    return o.filter(function (p, i) { return !o.some(function (q, j) { return j !== i && q.length > p.length && q.indexOf(p) >= 0; }); }).slice(0, 3);
  }
  function phrases(t) { return t.split(/[.!?\n]+/).map(net).filter(function (p) { return p.length >= 40; }); }
  function controles(id, f, t) {
    var R = [], n = t.length, N = " " + net(t) + " ", U = S().U;
    if (!n) return R;
    R.push(n > MAXI ? ["warning", pl(n - MAXI, "caractère") + " de trop pour la limite habituelle de 1 500" + (f ? ". Certaines formations acceptent plus : vérifie dans ton dossier" : "")] : ["check", "Longueur : dans la limite de 1 500 caractères"]);
    if (net(U.prenom).length > 1 && N.indexOf(" " + net(U.prenom) + " ") >= 0) R.push(["warning", "Ton prénom apparaît. Parcoursup demande de ne pas donner ton identité"]);
    if (f) {
      var mine = " " + net([f.university, f.name, f.city].join(" ")) + " ", vu = {};
      S().favs.map(fiche).filter(Boolean).forEach(function (g) { if (g.id === f.id || g.university === f.university) return; mots(g).forEach(function (m) { if (!vu[m] && mine.indexOf(" " + m + " ") < 0 && N.indexOf(" " + m + " ") >= 0) { vu[m] = 1; R.push(["warning", "Tu cites « " + m.charAt(0).toUpperCase() + m.slice(1) + " » (" + g.university + ") dans une lettre pour " + f.university]); } }); });
      var P = phrases(t); Object.keys(textes || {}).forEach(function (k) { if (k === id || ACT[k]) return; var Q = phrases(textes[k].t), c = P.filter(function (p) { return Q.indexOf(p) >= 0; }).length, g = fiche(k); if (c) R.push(["warning", pl(c, "phrase identique", "phrases identiques") + " à ta lettre pour " + (g ? g.university : "une autre formation") + ". Parcoursup déconseille le copier-coller"]); });
      if (n > 300) { var perso = citables(f).concat([f.name]).concat(mots(f)).some(function (m) { return N.indexOf(" " + net(m) + " ") >= 0; }); R.push(perso ? ["check", "Elle cite un élément propre à la formation"] : ["lightbulb", "Cite un élément propre à la formation : un cours, une méthode, un projet"]); }
    }
    return R;
  }
  function citables(f) { var L = f.legacy || {}, c = (f.coreCompetencies && f.coreCompetencies.length ? f.coreCompetencies : L.matieres) || []; return (Array.isArray(c) ? c : []).filter(function (x) { return typeof x === "string" && x.length < 60; }).slice(0, 8); }

  // Texte pas encore enregistré : gardé dans cet onglet, pour ce compte seulement
  function cle(id) { return "cs_brouillon_" + id; }
  function secours(id, v, m) { try { v === undefined ? sessionStorage.removeItem(cle(id)) : sessionStorage.setItem(cle(id), JSON.stringify({ u: S().U.email, t: v, m: m })); } catch (e) {} }
  function repris(id) { try { var x = JSON.parse(sessionStorage.getItem(cle(id)) || "null"); return x && x.u === S().U.email ? x : null; } catch (e) { return null; } }

  // Brouillon écrit sur un guide public avant d'ouvrir l'espace : gardé dans ce navigateur jusqu'à ce qu'il soit rangé
  function venu(v) { try { if (v === null) return localStorage.removeItem("cs_guide_texte"); var x = JSON.parse(localStorage.getItem("cs_guide_texte") || "null"); return x && typeof x.t === "string" && x.t.trim() ? x : null; } catch (e) { return null; } }
  // Notes de l'écriture guidée : dans cet onglet, pour ce compte seulement. Le texte, lui, est enregistré avec la lettre.
  function notes(id, v) { try { var k = "cs_pas_" + id; if (v === null) return sessionStorage.removeItem(k); if (v) return sessionStorage.setItem(k, JSON.stringify({ u: S().U.email, st: v })); var x = JSON.parse(sessionStorage.getItem(k) || "null"); return x && x.u === S().U.email ? x.st : null; } catch (e) { return null; } }
  // Un texte déjà écrit retrouve sa place, paragraphe par paragraphe, sans rien perdre
  function decouper(t, n) { var P = t.trim().split(/\n{2,}/).filter(function (x) { return x.trim(); }); return P.length <= n ? P : P.slice(0, n - 2).concat(P.slice(n - 2, -1).join("\n\n"), P[P.length - 1]); }

  function atelier(id, imp) {
    var attente = h("div", { cls: "cpt-att" }, h("span", { cls: "cpt-rond" }), "Ouverture de ton texte…"); O.poser(attente);
    api("lettres").then(function (j) { textes = j.lettres; if (attente.isConnected) O.poser(editeur(id, imp)); }, function (e) { if (attente.isConnected) { bulle(e.message); O.retour(); } });
  }
  function editeur(id, imp) {
    var A = ACT[id], f = !A && fiche(id), L = textes[id] || { t: "", s: "", m: 0 }, r = repris(id), rep = !!r && r.t !== L.t, base = rep ? r.m : L.m, // version de départ du brouillon : le serveur signale s'il y en a une plus récente
      statut = L.s, envoye = L.t, minuteur, cours = null, supprime = false;
    var zone = h("textarea", { cls: "pl-zone", id: "pl-zone", maxlength: LIMITE, spellcheck: "true", lang: "fr", placeholder: A ? "Commence par un exemple concret…" : "Commence par ce qui t'a donné envie de cette formation…" }); zone.value = rep ? r.t : L.t;
    var cpt = h("strong"), jauge = h("i"), sauve = h("span", { cls: "pl-sauve", role: "status" }), ctl = h("ul", { cls: "pl-ctl", "aria-live": "polite" }), alerte = h("div"), etats = h("div", { cls: "pl-etats", role: "group", "aria-label": "Avancement" });
    var ETATS = A ? [["", "Brouillon"], ["relue", "Relue"], ["deposee", "Copiée dans Parcoursup"], ["non", "Je la laisse vide"]] : [["", "Brouillon"], ["relue", "Relue par quelqu'un"], ["deposee", f && hors(f) ? "Envoyée à l'école" : "Déposée sur Parcoursup"], ["non", "Non demandée"]];

    function maj() { var n = zone.value.length; cpt.textContent = n.toLocaleString("fr-FR"); jauge.style.width = Math.min(100, n / MAXI * 100) + "%"; jauge.className = n > MAXI ? "trop" : ""; ctl.replaceChildren.apply(ctl, controles(id, f, zone.value).map(function (c) { return h("li", { cls: "pl-c-" + c[0] }, ic(c[0]), h("span", null, c[1])); })); ctl.hidden = !ctl.firstChild; }
    function dire(t, c) { sauve.textContent = t; sauve.className = "pl-sauve" + (c ? " " + c : ""); }
    function rEtats() { etats.replaceChildren.apply(etats, ETATS.map(function (e) { return h("button", { type: "button", "aria-pressed": String(statut === e[0]), on: { click: function () { choisir(e[0]); } } }, e[1]); })); }
    function choisir(s) {
      if (s === statut) return;
      if ((s === "relue" || s === "deposee") && !zone.value.trim()) return bulle("Écris d'abord ton texte.");
      var av = statut, avant = f && complet(f); statut = s; rEtats(); clearTimeout(minuteur);
      envoyer(false, true).then(function (ok) { if (!ok) { statut = av; rEtats(); } else if (f && S().favs.indexOf(id) >= 0) fete(f, avant); });
    }
    function envoyer(force, meme) {
      if (supprime) return Promise.resolve(true);
      if (cours) return cours.then(function () { return envoyer(force, meme); });
      var t = zone.value, s = statut; if (!meme && !force && t === envoye && s === (textes[id] || { s: "" }).s) return Promise.resolve(true);
      clearTimeout(minuteur); dire("Enregistrement…");
      cours = api("lettre", { id: id, texte: t, statut: s, m: base, force: !!force }).then(function (j) {
        cours = null; base = j.m; envoye = t; if (j.m) textes[id] = { t: t, s: s, m: j.m }; else delete textes[id]; recu(j); alerte.replaceChildren();
        if (zone.value === t) { secours(id); dire("Enregistré", "ok"); } else planifier(); return true;
      }, function (e) {
        cours = null; if (e.j && e.j.conflit) { conflit(e.j.conflit); return false; }
        dire("Pas encore enregistré", "non"); if (enCours) { clearTimeout(minuteur); minuteur = setTimeout(envoyer, 12000); } if (meme) bulle(e.message); return false;
      });
      return cours;
    }
    function planifier() { clearTimeout(minuteur); minuteur = setTimeout(envoyer, 2000); }
    function conflit(c) {
      dire("Deux versions", "non"); clearTimeout(minuteur);
      alerte.replaceChildren(h("div", { cls: "pl-conf", role: "alert" }, h("strong", null, "Ce texte a été modifié sur un autre appareil"), h("p", null, "Choisis la version à garder. L'autre sera remplacée."), h("blockquote", null, c.t.trim() ? c.t.slice(0, 260) + (c.t.length > 260 ? "…" : "") : "(vide)"),
        h("div", { cls: "cpt-duo" }, btn("Garder mon texte", function () { envoyer(true); }, "cpt-p"), btn("Prendre l'autre", function () { zone.value = envoye = c.t; statut = c.s; base = c.m; textes[id] = c; secours(id); alerte.replaceChildren(); rEtats(); maj(); dire("Enregistré", "ok"); mode("libre"); }, "cpt-s"))));
    }
    function inserer(x) { var a = zone.selectionStart, b = zone.selectionEnd, v = zone.value, esp = a && !/\s$/.test(v.slice(0, a)) ? " " : ""; if (v.length + x.length + 2 > LIMITE) return; zone.setRangeText(esp + x, a, b, "end"); zone.focus(); zone.dispatchEvent(new Event("input", { bubbles: true })); }
    zone.addEventListener("input", function () { secours(id, zone.value, base); if (statut === "relue" || statut === "non") { statut = ""; rEtats(); } dire("…"); maj(); if (!alerte.firstChild) planifier(); });
    zone.addEventListener("blur", function () { if (zone.value !== envoye && !alerte.firstChild) envoyer(); });

    var cop = btn("Copier le texte", function () { (navigator.clipboard ? navigator.clipboard.writeText(zone.value) : Promise.reject()).then(function () { bulle("Texte copié"); }, function () { zone.focus(); zone.select(); bulle("Copie le texte sélectionné"); }); }, "cpt-p", "content_copy");
    var relire = navigator.share ? btn("Faire relire", function () { if (!zone.value.trim()) return bulle("Écris d'abord ton texte."); navigator.share({ text: zone.value }).catch(function () {}); }, "cpt-s", "send") : null;
    var sup = h("button", { type: "button", cls: "cpt-lien cpt-rouge", on: { click: function () { if (!sup.dataset.s) { sup.dataset.s = 1; sup.textContent = "Confirmer la suppression"; return; } var t = zone.value, s = statut; clearTimeout(minuteur); zone.value = ""; statut = ""; envoyer(true).then(function (ok) { if (ok) { supprime = true; secours(id); notes(id, null); O.retour(); bulle("Texte supprimé"); } else { zone.value = t; statut = s; rEtats(); maj(); } }); } } }, "Supprimer ce texte");
    var C = f ? citables(f) : [], X = f ? extraits(f) : [], dv = f && (f.legacy || {}).date_verification;
    enCours = { vider: function () { clearTimeout(minuteur); if (!supprime && !alerte.firstChild && zone.value !== envoye) return envoyer(); }, partir: function () { if (!supprime && !alerte.firstChild && zone.value !== envoye) api("lettre", { id: id, texte: zone.value, statut: statut, m: base }, true).catch(function () {}); } };
    rEtats(); maj(); dire(L.t ? "Enregistré" : "", "ok"); if (rep) { dire("Texte récupéré", "ok"); planifier(); }

    /* deux façons d'écrire le même texte : guidée ou libre */
    var n = A ? 3 : 4, zPas = h("section", { cls: "cpt-bloc pl-pas" }), zLib, modes = h("div", { cls: "pl-mode", role: "group", "aria-label": "Façon d'écrire" }), demande = h("div"), zSau = h("div", null, sauve), zEta = h("div", null, etats);
    function ecrireZone(t) { if (t === zone.value.trim()) return; zone.value = t; zone.dispatchEvent(new Event("input", { bubbles: true })); }
    function guide() {
      var st = notes(id) || { e: 0, n: {}, p: [], c: {} }; if ((st.p || []).map(function (x) { return (x || "").trim(); }).filter(Boolean).join("\n\n") !== zone.value.trim()) st.p = decouper(zone.value, n);
      zPas.replaceChildren(window.csPas({ type: A ? "act" : "lettre", rubrique: A && window.csPas.RUBRIQUES[id], nom: f ? f.name : "", cours: C, extraits: X.map(function (x) { return x + (/[.!?…]$/.test(x) ? "" : "."); }), dire: bulle,
        lire: function () { return st; }, ecrire: function (s, t) { notes(id, s); if (t.length <= LIMITE) ecrireZone(t); },
        fin: function (t, s, b, copier) { return [b(A ? "Voir mon texte" : "Voir ma lettre", function () { mode("libre"); }, "cpt-p", "edit_note"), b("Copier", copier, "cpt-s", "content_copy")]; } }));
    }
    function mode(m) {
      var p = m === "pas"; if (p) guide(); zPas.hidden = !p; zLib.hidden = p;
      if (p) zPas.append(h("div", { cls: "pl-pas-b" }, etats, sauve)); else { zEta.append(etats); zSau.append(sauve); }
      modes.replaceChildren.apply(modes, [["pas", "format_list_numbered", "Pas à pas"], ["libre", "edit_note", "Écrire librement"]].map(function (x) { return h("button", { type: "button", "aria-pressed": String(x[0] === m), on: { click: function () { mode(x[0]); } } }, ic(x[1]), x[2]); }));
    }
    function importer(t) { ecrireZone(t); if (imp.st) notes(id, imp.st); venu(null); demande.replaceChildren(); mode("libre"); bulle("Ton brouillon est rangé"); }

    var page = h("div", { cls: "pl-at" }, h("div", { cls: "pl-at-h" }, h("button", { type: "button", cls: "cpt-ret", "aria-label": "Retour à mes tâches", on: { click: function () { O.retour(); } } }, ic("arrow_back")), h("div", null, h("h2", { tabindex: "-1" }, A ? A.t : "Ma lettre de motivation"), h("p", null, A ? "Rubrique « Activités et centres d'intérêt »" : f ? f.name + " · " + f.university : "Formation retirée du catalogue"))),
      demande, h("div", { cls: "pl-mode-l" }, modes, h("a", { href: A ? "/activites-centres-interet-parcoursup/" : "/lettre-de-motivation-parcoursup/", target: "_blank", rel: "noopener" }, ic("menu_book"), "Conseils et méthode")), alerte, zPas,
      zLib = h("div", { cls: "pl-at-g" }, h("section", { cls: "cpt-bloc pl-ed" }, h("div", { cls: "pl-cpt" }, h("label", { for: "pl-zone" }, cpt, " sur 1 500 caractères"), zSau), h("div", { cls: "cpt-et-b" }, jauge), zone, zEta, ctl, h("div", { cls: "pl-act" }, cop, relire, sup)),
        h("aside", { cls: "pl-aide" }, h("section", { cls: "cpt-bloc" }, h("h2", null, "Des questions pour démarrer"), h("ol", { cls: "pl-q" }, (A ? A.q : QL).map(function (q) { return h("li", null, h("strong", null, q[0]), h("span", null, q[1])); })), A ? null : h("p", null, "Structure conseillée par Parcoursup : une phrase d'introduction, un développement, une phrase de conclusion.")),
          C.length ? h("section", { cls: "cpt-bloc" }, h("h2", null, "Au programme"), h("p", null, "Touche un cours pour le citer dans ta lettre."), h("div", { cls: "pl-puces" }, C.map(function (x) { return h("button", { type: "button", on: { click: function () { inserer(x); } } }, x); }))) : null,
          X.length ? h("section", { cls: "cpt-bloc" }, h("h2", null, "Ce que dit notre fiche"), h("ul", { cls: "pl-ex" }, X.map(function (x) { return h("li", null, x + (/[.!?…]$/.test(x) ? "" : ".")); })), dv ? h("p", null, "Vérifié le " + (O.dateFr(dv) || dv) + ". Relis la fiche Parcoursup 2027.") : null) : null,
          h("section", { cls: "cpt-bloc pl-ia" }, ic("info"), h("p", null, A ? "Relis-toi et fais relire ce texte par un proche ou un professeur." : "Parcoursup demande d'éviter ChatGPT et les outils équivalents. CapSup t'aide à trouver tes idées, mais n'écrit pas à ta place.")))));
    if (imp && zone.value.trim() && zone.value.trim() !== imp.t.trim()) demande.replaceChildren(h("div", { cls: "pl-conf", role: "alert" }, h("strong", null, "Il y a déjà un texte ici"), h("p", null, "Que faire du brouillon écrit sur le guide ?"), h("div", { cls: "cpt-duo" }, btn("L'ajouter à la suite", function () { var t = zone.value.trim() + "\n\n" + imp.t.trim(); imp.st = null; if (t.length > LIMITE) return bulle("Trop long : raccourcis d'abord le texte actuel."); importer(t); }, "cpt-p"), btn("Remplacer mon texte", function () { importer(imp.t.trim()); }, "cpt-s"))));
    if (imp && !demande.firstChild) importer(imp.t.trim().slice(0, LIMITE)); else mode(zone.value.trim() ? "libre" : "pas");
    return page;
  }
  function quitter() { var e = enCours; enCours = null; if (e) return e.vider(); }
  window.addEventListener("pagehide", function () { if (enCours) enCours.partir(); });

  return {
    panneau: panneau, quitter: quitter,
    // Avancement affiché sur la carte d'un favori
    avance: function (f) { if (["voeu", "confirme", ""].indexOf(sv(f.id).s) < 0) return null; var c = compte(taches(f)), e = sv(f.id).s ? etatLettre(f.id) : null; return h("button", { type: "button", cls: "pl-av", on: { click: function () { ouverte = f.id; O.montrer("etapes"); setTimeout(function () { var d = document.querySelector('[data-f="' + f.id + '"]'); if (d) d.scrollIntoView({ block: "center" }); }, 60); } } }, h("span", { cls: "pl-av-b" }, h("i", { style: "width:" + c[0] / c[1] * 100 + "%" })), h("span", null, c[0] + " sur " + pl(c[1], "tâche"), e ? " · Lettre : " + e[1].toLowerCase() : ""), ic("arrow_forward")); }
  };
};
