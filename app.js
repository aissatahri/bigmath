/* BigMath FR — exercices corrigés de mathématiques. */
(() => {
  "use strict";

  const app = document.getElementById("app");
  const state = { index: null, tomes: {}, level: "tous", hint: {}, sol: {}, zoom: 100 };

  /* ---------------- stockage local (facultatif) ---------------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem("bigmath:" + key); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem("bigmath:" + key, JSON.stringify(value)); } catch (e) { /* ignoré */ } },
  };
  let progress = store.get("progress", {});
  const statusOf = (id) => progress[id] || "";
  function setStatus(id, s) {
    if (progress[id] === s) delete progress[id]; else progress[id] = s;
    store.set("progress", progress);
  }

  /* ---------------- rendu Markdown + LaTeX ---------------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  marked.use({
    gfm: true,
    breaks: true,
    renderer: { html(arg) { return esc(typeof arg === "string" ? arg : (arg && arg.text) || ""); } },
  });
  const mdCache = new Map();
  function md(src) {
    src = src || "";
    if (mdCache.has(src)) return mdCache.get(src);
    const maths = [];
    const hold = (tex, display) => { maths.push([tex, display]); return "MATHPH" + (maths.length - 1) + "X"; };
    const s = src
      .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => hold(t, true))
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => hold(t, true))
      .replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => hold(t, false))
      .replace(/(^|[^\\])\$([^$\n]+?)\$/g, (_, pre, t) => pre + hold(t, false));
    const html = marked.parse(s).replace(/<img([^>]*?)\ssrc="(?:\/)?(figures\/[^"]+)"([^>]*)>/g, (_, a, src, b) => {
      const rest = (a + b).replace(/\s*\/$/, "");
      const dim = state.figsizes && state.figsizes[src];
      return `<img src="/${src}"${/\salt="[^"]+"/.test(rest) ? "" : ' alt="Figure"'}${rest.replace(/\salt=""/, "")}` +
        `${dim ? ` width="${dim[0]}" height="${dim[1]}"` : ""} loading="lazy" decoding="async">`;
    }).replace(/MATHPH(\d+)X/g, (_, i) => {
      const [tex, display] = maths[+i];
      try { return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: "ignore" }); }
      catch (e) { return "<code>" + esc(tex) + "</code>"; }
    });
    mdCache.set(src, html);
    return html;
  }
  const mdInline = (s) => md(s).replace(/^<p>|<\/p>\s*$/g, "");

  /* ---------------- données ---------------- */
  async function getJSON(url) {
    const r = await fetch("/" + url, { cache: "no-cache" });
    if (!r.ok) throw new Error(url + " : " + r.status);
    return r.json();
  }
  const KEY_SEED = "BigMathFR::2bac-sm::v1"; /* injectée par build_site.py depuis .secrets/site_key.txt */
  async function getTome(id) {
    const r = await fetch("/data/" + id + ".bin", { cache: "no-cache" });
    if (!r.ok) return getJSON("data/" + id + ".json");
    const enc = new Uint8Array(await r.arrayBuffer());
    const key = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(KEY_SEED)));
    for (let i = 0; i < enc.length; i++) enc[i] ^= key[i % 32] ^ ((i * 131 + (i >> 8)) & 255);
    const stream = new Blob([enc]).stream().pipeThrough(new DecompressionStream("deflate"));
    return JSON.parse(await new Response(stream).text());
  }
  const normalize = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\\/g, " ");
  async function loadAll() {
    state.index = await getJSON("data/index.json");
    state.figsizes = await getJSON("data/figsizes.json").catch(() => ({}));
    await Promise.all(state.index.tomes.map(async (t) => {
      try { state.tomes[t.id] = await getTome(t.id); }
      catch (e) { state.tomes[t.id] = { ...t, chapitres: [] }; }
    }));
    prepare();
  }

  /* Adresses lisibles : /chapitres/<chapitre>/<sous-partie | exercice-n-n-n> */
  const slugify = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";
  const uniq = (used, base) => { let s = base, i = 2; while (used.has(s)) s = `${base}-${i++}`; used.add(s); return s; };
  function prepare() {
    state.chapList = []; state.bySlug = {};
    const usedCh = new Set();
    for (const t of state.index.tomes) {
      const tome = state.tomes[t.id];
      if (!tome) continue;
      tome.flat = [];
      for (const ch of tome.chapitres) {
        ch.parties = ch.parties && ch.parties.length ? ch.parties
          : [{ id: "p1", titre: "Exercices", exercices: ch.exercices.map((e) => e.id) }];
        ch._tome = tome.id;
        ch.slug = uniq(usedCh, slugify(ch.titre));
        ch._url = "/chapitres/" + ch.slug;
        state.chapList.push(ch); state.bySlug[ch.slug] = ch;
        const usedSub = new Set();
        const byId = Object.fromEntries(ch.exercices.map((e) => [e.id, e]));
        for (const p of ch.parties) {
          p.items = p.exercices.map((id) => byId[id]).filter(Boolean);
          p.slug = uniq(usedSub, slugify(p.titre)); p._url = ch._url + "/" + p.slug;
        }
        for (const ex of ch.exercices) {
          ex._tome = tome.id; ex._chap = ch.id; ex.partie = ex.partie || "p1";
          ex.code = ex.code || "";
          ex.slug = uniq(usedSub, "exercice-" + slugify(ex.code || ex.id)); ex._url = ch._url + "/" + ex.slug;
          ex._search = normalize([ex.titre, ex.code, ch.titre, ex.enonce, ex.corrige].join(" "));
          tome.flat.push(ex);
        }
      }
    }
    seoTitles();
  }
  /* <title> des exercices : « [Titre de l'exercice] – Exercice corrigé 2 Bac SM » (≤ 60, suffixe conservé).
     Si deux exercices obtiennent le même titre, on ajoute leur numéro, puis le chapitre. */
  function seoTitles() {
    const SUF = " – Exercice corrigé 2 Bac SM";
    const all = state.chapList.flatMap((ch) => ch.exercices.map((ex) => [ch, ex]));
    const make = (ch, ex, level) => {
      const extra = level === 0 ? "" : level === 1 ? ` (${ex.code})` : ` (${shortTitle(ch.titre)} ${ex.code})`;
      return cut(plain(exTitle(ex)), 60 - SUF.length - extra.length) + extra + SUF;
    };
    let level = new Map(all.map(([, ex]) => [ex, 0]));
    for (let pass = 0; pass < 3; pass++) {
      const seen = new Map();
      for (const [ch, ex] of all) {
        ex._seoTitle = make(ch, ex, level.get(ex));
        (seen.get(ex._seoTitle) || seen.set(ex._seoTitle, []).get(ex._seoTitle)).push(ex);
      }
      let dup = false;
      for (const list of seen.values()) if (list.length > 1) { dup = true; list.forEach((ex) => level.set(ex, Math.min(2, level.get(ex) + 1))); }
      if (!dup) break;
    }
  }
  const allExercises = () => Object.values(state.tomes).flatMap((t) => t.flat);
  const findChapter = (tome, cid) => state.tomes[tome] && state.tomes[tome].chapitres.find((c) => c.id === cid);
  const exUrl = (ex) => ex._url;
  const exTitle = (ex) => ex.titre || `Exercice ${ex.code}`;
  const LVL = { facile: "Facile", moyen: "Moyen", difficile: "Difficile" };
  const lvlBadge = (d) => (d ? `<span class="lvl lvl-${d}">${LVL[d]}</span>` : "");
  const statusIcon = (id) => ({ ok: '<span class="st-ok" title="Réussi">✓</span>', revoir: '<span class="st-revoir" title="À revoir">↻</span>' }[statusOf(id)] || "");
  const countLevels = (list) => {
    const c = { facile: 0, moyen: 0, difficile: 0 };
    list.forEach((e) => { if (c[e.difficulte] !== undefined) c[e.difficulte]++; });
    return Object.entries(c).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(" · ");
  };
  const pct = (list) => (list.length ? Math.round((100 * list.filter((e) => statusOf(e.id) === "ok").length) / list.length) : 0);
  const crumbs = (...parts) => `<nav class="breadcrumb">${parts.map(([label, href]) =>
    href ? `<a href="${href}">${esc(label)}</a>` : esc(label)).join("<span>›</span>")}</nav>`;

  function chapterCard(tome, ch) {
    const n = ch.exercices.length;
    return `<a class="card card-link" href="${ch._url}">
      <div class="card-top"><span class="tag">${esc(tome.titre)}</span><span class="tag tag-ok">${n} exercice${n > 1 ? "s" : ""}</span></div>
      <h3>${esc(ch.titre)}</h3>
      ${ch.description ? `<div class="math-text muted small">${md(ch.description)}</div>` : ""}
      <div class="progress" title="Réussis"><span style="width:${pct(ch.exercices)}%"></span></div></a>`;
  }
  function pendingCard(t) {
    return `<div class="card soon"><div class="card-top"><span class="tag">${esc(t.titre)}</span><span class="tag tag-soon">Bientôt</span></div>
      <h3>Bientôt disponible</h3><p class="muted small" style="margin:0">De nouveaux chapitres arrivent prochainement.</p></div>`;
  }

  /* ---------------- vues ---------------- */
  function viewHome() {
    const all = allExercises();
    const last = all.find((e) => e.id === store.get("last", null));
    const chapters = state.index.tomes.flatMap((t) => state.tomes[t.id].chapitres.map((c) => [state.tomes[t.id], c]));
    const pending = state.index.tomes.filter((t) => t.bientot);
    app.innerHTML = `<section class="hero">
        <p class="eyebrow">2ᵉ Bac Sciences Mathématiques</p>
        <h1>Des exercices de maths, avec des corrigés qui expliquent chaque étape.</h1>
        <p class="lead">Des centaines d'exercices classés par chapitre, par sous-partie et par niveau,
          avec des résumés de cours, des indices et des corrigés rédigés pas à pas.</p>
        <div class="hero-actions">
          <a class="btn" href="${last ? exUrl(last) : "/chapitres"}">${last ? "Reprendre l'exercice " + esc(last.code) : "Commencer"}</a>
          <a class="btn btn-ghost" href="/chapitres">Voir les chapitres</a>
          <a class="btn btn-ghost" href="/livres-pdf">📘 Livres PDF</a>
        </div>
        <p class="muted small">${all.length} exercice${all.length > 1 ? "s" : ""} corrigé${all.length > 1 ? "s" : ""} disponible${all.length > 1 ? "s" : ""} ·
          ${all.filter((e) => statusOf(e.id) === "ok").length} réussi(s) par vous</p>
      </section>
      <section class="features">
        <div class="feature"><h3>Résumés de cours</h3><p>L'essentiel de chaque chapitre (définitions, théorèmes, limites usuelles) sur une seule page.</p></div>
        <div class="feature"><h3>Indices</h3><p>Vous êtes bloqué ? Un indice vous met sur la piste sans donner la solution.</p></div>
        <div class="feature"><h3>Corrigés détaillés</h3><p>Chaque étape est justifiée, comme on l'attend le jour de l'examen.</p></div>
      </section>
      <h2>Chapitres</h2>
      <div class="grid">${chapters.slice(0, 6).map(([t, c]) => chapterCard(t, c)).join("")}${pending.slice(0, Math.max(0, 6 - chapters.length)).map(pendingCard).join("")}</div>
      ${chapters.length > 6 ? `<p class="muted small">Aussi : ${chapters.slice(6).map(([, c]) => `<a href="${c._url}">${esc(c.titre)}</a>`).join(" · ")}</p>` : ""}
      <p style="margin-top:18px"><a href="/chapitres">Tous les chapitres →</a></p>
      ${pdfTeaser()}${adSlot("home")}`;
  }

  function viewChapters() {
    app.innerHTML = crumbs(["Accueil", "/"], ["Chapitres"]) + `<h1>Chapitres</h1>` +
      state.index.tomes.map((t) => {
        const tome = state.tomes[t.id];
        return `<h2>${esc(t.titre)}</h2><div class="grid">${tome.chapitres.map((c) => chapterCard(tome, c)).join("")}
          ${t.bientot ? pendingCard(t) : ""}</div>`;
      }).join("");
  }

  function viewChapter(tomeId, chapId) {
    const tome = state.tomes[tomeId], ch = findChapter(tomeId, chapId);
    if (!ch) return viewNotFound();
    const parts = ch.parties.map((p, i) => `<a class="card card-link" href="${p._url}">
        <div class="card-top"><span class="tag">Sous-partie ${i + 1}</span><span class="tag tag-ok">${p.items.length} exercice${p.items.length > 1 ? "s" : ""}</span></div>
        <h3>${esc(p.titre)}</h3><div class="muted small">${countLevels(p.items) || "&nbsp;"}</div>
        <div class="progress"><span style="width:${pct(p.items)}%"></span></div></a>`).join("");
    const cours = ch.cours.map((c) => md(c.contenu)).join("<hr>");
    app.innerHTML = crumbs(["Accueil", "/"], ["Chapitres", "/chapitres"], [ch.titre]) + `
      <h1>${esc(ch.titre)}</h1>
      ${ch.description ? `<div class="page-lead math-text">${md(ch.description)}</div>` : ""}
      <p class="muted small">${nEx(ch.exercices.length)} sur « ${esc(ch.titre)} » pour le 2ème Bac Sciences Maths (2 Bac SM)</p>
      ${ch.resume_cours ? `<details class="box resume"><summary>📘 Résumé de cours</summary><div class="box-body math-text">${md(ch.resume_cours)}</div></details>` : ""}
      ${cours ? `<details class="box"><summary>📄 Notes de cours</summary><div class="box-body math-text">${cours}</div></details>` : ""}
      <h2>Sous-parties</h2><div class="grid">${parts}</div>
      <h2>Tous les exercices du chapitre</h2>
      ${ch.parties.map((p) => `${ch.parties.length > 1 ? `<h3><a href="${p._url}">${esc(p.titre)}</a></h3>` : ""}
        <div class="rows">${p.items.map((e) => exRow(e)).join("")}</div>`).join("")}
      ${chapterLinks(ch)}
      ${adSlot("chapter")}`;
  }

  /* Maillage interne : chapitre précédent / suivant et chapitres de la même partie. */
  function chapterLinks(ch) {
    const L = state.chapList, i = L.indexOf(ch), prev = L[i - 1], next = L[i + 1];
    const related = L.filter((c) => c !== ch && c._tome === ch._tome && c !== prev && c !== next).slice(0, 4);
    return `<div class="pager">
        <span>${prev ? `<a href="${prev._url}">← ${esc(prev.titre)}</a>` : ""}</span>
        <span>${next ? `<a href="${next._url}">${esc(next.titre)} →</a>` : ""}</span>
      </div>
      ${related.length ? `<h2>Chapitres liés</h2><div class="rows">${related.map((c) =>
        `<a class="row-ex" href="${c._url}"><span class="row-title">${esc(c.titre)}</span><span class="muted small">${nEx(c.exercices.length)}</span></a>`).join("")}</div>` : ""}`;
  }
  function partLinks(ch, part) {
    const i = ch.parties.indexOf(part), prev = ch.parties[i - 1], next = ch.parties[i + 1];
    return `<div class="pager">
        <span>${prev ? `<a href="${prev._url}">← ${esc(prev.titre)}</a>` : `<a href="${ch._url}">← ${esc(ch.titre)}</a>`}</span>
        <span>${next ? `<a href="${next._url}">${esc(next.titre)} →</a>` : ""}</span>
      </div>`;
  }

  const LEVEL_FILTERS =[["tous", "Tous"], ["facile", "Facile"], ["moyen", "Moyen"], ["difficile", "Difficile"], ["revoir", "À revoir"]];
  function exRow(ex, showWhere) {
    const where = showWhere ? ` <span class="muted small">— ${esc(findChapter(ex._tome, ex._chap).titre)}</span>` : "";
    return `<a class="row-ex" href="${exUrl(ex)}"><span class="code">${esc(ex.code)}</span>
      <span class="row-title">${mdInline(exTitle(ex))}${where}</span>
      ${lvlBadge(ex.difficulte)}<span class="row-status">${statusIcon(ex.id)}</span></a>`;
  }

  function viewPart(tomeId, chapId, partId) {
    const tome = state.tomes[tomeId], ch = findChapter(tomeId, chapId);
    const part = ch && ch.parties.find((p) => p.id === partId);
    if (!part) return viewNotFound();
    const f = state.level;
    const list = part.items.filter((e) => f === "tous" || (f === "revoir" ? statusOf(e.id) === "revoir" : e.difficulte === f));
    app.innerHTML = crumbs(["Accueil", "/"], ["Chapitres", "/chapitres"], [ch.titre, ch._url], [part.titre]) + `
      <h1>${esc(part.titre)}</h1>
      <p class="muted small">${nEx(part.items.length)} · ${esc(ch.titre)} · 2ème Bac Sciences Maths (2 Bac SM)</p>
      <div class="filters" role="group" aria-label="Filtrer par niveau"><span class="muted small">Niveau :</span>
        ${LEVEL_FILTERS.map(([k, l]) => `<button class="chip ${f === k ? "on" : ""}" data-level="${k}">${l}</button>`).join("")}</div>
      <div class="rows">${list.map((e) => exRow(e)).join("") || `<div class="card empty muted">Aucun exercice pour ce filtre.</div>`}</div>
      ${partLinks(ch, part)}`;
    app.querySelectorAll("[data-level]").forEach((b) => b.addEventListener("click", () => { state.level = b.dataset.level; viewPart(tomeId, chapId, partId); }));
  }

  /* Résumé de la démarche du corrigé (1 à 2 phrases, sans la solution). */
  const NIVEAU = { facile: "facile", moyen: "de niveau moyen", difficile: "difficile" };
  function methodSummary(ex, ch, part) {
    const qs = new Set((String(ex.enonce).match(/^\s*(?:\*\*)?(\d+)\s*[.)]/gm) || []).map((s) => s.replace(/\D/g, "")));
    const n = qs.size;
    const what = n > 1 ? `répond aux ${n} questions de cet exercice` : "résout cet exercice";
    const lvl = NIVEAU[ex.difficulte] ? ` ${NIVEAU[ex.difficulte]}` : "";
    const sub = part && ch.parties.length > 1 ? `, sous-partie « ${esc(part.titre)} »` : "";
    return `Le corrigé ${what}${lvl} étape par étape, avec les méthodes du chapitre « ${esc(ch.titre)} »${sub}. ` +
      `Chaque résultat est justifié comme on l'attend à l'examen du 2ème Bac Sciences Maths.`;
  }

  function viewExercise(tomeId, chapId, exId) {
    const tome = state.tomes[tomeId], ch = findChapter(tomeId, chapId);
    const ex = ch && ch.exercices.find((e) => e.id === exId);
    if (!ex) return viewNotFound();
    store.set("last", ex.id);
    const part = ch.parties.find((p) => p.id === ex.partie) || ch.parties[0];
    const i = tome.flat.indexOf(ex), prev = tome.flat[i - 1], next = tome.flat[i + 1];
    const s = statusOf(ex.id);

    /* Page prérendue : le corrigé n'est pas dans le HTML, il arrive avec les données chiffrées. */
    const solBody = ex.corrige
      ? `<div class="math-text">${md(ex.corrige)}</div>
            ${ex.remarques.length ? `<div class="remarque"><p class="label">À retenir</p><div class="math-text">${ex.remarques.map(md).join("")}</div></div>` : ""}`
      : `<p class="muted">Chargement du corrigé…</p>`;
    const solution = !(ex.corrige || ex._solPending) ? ""
      : `<details class="box solution" id="solBox" ${state.sol[ex.id] ? "open" : ""}>
          <summary>✅ Afficher le corrigé</summary>
          <div class="box-body">
            ${solBody}
          </div></details>`;
    const teaser = (ex.corrige || ex._solPending)
      ? `<div class="card sol-teaser"><p class="label">Corrigé détaillé disponible ci-dessous</p><p>${methodSummary(ex, ch, part)}</p></div>` : "";

    app.innerHTML = crumbs(["Accueil", "/"], ["Chapitres", "/chapitres"], [ch.titre, ch._url], ...(ch.parties.length > 1 ? [[part.titre, part._url]] : []), [`Exercice ${ex.code}`]) + `
      <div class="ex-head"><h1>Exercice ${esc(ex.code)} · ${mdInline(exTitle(ex))}</h1>${lvlBadge(ex.difficulte)}</div>
      <div class="ex-meta">${esc(tome.titre)} · ${esc(ch.titre)} · Exercice corrigé 2ème Bac Sciences Maths</div>
      <div class="card"><h2 class="label">Énoncé</h2><div class="math-text">${md(ex.enonce)}</div></div>
      ${teaser}
      ${ex.rappels.length ? `<details class="box rappels"><summary><h2 class="sum-h">📌 Rappels de cours (${ex.rappels.length})</h2></summary>
        <div class="box-body"><ul class="math-text">${ex.rappels.map((r) => `<li>${mdInline(r)}</li>`).join("")}</ul></div></details>` : ""}
      ${ex.indice ? `<details class="box hint" ${state.hint[ex.id] ? "open" : ""} id="hintBox"><summary><h2 class="sum-h">💡 Indice</h2></summary>
        <div class="box-body math-text">${md(ex.indice)}</div></details>` : ""}
      ${solution}
      <div class="actions">
        <button class="btn btn-quiet ${s === "ok" ? "on-ok" : ""}" data-status="ok">✓ Réussi</button>
        <button class="btn btn-quiet ${s === "revoir" ? "on-mid" : ""}" data-status="revoir">↻ À revoir</button>
      </div>
      <div class="pager">
        <span>${prev ? `<a href="${exUrl(prev)}">← ${mdInline(exTitle(prev))}</a>` : ""}</span>
        <span>${next ? `<a href="${exUrl(next)}">${mdInline(exTitle(next))} →</a>` : ""}</span>
      </div>
      <div class="kbd-hint">Raccourcis : <kbd>←</kbd> <kbd>→</kbd> exercice précédent / suivant · <kbd>I</kbd> indice · <kbd>C</kbd> corrigé</div>
      ${adSlot("exercise")}`;

    const solBox = app.querySelector("#solBox"), hintBox = app.querySelector("#hintBox");
    solBox?.addEventListener("toggle", () => { state.sol[ex.id] = solBox.open; });
    hintBox?.addEventListener("toggle", () => { state.hint[ex.id] = hintBox.open; });
    app.querySelectorAll("[data-status]").forEach((b) => b.addEventListener("click", () => {
      setStatus(ex.id, b.dataset.status);
      const y = scrollY; viewExercise(tomeId, chapId, exId); scrollTo(0, y);
    }));
    state.keys = {
      prev: prev && (() => navigate(exUrl(prev))),
      next: next && (() => navigate(exUrl(next))),
      sol: solBox && (() => { solBox.open = !solBox.open; }),
      hint: hintBox && (() => { hintBox.open = !hintBox.open; }),
    };
  }

  function viewSearch(q) {
    const terms = normalize(q).split(/\s+/).filter(Boolean);
    const hits = terms.length ? allExercises().filter((e) => terms.every((t) => e._search.includes(t))) : [];
    document.getElementById("searchInput").value = q;
    app.innerHTML = crumbs(["Accueil", "/"], ["Recherche"]) + `
      <h1>Résultats pour « ${esc(q)} »</h1>
      <p class="muted">${hits.length} exercice(s) trouvé(s)${hits.length > 80 ? " — 80 premiers affichés" : ""}.</p>
      <div class="rows">${hits.slice(0, 80).map((e) => exRow(e, true)).join("") ||
        `<div class="card empty muted">Aucun résultat. Essayez un autre mot-clé (ex. « conjuguée », « dérivable », « complexe »).</div>`}</div>`;
  }

  /* ---------------- boutique PDF, publicité, confidentialité ---------------- */
  const CFG = window.BIGMATH_CONFIG || { pdf: [], adsense: {} };
  function adSlot(name) {
    const a = CFG.adsense || {}, slot = a.slots && a.slots[name];
    if (!a.client || !slot) return "";
    return `<div class="ad-slot"><span class="ad-label">Publicité</span><ins class="adsbygoogle" style="display:block"
      data-ad-client="${esc(a.client)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
  }
  const PAY = CFG.paiement || {};
  const payReady = () => !!(PAY.whatsapp || PAY.email) && (PAY.moyens || []).length > 0;
  function pdfCard(p, i) {
    const buy = payReady()
      ? `<button class="btn" data-order="${i}">Commander — ${esc(p.prix)}</button>`
      : `<span class="btn btn-ghost" aria-disabled="true">Bientôt disponible</span>`;
    return `<div class="card pdf-card"><div class="card-top"><span class="tag">${esc(p.tome || "PDF")}</span>
        ${p.prix ? `<span class="tag tag-ok">${esc(p.prix)}${p.eur ? ` · ${p.eur} €` : ""}</span>` : ""}</div>
      <h3>${esc(p.titre)}</h3><p class="muted small">${esc(p.description || "")}</p>
      ${p.details ? `<ul class="small">${p.details.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}
      <div class="hero-actions">${buy}</div></div>`;
  }
  function pdfTeaser() {
    if (!(CFG.pdf || []).length) return "";
    return `<section class="card pdf-teaser"><h2 style="margin-top:0">📘 Les livres PDF</h2>
      <p class="muted">Tout le contenu d'une partie dans un seul PDF bien structuré (chapitres, sous-parties, exercices),
      à imprimer ou à lire hors ligne : version énoncés seuls ou version avec corrigés détaillés.</p>
      <a class="btn" href="/livres-pdf">Voir les livres PDF</a></section>`;
  }
  function viewPdf() {
    const list = CFG.pdf || [];
    app.innerHTML = crumbs(["Accueil", "/"], ["Livres PDF"]) + `<h1>Livres PDF</h1>
      <p class="page-lead">Le site reste gratuit. Pour travailler hors ligne ou sur papier, chaque partie existe en PDF :
        sommaire cliquable, chapitres et sous-parties, figures, mise en page soignée.</p>
      <div class="card price-note" style="margin:14px 0"><b>Les exercices sont gratuits sur le site.</b> Les PDF sont payants :
        <b>49 DH</b> (énoncés) ou <b>99 DH</b> (énoncés et corrigés) au Maroc,
        <b>5 €</b> ou <b>10 €</b> depuis l'étranger (PayPal ou Western Union).</div>
      <div class="grid">${list.map(pdfCard).join("") || `<div class="card empty muted">Bientôt disponible.</div>`}</div>
      <div id="order"></div>
      <div class="card muted small" style="margin-top:18px"><b>Comment ça marche ?</b> 1. Choisissez un livre et cliquez sur « Commander ».
        2. Payez avec l'un des moyens proposés en indiquant votre référence de commande.
        3. Envoyez-nous la preuve de paiement (photo du reçu) par WhatsApp ou par e-mail.
        4. Vous recevez votre PDF personnalisé${PAY.delai ? ` ${esc(PAY.delai)}` : " rapidement"}.</div>`;
    app.querySelectorAll("[data-order]").forEach((b) => b.addEventListener("click", () => showOrder(list[+b.dataset.order])));
  }
  function orderRef() {
    const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(5));
    return "BM-" + Array.from(r, (x) => a[x % a.length]).join("");
  }
  function showOrder(p) {
    const box = document.getElementById("order"), ref = orderRef();
    /* Moyen en euros (PayPal) : montant p.eur affiché et pré-rempli dans le lien ({eur}). */
    /* Moyens regroupés par zone (champ « zone » : maroc / etranger). */
    const carte = (m) => `<div class="pay-method"><h4>${esc(m.nom)}</h4>
      <pre>${esc((m.devise === "eur" ? `Montant : ${p.eur} €\n` : "") + m.details)}</pre>
      ${m.lien ? `<a class="btn small" href="${esc(m.lien.replace("{eur}", p.eur || ""))}" target="_blank" rel="noopener">${esc(m.lien_label || "Payer")}</a>` : ""}
      ${m.copier ? `<button class="btn btn-quiet small" data-copy="${PAY.moyens.indexOf(m)}">Copier ${esc(m.copier_label || "")}</button>` : ""}</div>`;
    const dispo = (PAY.moyens || []).filter((m) => m.devise !== "eur" || p.eur);
    const zones = [["maroc", `Depuis le Maroc — ${p.prix}`], ["etranger", `Depuis l'étranger — ${p.eur} €`]];
    const moyens = zones.map(([z, titre]) => {
      const l = dispo.filter((m) => (m.zone || "maroc") === z);
      return l.length ? `<h4 class="pay-zone">${esc(titre)}</h4><div class="pay-grid">${l.map(carte).join("")}</div>` : "";
    }).join("");
    box.innerHTML = `<section class="card order-card">
      <h2 style="margin-top:0">Votre commande</h2>
      <p><b>${esc(p.titre)}</b> — <b>${esc(p.prix)}</b><br>Référence de commande : <span class="order-ref">${ref}</span>
        <span class="muted small">(à indiquer comme motif du paiement)</span></p>
      <div class="order-form">
        <label>Nom et prénom<input id="oName" type="text" autocomplete="name" placeholder="Ex. Salma Bennani"></label>
        <label>E-mail (pour recevoir le PDF)<input id="oMail" type="email" autocomplete="email" placeholder="vous@exemple.com"></label>
      </div>
      <h3>1. Payez avec l'un de ces moyens</h3>
      ${moyens}
      <h3>2. Une fois le paiement fait, envoyez la preuve</h3>
      <p class="muted small">Le message est déjà rédigé : joignez la photo du reçu (ou le code MTCN pour Western Union).
        Une question avant de payer ? Écrivez-nous aussi sur WhatsApp.</p>
      <div class="hero-actions">
        ${PAY.whatsapp ? `<a class="btn" id="oWa" target="_blank" rel="noopener">Envoyer sur WhatsApp</a>` : ""}
        ${PAY.email ? `<a class="btn btn-ghost" id="oEmail">Envoyer par e-mail</a>` : ""}
      </div>
      <p class="order-err small" id="oErr" hidden>Indiquez votre nom et un e-mail valide.</p>
    </section>`;
    const msg = () => `Bonjour, je souhaite acheter « ${p.titre} » (${p.prix}${p.eur ? ` / ${p.eur} €` : ""}).\nRéférence : ${ref}\n` +
      `Nom : ${document.getElementById("oName").value.trim()}\nE-mail : ${document.getElementById("oMail").value.trim()}\n` +
      `Je joins la preuve de paiement.`;
    const valid = () => {
      const ok = document.getElementById("oName").value.trim().length > 2 && /^\S+@\S+\.\S+$/.test(document.getElementById("oMail").value.trim());
      document.getElementById("oErr").hidden = ok;
      return ok;
    };
    const wa = document.getElementById("oWa"), em = document.getElementById("oEmail");
    wa?.addEventListener("click", (e) => {
      if (!valid()) return e.preventDefault();
      wa.href = `https://wa.me/${String(PAY.whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(msg())}`;
    });
    em?.addEventListener("click", (e) => {
      if (!valid()) return e.preventDefault();
      em.href = `mailto:${PAY.email}?subject=${encodeURIComponent("Commande " + ref + " — " + p.titre)}&body=${encodeURIComponent(msg())}`;
    });
    box.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
      const m = PAY.moyens[+b.dataset.copy];
      try { await navigator.clipboard.writeText(m.copier); b.textContent = "Copié ✓"; }
      catch (e) { b.textContent = m.copier; }
    }));
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function viewAbout() {
    const n = allExercises().length, mail = CFG.contact || "";
    app.innerHTML = crumbs(["Accueil", "/"], ["À propos"]) + `<h1>À propos de BigMath FR</h1>
      <div class="card math-text">
        <p><b>BigMath FR</b> est un site gratuit d'exercices corrigés de mathématiques pour les élèves du
          <b>2ème Bac Sciences Mathématiques</b> (2 Bac SM) au Maroc, entièrement en français.</p>
        <h2>Ce que vous trouverez ici</h2>
        <ul>
          <li>${n} exercices classés par chapitre, par sous-partie et par niveau (facile, moyen, difficile) ;</li>
          <li>pour chaque exercice : un énoncé, un indice pour démarrer et un corrigé détaillé, rédigé étape par étape ;</li>
          <li>des résumés de cours pour revoir l'essentiel de chaque chapitre ;</li>
          <li>des <a href="/livres-pdf">livres PDF</a> pour travailler hors ligne ou sur papier.</li>
        </ul>
        <h2>Notre démarche</h2>
        <p>Le site est conçu par un professeur de mathématiques du 2ème Bac Sciences Maths. Les corrigés suivent la rédaction
          attendue à l'examen : chaque étape est justifiée, avec les théorèmes et les méthodes du programme.
          Le site est financé par la publicité et par la vente des livres PDF, ce qui permet de garder les exercices gratuits.</p>
        <h2>Contact</h2>
        <p>${mail ? `Une question, une erreur à signaler ou une suggestion ? Écrivez-nous à <a href="mailto:${esc(mail)}">${esc(mail)}</a>.`
          : "Une question ou une erreur à signaler ? Utilisez les coordonnées indiquées sur la page des livres PDF."}</p>
        <p class="muted small">Voir aussi la <a href="/confidentialite">politique de confidentialité</a>.</p>
      </div>`;
  }

  function viewContact() {
    const mail = CFG.contact || "";
    const link = mail ? `<a href="mailto:${esc(mail)}">${esc(mail)}</a>` : "";
    app.innerHTML = crumbs(["Accueil", "/"], ["Contact"]) + `<h1>Contact</h1>
      <div class="card math-text">
        <p>Vous pouvez écrire à l'équipe de BigMath FR ${mail ? `par e-mail : <b>${link}</b>` : "par e-mail"}.</p>
        <h2>Pour quoi nous écrire ?</h2>
        <ul>
          <li><b>Signaler une erreur</b> dans un énoncé ou un corrigé : indiquez le numéro de l'exercice (par exemple « Exercice 1.2.3 ») ou l'adresse de la page ;</li>
          <li><b>Poser une question</b> sur un exercice corrigé du 2ème Bac Sciences Maths ;</li>
          <li><b>Commander un livre PDF</b> ou suivre une commande : voir la page <a href="/livres-pdf">Livres PDF</a> ;</li>
          <li><b>Proposer une idée</b> ou un chapitre à ajouter.</li>
        </ul>
        <p class="muted small">Les données que vous nous envoyez servent uniquement à vous répondre : voir la
          <a href="/confidentialite">politique de confidentialité</a> et la page <a href="/a-propos">À propos</a>.</p>
      </div>`;
  }

  function viewPrivacy() {
    app.innerHTML = crumbs(["Accueil", "/"], ["Confidentialité"]) + `<h1>Politique de confidentialité</h1>
      <div class="card math-text">${md(`
**Données enregistrées sur votre appareil.** Votre progression (exercices réussis ou à revoir), le dernier exercice consulté et le thème choisi sont enregistrés uniquement dans votre navigateur (stockage local). Ils ne nous sont pas transmis.
${(CFG.statistiques || {}).cloudflare ? `
**Mesure d'audience.** Pour compter les visites, ce site utilise Cloudflare Web Analytics, un outil sans cookie qui ne vous identifie pas et ne suit pas votre navigation sur d'autres sites. Seules des statistiques globales sont conservées (nombre de visites, pages consultées, pays, type d'appareil).
` : ""}
**Publicité.** Ce site affiche des annonces fournies par Google AdSense. Google et ses partenaires utilisent des cookies pour diffuser des annonces en fonction de vos visites sur ce site et sur d'autres sites. Vous pouvez désactiver la publicité personnalisée dans les [paramètres des annonces Google](https://adssettings.google.com) et en savoir plus sur [l'utilisation des données par Google](https://policies.google.com/technologies/partner-sites).

**Achats.** Pour une commande de livre PDF, vous nous communiquez votre nom, votre e-mail et la preuve de paiement. Ces informations servent uniquement à vérifier le paiement, à vous envoyer le PDF et à le personnaliser à votre nom. Elles ne sont ni revendues ni transmises à des tiers.

**Contenu.** Les exercices, corrigés et documents de ce site sont protégés : toute reproduction ou diffusion, totale ou partielle, est interdite sans autorisation.${CFG.contact ? `

**Contact.** ${CFG.contact}` : ""}`)}</div>`;
  }

  function viewNotFound() {
    app.innerHTML = `<div class="card empty"><h1 style="margin-top:0">Page introuvable</h1>
      <p>Cette page n'existe pas ou a été déplacée. Les anciennes adresses du site ont changé : retrouvez les exercices corrigés
        du 2ème Bac Sciences Maths à partir des chapitres ci-dessous ou avec la recherche en haut de page.</p>
      <p><a class="btn" href="/">Retour à l'accueil</a> <a class="btn btn-ghost" href="/chapitres">Tous les chapitres</a></p></div>
      <h2>Chapitres</h2><div class="rows">${(state.chapList || []).map((c) =>
        `<a class="row-ex" href="${c._url}"><span class="row-title">${esc(c.titre)}</span><span class="muted small">${nEx(c.exercices.length)}</span></a>`).join("")}</div>`;
  }

  /* ---------------- balises SEO (communes au prérendu et à la navigation) ---------------- */
  const SITE = "https://bigmathfr.com", BRAND = "BigMath";
  const LEVEL_TXT = "2ème Bac Sciences Mathématiques";
  const plain = (s) => String(s || "").replace(/\$+([^$]*)\$+/g, "$1").replace(/\\(?:dfrac|frac)\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
    .replace(/\\[a-zA-Z]+\s?/g, "").replace(/[{}*_]/g, "").replace(/\s+/g, " ").trim();
  function cut(s, max) {
    if (s.length <= max) return s;
    const t = s.slice(0, max - 1), i = t.lastIndexOf(" ");
    return (i > 0 ? t.slice(0, i) : t).replace(/[\s,;:–-]+$/, "") + "…";
  }
  /* Titre ≤ 60 : « X – Exercices corrigés 2 Bac SM | BigMath », puis « Exercices », puis X raccourci. */
  function fitTitle(label, long, short) {
    for (const end of [long, short]) { const s = `${label} – ${end} | ${BRAND}`; if (s.length <= 60) return s; }
    const tail = ` – ${short} | ${BRAND}`;
    return cut(label, 60 - tail.length) + tail;
  }
  /* Titres courts des chapitres, utilisés seulement dans <title> (limite de 60 caractères). */
  const SHORT_TITLE = {
    "Limites et continuité": "Limites et continuité", "Fonction réciproque": "Fonction réciproque",
    "Fonction racine n-ième et puissances rationnelles": "Racine n-ième", "Fonction arc tangente": "Arc tangente",
    "Limite d'une suite numérique": "Suites numériques", "La dérivation": "Dérivation",
    "Théorème des accroissements finis et applications": "Accroissements finis", "Fonctions primitives": "Primitives",
    "Étude des fonctions numériques": "Étude de fonctions", "Fonctions logarithmes": "Logarithmes",
    "Fonctions exponentielles": "Exponentielles",
    "Logarithmes et exponentielles : exercices de synthèse": "Synthèse ln et exp",
  };
  const shortTitle = (t) => SHORT_TITLE[t] || t;
  const FILLERS =[" Énoncés, indices et corrigés rédigés pas à pas.", " Gratuit et en français.", " Idéal pour préparer le bac."];
  function fitDesc(s) {
    s = s.replace(/\s+/g, " ").trim();
    for (const f of FILLERS) if (s.length < 150) s += f;
    if (s.length > 160) { const c = cut(s, 160); s = c.length >= 150 ? c : s.slice(0, 159) + "…"; }
    return s;
  }
  const nEx = (n) => `${n} exercice${n > 1 ? "s" : ""} corrigé${n > 1 ? "s" : ""}`;
  function seo(m, path) {
    const crumb = [["Accueil", "/"]];
    let title, desc, ld = [], robots = "", type = "website", res = null;
    const chCrumbs = (ch) => crumb.push(["Chapitres", "/chapitres"], [ch.titre, ch._url]);
    if (m.name === "home") {
      const n = allExercises().length;
      title = `Exercices corrigés 2 Bac SM – Sciences Maths | ${BRAND}`;
      desc = `Exercices corrigés de mathématiques pour le 2ème Bac Sciences Maths (2 Bac SM) : ${n} exercices classés par chapitre et par niveau, avec indices et corrigés détaillés.`;
      ld.push({ "@type": "WebSite", name: "BigMath FR", url: SITE + "/", inLanguage: "fr",
        description: desc, potentialAction: { "@type": "SearchAction", target: SITE + "/recherche?q={search_term_string}", "query-input": "required name=search_term_string" } });
    } else if (m.name === "chapters") {
      crumb.push(["Chapitres", "/chapitres"]);
      title = fitTitle("Chapitres", "Exercices corrigés 2 Bac SM", "Exercices 2 Bac SM");
      desc = `Tous les chapitres du programme de 2ème Bac Sciences Maths (2 Bac SM) : ${state.chapList.map((c) => c.titre).join(", ")}.`;
    } else if (m.name === "chapter") {
      const ch = m.ch; chCrumbs(ch);
      title = fitTitle(shortTitle(ch.titre), "Exercices corrigés 2 Bac SM", "Exercices 2 Bac SM");
      desc = `${ch.titre} : ${nEx(ch.exercices.length)} pour le 2ème Bac Sciences Maths (2 Bac SM), classés par sous-partie et par niveau, avec indices et corrigés détaillés.`;
      res = { name: `Exercices corrigés – ${ch.titre}`, type: "Chapitre d'exercices corrigés", about: ch.titre };
    } else if (m.name === "part") {
      const { ch, part } = m; chCrumbs(ch); crumb.push([part.titre, part._url]);
      const num = ((part.items[0] && part.items[0].code) || "").split(".").slice(0, 2).join(".");
      const label = ch.parties.length > 1 ? `${num ? num + " " : ""}${part.titre}` : `${shortTitle(ch.titre)} (liste)`;
      title = fitTitle(label, "Exercices corrigés 2 Bac SM", "Exercices 2 Bac SM");
      desc = `${ch.titre}, ${ch.parties.length > 1 ? `partie « ${part.titre} »` : "liste complète"} : ${nEx(part.items.length)} du 2ème Bac Sciences Maths (2 Bac SM), classés par niveau.`;
      res = { name: `${part.titre} – ${ch.titre}`, type: "Série d'exercices corrigés", about: ch.titre };
    } else if (m.name === "exercise") {
      const { ch, ex } = m; chCrumbs(ch);
      const part = ch.parties.find((p) => p.id === ex.partie) || ch.parties[0];
      if (ch.parties.length > 1) crumb.push([part.titre, part._url]);
      crumb.push([`Exercice ${ex.code}`, ex._url]);
      title = ex._seoTitle;
      desc = `Exercice ${ex.code} corrigé${ex.difficulte ? ` (${ex.difficulte})` : ""}, ${ch.titre}, 2ème Bac Sciences Maths (2 Bac SM) : ${plain(exTitle(ex))}.`;
      type = "article";
      res = { name: `Exercice ${ex.code} – ${plain(exTitle(ex))}`, type: "Exercice corrigé", about: ch.titre, level: ex.difficulte };
    } else if (m.name === "pdf") {
      crumb.push(["Livres PDF", "/livres-pdf"]);
      title = fitTitle("Livres PDF", "Exercices corrigés 2 Bac SM", "Exercices 2 Bac SM");
      desc = "Les livres PDF BigMath : tous les exercices corrigés du 2ème Bac Sciences Maths (2 Bac SM) d'une partie, avec sommaire cliquable, figures et corrigés détaillés.";
    } else if (m.name === "about") {
      crumb.push(["À propos", "/a-propos"]);
      title = `À propos – Exercices corrigés 2 Bac SM | ${BRAND}`;
      desc = "BigMath FR : exercices corrigés de mathématiques gratuits pour le 2ème Bac Sciences Maths (2 Bac SM), conçus par un professeur. Notre démarche et le contact.";
    } else if (m.name === "contact") {
      crumb.push(["Contact", "/contact"]);
      title = `Contact – Exercices corrigés 2 Bac SM | ${BRAND}`;
      desc = "Contacter BigMath FR : signaler une erreur, poser une question sur un exercice corrigé du 2ème Bac Sciences Maths (2 Bac SM) ou commander un livre PDF.";
    } else if (m.name === "privacy") {
      crumb.push(["Confidentialité", "/confidentialite"]);
      title = `Politique de confidentialité | ${BRAND}`;
      desc = "Politique de confidentialité de BigMath FR : données enregistrées dans votre navigateur, publicité Google AdSense et commandes de livres PDF d'exercices corrigés.";
    } else if (m.name === "search") {
      title = `Recherche d'exercices | ${BRAND}`; robots = "noindex, follow";
      desc = "Rechercher un exercice corrigé de mathématiques du 2ème Bac Sciences Maths (2 Bac SM) par mot-clé : chapitre, notion ou numéro d'exercice.";
    } else {
      title = `Page introuvable | ${BRAND}`; robots = "noindex, follow";
      desc = "Cette page n'existe pas ou a été déplacée. Retrouvez tous les exercices corrigés du 2ème Bac Sciences Maths (2 Bac SM) dans la liste des chapitres.";
    }
    desc = fitDesc(desc);
    const canonical = m.name === "notfound" ? "" : SITE + (m.name === "search" ? "/recherche" : path === "/" ? "/" : path);
    if (m.name === "search") crumb.push(["Recherche", "/recherche"]);
    if (m.name === "notfound") crumb.push(["Page introuvable", null]);
    ld.push({ "@type": "BreadcrumbList", itemListElement: crumb.map(([name, href], i) =>
      ({ "@type": "ListItem", position: i + 1, name: plain(name), ...(href ? { item: SITE + href } : {}) })) });
    if (res) ld.push({ "@type": "LearningResource", name: res.name, description: desc, url: canonical, inLanguage: "fr",
      learningResourceType: res.type, educationalLevel: LEVEL_TXT, isAccessibleForFree: true,
      about: { "@type": "Thing", name: res.about },
      provider: { "@type": "Organization", name: "BigMath FR", url: SITE + "/" } });
    return { title, desc, canonical, robots, type, ld };
  }
  const attr = (s) => esc(s);
  function headHTML(s) {
    const img = SITE + "/og-image.png";
    const L = [`<title data-seo>${esc(s.title)}</title>`,
      `<meta data-seo name="description" content="${attr(s.desc)}">`];
    if (s.canonical) L.push(`<link data-seo rel="canonical" href="${attr(s.canonical)}">`);
    if (s.robots) L.push(`<meta data-seo name="robots" content="${s.robots}">`);
    L.push(`<meta data-seo property="og:type" content="${s.type}">`, `<meta data-seo property="og:site_name" content="BigMath FR">`,
      `<meta data-seo property="og:locale" content="fr_FR">`, `<meta data-seo property="og:title" content="${attr(s.title)}">`,
      `<meta data-seo property="og:description" content="${attr(s.desc)}">`,
      ...(s.canonical ? [`<meta data-seo property="og:url" content="${attr(s.canonical)}">`] : []),
      `<meta data-seo property="og:image" content="${img}">`, `<meta data-seo property="og:image:width" content="1200">`,
      `<meta data-seo property="og:image:height" content="630">`, `<meta data-seo property="og:image:alt" content="BigMath FR – exercices corrigés 2 Bac SM">`,
      `<meta data-seo name="twitter:card" content="summary_large_image">`, `<meta data-seo name="twitter:title" content="${attr(s.title)}">`,
      `<meta data-seo name="twitter:description" content="${attr(s.desc)}">`, `<meta data-seo name="twitter:image" content="${img}">`);
    if (s.ld.length) L.push(`<script data-seo type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": s.ld }).replace(/</g, "\\u003c")}</script>`);
    return L.map((l) => "  " + l).join("\n");
  }
  function applyHead(m) {
    document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
    document.head.insertAdjacentHTML("beforeend", headHTML(seo(m, location.pathname)));
  }

  /* ---------------- routage (adresses réelles, History API) ---------------- */
  /* Résout un chemin en vue : { name, ch?, part?, ex?, q? } ; name = "notfound" si inconnu. */
  function match(path, search) {
    const parts = path.split("/").filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    if (!parts.length) return { name: "home" };
    if (parts.length === 1) {
      const name = { chapitres: "chapters", "livres-pdf": "pdf", confidentialite: "privacy", "a-propos": "about", contact: "contact", recherche: "search" }[parts[0]];
      if (name === "search") return { name, q: new URLSearchParams(search || "").get("q") || "" };
      return { name: name || "notfound" };
    }
    if (parts[0] !== "chapitres" || parts.length > 3) return { name: "notfound" };
    const ch = state.bySlug[parts[1]];
    if (!ch) return { name: "notfound" };
    if (parts.length === 2) return { name: "chapter", ch };
    const part = ch.parties.find((p) => p.slug === parts[2]);
    if (part) return { name: "part", ch, part };
    const ex = ch.exercices.find((e) => e.slug === parts[2]);
    return ex ? { name: "exercise", ch, ex } : { name: "notfound" };
  }
  /* Anciennes adresses #/… → nouvelles adresses. */
  function legacyPath(hash) {
    const p = decodeURIComponent(hash.replace(/^#\/?/, "")).split("/").filter(Boolean);
    if (!p.length) return "/";
    if (p[0] === "pdf") return "/livres-pdf";
    if (p[0] === "chapitres" || p[0] === "confidentialite") return "/" + p[0];
    if (p[0] === "recherche") return "/recherche?q=" + encodeURIComponent(p.slice(1).join("/"));
    if (p[0] === "t") {
      const ch = p[2] && findChapter(p[1], p[2]);
      if (!ch) return "/chapitres";
      if (!p[3]) return ch._url;
      const part = ch.parties.find((x) => x.id === p[3]);
      const ex = ch.exercices.find((x) => x.id === p[3]);
      return (part || ex || ch)._url;
    }
    return "/";
  }
  function render(m) {
    state.keys = null;
    if (m.name === "exercise") viewExercise(m.ch._tome, m.ch.id, m.ex.id);
    else if (m.name === "part") viewPart(m.ch._tome, m.ch.id, m.part.id);
    else if (m.name === "chapter") viewChapter(m.ch._tome, m.ch.id);
    else if (m.name === "chapters") viewChapters();
    else if (m.name === "search") viewSearch(m.q);
    else if (m.name === "pdf") viewPdf();
    else if (m.name === "privacy") viewPrivacy();
    else if (m.name === "about") viewAbout();
    else if (m.name === "contact") viewContact();
    else if (m.name === "home") viewHome();
    else viewNotFound();
  }
  function route() {
    const m = match(location.pathname, location.search);
    render(m);
    applyHead(m);
    const nav = { chapter: "chapitres", part: "chapitres", exercise: "chapitres", chapters: "chapitres", pdf: "pdf" }[m.name] || "";
    document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === nav));
    app.focus({ preventScroll: true });
    app.querySelectorAll("ins.adsbygoogle:not([data-adsbygoogle-status])").forEach(() => {
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { /* bloqueur de pub */ }
    });
  }
  function navigate(url, replace) {
    if (replace) history.replaceState(null, "", url); else history.pushState(null, "", url);
    route();
    if (!replace) window.scrollTo(0, 0);
  }

  /* Prérendu (pipeline/prerender.js) : expose le rendu sans brancher les événements. */
  if (window.BM_SSR) {
    window.BM_SSR.api = {
      load(index, tomes, figsizes) { state.index = index; state.tomes = tomes; state.figsizes = figsizes || {}; prepare(); },
      paths() {
        const out = ["/", "/chapitres", "/livres-pdf", "/a-propos", "/contact", "/confidentialite"];
        for (const ch of state.chapList) {
          out.push(ch._url, ...ch.parties.map((p) => p._url), ...ch.exercices.map((e) => e._url));
        }
        return out;
      },
      render(path, search) { const m = match(path, search); render(m); return { m, html: app.innerHTML }; },
      head(m, path) { return headHTML(seo(m, path)); },
      seo(m, path) { return seo(m, path); },
      extraPages() { return [["/recherche", "recherche.html"], ["/__404__", "404.html"]]; },
    };
    return;
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const href = a.getAttribute("href");
    if (!href.startsWith("/") || href.startsWith("//") || a.target || a.hasAttribute("download")) return;
    if (/^\/(data|figures|vendor)\//.test(href)) return;
    e.preventDefault();
    if (href !== location.pathname + location.search) navigate(href);
  });
  window.addEventListener("popstate", route);
  document.getElementById("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = document.getElementById("searchInput").value.trim();
    if (q) navigate("/recherche?q=" + encodeURIComponent(q));
  });
  document.getElementById("themeBtn").addEventListener("click", () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("bigmath:theme", root.dataset.theme); } catch (e) { /* ignoré */ }
  });
  document.addEventListener("keydown", (e) => {
    if (!state.keys || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase();
    if (e.key === "ArrowLeft" && state.keys.prev) state.keys.prev();
    else if (e.key === "ArrowRight" && state.keys.next) state.keys.next();
    else if (k === "c" && state.keys.sol) state.keys.sol();
    else if (k === "i" && state.keys.hint) state.keys.hint();
  });
  window.addEventListener("hashchange", () => { if (location.hash.startsWith("#/")) navigate(legacyPath(location.hash), true); });

  const prerendered = app.hasAttribute("data-prerendered");
  loadAll().then(() => {
    if (location.hash.startsWith("#/")) history.replaceState(null, "", legacyPath(location.hash));
    route();
  }).catch((err) => {
    if (prerendered) { console.warn("BigMath : données indisponibles —", err.message); return; }
    app.innerHTML = `<div class="card notice"><h2 style="margin-top:0">Impossible de charger les données</h2>
      <p>Vérifiez votre connexion puis rechargez la page.</p><p class="muted small">${esc(err.message)}</p></div>`;
  });
})();
