/* BigMath FR — protection dissuasive du contenu.
   Bloque : sélection, copier / couper / coller, clic droit, glisser-déposer, impression,
   raccourcis (Ctrl+C/X/V/A/S/P/U, F12, outils développeur) et masque le contenu
   quand la touche Impr. écran est pressée ou quand la fenêtre perd le focus
   (outil Capture d'écran Windows, changement d'application…).
   NB : aucun site web ne peut empêcher totalement une capture (photo du téléphone, etc.) ;
   le filigrane rend toute copie identifiable. */
(() => {
  "use strict";
  const isField = (el) => !!(el && el.closest && el.closest("input, textarea, [contenteditable='true']"));
  const stop = (e) => { if (!isField(e.target)) { e.preventDefault(); e.stopPropagation(); return false; } };

  ["copy", "cut", "paste", "contextmenu", "dragstart", "selectstart", "drop"].forEach((t) =>
    document.addEventListener(t, stop, true));

  /* --------- voile anti-capture --------- */
  const veil = document.createElement("div");
  veil.id = "bm-veil";
  veil.innerHTML = "<div>Contenu protégé — BigMath FR<br><small>Cliquez ici pour reprendre la lecture.</small></div>";
  let timer = null;
  function hide(ms) {
    document.documentElement.classList.add("bm-hidden");
    clearTimeout(timer);
    if (ms) timer = setTimeout(show, ms);
  }
  function show() { document.documentElement.classList.remove("bm-hidden"); }
  veil.addEventListener("click", show);

  document.addEventListener("keydown", (e) => {
    const k = (e.key || "").toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (k === "printscreen") { hide(1500); e.preventDefault(); return; }
    if (e.key === "F12") { e.preventDefault(); return; }
    if (ctrl && e.shiftKey && ["i", "j", "c", "s", "3", "4", "5"].includes(k)) { hide(1500); e.preventDefault(); return; }
    if (e.metaKey && e.shiftKey) { hide(1500); return; } /* captures macOS (Cmd+Shift+3/4/5) */
    if (ctrl && ["c", "x", "a", "s", "p", "u"].includes(k) && !isField(e.target)) { e.preventDefault(); return; }
    if (ctrl && k === "v" && !isField(e.target)) { e.preventDefault(); }
  }, true);
  document.addEventListener("keyup", (e) => {
    if ((e.key || "").toLowerCase() === "printscreen") hide(1500);
  }, true);

  /* Fenêtre inactive (outil Capture d'écran, Alt+Tab…) : contenu masqué jusqu'au retour.
     Exception : le focus passe dans un cadre de la page (publicité) — pas de voile. */
  window.addEventListener("blur", () => setTimeout(() => {
    const a = document.activeElement;
    if (a && a.tagName === "IFRAME") return;
    hide(0);
  }, 0));
  window.addEventListener("focus", () => setTimeout(show, 150));
  document.addEventListener("visibilitychange", () => { if (document.hidden) hide(0); else setTimeout(show, 150); });

  /* Impression bloquée. */
  window.addEventListener("beforeprint", () => hide(0));
  window.addEventListener("afterprint", show);

  /* --------- filigrane --------- */
  function watermark() {
    const txt = "BigMath FR · reproduction interdite · " + location.hostname;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='260'>
      <text x='10' y='150' transform='rotate(-25 210 130)' font-family='sans-serif' font-size='16'
        fill='rgba(120,120,120,0.13)'>${txt.replace(/[<&]/g, "")}</text></svg>`;
    const wm = document.createElement("div");
    wm.id = "bm-watermark";
    wm.style.backgroundImage = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(svg) + "\")";
    document.body.appendChild(wm);
    document.body.appendChild(veil);
  }
  if (document.body) watermark(); else document.addEventListener("DOMContentLoaded", watermark);
})();
