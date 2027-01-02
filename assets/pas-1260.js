/* CapSup v111 — aide pas à pas pour écrire une lettre de motivation ou un texte « Activités et centres d'intérêt ».
   Utilisée par les guides publics (guides-1267.js) et par l'atelier du compte (plan-1260.js).
   Tout est écrit par l'élève : cette aide pose des questions, rappelle ses notes et relit. Elle ne rédige rien.
   Règles : fiches élève Parcoursup « Rédiger une lettre de motivation » et « Activités et centres d'intérêt », FAQ « Compléter son dossier ».
   Les longueurs conseillées par partie sont des repères CapSup, pas des règles officielles. */
window.csPas = function (O) {
  "use strict";
  var MAXI = 1500, lettre = O.type === "lettre";
  // Espaces insécables de la typographie française, pour ne jamais isoler « » : ; ? ! en début de ligne
  function fr(x) { return typeof x === "string" ? x.replace(/ ([:;?!»%])/g, "\u00a0$1").replace(/« /g, "«\u00a0") : x; }
  function h(t, a) {
    var e = document.createElement(t); a = a || {};
    Object.keys(a).forEach(function (k) { var v = a[k]; if (v == null || v === false) return; if (k === "cls") e.className = v; else if (k === "on") Object.keys(v).forEach(function (x) { e.addEventListener(x, v[x]); }); else e.setAttribute(k, v === true ? "" : v); });
    (function mets(l) { l.forEach(function (c) { if (c == null || c === false) return; if (Array.isArray(c)) mets(c); else e.append(t === "textarea" ? c : fr(c)); }); })([].slice.call(arguments, 2));
    return e;
  }
  function ic(n) { return h("span", { cls: "material-symbols-outlined", "aria-hidden": "true" }, n); }
  function btn(t, f, c, i) { return h("button", { type: "button", cls: "cpt-btn " + c, on: { click: f } }, i && i !== "arrow_forward" ? ic(i) : null, h("span", null, t), i === "arrow_forward" ? ic(i) : null); }
  function pl(n, s) { return n.toLocaleString("fr-FR") + " " + s + (n > 1 ? "s" : ""); }

  /* ---------- le parcours ---------- */
  var LETTRE = [
    { c: "Formation", i: "menu_book", t: "Note ce que la formation attend", b: "Ouvre sa fiche Parcoursup. Ces notes te serviront à chaque étape : sans elles, la lettre pourrait partir n'importe où.",
      ch: [["form", "Nom exact de la formation", "Comme écrit sur sa fiche", "Recopie le libellé officiel. Pour un BUT, écris « BUT » : l'IUT est l'établissement."],
        ["cours", "Un cours, une méthode ou un projet qui t'attire", "Ex. : des projets menés en groupe avec des associations", "Regarde le contenu et l'organisation des enseignements.", 1],
        ["att", "Deux attendus ou critères de la formation", "Ex. : travail régulier, qualité de l'expression écrite", "Rubrique « Comprendre les critères d'analyse des candidatures ».", 1],
        ["dem", "Ce que tu as fait pour la connaître", "Ex. : portes ouvertes, échange avec une étudiante", "Rien encore ? Note ce que tu peux faire avant le 1er avril.", 1]] },
    { c: "Preuves", i: "fact_check", t: "Trouve un exemple pour chaque qualité", b: "Une qualité sans exemple ne convainc pas. Pars des attendus, et cherche un moment précis où tu l'as montrée.", paires: 3,
      ex: ["Travail régulier", "Un carnet de lecture tenu toute l'année de première"], pistes: ["Un devoir ou un projet dont tu es fier", "Une matière où tu as progressé, et comment", "Un engagement : délégué, association, tutorat", "Un sport ou un instrument suivi plusieurs années", "Un stage, un job, une aide régulière à un proche"] },
    { c: "Introduction", i: "flag", k: 0, t: "Une phrase d'introduction", b: "Dis la formation que tu demandes et la raison principale. Une seule phrase suffit.", l: [100, 220], notes: ["form", "cours"],
      co: ["Cite le nom exact de la formation.", "Donne une raison qui t'appartient, pas une généralité sur le domaine.", "Pas de « Moi, je… » : Parcoursup le déconseille."],
      de: ["Je sollicite une place en ", "Je souhaite étudier ", "Étudier dans votre université me permettrait de "],
      av: "Passionné depuis toujours par le droit, je souhaite intégrer votre prestigieuse université.", ap: "Je sollicite une place en licence de droit pour comprendre comment une règle écrite s'applique à une situation réelle.", pq: "La première phrase irait dans toutes les lettres. La seconde dit ce que tu cherches." },
    { c: "Pourquoi elle", i: "school", k: 1, t: "Pourquoi cette formation", b: "Montre que tu sais ce que tu vas y faire, et pourquoi cela te convient.", l: [350, 550], notes: ["cours", "dem"],
      co: ["Cite un ou deux éléments précis : un cours, une méthode, un projet.", "Explique le lien avec toi : « parce que » est le mot le plus utile de cette partie.", "Raconte ce que tu as fait pour te renseigner, et ce que tu en as retenu."],
      de: ["Les cours de … m'intéressent particulièrement parce que ", "Lors de la journée portes ouvertes, ", "En échangeant avec ", "Cette spécialisation est en lien avec "],
      av: "Votre formation propose des cours intéressants et de nombreux débouchés.", ap: "Le cours de droit constitutionnel m'attire parce que, en HGGSP, j'ai préféré comparer deux constitutions plutôt que retracer une chronologie.", pq: "La seconde phrase cite un cours, puis le relie à une expérience de lycée." },
    { c: "Atouts", i: "star", k: 2, t: "Ce qui te prépare à réussir", b: "Reprends les attendus un par un : la qualité, l'exemple, ce que tu en as appris.", l: [400, 650], notes: ["att", "paires"],
      co: ["Deux atouts bien montrés valent mieux que cinq adjectifs.", "Donne une durée, une fréquence ou un résultat.", "Tu as un point faible ? Dis ce que tu fais pour progresser."],
      de: ["J'ai appris à ", "Au cours de mon stage, ", "Compte tenu de mes expériences en ", "Pour progresser en "],
      av: "Je suis sérieux, motivé et j'aime le travail en équipe.", ap: "J'ai tenu la trésorerie de l'association sportive de mon lycée pendant deux ans. J'y ai appris à vérifier mes calculs et à rendre des comptes.", pq: "Aucun adjectif dans la seconde version : le lecteur conclut tout seul." },
    { c: "Conclusion", i: "rocket_launch", k: 3, t: "Ton projet, en une ou deux phrases", b: "Dis où cette formation peut te mener. Un domaine suffit : le projet a le droit d'être ouvert.", l: [100, 260], notes: ["apres"],
      ch1: ["apres", "Et après cette formation ?", "Ex. : un master, une école, un domaine qui t'intéresse"],
      co: ["Reste honnête : « j'envisage » vaut mieux qu'un métier inventé.", "Termine par une formule de politesse courte.", "Ne signe pas : ton nom et ton prénom ne doivent pas apparaître."],
      de: ["Après cette formation, j'envisage ", "À plus long terme, ", "Je vous remercie de l'attention portée à ma candidature."],
      av: "Dans l'attente d'une réponse favorable, je reste à votre entière disposition pour un entretien.", ap: "Après la licence, j'envisage un master en droit de l'environnement. Je vous remercie de l'attention portée à ma candidature.", pq: "La seconde version donne une information. La première n'en donne aucune." },
    { c: "Relecture", i: "spellcheck", fin: 1, t: "Relis, puis fais relire", b: "Voici ta lettre assemblée. Touche un paragraphe pour le reprendre.",
      r: ["Je l'ai lue à voix haute, sans buter", "Le nom de la formation est exact", "Elle cite un élément propre à cette formation", "Chaque qualité a son exemple", "Mon nom et mon prénom n'apparaissent pas", "Quelqu'un d'autre l'a relue"] }
  ];
  var ACTIVITE = [
    { c: "Le tri", i: "list", t: "Fais la liste, puis choisis", b: "Note tout ce qui entre dans cette rubrique, même ce qui te paraît banal. Garde ensuite une ou deux activités à développer.",
      ch: [["liste", "Tout ce que tu as fait", (O.rubrique && O.rubrique.ex) || "Une activité par ligne", (O.rubrique && O.rubrique.c) || "", 1], ["choix", "L'activité que tu veux développer", "La plus longue, ou celle qui t'a le plus appris", "Celle dont tu pourrais parler cinq minutes sans notes."], ["duree", "Depuis quand, à quel rythme", "Ex. : quatre ans, deux heures par semaine", "Parcoursup conseille de préciser la durée et la fréquence."]] },
    { c: "Le contexte", i: "flag", k: 0, t: "Dis où, quand et avec qui", b: "En une ou deux phrases, le lecteur doit comprendre la situation.", l: [100, 300], notes: ["choix", "duree"],
      co: ["Donne la structure, la durée et la fréquence.", "Explique un sigle si le lecteur peut ne pas le connaître."], de: ["Depuis … ans, je pratique ", "Je participe à ", "J'ai effectué un stage de "],
      av: "Je fais du théâtre.", ap: "Depuis quatre ans, je suis un atelier de théâtre de deux heures par semaine, avec une représentation chaque année.", pq: "Durée, rythme et aboutissement : tout tient en une phrase." },
    { c: "Ton rôle", i: "person", k: 1, t: "Raconte ce que tu fais, toi", b: "Le nom de l'association compte moins que ta part dans l'action.", l: [250, 600], notes: ["choix"],
      co: ["Des verbes d'action : organiser, préparer, expliquer, réparer.", "Un moment précis vaut mieux qu'une description générale.", "Donne un résultat si tu en as un."], de: ["Mon rôle est de ", "J'ai organisé ", "J'encadre "],
      av: "J'aide les autres dans une association.", ap: "Chaque mercredi, j'aide deux élèves de sixième à faire leurs devoirs de mathématiques. J'ai fabriqué des cartes de révision qu'ils réutilisent seuls.", pq: "On voit qui, quand, quoi, et ce que cela a changé." },
    { c: "Le bilan", i: "lightbulb", k: 2, t: "Dis ce que tu en as appris", b: "C'est cette partie qui intéresse un enseignant : une qualité utile pour étudier.", l: [150, 400], notes: ["choix"],
      co: ["Une seule qualité, reliée à un moment.", "Fais le lien avec les études que tu demandes quand il existe."], de: ["J'y ai appris à ", "Cette expérience m'a montré que ", "Elle m'aide aujourd'hui à "],
      av: "Cela m'a beaucoup apporté sur le plan humain.", ap: "J'y ai appris à reformuler une consigne de trois façons différentes, ce qui m'aide aussi à préparer mes exposés.", pq: "La seconde phrase nomme ce qui a été appris, et à quoi cela sert." },
    { c: "Relecture", i: "spellcheck", fin: 1, t: "Relis, puis fais relire", b: "Voici ton texte assemblé. Touche une partie pour la reprendre.",
      r: ["J'ai précisé la durée et la fréquence", "On comprend ce que je faisais, moi", "J'ai donné au moins un exemple précis", "Tout est vrai et je pourrais en parler à l'oral", "Quelqu'un d'autre l'a relu"] }
  ];
  var E = lettre ? LETTRE : ACTIVITE, NB = E.filter(function (x) { return x.k != null; }).length;

  /* ---------- état ---------- */
  var st = Object.assign({ e: 0, n: {}, p: [], c: {} }, O.lire() || {});
  if (!(st.e >= 0 && st.e < E.length)) st.e = 0;
  if (O.nom && !st.n.form) st.n.form = O.nom;
  function garde() { O.ecrire(st, texte()); }
  function part(k) { return (st.p[k] || "").trim(); }
  function texte() { var l = []; for (var k = 0; k < NB; k++) if (part(k)) l.push(part(k)); return l.join("\n\n"); }
  function commence() { return !!texte() || Object.keys(st.n).some(function (k) { return k !== "form" && st.n[k]; }); }

  /* ---------- relecture automatique : des repères, jamais une note ---------- */
  var VIDES = ["depuis toujours", "depuis mon plus jeune âge", "depuis ma plus tendre enfance", "depuis que je suis petit", "prestigieu", "réputé", "réputation", "renommé", "votre excellence", "formation d'excellence", "de nombreux débouchés", "motivé et", "motivée et", "sérieux et", "sérieuse et", "dynamique", "sortir de ma zone de confort", "sur le plan humain", "m'a beaucoup apporté"];
  function relire(t, complet) {
    var R = [], b = t.toLowerCase().replace(/’/g, "'");
    if (!t.trim()) return R;
    if (/\bmoi,? je\b/.test(b)) R.push(["warning", "Parcoursup déconseille « Moi, je… ». Commence directement par « Je » ou par le fait."]);
    if (/je m'appelle|je me nomme|je me prénomme/.test(b)) R.push(["warning", "Ne donne ni ton nom ni ton prénom : Parcoursup le demande."]);
    var v = VIDES.filter(function (x) { return b.indexOf(x) >= 0; })[0]; if (v) R.push(["lightbulb", "« " + (v === "prestigieu" ? "prestigieux" : v) + " » pourrait figurer dans n'importe quelle lettre. Remplace-le par un fait."]);
    if (/\bfutur(e)? élève\b|élève de votre/.test(b)) R.push(["lightbulb", "Parcoursup conseille d'écrire « étudiant » ou « étudiante » pour parler de l'après-bac."]);
    if (/(diplôme|formation|admission|place|étudier|intégrer)[^.]{0,20}\biut\b/.test(b)) R.push(["lightbulb", "Le diplôme s'appelle un BUT. L'IUT est l'établissement."]);
    var L = t.split(/[.!?]+/).filter(function (p) { return p.trim().split(/\s+/).length > 40; }).length; if (L) R.push(["lightbulb", L > 1 ? L + " phrases dépassent 40 mots. Coupe-les en deux." : "Une phrase dépasse 40 mots. Coupe-la en deux."]);
    if (/\[|\]|…/.test(t)) R.push(["warning", "Il reste un début de phrase à compléter (« … »)."]);
    if (complet) {
      var P = t.split(/[.!?]+\s+/).filter(function (p) { return p.trim(); }), J = P.filter(function (p) { return /^(je |j['’])/i.test(p.trim()); }).length;
      if (P.length >= 5 && J / P.length > 0.6) R.push(["lightbulb", J + " phrases sur " + P.length + " commencent par « Je ». Varie les débuts."]);
      var n = t.length; R.unshift(n > MAXI ? ["warning", pl(n - MAXI, "caractère") + " de trop pour la limite habituelle de 1 500." + (lettre ? " Certaines formations acceptent plus : ton dossier l'indique." : "")] : ["check", "Longueur : " + pl(n, "caractère") + " sur 1 500."]);
      for (var k = 0; k < NB; k++) if (!part(k)) { R.push(["warning", "Une partie est vide : « " + E.filter(function (x) { return x.k === k; })[0].c + " »."]); break; }
    }
    return R;
  }
  function liste(z, R) { z.replaceChildren.apply(z, R.map(function (c) { return h("li", { cls: "pl-c-" + c[0] }, ic(c[0]), h("span", null, c[1])); })); z.hidden = !R.length; }

  /* ---------- écrans ---------- */
  var racine = h("div", { cls: "pas" }), fil = h("ol", { cls: "pas-fil" }), scene = h("div", { cls: "pas-scene" });
  racine.append(fil, scene);

  function champ(c) {
    var id = "pas-" + c[0], z = h(c[4] ? "textarea" : "input", { id: id, cls: "cpt-in pas-in", placeholder: c[2], maxlength: 600, rows: c[4] ? 2 : null, type: c[4] ? null : "text", autocomplete: "off" }); z.value = st.n[c[0]] || "";
    z.addEventListener("input", function () { st.n[c[0]] = z.value; garde(); });
    return h("div", { cls: "pas-ch" }, h("label", { for: id }, c[1]), c[3] ? h("p", null, c[3]) : null, z);
  }
  function rappel(e) {
    var L = [], T = { form: "Formation", cours: "Ce qui t'attire", att: "Attendus", dem: "Tes démarches", apres: "Après", choix: "Activité", duree: "Durée et rythme" };
    (e.notes || []).forEach(function (k) {
      if (k === "paires") for (var i = 0; i < 3; i++) { var q = (st.n["q" + i] || "").trim(), m = (st.n["m" + i] || "").trim(); if (q || m) L.push([q || "Exemple", m]); }
      else if (k !== "apres" && (st.n[k] || "").trim()) L.push([T[k], st.n[k].trim()]);
    });
    return L.length ? h("div", { cls: "pas-rap" }, h("strong", null, ic("note"), "Tes notes"), h("dl", null, L.map(function (x) { return [h("dt", null, x[0]), h("dd", null, x[1])]; }))) : null;
  }
  function ecranNotes(e) {
    if (!e.paires) return [h("div", { cls: "pas-chs" }, e.ch.map(champ)), lettre && O.cours && O.cours.length ? h("div", { cls: "pas-rap" }, h("strong", null, ic("menu_book"), "Au programme, d'après notre fiche"), h("div", { cls: "pl-puces" }, O.cours.map(function (x) { return h("button", { type: "button", on: { click: function () { var z = scene.querySelector("#pas-cours"); z.value = (z.value.trim() ? z.value.trim() + ", " : "") + x; z.dispatchEvent(new Event("input")); z.focus(); } } }, x); }))) : null,
      lettre && O.extraits && O.extraits.length ? h("div", { cls: "pas-rap" }, h("strong", null, ic("info"), "Ce que dit notre fiche sur la lettre"), h("ul", { cls: "pl-ex" }, O.extraits.map(function (x) { return h("li", null, x); }))) : null];
    var L = []; for (var i = 0; i < e.paires; i++) (function (i) {
      function z(k, p, l) { var x = h("input", { cls: "cpt-in pas-in", type: "text", placeholder: p, "aria-label": l + " " + (i + 1), maxlength: 300, autocomplete: "off" }); x.value = st.n[k + i] || ""; x.addEventListener("input", function () { st.n[k + i] = x.value; garde(); }); return x; }
      L.push(h("div", { cls: "pas-paire" }, z("q", i ? "Une autre qualité" : e.ex[0], "Qualité"), ic("arrow_forward"), z("m", i ? "Le moment où tu l'as montrée" : e.ex[1], "Exemple")));
    })(i);
    return [h("div", { cls: "pas-paires" }, h("div", { cls: "pas-tete", "aria-hidden": "true" }, h("span", null, "Un attendu ou une qualité"), h("span", null, "Un moment précis")), L), h("div", { cls: "pas-rap" }, h("strong", null, ic("lightbulb"), "Où chercher"), h("ul", { cls: "pas-pist" }, e.pistes.map(function (x) { return h("li", null, x); })))];
  }
  function ecranTexte(e) {
    var z = h("textarea", { cls: "pl-zone pas-zone", id: "pas-t", spellcheck: "true", lang: "fr", maxlength: 3000, "aria-describedby": "pas-cpt" }), cpt = h("span", { id: "pas-cpt" }), tot = h("span"), jauge = h("i"), ctl = h("ul", { cls: "pl-ctl", "aria-live": "polite" });
    z.value = st.p[e.k] || "";
    function maj() {
      var n = z.value.trim().length, T = texte().length; cpt.textContent = pl(n, "caractère") + " · " + (n < e.l[0] ? "vise " + e.l[0] + " à " + e.l[1] : n <= e.l[1] ? "bonne longueur" : "au-dessus du repère de " + e.l[1]);
      tot.textContent = "Total : " + T.toLocaleString("fr-FR") + " sur 1 500"; tot.className = T > MAXI ? "trop" : ""; jauge.style.width = Math.min(100, n / e.l[1] * 100) + "%"; jauge.className = n > e.l[1] ? "trop" : n >= e.l[0] ? "ok" : ""; liste(ctl, relire(z.value));
    }
    z.addEventListener("input", function () { st.p[e.k] = z.value; garde(); maj(); }); maj();
    function debut(x) { var a = z.selectionStart, v = z.value, esp = a && !/\s$/.test(v.slice(0, a)) ? " " : ""; z.setRangeText(esp + x, a, z.selectionEnd, "end"); z.focus(); z.dispatchEvent(new Event("input", { bubbles: true })); }
    return [h("div", { cls: "pas-g" }, h("div", { cls: "pas-gauche" }, e.ch1 ? champ(e.ch1) : null, rappel(e),
      h("div", { cls: "pl-cpt" }, h("label", { for: "pas-t" }, "Ton texte"), tot), z, h("div", { cls: "pas-jau" }, h("div", { cls: "cpt-et-b" }, jauge), cpt), h("div", { cls: "pas-deb" }, h("span", null, "Débuts de phrase, à finir avec tes mots"), h("div", { cls: "pl-puces" }, e.de.map(function (x) { return h("button", { type: "button", on: { click: function () { debut(x); } } }, x.trim()); }))), ctl),
      h("aside", { cls: "pas-droite" }, h("div", { cls: "pas-co" }, h("strong", null, "Conseils"), h("ul", null, e.co.map(function (x) { return h("li", null, ic("check"), h("span", null, x)); }))),
        h("div", { cls: "pas-ex" }, h("strong", null, "Avant, après"), h("p", { cls: "pas-non" }, h("span", null, "À éviter"), e.av), h("p", { cls: "pas-oui" }, h("span", null, "Mieux"), e.ap), h("p", { cls: "pas-pq" }, e.pq + " Exemple inventé, à ne pas recopier."))))];
  }
  function ecranFin(e) {
    var t = texte(), ctl = h("ul", { cls: "pl-ctl" }); liste(ctl, relire(t, true));
    var feuille = h("div", { cls: "pas-feuille" }, t ? E.filter(function (x) { return x.k != null; }).map(function (x) { var i = E.indexOf(x); return h("button", { type: "button", cls: part(x.k) ? "" : "pas-vide", on: { click: function () { aller(i); } } }, h("small", null, x.c), part(x.k) || "Partie à écrire"); }) : h("p", { cls: "pas-rien" }, "Rien à relire pour l'instant. Reprends à l'étape « " + E.filter(function (x) { return x.k === 0; })[0].c + " »."));
    var checks = h("div", { cls: "cpt-coches" }, e.r.map(function (x, i) { var c = h("input", { type: "checkbox", id: "pas-r" + i, checked: !!st.c[i] }); c.addEventListener("change", function () { st.c[i] = c.checked; garde(); }); return h("label", { cls: "cpt-coche" }, c, h("span", { cls: "cpt-case" }, (function () { var s = document.createElement("span"); s.innerHTML = '<svg viewBox="0 0 24 24"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; return s.firstChild; })()), h("span", null, x)); }));
    function copier() { (navigator.clipboard ? navigator.clipboard.writeText(texte()) : Promise.reject()).then(function () { O.dire("Texte copié"); }, function () { O.dire("Copie impossible ici : sélectionne le texte à la main"); }); }
    return [h("div", { cls: "pas-g" }, h("div", { cls: "pas-gauche" }, feuille, t ? ctl : null, t ? h("div", { cls: "pas-act" }, O.fin(t, st, btn, copier)) : null),
      h("aside", { cls: "pas-droite" }, h("div", { cls: "pas-co" }, h("strong", null, "Avant de la déposer"), checks), h("div", { cls: "pas-ia" }, ic("info"), h("p", null, "Ce texte est le tien. Parcoursup demande d'éviter ChatGPT et les outils équivalents : les enseignants attendent une production personnelle."))))];
  }

  function rFil() {
    fil.replaceChildren.apply(fil, E.map(function (x, i) { var ok = x.fin ? false : x.k != null ? !!part(x.k) : x.paires ? !!(st.n.q0 || st.n.m0) : x.ch.some(function (c) { return c[0] !== "form" && st.n[c[0]]; }); return h("li", null, h("button", { type: "button", cls: ok ? "ok" : "", "aria-current": i === st.e ? "step" : null, "aria-label": "Étape " + (i + 1) + " : " + x.c, on: { click: function () { aller(i); } } }, h("i", null, ok && i !== st.e ? ic("check") : i + 1), h("span", null, x.c))); }));
    var a = fil.querySelector("[aria-current]"); if (a && fil.scrollWidth > fil.clientWidth) fil.scrollLeft = a.parentNode.offsetLeft - fil.clientWidth / 2 + a.offsetWidth / 2;
  }
  function dessiner(sens) {
    var e = E[st.e]; rFil();
    scene.replaceChildren(h("div", { cls: "pas-ecran" + (sens ? sens > 0 ? " pas-av" : " pas-ar" : "") }, h("div", { cls: "pas-h" }, h("span", { cls: "pas-i" }, ic(e.i)), h("div", null, h("p", null, "Étape " + (st.e + 1) + " sur " + E.length), h("h3", { tabindex: "-1" }, e.t), h("p", { cls: "pas-b" }, e.b))),
      e.fin ? ecranFin(e) : e.k != null ? ecranTexte(e) : ecranNotes(e),
      h("div", { cls: "pas-nav" }, st.e ? btn("Précédent", function () { aller(st.e - 1); }, "cpt-s", "arrow_back") : h("span"), e.fin ? (O.vider ? h("button", { type: "button", cls: "cpt-lien cpt-rouge", on: { click: vider } }, "Tout effacer") : null) : btn("Continuer", function () { aller(st.e + 1); }, "cpt-p", "arrow_forward"))));
  }
  function vider(ev) { var b = ev.currentTarget; if (!b.dataset.s) { b.dataset.s = 1; b.textContent = "Confirmer : tout effacer"; return; } st = { e: 0, n: O.nom ? { form: O.nom } : {}, p: [], c: {} }; O.vider(); aller(0, true); }
  function aller(i, force) {
    var s = i - st.e; if (!s && !force) return; st.e = i; if (!force) garde(); dessiner(s || -1);
    var y = racine.getBoundingClientRect().top; if (y < 70 || y > innerHeight * .6) window.scrollTo({ top: y + scrollY - 86, behavior: "instant" });
    scene.querySelector("h3").focus({ preventScroll: true });
  }
  dessiner(); requestAnimationFrame(rFil); // une fois dans la page : l'étape en cours reste visible
  racine.texte = texte; racine.commence = commence;
  return racine;
};
/* Les quatre rubriques « Activités et centres d'intérêt », partagées par le guide et par l'atelier */
window.csPas.RUBRIQUES = {
  "act-1": { t: "Encadrement ou animation", i: "groups", c: "Tutorat, animation, club, soutien scolaire, BAFA.", ex: "Aide aux devoirs, animation au centre de loisirs…" },
  "act-2": { t: "Engagement citoyen", i: "handshake", c: "Association, conseil de la vie lycéenne, délégué, service civique.", ex: "Délégué, collecte alimentaire, éco-délégué…" },
  "act-3": { t: "Expérience professionnelle", i: "work", c: "Stages de 3e et de 2de, job d'été, aide régulière.", ex: "Stage de seconde, vendanges, garde d'enfants…" },
  "act-4": { t: "Ouverture au monde", i: "public", c: "Sport, culture, langues, séjours, parcours particulier.", ex: "Handball, piano, séjour linguistique…" }
};
