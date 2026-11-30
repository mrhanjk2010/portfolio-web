const range = (start, end) =>
  Array.from({ length: end - start + 1 }, (_, index) => start + index);

const pageSrc = (page) =>
  typeof page === "string" ? page : `assets/pages/${String(page).padStart(2, "0")}.jpg`;

const projects = {
  livo: {
    name: "Livo · AI 数字生命平台",
    pages: range(3, 16),
  },
  kuaikan: {
    name: "快看漫画 · 二次元内容平台",
    pages: range(17, 25),
  },
  lieying: {
    name: "龙湖猎鹰 · 客研项目分析系统",
    pages: range(26, 33),
  },
  xiaohu: {
    name: "龙小湖 · 员工咨询服务平台",
    pages: range(34, 39),
  },
  jd: {
    name: "京东精选 · PLUS 会员导购频道",
    pages: range(40, 45),
  },
  book: {
    name: "韩健康 · 作品集",
    pages: range(1, 46),
    file: "assets/韩健康_UX设计师_作品集_2026.pdf",
  },
  resume: {
    name: "韩健康 · 简历",
    pages: ["assets/resume.jpg?v=2"],
    portrait: true,
    file: "assets/韩健康_UX设计师_简历_2026.pdf",
  },
};

const viewer = document.querySelector("#viewer");
const sheet = document.querySelector("#sheet");
const flipper = document.querySelector("#flipper");
const flipFront = document.querySelector("#flip-front");
const flipBack = document.querySelector("#flip-back");
const nameEl = document.querySelector("#viewer-name");
const countEl = document.querySelector("#viewer-count");
const folio = document.querySelector("#folio");
const ticksEl = document.querySelector("#ticks");
const prevBtn = document.querySelector("#viewer-prev");
const nextBtn = document.querySelector("#viewer-next");
const closeBtn = document.querySelector("#viewer-close");
const downloadLink = document.querySelector("#viewer-download");
const zoomBtn = document.querySelector("#viewer-zoom");
const stage = document.querySelector("#stage");

let currentId = null;
let index = 0;
let turning = false;
let lastFocus = null;
let openedFromHash = false;
const swatch = document.createElement("canvas");
swatch.width = 4;
swatch.height = 4;
const swatchCtx = swatch.getContext("2d", { willReadFrequently: true });

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function preload(src) {
  const image = new Image();
  image.src = src;
  return image.decode ? image.decode().catch(() => {}) : Promise.resolve();
}

function currentPages() {
  return projects[currentId].pages;
}

let sheetFade = 0;

function setSheet(page, { fade = false, hold = false } = {}) {
  const pages = currentPages();
  const src = pageSrc(page);
  const animate = fade && !reduceMotion && !hold;
  if (hold) sheetFade += 1;
  if (hold || animate) {
    sheet.style.transition = "none";
    folio.style.transition = "none";
    sheet.style.opacity = "0";
    folio.style.opacity = "0";
  } else {
    sheet.style.transition = "none";
    folio.style.transition = "none";
    sheet.style.opacity = "1";
    folio.style.opacity = "1";
  }
  sheet.src = src;
  sheet.alt = `${projects[currentId].name}，第 ${index + 1} 页，共 ${pages.length} 页`;
  nameEl.textContent = projects[currentId].name;
  countEl.textContent = `${index + 1} / ${pages.length}`;
  const single = pages.length === 1;
  prevBtn.hidden = single;
  nextBtn.hidden = single;
  countEl.hidden = single;
  prevBtn.disabled = index === 0;
  nextBtn.disabled = index === pages.length - 1;
  ticksEl.querySelectorAll("button").forEach((button, buttonIndex) => {
    if (buttonIndex === index) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
  if (index + 1 < pages.length) preload(pageSrc(pages[index + 1]));
  if (index > 0) preload(pageSrc(pages[index - 1]));
  paintFolio();
  if (!animate) return;
  const token = ++sheetFade;
  const reveal = () => {
    if (token !== sheetFade) return;
    requestAnimationFrame(() => {
      if (token !== sheetFade) return;
      sheet.style.transition = "opacity 300ms ease";
      folio.style.transition = "opacity 300ms ease";
      sheet.style.opacity = "1";
      folio.style.opacity = "1";
    });
  };
  if (sheet.complete && sheet.naturalWidth) reveal();
  else sheet.addEventListener("load", reveal, { once: true });
}

const pagesWithoutFolio = new Set([1, 2, 46]);

function paintFolio() {
  const page = currentId ? currentPages()[index] : 0;
  if (!currentId || typeof page !== "number" || pagesWithoutFolio.has(page)) {
    folio.hidden = true;
    return;
  }
  folio.hidden = false;
  const apply = () => {
    if (!sheet.naturalWidth) return;
    try {
      swatchCtx.drawImage(sheet, sheet.naturalWidth - 18, 8, 4, 4, 0, 0, 4, 4);
      const [red, green, blue] = swatchCtx.getImageData(1, 1, 1, 1).data;
      folio.style.background = `rgb(${red}, ${green}, ${blue})`;
    } catch {
      folio.style.background = "#f8f8f8";
    }
  };
  if (sheet.complete && sheet.naturalWidth) apply();
  else sheet.addEventListener("load", apply, { once: true });
}

function renderTicks() {
  const pages = currentPages();
  ticksEl.replaceChildren();
  const showTicks = pages.length > 1 && pages.length <= 16;
  ticksEl.hidden = !showTicks;
  if (!showTicks) return;
  pages.forEach((page, pageIndex) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-label", `第 ${pageIndex + 1} 页`);
    button.addEventListener("click", () => jumpTo(pageIndex));
    ticksEl.append(button);
  });
}

let zoomToken = 0;

function cancelCoverZoom() {
  zoomToken += 1;
  document.querySelector(".zoom-ghost")?.remove();
  viewer.classList.remove("is-rising", "is-rising-on");
  document.querySelectorAll(".print").forEach((card) => {
    card.style.visibility = "";
  });
}

function createCoverGhost(origin) {
  const sourceImg = origin?.querySelector?.("img");
  if (!sourceImg || reduceMotion) return null;
  const first = sourceImg.getBoundingClientRect();
  if (first.width < 2 || first.height < 2) return null;
  const ghost = document.createElement("div");
  ghost.className = "zoom-ghost";
  const img = sourceImg.cloneNode();
  img.alt = "";
  ghost.append(img);
  const mask = origin.querySelector(".print-folio");
  if (mask) {
    const patch = document.createElement("span");
    patch.className = "print-folio";
    patch.style.background = getComputedStyle(mask).backgroundColor;
    ghost.append(patch);
  }
  ghost.style.left = `${first.left}px`;
  ghost.style.top = `${first.top}px`;
  ghost.style.width = `${first.width}px`;
  ghost.style.height = `${first.height}px`;
  ghost.style.borderRadius = "2px";
  ghost._first = first;
  ghost._origin = origin;
  origin.style.visibility = "hidden";
  document.body.append(ghost);
  return ghost;
}

function flyCoverGhost(ghost) {
  const token = zoomToken;
  const first = ghost._first;
  const last = document.querySelector("#sheet-wrap").getBoundingClientRect();
  const finish = () => {
    if (token !== zoomToken) return;
    zoomToken += 1;
    sheet.style.transition = "none";
    folio.style.transition = "none";
    sheet.style.opacity = "1";
    folio.style.opacity = "1";
    viewer.classList.remove("is-rising", "is-rising-on");
    if (ghost._origin) ghost._origin.style.visibility = "";
    ghost.remove();
    closeBtn.focus();
  };
  if (last.width < 2 || last.height < 2) {
    finish();
    return;
  }
  const sx = first.width / last.width;
  const sy = first.height / last.height;
  ghost.style.left = `${last.left}px`;
  ghost.style.top = `${last.top}px`;
  ghost.style.width = `${last.width}px`;
  ghost.style.height = `${last.height}px`;
  ghost.style.transformOrigin = "top left";
  ghost.style.transform = `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${sx}, ${sy})`;
  ghost.style.borderRadius = `${2 / sx}px`;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (token !== zoomToken) return;
      ghost.style.transition = "transform 640ms cubic-bezier(0.16, 1, 0.3, 1), border-radius 640ms ease, border-color 640ms ease";
      ghost.style.transform = "translate(0, 0) scale(1, 1)";
      ghost.style.borderRadius = "4px";
      ghost.style.borderColor = "transparent";
      viewer.classList.add("is-rising-on");
      let settled = false;
      const done = (event) => {
        if (event && (event.target !== ghost || event.propertyName !== "transform")) return;
        if (settled) return;
        settled = true;
        finish();
      };
      ghost.addEventListener("transitionend", done);
      window.setTimeout(done, 760);
    });
  });
}

function openProject(id, { fromHistory = false, origin = null } = {}) {
  if (!projects[id]) return;
  cancelCoverZoom();
  lastFocus = document.activeElement;
  currentId = id;
  index = 0;
  turning = false;
  flipper.hidden = true;
  viewer.classList.toggle("is-portrait", Boolean(projects[id].portrait));
  viewer.classList.toggle("is-single", projects[id].pages.length === 1);
  const file = projects[id].file;
  downloadLink.hidden = !file;
  if (file) {
    downloadLink.href = file;
    downloadLink.download = file.split("/").pop();
  }
  renderTicks();
  const ghost = createCoverGhost(origin);
  setSheet(currentPages()[0], { hold: Boolean(ghost) });
  if (ghost) viewer.classList.add("is-rising");
  viewer.hidden = false;
  document.documentElement.classList.add("is-locked");
  if (ghost) flyCoverGhost(ghost);
  else closeBtn.focus();
  if (!fromHistory && location.hash !== `#${id}`) {
    history.pushState({ viewer: id }, "", `#${id}`);
  }
}

function closeViewer({ fromHistory = false } = {}) {
  if (viewer.hidden && !document.querySelector(".zoom-ghost")) return;
  cancelCoverZoom();
  sheet.style.transition = "";
  folio.style.transition = "";
  sheet.style.opacity = "";
  folio.style.opacity = "";
  viewer.hidden = true;
  viewer.classList.remove("is-zoom", "is-portrait", "is-single");
  zoomBtn.textContent = "放大";
  zoomBtn.setAttribute("aria-pressed", "false");
  document.documentElement.classList.remove("is-locked");
  flipper.hidden = true;
  turning = false;
  currentId = null;
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  if (!fromHistory && location.hash) {
    openedFromHash = true;
    history.back();
  }
}

function turn(direction) {
  if (!currentId) return;
  const pages = currentPages();
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= pages.length) return;
  index = nextIndex;
  setSheet(pages[index], { fade: true });
}

function jumpTo(nextIndex) {
  if (!currentId || nextIndex === index) return;
  const distance = nextIndex - index;
  if (Math.abs(distance) === 1) {
    turn(distance);
    return;
  }
  index = nextIndex;
  setSheet(currentPages()[index], { fade: true });
}

document.querySelectorAll("[data-open]").forEach((node) => {
  node.addEventListener("click", () => {
    if (node.dataset.dragged === "true") {
      node.dataset.dragged = "false";
      return;
    }
    if (node.classList.contains("print") && node.dataset.focus !== "true") {
      focusPrint(node);
      return;
    }
    openProject(node.dataset.open, {
      origin: node.classList.contains("print") ? node : null,
    });
  });
});

prevBtn.addEventListener("click", () => turn(-1));
nextBtn.addEventListener("click", () => turn(1));
closeBtn.addEventListener("click", () => closeViewer());

zoomBtn.addEventListener("click", () => {
  const zoomed = viewer.classList.toggle("is-zoom");
  zoomBtn.textContent = zoomed ? "适合窗口" : "放大";
  zoomBtn.setAttribute("aria-pressed", String(zoomed));
});

document.addEventListener("keydown", (event) => {
  if (viewer.hidden) return;
  if (event.key === "Escape") closeViewer();
  if (event.key === "ArrowRight" || event.key === " ") {
    event.preventDefault();
    turn(1);
  }
  if (event.key === "ArrowLeft" || event.key === "Backspace") {
    event.preventDefault();
    turn(-1);
  }
  if (event.key === "Home") {
    event.preventDefault();
    jumpTo(0);
  }
  if (event.key === "End") {
    event.preventDefault();
    jumpTo(currentPages().length - 1);
  }
  if (event.key !== "Tab") return;
  const focusable = [...viewer.querySelectorAll("button:not([disabled]):not([hidden]), a[href]:not([hidden])")];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

window.addEventListener("popstate", () => {
  if (openedFromHash) {
    openedFromHash = false;
    return;
  }
  const id = location.hash.replace("#", "");
  if (projects[id]) openProject(id, { fromHistory: true });
  else closeViewer({ fromHistory: true });
});

let reel = null;
let foldFrame = 0;

function foldPrints() {
  foldFrame = 0;
  const cards = [...stage.querySelectorAll(".print")];
  if (!cards.length || reduceMotion) return;
  const run = stage.parentElement;
  const distance = Math.max(1, run.offsetHeight - window.innerHeight);
  const raw = Math.min(1, Math.max(0, -run.getBoundingClientRect().top / distance));
  const progress = raw * (cards.length - 1);
  const cardHeight = cards[0].getBoundingClientRect().height;
  const narrow = window.matchMedia("(max-width: 860px)").matches;
  const span = narrow ? cardHeight * 1.32 : stage.clientHeight * 0.63;
  let topIndex = 0;
  let topDistance = Infinity;
  cards.forEach((card, index) => {
    const distanceFromCenter = Math.abs(index - progress);
    if (distanceFromCenter < topDistance) {
      topDistance = distanceFromCenter;
      topIndex = index;
    }
  });
  cards.forEach((card, index) => {
    const offset = index - progress;
    const distanceFromCenter = Math.abs(offset);
    const travel = Math.min(distanceFromCenter, 2.2);
    const angle = Math.sign(offset) * (travel <= 1 ? travel * 42 : Math.min(74, 42 + (travel - 1) * 30));
    const depth = 32 - Math.min(distanceFromCenter, 2) * 36;
    const y = Math.sign(offset) * travel * (span / 2);
    const fade = distanceFromCenter > 2.35 ? 0 : 1 - Math.max(0, distanceFromCenter - 2.05) * 2;
    card.style.transform = `translate(-50%, -50%) translate3d(0, ${y}px, ${depth}px) rotateX(${angle}deg)`;
    card.style.opacity = String(Math.max(0, fade));
    card.style.zIndex = String(40 - Math.round(distanceFromCenter * 8));
    card.dataset.top = index === topIndex ? "true" : "false";
    card.dataset.focus = distanceFromCenter < 0.38 ? "true" : "false";
    card.tabIndex = distanceFromCenter < 0.38 ? 0 : -1;
  });
}

function requestFold() {
  if (foldFrame) return;
  foldFrame = requestAnimationFrame(foldPrints);
}

function focusPrint(card) {
  const cards = [...stage.querySelectorAll(".print")];
  const index = cards.indexOf(card);
  if (index < 0) return;
  const run = stage.parentElement;
  const distance = run.offsetHeight - window.innerHeight;
  const top = run.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({
    top: top + (index / Math.max(1, cards.length - 1)) * distance,
    behavior: reduceMotion ? "auto" : "smooth",
  });
}

window.addEventListener("scroll", requestFold, { passive: true });
window.addEventListener("resize", requestFold);
requestFold();

stage.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || reduceMotion) return;
  reel = {
    id: event.pointerId,
    y: event.clientY,
    scroll: window.scrollY,
    moved: false,
    card: event.target.closest(".print"),
  };
});

stage.addEventListener("pointermove", (event) => {
  if (!reel || reel.id !== event.pointerId) return;
  const dy = event.clientY - reel.y;
  if (!reel.moved && Math.abs(dy) < 8) return;
  reel.moved = true;
  const run = stage.parentElement;
  const distance = run.offsetHeight - window.innerHeight;
  window.scrollTo({
    top: reel.scroll - (dy / stage.clientHeight) * distance,
    behavior: "instant",
  });
});

const endReel = (event) => {
  if (!reel || reel.id !== event.pointerId) return;
  if (reel.moved && reel.card) reel.card.dataset.dragged = "true";
  reel = null;
};
stage.addEventListener("pointerup", endReel);
stage.addEventListener("pointercancel", endReel);

let swipe = null;
const viewerStage = document.querySelector("#viewer-stage");
viewerStage.addEventListener("pointerdown", (event) => {
  if (event.target.closest("button")) return;
  swipe = { x: event.clientX, y: event.clientY };
});
viewerStage.addEventListener("pointerup", (event) => {
  if (!swipe) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
  turn(dx < 0 ? 1 : -1);
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.left = "-9999px";
    document.body.appendChild(field);
    field.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    field.remove();
    return ok;
  }
}

let copyTimer = 0;
document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    const status = document.querySelector("#copy-status");
    const ok = await copyText(button.dataset.copy);
    status.textContent = ok ? "复制成功" : "复制没有成功";
    status.hidden = false;
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      status.hidden = true;
    }, 1600);
  });
});

function paintCoverFolios() {
  document.querySelectorAll(".print").forEach((card) => {
    const img = card.querySelector("img");
    const mask = card.querySelector(".print-folio");
    if (!img || !mask) return;
    const apply = () => {
      if (!img.naturalWidth) return;
      try {
        swatchCtx.drawImage(img, img.naturalWidth - 80, 12, 4, 4, 0, 0, 4, 4);
        const [red, green, blue] = swatchCtx.getImageData(1, 1, 1, 1).data;
        mask.style.background = `rgb(${red}, ${green}, ${blue})`;
      } catch {
        mask.style.background = "rgb(12, 22, 31)";
      }
    };
    if (img.complete && img.naturalWidth) apply();
    else img.addEventListener("load", apply, { once: true });
  });
}

paintCoverFolios();

const initial = location.hash.replace("#", "");
if (projects[initial]) openProject(initial, { fromHistory: true });
