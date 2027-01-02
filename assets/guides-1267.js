/* CapSup v111 — guides publics : menu, sommaire, listes à cocher, calendrier, aide pas à pas. Rien n'est envoyé. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function lire(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function ecrire(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function mesurer(n, d) { try { if (window.umami) window.umami.track(n, d); } catch (e) {} }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function dire(t) { var o = $(".cs-bulle"); if (o) o.remove(); var b = el("div", "cs-bulle", t); b.setAttribute("role", "status"); document.body.appendChild(b); setTimeout(function () { b.remove(); }, 3600); }

  /* menu du téléphone */
  var m = $(".g-menu"), nav = $("#g-m");
  if (m) {
    /* le panneau se déroule : il lui faut deux boîtes, une qui coupe et une qui porte les marges */
    var coupe = el("div", "cs-mm-c"), bloc = el("div", "cs-mm-i"), ouvert = false;
    while (nav.firstChild) bloc.appendChild(nav.firstChild);
    coupe.appendChild(bloc); nav.appendChild(coupe); nav.classList.add("cs-mm"); nav.hidden = false;
    var ouvrir = function (o) { ouvert = o; nav.classList.toggle("cs-mm-o", o); m.setAttribute("aria-expanded", o); };
    m.addEventListener("click", function () { ouvrir(!ouvert); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && ouvert) { ouvrir(false); m.focus(); } });
  }

  /* compte ouvert : l'initiale remplace l'icône, comme sur le reste du site */
  var garde = false; try { garde = !!localStorage.getItem("cs_compte"); } catch (e) {}
  function compte() {
    var u = window.csCompte && window.csCompte.compte(), c = $(".cs-navc");
    if (!c && (garde || u)) {
      c = el("a", "cs-navc"); c.href = "/#compte"; c.title = "Mon compte"; c.setAttribute("aria-label", "Mon compte");
      var i = el("span", "material-symbols-outlined text-[18px]", "person"); i.setAttribute("aria-hidden", "true"); c.appendChild(i);
      var l = $(".g-top-d .cs-navl"); if (l) l.style.display = "none"; $(".g-top-d .cs-navi").replaceWith(c);
      var a = el("a", "g-nav-a", "Mon compte"); a.href = "/#compte"; $(".cs-menuc").replaceWith(a);
    }
    if (c && u && u.prenom) { c.textContent = u.prenom.slice(0, 1).toUpperCase(); c.classList.add("cs-navc-on"); }
  }
  $$("[data-compte]").forEach(function (a) { a.addEventListener("click", function (e) { if (window.csCompte && !e.metaKey && !e.ctrlKey) { e.preventDefault(); window.csCompte.ouvrir(a.dataset.compte === "connexion"); } }); });
  window.addEventListener("cs-compte", compte); compte();

  /* sommaire : la partie lue */
  var liens = $$(".g-som a");
  if (liens.length && window.IntersectionObserver) {
    var S = liens.map(function (a) { return $(a.getAttribute("href")); }), vus = new Set(), io = new IntersectionObserver(function (L) {
      L.forEach(function (x) { if (x.isIntersecting) vus.add(x.target); else vus.delete(x.target); });
      var i = S.findIndex(function (s) { return vus.has(s); }); if (i < 0) return;
      liens.forEach(function (a, j) { a.classList.toggle("ici", i === j); if (i === j) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      var o = liens[i].closest("ol"); if (o.scrollWidth > o.clientWidth) o.scrollLeft = liens[i].offsetLeft - o.offsetLeft - 16;
    }, { rootMargin: "-90px 0px -55% 0px" });
    S.forEach(function (s) { io.observe(s); });
  }

  /* listes à cocher, gardées dans ce navigateur */
  $$("[data-coches]").forEach(function (z) {
    var k = "cs_coches_" + z.dataset.coches, v = lire(k) || {};
    $$("input", z).forEach(function (i, n) { i.checked = !!v[n]; i.addEventListener("change", function () { v[n] = i.checked; ecrire(k, v); }); });
  });

  /* calendrier : étapes passées, prochaine étape, mois en cours (heure de Paris) */
  var etapes = $$(".cal-st[data-d]");
  if (etapes.length) {
    var J = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()), n = function (d) { return Date.parse(d + "T12:00:00Z") / 864e5; }, pro = null;
    etapes.forEach(function (e) {
      var d = e.dataset.d.split("/"), f = d[1] || d[0], b = null;
      e.classList.remove("cal-st-future");
      if (f < J) { e.classList.add("cal-st-past"); b = el("span", "cal-badge cal-badge-p", "Passé"); }
      else if (!pro) { pro = { e: e, d: d[0] <= J ? f : d[0], t: $("time", e).textContent, cours: d[0] <= J }; e.classList.add("cal-st-next"); b = el("span", "cal-badge", pro.cours ? "En ce moment" : "Prochaine étape"); }
      else e.classList.add("cal-st-future");
      if (b) $(".cal-st-t", e).append(b);
    });
    var P = $("#prochaine");
    if (pro) {
      var r = Math.round(n(pro.d) - n(J));
      $(".cal-next-n", P).textContent = r; $(".cal-next-u", P).textContent = r > 1 ? "jours" : "jour"; $(".cal-next-t", P).textContent = pro.t; $(".cal-next-k", P).textContent = pro.cours ? (r ? "En ce moment" : "Aujourd'hui") : "Prochaine étape";
      $(".cal-next-d", P).textContent = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(pro.d + "T12:00:00Z")).replace(/ 1 /, " 1er ");
    } else P.hidden = true;
    var x = (n(J) - n("2026-10-01")) / 365 * 100, T = $(".cal-today"); if (x >= 0 && x <= 100) { T.style.left = x + "%"; T.hidden = false; }
    var M = $$(".g-mois [data-m]").filter(function (d, i, A) { var a = d.dataset.m, z = A[i + 1] ? A[i + 1].dataset.m : "2027-10"; return J.slice(0, 7) >= a && J.slice(0, 7) < z; })[0];
    if (M) { M.classList.add("ici"); $(".g-mois-h", M).append(el("span", "g-ici", "En ce moment")); }
  }

  /* aide pas à pas : le brouillon reste ici jusqu'à ce que l'élève demande à le garder dans son espace */
  var z = $("[data-pas]");
  if (z && window.csPas) {
    var lettre = z.dataset.pas === "lettre", type = "lettre", hote = el("div");
    var cle = function () { return "cs_pas_" + type; };
    var monter = function () {
      hote.replaceChildren(window.csPas({ type: lettre ? "lettre" : "act", rubrique: window.csPas.RUBRIQUES[type], dire: dire,
        lire: function () { return lire(cle()); }, ecrire: function (s) { if (!z.dataset.mesure) { z.dataset.mesure = 1; mesurer("aide-commencee", { type: type }); } document.body.classList.add("g-ecrit"); ecrire(cle(), s); },
        vider: function () { ecrire(cle(), null); dire("Brouillon effacé"); },
        fin: function (t, s, btn, copier) {
          return [btn("Garder dans mon espace", function () {
            if (!ecrire("cs_guide_texte", { t: t, type: type, st: s, form: (s.n && s.n.form || "").slice(0, 200) })) return dire("Ton navigateur bloque l'enregistrement : copie ton texte.");
            mesurer("aide-gardee", { type: type }); location.href = "/#compte";
          }, "cpt-p", "bookmark_add"), btn("Copier", function () { mesurer("aide-copiee", { type: type }); copier(); }, "cpt-s", "content_copy")];
        } }));
    };
    z.replaceChildren();
    if (!lettre) {
      var R = window.csPas.RUBRIQUES, ch = el("div", "g-choix"); ch.setAttribute("role", "group"); ch.setAttribute("aria-label", "Rubrique");
      type = Object.keys(R).filter(function (k) { return lire("cs_pas_" + k); })[0] || "act-1";
      Object.keys(R).forEach(function (k) {
        var b = el("button"), i = el("span", "material-symbols-outlined", R[k].i); b.type = "button"; i.setAttribute("aria-hidden", "true"); b.append(i, R[k].t); b.setAttribute("aria-pressed", k === type);
        b.addEventListener("click", function () { type = k; $$("button", ch).forEach(function (o) { o.setAttribute("aria-pressed", o === b); }); monter(); }); ch.append(b);
      });
      z.append(ch);
    }
    z.append(hote); monter();
  }
})();
