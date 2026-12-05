const frame = document.querySelector("#gameFrame"), player = document.querySelector("#player"), bar = player.querySelector(".playerBar"), group = player.querySelector(".cg-stake"), output = group.querySelector("output"), buttons = [...group.querySelectorAll("button")], probe = document.createElement("div");
probe.className = "safeProbe", player.append(probe);
let observer, resizeObserver, pending = 0, lastY = null, lastW = null, hurryTimer = 0;
const parseBet = (e) => {
  const t = Number(String(e || "").trim().replace(/\s/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
  return Number.isFinite(t) && t > 0 ? t : null;
}, show = (e) => e.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function reset() {
  clearInterval(hurryTimer), observer?.disconnect(), resizeObserver?.disconnect(), cancelAnimationFrame(pending), lastY = lastW = null, bar.style.visibility = "", player.removeAttribute("data-card-table"), player.removeAttribute("data-ready"), player.style.removeProperty("--rail-y"), player.style.removeProperty("--rail-width"), output.textContent = "…", buttons.forEach((e) => e.disabled = true);
}
frame.addEventListener("load", () => {
  reset();
  let e;
  try {
    e = frame.contentDocument;
  } catch {
    return;
  }
  if (!e || e.location.href === "about:blank") return;
  const t = () => {
    const n = e.getElementById("hud-bar");
    player.toggleAttribute("data-card-table", !!e.querySelector(".cg-double[open]"));
    const o = e.getElementById("gameinfo");
    bar.style.visibility = o && !o.hidden || e.querySelector("#rules[open]") ? "hidden" : "";
    const r = n?.getBoundingClientRect();
    if (!r?.width) return;
    const b = ["intro", "loader"].some((y) => {
      const i = e.getElementById(y);
      if (!i || !i.getClientRects().length) return false;
      const l = getComputedStyle(i);
      return l.visibility !== "hidden" && Number(l.opacity) > 0.05 && l.display !== "none";
    }), u = player.clientHeight - bar.offsetHeight - 8 - (parseFloat(getComputedStyle(probe).paddingBottom) || 0), a = Math.round(b ? u : Math.min(frame.offsetTop + r.bottom + 8, u)), s = Math.round(Math.max(300, Math.min(520, r.width)));
    (lastY === null || Math.abs(a - lastY) >= 3) && (lastY = a, player.style.setProperty("--rail-y", a + "px")), (lastW === null || Math.abs(s - lastW) >= 3) && (lastW = s, player.style.setProperty("--rail-width", s + "px")), player.setAttribute("data-ready", "");
  }, c = () => {
    cancelAnimationFrame(pending), pending = requestAnimationFrame(t);
  };
  resizeObserver = new ResizeObserver(c), resizeObserver.observe(frame);
  const m = () => {
    const n = e.getElementById("hud-bar");
    n && resizeObserver.observe(n);
  };
  function d() {
    m(), c();
    const n = parseBet(e.getElementById("m-bet")?.textContent);
    output.textContent = n ? show(n) + " cr." : "…";
    for (const o of buttons) {
      const r = e.getElementById("bet-" + o.dataset.step);
      o.disabled = !r || r.disabled || !n;
    }
  }
  observer = new MutationObserver(d), observer.observe(e.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["disabled", "class", "style", "hidden", "open"] }), d(), autoStop(e);
}), group.addEventListener("click", (e) => {
  const t = e.target.closest("button");
  t && !t.disabled && frame.contentDocument?.getElementById("bet-" + t.dataset.step)?.click();
}), player.addEventListener("close", reset);
const speedBtn = document.querySelector("#playerSpeed"), speedNames = ["normală", "rapidă", "turbo"], speedMarks = [">", ">>", ">>>"], getSpeed = () => {
  try {
    const e = Number(localStorage.getItem("cg-speed"));
    return e >= 1 && e <= 3 ? e : 1;
  } catch {
    return 1;
  }
};
function paintSpeed() {
  const e = getSpeed();
  speedBtn.textContent = speedMarks[e - 1], speedBtn.dataset.speed = e, speedBtn.setAttribute("aria-label", "Viteza rolelor: " + speedNames[e - 1] + ". Atinge ca s-o schimbi.");
}
document.addEventListener("click", (e) => {
  if (!e.target.closest?.("#playerSpeed")) return;
  e.stopImmediatePropagation();
  try {
    localStorage.setItem("cg-speed", String(getSpeed() % 3 + 1));
  } catch {
  }
  paintSpeed();
  const t = document.getElementById("toast"), n = getSpeed();
  t.textContent = "", requestAnimationFrame(() => {
    t.textContent = "Viteza rolelor: " + speedMarks[n - 1] + " " + speedNames[n - 1], t.classList.add("show");
  }), clearTimeout(paintSpeed.t), paintSpeed.t = setTimeout(() => t.classList.remove("show"), 2600);
}, true), paintSpeed();
function autoStop(e) {
  clearInterval(hurryTimer);
  let t = 0, n = 0;
  hurryTimer = setInterval(() => {
    const o = e.getElementById("spin-btn") || e.getElementById("spin"), r = e.getElementById("bet-up"), a = e.getElementById("bet-down");
    if (!o || !r || !a) return;
    let i;
    try {
      i = frame.contentWindow;
    } catch {
      return;
    }
    const s = o.querySelector(".spinText") ? o.hasAttribute("data-stop") : r.disabled && a.disabled && !o.disabled && !i.cgPending && !o.hasAttribute("data-retry"), l = performance.now();
    if (!s) {
      t = 0;
      return;
    }
    t || (t = l);
    const c = getSpeed();
    c < 2 || l - t < (c === 3 ? 0 : 850) || l - n < (c === 3 ? 150 : 700) || (n = l, o.click());
  }, 50);
}
