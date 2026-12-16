import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.argv[2] || "gist-jewellery";

/* =====================================================================
   1. КОЛЕСО: короткие надписи, горизонтальный текст, API для аккаунта
   ===================================================================== */

const LABEL_PATCHES = [
  ['label: ["СКИДКА", "10%"]', 'label: ["−10%"]'],
  ['label: ["УПАКОВКА", "В ПОДАРОК"]', 'label: ["Подарок"]'],
  ['label: ["СКИДКА", "30%"]', 'label: ["−30%"]'],
  ['label: ["ДОСТАВКА", "В ПОДАРОК"]', 'label: ["Доставка"]'],
  ['label: ["СЕКРЕТНЫЙ", "ПРОМОКОД"]', 'label: ["Секрет"]'],
  ['label: ["СЮРПРИЗ", "К ЗАКАЗУ"]', 'label: ["Сюрприз"]'],
];

function patchWheelLabels(html) {
  html = html.replace(/\r\n/g, "\n");

  for (const [from, to] of LABEL_PATCHES) {
    html = html.split(from).join(to);
  }

  // горизонтальная ориентация (без поворота)
  html = html.replace(
    "        var labelRotation = index * segmentAngle;\n        if (labelRotation > 90 && labelRotation < 270) labelRotation += 180;",
    "        var labelRotation = 0;"
  );

  // одна строка — по центру сектора; поддержка и старых двухстрочных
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

  // API для аккаунта: открыть колесо из кнопки «Использовать Фортуну»
  if (!html.includes("window.GistFortuneWheel")) {
    const anchor = "    var savedState = readState();\n    if (CONFIG.testMode || (!savedState.seen && !hasSeenCookie())) {\n      window.setTimeout(open, CONFIG.autoOpenDelay);\n    }\n  }";
    if (!html.includes(anchor)) throw new Error("init tail not found");
    html = html.replace(
      anchor,
      "    var savedState = readState();\n    if (CONFIG.testMode || (!savedState.seen && !hasSeenCookie())) {\n      window.setTimeout(open, CONFIG.autoOpenDelay);\n    }\n    window.GistFortuneWheel = { open: open, close: close, getState: readState };\n  }"
    );
  }

  return html;
}

/* =====================================================================
   2. ПРОМОКОД: светлая панель в первом экране (над заголовком)
   ===================================================================== */

const PROMO_BLOCK = `<!-- GJ-PROMO-START -->
<div id="gj-promo-bar" class="gj-promo-bar">
  <span class="gj-promo-bar__label">Промокод</span>
  <form id="gj-promo-form" class="gj-promo-bar__form" autocomplete="off">
    <input id="gj-promo-input" class="gj-promo-bar__input" type="text" placeholder="Введите промокод" aria-label="Введите промокод" maxlength="40">
    <button type="submit" class="gj-promo-bar__apply">Применить</button>
  </form>
  <div id="gj-promo-result" class="gj-promo-bar__result" role="status" aria-live="polite" hidden></div>
  <button type="button" id="gj-promo-clear" class="gj-promo-bar__clear" aria-label="Убрать промокод" hidden>&times;</button>
</div>
<style>
  .gj-promo-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 12px;
    margin: 0 0 26px;
    padding: 0;
    background: transparent;
    font-family: 'Montserrat', 'Manrope', Arial, sans-serif;
    color: #351f12;
    position: relative;
    z-index: 4;
    pointer-events: auto;
  }
  .gj-promo-bar * { box-sizing: border-box; }
  .gj-promo-bar__label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: #A37551;
  }
  .gj-promo-bar__form { display: flex; gap: 8px; align-items: center; }
  .gj-promo-bar__input {
    width: 232px;
    height: 42px;
    padding: 0 16px;
    border: 1px solid rgba(53, 31, 18, 0.26);
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.55);
    color: #2b1c12;
    font: 500 13px/1 'Montserrat', Arial, sans-serif;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    outline: none;
    transition: border-color 180ms ease, background 180ms ease, box-shadow 180ms ease;
  }
  .gj-promo-bar__input::placeholder {
    color: #9a8b7c;
    font-weight: 400;
    letter-spacing: 0.02em;
    text-transform: none;
  }
  .gj-promo-bar__input:focus {
    border-color: #A37551;
    background: #fff;
    box-shadow: 0 0 0 3px rgba(199, 166, 106, 0.22);
  }
  .gj-promo-bar__apply {
    height: 42px;
    padding: 0 22px;
    border: 1px solid #d9bd86;
    border-radius: 22px;
    background: linear-gradient(115deg, #d7b77f, #f0ddb5 48%, #c7a66a);
    color: #2b1c12;
    font: 700 10px/1 'Montserrat', Arial, sans-serif;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    transition: filter 180ms ease;
  }
  .gj-promo-bar__apply:hover { filter: brightness(1.06); }
  .gj-promo-bar__result {
    padding: 8px 14px;
    border-radius: 22px;
    border: 1px solid rgba(163, 117, 81, 0.5);
    background: rgba(199, 166, 106, 0.16);
    color: #5a3d22;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    line-height: 1.3;
    text-transform: uppercase;
  }
  .gj-promo-bar__result--error {
    background: #fbe9e4;
    border-color: #d8a394;
    color: #8a2f1f;
  }
  .gj-promo-bar__clear {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 1px solid rgba(53, 31, 18, 0.25);
    background: transparent;
    color: #5a3d22;
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
  }
  @media (max-width: 640px) {
    .gj-promo-bar { margin-bottom: 18px; gap: 8px; }
    .gj-promo-bar__input { width: 180px; }
    .gj-promo-bar__label { width: 100%; }
  }
</style>
<script>
(function () {
  "use strict";
  var PROMO_KEY = "gist-promo-active";
  var PACK = {
    GJ30: { type: "discount", percent: 30, title: "Скидка 30%", note: "на все товары" },
    GJ10: { type: "discount", percent: 10, title: "Скидка 10%", note: "на все товары" },
    GJSHIP: { type: "delivery", percent: 0, title: "Доставка бесплатно", note: "по условиям акции" },
    GJPACK: { type: "gift", percent: 0, title: "Упаковка в подарок", note: "+ подарок к заказу" },
    GJGIFT: { type: "gift", percent: 0, title: "Сюрприз к заказу", note: "+ подарок к заказу" },
    GJSECRET: { type: "gift", percent: 0, title: "Секретный промокод", note: "+ подарок к заказу" }
  };
  var PREFIXES = ["GJSECRET", "GJSHIP", "GJPACK", "GJGIFT", "GJ30", "GJ10"];

  function normalize(code) {
    return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function parsePromo(raw) {
    var code = normalize(raw);
    if (!code) return null;
    for (var i = 0; i < PREFIXES.length; i += 1) {
      var p = PREFIXES[i];
      if (code.indexOf(p) === 0) {
        var item = PACK[p];
        return { code: code, type: item.type, percent: item.percent, title: item.title, note: item.note };
      }
    }
    return null;
  }

  function formatPrice(value) {
    return Math.round(value).toLocaleString("ru-RU") + " ₽";
  }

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

  function setResult(text, isError) {
    var result = document.getElementById("gj-promo-result");
    var clear = document.getElementById("gj-promo-clear");
    if (!result) return;
    if (!text) {
      result.hidden = true;
      result.textContent = "";
      result.className = "gj-promo-bar__result";
      if (clear) clear.hidden = true;
      return;
    }
    result.hidden = false;
    result.className = "gj-promo-bar__result" + (isError ? " gj-promo-bar__result--error" : "");
    result.textContent = text;
    if (clear) clear.hidden = !!isError;
  }

  function save(promo) {
    try {
      if (promo) localStorage.setItem(PROMO_KEY, JSON.stringify({ code: promo.code, type: promo.type, percent: promo.percent }));
      else localStorage.removeItem(PROMO_KEY);
    } catch (error) {}
  }

  function loadSaved() {
    try {
      var raw = localStorage.getItem(PROMO_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.code) return parsePromo(parsed.code);
    } catch (error) {}
    return null;
  }

  function applyPromo(promo) {
    if (!promo) {
      setResult("", false);
      applyPrices(0);
      save(null);
      var emptyInput = document.getElementById("gj-promo-input");
      if (emptyInput) emptyInput.value = "";
      return;
    }
    var input = document.getElementById("gj-promo-input");
    if (input) input.value = promo.code;
    applyPrices(promo.type === "discount" ? promo.percent : 0);
    if (promo.type === "discount") {
      setResult(promo.title.toUpperCase() + " · " + promo.note.toUpperCase(), false);
    } else if (promo.type === "delivery") {
      setResult("ДОСТАВКА БЕСПЛАТНО", false);
    } else {
      setResult("+ ПОДАРОК · " + promo.title.toUpperCase(), false);
    }
    save(promo);
  }

  function init() {
    var form = document.getElementById("gj-promo-form");
    var input = document.getElementById("gj-promo-input");
    var clear = document.getElementById("gj-promo-clear");

    var saved = loadSaved();
    if (saved) applyPromo(saved);

    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var promo = parsePromo(input ? input.value : "");
        if (!promo) {
          setResult("Промокод не найден", true);
          return;
        }
        applyPromo(promo);
      });
    }

    if (clear) {
      clear.addEventListener("click", function () {
        applyPromo(null);
        if (input) input.focus();
      });
    }

    document.addEventListener("gj-fortune-prize", function (event) {
      var detail = (event && event.detail) || {};
      var promo = parsePromo(detail.code);
      if (promo) applyPromo(promo);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}());
</script>
<!-- GJ-PROMO-END -->`;

/* =====================================================================
   3. АККАУНТ: регистрация, вход, «Использовать Фортуну», форма заявки
   ===================================================================== */

const ACCOUNT_BLOCK = `<!-- GJ-ACCOUNT-START -->
<div id="gj-account-modal" class="gj-acc" hidden>
  <div class="gj-acc__overlay" data-gj-acc-close></div>
  <div class="gj-acc__dialog" role="dialog" aria-modal="true" aria-labelledby="gj-acc-title">
    <button type="button" class="gj-acc__close" data-gj-acc-close aria-label="Закрыть">&times;</button>
    <div class="gj-acc__head">
      <div class="gj-acc__eyebrow">Gist Jewellery</div>
      <h2 class="gj-acc__title" id="gj-acc-title">Аккаунт</h2>
      <p class="gj-acc__lead" data-gj-acc-lead>Войдите или зарегистрируйтесь — после регистрации вы получите Фортуну.</p>
    </div>

    <div data-gj-acc-guest>
      <div class="gj-acc__tabs" role="tablist">
        <button type="button" class="gj-acc__tab is-active" data-gj-acc-tab="login">Войти</button>
        <button type="button" class="gj-acc__tab" data-gj-acc-tab="register">Зарегистрироваться</button>
      </div>

      <form class="gj-acc__form" data-gj-acc-form="login" novalidate>
        <label class="gj-acc__field"><span>Имя или почта</span>
          <input type="text" name="login" autocomplete="username">
        </label>
        <label class="gj-acc__field"><span>Пароль</span>
          <input type="password" name="password" autocomplete="current-password">
        </label>
        <div class="gj-acc__error" data-gj-acc-error="login" hidden></div>
        <button type="submit" class="gj-acc__submit">Войти</button>
        <button type="button" class="gj-acc__link" data-gj-acc-tab="register">Ещё нет аккаунта? Зарегистрироваться и получить Фортуну</button>
      </form>

      <form class="gj-acc__form" data-gj-acc-form="register" hidden novalidate>
        <label class="gj-acc__field"><span>Имя</span>
          <input type="text" name="name" autocomplete="name" placeholder="Мария">
        </label>
        <label class="gj-acc__field"><span>Никнейм в Telegram</span>
          <input type="text" name="telegram" autocomplete="off" placeholder="@good_day">
        </label>
        <label class="gj-acc__field"><span>Почта</span>
          <input type="email" name="email" autocomplete="email" placeholder="GoodDay@mail.ru">
        </label>
        <label class="gj-acc__field"><span>Пароль</span>
          <input type="password" name="password" autocomplete="new-password">
        </label>
        <div class="gj-acc__error" data-gj-acc-error="register" hidden></div>
        <button type="submit" class="gj-acc__submit">Зарегистрироваться</button>
        <button type="button" class="gj-acc__link" data-gj-acc-tab="login">Уже есть аккаунт? Войти</button>
      </form>
    </div>

    <div data-gj-acc-member hidden>
      <div class="gj-acc__profile">
        <div class="gj-acc__profile-row"><span>Имя</span><b data-gj-acc-name></b></div>
        <div class="gj-acc__profile-row"><span>Telegram</span><b data-gj-acc-telegram></b></div>
        <div class="gj-acc__profile-row"><span>Почта</span><b data-gj-acc-email></b></div>
      </div>

      <div class="gj-acc__fortune">
        <button type="button" class="gj-acc__fortune-btn" data-gj-acc-fortune>Использовать Фортуну</button>
        <p class="gj-acc__fortune-note" data-gj-acc-fortune-note>Нажмите — и колесо Фортуны откроется.</p>
        <div class="gj-acc__fortune-result" data-gj-acc-fortune-result hidden>
          <div class="gj-acc__fortune-prize" data-gj-acc-fortune-prize></div>
          <div class="gj-acc__fortune-code" data-gj-acc-fortune-code></div>
          <button type="button" class="gj-acc__apply-promo" data-gj-acc-apply>Применить промокод</button>
        </div>
      </div>

      <form class="gj-acc__form gj-acc__editform" data-gj-acc-editform hidden novalidate>
        <label class="gj-acc__field"><span>Имя</span><input type="text" name="name"></label>
        <label class="gj-acc__field"><span>Никнейм в Telegram</span><input type="text" name="telegram"></label>
        <label class="gj-acc__field"><span>Почта</span><input type="email" name="email"></label>
        <div class="gj-acc__error" data-gj-acc-error="edit" hidden></div>
        <button type="submit" class="gj-acc__submit">Сохранить данные</button>
      </form>

      <div class="gj-acc__actions">
        <button type="button" class="gj-acc__secondary" data-gj-acc-edit>Изменить данные</button>
        <button type="button" class="gj-acc__secondary gj-acc__logout" data-gj-acc-logout>Выйти</button>
      </div>
    </div>
  </div>
</div>
<style>
  .gj-acc[hidden] { display: none !important; }
  .gj-acc { position: fixed; inset: 0; z-index: 1000000; display: grid; place-items: center; padding: 16px; font-family: 'Montserrat', Arial, sans-serif; color: #2b1c12; }
  .gj-acc * { box-sizing: border-box; }
  .gj-acc__overlay { position: absolute; inset: 0; background: rgba(20, 12, 8, 0.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  .gj-acc__dialog { position: relative; width: min(440px, 100%); max-height: calc(100vh - 32px); overflow-y: auto; background: #fbf7ef; border: 1px solid #dcc69c; border-radius: 18px; padding: 30px 28px 26px; box-shadow: 0 30px 80px rgba(0, 0, 0, 0.4); }
  .gj-acc__close { position: absolute; top: 14px; right: 14px; width: 36px; height: 36px; border: 1px solid #d8c8ab; border-radius: 50%; background: #fff; color: #5a3d22; font-size: 22px; line-height: 1; cursor: pointer; }
  .gj-acc__head { margin-bottom: 16px; }
  .gj-acc__eyebrow { font-size: 9px; font-weight: 600; letter-spacing: 0.18em; text-transform: uppercase; color: #A37551; margin-bottom: 6px; }
  .gj-acc__title { margin: 0 0 6px; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 34px; font-weight: 600; line-height: 1; }
  .gj-acc__lead { margin: 0; font-size: 12px; line-height: 1.55; color: #7b6a5b; }
  .gj-acc__tabs { display: flex; gap: 4px; border-bottom: 1px solid #e3d7c2; margin: 0 0 16px; }
  .gj-acc__tab { border: 0; background: transparent; padding: 9px 12px; color: #8b7a68; font: 600 11px/1 'Montserrat', Arial, sans-serif; letter-spacing: 0.08em; text-transform: uppercase; cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; }
  .gj-acc__tab.is-active { color: #2b1c12; border-bottom-color: #A37551; }
  .gj-acc__form { display: block; }
  .gj-acc__field { display: block; margin: 0 0 12px; }
  .gj-acc__field span { display: block; margin: 0 0 5px; font-size: 10px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: #8b7a68; }
  .gj-acc__field input { width: 100%; height: 42px; padding: 0 12px; border: 1px solid #cdbb9b; border-radius: 8px; background: #fff; color: #2b1c12; font: 500 13px/1.2 'Montserrat', Arial, sans-serif; outline: none; }
  .gj-acc__field input:focus { border-color: #A37551; box-shadow: 0 0 0 3px rgba(199, 166, 106, 0.22); }
  .gj-acc__submit { width: 100%; height: 44px; margin-top: 6px; border: 1px solid #d9bd86; border-radius: 22px; background: linear-gradient(115deg, #d7b77f, #f0ddb5 48%, #c7a66a); color: #2b1c12; font: 700 11px/1 'Montserrat', Arial, sans-serif; letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer; }
  .gj-acc__submit:hover { filter: brightness(1.05); }
  .gj-acc__link { display: block; width: 100%; margin: 10px 0 0; border: 0; background: transparent; color: #8a6a45; font: 500 11px/1.4 'Montserrat', Arial, sans-serif; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .gj-acc__error { margin: 0 0 10px; padding: 8px 10px; border-radius: 6px; background: #fbe9e4; color: #8a2f1f; font-size: 11px; line-height: 1.4; }
  .gj-acc__profile { margin: 0 0 16px; padding: 12px 14px; border: 1px solid #e3d7c2; border-radius: 10px; background: #fff; }
  .gj-acc__profile-row { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; font-size: 12px; }
  .gj-acc__profile-row span { color: #8b7a68; }
  .gj-acc__profile-row b { font-weight: 600; text-align: right; overflow-wrap: anywhere; }
  .gj-acc__fortune { margin: 0 0 14px; }
  .gj-acc__fortune-btn { width: 100%; height: 48px; border: 0; border-radius: 24px; background: linear-gradient(115deg, #9c743f, #e2c58e 48%, #b78b4d); color: #21140b; font: 700 11px/1 'Montserrat', Arial, sans-serif; letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer; }
  .gj-acc__fortune-note { margin: 8px 0 0; font-size: 11px; color: #8b7a68; text-align: center; line-height: 1.4; }
  .gj-acc__fortune-result { padding: 12px; border: 1px solid #e3d7c2; border-radius: 10px; background: #fff; text-align: center; }
  .gj-acc__fortune-prize { font-size: 13px; font-weight: 700; }
  .gj-acc__fortune-code { margin: 6px 0 10px; font-size: 15px; font-weight: 700; letter-spacing: 0.06em; color: #8a5a2d; }
  .gj-acc__apply-promo { padding: 9px 18px; border: 1px solid #d9bd86; border-radius: 20px; background: #fff; color: #5a3d22; font: 600 10px/1 'Montserrat', Arial, sans-serif; letter-spacing: 0.08em; text-transform: uppercase; cursor: pointer; }
  .gj-acc__actions { display: flex; gap: 8px; justify-content: space-between; }
  .gj-acc__secondary { border: 0; background: transparent; color: #8a6a45; font: 500 11px/1.4 'Montserrat', Arial, sans-serif; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .gj-acc__logout { color: #a0603f; }
  .gj-acc__editform { margin: 0 0 12px; padding: 12px; border: 1px solid #e3d7c2; border-radius: 10px; background: #fff; }
  @media (max-width: 480px) {
    .gj-acc__dialog { padding: 24px 18px 20px; }
  }
</style>
<script>
(function () {
  "use strict";
  var ACC_KEY = "gist-account";
  var WHEEL_KEY = "gist-fortune-wheel-v3";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return "h" + (h >>> 0).toString(36);
  }
  function norm(v) { return String(v || "").trim(); }
  function normTg(v) { v = norm(v); if (v && v.charAt(0) !== "@") v = "@" + v; return v; }
  function isEmail(v) { return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v); }

  function loadAccount() {
    try { return JSON.parse(localStorage.getItem(ACC_KEY) || "null"); } catch (e) { return null; }
  }
  function saveAccount(acc) {
    try { if (acc) localStorage.setItem(ACC_KEY, JSON.stringify(acc)); else localStorage.removeItem(ACC_KEY); } catch (e) {}
  }
  function loggedIn() {
    var a = loadAccount();
    return !!(a && a.loggedIn);
  }

  function wheelState() {
    try { return JSON.parse(localStorage.getItem(WHEEL_KEY) || "{}"); } catch (e) { return {}; }
  }

  function prizeTitleFor(code) {
    code = String(code || "").toUpperCase();
    if (code.indexOf("GJ30") === 0) return "Скидка 30%";
    if (code.indexOf("GJ10") === 0) return "Скидка 10%";
    if (code.indexOf("GJSHIP") === 0) return "Доставка бесплатно";
    if (code.indexOf("GJPACK") === 0) return "Упаковка в подарок";
    if (code.indexOf("GJGIFT") === 0) return "Сюрприз к заказу";
    if (code.indexOf("GJSECRET") === 0) return "Секретный промокод";
    return "Подарок";
  }

  /* ---------- модальное окно аккаунта ---------- */

  var modal = null;

  function setTab(name) {
    if (!modal) return;
    $$("[data-gj-acc-tab]", modal).forEach(function (b) {
      if (b.classList.contains("gj-acc__tab")) b.classList.toggle("is-active", b.getAttribute("data-gj-acc-tab") === name);
    });
    $$("[data-gj-acc-form]", modal).forEach(function (f) {
      if (f.getAttribute("data-gj-acc-form") === "login" || f.getAttribute("data-gj-acc-form") === "register") {
        f.hidden = f.getAttribute("data-gj-acc-form") !== name;
      }
    });
    $$(".gj-acc__error", modal).forEach(function (e) { if (e.getAttribute("data-gj-acc-error") === "login" || e.getAttribute("data-gj-acc-error") === "register") e.hidden = true; });
    var lead = $("[data-gj-acc-lead]", modal);
    if (lead) lead.hidden = false;
  }

  function showError(kind, text) {
    if (!modal) return;
    var err = $('[data-gj-acc-error="' + kind + '"]', modal);
    if (!err) return;
    err.textContent = text || "";
    err.hidden = !text;
  }

  function renderFortune() {
    if (!modal) return;
    var st = wheelState();
    var played = !!(st.played && st.promoCode);
    var btn = $("[data-gj-acc-fortune]", modal);
    var note = $("[data-gj-acc-fortune-note]", modal);
    var res = $("[data-gj-acc-fortune-result]", modal);
    if (played) {
      btn.hidden = true;
      note.hidden = true;
      res.hidden = false;
      $("[data-gj-acc-fortune-prize]", modal).textContent = "Ваш приз: " + prizeTitleFor(st.promoCode);
      $("[data-gj-acc-fortune-code]", modal).textContent = st.promoCode;
    } else {
      btn.hidden = false;
      note.hidden = false;
      res.hidden = true;
    }
  }

  function refreshAccountUI() {
    if (!modal) return;
    var acc = loadAccount();
    var is = !!(acc && acc.loggedIn);
    $("[data-gj-acc-guest]", modal).hidden = is;
    $("[data-gj-acc-member]", modal).hidden = !is;
    if (is) {
      $("[data-gj-acc-name]", modal).textContent = acc.name || "—";
      $("[data-gj-acc-telegram]", modal).textContent = acc.telegram || "—";
      $("[data-gj-acc-email]", modal).textContent = acc.email || "—";
      var editForm = $("[data-gj-acc-editform]", modal);
      if (editForm && !editForm.hidden) {
        editForm.elements.name.value = acc.name || "";
        editForm.elements.telegram.value = acc.telegram || "";
        editForm.elements.email.value = acc.email || "";
      }
      renderFortune();
      var lead = $("[data-gj-acc-lead]", modal);
      if (lead) lead.hidden = true;
    } else {
      var leadGuest = $("[data-gj-acc-lead]", modal);
      if (leadGuest) leadGuest.hidden = false;
      var ef = $("[data-gj-acc-editform]", modal);
      if (ef) ef.hidden = true;
    }
    refreshOrderForm();
  }

  function openModal(tab) {
    if (!modal) return;
    modal.hidden = false;
    document.documentElement.style.overflow = "hidden";
    setTab(tab || "login");
    refreshAccountUI();
    var first = modal.querySelector(isLoggedInSafe() ? "[data-gj-acc-fortune]" : "[data-gj-acc-form]:not([hidden]) input");
    if (first) try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); }
  }

  function isLoggedInSafe() { return loggedIn(); }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.documentElement.style.overflow = "";
  }

  /* ---------- форма заявки (корзина Тильды) ---------- */

  var ORDER_FORM_ID = "form2184774311";
  var FIELD_IDS = {
    name: "input_8211158466360",
    telegram: "input_8211158466361",
    email: "input_8211158466362",
    phone: "input_1776774994459",
    comment: "input_1776779471515"
  };
  var orderEditMode = false;

  function orderField(key) {
    var form = document.getElementById(ORDER_FORM_ID);
    return form ? form.querySelector("#" + FIELD_IDS[key]) : null;
  }

  function setOrderField(key, value) {
    var el = orderField(key);
    if (el) el.value = value || "";
  }

  function lockOrderField(key, locked) {
    var el = orderField(key);
    if (!el) return;
    el.readOnly = !!locked;
    if (locked) el.classList.add("gj-field-locked"); else el.classList.remove("gj-field-locked");
  }

  function ensureOrderAccountBox(form) {
    var box = form.querySelector("#gj-order-account");
    if (box) return box;
    box = document.createElement("div");
    box.id = "gj-order-account";
    box.className = "gj-order-account";
    box.innerHTML = '<div class="gj-order-account__text">Данные из аккаунта — имя, Telegram и почта подставлены автоматически. Осталось указать телефон.</div><button type="button" class="gj-order-account__edit" data-gj-order-edit>Изменить данные</button>';
    var anchor = form.querySelector(".t-form__inputsbox");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
    else form.insertBefore(box, form.firstChild);
    var btn = box.querySelector("[data-gj-order-edit]");
    if (btn) btn.addEventListener("click", toggleOrderEdit);
    return box;
  }

  function toggleOrderEdit() {
    if (!loggedIn()) return;
    var acc = loadAccount();
    if (!orderEditMode) {
      orderEditMode = true;
      ["name", "telegram", "email"].forEach(function (k) { lockOrderField(k, false); });
      refreshOrderForm();
    } else {
      var name = norm(orderField("name") ? orderField("name").value : "");
      var tg = normTg(orderField("telegram") ? orderField("telegram").value : "");
      var email = norm(orderField("email") ? orderField("email").value : "");
      if (!name) { alert("Укажите имя"); return; }
      if (!tg) { alert("Укажите никнейм в Telegram"); return; }
      if (!isEmail(email)) { alert("Укажите корректную почту"); return; }
      acc.name = name;
      acc.telegram = tg;
      acc.email = email;
      saveAccount(acc);
      orderEditMode = false;
      ["name", "telegram", "email"].forEach(function (k) { lockOrderField(k, true); });
      setOrderField("telegram", tg);
      refreshAccountUI();
    }
  }

  function refreshOrderForm() {
    var form = document.getElementById(ORDER_FORM_ID);
    if (!form) return;
    var box = ensureOrderAccountBox(form);
    var acc = loadAccount();
    var is = !!(acc && acc.loggedIn);

    if (!is) {
      box.hidden = true;
      orderEditMode = false;
      ["name", "telegram", "email"].forEach(function (k) { lockOrderField(k, false); });
      return;
    }

    box.hidden = false;
    var editBtn = box.querySelector("[data-gj-order-edit]");
    if (editBtn) editBtn.textContent = orderEditMode ? "Сохранить данные" : "Изменить данные";
    var text = box.querySelector(".gj-order-account__text");
    if (text) {
      text.textContent = orderEditMode
        ? "Измените имя, Telegram или почту и нажмите «Сохранить данные»."
        : "Данные из аккаунта — имя, Telegram и почта подставлены автоматически. Осталось указать телефон.";
    }

    if (!orderEditMode) {
      setOrderField("name", acc.name);
      setOrderField("telegram", acc.telegram);
      setOrderField("email", acc.email);
      ["name", "telegram", "email"].forEach(function (k) { lockOrderField(k, true); });
    } else {
      ["name", "telegram", "email"].forEach(function (k) { lockOrderField(k, false); });
    }
  }

  function showOrderSuccess(form, message) {
    var success = form.querySelector(".t-form__successbox");
    if (success) {
      success.textContent = message;
      success.style.display = "block";
      success.style.visibility = "visible";
    }
    var inputs = form.querySelector(".t-form__inputsbox");
    if (inputs) inputs.style.display = "none";
    var submit = form.querySelector(".t-form__submit");
    if (submit) submit.style.display = "none";
    var box = form.querySelector("#gj-order-account");
    if (box) box.style.display = "none";
    $$(".t-form__errorbox-wrapper", form).forEach(function (e) { e.style.display = "none"; });
    var errors = $$(".t-input-error", form);
    errors.forEach(function (e) { e.textContent = ""; });
  }

  function handleOrderSubmit(form) {
    // если данные редактируются — сохраняем их в аккаунт перед отправкой
    if (loggedIn() && orderEditMode) {
      toggleOrderEdit();
      if (orderEditMode) return; // ошибка валидации
    }

    var phoneEl = orderField("phone");
    var phone = phoneEl ? norm(phoneEl.value) : "";
    var digits = phone.replace(/[^0-9]/g, "");
    if (digits.length < 10) {
      var err = form.querySelector("#gj-order-error");
      if (!err) {
        err = document.createElement("div");
        err.id = "gj-order-error";
        err.className = "gj-order-error";
        var inputs = form.querySelector(".t-form__inputsbox");
        if (inputs && inputs.parentNode) inputs.parentNode.insertBefore(err, inputs.nextSibling);
      }
      err.textContent = "Укажите номер телефона.";
      err.hidden = false;
      if (phoneEl) phoneEl.focus();
      return;
    }
    var cb = form.querySelector('input[name="Checkbox"]');
    if (cb && !cb.checked) {
      var e2 = form.querySelector("#gj-order-error");
      if (!e2) {
        e2 = document.createElement("div");
        e2.id = "gj-order-error";
        e2.className = "gj-order-error";
        var ib = form.querySelector(".t-form__inputsbox");
        if (ib && ib.parentNode) ib.parentNode.insertBefore(e2, ib.nextSibling);
      }
      e2.textContent = "Отметьте согласие на обработку персональных данных.";
      e2.hidden = false;
      return;
    }
    var old = form.querySelector("#gj-order-error");
    if (old) old.hidden = true;

    try {
      var orders = JSON.parse(localStorage.getItem("gist-demo-orders") || "[]");
      var acc = loadAccount();
      orders.push({
        at: new Date().toISOString(),
        name: orderField("name") ? orderField("name").value : "",
        telegram: orderField("telegram") ? orderField("telegram").value : "",
        email: orderField("email") ? orderField("email").value : "",
        phone: phone,
        comment: orderField("comment") ? orderField("comment").value : "",
        account: acc && acc.loggedIn ? { name: acc.name, telegram: acc.telegram, email: acc.email } : null
      });
      localStorage.setItem("gist-demo-orders", JSON.stringify(orders));
    } catch (e) {}

    showOrderSuccess(form, "Спасибо! Заявка отправлена (демо). Мы свяжемся с вами в Telegram в ближайшее время.");
  }

  /* ---------- инициализация ---------- */

  function init() {
    modal = document.getElementById("gj-account-modal");

    // кнопки «Аккаунт» в шапке
    document.addEventListener("click", function (event) {
      var link = event.target && event.target.closest ? event.target.closest(".gj-account-link") : null;
      if (!link) return;
      event.preventDefault();
      openModal(loggedIn() ? null : "login");
    });

    if (modal) {
      $$("[data-gj-acc-close]", modal).forEach(function (el) {
        el.addEventListener("click", closeModal);
      });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !modal.hidden) closeModal();
      });

      $$("[data-gj-acc-tab]", modal).forEach(function (tab) {
        tab.addEventListener("click", function () { setTab(tab.getAttribute("data-gj-acc-tab")); });
      });

      // вход
      var loginForm = $('[data-gj-acc-form="login"]', modal);
      if (loginForm) loginForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var login = norm(loginForm.elements.login.value);
        var pass = loginForm.elements.password.value;
        var acc = loadAccount();
        if (!acc) { showError("login", "Аккаунт не найден. Зарегистрируйтесь."); return; }
        var okName = login.toLowerCase() === String(acc.name || "").toLowerCase();
        var okMail = login.toLowerCase() === String(acc.email || "").toLowerCase();
        if ((!okName && !okMail) || hash(pass) !== acc.passwordHash) {
          showError("login", "Неверное имя или пароль.");
          return;
        }
        acc.loggedIn = true;
        saveAccount(acc);
        showError("login", "");
        refreshAccountUI();
        loginForm.reset();
      });

      // регистрация
      var regForm = $('[data-gj-acc-form="register"]', modal);
      if (regForm) regForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var name = norm(regForm.elements.name.value);
        var tg = normTg(regForm.elements.telegram.value);
        var email = norm(regForm.elements.email.value);
        var pass = regForm.elements.password.value;
        if (!name) { showError("register", "Укажите имя."); return; }
        if (!tg) { showError("register", "Укажите никнейм в Telegram."); return; }
        if (!isEmail(email)) { showError("register", "Укажите корректную почту."); return; }
        if (pass.length < 4) { showError("register", "Пароль должен быть не короче 4 символов."); return; }
        var existing = loadAccount();
        if (existing && String(existing.email || "").toLowerCase() === email.toLowerCase()) {
          showError("register", "Аккаунт с такой почтой уже есть. Войдите.");
          return;
        }
        saveAccount({ name: name, telegram: tg, email: email, passwordHash: hash(pass), loggedIn: true, createdAt: new Date().toISOString() });
        showError("register", "");
        regForm.reset();
        refreshAccountUI();
      });

      // «Использовать Фортуну»
      var fortuneBtn = $("[data-gj-acc-fortune]", modal);
      if (fortuneBtn) fortuneBtn.addEventListener("click", function () {
        var st = wheelState();
        if (st.played && st.promoCode) { renderFortune(); return; }
        closeModal();
        if (window.GistFortuneWheel && typeof window.GistFortuneWheel.open === "function") {
          window.GistFortuneWheel.open();
        }
      });

      // «Применить промокод»
      var applyBtn = $("[data-gj-acc-apply]", modal);
      if (applyBtn) applyBtn.addEventListener("click", function () {
        var st = wheelState();
        if (!st.promoCode) return;
        var input = document.getElementById("gj-promo-input");
        var form = document.getElementById("gj-promo-form");
        if (input && form) {
          input.value = st.promoCode;
          form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        }
        closeModal();
      });

      // «Изменить данные» в аккаунте
      var editBtn = $("[data-gj-acc-edit]", modal);
      var editForm = $("[data-gj-acc-editform]", modal);
      if (editBtn && editForm) {
        editBtn.addEventListener("click", function () {
          var acc = loadAccount();
          if (!acc) return;
          editForm.hidden = !editForm.hidden;
          if (!editForm.hidden) {
            editForm.elements.name.value = acc.name || "";
            editForm.elements.telegram.value = acc.telegram || "";
            editForm.elements.email.value = acc.email || "";
          }
        });
        editForm.addEventListener("submit", function (event) {
          event.preventDefault();
          var acc = loadAccount();
          if (!acc) return;
          var name = norm(editForm.elements.name.value);
          var tg = normTg(editForm.elements.telegram.value);
          var email = norm(editForm.elements.email.value);
          if (!name || !tg || !isEmail(email)) { showError("edit", "Проверьте имя, Telegram и почту."); return; }
          acc.name = name; acc.telegram = tg; acc.email = email;
          saveAccount(acc);
          showError("edit", "");
          editForm.hidden = true;
          refreshAccountUI();
        });
      }

      // «Выйти»
      var logoutBtn = $("[data-gj-acc-logout]", modal);
      if (logoutBtn) logoutBtn.addEventListener("click", function () {
        var acc = loadAccount();
        if (acc) { acc.loggedIn = false; saveAccount(acc); }
        orderEditMode = false;
        refreshAccountUI();
        setTab("login");
      });
    }

    // форма заявки
    var form = document.getElementById(ORDER_FORM_ID);
    if (form) {
      refreshOrderForm();
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        event.stopImmediatePropagation();
        handleOrderSubmit(form);
      }, true);
    }

    document.addEventListener("gj-fortune-prize", function () {
      refreshAccountUI();
    });
    document.addEventListener("gj-account-change", function () {
      refreshAccountUI();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}());
</script>
<style>
  .gj-order-account { margin: 0 0 18px; padding: 12px 14px; border: 1px solid #e3d7c2; border-radius: 10px; background: #fbf7ef; font-family: 'Montserrat', Arial, sans-serif; color: #5a3d22; }
  .gj-order-account__text { font-size: 12px; line-height: 1.5; margin: 0 0 8px; }
  .gj-order-account__edit { padding: 8px 16px; border: 1px solid #d9bd86; border-radius: 18px; background: #fff; color: #5a3d22; font: 600 10px/1 'Montserrat', Arial, sans-serif; letter-spacing: 0.08em; text-transform: uppercase; cursor: pointer; }
  .gj-field-locked { background: #f2ece0 !important; color: #6b5a49 !important; }
  .gj-order-error { margin: 0 0 12px; padding: 8px 10px; border-radius: 6px; background: #fbe9e4; color: #8a2f1f; font: 500 12px/1.4 'Montserrat', Arial, sans-serif; }
</style>
<!-- GJ-ACCOUNT-END -->`;

/* =====================================================================
   Применение
   ===================================================================== */

const ACCOUNT_ICON = `<li class="t-menuwidgeticons__icon t-menuwidgeticons__icon_sm gj-account-item">
  <a class="t-menuwidgeticons__link gj-account-link" href="#gj-account" role="button" aria-label="Аккаунт">
    <div class="t-menuwidgeticons__img gj-account-icon">
      <svg viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" width="22" height="22">
        <circle cx="11" cy="7.6" r="4" stroke="#020001" stroke-width="1.9"/>
        <path d="M3.4 19.2c1.3-3.4 4.2-5.4 7.6-5.4s6.3 2 7.6 5.4" stroke="#020001" stroke-width="1.9" stroke-linecap="round"/>
      </svg>
    </div>
  </a>
</li>`;

function insertAccountIcons(html) {
  // убрать старые вставки, если скрипт запускали повторно
  html = html.replace(/<li class="t-menuwidgeticons__icon[^"]*gj-account-item[\s\S]*?<\/li>\s*/g, "");

  const marker = '<ul class="t-menuwidgeticons__wrapper">';
  let from = 0;
  let out = "";
  for (;;) {
    const idx = html.indexOf(marker, from);
    if (idx === -1) break;
    const end = html.indexOf("</ul>", idx);
    if (end === -1) break;
    out += html.slice(from, end) + ACCOUNT_ICON + html.slice(end, end + 5);
    from = end + 5;
  }
  if (out) {
    out += html.slice(from);
    html = out;
  }
  return html;
}

async function main() {
  const indexPath = path.join(ROOT, "index.html");
  let html = await fs.readFile(indexPath, "utf8");

  /* --- колесо --- */
  html = patchWheelLabels(html);

  /* --- промо-блок: убрать старый и вставить в герой --- */
  html = html.replace(/<!-- GJ-PROMO-START -->[\s\S]*?<!-- GJ-PROMO-END -->\n?/g, "");

  const heroIdx = html.indexOf('<section id="gist-hero-sec"');
  if (heroIdx === -1) throw new Error("hero section not found");
  const containerIdx = html.indexOf('<div class="gist-hero-container">', heroIdx);
  if (containerIdx === -1) throw new Error("hero container not found");
  const insertAt = html.indexOf(">", containerIdx) + 1;
  html = html.slice(0, insertAt) + "\n" + PROMO_BLOCK + "\n" + html.slice(insertAt);

  /* --- иконка аккаунта в оба меню шапки --- */
  html = insertAccountIcons(html);

  /* --- блок аккаунта --- */
  html = html.replace(/<!-- GJ-ACCOUNT-START -->[\s\S]*?<!-- GJ-ACCOUNT-END -->\n?/g, "");
  const bodyClose = html.lastIndexOf("</body>");
  if (bodyClose === -1) throw new Error("</body> not found");
  html = html.slice(0, bodyClose) + "\n" + ACCOUNT_BLOCK + "\n" + html.slice(bodyClose);

  await fs.writeFile(indexPath, html, "utf8");
  console.log("index.html updated");

  /* --- исходник колеса для Тильды --- */
  const wheelPath = path.join(ROOT, "fortune-wheel", "gist-fortune-wheel-tilda.html");
  let wheel = await fs.readFile(wheelPath, "utf8");
  wheel = patchWheelLabels(wheel);
  await fs.writeFile(wheelPath, wheel, "utf8");
  console.log("fortune-wheel source updated");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
