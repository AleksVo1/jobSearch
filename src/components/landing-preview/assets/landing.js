// The page, language links, table of contents and FAQ all work without JS.
(() => {
  const menu = document.querySelector(".mobile-menu");
  const close = () => { menu.open = false; };
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      close();
      menu.querySelector("summary").focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target) || event.target.closest("a")) close();
  });
  document.addEventListener("focusin", (event) => {
    if (menu.open && !menu.contains(event.target)) close();
  });
  window.matchMedia("(min-width: 851px)").addEventListener("change", close);

  function focusAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const heading = target.querySelector("h1[tabindex], h2[tabindex], h3[tabindex]");
    (target.id === "main" ? target : heading)?.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", focusAnchor);
  if (location.hash) focusAnchor();
  const language = document.querySelector(".lang");
  language.addEventListener("click", () => {
    // Only retain genuine anchor targets. Do not propagate arbitrary query strings.
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches("main,section")) language.hash = target.id;
  });

  const start = document.querySelector(".video-start");
  if (!start) return;
  const status = document.querySelector("[data-video-status]");
  const reset = document.querySelector("[data-video-reset]");
  const locale = document.documentElement.lang;
  const current = document.querySelector(".video-languages [aria-current]");
  current.addEventListener("click", (event) => event.preventDefault());

  if (location.hash === "#video-language") {
    reset.hidden = false;
    current.focus({ preventScroll: true });
  }

  let active = null;
  const alternate = document.querySelector(".video-languages a:not([aria-current])");
  for (const link of [language, alternate]) {
    link.addEventListener("click", () => {
      if (active) link.hash = "video-language";
    });
  }
  function discard() {
    const player = active;
    active = null;
    start.hidden = false;
    start.removeAttribute("aria-busy");
    if (!player) return;
    player.pause();
    player.removeAttribute("src");
    player.replaceChildren();
    player.load();
    player.remove();
  }
  window.addEventListener("pagehide", discard);
  start.addEventListener("click", async (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (active) return;
    start.setAttribute("aria-busy", "true");
    status.hidden = true;
    reset.hidden = true;
    const player = document.createElement("video");
    active = player;
    player.controls = true;
    player.preload = "none";
    player.playsInline = true;
    player.setAttribute("aria-label", start.dataset.label);
    const captions = document.createElement("track");
    captions.kind = "captions";
    captions.srclang = locale;
    captions.label = locale === "uk" ? "Українська" : "English";
    captions.default = true;
    captions.src = start.dataset.captions;
    player.append(captions);
    start.before(player);
    const failed = () => {
      if (active !== player) return;
      discard();
      status.hidden = false;
      start.focus({ preventScroll: true });
    };
    player.addEventListener("error", failed, { once: true });
    try {
      player.src = start.href;
      captions.track.mode = "showing";
      await player.play();
      if (active !== player) return;
      start.hidden = true;
      start.removeAttribute("aria-busy");
      player.focus({ preventScroll: true });
    } catch {
      failed();
    }
  });
})();
