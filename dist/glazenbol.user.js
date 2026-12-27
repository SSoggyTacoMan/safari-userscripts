// ==UserScript==
// @name         GlazenBol
// @namespace    local.maaren.userscripts
// @version      0.1.0
// @description  Filter junk and dropshipper listings on bol.com (port of GlazenBol 0.1.4)
// @match        *://www.bol.com/*
// @run-at       document-start
// @inject-into  auto
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.deleteValue
// @grant        GM.listValues
// @noframes
// ==/UserScript==

// Port of the Firefox extension GlazenBol 0.1.4 by Aron220 (https://github.com/Aron220/GlazenBol).
// No open-source licence: published with the author's permission. Differences are listed in src/glazenbol/NOTES.md.

(() => {
  // shared/dom.js
  function onVisible(callback) {
    const onVisibility = () => {
      if (!document.hidden) callback();
    };
    const onPageShow = (event) => {
      if (event.persisted) callback();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
    };
  }
  function observe(root, callback, options = { childList: true, subtree: true }) {
    const observer = new MutationObserver(callback);
    const onVisibility = () => {
      observer.disconnect();
      if (document.hidden) return;
      observer.observe(root, options);
      callback([], observer);
    };
    observer.observe(root, options);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }

  // shared/styles.js
  var canAdopt = () => typeof CSSStyleSheet === "function" && "replaceSync" in CSSStyleSheet.prototype && "adoptedStyleSheets" in Document.prototype;
  function addStyle(css, root = document) {
    if (canAdopt()) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      const attach2 = () => {
        if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      };
      attach2();
      return {
        attach: attach2,
        remove: () => {
          root.adoptedStyleSheets = root.adoptedStyleSheets.filter((other) => other !== sheet);
        }
      };
    }
    const style2 = document.createElement("style");
    style2.textContent = css;
    const attach = () => {
      if (!style2.isConnected) (root === document ? document.head || document.documentElement : root).append(style2);
    };
    attach();
    return { attach, remove: () => style2.remove() };
  }

  // src/glazenbol/src/content/styles/panel.css
  var panel_default = `/* GlazenBol panel: "Marktbord".
   White board, hairline rules, one market green reserved for what GlazenBol
   is doing (switch on, counts, total). Theme lives on the shadow host. */

:host {
  all: initial;
  --bf-ground: #ffffff;
  --bf-ink: #1d2420;
  --bf-ink-2: #4a5550;
  --bf-ink-3: #6b746f;
  --bf-rule: #e6ebe8;
  --bf-hover: #f4f7f5;
  --bf-green: #1f6b47;
  --bf-green-ink: #17583a;
  --bf-green-field: #e8efe9;
  --bf-switch-off: #c9d0cc;
  --bf-focus: #2f8a5f;
  --bf-shadow: 0 10px 30px rgba(20, 34, 27, 0.16), 0 1px 3px rgba(20, 34, 27, 0.08);
  --bf-scrim: rgba(18, 26, 22, 0.5);
  --bf-ease: cubic-bezier(0.16, 1, 0.3, 1);
  font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  color: var(--bf-ink);
  -webkit-font-smoothing: antialiased;
}

:host([data-theme="dark"]) {
  --bf-ground: #151b18;
  --bf-ink: #e7ece9;
  --bf-ink-2: #b9c3be;
  --bf-ink-3: #8e9993;
  --bf-rule: #27302c;
  --bf-hover: #1d2521;
  --bf-green: #5cc08f;
  --bf-green-ink: #7fd3a8;
  --bf-green-field: #1d2b24;
  --bf-switch-off: #3a4540;
  --bf-focus: #7fd3a8;
  --bf-shadow: 0 12px 34px rgba(0, 0, 0, 0.5), 0 1px 3px rgba(0, 0, 0, 0.4);
  --bf-scrim: rgba(0, 0, 0, 0.6);
}

:host([data-bf-ready="false"]) .bf-panel,
:host([data-bf-ready="false"]) .bf-bubble {
  visibility: hidden;
  transition: none;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

h2,
h3,
p,
ul {
  margin: 0;
  padding: 0;
}

::selection {
  background: var(--bf-green-field);
  color: var(--bf-ink);
}

:focus-visible {
  outline: 2px solid var(--bf-focus);
  outline-offset: 2px;
}

[hidden] {
  display: none !important;
}

.bf-icon {
  display: inline-flex;
  width: 18px;
  height: 18px;
  flex: none;
}

.bf-icon svg {
  width: 100%;
  height: 100%;
}

/* ---------- Panel and its unfold ----------
   Panel and bubble are one shape: collapsed, the panel is clipped to a 48px
   circle exactly where the bubble sits, and opening grows the circle. */

.bf-panel {
  --bf-corner: calc(100% - 24px) calc(100% - 24px);
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483646;
  width: 300px;
  max-width: calc(100vw - 24px);
  max-height: min(640px, calc(100vh - 40px));
  display: flex;
  flex-direction: column;
  background: var(--bf-ground);
  color: var(--bf-ink);
  border-radius: 14px;
  box-shadow: var(--bf-shadow);
  overflow: hidden;
  clip-path: circle(150% at var(--bf-corner));
  transition: clip-path 0.42s var(--bf-ease), opacity 0.2s ease, visibility 0s 0s;
}

.bf-panel--collapsed {
  clip-path: circle(24px at var(--bf-corner));
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: clip-path 0.32s cubic-bezier(0.5, 0, 0.75, 0), opacity 0.16s ease 0.16s, visibility 0s 0.32s;
}

/* ---------- Header ---------- */

.bf-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 10px 10px 14px;
  flex: none;
}

.bf-head__logo {
  width: 26px;
  height: 26px;
  flex: none;
}

.bf-head__title {
  flex: 1;
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.005em;
}

.bf-icon-btn {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--bf-ink-2);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.bf-icon-btn:hover {
  background: var(--bf-hover);
  color: var(--bf-ink);
}

.bf-icon-btn[aria-pressed="true"] {
  background: var(--bf-green-field);
  color: var(--bf-green-ink);
}

/* ---------- Views ---------- */

.bf-views {
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--bf-rule) transparent;
}

.bf-view {
  padding-bottom: 4px;
}

/* ---------- Total: the board's headline ---------- */

.bf-total {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 0 12px 6px;
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--bf-green-field);
  color: var(--bf-ink-2);
}

.bf-total__text {
  text-wrap: balance;
}

.bf-total__n {
  min-width: 2ch;
  font-size: 22px;
  font-weight: 700;
  line-height: 1;
  color: var(--bf-green);
  font-variant-numeric: tabular-nums;
}

.bf-total--zero {
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--bf-rule);
}

.bf-total--zero .bf-total__n {
  display: none;
}

/* ---------- Rows ---------- */

.bf-rows,
.bf-group {
  display: flex;
  flex-direction: column;
}

.bf-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 40px;
  padding: 8px 14px;
  border: 0;
  border-top: 1px solid var(--bf-rule);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.bf-row:hover {
  background: var(--bf-hover);
}

.bf-row__label {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.bf-row__badge {
  display: inline-flex;
  width: 15px;
  height: 15px;
}

.bf-row__badge svg {
  width: 100%;
  height: 100%;
}

.bf-row__meta {
  color: var(--bf-ink-3);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 140px;
}

.bf-row__icon {
  color: var(--bf-ink-3);
}

.bf-row__chevron {
  width: 16px;
  height: 16px;
  color: var(--bf-ink-3);
}

/* The price column: a fixed cell, so a changing count never moves the row. */
.bf-count {
  flex: none;
  width: 3ch;
  text-align: right;
  font-weight: 650;
  color: var(--bf-green);
  font-variant-numeric: tabular-nums;
}

.bf-count--empty {
  color: var(--bf-ink-3);
  font-weight: 400;
}

.bf-count--tick {
  animation: bf-tick 0.5s var(--bf-ease);
}

@keyframes bf-tick {
  from {
    opacity: 0.2;
    transform: translateY(-3px);
  }
}

/* Every row ends in the same 30px slot (switch or chevron), so the counts
   before it line up in one column. */
.bf-trail {
  flex: none;
  width: 30px;
  display: flex;
  justify-content: flex-end;
}

/* ---------- Switch ---------- */

.bf-switch__input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  pointer-events: none;
}

.bf-switch {
  position: relative;
  flex: none;
  width: 30px;
  height: 18px;
  border-radius: 9px;
  background: var(--bf-switch-off);
  transition: background-color 0.18s ease;
}

.bf-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s var(--bf-ease);
}

.bf-switch__input:checked + .bf-trail .bf-switch {
  background: var(--bf-green);
}

.bf-switch__input:checked + .bf-trail .bf-switch::after {
  transform: translateX(12px);
}

.bf-switch__input:focus-visible + .bf-trail .bf-switch {
  outline: 2px solid var(--bf-focus);
  outline-offset: 2px;
}

/* ---------- Groups ---------- */

.bf-group {
  margin-top: 6px;
}

.bf-group__title {
  padding: 12px 14px 6px;
  font-size: 12px;
  font-weight: 650;
  color: var(--bf-ink-2);
}

.bf-row--sort .bf-row__label {
  white-space: nowrap;
}

.bf-row--sort {
  cursor: default;
  margin-top: 6px;
}

.bf-row--sort:hover {
  background: transparent;
}

.bf-select {
  min-width: 0;
  max-width: 138px;
  padding: 5px 24px 5px 9px;
  border: 1px solid var(--bf-rule);
  border-radius: 7px;
  background: var(--bf-ground) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b746f' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 7px center / 14px;
  color: var(--bf-ink);
  font: inherit;
  appearance: none;
  cursor: pointer;
}

.bf-select:hover {
  border-color: var(--bf-switch-off);
}

.bf-foot {
  padding: 10px 14px 10px;
  border-top: 1px solid var(--bf-rule);
  color: var(--bf-ink-3);
  font-size: 11.5px;
}

.bf-note {
  padding: 0 14px 8px;
  color: var(--bf-ink-2);
  font-size: 12px;
  line-height: 1.45;
}

/* ---------- Sub views ---------- */

.bf-subhead {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 14px 8px 8px;
}

.bf-subhead__title {
  font-size: 13px;
  font-weight: 650;
}

.bf-list {
  list-style: none;
}

.bf-list__item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 38px;
  padding: 6px 14px;
  border-top: 1px solid var(--bf-rule);
}

.bf-list__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bf-text-btn {
  border: 0;
  padding: 4px 6px;
  border-radius: 6px;
  background: transparent;
  color: var(--bf-green-ink);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.bf-text-btn:hover {
  background: var(--bf-green-field);
}

.bf-empty {
  padding: 12px 14px 14px;
  border-top: 1px solid var(--bf-rule);
  color: var(--bf-ink-2);
  font-size: 12px;
  line-height: 1.5;
}

/* ---------- Tooltip ---------- */

.bf-tooltip {
  position: fixed;
  z-index: 2147483647;
  max-width: 240px;
  padding: 7px 10px;
  border-radius: 7px;
  background: var(--bf-ink);
  color: var(--bf-ground);
  font-size: 12px;
  line-height: 1.4;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.bf-tooltip--visible {
  opacity: 1;
  visibility: visible;
}

/* ---------- Bubble (collapsed) ---------- */

.bf-bubble {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483646;
  width: 48px;
  height: 48px;
  padding: 0;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: var(--bf-ground);
  box-shadow: 0 4px 14px rgba(20, 34, 27, 0.22), 0 1px 3px rgba(20, 34, 27, 0.12);
  cursor: pointer;
  opacity: 0;
  visibility: hidden;
  transform: scale(0.6);
  transition: opacity 0.16s ease, transform 0.3s var(--bf-ease), box-shadow 0.2s ease, visibility 0s 0.3s;
}

.bf-bubble--visible {
  opacity: 1;
  visibility: visible;
  transform: scale(1);
  transition: opacity 0.2s ease 0.18s, transform 0.36s var(--bf-ease) 0.14s, box-shadow 0.2s ease, visibility 0s 0s;
}

.bf-bubble--visible:hover {
  transform: scale(1.1);
  box-shadow: 0 8px 22px rgba(20, 34, 27, 0.26), 0 2px 4px rgba(20, 34, 27, 0.12);
  transition-delay: 0s;
}

:host([data-theme="dark"]) .bf-bubble {
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5), 0 0 0 1px var(--bf-rule);
}

/* icon-96.png carries wide transparent padding: scale past it so the ball
   fills about 80% of the disc, clipped to the disc's circle. */
.bf-bubble__logo {
  grid-area: 1 / 1;
  width: 58px;
  height: 58px;
  max-width: none;
  display: block;
  clip-path: circle(24px at 50% 50%);
}

.bf-bubble__chip {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--bf-green);
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 0 0 2px var(--bf-ground);
}

:host([data-theme="dark"]) .bf-bubble__chip {
  color: #0f1713;
}

/* ---------- Toast ---------- */

.bf-empty-toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 2147483647;
  max-width: min(90vw, 440px);
  padding: 11px 16px;
  border-radius: 10px;
  background: var(--bf-ground);
  color: var(--bf-ink);
  box-shadow: var(--bf-shadow);
  text-align: center;
  pointer-events: none;
  opacity: 0;
  transform: translate(-50%, 16px);
  transition: transform 0.3s var(--bf-ease), opacity 0.2s ease;
}

.bf-empty-toast.visible {
  opacity: 1;
  transform: translate(-50%, 0);
}

/* ---------- Welcome / update overlay ---------- */

.bf-welcome {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: var(--bf-scrim);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.bf-welcome--visible {
  opacity: 1;
  pointer-events: auto;
}

.bf-welcome__card {
  width: min(100%, 420px);
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 22px 22px 18px;
  border-radius: 14px;
  background: var(--bf-ground);
  color: var(--bf-ink);
  box-shadow: var(--bf-shadow);
  transform: translateY(8px);
  transition: transform 0.36s var(--bf-ease);
}

.bf-welcome--visible .bf-welcome__card {
  transform: none;
}

.bf-welcome__header {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 16px;
}

.bf-welcome__logo {
  grid-column: 2;
  grid-row: 1 / span 2;
  width: 56px;
  height: 56px;
}

.bf-welcome__title {
  grid-column: 1;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.01em;
  text-wrap: balance;
}

.bf-welcome__intro {
  grid-column: 1;
  color: var(--bf-ink-2);
  line-height: 1.45;
}

.bf-welcome__steps {
  display: grid;
  gap: 8px;
  padding-left: 20px;
  line-height: 1.45;
}

.bf-welcome__steps li::marker {
  color: var(--bf-green);
  font-weight: 700;
}

.bf-welcome__hint {
  color: var(--bf-ink-2);
  font-size: 12px;
  line-height: 1.45;
}

.bf-welcome__footer {
  display: flex;
  justify-content: flex-end;
}

.bf-button--primary {
  padding: 8px 16px;
  border: 0;
  border-radius: 8px;
  background: var(--bf-green);
  color: #ffffff;
  font: inherit;
  font-weight: 650;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

:host([data-theme="dark"]) .bf-button--primary {
  color: #0f1713;
}

.bf-button--primary:hover {
  background: var(--bf-green-ink);
}

@media (prefers-reduced-motion: reduce) {
  .bf-panel,
  .bf-panel--collapsed,
  .bf-bubble,
  .bf-bubble--visible,
  .bf-empty-toast,
  .bf-welcome,
  .bf-welcome__card,
  .bf-switch,
  .bf-switch::after {
    transition: none;
  }

  .bf-count--tick {
    animation: none;
  }
}
`;

  // src/glazenbol/src/content/utils/dom.js
  function createElement(tag, options = {}) {
    const el = document.createElement(tag);
    const { className, text, attrs } = options;
    if (className) el.className = className;
    if (text) el.textContent = text;
    if (attrs) {
      Object.entries(attrs).forEach(([key, value]) => {
        el.setAttribute(key, value);
      });
    }
    return el;
  }

  // src/glazenbol/src/shared/constants.js
  var EXTENSION_NAME = "GlazenBol";
  var EXTENSION_VERSION = "0.1.4";
  var TOGGLE_STATE_KEY = "glazenBolToggleState";
  var SORT_PREFERENCE_KEY = "glazenBolSortPreference";
  var WELCOME_SEEN_KEY = "glazenBolWelcomeSeen";
  var UPDATE_SEEN_VERSION_KEY = "glazenBolUpdateSeenVersion";
  var PANEL_COLLAPSED_KEY = "glazenBolPanelCollapsed";
  var PANEL_VIEW_KEY = "glazenBolPanelView";
  var BLOCKED_SELLERS_KEY = "glazenBolBlockedSellers";
  var BLOCKED_BRANDS_KEY = "glazenBolBlockedBrands";
  var DARK_MODE_KEY = "glazenBolDarkMode";
  var SORT_OPTIONS = [
    { value: "", label: "Geen voorkeur" },
    { value: "RELEVANCE", label: "Relevantie" },
    { value: "POPULARITY", label: "Populariteit" },
    { value: "PRICE_ASC", label: "Prijs laag - hoog" },
    { value: "PRICE_DESC", label: "Prijs hoog - laag" },
    { value: "RELEASE_DATE", label: "Verschijningsdatum" },
    { value: "RATING", label: "Beoordeling" },
    { value: "WISHLIST", label: "Meest gewild" }
  ];
  var DEFAULT_TOGGLES = [
    {
      id: "filter-merkloos",
      label: "Merkloos",
      tooltip: "Verbergt producten waarvan het merk als 'Merkloos' of 'Sans Marque' staat vermeld.",
      enabled: true
    },
    {
      id: "filter-gesponsord",
      label: "Gesponsorde producten",
      tooltip: "Verbergt gesponsorde producten in de lijst.",
      enabled: true
    },
    {
      id: "filter-general-ads",
      label: "Advertentieblokken",
      tooltip: "Verbergt gesponsorde advertentieblokken tussen de productresultaten.",
      enabled: true
    },
    {
      id: "filter-goede-keuze",
      label: "Alleen Goede Keuze",
      badgeSvg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" focusable="false" aria-hidden="true"><g clip-path="url(#clip0_289_726)"><mask id="mask0_289_726" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20"><path d="M20 10C20 15.5228 15.5228 20 10 20C4.47715 20 0 15.5228 0 10C0 4.47715 4.47715 0 10 0C15.5228 0 20 4.47715 20 10Z" fill="white"></path></mask><g mask="url(#mask0_289_726)"><path d="M20 10C20 15.5228 15.5228 20 10 20C4.47715 20 0 15.5228 0 10C0 4.47715 4.47715 0 10 0C15.5228 0 20 4.47715 20 10Z" fill="#1EADFF"></path><path d="M4.5 3.05001L4.5 1.30003C5.94012 0.470869 9.45 -0.409027 9.45 -0.409027V0.100007C9.45 1.70001 8 1.85003 7.6 1.85003C7.14723 1.85003 6.8 2.00003 6.8 2.95003C6.8 4.63003 4.50001 4.45003 4.5 3.05001Z" fill="#71E9B4"></path><path d="M10.6998 4.50001C8.79999 5.07822 8.58798 3.93767 9.09983 2.85001C9.49983 2.00001 10.6498 0.950006 11.6998 0.150006C11.8494 0.0244214 12.2849 -0.304627 12.3998 -0.399994L17.8998 1.85001L20.7498 9.25001C20.1929 9.47276 19.6142 9.31097 18.9998 9.50001C17.0498 10.1 15.8498 13.9573 13.8498 16.25C12.2541 18.0793 11.5998 16.6 11.1498 15.5C10.6998 14.4 11.1498 11 8.54979 10.6C6.24979 10.1 6.81365 7.74263 8.04982 7.70001C9.28599 7.65738 11.4735 7.64523 12.2998 6.75001C12.8998 6.10001 12.9998 3.80001 10.6998 4.50001Z" fill="#71E9B4"></path></g><path d="M10 20C15.5228 20 20 15.5229 20 10C20 4.47716 15.5228 0 10 0C4.47715 0 0 4.47716 0 10C0 15.5229 4.47715 20 10 20Z" fill="#1EADFF"></path><path d="M11.7363 0.150399C10.5226 0.91433 9.2 2.06282 8.82285 3.58031C8.71319 4.0234 8.97474 4.47909 9.41339 4.60505C9.61345 4.66285 9.90391 4.79845 10.2084 4.65248C11.0072 4.27088 12.4306 4.06193 12.5699 5.13855C12.7084 6.21516 12.8129 6.90944 10.7293 7.36069C8.64576 7.81193 7.1179 7.25621 6.97934 8.85372C6.84819 10.3608 8.33381 10.3468 9.02809 10.7632C9.51268 11.0536 10.3826 11.041 10.8234 13.8278C11.1969 16.19 11.7022 17.1517 12.8477 17.1517C13.3686 17.1517 15.8686 13.4366 16.9104 11.4575C17.8329 9.70435 19.0014 9.23161 19.9802 9.36424C19.689 4.7199 16.2287 0.935817 11.7363 0.149658V0.150399Z" fill="#71E9B4"></path><path d="M5.62543 4.16641C7.39633 3.99302 6.47754 2.42293 6.97176 2.02725C7.41633 1.67159 9.48139 1.97168 9.41396 0.0170288C7.56156 0.124468 5.84476 0.73502 4.3984 1.71457C4.36284 2.82601 4.52511 4.27385 5.62543 4.16567V4.16641Z" fill="#71E9B4"></path></g><defs><clipPath id="clip0_289_726"><rect width="20" height="20" fill="white"></rect></clipPath></defs></svg>',
      badgeAlt: "Goede Keuze label",
      tooltip: "Toont alleen producten met het label Goede keuze of Duurzame keuze. Staat dat label bij geen enkel product op de pagina, dan blijft alles zichtbaar.",
      enabled: false
    },
    {
      id: "filter-verkoop-door-bol",
      label: "Alleen verkoop door bol",
      tooltip: "Verbergt producten die niet door bol.com worden verkocht.",
      enabled: false
    }
  ];

  // src/glazenbol/src/content/ui/icons.js
  var svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  var ICONS = {
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 8.92a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
    collapse: svg('<path d="M6 9l6 6 6-6"/>'),
    back: svg('<path d="M15 18l-6-6 6-6"/>'),
    next: svg('<path d="M9 18l6-6-6-6"/>'),
    close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
    github: svg('<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>'),
    mail: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    heart: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>'),
    help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'),
    moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    external: svg('<path d="M14 4h6v6"/><path d="M10 14 20 4"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>')
  };
  function icon(name, className = "bf-icon") {
    const span = document.createElement("span");
    span.className = className;
    span.innerHTML = ICONS[name] || "";
    return span;
  }

  // src/glazenbol/src/images/icon-96.png
  var icon_96_default = "data:image/png;base64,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";

  // src/glazenbol/src/content/ui/panel.js
  var GITHUB_URL = "https://github.com/Aron220/GlazenBol/issues";
  var EMAIL = "glazenbol45@gmail.com";
  var DONATE_URL = "https://www.buymeacoffee.com/cleanplaats";
  function iconButton(name, label, className = "bf-icon-btn") {
    const button = createElement("button", { className, attrs: { type: "button", "aria-label": label, title: label } });
    button.appendChild(icon(name));
    return button;
  }
  function productWord(count) {
    return count === 1 ? "product" : "producten";
  }
  function createPanel({
    store,
    blockedSellerStore,
    blockedBrandStore,
    sortOptions = [],
    sortValue = "",
    onSortChange,
    onCollapse,
    onHelp,
    darkModeEnabled = false,
    onDarkModeChange,
    currentView = "main",
    onViewChange
  }) {
    const panel = createElement("section", {
      className: "bf-panel",
      attrs: { "aria-label": `${EXTENSION_NAME} paneel` }
    });
    const tooltip = createElement("div", { className: "bf-tooltip", attrs: { role: "tooltip" } });
    let tooltipTimer = null;
    const attachTooltip = (target, text) => {
      const show = () => {
        tooltipTimer = window.setTimeout(() => {
          tooltip.textContent = text;
          tooltip.classList.add("bf-tooltip--visible");
          const rect = target.getBoundingClientRect();
          const tipRect = tooltip.getBoundingClientRect();
          const left = Math.max(8, Math.min(rect.left, window.innerWidth - tipRect.width - 8));
          let top = rect.top - tipRect.height - 8;
          if (top < 8) top = rect.bottom + 8;
          tooltip.style.left = `${left}px`;
          tooltip.style.top = `${top}px`;
        }, 450);
      };
      const hide = () => {
        window.clearTimeout(tooltipTimer);
        tooltip.classList.remove("bf-tooltip--visible");
      };
      target.addEventListener("mouseenter", show);
      target.addEventListener("mouseleave", hide);
      target.addEventListener("focusin", show);
      target.addEventListener("focusout", hide);
    };
    const header = createElement("header", { className: "bf-head" });
    const logo = createElement("img", { className: "bf-head__logo", attrs: { src: icon_96_default, alt: "" } });
    const title = createElement("h2", { className: "bf-head__title", text: EXTENSION_NAME });
    const settingsButton = iconButton("settings", "Instellingen");
    const collapseButton = iconButton("collapse", "Paneel inklappen");
    header.append(logo, title, settingsButton, collapseButton);
    const views = {};
    const viewWrap = createElement("div", { className: "bf-views" });
    const makeView = (name) => {
      const el = createElement("div", { className: "bf-view", attrs: { "data-view": name } });
      views[name] = el;
      viewWrap.appendChild(el);
      return el;
    };
    const mainView = makeView("main");
    const total = createElement("div", { className: "bf-total", attrs: { role: "status", "aria-live": "polite" } });
    const totalNumber = createElement("span", { className: "bf-total__n", text: "0" });
    const totalText = createElement("span", { className: "bf-total__text", text: "Nog niets weggehaald op deze pagina" });
    total.append(totalNumber, totalText);
    const toggleList = createElement("div", { className: "bf-rows" });
    const countCells = /* @__PURE__ */ new Map();
    const makeSwitchRow = ({ label, checked, onChange, tooltipText, badgeSvg, badgeAlt, countKey }) => {
      const row = createElement("label", { className: "bf-row bf-row--switch" });
      const name = createElement("span", { className: "bf-row__label", text: label });
      if (badgeSvg) {
        const badge = createElement("span", { className: "bf-row__badge", attrs: { role: "img", "aria-label": badgeAlt || "" } });
        const doc = new DOMParser().parseFromString(badgeSvg, "image/svg+xml");
        if (doc.documentElement.nodeName.toLowerCase() === "svg") badge.appendChild(document.importNode(doc.documentElement, true));
        name.appendChild(badge);
      }
      if (tooltipText) attachTooltip(name, tooltipText);
      const input = createElement("input", { className: "bf-switch__input", attrs: { type: "checkbox", role: "switch" } });
      input.checked = Boolean(checked);
      if (tooltipText) input.setAttribute("aria-description", tooltipText);
      input.addEventListener("change", (event) => onChange(event.target.checked));
      const track = createElement("span", { className: "bf-switch", attrs: { "aria-hidden": "true" } });
      row.append(name);
      if (countKey) {
        const count = createElement("span", { className: "bf-count", attrs: { "aria-label": "" } });
        countCells.set(countKey, count);
        row.append(count);
      }
      const trail = createElement("span", { className: "bf-trail" });
      trail.appendChild(track);
      row.append(input, trail);
      return row;
    };
    const renderToggles = (list) => {
      toggleList.replaceChildren(
        ...list.map(
          (toggle) => makeSwitchRow({
            label: toggle.label,
            checked: toggle.enabled,
            tooltipText: toggle.tooltip,
            badgeSvg: toggle.badgeSvg,
            badgeAlt: toggle.badgeAlt,
            countKey: toggle.id,
            onChange: (checked) => store.setToggle(toggle.id, checked)
          })
        )
      );
      applyStats();
    };
    const blockedGroup = createElement("div", { className: "bf-group" });
    const blockedTitle = createElement("h3", { className: "bf-group__title", text: "Geblokkeerd" });
    const makeLinkRow = ({ label, countKey, onClick }) => {
      const row = createElement("button", { className: "bf-row bf-row--link", attrs: { type: "button" } });
      const name = createElement("span", { className: "bf-row__label", text: label });
      const count = createElement("span", { className: "bf-count" });
      countCells.set(countKey, count);
      const trail = createElement("span", { className: "bf-trail" });
      trail.appendChild(icon("next", "bf-icon bf-row__chevron"));
      row.append(name, count, trail);
      row.addEventListener("click", onClick);
      return { row, name };
    };
    const sellerLink = makeLinkRow({ label: "Verkopers", countKey: "sellers", onClick: () => setView("blocked-sellers") });
    const brandLink = makeLinkRow({ label: "Merken", countKey: "brands", onClick: () => setView("blocked-brands") });
    blockedGroup.append(blockedTitle, sellerLink.row, brandLink.row);
    const sortRow = createElement("div", { className: "bf-row bf-row--sort" });
    const sortId = "bf-sort-select";
    const sortLabel = createElement("label", { className: "bf-row__label", text: "Standaard sortering", attrs: { for: sortId } });
    const sortSelect = createElement("select", { className: "bf-select", attrs: { id: sortId } });
    sortOptions.forEach((option) => {
      const optionEl = createElement("option", { text: option.label });
      optionEl.value = option.value;
      sortSelect.appendChild(optionEl);
    });
    sortSelect.value = sortValue;
    sortSelect.addEventListener("change", (event) => {
      if (typeof onSortChange === "function") onSortChange(event.target.value);
    });
    sortRow.append(sortLabel, sortSelect);
    const footer = createElement("p", { className: "bf-foot", text: "Onafhankelijke extensie, niet van bol" });
    mainView.append(total, toggleList, blockedGroup, sortRow, footer);
    const makeSubHeader = (text) => {
      const bar = createElement("div", { className: "bf-subhead" });
      const back = iconButton("back", "Terug");
      back.addEventListener("click", () => setView("main"));
      bar.append(back, createElement("h3", { className: "bf-subhead__title", text }));
      return bar;
    };
    const makeBlockedView = ({ name, titleText, emptyText, onRemove }) => {
      const view = makeView(name);
      const list = createElement("ul", { className: "bf-list" });
      const empty = createElement("p", { className: "bf-empty", text: emptyText });
      view.append(makeSubHeader(titleText), list, empty);
      const render = (items) => {
        list.replaceChildren(
          ...items.map((item) => {
            const li = createElement("li", { className: "bf-list__item" });
            const label = createElement("span", { className: "bf-list__name", text: item });
            const remove = createElement("button", {
              className: "bf-text-btn",
              text: "Deblokkeer",
              attrs: { type: "button", "aria-label": `Deblokkeer ${item}` }
            });
            remove.addEventListener("click", () => onRemove(item));
            li.append(label, remove);
            return li;
          })
        );
        empty.hidden = items.length > 0;
        list.hidden = items.length === 0;
      };
      return render;
    };
    const renderSellerList = makeBlockedView({
      name: "blocked-sellers",
      titleText: "Geblokkeerde verkopers",
      emptyText: "Nog geen verkopers geblokkeerd. Ga met je muis over een product in de zoekresultaten en klik op 'Blokkeer' naast de verkoper.",
      onRemove: (seller) => blockedSellerStore && blockedSellerStore.removeSeller(seller)
    });
    const renderBrandList = makeBlockedView({
      name: "blocked-brands",
      titleText: "Geblokkeerde merken",
      emptyText: "Nog geen merken geblokkeerd. Ga met je muis over een product en klik op 'Blokkeer' naast het merk.",
      onRemove: (brand) => blockedBrandStore && blockedBrandStore.removeBrand(brand)
    });
    const settingsView = makeView("settings");
    const settingsRows = createElement("div", { className: "bf-rows" });
    const darkModeRow = makeSwitchRow({
      label: "Donkere modus voor bol.com",
      checked: darkModeEnabled,
      tooltipText: "Maakt bol.com donker. Experimenteel: niet elk onderdeel van bol werkt even goed mee.",
      onChange: (checked) => typeof onDarkModeChange === "function" && onDarkModeChange(checked)
    });
    settingsRows.append(darkModeRow);
    const makeAction = ({ iconName, label, href, onClick, meta }) => {
      const el = href ? createElement("a", { className: "bf-row bf-row--link", attrs: { href, target: href.startsWith("mailto:") ? "_self" : "_blank", rel: "noopener noreferrer" } }) : createElement("button", { className: "bf-row bf-row--link", attrs: { type: "button" } });
      el.append(icon(iconName, "bf-icon bf-row__icon"), createElement("span", { className: "bf-row__label", text: label }));
      if (meta) el.append(createElement("span", { className: "bf-row__meta", text: meta }));
      if (onClick) el.addEventListener("click", onClick);
      return el;
    };
    const helpGroup = createElement("div", { className: "bf-group" });
    helpGroup.append(
      createElement("h3", { className: "bf-group__title", text: "Hulp en contact" }),
      makeAction({ iconName: "help", label: "Uitleg opnieuw bekijken", onClick: () => typeof onHelp === "function" && onHelp() }),
      makeAction({ iconName: "github", label: "Bug melden of idee delen", meta: "GitHub", href: GITHUB_URL }),
      makeAction({ iconName: "mail", label: "Mail ons", meta: EMAIL, href: `mailto:${EMAIL}` })
    );
    const supportGroup = createElement("div", { className: "bf-group" });
    supportGroup.append(
      createElement("h3", { className: "bf-group__title", text: "Steun GlazenBol" }),
      createElement("p", {
        className: "bf-note",
        text: "GlazenBol is gratis en verdient niets aan je aankopen. Vind je het handig, dan kun je een kleine bijdrage geven."
      }),
      makeAction({ iconName: "heart", label: "Doneer via Buy Me a Coffee", href: DONATE_URL })
    );
    const settingsFoot = createElement("p", { className: "bf-foot", text: `Versie ${EXTENSION_VERSION} (userscript ${"0.1.0"}) · onafhankelijk, niet van bol` });
    settingsView.append(makeSubHeader("Instellingen"), settingsRows, helpGroup, supportGroup, settingsFoot);
    panel.append(header, viewWrap);
    let activeView = "main";
    const setView = (target) => {
      activeView = views[target] ? target : "main";
      Object.entries(views).forEach(([name, el]) => {
        el.hidden = name !== activeView;
      });
      settingsButton.setAttribute("aria-pressed", String(activeView === "settings"));
      if (typeof onViewChange === "function") onViewChange(activeView);
    };
    settingsButton.addEventListener("click", () => setView(activeView === "settings" ? "main" : "settings"));
    collapseButton.addEventListener("click", () => onCollapse());
    let stats = { counts: {}, total: 0 };
    let blockedSizes = { sellers: 0, brands: 0 };
    function applyStats() {
      totalNumber.textContent = String(stats.total);
      total.classList.toggle("bf-total--zero", stats.total === 0);
      totalText.textContent = stats.total === 0 ? "Nog niets weggehaald op deze pagina" : `${productWord(stats.total)} weggehaald op deze pagina`;
      const enabled = new Map(store.getAll().map((toggle) => [toggle.id, toggle.enabled]));
      countCells.forEach((cell, key) => {
        const n = stats.counts[key] || 0;
        const isListRow = key === "sellers" || key === "brands";
        const active = isListRow ? blockedSizes[key] > 0 : enabled.get(key);
        const shown = active && n > 0;
        const text = shown ? String(n) : "–";
        if (cell.textContent !== text) {
          cell.textContent = text;
          cell.classList.remove("bf-count--tick");
          if (shown) {
            void cell.offsetWidth;
            cell.classList.add("bf-count--tick");
          }
        }
        cell.classList.toggle("bf-count--empty", !shown);
        cell.setAttribute("aria-label", shown ? `${n} ${productWord(n)} verborgen` : "niets verborgen");
      });
    }
    const setStats = (next) => {
      stats = next || stats;
      applyStats();
    };
    const unsubscribe = store.subscribe(renderToggles);
    const unsubscribeSellers = blockedSellerStore ? blockedSellerStore.subscribe(({ sellers }) => {
      blockedSizes.sellers = sellers.length;
      sellerLink.name.textContent = sellers.length ? `Verkopers (${sellers.length})` : "Verkopers";
      renderSellerList(sellers);
      applyStats();
    }) : null;
    const unsubscribeBrands = blockedBrandStore ? blockedBrandStore.subscribe(({ brands }) => {
      blockedSizes.brands = brands.length;
      brandLink.name.textContent = brands.length ? `Merken (${brands.length})` : "Merken";
      renderBrandList(brands);
      applyStats();
    }) : null;
    setView(currentView);
    const setVisible = (isVisible) => {
      panel.classList.toggle("bf-panel--collapsed", !isVisible);
      panel.setAttribute("aria-hidden", String(!isVisible));
      panel.inert = !isVisible;
    };
    return {
      element: panel,
      tooltipElement: tooltip,
      setVisible,
      setStats,
      // Theme is set on the shadow host by main.js; this only moves the switch.
      setDarkMode: (enabled) => {
        darkModeRow.querySelector("input").checked = enabled;
      },
      destroy: () => {
        unsubscribe();
        if (unsubscribeSellers) unsubscribeSellers();
        if (unsubscribeBrands) unsubscribeBrands();
        panel.remove();
      }
    };
  }

  // src/glazenbol/src/content/ui/floatingButton.js
  function createFloatingButton({ onExpand, label = "GlazenBol" }) {
    const button = createElement("button", {
      className: "bf-bubble",
      attrs: { type: "button", "aria-label": `${label} openen` }
    });
    const logo = createElement("img", {
      className: "bf-bubble__logo",
      attrs: { src: icon_96_default, alt: "" }
    });
    const chip = createElement("span", { className: "bf-bubble__chip", attrs: { "aria-hidden": "true" } });
    button.append(logo, chip);
    button.addEventListener("click", () => onExpand());
    const setVisible = (isVisible) => {
      button.classList.toggle("bf-bubble--visible", isVisible);
      button.setAttribute("aria-hidden", String(!isVisible));
      button.tabIndex = isVisible ? 0 : -1;
    };
    const setCount = (count) => {
      const n = Number(count) || 0;
      chip.textContent = n > 99 ? "99+" : String(n);
      chip.hidden = n === 0;
      button.setAttribute(
        "aria-label",
        n > 0 ? `${label} openen, ${n} ${n === 1 ? "product" : "producten"} weggehaald` : `${label} openen`
      );
    };
    setCount(0);
    return { element: button, setVisible, setCount, setDarkMode: () => {
    } };
  }

  // src/glazenbol/src/images/icon-128.png
  var icon_128_default = "data:image/png;base64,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";

  // src/glazenbol/src/content/ui/welcomeOverlay.js
  var createInfoOverlay = ({ titleText, introText, steps, noteText, hintText, buttonText }) => {
    const overlay = createElement("div", {
      className: "bf-welcome",
      attrs: { role: "dialog", "aria-modal": "true", "aria-hidden": "true" }
    });
    overlay.style.opacity = "0";
    overlay.style.pointerEvents = "none";
    const card = createElement("div", { className: "bf-welcome__card" });
    const header = createElement("div", { className: "bf-welcome__header" });
    const logo = createElement("img", {
      className: "bf-welcome__logo",
      attrs: {
        src: icon_128_default,
        alt: ""
      }
    });
    const title = createElement("h2", { className: "bf-welcome__title", text: titleText });
    const intro = createElement("p", {
      className: "bf-welcome__intro",
      text: introText
    });
    header.append(logo, title, intro);
    let stepsElement = null;
    if (Array.isArray(steps) && steps.length > 0) {
      stepsElement = createElement("ol", { className: "bf-welcome__steps" });
      steps.forEach((step) => {
        stepsElement.appendChild(createElement("li", { text: step }));
      });
    }
    let note = null;
    if (noteText) {
      note = createElement("p", {
        className: "bf-welcome__hint",
        text: noteText
      });
    }
    let hint = null;
    if (hintText) {
      hint = createElement("p", {
        className: "bf-welcome__hint",
        text: hintText
      });
    }
    const footer = createElement("div", { className: "bf-welcome__footer" });
    const closeButton = createElement("button", {
      className: "bf-button bf-button--primary",
      text: buttonText
    });
    closeButton.type = "button";
    footer.appendChild(closeButton);
    card.append(header);
    if (stepsElement) {
      card.appendChild(stepsElement);
    }
    if (note) {
      card.appendChild(note);
    }
    if (hint) {
      card.appendChild(hint);
    }
    card.appendChild(footer);
    overlay.appendChild(card);
    const hide = () => {
      overlay.classList.remove("bf-welcome--visible");
      overlay.setAttribute("aria-hidden", "true");
      overlay.style.opacity = "0";
      overlay.style.pointerEvents = "none";
    };
    const show = () => {
      overlay.style.opacity = "";
      overlay.style.pointerEvents = "";
      overlay.classList.add("bf-welcome--visible");
      overlay.setAttribute("aria-hidden", "false");
      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      try {
        closeButton.focus({ preventScroll: true });
      } catch (error) {
        closeButton.focus();
      }
      if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
        window.scrollTo(scrollX, scrollY);
      }
    };
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) {
        hide();
      }
    });
    closeButton.addEventListener("click", hide);
    const handleKeydown = (event) => {
      if (event.key === "Escape") {
        hide();
      }
    };
    document.addEventListener("keydown", handleKeydown);
    return {
      element: overlay,
      show,
      hide,
      destroy: () => {
        document.removeEventListener("keydown", handleKeydown);
        overlay.remove();
      }
    };
  };
  function createWelcomeOverlay() {
    return createInfoOverlay({
      titleText: `Welkom bij ${EXTENSION_NAME}`,
      introText: "GlazenBol haalt gesponsorde producten, reclameblokken en merkloze rommel uit je zoekresultaten.",
      steps: [
        "Rechtsonder staat het GlazenBol-paneel. Het getal laat zien hoeveel producten op deze pagina zijn weggehaald.",
        "Zet filters aan of uit met de schakelaars.",
        "Ga met je muis over een product en klik op 'Blokkeer' om een verkoper of merk voortaan te verbergen.",
        "Klik op het pijltje om het paneel in te klappen tot een bolletje."
      ],
      hintText: "Deze uitleg staat ook onder Instellingen.",
      buttonText: "Aan de slag"
    });
  }
  function createUpdateOverlay({ version, intro, highlights, note }) {
    const titleSuffix = version ? ` (${version})` : "";
    return createInfoOverlay({
      titleText: `Wat is er nieuw?${titleSuffix}`,
      introText: intro,
      steps: highlights,
      noteText: note,
      buttonText: "Top, bedankt"
    });
  }

  // src/glazenbol/src/content/state/toggleState.js
  function createToggleStore(initialToggles = []) {
    const toggles = /* @__PURE__ */ new Map();
    const listeners = /* @__PURE__ */ new Set();
    initialToggles.forEach((toggle) => {
      toggles.set(toggle.id, { ...toggle });
    });
    const notify = () => {
      const snapshot = getAll();
      listeners.forEach((listener) => listener(snapshot));
    };
    const getAll = () => Array.from(toggles.values());
    const setToggle = (id, enabled) => {
      const current = toggles.get(id);
      if (!current || current.enabled === enabled) return;
      toggles.set(id, { ...current, enabled });
      notify();
    };
    const replace = (list) => {
      list.forEach((toggle) => toggles.set(toggle.id, { ...toggle }));
      notify();
    };
    const subscribe = (listener) => {
      listeners.add(listener);
      listener(getAll());
      return () => listeners.delete(listener);
    };
    return {
      getAll,
      setToggle,
      replace,
      subscribe
    };
  }

  // src/glazenbol/src/content/state/blockedItemStore.js
  function createBlockedItemStore(initial = [], itemType = "items") {
    const normalize = (name) => (name || "").trim().toLowerCase();
    const buildList = (input) => {
      const list = Array.isArray(input) ? input : [];
      const seen = /* @__PURE__ */ new Set();
      const result = [];
      list.forEach((entry) => {
        if (typeof entry !== "string") return;
        const trimmed = entry.trim();
        if (!trimmed) return;
        const normalized = normalize(trimmed);
        if (seen.has(normalized)) return;
        seen.add(normalized);
        result.push({ name: trimmed, normalized });
      });
      return result;
    };
    let items = buildList(initial);
    const listeners = /* @__PURE__ */ new Set();
    const getSnapshot = () => ({
      [itemType]: items.map((item) => item.name),
      normalized: new Set(items.map((item) => item.normalized))
    });
    const notify = () => {
      const snapshot = getSnapshot();
      listeners.forEach((listener) => listener(snapshot));
    };
    const add = (name) => {
      const trimmed = (name || "").trim();
      if (!trimmed) return;
      const normalized = normalize(trimmed);
      if (items.some((item) => item.normalized === normalized)) return;
      items = [...items, { name: trimmed, normalized }];
      notify();
    };
    const remove = (name) => {
      const normalized = normalize(name);
      if (!normalized) return;
      const next = items.filter((item) => item.normalized !== normalized);
      if (next.length === items.length) return;
      items = next;
      notify();
    };
    const replace = (list) => {
      items = buildList(list);
      notify();
    };
    const subscribe = (listener) => {
      listeners.add(listener);
      listener(getSnapshot());
      return () => listeners.delete(listener);
    };
    return { add, remove, replace, subscribe };
  }

  // src/glazenbol/src/content/state/blockedSellerState.js
  function createBlockedSellerStore(initial = []) {
    const store = createBlockedItemStore(initial, "sellers");
    return {
      addSeller: store.add,
      removeSeller: store.remove,
      replace: store.replace,
      subscribe: store.subscribe
    };
  }

  // src/glazenbol/src/content/state/blockedBrandState.js
  function createBlockedBrandStore(initial = []) {
    const store = createBlockedItemStore(initial, "brands");
    return {
      addBrand: store.add,
      removeBrand: store.remove,
      replace: store.replace,
      subscribe: store.subscribe
    };
  }

  // shared/gm.js
  var FALLBACK_PREFIX = "__userscript_gm__:";
  var hasGM = (name) => typeof GM === "object" && GM !== null && typeof GM[name] === "function";
  async function gmGet(key, defaultValue) {
    if (hasGM("getValue")) return GM.getValue(key, defaultValue);
    const raw = localStorage.getItem(FALLBACK_PREFIX + key);
    return raw === null ? defaultValue : JSON.parse(raw);
  }
  async function gmSet(key, value) {
    if (hasGM("setValue")) return GM.setValue(key, value);
    localStorage.setItem(FALLBACK_PREFIX + key, JSON.stringify(value));
  }
  async function gmDel(key) {
    if (hasGM("deleteValue")) return GM.deleteValue(key);
    localStorage.removeItem(FALLBACK_PREFIX + key);
  }
  async function gmList() {
    if (hasGM("listValues")) return GM.listValues();
    return Object.keys(localStorage).filter((key) => key.startsWith(FALLBACK_PREFIX)).map((key) => key.slice(FALLBACK_PREFIX.length));
  }

  // shared/storage-area.js
  var LOOK_AGAIN_MS = [100, 1e3];
  var same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  var changeOf = (oldValue, newValue) => ({
    ...oldValue !== void 0 && { oldValue },
    ...newValue !== void 0 && { newValue }
  });
  function createStorageArea(prefix, areaName = "local") {
    const known = /* @__PURE__ */ new Map();
    const listeners = /* @__PURE__ */ new Set();
    const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(`userscript:${prefix}${areaName}`) : null;
    const fullKey = (key) => `${prefix}${key}`;
    const emit = (changes, { remote }) => {
      if (Object.keys(changes).length === 0) return;
      for (const listener of [...listeners]) {
        try {
          listener(changes, areaName, { remote });
        } catch (error) {
          console.error(`[${prefix}storage] change listener failed`, error);
        }
      }
    };
    const pull = async (keys, { announceNew = false } = {}) => {
      const values = {};
      const changes = {};
      await Promise.all(
        keys.map(async (key) => {
          const value = await gmGet(fullKey(key));
          const oldValue = known.get(key);
          if ((announceNew || known.has(key)) && !same(oldValue, value)) changes[key] = changeOf(oldValue, value);
          known.set(key, value);
          values[key] = value;
        })
      );
      emit(changes, { remote: true });
      return values;
    };
    const getItems = async (query) => {
      let keys;
      let defaults = {};
      if (query === null || query === void 0) {
        keys = (await gmList()).filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
      } else if (typeof query === "string") {
        keys = [query];
      } else if (Array.isArray(query)) {
        keys = query;
      } else {
        keys = Object.keys(query);
        defaults = query;
      }
      const items = {};
      for (const [key, stored] of Object.entries(await pull(keys))) {
        const value = stored === void 0 ? defaults[key] : stored;
        if (value !== void 0) items[key] = value;
      }
      return items;
    };
    const write = async (entries) => {
      const changes = {};
      await Promise.all(
        entries.map(async ([key, value]) => {
          const oldValue = known.has(key) ? known.get(key) : await gmGet(fullKey(key));
          await (value === void 0 ? gmDel(fullKey(key)) : gmSet(fullKey(key), value));
          known.set(key, value);
          if (!same(oldValue, value)) changes[key] = changeOf(oldValue, value);
        })
      );
      channel?.postMessage(entries.map(([key]) => key));
      emit(changes, { remote: false });
    };
    const removeItems = (keys) => write(keys.map((key) => [key, void 0]));
    const withCallback = (promise, callback) => {
      if (typeof callback !== "function") return promise;
      promise.then(callback, (error) => {
        console.error(`[${prefix}storage]`, error);
        callback();
      });
      return void 0;
    };
    const refresh = () => pull([...known.keys()]);
    channel?.addEventListener("message", ({ data }) => {
      if (!Array.isArray(data)) return;
      const look = () => pull(data.filter((key) => typeof key === "string"), { announceNew: true });
      look();
      for (const delay of LOOK_AGAIN_MS) setTimeout(look, delay);
    });
    onVisible(refresh);
    return {
      get: (query, callback) => typeof query === "function" ? withCallback(getItems(null), query) : withCallback(getItems(query), callback),
      set: (items, callback) => withCallback(write(Object.entries(JSON.parse(JSON.stringify(items)))), callback),
      remove: (keys, callback) => withCallback(removeItems([].concat(keys)), callback),
      clear: (callback) => withCallback(
        getItems(null).then((items) => removeItems(Object.keys(items))),
        callback
      ),
      refresh,
      onChanged: {
        addListener: (listener) => listeners.add(listener),
        removeListener: (listener) => listeners.delete(listener),
        hasListener: (listener) => listeners.has(listener)
      }
    };
  }

  // src/glazenbol/src/content/utils/storage.js
  var area = createStorageArea("glazenbol.", "sync");
  function storageGet(keys) {
    return area.get(keys);
  }
  function storageSet(data) {
    return area.set(data).catch((err) => console.error("GlazenBol: saving settings failed", err));
  }
  async function loadStorageValue(key) {
    try {
      return (await storageGet([key]))[key];
    } catch (err) {
      console.error(`Error loading storage key "${key}":`, err);
      return void 0;
    }
  }
  function onStorageChanged(listener) {
    area.onChanged.addListener(listener);
  }

  // src/glazenbol/src/content/utils/timing.js
  var TIMING = {
    // Debounce delay for filter scanning (handling rapid DOM mutations)
    FILTER_SCAN_DEBOUNCE: 120,
    // Slightly slower debounce for heavier filters
    FILTER_SCAN_DEBOUNCE_SLOW: 140,
    // Interval for retrying sort preference application
    SORT_RETRY_DELAY: 250,
    // Delay before checking for empty pages
    EMPTY_PAGE_CHECK_DELAY: 500,
    // Duration for toast notification fade out
    TOAST_FADE_DURATION: 240,
    // Default timeout for toast notifications
    TOAST_DISPLAY_DURATION: 5e3
  };

  // src/glazenbol/src/content/filters/visibility.js
  var MERKLOOS_HIDDEN_ATTR = "data-bolfilter-hidden-merkloos";
  var SPONSORED_HIDDEN_ATTR = "data-bolfilter-hidden-gesponsord";
  var GENERAL_AD_HIDDEN_ATTR = "data-bolfilter-hidden-general-ad";
  var VERKOOP_DOOR_BOL_HIDDEN_ATTR = "data-bolfilter-hidden-verkoop-door-bol";
  var GOEDE_KEUZE_HIDDEN_ATTR = "data-bolfilter-hidden-goede-keuze";
  var SELLER_BLOCK_HIDDEN_ATTR = "data-bolfilter-hidden-seller-block";
  var BRAND_BLOCK_HIDDEN_ATTR = "data-bolfilter-hidden-brand-block";
  var ALL_MARKERS = [
    MERKLOOS_HIDDEN_ATTR,
    SPONSORED_HIDDEN_ATTR,
    GENERAL_AD_HIDDEN_ATTR,
    VERKOOP_DOOR_BOL_HIDDEN_ATTR,
    GOEDE_KEUZE_HIDDEN_ATTR,
    SELLER_BLOCK_HIDDEN_ATTR,
    BRAND_BLOCK_HIDDEN_ATTR
  ];
  function applyVisibility(listingEl) {
    if (listingEl === document.body || listingEl === document.documentElement) return;
    const isHidden2 = ALL_MARKERS.some((attr) => listingEl.getAttribute(attr) === "true");
    listingEl.style.display = isHidden2 ? "none" : "";
  }
  function markHidden(listingEl, markerAttr) {
    if (listingEl.getAttribute(markerAttr) === "true") return;
    listingEl.setAttribute(markerAttr, "true");
    applyVisibility(listingEl);
  }
  function unmarkHidden(listingEl, markerAttr) {
    if (listingEl.getAttribute(markerAttr) !== "true") return;
    listingEl.removeAttribute(markerAttr);
    applyVisibility(listingEl);
  }

  // src/glazenbol/src/content/utils/selectors.js
  var PRODUCT_LINK_SELECTOR = 'a[href*="/nl/nl/p/"], a[href*="/p/"]';
  var BRAND_LINK_SELECTOR = 'a[href*="/b/"], a[href*="/pb/"]';
  var LISTING_DATA_SELECTOR = '[data-bltgi*="ProductList"], [data-bltgh*="ProductList"]';

  // src/glazenbol/src/content/utils/listingDetection.js
  var MAX_LISTING_LINKS = 25;
  function findListingRoot(startEl, { requireProductLink = true } = {}) {
    const hasAcceptableLinkCount = (el) => {
      if (!el || !el.querySelectorAll) return false;
      const linkCount = el.querySelectorAll(PRODUCT_LINK_SELECTOR).length;
      return linkCount > 0 && linkCount <= MAX_LISTING_LINKS;
    };
    const prefer = startEl.closest(LISTING_DATA_SELECTOR) || startEl.closest('[data-test*="product"]') || startEl.closest('[role="listitem"]') || // data-id is a strong signal for a product listing container
    startEl.closest("[data-id]") || startEl.closest("article") || startEl.closest("li");
    if (prefer && prefer !== document.body) {
      if (!requireProductLink || hasAcceptableLinkCount(prefer)) {
        return prefer;
      }
    }
    let node = startEl;
    let candidate = null;
    let firstWithProductLink = null;
    while (node && node !== document.body) {
      if (node.querySelector && node.querySelector(PRODUCT_LINK_SELECTOR)) {
        if (!firstWithProductLink) firstWithProductLink = node;
        const linkCount = node.querySelectorAll(PRODUCT_LINK_SELECTOR).length;
        if (linkCount <= MAX_LISTING_LINKS) {
          candidate = node;
        } else if (candidate) {
          break;
        }
      }
      node = node.parentElement;
    }
    const resolved = candidate || firstWithProductLink;
    return resolved && resolved !== document.body ? resolved : null;
  }

  // src/glazenbol/src/content/utils/textUtils.js
  function normalizeText(text) {
    return (text || "").trim().toLowerCase();
  }
  function getCleanText(el, excludeClass) {
    if (!el) return "";
    if (!excludeClass) return el.textContent || "";
    if (el.classList && el.classList.contains(excludeClass)) return "";
    if (!el.querySelector(`.${excludeClass}`)) {
      return el.textContent.trim();
    }
    const clone = el.cloneNode(true);
    clone.querySelectorAll(`.${excludeClass}`).forEach((node) => node.remove());
    return clone.textContent.trim();
  }

  // src/glazenbol/src/content/utils/visibilityHelpers.js
  var MAX_PRODUCTS_IN_LISTING = 15;
  function countProductIds(el) {
    const ids = /* @__PURE__ */ new Set();
    el.querySelectorAll('a[href*="/p/"]').forEach((link) => {
      const match = (link.getAttribute("href") || "").match(/\/p\/[^/]+\/(\d{6,})/);
      ids.add(match ? match[1] : link.getAttribute("href"));
    });
    return ids.size;
  }
  function isSafeToHide(el) {
    if (!el || el === document.body || el === document.documentElement) return false;
    if (el.matches("main") || el.querySelector("main, h1")) return false;
    if (el.parentElement && el.parentElement.querySelector("h1")) return false;
    if (countProductIds(el) > MAX_PRODUCTS_IN_LISTING) return false;
    return true;
  }
  function createVisibilityHelpers(markerAttr) {
    return {
      /**
       * Hides a listing element by marking it with the visibility attribute.
       * Skips document.body and document.documentElement for safety.
       * 
       * @param {Element} listingEl - The listing element to hide
       */
      hide(listingEl) {
        if (!isSafeToHide(listingEl)) return;
        markHidden(listingEl, markerAttr);
      },
      /**
       * Shows a listing element by removing the visibility attribute.
       * Skips document.body and document.documentElement for safety.
       * 
       * @param {Element} listingEl - The listing element to show
       */
      show(listingEl) {
        if (listingEl === document.body || listingEl === document.documentElement) return;
        unmarkHidden(listingEl, markerAttr);
      }
    };
  }

  // src/glazenbol/src/content/utils/scheduling.js
  function createDebouncedScanner(scanFn, delayMs) {
    let timer = null;
    const schedule = () => {
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = null;
        scanFn();
      }, delayMs);
    };
    const clear = () => {
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
    };
    return { schedule, clear };
  }

  // src/glazenbol/src/content/utils/domWatcher.js
  var OWN_SELECTOR = ".bf-block-btn, .bf-inverse-facet-mode-row, #bol-filter-root";
  var subscribers = /* @__PURE__ */ new Set();
  var stopObserver = null;
  function elementOf(node) {
    if (!node) return null;
    return node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  }
  function isOwnNode(node) {
    const el = elementOf(node);
    if (!el) return false;
    if (el.matches && el.matches(OWN_SELECTOR)) return true;
    return Boolean(el.closest && el.closest(OWN_SELECTOR));
  }
  function isRelevant(record) {
    if (isOwnNode(record.target)) return false;
    if (record.type !== "childList") return true;
    const nodes = [...record.addedNodes, ...record.removedNodes];
    if (nodes.length === 0) return false;
    return nodes.some((node) => !isOwnNode(node));
  }
  function ensureObserver() {
    if (stopObserver || !document.body) return;
    stopObserver = observe(document.body, (records) => {
      if (records.length > 0 && !records.some(isRelevant)) return;
      subscribers.forEach((callback) => callback());
    }, { childList: true, subtree: true, characterData: true });
  }
  function watchDom(callback) {
    subscribers.add(callback);
    ensureObserver();
    return () => {
      subscribers.delete(callback);
      if (subscribers.size === 0 && stopObserver) {
        stopObserver();
        stopObserver = null;
      }
    };
  }

  // src/glazenbol/src/content/filters/merkloosFilter.js
  function isMerkloos(text) {
    const normalized = normalizeText(text);
    return normalized.includes("merkloos") || normalized.includes("sans marque");
  }
  function getBrandText(listingEl) {
    const brandLink = listingEl.querySelector(BRAND_LINK_SELECTOR);
    if (!brandLink) return "";
    return brandLink.textContent || "";
  }
  function createMerkloosFilter() {
    let enabled = true;
    let unwatch = null;
    const { hide, show } = createVisibilityHelpers(MERKLOOS_HIDDEN_ATTR);
    const scan = () => {
      const hiddenListings = /* @__PURE__ */ new Set();
      const productLinks = document.querySelectorAll(PRODUCT_LINK_SELECTOR);
      productLinks.forEach((productLink) => {
        const listing = findListingRoot(productLink);
        if (!listing) return;
        const brandText = getBrandText(listing);
        const shouldHide = enabled && isMerkloos(brandText);
        if (shouldHide) {
          hiddenListings.add(listing);
          hide(listing);
        } else {
          show(listing);
        }
      });
      document.querySelectorAll(`[${MERKLOOS_HIDDEN_ATTR}="true"]`).forEach((listing) => {
        if (!enabled || !hiddenListings.has(listing)) {
          show(listing);
        }
      });
    };
    const { schedule: scheduleScan, clear: clearScan } = createDebouncedScanner(scan, TIMING.FILTER_SCAN_DEBOUNCE);
    const observe2 = () => {
      if (!unwatch) unwatch = watchDom(scheduleScan);
      scheduleScan();
    };
    const setEnabled = (next) => {
      enabled = Boolean(next);
      scheduleScan();
    };
    const destroy = () => {
      if (unwatch) unwatch();
      unwatch = null;
      clearScan();
      document.querySelectorAll(`[${MERKLOOS_HIDDEN_ATTR}="true"]`).forEach(show);
    };
    return {
      observe: observe2,
      setEnabled,
      destroy
    };
  }

  // src/glazenbol/src/content/utils/sponsoredDetection.js
  var SPONSORED_ICON_SELECTOR = 'svg[data-testid="advertisement-disclaimer-icon"]';
  var SPONSORED_KEYWORDS = ["gesponsord", "sponsored", "sponsorisé"];
  var PDP_SPONSORED_ITEM_SELECTOR = ".js_sponsored-products_item";
  var PDP_SPONSORED_LABEL_SELECTOR = ".dsa__label__text, button.dsa__label";
  var AD_BLOCK_MIN_PRODUCTS = 3;
  var MAX_PRODUCTS_IN_TARGET = 30;
  function hasSponsoredText(el) {
    const text = normalizeText(el && el.textContent);
    return SPONSORED_KEYWORDS.some((kw) => text.includes(kw));
  }
  function productIdsIn(el) {
    const ids = /* @__PURE__ */ new Set();
    el.querySelectorAll(PRODUCT_LINK_SELECTOR).forEach((link) => {
      const match = (link.getAttribute("href") || "").match(/\/(\d{6,})(?:\/|$|\?)/);
      if (match) ids.add(match[1]);
    });
    return ids;
  }
  function findGridItem(el) {
    let node = el;
    while (node && node.parentElement && node !== document.body) {
      const parent = node.parentElement;
      let count = 0;
      for (const child of parent.children) {
        if (child.querySelector(PRODUCT_LINK_SELECTOR)) {
          count += 1;
          if (count >= 4) return node;
        }
      }
      node = parent;
    }
    return null;
  }
  function findSponsoredTargets() {
    const products = /* @__PURE__ */ new Set();
    const blocks = /* @__PURE__ */ new Set();
    document.querySelectorAll(SPONSORED_ICON_SELECTOR).forEach((icon2) => {
      if (icon2.closest("#bol-filter-root")) return;
      const label = icon2.closest("button") || icon2.parentElement;
      if (!label || !hasSponsoredText(label)) return;
      const gridItem = findGridItem(icon2);
      if (gridItem) {
        const ids = productIdsIn(gridItem);
        if (ids.size > MAX_PRODUCTS_IN_TARGET) return;
        if (ids.size >= AD_BLOCK_MIN_PRODUCTS) {
          blocks.add(gridItem);
        } else {
          products.add(gridItem);
        }
        return;
      }
      const listing = findListingRoot(icon2);
      if (listing && productIdsIn(listing).size <= MAX_PRODUCTS_IN_TARGET) {
        products.add(listing);
      }
    });
    document.querySelectorAll(PDP_SPONSORED_ITEM_SELECTOR).forEach((item) => {
      const listing = item.matches("li, article, [role='listitem']") ? item : findListingRoot(item);
      if (listing) products.add(listing);
    });
    document.querySelectorAll(PDP_SPONSORED_LABEL_SELECTOR).forEach((label) => {
      if (!hasSponsoredText(label)) return;
      const listing = findListingRoot(label);
      if (listing) products.add(listing);
    });
    return { products, blocks };
  }

  // src/glazenbol/src/content/filters/gesponsordFilter.js
  function createGesponsordFilter() {
    let enabled = true;
    let unwatch = null;
    const { hide, show } = createVisibilityHelpers(SPONSORED_HIDDEN_ATTR);
    const scan = () => {
      const { products } = enabled ? findSponsoredTargets() : { products: /* @__PURE__ */ new Set() };
      products.forEach(hide);
      document.querySelectorAll(`[${SPONSORED_HIDDEN_ATTR}="true"]`).forEach((listing) => {
        if (!products.has(listing)) show(listing);
      });
    };
    const { schedule: scheduleScan, clear: clearScan } = createDebouncedScanner(scan, TIMING.FILTER_SCAN_DEBOUNCE);
    const observe2 = () => {
      if (!unwatch) unwatch = watchDom(scheduleScan);
      scheduleScan();
    };
    const setEnabled = (next) => {
      enabled = Boolean(next);
      scheduleScan();
    };
    const destroy = () => {
      if (unwatch) unwatch();
      unwatch = null;
      clearScan();
      document.querySelectorAll(`[${SPONSORED_HIDDEN_ATTR}="true"]`).forEach(show);
    };
    return { observe: observe2, setEnabled, destroy };
  }

  // src/glazenbol/src/content/filters/generalAdsFilter.js
  function createGeneralAdsFilter() {
    let enabled = true;
    let unwatch = null;
    const { hide, show } = createVisibilityHelpers(GENERAL_AD_HIDDEN_ATTR);
    const scan = () => {
      const { blocks } = enabled ? findSponsoredTargets() : { blocks: /* @__PURE__ */ new Set() };
      blocks.forEach(hide);
      document.querySelectorAll(`[${GENERAL_AD_HIDDEN_ATTR}="true"]`).forEach((block) => {
        if (!blocks.has(block)) show(block);
      });
    };
    const { schedule: scheduleScan, clear: clearScan } = createDebouncedScanner(scan, TIMING.FILTER_SCAN_DEBOUNCE);
    const observe2 = () => {
      if (!unwatch) unwatch = watchDom(scheduleScan);
      scheduleScan();
    };
    const setEnabled = (next) => {
      enabled = Boolean(next);
      scheduleScan();
    };
    const destroy = () => {
      if (unwatch) unwatch();
      unwatch = null;
      clearScan();
      document.querySelectorAll(`[${GENERAL_AD_HIDDEN_ATTR}="true"]`).forEach(show);
    };
    return { observe: observe2, setEnabled, destroy };
  }

  // src/glazenbol/src/content/utils/blockButtonStyles.js
  var BLOCK_BUTTON_CLASS = "bf-block-btn";
  var LISTING_ATTR = "data-bf-listing";
  function markListing(listing) {
    if (listing && !listing.hasAttribute(LISTING_ATTR)) listing.setAttribute(LISTING_ATTR, "");
  }
  var STYLE_ID = "bf-block-btn-style";
  function ensureBlockButtonStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style2 = document.createElement("style");
    style2.id = STYLE_ID;
    style2.textContent = `
    /* GlazenBol block buttons: quiet text pills, shown on the product under the
       pointer or in focus. Touch screens have no hover, so there they stay. */
    .${BLOCK_BUTTON_CLASS} {
      margin-left: 6px;
      padding: 1px 8px;
      border-radius: 999px;
      border: 1px solid #c9d6ce;
      background: #ffffff;
      color: #1f6b47;
      font: 600 11px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      vertical-align: middle;
      cursor: pointer;
      opacity: 0;
      transition: opacity 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
    }
    [${LISTING_ATTR}]:hover .${BLOCK_BUTTON_CLASS},
    .${BLOCK_BUTTON_CLASS}:focus-visible,
    .${BLOCK_BUTTON_CLASS}[disabled] {
      opacity: 1;
    }
    @media (hover: none) {
      .${BLOCK_BUTTON_CLASS} { opacity: 1; }
    }
    .${BLOCK_BUTTON_CLASS}:hover {
      background: #e8efe9;
      border-color: #1f6b47;
    }
    .${BLOCK_BUTTON_CLASS}:focus-visible {
      outline: 2px solid #2f8a5f;
      outline-offset: 2px;
    }
    .${BLOCK_BUTTON_CLASS}[disabled] {
      border-color: transparent;
      background: #e8efe9;
      color: #4a5550;
      cursor: default;
    }
    html.bf-dark-mode .${BLOCK_BUTTON_CLASS} {
      border-color: #33433b;
      background: #161c19;
      color: #7fd3a8;
    }
    html.bf-dark-mode .${BLOCK_BUTTON_CLASS}:hover {
      background: #1d2b24;
      border-color: #5cc08f;
    }
    html.bf-dark-mode .${BLOCK_BUTTON_CLASS}[disabled] {
      background: #1d2b24;
      border-color: transparent;
      color: #8e9993;
    }
  `;
    document.head.appendChild(style2);
  }
  function ensureBlockButton({ anchor, kind, name, isBlocked, onBlock }) {
    if (!anchor || !anchor.parentElement) return null;
    const dataAttr = `data-bf-${kind}-name`;
    let button = anchor.nextElementSibling;
    if (!button || !button.classList.contains(BLOCK_BUTTON_CLASS) || !button.hasAttribute(dataAttr)) {
      button = document.createElement("button");
      button.type = "button";
      button.className = BLOCK_BUTTON_CLASS;
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const value = button.getAttribute(dataAttr) || "";
        if (value) onBlock(value);
      });
      anchor.insertAdjacentElement("afterend", button);
    }
    const label = isBlocked ? "Geblokkeerd" : "Blokkeer";
    const title = isBlocked ? `${name} is geblokkeerd` : `Verberg alle producten van ${kind === "seller" ? "verkoper" : "merk"} ${name}`;
    if (button.textContent !== label) button.textContent = label;
    if (button.disabled !== Boolean(isBlocked)) button.disabled = Boolean(isBlocked);
    if (button.getAttribute(dataAttr) !== name) button.setAttribute(dataAttr, name);
    if (button.title !== title) button.title = title;
    return button;
  }
  function removeStaleBlockButtons(kind, keep) {
    document.querySelectorAll(`.${BLOCK_BUTTON_CLASS}[data-bf-${kind}-name]`).forEach((button) => {
      if (!keep.has(button)) button.remove();
    });
  }

  // src/glazenbol/src/content/utils/sellerDetection.js
  var SELLER_LABEL_PATTERN = /^verkoop door\s*(.*)$/i;
  var SELLER_BOL_PATTERN = /^bol(?:\.com)?$/i;
  var RATING_SUFFIX_PATTERN = /\s*beoordeeld met\b.*$/i;
  var SKIP_SELECTOR = "#bol-filter-root, header, nav, [role='navigation']";
  function isBolSeller(text) {
    return SELLER_BOL_PATTERN.test(cleanSellerName(text));
  }
  function cleanSellerName(raw) {
    let text = (raw || "").replace(/\s+/g, " ").trim();
    text = text.replace(/^verkoop door\s*/i, "");
    text = text.replace(RATING_SUFFIX_PATTERN, "").trim();
    if (text.length % 2 === 0) {
      const half = text.length / 2;
      if (text.slice(0, half) === text.slice(half)) text = text.slice(0, half);
    }
    return text.trim();
  }
  function getSellerFromSiblings(labelEl) {
    const parent = labelEl.parentElement;
    if (!parent) return "";
    const children = Array.from(parent.children);
    for (let i = children.indexOf(labelEl) + 1; i < children.length; i += 1) {
      const text = getCleanText(children[i], BLOCK_BUTTON_CLASS).trim();
      if (text) return text;
    }
    return "";
  }
  function collectSellerEntries() {
    const byListing = /* @__PURE__ */ new Map();
    const consider = (el, rawName, score) => {
      const name = cleanSellerName(rawName);
      if (!name) return;
      const listing = findListingRoot(el);
      if (!listing) return;
      const previous = byListing.get(listing);
      if (previous && previous.score >= score) return;
      const anchor = el.closest("button") || el;
      byListing.set(listing, { name, anchor, score });
    };
    document.querySelectorAll("[aria-label]").forEach((el) => {
      if (el.closest(SKIP_SELECTOR)) return;
      const match = (el.getAttribute("aria-label") || "").trim().match(SELLER_LABEL_PATTERN);
      if (match && match[1].trim()) consider(el, match[1], 3);
    });
    document.querySelectorAll("span, div, p, a").forEach((el) => {
      if (el.children.length > 0) return;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!text || text.length > 150) return;
      const match = text.match(SELLER_LABEL_PATTERN);
      if (!match || el.closest(SKIP_SELECTOR)) return;
      if (match[1].trim()) {
        consider(el, match[1], 2);
      } else {
        consider(el, getSellerFromSiblings(el), 1);
      }
    });
    return byListing;
  }

  // src/glazenbol/src/content/filters/verkoopDoorBolFilter.js
  function createVerkoopDoorBolFilter() {
    let enabled = true;
    let unwatch = null;
    const { hide, show } = createVisibilityHelpers(VERKOOP_DOOR_BOL_HIDDEN_ATTR);
    const scan = () => {
      const hiddenListings = /* @__PURE__ */ new Set();
      if (enabled) {
        collectSellerEntries().forEach(({ name }, listing) => {
          if (isBolSeller(name)) return;
          hiddenListings.add(listing);
          hide(listing);
        });
      }
      document.querySelectorAll(`[${VERKOOP_DOOR_BOL_HIDDEN_ATTR}="true"]`).forEach((listing) => {
        if (!hiddenListings.has(listing)) show(listing);
      });
    };
    const { schedule: scheduleScan, clear: clearScan } = createDebouncedScanner(scan, TIMING.FILTER_SCAN_DEBOUNCE);
    const observe2 = () => {
      if (!unwatch) unwatch = watchDom(scheduleScan);
      scheduleScan();
    };
    const setEnabled = (next) => {
      enabled = Boolean(next);
      scheduleScan();
    };
    const destroy = () => {
      if (unwatch) unwatch();
      unwatch = null;
      clearScan();
      document.querySelectorAll(`[${VERKOOP_DOOR_BOL_HIDDEN_ATTR}="true"]`).forEach(show);
    };
    return { observe: observe2, setEnabled, destroy };
  }

  // src/glazenbol/src/content/filters/goedeKeuzeFilter.js
  var GOOD_CHOICE_PATTERN = /^(goede|duurzame) keuze$/;
  var LABEL_ATTRS = ["aria-label", "alt", "title"];
  function isGoodChoiceLabel(text) {
    return GOOD_CHOICE_PATTERN.test(normalizeText(text).replace(/\s+/g, " "));
  }
  function collectListings() {
    const listings = /* @__PURE__ */ new Set();
    const main = document.querySelector("main") || document.body;
    main.querySelectorAll(PRODUCT_LINK_SELECTOR).forEach((link) => {
      const listing = findListingRoot(link);
      if (listing) listings.add(listing);
    });
    return listings;
  }
  function listingHasGoodChoice(listing) {
    for (const el of listing.querySelectorAll("span, div, p")) {
      if (el.children.length === 0 && isGoodChoiceLabel(el.textContent)) return true;
    }
    for (const el of listing.querySelectorAll("[aria-label], img[alt], [title]")) {
      if (LABEL_ATTRS.some((attr) => isGoodChoiceLabel(el.getAttribute(attr)))) return true;
    }
    return false;
  }
  function createGoedeKeuzeFilter() {
    let enabled = true;
    let unwatch = null;
    const { hide, show } = createVisibilityHelpers(GOEDE_KEUZE_HIDDEN_ATTR);
    const scan = () => {
      const listings = enabled ? collectListings() : /* @__PURE__ */ new Set();
      const goodListings = /* @__PURE__ */ new Set();
      listings.forEach((listing) => {
        if (listingHasGoodChoice(listing)) goodListings.add(listing);
      });
      const toHide = /* @__PURE__ */ new Set();
      if (goodListings.size > 0) {
        listings.forEach((listing) => {
          if (!goodListings.has(listing)) toHide.add(listing);
        });
      }
      toHide.forEach(hide);
      document.querySelectorAll(`[${GOEDE_KEUZE_HIDDEN_ATTR}="true"]`).forEach((listing) => {
        if (!toHide.has(listing)) show(listing);
      });
    };
    const { schedule: scheduleScan, clear: clearScan } = createDebouncedScanner(scan, TIMING.FILTER_SCAN_DEBOUNCE_SLOW);
    const observe2 = () => {
      if (!unwatch) unwatch = watchDom(scheduleScan);
      scheduleScan();
    };
    const setEnabled = (next) => {
      enabled = Boolean(next);
      scheduleScan();
    };
    const destroy = () => {
      if (unwatch) unwatch();
      unwatch = null;
      clearScan();
      document.querySelectorAll(`[${GOEDE_KEUZE_HIDDEN_ATTR}="true"]`).forEach(show);
    };
    return { observe: observe2, setEnabled, destroy };
  }

  // src/glazenbol/src/content/utils/pageDetection.js
  var HOMEPAGE_PATHS = /* @__PURE__ */ new Set(["/nl/nl", "/nl/nl/"]);
  function isBolHomepage() {
    const path = (window.location.pathname || "").toLowerCase();
    return HOMEPAGE_PATHS.has(path);
  }

  // src/glazenbol/src/content/filters/sellerBlockFilter.js
  function createSellerBlockFilter({ store }) {
    let blockedSellers = /* @__PURE__ */ new Set();
    let unwatch = null;
    const { hide, show } = createVisibilityHelpers(SELLER_BLOCK_HIDDEN_ATTR);
    const handleBlockSeller = (sellerName) => {
      store.addSeller(sellerName);
    };
    const scan = () => {
      const keptButtons = /* @__PURE__ */ new Set();
      const hiddenListings = /* @__PURE__ */ new Set();
      if (!isBolHomepage()) {
        ensureBlockButtonStyles();
        collectSellerEntries().forEach(({ name, anchor }, listing) => {
          if (isBolSeller(name)) return;
          const isBlocked = blockedSellers.has(normalizeText(name));
          const button = ensureBlockButton({ anchor, kind: "seller", name, isBlocked, onBlock: handleBlockSeller });
          if (button) {
            keptButtons.add(button);
            markListing(listing);
          }
          if (isBlocked) {
            hiddenListings.add(listing);
            hide(listing);
          }
        });
      }
      removeStaleBlockButtons("seller", keptButtons);
      document.querySelectorAll(`[${SELLER_BLOCK_HIDDEN_ATTR}="true"]`).forEach((listing) => {
        if (!hiddenListings.has(listing)) show(listing);
      });
    };
    const { schedule: scheduleScan, clear: clearScan } = createDebouncedScanner(scan, TIMING.FILTER_SCAN_DEBOUNCE);
    const observe2 = () => {
      if (!unwatch) unwatch = watchDom(scheduleScan);
      scheduleScan();
    };
    const unsubscribe = store.subscribe(({ normalized }) => {
      blockedSellers = normalized;
      scheduleScan();
    });
    const destroy = () => {
      if (unwatch) unwatch();
      unwatch = null;
      unsubscribe();
      clearScan();
      removeStaleBlockButtons("seller", /* @__PURE__ */ new Set());
      document.querySelectorAll(`[${SELLER_BLOCK_HIDDEN_ATTR}="true"]`).forEach(show);
    };
    return { observe: observe2, destroy };
  }

  // src/glazenbol/src/content/filters/brandBlockFilter.js
  var SKIP_SELECTOR2 = "#bol-filter-root, header, nav, [role='navigation'], [role='dialog']";
  function createBrandBlockFilter({ store }) {
    let blockedBrands = /* @__PURE__ */ new Set();
    let unwatch = null;
    const { hide, show } = createVisibilityHelpers(BRAND_BLOCK_HIDDEN_ATTR);
    const handleBlockBrand = (brandName) => {
      store.addBrand(brandName);
    };
    const scan = () => {
      const keptButtons = /* @__PURE__ */ new Set();
      const hiddenListings = /* @__PURE__ */ new Set();
      const main = document.querySelector("main") || document.body;
      if (!isBolHomepage()) {
        ensureBlockButtonStyles();
        main.querySelectorAll(BRAND_LINK_SELECTOR).forEach((brandLink) => {
          if (brandLink.closest(SKIP_SELECTOR2)) return;
          const brandText = getCleanText(brandLink, BLOCK_BUTTON_CLASS).replace(/\s+/g, " ").trim();
          if (!brandText) return;
          const listing = findListingRoot(brandLink);
          if (!listing) return;
          const isBlocked = blockedBrands.has(normalizeText(brandText));
          const button = ensureBlockButton({ anchor: brandLink, kind: "brand", name: brandText, isBlocked, onBlock: handleBlockBrand });
          if (button) {
            keptButtons.add(button);
            markListing(listing);
          }
          if (isBlocked) {
            hiddenListings.add(listing);
            hide(listing);
          }
        });
      }
      removeStaleBlockButtons("brand", keptButtons);
      document.querySelectorAll(`[${BRAND_BLOCK_HIDDEN_ATTR}="true"]`).forEach((listing) => {
        if (!hiddenListings.has(listing)) show(listing);
      });
    };
    const { schedule: scheduleScan, clear: clearScan } = createDebouncedScanner(scan, TIMING.FILTER_SCAN_DEBOUNCE);
    const observe2 = () => {
      if (!unwatch) unwatch = watchDom(scheduleScan);
      scheduleScan();
    };
    const unsubscribe = store.subscribe(({ normalized }) => {
      blockedBrands = normalized;
      scheduleScan();
    });
    const destroy = () => {
      if (unwatch) unwatch();
      unwatch = null;
      unsubscribe();
      clearScan();
      removeStaleBlockButtons("brand", /* @__PURE__ */ new Set());
      document.querySelectorAll(`[${BRAND_BLOCK_HIDDEN_ATTR}="true"]`).forEach(show);
    };
    return { observe: observe2, destroy };
  }

  // src/glazenbol/src/content/filters/inverseFacetFilter.js
  var LEGACY_ACTIONS_CLASS = "bf-inverse-facet-actions";
  var LEGACY_BUTTON_CLASS = "bf-inverse-facet-btn";
  var LEGACY_INFO_CLASS = "bf-inverse-facet-info";
  var MODE_ROW_CLASS = "bf-inverse-facet-mode-row";
  var MODE_TOGGLE_CLASS = "bf-inverse-facet-mode-toggle";
  var MODE_CONFIRM_CLASS = "bf-inverse-facet-mode-confirm";
  var MODE_CANCEL_CLASS = "bf-inverse-facet-mode-cancel";
  var MODE_HINT_CLASS = "bf-inverse-facet-mode-hint";
  var MODE_SELECTED_ROW_CLASS = "bf-inverse-facet-selected-row";
  var STYLE_ID2 = "bf-inverse-facet-style";
  function ensureInverseFacetStyles() {
    if (document.getElementById(STYLE_ID2)) return;
    const style2 = document.createElement("style");
    style2.id = STYLE_ID2;
    style2.textContent = `
    .${MODE_ROW_CLASS} {
      display: flex;
      align-items: center;
      gap: 6px 10px;
      margin: 2px 0 8px;
      flex-wrap: wrap;
      font: 12px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }

    .${MODE_TOGGLE_CLASS},
    .${MODE_CANCEL_CLASS} {
      padding: 2px 0;
      border: 0;
      background: transparent;
      color: #1f6b47;
      font: inherit;
      text-decoration: underline;
      text-decoration-color: #b9cfc1;
      text-underline-offset: 3px;
      cursor: pointer;
      transition: color 0.15s ease, text-decoration-color 0.15s ease;
    }

    .${MODE_TOGGLE_CLASS}:hover,
    .${MODE_CANCEL_CLASS}:hover {
      color: #17583a;
      text-decoration-color: currentColor;
    }

    .${MODE_TOGGLE_CLASS}:focus-visible,
    .${MODE_CONFIRM_CLASS}:focus-visible,
    .${MODE_CANCEL_CLASS}:focus-visible {
      outline: 2px solid #2f8a5f;
      outline-offset: 2px;
      border-radius: 4px;
    }

    .${MODE_CONFIRM_CLASS} {
      padding: 3px 11px;
      border: 0;
      border-radius: 999px;
      background: #1f6b47;
      color: #ffffff;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      transition: background-color 0.15s ease;
    }

    .${MODE_CONFIRM_CLASS}:hover {
      background: #17583a;
    }

    .${MODE_CONFIRM_CLASS}[disabled] {
      background: #c9d0cc;
      color: #4a5550;
      cursor: default;
    }

    .${MODE_HINT_CLASS} {
      flex-basis: 100%;
      color: #6b746f;
    }

    /* An excluded option: struck through on a pale market-green field. */
    .${MODE_SELECTED_ROW_CLASS} {
      border-radius: 6px;
      background: #e8efe9;
      text-decoration: line-through;
      text-decoration-color: #1f6b47;
    }

    html.bf-dark-mode .${MODE_TOGGLE_CLASS},
    html.bf-dark-mode .${MODE_CANCEL_CLASS} {
      color: #7fd3a8;
      text-decoration-color: #3a4540;
    }

    html.bf-dark-mode .${MODE_TOGGLE_CLASS}:hover,
    html.bf-dark-mode .${MODE_CANCEL_CLASS}:hover {
      color: #7fd3a8;
    }

    html.bf-dark-mode .${MODE_CONFIRM_CLASS} {
      background: #5cc08f;
      color: #0f1713;
    }

    html.bf-dark-mode .${MODE_HINT_CLASS} {
      color: #8e9993;
    }

    html.bf-dark-mode .${MODE_SELECTED_ROW_CLASS} {
      background: #1d2b24;
      text-decoration-color: #7fd3a8;
    }
  `;
    document.head.appendChild(style2);
  }
  function normalizeText2(value) {
    return (value || "").replace(/\s+/g, " ").trim();
  }
  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function getFacetItemId(checkbox) {
    if (!checkbox) return "";
    const dataId = checkbox.getAttribute("data-facet-item-id");
    if (dataId) return dataId;
    const value = checkbox.getAttribute("value") || "";
    return /^\d+$/.test(value) ? value : "";
  }
  function getFacetRowHighlightTarget(checkbox) {
    if (!checkbox) return null;
    const parent = checkbox.parentElement;
    if (parent?.querySelector("label")) {
      return parent;
    }
    const listItem = checkbox.closest("li");
    if (listItem) {
      const directRow = listItem.firstElementChild;
      if (directRow instanceof HTMLElement && directRow.children.length > 0) {
        return directRow;
      }
      return listItem;
    }
    return parent;
  }
  function getFacetTitleFromDialog(dialog) {
    const labelledBy = dialog?.getAttribute("aria-labelledby");
    if (labelledBy) {
      const titleEl = document.getElementById(labelledBy);
      if (titleEl) return normalizeText2(titleEl.textContent);
    }
    const heading = dialog?.querySelector("h2");
    return normalizeText2(heading?.textContent || "");
  }
  function getFacetTitleElementFromDialog(dialog) {
    const labelledBy = dialog?.getAttribute("aria-labelledby");
    if (labelledBy) {
      const titleEl = document.getElementById(labelledBy);
      if (titleEl) return titleEl;
    }
    return dialog?.querySelector("h2") || null;
  }
  function getFacetTitleFromSidebarSection(section) {
    if (!section) return "";
    const facetHeading = section.querySelector('[role="heading"][data-facet-id]');
    if (facetHeading) {
      const headingButton = facetHeading.querySelector("button[aria-controls]") || facetHeading.querySelector("button") || facetHeading;
      return normalizeText2(headingButton.textContent);
    }
    const headings = Array.from(section.querySelectorAll("h2"));
    if (headings.length === 1) {
      return normalizeText2(headings[0].textContent);
    }
    return "";
  }
  function getFacetTitleElementFromSidebarSection(section) {
    if (!section) return null;
    const facetHeading = section.querySelector('[role="heading"][data-facet-id]');
    if (facetHeading) return facetHeading;
    const headings = Array.from(section.querySelectorAll("h2"));
    return headings.length === 1 ? headings[0] : null;
  }
  function findSidebarFacetSection(checkbox) {
    let current = checkbox?.closest("li") || checkbox?.parentElement || null;
    while (current && current !== document.body) {
      const title = getFacetTitleFromSidebarSection(current);
      if (title && current.querySelector('[role="checkbox"]')) {
        return current;
      }
      current = current.parentElement;
    }
    return null;
  }
  function getFacetContext(checkbox) {
    if (!checkbox || checkbox.closest("#bol-filter-root")) return null;
    const dialog = checkbox.closest('[role="dialog"]');
    if (dialog) {
      const title2 = getFacetTitleFromDialog(dialog);
      if (!title2) return null;
      return {
        type: "dialog",
        title: title2,
        container: dialog
      };
    }
    if (checkbox.closest("main")) return null;
    const section = findSidebarFacetSection(checkbox);
    if (!section) return null;
    const title = getFacetTitleFromSidebarSection(section);
    if (!title) return null;
    return {
      type: "sidebar",
      title,
      container: section
    };
  }
  function getFacetKey(context) {
    return normalizeText2(context?.title || "").toLowerCase();
  }
  function getFacetControlAnchor(context) {
    if (!context) return null;
    if (context.type === "dialog") {
      return getFacetTitleElementFromDialog(context.container);
    }
    return getFacetTitleElementFromSidebarSection(context.container);
  }
  function getModeRowSignature({ isActive, excludedCount, busy }) {
    return `${isActive ? "active" : "idle"}:${excludedCount}:${busy ? "busy" : "ready"}`;
  }
  function findModeRowForContext(context) {
    const key = getFacetKey(context);
    if (!key || !context?.container) return null;
    return Array.from(context.container.querySelectorAll(`.${MODE_ROW_CLASS}`)).find((row) => row.dataset.bfFacetKey === key) || null;
  }
  function collectGroupItemIds(container) {
    return Array.from(container.querySelectorAll('[role="checkbox"]')).map(getFacetItemId).filter(Boolean);
  }
  function findMoreButton(section) {
    const buttons = Array.from(section.querySelectorAll("button"));
    return buttons.find((button) => normalizeText2(button.textContent) === "Meer") || null;
  }
  function waitForFacetDialog(title, timeoutMs = 1500) {
    const matcher = new RegExp(`^${escapeRegExp(title)}$`, "i");
    return new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
        const match = dialogs.find((dialog) => matcher.test(getFacetTitleFromDialog(dialog)));
        if (match) {
          resolve(match);
          return;
        }
        if (Date.now() - start >= timeoutMs) {
          resolve(null);
          return;
        }
        window.setTimeout(tick, 50);
      };
      tick();
    });
  }
  function waitForExpandedFacetSection(section, initialCount, timeoutMs = 1500) {
    return new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        const currentCount = collectGroupItemIds(section).length;
        const moreButton = findMoreButton(section);
        if (currentCount > initialCount || !moreButton) {
          resolve(currentCount > 0 ? section : null);
          return;
        }
        if (Date.now() - start >= timeoutMs) {
          resolve(null);
          return;
        }
        window.setTimeout(tick, 50);
      };
      tick();
    });
  }
  async function resolveGroupItemIds(context) {
    if (context.type === "dialog") {
      return collectGroupItemIds(context.container);
    }
    const moreButton = findMoreButton(context.container);
    if (!moreButton) {
      return collectGroupItemIds(context.container);
    }
    const initialCount = collectGroupItemIds(context.container).length;
    moreButton.click();
    const [dialog, expandedSection] = await Promise.all([
      waitForFacetDialog(context.title),
      waitForExpandedFacetSection(context.container, initialCount)
    ]);
    if (dialog) {
      return collectGroupItemIds(dialog);
    }
    if (expandedSection) {
      return collectGroupItemIds(expandedSection);
    }
    if (collectGroupItemIds(context.container).length > initialCount) {
      return collectGroupItemIds(context.container);
    }
    if (!findMoreButton(context.container)) {
      return collectGroupItemIds(context.container);
    }
    if (initialCount === 0) {
      return null;
    }
    return null;
  }
  function parseFilterTokens(search) {
    const rawSearch = (search || "").replace(/^\?/, "");
    const match = rawSearch.match(/(?:^|&)filter_N=([^&]*)/);
    if (!match || !match[1]) return [];
    return decodeURIComponent(match[1]).split("+").map((token) => token.trim()).filter(Boolean);
  }
  function buildNextUrl({ currentUrl, nextTokens }) {
    const url = new URL(currentUrl);
    const params = new URLSearchParams(url.search);
    params.delete("filter_N");
    params.delete("page");
    params.delete("bltgh");
    params.set("page", "1");
    const parts = [];
    if (nextTokens.length > 0) {
      parts.push(`filter_N=${nextTokens.join("+")}`);
    }
    params.forEach((value, key) => {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    });
    url.search = parts.length > 0 ? `?${parts.join("&")}` : "";
    return url.toString();
  }
  function computeNextTokens({ currentTokens, groupIds, excludedIds }) {
    const groupSet = new Set(groupIds);
    const excludedSet = new Set(excludedIds);
    const preserved = currentTokens.filter((token) => !groupSet.has(token));
    const inverted = groupIds.filter((token) => !excludedSet.has(token));
    return Array.from(/* @__PURE__ */ new Set([...preserved, ...inverted]));
  }
  function getCheckboxFromInteractionTarget(target) {
    if (!(target instanceof Element)) return null;
    const checkbox = target.closest('[role="checkbox"]');
    if (checkbox) return checkbox;
    if (target.closest("button, a, input, select, textarea")) return null;
    const row = target.closest("li");
    return row?.querySelector('[role="checkbox"]') || null;
  }
  function createInverseFacetFilter() {
    let busy = false;
    let activeFacetKey = "";
    let excludedIds = /* @__PURE__ */ new Set();
    let unwatch = null;
    const clearLegacyRowActions = () => {
      document.querySelectorAll(`.${LEGACY_ACTIONS_CLASS}`).forEach((node) => node.remove());
      document.querySelectorAll(`.${LEGACY_BUTTON_CLASS}, .${LEGACY_INFO_CLASS}`).forEach((node) => node.remove());
    };
    const clearModeRows = () => {
      document.querySelectorAll(`.${MODE_ROW_CLASS}`).forEach((node) => node.remove());
    };
    const clearSelectedRows = () => {
      document.querySelectorAll(`.${MODE_SELECTED_ROW_CLASS}`).forEach((node) => node.classList.remove(MODE_SELECTED_ROW_CLASS));
    };
    const resetActiveMode = () => {
      activeFacetKey = "";
      excludedIds = /* @__PURE__ */ new Set();
    };
    const navigateToInverseFacet = async ({ context, nextExcludedIds }) => {
      if (busy) return;
      if (!context) return;
      busy = true;
      try {
        const groupIds = await resolveGroupItemIds(context);
        const validExcludedIds = nextExcludedIds.filter((itemId) => groupIds?.includes(itemId));
        if (!groupIds || validExcludedIds.length === 0 || validExcludedIds.length >= groupIds.length) {
          return;
        }
        const currentTokens = parseFilterTokens(window.location.search);
        const nextTokens = computeNextTokens({ currentTokens, groupIds, excludedIds: validExcludedIds });
        const nextUrl = buildNextUrl({ currentUrl: window.location.href, nextTokens });
        window.location.assign(nextUrl);
      } finally {
        busy = false;
      }
    };
    const setActiveFacet = (key) => {
      if (activeFacetKey === key) {
        activeFacetKey = "";
        excludedIds = /* @__PURE__ */ new Set();
        return;
      }
      activeFacetKey = key;
      excludedIds = /* @__PURE__ */ new Set();
    };
    const renderModeControl = (context) => {
      const anchor = getFacetControlAnchor(context);
      if (!anchor || !anchor.parentElement) return;
      const key = getFacetKey(context);
      if (!key) return;
      const signature = getModeRowSignature({
        isActive: activeFacetKey === key,
        excludedCount: excludedIds.size,
        busy
      });
      let row = findModeRowForContext(context);
      if (!row) {
        row = document.createElement("div");
        row.className = MODE_ROW_CLASS;
        row.dataset.bfFacetKey = key;
      }
      if (anchor.nextElementSibling !== row) {
        anchor.insertAdjacentElement("afterend", row);
      }
      if (row.dataset.bfStateSignature === signature) {
        return;
      }
      row.dataset.bfStateSignature = signature;
      row.replaceChildren();
      if (activeFacetKey === key) {
        const confirmButton = document.createElement("button");
        confirmButton.type = "button";
        confirmButton.className = MODE_CONFIRM_CLASS;
        confirmButton.textContent = excludedIds.size > 0 ? `Bevestig (${excludedIds.size})` : "Bevestig";
        confirmButton.disabled = excludedIds.size === 0 || busy;
        confirmButton.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          const nextExcludedIds = Array.from(excludedIds);
          resetActiveMode();
          rescan();
          void navigateToInverseFacet({ context, nextExcludedIds });
        });
        row.appendChild(confirmButton);
        const cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.className = MODE_CANCEL_CLASS;
        cancelButton.textContent = "Annuleer";
        cancelButton.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          resetActiveMode();
          rescan();
        });
        row.appendChild(cancelButton);
        const hint = document.createElement("span");
        hint.className = MODE_HINT_CLASS;
        hint.textContent = excludedIds.size > 0 ? `${excludedIds.size} optie${excludedIds.size === 1 ? "" : "s"} wordt${excludedIds.size === 1 ? "" : "en"} uitgesloten. Kies meer, of bevestig.` : "Klik de opties aan die je wilt uitsluiten.";
        row.appendChild(hint);
      } else {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = MODE_TOGGLE_CLASS;
        toggle.textContent = "Alles behalve…";
        toggle.title = "GlazenBol: kies welke opties je juist níét wilt zien, dan selecteren we alle andere.";
        toggle.setAttribute("aria-label", toggle.title);
        toggle.setAttribute("aria-pressed", "false");
        toggle.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          setActiveFacet(key);
          rescan();
        });
        row.appendChild(toggle);
      }
    };
    const decorateSelectedRows = () => {
      clearSelectedRows();
      if (!activeFacetKey || excludedIds.size === 0) return;
      document.querySelectorAll('[role="checkbox"]').forEach((checkbox) => {
        const context = getFacetContext(checkbox);
        const itemId = getFacetItemId(checkbox);
        if (!context || getFacetKey(context) !== activeFacetKey || !excludedIds.has(itemId)) return;
        const row = getFacetRowHighlightTarget(checkbox);
        row?.classList.add(MODE_SELECTED_ROW_CLASS);
      });
    };
    const scan = () => {
      clearLegacyRowActions();
      clearSelectedRows();
      if (isBolHomepage()) {
        resetActiveMode();
        clearModeRows();
        return;
      }
      ensureInverseFacetStyles();
      const contexts = [];
      const seenContainers = /* @__PURE__ */ new Set();
      document.querySelectorAll('[role="checkbox"]').forEach((checkbox) => {
        const itemId = getFacetItemId(checkbox);
        const context = getFacetContext(checkbox);
        if (!itemId || !context) return;
        if (!seenContainers.has(context.container)) {
          seenContainers.add(context.container);
          contexts.push(context);
        }
      });
      const activeFacetStillVisible = contexts.some((context) => getFacetKey(context) === activeFacetKey);
      if (activeFacetKey && !activeFacetStillVisible) {
        resetActiveMode();
      }
      const visibleKeys = /* @__PURE__ */ new Set();
      contexts.forEach((context) => {
        visibleKeys.add(getFacetKey(context));
        renderModeControl(context);
      });
      document.querySelectorAll(`.${MODE_ROW_CLASS}`).forEach((row) => {
        if (!visibleKeys.has(row.dataset.bfFacetKey || "")) {
          row.remove();
        }
      });
      decorateSelectedRows();
    };
    const handleInverseInteraction = (event) => {
      if (!activeFacetKey || busy) return;
      const checkbox = getCheckboxFromInteractionTarget(event.target);
      if (!checkbox) return;
      const context = getFacetContext(checkbox);
      if (!context || getFacetKey(context) !== activeFacetKey) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const itemId = getFacetItemId(checkbox);
      if (!itemId) return;
      if (excludedIds.has(itemId)) {
        excludedIds.delete(itemId);
      } else {
        excludedIds.add(itemId);
      }
      rescan();
    };
    function rescan() {
      scan();
    }
    const { schedule: scheduleScan, clear: clearScan } = createDebouncedScanner(scan, TIMING.FILTER_SCAN_DEBOUNCE);
    const observe2 = () => {
      document.addEventListener("click", handleInverseInteraction, true);
      if (!unwatch) unwatch = watchDom(scheduleScan);
      scheduleScan();
    };
    const destroy = () => {
      document.removeEventListener("click", handleInverseInteraction, true);
      if (unwatch) unwatch();
      unwatch = null;
      clearScan();
      resetActiveMode();
      clearModeRows();
      clearSelectedRows();
      clearLegacyRowActions();
    };
    return {
      observe: observe2,
      destroy
    };
  }

  // src/glazenbol/src/content/ui/emptyPageToast.js
  var TOAST_ID = "bol-filter-bubble-notification";
  var DEFAULT_TIMEOUT_MS = 5e3;
  var hideTimer = null;
  function hideEmptyPageToast({ root } = {}) {
    const container = root || document.body;
    const toast = container.querySelector(`#${TOAST_ID}`);
    if (!toast) return;
    toast.classList.remove("visible");
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    window.setTimeout(() => {
      toast.remove();
    }, 240);
  }
  function showEmptyPageToast({ root, message, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
    if (!message) return;
    const container = root || document.body;
    let toast = container.querySelector(`#${TOAST_ID}`);
    if (!toast) {
      toast = createElement("div", {
        className: "bf-empty-toast",
        text: message,
        attrs: { id: TOAST_ID, role: "status" }
      });
      container.appendChild(toast);
    } else {
      toast.textContent = message;
    }
    toast.classList.remove("visible");
    void toast.offsetWidth;
    toast.classList.add("visible");
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    hideTimer = window.setTimeout(() => {
      toast.classList.remove("visible");
      window.setTimeout(() => {
        toast.remove();
      }, 240);
    }, timeoutMs);
  }

  // src/glazenbol/src/content/emptyPageMonitor.js
  var LISTING_ROOT_SELECTOR = '[data-bltgi*="ProductList"], [data-bltgh*="ProductList"], [data-test*="product"], [role="listitem"], article, li';
  var HIDDEN_ATTRS = [
    MERKLOOS_HIDDEN_ATTR,
    SPONSORED_HIDDEN_ATTR,
    GENERAL_AD_HIDDEN_ATTR,
    VERKOOP_DOOR_BOL_HIDDEN_ATTR,
    GOEDE_KEUZE_HIDDEN_ATTR,
    SELLER_BLOCK_HIDDEN_ATTR,
    BRAND_BLOCK_HIDDEN_ATTR
  ];
  var lastToastMessage = null;
  function isProductDetailPage() {
    return window.location.pathname.toLowerCase().includes("/p/");
  }
  function getListingRoots() {
    const listings = /* @__PURE__ */ new Set();
    document.querySelectorAll(PRODUCT_LINK_SELECTOR).forEach((link) => {
      const listing = findListingRoot(link);
      if (listing) listings.add(listing);
    });
    document.querySelectorAll(LISTING_ROOT_SELECTOR).forEach((el) => {
      if (el.matches('[data-test*="product"]') || el.querySelector(PRODUCT_LINK_SELECTOR)) {
        listings.add(findListingRoot(el) || el);
      }
    });
    HIDDEN_ATTRS.forEach((attr) => {
      document.querySelectorAll(`[${attr}="true"]`).forEach((el) => listings.add(el));
    });
    const listingsArray = Array.from(listings);
    return listingsArray.filter(
      (a) => !listingsArray.some((b) => a !== b && a.contains(b))
    );
  }
  function isHidden(listingEl) {
    const hasAttr = (el) => HIDDEN_ATTRS.some((attr) => el.getAttribute(attr) === "true");
    if (hasAttr(listingEl)) return true;
    if (listingEl.closest) {
      for (const attr of HIDDEN_ATTRS) {
        if (listingEl.closest(`[${attr}="true"]`)) return true;
      }
    }
    if (listingEl.querySelector) {
      for (const attr of HIDDEN_ATTRS) {
        if (listingEl.querySelector(`[${attr}="true"]`)) return true;
      }
    }
    return false;
  }
  function checkForEmptyPage({ root }) {
    if (isProductDetailPage()) {
      lastToastMessage = null;
      hideEmptyPageToast({ root });
      return;
    }
    const listings = getListingRoots().filter(
      (listing) => Boolean(listing.querySelector && listing.querySelector(PRODUCT_LINK_SELECTOR))
    );
    let message = null;
    if (!listings.length) {
      message = "Geen resultaten gevonden.";
    } else {
      const visibleListings = listings.filter((listing) => !isHidden(listing));
      const hiddenCount = listings.length - visibleListings.length;
      if (visibleListings.length === 0) {
        message = hiddenCount > 0 ? "Geen resultaten! Met de huidige filters staan er op deze pagina geen producten. Pas je filters aan of ga verder." : "Geen resultaten gevonden.";
      } else if (visibleListings.length < 5) {
        const remaining = visibleListings.length;
        const resultLabel = remaining === 1 ? "resultaat" : "resultaten";
        message = hiddenCount > 0 ? `Nog ${remaining} ${resultLabel} over (${hiddenCount} ${hiddenCount === 1 ? "product" : "producten"} verborgen).` : `Nog ${remaining} ${resultLabel} over.`;
      }
    }
    if (!message) {
      lastToastMessage = null;
      hideEmptyPageToast({ root });
      return;
    }
    if (message === lastToastMessage) return;
    lastToastMessage = message;
    showEmptyPageToast({ root, message });
  }
  function createEmptyPageMonitor({ root } = {}) {
    const { schedule, clear } = createDebouncedScanner(
      () => checkForEmptyPage({ root }),
      TIMING.EMPTY_PAGE_CHECK_DELAY
    );
    let stopObserver2 = null;
    const observe2 = () => {
      if (stopObserver2) return;
      stopObserver2 = observe(document.documentElement, () => schedule(), {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: HIDDEN_ATTRS
      });
    };
    const destroy = () => {
      if (stopObserver2) stopObserver2();
      stopObserver2 = null;
      clear();
    };
    return {
      observe: observe2,
      scheduleCheck: schedule,
      destroy
    };
  }

  // src/glazenbol/src/content/utils/hiddenStats.js
  var STAT_ATTRS = {
    "filter-merkloos": MERKLOOS_HIDDEN_ATTR,
    "filter-gesponsord": SPONSORED_HIDDEN_ATTR,
    "filter-general-ads": GENERAL_AD_HIDDEN_ATTR,
    "filter-goede-keuze": GOEDE_KEUZE_HIDDEN_ATTR,
    "filter-verkoop-door-bol": VERKOOP_DOOR_BOL_HIDDEN_ATTR,
    sellers: SELLER_BLOCK_HIDDEN_ATTR,
    brands: BRAND_BLOCK_HIDDEN_ATTR
  };
  var ALL_ATTRS = Object.values(STAT_ATTRS);
  var ANY_SELECTOR = ALL_ATTRS.map((attr) => `[${attr}="true"]`).join(", ");
  function collect() {
    const counts = {};
    const keys = Object.keys(STAT_ATTRS);
    keys.forEach((key) => {
      counts[key] = 0;
    });
    const hidden = document.querySelectorAll(ANY_SELECTOR);
    hidden.forEach((el) => {
      const key = keys.find((k) => el.getAttribute(STAT_ATTRS[k]) === "true");
      if (key) counts[key] += 1;
    });
    return { counts, total: hidden.length };
  }
  function watchHiddenStats(onChange) {
    let timer = null;
    let last = "";
    const run = () => {
      timer = null;
      const stats = collect();
      const signature = JSON.stringify(stats);
      if (signature === last) return;
      last = signature;
      onChange(stats);
    };
    const schedule = () => {
      if (timer) return;
      timer = window.setTimeout(run, 150);
    };
    const stopObserver2 = observe(document.documentElement, schedule, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ALL_ATTRS
    });
    schedule();
    return () => {
      stopObserver2();
      if (timer) window.clearTimeout(timer);
    };
  }

  // src/glazenbol/src/content/main.js
  var ROOT_ID = "bol-filter-root";
  var GLOBAL_INIT_KEY = "__glazenbolContentInit";
  var initialized = false;
  var host = null;
  var rootObserver = null;
  var hostAttachTimer = null;
  var syncCollapsedState = null;
  var currentCollapsed = false;
  var uiReady = false;
  var hasReactRootFlag = (node) => {
    if (!node) return false;
    return Object.getOwnPropertyNames(node).some((key) => key.startsWith("__reactFiber$") || key.startsWith("__reactContainer$"));
  };
  var waitForHydration = async () => {
    const maxAttempts = 20;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (hasReactRootFlag(document.documentElement) || hasReactRootFlag(document.body)) {
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return false;
  };
  var revealHost = () => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (!host) return;
        host.setAttribute("data-bf-ready", "true");
        host.style.visibility = "visible";
        host.style.pointerEvents = "";
      });
    });
  };
  var ensureHostAttached = ({ forceReveal = false } = {}) => {
    if (!host) return;
    const parent = document.body || document.documentElement;
    if (!parent) return;
    const needsAttach = !host.isConnected || host.parentElement !== parent;
    if (needsAttach) {
      host.setAttribute("data-bf-ready", "false");
      host.style.visibility = "hidden";
      host.style.pointerEvents = "none";
      parent.appendChild(host);
    }
    if (uiReady && typeof syncCollapsedState === "function" && needsAttach) {
      syncCollapsedState();
    }
    if (uiReady && (needsAttach || forceReveal)) {
      revealHost();
    }
  };
  var scheduleHostAttach = () => {
    if (hostAttachTimer) return;
    hostAttachTimer = window.setTimeout(() => {
      hostAttachTimer = null;
      ensureHostAttached();
    }, 0);
  };
  var startRootObserver = () => {
    if (rootObserver) return;
    rootObserver = observe(document.documentElement, scheduleHostAttach);
  };
  var mergeToggles = (defaults, persisted) => defaults.map((toggle) => {
    if (persisted && Object.prototype.hasOwnProperty.call(persisted, toggle.id)) {
      return { ...toggle, enabled: Boolean(persisted[toggle.id]) };
    }
    return { ...toggle };
  });
  var normalizeSortPreference = (value) => {
    const allowed = new Set(SORT_OPTIONS.map((option) => option.value));
    return allowed.has(value) ? value : "";
  };
  var persistToggleState = (list) => {
    const state = {};
    list.forEach((toggle) => {
      state[toggle.id] = Boolean(toggle.enabled);
    });
    return storageSet({ [TOGGLE_STATE_KEY]: state });
  };
  var persistKey = (key, value) => storageSet({ [key]: value });
  var SORT_OPTION_VALUES = new Set(
    SORT_OPTIONS.map((option) => option.value).filter(Boolean)
  );
  var getSortLabelText = (select) => {
    const label = select.getAttribute("label");
    if (label) return label;
    const ariaLabel = select.getAttribute("aria-label");
    if (ariaLabel) return ariaLabel;
    const labelledBy = select.getAttribute("aria-labelledby");
    if (labelledBy) {
      const labelEl = document.getElementById(labelledBy);
      if (labelEl && labelEl.textContent) return labelEl.textContent.trim();
    }
    if (select.id) {
      const labelEl = document.querySelector(`label[for="${select.id}"]`);
      if (labelEl && labelEl.textContent) return labelEl.textContent.trim();
    }
    return "";
  };
  var isSortSelect = (select) => {
    if (!select.options || select.options.length === 0) return false;
    const optionValues = Array.from(select.options).map((option) => option.value);
    const matches = optionValues.filter((value) => SORT_OPTION_VALUES.has(value));
    if (matches.length < 2) return false;
    return matches.includes("RELEVANCE") || matches.includes("POPULARITY");
  };
  var findSortSelect = () => {
    const selects = Array.from(document.querySelectorAll("select"));
    const labeled = selects.find((select) => /sort/i.test(getSortLabelText(select)));
    if (labeled) return labeled;
    return selects.find((select) => isSortSelect(select));
  };
  var applySortPreference = (preference) => {
    if (!preference) return false;
    const select = findSortSelect();
    if (!select) return false;
    if (select.value === preference) return true;
    select.value = preference;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  };
  var scheduleSortPreference = (preference) => {
    if (!preference) return;
    let attempts = 0;
    const maxAttempts = 20;
    const attempt = () => {
      if (applySortPreference(preference)) return;
      attempts += 1;
      if (attempts < maxAttempts) {
        setTimeout(attempt, TIMING.SORT_RETRY_DELAY);
      }
    };
    attempt();
  };
  async function init() {
    if (initialized) return;
    if (window[GLOBAL_INIT_KEY]) {
      return;
    }
    window[GLOBAL_INIT_KEY] = true;
    initialized = true;
    await waitForHydration();
    const existing = document.getElementById(ROOT_ID);
    if (existing) {
      existing.remove();
    }
    host = document.createElement("div");
    host.id = ROOT_ID;
    host.setAttribute("data-bf-ready", "false");
    host.style.visibility = "hidden";
    host.style.pointerEvents = "none";
    const shadow = host.attachShadow({ mode: "open" });
    addStyle(panel_default, shadow);
    ensureHostAttached();
    startRootObserver();
    const welcomeOverlay = createWelcomeOverlay();
    const currentVersion = EXTENSION_VERSION;
    const updateOverlay = createUpdateOverlay({
      version: currentVersion,
      intro: "Een nieuw, rustiger paneel, en GlazenBol is bijgewerkt voor het huidige bol.com.",
      highlights: [
        "Het paneel laat nu per filter zien hoeveel producten het op deze pagina heeft weggehaald.",
        "De Blokkeer-knoppen verschijnen pas als je met je muis over een product gaat.",
        "Gesponsorde carrousels tussen de zoekresultaten worden weer verborgen.",
        "De Blokkeer-knop bij verkopers staat er nu één keer, met de juiste naam.",
        "GlazenBol werkt veel zuiniger en maakt bol.com niet meer trager.",
        "Een geblokkeerde verkoper of merk verbergt nooit meer de productpagina zelf."
      ],
      note: "Toont bol op een pagina geen Goede Keuze-labels? Dan laat dat filter alles staan."
    });
    let saving = false;
    const early = [];
    let takeOver = (changes) => early.push(changes);
    onStorageChanged((changes, area2, { remote }) => remote && takeOver(changes));
    const persistedToggles = await loadStorageValue(TOGGLE_STATE_KEY) || {};
    const persistedSortPreference = normalizeSortPreference(await loadStorageValue(SORT_PREFERENCE_KEY) || "");
    const rawBlockedSellers = await loadStorageValue(BLOCKED_SELLERS_KEY) || [];
    const persistedBlockedSellers = Array.isArray(rawBlockedSellers) ? rawBlockedSellers.filter((s) => typeof s === "string") : [];
    const rawBlockedBrands = await loadStorageValue(BLOCKED_BRANDS_KEY) || [];
    const persistedBlockedBrands = Array.isArray(rawBlockedBrands) ? rawBlockedBrands.filter((b) => typeof b === "string") : [];
    const welcomeSeen = Boolean(await loadStorageValue(WELCOME_SEEN_KEY));
    const updateSeenVersion = await loadStorageValue(UPDATE_SEEN_VERSION_KEY) || "";
    const persistedPanelCollapsed = Boolean(await loadStorageValue(PANEL_COLLAPSED_KEY));
    const persistedDarkMode = Boolean(await loadStorageValue(DARK_MODE_KEY));
    const rawPanelView = await loadStorageValue(PANEL_VIEW_KEY) || "main";
    const validViews = ["main", "settings", "blocked-sellers", "blocked-brands"];
    const persistedPanelView = validViews.includes(rawPanelView) ? rawPanelView : "main";
    const store = createToggleStore(mergeToggles(DEFAULT_TOGGLES, persistedToggles));
    const blockedSellerStore = createBlockedSellerStore(persistedBlockedSellers);
    const blockedBrandStore = createBlockedBrandStore(persistedBlockedBrands);
    const filters = {
      "filter-merkloos": createMerkloosFilter(),
      "filter-gesponsord": createGesponsordFilter(),
      "filter-general-ads": createGeneralAdsFilter(),
      "filter-goede-keuze": createGoedeKeuzeFilter(),
      "filter-verkoop-door-bol": createVerkoopDoorBolFilter(),
      "filter-seller-block": createSellerBlockFilter({ store: blockedSellerStore }),
      "filter-brand-block": createBrandBlockFilter({ store: blockedBrandStore }),
      "filter-inverse-facet": createInverseFacetFilter()
    };
    const emptyPageMonitor = createEmptyPageMonitor({ root: shadow });
    const setTheme = (dark) => host.setAttribute("data-theme", dark ? "dark" : "light");
    setTheme(persistedDarkMode);
    const setCollapsed = (isCollapsed, { persist = true } = {}) => {
      const collapsed = Boolean(isCollapsed);
      currentCollapsed = collapsed;
      panel.setVisible(!collapsed);
      floatingButton.setVisible(collapsed);
      if (persist) {
        persistKey(PANEL_COLLAPSED_KEY, collapsed);
      }
    };
    syncCollapsedState = () => setCollapsed(currentCollapsed, { persist: false });
    const panel = createPanel({
      store,
      blockedSellerStore,
      blockedBrandStore,
      sortOptions: SORT_OPTIONS,
      sortValue: persistedSortPreference,
      onSortChange: (value) => {
        const normalized = normalizeSortPreference(value);
        persistKey(SORT_PREFERENCE_KEY, normalized);
        scheduleSortPreference(normalized);
      },
      onCollapse: () => setCollapsed(true),
      onHelp: () => welcomeOverlay.show(),
      darkModeEnabled: persistedDarkMode,
      onDarkModeChange: (enabled) => {
        setTheme(enabled);
        persistKey(DARK_MODE_KEY, enabled);
      },
      currentView: persistedPanelView,
      onViewChange: (view) => {
        if (saving) persistKey(PANEL_VIEW_KEY, view);
      }
    });
    const floatingButton = createFloatingButton({
      label: EXTENSION_NAME,
      onExpand: () => setCollapsed(false)
    });
    watchHiddenStats((stats) => {
      panel.setStats(stats);
      floatingButton.setCount(stats.total);
    });
    setCollapsed(persistedPanelCollapsed, { persist: false });
    shadow.append(
      panel.element,
      floatingButton.element,
      panel.tooltipElement,
      welcomeOverlay.element,
      updateOverlay.element
    );
    uiReady = true;
    ensureHostAttached({ forceReveal: true });
    Object.values(filters).forEach((filter) => filter.observe());
    emptyPageMonitor.observe();
    emptyPageMonitor.scheduleCheck();
    store.subscribe((list) => {
      const activeState = {};
      list.forEach((toggle) => {
        const filter = filters[toggle.id];
        if (filter && typeof filter.setEnabled === "function") {
          filter.setEnabled(Boolean(toggle.enabled));
        }
        activeState[toggle.id] = toggle.enabled;
      });
      if (saving) persistToggleState(list);
      emptyPageMonitor.scheduleCheck();
    });
    blockedSellerStore.subscribe(({ sellers }) => {
      if (saving) persistKey(BLOCKED_SELLERS_KEY, sellers);
      emptyPageMonitor.scheduleCheck();
    });
    blockedBrandStore.subscribe(({ brands }) => {
      if (saving) persistKey(BLOCKED_BRANDS_KEY, brands);
      emptyPageMonitor.scheduleCheck();
    });
    takeOver = (changes) => {
      const apply = (key, use) => changes[key] && use(changes[key].newValue);
      saving = false;
      apply(TOGGLE_STATE_KEY, (state) => store.replace(mergeToggles(DEFAULT_TOGGLES, state)));
      apply(BLOCKED_SELLERS_KEY, blockedSellerStore.replace);
      apply(BLOCKED_BRANDS_KEY, blockedBrandStore.replace);
      apply(DARK_MODE_KEY, (enabled) => {
        setTheme(enabled);
        panel.setDarkMode(Boolean(enabled));
      });
      saving = true;
    };
    early.forEach(takeOver);
    saving = true;
    scheduleSortPreference(persistedSortPreference);
    if (!welcomeSeen) {
      persistKey(WELCOME_SEEN_KEY, true);
      if (currentVersion) {
        persistKey(UPDATE_SEEN_VERSION_KEY, currentVersion);
      }
      welcomeOverlay.show();
    } else if (currentVersion && updateSeenVersion !== currentVersion) {
      persistKey(UPDATE_SEEN_VERSION_KEY, currentVersion);
      updateOverlay.show();
    }
  }
  function startPanel() {
    const start = () => init().catch((err) => console.error("GlazenBol failed to load", err));
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
      start();
    }
  }

  // src/glazenbol/src/content/styles/site-fixes.css
  var site_fixes_default = '/* Hide the bol.com app download banner that blocks the top of the page. */\n[role="dialog"][aria-labelledby="app-banner-title"][aria-describedby="app-banner-desc"] {\n  display: none !important;\n}\n';

  // src/glazenbol/src/content/siteFixes.js
  function startSiteFixes() {
    addStyle(site_fixes_default);
  }

  // src/glazenbol/src/content/styles/dark-mode.css
  var dark_mode_default = `/* Dark Mode Wrapper */
html.bf-dark-mode body {
  background-color: #121212 !important;
  color: #e0e0e0 !important;
}

html.bf-dark-mode header,
html.bf-dark-mode footer,
html.bf-dark-mode .ui-header,
html.bf-dark-mode .ui-footer {
  background-color: #1a1a1a !important;
  border-color: #333 !important;
}

/* Links */
html.bf-dark-mode a {
  color: #64b5f6 !important;
}

/* Cards / Content Boxes */
html.bf-dark-mode .product-item,
html.bf-dark-mode .product-card,
html.bf-dark-mode .card,
html.bf-dark-mode .white-bg {
  background-color: #1e1e1e !important;
  border-color: #333 !important;
  color: #e0e0e0 !important;
}

/* Form Inputs */
html.bf-dark-mode input,
html.bf-dark-mode select,
html.bf-dark-mode textarea {
  background-color: #2d2d2d !important;
  color: #fff !important;
  border-color: #444 !important;
}

/* Floating labels often use bg-neutral-background-input; keep them dark */
html.bf-dark-mode label[class*="bg-neutral-background-input"],
html.bf-dark-mode span[class*="bg-neutral-background-input"],
html.bf-dark-mode div[class*="bg-neutral-background-input"] {
  background-color: #2d2d2d !important;
  border-color: #444 !important;
}

/* Quick category buttons and similar input-styled buttons */
html.bf-dark-mode button[class*="bg-neutral-background-input"] {
  background-color: #2b2b2b !important;
  border-color: #444 !important;
  color: #e6e6e6 !important;
}

html.bf-dark-mode button[class*="bg-neutral-background-input"]:hover,
html.bf-dark-mode button[class*="bg-neutral-background-input"]:focus-visible {
  background-color: #333 !important;
  border-color: #666 !important;
  color: #ffffff !important;
}

html.bf-dark-mode button[class*="bg-neutral-background-input"]:active {
  background-color: #262626 !important;
  border-color: #555 !important;
}

html.bf-dark-mode button[class*="bg-neutral-background-input"] span {
  color: inherit !important;
}

/* Common Bol.com background utility classes overrides (best guess, generic) */
html.bf-dark-mode [class*="bg-white"] {
  background-color: #1e1e1e !important;
}

html.bf-dark-mode [class*="bg-light"] {
  background-color: #121212 !important;
}

/* Headings */
html.bf-dark-mode h1,
html.bf-dark-mode h2,
html.bf-dark-mode h3,
html.bf-dark-mode h4,
html.bf-dark-mode h5,
html.bf-dark-mode h6,
html.bf-dark-mode .heading {
  color: #fff !important;
}

/* SVGs/Icons - Invert logic for black icons */
html.bf-dark-mode svg {
  filter: invert(0.8) hue-rotate(180deg);
}

/* Images opacity slightly lower to reduce glare */
html.bf-dark-mode img {
  opacity: 0.9;
}

/* Campaign banners (Contentstack) often include text; keep images full opacity */
html.bf-dark-mode [data-bltgi] img {
  opacity: 1 !important;
}

/* Ensure over-image banner text is fully readable */
html.bf-dark-mode [data-bltgi] p,
html.bf-dark-mode [data-bltgi] b {
  color: #fff !important;
  opacity: 1 !important;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6) !important;
}

/* Fix: Zoomed product image container stays white in dark mode */
html.bf-dark-mode [data-testid="content"][data-bltgi],
html.bf-dark-mode [data-testid^="current-zoom-image-"] {
  background-color: #0f1114 !important;
}

/* Fixed: Brand cards images with -z-10 were getting hidden by dark background */
html.bf-dark-mode img[class*="-z-10"],
html.bf-dark-mode .-z-10 {
  z-index: 0 !important;
}

/* Fixed: Utility classes forcing black text on dark background */
html.bf-dark-mode [class*="text-neutral-text-high"],
html.bf-dark-mode [class*="text-brand-text-high"],
html.bf-dark-mode .text-neutral-text-high,
html.bf-dark-mode .text-brand-text-high {
  color: #e0e0e0 !important;
}

/* Ensure interactive link-style text stays readable */
html.bf-dark-mode [class*="text-neutral-text-interactive-default"],
html.bf-dark-mode [class*="text-brand-text-interactive-active"] {
  color: #8ec5ff !important;
}

/* Fixed: Header Improvements */
html.bf-dark-mode .bg-brand-background-high {
  background-color: #151515 !important;
  /* Slightly darker than generic header for brand feel */
}

/* Fix USP Bar & Nav Bar Backgrounds (white strips) */
html.bf-dark-mode .bg-neutral-background-low,
html.bf-dark-mode .lg\\:bg-neutral-background-low {
  background-color: #1e1e1e !important;
}

html.bf-dark-mode .border-neutral-border-low {
  border-color: #333 !important;
}

/* Fix Search Input Rounding & Style */
html.bf-dark-mode [role="search"] .bg-neutral-background-input:not(input):not(select):not(textarea) {
  background-color: #2d2d2d !important;
  border-radius: 9999px !important;
  /* Force rounding */
  border: 1px solid #444 !important;
}


html.bf-dark-mode #searchfor {
  background-color: transparent !important;
  /* Let container rounded bg show through */
  color: #fff !important;
}


/* Fix: Restore desktop transparency for elements causing "dark blocks" (like search wrapper) */
@media (min-width: 1024px) {
  html.bf-dark-mode [class*="lg:bg-transparent"] {
    background-color: transparent !important;
  }
}

/* Fix: Neutral background container (e.g., View Mode button) */
html.bf-dark-mode .bg-neutral-background-container {
  background-color: #2d2d2d !important;
  /* Slightly lighter than page bg to stand out as button */
  color: #e0e0e0 !important;
}

html.bf-dark-mode .text-brand-text-interactive-default {
  color: #64b5f6 !important;
  /* Light blue for interactive elements */
}


/* ========================================= */
/* SPECIFIC PAGE FIXES (Product Page, etc.)  */
/* ========================================= */

/* 1. Search Bar Container Fixes */
html.bf-dark-mode .wsp-search-form__input,
html.bf-dark-mode .wsp-search__input,
html.bf-dark-mode form[action*="/zoeken"] {
  background-color: #2d2d2d !important;
  border-color: #444 !important;
  color: #fff !important;
}

/* Ensure the input element itself is transparent so container color shows, or matches */
html.bf-dark-mode input#searchfor {
  background-color: transparent !important;
  color: #fff !important;
}

/* Search Suggestions / History items */
html.bf-dark-mode [role="option"] {
  background-color: transparent !important;
  /* Inherit from container */
  color: #e0e0e0 !important;
}

html.bf-dark-mode [role="option"]:hover,
html.bf-dark-mode [role="option"][aria-selected="true"],
html.bf-dark-mode [role="option"].is-active {
  background-color: #3d3d3d !important;
  cursor: pointer;
}

/* 2. "Terug" (Back) Button Fixes */
html.bf-dark-mode .wsp-sub-nav__link--back,
html.bf-dark-mode .breadcrumbs__link,
html.bf-dark-mode a[data-test="breadcrumb"] {
  background-color: transparent !important;
  color: #81d4fa !important;
  /* Light Blue for visibility */
}

/* If the back button is a standalone card/button */
html.bf-dark-mode .ui-btn--secondary {
  background-color: #333 !important;
  color: #fff !important;
  border-color: #555 !important;
}

/* 3. Product Description "Show more" Gradient Fix */
/* The fade effect usually uses a gradient from transparent to white */
html.bf-dark-mode .show-more__fade,
html.bf-dark-mode .js_show-more-button,
html.bf-dark-mode [class*="show-more__fade"] {
  background: linear-gradient(to bottom, rgba(18, 18, 18, 0), #121212) !important;
}

/* The container of the "toon meer" button might need a dark bg if it's separate */
html.bf-dark-mode .show-more-button {
  background-color: #333 !important;
  color: #fff !important;
  border-color: #555 !important;
}

/* 4. Specifications Table (Algemene kenmerken) Fixes */
/* Overriding alternating row colors */
html.bf-dark-mode .specs__row,
html.bf-dark-mode .specs__item,
html.bf-dark-mode dl.specs {
  background-color: transparent !important;
  color: #e0e0e0 !important;
}

/* Frequently, rows have inline styles or specific generic classes for grey bg */
/* We target standard list items or definition lists in the specs area */
html.bf-dark-mode .specs__row:nth-child(odd),
html.bf-dark-mode .specs__row:nth-child(even) {
  background-color: transparent !important;
}

/* If there is a "highlighted" row style */
html.bf-dark-mode [class*="bg-light"] {
  background-color: #1e1e1e !important;
}

/* Fix specific table cell backgrounds if they exist */
html.bf-dark-mode dt,
html.bf-dark-mode dd {
  background-color: transparent !important;
  color: #cfcfcf !important;
}

/* 4b. Productspecificaties (new PDP specs layout) */
html.bf-dark-mode section[data-testid="productspecification"] {
  background-color: transparent !important;
  color: #d9d9d9 !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [data-testid="collapsible-content"] {
  background-color: transparent !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [class*="bg-neutral-background-medium"] {
  background-color: #1f1f1f !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [class*="bg-neutral-background-low"] {
  background-color: #151515 !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [data-testid="data_table"] > .contents > div:nth-child(odd) > div > div {
  background-color: #1f1f1f !important;
  color: #e6e6e6 !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [data-testid="data_table"] > .contents > div:nth-child(even) > div > div {
  background-color: #151515 !important;
  color: #e6e6e6 !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [data-testid="data_table"] > .contents > div > div * {
  color: #e6e6e6 !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [data-testid="data_table"] > .contents {
  background-color: #121212 !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [data-testid="data_table"] > .contents > div:nth-child(odd),
html.bf-dark-mode section[data-testid="productspecification"] [data-testid="data_table"] > .contents > div:nth-child(odd) > div {
  background-color: #1f1f1f !important;
  border-color: #2a2a2a !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [data-testid="data_table"] > .contents > div:nth-child(even),
html.bf-dark-mode section[data-testid="productspecification"] [data-testid="data_table"] > .contents > div:nth-child(even) > div {
  background-color: #151515 !important;
  border-color: #2a2a2a !important;
}

html.bf-dark-mode section[data-testid="productspecification"] .bg-neutral-background-input,
html.bf-dark-mode section[data-testid="productspecification"] [class*="bg-neutral-background-input"] {
  background-color: #202020 !important;
  border-color: #3a3a3a !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [role="search"] {
  border-color: #3a3a3a !important;
}

html.bf-dark-mode section[data-testid="productspecification"] input,
html.bf-dark-mode section[data-testid="productspecification"] select,
html.bf-dark-mode section[data-testid="productspecification"] textarea {
  background-color: transparent !important;
  color: #e6e6e6 !important;
}

html.bf-dark-mode section[data-testid="productspecification"] input::placeholder,
html.bf-dark-mode section[data-testid="productspecification"] textarea::placeholder {
  color: #9aa0a6 !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [class*="text-neutral-text-medium"] {
  color: #bdbdbd !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [class*="text-neutral-text-interactive-default"],
html.bf-dark-mode section[data-testid="productspecification"] a {
  color: #8ec5ff !important;
}

html.bf-dark-mode section[data-testid="productspecification"] [class*="border-neutral-border"],
html.bf-dark-mode section[data-testid="productspecification"] [class*="border-brand-border"] {
  border-color: #333 !important;
}

/* 5. Generic "White" Block Fixes in Content */
/* Identify containers that are explicitly white */
html.bf-dark-mode .bg-white,
html.bf-dark-mode .white-bg {
  background-color: #1e1e1e !important;
  color: #e0e0e0 !important;
}

/* 6. Header & Navigation Fixes */
html.bf-dark-mode .usp-banner,
html.bf-dark-mode .wsp-offcanvas--main-menu,
html.bf-dark-mode .wsp-main-nav__ghost,
html.bf-dark-mode .wsp-category-nav-ab-sub-panel,
html.bf-dark-mode .wsp-header__bottom-nav,
html.bf-dark-mode .wsp-sub-nav,
html.bf-dark-mode .wsp-main-nav-panel,
html.bf-dark-mode .wsp-main-nav-content,
html.bf-dark-mode .wsp-main-nav-constrain,
html.bf-dark-mode [class*="wsp-main-nav-panel"],
html.bf-dark-mode wsp-main-nav-offcanvas,
html.bf-dark-mode wsp-main-nav-category-ab {
  background-color: #1a1a1a !important;
  color: #e0e0e0 !important;
  border-color: #333 !important;
}

/* Ensure secondary nav links are visible */
html.bf-dark-mode .wsp-main-nav__link,
html.bf-dark-mode .wsp-nav-link,
html.bf-dark-mode .wsp-sub-nav__link,
html.bf-dark-mode .wsp-category-nav-ab__link,
html.bf-dark-mode .wsp-category-nav__link {
  color: #e0e0e0 !important;
}

/* Hover states for nav links */
html.bf-dark-mode .wsp-main-nav__link:hover,
html.bf-dark-mode .wsp-nav-link:hover,
html.bf-dark-mode .wsp-sub-nav__link:hover,
html.bf-dark-mode .wsp-category-nav-ab__link:hover,
html.bf-dark-mode .wsp-category-nav__link:hover {
  background-color: #333 !important;
  color: #fff !important;
}

/* 7. Refined "Terug" (Back) Button */
/* Targeting specific structure provided by user */
html.bf-dark-mode .c-btn-tertiary--large,
html.bf-dark-mode .po_breadcrumb_back a,
html.bf-dark-mode .po_breadcrumb_back {
  background-color: transparent !important;
  color: #81d4fa !important;
  border-color: transparent !important;
}

/* Ensure the breadcrumb container itself is transparent */
html.bf-dark-mode .fluid-grid.fluid-grid--middle.u-pb--xs\\@screen-large-up {
  background-color: transparent !important;
}

/* Fix SVG icon fill in back button */
html.bf-dark-mode .po_breadcrumb_back svg,
html.bf-dark-mode .c-btn-tertiary--large svg {
  fill: #81d4fa !important;
}

/* Ensure breadcrumb home icon is visible */
html.bf-dark-mode .breadcrumbs__link svg {
  fill: #81d4fa !important;
}

/* 8. Feature List (Variant Picker) Fixes */
html.bf-dark-mode .feature-list,
html.bf-dark-mode .feature-list__item,
html.bf-dark-mode .feature-list__options {
  background-color: #1e1e1e !important;
  color: #e0e0e0 !important;
  border-color: #333 !important;
}

html.bf-dark-mode .feature-list__text,
html.bf-dark-mode .feature-list__row-item {
  color: #e0e0e0 !important;
}

html.bf-dark-mode .feature-list__item--current,
html.bf-dark-mode .feature-list__item.is-selected {
  background-color: #333 !important;
  border-color: #64b5f6 !important;
}

html.bf-dark-mode .feature-list__disabled {
  color: #777 !important;
}

html.bf-dark-mode .feature-list__warning {
  color: #ffb74d !important;
  /* Orange/Warning color */
}

/* Fix: Uitsmijter (Customer Service bottom section) */
html.bf-dark-mode .h-bg-color-brand-module,
html.bf-dark-mode .kis-uitsmijter {
  background-color: #1a1a1a !important;
  color: #e0e0e0 !important;
}

/* Fix: SVG backgrounds in Uitsmijter */
html.bf-dark-mode .kis-uitsmijter .color-bg {
  fill: #333 !important;
}

/* Fix: Neutral background medium-low (Discount banners, etc.) */
html.bf-dark-mode .bg-neutral-background-medium-low,
html.bf-dark-mode .md\\:bg-neutral-background-medium-low,
html.bf-dark-mode [class*="bg-neutral-background-medium"]:not([class*="bg-neutral-background-medium/"]) {
  background-color: #1e1e1e !important;
}

/* Glass/alpha medium backgrounds (e.g., brand tiles) need darker overlay */
html.bf-dark-mode [class*="bg-neutral-background-medium/"] {
  background-color: rgba(12, 12, 12, 0.78) !important;
  color: #e0e0e0 !important;
}

/* Ensure overlay chips sit above banner images when -z-10 is reset */
html.bf-dark-mode [data-bltgi] [class*="bg-neutral-background-medium/"] {
  position: relative;
  z-index: 1 !important;
}

/* Fix: Product images turning black due to mix-blend-mode: darken */
html.bf-dark-mode img,
html.bf-dark-mode .mix-blend-darken {
  mix-blend-mode: normal !important;
}

/* ========================================= */
/* 9. BADGES & LABELS                        */
/* ========================================= */

/* "Goede Keuze" (Green - accent3) */
html.bf-dark-mode .bg-accent3-background-low {
  background-color: #064e3b !important;
  /* Dark emerald background */
  border: 1px solid #065f46 !important;
}

/* "Bestseller / Promotional" (Yellow/Orange - accent1) */
html.bf-dark-mode .bg-accent1-background-low {
  background-color: #451a03 !important;
  /* Dark orange/brown */
  border: 1px solid #78350f !important;
}

/* "Brand / Secondary" (Blue - accent2) */
html.bf-dark-mode .bg-accent2-background-low {
  background-color: #1e3a8a !important;
  /* Dark blue */
  border: 1px solid #1e40af !important;
}

/* Ensure the text inside all accent badges is legible and themed */
html.bf-dark-mode .bg-accent1-background-low .text-brand-text-high {
  color: #fbbf24 !important;
}

html.bf-dark-mode .bg-accent2-background-low .text-brand-text-high {
  color: #93c5fd !important;
}

html.bf-dark-mode .bg-accent3-background-low .text-brand-text-high,
html.bf-dark-mode .bg-accent3-background-low [class*="text-brand-text-high"] {
  color: #71e9b4 !important;
  /* Original mint green for text */
}

/* Preserve original brand colors for icons in these badges */
html.bf-dark-mode [class*="bg-accent"] svg {
  filter: none !important;
}

/* ========================================= */
/* 10. SUSTAINABILITY FEATURES               */
/* ========================================= */

html.bf-dark-mode [class*="bg-neutral-background-low"] {
  background-color: #2d2d2d !important;
}

html.bf-dark-mode .sustainable-slot__evidence-list,
html.bf-dark-mode .sustainable-slot__evidence-list-item,
html.bf-dark-mode .sustainable-slot__evidence-list-item div {
  background-color: transparent !important;
  color: #e0e0e0 !important;
}

/* Sustainability tooltips and icons */
html.bf-dark-mode .sustainable-slot__tooltip svg {
  fill: #81d4fa !important;
  /* Light blue for info icons */
  filter: none !important;
}

/* Tooltip popup content override */
html.bf-dark-mode .js_tooltip_content,
html.bf-dark-mode .tooltip,
html.bf-dark-mode [data-test="evidence-tooltip"] {
  background-color: #2d2d2d !important;
  color: #fff !important;
  border: 1px solid #444 !important;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5) !important;
}

/* Ensure any text inside the slot is visible */
html.bf-dark-mode [data-test="evidence-list"] {
  color: #e0e0e0 !important;
}
`;

  // src/glazenbol/src/content/theme.js
  var DARK_MODE_CLASS = "bf-dark-mode";
  var style = null;
  var injectStyle = () => {
    if (style) {
      style.attach();
    } else {
      style = addStyle(dark_mode_default);
    }
  };
  var applyDarkMode = (enabled) => {
    const root = document.documentElement;
    if (root.classList.contains(DARK_MODE_CLASS) !== enabled) root.classList.toggle(DARK_MODE_CLASS, enabled);
    if (enabled) injectStyle();
  };
  async function startTheme() {
    let enabled = Boolean(await loadStorageValue(DARK_MODE_KEY));
    applyDarkMode(enabled);
    observe(document.documentElement, () => applyDarkMode(enabled), { attributes: true, attributeFilter: ["class"] });
    onStorageChanged((changes) => {
      if (!changes[DARK_MODE_KEY]) return;
      enabled = Boolean(changes[DARK_MODE_KEY].newValue);
      applyDarkMode(enabled);
    });
  }

  // src/glazenbol/src/index.js
  if (!window.__glazenBolUserscript) {
    window.__glazenBolUserscript = true;
    startSiteFixes();
    startTheme();
    startPanel();
    console.info(`[${"GlazenBol"}] v${"0.1.0"} loaded`);
  }
})();
