import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.argv[2] || "gist-jewellery";
const TILDA1 = path.join(process.env.USERPROFILE || process.env.HOME, "Downloads", "gist-fortune-wheel-tilda1.html");

/* =====================================================================
   1. КОЛЕСО ИЗ tilda1: короткие надписи, горизонтально, светлая тема сайта
   ===================================================================== */

const LABEL_PATCHES = [
  ['label: ["СКИДКА", "10%"]', 'label: ["−10%"]'],
  ['label: ["УПАКОВКА", "В ПОДАРОК"]', 'label: ["Подарок"]'],
  ['label: ["СКИДКА", "30%"]', 'label: ["−30%"]'],
  ['label: ["ДОСТАВКА", "В ПОДАРОК"]', 'label: ["Доставка"]'],
  ['label: ["СЕКРЕТНЫЙ", "ПРОМОКОД"]', 'label: ["Секрет"]'],
  ['label: ["СЮРРИЗ", "К ЗАКАЗУ"]', 'label: ["Сюрприз"]'],
  ['label: ["СЮРПРИЗ", "К ЗАКАЗУ"]', 'label: ["Сюрприз"]'],
];

const THEME_CSS = `<style id="gj-fw-theme">
  /* Светлая тема сайта Gist Jewellery */
  .gj-fw { color: #2b1c12; }
  .gj-fw__backdrop { background: radial-gradient(circle at 50% 42%, rgba(199, 166, 106, 0.18), transparent 42%), rgba(20, 12, 8, 0.55); }
  .gj-fw__dialog { border-color: rgba(163, 117, 81, 0.45); background: radial-gradient(circle at 82% 40%, rgba(199, 166, 106, 0.18), transparent 38%), radial-gradient(circle at 0 0, rgba(199, 166, 106, 0.14), transparent 34%), linear-gradient(135deg, #fbf7ef 0%, #f3ede2 56%, #f8f2e7 100%); box-shadow: 0 40px 120px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.6); }
  .gj-fw__dialog::before { background: linear-gradient(90deg, transparent, rgba(163, 117, 81, 0.6), transparent); }
  .gj-fw--won .gj-fw__dialog { box-shadow: 0 40px 120px rgba(0, 0, 0, 0.45), 0 0 70px rgba(199, 166, 106, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.7); }
  .gj-fw__close { border-color: rgba(163, 117, 81, 0.35); background: rgba(255, 255, 255, 0.75); color: #5a3d22; }
  .gj-fw__close:hover { border-color: #a37551; background: #fff; }
  .gj-fw__brand-fallback { color: #351f12; }
  .gj-fw__eyebrow { color: #a37551; }
  .gj-fw__eyebrow::before { background: linear-gradient(90deg, #c7a66a, #a37551); }
  .gj-fw__title { color: #2b1c12; }
  .gj-fw__title em { color: #a37551; }
  .gj-fw__text { color: #6b5a49; }
  .gj-fw__guarantee { border-color: rgba(163, 117, 81, 0.35); background: linear-gradient(110deg, rgba(199, 166, 106, 0.18), rgba(199, 166, 106, 0.06)); color: #5a3d22; }
  .gj-fw__note { color: #8b7a68; }
  .gj-fw__note::before { background: #c7a66a; }
  .gj-fw__result-title { color: #a37551; }
  .gj-fw__result-description { color: #6b5a49; }
  .gj-fw__code-label { color: #8b7a68; }
  .gj-fw__code { border-color: rgba(163, 117, 81, 0.4); background: rgba(199, 166, 106, 0.14); color: #5a3d22; box-shadow: none; }
  .gj-fw__copy { border-color: rgba(163, 117, 81, 0.45); color: #5a3d22; }
  .gj-fw__copy:hover { background: rgba(199, 166, 106, 0.18); color: #2b1c12; }
  .gj-fw__secondary { color: #8b7a68; }
  .gj-fw__terms { color: #9b8b7a; }
  .gj-fw__hint { color: #8b7a68; }
  .gj-fw__light { background: radial-gradient(circle at 28% 18%, rgba(255, 255, 255, 0.35), transparent 27%), linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, transparent 42%, rgba(0, 0, 0, 0.08) 100%); box-shadow: inset 0 0 24px rgba(255, 234, 192, 0.12), inset -12px -18px 32px rgba(0, 0, 0, 0.1); }
</style>

`;

function patchWheel(html) {
  html = html.replace(/\r\n/g, "\n");

  // убрать Cloudflare-скрипт, попавший в сохранённый файл
  const cf = html.indexOf("<script>(function(){function c(){var b=a.contentDocument");
  if (cf !== -1) html = html.slice(0, cf).trimEnd() + "\n";

  // короткие надписи
  for (const [from, to] of LABEL_PATCHES) {
    html = html.split(from).join(to);
  }

  // горизонтальная ориентация
  html = html.replace(
    "        var labelRotation = index * segmentAngle;\n        if (labelRotation > 90 && labelRotation < 270) labelRotation += 180;",
    "        var labelRotation = 0;"
  );

  // одна строка по центру сектора
  const oldLoop = `        prize.label.forEach(function (line, lineIndex) {
          var isPercent = line.indexOf("%") !== -1;
          var tspan = svgElement("tspan", {
            x: 0,
            dy: lineIndex === 0 ? -14 : 28,
            "font-size": lineIndex === 0 ? 12.5 : (isPercent ? 27 : 16),
            "font-weight": lineIndex === 0 ? 500 : 700,
            "letter-spacing": lineIndex === 0 ? 1.5 : 0.7
          });
          tspan.textContent = line;
          text.appendChild(tspan);
        });`;

  const newLoop = `        var lines = Array.isArray(prize.label) ? prize.label : [String(prize.label)];
        var single = lines.length === 1;
        lines.forEach(function (line, lineIndex) {
          var isPercent = line.indexOf("%") !== -1;
          var fontSize = single ? (isPercent ? 27 : 18) : (lineIndex === 0 ? 12.5 : (isPercent ? 27 : 16));
          var tspan = svgElement("tspan", {
            x: 0,
            dy: single ? 0 : (lineIndex === 0 ? -14 : 28),
            "font-size": fontSize,
            "font-weight": single ? 700 : (lineIndex === 0 ? 500 : 700),
            "letter-spacing": single ? 0.8 : (lineIndex === 0 ? 1.5 : 0.7)
          });
          tspan.textContent = line;
          text.appendChild(tspan);
        });`;

  if (html.includes(oldLoop)) {
    html = html.replace(oldLoop, newLoop);
  } else if (!html.includes("var lines = Array.isArray(prize.label)")) {
    throw new Error("wheel label loop not found");
  }

  // cookie-страховка «один раз»
  if (!html.includes("function hasSeenCookie()")) {
    const saveRe = /function saveState\(state\) \{[\s\S]*?\n    \}/;
    const m = html.match(saveRe);
    if (!m) throw new Error("saveState not found");
    const helpers = `

    function hasSeenCookie() {
      return document.cookie.split("; ").indexOf("gj_fw_seen=1") !== -1;
    }

    function markSeenCookie() {
      try {
        var expires = new Date(Date.now() + 31536000000).toUTCString();
        document.cookie = "gj_fw_seen=1; expires=" + expires + "; path=/; SameSite=Lax";
      } catch (error) {}
    }`;
    html = html.replace(saveRe, (block) => block + helpers);
  }

  if (!html.includes("\n        markSeenCookie();\n")) {
    html = html.replace(
      "if (!CONFIG.testMode) {\n        var state = readState();",
      "if (!CONFIG.testMode) {\n        markSeenCookie();\n        var state = readState();"
    );
  }

  if (!html.includes("!savedState.seen && !hasSeenCookie()")) {
    html = html.replace(
      "if (CONFIG.testMode || !savedState.seen) {",
      "if (CONFIG.testMode || (!savedState.seen && !hasSeenCookie())) {"
    );
  }

  if (!html.includes("gj-fortune-prize")) {
    html = html.replace(
      "function showResult(prize, code) {",
      `function showResult(prize, code) {
      try {
        document.dispatchEvent(new CustomEvent("gj-fortune-prize", { detail: { code: code, prizeId: prize.id } }));
      } catch (error) {}`
    );
  }

  if (!html.includes("window.GistFortuneWheel")) {
    const anchor = "    var savedState = readState();\n    if (CONFIG.testMode || (!savedState.seen && !hasSeenCookie())) {\n      window.setTimeout(open, CONFIG.autoOpenDelay);\n    }\n  }";
    if (!html.includes(anchor)) throw new Error("init tail not found");
    html = html.replace(
      anchor,
      "    var savedState = readState();\n    if (CONFIG.testMode || (!savedState.seen && !hasSeenCookie())) {\n      window.setTimeout(open, CONFIG.autoOpenDelay);\n    }\n    window.GistFortuneWheel = { open: open, close: close, getState: readState };\n  }"
    );
  }

  // защита от отсутствующих элементов бренда (в tilda1 нет лапки)
  html = html.replace(
    "if (logoSource && logoSource.getAttribute(\"src\")) {",
    "if (logoSource && logo && logoSource.getAttribute(\"src\")) {"
  );
  html = html.replace(
    "if (pawSource && pawSource.getAttribute(\"src\")) {",
    "if (pawSource && paw && pawSource.getAttribute(\"src\")) {"
  );
  html = html.replace(
    'root.querySelector("[data-gj-fw-logo-fallback]").hidden = true;',
    'var lf = root.querySelector("[data-gj-fw-logo-fallback]"); if (lf) lf.hidden = true;'
  );
  html = html.replace(
    'root.querySelector("[data-gj-fw-paw-fallback]").hidden = true;',
    'var pf = root.querySelector("[data-gj-fw-paw-fallback]"); if (pf) pf.hidden = true;'
  );

  // светлая тема
  if (!html.includes('id="gj-fw-theme"')) {
    const closeStyle = html.indexOf("</style>");
    if (closeStyle === -1) throw new Error("wheel style not found");
    html = html.slice(0, closeStyle + "</style>".length) + "\n\n" + THEME_CSS + html.slice(closeStyle + "</style>".length);
  }

  return html;
}

/* =====================================================================
   2. Движок промокодов без поля ввода (только выигрыш из колеса)
   ===================================================================== */

const ENGINE_BLOCK = `<!-- GJ-PROMO-ENGINE-START -->
<script>
(function () {
  "use strict";
  var PROMO_KEY = "gist-promo-active";
  var PACK = {
    GJ30: { type: "discount", percent: 30 },
    GJ10: { type: "discount", percent: 10 },
    GJSHIP: { type: "delivery", percent: 0 },
    GJPACK: { type: "gift", percent: 0 },
    GJGIFT: { type: "gift", percent: 0 },
    GJSECRET: { type: "gift", percent: 0 }
  };
  var PREFIXES = ["GJSECRET", "GJSHIP", "GJPACK", "GJGIFT", "GJ30", "GJ10"];

  function normalize(code) { return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }

  function parsePromo(raw) {
    var code = normalize(raw);
    if (!code) return null;
    for (var i = 0; i < PREFIXES.length; i += 1) {
      if (code.indexOf(PREFIXES[i]) === 0) {
        var item = PACK[PREFIXES[i]];
        return { code: code, type: item.type, percent: item.percent };
      }
    }
    return null;
  }

  function formatPrice(value) { return Math.round(value).toLocaleString("ru-RU") + " ₽"; }

  function applyPrices(percent) {
    var cards = document.querySelectorAll("#gj-demo-products .gj-product");
    Array.prototype.forEach.call(cards, function (card) {
      var base = Number(card.getAttribute("data-price")) || 0;
      var priceEl = card.querySelector(".gj-product__price");
      var oldEl = card.querySelector(".gj-product__old");
      if (percent > 0) {
        priceEl.textContent = formatPrice(base * (100 - percent) / 100);
        oldEl.textContent = formatPrice(base);
        oldEl.hidden = false;
        card.classList.add("gj-product--sale");
      } else {
        priceEl.textContent = formatPrice(base);
        oldEl.textContent = "";
        oldEl.hidden = true;
        card.classList.remove("gj-product--sale");
      }
    });
  }

  function readActive() {
    try {
      var parsed = JSON.parse(localStorage.getItem(PROMO_KEY) || "null");
      if (parsed && parsed.code) return parsePromo(parsed.code);
    } catch (e) {}
    return null;
  }

  function saveActive(promo) {
    try {
      if (promo) localStorage.setItem(PROMO_KEY, JSON.stringify({ code: promo.code, type: promo.type, percent: promo.percent }));
      else localStorage.removeItem(PROMO_KEY);
    } catch (e) {}
  }

  function applyActive(promo) {
    saveActive(promo);
    applyPrices(promo && promo.type === "discount" ? promo.percent : 0);
  }

  function init() {
    var active = readActive();
    if (active) applyPrices(active.type === "discount" ? active.percent : 0);

    document.addEventListener("gj-fortune-prize", function (event) {
      var promo = parsePromo((event && event.detail && event.detail.code) || "");
      if (promo) applyActive(promo);
    });

    document.addEventListener("gj-promo-reset", function () {
      applyActive(null);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}());
</script>
<!-- GJ-PROMO-ENGINE-END -->`;

/* =====================================================================
   3. Правки аккаунта
   ===================================================================== */

const NEW_RENDER_FORTUNE = `  function renderFortune() {
    if (!modal) return;
    var st = wheelState();
    var played = !!(st.played && st.promoCode);
    var used = !!(st.promoUsed && !st.promoCode);
    var btn = $("[data-gj-acc-fortune]", modal);
    var note = $("[data-gj-acc-fortune-note]", modal);
    var res = $("[data-gj-acc-fortune-result]", modal);
    var prizeEl = $("[data-gj-acc-fortune-prize]", modal);
    var codeEl = $("[data-gj-acc-fortune-code]", modal);
    if (played) {
      btn.hidden = true;
      note.hidden = true;
      res.hidden = false;
      prizeEl.textContent = "Ваш приз: " + prizeTitleFor(st.promoCode);
      codeEl.hidden = false;
      codeEl.textContent = st.promoCode;
    } else if (used) {
      btn.hidden = true;
      note.hidden = true;
      res.hidden = false;
      prizeEl.textContent = "Фортуна использована — промокод применён к вашей заявке.";
      codeEl.hidden = true;
      codeEl.textContent = "";
    } else {
      btn.hidden = false;
      note.hidden = false;
      res.hidden = true;
    }
  }

`;

async function main() {
  const indexPath = path.join(ROOT, "index.html");
  let html = await fs.readFile(indexPath, "utf8");

  // --- колесо из tilda1 ---
  let wheel = await fs.readFile(TILDA1, "utf8");
  wheel = patchWheel(wheel);

  // --- вычистить старую шапку-промокод и движок ---
  html = html.replace(/\n?<!-- GJ-PROMO-START -->[\s\S]*?<!-- GJ-PROMO-END -->\n?/g, "\n");
  html = html.replace(/\n?<!-- GJ-PROMO-ENGINE-START -->[\s\S]*?<!-- GJ-PROMO-ENGINE-END -->\n?/g, "\n");

  // --- заменить встроенное колесо ---
  const marker = "<!-- Gist Fortune Wheel -->";
  const markerIdx = html.indexOf(marker);
  const accIdx = html.indexOf("<!-- GJ-ACCOUNT-START -->");
  if (markerIdx === -1 || accIdx === -1 || accIdx < markerIdx) throw new Error("wheel/account markers not found");
  html = html.slice(0, markerIdx) + marker + "\n" + wheel + "\n" + html.slice(accIdx);

  // --- вставить движок промокодов перед аккаунтом ---
  const accIdx2 = html.indexOf("<!-- GJ-ACCOUNT-START -->");
  html = html.slice(0, accIdx2) + ENGINE_BLOCK + "\n\n" + html.slice(accIdx2);

  // --- починить скрытие вкладок/форм аккаунта ---
  if (!html.includes(".gj-acc [hidden]")) {
    html = html.replace(
      ".gj-acc[hidden] { display: none !important; }",
      ".gj-acc[hidden] { display: none !important; }\n  .gj-acc [hidden] { display: none !important; }"
    );
  }

  // --- убрать кнопку «Применить промокод» ---
  html = html.replace(
    '\n          <button type="button" class="gj-acc__apply-promo" data-gj-acc-apply>Применить промокод</button>',
    ""
  );

  // --- новый renderFortune ---
  const rfStart = html.indexOf("  function renderFortune() {");
  const rfEnd = html.indexOf("  function refreshAccountUI() {", rfStart);
  if (rfStart === -1 || rfEnd === -1) throw new Error("renderFortune not found");
  html = html.slice(0, rfStart) + NEW_RENDER_FORTUNE + html.slice(rfEnd);

  // --- обнуление промокода при отправке заявки ---
  const successLine = '    showOrderSuccess(form, "Спасибо! Заявка отправлена (демо). Мы свяжемся с вами в Telegram в ближайшее время.");';
  if (!html.includes(successLine)) throw new Error("order success line not found");
  if (!html.includes("sj-promo-used-reset")) {
    html = html.replace(
      successLine,
      `    // sj-promo-used-reset: промокод обнуляется после отправки заявки
    try {
      localStorage.removeItem("gist-promo-active");
      var wst = wheelState();
      if (wst.promoCode) {
        delete wst.promoCode;
        wst.promoUsed = true;
        localStorage.setItem(WHEEL_KEY, JSON.stringify(wst));
      }
    } catch (e) {}
    try { document.dispatchEvent(new Event("gj-promo-reset")); } catch (e) {}
    refreshAccountUI();

` + successLine
    );
  }

  await fs.writeFile(indexPath, html, "utf8");
  console.log("index.html updated");

  // --- исходник колеса для Тильды ---
  const wheelPath = path.join(ROOT, "fortune-wheel", "gist-fortune-wheel-tilda.html");
  await fs.writeFile(wheelPath, wheel, "utf8");
  console.log("fortune-wheel source updated (from tilda1)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
