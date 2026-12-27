// ==UserScript==
// @name         StudyTools
// @namespace    local.maaren.userscripts
// @version      0.1.0
// @description  Study Tools voor Magister: thema's, Start-pagina, cijfers, studiewijzers (userscript port of Study Tools 3.16.3)
// @match        *://*.magister.net/*
// @match        *://login.microsoftonline.com/*/oauth2/authorize*
// @run-at       document-start
// @inject-into  auto
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.deleteValue
// @grant        GM.listValues
// ==/UserScript==

// Port of Study Tools 3.16.3 by Quinten Althues (https://github.com/QkeleQ10/Study-Tools, AGPL-3.0). Modified to run as a
// userscript; every change is listed in src/studytools/NOTES.md.

(() => {
var chrome, browser;
if (window.__studytoolsUserscript || window.top !== window.self) return;
window.__studytoolsUserscript = true;
var studytoolsShim = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/studytools/src/shim/index.js
  var index_exports = {};
  __export(index_exports, {
    auth: () => auth,
    chrome: () => chrome,
    domReady: () => domReady,
    start: () => start,
    strings: () => strings
  });

  // shared/dom.js
  function domReady() {
    if (document.readyState !== "loading") return Promise.resolve();
    return new Promise((resolve) => document.addEventListener("DOMContentLoaded", () => resolve(), { once: true }));
  }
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
  function waitFor(selector, ms = 1e4, root = document) {
    const found = root.querySelector(selector);
    if (found) return Promise.resolve(found);
    return new Promise((resolve) => {
      const finish = (element) => {
        observer.disconnect();
        clearTimeout(timer);
        resolve(element);
      };
      const observer = new MutationObserver(() => {
        const element = root.querySelector(selector);
        if (element) finish(element);
      });
      const timer = setTimeout(() => finish(null), ms);
      observer.observe(root, { childList: true, subtree: true, attributes: true });
    });
  }
  function onUrlChange(callback) {
    let last = location.href;
    const check = () => {
      if (location.href === last) return;
      last = location.href;
      callback(last);
    };
    const stops = [];
    const listen = (target, type) => {
      target.addEventListener(type, check);
      stops.push(() => target.removeEventListener(type, check));
    };
    listen(window, "popstate");
    listen(window, "hashchange");
    if (window.navigation) {
      listen(window.navigation, "currententrychange");
    } else {
      const timer = setInterval(() => {
        if (!document.hidden) check();
      }, 1e3);
      stops.push(() => clearInterval(timer));
    }
    return () => stops.forEach((stop) => stop());
  }
  function createElement(tag, props = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === void 0 || value === null) continue;
      if (key === "class") element.className = value;
      else if (key === "text") element.textContent = value;
      else if (key.startsWith("on")) element.addEventListener(key.slice(2), value);
      else if (key in element && key !== "role") element[key] = value;
      else element.setAttribute(key, value);
    }
    element.append(...children.filter((child) => child !== void 0 && child !== null));
    return element;
  }
  function createIcon(paths, size = 18) {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    const attributes = {
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 1.75,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    };
    for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);
    for (const d of [].concat(paths)) {
      const path = document.createElementNS(namespace, "path");
      path.setAttribute("d", d);
      svg.append(path);
    }
    return svg;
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
    const style = document.createElement("style");
    style.textContent = css;
    const attach = () => {
      if (!style.isConnected) (root === document ? document.head || document.documentElement : root).append(style);
    };
    attach();
    return { attach, remove: () => style.remove() };
  }

  // shared/theme.css
  var theme_default = ":host {\n  all: initial;\n  color-scheme: light dark;\n  --us-ground: #ffffff;\n  --us-ground-2: #f4f5f7;\n  --us-ink: #1c1d21;\n  --us-ink-2: #5d6169;\n  --us-rule: #e2e4e8;\n  --us-accent: #2563eb;\n  --us-accent-ink: #ffffff;\n  --us-danger: #c2281d;\n  --us-shadow: 0 8px 28px rgba(0, 0, 0, 0.22), 0 1px 3px rgba(0, 0, 0, 0.12);\n  font: 13px/1.45 system-ui, -apple-system, sans-serif;\n  color: var(--us-ink);\n}\n\n@media (prefers-color-scheme: dark) {\n  :host {\n    --us-ground: #1f2024;\n    --us-ground-2: #2a2c31;\n    --us-ink: #ecedf0;\n    --us-ink-2: #a3a7b0;\n    --us-rule: #383b42;\n    --us-accent: #6b9bff;\n    --us-accent-ink: #10131a;\n    --us-danger: #ff8a80;\n    --us-shadow: 0 10px 32px rgba(0, 0, 0, 0.55), 0 1px 3px rgba(0, 0, 0, 0.4);\n  }\n}\n\n*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}\n\n[hidden] {\n  display: none !important;\n}\n\nbutton,\ninput,\nselect {\n  font: inherit;\n  color: inherit;\n}\n\nbutton {\n  cursor: pointer;\n}\n\n:focus-visible {\n  outline: 2px solid var(--us-accent);\n  outline-offset: 2px;\n}\n\n.us-button {\n  padding: 6px 12px;\n  border: 1px solid var(--us-rule);\n  border-radius: 8px;\n  background: var(--us-ground-2);\n}\n\n.us-button:hover {\n  border-color: var(--us-ink-2);\n}\n\n.us-button[disabled] {\n  opacity: 0.5;\n  cursor: default;\n}\n\n.us-button--primary {\n  border-color: transparent;\n  background: var(--us-accent);\n  color: var(--us-accent-ink);\n}\n";

  // shared/ui-host.js
  function createUiHost(id, css) {
    document.getElementById(id)?.remove();
    const host = document.createElement("div");
    host.id = id;
    const root = host.attachShadow({ mode: "open" });
    addStyle(theme_default, root);
    if (css) addStyle(css, root);
    (document.body || document.documentElement).append(host);
    return { host, root };
  }

  // shared/floating-button.css
  var floating_button_default = ".us-fab {\n  position: fixed;\n  right: var(--us-fab-right, 20px);\n  bottom: var(--us-fab-bottom, 20px);\n  z-index: 2147483646;\n  display: inline-flex;\n  align-items: center;\n  gap: 7px;\n  height: 36px;\n  min-width: 36px;\n  padding: 0 12px;\n  border: 1px solid var(--us-rule);\n  border-radius: 18px;\n  background: var(--us-ground);\n  color: var(--us-ink);\n  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);\n  touch-action: none;\n  user-select: none;\n  -webkit-user-select: none;\n}\n\n.us-fab:hover {\n  background: var(--us-ground-2);\n}\n\n.us-fab--icon {\n  justify-content: center;\n  padding: 0;\n}\n\n.us-fab--dragging {\n  cursor: grabbing;\n}\n";

  // shared/floating-button.js
  var DRAG_THRESHOLD_PX = 5;
  var MARGIN_PX = 8;
  function createFloatingButton({ id, label, title, icon, positionKey, onClick }) {
    const { host, root } = createUiHost(id, floating_button_default);
    const button = createElement(
      "button",
      { type: "button", class: label ? "us-fab" : "us-fab us-fab--icon", title, "aria-label": title },
      icon,
      label && createElement("span", { text: label })
    );
    root.append(button);
    const clamp = (value, max) => Math.min(Math.max(MARGIN_PX, value), Math.max(MARGIN_PX, max));
    let placed = null;
    const moveTo = ({ right, bottom }) => {
      placed = { right, bottom };
      host.style.setProperty("--us-fab-right", `${clamp(right, window.innerWidth - button.offsetWidth - MARGIN_PX)}px`);
      host.style.setProperty("--us-fab-bottom", `${clamp(bottom, window.innerHeight - button.offsetHeight - MARGIN_PX)}px`);
    };
    const position = () => {
      const rect = button.getBoundingClientRect();
      return { right: window.innerWidth - rect.right, bottom: window.innerHeight - rect.bottom };
    };
    let drag = null;
    let suppressClick = false;
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, start: position(), moved: false };
      suppressClick = false;
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        drag.moved = true;
        button.classList.add("us-fab--dragging");
      }
      moveTo({ right: drag.start.right - dx, bottom: drag.start.bottom - dy });
    });
    const endDrag = () => {
      if (drag?.moved) {
        suppressClick = true;
        button.classList.remove("us-fab--dragging");
        if (positionKey) gmSet(positionKey, position());
      }
      drag = null;
    };
    button.addEventListener("pointerup", endDrag);
    button.addEventListener("pointercancel", endDrag);
    button.addEventListener("click", (event) => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      onClick(event);
    });
    if (positionKey) {
      gmGet(positionKey).then((saved) => {
        if (saved && Number.isFinite(saved.right) && Number.isFinite(saved.bottom)) moveTo(saved);
      });
    }
    const reclamp = () => placed && moveTo(placed);
    window.addEventListener("resize", reclamp);
    return {
      host,
      button,
      setVisible: (visible) => {
        button.hidden = !visible;
      },
      attach: () => {
        if (!host.isConnected) (document.body || document.documentElement).append(host);
      },
      remove: () => {
        window.removeEventListener("resize", reclamp);
        host.remove();
      }
    };
  }

  // shared/inject-page.js
  function injectPage(code) {
    const script = document.createElement("script");
    const nonce = document.querySelector("script[nonce]")?.nonce;
    if (nonce) script.nonce = nonce;
    script.textContent = `document.currentScript.dataset.ran = '1';
${code}`;
    (document.head || document.documentElement).append(script);
    const ran = script.dataset.ran === "1";
    script.remove();
    return ran;
  }

  // src/studytools/src/strings/de.json
  var de_default = {
    widgets: {
      logs: "Logbücher",
      activities: "Aktivitäten",
      messages: "Nachrichten",
      homework: "Hausaufgaben",
      assignments: "Aufgaben",
      grades: "Noten",
      digitalclock: "Digitaluhr",
      analogclock: "Analoge klok",
      newGrades: "Neue Noten",
      newGrade: "Neue Note",
      latestGrade: "Letzte Noten"
    },
    views: {
      Start: "Start",
      Vandaag: "Heute",
      Agenda: "Agenda",
      "To Do": "To-do",
      Lijst: "Liste",
      "Mijn takenlijst": "Meine To-do-Liste",
      Inzicht: "Einblick",
      "Mijn To Do's voor vandaag": "Meine To-dos für heute",
      Afwezigheid: "Abwesenheit",
      Cijfers: "Noten",
      "Laatste cijfers": "Letzte Noten",
      Cijferoverzicht: "Schulzeugnis",
      Examen: "Abschlussprüfungen",
      LVS: "SÜS",
      Logboeken: "Logbücher",
      Toetsen: "Prüfungen",
      OPP: "Pläne",
      ELO: "E-Lernen",
      Bronnen: "Quellen",
      Studiewijzers: "Studienführer",
      "Studiewijzer details": "Einzelheiten zum Studienführer",
      Opdrachten: "Aufgaben",
      Portfolio: "Portfolio",
      Profiel: "Profil",
      Portfoliodocumenten: "Portfolio Unterlagen",
      "Beoordeelde producten": "Bewertete Produkte",
      Activiteiten: "Aktivitäten",
      Inschrijven: "Anmelden",
      Leermiddelen: "Lernmittel",
      Berichten: "Nachrichten",
      Bestellen: "Bestellen"
    },
    chips: {
      cancelled: "Abgesagt",
      hw: "Hausaufgaben",
      pw: "Prüfung",
      prelim: "Prüfung",
      so: "SO",
      mo: "MO",
      kwt: "Wahl",
      kwtregistered: "Angemeldet",
      info: "Information",
      important: "Wichtig",
      attachments: "Anhänge",
      remark: "Opmerking",
      annotation: "Aantekening",
      graded: "Bewertet",
      exam: "Abschlussprüfungen"
    },
    dates: {
      day: "Tag",
      nDays: "{num} Tage",
      week: "Woche",
      workweek: "Arbeitswoche",
      weekShort: "Wk",
      workweekShort: "Wk",
      now: "jetzt",
      justNow: "soeben",
      soon: "in einem Moment",
      fewMinsAgo: "vor ein paar Minuten",
      todayAtTime: "Heute um {time}",
      today: "heute",
      yesterdayAtTime: "Gestern um {time}",
      yesterday: "gestern",
      lastWeekday: "Letzten {weekday}",
      tomorrowAtTime: "Morgen um {time}",
      tomorrow: "morgen",
      weekdayAtTime: "{weekday} um {time}",
      nextWeekday: "nächsten {weekday}",
      weekdayInWeek: "{weekday} der Woche {week}",
      weekdays: [
        "Sonntag",
        "Montag",
        "Dienstag",
        "Mittwoch",
        "Donnerstag",
        "Freitag",
        "Samstag"
      ]
    },
    units: {
      kibibyte: "KiB"
    },
    greetings: {
      lateNight: "Guten Abend#;Guten Abend, Nachteule#;Schönen%sabend#",
      evening: "Guten Abend#; Schönen %sabend#",
      afternoon: "Guten Abend#; Schönen %sabend#",
      morning: "Guten Morgen#; Guten Morgen#; Schönen %smorgen#",
      earlyNight: "Guten Morgen#; Guten Morgen#; Guten Morgen, Nachteule#; Guten Morgen, Frühaufsteher#; Schönen %smorgen#",
      generic: "Willkommen#; Hallo!; Willkommen zurück, %n#; Hey, %n#; Willkommen zurück#; Guten Tag"
    },
    toasts: {
      jumpedToDate: "Gesprungen auf {date}"
    },
    close: "Schließen",
    reveal: "Onthullen",
    remainder: "Weitere",
    Inklappen: "Zusammenklappen",
    Verborgen: "Versteckt",
    Lijst: "Liste",
    Tegel: "Fliese",
    scaleUp: "Maßstab vergrößern",
    scaleDown: "Maßstab verkleinern",
    scaleReset: "Schaal herstellen",
    editWidgets: "Widgets bearbeiten",
    editWidget: "Widget bewerken",
    widget: "Widget",
    widgetDisclaimer: "Deze widget wordt niet op je startscherm weergegeven wanneer de widget geen relevante informatie bevat.",
    widgetClockDisclaimer: "Die Uhr zeigt an, wie weit Sie in Ihrem Schultag gekommen sind. Klicken Sie auf das Widget, um die Uhr im Vollbildmodus zu öffnen.",
    removeWidget: "Widget von Ihrem Startbildschirm entfernen",
    remove: "Entfernen",
    addWidget: "Widget toevoegen",
    add: "Hinzufügen",
    moveUp: "Omhoog verplaatsen",
    moveDown: "Omlaag verplaatsen",
    editTeachers: "Lehrernamen anpassen",
    teacherNicknames: "Spitznamen von Lehrern",
    editFinish: "Bearbeiten abschließen",
    finish: "Voltooien",
    done: "Gereed",
    save: "Opslaan",
    saved: "Opgeslagen",
    cancel: "Annuleren",
    renameX: '"{item}" hernoemen',
    collapseWidgets: "Widget-Panel ein- oder ausblenden",
    show: "Weergeven",
    hide: "Verbergen",
    Vooruit: "Vorwärts",
    Achteruit: "Rückwärts",
    Vandaag: "Heute",
    Nieuwer: "Neuere",
    Ouder: "Älter",
    selectDate: "Datum selecteren",
    none: "Geen",
    noEvents: "Geen afspraken",
    noEventsToday: "Keine Termine heute",
    noEventsUntilDate: "Keine Termine (bis einschließlich {date})",
    error: "Es ist etwas schiefgelaufen",
    loading: "Lade...",
    loadingWidgets: "Widgets lade...",
    loadingWidget: "Widget '{title}' lade...",
    hotkeyTooltip: "Sneltoets: Alt+{key}",
    unknown: "Onbekend",
    closedInterval: "{start} t/m {end}",
    details: "Details",
    lessonDetails: "Lesdetails",
    eventDetails: "Afspraakdetails",
    typeFile: "{type}-bestand",
    attachments: "Anhänge",
    attachment: "Bijlage",
    viewInAgenda: "Agenda",
    column: "Kolom",
    description: "Omschrijving",
    level: "Niveau",
    weight: "Weegfactor",
    assessment: "Beoordeling",
    calculation: "Berekening",
    title: "Titel",
    subject: "Vak",
    period: "Periode",
    schoolHour: "Lesuur",
    schoolHourNum: "{numOrdinal} uur",
    start: "Begin",
    end: "Einde",
    location: "Locatie",
    remark: "Opmerking",
    annotation: "Aantekening",
    addAnnotation: "Typ hier om een aantekening toe te voegen...",
    teacher: "Docent",
    extra: "Extra",
    productDescription: "Werkomschrijving",
    added: "Toegevoegd",
    uploaded: "Geüpload",
    entered: "Ingevoerd",
    by: "door",
    taken: "Afgenomen",
    lastModified: "Laatst gewijzigd",
    fileSize: "Bestandsgrootte",
    fileType: "Bestandsindeling",
    repetition: "Herhaling",
    untilDate: "Tot {date}",
    completed: "Afgerond",
    register: "Anmelden",
    kwtRegistration: "Keuzewerktijd",
    electivesRegistration: "Keuzeles",
    electivesAvailable: "Keuze mogelijk",
    electivesUnavailable: "Keuze niet mogelijk",
    electivesRegisteredDisclaimer: "Je keuze wordt verwerkt. Het kan enkele minuten duren voordat dit wordt weerspiegeld in je agenda.",
    allDay: "Hele dag",
    bold: "Vet",
    italic: "Cursief",
    underline: "Onderstrepen",
    toggleAll: "Alles (de)selecteren",
    selection: "Selectie",
    hb: {
      title: "Empfehlungen",
      subtitle: "Eine kuratierte Sammlung von Ressourcen, die dir helfen, den Stoff zu beherrschen"
    },
    cl: {
      title: "Lijstweergave",
      recents: "Letzte Noten",
      emptyDesc: "Er zijn geen cijfers in deze cijferlijst.",
      sort: "Sorteren",
      sortByDateDesc: "Datum (nieuwste eerst)",
      sortByDateAsc: "Datum (oudste eerst)",
      sortByResultDesc: "Resultaat (hoogste eerst)",
      sortByResultAsc: "Resultaat (laagste eerst)"
    },
    cc: {
      title: "Notenrechner",
      emptyDesc: "Bereken hier welk cijfer je moet halen of wat je gemiddelde zal zijn. \n\nKlik op een vak in het cijferoverzicht of selecteer individuele cijfers om te beginnen.",
      gradesInCalculation: "Cijfers in berekening",
      addedManually: "Handmatig ingevoerd",
      weightedAverage: "Gewogen gemiddelde",
      median: "Mediaan",
      totalWeight: "Gewicht",
      addCustomGrade: "Cijfer handmatig toevoegen",
      adviceCurrentlyNotPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende komen te staan.",
      adviceCurrentlyPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende te blijven staan.",
      adviceAboveUpperBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet hoger dan een {newAverage} komen te staan.",
      adviceBelowLowerBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet lager dan een {newAverage} komen te staan.",
      futureWeight: "Hoe vaak telt het volgende cijfer mee?",
      invalidGradeValue: "Voer een geldig cijfer in tussen {min} en {max}. Decimalen moeten met een punt worden ingevoerd.",
      howToAdd: "Hier kun je handmatig een cijfer toevoegen aan de berekening. \nWil je een cijfer toevoegen dat al in Magister staat? Zoek hem dan op \nin het cijferoverzicht en klik erop. Of klik op de naam van het vak."
    },
    cb: {
      title: "Notensicherung",
      export: "Back-up maken",
      import: "Back-up herstellen",
      backUpThisTable: "Dit back-uppen",
      browse: "Bladeren...",
      exportDesc: "Kies deze optie om een back-up te maken van deze cijferlijst: {study} ({period}).",
      importDesc: "Heb je een back-upbestand? Kies dan deze optie.",
      importedDesc: "Je bekijkt een back-up van {study} ({period}) die is gemaakt op {date}.",
      error: "Er is een fout opgetreden bij het maken van de back-up. Wacht een minuutje en probeer het opnieuw.",
      avoidingRateLimit: "Er wordt een paar seconden gewacht, zodat Magister de verzoeken niet blokkeert. Even geduld...",
      done: "Back-up voltooid! Controleer je downloads."
    },
    cs: {
      title: "Statistiken",
      emptyDesc: "Selecteer cijferlijsten of individuele cijfers om statistieken te bekijken.",
      xGrade: "{num} cijfer",
      xGrades: "{num} cijfers",
      rangeDesc: "tussen {min} en {max}",
      mean: "Gemiddelde",
      meanDescription: "Het ongewogen gemiddelde: het rekenkundig gemiddelde van de cijfers.",
      median: "Mediaan",
      medianDescription: "De mediaan: het middelste cijfer wanneer alle cijfers op volgorde worden gezet.",
      mode: "Modus",
      modeDescription: "De modus: het cijfer dat het vaakst voorkomt.",
      modes: "Modi",
      standardDeviation: "St.afw.",
      standardDeviationDescription: "De standaardafwijking: een maat voor de spreiding van de cijfers rondom het gemiddelde.",
      sufficient: "Voldoendes",
      sufficientDescription: "Het aantal cijfers dat een voldoende is.",
      insufficient: "Onvoldoendes",
      insufficientDescription: "Het aantal cijfers dat een onvoldoende is.",
      histogram: "Histogram",
      histogramBarDescription: "{frequency} cijfers tussen {rangeStart} en {rangeEnd}",
      trend: "Lijndiagram",
      howToAdd: "Selecteer en deselecteer losse cijfers, hele vakken of hele cijferlijsten door erop te klikken \nin het cijferoverzicht. \nJe kunt ook cijfers uit meerdere cijferlijsten selecteren. Gebruik de lijstkiezer linksboven.",
      openChart: "Grafiek vergroten"
    },
    sw: {
      searchPlaceholder: "Suchen",
      showHiddenItems: "Verborgene Elemente",
      customSubject: "Anderes Fach...",
      autoSubject: "Fach intelligent ableiten",
      subjectPrompt: "Geben Sie den Namen des Fachs an",
      hideStudyguide: "Studienführer ausblenden",
      hidden: "Versteckt",
      periodN: "{periodOrdinal} Periode",
      periodMissing: "Periode nicht definiert"
    },
    tooltips: {
      startWidgetsNew: "Pas je widgetpaneel aan met deze knop.",
      cNewH: "Je cijferoverzicht is vernieuwd!",
      cNewDesc: "Omdat je gebruikmaakt van Study Tools, zie je een volledig vernieuwd cijferoverzicht met handige extra functies zoals een cijfercalculator en statistieken. \n\nKlik om een rondleiding te krijgen.",
      clNew: "Je ziet je laatste cijfers aan de rechterkant, en je cijferoverzicht aan de linkerkant.",
      ccNew: "De cijfercalculator bevindt zich nu hier.",
      csNew: "Hier kun je statistieken bekijken.",
      csSwitched: "Het statistiekenpaneel geeft nog statistieken weer voor een andere cijferlijst! \nSelectie wissen? Klik op '{text}'."
    }
  };

  // src/studytools/src/strings/en.json
  var en_default = {
    widgets: {
      logs: "Logs",
      activities: "Activities",
      messages: "Messages",
      homework: "Homework",
      assignments: "Hand-ins",
      grades: "Grades",
      digitalclock: "Digital clock",
      analogclock: "Analog clock",
      newGrades: "New grades",
      newGrade: "New grade",
      latestGrade: "Recent grades"
    },
    views: {
      Start: "Start",
      Vandaag: "Today",
      Agenda: "Calendar",
      "To Do": "To do",
      Lijst: "List",
      "Mijn takenlijst": "My to-do list",
      Inzicht: "Overview",
      "Mijn To Do's voor vandaag": "My tasks for today",
      Afwezigheid: "Absences",
      Cijfers: "Grades",
      "Laatste cijfers": "Recent grades",
      Cijferoverzicht: "Report card",
      Examen: "Finals",
      LVS: "LMS",
      Logboeken: "Logs",
      Toetsen: "Tests",
      OPP: "Plans",
      ELO: "Virtual Learning",
      Bronnen: "Sources",
      Studiewijzers: "Study Guide",
      "Studiewijzer details": "Study Guide details",
      Opdrachten: "Hand-ins",
      Portfolio: "Portfolio",
      Profiel: "Profile",
      Portfoliodocumenten: "Portfolio Files",
      "Beoordeelde producten": "Assessed Products",
      Activiteiten: "Activities",
      Inschrijven: "Registration",
      Leermiddelen: "Resources",
      Berichten: "Messages",
      Bestellen: "Order"
    },
    chips: {
      cancelled: "Cancelled",
      hw: "Homework",
      pw: "Test",
      prelim: "Prelim",
      so: "Formative test",
      mo: "Oral exam",
      kwt: "Choice",
      kwtregistered: "Registered",
      info: "Information",
      important: "Important",
      attachments: "Attachments",
      remark: "Remark",
      annotation: "Annotation",
      graded: "Graded",
      exam: "Finals"
    },
    dates: {
      day: "Day",
      nDays: "{num} days",
      week: "Week",
      workweek: "Working week",
      weekShort: "Wk",
      workweekShort: "Wk",
      now: "Now",
      justNow: "Just now",
      soon: "Soon",
      fewMinsAgo: "A few minutes ago",
      todayAtTime: "Today at {time}",
      today: "Today",
      yesterdayAtTime: "Yesterday at {time}",
      yesterday: "Yesterday",
      lastWeekday: "Last {weekday}",
      tomorrowAtTime: "Tomorrow at {time}",
      tomorrow: "Tomorrow",
      weekdayAtTime: "Next {weekday} at {time}",
      nextWeekday: "Next {weekday}",
      weekdayInWeek: "{weekday} of week {week}",
      weekdays: [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday"
      ]
    },
    units: {
      kibibyte: "KiB"
    },
    greetings: {
      lateNight: "Good evening#;Good evening, night owl#;Happy %s night#",
      evening: "Good evening#;Happy %s evening#",
      afternoon: "Good day#;Happy %s#",
      morning: "Good morning#;Happy %s#;Happy %s morning#",
      earlyNight: "Good morning#;Good morning, night owl#;Good morning, early bird#;Happy %s#;Happy %s morning#",
      generic: "Welcome#;Hello!;Hi!;Welcome back, %n#;Hey, %n#;Welcome back#;Good day#"
    },
    toasts: {
      jumpedToDate: "Viewing events for {date}"
    },
    close: "Close",
    reveal: "Reveal",
    remainder: "Other",
    Inklappen: "Collapse",
    Verborgen: "Hidden",
    Lijst: "List",
    Tegel: "Tile",
    scaleUp: "Increase scale",
    scaleDown: "Decrease scale",
    scaleReset: "Reset scale",
    editWidgets: "Edit widgets",
    editWidget: "Edit widget",
    widget: "Widget",
    widgetDisclaimer: "This widget will not appear on your Start page if it contains no information relevant at that time.",
    widgetClockDisclaimer: "The clock shows your progress in your schoolday. Click the widget to view the clock in fullscreen.",
    removeWidget: "Remove widget from Start page",
    remove: "Remove",
    addWidget: "Add widget",
    add: "Add",
    moveUp: "Move up",
    moveDown: "Move down",
    editTeachers: "Edit teacher names",
    teacherNicknames: "Teacher nicknames",
    editFinish: "Finish editing",
    finish: "Finish",
    done: "Done",
    save: "Save",
    saved: "Saved",
    cancel: "Cancel",
    renameX: 'Rename "{item}"',
    collapseWidgets: "Show/hide widget panel",
    show: "Show",
    hide: "Hide",
    Vooruit: "Forwards",
    Achteruit: "Backwards",
    Vandaag: "Today",
    Nieuwer: "Newer",
    Ouder: "Older",
    selectDate: "Select date",
    none: "None",
    noEvents: "No events",
    noEventsToday: "No events today",
    noEventsUntilDate: "No events\n(until at least {dateShort})",
    error: "Something went wrong",
    loading: "Loading...",
    loadingWidgets: "Loading widgets...",
    loadingWidget: 'Loading widget "{title}"...',
    hotkeyTooltip: "Hotkey: Alt+{key}",
    unknown: "Unknown",
    closedInterval: "{start} through {end}",
    details: "Details",
    lessonDetails: "Lesson details",
    eventDetails: "Event details",
    typeFile: "{type} file",
    attachments: "Attachments",
    attachment: "Attachment",
    viewInAgenda: "Calendar",
    column: "Column",
    description: "Description",
    level: "Level",
    weight: "Weighting",
    assessment: "Assessment",
    calculation: "Calculation",
    title: "Title",
    subject: "Subject",
    period: "Period",
    schoolHour: "Period",
    schoolHourNum: "{numOrdinal} period",
    start: "Start",
    end: "End",
    location: "Location",
    remark: "Remark",
    annotation: "Annotation",
    addAnnotation: "Type here to add an annotation...",
    teacher: "Teacher",
    extra: "Extras",
    productDescription: "Product description",
    added: "Added",
    uploaded: "Uploaded",
    entered: "Entered",
    by: "by",
    taken: "Assessed",
    lastModified: "Last modified",
    fileSize: "File size",
    fileType: "File format",
    repetition: "Recurrence",
    untilDate: "Until {date}",
    completed: "Completed",
    register: "Registration",
    kwtRegistration: "Elective work period",
    electivesRegistration: "Elective class",
    electivesAvailable: "Choice available",
    electivesUnavailable: "No choice available",
    electivesRegisteredDisclaimer: "You have registered for this elective class. It'll take a few minutes for it to appear in your schedule.",
    allDay: "All day",
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    toggleAll: "Toggle all",
    selection: "Selection",
    hb: {
      title: "Recommended",
      subtitle: "A curated collection of helpful resources to help you master the subject matter"
    },
    cl: {
      title: "List view",
      recents: "Recent grades",
      emptyDesc: "This report card contains no grades.",
      sort: "Sort",
      sortByDateDesc: "Date (newest first)",
      sortByDateAsc: "Date (oldest first)",
      sortByResultDesc: "Result (highest first)",
      sortByResultAsc: "Result (lowest first)"
    },
    cc: {
      title: "Grade calculation",
      emptyDesc: "Find out what your next grade should be or calculate your future mean. \n\nClick a subject in the report card or select individual grades to begin.",
      gradesInCalculation: "Grades taken into consideration",
      addedManually: "Added manually",
      weightedAverage: "Weighted average",
      median: "Median",
      totalWeight: "Total weight",
      addCustomGrade: "Add grade manually",
      adviceCurrentlyNotPassing: "Your next grade (weighing {newWeight}x) should be at least {newResult} to get a passing grade.",
      adviceCurrentlyPassing: "Your next grade (weighing {newWeight}x) should be at least {newResult} to maintain your passing grade.",
      adviceAboveUpperBound: "You cannot average higher than a {newAverage} after getting any grade weighing {newWeight}x.",
      adviceBelowLowerBound: "Your cannot average lower than {newAverage} after getting any grade weighing {newWeight}x.",
      futureWeight: "What's the weight of your next grade?",
      invalidGradeValue: "Enter a valid result between {min} and {max}. Decimals may be entered using a decimal point.",
      howToAdd: "You can manually add grades to the calculation here. \nWant to add a grade already published to Magister? Find it on your \nreport card and click it. Or click the name of the associated subject."
    },
    cb: {
      title: "Grade backup",
      export: "Create backup",
      import: "Restore backup",
      backUpThisTable: "Back up this",
      browse: "Browse...",
      exportDesc: "Select this option to create a backup of this report card: {study} ({period}).",
      importDesc: "Already have a backup file? Select this option.",
      importedDesc: "Viewing a backup of {study} ({period}) which was made on {date}.",
      error: "An error occurred while creating the backup. Wait a little while before trying again.",
      avoidingRateLimit: "Waiting a few seconds to avoid Magister rate limits. Please hang tight...",
      done: "Backup created! It will appear in your downloads."
    },
    cs: {
      title: "Statistics",
      emptyDesc: "Select report cards or individual grades to view statistics.",
      xGrade: "{num} grade",
      xGrades: "{num} grades",
      rangeDesc: "between {min} and {max}",
      mean: "Mean",
      meanDescription: "The unweighted mean: the arithmetic mean of all selected grades.",
      median: "Median",
      medianDescription: "The median: the centre-most grade when arranging grades in ascending order.",
      mode: "Mode",
      modeDescription: "The mode: the grade which appears the most.",
      modes: "Modes",
      standardDeviation: "St.dev.",
      standardDeviationDescription: "The standard deviation: a measure for the spread of grades around the mean.",
      sufficient: "Passing grades",
      sufficientDescription: "The number of grades that are marked as sufficient.",
      insufficient: "Failing grades",
      insufficientDescription: "The number of grades that are marked as insufficient.",
      histogram: "Histogram",
      histogramBarDescription: "{frequency} grades between {rangeStart} and {rangeEnd}",
      trend: "Line chart",
      howToAdd: "Select and deselect individual grades or all grades for a specific subject or year \nby clicking them in your report card. \nYou may also add grades from different years. Use the report card selector at the top left.",
      openChart: "Magnify chart"
    },
    sw: {
      searchPlaceholder: "Search",
      showHiddenItems: "Hidden items",
      customSubject: "Add subject...",
      autoSubject: "Derive subject intelligently",
      subjectPrompt: "Enter the subject name",
      hideStudyguide: "Hide item",
      hidden: "Hidden",
      periodN: "{periodOrdinal} term",
      periodMissing: "Term not defined"
    },
    tooltips: {
      startWidgetsNew: "Edit your widgets pane here.",
      cNewH: "Your Grades view has been upgraded!",
      cNewDesc: "Because you're using Study Tools, you have access to a refreshed Grades view with useful extra features, such as a grade calculator and statistics. \n\nClick to take a tour.",
      clNew: "Your latest grades will appear in the right pane, while your report card is on the left.",
      ccNew: "The grade calculator is now right here.",
      csNew: "You can check out statistics here.",
      csSwitched: "The statistics pane is still showing data for another report card! \nWant to clear selection? Click '{text}'."
    }
  };

  // src/studytools/src/strings/fr.json
  var fr_default = {
    widgets: {
      logs: "Journaux",
      activities: "Activités",
      messages: "Messages",
      homework: "Devoirs",
      assignments: "Missions",
      grades: "Notes",
      digitalclock: "Horloge numérique",
      analogclock: "Horloge analogique",
      newGrades: "Nouvelles notes",
      newGrade: "Nouvelle note",
      latestGrade: "Dernières notes"
    },
    views: {
      Start: "Accueil",
      Vandaag: "Aujourd'hui",
      Agenda: "Programme",
      "To Do": "Tâches",
      Lijst: "Liste",
      "Mijn takenlijst": "Ma liste de tâches",
      Inzicht: "Aperçu",
      "Mijn To Do's voor vandaag": "Mes tâches pour aujourd'hui",
      Afwezigheid: "Absences",
      Cijfers: "Notes",
      "Laatste cijfers": "Dernières notes",
      Cijferoverzicht: "Bulletin scolaire",
      Examen: "Examens finaux",
      LVS: "SGA",
      Logboeken: "Journaux",
      Toetsen: "Examens",
      OPP: "Plans",
      ELO: "Espace numérique",
      Bronnen: "Sources",
      Studiewijzers: "Guide d'étude",
      "Studiewijzer details": "Details de guide d'étude",
      Opdrachten: "Missions",
      Portfolio: "Portefeuille",
      Profiel: "Profil",
      Portfoliodocumenten: "Docum. portefeuille",
      "Beoordeelde producten": "Produits évalués",
      Activiteiten: "Activités",
      Inschrijven: "S'inscrire",
      Leermiddelen: "Ressources",
      Berichten: "Messages",
      Bestellen: "Commander"
    },
    chips: {
      cancelled: "Annulé",
      hw: "Devoirs",
      pw: "Test",
      prelim: "Examen",
      so: "Test formatif",
      mo: "Examen oral",
      kwt: "Choix",
      kwtregistered: "Inscrit",
      info: "Informations",
      important: "Important",
      attachments: "Pièces jointes",
      remark: "Remarque",
      annotation: "Annotation",
      graded: "Noté",
      exam: "Examens finaux"
    },
    dates: {
      day: "Jour",
      nDays: "{num} jours",
      week: "Semaine",
      workweek: "Sem. de travail",
      weekShort: "Sem",
      workweekShort: "Sem",
      now: "maintenant",
      justNow: "il y a quelques instants",
      soon: "bientôt",
      fewMinsAgo: "il y a quelques minutes",
      todayAtTime: "aujourd'hui à {time}",
      today: "aujourd'hui",
      yesterdayAtTime: "hier à {time}",
      yesterday: "hier",
      lastWeekday: "{weekday} dernier",
      tomorrowAtTime: "demain à {time}",
      tomorrow: "demain",
      weekdayAtTime: "{weekday} prochain à {time}",
      nextWeekday: "{weekday} prochain",
      weekdayInWeek: "semaine {week}, {weekday}",
      weekdays: [
        "dimanche",
        "lundi",
        "mardi",
        "mercredi",
        "jeudi",
        "vendredi",
        "samedi"
      ]
    },
    units: {
      kibibyte: "Kio"
    },
    greetings: {
      lateNight: "Bonsoir#;Bonne soirée#;Bonsoir, oiseau de nuit#;Bon %s soir #",
      evening: "Bonsoir#;Bonne soirée#;Bon %s soir#",
      afternoon: "Bon après-midi#;Bon %s après-midi#",
      morning: "Bonjour#;Bon %s matin#",
      earlyNight: "Bonjour#;Bonjour, oiseau de nuit#;Bonjour, lève-tôt#;Bon %s matin#",
      generic: "Bienvenue#;Bonjour#;Bon retour, %n#;Content de te revoir#;Salut#"
    },
    toasts: {
      jumpedToDate: "Affichage du programme pour {date}"
    },
    close: "Fermer",
    reveal: "Onthullen",
    remainder: "Autres",
    Inklappen: "Réduire",
    Verborgen: "Masqué",
    Lijst: "Liste",
    Tegel: "Carreau",
    scaleUp: "Augmenter l'échelle",
    scaleDown: "Réduire l'échelle",
    scaleReset: "Rétablir l’échelle par défaut",
    editWidgets: "Modifier les widgets",
    editWidget: "Modifier le widget",
    widget: "Widget",
    widgetDisclaimer: "Ce widget n'apparaît pas sur ton écran d'accueil que lorsqu'il ne contient aucune information pertinente à ce moment-là.",
    widgetClockDisclaimer: "L'horloge indique ta progression dans la journée scolaire. Clique sur le widget pour l'afficher en plein écran.",
    removeWidget: "Supprimer le widget de la page d'accueil",
    remove: "Supprimer",
    addWidget: "Ajouter un widget",
    add: "Ajouter",
    moveUp: "Déplacer vers le haut",
    moveDown: "Déplacer vers le bas",
    editTeachers: "Changer les noms des enseignants",
    teacherNicknames: "Noms d'enseignants personnalisés",
    editFinish: "Terminer l'édition",
    finish: "Terminer",
    done: "Terminé",
    save: "Enregistrer",
    saved: "Enregistré",
    cancel: "Annuler",
    renameX: '"{item}" hernoemen',
    collapseWidgets: "Afficher ou masquer le panneau des widgets",
    show: "Afficher",
    hide: "Masquer",
    Vooruit: "En avant",
    Achteruit: "En arrière",
    Vandaag: "Aujourd'hui",
    Nieuwer: "Plus récent",
    Ouder: "Plus ancien",
    selectDate: "Sélectionner une date",
    none: "Geen",
    noEvents: "Aucun événement",
    noEventsToday: "Aucun événement aujourd'hui",
    noEventsUntilDate: "Aucun événement\n(jusqu'au {date} au moins)",
    error: "Une erreur s'est produite",
    loading: "Chargement...",
    loadingWidgets: "Chargement des widgets...",
    loadingWidget: "Chargement de widget «{title}»...",
    hotkeyTooltip: "Raccourci clavier: Alt+{key}",
    unknown: "Indéterminé(e)",
    closedInterval: "{start} à {end} inclus",
    details: "Détails",
    lessonDetails: "Détails du leçon",
    eventDetails: "Détails de l'événement",
    typeFile: "Fichier {type}",
    attachments: "Pièces jointes",
    attachment: "Pièce jointe",
    viewInAgenda: "Programme",
    column: "Colonne",
    description: "Description",
    level: "Niveau",
    weight: "Coefficient",
    assessment: "Note",
    calculation: "Berekening",
    title: "Titre",
    subject: "Matière",
    period: "Période",
    schoolHour: "Heure de cours",
    schoolHourNum: "{numOrdinal} periode",
    start: "Début",
    end: "Fin",
    location: "Lieu",
    remark: "Remarque",
    annotation: "Annotation",
    addAnnotation: "Typ hier om een aantekening toe te voegen...",
    teacher: "Prof",
    extra: "Extras",
    productDescription: "Description d'œuvre",
    added: "Ajouté",
    uploaded: "Téléversé",
    entered: "Saisi",
    by: "par",
    taken: "Évalué",
    lastModified: "Dernière modification",
    fileSize: "Taille du fichier",
    fileType: "Format du fichier",
    repetition: "Récurrence",
    untilDate: "Jusqu'au {date}",
    completed: "Terminé",
    register: "S'inscrire",
    kwtRegistration: "Créneau au choix",
    electivesRegistration: "Cours facultatif",
    electivesAvailable: "Choix possible",
    electivesUnavailable: "Choix impossible",
    electivesRegisteredDisclaimer: "Ton inscription a été enregistrée. Elle apparaîtra dans ton programme dans quelques minutes.",
    allDay: "Journée entière",
    bold: "Gras",
    italic: "Italique",
    underline: "Souligné",
    toggleAll: "Alles (de)selecteren",
    selection: "Selectie",
    hb: {
      title: "Recommandations",
      subtitle: "Une collection de ressources constituée pour t'aider à maîtriser le matériel"
    },
    cl: {
      title: "Lijstweergave",
      recents: "Dernières notes",
      emptyDesc: "Er zijn geen cijfers in deze cijferlijst.",
      sort: "Sorteren",
      sortByDateDesc: "Datum (nieuwste eerst)",
      sortByDateAsc: "Datum (oudste eerst)",
      sortByResultDesc: "Resultaat (hoogste eerst)",
      sortByResultAsc: "Resultaat (laagste eerst)"
    },
    cc: {
      title: "Calculatrice notes",
      emptyDesc: "Bereken hier welk cijfer je moet halen of wat je gemiddelde zal zijn. \n\nKlik op een vak in het cijferoverzicht of selecteer individuele cijfers om te beginnen.",
      gradesInCalculation: "Cijfers in berekening",
      addedManually: "Handmatig ingevoerd",
      weightedAverage: "Gewogen gemiddelde",
      median: "Mediaan",
      totalWeight: "Gewicht",
      addCustomGrade: "Cijfer handmatig toevoegen",
      adviceCurrentlyNotPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende komen te staan.",
      adviceCurrentlyPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende te blijven staan.",
      adviceAboveUpperBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet hoger dan een {newAverage} komen te staan.",
      adviceBelowLowerBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet lager dan een {newAverage} komen te staan.",
      futureWeight: "Hoe vaak telt het volgende cijfer mee?",
      invalidGradeValue: "Voer een geldig cijfer in tussen {min} en {max}. Decimalen moeten met een punt worden ingevoerd.",
      howToAdd: "Hier kun je handmatig een cijfer toevoegen aan de berekening. \nWil je een cijfer toevoegen dat al in Magister staat? Zoek hem dan op \nin het cijferoverzicht en klik erop. Of klik op de naam van het vak."
    },
    cb: {
      title: "Sauvegarde bulletin",
      export: "Sauvegarder",
      import: "Restaurer sauvegarde",
      backUpThisTable: "Dit back-uppen",
      browse: "Parcourir...",
      exportDesc: "Kies deze optie om een back-up te maken van deze cijferlijst: {study} ({period}).",
      importDesc: "Heb je een back-upbestand? Kies dan deze optie.",
      importedDesc: "Je bekijkt een back-up van {study} ({period}) die is gemaakt op {date}.",
      error: "Une erreur s’est produite lors de la création de la sauvegarde. Attends une minute et réessaie.",
      avoidingRateLimit: "On attend quelques secondes pour éviter que Magister bloque les requêtes. Un peu de patience...",
      done: "Sauvegarde créée ! Vérifie tes téléchargements."
    },
    cs: {
      title: "Statistiques",
      emptyDesc: "Selecteer cijferlijsten of individuele cijfers om statistieken te bekijken.",
      xGrade: "{num} cijfer",
      xGrades: "{num} cijfers",
      rangeDesc: "tussen {min} en {max}",
      mean: "Gemiddelde",
      meanDescription: "Het ongewogen gemiddelde: het rekenkundig gemiddelde van de cijfers.",
      median: "Mediaan",
      medianDescription: "De mediaan: het middelste cijfer wanneer alle cijfers op volgorde worden gezet.",
      mode: "Modus",
      modeDescription: "De modus: het cijfer dat het vaakst voorkomt.",
      modes: "Modi",
      standardDeviation: "St.afw.",
      standardDeviationDescription: "De standaardafwijking: een maat voor de spreiding van de cijfers rondom het gemiddelde.",
      sufficient: "Voldoendes",
      sufficientDescription: "Het aantal cijfers dat een voldoende is.",
      insufficient: "Onvoldoendes",
      insufficientDescription: "Het aantal cijfers dat een onvoldoende is.",
      histogram: "Histogram",
      histogramBarDescription: "{frequency} cijfers tussen {rangeStart} en {rangeEnd}",
      trend: "Lijndiagram",
      howToAdd: "Selecteer en deselecteer losse cijfers, hele vakken of hele cijferlijsten door erop te klikken \nin het cijferoverzicht. \nJe kunt ook cijfers uit meerdere cijferlijsten selecteren. Gebruik de lijstkiezer linksboven.",
      openChart: "Agrandir le graphique"
    },
    sw: {
      searchPlaceholder: "Rechercher",
      showHiddenItems: "Éléments cachés",
      customSubject: "Ajouter une matière...",
      autoSubject: "Dériver matière intelligemment",
      subjectPrompt: "Tape le nom de la matière",
      hideStudyguide: "Cacher l'élément",
      hidden: "Masqué",
      periodN: "{periodOrdinal} période",
      periodMissing: "Période non définie"
    },
    tooltips: {
      startWidgetsNew: "Pas je widgetpaneel aan met deze knop.",
      cNewH: "Je cijferoverzicht is vernieuwd!",
      cNewDesc: "Omdat je gebruikmaakt van Study Tools, zie je een volledig vernieuwd cijferoverzicht met handige extra functies zoals een cijfercalculator en statistieken. \n\nKlik om een rondleiding te krijgen.",
      clNew: "Je ziet je laatste cijfers aan de rechterkant, en je cijferoverzicht aan de linkerkant.",
      ccNew: "De cijfercalculator bevindt zich nu hier.",
      csNew: "Hier kun je statistieken bekijken.",
      csSwitched: "Het statistiekenpaneel geeft nog statistieken weer voor een andere cijferlijst! \nSelectie wissen? Klik op '{text}'."
    }
  };

  // src/studytools/src/strings/la.json
  var la_default = {
    widgets: {
      logs: "Libres factorum",
      activities: "Actiones",
      messages: "Missa",
      homework: "Opus domum",
      assignments: "Iussus",
      grades: "Numeri",
      digitalclock: "Horologium disciplinum innovatio",
      analogclock: "Analoge klok",
      newGrades: "Numeri novi",
      newGrade: "Numerus novus",
      latestGrade: "Numeri priores"
    },
    views: {
      Start: "Principio",
      Vandaag: "Hodie",
      Agenda: "Index temporum",
      "To Do": "To-do",
      Lijst: "Index",
      "Mijn takenlijst": "Mijn takenlijst",
      Inzicht: "Inzicht",
      "Mijn To Do's voor vandaag": "Mijn to-do's voor vandaag",
      Afwezigheid: "Absentia",
      Cijfers: "Numeri",
      "Laatste cijfers": "Numeri priores",
      Cijferoverzicht: "Index numerorum",
      Examen: "Ultima Examinatio",
      LVS: "Systema Secuturum Discipulo",
      Logboeken: "Libres factorum",
      Toetsen: "Examinationes",
      OPP: "Consilia Conspectus Progressus",
      ELO: "Circumposita Discendi Computatro",
      Bronnen: "Fontes",
      Studiewijzers: "Viae studio",
      "Studiewijzer details": "Res singulae viae studio",
      Opdrachten: "Iussus",
      Portfolio: "Scrinium",
      Profiel: "Notae personae",
      Portfoliodocumenten: "Documenta de persona",
      "Beoordeelde producten": "Exitus iudicanti",
      Activiteiten: "Actiones",
      Inschrijven: "Dedere",
      Leermiddelen: "Facultates doctrinae",
      Berichten: "Missa",
      Bestellen: "Petere"
    },
    chips: {
      cancelled: "Expiratum",
      hw: "Opus domum",
      pw: "Opus temptationi",
      prelim: "Exam",
      so: "SO",
      mo: "MO",
      kwt: "Tempus Deligendi Opus",
      kwtregistered: "Deditum",
      info: "Informationes",
      important: "Maximus",
      attachments: "Attachiamenta",
      remark: "Opmerking",
      annotation: "Aantekening",
      graded: "Certum",
      exam: "Ultima Examinatio"
    },
    dates: {
      day: "Dies",
      nDays: "{num} Ad auroram",
      week: "Hebdomada",
      workweek: "Opus septimana",
      weekShort: "Wk",
      workweekShort: "Wk",
      now: "nunc",
      justNow: "modo",
      soon: "in momento",
      fewMinsAgo: "a pauci minutes ago",
      todayAtTime: "hodie at {time}",
      today: "hodie",
      yesterdayAtTime: "heri ad {time}",
      yesterday: "heri",
      lastWeekday: "ultima {weekday}",
      tomorrowAtTime: "cras ad {time}",
      tomorrow: "cras",
      weekdayAtTime: "{weekday} ad {time}",
      nextWeekday: "altera {weekday}",
      weekdayInWeek: "septimana {week}, {weekday}",
      weekdays: [
        "solis",
        "lunae",
        "martis",
        "mercurii",
        "iovis",
        "veneris",
        "saturni"
      ]
    },
    units: {
      kibibyte: "KiB"
    },
    greetings: {
      lateNight: "Goedenavond#;Goedenavond, nachtuil#;Fijne %savond#",
      evening: "Goedenavond#;Fijne %savond#",
      afternoon: "Goedemiddag#;Fijne %smiddag#",
      morning: "Goedemorgen#;Goeiemorgen#;Fijne %sochtend#",
      earlyNight: "Goedemorgen#;Goeiemorgen#;Goedemorgen, nachtuil#;Goedemorgen, vroege vogel#;Fijne %sochtend#",
      generic: "Welkom#;Hallo!;Welkom terug, %n#;Hey, %n#;Welkom terug#;Goedendag#"
    },
    toasts: {
      jumpedToDate: "Desiluit to {date}"
    },
    close: "Sluiten",
    reveal: "Onthullen",
    remainder: "Overige",
    Inklappen: "Collapse",
    Verborgen: "Occultus",
    Lijst: "Index",
    Tegel: "Tegel",
    scaleUp: "Schaal vergroten",
    scaleDown: "Schaal verkleinen",
    scaleReset: "Schaal herstellen",
    editWidgets: "Widgets bewerken",
    editWidget: "Widget bewerken",
    widget: "Widget",
    widgetDisclaimer: "Deze widget wordt niet op je startscherm weergegeven wanneer de widget geen relevante informatie bevat.",
    widgetClockDisclaimer: "De klok laat zien hoe ver je bent in je schooldag. Klik op de widget om de klok in volledig scherm te openen.",
    removeWidget: "Widget verwijderen uit je startscherm",
    remove: "Verwijderen",
    addWidget: "Widget toevoegen",
    add: "Toevoegen",
    moveUp: "Omhoog verplaatsen",
    moveDown: "Omlaag verplaatsen",
    editTeachers: "Docentennamen aanpassen",
    teacherNicknames: "Bijnamen docenten",
    editFinish: "Bewerken voltooien",
    finish: "Voltooien",
    done: "Gereed",
    save: "Opslaan",
    saved: "Opgeslagen",
    cancel: "Annuleren",
    renameX: '"{item}" hernoemen',
    collapseWidgets: "Widgetpaneel weergeven of verbergen",
    show: "Weergeven",
    hide: "Verbergen",
    Vooruit: "Vooruit",
    Achteruit: "Achteruit",
    Vandaag: "Hodie",
    Nieuwer: "Nieuwer",
    Ouder: "Ouder",
    selectDate: "Datum selecteren",
    none: "Geen",
    noEvents: "Geen afspraken",
    noEventsToday: "Geen afspraken vandaag",
    noEventsUntilDate: "Geen afspraken\n(tot in elk geval {date})",
    error: "Er is iets misgegaan",
    loading: "Loading...",
    loadingWidgets: "Onus contenta...",
    loadingWidget: "Onus '{title}' content...",
    hotkeyTooltip: "Sneltoets: Alt+{key}",
    unknown: "Onbekend",
    closedInterval: "{start} t/m {end}",
    details: "Details",
    lessonDetails: "Lesdetails",
    eventDetails: "Afspraakdetails",
    typeFile: "{type}-bestand",
    attachments: "Attachiamenta",
    attachment: "Bijlage",
    viewInAgenda: "Index temporum",
    column: "Kolom",
    description: "Omschrijving",
    level: "Niveau",
    weight: "Weegfactor",
    assessment: "Beoordeling",
    calculation: "Berekening",
    title: "Titel",
    subject: "Vak",
    period: "Periode",
    schoolHour: "Lesuur",
    schoolHourNum: "{numOrdinal} uur",
    start: "Begin",
    end: "Einde",
    location: "Locatie",
    remark: "Opmerking",
    annotation: "Aantekening",
    addAnnotation: "Typ hier om een aantekening toe te voegen...",
    teacher: "Docent",
    extra: "Extra",
    productDescription: "Werkomschrijving",
    added: "Toegevoegd",
    uploaded: "Geüpload",
    entered: "Ingevoerd",
    by: "door",
    taken: "Afgenomen",
    lastModified: "Laatst gewijzigd",
    fileSize: "Bestandsgrootte",
    fileType: "Bestandsindeling",
    repetition: "Herhaling",
    untilDate: "Tot {date}",
    completed: "Afgerond",
    register: "Dedere",
    kwtRegistration: "Keuzewerktijd",
    electivesRegistration: "Keuzeles",
    electivesAvailable: "Keuze mogelijk",
    electivesUnavailable: "Keuze niet mogelijk",
    electivesRegisteredDisclaimer: "Je keuze wordt verwerkt. Het kan enkele minuten duren voordat dit wordt weerspiegeld in je agenda.",
    allDay: "Hele dag",
    bold: "Vet",
    italic: "Cursief",
    underline: "Onderstrepen",
    toggleAll: "Alles (de)selecteren",
    selection: "Selectie",
    hb: {
      title: "Commendationes",
      subtitle: "Een gecureerde collectie hulpbronnen die je de toetsstof helpen beheersen"
    },
    cl: {
      title: "Lijstweergave",
      recents: "Numeri priores",
      emptyDesc: "Er zijn geen cijfers in deze cijferlijst.",
      sort: "Sorteren",
      sortByDateDesc: "Datum (nieuwste eerst)",
      sortByDateAsc: "Datum (oudste eerst)",
      sortByResultDesc: "Resultaat (hoogste eerst)",
      sortByResultAsc: "Resultaat (laagste eerst)"
    },
    cc: {
      title: "Numerus calculator",
      emptyDesc: "Bereken hier welk cijfer je moet halen of wat je gemiddelde zal zijn. \n\nKlik op een vak in het cijferoverzicht of selecteer individuele cijfers om te beginnen.",
      gradesInCalculation: "Cijfers in berekening",
      addedManually: "Handmatig ingevoerd",
      weightedAverage: "Gewogen gemiddelde",
      median: "Mediaan",
      totalWeight: "Gewicht",
      addCustomGrade: "Cijfer handmatig toevoegen",
      adviceCurrentlyNotPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende komen te staan.",
      adviceCurrentlyPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende te blijven staan.",
      adviceAboveUpperBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet hoger dan een {newAverage} komen te staan.",
      adviceBelowLowerBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet lager dan een {newAverage} komen te staan.",
      futureWeight: "Hoe vaak telt het volgende cijfer mee?",
      invalidGradeValue: "Voer een geldig cijfer in tussen {min} en {max}. Decimalen moeten met een punt worden ingevoerd.",
      howToAdd: "Hier kun je handmatig een cijfer toevoegen aan de berekening. \nWil je een cijfer toevoegen dat al in Magister staat? Zoek hem dan op \nin het cijferoverzicht en klik erop. Of klik op de naam van het vak."
    },
    cb: {
      title: "Cijferback-up",
      export: "Back-up maken",
      import: "Back-up herstellen",
      backUpThisTable: "Dit back-uppen",
      browse: "Bladeren...",
      exportDesc: "Kies deze optie om een back-up te maken van deze cijferlijst: {study} ({period}).",
      importDesc: "Heb je een back-upbestand? Kies dan deze optie.",
      importedDesc: "Je bekijkt een back-up van {study} ({period}) die is gemaakt op {date}.",
      error: "Er is een fout opgetreden bij het maken van de back-up. Wacht een minuutje en probeer het opnieuw.",
      avoidingRateLimit: "Er wordt een paar seconden gewacht, zodat Magister de verzoeken niet blokkeert. Even geduld...",
      done: "Back-up voltooid! Controleer je downloads."
    },
    cs: {
      title: "Statistieken",
      emptyDesc: "Selecteer cijferlijsten of individuele cijfers om statistieken te bekijken.",
      xGrade: "{num} cijfer",
      xGrades: "{num} cijfers",
      rangeDesc: "tussen {min} en {max}",
      mean: "Gemiddelde",
      meanDescription: "Het ongewogen gemiddelde: het rekenkundig gemiddelde van de cijfers.",
      median: "Mediaan",
      medianDescription: "De mediaan: het middelste cijfer wanneer alle cijfers op volgorde worden gezet.",
      mode: "Modus",
      modeDescription: "De modus: het cijfer dat het vaakst voorkomt.",
      modes: "Modi",
      standardDeviation: "St.afw.",
      standardDeviationDescription: "De standaardafwijking: een maat voor de spreiding van de cijfers rondom het gemiddelde.",
      sufficient: "Voldoendes",
      sufficientDescription: "Het aantal cijfers dat een voldoende is.",
      insufficient: "Onvoldoendes",
      insufficientDescription: "Het aantal cijfers dat een onvoldoende is.",
      histogram: "Histogram",
      histogramBarDescription: "{frequency} cijfers tussen {rangeStart} en {rangeEnd}",
      trend: "Lijndiagram",
      howToAdd: "Selecteer en deselecteer losse cijfers, hele vakken of hele cijferlijsten door erop te klikken \nin het cijferoverzicht. \nJe kunt ook cijfers uit meerdere cijferlijsten selecteren. Gebruik de lijstkiezer linksboven.",
      openChart: "Grafiek vergroten"
    },
    sw: {
      searchPlaceholder: "Ad quaerere",
      showHiddenItems: "Verborgen items",
      customSubject: "Ander vak...",
      autoSubject: "Vak intelligent afleiden",
      subjectPrompt: "Intra buxum nomen",
      hideStudyguide: "Studiewijzer verbergen",
      hidden: "Occultus",
      periodN: "Tempus {periodOrdinal}",
      periodMissing: "Nulla tempus"
    },
    tooltips: {
      startWidgetsNew: "Pas je widgetpaneel aan met deze knop.",
      cNewH: "Je cijferoverzicht is vernieuwd!",
      cNewDesc: "Omdat je gebruikmaakt van Study Tools, zie je een volledig vernieuwd cijferoverzicht met handige extra functies zoals een cijfercalculator en statistieken. \n\nKlik om een rondleiding te krijgen.",
      clNew: "Je ziet je laatste cijfers aan de rechterkant, en je cijferoverzicht aan de linkerkant.",
      ccNew: "De cijfercalculator bevindt zich nu hier.",
      csNew: "Hier kun je statistieken bekijken.",
      csSwitched: "Het statistiekenpaneel geeft nog statistieken weer voor een andere cijferlijst! \nSelectie wissen? Klik op '{text}'."
    }
  };

  // src/studytools/src/strings/nl.json
  var nl_default = {
    widgets: {
      logs: "Logboeken",
      activities: "Activiteiten",
      messages: "Berichten",
      homework: "Huiswerk",
      assignments: "Opdrachten",
      grades: "Cijfers",
      digitalclock: "Digitale klok",
      analogclock: "Analoge klok",
      newGrades: "Nieuwe cijfers",
      newGrade: "Nieuw cijfer",
      latestGrade: "Laatste cijfers"
    },
    views: {
      Start: "Start",
      Vandaag: "Vandaag",
      Agenda: "Agenda",
      "To Do": "To-do",
      Lijst: "Lijst",
      "Mijn takenlijst": "Mijn takenlijst",
      Inzicht: "Inzicht",
      "Mijn To Do's voor vandaag": "Mijn to-do's voor vandaag",
      Afwezigheid: "Afwezigheid",
      Cijfers: "Cijfers",
      "Laatste cijfers": "Laatste cijfers",
      Cijferoverzicht: "Cijferoverzicht",
      Examen: "Examen",
      LVS: "LVS",
      Logboeken: "Logboeken",
      Toetsen: "Toetsen",
      OPP: "OPP",
      ELO: "ELO",
      Bronnen: "Bronnen",
      Studiewijzers: "Studiewijzers",
      "Studiewijzer details": "Studiewijzerdetails",
      Opdrachten: "Opdrachten",
      Portfolio: "Portfolio",
      Profiel: "Profiel",
      Portfoliodocumenten: "Portfoliodocumenten",
      "Beoordeelde producten": "Beoordeelde producten",
      Activiteiten: "Activiteiten",
      Inschrijven: "Inschrijven",
      Leermiddelen: "Leermiddelen",
      Berichten: "Berichten",
      Bestellen: "Bestellen"
    },
    chips: {
      cancelled: "Vervallen",
      hw: "Huiswerk",
      pw: "Proefwerk",
      prelim: "Tentamen",
      so: "SO",
      mo: "MO",
      kwt: "KWT",
      kwtregistered: "Ingeschreven",
      info: "Informatie",
      important: "Belangrijk",
      attachments: "Bijlagen",
      remark: "Opmerking",
      annotation: "Aantekening",
      graded: "Beoordeeld",
      exam: "Examen"
    },
    dates: {
      day: "Dag",
      nDays: "{num} dagen",
      week: "Week",
      workweek: "Werkweek",
      weekShort: "Wk",
      workweekShort: "Wk",
      now: "nu",
      justNow: "zojuist",
      soon: "zometeen",
      fewMinsAgo: "een paar minuten geleden",
      todayAtTime: "vandaag om {time}",
      today: "vandaag",
      yesterdayAtTime: "gisteren om {time}",
      yesterday: "gisteren",
      lastWeekday: "afgelopen {weekday}",
      tomorrowAtTime: "morgen om {time}",
      tomorrow: "morgen",
      weekdayAtTime: "{weekday} om {time}",
      nextWeekday: "komende {weekday}",
      weekdayInWeek: "week {week}, {weekday}",
      weekdays: [
        "zondag",
        "maandag",
        "dinsdag",
        "woensdag",
        "donderdag",
        "vrijdag",
        "zaterdag"
      ]
    },
    units: {
      kibibyte: "KiB"
    },
    greetings: {
      lateNight: "Goedenavond#;Goedenavond, nachtuil#;Fijne %savond#",
      evening: "Goedenavond#;Fijne %savond#",
      afternoon: "Goedemiddag#;Fijne %smiddag#",
      morning: "Goedemorgen#;Goeiemorgen#;Fijne %sochtend#",
      earlyNight: "Goedemorgen#;Goeiemorgen#;Goedemorgen, nachtuil#;Goedemorgen, vroege vogel#;Fijne %sochtend#",
      generic: "Welkom#;Hallo!;Welkom terug, %n#;Hey, %n#;Welkom terug#;Goedendag#"
    },
    toasts: {
      jumpedToDate: "Gesprongen naar {date}"
    },
    close: "Sluiten",
    reveal: "Onthullen",
    remainder: "Overige",
    expand: "Uitvouwen",
    collapse: "Samenvouwen",
    Inklappen: "Inklappen",
    Verborgen: "Verborgen",
    Lijst: "Lijst",
    Tegel: "Tegel",
    scaleUp: "Schaal vergroten",
    scaleDown: "Schaal verkleinen",
    scaleReset: "Schaal herstellen",
    editWidgets: "Widgets bewerken",
    editWidget: "Widget bewerken",
    widget: "Widget",
    widgetDisclaimer: "Deze widget wordt niet op je startscherm weergegeven wanneer de widget geen relevante informatie bevat.",
    widgetClockDisclaimer: "De klok laat zien hoe ver je bent in je schooldag. Klik op de widget om de klok in volledig scherm te openen.",
    removeWidget: "Widget verwijderen uit je startscherm",
    remove: "Verwijderen",
    addWidget: "Widget toevoegen",
    add: "Toevoegen",
    moveUp: "Omhoog verplaatsen",
    moveDown: "Omlaag verplaatsen",
    editTeachers: "Docentennamen aanpassen",
    teacherNicknames: "Bijnamen docenten",
    editFinish: "Bewerken voltooien",
    finish: "Voltooien",
    done: "Gereed",
    save: "Opslaan",
    saved: "Opgeslagen",
    move: "Verplaatsen",
    cancel: "Annuleren",
    renameX: '"{item}" hernoemen',
    collapseWidgets: "Widgetpaneel weergeven of verbergen",
    show: "Weergeven",
    hide: "Verbergen",
    Vooruit: "Vooruit",
    Achteruit: "Achteruit",
    Vandaag: "Vandaag",
    Nieuwer: "Nieuwer",
    Ouder: "Ouder",
    selectDate: "Datum selecteren",
    none: "Geen",
    noEvents: "Geen afspraken",
    noEventsToday: "Geen afspraken vandaag",
    noEventsUntilDate: "Geen afspraken\n(tot in elk geval {date})",
    error: "Er is iets misgegaan",
    loading: "Laden...",
    loadingWidgets: "Widgets laden...",
    loadingWidget: "Widget '{title}' laden...",
    hotkeyTooltip: "Sneltoets: Alt+{key}",
    unknown: "Onbekend",
    closedInterval: "{start} t/m {end}",
    details: "Details",
    lessonDetails: "Lesdetails",
    eventDetails: "Afspraakdetails",
    typeFile: "{type}-bestand",
    attachments: "Bijlagen",
    attachment: "Bijlage",
    viewInAgenda: "Agenda",
    column: "Kolom",
    description: "Omschrijving",
    level: "Niveau",
    weight: "Weegfactor",
    assessment: "Beoordeling",
    calculation: "Berekening",
    title: "Titel",
    subject: "Vak",
    period: "Periode",
    schoolHour: "Lesuur",
    schoolHourNum: "{numOrdinal} uur",
    start: "Begin",
    end: "Einde",
    location: "Locatie",
    remark: "Opmerking",
    annotation: "Aantekening",
    addAnnotation: "Typ hier om een aantekening toe te voegen...",
    teacher: "Docent",
    extra: "Extra",
    productDescription: "Werkomschrijving",
    added: "Toegevoegd",
    uploaded: "Geüpload",
    entered: "Ingevoerd",
    by: "door",
    taken: "Afgenomen",
    lastModified: "Laatst gewijzigd",
    fileSize: "Bestandsgrootte",
    fileType: "Bestandsindeling",
    repetition: "Herhaling",
    untilDate: "Tot {date}",
    completed: "Afgerond",
    register: "Inschrijven",
    kwtRegistration: "Keuzewerktijd",
    electivesRegistration: "Keuzeles",
    electivesAvailable: "Keuze mogelijk",
    electivesUnavailable: "Keuze niet mogelijk",
    electivesRegisteredDisclaimer: "Je keuze wordt verwerkt. Het kan enkele minuten duren voordat dit wordt weerspiegeld in je agenda.",
    allDay: "Hele dag",
    bold: "Vet",
    italic: "Cursief",
    underline: "Onderstrepen",
    toggleAll: "Alles (de)selecteren",
    selection: "Selectie",
    hb: {
      title: "Aanbevelingen",
      subtitle: "Een gecureerde collectie hulpbronnen die je de toetsstof helpen beheersen"
    },
    cl: {
      title: "Lijstweergave",
      recents: "Laatste cijfers",
      emptyDesc: "Er zijn geen cijfers in deze cijferlijst.",
      sort: "Sorteren",
      sortByDateDesc: "Datum (nieuwste eerst)",
      sortByDateAsc: "Datum (oudste eerst)",
      sortByResultDesc: "Resultaat (hoogste eerst)",
      sortByResultAsc: "Resultaat (laagste eerst)"
    },
    cc: {
      title: "Cijfercalculator",
      emptyDesc: "Bereken hier welk cijfer je moet halen of wat je gemiddelde zal zijn. \n\nKlik op een vak in het cijferoverzicht of selecteer individuele cijfers om te beginnen.",
      gradesInCalculation: "Cijfers in berekening",
      addedManually: "Handmatig ingevoerd",
      weightedAverage: "Gewogen gemiddelde",
      median: "Mediaan",
      totalWeight: "Gewicht",
      addCustomGrade: "Cijfer handmatig toevoegen",
      adviceCurrentlyNotPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende komen te staan.",
      adviceCurrentlyPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende te blijven staan.",
      adviceAboveUpperBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet hoger dan een {newAverage} komen te staan.",
      adviceBelowLowerBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet lager dan een {newAverage} komen te staan.",
      futureWeight: "Hoe vaak telt het volgende cijfer mee?",
      invalidGradeValue: "Voer een geldig cijfer in tussen {min} en {max}. Decimalen moeten met een punt worden ingevoerd.",
      howToAdd: "Hier kun je handmatig een cijfer toevoegen aan de berekening. \nWil je een cijfer toevoegen dat al in Magister staat? Zoek hem dan op \nin het cijferoverzicht en klik erop. Of klik op de naam van het vak."
    },
    cb: {
      title: "Cijferback-up",
      export: "Back-up maken",
      import: "Back-up herstellen",
      backUpThisTable: "Dit back-uppen",
      browse: "Bladeren...",
      exportDesc: "Kies deze optie om een back-up te maken van deze cijferlijst: {study} ({period}).",
      importDesc: "Heb je een back-upbestand? Kies dan deze optie.",
      importedDesc: "Je bekijkt een back-up van {study} ({period}) die is gemaakt op {date}.",
      error: "Er is een fout opgetreden bij het maken van de back-up. Wacht een minuutje en probeer het opnieuw.",
      avoidingRateLimit: "Er wordt een paar seconden gewacht, zodat Magister de verzoeken niet blokkeert. Even geduld...",
      done: "Back-up voltooid! Controleer je downloads."
    },
    cs: {
      title: "Statistieken",
      emptyDesc: "Selecteer cijferlijsten of individuele cijfers om statistieken te bekijken.",
      xGrade: "{num} cijfer",
      xGrades: "{num} cijfers",
      rangeDesc: "tussen {min} en {max}",
      mean: "Gemiddelde",
      meanDescription: "Het ongewogen gemiddelde: het rekenkundig gemiddelde van de cijfers.",
      median: "Mediaan",
      medianDescription: "De mediaan: het middelste cijfer wanneer alle cijfers op volgorde worden gezet.",
      mode: "Modus",
      modeDescription: "De modus: het cijfer dat het vaakst voorkomt.",
      modes: "Modi",
      standardDeviation: "St.afw.",
      standardDeviationDescription: "De standaardafwijking: een maat voor de spreiding van de cijfers rondom het gemiddelde.",
      sufficient: "Voldoendes",
      sufficientDescription: "Het aantal cijfers dat een voldoende is.",
      insufficient: "Onvoldoendes",
      insufficientDescription: "Het aantal cijfers dat een onvoldoende is.",
      histogram: "Histogram",
      histogramBarDescription: "{frequency} cijfers tussen {rangeStart} en {rangeEnd}",
      trend: "Lijndiagram",
      howToAdd: "Selecteer en deselecteer losse cijfers, hele vakken of hele cijferlijsten door erop te klikken \nin het cijferoverzicht. \nJe kunt ook cijfers uit meerdere cijferlijsten selecteren. Gebruik de lijstkiezer linksboven.",
      openChart: "Grafiek vergroten"
    },
    sw: {
      periodN: "Periode {period}",
      periodMissing: "Periode onbekend",
      viewActive: "Actueel",
      viewArchived: "Archief",
      noActiveItems: "Er zijn geen actuele studiewijzers.",
      noArchivedItems: "Er zijn geen gearchiveerde of verborgen studiewijzers.",
      editSubject: "Vaktoewijzing wijzigen",
      editPeriod: "Periode wijzigen",
      search: "Zoeken...",
      searchResults: "Zoekresultaten",
      recognised: "Voorgesteld",
      current: "Huidig",
      selected: "Geselecteerd",
      editPeriodDisclaimer: "Laat leeg om geen periodenummer te tonen bij deze studiewijzer.",
      moveTo: "Naar {destination} verplaatsen",
      moveConfirm: "Wil je deze studiewijzer verplaatsen naar het tabblad '{destination}'?\nHij verschijnt dan niet langer in het tabblad '{origin}'.",
      moved: "Studiewijzer verplaatst naar tabblad '{destination}'.",
      expandAll: "Alles uitvouwen",
      collapseAll: "Alles samenvouwen"
    },
    tooltips: {
      startWidgetsNew: "Pas je widgetpaneel aan met deze knop.",
      cNewH: "Je cijferoverzicht is vernieuwd!",
      cNewDesc: "Omdat je gebruikmaakt van Study Tools, zie je een volledig vernieuwd cijferoverzicht met handige extra functies zoals een cijfercalculator en statistieken. \n\nKlik om een rondleiding te krijgen.",
      clNew: "Je ziet je laatste cijfers aan de rechterkant, en je cijferoverzicht aan de linkerkant.",
      ccNew: "De cijfercalculator bevindt zich nu hier.",
      csNew: "Hier kun je statistieken bekijken.",
      csSwitched: "Het statistiekenpaneel geeft nog statistieken weer voor een andere cijferlijst! \nSelectie wissen? Klik op '{text}'."
    }
  };

  // src/studytools/src/strings/sv.json
  var sv_default = {
    widgets: {
      logs: "Loggar",
      activities: "Aktiviteter",
      messages: "Meddelanden",
      homework: "Hemläxor",
      assignments: "Inlämningsuppgifter",
      grades: "Betyg",
      digitalclock: "Digital klocka",
      analogclock: "Analoge klok",
      newGrades: "Nya betyg",
      newGrade: "Nytt betyg",
      latestGrade: "Senaste betygen"
    },
    views: {
      Start: "Hem",
      Vandaag: "I dag",
      Agenda: "Kalender",
      "To Do": "To-do",
      Lijst: "Lista",
      "Mijn takenlijst": "Mijn takenlijst",
      Inzicht: "Översikt",
      "Mijn To Do's voor vandaag": "Mijn to-do's voor vandaag",
      Afwezigheid: "Frånvaro",
      Cijfers: "Betyg",
      "Laatste cijfers": "Senaste betygen",
      Cijferoverzicht: "Betygsöversikt",
      Examen: "Slutprov",
      LVS: "Skoladmin",
      Logboeken: "Loggar",
      Toetsen: "Prov",
      OPP: "Utvecklingsplanering",
      ELO: "Lärplattform",
      Bronnen: "Källor",
      Studiewijzers: "Studieguider",
      "Studiewijzer details": "Detaljer om studieguide",
      Opdrachten: "Inlämningsuppgifter",
      Portfolio: "Portfölj",
      Profiel: "Profil",
      Portfoliodocumenten: "Portföljfiler",
      "Beoordeelde producten": "Bedömt innehåll",
      Activiteiten: "Aktiviteter",
      Inschrijven: "Registrering",
      Leermiddelen: "Läromedel",
      Berichten: "Meddelanden",
      Bestellen: "Beställ"
    },
    chips: {
      cancelled: "Inställd",
      hw: "Hemläxor",
      pw: "Prov",
      prelim: "Tentamen",
      so: "Delprov",
      mo: "Muntligt prov",
      kwt: "Valbar",
      kwtregistered: "Registrerad",
      info: "Information",
      important: "Viktig",
      attachments: "Bilagor",
      remark: "Opmerking",
      annotation: "Aantekening",
      graded: "Betygsatt",
      exam: "Slutprov"
    },
    dates: {
      day: "Dag",
      nDays: "{num} dagar",
      week: "Vecka",
      workweek: "Arbetsvecka",
      weekShort: "Wk",
      workweekShort: "Wk",
      now: "nu",
      justNow: "nyss",
      soon: "snart",
      fewMinsAgo: "för några minuter sedan",
      todayAtTime: "i dag kl. {time}",
      today: "i dag",
      yesterdayAtTime: "i går kl. {time}",
      yesterday: "i går",
      lastWeekday: "föregående {weekday}",
      tomorrowAtTime: "i morgon kl. {time}",
      tomorrow: "i morgon",
      weekdayAtTime: "{weekday} kl. {time}",
      nextWeekday: "kommande {weekday}",
      weekdayInWeek: "{weekday}, vecka {week}",
      weekdays: [
        "söndag",
        "måndag",
        "tisdag",
        "onsdag",
        "torsdag",
        "fredag",
        "lördag"
      ]
    },
    units: {
      kibibyte: "KiB"
    },
    greetings: {
      lateNight: "God kväll#;God kväll, nattuggla#;Trevlig %sskväll#",
      evening: "God kväll#;Trevlig %sskväll#",
      afternoon: "God eftermiddag#;Trevlig %sseftermiddag#",
      morning: "God morgon#;Gomorron#;Trevlig %ssmorgon#",
      earlyNight: "God morgon#;Go'morron#;God morgon, nattuggla#;God morgon, morgonfågel#;Trevlig %ssmorgon#",
      generic: "Välkommen#;Hej!;Välkommen tillbaka, %n#;Hej, %n#;Välkommen tillbaka#;God dag#"
    },
    toasts: {
      jumpedToDate: "Hoppade till {date}"
    },
    close: "Stäng",
    reveal: "Onthullen",
    remainder: "Övriga",
    Inklappen: "Minimera",
    Verborgen: "Dold",
    Lijst: "Lista",
    Tegel: "Ruta",
    scaleUp: "Förstora storlek",
    scaleDown: "Förminska storlek",
    scaleReset: "Schaal herstellen",
    editWidgets: "Redigera widgetar",
    editWidget: "Widget bewerken",
    widget: "Widget",
    widgetDisclaimer: "Deze widget wordt niet op je startscherm weergegeven wanneer de widget geen relevante informatie bevat.",
    widgetClockDisclaimer: "Klockan visar hur långt du har kommit på din skoldag. Klicka på widgeten för att öppna klockan i helskärm.",
    removeWidget: "Ta bort widgeten från din hemskärm",
    remove: "Ta bort",
    addWidget: "Widget toevoegen",
    add: "Lägg till",
    moveUp: "Omhoog verplaatsen",
    moveDown: "Omlaag verplaatsen",
    editTeachers: "Redigera lärarnamn",
    teacherNicknames: "Smeknamn för lärare",
    editFinish: "Sluta redigera",
    finish: "Voltooien",
    done: "Gereed",
    save: "Opslaan",
    saved: "Opgeslagen",
    cancel: "Annuleren",
    renameX: '"{item}" hernoemen',
    collapseWidgets: "Visa eller dölj widgetpanelen",
    show: "Weergeven",
    hide: "Verbergen",
    Vooruit: "Framåt",
    Achteruit: "Bakåt",
    Vandaag: "I dag",
    Nieuwer: "Nyare",
    Ouder: "Äldre",
    selectDate: "Datum selecteren",
    none: "Geen",
    noEvents: "Geen afspraken",
    noEventsToday: "Inga händelser i dag",
    noEventsUntilDate: "Inga händelser\n(åtminstone fram till {date})",
    error: "Någonting gick fel",
    loading: "Läser in...",
    loadingWidgets: "Läser in widgetar...",
    loadingWidget: 'Läser in widgeten "{title}"...',
    hotkeyTooltip: "Sneltoets: Alt+{key}",
    unknown: "Onbekend",
    closedInterval: "{start} t/m {end}",
    details: "Details",
    lessonDetails: "Lesdetails",
    eventDetails: "Afspraakdetails",
    typeFile: "{type}-bestand",
    attachments: "Bilagor",
    attachment: "Bijlage",
    viewInAgenda: "Kalender",
    column: "Kolom",
    description: "Omschrijving",
    level: "Niveau",
    weight: "Weegfactor",
    assessment: "Beoordeling",
    calculation: "Berekening",
    title: "Titel",
    subject: "Vak",
    period: "Periode",
    schoolHour: "Lesuur",
    schoolHourNum: "{numOrdinal} uur",
    start: "Begin",
    end: "Einde",
    location: "Locatie",
    remark: "Opmerking",
    annotation: "Aantekening",
    addAnnotation: "Typ hier om een aantekening toe te voegen...",
    teacher: "Docent",
    extra: "Extra",
    productDescription: "Werkomschrijving",
    added: "Toegevoegd",
    uploaded: "Geüpload",
    entered: "Ingevoerd",
    by: "door",
    taken: "Afgenomen",
    lastModified: "Laatst gewijzigd",
    fileSize: "Bestandsgrootte",
    fileType: "Bestandsindeling",
    repetition: "Herhaling",
    untilDate: "Tot {date}",
    completed: "Afgerond",
    register: "Registrering",
    kwtRegistration: "Keuzewerktijd",
    electivesRegistration: "Keuzeles",
    electivesAvailable: "Keuze mogelijk",
    electivesUnavailable: "Keuze niet mogelijk",
    electivesRegisteredDisclaimer: "Je keuze wordt verwerkt. Het kan enkele minuten duren voordat dit wordt weerspiegeld in je agenda.",
    allDay: "Hele dag",
    bold: "Vet",
    italic: "Cursief",
    underline: "Onderstrepen",
    toggleAll: "Alles (de)selecteren",
    selection: "Selectie",
    hb: {
      title: "Rekommenderade",
      subtitle: "En samling resurser som hjälper dig att bemästra provinnehållet"
    },
    cl: {
      title: "Lijstweergave",
      recents: "Senaste betygen",
      emptyDesc: "Er zijn geen cijfers in deze cijferlijst.",
      sort: "Sorteren",
      sortByDateDesc: "Datum (nieuwste eerst)",
      sortByDateAsc: "Datum (oudste eerst)",
      sortByResultDesc: "Resultaat (hoogste eerst)",
      sortByResultAsc: "Resultaat (laagste eerst)"
    },
    cc: {
      title: "Betygskalkylator",
      emptyDesc: "Bereken hier welk cijfer je moet halen of wat je gemiddelde zal zijn. \n\nKlik op een vak in het cijferoverzicht of selecteer individuele cijfers om te beginnen.",
      gradesInCalculation: "Cijfers in berekening",
      addedManually: "Handmatig ingevoerd",
      weightedAverage: "Gewogen gemiddelde",
      median: "Mediaan",
      totalWeight: "Gewicht",
      addCustomGrade: "Cijfer handmatig toevoegen",
      adviceCurrentlyNotPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende komen te staan.",
      adviceCurrentlyPassing: "Haal tenminste een {newResult} die {newWeight}x meetelt om een voldoende te blijven staan.",
      adviceAboveUpperBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet hoger dan een {newAverage} komen te staan.",
      adviceBelowLowerBound: "Met een cijfer dat {newWeight}x meetelt, kun je niet lager dan een {newAverage} komen te staan.",
      futureWeight: "Hoe vaak telt het volgende cijfer mee?",
      invalidGradeValue: "Voer een geldig cijfer in tussen {min} en {max}. Decimalen moeten met een punt worden ingevoerd.",
      howToAdd: "Hier kun je handmatig een cijfer toevoegen aan de berekening. \nWil je een cijfer toevoegen dat al in Magister staat? Zoek hem dan op \nin het cijferoverzicht en klik erop. Of klik op de naam van het vak."
    },
    cb: {
      title: "Betygsfiler",
      export: "Back-up maken",
      import: "Back-up herstellen",
      backUpThisTable: "Dit back-uppen",
      browse: "Bladeren...",
      exportDesc: "Kies deze optie om een back-up te maken van deze cijferlijst: {study} ({period}).",
      importDesc: "Heb je een back-upbestand? Kies dan deze optie.",
      importedDesc: "Je bekijkt een back-up van {study} ({period}) die is gemaakt op {date}.",
      error: "Er is een fout opgetreden bij het maken van de back-up. Wacht een minuutje en probeer het opnieuw.",
      avoidingRateLimit: "Er wordt een paar seconden gewacht, zodat Magister de verzoeken niet blokkeert. Even geduld...",
      done: "Back-up voltooid! Controleer je downloads."
    },
    cs: {
      title: "Statistik",
      emptyDesc: "Selecteer cijferlijsten of individuele cijfers om statistieken te bekijken.",
      xGrade: "{num} cijfer",
      xGrades: "{num} cijfers",
      rangeDesc: "tussen {min} en {max}",
      mean: "Gemiddelde",
      meanDescription: "Het ongewogen gemiddelde: het rekenkundig gemiddelde van de cijfers.",
      median: "Mediaan",
      medianDescription: "De mediaan: het middelste cijfer wanneer alle cijfers op volgorde worden gezet.",
      mode: "Modus",
      modeDescription: "De modus: het cijfer dat het vaakst voorkomt.",
      modes: "Modi",
      standardDeviation: "St.afw.",
      standardDeviationDescription: "De standaardafwijking: een maat voor de spreiding van de cijfers rondom het gemiddelde.",
      sufficient: "Voldoendes",
      sufficientDescription: "Het aantal cijfers dat een voldoende is.",
      insufficient: "Onvoldoendes",
      insufficientDescription: "Het aantal cijfers dat een onvoldoende is.",
      histogram: "Histogram",
      histogramBarDescription: "{frequency} cijfers tussen {rangeStart} en {rangeEnd}",
      trend: "Lijndiagram",
      howToAdd: "Selecteer en deselecteer losse cijfers, hele vakken of hele cijferlijsten door erop te klikken \nin het cijferoverzicht. \nJe kunt ook cijfers uit meerdere cijferlijsten selecteren. Gebruik de lijstkiezer linksboven.",
      openChart: "Grafiek vergroten"
    },
    sw: {
      searchPlaceholder: "Sök",
      showHiddenItems: "Visa dolda föremål",
      customSubject: "Ändra skolämneskategorisering...",
      autoSubject: "Automatisk skolämneskategorisering",
      subjectPrompt: "Ange skolämnets namn",
      hideStudyguide: "Dölj studieguide",
      hidden: "Dold",
      periodN: "Period {period}",
      periodMissing: "Ingen period angiven"
    },
    tooltips: {
      startWidgetsNew: "Pas je widgetpaneel aan met deze knop.",
      cNewH: "Je cijferoverzicht is vernieuwd!",
      cNewDesc: "Omdat je gebruikmaakt van Study Tools, zie je een volledig vernieuwd cijferoverzicht met handige extra functies zoals een cijfercalculator en statistieken. \n\nKlik om een rondleiding te krijgen.",
      clNew: "Je ziet je laatste cijfers aan de rechterkant, en je cijferoverzicht aan de linkerkant.",
      ccNew: "De cijfercalculator bevindt zich nu hier.",
      csNew: "Hier kun je statistieken bekijken.",
      csSwitched: "Het statistiekenpaneel geeft nog statistieken weer voor een andere cijferlijst! \nSelectie wissen? Klik op '{text}'."
    }
  };

  // src/studytools/src/shim/auth.js
  var MARGIN_MS = 5e3;
  function expiryOf(header) {
    try {
      const payload = header.split(" ").pop().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(atob(payload)).exp * 1e3 || Infinity;
    } catch {
      return Infinity;
    }
  }
  function userIdIn(url) {
    const id = String(url).split("/personen/")[1]?.split(/[/?#]/)[0];
    return id?.length > 2 ? id : null;
  }
  function fromOidcStorage() {
    for (const storage2 of [sessionStorage, localStorage]) {
      for (let index = 0; index < storage2.length; index++) {
        const key = storage2.key(index);
        if (!key?.startsWith("oidc.user:")) continue;
        try {
          const { access_token: token, expires_at: expiresAt } = JSON.parse(storage2.getItem(key));
          if (token && (!expiresAt || expiresAt * 1e3 > Date.now() + MARGIN_MS)) return `Bearer ${token}`;
        } catch {
        }
      }
    }
    return null;
  }
  function fromPerformance() {
    const entries = performance.getEntriesByType("resource");
    for (let index = entries.length - 1; index >= 0; index--) {
      const id = entries[index].name.startsWith(`${location.origin}/`) && userIdIn(entries[index].name);
      if (id) return id;
    }
    return null;
  }
  function createAuth() {
    let captured = null;
    let capturedUserId = null;
    let accountUserId = null;
    let accountRequest = null;
    let accountAskedAt = 0;
    window.addEventListener("message", (event) => {
      if (event.source !== window || event.data?.source !== "studytools-auth") return;
      const { authorization, url } = event.data;
      if (typeof authorization === "string" && /^bearer /i.test(authorization)) {
        captured = { header: authorization, expires: expiryOf(authorization) };
      }
      capturedUserId = userIdIn(url) || capturedUserId;
    });
    const token = () => captured && captured.expires > Date.now() + MARGIN_MS ? captured.header : fromOidcStorage();
    const userId = () => capturedUserId || fromPerformance() || accountUserId;
    const askAccount = (authorization) => {
      if (!accountUserId && Date.now() - accountAskedAt > 3e4) accountRequest = null;
      if (!accountRequest) accountAskedAt = Date.now();
      accountRequest ||= fetch(`${location.origin}/api/account?noCache=0`, {
        headers: { Authorization: authorization, "X-Request-Source": "study-tools" }
      }).then((response) => response.ok ? response.json() : null).then((account) => {
        accountUserId = account?.Persoon?.Id ? String(account.Persoon.Id) : null;
      }).catch((error) => console.warn("[StudyTools] account lookup failed", error));
      return accountRequest;
    };
    async function ready(timeout = 5e3) {
      const deadline = Date.now() + timeout;
      for (; ; ) {
        const authorization = token();
        if (authorization && !userId()) {
          await Promise.race([askAccount(authorization), new Promise((resolve) => setTimeout(resolve, deadline - Date.now()))]);
        }
        if (authorization && userId()) return true;
        if (Date.now() >= deadline) return false;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    return { token, userId, ready };
  }

  // shared/download.js
  var REVOKE_DELAY_MS = 3e4;
  function downloadFile(content, filename, mimeType) {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  }

  // shared/settings-ui.css
  var settings_ui_default = ".us-dialog {\n  width: min(560px, calc(100vw - 24px));\n  max-height: min(760px, calc(100vh - 40px));\n  margin: auto;\n  padding: 0;\n  border: 0;\n  border-radius: 14px;\n  background: var(--us-ground);\n  color: var(--us-ink);\n  box-shadow: var(--us-shadow);\n  overflow: hidden;\n}\n\n.us-dialog[open] {\n  display: flex;\n  flex-direction: column;\n}\n\n.us-dialog::backdrop {\n  background: rgba(0, 0, 0, 0.42);\n}\n\n.us-head,\n.us-foot {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex: none;\n  padding: 12px 16px;\n}\n\n.us-head {\n  border-bottom: 1px solid var(--us-rule);\n}\n\n.us-foot {\n  flex-wrap: wrap;\n  border-top: 1px solid var(--us-rule);\n}\n\n.us-head h2 {\n  flex: 1;\n  margin: 0;\n  font-size: 16px;\n  font-weight: 650;\n}\n\n.us-close {\n  display: inline-grid;\n  place-items: center;\n  width: 30px;\n  height: 30px;\n  border: 0;\n  border-radius: 8px;\n  background: transparent;\n}\n\n.us-close:hover {\n  background: var(--us-ground-2);\n}\n\n.us-body {\n  flex: 1;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  padding: 4px 16px 16px;\n}\n\n.us-heading {\n  margin: 18px 0 4px;\n  font-size: 13px;\n  font-weight: 650;\n}\n\n.us-note {\n  margin: 0 0 6px;\n  color: var(--us-ink-2);\n}\n\n.us-field {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  padding: 9px 0;\n  border-top: 1px solid var(--us-rule);\n}\n\n.us-field__text {\n  flex: 1;\n  min-width: 0;\n}\n\n.us-field__label {\n  display: block;\n}\n\n.us-field__description {\n  display: block;\n  color: var(--us-ink-2);\n  font-size: 12px;\n}\n\n.us-field input[type='text'],\n.us-field input[type='number'],\n.us-field select {\n  max-width: 220px;\n  padding: 5px 8px;\n  border: 1px solid var(--us-rule);\n  border-radius: 7px;\n  background: var(--us-ground-2);\n}\n\n.us-field input[type='number'] {\n  width: 84px;\n}\n\n.us-field input[type='checkbox'] {\n  width: 17px;\n  height: 17px;\n  margin: 0;\n  accent-color: var(--us-accent);\n}\n\n.us-field input[type='color'] {\n  width: 44px;\n  height: 28px;\n  padding: 2px;\n  border: 1px solid var(--us-rule);\n  border-radius: 7px;\n  background: var(--us-ground-2);\n}\n\n.us-status {\n  flex: 1;\n  color: var(--us-ink-2);\n  text-align: right;\n}\n\n.us-status--error {\n  color: var(--us-danger);\n}\n";

  // shared/settings-ui.js
  var HOST_ID = "us-settings-host";
  var CLOSE_ICON = "M18 6 6 18M6 6l12 12";
  var DEFAULT_TEXT = {
    reset: "Reset",
    confirmReset: "Click again to reset",
    export: "Export",
    import: "Import",
    close: "Close",
    imported: "Settings imported",
    invalid: "This is not a valid settings file",
    resetDone: "Defaults restored"
  };
  var optionOf = (option) => typeof option === "object" ? option : { value: option, label: String(option) };
  var readers = {
    checkbox: (input) => input.checked,
    number: (input) => {
      const value = input.valueAsNumber;
      if (!Number.isFinite(value)) return void 0;
      const min = input.min === "" ? -Infinity : Number(input.min);
      const max = input.max === "" ? Infinity : Number(input.max);
      return Math.min(max, Math.max(min, value));
    }
  };
  function createControl(field) {
    if (field.type === "select") {
      return createElement(
        "select",
        {},
        ...field.options.map(optionOf).map(({ value, label }) => createElement("option", { value: String(value), text: label }))
      );
    }
    const { min, max, step, placeholder } = field;
    return createElement("input", { type: field.type, min, max, step, placeholder });
  }
  function createField(field, store) {
    const control = createControl(field);
    const read = () => {
      if (field.type === "select") return field.options.map(optionOf).find(({ value }) => String(value) === control.value)?.value;
      return (readers[field.type] || ((input) => input.value))(control);
    };
    const show = (value) => {
      if (field.type === "checkbox") control.checked = Boolean(value);
      else if (control.value !== String(value ?? "")) control.value = String(value ?? "");
    };
    control.addEventListener("change", () => {
      const value = read();
      show(value ?? store.get(field.key));
      if (value !== void 0) store.set({ [field.key]: value });
    });
    const row2 = createElement(
      "label",
      { class: "us-field" },
      createElement(
        "span",
        { class: "us-field__text" },
        createElement("span", { class: "us-field__label", text: field.label }),
        field.description && createElement("span", { class: "us-field__description", text: field.description })
      ),
      control
    );
    return { element: row2, update: (values) => show(values[field.key]) };
  }
  function createItem(item, store) {
    if (item.type === "heading") {
      const element = createElement(
        "div",
        {},
        createElement("h3", { class: "us-heading", text: item.label }),
        item.description && createElement("p", { class: "us-note", text: item.description })
      );
      return { element, update: () => {
      } };
    }
    if (item.type === "custom") return item.render(store);
    return createField(item, store);
  }
  function pickValid(candidate, defaults) {
    if (!candidate || typeof candidate !== "object") return null;
    const entries = Object.entries(candidate).filter(
      ([key, value]) => Object.hasOwn(defaults, key) && (defaults[key] === null || typeof value === typeof defaults[key])
    );
    return entries.length ? Object.fromEntries(entries) : null;
  }
  function openSettings({ title, schema, store, css = "", text: textOverrides = {}, onClose }) {
    const text = { ...DEFAULT_TEXT, ...textOverrides };
    const { host, root } = createUiHost(HOST_ID, settings_ui_default + css);
    const status = createElement("span", { class: "us-status", role: "status" });
    const setStatus = (message, error = false) => {
      status.textContent = message;
      status.classList.toggle("us-status--error", error);
    };
    const items = schema.map((item) => ({ ...createItem(item, store), visible: item.visible }));
    const update = (values) => {
      for (const { element, update: updateItem, visible } of items) {
        element.hidden = visible ? !visible(values) : false;
        updateItem(values);
      }
    };
    const button = (label, onclick, extraClass = "") => createElement("button", { type: "button", class: `us-button ${extraClass}`.trim(), text: label, onclick });
    let resetArmed = null;
    const resetButton = button(text.reset, async () => {
      if (!resetArmed) {
        resetButton.textContent = text.confirmReset;
        resetArmed = setTimeout(() => {
          resetArmed = null;
          resetButton.textContent = text.reset;
        }, 3e3);
        return;
      }
      clearTimeout(resetArmed);
      resetArmed = null;
      resetButton.textContent = text.reset;
      await store.reset();
      setStatus(text.resetDone);
    });
    const exportButton = button(text.export, () => {
      const payload = { script: title, exportedAt: (/* @__PURE__ */ new Date()).toISOString(), settings: store.get() };
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      downloadFile(JSON.stringify(payload, null, 2), `${slug}.json`, "application/json");
    });
    const fileInput = createElement("input", { type: "file", accept: ".json,application/json", hidden: true });
    fileInput.addEventListener("change", async () => {
      const [file] = fileInput.files;
      fileInput.value = "";
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const patch = pickValid(parsed?.settings ?? parsed, store.defaults);
        if (!patch) throw new TypeError("No known settings in file");
        await store.set(patch);
        setStatus(text.imported);
      } catch (error) {
        console.warn(`[${title}] import failed`, error);
        setStatus(text.invalid, true);
      }
    });
    const importButton = button(text.import, () => fileInput.click());
    const dialog = createElement(
      "dialog",
      { class: "us-dialog", "aria-label": title },
      createElement(
        "header",
        { class: "us-head" },
        createElement("h2", { text: title }),
        createElement(
          "button",
          { type: "button", class: "us-close", title: text.close, "aria-label": text.close, onclick: () => dialog.close() },
          createIcon(CLOSE_ICON)
        )
      ),
      createElement("div", { class: "us-body" }, ...items.map(({ element }) => element)),
      createElement("footer", { class: "us-foot" }, resetButton, exportButton, importButton, fileInput, status)
    );
    const unsubscribe = store.subscribe(update);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("keydown", (event) => event.stopPropagation());
    dialog.addEventListener("close", () => {
      unsubscribe();
      clearTimeout(resetArmed);
      host.remove();
      onClose?.();
    });
    update(store.get());
    root.append(dialog);
    dialog.showModal();
    return { close: () => dialog.close(), root };
  }

  // src/studytools/src/themePresets.js
  var presets = [
    {
      name: "Standaard",
      author: "Magister & Quinten Althues",
      "ptheme": "auto,207,95,55",
      "pagecolor": "false,0,0,7",
      "wallpaper": "none,",
      "wallpaper-opacity": 0.2,
      "sidecolor": "false,207,95,55",
      "decoration": "none,",
      "decoration-size": 1,
      "appbarcolor": "false,207,95,47",
      "shape": 8,
      "custom-css": "",
      "custom-css2": ""
    },
    {
      name: "Zeegroen",
      author: "Quinten Althues",
      "ptheme": "auto,161,51,41",
      "decoration": "waves,"
    },
    {
      name: "Pastelroze",
      author: "Quinten Althues",
      "ptheme": "light,341,44,66",
      "decoration": "stripes,"
    },
    {
      name: "Hawaï",
      author: "Quinten Althues",
      "ptheme": "light,180,50,40",
      "wallpaper": "custom,https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/misc/wallpaper.webp",
      "decoration": "custom,https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/misc/hawaii.webp"
    },
    {
      name: "Vaporwave",
      author: "Quinten Althues",
      "ptheme": "dark,275,100,60",
      "wallpaper": "custom,https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/misc/vaporwave.webp",
      "decoration": "custom,https://wallpapers.com/images/hd/80s-neon-veqvixadrbra13q4.jpg"
    },
    {
      name: "Wilde Westen",
      author: "Quinten Althues",
      "ptheme": "dark,10,80,50",
      "wallpaper": "custom,https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/misc/wildwest.webp",
      "decoration": "custom,https://static.vecteezy.com/system/resources/previews/023/592/503/non_2x/american-desert-landscape-western-background-vector.jpg"
    },
    {
      name: "Discord",
      author: "Quinten Althues",
      "ptheme": "dark,235,48,85",
      "pagecolor": "true,223,6.7,20.6",
      "sidecolor": "true,220,6.5,18",
      "appbarcolor": "true,225,6.3,12.5",
      "shape": 10,
      "custom-css": ":root{--st-background-secondary:#232428}#st-widgets{background-color:var(--st-side-background);border-left:none;box-shadow:none}#st-start-fab,.menu-footer{background-color:#232428;border-top:none}.menu-button figure img{content:url(https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSieyaZb-hSOtWnc6wha3QQlMLL8_cfvr2WIQ&s);display:block !important}"
    },
    {
      name: "Minecraft",
      author: "TheOakTrees & Nick Verbruggen",
      thumbnail: "https://i.imgur.com/V5loO5Z.png",
      "ptheme": "dark,0,0,48.2",
      "pagecolor": "false,223,6.7,20.6",
      "wallpaper": "custom,https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/minecraft/landscape.webp",
      "sidecolor": "true,0,0,43.5",
      "decoration": "custom,https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/minecraft/dirt.webp",
      "decoration-size": 0.8,
      "appbarcolor": "true,0,0,43.5",
      "shape": 0,
      "custom-css": `.examen-widget,.main-menu .caption,.st-title,.title,h2,h3{font-family:var(--st-font-family-secondary)!important}@font-face{font-family:Minecraftia;src:url("https://unpkg.com/@south-paw/typeface-minecraft@1.0.0/files/minecraft.woff2") format("woff2"),url("https://unpkg.com/@south-paw/typeface-minecraft@1.0.0/files/minecraft.woff") format("woff");font-weight:600}:root{--st-font-family-primary:Minecraftia!important;--st-font-family-secondary:Minecraftia!important;--st-background-secondary:#000000a6}:host{--title-font:Minecraftia!important;--subtitle-font:Minecraftia!important}body{--dna-font-family-base:Minecraftia!important;--dna-font-family-header:Minecraftia!important}.examen-widget,.title,h2,h3{font:var(--st-font-family-secondary)!important}.main-menu .caption:not(#st-start-header-title-wrapper *),.main-menu li.submenu.ng-scope>a,.main-menu li>a,.st-title:not(#st-start-header-title-wrapper *){font-size:small}dna-button{color:var(--st-contrast-accent)}.menu-host{margin-left:-90px;padding-left:90px;width:calc(240px + 90px)}.menu-host.collapsed-menu{width:calc(64px + 90px)}.appbar-host{z-index:1;background:0 0}.logo .logo-expanded.ng-scope{content:url(https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/minecraft/magister.webp)!important;scale:1.2!important;margin:21px!important;padding-bottom:15px!important}.logo-collapsed{content:url(https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/minecraft/m.webp)!important;padding-bottom:15px!important}#st-start-today-view-popover,#st-widgets,.ng-isolate-scope .content-container{background:url(https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/minecraft/dirt.webp)!important}#aanwezigheid thead,#st-start-today-view,#st-start-fab,#st-widget-grades,.appbar .menu-button,.appbar>div>a:not(.st-metric),.block h3,.main-menu a,.st-button.icon,.st-button.segment.st-dropdown-segment,dna-button-bar[slot=actions]>*,dna-button-group[slot=actions]>*,input[type=checkbox]+label>span{cursor:pointer;overflow:hidden;white-space:nowrap;user-select:none;border-radius:0;background:url('https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/minecraft/button.png') center/cover #999;image-rendering:pixelated;border:2px solid #000;box-shadow:inset -2px -4px #0004,inset 2px 2px #fff5!important}.appbar>div>a:not(.st-metric){border:none}.st-button.icon{box-sizing:content-box}#st-start-fab,#st-widget-grades,.st-button.segment.st-dropdown-segment.active{background:url('https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/minecraft/buttonoff.png') center/cover #999}.appbar .menu-button>*{border-radius:0!important}#aanwezigheid thead *{background-color:transparent!important;border-color:none!important}#aanwezigheid :not(.fold) thead,#aanwezigheid thead:hover,.block h3:hover,.block:not(.fold) h3,.main-menu a:hover{border:2px solid #fff!important;text-shadow:2px 2px #202013CC!important}.block h3{border:2px solid #000!important;text-shadow:none!important}.main-menu li.active>a,.main-menu li.active>a:active,.main-menu li.active>a:hover,.main-menu li.submenu.ng-scope.active>a,.main-menu li.submenu.ng-scope.active>a:active,.main-menu li.submenu.ng-scope.active>a:hover,.main-menu li.submenu.ng-scope>a:active,.main-menu li>a:active{border:2px solid #fff;text-shadow:2px 2px #202013CC!important;font-size:small}ul.tabs li::after{background-color:transparent}input[type=checkbox]:checked+label>span{cursor:pointer;overflow:hidden;white-space:nowrap;user-select:none;border-radius:0;background:url('https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/themeassets/minecraft/button.png') center/cover #999;image-rendering:pixelated;border:2px solid #fff!important;box-shadow:inset -2px -4px #0004,inset 2px 2px #fff5!important;text-shadow:2px 2px #202013CC!important}.block .content,.fancy-select .k-multiselect-wrap.k-floatwrap,.fancy-select .k-widget.k-multiselect.k-header.select.all-items-selected,.fancy-select .k-widget.k-multiselect.k-header.select.all-items-selected.k-state-hover,.tabsheet .block,.tabsheet .block .content{background-color:transparent!important;border:none!important}.block .content fieldset{background-color:var(--st-background-secondary)!important}.widget.ng-scope .block h3 b{font-size:large;position:absolute;left:50%;top:50%;translate:-50% -50%}#st-start-fab{background-color:var(--st-background-secondary);padding:8px!important}#st-start-fab>*{color:#fff}#st-widget-digitalclock:hover{background-color:#4d3828!important}#faux-label{left:145px!important}`
    },
    {
      name: "Human",
      author: "Nick Verbruggen",
      thumbnail: "https://i.imgur.com/EFedQLr.png",
      "ptheme": "dark,212,91,34",
      "pagecolor": "false,45,98,43",
      "wallpaper": "custom,https://i.imgur.com/9oyX79l.jpeg",
      "wallpaper-opacity": 1,
      "sidecolor": "false,212,98,24",
      "decoration-size": 0.8,
      "appbarcolor": "false,212,98,21",
      "custom-css": ".appbar .menu-button,.appbar .menu-button a,.fancy-select .k-button,.main-menu a,.main-menu li.submenu.ng-scope>a,.main-menu li>a,.st-button.icon,.st-button.segment.st-dropdown-segment,.tabs>:not(:only-child){transition:.35s,background-color .2s!important}.menu-footer,.table-grid-layout.normaal.ng-scope th{transition:background .4s,width .4s,letter-spacing .4s}.menu-footer:hover{letter-spacing:6px}#scheduler,.menu-host{backdrop-filter:blur(10px)}.k-scheduler-table .k-nonwork-hour{background-color:transparent!important}:root{--st-background-primary:#1a1a1abd;--st-background-secondary:#1a1a1a7a;--st-background-tertiary:#1a1a1a7a;--st-foreground-primary:#fff;--st-foreground-secondary:#dddddd;--st-foreground-insignificant:#888;--st-foreground-accent:#ffffffbf;--st-accent-primary:#1a1a1a7a;--st-accent-primary-dark:#1a1a1a;--st-accent-tertiary:#1a1a1abd;--st-side-background:#1a1a1a7a;--st-appbar-background:hsla(0, 0%, 0%, 0.3);--st-highlight-primary:#1a1a1a7a;--st-highlight-subtle:#181f24;--st-highlight-ok:#1a4c38;--st-highlight-warn:#511f1f;--st-highlight-info:#0f314d}::-webkit-scrollbar{width:8px}::-webkit-scrollbar-track{background:0 0}::-webkit-scrollbar-thumb{background:#1a1a1a41;border-radius:18px}::-webkit-scrollbar-thumb:hover{background:var(--st-background-primary)}.content-container.full-width.ng-isolate-scope::-webkit-scrollbar{width:0!important}#st-start[data-widgets-collapsed=false],#st-start[data-widgets-collapsed]{padding-right:20px!important}#st-start[data-widgets-collapsed=true],.container .view.ng-scope{padding-right:10px!important}.menu-host{background-image:none;background-color:var(--st-background-secondary);border-top-right-radius:18px;border-bottom-right-radius:18px;margin-top:10px}#st-widgets,.appbar-host,.menu,.menu-footer,ul.tabs li::after{background-color:transparent}.appbar-host{margin-top:10px;margin-left:10px}.appbar-host,.menu-host{height:auto}.appbar-host .ng-isolate-scope{height:100%;display:grid}#st-start-fab,#st-widgets-list,.appbar,.k-scheduler-layout.k-scheduler-workWeekview .k-scheduler-times .k-scheduler-table tr{background-color:var(--st-background-secondary)}.appbar{z-index:100;border-top-left-radius:18px;border-bottom-left-radius:18px}.menu.ng-scope{border-bottom-left-radius:0}#st-widgets{border-left:none;box-shadow:none}#st-widgets-list{height:fit-content;border-radius:18px;margin-top:10px;max-height:calc(100vh - 94px)}.st-button.icon:hover{scale:1.15;box-shadow:0 0 13px rgba(0,0,0,.5)}.st-button.icon:active{scale:0.85;box-shadow:0 0 13px rgba(0,0,0,.5)}.appbar .menu-button,.appbar .menu-button a{border-radius:8px}.appbar .menu-button:hover{scale:1.15;box-shadow:0 0 13px rgba(0,0,0,.5);border-radius:8px}.appbar .menu-button:active{scale:0.95;box-shadow:0 0 13px rgba(0,0,0,.5);border-radius:8px}.fancy-select .k-button:hover,.st-button.segment.st-dropdown-segment:hover{scale:1.05;box-shadow:0 0 13px rgba(0,0,0,.5)}.main-menu a:hover,.main-menu li.active>a,.main-menu li.active>a:hover,.main-menu li.submenu.ng-scope.active>a,.main-menu li.submenu.ng-scope.active>a:hover,.tabs>:not(:only-child):hover{scale:1.05;box-shadow:0 0 13px rgba(0,0,0,.5);border-radius:10px}.main-menu li.active>a:active,.main-menu li.submenu.ng-scope.active>a:active,.main-menu li.submenu.ng-scope>a:active,.main-menu li>a:active{scale:0.95;box-shadow:0 0 8px rgba(0,0,0,.3);border-radius:10px}.menu-button{border-radius:50%}.menu-footer,.menu-footer:hover{border-radius:18px}#afsprakenLijst .k-grid-content *,.content-container.full-width.ng-isolate-scope .wide-widget *,.menu-footer,table.table-grid-layout.normaal.ng-scope *{border-top:none}.menu-footer:active{letter-spacing:0;border-radius:18px}input[type=checkbox]+label>span,input[type=checkbox]:checked+label>span{background-color:transparent!important;border:var(--st-border)!important}.fancy-select .k-button:hover{background-color:#63636396!important}.content fieldset .fancy-select:hover .k-dropdown-wrap.k-state-default{transition:.35s,background-color .2s!important;background-color:#63636396!important;scale:1.02;border-radius:3px;box-shadow:0 0 13px rgba(0,0,0,.5)}.table-grid-layout.normaal.ng-scope th{width:30%;padding-top:4px;padding-left:7px}.table-grid-layout.normaal.ng-scope th:hover{width:70%;letter-spacing:3px}.table-grid-layout.normaal.ng-scope th:active{letter-spacing:0;width:70%}.table-grid-layout.normaal.ng-scope th:not(:hover){width:30%}#agenda-section .content-container,.content-container.full-width.ng-isolate-scope{border:none}.table-grid-layout:last-child{border-bottom-left-radius:18px;border-bottom-right-radius:18px;overflow:hidden}#st-widget-digitalclock{border-radius:18px;border:none}#st-start-now{border-color:var(--st-foreground-accent);margin-right:3px!important}#st-start-now-label{background-color:var(--st-foreground-accent);color:#000!important}#st-start-now-label::before{color:var(--st-foreground-accent)}#st-appbar-week:hover{scale:1.1;opacity:1;transition:scale .1s,opacity .1s}#scheduler{background:var(--st-background-secondary)!important}span.nrblock{background:var(--st-background-primary)!important;color:#fff!important;margin-right:8px!important}.k-scheduler-header.k-state-default{padding-right:0!important}.k-scheduler-content::-webkit-scrollbar{width:0!important}#st-wedit,#st-wedit-done,#st-widgets{border-radius:var(--st-border-radius)}#st-widgets{margin-bottom:20px;margin-top:10px}#st-wedit{translate:-40px;margin-top:22px;margin-bottom:20px;height:-webkit-fill-available}#st-wedit-done{width:-webkit-fill-available;height:-webkit-fill-available;margin-right:16px;margin-left:16px;background:0 0}#st-wedit-done:active(){transform:scale(1)}"
    },
    {
      name: "Glasplaten",
      author: "Jesse Nicolaï",
      thumbnail: "https://i.imgur.com/V0sugf6.png",
      "ptheme": "dark,207,95,3",
      "wallpaper": "custom,https://i.imgur.com/MAfI42c.jpg",
      "wallpaper-opacity": 0.85,
      "shape": 12,
      "custom-css": '.sm-grid.k-grid .k-grid-content .k-grouping-row .group-header-content,tr.k-grouping-row.ng-scope{backdrop-filter:blur(5px);margin-left:-25px!important;font-size:large!important;text-align:center!important;background-color:var(--st-appbar-background)}.st-list-item+.st-list-item::before{content:none}::-webkit-scrollbar{display:none}td.ng-binding{font-size:14px}*{-ms-overflow-style:none;scrollbar-width:none}.st-list-item{border:none}.main-menu li,.st-button,.appbar .menu-button,dna-button{transition:all .1s}.main-menu li:active,.st-button:active,.appbar .menu-button:active,dna-button:active{transform:scale(.96)!important}.main-menu li:hover,.st-button:hover,.appbar .menu-button:hover,dna-button:hover{transform:scale(1.04)}.st-button.segment,.st-start-event,a,dna-button{transition:.1s}.main-menu li a{background-color:#00000020;height:42px!important;transition:.1s}.main-menu li.children li.submenu>a:hover,.main-menu>li.active>a,.main-menu>li.active>a:hover,.main-menu>li.children.expanded>a,.main-menu>li.children.expanded>a:hover,.main-menu>li>a:hover{background-color:#00000030;backdrop-filter:blur(5px)}.main-menu li.children li.submenu>a:active,.main-menu>li.active>a,.main-menu>li.active>a:active,.main-menu>li.children.expanded>a,.main-menu>li.children.expanded>a:active,.main-menu>li>a:active{background-color:#00000025;backdrop-filter:blur(5px)}.appbar{flex-direction:column-reverse;padding-top:15px}.appbar>div>a,.menu-button figure img,a.appbar-button{border-radius:var(--st-border-radius)}.appbar .menu-button{height:40px!important;width:40px!important;flex:none}.appbar .user-menu{bottom:-187px!important}.appbar .help-popup-menu::after,.appbar .user-menu::after{bottom:200px!important}.appbar .popup-menu{left:45px!important;z-index:1003!important}.menu-host .logo{margin-left:27px!important;margin-top:26px!important;margin-bottom:21px!important}table.table-grid-layout td a{font-size:medium;color:#00d9ff;text-decoration:underline}td.ng-binding[data-ng-bind="leermiddel.Vak.Afkorting"]{font-size:large;font-weight:700;text-align:center}.appbar:has(.user-menu) .menu-button:has(#help-menu){display:none!important}div.menu-button.ng-scope>a>span,a#user-menu>span,#menu-berichten-new>span,.menu-button>a>span{z-index:1002!important;backdrop-filter:blur(5px);background-color:var(--st-appbar-background)!important}.st-title{color:var(--st-foreground-primary)!important}#st-widget-homework .st-list-content p,.st-list-content{color:var(--st-foreground-accent)}:root{--st-highlight-primary:#00000025;--st-background-secondary:transparent;--st-appbar-background:#00000050;--st-side-background:#00000025;--st-foreground-accent:#fff;--st-border:none}table.table-grid-layout tr,table.table-grid-layout td,div.ngRow:hover>:not(.unselectable),.card,table.table-grid-layout{border:none!important}.ngHeaderSortColumn{background:var(--st-appbar-background);backdrop-filter:blur(5px)}div.loading-overlay{background:var(--st-appbar-background)!important}.block h3,table.table-grid-layout th{border:none}.st-segmented-control{background-color:transparent;padding-inline:0;height:auto}table.table-grid-layout td+td{border-left:none}#st-start-header-buttons{backdrop-filter:blur(5px);padding:5px;border-radius:var(--st-border-radius)}.k-state-selected,.k-state-selected:link,.k-state-selected:visited,.k-list>.k-state-selected,.k-list>.k-state-highlight,.k-panel>.k-state-selected,.k-ghost-splitbar-vertical,.k-ghost-splitbar-horizontal,.k-draghandle.k-state-selected:hover,.k-scheduler .k-scheduler-toolbar .k-state-selected,.k-scheduler .k-today.k-state-selected,.k-marquee-color{background-color:var(--st-side-background)}.st-event{transition:.3s all;border-radius:var(--st-border-radius)}.st-list-timestamp{color:white}.st-sch-day-body-label{backdrop-filter:blur(5px);background-color:var(--st-side-background);width:100%}div#st-start-today-view-popover,.k-popup.k-list-container{backdrop-filter:blur(5px);background-color:var(--st-side-background)}#st-start-header-buttons>.st-button.icon,#st-start-today-view{background-color:var(--st-side-background);border-radius:var(--st-border-radius);margin-left:0}.st-dropdown>.st-dropdown-current{color:white}.sm-grid.k-grid .k-grid-content td{border:none}.st-chip.important,.st-chip,.st-chip.ok,.st-chip.warn{text-align:center;width:80px;backdrop-filter:blur(5px);background-color:var(--st-side-background);border:2px solid var(--st-chip-info-border)}.st-chip.important{background-color:var(--st-background-tertiary)}.st-snackbar,.st-event-number,.st-widget[data-render-type=Tegel],.subtitle aside{backdrop-filter:blur(5px);background-color:var(--st-side-background)}.st-event-number{font-weight:bold;border:none}.st-event-wrapper{border:none}#st-widgets{box-shadow:none}.st-widget-grades-item[data-unread="true"]{background-image:none}.menu-host .menu{position:fixed!important;margin-left:64px!important}.menu-footer:hover{background-color:transparent!important}.menu-footer>a{width:10%!important}.appbar-host{z-index:1001!important}.appbar .popup-menu::after{border-right:6px solid var(--st-background-overlay)}span#faux-label{display:none!important}.collapsed-menu .main-menu>li>a>span{color:white!important;background:var(--st-background-overlay);border:none!important;z-index:9999999!important}.appbar .popup-menu h3{text-align:center;padding-left:0}.appbar .popup-menu{border-radius:12px}.main-menu>li.active>a{background-color:var(--st-appbar-background)}.main-menu li.children li.submenu.active>a{background-color:var(--st-appbar-background)}[data-ongoing="true"] .st-event-number{background-color:#fff;color:#000}.st-event-wrapper[data-ongoing="true"]{background-color:transparent}div#aanwezigheid,section.main.opdrachten-section,.content-container.ng-isolate-scope,.content-container.multi-columns.tri-columns.ng-isolate-scope,.content-container{background-color:var(--st-appbar-background);backdrop-filter:blur(5px);border-radius:var(--st-border-radius)}#st-widget-digitalclock-wrapper>div[data-done="true"]::after{background-color:var(--st-appbar-background)}.list-view .st-event>*,.menu-host .logo a,.appbar>div>a i,.appbar-icon,#st-widgets-list .st-widget,span#st-start-header-title,.loading-animation,a#st-appbar-week>*{user-select:none}.st-sch-day-body-label{font:500 16px var(--st-font-family-primary);line-height:.9}.st-sch-day-body[data-today="true"].st-sch-day-body-label>div{width:15px;background-color:transparent;color:var(--st-contrast-accent)}'
    },
    {
      name: "Bliss",
      author: "Quinten Althues",
      thumbnail: "https://i.imgur.com/yf4PdNa.png",
      "ptheme": "light,206,100,41.6",
      "wallpaper": "custom,https://external-preview.redd.it/uhq5zTcMPM3tOW_fbUz4PayDt_5pkEXdyXXoRWs3XOg.jpg?auto=webp&s=e06461124c1ccfdba7e9ece763b644ff68eeb06b",
      "wallpaper-opacity": 1,
      "sidecolor": "true,217,60.8,48",
      "decoration": "none,",
      "appbarcolor": "true,205,88.7,48.6",
      "shape": 4,
      "custom-css": `.appbar-host,.menu-host{z-index: 500;background-size: 100% 40px;width: 100%;height: 40px;padding: 0}.appbar,.appbar-host{min-width: max-content}:root{--st-background-secondary: light-dark(#fff, #111);--st-menu-collapse: disallow;--st-font-family-primary: 'Franklin Gothic Medium', 'Franklin Gothic', 'Verdana', 'Tahoma', system-ui;--st-font-hero: 21px var(--st-font-family-primary);--st-font-family-secondary: 'Tahoma', system-ui;--st-foreground-accent: #000}body>.container{grid-template: 'view view' 1fr'menu appbar' 40px/1fr auto;display: grid;padding-right: 0 !important}body>.container>.view{max-height: calc(100vh - 40px);max-width: none !important}.menu-host{background-image: url(https://raw.githubusercontent.com/QkeleQ10/http-resources/refs/heads/main/study-tools/themeassets/magisterxp/taskbar.png);container-type: size}.appbar .menu-button>a:hover>span:after,.popup-menu:after,.menu-host .logo,.menu-host .menu-footer,.menu>#faux-label,.spacer{display: none !important}.appbar-host{background-image: url(https://raw.githubusercontent.com/QkeleQ10/http-resources/refs/heads/main/study-tools/themeassets/magisterxp/tray.png)}.appbar{flex-direction: row;justify-content: center;gap: 2px;padding: 0 12px}.appbar>.menu-button{width: 32px;scale: .9;max-height: none !important;margin-bottom: 0 !important;overflow: visible !important}.appbar>.menu-button>a{width: 32px;background-color: #0000 !important}#st-appbar-metrics{order: 1;margin: 0 12px;translate: 0}#st-appbar-week{display: flex !important}#st-appbar-week,#st-appbar-week:before{font: 12px/10px var(--st-font-family-secondary);opacity: 1 !important}.menu-container{scrollbar-width: auto;margin-top: 0;margin-bottom: -15px;padding-top: 0;overflow-x: auto;max-height: none !important;overflow-y: hidden !important}.gripper,.main-menu>li>a,.menu-container:hover{margin-bottom: 0}.main-menu{align-items: center;gap: 2px;display: flex;margin-left: 0 !important}.main-menu>li{background-color: #0000;background-image: url(https://raw.githubusercontent.com/QkeleQ10/http-resources/refs/heads/main/study-tools/themeassets/magisterxp/buttons.png);background-position-y: 0;background-repeat: no-repeat;background-size: auto 144px;flex-shrink: 0;width: 135px;height: 36px}@container (width<1000px){.main-menu>li{background-image: url(https://raw.githubusercontent.com/QkeleQ10/http-resources/refs/heads/main/study-tools/themeassets/magisterxp/buttons-tiny.png);width: 36px}.main-menu>li span{display: none}}.main-menu>li:hover{background-position-y: -36px}.main-menu>li.active,.main-menu>li:active{background-position-y: -72px}.main-menu>li.active:hover{background-position-y: -108px}.main-menu>li:first-of-type{z-index: 1;background-image: url(https://raw.githubusercontent.com/QkeleQ10/http-resources/refs/heads/main/study-tools/themeassets/magisterxp/start.png);background-size: auto 123px;height: 40px;position: sticky;left: 0;width: 125px !important}.main-menu>li:first-of-type:hover{background-position-y: -41px}.main-menu>li:first-of-type.active,.main-menu>li:first-of-type:active{background-position-y: -82px}.main-menu>li:first-of-type>*{opacity: 0}.main-menu>li>a{background-color: #0000;height: 100%}.main-menu>li.active>a,.main-menu>li.active>a:hover,.main-menu>li>a>span{font: 12px Tahoma}.main-menu>li:not(.expanded) .popup-menu{display: none}.popup-menu,.appbar .popup-menu{bottom: 40px;left: unset;background-color: #fff;border: 1px solid #000;border-radius: 0;width: 180px;font: 12px Tahoma;animation: none;position: fixed}.appbar .popup-menu{translate: -50%}.popup-menu>ul{color: #000;margin-left: 0 !important}.popup-menu>ul>li{margin: 2px;margin-left: 2px !important}.popup-menu>ul>li>a{height: 24px;margin: 0;color: currentColor !important}.popup-menu>ul>li.active,.popup-menu>ul>li:hover{background-color: var(--st-side-background);color: #fff}#st-start-header-buttons>.st-button.icon,#st-start-header-greeting,#st-start-header-title{color: var(--st-foreground-accent) !important}.content-container,.view>iframe{background-color: var(--st-background-primary) !important}.view>iframe{height: calc(100vh - 40px) !important}.app-container{background-image: url(https://raw.githubusercontent.com/QkeleQ10/http-resources/refs/heads/main/study-tools/themeassets/magisterxp/welcome.jpg);background-size: 100% 100%;&:after{content: '';background: linear-gradient(#0000, #fff5, #0000);width: 1px;height: 75vh;display: block;position: fixed;top: 15vh;bottom: 15vh;left: calc(45vw + 16px);}header .product-logo{filter: grayscale(1) brightness(10);position: fixed;height: 4rem;top: 50%;left: 45vw;translate: calc(-100% - 32px) calc(-50% - 25px);}header .company-logo{filter: grayscale(1) brightness(10);opacity: 0.2;}footer{--st-foreground-accent: #fff;justify-content: end;transform: translateY(-24px);}.podium_container{width: 100%;.podium{background-color: transparent;border: none;box-shadow: none;position: fixed;top: 50%;left: 45vw;translate: 32px -50%;h1{ display: none; }h2{position: absolute;top: 50%;left: -80px;translate: -100% calc(-50% + 25px);color: #fff;}}}& *{font-family: var(--st-font-family-secondary)}}.gripper{align-content: center;min-width: 36px;min-height: 36px;margin-bottom: 0;scale: .6}.appbar .menu-button>a:hover>span{top: unset;left: unset;color: #000;font: 13px var(--st-font-family-secondary);text-transform: none;background-color: #ffffe2;border-radius: 0;padding: 3px;bottom: 46px;box-shadow: 2px 2px 3px .75px #0005;border-color: #000 !important}`
    }
  ];
  var propertyKeys = ["ptheme", "pagecolor", "wallpaper", "wallpaper-opacity", "sidecolor", "decoration", "decoration-size", "appbarcolor", "shape", "custom-css", "custom-css2"];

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

  // src/studytools/src/settings.js
  var settings_default = [
    {
      id: "theme",
      settings: [
        {
          id: "ptheme",
          title: "Algemeen",
          type: "ThemeColors",
          default: "auto,207,95,55"
        },
        {
          id: "pagecolor",
          title: "Achtergrondkleur",
          subtitle: "Achtergrond",
          type: "ColorOverrideSetting",
          default: "false,0,0,7"
        },
        {
          id: "wallpaper",
          title: "Achtergrondafbeelding",
          type: "DecorationPickerSetting",
          default: "none,"
        },
        {
          id: "wallpaper-opacity",
          title: "Achtergrondtransparantie",
          type: "Slider",
          display: "inline",
          default: 0.2,
          format: "percent",
          decimals: 0,
          min: 0.05,
          max: 1,
          step: 0.05,
          conditions: [
            { settingId: "wallpaper", operator: "not starting with", value: "none" }
          ]
        },
        {
          id: "sidecolor",
          title: "Menubalkkleur",
          subtitle: "Menubalk",
          type: "ColorOverrideSetting",
          default: "false,207,95,55"
        },
        {
          id: "decoration",
          title: "Menubalkdecoratie",
          type: "DecorationPickerSetting",
          default: "none,"
        },
        {
          id: "decoration-size",
          title: "Menubalkdecoratieformaat",
          type: "Slider",
          display: "inline",
          default: 1,
          format: "percent",
          decimals: 0,
          min: 0.5,
          max: 3,
          step: 0.1,
          conditions: [
            { settingId: "decoration", operator: "not starting with", value: "none" }
          ]
        },
        {
          id: "appbarcolor",
          title: "Appbalkkleur",
          subtitle: "Appbalk",
          type: "ColorOverrideSetting",
          default: "false,207,95,47"
        },
        {
          id: "shape",
          title: "Hoekstraal",
          type: "Slider",
          default: 8,
          format: "px",
          decimals: 0,
          min: 0,
          max: 20,
          step: 1
        },
        {
          id: "custom-css",
          title: "Aangepaste CSS",
          type: "LinkToOptionsTab",
          default: ""
        },
        {
          id: "custom-css2",
          hide: true,
          default: ""
        }
      ]
    },
    {
      id: "login",
      settings: [
        {
          id: "magisterLogin-enabled",
          title: "Automatisch inloggen",
          default: true
        },
        {
          id: "magisterLogin-username",
          title: "Gebruikersnaam",
          subtitle: "Je gebruikersnaam wordt vanzelf ingevoerd.",
          type: "Text",
          default: "",
          conditions: [
            { settingId: "magisterLogin-enabled", operator: "equal", value: true }
          ]
        },
        {
          id: "magisterLogin-email",
          title: "Microsoft-account",
          subtitle: "Vul het e-mailadres in van je Microsoft-schoolaccount—als je school gebruikmaakt van Single Sign On via Microsoft. Dit account wordt tijdens het inloggen aangeklikt.",
          type: "Text",
          fieldType: "email",
          default: "",
          conditions: [
            { settingId: "magisterLogin-enabled", operator: "equal", value: true }
          ]
        }
      ]
    },
    {
      id: "sidebar",
      settings: [
        {
          id: "magister-appbar-week",
          title: "Weeknummer in menubalk",
          default: true
        },
        {
          id: "shortcuts",
          title: "Snelkoppelingen menubalk",
          type: "ShortcutsEditor",
          default: [
            { icon: "", href: "$SCHOOLNAAM.zportal.nl/app", hotkey: "z" }
          ]
        },
        {
          id: "magister-picture",
          title: "Profielfoto",
          type: "SingleChoice",
          default: "hide",
          options: [
            {
              value: "show",
              title: "Schoolfoto",
              icon: "photo_camera_front"
            },
            {
              value: "custom",
              title: "Aangepast",
              icon: "add_photo_alternate"
            },
            {
              value: "hide",
              title: "Verbergen",
              icon: "visibility_off"
            }
          ]
        },
        {
          id: "magister-picture-source",
          title: "Profielfoto kiezen",
          type: "ImageInput",
          default: null,
          conditions: [
            { settingId: "magister-picture", operator: "equal", value: "custom" }
          ]
        },
        {
          id: "hotkeys-enabled",
          title: "Sneltoetsen",
          subtitle: "Houd Alt ingedrukt en druk op een letter op je toetsenbord voor snelle navigatie.",
          default: true
        }
        // {
        //     id: 'hotkeys-quick',
        //     title: "Snellere sneltoetsen",
        //     subtitle: "Op de startpagina zijn sneltoetsen bruikbaar zonder Alt ingedrukt te hoeven houden.",
        //     default: false,
        //     conditions: [
        //         { settingId: 'hotkeys-enabled', operator: 'equal', value: true },
        //     ],
        // },
      ]
    },
    {
      id: "start",
      settings: [
        {
          id: "start-enabled",
          title: "Pagina Start",
          subtitle: "De pagina 'Vandaag' is nu 'Start'. Daarin zie je je rooster en gepersonaliseerde widgets. Aanvullende opties op Magister zelf.",
          default: true
        },
        {
          id: "start-schedule-view",
          title: "Roosterlay-out",
          type: "SingleChoice",
          default: "schedule",
          conditions: [
            { settingId: "start-enabled", operator: "equal", value: true }
          ],
          options: [
            {
              value: "schedule",
              title: "Agenda",
              icon: "calendar_view_day"
            },
            {
              value: "list",
              title: "Lijst",
              icon: "list"
            }
          ]
        },
        {
          id: "start-event-display",
          title: "Roosterafspraken",
          type: "SingleChoice",
          default: "normal",
          conditions: [
            { settingId: "start-enabled", operator: "equal", value: true }
          ],
          options: [
            {
              value: "normal",
              title: "Modern",
              icon: "psychology"
            },
            {
              value: "legacy",
              title: "Klassiek",
              icon: "smartphone"
            }
          ]
        },
        {
          id: "start-schedule-extra-day",
          title: "Volgende roosterdag tonen",
          subtitle: "Springen naar de eerstvolgende dag met lessen wanneer er vandaag geen lessen (meer) zijn. Alleen in de weergavemodus 'Dag'.",
          default: true,
          conditions: [
            { settingId: "start-enabled", operator: "equal", value: true }
          ]
        },
        {
          id: "start-schedule-view-persist",
          title: "Laatst bekeken roosterweergave onthouden",
          subtitle: "De laatst gebruikte roosterweergave wordt onthouden zelfs als je Magister sluit.",
          default: false,
          conditions: [
            { settingId: "start-enabled", operator: "equal", value: true }
          ]
        },
        {
          id: "start-event-details",
          title: "Afspraakdetails in dialoogvenster",
          subtitle: "Als je klikt op een roosterafspraak, wordt er een dialoogvenster geopend met meer informatie over de afspraak.",
          default: true,
          conditions: [
            { settingId: "start-enabled", operator: "equal", value: true }
          ]
        }
      ]
    },
    {
      id: "grades",
      settings: [
        {
          id: "cc",
          title: "Vernieuwd cijferoverzicht",
          subtitle: "Met handige cijfercalculator, leuke statistieken en een back-upfunctie.",
          default: true
        },
        {
          id: "insufficient",
          title: "Onvoldoendes in cijferoverzicht",
          type: "SingleChoice",
          default: "underline",
          options: [
            {
              value: "underline",
              title: "Rode onderstreping",
              icon: "format_underlined"
            },
            {
              value: "textcolor",
              title: "Rode tekstkleur",
              icon: "format_color_text"
            },
            {
              value: "background",
              title: "Rode achtergrond",
              icon: "format_color_fill"
            },
            {
              value: "off",
              title: "Niet anders kleuren",
              icon: "block"
            }
          ]
        },
        // {
        //     id: "grade-col-grouping",
        //     title: "Cijferkolomweergave",
        //     type: "SingleChoice",
        //     default: "KolomNummer",
        //     options: [
        //         {
        //             value: "KolomNummer",
        //             title: "Kolomnummer"
        //         },
        //         {
        //             value: "KolomKop",
        //             title: "Kolomkop"
        //         },
        //     ]
        // },
        {
          id: "c-minimum",
          title: "Ondergrens cijfers",
          type: "Slider",
          default: 1,
          decimals: 1,
          min: 0,
          max: 100,
          step: 1
        },
        {
          id: "c-maximum",
          title: "Bovengrens cijfers",
          type: "Slider",
          default: 10,
          decimals: 1,
          min: 0,
          max: 100,
          step: 1
        },
        {
          id: "suf-threshold",
          title: "Voldoendegrens",
          type: "Slider",
          default: 5.5,
          decimals: 2,
          min: "c-minimum",
          max: "c-maximum",
          step: 0.01
        },
        {
          id: "ignore-grade-columns",
          title: "Te negeren cijferkolommen",
          subtitle: "Cijferkolommen met deze kolomkoppen worden op sommige plekken genegeerd. Gescheiden door puntkomma's (;).",
          type: "Text",
          default: "%klaar;#tedoen;#gedaan;gedr;verantw;welb;capa;tekortpunten;tekort"
        }
      ]
    },
    {
      id: "studyguide",
      settings: [
        {
          id: "sg-enabled",
          title: "Studiewijzers rangschikken",
          subtitle: "Studiewijzers zullen worden gegroepeerd op vak.",
          default: true
        },
        {
          id: "sg-show-period",
          title: "Periodenummers bij studiewijzers",
          subtitle: "In plaats van de naam van de studiewijzer.",
          default: true,
          conditions: [
            { settingId: "sg-enabled", operator: "equal", value: true }
          ]
        },
        {
          id: "sg-scroll-current-week",
          title: "Huidige week in studiewijzer",
          subtitle: "Er wordt automatisch gescrolld naar de huidige week.",
          default: true,
          conditions: [
            { settingId: "sg-enabled", operator: "equal", value: true }
          ]
        },
        {
          id: "sg-inline-attachments",
          title: "Bijlagen voorvertonen",
          subtitle: "Bijlagen van studiewijzers worden in een nieuw tabblad geopend in plaats van direct gedownload.",
          default: true,
          conditions: [
            { settingId: "sg-enabled", operator: "equal", value: true }
          ]
        }
        // {
        //     id: "sg-resources-auto",
        //     title: "Aanbevelingen",
        //     subtitle: "Soms wordt er een gecureerde collectie hulpbronnen getoond in de zijbalk.",
        //     default: true,
        //     conditions: [
        //         { settingId: 'sg-enabled', operator: 'equal', value: true }
        //     ],
        // },
      ]
    },
    {
      id: "about",
      settings: [
        {
          id: "language",
          title: "Taal",
          subtitle: "Experimenteel",
          type: "SingleChoice",
          default: "nl-NL",
          options: [
            {
              value: "nl-NL",
              title: "Nederlands"
            },
            {
              value: "en-GB",
              title: "English"
            },
            {
              value: "fr-FR",
              title: "Français"
            },
            {
              value: "de-DE",
              title: "Deutsch"
            },
            {
              value: "sv-SE",
              title: "Svenska"
            },
            {
              value: "la-LA",
              title: "Latina lingua"
            }
          ]
        },
        {
          id: "beta-options",
          title: "Experimentele opties",
          default: false
        },
        {
          id: "menu-beta",
          title: "Experimenteel menu",
          subtitle: "Experimenteel.",
          conditions: [
            { settingId: "beta-options", operator: "equal", value: true }
          ],
          default: false
        },
        {
          id: "additional-appointments",
          title: "Keuzelessen inladen",
          subtitle: "Experimenteel. Kan voor vertraging zorgen.",
          conditions: [
            { settingId: "beta-options", operator: "equal", value: true }
          ],
          default: true
        },
        {
          id: "darken-content",
          title: "Inhoud donker maken",
          subtitle: "Experimenteel. Studiewijzers en opdrachten donker maken indien het donkere thema actief is.",
          conditions: [
            { settingId: "beta-options", operator: "equal", value: true }
          ],
          default: true
        }
        // TODO: setting to disable color adaptation for dark theme
      ]
    }
  ];

  // src/studytools/src/shim/modules.js
  var modules_default = {
    id: "modules",
    description: "Herlaad Magister om een wijziging overal door te voeren.",
    settings: [
      {
        id: "module-style",
        title: "Magister zelf opmaken",
        subtitle: "Uitzetten als een pagina van Magister er stuk uitziet. De onderdelen van Study Tools houden hun opmaak.",
        default: true
      },
      { id: "module-books", title: "Leermiddelen hernoemen", default: true },
      { id: "module-wrapped", title: "Study Tools Wrapped", subtitle: "Jaaroverzicht, alleen in de zomer.", default: true },
      { id: "module-announcements", title: "Mededelingen van de maker", default: true }
    ]
  };

  // src/studytools/src/shim/storage.js
  var categories = [...settings_default, modules_default];
  var DEFAULTS = Object.fromEntries(
    categories.flatMap((category) => category.settings.map((setting) => [setting.id, setting.default]))
  );
  var keysOf = (query) => query === null || query === void 0 ? null : typeof query === "object" && !Array.isArray(query) ? Object.keys(query) : [query].flat(2);
  function layered(area, { defaults = {}, virtual = {} } = {}) {
    const get = async (query) => {
      const keys = keysOf(query);
      const items = await area.get(keys);
      for (const key of keys ?? Object.keys({ ...defaults, ...virtual })) {
        const value = virtual[key] ? virtual[key]() : items[key] ?? structuredClone(defaults[key]);
        if (virtual[key]) delete items[key];
        if (value !== void 0 && value !== null) items[key] = value;
      }
      return items;
    };
    return {
      ...area,
      get: (query, callback) => {
        const result = get(query);
        if (typeof callback !== "function") return result;
        result.then(callback, (error) => {
          console.error("[StudyTools] storage read failed", error);
          callback(structuredClone(defaults));
        });
        return void 0;
      }
    };
  }
  function sessionArea() {
    const prefix = "studytools.session.";
    const read = (key) => {
      const raw = sessionStorage.getItem(prefix + key);
      return raw === null ? void 0 : JSON.parse(raw);
    };
    return {
      get: async (query) => Object.fromEntries((keysOf(query) || []).map((key) => [key, read(key)]).filter(([, value]) => value !== void 0)),
      set: (items, callback) => {
        for (const [key, value] of Object.entries(items)) sessionStorage.setItem(prefix + key, JSON.stringify(value));
        callback?.();
      }
    };
  }
  function createStorage(auth2) {
    const token = { token: auth2.token, "token-date": () => auth2.token() ? Date.now() : void 0 };
    return {
      sync: layered(createStorageArea("studytools.sync.", "sync"), { defaults: DEFAULTS, virtual: { "user-id": auth2.userId } }),
      local: layered(createStorageArea("studytools.local.", "local"), { virtual: token }),
      session: layered(sessionArea(), { virtual: token })
    };
  }

  // src/studytools/src/shim/settings-dialog.css
  var settings_dialog_default = ".st-controls {\n  display: inline-flex;\n  flex-wrap: wrap;\n  justify-content: flex-end;\n  align-items: center;\n  gap: 8px;\n  max-width: 62%;\n}\n\n.st-controls [hidden] {\n  display: none;\n}\n\n.st-block {\n  display: flex;\n  flex-direction: column;\n  align-items: stretch;\n  gap: 8px;\n  padding: 8px 0;\n}\n\n.st-block textarea,\n.st-shortcut input {\n  box-sizing: border-box;\n  min-width: 0;\n  padding: 6px 8px;\n  border: 1px solid rgba(128, 128, 128, 0.5);\n  border-radius: 6px;\n  background: transparent;\n  color: inherit;\n  font: 13px ui-monospace, Menlo, monospace;\n}\n\n.st-shortcuts {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.st-shortcut {\n  display: grid;\n  grid-template-columns: 1fr 64px auto;\n  gap: 6px;\n}\n";

  // src/studytools/src/shim/settings-dialog.js
  var HEADINGS = {
    theme: "Thema",
    login: "Inloggen",
    sidebar: "Menubalk",
    start: "Start",
    grades: "Cijfers",
    studyguide: "Studiewijzers",
    about: "Overig",
    modules: "Onderdelen"
  };
  var DECORATIONS = [["none", "Geen"], ["waves", "Golven"], ["zig-zag", "Zigzag"], ["polka-dot", "Stippen"], ["stripes", "Strepen"], ["lego", "Noppen"], ["custom", "Eigen afbeelding (URL)"]];
  var WALLPAPERS = [["none", "Geen"], ["custom", "Eigen afbeelding (URL)"]];
  var THEMES = [["auto", "Systeem"], ["light", "Licht"], ["dark", "Donker"]];
  var PICTURE_SIZE = 256;
  function hslToHex(h, s, l) {
    const channel = (n) => {
      const k = (n + h / 30) % 12;
      const value = l / 100 - s / 100 * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(value * 255).toString(16).padStart(2, "0");
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
  }
  function hexToHsl(hex) {
    const [r, g, b] = [1, 3, 5].map((start2) => parseInt(hex.slice(start2, start2 + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const delta = max - Math.min(r, g, b);
    const l = max - delta / 2;
    const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
    const h = delta === 0 ? 0 : max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
    return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
  }
  var row = (label, description, ...controls) => createElement(
    "div",
    { class: "us-field" },
    createElement(
      "span",
      { class: "us-field__text" },
      createElement("span", { class: "us-field__label", text: label }),
      description && createElement("span", { class: "us-field__description", text: description })
    ),
    createElement("span", { class: "st-controls" }, ...controls)
  );
  var select = (options, label) => createElement("select", { "aria-label": label }, ...options.map(([value, text]) => createElement("option", { value, text })));
  function colorParts(value, fallback) {
    const parts = String(value || fallback).split(",");
    return { head: parts[0], hsl: parts.slice(1, 4).map(Number) };
  }
  function themeColor(setting) {
    return (store) => {
      const mode = select(THEMES, "Licht of donker");
      const color = createElement("input", { type: "color", "aria-label": "Accentkleur" });
      const save = () => store.set({ [setting.id]: [mode.value, ...hexToHsl(color.value)].join(",") });
      mode.addEventListener("change", save);
      color.addEventListener("change", save);
      return {
        element: row(setting.title, setting.subtitle, mode, color),
        update: (values) => {
          const { head, hsl } = colorParts(values[setting.id], setting.default);
          mode.value = head;
          color.value = hslToHex(...hsl);
        }
      };
    };
  }
  function colorOverride(setting) {
    return (store) => {
      const enabled = createElement("input", { type: "checkbox", "aria-label": `${setting.title} aanpassen` });
      const color = createElement("input", { type: "color", "aria-label": setting.title });
      const save = () => store.set({ [setting.id]: [enabled.checked, ...hexToHsl(color.value)].join(",") });
      enabled.addEventListener("change", save);
      color.addEventListener("change", save);
      return {
        element: row(setting.title, null, enabled, color),
        update: (values) => {
          const { head, hsl } = colorParts(values[setting.id], setting.default);
          enabled.checked = head === "true";
          color.value = hslToHex(...hsl);
          color.disabled = !enabled.checked;
        }
      };
    };
  }
  function imageChoice(setting) {
    return (store) => {
      const kind = select(setting.id === "wallpaper" ? WALLPAPERS : DECORATIONS, setting.title);
      const url = createElement("input", { type: "url", placeholder: "https://", "aria-label": `${setting.title} URL` });
      const save = () => store.set({ [setting.id]: `${kind.value},${kind.value === "custom" ? url.value.trim() : ""}` });
      kind.addEventListener("change", save);
      url.addEventListener("change", save);
      return {
        element: row(setting.title, null, kind, url),
        update: (values) => {
          const [head, ...rest] = String(values[setting.id] || "none,").split(",");
          kind.value = head;
          url.value = rest.join(",");
          url.hidden = head !== "custom";
        }
      };
    };
  }
  function textArea(setting) {
    return (store) => {
      const area = createElement("textarea", { rows: 6, spellcheck: false, "aria-label": setting.title });
      area.addEventListener("change", () => store.set({ [setting.id]: area.value, "custom-css2": "" }));
      return {
        element: createElement("label", { class: "st-block" }, createElement("span", { class: "us-field__label", text: setting.title }), area),
        update: (values) => {
          area.value = `${values[setting.id] ?? ""}${values["custom-css2"] ?? ""}`;
        }
      };
    };
  }
  function shortcuts(setting) {
    return (store) => {
      const list = createElement("div", { class: "st-shortcuts" });
      const read = () => [...list.children].map((line) => Object.fromEntries([...line.querySelectorAll("input")].map((input) => [input.name, input.value.trim()]))).filter((shortcut) => shortcut.href);
      const addLine = ({ icon = "", href = "", hotkey = "" } = {}) => {
        const input = (name, value, placeholder) => createElement("input", { name, value, placeholder, "aria-label": placeholder });
        const line = createElement(
          "div",
          { class: "st-shortcut" },
          createElement("input", { name: "icon", type: "hidden", value: icon }),
          input("href", href, "Adres, bv. $SCHOOLNAAM.zportal.nl/app"),
          input("hotkey", hotkey, "Toets"),
          createElement("button", {
            type: "button",
            class: "us-button",
            text: "×",
            "aria-label": "Snelkoppeling verwijderen",
            onclick: () => {
              line.remove();
              store.set({ [setting.id]: read() });
            }
          })
        );
        line.addEventListener("change", () => store.set({ [setting.id]: read() }));
        list.append(line);
      };
      const add = createElement("button", { type: "button", class: "us-button", text: "Toevoegen", onclick: () => addLine({ icon: "" }) });
      return {
        element: createElement("div", { class: "st-block" }, createElement("span", { class: "us-field__label", text: setting.title }), list, add),
        update: (values) => {
          const next = Object.values(values[setting.id] || []);
          if (JSON.stringify(next) === JSON.stringify(read()) && list.children.length) return;
          list.replaceChildren();
          next.forEach(addLine);
        }
      };
    };
  }
  async function shrink(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, PICTURE_SIZE / Math.max(bitmap.width, bitmap.height));
    const canvas = createElement("canvas", { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  }
  function picture(setting) {
    return (store) => {
      const input = createElement("input", { type: "file", accept: "image/*", "aria-label": setting.title });
      input.addEventListener("change", async () => {
        if (!input.files[0]) return;
        try {
          await store.set({ [setting.id]: await shrink(input.files[0]) });
        } catch (error) {
          console.warn("[StudyTools] could not read the picture", error);
        }
      });
      return { element: row(setting.title, null, input), update: () => {
      } };
    };
  }
  var CUSTOM = {
    ThemeColors: themeColor,
    ColorOverrideSetting: colorOverride,
    DecorationPickerSetting: imageChoice,
    LinkToOptionsTab: textArea,
    ShortcutsEditor: shortcuts,
    ImageInput: picture
  };
  var visibleWhen = (conditions) => conditions && ((values) => conditions.every(
    ({ settingId, operator, value }) => operator === "equal" ? values[settingId] === value : !String(values[settingId]).startsWith(value)
  ));
  function toItem(setting) {
    const base = { key: setting.id, label: setting.title, description: setting.subtitle, visible: visibleWhen(setting.conditions) };
    if (CUSTOM[setting.type]) return { ...base, type: "custom", render: CUSTOM[setting.type](setting) };
    if (setting.type === "SingleChoice") {
      return { ...base, type: "select", options: setting.options.map(({ value, title }) => ({ value, label: title })) };
    }
    if (setting.type === "Slider") {
      const { min, max, step } = setting;
      return { ...base, type: "number", min: typeof min === "number" ? min : 0, max: typeof max === "number" ? max : 100, step };
    }
    if (setting.type === "Text") return { ...base, type: setting.fieldType || "text" };
    return { ...base, type: "checkbox" };
  }
  var presetItem = {
    type: "custom",
    render: (store) => {
      const picker = select([["", "Kies een voorbeeld…"], ...presets.map((preset, index) => [String(index), preset.name])], "Themavoorbeeld");
      picker.addEventListener("change", () => {
        const preset = presets[picker.value];
        if (preset) store.set(Object.fromEntries(propertyKeys.map((key) => [key, preset[key] ?? presets[0][key]])));
        picker.value = "";
      });
      return { element: row("Themavoorbeeld", null, picker), update: () => {
      } };
    }
  };
  function parseThemeFile(content) {
    const theme = JSON.parse(content);
    if (![...propertyKeys, "name", "date"].some((key) => key in theme)) throw new TypeError("No theme in this file");
    const usable = (value) => ["string", "number"].includes(typeof value);
    return Object.fromEntries(propertyKeys.map((key) => [key, usable(theme[key]) ? theme[key] : presets[0][key]]));
  }
  function createThemeFile(values) {
    const changed = propertyKeys.filter((key) => values[key] !== presets[0][key]);
    return JSON.stringify({ ...Object.fromEntries(changed.map((key) => [key, values[key]])), date: (/* @__PURE__ */ new Date()).toISOString() });
  }
  var themeFileItem = {
    type: "custom",
    render: (store) => {
      const button = (text, onclick) => createElement("button", { type: "button", class: "us-button", text, onclick });
      const input = createElement("input", { type: "file", hidden: true, "aria-label": "Themabestand" });
      const element = row(
        "Themabestand (.sttheme)",
        "Van Study Tools in een andere browser, of van iemand anders.",
        button("Openen", () => input.click()),
        button("Opslaan", () => downloadFile(createThemeFile(store.get()), "study-tools.sttheme", "application/json")),
        input
      );
      const note = element.querySelector(".us-field__description");
      input.addEventListener("change", async () => {
        const [file] = input.files;
        input.value = "";
        if (!file) return;
        try {
          await store.set(parseThemeFile(await file.text()));
          note.textContent = "Thema toegepast.";
        } catch (error) {
          console.warn("[StudyTools] could not read the theme file", error);
          note.textContent = "Dit is geen themabestand.";
        }
      });
      return { element, update: () => {
      } };
    }
  };
  function createSettingsStore(area) {
    let values = structuredClone(DEFAULTS);
    const subscribers = /* @__PURE__ */ new Set();
    const load = async () => {
      values = await area.get(Object.keys(DEFAULTS));
      subscribers.forEach((subscriber) => subscriber(values));
    };
    area.onChanged.addListener(load);
    return {
      defaults: DEFAULTS,
      get: (key) => key === void 0 ? { ...values } : values[key],
      load,
      set: (patch) => area.set(patch),
      reset: () => area.remove(Object.keys(DEFAULTS)),
      subscribe: (subscriber) => {
        subscribers.add(subscriber);
        return () => subscribers.delete(subscriber);
      }
    };
  }
  function createSettingsDialog(area) {
    const store = createSettingsStore(area);
    const schema = categories.flatMap((category) => [
      { type: "heading", label: HEADINGS[category.id] || category.id, description: category.description },
      ...category.id === "theme" ? [presetItem, themeFileItem] : [],
      ...category.settings.filter((setting) => !setting.hide).map(toItem)
    ]);
    return async (section) => {
      await store.load();
      const dialog = openSettings({
        title: "Study Tools",
        schema,
        store,
        css: settings_dialog_default,
        text: {
          reset: "Standaardinstellingen",
          confirmReset: "Klik nogmaals om te wissen",
          export: "Exporteren",
          import: "Importeren",
          close: "Sluiten",
          imported: "Instellingen geïmporteerd",
          invalid: "Dit is geen instellingenbestand",
          resetDone: "Standaard hersteld"
        }
      });
      const heading = [...dialog.root.querySelectorAll(".us-heading")].find((element) => element.textContent === HEADINGS[section]);
      heading?.scrollIntoView({ block: "start" });
    };
  }

  // src/studytools/src/shim/index.js
  var strings = { nl: nl_default, en: en_default, fr: fr_default, de: de_default, sv: sv_default, la: la_default };
  var auth = createAuth();
  var storage = createStorage(auth);
  var openSettingsDialog = createSettingsDialog(storage.sync);
  var GEAR = "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12l2 1-2 4-2-1-2 1v3h-6v-3l-2-1-2 1-2-4 2-1v-2L3 9l2-4 2 1 2-1V2h6v3l2 1 2-1 2 4-2 1Z";
  var open = (section) => openSettingsDialog(section).catch((error) => console.error("[StudyTools] settings failed to open", error));
  var chrome = {
    storage,
    runtime: {
      id: "studytools-userscript",
      lastError: void 0,
      sendMessage: (message) => {
        if (message?.action === "openOptions") open(new URLSearchParams(message.data).get("tab"));
        return Promise.resolve();
      }
    }
  };
  async function addSettingsButton() {
    const appbar = await waitFor(".appbar", 2e4);
    if (!appbar) {
      createFloatingButton({
        id: "studytools-settings",
        title: "Study Tools",
        icon: createIcon(GEAR),
        positionKey: "studytools.button",
        onClick: () => open()
      }).attach();
      return;
    }
    const button = createElement(
      "div",
      { class: "menu-button", id: "st-userscript-settings" },
      createElement(
        "a",
        {
          href: "#",
          title: "Study Tools instellen",
          onclick: (event) => {
            event.preventDefault();
            open();
          }
        },
        createIcon(GEAR, 24),
        createElement("span", { text: "Study Tools" })
      )
    );
    const place = () => {
      if (button.isConnected) return;
      const current = document.querySelector(".appbar");
      const spacer = current?.querySelector(":scope > .spacer");
      if (spacer) spacer.after(button);
      else current?.append(button);
    };
    place();
    onUrlChange(place);
  }
  function start({ css, hook }) {
    console.info(`[${"StudyTools"}] v${"0.1.0"} loaded`);
    if (css) addStyle(css);
    if (hook && !injectPage(hook)) console.info("[StudyTools] the page blocked the request hook; using the stored sign-in only");
    if (location.pathname.startsWith("/magister/")) domReady().then(addSettingsButton);
  }
  return __toCommonJS(index_exports);
})();
chrome = studytoolsShim.chrome;
var onMagister = /(^|\.)magister\.net$/.test(location.hostname);
var studytoolsCss = "@property --bar-fill-amount {\n    syntax: \"<number>\";\n    initial-value: 0;\n    inherits: true;\n}\n\n.st-overlay[open] {\n    width: 100%;\n    height: 100%;\n    max-width: none;\n    max-height: none;\n    background: var(--st-background-overlay);\n    /* backdrop-filter: blur(3px); */\n    color: var(--st-foreground-primary);\n    margin: 0;\n    padding: 32px 24px 16px 24px;\n    border: none;\n    animation: fadeIn 200ms;\n}\n\n.st-overlay::backdrop {\n    background: none;\n}\n\ndialog.st-modal[open] {\n    opacity: 1;\n    transform: scale(1);\n}\n\ndialog.st-modal {\n    opacity: 0;\n    transform: scale(0.5) translateY(50px);\n    transition: opacity 200ms, transform 200ms, overlay 200ms allow-discrete, display 200ms allow-discrete;\n\n    background-color: var(--st-background-secondary);\n    color: var(--st-foreground-primary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    padding: 32px;\n    overflow: hidden;\n}\n\ndialog.st-modal::backdrop {\n    background-color: transparent;\n    transition: background-color 200ms, overlay 200ms allow-discrete, display 200ms allow-discrete;\n}\n\ndialog.st-modal[open]::backdrop {\n    background-color: var(--st-background-overlay);\n}\n\n@starting-style {\n    dialog.st-modal[open] {\n        opacity: 0;\n        transform: scale(0.5) translateY(50px);\n    }\n\n    dialog.st-modal[open]::backdrop {\n        background-color: transparent;\n    }\n}\n\n\n.st-shortcut-icon {\n    font: 20px 'Font Awesome 6 Pro';\n}\n\n.st-icon {\n    font-family: 'Font Awesome 6 Pro';\n}\n\n.st-title {\n    display: block;\n    color: var(--st-foreground-accent);\n    font: var(--st-font-hero);\n    margin-bottom: 6px;\n}\n\n.st-title:after {\n    content: attr(data-last-letter, \".\");\n    display: inline-block;\n    width: 3px;\n    color: #ff8205;\n}\n\n.st-subtitle {\n    font: 14px var(--st-font-family-secondary) !important;\n    color: var(--st-foreground-primary);\n}\n\n.st-button-wrapper {\n    display: flex;\n    gap: 8px;\n    flex-wrap: nowrap;\n    align-items: center;\n}\n\n.st-button {\n    height: 32px;\n    padding: 6px 16px;\n    background-color: var(--st-accent-primary);\n    font: 600 14px var(--st-font-family-secondary);\n    border: none;\n    outline: none;\n    border-radius: calc(var(--st-border-radius) * 0.75);\n    color: var(--st-contrast-accent);\n    cursor: pointer;\n    user-select: none;\n    transition: filter 200ms, transform 200ms, border 200ms, color 200ms, background-color 200ms, opacity 100ms;\n}\n\n.st-button.small {\n    padding: 2px 10px;\n    font-size: 12px;\n    height: 24px;\n}\n\n.st-button.primary,\n.st-button.primary.icon {\n    background-color: var(--st-accent-primary);\n    color: var(--st-contrast-accent);\n    border: none;\n}\n\n.st-button.primary:hover,\n.st-button.primary.icon:hover {\n    background-color: var(--st-accent-primary-dark);\n    color: var(--st-contrast-accent);\n    filter: none;\n}\n\n.st-button.secondary {\n    background-color: var(--st-background-secondary);\n    color: var(--st-foreground-primary);\n    border: 1px solid var(--st-accent-primary);\n}\n\n.st-button.tertiary {\n    background-color: var(--st-background-secondary);\n    color: var(--st-foreground-secondary);\n    outline: none;\n}\n\n.st-button.text {\n    background-color: transparent;\n    outline: none;\n}\n\n.st-button.icon {\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    background-color: transparent;\n    color: var(--st-foreground-primary);\n    font: 500 18px 'Font Awesome 6 Pro';\n    min-width: 32px;\n    max-width: 32px;\n    min-height: 32px;\n    max-height: 32px;\n    padding: 0;\n    border-radius: 50%;\n    transition: color 200ms, background-color 200ms, transform 200ms, opacity 200ms;\n}\n\n.st-button.icon:hover,\n.st-button.icon:active {\n    background-color: var(--st-highlight-primary);\n    color: var(--st-foreground-accent);\n    filter: none;\n    font-weight: 600;\n    transition: none;\n}\n\n.st-button.icon[data-icon]:before {\n    margin-right: 0;\n}\n\n.st-tooltip {\n    position: fixed;\n    width: fit-content;\n    min-width: 100px;\n    max-width: 300px;\n\n    padding: 8px 14px;\n    background-color: var(--st-accent-primary);\n    color: var(--st-contrast-accent);\n    border-radius: var(--st-border-radius);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    font: 600 12px var(--st-font-family-secondary);\n    text-align: center;\n    text-wrap: balance;\n    z-index: 100;\n    opacity: 1;\n    pointer-events: none;\n    transition: scale 200ms, opacity 200ms;\n\n    @starting-style {\n        scale: 0.5;\n        opacity: 0;\n    }\n\n    &:after {\n        content: '';\n        position: absolute;\n        left: auto;\n        right: 20px;\n        top: 100%;\n        margin-top: 0;\n        border-width: 5px;\n        border-style: solid;\n        border-color: var(--st-accent-primary) transparent transparent transparent;\n    }\n\n    &.st-hidden {\n        scale: 0.5;\n        opacity: 0;\n    }\n}\n\n.st-select {\n    appearance: base-select;\n\n    padding: 8px 12px;\n    height: 36px;\n    font: 600 14px var(--st-font-family-secondary);\n    background-color: var(--st-background-tertiary);\n    color: var(--st-foreground-secondary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    cursor: pointer;\n\n    width: max-content;\n    text-overflow: ellipsis;\n    text-wrap: nowrap;\n\n    &:hover,\n    &:focus-visible {\n        color: var(--st-foreground-accent);\n    }\n\n    &:focus-visible {\n        outline: 2px solid var(--st-foreground-accent);\n    }\n\n    &::picker-icon {\n        content: \"\";\n        padding-inline: 2px;\n        font: 600 16px \"Font Awesome 6 Pro\";\n        transition: transform 150ms;\n    }\n\n    &:open::picker-icon {\n        transform: rotateX(180deg);\n    }\n\n    &::picker(select) {\n        appearance: base-select;\n\n        padding: 4px;\n        background-color: var(--st-background-tertiary);\n        border: var(--st-border);\n        border-radius: var(--st-border-radius);\n        box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n\n        transform: scale(0.95);\n        opacity: 0;\n        transition: opacity 150ms, transform 150ms, display 150ms allow-discrete, overlay 150ms allow-discrete;\n    }\n\n    &:open::picker(select) {\n        transform: none;\n        opacity: 1;\n\n        @starting-style {\n            transform: translateY(-32px) scale(0.75);\n            opacity: 0;\n        }\n    }\n\n    option {\n        padding: 8px 12px;\n        background-color: transparent;\n        color: var(--st-foreground-secondary);\n        border: 1px solid transparent;\n        border-radius: var(--st-border-radius);\n\n        &:checked {\n            background-color: var(--st-highlight-primary);\n            color: var(--st-foreground-accent);\n            border-color: var(--st-border-color);\n        }\n\n        &:hover,\n        &:focus-visible {\n            color: var(--st-foreground-accent);\n        }\n\n        &:focus-visible {\n            outline: 2px solid var(--st-foreground-accent);\n        }\n\n        &::checkmark {\n            content: \"\";\n            padding-inline: 2px;\n            font: 600 16px \"Font Awesome 6 Pro\";\n            transition: transform 150ms;\n        }\n    }\n}\n\n.st-dropdown,\n.st-dropdown:focus {\n    display: flex;\n    justify-content: space-between;\n    flex-wrap: nowrap;\n    align-items: center;\n    padding-inline: 2px;\n    height: 36px;\n    background-color: var(--st-background-tertiary);\n    border: none;\n    outline: var(--st-border);\n    border-radius: var(--st-border-radius);\n    cursor: pointer;\n}\n\n.st-dropdown>.st-dropdown-current {\n    display: flex;\n    align-items: center;\n    height: 32px;\n    padding: 0 12px;\n    font: 600 14px var(--st-font-family-secondary);\n    background-color: transparent;\n    color: var(--st-foreground-secondary);\n    border: none;\n    outline: none;\n    cursor: pointer;\n    user-select: none;\n}\n\n.st-dropdown[data-click-function=true]>.st-dropdown-current {\n    border-right: var(--st-border);\n}\n\n.st-dropdown:after {\n    content: '';\n    font: 600 16px/32px 'Font Awesome 6 Pro';\n    height: 32px;\n    padding-right: 12px;\n    transition: transform 200ms;\n}\n\n.st-dropdown[data-click-function=true]:after {\n    padding-left: 12px;\n}\n\n.st-dropdown.active:after {\n    transform: rotateX(180deg);\n}\n\n.st-dropdown>button.st-dropdown-current:hover,\n.st-dropdown:hover:not(:has(button.st-dropdown-current:hover)):after {\n    color: var(--st-foreground-accent);\n}\n\n.st-dropdown-popover,\n.st-context-menu {\n    position: absolute;\n    width: max-content;\n    height: max-content;\n\n    display: grid;\n    grid-auto-rows: auto;\n    gap: 4px;\n    padding: 4px;\n\n    background-color: var(--st-background-tertiary);\n    outline: var(--st-border);\n    border-radius: var(--st-border-radius);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    z-index: 1001;\n    overflow: visible;\n\n    display: none;\n}\n\n.st-dropdown-popover.st-visible {\n    display: grid;\n    animation: dropdownIn 150ms both;\n}\n\n.st-context-menu.st-visible {\n    display: grid;\n    animation: opacityIn 100ms both;\n}\n\n.st-dropdown-popover.st-hidden {\n    display: grid;\n    animation: dropdownOut 150ms both;\n}\n\n.st-context-menu.st-hidden {\n    display: grid;\n    animation: opacityOut 100ms both;\n}\n\n.st-dropdown-segment,\n.st-context-menu-item {\n    width: 100%;\n    text-align: left;\n}\n\n.st-line.horizontal {\n    border-top: var(--st-border);\n}\n\n.st-segmented-control {\n    display: flex;\n    flex-wrap: nowrap;\n    align-items: center;\n    padding-inline: 2px;\n    height: 36px;\n    background-color: var(--st-background-tertiary);\n    outline: var(--st-border);\n    border-radius: var(--st-border-radius);\n}\n\n.st-button.segment {\n    padding: 0 12px;\n    background-color: transparent;\n    color: var(--st-foreground-secondary);\n    border: 1px solid transparent;\n\n    &.icon {\n        border-radius: calc(var(--st-border-radius) * 0.75);\n    }\n}\n\n.st-button.segment:hover {\n    color: var(--st-foreground-accent);\n    background-color: var(--st-highlight-primary);\n}\n\n.st-button.segment.active {\n    background-color: var(--st-highlight-primary);\n    color: var(--st-foreground-accent);\n    border: var(--st-border);\n    transform: none !important;\n    filter: none !important;\n}\n\n.st-button:focus-visible,\n.st-dropdown:focus-visible,\n.st-dropdown>button:focus-visible {\n    outline: 2px solid var(--st-foreground-accent);\n}\n\n.st-button:hover {\n    filter: brightness(var(--st-hover-brightness));\n}\n\n.st-button:active {\n    transform: scale(.9);\n}\n\n.st-button[data-icon]:before {\n    content: attr(data-icon);\n    display: inline-block;\n    width: 20px;\n    overflow: visible;\n    text-align: center;\n    font-family: 'Font Awesome 6 Pro';\n    font-size: 18px;\n    vertical-align: -2px;\n    margin-right: 10px;\n}\n\n.st-button[disabled]:not([disabled=false]) {\n    pointer-events: none;\n    opacity: .4;\n}\n\n.st-chips-wrapper {\n    display: flex;\n    align-items: flex-end;\n    justify-content: flex-end;\n    gap: 8px;\n    margin-top: auto;\n}\n\n.st-chips-wrapper:empty {\n    display: none;\n}\n\n.st-chip {\n    --chip-border: var(--st-chip-info-border);\n    --chip-background: var(--st-chip-info-background);\n\n    display: inline-block;\n    min-width: max-content;\n    padding-inline: 12px;\n    border: 1px solid transparent;\n    border-radius: 12px;\n    font: 500 11px/22px var(--st-font-family-secondary);\n\n    border-color: var(--chip-border);\n    background-color: var(--chip-background);\n}\n\n.st-chip.ok {\n    --chip-border: var(--st-chip-ok-border);\n    --chip-background: var(--st-chip-ok-background);\n}\n\n.st-chip.warn {\n    --chip-border: var(--st-chip-warn-border);\n    --chip-background: var(--st-chip-warn-background);\n}\n\n.st-chip.important {\n    --chip-border: var(--st-chip-info-border);\n    --chip-background: var(--st-chip-info-border);\n    color: #fff;\n}\n\n.st-chip.important:after {\n    display: none;\n    content: none;\n}\n\n.st-snackbar {\n    position: absolute;\n    bottom: 32px;\n    left: 50%;\n    translate: -50%;\n    min-width: 400px;\n    max-width: 800px;\n    min-height: 48px;\n    padding: 8px 12px 8px 16px;\n\n    display: flex;\n    gap: 12px;\n    align-items: center;\n\n    background-color: var(--st-background-tertiary);\n    color: var(--st-foreground-primary);\n    font: 14px/20px var(--st-font-family-secondary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    overflow: visible;\n    z-index: 9000;\n    animation: snackbarIn 300ms;\n}\n\n.st-snackbar.hiding {\n    animation: snackbarOut 200ms both;\n}\n\n.st-snackbar.queued:after {\n    content: '';\n    position: absolute;\n    top: -8px;\n    left: 50%;\n    translate: -50%;\n    width: 95%;\n    height: 8px;\n    background-color: var(--st-background-tertiary);\n    opacity: 0.75;\n    border: var(--st-border);\n    border-radius: var(--st-border-radius) var(--st-border-radius) 0 0;\n    animation: snackbarQueuedIn 200ms;\n    z-index: -1;\n}\n\n@keyframes snackbarQueuedIn {\n    from {\n        transform-origin: bottom;\n        transform: scaleY(0)\n    }\n}\n\n.st-snackbar>*:first-child {\n    margin-left: auto;\n}\n\n.st-snackbar>.st-button-wrapper>.st-button {\n    padding-inline: 8px;\n    padding-block: 0;\n}\n\n.st-snackbar-dismiss {\n    min-width: 24px;\n    max-width: 24px;\n}\n\n.st-dialog {\n    display: flex;\n    flex-direction: column;\n    gap: 16px;\n    min-width: 400px;\n    max-height: calc(100% - 64px);\n    translate: 0 -20px;\n    padding: 24px;\n    background-color: var(--st-background-overlay);\n    color: var(--st-foreground-primary);\n    font: 14px/18px var(--st-font-family-secondary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    overflow: visible;\n\n    transition-property: opacity, transform, overlay, display;\n    transition-duration: 100ms;\n    transition-behavior: allow-discrete;\n    opacity: 0;\n    transform: scale(0.9);\n\n    &[open] {\n        opacity: 1;\n        transform: none;\n\n        transition-duration: 150ms;\n\n        @starting-style {\n            opacity: 0;\n            transform: scale(0.85);\n        }\n    }\n}\n\n.st-dialog-body {\n    overflow: auto;\n}\n\n.st-dialog::backdrop {\n    backdrop-filter: blur(3px);\n}\n\n.st-dialog>.st-button-wrapper {\n    display: flex;\n    gap: 8px;\n    position: absolute;\n    bottom: -40px;\n    right: 0;\n}\n\n.st-dialog>.st-button-wrapper>.st-button,\n.st-dialog-dismiss {\n    background-color: var(--st-background-overlay) !important;\n    border: var(--st-border);\n    color: var(--st-foreground-secondary);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n}\n\n.st-dialog>.st-button-wrapper>.st-button.primary {\n    background-color: var(--st-accent-primary) !important;\n    color: var(--st-contrast-accent);\n}\n\n.st-dialog-dismiss.st-step[data-icon]::before {\n    content: none;\n}\n\n.st-dialog-dismiss.st-step[data-icon]::after {\n    content: attr(data-icon);\n    display: inline-block;\n    width: 20px;\n    text-align: center;\n    font-family: \"Font Awesome 6 Pro\";\n    font-size: 18px;\n    vertical-align: -2px;\n    margin-left: 10px;\n    overflow: visible;\n}\n\n.st-input {\n    width: 200px;\n    height: 36px;\n    font-family: var(--st-font-family-secondary);\n    font-size: 14px;\n    padding-inline: 12px;\n    background: var(--st-background-tertiary);\n    color: var(--st-foreground-primary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n}\n\n.st-input::placeholder {\n    font-style: normal !important;\n}\n\n.st-input[type=number] {\n    width: 75px;\n\n    &::-webkit-inner-spin-button,\n    &::-webkit-outer-spin-button {\n        opacity: 1;\n        color: var(--st-foreground-accent);\n    }\n}\n\n.st-input:focus {\n    border: 1px solid var(--st-accent-primary);\n}\n\n.st-input[type=date] {\n    &::-webkit-datetime-edit-fields-wrapper {\n        cursor: text;\n    }\n\n    &::-webkit-inner-spin-button {\n        color: var(--st-foreground-accent);\n    }\n\n    &::-webkit-calendar-picker-indicator {\n        color: var(--st-foreground-accent);\n        cursor: pointer;\n    }\n}\n\n.st-checkbox-label {\n    position: relative;\n    margin-left: 32px;\n    margin-block: 4px;\n    font-family: var(--st-font-family-secondary);\n    font-size: 12px;\n    cursor: pointer;\n    user-select: none;\n\n    &:before {\n        --size: 24px;\n        content: ' ';\n        display: inline-block;\n        width: var(--size);\n        height: var(--size);\n        position: absolute;\n        left: -32px;\n        top: -3px;\n        padding-top: 4px;\n        font: 600 16px 'Font Awesome 6 Pro';\n        text-align: center;\n        background-color: var(--st-background-tertiary);\n        color: var(--st-foreground-primary);\n        border: var(--st-border);\n        border-radius: calc(var(--st-border-radius) * 0.75);\n    }\n\n    &:has(.st-checkbox-input:checked) {\n        &:before {\n            background-color: var(--st-highlight-primary);\n            content: '';\n        }\n    }\n\n    &:has(.st-checkbox-input:disabled) {\n        opacity: 0.5;\n        pointer-events: none;\n\n        &:before {\n            background-color: transparent;\n        }\n    }\n}\n\n.st-checkbox-input {\n    visibility: hidden;\n    opacity: 0;\n    position: absolute;\n}\n\n.st-divider {\n    width: 100%;\n    height: 1px;\n    margin-block: 8px;\n    border-top: 1px solid var(--st-border-color);\n}\n\n.st-divider.vertical {\n    height: 100%;\n    width: 1px;\n    margin-inline: 8px;\n    margin-block: 0;\n    border-left: 1px solid var(--st-border-color);\n    border-top: none;\n}\n\n.st-divider.thick {\n    border-width: 3px;\n}\n\n.st-number-ghost {\n    position: absolute;\n    width: 32px;\n    overflow: visible;\n    font: 16px var(--st-font-family-secondary);\n    text-align: center;\n    pointer-events: none;\n    z-index: 1000;\n    animation: opacityOut 200ms 200ms both;\n}\n\n.st-aside-sheet {\n    position: absolute;\n    width: calc(100% - 2px);\n    height: calc(100% - 42px);\n    inset: 1px;\n    margin-top: 40px;\n\n    display: none;\n    flex-direction: column;\n    align-items: stretch;\n    gap: 12px;\n    padding: 12px;\n\n    background-color: transparent;\n    border-radius: 0 0 var(--st-border-radius) var(--st-border-radius);\n    overflow: hidden;\n    overflow-y: auto;\n    z-index: 1001;\n}\n\n.st-aside-sheet[data-visible=true] {\n    display: flex;\n}\n\n.st-progress-bar {\n    position: absolute;\n    top: 0;\n    left: 0;\n    right: 0;\n    height: 4px;\n\n    display: block;\n    background-color: var(--st-background-tertiary);\n    width: 100%;\n    overflow: hidden;\n    border-radius: min(var(--st-border-radius), 2px);\n\n    transition: opacity 100ms, display 100ms allow-discrete;\n\n    @starting-style {\n        opacity: 0;\n    }\n\n    .st-progress-bar-value {\n        position: absolute;\n        left: 0;\n        width: 0;\n        height: 100%;\n        border-radius: min(var(--st-border-radius), 2px);\n        background-color: var(--st-accent-primary);\n        transform-origin: 0% 50%;\n        overflow: hidden;\n\n        transition: width 100ms;\n\n        &:not(.indeterminate):after {\n            content: '';\n            position: absolute;\n            inset: 0;\n            transform: translateX(100%);\n            z-index: 1;\n            animation: glint 1.5s infinite;\n            pointer-events: none;\n\n            background: linear-gradient(105deg, transparent 25%, hsl(from var(--st-accent-primary) h s calc(l + 20) / 70%) 50%, transparent 75%);\n        }\n\n        &.indeterminate {\n            width: 100%;\n            animation: indeterminateAnimation 750ms infinite linear;\n        }\n    }\n\n    &[data-visible=false] {\n        opacity: 0;\n        display: none;\n\n        transition: opacity 1000ms, display 1000ms allow-discrete;\n\n        .st-progress-bar-value {\n            width: 100%;\n\n            transition-duration: 500ms;\n\n            &.indeterminate {\n                animation: indeterminateCompleteAnimation 500ms;\n            }\n        }\n    }\n}\n\n.st-dialog>.st-progress-bar {\n    top: 1px;\n    left: 1px;\n    right: 1px;\n    width: calc(100% - 2px);\n    border-top-left-radius: var(--st-border-radius);\n    border-top-right-radius: var(--st-border-radius);\n    border-bottom-left-radius: 0;\n    border-bottom-right-radius: 0;\n}\n\n@keyframes indeterminateAnimation {\n    0% {\n        transform: translateX(0) scaleX(0);\n    }\n\n    30% {\n        transform: translateX(0) scaleX(0.4);\n    }\n\n    100% {\n        transform: translateX(100%) scaleX(0.6);\n    }\n}\n\n@keyframes indeterminateCompleteAnimation {\n    0% {\n        transform: translateX(-20%) scaleX(0.2);\n    }\n\n    100% {\n        transform: translateX(0) scaleX(1);\n    }\n}\n\n@keyframes glint {\n    0% {\n        transform: translateX(-100%);\n    }\n\n    100% {\n        transform: translateX(100%);\n    }\n}\n\n#st-appbar-metrics {\n    display: flex;\n    flex-direction: column;\n    gap: 12px;\n    width: 100%;\n    height: auto;\n    color: var(--st-contrast-accent);\n    translate: 0 -8px;\n    text-align: left;\n}\n\n#st-appbar-metrics>.st-metric {\n    display: grid;\n    width: 50px;\n    padding: 0;\n    margin-inline: auto;\n    opacity: 0.5;\n    justify-content: center;\n    text-align: center;\n    color: var(--st-contrast-accent);\n    background-color: transparent;\n    border-radius: var(--st-border-radius);\n}\n\n#st-appbar-metrics>a.st-metric:hover,\n#st-appbar-metrics>a.st-metric:focus-visible {\n    color: var(--st-contrast-accent);\n    opacity: 1;\n}\n\n.st-metric,\na.st-metric {\n    display: grid;\n    grid-template:\n        'desc' auto\n        'result' auto\n        / auto;\n    gap: 0.1em;\n    font-size: 20px;\n    line-height: 1.1em;\n    font-family: var(--st-font-family-primary);\n    font-weight: 500;\n    text-decoration: none;\n    border: none;\n    outline: none;\n    flex-grow: 2;\n    transition: color 200ms, opacity 200ms;\n}\n\n.st-metric[data-extra] {\n    grid-template:\n        'desc desc' auto\n        'result extra' auto\n        / auto 1fr;\n}\n\n.st-metric.secondary {\n    font-size: 18px;\n}\n\n.st-metric:before {\n    grid-area: desc;\n\n    content: attr(data-description);\n    white-space: pre-wrap;\n    font: 500 0.6em var(--st-font-family-secondary);\n    opacity: 0.8;\n}\n\n.st-metric[data-extra]:after {\n    grid-area: extra;\n    place-self: end start;\n\n    content: ' (' attr(data-extra) ')';\n    white-space: pre-wrap;\n    font: 0.6em var(--st-font-family-secondary);\n}\n\na.st-metric:hover,\na.st-metric:focus-visible {\n    color: var(--st-foreground-accent);\n    transition: color 0;\n}\n\na.st-metric:focus-visible {\n    outline: 2px solid var(--st-foreground-accent);\n}\n\n.st-list {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n    padding: 16px;\n    width: max-content;\n}\n\n.st-list-row {\n    display: flex;\n    justify-content: space-between;\n    column-gap: 8px;\n    width: 100%;\n}\n\n.st-tile {\n    position: relative;\n    background-color: var(--st-background-secondary);\n    color: var(--st-foreground-primary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    padding: 32px;\n}\n\n.st-section-heading {\n    display: block;\n    color: var(--st-foreground-primary);\n    font: 500 16px/25px var(--st-font-family-primary);\n}\n\n.st-section-title {\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 8px;\n    color: var(--st-foreground-primary);\n    font: 600 20px/2rem var(--st-font-family-primary);\n    margin-bottom: 20px;\n}\n\n.st-section-title[data-icon]:before {\n    content: attr(data-icon);\n    font: bold 20px 'Font Awesome 6 Pro';\n    color: var(--st-foreground-accent);\n}\n\n.st-section-title[data-description]:after {\n    content: attr(data-description);\n    font: 14px var(--st-font-family-secondary);\n    text-align: center;\n    white-space: pre;\n    text-wrap: pretty;\n}\n\n.st-anchor {\n    font: 12px var(--st-font-family-secondary);\n}\n\n.st-tip {\n    display: inline-block;\n    font: 12px var(--st-font-family-secondary);\n    color: var(--st-foreground-insignificant);\n}\n\n.st-disclaimer {\n    position: relative;\n    padding: 12px 16px;\n    padding-left: 42px;\n    background-color: var(--st-highlight-primary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    font: 12px var(--st-font-family-secondary);\n    text-wrap: balance;\n    opacity: 0.875;\n}\n\n.st-disclaimer:before {\n    content: '';\n    position: absolute;\n    left: 12px;\n    font: 600 18px 'Font Awesome 6 Pro';\n    opacity: .75;\n    color: var(--st-foreground-accent);\n}\n\n#st-sch>ul>li:hover {\n    filter: brightness(var(--st-hover-brightness));\n    transition: filter 200ms, transform 200ms;\n}\n\n#st-sch>ul>li[data-current] {\n    background: var(--st-highlight-primary)\n}\n\n.menu-container {\n    padding-top: 2px;\n    margin-top: -2px;\n}\n\n.main-menu li a {\n    overflow: visible !important;\n}\n\n.st-keyboard-hint,\na.st-keyboard-hint {\n    position: relative;\n    color: var(--st-foreground-primary);\n    font: 14px var(--st-font-family-secondary);\n    transition: color 200ms, filter 200ms, max-width 500ms, padding 500ms, scale 200ms;\n}\n\n.st-keyboard-hint.small,\na.st-keyboard-hint.small {\n    font-size: 12px;\n}\n\n.st-keyboard-hint:before {\n    display: inline-block;\n    content: attr(data-hint);\n    border: 2px solid var(--st-border-color);\n    border-radius: var(--st-border-radius);\n    min-width: 40px;\n    height: 40px;\n    padding: 6px;\n    text-align: center;\n    vertical-align: -1px;\n    margin-right: 10px;\n    background: var(--st-background-secondary);\n    color: var(--st-foreground-primary);\n    box-shadow: 0 2px 4px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    font: 500 18px var(--st-font-family-primary);\n}\n\n.st-keyboard-hint.small:before,\na.st-keyboard-hint.small:before {\n    font-size: 16px;\n    height: 30px;\n    min-width: 30px;\n    padding: 3px;\n    border-width: 1px;\n}\n\na.st-keyboard-hint:hover {\n    scale: 1.1;\n    color: var(--st-foreground-accent);\n}\n\na.st-keyboard-hint:active,\na.st-keyboard-hint.clicked {\n    scale: .95;\n    color: var(--st-foreground-accent);\n}\n\n#st-prevent-interactions {\n    position: absolute;\n    top: 0;\n    left: 0;\n    width: 100vw;\n    height: 100vh;\n    opacity: .1;\n    background-color: var(--st-background-overlay);\n    z-index: 9000;\n}\n\n.border-top-radius-none,\n.border-top-radius-none>span:nth-child(3) {\n    border-top-left-radius: 0 !important;\n    border-top-right-radius: 0 !important;\n}\n\n.border-bottom-radius-none,\n.border-bottom-radius-none>span:nth-child(3) {\n    border-bottom-left-radius: 0 !important;\n    border-bottom-right-radius: 0 !important;\n}\n\n#st-decoration-disable {\n    position: absolute;\n    bottom: 48px;\n    left: -8px;\n    rotate: -90deg;\n    color: var(--st-contrast-accent);\n    font-size: 12px;\n    font-weight: normal;\n    opacity: .3;\n    z-index: 1;\n}\n\n.main-menu a span>u,\n.main-menu .popup-menu a>u,\n.appbar a span>u {\n    text-decoration: none;\n}\n\n.main-menu a span>u.extra,\n.main-menu .popup-menu a>u.extra,\n.appbar a span>u.extra {\n    display: none;\n}\n\n.container[data-hotkeys-visible=true] .main-menu a span>u,\n.container[data-hotkeys-visible=true] .main-menu .popup-menu a>u,\n.container[data-hotkeys-visible=true] .appbar a span>u {\n    text-decoration: underline;\n    text-decoration-skip-ink: none;\n}\n\n.container[data-hotkeys-visible=true] .main-menu a span>u.extra,\n.container[data-hotkeys-visible=true] .main-menu .popup-menu a>u.extra {\n    display: inline-block;\n    position: absolute;\n    right: 6px;\n    opacity: 0.5;\n    font-size: 11px;\n    font-weight: bold;\n    text-decoration: none;\n}\n\n.container[data-hotkeys-visible=true] .appbar a span>u.extra {\n    margin-left: 3px;\n    display: inline-block;\n    opacity: 0.5;\n    text-decoration: none;\n}\n\n.container[data-hotkeys-visible=true] .main-menu a span>u.extra:before,\n.container[data-hotkeys-visible=true] .main-menu .popup-menu a>u.extra:before,\n.container[data-hotkeys-visible=true] .appbar a span>u.extra:before {\n    content: ' (';\n}\n\n.container[data-hotkeys-visible=true] .main-menu a span>u.extra:after,\n.container[data-hotkeys-visible=true] .main-menu .popup-menu a>u.extra:after,\n.container[data-hotkeys-visible=true] .appbar a span>u.extra:after {\n    content: ')';\n}\n\n.container[data-hotkeys-visible=true] .menu-host:hover li ul {\n    display: block;\n    margin-left: 42px;\n}\n\n.container[data-hotkeys-visible=true] .menu-host:hover li>a:after {\n    transform: scaleY(-1);\n}\n\n.container[data-hotkeys-visible=true] .menu-host:hover li:not(.expanded) ul>li {\n    margin-top: -22px;\n}\n\n*[data-navigate='backwards'],\n*[data-navigate='backwards2'] {\n    animation: 150ms navigation-move-backwards;\n}\n\n*[data-navigate='forwards'] {\n    animation: 150ms navigation-move-forwards;\n}\n\n@keyframes navigation-move-backwards {\n    30% {\n        translate: 5%;\n        opacity: 0;\n        scale: var(--st-anim-mod-scale, .9);\n    }\n\n    30.1% {\n        translate: -5%;\n    }\n}\n\n@keyframes navigation-move-forwards {\n    30% {\n        translate: -5%;\n        opacity: 0;\n        scale: var(--st-anim-mod-scale, .9);\n    }\n\n    30.1% {\n        translate: 5%;\n    }\n}\n\n@keyframes displayIn {\n    0% {\n        display: none;\n    }\n\n    1% {\n        display: unset;\n    }\n}\n\n@keyframes displayOut {\n    99% {\n        display: unset;\n    }\n\n    100% {\n        display: none;\n    }\n}\n\n@keyframes rotation {\n    from {\n        transform: rotate(0deg);\n    }\n\n    to {\n        transform: rotate(359deg);\n    }\n}\n\n@keyframes fadeIn {\n    0% {\n        display: none;\n    }\n\n    1% {\n        display: unset;\n        opacity: 0;\n        border-radius: 0;\n    }\n\n    100% {\n        pointer-events: all;\n        opacity: 1;\n    }\n}\n\n@keyframes opacityIn {\n    0% {\n        opacity: 0;\n    }\n}\n\n@keyframes opacityOut {\n    100% {\n        opacity: 0;\n    }\n}\n\n@keyframes floatDown {\n    from {\n        opacity: 0;\n        translate: 0 -200px;\n    }\n}\n\n@keyframes floatUp {\n    from {\n        opacity: 0;\n        translate: 0 200px;\n    }\n}\n\n@keyframes flipUpOut {\n    to {\n        transform: rotateX(-90deg);\n    }\n}\n\n@keyframes flipDownIn {\n    from {\n        transform: rotateX(90deg);\n    }\n}\n\n@keyframes popIn {\n    0% {\n        display: none;\n    }\n\n    1% {\n        display: unset;\n        scale: 0;\n    }\n}\n\n@keyframes expandIn {\n    from {\n        opacity: 0;\n        scale: .8;\n    }\n}\n\n@keyframes peekInLeft {\n    from {\n        left: -100%;\n    }\n}\n\n@keyframes shrinkOut {\n    to {\n        opacity: 0;\n        scale: .8;\n    }\n}\n\n@keyframes floatDownOut {\n    to {\n        opacity: 0;\n        translate: 0 200px;\n    }\n}\n\n@keyframes floatLeft {\n    from {\n        opacity: 0;\n        translate: 150px;\n    }\n}\n\n@keyframes snackbarIn {\n    from {\n        transform: translateY(64px) scale(0.75);\n        opacity: 0;\n    }\n}\n\n@keyframes snackbarOut {\n    to {\n        transform: scale(0.95);\n        opacity: 0;\n    }\n}\n\n@keyframes dropdownIn {\n    from {\n        transform: translateY(-32px) scale(0.75);\n        opacity: 0;\n    }\n}\n\n@keyframes dropdownOut {\n    0% {\n        transform: none;\n        opacity: 1;\n    }\n\n    99% {\n        display: grid;\n    }\n\n    100% {\n        display: none;\n        transform: scale(0.95);\n        opacity: 0;\n    }\n}\n\n@keyframes moveX {\n    from {\n        left: 0;\n    }\n\n    to {\n        left: calc(100vw - 168px);\n    }\n}\n\n@keyframes moveY {\n    from {\n        top: 0;\n    }\n\n    to {\n        top: calc(100vh - 62px);\n    }\n}\n\n@keyframes rainbow {\n    from {\n        filter: hue-rotate(0deg);\n    }\n\n    to {\n        filter: hue-rotate(360deg);\n    }\n}\n@property --hour-height {\n    syntax: \"<length>\";\n    inherits: true;\n    initial-value: 110px;\n}\n\n@property --progress {\n    syntax: \"<number>\";\n    inherits: true;\n    initial-value: 0;\n}\n\n#st-start button.st-widget-subitem:focus-visible,\n#st-start button.st-event:focus-visible {\n    outline: 2px solid var(--st-foreground-accent);\n    outline-offset: -2px;\n}\n\n#st-start {\n    position: absolute;\n    top: 0;\n    left: 0;\n    height: 100%;\n    width: 100%;\n    display: grid;\n    grid-template:\n        'header widgets' auto\n        'schedule widgets' 1fr\n        / 1fr 400px;\n    overflow: hidden;\n    transition: grid-template 200ms, grid-template-columns 200ms;\n}\n\n#st-start-header-text-wrapper {\n    display: grid;\n    grid-template-columns: 100% 100%;\n    height: 36px;\n    overflow: hidden;\n\n    background-color: transparent;\n    border: none;\n    text-align: left;\n\n    container-type: size;\n\n    &>* {\n        grid-area: 1 / 1 / 2 / 2;\n        text-wrap: nowrap;\n        text-overflow: ellipsis;\n        cursor: pointer;\n        height: 100%;\n        margin-bottom: 0;\n        overflow: hidden;\n\n        display: block;\n        clip-path: inset(0 0 0 0);\n        transition: display 1000ms allow-discrete;\n        animation: wipeIn 1000ms 50ms both;\n\n        &.not-today {\n            font-style: normal;\n            font-weight: 500;\n            color: var(--st-foreground-secondary);\n        }\n\n        &::first-letter {\n            text-transform: capitalize;\n        }\n\n        :focus-visible {\n            outline: 2px solid var(--st-foreground-accent);\n            outline-offset: -2px;\n        }\n    }\n}\n\n#st-start-header-short-title,\n#st-start-header-greeting {\n    display: none;\n    animation: wipeOut 1000ms both;\n}\n\n@container (width < 280px) {\n    #st-start-header-title {\n        display: none;\n        animation: wipeOut 1000ms both;\n    }\n\n    #st-start-header-short-title {\n        display: block;\n        animation: wipeIn 1000ms 50ms both;\n    }\n}\n\n#st-start-header-text-wrapper.greet {\n\n    #st-start-header-title,\n    #st-start-header-short-title {\n        display: none;\n        animation: wipeOut 1000ms both;\n    }\n\n    #st-start-header-greeting {\n        display: block;\n        animation: wipeIn 1000ms 50ms both;\n    }\n}\n\n@keyframes wipeIn {\n    from {\n        clip-path: inset(0 100% 0 0);\n    }\n\n    to {\n        clip-path: inset(0 0 0 0);\n    }\n}\n\n@keyframes wipeOut {\n    from {\n        clip-path: inset(0 0 0 0);\n    }\n\n    to {\n        clip-path: inset(0 0 0 100%);\n    }\n}\n\n#st-start-header-buttons {\n    margin-left: auto;\n    display: flex;\n    flex-wrap: nowrap;\n    align-items: center;\n    gap: 4px;\n}\n\n#st-start-header-buttons .st-button[data-icon]:before {\n    font-weight: 600;\n}\n\n#st-start-today-offset-zero.emphasise {\n    animation: 200ms teeter 3 linear, 1000ms pulsebig;\n}\n\n@keyframes teeter {\n    33% {\n        transform: translate(-7%, 0) rotate(-9deg);\n    }\n\n    66% {\n        transform: translate(-5%, 0) rotate(4deg);\n    }\n\n    66% {\n        transform: translate(7%, 0) rotate(9deg);\n    }\n}\n\n@keyframes pulsebig {\n\n    10%,\n    60% {\n        scale: 1.5;\n        translate: 0 -8px;\n    }\n}\n\n#st-start-today-view {\n    display: flex;\n    flex-wrap: nowrap;\n    margin-left: 8px;\n}\n\n.st-start-icon {\n    display: inline-block;\n    position: sticky !important;\n    top: 50%;\n    left: 50%;\n    translate: -50% calc(-50% - 48px);\n    width: 120px;\n    height: max-content;\n    font-size: 90px;\n    text-align: center;\n    opacity: .5;\n    color: var(--st-foreground-secondary);\n}\n\n.st-start-disclaimer {\n    display: inline-block;\n    position: sticky;\n    top: 50%;\n    left: 50%;\n    translate: -50% calc(-50% + 32px);\n    width: max-content;\n    height: max-content;\n    font: 600 14px var(--st-font-family-secondary);\n    text-align: center;\n    opacity: .5;\n    color: var(--st-foreground-secondary);\n}\n\n#st-start[data-widgets-collapsed=true] {\n    grid-template:\n        'schedule widgets' 1fr\n        / 1fr 0px;\n\n    #st-start-fab {\n        min-width: 128px;\n        border-top-left-radius: var(--st-border-radius);\n        box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    }\n}\n\n.st-teacher-names-list {\n    display: grid;\n    grid-auto-flow: column;\n    grid-template-rows: repeat(20, auto);\n    column-gap: 32px;\n\n    div {\n        display: flex;\n        justify-content: space-between;\n        align-items: baseline;\n        gap: 8px;\n        width: 100%;\n        font-size: 12px;\n\n        .st-input {\n            height: auto;\n            padding: 4px 8px;\n            margin-bottom: 4px;\n            font-size: 12px;\n        }\n    }\n}\n\n#st-start-fab {\n    position: absolute;\n    right: 0;\n    bottom: 0;\n    min-width: 400px;\n    z-index: 2;\n\n    display: flex;\n    justify-content: center;\n    align-items: center;\n    gap: 4px;\n    padding: 8px;\n\n    color: var(--st-foreground-insignificant);\n    background-color: var(--st-background-secondary);\n    border-top: var(--st-border);\n    border-left: var(--st-border);\n    transition: min-width 200ms;\n\n    .st-button {\n        color: currentColor;\n\n        &:hover {\n            color: var(--st-foreground-accent);\n            filter: brightness(var(--st-hover-brightness));\n        }\n    }\n\n    .st-widget-controls-button-group {\n        color: currentColor;\n        display: flex;\n        align-items: center;\n        gap: 4px;\n        padding: 4px;\n\n        border-radius: var(--st-border-radius);\n        background-color: hsl(from var(--st-background-secondary) h s calc(l - 1));\n\n        #st-start-edit-zoom-reset {\n            padding-inline: 0;\n            width: 42px;\n            background-color: hsl(from var(--st-background-secondary) h s calc(l - 1));\n        }\n    }\n\n    #st-sch-collapse-widgets {\n        margin-left: auto;\n    }\n}\n#st-sch {\n    --hour-height: 110px;\n    --size: 1;\n    grid-area: schedule;\n    position: relative;\n    max-height: 100%;\n    overflow: hidden;\n\n    display: grid;\n    grid-template-columns: 32px repeat(calc(var(--size) - 1), 1fr 8px 8px) 1fr 32px;\n    grid-template-rows: 84px auto 1fr;\n\n    &[data-size=\"1\"] {\n        grid-template-columns: repeat(var(--size), 32px 1fr 32px);\n    }\n\n    --st-anim-mod-scale: 0.97;\n}\n\n#st-start-header {\n    grid-row: 1 / 3;\n    grid-column: 1 / -1;\n\n    height: auto;\n    min-height: 1px;\n    max-height: 300px;\n    overflow-y: auto;\n\n    display: grid;\n    grid-template-columns: subgrid;\n    grid-template-rows: subgrid;\n\n    background-color: var(--st-background-secondary);\n    border-bottom: var(--st-border);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n}\n\n#st-start-header-strip {\n    grid-row: 1;\n    grid-column: 1 / -1;\n\n    position: relative;\n    height: 76px;\n\n    display: grid;\n    grid-template: \"text buttons\" 32px / 1fr auto;\n    align-items: center;\n    padding-inline: 32px;\n    padding-top: 32px;\n    padding-bottom: 16px;\n    margin-bottom: 8px;\n}\n\n#st-sch-body {\n    grid-row: -1;\n    grid-column: 1 / -1;\n\n    position: relative;\n    overflow-y: auto;\n    overflow-x: hidden;\n\n    display: grid;\n    grid-template-columns: subgrid;\n\n    background:\n        linear-gradient(hsl(from var(--st-foreground-primary) h s l / .04) 1px, transparent 1px) 0 0 / 100% var(--hour-height) local,\n        linear-gradient(hsl(from var(--st-foreground-primary) h s l / .02) 1px, transparent 1px) 0 0 / 100% var(--hour-height) local;\n    background-size:\n        100% var(--hour-height);\n    background-position:\n        0 -1px,\n        0 calc(var(--hour-height) / 2 - 1px);\n    background-attachment: local;\n}\n\n#st-sch-body:before {\n    content: '';\n    height: calc(24 * var(--hour-height));\n    visibility: hidden;\n}\n\n.st-sch-day-head {\n    grid-row: -1;\n    grid-column-start: calc(1 + var(--index) * 3);\n    grid-column-end: calc(3 + var(--index) * 3);\n\n    display: grid;\n    grid-template-columns: subgrid;\n    align-content: start;\n\n    &[data-visible=false] {\n        display: none;\n    }\n\n    &[data-visible=true]+&[data-visible=true] {\n        border-left: var(--st-border);\n    }\n\n    .st-sch-day-date,\n    .st-sch-day-no-events {\n        grid-column: calc(2 + var(--index)*3);\n        padding-inline: 6px;\n\n        font: 12px var(--st-font-family-secondary);\n        text-align: center;\n    }\n\n    .st-sch-day-date {\n        padding-block: 6px;\n        border-radius: var(--st-border-radius);\n\n        &.today {\n            background-color: var(--st-highlight-primary);\n            font-weight: bold;\n        }\n    }\n\n    .st-sch-day-no-events {\n        font-size: 11px;\n        opacity: 0.75;\n    }\n\n    .st-event-wrapper {\n        margin-bottom: 6px;\n    }\n\n    &>:last-child {\n        margin-bottom: 8px;\n    }\n}\n\n.st-now-marker {\n    position: absolute;\n    top: calc(var(--top) * var(--hour-height));\n    left: -8px;\n    right: -8px;\n    height: 1px;\n    background-color: var(--st-foreground-accent);\n    z-index: -1;\n    scroll-margin-top: 100px;\n    scroll-margin-bottom: 200px;\n\n    &:before {\n        content: '';\n        position: absolute;\n        top: -4px;\n        left: -4px;\n        width: 8px;\n        height: 8px;\n        background-color: var(--st-foreground-accent);\n        border-radius: 50%;\n    }\n}\n\n#st-sch[data-size=\"1\"] {\n    .st-sch-day-date {\n        display: none;\n    }\n\n    .st-sch-day-no-events {\n        text-align: left;\n        font-size: 14px;\n        opacity: 1;\n        margin-bottom: 16px;\n    }\n\n    .st-now-marker {\n        left: -16px;\n        right: -32px;\n\n        &:after {\n            top: -8px;\n            left: -8px;\n            width: 16px;\n            height: 16px;\n        }\n    }\n}\n\n.st-sch-day-body {\n    position: relative;\n    grid-column: calc(2 + var(--index)*3);\n    height: calc(24 * var(--hour-height));\n\n    display: grid;\n    grid-template-columns: subgrid;\n    align-content: start;\n\n    &[data-visible=false] {\n        display: none;\n    }\n\n    &[data-visible=true]+&[data-visible=true]:before {\n        content: '';\n        position: absolute;\n        left: -8px;\n        top: 0;\n        bottom: 0;\n        width: 1px;\n        background-color: var(--st-border-color);\n        z-index: -1;\n    }\n}\n\n#st-start[data-widgets-collapsed=true] {\n    #st-sch-body {\n        padding-bottom: 64px;\n    }\n}\n\n/* Events */\n\n.st-event-wrapper {\n    min-height: 16px;\n    min-width: 32px;\n    box-sizing: border-box;\n    display: flex;\n    justify-content: stretch;\n    align-items: stretch;\n    background-color: var(--st-background-secondary);\n    color: var(--st-foreground-primary);\n    outline: var(--st-border);\n    border-radius: var(--st-border-radius);\n    container-type: size;\n    container-name: event-wrapper;\n    overflow: hidden;\n\n    .st-event-number {\n        width: 42px;\n        height: 42px;\n        margin: 10px;\n        margin-right: -4px;\n        border-radius: 6px;\n    }\n\n    &.optional {\n        color: var(--st-foreground-insignificant);\n        background-color: transparent;\n        outline-width: 1px;\n        outline-style: dashed;\n\n        .st-event-number {\n            background-color: transparent !important;\n            color: var(--st-foreground-insignificant) !important;\n            outline: 1px dashed var(--st-border-color);\n        }\n    }\n}\n\n.st-sch-day-head .st-event-wrapper,\n#st-sch.list-view .st-event-wrapper {\n    grid-column: calc(2 + var(--index)*3);\n    height: 66px;\n}\n\n#st-sch.list-view {\n    #st-sch-body {\n        background: none;\n        grid-row: 3 / -1;\n        padding-block: 16px;\n    }\n\n    #st-sch-body:before {\n        content: none;\n    }\n\n    .st-sch-day-body {\n        height: auto;\n        gap: 1px\n    }\n\n    .st-sch-day-body .st-event-wrapper {\n        height: calc(0.75 * var(--hour-height));\n        border-radius: 0;\n\n        &:first-of-type {\n            border-top-left-radius: var(--st-border-radius);\n            border-top-right-radius: var(--st-border-radius);\n        }\n\n        &:last-of-type {\n            border-bottom-left-radius: var(--st-border-radius);\n            border-bottom-right-radius: var(--st-border-radius);\n        }\n\n        &.legacy {\n            height: 62px;\n        }\n    }\n}\n\n#st-sch:not(.list-view) .st-sch-day-body .st-event-wrapper {\n    --top: 0;\n    --height: 0;\n    --left: 0;\n    --width: 100%;\n    --border-top-left-radius: var(--st-border-radius);\n    --border-top-right-radius: var(--st-border-radius);\n    --border-bottom-left-radius: var(--st-border-radius);\n    --border-bottom-right-radius: var(--st-border-radius);\n\n    position: absolute;\n    top: var(--top);\n    height: var(--height);\n    left: var(--left);\n    width: var(--width);\n    border-radius: var(--border-top-left-radius) var(--border-top-right-radius) var(--border-bottom-right-radius) var(--border-bottom-left-radius);\n\n    transition: min-height 200ms, min-width 200ms, border-radius 200ms;\n\n    &.optional {\n        margin: 8px 0;\n        height: calc(var(--height) - 16px);\n    }\n\n    &:hover {\n        min-height: 85px;\n        min-width: 256px;\n        z-index: 1;\n        transition: min-height 500ms 500ms, min-width 500ms 500ms, border-radius 500ms 500ms;\n\n        &.optional {\n            min-height: 69px;\n        }\n    }\n}\n\n.st-event[data-ongoing=true] {\n    background-color: var(--st-highlight-primary);\n}\n\n.st-event[data-cancelled=true]:before {\n    content: '';\n    position: absolute;\n    top: 0;\n    bottom: 0;\n    left: 0;\n    width: 4px;\n    background-color: var(--st-accent-warn);\n    opacity: 1 !important;\n    transform: none !important;\n}\n\n.st-event {\n    flex: 1 1 100%;\n    position: relative;\n\n    display: grid;\n    grid-template-columns: auto 1fr;\n    align-items: start;\n\n    border: none;\n    overflow: hidden;\n    cursor: pointer;\n    font: 500 12px var(--st-font-family-secondary);\n\n    .st-event-number {\n        align-self: stretch;\n        padding-top: 10px;\n        /* margin-bottom: 1px; */\n\n        display: flex;\n        justify-content: center;\n        background-color: var(--st-highlight-primary);\n        font: 600 16px var(--st-font-family-primary);\n        pointer-events: none;\n\n        &.icon {\n            font: 16px 'Font Awesome 6 Pro';\n        }\n    }\n\n    .st-event-details {\n        position: sticky;\n        top: 0;\n        padding: 10px 14px;\n        display: grid;\n        grid-auto-flow: row;\n        row-gap: 4px;\n        column-gap: 12px;\n\n        &>* {\n            max-height: 50px;\n        }\n    }\n\n    &:hover,\n    &[data-ongoing=true] {\n        background-color: var(--st-highlight-primary);\n\n        .st-event-number {\n            background-color: var(--st-accent-primary);\n            color: var(--st-contrast-accent);\n        }\n    }\n\n    &[data-cancelled=true] {\n        .st-event-number {\n            background-color: var(--st-highlight-warn);\n            color: var(--st-foreground-primary);\n        }\n    }\n\n    &[data-cancelled=true]:hover {\n        background-color: var(--st-highlight-warn);\n\n        .st-event-number {\n            background-color: var(--st-accent-warn);\n            color: var(--st-contrast-accent);\n        }\n    }\n}\n\n[data-cancelled=true] .st-event-details {\n    opacity: .75;\n}\n\n.st-event-title {\n    grid-column: 1 / -1;\n    margin-right: -14px;\n    font: 1.2em/1.4em var(--st-font-family-secondary);\n    text-overflow: ellipsis;\n    overflow: hidden;\n}\n\n.st-event-title>b {\n    font-weight: 600;\n}\n\n.st-event-details>*:not(.st-event-title) {\n    max-height: 17px;\n    overflow: hidden;\n    white-space: nowrap;\n    text-overflow: ellipsis;\n    margin-right: -14px;\n}\n\n.st-event-chips {\n    position: absolute;\n    bottom: 12px;\n    right: 12px;\n    row-gap: 4px;\n    min-height: fit-content;\n}\n\n.st-event-dialog {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 32px;\n    margin: -24px;\n    padding: 24px;\n    border-radius: var(--st-border-radius);\n    overflow-y: auto;\n\n    .st-event-dialog-column {\n        min-width: 250px;\n        max-width: 400px;\n\n        display: flex;\n        flex-direction: column;\n        gap: 8px;\n\n        h3.st-section-heading {\n            margin-bottom: 0;\n        }\n\n        table {\n            border-spacing: 0;\n            font-size: 12px;\n\n            tr>td {\n                vertical-align: top;\n                padding-bottom: 4px;\n                font-size: 12px;\n\n                &:first-child {\n                    padding-right: 16px;\n                    opacity: .75;\n                }\n            }\n        }\n    }\n\n    .st-event-dialog-event-content-wrapper {\n        min-width: 300px;\n        min-height: 100px;\n        max-height: 800px;\n        background-color: var(--st-background-tertiary);\n        color: var(--st-foreground-primary);\n        /* padding-bottom: 32px; */\n        border: var(--st-border);\n        border-radius: var(--st-border-radius);\n        font-size: 12px;\n\n        .st-event-dialog-event-content {\n            width: 100%;\n            height: auto;\n            min-height: calc(100px - 32px);\n            max-height: calc(800px - 32px);\n            padding: 8px 12px;\n            overflow-y: auto;\n\n            &[placeholder]:empty::before,\n            &[placeholder].empty::before {\n                content: attr(placeholder);\n                opacity: .5;\n                pointer-events: none;\n            }\n\n            &[placeholder]:empty:focus::before,\n            &[placeholder].empty:focus::before {\n                content: '';\n                color: var(--st-foreground-secondary);\n                pointer-events: none;\n            }\n        }\n\n        .st-event-dialog-event-content-hint {\n            opacity: 0;\n            transition: opacity 200ms;\n            padding: 8px 12px;\n            border-top: var(--st-border);\n\n            kbd {\n                display: inline-block;\n                margin-right: 2px;\n                padding: 0 2px;\n                min-width: 16px;\n                background-color: var(--st-background-tertiary);\n                border: var(--st-border);\n                border-radius: calc(var(--st-border-radius) / 2);\n                box-shadow: 0 2px 0 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n                font-family: var(--st-font-family-secondary);\n                text-align: center;\n            }\n\n            kbd~span {\n                margin-right: 12px;\n            }\n        }\n\n        &:focus-within>.st-event-dialog-event-content-hint {\n            opacity: .75;\n        }\n    }\n\n    .st-event-dialog-event-content-save,\n    .st-event-dialog-event-content-completed {\n        &.st-hidden {\n            display: none;\n        }\n    }\n\n    .st-event-dialog-event-content-completed {\n        margin-block: 7px;\n    }\n\n    .st-event-dialog-event-attachment {\n        width: 100%;\n        height: auto;\n        padding-block: 4px;\n        padding-inline: 12px;\n        font-size: 12px;\n        text-align: left;\n\n        &+table:not(:last-child) {\n            margin-bottom: 16px;\n        }\n    }\n\n    .st-start-kwt-choice,\n    .st-start-aa-choice {\n        margin-top: 0;\n\n        &::before {\n            top: 50%;\n            translate: 0 -50%;\n        }\n\n        span:not(:first-of-type) {\n            font-size: 11px;\n        }\n\n        .st-tip {\n            float: inline-end;\n        }\n\n        .nearly-full {\n            color: var(--st-accent-warn);\n        }\n    }\n}\n\n@container event-wrapper (width < 320px) {\n    .st-event {\n        font-size: 11.5px;\n    }\n\n    .st-event-title {\n        line-height: 1.1em;\n    }\n\n    .st-event-chips {\n        flex-direction: column;\n    }\n}\n\n@container event-wrapper (height < 100px) {\n    .st-event-details {\n        text-wrap: nowrap;\n    }\n}\n\n@container event-wrapper (height < 75px) {\n    .st-event-details {\n        grid-template-columns: auto 1fr;\n    }\n}\n\n@container event-wrapper (height < 54px) {\n    .st-event {\n        font-size: 11.5px;\n    }\n\n    .st-event-title {\n        line-height: 1.1em;\n    }\n}\n\n@container event-wrapper (width < 240px) {\n    .st-event {\n        font-size: 11px;\n        grid-template-columns: 0 1fr;\n    }\n\n    .st-event-number {\n        opacity: 0;\n    }\n}\n\n@container event-wrapper (height < 48px) {\n    .st-event {\n        font-size: 11px;\n\n        .st-event-number {\n            padding-top: 0;\n            align-items: center;\n        }\n\n        .st-event-details {\n            grid-template-columns: auto auto 1fr;\n            align-self: center;\n\n            .st-event-title {\n                grid-column: 1;\n            }\n        }\n\n        .st-event-chips {\n            bottom: 50%;\n            translate: 0 50%;\n        }\n    }\n}\n\n@container event-wrapper (width < 196px) {\n    .st-event-chips {\n        flex-direction: row;\n        gap: 4px;\n    }\n\n    .st-chip {\n        min-width: 0;\n        width: 12px;\n        height: 12px;\n        overflow: hidden;\n        padding: 0;\n        color: transparent;\n    }\n}\n#st-widgets {\n    grid-area: widgets;\n    position: relative;\n    width: 400px;\n    box-sizing: content-box;\n\n    padding-bottom: 64px;\n    overflow-y: auto;\n    background-color: var(--st-background-secondary);\n    border-left: var(--st-border);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n\n    opacity: 1;\n    transition: opacity 200ms, display 200ms allow-discrete;\n\n    @starting-state {\n        opacity: 0;\n        display: none;\n    }\n}\n\n#st-sch-collapse-widgets:before {\n    scale: 1 1;\n    transition: scale 200ms;\n}\n\n#st-start[data-widgets-collapsed=true] {\n    #st-widgets {\n        opacity: 0;\n        display: none;\n    }\n\n    #st-sch-collapse-widgets:before {\n        scale: -1 1;\n    }\n}\n\n#st-widgets-collapsed-tooltip,\n#st-widgets-edit-tooltip {\n    position: absolute;\n    width: fit-content;\n    min-width: 100px;\n    max-width: 270px;\n\n    padding: 7px 13px;\n    background-color: var(--st-accent-primary);\n    color: var(--st-contrast-accent);\n    border-radius: var(--st-border-radius);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    font: 12px var(--st-font-family-secondary);\n    text-align: center;\n    text-wrap: balance;\n    z-index: 100;\n    transform-origin: bottom right;\n    transform: none;\n    opacity: 1;\n    pointer-events: none;\n    transition: transform 200ms, opacity 200ms;\n\n    @starting-style {\n        transform: scale(0);\n        opacity: 0;\n    }\n}\n\n#st-widgets-collapsed-tooltip:after,\n#st-widgets-edit-tooltip:after {\n    content: '';\n    position: absolute;\n    left: auto;\n    right: 20px;\n    top: 100%;\n    margin-top: 0;\n    border-width: 5px;\n    border-style: solid;\n    border-color: var(--st-accent-primary) transparent transparent transparent;\n}\n\n#st-widgets-collapsed-tooltip.st-hidden,\n#st-widgets-edit-tooltip.st-hidden {\n    transform: scale(0);\n    opacity: 0;\n}\n\n#st-widget-progress-text {\n    position: absolute;\n    bottom: 72px;\n    left: 50%;\n    translate: -50%;\n    color: var(--st-foreground-insignificant);\n    font: 11px var(--st-font-family-secondary) !important;\n}\n\n.st-widget {\n    position: relative;\n    margin: 16px;\n\n    display: block;\n    padding: 10px;\n\n    background-color: var(--st-background-secondary);\n    color: var(--st-foreground-primary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    overflow: hidden;\n\n    .st-widget-list {\n        max-height: 260px;\n        overflow-y: auto;\n\n        .st-widget-subitem {\n            position: relative;\n            width: 100%;\n            margin-block: 8px;\n\n            display: block;\n        }\n\n        &:last-child {\n            margin-bottom: -10px;\n        }\n    }\n}\n\n#st-widgets {\n    .st-widget {\n\n        &.empty {\n            display: none;\n        }\n\n        &[tabindex=\"0\"],\n        .st-widget-subitem[tabindex=\"0\"] {\n            cursor: pointer;\n\n            &:hover:not(:has(.st-widget-subitem[tabindex=\"0\"]:hover)) {\n                background-color: var(--st-highlight-primary);\n            }\n\n            &:focus-visible {\n                outline: 2px solid var(--st-foreground-accent);\n            }\n        }\n\n        .st-widget-subitem[tabindex=\"0\"] {\n            &:focus-visible {\n                outline-offset: -2px;\n            }\n        }\n    }\n}\n\n.st-widget-title:last-child {\n    padding-block: 6px;\n}\n\n.st-widget-title {\n    position: relative;\n    margin-block: 0;\n    margin-inline: 6px;\n\n    display: flex;\n    justify-content: space-between;\n    gap: 8px;\n    color: currentColor;\n    font: 500 16px/24px var(--st-font-family-primary);\n}\n\n.st-widget-title[data-amount]:after {\n    content: attr(data-amount);\n    font: 14px/24px var(--st-font-family-secondary);\n}\n\n.st-widget-title[data-amount='0']:after {\n    content: none;\n}\n\n.st-widget-title[data-amount='12']:after {\n    content: '12+';\n}\n\n.st-widget-slideshow {\n    display: grid;\n    grid-template-columns: 1fr;\n    grid-template-rows: 1fr;\n    position: relative;\n    height: 100%;\n    overflow: hidden;\n\n    &>div {\n        grid-area: 1 / 1 / 2 / 2;\n\n        &[data-visible=false] {\n            display: none;\n        }\n    }\n}\n\n.st-widget-slideshow-previous,\n.st-widget-slideshow-next {\n    position: absolute;\n    top: 50%;\n    translate: 0 -50%;\n}\n\n.st-widget-slideshow-previous {\n    left: 16px;\n}\n\n.st-widget-slideshow-next {\n    right: 16px;\n}\n\n.st-widget-slideshow-pagination {\n    position: absolute;\n    left: 0;\n    right: 0;\n    bottom: 12px;\n    display: flex;\n    gap: 3px;\n    justify-content: center;\n\n    div {\n        background-color: currentColor;\n        width: 7px;\n        height: 7px;\n        border-radius: 50%;\n        opacity: .25;\n        transition: opacity 200ms;\n\n        &[data-current=true] {\n            opacity: 1;\n        }\n\n        &:hover {\n            opacity: .75;\n            transition: none;\n        }\n    }\n}\n\n#st-widget-grades {\n    height: 185px;\n\n    transition: color 400ms;\n\n    #st-widget-grades-title {\n        justify-content: center;\n        z-index: 1;\n\n        &::after {\n            display: none;\n        }\n    }\n\n    #st-widget-grades-slideshow {\n        position: absolute;\n        top: 0;\n        left: 0;\n        right: 0;\n        bottom: 0;\n    }\n\n    &::before {\n        content: '';\n        position: absolute;\n        top: 0;\n        left: 0;\n        right: 0;\n        bottom: 0;\n        background-image: linear-gradient(35deg, var(--st-accent-primary), var(--st-accent-primary-dark));\n        background-image: linear-gradient(35deg, hsl(from var(--st-accent-primary) h calc(s - 5) calc(l + 5)), hsl(from var(--st-accent-primary) h calc(s + 25) calc(l - 17)));\n        opacity: 0;\n        pointer-events: none;\n        transition: opacity 400ms;\n    }\n\n    &[data-unread=true] {\n        color: var(--st-contrast-accent);\n\n        &::before {\n            opacity: 1;\n        }\n    }\n\n    .st-widget-slideshow-previous,\n    .st-widget-slideshow-next,\n    .st-widget-grades-item-hide {\n        color: currentColor;\n\n        &:hover,\n        &:focus-visible {\n            background-color: #ffffff33;\n        }\n    }\n\n    .st-widget-slideshow-previous {\n        left: 16px;\n    }\n\n    .st-widget-slideshow-next {\n        right: 16px;\n    }\n\n    .st-widget-slideshow-previous,\n    .st-widget-slideshow-next,\n    .st-widget-slideshow-pagination,\n    .st-widget-grades-item-hide {\n        opacity: 0;\n        display: none;\n        transition: opacity 100ms, transform 100ms, display 100ms allow-discrete;\n    }\n\n    &:not([disabled=true]):hover,\n    &:not([disabled=true]):focus-visible,\n    &:not([disabled=true]):has(:focus-visible) {\n\n        .st-widget-slideshow-previous,\n        .st-widget-slideshow-next,\n        .st-widget-slideshow-pagination,\n        .st-widget-grades-item-hide {\n            display: flex;\n            opacity: 1;\n\n            @starting-style {\n                opacity: 0;\n            }\n        }\n    }\n}\n\n.st-widget-grades-item {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    gap: 2px;\n    align-items: center;\n    justify-content: center;\n    padding-inline: 64px;\n    padding-top: 48px;\n    padding-bottom: 32px;\n    overflow: hidden;\n\n    .st-widget-grades-item-hide {\n        position: absolute;\n        bottom: 16px;\n        right: 16px;\n    }\n}\n\n.st-widget-grades-item-rslt {\n    display: block;\n    font: 500 28px/42px var(--st-font-family-primary);\n    text-align: center;\n    white-space: nowrap;\n    text-overflow: ellipsis;\n    overflow: hidden;\n    opacity: 1;\n    max-height: 42px;\n    transition: opacity 200ms, max-height 200ms;\n}\n\n.st-widget-grades-item[data-hidden=true] {\n    .st-widget-grades-item-rslt {\n        opacity: 0;\n        max-height: 0;\n    }\n}\n\n.st-widget-grades-item[data-assignment=true] .st-widget-grades-item-rslt {\n    color: var(--st-accent-info);\n}\n\n.st-widget-grades-item[data-insuf=true] .st-widget-grades-item-rslt {\n    color: var(--st-accent-warn);\n}\n\n.st-widget-grades-item[data-great=true] .st-widget-grades-item-rslt {\n    background-image: linear-gradient(in hsl longer hue to bottom, hsl(0, 100%, 50%) 0 100%);\n    background-position: 0 0;\n    background-size: 100% 200%;\n    background-clip: text;\n    color: transparent;\n    animation: great-grade 2s linear infinite;\n}\n\n.st-widget-grades-item[data-unread=true][data-great=true] .st-widget-grades-item-rslt {\n    background-image: linear-gradient(in hsl longer hue to bottom, hsl(0, 100%, 80%) 0 100%);\n}\n\n.st-widget-grades-item[data-unread=true][data-great=true]:after {\n    content: '';\n    position: absolute;\n    inset: 0;\n    transform: translateX(100%);\n    z-index: 1;\n    animation: grade-glint 3s infinite;\n    pointer-events: none;\n\n    background: linear-gradient(105deg, #ffffff00 25%, #ffffff69 50%, #ffffff00 75%);\n}\n\n@keyframes grade-glint {\n    0% {\n        transform: translateX(-100%);\n    }\n\n    30% {\n        transform: translateX(100%);\n    }\n}\n\n@keyframes great-grade {\n    to {\n        background-position: 0 -200%\n    }\n}\n\n.st-widget-grades-item-subj,\n.st-widget-grades-item-date,\n.st-widget-grades-item-info {\n    font: 500 11px/16px var(--st-font-family-secondary);\n    white-space: nowrap;\n    max-width: 100%;\n    text-overflow: ellipsis;\n    overflow: hidden;\n    translate: 0;\n    transition: translate 200ms;\n}\n\n.st-widget-grades-item-subj {\n    font: 600 12px/22px var(--st-font-family-secondary);\n}\n\n#st-widget-digitalclock {\n    #st-widget-digitalclock-time {\n        font: 500 28px/42px var(--st-font-family-primary);\n        text-align: center;\n        margin-top: 4px;\n        margin-bottom: 8px;\n\n        span {\n            display: inline-block;\n            width: 1ch;\n            font: inherit;\n            color: currentColor;\n\n            &:nth-child(3n) {\n                width: auto;\n            }\n\n            &:empty {\n                display: none;\n            }\n        }\n    }\n\n    #st-widget-digitalclock-lesson-periods {\n        height: 5px;\n        margin-top: 16px;\n        margin-bottom: -10px;\n        margin-inline: -10px;\n\n        display: flex;\n        gap: 3px;\n\n        div {\n            position: relative;\n            flex-grow: 1;\n            height: 100%;\n            background-color: hsl(from var(--st-accent-primary) h s l / 0.2);\n\n            &::before {\n                position: absolute;\n                content: '';\n                display: block;\n                top: 0;\n                left: 0;\n                height: 100%;\n                width: calc(var(--progress) * 100%);\n                background-color: var(--st-accent-primary);\n            }\n\n            &[data-done=true]::before {\n                background-color: var(--st-accent-primary-dark);\n            }\n        }\n    }\n\n    &:fullscreen {\n        display: flex;\n        flex-direction: column;\n        border-radius: 0;\n        border: none;\n        cursor: none !important;\n        background-color: #000000 !important;\n\n        #st-widget-digitalclock-time {\n            margin-block: auto;\n            font-size: 15vh;\n            color: #ffffff;\n        }\n\n        #st-widget-digitalclock-lesson-periods {\n            height: 32px;\n        }\n    }\n\n    &.strip {\n        margin: 0;\n        border-radius: 0;\n        border: none;\n        border-bottom: var(--st-border);\n        height: 85px;\n        padding-top: 20px;\n        box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    }\n}\n\n.st-widget-subitem {\n    position: relative;\n    width: 100%;\n    min-height: 66px;\n    max-height: 128px;\n    overflow: hidden;\n\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    padding-inline: 12px;\n    padding-block: 8px;\n\n    background-color: hsl(from var(--st-background-secondary) h s calc(l - 2));\n    color: var(--st-foreground-primary);\n    border: none;\n    border-radius: var(--st-border-radius);\n    font: 11px var(--st-font-family-secondary);\n    cursor: pointer;\n\n    .st-chips-wrapper {\n        position: absolute;\n        bottom: 8px;\n        right: 12px;\n        column-gap: 4px;\n    }\n}\n\n.st-widget-subitem[href]:hover {\n    background-color: var(--st-highlight-primary);\n}\n\n.st-widget-subitem-row {\n    display: flex;\n    justify-content: space-between;\n    column-gap: 8px;\n    width: 100%;\n}\n\n.st-widget-subitem-title {\n    max-width: 60%;\n    max-height: 38px;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    font: 600 14px var(--st-font-family-secondary);\n}\n\n.st-widget-subitem-timestamp {\n    text-align: end;\n    font-weight: 600;\n    color: var(--st-foreground-insignificant);\n\n    &.warn {\n        color: var(--st-accent-warn);\n    }\n}\n\n.st-widget-subitem-content {\n    max-height: 30px;\n    overflow: hidden;\n    color: var(--st-foreground-insignificant);\n    text-align: start;\n}\n\n#st-widget-homework .st-widget-subitem-content p {\n    color: var(--st-foreground-insignificant);\n}\n\n.st-widget-editor-dialog {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 32px;\n\n    user-select: none;\n\n    .st-widget-list-item {\n        display: flex;\n        gap: 8px;\n        align-items: center;\n\n        width: 400px;\n        margin-block: 8px;\n        padding: 4px 8px;\n\n        background-color: var(--st-background-secondary);\n        border: var(--st-border);\n        border-radius: var(--st-border-radius);\n        color: var(--st-foreground-primary);\n        cursor: move;\n\n        &:not(.active) {\n            color: var(--st-foreground-insignificant);\n\n            h4 {\n                font-style: italic;\n            }\n        }\n\n        &:before {\n            content: '';\n            font: 500 18px 'Font Awesome 6 Pro';\n            opacity: .5;\n            margin: 8px;\n        }\n\n        h4 {\n            flex-grow: 1;\n            margin-right: auto;\n            font: 14px var(--st-font-family-secondary);\n            color: currentColor;\n        }\n\n        .st-button.segment.icon.warn {\n            --st-foreground-accent: var(--st-accent-warn);\n            --st-highlight-primary: var(--st-highlight-warn);\n        }\n\n        &>.st-button.icon {\n            color: currentColor;\n        }\n    }\n\n    .st-widget-options {\n        width: 350px;\n    }\n}\n\n.st-widget-options {\n    label {\n        display: flex;\n        justify-content: space-between;\n        align-items: baseline;\n        gap: 8px;\n        margin-block: 16px;\n\n        font: 14px var(--st-font-family-secondary);\n    }\n}\n#st-wrapped-invoke {\n    width: 50px;\n    padding: 0;\n    margin-inline: auto;\n    background-image: linear-gradient(35deg, #ffffff, #7cc4ff9c);\n    background-clip: text;\n    -webkit-background-clip: text;\n    text-fill-color: transparent;\n    color: transparent;\n    border: none;\n    border-radius: var(--st-border-radius);\n    outline: none;\n    font: 600 30px/50px 'Font Awesome 6 Pro';\n    text-align: center;\n    opacity: 0.5;\n    cursor: pointer;\n    transition: scale 200ms, opacity 200ms;\n}\n\n#st-wrapped-invoke.spinning {\n    animation: spin 1s linear infinite;\n}\n\n@keyframes spin {\n    to {\n        rotate: 359.9deg;\n    }\n}\n\n#st-wrapped-invoke:hover,\n#st-wrapped-invoke:focus-visible {\n    scale: 1.1;\n    opacity: 1;\n    transition: scale 100ms, opacity 100ms;\n}\n\n#st-wrapped-invoke:focus-visible {\n    outline: 2px solid var(--st-foreground-primary);\n}\n\n#st-wrapped-invoke-tip {\n    position: absolute;\n    top: 24px;\n    left: 58px;\n    height: auto;\n    background-color: var(--st-accent-primary-dark);\n    color: var(--st-contrast-accent);\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    z-index: 100;\n    transform-origin: left center;\n    transform: none;\n    opacity: 1;\n    padding: 7px 13px;\n    border: 1px solid var(--st-contrast-accent);\n    border-radius: var(--st-border-radius);\n    font: 12px var(--st-font-family-secondary);\n    transition: transform 200ms ease 0s, opacity 200ms ease 0s;\n}\n\n#st-wrapped-invoke-tip:after {\n    content: \"\";\n    position: absolute;\n    top: 50%;\n    right: 100%;\n    margin-top: -5px;\n    border-width: 5px;\n    border-style: solid;\n    border-color: transparent var(--st-contrast-accent) transparent transparent;\n}\n\n#st-wrapped-invoke-tip.hidden {\n    transform: scale(0);\n    opacity: 0;\n}\n\n#st-wrapped {\n    padding: 0;\n    border-radius: 16px;\n    border: 1px solid #444;\n    outline: none;\n    background-color: transparent;\n    user-select: none;\n}\n\n#st-wrapped::backdrop {\n    background-color: #121212f7;\n}\n\n#st-wrapped-years-wrapper {\n    width: min(calc(100vw - 64px), 1300px);\n    height: min(calc(100vh - 64px), 850px);\n    overflow: hidden;\n\n    container-type: inline-size;\n    display: flex;\n    gap: 32px;\n    background-color: transparent;\n}\n\n.st-wrapped-year {\n    --pattern: linear-gradient(to right, transparent, transparent);\n    --gradient: linear-gradient(to right, #485563, #29323c);\n    min-height: min(calc(100vh - 64px), 850px);\n    max-height: min(calc(100vh - 64px), 850px);\n    flex: 100% 0 0;\n\n    display: grid;\n    grid-template-columns: repeat(3, 1fr);\n    grid-auto-rows: 28px;\n    grid-auto-flow: row dense;\n    gap: 16px;\n    padding: 32px;\n    padding-top: 40px;\n\n    overflow-y: auto;\n    border-radius: 16px;\n    background-image: radial-gradient(at left top, #20283110, #1218201c), var(--pattern), var(--gradient);\n    color: #ffffff;\n}\n\n@container (max-width: 1000px) {\n    .st-wrapped-year {\n        grid-template-columns: repeat(2, 1fr);\n    }\n}\n\n.st-wrapped-year-title {\n    grid-column: 1 / -1;\n    font: 500 28px/2rem arboria, sans-serif;\n    translate: 0 -8px;\n}\n\n.st-wrapped-card {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 8px;\n    padding: 32px;\n    padding-top: 36px;\n\n    background: #ffffff33;\n    border-radius: 16px;\n    box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);\n    border: 1px solid #ffffff11;\n\n    font: 500 22px arboria, sans-serif;\n    color: #ffffff;\n    text-align: left;\n    text-wrap: balance;\n    user-select: none;\n    overflow: hidden;\n}\n\n.st-wrapped-card.grid {\n    display: grid;\n    gap: 12px;\n}\n\n.st-wrapped-card.interactable,\n.st-wrapped-card.external-link {\n    cursor: pointer;\n    transition: transform 200ms;\n}\n\n.st-wrapped-card.interactable:hover,\n.st-wrapped-card.external-link:hover {\n    transform: scale(1.02);\n}\n\n.st-wrapped-card.interactable:active,\n.st-wrapped-card.external-link:active {\n    transform: scale(0.97);\n}\n\n.st-wrapped-card.interactable[data-pages][data-page]::after {\n    content: attr(data-page) '/' attr(data-pages);\n    position: absolute;\n    top: 12px;\n    right: 12px;\n    color: #ffffff66;\n    font: 14px var(--st-font-family-secondary);\n}\n\n.st-wrapped-card.external-link::after {\n    content: '';\n    position: absolute;\n    top: 12px;\n    right: 12px;\n    color: #ffffff66;\n    font: 500 16px \"Font Awesome 6 Pro\";\n}\n\n.st-wrapped-card[data-icon]::before {\n    content: attr(data-icon);\n    position: absolute;\n    top: 12px;\n    left: 12px;\n    color: #ffffff66;\n    font: 600 16px \"Font Awesome 6 Pro\";\n}\n\n.st-wrapped-card .st-w-metric {\n    font: 500 42px arboria, sans-serif;\n    color: #ffffff;\n    text-align: center;\n}\n\n.st-wrapped-card .st-w-metric-med {\n    font: 500 36px arboria, sans-serif;\n    color: #ffffff;\n    text-align: center;\n}\n\n.st-wrapped-card .st-w-text {\n    font: 500 22px arboria, sans-serif;\n    color: #ffffff;\n    text-align: center;\n}\n\n.st-wrapped-card .st-w-text-small {\n    font: 500 18px arboria, sans-serif;\n    color: #ffffffdd;\n    text-align: center;\n}\n\n.st-wrapped-card .st-w-text-tiny {\n    font: 500 16px arboria, sans-serif;\n    color: #ffffffdd;\n    text-align: center;\n}\n\n.st-wrapped-card .st-w-line-vertical {\n    height: 100%;\n    border-left: 1px solid #ffffff33;\n}\n\n#st-wrapped .st-button.icon {\n    color: #ffffff;\n}\n\n#st-wrapped-esc {\n    position: absolute;\n    top: 32px;\n    right: 32px;\n}\n\n#st-wrapped-info {\n    position: absolute;\n    top: 32px;\n    right: 68px;\n}\n\n#st-wrapped-next {\n    position: absolute;\n    top: 32px;\n    right: 104px;\n}\n\n#st-wrapped-prev {\n    position: absolute;\n    top: 32px;\n    right: 140px;\n}\n\n.st-w-grade-chart, .st-w-bar-chart {\n    width: 100%;\n    height: 100%;\n}\n#st-grades {\n    position: absolute;\n    top: 0;\n    left: 0;\n    height: 100%;\n    width: 100%;\n    display: grid;\n    grid-template:\n        'header' auto\n        'contents' 1fr\n        / 1fr;\n    overflow: hidden;\n    padding: 32px;\n    gap: 8px;\n\n    &>.st-progress-bar {\n        position: absolute;\n        top: 0;\n        left: 0;\n        right: 0;\n    }\n\n    #st-grades-main {\n        display: grid;\n        grid-template-rows: auto 1fr;\n        grid-template-columns: 1fr auto;\n        grid-column: 1;\n        grid-row: 2;\n        border: var(--st-border);\n        border-radius: var(--st-border-radius);\n        box-shadow: 1px 1px 4px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n        overflow: hidden;\n    }\n}\n\n.st-grade-table {\n\n    &,\n    th,\n    td {\n        position: relative;\n        border-collapse: collapse;\n        background-color: var(--st-background-secondary);\n    }\n\n    tr:first-child {\n        height: 32px;\n\n        th:first-child {\n            color: transparent;\n            border: none;\n        }\n\n        th:not(:first-child) {\n            text-align: center;\n            vertical-align: middle;\n        }\n    }\n\n    tr:nth-child(2) {\n\n        th:first-child {\n            color: transparent;\n            border: none;\n        }\n\n        th:not(:first-child) {\n            border-bottom-width: 2px;\n\n            width: 36px;\n            min-width: 36px;\n            max-width: 36px;\n            padding: 4px;\n            vertical-align: bottom;\n            text-align: center;\n\n            &>span {\n                min-height: 32px;\n                display: inline-block;\n                writing-mode: vertical-rl;\n                transform: rotate(180deg);\n                white-space: nowrap;\n                line-height: 1;\n                margin: 0 auto;\n                text-align: start;\n            }\n        }\n    }\n\n    tr:nth-child(n+3) {\n        height: 36px;\n\n        th {\n            font-weight: normal;\n            padding: 8px;\n            text-wrap: nowrap;\n            border-right-width: 2px;\n        }\n\n        td:not(:first-child) {\n            width: 36px;\n            min-width: 36px;\n            max-width: 36px;\n            height: 36px;\n            min-height: 36px;\n            max-height: 36px;\n            white-space: nowrap;\n            text-overflow: ellipsis;\n            overflow: hidden;\n            text-align: center;\n            vertical-align: middle;\n\n            &:not(.empty) {\n                cursor: pointer;\n                transition: background-color 200ms, color 200ms, font-weight 200ms;\n            }\n\n            &.selected {\n                box-shadow: 0 0 0 2px var(--st-accent-info) inset;\n            }\n\n            &.checked {\n                box-shadow: 0 0 0 2px var(--st-accent-ok) inset;\n            }\n\n            &.empty {\n                background-color: var(--st-background-tertiary);\n                background-image: repeating-linear-gradient(45deg,\n                        hsl(from var(--st-background-secondary) h s calc(l - 5)),\n                        hsl(from var(--st-background-secondary) h s calc(l - 5)) 5px,\n                        var(--st-background-tertiary) 5px,\n                        var(--st-background-tertiary) 10px);\n            }\n\n            &.column-type-2 {\n                background-color: var(--st-accent-primary);\n                color: var(--st-contrast-accent);\n                font-weight: bold;\n            }\n\n            &.column-underlying {\n                background-color: var(--st-highlight-subtle);\n            }\n\n            &.column-resit::before {\n                position: absolute;\n                top: 2.5px;\n                left: 2.5px;\n                content: '';\n                color: var(--st-foreground-accent);\n                font: bold 4px \"Font Awesome 6 Pro\";\n                visibility: visible;\n            }\n\n            &.non-numeric {\n                font-family: 'Font Awesome 6 Pro';\n                font-weight: 600;\n                font-size: 16px;\n            }\n\n            &.inh,\n            &.vr {\n                font-style: italic;\n                color: var(--st-foreground-insignificant);\n            }\n        }\n    }\n\n    td,\n    th {\n        border: var(--st-border);\n\n        &.st-highlight {\n            animation: grade-highlight 3000ms ease-in-out;\n        }\n    }\n\n    tr:first-child td,\n    tr:first-child th {\n        border-top: none;\n    }\n\n    tr td:first-child,\n    tr th:first-child {\n        border-left: none;\n    }\n\n    &.st-cs-open,\n    &.st-cc-open {\n        tr:nth-child(n+3)>th:first-child {\n            cursor: pointer;\n            color: var(--st-foreground-accent);\n        }\n    }\n\n    &.st-cs-open {\n        tr:nth-child(-n+2)>th:first-child {\n            cursor: pointer;\n            text-align: center;\n            vertical-align: top;\n            color: var(--st-foreground-accent);\n        }\n    }\n}\n\n@keyframes grade-highlight {\n\n    5%,\n    10%,\n    30%,\n    50%,\n    70%,\n    90%,\n    95% {\n        z-index: 1;\n        scale: 1.25;\n        border-radius: calc(var(--st-border-radius) / 2);\n        outline: 2px solid var(--st-foreground-accent);\n        outline-offset: -2px;\n        box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    }\n\n    0%,\n    20%,\n    40%,\n    60%,\n    80%,\n    100% {\n        outline-color: var(--st-foreground-primary);\n    }\n}\n\n.st-circle-sector {\n    --start: 0%;\n    --end: 25%;\n\n    border-radius: 50%;\n    min-width: 50px;\n    aspect-ratio: 1 / 1;\n\n    mask-image: conic-gradient(transparent var(--start),\n            #fff var(--start) var(--end),\n            transparent var(--end));\n    mask-mode: alpha;\n    mask-repeat: no-repeat;\n}\n\n.st-histogram {\n    display: grid;\n    gap: 2px;\n    font: 11px var(--st-font-family-secondary);\n\n    .st-cs-histogram-bar-label {\n        font-weight: bold;\n    }\n\n    .st-cs-histogram-bar-container {\n        display: flex;\n        align-items: end;\n    }\n\n    .st-cs-histogram-bar {\n        position: relative;\n        container-type: size;\n\n        &::after {\n            content: attr(data-percentage);\n            position: absolute;\n            color: var(--st-contrast-accent);\n        }\n    }\n\n    &:not(.horizontal) {\n        grid-template-rows: 1fr auto;\n        grid-auto-columns: 1fr;\n        min-height: 150px;\n\n        .st-cs-histogram-bar-label {\n            grid-row: 2;\n            text-align: center;\n        }\n\n        .st-cs-histogram-bar-container {\n            grid-row: 1;\n            height: 100%;\n        }\n\n        .st-cs-histogram-bar {\n            width: 100%;\n            height: var(--percentage);\n            background-color: var(--st-accent-primary);\n            border-radius: calc(var(--st-border-radius) / 2);\n\n            &::after {\n                top: 2px;\n                left: 50%;\n                translate: -50% 0;\n            }\n        }\n    }\n\n    &.horizontal {\n        grid-template-columns: auto 1fr;\n        grid-auto-rows: 1fr;\n        gap: 2px 4px;\n        min-width: 150px;\n\n        .st-cs-histogram-bar-label {\n            grid-column: 1;\n            text-align: end;\n        }\n\n        .st-cs-histogram-bar-container {\n            grid-column: 2;\n            width: 100%;\n        }\n\n        .st-cs-histogram-bar {\n            width: var(--percentage);\n            height: 100%;\n            background-color: var(--st-accent-primary);\n            border-radius: calc(var(--st-border-radius) / 2);\n\n            &::after {\n                top: 50%;\n                right: 2px;\n                translate: 0 -50%;\n\n                @container (width < 40px) {\n                    right: auto;\n                    left: calc(100% + 2px);\n                    color: var(--st-foreground-primary);\n                }\n            }\n        }\n    }\n}\n\n.st-line-chart {\n    position: relative;\n    margin-inline: -5px;\n    cursor: pointer;\n\n    .st-line-chart-cols {\n        display: flex;\n        height: 100%;\n        width: 100%;\n\n        .st-line-chart-col {\n            flex: 1 1 0%;\n            position: relative;\n\n            &:first-child {\n                flex: 0 0 0%;\n                padding-left: 5px;\n            }\n\n            &:last-child {\n                flex: 0 0 0%;\n                padding-right: 5px;\n            }\n\n            .st-line-chart-line {\n                position: absolute;\n                transform-origin: 0 0;\n                height: 2px;\n                background-color: var(--st-foreground-secondary);\n            }\n\n            .st-line-chart-dot {\n                position: absolute;\n                right: 0;\n                translate: 50% -50%;\n                width: 7px;\n                aspect-ratio: 1;\n                border-radius: 50%;\n                background-color: var(--st-foreground-accent);\n                z-index: 2;\n            }\n        }\n    }\n\n    .st-line-chart-threshold {\n        position: absolute;\n        left: 0;\n        right: 0;\n        height: 1px;\n        translate: 0 1px;\n        background-color: var(--st-foreground-secondary);\n        opacity: .1;\n    }\n}\n\n#st-grades-toolbar {\n    display: flex;\n    justify-content: space-between;\n    background-color: var(--st-background-tertiary);\n    border-bottom: var(--st-border);\n    border-top-left-radius: var(--st-border-radius);\n    border-top-right-radius: var(--st-border-radius);\n    grid-row: 1;\n    grid-column: 1 / -1;\n    padding: 8px;\n}\n\n.st-horizontal-icon-radio {\n    display: flex;\n    gap: 4px;\n    position: relative;\n}\n\n.st-horizontal-icon-radio .st-checkbox-label,\n.st-horizontal-icon-radio button {\n    display: flex;\n    justify-content: center;\n    align-items: center;\n    width: 32px;\n    height: 32px;\n    padding: 0;\n    margin: 0;\n    background-color: var(--st-background-secondary);\n    border: var(--st-border);\n    border-radius: calc(var(--st-border-radius) * 0.75);\n    font-weight: 600;\n    font-size: 13.5px;\n    cursor: pointer;\n    transition: background-color 200ms, color 200ms, margin-bottom 200ms, padding-bottom 200ms, height 200ms, border-radius 200ms;\n\n    &:focus-visible {\n        outline: 2px solid var(--st-foreground-accent);\n    }\n\n    &.icon {\n        font-family: 'Font Awesome 6 Pro';\n        font-weight: 600;\n        font-size: 16px;\n    }\n}\n\n.st-horizontal-icon-radio .st-checkbox-label:before {\n    display: none;\n}\n\n.st-horizontal-icon-radio .st-checkbox-label:has(.st-checkbox-input:checked) {\n    background-color: var(--st-accent-primary);\n    color: var(--st-contrast-accent);\n}\n\n.st-horizontal-icon-radio.st-tabs .st-checkbox-label:has(.st-checkbox-input:checked) {\n    margin-bottom: -8px;\n    padding-bottom: 8px;\n    height: 40px;\n    border-bottom-left-radius: 0;\n    border-bottom-right-radius: 0;\n}\n\n.st-grade-list-item {\n    display: grid;\n    grid-template-columns: 1fr 5.5ch;\n    align-items: center;\n    gap: 4px;\n    padding: 6px 10px;\n    margin-bottom: 6px;\n    font-size: 11px;\n    min-width: 18em;\n    max-width: 36em;\n\n    font-family: var(--st-font-family-secondary);\n    background-color: var(--st-background-secondary);\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n\n    & * {\n        overflow-x: hidden;\n        white-space: nowrap;\n    }\n\n    &>div:first-child {\n        &>div {\n            margin-block: 2px;\n            text-overflow: ellipsis;\n        }\n\n        &>div.st-subject {\n            font-size: 1.25em;\n            font-weight: 500;\n            font-family: var(--st-font-family-primary);\n        }\n    }\n\n    &>div:last-child {\n        display: flex;\n        flex-direction: column;\n        align-items: center;\n        overflow: hidden;\n\n        &>div:first-child {\n            font-size: 1.45em;\n            font-weight: 500;\n            font-family: var(--st-font-family-primary);\n            padding: 4px;\n            margin: -4px;\n            margin-bottom: -2px;\n\n            max-width: 100%;\n            overflow: hidden;\n\n            &.non-numeric {\n                font-family: 'Font Awesome 6 Pro';\n                font-weight: 600;\n                font-size: 16px;\n            }\n        }\n    }\n\n    &.st-clickable {\n        cursor: pointer;\n\n        &:hover {\n            color: var(--st-foreground-accent);\n        }\n    }\n\n    &.st-highlight {\n        background: linear-gradient(35deg, hsl(from var(--st-accent-primary-dark) h s calc(l - 5)), hsl(from var(--st-accent-primary-dark) h s calc(l + 5)));\n        color: var(--st-contrast-accent);\n\n        &.st-clickable:hover {\n            background: linear-gradient(35deg, var(--st-accent-primary-dark), hsl(from var(--st-accent-primary-dark) h s calc(l + 10)));\n            color: var(--st-contrast-accent);\n        }\n    }\n}\n\n.st-grade-detail-dialog {\n    display: flex;\n    flex-wrap: wrap;\n    overflow-y: auto;\n    gap: 32px;\n    margin: -24px;\n    padding: 24px;\n    border-radius: var(--st-border-radius);\n}\n\n#st-grades-container {\n    overflow: auto;\n    background-color: var(--st-background-secondary);\n}\n\n.st-panes-container {\n    position: relative;\n    overflow: hidden;\n    min-width: 300px;\n\n    background-color: var(--st-background-secondary);\n    border-left: var(--st-border);\n    border-bottom-right-radius: var(--st-border-radius);\n\n    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    clip-path: inset(0 0 0 -8px);\n\n    transition: display 100ms;\n    transition-behavior: allow-discrete;\n\n    &.st-hidden {\n        display: none;\n        border-left: none;\n    }\n}\n\n.st-pane {\n    display: block;\n    position: absolute;\n    top: 0;\n    right: 0;\n    bottom: 0;\n    min-width: 300px;\n    max-width: 900px;\n    padding: 16px;\n    overflow: auto;\n    transition: transform 100ms, opacity 100ms, display 100ms;\n    transition-behavior: allow-discrete;\n\n    @starting-style {\n        transform: translateX(20px);\n        opacity: 0;\n    }\n\n    &.st-hidden {\n        transform: translateX(20px);\n        opacity: 0;\n        display: none;\n    }\n\n    hr {\n        border: none;\n        border-bottom: var(--st-border);\n        margin: 16px 0;\n    }\n\n    h4 {\n        opacity: 0.8;\n        font: 500 12px var(--st-font-family-secondary);\n    }\n}\n\n.st-grade-calculator-selected,\n.st-grade-statistics-selected {\n    outline: 2px solid var(--st-accent-info);\n    outline-offset: -3px;\n}\n\n#st-grade-recents-pane {\n    max-width: 300px;\n}\n\n#st-grade-backup-pane {\n    max-width: 300px;\n\n    .st-div>p {\n        margin-top: 8px;\n        margin-bottom: 8px;\n    }\n\n    .st-disabled {\n        opacity: .5;\n        pointer-events: none;\n    }\n\n    .st-button.hero {\n        display: flex;\n        align-items: center;\n        justify-content: center;\n        gap: 4px;\n        height: 75px;\n        width: 100%;\n\n        background: linear-gradient(35deg, hsl(from var(--st-accent-primary-dark) h s calc(l - 5)), hsl(from var(--st-accent-primary-dark) h s calc(l + 10)));\n        box-shadow: 2px 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n    }\n}\n\n#st-grade-calculator-pane {\n    &>.st-div {\n        height: 100%;\n        display: flex;\n        flex-direction: column;\n    }\n\n    &.st-hidden {\n        display: none;\n    }\n\n    .added-list {\n        flex: 1;\n        min-height: 75px;\n        overflow: auto;\n\n        &>.entry {\n            cursor: pointer;\n            overflow: hidden;\n            text-wrap: nowrap;\n            text-overflow: ellipsis;\n\n            &:hover {\n                background-color: var(--st-highlight-warn);\n            }\n        }\n    }\n\n    .st-linear-line-chart {\n        position: relative;\n        overflow: hidden;\n        border: var(--st-border);\n        border-radius: var(--st-border-radius);\n        height: 160px;\n        max-height: 20vh;\n        margin-top: 16px;\n    }\n}\n\n#st-grade-statistics-pane {\n    p.remove {\n        cursor: pointer;\n        overflow: hidden;\n        text-wrap: nowrap;\n        text-overflow: ellipsis;\n\n        &:hover {\n            background-color: var(--st-highlight-warn);\n        }\n    }\n\n    .st-cs-tile {\n        margin: 12px 0;\n        padding: 8px 12px 12px;\n        border-radius: var(--st-border-radius);\n        border: var(--st-border);\n    }\n\n    #st-cs-central-tendencies {\n        display: grid;\n        grid-template-rows: auto auto;\n        gap: 12px;\n        place-items: baseline;\n\n        &>.st-metric {\n            grid-row: 1;\n\n            &:first-child:not(.secondary) {\n                grid-column: 1 / -1;\n            }\n        }\n\n        &>.st-metric.secondary {\n            grid-row: 2;\n        }\n    }\n\n    #st-cs-suf-insuf {\n        padding-bottom: 8px;\n        display: grid;\n        grid-template-columns: auto 1fr 1fr;\n        align-items: center;\n        gap: 12px;\n    }\n\n    #st-cs-pie {\n        position: relative;\n        width: 60px;\n        height: 60px;\n\n        &>.st-circle-sector {\n            position: absolute;\n            inset: 0;\n            outline: 8px solid var(--st-accent-primary);\n            outline-offset: -8px;\n        }\n    }\n}\n#st-sg {\n    position: absolute;\n    top: 0;\n    left: 0;\n    height: 100%;\n    width: 100%;\n    display: grid;\n    grid-template:\n        'header' auto\n        'contents' 1fr\n        / 1fr;\n    overflow: hidden;\n    padding: 32px;\n    gap: 8px;\n    container-type: inline-size;\n    container-name: sg;\n\n    &>.st-progress-bar {\n        position: absolute;\n        top: 0;\n        left: 0;\n        right: 0;\n    }\n\n    #st-sg-header {\n        position: relative;\n\n        .st-segmented-control {\n            position: absolute;\n            bottom: 6px;\n            right: 0;\n        }\n    }\n\n    #st-sg-main {\n        display: grid;\n        grid-template-rows: 1fr;\n        grid-template-columns: 100% 0px;\n        grid-column: 1;\n        grid-row: 2;\n        border: var(--st-border);\n        border-radius: var(--st-border-radius);\n        box-shadow: 1px 1px 4px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));\n        overflow: hidden;\n\n        transition: grid-template-columns 0.3s ease;\n\n        #st-sg-overview,\n        #st-sg-contents {\n            transition: opacity 0.3s ease, display 0.3s allow-discrete, visibility 0.3s allow-discrete;\n\n            @starting-style {\n                opacity: 0;\n            }\n        }\n\n        #st-sg-contents {\n            display: none;\n            opacity: 0;\n        }\n\n        &.contents-visible {\n            grid-template-columns: 300px calc(100% - 300px);\n\n            #st-sg-contents {\n                display: block;\n                opacity: 1;\n\n                @starting-style {\n                    opacity: 0;\n                }\n            }\n\n            @container sg (width < 850px) {\n                grid-template-columns: 0px 100%;\n\n                #st-sg-overview {\n                    visibility: hidden;\n                    opacity: 0;\n                }\n            }\n        }\n    }\n}\n\n#st-sg-overview {\n    position: relative;\n    container-type: inline-size;\n    container-name: sg-overview;\n\n    max-height: 100%;\n    min-width: 300px;\n    overflow: hidden;\n\n    background-color: var(--st-background-secondary);\n\n    #st-sg-overview-empty {\n        position: absolute;\n        margin: 32px;\n        font: 14px var(--st-font-family-secondary);\n    }\n\n    #st-sg-overview-toolbar {\n        height: 48px;\n        display: flex;\n        align-items: center;\n        justify-content: space-between;\n        background-color: var(--st-background-tertiary);\n        border-bottom: var(--st-border);\n\n        &>div:first-child {\n            display: flex;\n            margin-left: 8px;\n        }\n\n        #st-sg-sidebar-toggle {\n            height: 100%;\n            margin-left: auto;\n            max-height: none;\n            max-width: none;\n            aspect-ratio: 1;\n\n            border-left: var(--st-border);\n            border-radius: 0;\n        }\n    }\n\n    #st-sg-list {\n        display: grid;\n        grid-template-columns: auto 1fr;\n        height: max-content;\n        max-height: calc(100% - 48px);\n        overflow-y: auto;\n\n        .st-sg-subject {\n            display: grid;\n            grid-column: 1 / 3;\n            grid-template-columns: subgrid;\n            align-items: center;\n            gap: 4px 16px;\n\n            padding: 8px 16px;\n            box-sizing: border-box;\n            border-bottom: var(--st-border);\n            overflow: hidden;\n\n            .st-sg-subject-headline {\n                min-width: 150px;\n                font: 600 14px var(--st-font-family-secondary);\n            }\n\n            .st-sg-items {\n                display: flex;\n                flex-wrap: wrap;\n                gap: 4px 8px;\n\n                .st-sg-item {\n                    flex-shrink: 0;\n                    flex-grow: 0;\n\n                    &.active {\n                        background-color: var(--st-accent-primary);\n                        color: var(--st-contrast-accent);\n                    }\n                }\n            }\n\n            @container sg-overview (width < 400px) {\n                grid-template-columns: 1fr;\n\n                .st-sg-items {\n                    gap: 2px 4px;\n\n                    .st-sg-item {\n                        padding: 2px 6px;\n                        height: auto;\n                    }\n                }\n            }\n        }\n    }\n}\n\n#st-sg-contents {\n    position: relative;\n    min-width: 400px;\n\n    background-color: var(--st-background-secondary);\n    border-left: var(--st-border);\n    overflow: hidden;\n\n    #st-sg-contents-wrapper {\n        overflow-y: auto;\n        max-height: 100%;\n    }\n\n    #st-sg-contents-header {\n        position: relative;\n        padding: 24px 32px;\n\n        h3 {\n            font-size: 22px;\n            line-height: 32px;\n        }\n\n        #st-sg-contents-header-info {\n            display: flex;\n            gap: 16px;\n        }\n\n        #st-sg-contents-header-actions {\n            position: absolute;\n            right: 32px;\n            bottom: 24px;\n\n            display: flex;\n            gap: 8px;\n        }\n    }\n\n    #st-sg-contents-body {\n        padding: 24px 32px;\n        padding-top: 0;\n\n        .st-sg-section {\n            margin: 12px 0;\n\n            background-color: var(--st-background-secondary);\n            border: var(--st-border);\n            border-radius: var(--st-border-radius);\n            color: #000;\n            overflow: hidden;\n\n            &:has(.st-sg-section-top:focus-visible) {\n                outline: 2px solid var(--st-foreground-accent);\n                outline-offset: 2px;\n            }\n\n            .st-sg-section-top {\n                position: relative;\n                display: block;\n                padding: 12px 24px;\n                width: 100%;\n                max-height: calc(60px + 24px);\n\n                background-color: var(--sg-accent);\n                background-color: light-dark(color-mix(in hsl, var(--sg-accent) 70%, transparent),\n                        color-mix(in hsl, var(--sg-accent) 40%, transparent));\n                border: none;\n                text-align: left;\n                overflow: hidden;\n                cursor: pointer;\n\n                transition: max-height 0.3s ease;\n\n                h3.st-section-heading {\n                    color: var(--st-foreground-primary);\n                    margin-bottom: 0;\n                    height: 28px;\n                }\n\n                p.st-sg-section-abstract {\n                    margin: 6px 0;\n\n                    white-space: nowrap;\n                    overflow: hidden;\n                    text-overflow: ellipsis;\n                    color: var(--st-foreground-primary);\n                    opacity: 0.8;\n                    font: 12px var(--st-font-family-secondary);\n\n                    transition: opacity 0.3s ease;\n\n                    &:empty {\n                        display: none;\n                    }\n                }\n\n                &.st-collapsed {\n                    max-height: calc(28px + 24px);\n\n                    p.st-sg-section-abstract {\n                        opacity: 0;\n                    }\n                }\n\n                &::after {\n                    content: '';\n                    font: 600 14px \"Font Awesome 6 Pro\";\n                    position: absolute;\n                    right: 24px;\n                    top: 20px;\n                    transition: transform 0.3s ease;\n                }\n\n                &:active::after {\n                    transform: translateY(6px);\n                }\n\n                &.st-collapsed::after {\n                    transform: scaleY(-1);\n                }\n\n                &:active.st-collapsed::after {\n                    transform: scaleY(-1) translateY(6px);\n                }\n\n                &.current::before {\n                    content: '';\n                    font: 600 12px \"Font Awesome 6 Pro\";\n                    position: absolute;\n                    left: 8px;\n                    top: 20px;\n                }\n            }\n\n            .st-sg-section-body {\n                height: max-height;\n                padding: 12px 24px;\n\n                background-color: var(--sg-light);\n                background-color: light-dark(color-mix(in hsl, var(--sg-accent) 12%, transparent),\n                        color-mix(in hsl, var(--sg-accent) 10%, transparent));\n                border-top: var(--st-border);\n\n                color: var(--st-foreground-primary);\n                font: 12px var(--st-font-family-secondary);\n\n                transition: height 0.3s ease, padding 0.3s ease, display 0.3s allow-discrete;\n                interpolate-size: allow-keywords;\n\n                @starting-style {\n                    height: 0;\n                    padding: 0 24px;\n                }\n\n                &>* {\n                    transition: opacity 0.3s ease;\n                }\n\n\n                &.st-collapsed {\n                    display: none;\n                    height: 0;\n                    padding: 0 24px;\n\n                    &>* {\n                        opacity: 0;\n                    }\n                }\n\n                p {\n                    font: 12px var(--st-font-family-secondary);\n                }\n\n                ul li a {\n                    display: inline !important;\n                    padding: 0 !important;\n                }\n\n                img {\n                    max-width: min(70vw, 90%);\n                    max-height: min(60vh, 90%);\n                }\n            }\n\n            .st-sg-attachments {\n                width: 100%;\n                margin-top: 16px;\n\n                background-color: var(--sg-light);\n                background-color: light-dark(color-mix(in hsl, var(--sg-accent) 12%, transparent),\n                        color-mix(in hsl, var(--sg-accent) 10%, transparent));\n                border: var(--st-border);\n                border-radius: var(--st-border-radius);\n\n                &:first-child {\n                    margin-top: 0;\n                }\n\n                button.st-sg-attachment {\n                    position: relative;\n                    display: block;\n                    width: 100%;\n                    padding: 8px 16px;\n\n                    background-color: transparent;\n                    border: none;\n                    font: 12px var(--st-font-family-secondary);\n                    text-align: left;\n                    cursor: pointer;\n                    overflow: hidden;\n\n\n                    &::before {\n                        content: attr(data-icon);\n\n                        display: inline-block;\n                        width: 18px;\n                        margin-right: 8px;\n\n                        font: 16px \"Font Awesome 6 Pro\";\n                        text-align: center;\n                    }\n\n                    span {\n                        height: 24px;\n                        font: 12px/24px var(--st-font-family-secondary);\n                        color: var(--st-foreground-primary);\n                    }\n\n                    &:hover {\n                        background-color: color-mix(in hsl, var(--st-foreground-primary) 15%, transparent);\n                    }\n\n                    &:focus-visible {\n                        outline: 2px solid var(--st-foreground-accent);\n                        outline-offset: 2px;\n                    }\n\n                    &:not(:last-child) {\n                        border-bottom: var(--st-border);\n                    }\n\n                    &.folder {\n                        &::after {\n                            content: '';\n                            font: 500 14px \"Font Awesome 6 Pro\";\n                            position: absolute;\n                            right: 16px;\n                            top: 13px;\n                            transition: transform 0.3s ease;\n                        }\n\n                        &:active::after {\n                            transform: translateY(6px);\n                        }\n\n                        &.open::after {\n                            transform: scaleY(-1);\n                        }\n\n                        &:active.open::after {\n                            transform: scaleY(-1) translateY(6px);\n                        }\n                    }\n                }\n\n                &>button.st-sg-attachment:first-child {\n                    border-top-left-radius: var(--st-border-radius);\n                    border-top-right-radius: var(--st-border-radius);\n                }\n\n                &>button.st-sg-attachment:last-child {\n                    border-bottom-left-radius: var(--st-border-radius);\n                    border-bottom-right-radius: var(--st-border-radius);\n                }\n            }\n\n            .st-sg-attachments-children {\n                height: max-height;\n                padding-left: 16px;\n\n                border-bottom: var(--st-border);\n                overflow: hidden;\n\n                transition: height 0.3s ease, padding 0.3s ease, opacity 0.3s ease, display 0.3s allow-discrete;\n                interpolate-size: allow-keywords;\n\n                @starting-style {\n                    height: 0;\n                    padding-top: 0;\n                    opacity: 0;\n                }\n\n                &.st-collapsed {\n                    height: 0;\n                    padding-top: 0;\n                    opacity: 0;\n                    display: none;\n                }\n            }\n        }\n    }\n}\n\n.st-sg-edit {\n    font: 600 14px var(--st-font-family-secondary);\n\n    &::after {\n        content: '';\n        font: 500 14px \"Font Awesome 6 Pro\";\n        margin-left: 6px;\n    }\n}\n\nul.st-sg-ml-editor {\n    display: grid;\n    grid-template-columns: auto auto;\n    margin-top: 16px;\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    overflow-y: auto;\n    max-height: calc(100vh - 220px);\n\n    li {\n        grid-column: span 2;\n        display: grid;\n        grid-template-columns: subgrid;\n        gap: 8px;\n        padding: 8px 16px;\n\n        &:not(:last-child) {\n            border-bottom: var(--st-border);\n        }\n\n        span {\n            font-weight: 600;\n        }\n    }\n}\n\n#st-sg-breadcrumbs-a.clickable {\n    color: var(--st-foreground-accent);\n    cursor: pointer;\n}\n\n.st-subject-list {\n    max-height: 400px;\n    margin-top: 8px;\n\n    border: var(--st-border);\n    border-radius: var(--st-border-radius);\n    overflow-y: auto;\n\n    button {\n        display: flex;\n        flex-direction: column;\n        width: 100%;\n        padding: 8px 16px;\n        text-align: left;\n        background-color: var(--st-background-secondary);\n        color: var(--st-foreground-primary);\n        font: 14px var(--st-font-family-secondary);\n        border: none;\n        cursor: pointer;\n\n        &:hover {\n            background-color: color-mix(in hsl, var(--st-foreground-primary) 15%, transparent);\n        }\n\n        &.active {\n            font-weight: bold;\n        }\n\n        &:focus-visible {\n            outline: 2px solid var(--st-foreground-accent);\n            outline-offset: -2px;\n        }\n\n        &.muted {\n            opacity: 0.7;\n        }\n\n        &:not(:last-child) {\n            border-bottom: var(--st-border);\n        }\n\n        small {\n            opacity: 0.8;\n            font-weight: normal;\n        }\n    }\n}\n\n.st-color-0 {\n    --sg-accent: hsl(223, 61%, 84%);\n    --sg-light: hsl(240, 50%, 99%);\n}\n\n.st-color-1 {\n    --sg-accent: hsl(45, 100%, 74%);\n    --sg-light: hsl(43, 100%, 99%);\n}\n\n.st-color-2 {\n    --sg-accent: hsl(77, 34%, 74%);\n    --sg-light: hsl(90, 33%, 99%);\n}\n\n.st-color-3 {\n    --sg-accent: hsl(358, 84%, 80%);\n    --sg-light: hsl(348, 100%, 99%);\n}\n\n.st-color-4 {\n    --sg-accent: hsl(263, 62%, 83%);\n    --sg-light: hsl(270, 50%, 99%);\n}\n\n.st-color-5 {\n    --sg-accent: hsl(168, 20%, 71%);\n    --sg-light: hsl(180, 14%, 99%);\n}\n\n.st-color-6 {\n    --sg-accent: hsl(24, 100%, 77%);\n    --sg-light: hsl(30, 100%, 99%);\n}\n\n.st-color-7 {\n    --sg-accent: hsl(330, 42%, 78%);\n    --sg-light: hsl(330, 33%, 99%);\n}\n\n.st-color-8 {\n    --sg-accent: hsl(208, 46%, 76%);\n    --sg-light: hsl(210, 33%, 99%);\n}\n\n.st-color-9 {\n    --sg-accent: hsl(279, 15%, 70%);\n    --sg-light: hsl(240, 14%, 99%);\n}\n\n.st-color-10 {\n    --sg-accent: hsl(44, 70%, 79%);\n    --sg-light: hsl(40, 60%, 99%);\n}\n\n.st-color-11 {\n    --sg-accent: hsl(62, 94%, 73%);\n    --sg-light: hsl(60, 100%, 99%);\n}\n\n.st-color-12 {\n    --sg-accent: hsl(101, 66%, 77%);\n    --sg-light: hsl(105, 67%, 99%);\n}\n\n.st-color-13 {\n    --sg-accent: hsl(186, 54%, 58%);\n    --sg-light: hsl(190, 60%, 98%);\n}\n\n.st-color-14 {\n    --sg-accent: hsl(354, 36%, 65%);\n    --sg-light: hsl(0, 33%, 98%);\n}\n\n.st-color-15 {\n    --sg-accent: hsl(249, 11%, 67%);\n    --sg-light: hsl(300, 11%, 98%);\n}\n\n.st-color-16 {\n    --sg-accent: hsl(0, 0%, 100%);\n    --sg-light: hsl(0, 0%, 100%);\n}";
var magisterElementsCss = "lm-learning-materials-root,\ncal-calendar-root,\natt-absence-root {\n    --dna-background: var(--st-background-secondary);\n    --dna-foreground: var(--st-foreground-primary);\n    --dna-text-color: var(--st-foreground-primary);\n    --dna-primary: var(--st-accent-primary);\n    --dna-primary-hue: var(--st-accent-primary-hue);\n    --dna-primary-sat: var(--st-accent-primary-saturation);\n    --dna-primary-lum: var(--st-accent-primary-luminance);\n    --dna-control-background: var(--st-background-secondary);\n    --dna-control-border: var(--st-border-color);\n    --sl-elevation-surface-base-default: transparent;\n    --sl-elevation-surface-raised-default: var(--st-background-secondary);\n    --sl-elevation-surface-raised-sunken: var(--st-background-secondary);\n    --sl-color-foreground-plain: var(--st-foreground-primary);\n    --sl-color-foreground-bold: var(--st-foreground-primary);\n    --sl-color-foreground-subtle: var(--st-foreground-secondary);\n    --sl-color-foreground-selected-bold: var(--st-foreground-accent);\n    --sl-color-border-plain: var(--st-border-color);\n    --sl-color-border-neutral-plain: var(--st-border-color);\n    --sl-color-border-primary-bold: var(--st-accent-primary);\n    --sl-color-border-focused: var(--st-foreground-accent);\n    --sl-color-foreground-neutral-bold: var(--st-foreground-secondary);\n    --sl-color-foreground-primary-bold: var(--st-foreground-primary);\n    --sl-color-background-primary-interactive-bold: var(--st-foreground-accent);\n    --sl-color-background-accent-blue-bold: var(--st-accent-primary);\n    --sl-color-background-accent-grey-bold: var(--st-highlight-subtle);\n    --sl-color-background-selected-bold: var(--st-accent-primary);\n    --sl-color-background-input-plain: var(--st-background-tertiary);\n    --sl-color-palette-blue-100: var(--st-highlight-primary);\n    --sl-color-palette-blue-150: hsl(from var(--st-highlight-primary) h calc(s + 15) l);\n    --sl-color-palette-blue-600: var(--st-accent-primary);\n    --sl-color-palette-blue-700: var(--st-foreground-accent);\n    --sl-size-borderRadius-default: var(--st-border-radius);\n    --_day-different-month-color: var(--st-foreground-secondary);\n    --_background-color: var(--st-accent-primary);\n    --_inverted-background-color: var(--st-accent-primary);\n    --_separator-color: var(--st-foreground-accent);\n    --_color: var(--st-foreground-accent);\n    --_range: var(--st-highlight-primary);\n}";
var studytoolsHook = "(() => {\n  if (window.__studytoolsAuthHook) return;\n  window.__studytoolsAuthHook = true;\n\n  const resolve = (url) => {\n    try {\n      const parsed = new URL(url, location.href);\n      return /(^|\\.)magister\\.net$/.test(parsed.hostname) ? parsed.href : null;\n    } catch {\n      return null;\n    }\n  };\n  // Any script on this page can read these messages, as it can read Magister's own sign-in storage, so send only news.\n  let sent = '';\n  const post = (url, authorization) => {\n    const user = url.split('/personen/')[1]?.split(/[/?#]/)[0];\n    const news = `${authorization}|${user}`;\n    if ((!authorization && !user) || news === sent) return;\n    sent = news;\n    window.postMessage({ source: 'studytools-auth', url, authorization }, location.origin);\n  };\n\n  const requests = new WeakMap();\n  const { open, setRequestHeader } = XMLHttpRequest.prototype;\n  XMLHttpRequest.prototype.open = function (method, url, ...rest) {\n    requests.set(this, resolve(String(url)));\n    return open.call(this, method, url, ...rest);\n  };\n  XMLHttpRequest.prototype.setRequestHeader = function (name, value) {\n    const url = requests.get(this);\n    if (url && String(name).toLowerCase() === 'authorization') post(url, String(value));\n    return setRequestHeader.call(this, name, value);\n  };\n\n  const originalFetch = window.fetch;\n  window.fetch = function (input, init) {\n    try {\n      const url = resolve(typeof input === 'string' || input instanceof URL ? String(input) : input.url);\n      if (url) post(url, new Headers(init?.headers || input.headers).get('authorization'));\n    } catch {}\n    return originalFetch.apply(this, arguments);\n  };\n})();";
studytoolsShim.start(onMagister ? { css: studytoolsCss, hook: studytoolsHook } : {});
(async () => {
class MagisterApi {
    constructor() {
        this.#initialize();
    }

    async #initialize() {
        if (!window.location.pathname.includes('magister')) return;

        this.cache = {};
        this.schoolName = window.location.hostname.split('.')[0];
        this.userId = await this.getFromStorage('user-id', 'sync');
        // @ts-ignore
        this.userToken = await getFromStorage('token', chrome.storage.session?.get ? 'session' : 'local');
        // @ts-ignore
        this.userTokenDate = await getFromStorage('token-date', chrome.storage.session?.get ? 'session' : 'local');

        this.updateApiCredentials();

        await this.updateAccountInfo();
        this.gatherStart = dates.gatherStart;
        this.gatherEarlyStart = dates.gatherEarlyStart;
        this.gatherEnd = dates.gatherEnd;
        this.useSampleData = false;
    }

    async updateApiCredentials() {
        if (!window.location.pathname.includes('magister')) return;

        const calledAt = new Date();
        // @ts-ignore
        const storageLocation = chrome.storage.session?.get ? 'session' : 'local';

        await studytoolsShim.auth.ready();

        this.userId = await getFromStorage('user-id', 'sync');
        this.userToken = await getFromStorage('token', storageLocation);
        this.userTokenDate = await getFromStorage('token-date', storageLocation);

        if (this.userId && this.userToken && this.userTokenDate && new Date(this.userTokenDate)) {
            if (Math.abs(new Date().getTime() - new Date(this.userTokenDate).getTime()) < 60000) {
                console.debug(`CREDS OK after ${new Date().getTime() - calledAt.getTime()} ms`);
            } else {
                console.info(`CREDS WARN: Data too old! Retrying...`);
                this.scheduleCredentialsRetry();
                return;
            }
            this.retryDelay = 0;
        } else {
            console.info(`CREDS INFO: Data incomplete! Retrying...`);
            this.scheduleCredentialsRetry();
        }
    }

    scheduleCredentialsRetry() {
        this.retryDelay = Math.min((this.retryDelay || 1000) * 2, 60000);
        clearTimeout(this.retryTimer);
        this.retryTimer = setTimeout(() => this.updateApiCredentials(), this.retryDelay);
    }

    async updateAccountInfo() {
        return new Promise(async (resolve) => {
            const account = await this.accountInfo();
            this.permissions = account?.Groep?.[0]?.Privileges?.filter(p => p.AccessType.includes('Read')).map(p => p.Naam);
            this.uuid = account?.UuId;

            const calendarFeatures = await this.getCalendarFeatures();
            this.calendarFeatures = calendarFeatures || {};
            resolve({ permissions: this.permissions, uuid: this.uuid, calendarFeatures: this.calendarFeatures });
        });
    }

    async getFromStorage(key, storageType) {
        return new Promise((resolve) => {
            // @ts-ignore
            chrome.storage[storageType].get(key, (result) => {
                resolve(result[key]);
            });
        });
    }

    accountInfo() {
        return new MagisterApiRequestAccount().get();
    }

    years() {
        return new MagisterApiRequestYears().get();
    }

    yearInfo(year) {
        return new MagisterApiRequestYearInfo(year).get();
    }

    examsList(year) {
        return new MagisterApiRequestExamsList(year).get();
    }

    examsInfo(year) {
        return new MagisterApiRequestExamsInfo(year).get();
    }

    events(start = this.gatherStart, end = this.gatherEnd) {
        return new MagisterApiRequestEvents(start, end).get();
    }

    event(id) {
        return new MagisterApiRequestEvent(id).get();
    }

    putEvent(id, body) {
        return new MagisterApiRequestEvent(id).put(body);
    }

    eventAttachment(id) {
        return new MagisterApiRequestEventAttachment(id).get();
    }

    kwtChoices(start = dates.now, end = dates.now) {
        return new MagisterApiRequestKwtChoices(start, end).get();
    }

    postKwtRegistration(body) {
        return new MagisterApiRequestKwtRegistrations().post(body);
    }

    deleteKwtRegistration(id) {
        return new MagisterApiRequestKwtRegistration(id).delete();
    }

    getCalendarFeatures() {
        return new MagisterApiRequestCalendarFeatures().get();
    }

    electives(start = dates.now, end = dates.now) {
        return new MagisterApiRequestElectives(start, end).get();
    }

    enrollElective(path) {
        return new MagisterApiRequestEnrollElective(path).post();
    }

    gradesRecent(size = 25) {
        return new MagisterApiRequestGradesRecent(size).get();
    }

    gradesForYear(year) {
        return new MagisterApiRequestGradesForYear(year).get();
    }

    gradesColumnInfo(year, columnId) {
        return new MagisterApiRequestGradesColumnInfo(year, columnId).get();
    }

    gradesRelatedColumns(columnId) {
        return new MagisterApiRequestGradesRelatedColumns(columnId).get();
    }

    assignmentsTop(start = this.gatherEarlyStart, end = this.gatherEnd) {
        return new MagisterApiRequestAssignmentsTop(start, end).get();
    }

    assignmentsForYear(year) {
        return new MagisterApiRequestAssignmentsForYear(year).get();
    }

    messages() {
        return new MagisterApiRequestMessages().get();
    }

    activities() {
        return new MagisterApiRequestActivities().get();
    }

    logs() {
        return new MagisterApiRequestLogs().get();
    }

    absencesForYear(year) {
        return new MagisterApiRequestAbsencesForYear(year).get();
    }

    studyguides() {
        return new MagisterApiRequestStudyguides().get();
    }

    studyguide(studyguideId) {
        return new MagisterApiRequestStudyguide(studyguideId).get();
    }

    studyguideSection(studyguideId, sectionId) {
        return new MagisterApiRequestStudyguideSection(studyguideId, sectionId).get();
    }

    studyguideAttachment(studyguideId, sectionId, attachmentId, inline = true) {
        return new MagisterApiRequestStudyguideAttachment(studyguideId, sectionId, attachmentId, inline).get();
    }
}

class MagisterApiRequest {
    identifier;
    path;
    href;

    constructor() {
    }

    get(options = {}) {

        if (!window.location.pathname.includes('magister')) return Promise.reject();

        if (magisterApi.useSampleData && this.sample) {
            return Promise.resolve(this.sample);
        } else if (!this.identifier || (!this.path && !this.href)) {
            return Promise.reject("Invalid API request: no identifier or path/href specified.");
        } else if (magisterApi.cache[this.identifier] && !magisterApi.cache[this.identifier].then) {
            return Promise.resolve(magisterApi.cache[this.identifier]);
        } else {
            return this.#fetchWrapper(
                (this.href || `https://${magisterApi.schoolName}.magister.net/${this.path}`),
                options
            );
        }
    }

    async put(body = {}, options = {}) {
        return new Promise(async (resolve, reject) => {
            if (!window.location.pathname.includes('magister')) reject();

            let res = await fetch(
                (this.href || `https://${magisterApi.schoolName}.magister.net/${this.path}`).replace(/(\$USERID)/gi, magisterApi.userId).replace(/(\$UUID)/gi, magisterApi.uuid),
                {
                    method: 'PUT',
                    body: JSON.stringify(body),
                    headers: {
                        Authorization: magisterApi.userToken,
                        'Content-Type': 'application/json;charset=UTF-8',
                        'X-Request-Source': 'study-tools'
                    },
                    ...options
                }
            );
            if (!res.ok) reject(res);
            else resolve(res);
        });
        // this.get({ method: 'PUT', body: JSON.stringify(body), ...options });
    }

    async post(body = {}, options = {}) {
        return new Promise(async (resolve, reject) => {
            if (!window.location.pathname.includes('magister')) reject();

            let res = await fetch(
                (this.href || `https://${magisterApi.schoolName}.magister.net/${this.path}`).replace(/(\$USERID)/gi, magisterApi.userId).replace(/(\$UUID)/gi, magisterApi.uuid),
                {
                    method: 'POST',
                    body: JSON.stringify(body),
                    headers: {
                        Authorization: magisterApi.userToken,
                        'Content-Type': 'application/json;charset=UTF-8',
                        'X-Request-Source': 'study-tools'
                    },
                    ...options
                }
            );
            if (!res.ok) reject(res);
            else resolve(res);
        });
        // this.get({ method: 'POST', body: JSON.stringify(body), ...options });
    }

    async delete(body = {}, options = {}) {
        return new Promise(async (resolve, reject) => {
            if (!window.location.pathname.includes('magister')) reject();

            let res = await fetch(
                (this.href || `https://${magisterApi.schoolName}.magister.net/${this.path}`).replace(/(\$USERID)/gi, magisterApi.userId).replace(/(\$UUID)/gi, magisterApi.uuid),
                {
                    method: 'DELETE',
                    body: JSON.stringify(body),
                    headers: {
                        Authorization: magisterApi.userToken,
                        'Content-Type': 'application/json;charset=UTF-8',
                        'X-Request-Source': 'study-tools'
                    },
                    ...options
                }
            );
            if (!res.ok) reject(res);
            else resolve(res);
        });
        // this.get({ method: 'DELETE', body: JSON.stringify(body), ...options });
    }

    #fetchWrapper(url, options = {}) {
        return new Promise(async (resolve, reject) => {
            if (!window.location.pathname.includes('magister')) reject();

            if (!magisterApi.userId || !magisterApi.userToken) {
                await magisterApi.updateApiCredentials()
                    .catch(err => console.error(err));
            }

            try {
                let res = await this.#executeRequest(url, options);
                resolve(this.#formatOutput(res));
                magisterApi.cache[this.identifier] = this.#formatOutput(res);
            } catch (error) {
                console.error(error);
                try {
                    await new Promise(resolve => setTimeout(resolve, 100));
                    await magisterApi.updateApiCredentials();
                    let res2 = await this.#executeRequest(url, options);
                    resolve(this.#formatOutput(res2));
                    magisterApi.cache[this.identifier] = this.#formatOutput(res2);
                } catch (error) {
                    console.error(error);
                    reject(error);
                }
            }
        });
    }

    #executeRequest(url, options = {}) {
        const calledAt = new Date();
        return new Promise(async (resolve, reject) => {
            if (!window.location.pathname.includes('magister')) reject();

            if (!magisterApi.userId || !magisterApi.userToken) {
                await magisterApi.updateApiCredentials()
                    .catch(err => console.error(err));
            }

            try {
                let res = await fetch(url.replace(/(\$USERID)/gi, magisterApi.userId).replace(/(\$UUID)/gi, magisterApi.uuid), {
                    headers: {
                        Authorization: magisterApi.userToken,
                        'X-Request-Source': 'study-tools'
                    },
                    ...options
                });

                if (!res.ok)
                    throw new Error(`Request failed: ${res.status} ${res.statusText} (@ ${this.identifier})`);

                let json = await res.json();
                console.debug(`APIRQ OK after ${new Date().getTime() - calledAt.getTime()} ms (@ ${this.identifier})`);
                resolve(json);
            } catch (error) {
                console.error(error);
                reject(error);
            }
        });
    }

    #formatOutput(res) {
        return this.outputFormat(res);
    }

    outputFormat = (res) => res;

    sample;
}

class MagisterApiRequestAccount extends MagisterApiRequest {
    constructor() {
        super();
        this.identifier = 'accountInfo';
        this.path = 'api/account?noCache=0';
    }
}

class MagisterApiRequestYears extends MagisterApiRequest {
    constructor() {
        super();
        this.identifier = 'years';
        this.path = `api/leerlingen/$USERID/aanmeldingen?begin=2013-01-01&einde=${new Date().getFullYear() + 1}-01-01`;
    }
    outputFormat = (res) => res.items;
}

class MagisterApiRequestYearInfo extends MagisterApiRequest {
    constructor(year) {
        super();
        this.identifier = `yearInfo${year?.id}`;
        this.path = `api/aanmeldingen/${year?.id}`;
    }
}

class MagisterApiRequestExamsList extends MagisterApiRequest {
    constructor(year) {
        super();
        this.identifier = `examsList${year?.id}`;
        this.path = `api/aanmeldingen/${year?.id}/examens`;
    }
    outputFormat = (res) => res.items;
}

class MagisterApiRequestExamsInfo extends MagisterApiRequest {
    constructor(year) {
        super();
        this.identifier = `examsInfo${year?.id}`;
        this.path = `api/aanmeldingen/${year?.id}/examen`;
    }
}

class MagisterApiRequestEvents extends MagisterApiRequest {
    constructor(start, end) {
        super();
        this.identifier = `events${start?.toISOString().substring(0, 10)}${end?.toISOString().substring(0, 10)}`;
        this.path = `api/personen/$USERID/afspraken?van=${start?.toISOString().substring(0, 10)}&tot=${end?.toISOString().substring(0, 10)}`;
    }
    outputFormat = (res) => res.Items;
    sample = [{ "Docenten": [{ "Naam": "O. Baguette", "Docentcode": "OBA" }], "Start": new Date().toISOString().split('T')[0] + " 09:00", "Einde": new Date().toISOString().split('T')[0] + " 10:00", "Id": 1, "InfoType": 0, "Inhoud": null, "LesuurTotMet": 2, "LesuurVan": 2, "Lokalen": [{ "Naam": "11s" }], "Omschrijving": "fatl - oba", "Lokatie": "11s", "Status": 5, "Vakken": [{ "Naam": "Franse taal" }] }, { "Docenten": [{ "Naam": "G. Gifje", "Docentcode": "GIF" }], "Start": new Date().toISOString().split('T')[0] + " 10:00", "Einde": new Date().toISOString().split('T')[0] + " 11:00", "Id": 2, "InfoType": 0, "Inhoud": null, "LesuurTotMet": 3, "LesuurVan": 3, "Lokalen": [{ "Naam": "11s" }], "Omschrijving": "mem - gif", "Lokatie": "11s", "Vakken": [{ "Naam": "memekunde" }] }, { "Docenten": [{ "Naam": "M. Millenial", "Docentcode": "MMI" }], "Start": new Date().toISOString().split('T')[0] + " 11:30", "Einde": new Date().toISOString().split('T')[0] + " 12:30", "Id": 3, "InfoType": 0, "Inhoud": null, "LesuurTotMet": 4, "LesuurVan": 4, "Lokalen": [{ "Naam": "11l" }], "Omschrijving": "stk - mmi", "Lokatie": "11l", "Vakken": [{ "Naam": "straattaalkunde" }] }, { "Docenten": [{ "Id": 0, "Naam": "E. Musk", "Docentcode": "EMU" }], "Start": new Date().toISOString().split('T')[0] + " 12:30", "Einde": new Date().toISOString().split('T')[0] + " 13:30", "Id": 4, "InfoType": 0, "Inhoud": null, "LesuurTotMet": 5, "LesuurVan": 5, "Lokalen": [{ "Naam": "binas6" }], "Omschrijving": "na - emu", "Lokatie": "binas6", "Vakken": [{ "Naam": "natuurkunde" }] }, { "Docenten": [{ "Id": 0, "Naam": "B. Baan", "Docentcode": "BBA" }], "Start": new Date().toISOString().split('T')[0] + " 14:00", "Einde": new Date().toISOString().split('T')[0] + " 15:00", "Id": 5, "InfoType": 0, "Inhoud": null, "LesuurTotMet": 6, "LesuurVan": 6, "Lokalen": [{ "Naam": "at1_ondersteboven" }], "Omschrijving": "ka - bba", "Lokatie": "at1_ondersteboven", "Type": 7, "Vakken": [{ "Naam": "kinderarbeid" }] }, { Start: new Date(new Date().setHours(0, 0, 0, 0) + 122400000), Einde: new Date(new Date().setHours(0, 0, 0, 0) + 125100000), Inhoud: "<p>Dit is een onvoltooid huiswerkitem.</p>", Opmerking: null, InfoType: 1, Afgerond: false, "Docenten": [{ "Naam": "O. Baguette", "Docentcode": "OBA" }], Vakken: [{ Naam: "Niet-bestaand vak" }] }, { Start: new Date(new Date().setHours(0, 0, 0, 0) + 297900000), Einde: new Date(new Date().setHours(0, 0, 0, 0) + 300600000), Inhoud: "<p>In deze les heb je een schriftelijke overhoring. Neem je oortjes mee.</p>", Opmerking: null, InfoType: 2, Afgerond: false, "Docenten": [{ "Naam": "O. Baguette", "Docentcode": "OBA" }], Vakken: [{ Naam: "Lichamelijke opvoeding" }] }, { Start: new Date(new Date().setHours(0, 0, 0, 0) + 297900000), Einde: new Date(new Date().setHours(0, 0, 0, 0) + 300600000), Inhoud: "<p>Dit item heb je al wel voltooid. Good job.</p>", Opmerking: null, InfoType: 1, Afgerond: true, "Docenten": [{ "Naam": "O. Baguette", "Docentcode": "OBA" }], Vakken: [{ Naam: "Jouw favoriete vak" }] }];
}

class MagisterApiRequestEvent extends MagisterApiRequest {
    constructor(id) {
        super();
        this.identifier = `event${id}`;
        this.path = `api/personen/$USERID/afspraken/${id}`;
    }
}

class MagisterApiRequestEventAttachment extends MagisterApiRequest {
    constructor(id) {
        super();
        this.identifier = `event${id}`;
        this.path = `api/personen/$USERID/afspraken/bijlagen/${id}?redirect_type=body`;
    }
}

class MagisterApiRequestKwtChoices extends MagisterApiRequest {
    constructor(start, end) {
        super();
        this.identifier = `kwtChoices${start?.toISOString()}${end?.toISOString()}`;
        this.path = `api/leerlingen/$USERID/keuzewerktijd/keuzes?van=${start?.toISOString().substring(0, 10)}+${start?.toISOString().substring(11, 16)
            }&tot=${end?.toISOString().substring(0, 10)}+${end?.toISOString().substring(11, 16)
            }&nocache=${new Date().getTime()}`;
    }
    outputFormat = (res) => res.Items;
}

class MagisterApiRequestKwtRegistrations extends MagisterApiRequest {
    constructor() {
        super();
        this.identifier = `kwtRegistrations`;
        this.path = `api/leerlingen/$USERID/keuzewerktijd/inschrijvingen`;
    }
}

class MagisterApiRequestKwtRegistration extends MagisterApiRequest {
    constructor(id) {
        super();
        this.identifier = `kwtRegistration${id}`;
        this.path = `api/leerlingen/$USERID/keuzewerktijd/inschrijvingen/${id}`;
    }
}

class MagisterApiRequestCalendarFeatures extends MagisterApiRequest {
    constructor(start, end) {
        super();
        this.identifier = `calendarFeatures`;
        this.href = `https://calendar.magister.net/api/user/$UUID/features`;
    }
}

class MagisterApiRequestElectives extends MagisterApiRequest {
    constructor(start, end) {
        super();
        this.identifier = `electives${start?.toISOString()}${end?.toISOString()}`;
        this.href = `https://calendar.magister.net/api/user/$UUID/additional-appointments?start=${start?.toISOString().substring(0, 19)}%2B00:00&end=${end?.toISOString().substring(0, 19)}%2B00:00`;
    }
}

class MagisterApiRequestEnrollElective extends MagisterApiRequest {
    constructor(path) {
        super();
        this.identifier = `electivesEnroll${path}`;
        this.href = `https://calendar.magister.net/${path}`;
    }
}

class MagisterApiRequestGradesRecent extends MagisterApiRequest {
    constructor(size = 25) {
        super();
        this.identifier = `gradesRecent${size}`;
        this.path = `api/personen/$USERID/cijfers/laatste?top=${size}&skip=0`;
    }
    outputFormat = (res) => res.items;
    sample = [{ omschrijving: "Voorbeeld", ingevoerdOp: new Date(now.getTime() - 172800000), vak: { code: "netl", omschrijving: "Nederlandse taal" }, waarde: "6,9", weegfactor: 0, isVoldoende: true }, { omschrijving: "Baguette", ingevoerdOp: new Date(now.getTime() - 691200000), vak: { code: "fatl", omschrijving: "Franse taal" }, waarde: "U", weegfactor: 0, isVoldoende: true }, { omschrijving: "Grade mockery", ingevoerdOp: new Date(now.getTime() - 6891200000), vak: { code: "entl", omschrijving: "Engelse taal" }, waarde: "5,4", weegfactor: 0 }];
}

class MagisterApiRequestGradesForYear extends MagisterApiRequest {
    constructor(year) {
        super();
        this.identifier = `gradesYear${year?.id}`;
        if (new Date(year?.einde) > new Date()) {
            this.path = `api/personen/$USERID/aanmeldingen/${year?.id}/cijfers/cijferoverzichtvooraanmelding?actievePerioden=false&alleenBerekendeKolommen=false&alleenPTAKolommen=false`;
        } else {
            this.path = `api/personen/$USERID/aanmeldingen/${year?.id}/cijfers/cijferoverzichtvooraanmelding?actievePerioden=false&alleenBerekendeKolommen=false&alleenPTAKolommen=false&peildatum=${year?.einde}`;
        }
    }
    outputFormat = (res) => res.Items;
}

class MagisterApiRequestGradesColumnInfo extends MagisterApiRequest {
    constructor(year, columnId) {
        super();
        this.identifier = `gradesYear${year?.id}Col${columnId}`;
        this.path = `api/personen/$USERID/aanmeldingen/${year?.id}/cijfers/extracijferkolominfo/${columnId}`;
    }
}

class MagisterApiRequestGradesRelatedColumns extends MagisterApiRequest {
    constructor(columnId) {
        super();
        this.identifier = `gradesRelatedCol${columnId}`;
        this.path = `api/personen/$USERID/cijfers/gerelateerdekolommen/${columnId}`;
    }
    outputFormat = (res) => res.Items || [];
}

class MagisterApiRequestAssignmentsTop extends MagisterApiRequest {
    constructor(start, end) {
        super();
        this.identifier = 'assignments';
        this.path = `api/personen/$USERID/opdrachten?top=20&skip=0&startdatum=${start?.toISOString().substring(0, 10)}&einddatum=${end?.toISOString().substring(0, 10)}`;
    }
    outputFormat = (res) => res.Items;
    sample = [{ Titel: "Praktische opdracht", Vak: "sk", InleverenVoor: new Date(new Date().setHours(0, 0, 0, 0) + 300600000), Omschrijving: "Zorg ervoor dat je toestemming hebt van de TOA voordat je begint met je experiment." }, { Titel: "Boekverslag", Vak: "netl", InleverenVoor: new Date(new Date().setHours(0, 0, 0, 0) + 400500000) }];
}

class MagisterApiRequestAssignmentsForYear extends MagisterApiRequest {
    constructor(year) {
        super();
        this.identifier = `assignmentsYear${year?.id}`;
        this.path = `api/personen/$USERID/opdrachten?top=250&startdatum=${year.begin}&einddatum=${year.einde}`;
    }
    outputFormat = (res) => res.Items;
}

class MagisterApiRequestMessages extends MagisterApiRequest {
    constructor() {
        super();
        this.identifier = 'messages';
        this.path = 'api/berichten/postvakin/berichten?top=20&skip=0&gelezenStatus=ongelezen';
    }
    outputFormat = (res) => res.items;
    sample = [{ onderwerp: "🔥😂💚🍀😔🐜😝🙏👍🪢💀☠️", afzender: { naam: "Quinten Althues (V6E)" }, heeftBijlagen: true, verzondenOp: new Date(now.getTime() - 3032000000) }, { onderwerp: "Wie gebruikt Berichten in vredesnaam?", afzender: { naam: "Quinten Althues (V6E)" }, heeftPrioriteit: true, verzondenOp: new Date(now.getTime() - 1000000) }];
}

class MagisterApiRequestActivities extends MagisterApiRequest {
    constructor() {
        super();
        this.identifier = 'activities';
        this.path = `api/personen/$USERID/activiteiten?status=NogNietAanEisVoldaan`;
    }
    outputFormat = (res) => res.Items;
    sample = [null];
}

class MagisterApiRequestLogs extends MagisterApiRequest {
    constructor() {
        super();
        this.identifier = 'logs';
        this.path = `api/leerlingen/$USERID/logboeken/count`;
    }
    outputFormat = (res) => Array(res?.count || 0);
    sample = [null];
}

class MagisterApiRequestAbsencesForYear extends MagisterApiRequest {
    constructor(year) {
        super();
        this.identifier = `absencesYear${year?.id}`;
        this.path = `api/personen/$USERID/absenties?van=${year.begin}&tot=${year.einde}`;
    }
    outputFormat = (res) => res.Items;
}

class MagisterApiRequestStudyguides extends MagisterApiRequest {
    constructor() {
        super();
        this.identifier = 'studyguides';
        this.path = `api/leerlingen/$USERID/studiewijzers?peildatum=${new Date().toISOString().substring(0, 10)}`;
    }
    outputFormat = (res) => res.Items;
}

class MagisterApiRequestStudyguide extends MagisterApiRequest {
    constructor(studyguideId) {
        super();
        this.identifier = `studyguide${studyguideId}`;
        this.path = `api/leerlingen/$USERID/studiewijzers/${studyguideId}`;
    }
}

class MagisterApiRequestStudyguideSection extends MagisterApiRequest {
    constructor(studyguideId, itemId) {
        super();
        this.identifier = `studyguide${studyguideId}item${itemId}`;
        this.path = `api/leerlingen/$USERID/studiewijzers/${studyguideId}/onderdelen/${itemId}?gebruikMappenStructuur=true`;
    }
}

class MagisterApiRequestStudyguideAttachment extends MagisterApiRequest {
    constructor(studyguideId, sectionId, attachmentId, inline = true) {
        super();
        this.identifier = `studyguide${studyguideId}item${sectionId}attachment${attachmentId}`;
        this.path = `api/leerlingen/$USERID/studiewijzers/${studyguideId}/onderdelen/${sectionId}/bijlagen/${attachmentId}?redirect_type=body${inline ? '&display=inline' : ''}`;
    }
}

const magisterApi = new MagisterApi();
chrome.runtime.sendMessage({ action: 'popstateDetected' }) // Revive the service worker

let syncedStorage,
    // @ts-ignore
    localStorage,
    locale = 'nl-NL',
    i18nData = {},
    i18nDataNl = {},
    apiUserId,
    apiUserToken,
    apiCache = {};

let eggs = [],
    announcements = [],
    snackbarQueue = [];

const dates = {
    get now() { return new Date() },
    get today() { return midnight() },
    get tomorrow() { return midnight(null, 1) },
    get gatherStart() { return midnight(null, -7) },
    get gatherEarlyStart() { return midnight(null, -42) },
    get gatherEnd() { return midnight(null, 42) },
    get lastMonday() {
        let lastMonday = new Date(midnight(this.tomorrow));
        while (lastMonday.getDay() !== 1)
            lastMonday.setDate(lastMonday.getDate() - 1);
        return lastMonday
    },
};

async function initialiseStorage() {
    return new Promise(async (resolve, reject) => {
        if (chrome?.storage) {
            const syncedStorageData = await getFromStorageMultiple(null, 'sync', true);
            const localStorageData = await getFromStorageMultiple(null, 'local', true);

            syncedStorage = new Proxy(syncedStorageData, {
                set(target, property, value) {
                    target[property] = value;
                    saveToStorage(property, value, 'sync');
                    return true;
                }
            });

            localStorage = new Proxy(localStorageData, {
                set(target, property, value) {
                    target[property] = value;
                    saveToStorage(property, value, 'local');
                    return true;
                }
            });

            if (chrome?.runtime) {
                locale = syncedStorage['language'];
                if (!['nl-NL', 'en-GB', 'fr-FR', 'de-DE', 'sv-SE', 'la-LA'].includes(locale)) locale = 'nl-NL';
                i18nData = studytoolsShim.strings[locale.split('-')[0]];
                i18nDataNl = studytoolsShim.strings.nl;
            }

            resolve();
        } else reject();
    });
}
const studytoolsReady = initialiseStorage();

// A failing part is reported by name and never stops the others. See shim/modules.js for the switches.
function runModule(name, start) {
    if (syncedStorage[`module-${name}`] === false) return;
    const report = error => console.error(`[StudyTools] ${name} failed`, error);
    try {
        start()?.catch(report);
    } catch (error) {
        report(error);
    }
}

/**
 * 
 * @param {Function} func 
 * @param {number} [interval]
 */
function setIntervalImmediately(func, interval) {
    func()
    // Short intervals are all cleared after a few seconds and must also finish in a background tab.
    return setInterval(() => { if (interval < 1000 || !document.hidden) func() }, interval)
}

/**
 * @typedef {Object} CreateElementAttributes
 * @property {string} [id] - The element's ID.
 * @property {string} [innerText] - The element's inner text.
 * @property {Object|string} [style] - The element's style.
 */

/**
 * Creates an element if it doesn't exist already and applies the specified properties to it.
 *
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tagName - The element's tag name.
 * @param {HTMLElement} [parent] - The element's parent.
 * @param {CreateElementAttributes & Record<string, any>} [attributes] - The attributes to assign to the element.
 * @returns {HTMLElementTagNameMap[K]} The created or updated element.
 */
function createElement(tagName, parent, attributes = {}) {
    /** @type {HTMLElementTagNameMap[K] | null} */
    let element = attributes.id ? /** @type {any} */ (document.getElementById(attributes.id)) : null;

    if (!element) {
        element = document.createElement(tagName);
    }

    element.setAttributes(attributes);
    if (parent) parent.append(element);
    return element;
}
function element(tagName, id, parent, attributes) {
    return createElement(tagName, parent, { id, ...attributes })
}

HTMLElement.prototype.createChildElement = function (tagName, attributes) {
    return createElement(tagName, this, attributes)
}

HTMLElement.prototype.createSiblingElement = function (tagName, attributes) {
    return createElement(tagName, this.parentElement, attributes)
}

HTMLElement.prototype.setAttributes = function (attributes) {
    for (const [key, value] of Object.entries(attributes)) {
        if (value == null) continue;
        if (['innerText', 'textContent', 'innerHTML', 'outerHTML'].includes(key)) this[key] = value;
        else if (key === 'viewBox') this.setAttributeNS(null, 'viewBox', value);
        else if (key === 'style' && typeof value === 'object')
            Object.entries(value).forEach(([k, v]) =>
                /^[a-z]+([A-Z][a-z]*)*$/.test(k) ? this.style[k] = v : this.style.setProperty(k, v));
        else if (key === 'dataset' && typeof value === 'object')
            Object.assign(this.dataset, value);
        else if (key === 'classList')
            Array.isArray(value) ? this.classList.add(...value) : this.classList.add(...value.split(' '));
        else this.setAttribute(key, value);
    }
}

const parseBoolean = (value) =>
    value === 'true' || value === true ? true
        : value === 'false' || value === false ? false
            : null

/**
 * Wait for an element to be available in the DOM.
 * @param {string} querySelector 
 * @param {boolean} [all=false] 
 * @param {number} [duration=10000] 
 * @returns 
 */
function awaitElement(querySelector, all = false, duration = 10000, quiet = false) {
    return new Promise((resolve, reject) => {
        let interval = setInterval(() => {
            if (document.querySelector(querySelector)) {
                clearInterval(interval)
                clearTimeout(timeout)
                return resolve(all ? document.querySelectorAll(querySelector) : document.querySelector(querySelector))
            }
        }, 50)

        let timeout = setTimeout(() => {
            clearInterval(interval)
            if (!quiet) console.warn("Could not find element: ", querySelector, all, duration)
            return resolve(undefined)
        }, duration)
    })
}

/**
 * 
 * @param {string} key 
 * @param {'sync'|'local'|'session'} [location='sync'] 
 * @returns {*} Value
 */
function getFromStorage(key, location = 'sync') {
    return new Promise((resolve, reject) => {
        if (location === 'session' && !chrome.storage.session) location = 'local'
        chrome.storage[location].get([key], (result) => {
            let value = Object.values(result || {})[0]
            value ? resolve(value) : resolve('')
        })
    })
}

/**
 * 
 * @param {string[]} [array] 
 * @param {'sync'|'local'|'session'} [location='sync'] 
 * @param {boolean} [all=false] 
 * @returns {object} Key-value pairs
 */
function getFromStorageMultiple(array, location = 'sync', all = false) {
    return new Promise((resolve, reject) => {
        if (location === 'session' && !chrome.storage.session) location = 'local'
        chrome.storage[location].get(all ? null : array.map(e => [e]), (result) => {
            result ? resolve(result) : reject(Error('None found'))
        })
    })
}

function saveToStorage(key, value, location) {
    return new Promise((resolve, reject) => {
        if (location === 'session' && !chrome.storage.session) location = 'local'
        chrome.storage[location ? location : 'sync'].set({ [key]: value }, resolve())
    })
}

function formatTimestamp(start, end, now, includeTime) {
    now ??= new Date()
    start ??= end ?? now
    end ??= start ?? now
    let timestamp = start.toLocaleDateString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'long' })
    if (start <= now && end >= now) {
        // Start date is in the past and End date is in the future
        i18n('dates.now')
    } else if (start >= now) {
        // Start date is in the future
        if (start - now < minToMs(15)) timestamp =
            i18n('dates.soon')
        else if (start.isToday()) timestamp =
            i18n(includeTime ? 'dates.todayAtTime' : 'dates.today', { time: start.getFormattedTime() })
        else if (start.isTomorrow()) timestamp =
            i18n(includeTime ? 'dates.tomorrowAtTime' : 'dates.tomorrow', { time: start.getFormattedTime() })
        else if (start - now < daysToMs(5)) timestamp =
            i18n(includeTime ? 'dates.weekdayAtTime' : 'dates.nextWeekday', { weekday: start.getFormattedDay(), time: start.getFormattedTime() })
        else if (start - now < daysToMs(90)) timestamp =
            i18n('dates.weekdayInWeek', { weekday: start.getFormattedDay(), week: start.getWeek() })
        else timestamp =
            start.toLocaleDateString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
    } else if (end <= now) {
        // End date is in the past
        if (now - end < minToMs(5)) timestamp =
            i18n('dates.justNow')
        else if (now - end < minToMs(15)) timestamp =
            i18n('dates.fewMinsAgo')
        else if (end.isToday()) timestamp =
            i18n(includeTime ? 'dates.todayAtTime' : 'dates.today', { time: end.getFormattedTime() })
        else if (end.isYesterday()) timestamp =
            i18n(includeTime ? 'dates.yesterdayAtTime' : 'dates.yesterday', { time: end.getFormattedTime() })
        else if (now - end < daysToMs(5)) timestamp =
            i18n('dates.lastWeekday', { weekday: end.getFormattedDay() })
        else if (now.getFullYear() !== end.getFullYear()) timestamp =
            end.toLocaleDateString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
    }

    return timestamp
}

let minToMs = (minutes = 1) => minutes * 60000
let daysToMs = (days = 1) => days * 8.64e7

function midnight(targetDate, offset = 0) {
    let date;
    if (targetDate instanceof Date) {
        date = new Date(targetDate);
        date.setDate(targetDate.getDate() + offset);
    } else {
        date = new Date();
        date.setDate(date.getDate() + offset);
    }
    date.setHours(0, 0, 0, 0);
    return date;
}

Date.prototype.getWeek = function () {
    let d = this
    d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7))
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)),
        weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7)
    return weekNo
}

Date.prototype.getHoursWithDecimals = function () { return this.getHours() + (this.getMinutes() / 60) }

Date.prototype.getFormattedDay = function () {
    let d = this
    const weekDays = i18nArray('dates.weekdays')
    return weekDays[d.getDay()]
}

Date.prototype.getFormattedTime = function () { return this.toLocaleTimeString(locale, { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit' }) }

Date.prototype.addDays = function (days) {
    let date = new Date(this)
    date.setDate(date.getDate() + days)
    return date
}

Date.prototype.previousMonday = function () {
    let date = new Date(this)
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
    return date
}

Date.prototype.isToday = function (offset = 0) { return this >= midnight(null, offset) && this < midnight(null, 1 + offset) }
Date.prototype.isTomorrow = function () { return this.isToday(1) }
Date.prototype.isYesterday = function () { return this.isToday(-1) }

Array.prototype.random = function (seed) {
    let randomValue = Math.random()
    if (seed) {
        let rand = sfc32(seed[0], seed[1], seed[2], seed[3])
        randomValue = rand()
    }
    const arr = this
    const random = arr[Math.floor(randomValue * arr.length)]
    return random
}

Array.prototype.mode = function () {
    const arr = this
    if (arr.length < 1) return undefined
    else return [...arr].sort((a, b) =>
        arr.filter(v => v === a).length
        - arr.filter(v => v === b).length
    ).at(-1)
}

class Dropdown {
    element;

    constructor(element = document.createElement('button'), options = {}, selectedOption = '', onChange, onClick) {
        this.element = element;
        this.element.classList.add('st-dropdown');
        this.options = options;
        this.selectedOption = selectedOption;
        this.onChange = onChange;
        this.onClick = onClick;

        this.dropdownPopover = document.body.createChildElement('div', { id: this.element.id ? `${this.element.id}-popover` : null, class: 'st-dropdown-popover' });
        this.dropdownPopover.innerText = '';

        this.render();

        this.element.addEventListener('click', (event) => {
            if (!this.dropdownPopover.classList.contains('st-visible')) event.stopPropagation();
            const rect = this.element.getBoundingClientRect();
            this.dropdownPopover.setAttribute('style', `top: ${rect.top + rect.height + 8}px; right: ${window.innerWidth - rect.right}px;`);
            this.dropdownPopover.classList.remove('st-hidden');
            this.dropdownPopover.classList.add('st-visible');
            this.element.classList.add('active');

            this.dropdownPopover.style.bottom = (window.innerHeight - this.dropdownPopover.getBoundingClientRect().bottom) < 100 ? '15px' : 'auto';

            window.addEventListener('click', () => {
                setTimeout(() => {
                    this.dropdownPopover.classList.remove('st-visible');
                    this.dropdownPopover.classList.add('st-hidden');
                    this.element.classList.remove('active');
                }, 5);
            }, { once: true });
        });
    }

    render() {
        this.element.innerText = '';
        this.element.dataset.clickFunction = this.onClick ? 'true' : 'false';

        this.selectedOptionElement = this.element.createChildElement(this.onClick ? 'button' : 'div', {
            class: 'st-dropdown-current',
            innerText: this.options[this.selectedOption]?.replace(i18n('sw.hideStudyguide'), i18n('sw.hidden'))
        });

        if (this.onClick) {
            this.selectedOptionElement.addEventListener('click', event => {
                if (!this.dropdownPopover.classList.contains('st-visible')) event.stopPropagation();
                this.changeValue(this.onClick(this.selectedOption));
            });
        }

        this.dropdownPopover.innerText = '';
        for (const key in this.options) {
            if (key === 'divider') {
                this.dropdownPopover.createChildElement('div', {
                    class: 'st-line horizontal'
                });
            } else if (Object.hasOwnProperty.call(this.options, key)) {
                const title = this.options[key];
                const optionElement = this.dropdownPopover.createChildElement('button', {
                    class: 'st-button segment st-dropdown-segment',
                    innerText: title,
                    'data-key': key
                });

                if (this.selectedOption === key) optionElement.classList.add('active');
                else optionElement.classList.remove('active');

                optionElement.addEventListener('click', event => {
                    this.changeValue(key);
                });
            }
        }

        if (this.dropdownPopover.firstElementChild) {
            (this.dropdownPopover.firstElementChild instanceof HTMLElement) && this.dropdownPopover.firstElementChild.focus();
        }
    }

    changeValue(newValue) {
        this.onChange?.(newValue);
        this.selectedOption = newValue;
        this.selectedOptionElement.innerText = this.options[this.selectedOption].replace(i18n('sw.hideStudyguide'), i18n('sw.hidden'));
        this.dropdownPopover.querySelectorAll('.st-dropdown-segment').forEach(e => {
            const el = /** @type {HTMLElement} */ (e);
            if (this.selectedOption === el.dataset.key) el.classList.add('active');
            else el.classList.remove('active');
        });
    }
}

function createLinearLineChart(chartArea, slope = 1, intercept = 0, minX = 0, maxX = 100, minY = 0, maxY = 100, xGridCount = 10, yGridCount = 10, label = (x, y) => `(${x.toFixed(2)}: ${y.toFixed(2)})`, xStep = 0.1) {
    if (!chartArea.classList.contains('st-linear-line-chart')) chartArea.innerText = ''
    chartArea.classList.add('st-linear-line-chart', 'st-chart')
    chartArea.style.position = 'relative'
    chartArea.style.overflow = 'hidden'

    const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
    const normX = (x) => ((x - minX) / (maxX - minX)) * 100;
    const normY = (y) => 100 - ((y - minY) / (maxY - minY)) * 100;
    const invNormX = (px) => minX + (px / 100) * (maxX - minX);
    const invNormY = (py) => minY + ((100 - py) / 100) * (maxY - minY);

    // Compute line endpoints
    const y1 = clamp(slope * minX + intercept, minY, maxY);
    const y2 = clamp(slope * maxX + intercept, minY, maxY);
    const x1p = normX(minX);
    const y1p = normY(y1);
    const x2p = normX(maxX);
    const y2p = normY(y2);

    // Generate gridlines
    let xGridLines = '';
    for (let i = 1; i < xGridCount; i++) {
        const x = (i / xGridCount) * 100;
        xGridLines += `<line x1="${x}" y1="0" x2="${x}" y2="100" stroke="var(--st-border-color)" stroke-width="0.125"/>`;
    }
    let yGridLines = '';
    for (let i = 1; i < yGridCount; i++) {
        const y = (i / yGridCount) * 100;
        yGridLines += `<line x1="0" y1="${y}" x2="100" y2="${y}" stroke="var(--st-border-color)" stroke-width="0.25"/>`;
    }

    // Full SVG
    const cMin = syncedStorage['c-minimum'] ?? 1;
    const cMax = syncedStorage['c-maximum'] ?? 10;
    const sufThreshold = syncedStorage['suf-threshold'] ?? 5.5;

    // Calculate horizontal position (0-100%) based on where threshold falls between min and max
    const thresholdX = ((sufThreshold - cMin) / (cMax - cMin)) * 100;

    // Calculate vertical position (0-100%) based on where threshold falls in the Y range
    const thresholdY = 100 - ((sufThreshold - minY) / (maxY - minY)) * 100;

    const svgHTML = `
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"
         style="position:absolute;top:0;left:0;width:100%;height:100%;">
      ${xGridLines}
      ${yGridLines}
      <rect x="0" y="0" width="${thresholdX}" height="100" fill="var(--st-accent-warn)" fill-opacity="0.05"/>
      <rect x="0" y="${thresholdY}" width="100" height="${100 - thresholdY}" fill="var(--st-accent-warn)" fill-opacity="0.05"/>
      <line x1="${x1p}" y1="${y1p}" x2="${x2p}" y2="${y2p}" stroke="var(--st-foreground-accent)"
            stroke-width="1.5" vector-effect="non-scaling-stroke"/>
    </svg>
  `;
    chartArea.innerHTML = svgHTML;

    // Create dot element
    const dot = chartArea.createChildElement('div', {
        style: {
            position: 'absolute',
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: 'var(--st-foreground-accent)',
            pointerEvents: 'none',
            transform: 'translate(-50%, -50%)',
            display: 'none',
            zIndex: 10,
        },
    });

    // Create tooltip
    const tooltip = chartArea.createChildElement('div', {
        style: {
            position: 'absolute',
            background: 'var(--st-background-tertiary)',
            color: 'var(--st-foreground-primary)',
            padding: '2px 6px',
            borderRadius: 'calc(var(--st-border-radius) * 0.5)',
            font: '12px var(--st-font-family-secondary)',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            display: 'none',
            zIndex: 20,
            transform: 'translate(-50%, -120%)',
        },
    });

    // Mouse move handler
    chartArea.addEventListener('mousemove', (e) => {
        const rect = chartArea.getBoundingClientRect();
        let px = ((e.clientX - rect.left) / rect.width) * 100;
        if (px < 0 || px > 100) {
            dot.style.display = 'none';
            tooltip.style.display = 'none';
            return;
        }

        let xValue = invNormX(px);

        // Snap to step if xStep > 0
        if (xStep > 0) {
            xValue = Math.round(xValue / xStep) * xStep;
            xValue = clamp(xValue, minX, maxX);
            px = normX(xValue);
        }

        let yValue = clamp(slope * xValue + intercept, minY, maxY);
        const py = normY(yValue);

        // Dot position
        dot.style.left = `${px}%`;
        dot.style.top = `${py}%`;
        dot.style.display = 'block';

        // Tooltip content
        tooltip.innerText = label(xValue, yValue);
        tooltip.style.display = 'block';
        tooltip.style.color = yValue >= sufThreshold ? 'var(--st-accent-ok)' : 'var(--st-accent-warn)';

        // Tooltip horizontal constraint
        const tooltipRect = tooltip.getBoundingClientRect();
        const halfTooltipPercent = (tooltipRect.width / 2 / rect.width) * 100;
        let tooltipLeft = px;
        if (px - halfTooltipPercent < 0) tooltipLeft = halfTooltipPercent;
        if (px + halfTooltipPercent > 100) tooltipLeft = 100 - halfTooltipPercent;
        tooltip.style.left = `${tooltipLeft}%`;

        // Tooltip vertical flip
        const tooltipHeightPx = tooltipRect.height;
        const pyPx = (py / 100) * rect.height;
        tooltip.style.transform = pyPx - tooltipHeightPx - 8 < 0
            ? 'translate(-50%, 20%)'
            : 'translate(-50%, -120%)';

        tooltip.style.top = `${py}%`;
    });

    chartArea.addEventListener('mouseleave', () => {
        dot.style.display = 'none';
        tooltip.style.display = 'none';
    });
}

/**
 * Creates an indexed line chart (non-linear function: values provided explicitly).
 * @param {HTMLElement} chartArea Container element.
 * @param {number[]} values Array of y-values (x implicit: index).
 * @param {(i:number)=>void} [onClick] Callback invoked when a point is clicked (index passed).
 * @param {object} [options]
 * @param {number} [options.minY] Explicit min Y (defaults to min(values)).
 * @param {number} [options.maxY] Explicit max Y (defaults to max(values)).
 * @param {number} [options.yGridCount=10] Number of horizontal grid lines.
 * @param {boolean} [options.showMovingAverage] Whether to draw moving average line.
 * @param {(i:number,value:number,maValue:number|undefined)=>string} [options.label] Tooltip label generator.
 */
function createIndexedLineChart(chartArea, values, onClick, options = {}) {
    if (!Array.isArray(values) || values.length === 0) {
        chartArea.innerHTML = '<div style="padding:8px;font:12px var(--st-font-family-secondary);">No data</div>';
        return;
    }

    const {
        minY = Math.min(...values),
        maxY = Math.max(...values),
        yGridCount = 10,
        showMovingAverage = false,
        label = (i, v, mv) => mv != null ? `#${i}: ${v.toFixed(2)} (MA ${mv.toFixed(2)})` : `#${i}: ${v.toFixed(2)}`
    } = options;

    chartArea.classList.add('st-indexed-line-chart', 'st-chart');
    chartArea.style.position = 'relative';
    chartArea.style.overflow = 'hidden';

    const count = values.length;
    const xPad = Math.max(0, Math.min(20, 2));
    const xSpan = 100 - 2 * xPad;
    const ySpan = 100;
    const denom = (maxY - minY);
    const normX = (i) => count === 1 ? 50 : (xPad + (i / (count - 1)) * xSpan);
    const normY = (v) => {
        if (denom === 0) return 50;
        return (1 - ((v - minY) / denom)) * ySpan;
    };

    // Build path for values
    let pathD = '';
    for (let i = 0; i < count; i++) {
        const x = normX(i);
        const y = normY(values[i]);
        pathD += i === 0 ? `M${x},${y}` : ` L${x},${y}`;
    }

    // Moving average
    let maValues;
    let maPathD = '';
    if (showMovingAverage) {
        let runningSum = 0;
        maValues = values.map((v, i) => {
            runningSum += v;
            return runningSum / (i + 1);
        });
        for (let i = 0; i < count; i++) {
            const x = normX(i);
            const y = normY(maValues[i]);
            maPathD += i === 0 ? `M${x},${y}` : ` L${x},${y}`;
        }
    }

    // Generate gridlines
    let yGridLines = '';
    for (let i = 1; i < yGridCount; i++) {
        const y = (i / yGridCount) * 100;
        yGridLines += `<line x1="0" y1="${y}" x2="100" y2="${y}" stroke="var(--st-border-color)" stroke-width="0.25"/>`;
    }

    const sufThreshold = syncedStorage['suf-threshold'] ?? 5.5;

    // Calculate vertical position (0-100%) based on where threshold falls in the Y range
    const thresholdY = denom === 0 ? 50 : ((1 - ((sufThreshold - minY) / denom)) * ySpan);

    const svgHTML = `
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;top:0;left:0;width:100%;height:100%;">
      ${yGridLines}
      <rect x="0" y="${thresholdY}" width="100" height="${100 - thresholdY}" fill="var(--st-accent-warn)" fill-opacity="0.05"/>
      <path d="${pathD}" fill="none" stroke="var(--st-foreground-secondary)" stroke-width="1.5" vector-effect="non-scaling-stroke" />
      ${showMovingAverage ? `<path d="${maPathD}" fill="none" stroke="var(--st-foreground-insignificant)" stroke-width="1" stroke-dasharray="3 2" vector-effect="non-scaling-stroke" />` : ''}
    </svg>`;
    chartArea.innerHTML = svgHTML;

    // Points (for click targets)
    const pointsWrapper = chartArea.createChildElement('div', { style: { position: 'absolute', top: '0', left: '0', width: '100%', height: '100%', pointerEvents: 'none' } });
    const pointElements = [];
    for (let i = 0; i < count; i++) {
        const x = normX(i);
        const y = normY(values[i]);
        const point = pointsWrapper.createChildElement('button', {
            class: 'st-chart-point',
            style: {
                position: 'absolute',
                left: x + '%',
                top: y + '%',
                width: values.length > 30 ? '5px' : '7px',
                height: values.length > 30 ? '5px' : '7px',
                transform: 'translate(-50%, -50%)',
                background: values[i] >= (syncedStorage['suf-threshold'] ?? 5.5) ? 'var(--st-accent-ok)' : 'var(--st-accent-warn)',
                border: 'none',
                borderRadius: '50%',
                padding: '0',
                cursor: onClick ? 'pointer' : 'default',
                pointerEvents: 'auto'
            },
            title: label(i, values[i], showMovingAverage ? maValues[i] : undefined)
        });
        if (onClick) {
            point.addEventListener('click', (ev) => {
                ev.stopPropagation();
                onClick(i);
            });
        }
        pointElements.push(point);
    }

    // Hover dot & tooltip (single moving marker like linear chart)
    const hoverDot = chartArea.createChildElement('div', {
        style: {
            position: 'absolute', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--st-foreground-accent)', pointerEvents: 'none', transform: 'translate(-50%, -50%)', display: 'none', zIndex: 10
        }
    });
    const tooltip = chartArea.createChildElement('div', {
        style: {
            position: 'absolute', background: 'var(--st-background-tertiary)', color: 'var(--st-foreground-primary)', padding: '2px 6px', borderRadius: 'calc(var(--st-border-radius) * 0.5)', font: '12px var(--st-font-family-secondary)', pointerEvents: 'none', whiteSpace: 'nowrap', display: 'none', zIndex: 20, transform: 'translate(-50%, -120%)'
        }
    });

    chartArea.addEventListener('mousemove', (e) => {
        const rect = chartArea.getBoundingClientRect();
        let px = ((e.clientX - rect.left) / rect.width) * 100;
        if (px < xPad || px > 100 - xPad) { hoverDot.style.display = 'none'; tooltip.style.display = 'none'; return; }
        const i = count === 1 ? 0 : Math.round(((px - xPad) / xSpan) * (count - 1));
        const x = normX(i);
        const y = normY(values[i]);
        hoverDot.style.left = x + '%';
        hoverDot.style.top = y + '%';
        hoverDot.style.display = 'block';
        tooltip.innerText = label(i, values[i], showMovingAverage ? maValues[i] : undefined);
        tooltip.style.display = 'block';
        tooltip.style.textAlign = 'center';
        tooltip.style.color = values[i] >= (syncedStorage['suf-threshold'] ?? 5.5) ? 'var(--st-accent-ok)' : 'var(--st-accent-warn)';
        const tooltipRect = tooltip.getBoundingClientRect();
        const halfTooltipPercent = (tooltipRect.width / 2 / rect.width) * 100;
        let tooltipLeft = x;
        if (x - halfTooltipPercent < 0) tooltipLeft = halfTooltipPercent;
        if (x + halfTooltipPercent > 100) tooltipLeft = 100 - halfTooltipPercent;
        tooltip.style.left = tooltipLeft + '%';
        const yPx = (y / 100) * rect.height;
        tooltip.style.transform = yPx - tooltipRect.height - 8 < 0 ? 'translate(-50%, 20%)' : 'translate(-50%, -120%)';
        tooltip.style.top = y + '%';
    });
    chartArea.addEventListener('mouseleave', () => { hoverDot.style.display = 'none'; tooltip.style.display = 'none'; });
    if (onClick) {
        chartArea.addEventListener('click', (e) => {
            const rect = chartArea.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * 100;
            if (px < xPad || px > 100 - xPad) return;
            const i = count === 1 ? 0 : Math.round(((px - xPad) / xSpan) * (count - 1));
            onClick(i);
        });
    }
}

function createBarChart(chartArea, entries, onClick, options = {}) {
    if (!Array.isArray(entries) || entries.length === 0) {
        chartArea.innerHTML =
            '<div style="padding:8px;font:12px var(--st-font-family-secondary);">No data</div>';
        return;
    }

    const {
        minY = 0,
        maxY = Math.max(...entries.map(([, value]) => value)),
        yGridCount = 10,
        labelRotation = -45,
        labelHeight = 30,
        label = (key, value) => `${key}: ${value.toFixed(2)}`,
        threshold = syncedStorage['suf-threshold'] ?? 5.5
    } = options;

    chartArea.classList.add('st-bar-chart', 'st-chart');
    // chartArea.style.position = 'relative';
    // chartArea.style.overflow = 'hidden';


    const CHART_HEIGHT = 100 - labelHeight;
    const denom = maxY - minY || 1;

    const normY = (value) =>
        CHART_HEIGHT - ((value - minY) / denom) * CHART_HEIGHT;

    const thresholdY = normY(threshold);

    // Grid lines
    let yGridLines = '';

    for (let i = 1; i < yGridCount; i++) {
        const y = (i / yGridCount) * CHART_HEIGHT;

        yGridLines += `
            <line
                x1="0"
                y1="${y}"
                x2="100"
                y2="${y}"
                stroke="var(--st-border-color)"
                stroke-width="0.25"
            />
        `;
    }

    const count = entries.length;
    const slotWidth = 100 / count;
    const barWidth = slotWidth * 0.8;

    let bars = '';
    let labels = '';

    entries.forEach(([key, value], index) => {
        const x = index * slotWidth + (slotWidth - barWidth) / 2;
        const y = normY(value);

        bars += `
            <rect
                x="${x}"
                y="${y}"
                width="${barWidth}"
                height="${CHART_HEIGHT - y}"
                rx="0.5"
                fill="${value >= threshold
                ? 'var(--st-accent-ok)'
                : 'var(--st-accent-warn)'
            }"
            />
        `;

        const labelX = x + barWidth / 2;
        const labelY = CHART_HEIGHT + 2;

        labels += `
            <text
                x="${labelX}"
                y="${labelY}"
                text-anchor="end"
                font-size="4"
                fill="var(--st-contrast-accent)"
                transform="rotate(${labelRotation}, ${labelX}, ${labelY})"
            >
                ${key}
            </text>
        `;
    });

    chartArea.innerHTML = `
        <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style="position:absolute;inset:0;width:100%;height:100%;"
        >
            ${yGridLines}

            <rect
                x="0"
                y="${thresholdY}"
                width="100"
                height="${CHART_HEIGHT - thresholdY}"
                fill="var(--st-accent-warn)"
                fill-opacity="0.05"
            />

            ${bars}
            ${labels}
        </svg>
    `;

    const tooltip = chartArea.createChildElement('div', {
        style: {
            position: 'absolute',
            background: 'var(--st-background-tertiary)',
            color: 'var(--st-foreground-primary)',
            padding: '2px 6px',
            borderRadius: 'calc(var(--st-border-radius) * 0.5)',
            font: '12px var(--st-font-family-secondary)',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            display: 'none',
            zIndex: 20,
            transform: 'translate(-50%, -120%)',
        }
    });

    chartArea.addEventListener('mousemove', (e) => {
        const rect = chartArea.getBoundingClientRect();

        const px = ((e.clientX - rect.left) / rect.width) * 100;
        const index = Math.floor((px / 100) * count);

        if (index < 0 || index >= count) {
            tooltip.style.display = 'none';
            return;
        }

        const [key, value] = entries[index];

        const x = index * slotWidth + slotWidth / 2;
        const y = normY(value);

        tooltip.innerText = label(key, value);
        tooltip.style.display = 'block';
        tooltip.style.color =
            value >= threshold
                ? 'var(--st-accent-ok)'
                : 'var(--st-accent-warn)';

        // Prevent horizontal overflow
        const tooltipRect = tooltip.getBoundingClientRect();

        const halfTooltipPercent =
            (tooltipRect.width / 2 / rect.width) * 100;

        let tooltipLeft = x;

        if (tooltipLeft - halfTooltipPercent < 0) {
            tooltipLeft = halfTooltipPercent;
        }

        if (tooltipLeft + halfTooltipPercent > 100) {
            tooltipLeft = 100 - halfTooltipPercent;
        }

        tooltip.style.left = `${tooltipLeft}%`;

        // Prevent vertical overflow
        const yPx = (y / 100) * rect.height;

        tooltip.style.transform =
            yPx - tooltipRect.height - 8 < 0
                ? 'translate(-50%, 20%)'
                : 'translate(-50%, -120%)';

        tooltip.style.top = `${y}%`;
    });

    chartArea.addEventListener('mouseleave', () => {
        tooltip.style.display = 'none';
    });

    if (onClick) {
        chartArea.addEventListener('click', (e) => {
            const rect = chartArea.getBoundingClientRect();

            const px = ((e.clientX - rect.left) / rect.width) * 100;
            const index = Math.floor((px / 100) * count);

            if (index >= 0 && index < count) {
                onClick(index, entries[index]);
            }
        });
    }
}

async function notify(type = 'snackbar', body = 'Notificatie', buttons = [], duration = 4000, options = {}) {
    switch (type) {
        case 'snackbar':
            const snackbar = { id: new Date().getTime(), body, buttons, duration: Math.min(Math.max(500, duration), 60000) }
            snackbarQueue.push(snackbar)
            if (!document.querySelector('.st-snackbar')) showSnackbar(snackbar)
            else document.querySelector('.st-snackbar').classList.add('queued')
            break

        case 'dialog':
            return new Promise(resolve => {
                const dialog = element('dialog', null, document.body, { class: 'st-dialog' })
                const dialogBody = element('div', null, dialog, { class: 'st-dialog-body', innerText: body })
                dialog.showModal()

                const buttonsWrapper = element('div', null, dialog, { class: 'st-button-wrapper' })
                if (buttons?.length > 0) {
                    buttons.forEach(item => {
                        const button = element('button', null, buttonsWrapper, { ...item, class: `st-button ${item.primary ? 'primary' : 'tertiary'}` })
                        if (item.innerText) button.innerText = item.innerText
                        if (item.clickSelector) {
                            button.addEventListener('click', event => {
                                document.querySelector(item.clickSelector)?.click()
                                event.stopPropagation()
                            })
                        } else if (item.href) {
                            button.addEventListener('click', event => {
                                window.open(item.href, '_blank').focus()
                                event.stopPropagation()
                            })
                        } else if (item.callback || item.onclick) {
                            button.addEventListener('click', event => {
                                if (item.callback) item.callback(event)
                                if (item.onclick) item.onclick(event)
                                event.stopPropagation()
                            })
                        } else button.addEventListener('click', event => event.stopPropagation())
                    })
                }

                if (typeof options.allowClose === 'boolean' && options.allowClose === false) {
                    dialog.addEventListener('cancel', (event) => {
                        event.preventDefault()
                    })
                    resolve(dialog)
                } else {
                    const dialogDismiss = element('button', null, buttonsWrapper, { class: 'st-button st-dialog-dismiss', 'data-icon': options.closeIcon || '', innerText: options.closeText || i18n('close') })
                    if (options?.index && options?.length) {
                        dialogDismiss.classList.add('st-step')
                        dialogDismiss.innerText = `${options.index} / ${options.length}`
                        if (options.index !== options.length) dialogDismiss.dataset.icon = ''
                    }
                    dialogDismiss.addEventListener('click', () => {
                        dialog.close()
                        dialog.remove()
                    })
                }

                dialog.addEventListener('close', () => {
                    resolve()
                }, { once: true })
            })

        default:
            break
    }
}

class Dialog {
    element;
    body;
    buttonsWrapper;
    closeCallback;

    constructor(options = {}) {
        this.element = createElement('dialog', document.body, { class: 'st-dialog' });
        this.body = createElement('div', this.element, { class: 'st-dialog-body', innerText: options.innerText || '' });

        this.buttonsWrapper = createElement('div', this.element, { class: 'st-button-wrapper' });
        if (options?.buttons?.length > 0) {
            options.buttons.forEach(item => {
                const button = createElement('button', this.buttonsWrapper, { ...item, class: `st-button ${item.primary ? 'primary' : 'tertiary'}` });
                if (item.innerText) button.innerText = item.innerText;
                if (item.clickSelector) {
                    button.addEventListener('click', event => {
                        document.querySelector(item.clickSelector)?.click();
                        event.stopPropagation();
                    });
                } else if (item.href) {
                    button.addEventListener('click', event => {
                        window.open(item.href, '_blank').focus();
                        event.stopPropagation();
                    });
                } else if (item.callback || item.onclick) {
                    button.addEventListener('click', event => {
                        if (item.callback) item.callback(event, () => this.close());
                        if (item.onclick) item.onclick(event, () => this.close());
                        event.stopPropagation();
                    });
                } else button.addEventListener('click', event => event.stopPropagation());
            });
        }

        if (options.allowClose === false) {
            this.element.addEventListener('cancel', (event) => {
                event.preventDefault();
            });
        } else {
            const dialogDismiss = createElement('button', this.buttonsWrapper, { class: 'st-button st-dialog-dismiss', 'data-icon': options.closeIcon || '', innerText: options.closeText || i18n('close') });
            if (options?.index && options?.length) {
                dialogDismiss.classList.add('st-step');
                dialogDismiss.innerText = `${options.index} / ${options.length}`;
                if (options.index !== options.length) dialogDismiss.dataset.icon = '';
            }
            dialogDismiss.addEventListener('click', () => this.close());

            if (options.clickOutsideToClose !== false) {
                this.element.addEventListener('click', (event) => {
                    if (
                        event.target instanceof Element &&
                        !event.target.closest('.st-dialog-body') &&
                        !event.target.closest('.st-button-wrapper')
                    ) {
                        this.close();
                    }

                });
            }
        }
    }

    show(modal = true) {
        if (modal) this.element.showModal();
        else this.element.show();
    }

    close(maintain = false) {
        this.element.close?.();
        this.closeCallback?.();
        if (!maintain) setTimeout(() => this.element.remove(), 200);
    }

    on(event, callback) {
        return new Promise(resolve => {
            this.element.addEventListener(event, (e) => {
                resolve(e);
                callback(e, () => this.close());
            }, { once: !callback });
        });
    }
}

function showSnackbar(object) {
    const { id, body, buttons, duration } = object
    snackbarQueue.splice(snackbarQueue.findIndex(item => item.id === id), 1)

    const snackbar = element('div', `st-snackbar-${id}`, document.body, { class: 'st-snackbar', innerText: body })

    if (buttons?.[0] && buttons?.forEach) {
        const buttonsWrapper = element('div', null, snackbar, { class: 'st-button-wrapper' })
        buttons.forEach(item => {
            const button = element('button', null, buttonsWrapper, { ...item, class: 'st-button tertiary' })
            if (item.innerText) button.innerText = item.innerText
            if (item.clickSelector) {
                button.addEventListener('click', event => {
                    document.querySelector(item.clickSelector)?.click()
                    event.stopPropagation()
                })
            } else if (item.expandToDialog) {
                button.addEventListener('click', event => {
                    notify('dialog', item.expandToDialog)
                    event.stopPropagation()
                })
            } else if (item.href) {
                button.addEventListener('click', event => {
                    window.open(item.href, '_blank').focus()
                    event.stopPropagation()
                })
            } else button.addEventListener('click', event => event.stopPropagation())
        })
    }

    const snackbarDismiss = element('button', null, snackbar, { class: 'st-button icon st-snackbar-dismiss', innerText: '', title: "Melding verbergen" })
    snackbarDismiss.addEventListener('click', () => {
        if (!snackbar?.parentElement) return
        snackbar.classList.add('hiding')
        setTimeout(() => {
            if (!snackbar?.parentElement) return
            snackbar.remove()
            if (snackbarQueue[0]) showSnackbar(snackbarQueue[0])
        }, 200)
    })
    setTimeout(() => {
        if (!snackbar?.parentElement) return
        snackbar.classList.add('hiding')
        setTimeout(() => {
            if (!snackbar?.parentElement) return
            snackbar.remove()
            if (snackbarQueue[0]) showSnackbar(snackbarQueue[0])
        }, 200)
    }, duration)
}

function createStyle(content, id) {
    let styleElem
    if (!id) {
        styleElem = document.createElement('style')
    } else {
        styleElem = document.querySelector(`style#${id}`) || document.createElement('style')
        styleElem.id = id
    }
    styleElem.textContent = content
    document.head.append(styleElem)
    return styleElem
}

/**
 * Internationalization function to retrieve localized strings.
 * @param {string} key - The key for the translation string, using dot notation for nested keys.
 * @param {Object} [variables={}] - Variables to replace in the translation string.
 * @param {boolean} [useDefaultLanguage=false] - Whether to use the default language data.
 * @param {boolean} [fallBackToNull=false] - Whether to fall back to null if not found.
 * @returns {string}
 */
function i18n(key, variables = {}, useDefaultLanguage = false, fallBackToNull = false) {
    if (!(key.length > 0)) return ''

    const keys = key.split('.')
    let value = useDefaultLanguage ? i18nDataNl : i18nData

    for (const k of keys) {
        value = value[k]
        if (!value) value = fallBackToNull ? null : useDefaultLanguage ? key : i18n(key, variables, true)
    }

    if (value) {
        for (const variableName in variables) {
            if (Object.hasOwnProperty.call(variables, variableName)) {
                const variableContent = variables[variableName]
                value = value.replace(new RegExp(`{${variableName}}`, 'g'), variableContent)
            }
        }
    }

    return typeof value === 'string' ? value : ''
}

/**
 * Internationalization function to retrieve localized strings.
 * @param {string} key - The key for the translation string, using dot notation for nested keys.
 * @param {Object} [variables={}] - Variables to replace in the translation string.
 * @param {boolean} [useDefaultLanguage=false] - Whether to use the default language data.
 * @param {boolean} [fallBackToNull=false] - Whether to fall back to null if not found.
 * @returns {string[]}
 */
function i18nArray(key, variables = {}, useDefaultLanguage = false, fallBackToNull = false) {
    if (!(key.length > 0)) return []

    const keys = key.split('.')
    let value = useDefaultLanguage ? i18nDataNl : i18nData

    for (const k of keys) {
        value = value[k]
        if (!value) value = fallBackToNull ? null : useDefaultLanguage ? key : i18n(key, variables, true)
    }

    if (value) {
        for (const variableName in variables) {
            if (Object.hasOwnProperty.call(variables, variableName)) {
                const variableContent = variables[variableName]
                value = value.replace(new RegExp(`{${variableName}}`, 'g'), variableContent)
            }
        }
    }

    return Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
}

function formatOrdinals(number, feminine) {
    if (locale.startsWith('la')) {
        return romanize(number)
    }

    const pr = new Intl.PluralRules(locale, { type: 'ordinal' })

    const suffixes = {
        'nl-NL': new Map([
            ['other', 'e']
        ]),
        'en-GB': new Map([
            ['one', 'st'],
            ['two', 'nd'],
            ['few', 'rd'],
            ['other', 'th'],
        ]),
        'fr-FR': new Map([
            ['zero', 'e'],
            ['one', feminine ? 're' : 'er'],
            ['other', 'e'],
        ]),
        'de-DE': new Map([
            ['other', '.']
        ]),
        'sv-SE': new Map([
            ['one', ':a'],
            ['other', ':e']
        ])
    }

    const rule = pr.select(number)
    const suffix = suffixes[locale]?.get(rule) || suffixes[locale]?.get('other') || '.'
    return `${number}${suffix}`
}

function romanize(num) {
    if (isNaN(num))
        return NaN;
    var digits = String(+num).split(""),
        key = ["", "C", "CC", "CCC", "CD", "D", "DC", "DCC", "DCCC", "CM",
            "", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC",
            "", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"],
        roman = "",
        i = 3;
    while (i--)
        roman = (key[+digits.pop() + (i * 10)] || "") + roman;
    return Array(+digits.join("") + 1).join("M") + roman;
}

// Seeded random numbers.
function cyrb128(str) {
    let h1 = 1779033703, h2 = 3144134277,
        h3 = 1013904242, h4 = 2773480762;
    for (let i = 0, k; i < str.length; i++) {
        k = str.charCodeAt(i);
        h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
        h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
        h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
        h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= (h2 ^ h3 ^ h4), h2 ^= h1, h3 ^= h1, h4 ^= h1;
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}
function sfc32(a, b, c, d) {
    return function () {
        a |= 0; b |= 0; c |= 0; d |= 0;
        var t = (a + b | 0) + d | 0;
        d = d + 1 | 0;
        a = b ^ b >>> 9;
        b = c + (c << 3) | 0;
        c = (c << 21 | c >>> 11);
        c = c + t | 0;
        return (t >>> 0) / 4294967296;
    }
}
if (!onMagister) {
await Promise.all([studytoolsReady, studytoolsShim.domReady()]);
init()

async function magisterLogin() {
    const forceLogoutTimestamp = await getFromStorage('force-logout', 'local')

    if (!syncedStorage['magisterLogin-enabled'] || !syncedStorage['magisterLogin-email'] || (forceLogoutTimestamp && Math.abs(new Date().getTime() - forceLogoutTimestamp) <= 30000)) return

    let signInButton = await awaitElement(`div.table[data-test-id="${syncedStorage['magisterLogin-email']}"]`)
    if (signInButton) signInButton.click()
}

// Run when the extension and page are loaded
async function init() {
    popstate()

    window.addEventListener('popstate', popstate)
    window.addEventListener('hashchange', popstate)
    window.addEventListener('locationchange', popstate)
}

// Run when the URL changes
async function popstate() {
    const href = document.location.href.split('?')[0]

    if (document.location.href.includes('accounts.magister.net')) magisterLogin()
}
return;
}
let currentTheme,
    updateSteps = []

// Apply the styles instantly,
// and whenever the settings change
// and whenever the system theme changes
const restyle = () => studytoolsReady.then(() => runModule('theme', () => applyStyles()))
studytoolsShim.domReady().then(restyle)
chrome.storage.sync.onChanged.addListener(restyle)
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', restyle)

// TODO: Use color-mix() for these things: color-mix(in hsl, hsl(<color here>), hsl(${h} ${correctionSL[scheme]['accent-secondary']}))
// const correctionSL = {
//     light: {
//         'accent-primary': '95 55',
//         'accent-secondary': '95 47',
//         'foreground-accent': '78 43'
//     },
//     dark: {
//         'accent-primary': '73 30',
//         'accent-secondary': '73 22',
//         'foreground-accent': '53 55'
//     }
// }
function shiftedHslColor(hueOriginal = 207, saturationOriginal = 95, luminanceOriginal = 55, hueWish = 0, saturationWish = 0, luminanceWish = 0, hueForce, saturationForce, luminanceForce) {
    let hue, saturation, luminance

    if (hueForce) hue = hueForce
    else if (hueWish <= 207) hue = (hueOriginal / 207) * hueWish
    else if (hueWish > 207) {
        let a = (((360 - hueOriginal) / (360 - 207))),
            b = hueOriginal - a * 207
        hue = a * hueWish + b
    }

    if (saturationForce) saturation = saturationForce
    else if (saturationWish <= 95) saturation = (saturationOriginal / 95) * saturationWish
    else if (saturationWish > 95) {
        let a = (((100 - saturationOriginal) / (100 - 95))),
            b = saturationOriginal - a * 95
        saturation = a * saturationWish + b
    }

    if (luminanceForce) luminance = luminanceForce
    else if (luminanceWish <= 55) luminance = (luminanceOriginal / 55) * luminanceWish
    else if (luminanceWish > 55) {
        let a = (((100 - luminanceOriginal) / (100 - 55))),
            b = luminanceOriginal - a * 55
        luminance = a * luminanceWish + b
    }

    return `hsl(${hue}, ${saturation}%, ${luminance}%)`
}

function rootVarsForTheme(scheme = 'light', color = { h: 207, s: 95, l: 55 }) {
    switch (scheme) {
        case 'dark': {
            return `
    --st-page-background: ${syncedStorage['pagecolor']?.startsWith('true')
                    ? `hsl(${syncedStorage['pagecolor'].replace('true,', '').replace(/,/gi, ' ')})`
                    : '#111111'};
    --st-page-wallpaper: ${syncedStorage['wallpaper']?.startsWith('custom') ? `var(--st-page-wallpaper-overlay), url(${syncedStorage['wallpaper'].replace('custom,', '')})` : 'none'};
    --st-side-background: ${syncedStorage['sidecolor']?.startsWith('true')
                    ? `hsl(${syncedStorage['sidecolor'].replace('true,', '').replace(/,/gi, ' ')})`
                    : shiftedHslColor(207, 73, 30, color.h, color.s, color.l)};
    --st-appbar-background: ${syncedStorage['appbarcolor']?.startsWith('true')
                    ? `hsl(${syncedStorage['appbarcolor'].replace('true,', '').replace(/,/gi, ' ')})`
                    : shiftedHslColor(207, 73, 22, color.h, color.s, color.l)};
    --st-background-primary: #121212;
    --st-background-secondary: ${syncedStorage['wallpaper']?.startsWith('custom') || syncedStorage['pagecolor']?.startsWith('true') ? '#0c0c0caa' : '#151515'};
    --st-background-tertiary: #0c0c0c;
    --st-background-overlaid: #00000030;
    --st-highlight-primary: ${shiftedHslColor(207, 33, 20, color.h, color.s, color.l, undefined, undefined, 10)};
    --st-highlight-subtle: #181f24;
    --st-highlight-ok: #1a4c38;
    --st-highlight-warn: #511f1f;
    --st-highlight-info: #0f314d;
    --st-foreground-primary: #fff;
    --st-foreground-secondary: #dddddd;
    --st-foreground-insignificant: #888;
    --st-foreground-accent: ${shiftedHslColor(207, 53, 55, color.h, color.s, color.l, undefined, undefined, 55)};
    --st-border-color: #2e2e2eaa;
    --st-accent-primary: ${shiftedHslColor(207, 73, 30, color.h, color.s, color.l)};
    --st-accent-primary-dark: ${shiftedHslColor(207, 73, 22, color.h, color.s, color.l)};
    --st-accent-ok: #339e7c;
    --st-accent-warn: #e94f4f;
    --st-accent-info: #4ea3e9;
    --st-chip-info-border: #0565b4;
    --st-chip-info-background: #022a4b;
    --st-chip-ok-border: #13c4a3;
    --st-chip-ok-background: #15363c;
    --st-chip-warn-border: #953541;
    --st-chip-warn-background: #2f1623;
    --st-contrast-accent: #fff /*color-contrast(var(--st-accent-primary) vs #fff, #333333)*/;
    --st-decoration-fill: #77777711;
    --st-decoration-fill-opaque: #777777;
    --st-decoration-fill-intense: #77777730;
    --st-shadow-value: 0;
    --st-shadow-alpha: .7;
    --st-hover-brightness: 1.3;
    --st-accent-primary-hue: ${currentTheme?.[1]};
    --st-accent-primary-saturation: ${currentTheme?.[2]}%;
    --st-accent-primary-luminance: ${currentTheme?.[3]}%;
    `}

        default: {
            return `
    --st-page-background: ${syncedStorage['pagecolor']?.startsWith('true')
                    ? `hsl(${syncedStorage['pagecolor'].replace('true,', '').replace(/,/gi, ' ')})`
                    : '#ffffff'};
    --st-page-wallpaper: ${syncedStorage['wallpaper']?.startsWith('custom') ? `var(--st-page-wallpaper-overlay), url(${syncedStorage['wallpaper'].replace('custom,', '')})` : 'none'};
    --st-side-background: ${syncedStorage['sidecolor']?.startsWith('true')
                    ? `hsl(${syncedStorage['sidecolor'].replace('true,', '').replace(/,/gi, ' ')})`
                    : shiftedHslColor(207, 95, 55, color.h, color.s, color.l)};
    --st-appbar-background: ${syncedStorage['appbarcolor']?.startsWith('true')
                    ? `hsl(${syncedStorage['appbarcolor'].replace('true,', '').replace(/,/gi, ' ')})`
                    : shiftedHslColor(207, 95, 47, color.h, color.s, color.l)};
    --st-background-primary: #ffffff;
    --st-background-secondary: ${syncedStorage['wallpaper']?.startsWith('custom') || syncedStorage['pagecolor']?.startsWith('true') ? '#ffffffaa' : '#ffffff'};
    --st-background-tertiary: #fafafa;
    --st-background-overlaid: #12121210;
    --st-highlight-primary: ${shiftedHslColor(207, 85, 82, color.h, color.s, color.l, undefined, undefined, 96)};
    --st-highlight-subtle: #f2f9ff;
    --st-highlight-ok: #b6fadf;
    --st-highlight-warn: #ffd4e2;
    --st-highlight-info: #dceefd;
    --st-foreground-primary: #333333;
    --st-foreground-secondary: #555555;
    --st-foreground-insignificant: #888;
    --st-foreground-accent: ${shiftedHslColor(207, 78, 43, color.h, color.s, color.l, undefined, undefined, 43)};
    --st-border-color: #dfdfdfaa;
    --st-accent-primary: ${shiftedHslColor(207, 95, 55, color.h, color.s, color.l)};
    --st-accent-primary-dark: ${shiftedHslColor(207, 95, 47, color.h, color.s, color.l)};
    --st-accent-ok: #339e7c;
    --st-accent-warn: #e94f4f;
    --st-accent-info: #4ea3e9;
    --st-chip-info-border: #066ec2;
    --st-chip-info-background: #ffffff;
    --st-chip-ok-border: #19c5a5;
    --st-chip-ok-background: #d0f3ed;
    --st-chip-warn-border: #a53e52;
    --st-chip-warn-background: #f7d4d2;
    --st-contrast-accent: #fff /*color-contrast(var(--st-accent-primary) vs #fff, #333333)*/;
    --st-decoration-fill: #dddddd11;
    --st-decoration-fill-opaque: #dddddd;
    --st-decoration-fill-intense: #dddddd2a;
    --st-shadow-value: 210;
    --st-shadow-alpha: .5;
    --st-hover-brightness: .9;
    --st-accent-primary-hue: ${currentTheme?.[1]};
    --st-accent-primary-saturation: ${currentTheme?.[2]}%;
    --st-accent-primary-luminance: ${currentTheme?.[3]}%;
    `}
    }
}

async function applyStyles(varsOnly, overrideTheme, overrideColor, dontUpdate) {
    if (!dontUpdate && chrome?.storage) await initialiseStorage();

    const restyleMagister = syncedStorage['module-style'] !== false
    let now = new Date()

    let themeFixed = syncedStorage['ptheme']?.split(',')
    if (overrideTheme) themeFixed[0] = overrideTheme
    let themeAuto = themeFixed[0] === 'auto'
    currentTheme = themeFixed
    if (themeAuto && window.matchMedia?.('(prefers-color-scheme: dark)').matches) { currentTheme[0] = 'dark' }
    else if (themeAuto) currentTheme[0] = 'light'

    console.debug(`STYLE START with theme ${currentTheme.join(', ')}`)

    const rootVarsGeneral = `
    --st-font-family-primary: 'arboria', sans-serif;
    --st-font-primary: 600 16px/44px var(--st-font-family-primary);
    --st-font-hero: 700 28px/2rem var(--st-font-family-primary);
    --st-font-family-secondary: 'open-sans', sans-serif;
    --st-border: 1px solid var(--st-border-color);
    --st-border-radius: ${syncedStorage.shape}px;
    --st-background-overlay: hsl(from var(--st-background-primary) h s l / 0.97);
    --st-background-transparent: hsl(from var(--st-background-primary) h s l / 0.73);
    --st-page-wallpaper-overlay: linear-gradient(color-mix(in srgb, var(--st-page-background), transparent ${Number(syncedStorage['wallpaper-opacity']) * 100}%), color-mix(in srgb, var(--st-page-background), transparent ${Number(syncedStorage['wallpaper-opacity']) * 100}%));
    --mg-logo-expanded: url('assets/images/logo-magister-white.svg');
    --mg-logo-collapsed: url('assets/images/logo-m-white.svg');`

    const rootVarsInvert = `
    .block .content.background-white {
        background-color: var(--st-background-secondary);
    }

    .view>iframe:not(.st-approve), .view>.container>iframe:not(.st-approve) {
        filter: invert(1) hue-rotate(180deg);
    }`

    createStyle(`
    :root { 
        ${rootVarsForTheme(currentTheme?.[0], overrideColor || { h: currentTheme?.[1], s: currentTheme?.[2], l: currentTheme?.[3] })} 
        ${rootVarsGeneral}
        ${(restyleMagister && syncedStorage['darken-content'] && currentTheme?.[0] === 'dark') ? rootVarsInvert : ''}
    }
    
    .st-force-dark {
        ${rootVarsForTheme('dark', overrideColor || { h: currentTheme?.[1], s: currentTheme?.[2], l: currentTheme?.[3] })} 
    }
    
    .st-force-light {
        ${rootVarsForTheme('light', overrideColor || { h: currentTheme?.[1], s: currentTheme?.[2], l: currentTheme?.[3] })} 
    }

    ${restyleMagister ? `:root, html, body, * {
        color-scheme: ${currentTheme?.[0]} !important;
    }` : ''}
    `, 'study-tools-vars')

    if (varsOnly) return

    now = new Date()

    // Menu bar decorations
    function decorations() {
        let style = restyleMagister && syncedStorage['decoration']?.split(',')[0],
            size = syncedStorage['decoration-size'] ?? 1,
            css
        switch (style) {
            case 'waves':
                css = `background-image: repeating-radial-gradient( circle at 0 0, transparent 0, var(--st-side-background) calc(${size} * 29px), transparent calc(${size} * 30px) ), repeating-linear-gradient( var(--st-decoration-fill), var(--st-decoration-fill-intense) );`
                break;

            case 'zig-zag':
                css = `background-image: linear-gradient(135deg, var(--st-decoration-fill) 25%, transparent 25%), linear-gradient(225deg, var(--st-decoration-fill) 25%, transparent 25%), linear-gradient(45deg, var(--st-decoration-fill) 25%, transparent 25%), linear-gradient(315deg, var(--st-decoration-fill) 25%, var(--st-side-background) 25%); background-position: calc(${size} * 25px) 0, calc(${size} * 25px) 0, 0 0, 0 0; background-size: calc(${size} * 50px) calc(${size} * 50px); background-repeat: repeat;`
                break;

            case 'polka-dot':
                css = `background-image: radial-gradient(var(--st-decoration-fill) 30%, transparent 31.2%), radial-gradient(var(--st-decoration-fill) 30%, transparent 31.2%); background-position: 0px 0px, calc(${size} * 40px) calc(${size} * 40px); background-size: calc(${size} * 80px) calc(${size} * 80px);`
                break;

            case 'stripes':
                css = `background-image: repeating-linear-gradient(45deg, transparent, transparent calc(${size} * 15px), var(--st-decoration-fill) calc(${size} * 15px), var(--st-decoration-fill-intense) calc(${size} * 40px));`
                break;

            case 'lego':
                css = `background-size: ${size * 120}%; background-position: center center; background-repeat: repeat repeat; background-image: url('data:image/svg+xml,<%3Fxml version="1.0" encoding="UTF-8"%3F><svg fill="none" viewBox="0 0 168 238" xmlns="http://www.w3.org/2000/svg"><g clip-path="url(%23b)"><path d="m139.5-13.5h-13v41h13v-41zm1 41v-13h27v27h-13-14v-14zm28 14v-27h13.5 0.5v-15h-0.5l-41.5-2e-6v-14h-0.5-14-0.5v14h-13l-0.5-1e-6h-0.5l-13 1e-6v-14h-0.5-14-0.5-13.5-0.5v14l-55-3e-6v-14h-0.5-42-0.5v0.5 28 0.5h0.5 27.5v28 41h-14v0.5 28 0.5h14l-4e-6 55h-42v15h42v41h-28v0.5 28 0.5h43v-14h27 1 27v14h28.5 14 0.5v-0.5-13.5h13v27.5 0.5h0.5 14 0.5v-0.5-27.5h28v-56h14v-15h-14v-55h13.5 0.5v-29h-0.5-13.5v-41-1zm-168-27v13h13v-13h-13zm14 0v13h41 1 13v-27l-55-3e-6v13 1zm-1-15v-13h-41v27h27 0.5 13.5v-13.5-0.5zm127 14v-13l41 2e-6v13h-13-0.5-27.5zm27 224v-13h-27v13h27zm0-14v-13h-41v13h41zm-42 0v-13h-27v13h27zm0 14v-13h-13v13h13zm1 1v27h13v-27-14h-13v14zm-15-1v-13h-13v13h13zm-98-70h-13l4e-6 -55h13v27.5 0.5 14 13zm1 0.5v-0.5-13h13v41h-13v-13-1-13-0.5zm-14 14.5h13v13 1 13 0.5 13.5h-13v-41zm-0.5-1h-41.5v-13h41.5 13.5v13h-13.5zm167.5-14v-13h-55v13h55zm-42 1h-55v27h55v-27zm1 14v27h41v-27h-41zm42-1h13v-13h-55v13h42zm-43 15v13h-41v-13h41zm-14 42h-14v-14h-13v27h13.5 13.5v-13zm-41 13h13v-27h-13v27zm13-28h14v-13h-27v13h13zm-14 1v-14h-14-13v27h27v-13zm0-15h14v-13h-27v13h13zm0-27v13h-14-13v-13h27zm-27.5 14h0.5 13v13h-13-28v-13h27.5zm-0.5-15h-13v-27h41v27h-27-1zm29-14h41v-13h-41v13zm97-41h-27v27h27v-27zm-55 0h-14v27h41v-27h-27zm41-14v13h-41v-27h27 14v14zm14.5-1h-13.5v-27h14 13v27h-13-0.5zm-0.5 1v13h-13v-13h13zm-70 28v13h-27v-13h27zm0-14v13h-41v-13h41zm0.5-1h-41.5v-13h28 27v13h-13.5zm-69.5 28h41v-13h-14-27-1-13v13h13 1zm-28.5-42h-0.5-13v-27h13 0.5 13.5v27h-13.5zm14.5 28v-27h13v27h-13zm13-41.5v13.5h-13v-27h13v13.5zm28-14.5h-27v-27h27v27zm1 14v-13h13.5 0.5 13v13h-27zm-15 15h-13v27h27v-14-13h-13-1zm1-14v13h13 28v-13h-27-0.5-0.5-13zm69 13v-27h-27v27h27zm-84-55.5v27.5h-13-1-13v-41h14 13v13.5zm1-13.5v13h27v-13h-27zm28 0v13h27v-27h-13-0.5-0.5-13v13 1zm-43-1v-13h-13v13h13zm1-13h41v13h-28-13v-13zm42 41v-13h27v13h-13-14zm0 1v13h13v-13h-13zm55-1h14v-13h-14-27v13h27zm0-14v-41h-27v14 27h27zm-41 28v-13h13.5 27.5v13h-27-0.5-13.5zm42 0v-13h14 13v27h-27v-14zm-42-83.5v-13.5h13v27h-13v-13.5zm0 27.5v-13h13v13h-13zm41-14v-13h-13.5-0.5v-14h-13v27h27zm1 0.5v27.5h13v-41l-13-1e-6v13.5zm0 41.5v-13h13v13h-13zm14-14v-13h13v41h-13v-28zm27 56h-13v-27-28h13v41 14zm14-55v41h-13v-41h13zm-153 181v-13h27v27h-27v-13-1zm-1 15v-0.5-13.5h-13.5-27.5v27h41v-13zm28-56h-13v13h13v-13zm0-71v-14h0.5 13.5v-13h-27v27h13z" clip-rule="evenodd" fill="${getComputedStyle(document.documentElement).getPropertyValue('--st-decoration-fill-opaque').replace('#', '%23')}" fill-opacity=".08" fill-rule="evenodd"/><g filter="url(%23a)"><path d="m3 7c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm18 4c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm10-4c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm18 4c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm10-4c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm18 4c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm10-4c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm18 4c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm10-4c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm18 4c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm10-4c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm14 0c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm0 14c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-14-210c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm-14-210c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-14-210c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm-14-210c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.2091 1.791 4 4 4s4-1.7909 4-4-1.791-4-4-4-4 1.7909-4 4zm4 18c-2.209 0-4-1.7909-4-4s1.791-4 4-4 4 1.7909 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-4 10c0 2.209 1.791 4 4 4s4-1.791 4-4-1.791-4-4-4-4 1.791-4 4zm4 18c-2.209 0-4-1.791-4-4s1.791-4 4-4 4 1.791 4 4-1.791 4-4 4zm-14-210c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm-14-210c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-14-210c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm-14-210c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-14-210c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm-14-210c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-14-210c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.7909-4-4s1.7909-4 4-4 4 1.7909 4 4-1.7909 4-4 4zm-4 10c0 2.2091 1.7909 4 4 4s4-1.7909 4-4-1.7909-4-4-4-4 1.7909-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4zm4 18c-2.2091 0-4-1.791-4-4s1.7909-4 4-4 4 1.791 4 4-1.7909 4-4 4zm-4 10c0 2.209 1.7909 4 4 4s4-1.791 4-4-1.7909-4-4-4-4 1.791-4 4z" clip-rule="evenodd" fill="${getComputedStyle(document.documentElement).getPropertyValue('--st-decoration-fill-opaque').replace('#', '%23')}" fill-opacity=".08" fill-rule="evenodd" shape-rendering="crispEdges"/></g></g><defs><filter id="a" x="0" y="0" width="170" height="240" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse"><feFlood flood-opacity="0" result="BackgroundImageFix"/><feColorMatrix in="SourceAlpha" result="hardAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"/><feOffset dx="1" dy="1"/><feGaussianBlur stdDeviation="2"/><feComposite in2="hardAlpha" operator="out"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.1 0"/><feBlend in2="BackgroundImageFix" result="effect1_dropShadow_13_3"/><feBlend in="SourceGraphic" in2="effect1_dropShadow_13_3" result="shape"/></filter><clipPath id="b"><rect width="168" height="238" fill="%23fff"/></clipPath></defs></svg>')`
                break;

            case 'custom':
                css = `background-image: url(${syncedStorage['decoration']?.split(',')[1]}); background-size: ${size === 1 ? 'cover' : `auto calc(${size} * 100vh)`}; background-position: center;`
                break;

            default:
                css = ''
                break;
        }
        createStyle(`.menu-host {${css}}`, 'study-tools-menu-decoration')
    }
    decorations()

    // Valentine's day mode
    if (restyleMagister && now.getMonth() === 1 && now.getDate() === 14) {
        handleSpecialTheme('valentine')
    }
    // Halloween mode
    if (restyleMagister && now.getMonth() === 9 && now.getDate() === 31) {
        if (await getFromStorage('no-special-decorations', 'session') !== 'halloween') {
            const audio = new Audio(`https://www.myinstants.com/media/sounds/${['thunder-sound-effect', 'thunder-crack'].random()}.mp3`)
            setTimeout(() => audio.play(), 9800)
            setTimeout(() => {
                handleSpecialTheme('halloween', `:root{--st-page-wallpaper:var(--st-page-wallpaper-overlay),url(https://www.creativefabrica.com/wp-content/uploads/2023/09/01/gothic-halloween-wallpaper-Graphics-78301451-1.jpg)!important}html{animation:1s flash}.menu-host{background-image:none}@keyframes flash{0%,15%{filter:blur(10px)}10%{filter:brightness(5) blur(10px)}20%{filter:brightness(10) blur(10px)}100%{filter:none}}`, 'dark', { h: 22, s: 85, l: 60 })
            }, 10000)
        }
    }
    // Christmas mode
    if (restyleMagister && now.getMonth() === 11 && [24, 25, 26, 27].includes(now.getDate())) {
        handleSpecialTheme('christmas')
    }

    createStyle(!restyleMagister ? '' : `
body>.container {
    display: grid;
    grid-template: 
        "appbar menu view" auto
        ". . view" 1fr
        / auto auto 1fr;
}

.logo .logo-expanded.ng-scope {
    content: var(--mg-logo-expanded);
}

.logo-collapsed {
    content: var(--mg-logo-collapsed);
}

.appbar-host {
    grid-area: appbar;
    height: 100vh;
    max-height: 100vh;
    z-index: 1;
}

mg-feedback-dialog {
    position: absolute;
}

.menu-host {
    grid-area: menu;
    height: 100vh;
    max-height: 100vh;
}

body>.container>.view {
    grid-area: view;
    position: relative;
    min-width: calc(100vw - 304px);
    width: 100%;
    max-width: calc(100vw - 304px);
}

.view section.main {
    overflow: auto;
}
        
.block h3 {
    position: relative;
}

div.collapsed-menu ~ div.view {
    min-width: calc(100vw - 128px);
    max-width: calc(100vw - 128px);
}

.block h4 {
    border-bottom: var(--st-border)
}

.block h4,
footer.endlink {
    box-shadow: none;
    border-top: var(--st-border)
}

body,
html {
    height: 100vh;
    box-sizing: border-box;
}

body {
    background-color: var(--st-page-background) !important;
    background-image: var(--st-page-wallpaper) !important;
    background-size: cover !important;
    background-position: center !important;
}

aside {
    background-color: var(--st-background-secondary);
    border: var(--st-border);
}

aside > .content-container {
    border-color: transparent;
}

.k-block,
.k-widget,
div.loading-overlay,
input[type=switch]+label span,
.agenda-lesdashboard .lesvak-prev-next .content-auto .list li:hover, .agenda-lesdashboard .lesvak-prev-next .content-auto .list a:hover,
.agenda-lesdashboard .lesvak-prev-next .content-auto span.icon-up-arrow.prev:hover, .agenda-lesdashboard .lesvak-prev-next .content-auto span.icon-up-arrow.next:hover {
    background: var(--st-background-primary) !important
}

ul.widget-checkboxes li {
    height: 32px;
    min-height: unset;
    padding: 0 4px;
    line-height: normal;
    border: none;
}

input[type=checkbox]+label span {
    width: 24px;
    height: 24px;
    box-sizing: border-box;
    background-color: var(--st-background-tertiary);
    border: var(--st-border);
    border-radius: calc(var(--st-border-radius) * 0.75);
}

input[type=checkbox]:checked+label span {
    background-color: var(--st-highlight-primary);
}

input[type=checkbox]:checked+label span:after {
    width: 22px;
    height: 22px;
    color: var(--st-foreground-primary);
    font: 600 16px/23px "Font Awesome 6 Pro";
    content: '';
}

#afsprakenLijst colgroup>col:nth-child(2) {
    width: 72px !important;
}

.tabsheet#idMultimedia .content>div[ng-show] img {
    max-width: 100%;
    height: auto;
}

.tabsheet#idMultimedia .content>div[ng-show] img[src="assets/images/PlayerPlaceHolder.png"] {
    visibility: hidden;
}

.tabsheet#idMultimedia .content>div[ng-show]:has(> img[src="assets/images/PlayerPlaceHolder.png"]) {
    background: radial-gradient(at -150% -50%, var(--st-highlight-primary), transparent), radial-gradient(at top right, var(--st-background-primary), var(--st-background-tertiary));
}

.tabsheet#idMultimedia .content>div[ng-show]:has(> img[src="assets/images/PlayerPlaceHolder.png"]):after {
    content: '';
    font: 600 48px "Font Awesome 6 Pro";
    position: absolute;
    top: 50%;
    left: 50%;
    translate:  -50% -50%;
    visibility: visible;
    opacity: .25;
}

.k-multiselect .k-select:has(.k-icon.k-i-close) {
    content-visibility: hidden;
    width: 8px;
}

div.fancy-select .k-multiselect .k-multiselect-wrap li.k-button {
    border-radius: calc(var(--st-border-radius) * .75);
    margin-top: 4px;
    margin-left: 4px;
}

div.fancy-select .k-multiselect .k-multiselect-wrap li.k-button:hover, div.fancy-select .k-multiselect .k-multiselect-wrap li.k-button.k-state-hover {
    background-color: var(--st-highlight-warn);
}

.k-multiselect .k-button span:first-child:first-letter {
    text-transform: capitalize;
}

.new-appointment-block > fieldset > ul > li:nth-child(4) > div > span.check > label {
    text-wrap: nowrap;
}

div.loading-overlay {
    background: radial-gradient(at -150% -50%, var(--st-highlight-primary), transparent), radial-gradient(at top right, var(--st-background-primary), var(--st-background-tertiary)) !important;
    z-index: 200;
}

div.loading-overlay * {
    color: var(--st-foreground-primary) !important;
    font: 14px var(--st-font-family-secondary) !important;
}

div.loading-overlay>div:before {
    color: var(--st-foreground-primary) !important;
}

#cijferoverzichtgrid, .sm-grid.k-grid .k-grid-content tbody, .sm-grid.k-grid, .tech-info {
    background: transparent !important;
    border-color: var(--st-border-color) !important;
}

.block h3 b {
    font: var(--st-font-primary);
    color: var(--st-foreground-primary)
}

.block,
.content-container,
.studiewijzer-onderdeel>div.block>div.content:not(#studiewijzer-detail-container div, #studiewijzer-detail-container ul),
#cijfers-container .main div.content-container-cijfers, dna-card,
.opdracht-versions ul {
    border: var(--st-border);
    border-radius: var(--st-border-radius)
}

#cijfers-container .main div.content-container-cijfers:has(.st-grade-table) {
    overflow: auto;
}

.content.content-auto.background-white li>span,
.content.content-auto.background-white li>strong {
    color: #000
}

.k-scheduler-weekview .k-scheduler-table .k-today,
.k-scheduler-workWeekview .k-scheduler-table .k-today,
.k-scheduler .k-today,
.ng-scope td.vrijstelling,
.versions li.selected,
.versions li:hover,
.k-scheduler .k-event.k-state-selected,
.alert,
.k-dropdown .k-dropdown-wrap.k-state-active,
.projects li.selected,
.agenda-lesdashboard aside .agenda-list li a.current,
.k-list-container .k-item.k-state-focused.k-state-selected,
.k-calendar td.range-select,
.k-calendar .k-content tbody td.k-other-month.k-state-hover, .k-calendar .k-content tbody td.k-state-focused, .k-calendar .k-content tbody td.k-state-hover, .k-calendar .k-content tbody td.k-state-selected,
.k-calendar .k-header .k-state-hover,
.column-container li.selected, .column-container li.checked,
.k-treeview .k-in.k-state-selected>a, .k-treeview .k-in.k-state-selected.k-state-focused>a, .k-treeview .k-in.k-state-selected .k-state-focused>a,
.k-treeview .k-in.k-state-hover>a, .k-treeview .k-in.k-state-focused>a, .k-treeview .k-in.k-state-selected:hover>a {
    background: var(--st-highlight-primary) !important;
    background-color: var(--st-highlight-primary) !important
}

.k-calendar .k-content tbody td.k-other-month.k-state-hover a, .k-calendar .k-content tbody td.k-state-focused a, .k-calendar .k-content tbody td.k-state-hover a, .k-calendar .k-content tbody td.k-state-selected a {
    background: none !important;
    background-color: none !important;
}

.agenda-text-icon.outline[icon-type=information], .agenda-text-icon, .text-icon {
    display: inline-block;
    padding-inline: 12px !important;
    height: auto;
    width: auto;
    min-width: max-content;
    border: 1px solid var(--st-chip-info-border);
    border-radius: 12px;
    background-color: var(--st-chip-info-background);
    color: var(--st-foreground-primary) !important;
    font: 500 11px/22px var(--st-font-family-secondary);
}

.agenda-text-icon[icon-type=information], .text-icon[icon-type=information] {
    border: 1px solid var(--st-chip-info-border) !important;
    background-color: var(--st-chip-info-border);
    color: #fff !important;
}

.agenda-text-icon[icon-type=ok], .text-icon[icon-type=ok] {
    border: 1px solid var(--st-chip-ok-border) !important;
    background-color: var(--st-chip-ok-background);
    color: var(--st-foreground-primary);
}

.agenda-text-icon[icon-type=error], .text-icon[icon-type=error] {
    border: 1px solid var(--st-chip-warn-border) !important;
    background-color: var(--st-chip-warn-background);
    color: var(--st-foreground-primary);
}

.agenda-text-icon:first-letter {
    text-transform: capitalize;
}

.sm-grid.k-grid .k-grid-content .icon-column {
    overflow: visible;
}

#studiewijzer-detail-container .content>ul.sources,
#studiewijzer-detail-container .studiewijzer-onderdeel div.content.coloring-blauw .sources li ul,
.block,
.block .content,
.block .content form,
.block h4,
.k-dropdown .k-dropdown-wrap.k-state-default,
.k-dropdown .k-dropdown-wrap.k-state-hover,
.k-grouping-row td,
.k-header,
.k-multiselect .k-button,
.k-multiselect-wrap,
.k-resize-handle-inner,
div[role=gridcell],
.k-scheduler .k-event,
.k-scheduler .k-event:hover,
.k-scheduler-dayview .k-scheduler-table .k-nonwork-hour,
.k-scheduler-weekview .k-scheduler-table .k-nonwork-hour,
.k-scheduler-workWeekview .k-scheduler-table .k-nonwork-hour,
.sm-grid.k-grid .k-grid-content tr,
.sm-grid.k-grid .k-grid-content tr.k-state-selected,
.sm-grid.k-grid .k-grid-content tr.k-state-selected .k-state-focused,
.sm-grid.k-grid .k-grid-content tr.k-state-selected.k-state-focused,
.sm-grid.k-grid .k-grid-content tr:hover,
.sources li:hover,
.studiewijzer-onderdeel>div.block>div.content,
.widget .list li.active,
.widget .list li.no-data a:hover,
.widget .list li.no-data:hover,
.widget .list li:hover,
.widget li,
aside .block .content,
dl.list-dl,
footer.endlink,
table.table-grid-layout th,
td.k-group-cell, #studiewijzer-container div.studiewijzer-list>ul>li, #studiewijzer-container div.studiewijzer-list div.head, #studiewijzer-container div.studiewijzer-list>ul>li:hover, .projects li:hover,
.collapsed-menu .popup-menu,
.collapsed-menu #faux-label,
.appbar .menu-button>a:hover>span,
.collapsed-menu .popup-menu ul li a:hover,
.toast,
.alert-toast i,
#vandaag-container .grade-widget ul,
.cijfers-k-grid.k-grid .k-grid-header th.k-header,
div.ngRow.odd, div.ngRow.even,
dna-card,
.k-calendar .k-header {
    background: var(--st-background-secondary)
}

.block h3, #studiewijzer-container div.studiewijzer-list div.head,
table.table-grid-layout th {
    box-shadow: none;
}

footer.endlink {
    border-radius: 0 0 8px 8px
}

a:not(.user-content a, .st-button, .st-metric, .st-keyboard-hint, .st-widget, .st-widget-title, .st-widget-subitem), table.table-grid-layout td a,
.k-calendar .k-header .k-nav-fast {
    color: var(--st-foreground-accent);
    text-decoration: none;
    overflow-wrap: anywhere
}

.collapsed-menu .popup-menu h3,
.collapsed-menu #faux-label,
.appbar .menu-button>a:hover>span,
.collapsed-menu .popup-menu ul li a:hover,
.appbar .popup-menu h3,
.card .content .content-title {
    color: var(--st-foreground-accent);
}

aside .tabs li.active {
    border-color: var(--st-foreground-accent);
}

.alert a:hover,
.k-dropdown .k-dropdown-wrap.k-state-hover,
.k-scheduler-dayview .k-scheduler-header .k-scheduler-table th,
.k-scheduler-weekview .k-scheduler-header .k-scheduler-table th,
.k-scheduler-workWeekview .k-scheduler-header .k-scheduler-table th,
table.table-grid-layout tr:hover,
.k-grid-header,
#cijfers-container aside .widget .cijfer-berekend tr, form .radio input[type=radio]~label, fieldset .radio input[type=radio]~label,
.wizzard div.sheet div.grid-col div.ngHeaderContainer, div.ngHeaderCell, .column-container h3, #bronnen-container .bronnen-quota-label {
    background-color: var(--st-background-secondary) !important;
    box-shadow: none !important
}

table.table-grid-layout tr, table.table-grid-layout td,
#cijfers-container .main div.content-container-cijfers,
div.ngRow:hover>:not(.unselectable),
.card,
form input[type=text], form input[type=password], form input[type=search], form input[type=email], form input[type=url], form input[type=tel], form input[type=number], fieldset input[type=text], fieldset input[type=password], fieldset input[type=search], fieldset input[type=email], fieldset input[type=url], fieldset input[type=tel], fieldset input[type=number],
.settings-container .widget .multi-line li:hover,
#agenda-afspraak-bewerken-container .k-datepicker .k-picker-wrap,
.k-editor .k-content,
.k-editable-area,
.k-list-container, html body .k-popup.k-list-container .k-item,
.k-calendar thead th, .k-calendar .k-header *, .column-container h3, #bronnen-container .bronnen-quota-label,
.k-treeview .k-treeview-lines, .k-grid-header .k-link:link, .k-grid-header .k-link:visited, .k-grid-header .k-nav-current.k-state-hover .k-link, .k-grouping-header .k-link {
    background-color: var(--st-background-secondary) !important;
    color: var(--st-foreground-primary);
}

.dialog {
    width: auto;
    min-width: 400px;
    margin: 0;
    translate: -50% -50%;
    background-color: var(--st-background-overlay);
    color: var(--st-foreground-primary);
    border: var(--st-border);
    border-radius: var(--st-border-radius);
    overflow: visible;
    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));
}

.dialog-overlay:before {
    opacity: 1;
    background: rgba(0, 0, 0, 0.1);
    backdrop-filter: blur(3px);
}

.dialog .content-pane, .dialog .title, .dialog .content, .dialog .footer, .dialog .content * {
    background-color: transparent !important;
    color: var(--st-foreground-primary) !important;
    border: none;
}

.dialog .title {
    height: auto;
    padding: 24px;
    padding-bottom: 0;
    font: var(--st-font-primary);
    line-height: normal;
    box-shadow: none;
}

.dialog .content {
    padding: 24px;
    min-height: 0;
}

.dialog .content p {
    padding-left: 0 !important;
    font: 14px/18px var(--st-font-family-secondary) !important;
}

.dialog .footer {
    height: auto;
    bottom: -40px;
    display: flex;
    justify-content: end;
    gap: 8px;
    box-shadow: none;
}

.dialog .footer .primary-button, .dialog .footer .secondary-button {
    height: 32px;
    width: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    padding-inline: 16px;
    padding-block: 6px;
    margin: 0;
    background-color: var(--st-background-overlay);
    color: var(--st-foreground-secondary);
    border: var(--st-border);
    border-radius: var(--st-border-radius);
    font: 600 14px/16px var(--st-font-family-secondary);
    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));
    text-transform: none !important;
}

.dialog .footer .primary-button:first-letter, .dialog .footer .secondary-button:first-letter {
    text-transform: capitalize;
}

.dialog .footer .primary-button {
    background-color: var(--st-accent-primary);
    color: var(--st-contrast-accent);
}

.dialog-large {
    top: 50% !important;
    left: 50% !important;
    width: 80% !important;
    height: 80% !important;
}

table:not(.clearfix.user-content table),
table.table-grid-layout td,
.ngGrid,
#profiel-container .content,
div.profile-content,
span.datetime-label, 
.block h3+div h3,
.main div.multi-columns .col, .main div.multi-columns .col-noprint,
.sm-grid.k-grid .k-grid-header th.k-header {
    background: transparent !important;
    color: var(--st-foreground-primary);
    border-color: var(--st-border-color) !important
}

.k-grid-header,
.k-multiselect .k-button,
.k-multiselect.k-header,
.widget li,
dl.list-dl dd,
dl.list-dl dt,
table:not(.st) *, #studiewijzer-container div.studiewijzer-list>ul>li, #studiewijzer-container div.studiewijzer-list div.head, #studiewijzer-container div.studiewijzer-list>ul>li>a>span, #studiewijzer-container div.studiewijzer-list div.head span:first-child, 
form .radio input[type=radio]~label, fieldset .radio input[type=radio]~label,
.k-dropdown .k-dropdown-wrap.k-state-default,
.projects li.selected, .projects li:hover,
.studiewijzer-onderdeel div.content ul>li,
table.table-grid-layout,
input[type=switch]+label span, 
.collapsed-menu .popup-menu,
.collapsed-menu #faux-label,
.appbar .menu-button>a:hover>span,
#vandaag-container .grade-widget ul,
.widget .dualcolumn-list li,
#cijfers-container .main div.content-container-cijfers,
div.ngCell,
dna-card,
.card,
form input[type=text], form input[type=password], form input[type=search], form input[type=email], form input[type=url], form input[type=tel], form input[type=number], fieldset input[type=text], fieldset input[type=password], fieldset input[type=search], fieldset input[type=email], fieldset input[type=url], fieldset input[type=tel], fieldset input[type=number],
.settings-container ul.multi-line,
#agenda-afspraak-bewerken-container .k-datepicker .k-picker-wrap,
html body .k-popup.k-list-container .k-item,
.k-popup.k-list-container,
.k-list-container.k-state-border-up .k-list,
.opdracht-versions ul,
.agenda-lesdashboard span,
.bottom_border,
.k-calendar,
.k-calendar td.range-select,
.k-calendar .k-content tbody td.k-other-month.k-state-hover, .k-calendar .k-content tbody td.k-state-focused, .k-calendar .k-content tbody td.k-state-hover, .k-calendar .k-content tbody td.k-state-selected,
.attachment-bar, .attachments,
.block h3,
.k-treeview .k-treeview-lines,
.k-treeview-lines li {
    border-color: var(--st-border-color) !important;
    outline-color: var(--st-border-color) !important
}

.collapsed-menu .popup-menu::after,
.collapsed-menu li:hover span::after,
.appbar .menu-button>a:hover>span::after {
    border-right: 5px solid var(--st-border-color) !important;
    left: -5px;
}

.k-dropdown-wrap.k-state-hover,
.k-scheduler .k-event:hover,
.sm-grid.k-grid .k-grid-content tr:hover,
.sources li:hover,
.widget .list li.active,
.widget .list li.no-data a:hover,
.widget .list li.no-data:hover,
.widget .list li:hover,
table.table-grid-layout tr:hover,
.k-dropdown .k-dropdown-wrap.k-state-active,
input[type=radio]~label:hover,
.collapsed-menu .popup-menu ul li a:hover,
div.ngRow:hover>:not(.unselectable) {
    filter: brightness(var(--st-hover-brightness));
    transition: transform 200ms;
}

.widget .list li.no-data a:hover,
.widget .list li.no-data:hover {
    cursor: default
}

.tabs,
.widget .list {
    border-bottom: var(--st-border)
}

.widget .list li {
    border-top: var(--st-border)
}

.sm-grid.k-grid .k-grid-content tr {
    height: 40px !important
}

.block .content .title,
.block h4,
.k-dropdown-wrap .k-input,
.studiewijzer-onderdeel div.content ul.sources ul>li>a,
.subtitle,
.tabs li a,
.widget .list li a,
a.ng-binding,
dd,
span:not(.st-title, .st-subtitle, .st-section-title, .st-banner, .st-tip, .caption, .k-dropdown, .user-content span):not([class^="st-"]):not([id^="st-"]),
dl.list-dl dd,
dl.list-dl dt,
dna-breadcrumb,
dt,
fieldset label,
form label,
h4,
label,
p:not(.user-content p),
strong,
td,
th,
.k-scheduler .k-event,
.block .content p:not(.user-content p),
form .radio input[type=radio]:checked~label,
.toast em,
div.ngCell, div.ngCellText, div.ngVerticalBar, div.ngHeaderCell, div.ngHeaderContainer,
li.k-item, span.k-input {
    font-family: var(--st-font-family-secondary);
    color: var(--st-foreground-primary)
}

a.k-link.k-nav-fast {
    font-family: var(--st-font-family-secondary) !important;
}

div.ngVerticalBar {
    background-color: var(--st-border-color);
}

.k-scheduler-table td,
.k-scheduler-table th,
.k-scheduler-table th strong,
.k-calendar .k-content *,
.k-calendar .k-content tbody td.k-other-month.k-state-hover a, .k-calendar .k-content tbody td.k-state-focused a, .k-calendar .k-content tbody td.k-state-hover a, .k-calendar .k-content tbody td.k-state-selected a {
    font-family: var(--st-font-family-secondary) !important;
    color: var(--st-foreground-primary) !important
}

.alt-nrblock i,
.k-scheduler .k-event.k-state-selected, .k-dropdown .k-input, .k-dropdown .k-state-focused .k-input,
div.faux.popup-menu>ul>li.submenu>a,
.k-list-container .k-item.k-state-focused.k-state-selected,
.k-calendar .k-content tbody td.k-other-month.k-state-hover, .k-calendar .k-content tbody td.k-state-focused, .k-calendar .k-content tbody td.k-state-hover, .k-calendar .k-content tbody td.k-state-selected {
    color: var(--st-foreground-primary) !important
}

.appbar .popup-menu {
    background-color: var(--st-background-overlay);
    color: var(--st-foreground-primary);
    border-color: var(--st-border-color);
}

.appbar .popup-menu>h3 {
    color: var(--st-foreground-accent) !important;
}

.appbar .popup-menu div, .appbar .popup-menu a {
    color: var(--st-foreground-primary) !important;
    font-size: 12px;
    font-family: var(--st-font-family-secondary);
    border-color: var(--st-border-color);
}

.appbar .popup-menu ul li a:hover {
    background-color: var(--st-highlight-primary);
    color: var(--st-foreground-primary) !important;
}

.menu a,
.menu a span {
    color: var(--st-contrast-accent) !important
}

.k-scheduler .afspraak .afspraak-info>.title .schoolHour,
span.nrblock, 
#afsprakenlijst-container .nrblock {
    display: inline-flex !important;
    justify-content: center;
    align-items: center;
    height: 20px !important;
    aspect-ratio: 1 !important;
    padding: 0 !important;
    margin-right: 2px !important;
    background: var(--st-foreground-primary) !important;
    color: var(--st-background-tertiary) !important;
    font-family: var(--st-font-family-secondary) !important;
    font-weight: 700 !important;
    border-radius: calc(var(--st-border-radius) * 0.5) !important;
}

.k-scheduler .k-event {border-radius: calc(var(--st-border-radius) * 0.75);}

.k-scheduler .k-event:has(.additional-appointment.not-enrollable),
.afsprakenlijst-container .main>.content-container .additional-appointment {
    background-color: var(--st-background-secondary);
}

.k-scheduler .k-event:has(.additional-appointment.not-enrolled),
.afsprakenlijst-container .main>.content-container .additional-appointment.not-enrolled {
    background-color: var(--st-highlight-info);
}

.k-scheduler .k-event:has(.additional-appointment.enrolled),
.afsprakenlijst-container .main>.content-container .additional-appointment.enrolled {
    background-color: var(--st-highlight-ok);
}

.endlink a:first-letter {
    text-transform: uppercase
}

.endlink a {
    text-decoration: none;
    translate: -2px -2px
}

.endlink a:hover {
    filter: brightness(var(--st-hover-brightness))
}

.widget .endlink a:after {
    content: '⏵';
    font-size: 16px;
    position: relative;
    top: 1px;
    left: 2px
}

.menu-footer, .afsprakenlijst-container .main>.content-container {
    background-color: transparent;
    border-color: var(--st-border-color);
    border-top: none;
}

.menu-footer:hover {
    background-color: color-mix(in srgb, var(--st-foreground-primary), transparent 90%)
}

.appbar>div>a:not(.st-metric),
a.appbar-button,
.menu-host {
    background-color: var(--st-side-background);
    transition: background-color 200ms, width 200ms, min-width 200ms;
}

.appbar-host {
    background-color: var(--st-appbar-background);
}

aside, aside .block,
.main-menu>li.active>a,
.opdracht-versions ul li,
.main-menu>li>a,
.main-menu li.children li.submenu>a,
.main-menu>li.active>a, .main-menu>li>a:hover {
    border-radius: var(--st-border-radius);
}

.main-menu>li.active>a, .main-menu>li.active>a:hover {
    background-color: color-mix(in srgb, var(--st-foreground-primary), transparent 85%);
}

.main-menu>li>a:hover {
    background-color: color-mix(in srgb, var(--st-foreground-primary), transparent 90%);
}

.main-menu>li.children.expanded>a, .main-menu>li.children.expanded>a:hover {
    background-color: color-mix(in srgb, var(--st-foreground-primary), transparent 90%);
}

.main-menu li.children li.submenu {
    width: auto;
    margin-left: -10px;
}

.main-menu li.children li.submenu>a {
    padding-left: 10px;
}

.main-menu li.children li.submenu.active>a, .main-menu li.children li.submenu.active>a:hover {
    background-color: color-mix(in srgb, var(--st-foreground-primary), transparent 85%);
    font-weight: normal;
}

.main-menu li.children li.submenu>a:hover {
    background-color: color-mix(in srgb, var(--st-foreground-primary), transparent 90%);
}

.main-menu li.children>a::after {
    content: '';
    transition: transform 200ms, translate 200ms;
}

.main-menu li.children:active>a::after {
    translate: 0 6px;
}

.main-menu li.expanded>a::after {
    transform: scaleY(-1);
}

.main-menu li.expanded:active>a::after {
    translate: 0 -6px;
}

.alert-toast:before {
    background-color: var(--st-accent-warn);
}

.alert-toast, .alert-toast i {
    border-color: var(--st-accent-warn);
}

.cijfers-k-grid.k-grid .grade {
    box-shadow: inset -0.5px 0 0 0 transparent;
    user-select: none;
    transition: box-shadow 200ms, color 200ms, opacity 200ms;
}

.cijfers-k-grid.k-grid .k-grid-header th.k-header, .cijfers-k-grid.k-grid .grade.herkansingKolom, .cijfers-k-grid.k-grid .grade.docentkolom, .cijfers-k-grid.k-grid .k-grid-content tr td span, .cijfers-k-grid.k-grid .grade.eloopdracht, .column-container .rest-column, .column-container .first-column {
    background-color: var(--st-background-secondary) !important;
}

.cijfers-k-grid.k-grid .grade.empty {
    background: var(--st-background-tertiary) !important;
}

.cijfers-k-grid.k-grid .k-grid-content, .cijfers-k-grid.k-grid .k-grid-content tr, .cijfers-k-grid.k-grid .k-grid-content tr.k-alt {
    background: transparent;
}

.cijfers-k-grid.k-grid .grade.herkansingKolom.heeftonderliggendekolommen, .cijfers-k-grid.k-grid .grade.vrijstellingcolumn {
    background-color: var(--st-highlight-subtle) !important;
    color: var(--st-foreground-primary) !important;
    font-weight: normal;
}

.cijfers-k-grid.k-grid .grade.gemiddeldecolumn {
    background-color: var(--st-accent-primary) !important;
    color: var(--st-contrast-accent) !important;
    font-weight: bold;
}

.cijfers-k-grid.k-grid .k-selectable .k-state-selected .grade {
    outline: 2px solid var(--st-accent-primary) !important;
    outline-offset: -2px;
    width: 40px;
    padding-left: 0;
    color: var(--st-foreground-primary);
    filter: brightness(var(--st-hover-brightness));
}

.cijfers-k-grid.k-grid .grade .herkansing-icon {
    visibility: hidden;
    width: 0;
    top: 0;
}

.cijfers-k-grid.k-grid .grade .herkansing-icon:after {
    position: absolute;
    top: 3px;
    left: 3px;
    content: '';
    color: var(--st-foreground-accent);
    font: bold 6px "Font Awesome 6 Pro";
    visibility: visible;
}

.cijfers-k-grid.k-grid .grade.st-cannot-add {
    box-shadow: inset -0.5px 0 0 4px var(--st-accent-warn) !important;
    color: var(--st-accent-warn) !important;
    opacity: 0.5 !important;
}

.dvd-screensaver {
    position: absolute;
    translate: -90px -30px;
    background: #0000ff;
    padding: 16px;
    z-index: 1000;
    animation: moveX 4s linear 0s infinite alternate, moveY 6.8s linear 0s infinite alternate, rainbow 5s linear 0s infinite;
}

.sidecolumn aside .head-bar,
.k-calendar tbody tr td {
    padding: 0;
}

.sidecolumn section.main {
    padding-bottom: 0 !important
}

@media (width <= 800px) {
    .sidecolumn section.main {
        padding-bottom: 330px !important;
    }

    #studiewijzer-container section.main {
        padding-bottom: 0 !important;
    }

    .subtitle aside, .sidecolumn aside {
        top: auto !important;
        left: 23px;
        margin-top: 0;
    }

    .sidecolumn aside .head-bar {
        right: 0 !important;
        left: 0 !important;
        top: 0 !important;
    }

    .sidecolumn aside .head-bar .asideTrigger {
        border: none;
        background-color: transparent;
    }

    .sidecolumn aside .tabs li.active:after {
        top: 0 !important;
    }
}

.k-calendar tbody tr td {
    height: 30px;
}

.k-calendar .k-content tbody td.k-today a, .k-calendar .k-content .k-link {
    margin-left: 0;
    padding: 0;
}

td#calendar_cell_selected {
    background-color: var(--st-accent-primary) !important;
    border-color: var(--st-accent-primary) !important;
}

td#calendar_cell_selected>a {
    color: #fff !important;
}

td.k-other-month {
    background-image: none !important;
}

td.k-other-month a {
    opacity: .3;
}

aside .tabs {
    display: flex;
}

aside .tabs li {
    width: auto;
    flex-shrink: 1;
    flex-grow: 1;
}

aside .tabs li.active, aside .tabs li:hover {
    border: none;
    font-weight: 400;
}

aside .tabs li:after {
  content: '';
  display: block;
  margin-top: 38px;
  top: 0;
  left: 50%;
  translate: -50% 1px;
  height: 0px;
  width: 0px;
  background: var(--st-accent-primary);
  border-radius: 3px 3px 0 0;
  transition: width 200ms ease, height 200ms ease, translate 200ms ease;
}

aside .tabs li:hover:after {
  width: 20px;
  height: 3px;
  translate: -50%;
}

aside .tabs li.active:after,
aside .tabs:has(li.st-tab.active) li.st-tab.active:after {
  width: calc(100% - 24px);
  height: 3px;
  translate: -50%;
}

aside .tabs:has(li.st-tab.active) li.active:after {
    width: 0;
    height: 0;
    translate: -50% 1px;
}

aside .tabs li a, aside .tabs li.double-line-title>a {
    height: 40px;
    margin-top: 0;
    padding-block: 0;
    padding-inline: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: normal;
    text-wrap: balance;
    overflow-wrap: break-word;
    text-overflow: ellipsis;
}

.menu-footer>a>i {
    margin-right: 0;
    padding: 0;
    width: 18px;
    color: currentcolor;
}

.menu-footer>a {
    display: flex;
    height: 100%;
    width: 100%;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding-left: 22px;
}

.collapsed-menu .menu-footer i {
    transform: scaleX(-1);
}

.menu-host {
    display: flex !important;
    flex-direction: column;
}

.menu-host .logo {
    position: static !important;
    margin-left: 16px;
    margin-top: 32px;
    margin-bottom: 12px;
}

.menu-host .logo a .logo-collapsed {
    margin-left: -12px;
}

.menu-host .menu {
    position: static !important;
    padding-bottom: 0 !important;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 100%;
    max-height: calc(100vh - 84px);
    font-family: var(--st-font-family-secondary);
}

.menu-host .menu .menu-container {
    height: max-content !important;
    max-height: 100%;
}

.menu-host .menu-footer {
    position: static !important;
}

dna-card-title.disabled {
    color: var(--st-foreground-primary) !important;
}

dna-card {
    --box-shadow: 0 2px 4px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha)) !important;
}

.container > dna-breadcrumbs, 
.container dna-breadcrumbs, 
.container > dna-page-header, 
.container dna-page-header, 
dna-breadcrumbs > dna-breadcrumb > a,
dna-button-group, dna-button, :host, :host([default]), ::slotted(a[href]),
sl-card
{
    --title-color: var(--st-foreground-accent);
    --title-font: var(--st-font-hero) !important;
    --subtitle-font: var(--st-font-family-secondary) !important;
    --color: var(--st-foreground-accent);
    --background: var(--st-foreground-accent);
    --dna-text-color: var(--st-foreground-accent);
    --dna-font-family-base: var(--st-font-family-secondary) !important;
    --dna-font-family-header: var(--st-font-family-secondary) !important
    --separator-color: var(--st-foreground-accent);
    --background-secondary: var(--st-foreground-accent);
    --_bg-color: var(--st-background-secondary);
    --radius: calc(var(--st-border-radius) * 0.75);
    font-family: var(--st-font-family-secondary) !important;
}

dna-button {
    --_color: var(--st-foreground-accent);
    --color: var(--_color);
    --_background: var(--st-background-secondary);
    --background: var(--_background);
    --_border-width: 1px;
    --border-width: var(--_border-width);
    --_border-color: var(--st-accent-primary);
    --border-color: var(--_border-color);

    &[variant=primary] {
        --_color: var(--st-contrast-accent);
        --_background: var(--st-accent-primary);
    }

    &[fill=clear] {
        --_background: transparent;
        --_border-color: transparent;
    }

    &:hover {
        filter: brightness(var(--st-hover-brightness));
    }
}

dna-breadcrumbs > dna-breadcrumb > a {
    --color: var(--st-foreground-accent) !important;
}

dna-card-title.ng-binding, dna-card-title, .content.content-auto.background-white, .opdrachten-details-row, .gegevens-container, .empty-message, .label, .capitalize.ng-binding, .examen-cijfer.ng-binding {
    color: var(--st-foreground-primary);
}

dna-card-title {
    font: 500 16px/24px var(--st-font-family-primary);
}

.overdue,.overdue *{color:grey!important}

.studiewijzer-onderdeel div.fold div.content {
    height: auto;
    overflow: hidden !important;
    opacity: 0;
}

.content.content-auto {
    grid-template-rows: 1fr;
    display: grid;
    overflow: hidden !important;
    transition: grid-template-rows 200ms, opacity 200ms;
}

.content.content-auto>* {
    overflow: hidden !important;
}

.fold .content.content-auto {
    grid-template-rows: 0fr;
}

.clearfix.user-content {
    transition: padding 200ms;
}

.fold .clearfix.user-content {
    padding-block: 0 !important;
}

.block h3 strong, .block h3 strong.ng-hide:not(.ng-hide-animate) {
    line-height: 25px;
    min-height: 0;
    max-height: 0;
    display: block !important;
    overflow: hidden !important;
    transition: min-height 200ms, max-height 200ms;
}

.fold h3 strong {
    line-height: 25px;
    min-height: 35px;
    max-height: 35px;
}

#studiewijzer-detail-container .content {
    min-height: 0;
}

.studiewijzer-onderdeel .block.ng-scope {
    overflow: hidden !important;
    transition: box-shadow 200ms, margin 200ms;
}

.sources>li {
    max-height: 39px;
    transition: max-height 200ms;
}

.sources>li:has(div>ul) {
    max-height: none;
}

.fold .sources>li, .fold .sources>li:has(div>ul) {
    max-height: 0;
    border-top: none !important;
}

.icon-up-arrow:before, .icon-down-arrow:before, .k-calendar .k-header .k-i-arrow-w:after, .k-calendar .k-header .k-i-arrow-e:after {
    content: '' !important;
    font: 400 24px/44px "Font Awesome 6 Pro" !important;
    transition: transform 200ms, rotate 200ms, translate 200ms;
}

#profiel-container .icon-up-arrow:before, #profiel-container .icon-down-arrow:before {
    rotate: 180deg;
}

.icon-down-arrow:before {
    transform: rotateX(180deg);
}

.icon-up-arrow.prev:before, .k-calendar .k-header .k-i-arrow-w:after {
    rotate: -90deg;
}

.icon-up-arrow.next:before, .k-calendar .k-header .k-i-arrow-e:after {
    rotate: 90deg;
}

h3:active > .icon-up-arrow:before, #profiel-container h3:active > .icon-down-arrow:before {
    translate: 0 -6px;
}

h3:active > .icon-down-arrow:before, #profiel-container h3:active > .icon-up-arrow:before {
    translate: 0 6px;
}

.icon-up-arrow.prev:active:before, .k-calendar .k-header .k-i-arrow-w:active:after {
    translate: -6px 0;
}

.icon-up-arrow.next:active:before, .k-calendar .k-header .k-i-arrow-e:active:after {
    translate: 6px 0;
}

.k-calendar .k-header .k-i-arrow-e:after, .k-calendar .k-header .k-i-arrow-w:after {
    border: none !important;
    height: auto !important;
    width: auto !important;
    top: -5px !important;
    left: -20px !important;
}

.k-calendar .k-header .k-i-arrow-w:after {
    left: 14px !important;
}

.k-calendar .k-header .k-link.k-nav-prev, .k-calendar .k-header .k-link.k-nav-next {
    height: auto !important;
    width: auto !important;
}

.block.fold.disabled {
    opacity: .3;
    pointer-events: none;
}

.main .widget.wide {
    padding-right: 0px;
}

#agenda-section .content-container {
    padding: 8px;
}

.studiewijzer-onderdeel .block:not(.fold) {
    box-shadow: 0 0 8px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));
    margin-block: 8px;
}

#studiewijzer-detail-container .content-container.widget-container.studiewijzer-content-container {
    border: none !important;
    padding: 8px 0 0 8px !important;
    margin-left: -8px;
    margin-top: -8px;
    max-width: none;
    width: calc(100% + 8px);
    max-height: none;
    height: calc(100% + 8px);
}

.table-block {
    background-color: transparent !important;
}

#leermiddelen-container tr[data-ng-repeat="leermiddel in items"] td {
    position: relative;
}

table.table-grid-layout>tbody>tr.selected::after {
    content: none;
}

table.table-grid-layout>tbody>tr.selected {
    filter: brightness(var(--st-hover-brightness));
    box-shadow: none;
}

#examen-resultaten-widget dna-card {
    --color: var(--st-foreground-primary);
}

.examen-widget {
    font: 12px var(--st-font-family-secondary);
}

.kwt-widget table {
    display: block;
}

.kwt-widget tbody {
    display: flex;
    flex-direction: column-reverse;
    gap: 1px;
    min-width: 100%;
    width: 100%;
    max-width: 100%;
    background-color: var(--st-border-color);
}

.kwt-widget thead {
    display: none;
}

.kwt-widget tbody>tr {
    display: grid;
    grid-template:
        'check title title' auto
        'check teacher classroom' auto
        'check description description' auto
        / 40px auto 1fr;
    padding-block: 4px;
    background-color: var(--st-background-primary);
    color: var(--st-foreground-primary);
}

.kwt-widget tr td {
    display: inline;
    width: auto;
    height: auto;
    padding-right: 0 !important;
    border: none !important;
    line-height: normal;
    background-color: transparent !important;
}

.kwt-widget tr td:first-child {
    position: relative;
    grid-area: check;
}

.kwt-widget tr td:first-child:after {
    content: '';
    position: absolute;
    top: 6px;
    left: 16px;
    font-family: 'Font Awesome 6 Pro';
    font-size: 18px;
    line-height: 100%;
    font-style: normal;
}

.kwt-widget  tr td:first-child .icon-oke {
    display: none;
}

.kwt-widget tr:has(.icon-oke) {
    order: 1;
    background-color: var(--st-highlight-primary) !important;
}

.kwt-widget tr td:first-child:has(.icon-oke):after {
    content: '';
}

.kwt-widget tr td:first-child .disabled-message {
    font-size: 0;
}

.kwt-widget tr.disabled td:first-child .disabled-message:after {
    content: '';
    position: absolute;
    top: 6px;
    left: 11px;
    font-family: 'Font Awesome 6 Pro';
    font-size: 18px;
    line-height: 100%;
    z-index: 2;
}

.kwt-widget tr td:nth-child(2) {
    grid-area: classroom;
}

.kwt-widget tr td:nth-child(2):before {
    content: '(';
}

.kwt-widget tr td:nth-child(2):after {
    content: ')';
}

.kwt-widget tr td:nth-child(3) {
    grid-area: title;
    font: var(--st-font-primary);
    font-size: 14px;
    line-height: normal;
}

.kwt-widget tr td:nth-child(4) {
    grid-area: teacher;
}

.kwt-widget tr td:nth-child(5) {
    grid-area: description;
}

.appbar .menu-button {
    flex: 36px 0 0;
}

.menu-button:has(#help-menu) {
    overflow: hidden;
    max-height: 0;
    margin-bottom: 0;
    transition: max-height 200ms, margin-bottom 200ms;
}

.appbar:has(.user-menu) .menu-button:has(#help-menu) {
    max-height: 50px;
    margin-bottom: 16px;
}

.menu-button:has(#help-menu):has(.user-menu) {
    overflow: visible;
}

.menu-button a:focus-visible, .logo a:focus-visible {
    outline: 2px solid var(--st-foreground-primary);
}

#menu-cijfers {
    img {
        display: none;
    }
    
    &:before {
        margin-inline: 10px;
        width: 20px;
        height: 20px;
        content: '';
        background-color: currentcolor;
        mask: url(assets/images/cijfers.svg) no-repeat center;
    }
}

.app-container {
    ${syncedStorage['wallpaper']?.startsWith('custom') || syncedStorage['pagecolor']?.startsWith('true') || currentTheme[0] === 'dark' ? 'background-image: none;' : ''}
    
    footer {
        translate: 0 -2rem;
    }

    .podium {
        background-color: var(--st-background-secondary);
        border: var(--st-border);
        border-radius: var(--st-border-radius);
        box-shadow: 0 8px 30px 0 rgba(var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-value), var(--st-shadow-alpha));
        color: var(--st-foreground-primary);
        font-family: var(--st-font-family-secondary);

        --sl-color-background-primary-bold: var(--st-accent-primary);
        --sl-color-foreground-primary-bold: var(--st-foreground-accent);
        --sl-size-borderRadius-default: var(--st-border-radius);
        --sl-color-background-input-plain: var(--st-background-secondary);
        --sl-color-background-disabled: var(--st-background-tertiary);
        --sl-icon-fill-default: var(--st-foreground-primary);

        h1 {
            color: var(--st-foreground-accent);
            font-family: var(--st-font-family-primary);
        }
    }
}

.animation - container - loading {
    position: fixed;
    inset: 0;

    display: flex !important;
    background-color: var(--st-background-transparent);
    opacity: 1;
    backdrop-filter: blur(3px);
    z-index: 10001;
}

.loading-animation {
    width: 96px;
    content: url("https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/load-animation.svg");
}

.shell-blocker {
    background-color: var(--st-background-overlay) !important;
}
`, 'study-tools')
    createStyle(restyleMagister ? magisterElementsCss : '', 'study-tools-elements')

    if (Math.random() < 0.003) createStyle(`span.st-title:after { content: '🧡' !important; font-size: 9px !important; margin-bottom: -100%; }`, 'study-tools-easter-egg')

    if (syncedStorage['start-enabled']) {
        createStyle(`
#vandaag-container .main .content-container, #vandaag-container dna-page-header {
    display: none !important;
} 

#vandaag-container .main {
    padding-top: 85px !important;
}

.container:has(#vandaag-container) {
    padding-right: 0 !important;
}
`, 'study-tools-start-overhaul')
    } else { createStyle('', 'study-tools-start-overhaul') }

    if (restyleMagister && syncedStorage['menu-beta']) {
        createStyle(`
.container {
    grid-template:
        "menu view" auto
        " . view" 1fr / auto 1fr;
}

.appbar-host {
    --overlay: hsl(from var(--st-accent-primary) h 40 calc(l - 20) / 20%);
    position: fixed;
    background-color: var(--overlay);
    backdrop-filter: blur(2px);
}

.menu-host {
    width: calc(240px + 64px);
    padding-left: 64px;
}

.menu-host.collapsed-menu {
    width: calc(64px + 64px);
}

.appbar>div>a:not(.st-metric), a.appbar-button {
    background-color: var(--overlay);
}
    
ul.main-menu {
    margin-left: 0;
    margin-right: 0;
    
    li {
            --accent: #ffffff;
        width: 100%;
        
        &.active:not(.children) {
            border-left: 2px solid var(--accent);
            background-image: linear-gradient(to right, hsl(from var(--accent) h s l / 0.2), transparent);
            
            &>a {
                margin-left: -2px;
                background-color: transparent;
            }
            
            &>a:hover {
                margin-left: -2px;
                background-color: hsl(from var(--accent) h s l / 0.1);
            }
        }

        &.children {
            &>a::after {
                right: 16px;
            }

            ul {
                margin-left: 0;

                &>li {
                    margin-left: 0 !important;

                    &>a {
                        padding-left: 48px !important;
                    }
                }
            }
        }

        a {
            height: auto;
            border-radius: 0 !important;
            margin-bottom: 0;
            padding: 10px 8px;
        }
        
        &>a:hover {
            background-color: hsl(from var(--accent) h s l / 0.15);
        }
    }

    .far::before {
        font-weight: 600;
    }

    #menu-cijfers::before {
        content: '' !important;
        font: 600 18px "Font Awesome 6 Pro" !important;
        mask: none !important;
        background-color: transparent !important;
    }
}`, 'study-tools-menu-beta')
    } else { createStyle('', 'study-tools-menu-beta') }

    if (syncedStorage['cs']) {
        createStyle(`
#cijfers-container.subtitle .main {
    padding-top: 125px !important;
}

#cijfers-container.subtitle aside {
    margin-top: -29px;
}

#cijfers-container .main div.content-container-cijfers {
    width: 100% !important;
    max-width: none !important;
}
`, 'study-tools-cs')
    } else { createStyle('', 'study-tools-cs') }

    if (syncedStorage['insufficient'] !== 'off') {
        let insufArray = []
        for (let i = 1.0; i < Number(syncedStorage['suf-threshold']) - 0.005; i += 0.1) {
            insufArray.push(parseFloat(i.toFixed(1)))
        }
        createStyle(`
        ${insufArray.map(x => `.grade.grade.grade.grade[title^="${x.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}"]`).join(',')} {
            color: var(--st-accent-warn) !important;
            font-weight: 700;
        }

        .grade.grade.grade.grade[title^="10,0"] {
            color: var(--st-accent-ok) !important;
            font-weight: 700;
        }`, 'study-tools-insuf-red')
    } else { createStyle('', 'study-tools-insuf-red') }

    if (syncedStorage['magister-picture'] === 'custom' && syncedStorage['magister-picture-source']?.length > 10) {
        createStyle(`.menu-button figure img,.photo.photo-high img{content: url("${syncedStorage['magister-picture-source']}")}`, 'study-tools-pfp')
    } else if (syncedStorage['magister-picture'] !== 'show') {
        createStyle(`.menu-button figure img,.photo.photo-high img{display: none}`, 'study-tools-pfp')
    } else { createStyle('', 'study-tools-pfp') }

    switch (syncedStorage['insufficient']) {
        case 'underline':
            createStyle(`
            .st-insufficient {
                font-weight: bold;
                text-decoration: underline var(--st-accent-warn) 2px;
                text-underline-offset: 2px;
            }`, 'study-tools-insufficient')
            break

        case 'background':
            createStyle(`
            .st-insufficient {
                font-weight: bold;
                background-color: var(--st-highlight-warn);

                &.column-type-2 {
                    background-color: var(--st-accent-warn);
                }

                &.column-underlying {
                    background-color: color-mix(in hsl, var(--st-highlight-warn) 65%, var(--st-highlight-subtle));
                }
            }`, 'study-tools-insufficient')
            break

        case 'textcolor':
            createStyle(`
            .st-insufficient {
                font-weight: bold;
                color: var(--st-accent-warn);
            }`, 'study-tools-insufficient')
            break

        default: createStyle('', 'study-tools-insufficient')
    }

    if (syncedStorage['custom-css'] || syncedStorage['custom-css2']) {
        createStyle(((syncedStorage['custom-css'] ?? '') + (syncedStorage['custom-css2'] ?? '')), 'study-tools-custom-css')

        function extractVariables(inputString) {
            const regex = /var\(--st-reference-(\w+)-([^\s)]+)\)/g
            let matches
            let result = []

            while ((matches = regex.exec(inputString)) !== null) {
                const property = matches[1]
                const selector = matches[2]?.replace(/\\+/gi, '')
                const variable = `--st-reference-${property}-${selector}`
                result.push({ variable, property, selector })
            }

            return result
        }

        updateSteps = []
        extractVariables(((syncedStorage['custom-css'] ?? '') + (syncedStorage['custom-css2'] ?? ''))).forEach(({ variable, property, selector }) => {
            document.querySelector(selector.replace(/\_/gi, ' ')).addEventListener('mouseup', update)
            updateSteps.push(() => document.querySelector(':root').style.setProperty(variable, document.querySelector(selector.replace(/\_/gi, ' '))[property === 'width' ? 'offsetWidth' : 'offsetHeight'] + 'px'))
        })
        if (getComputedStyle(document.body).getPropertyValue('--st-menu-collapse') === 'disallow') {
            updateSteps.push(() => document.querySelector('.collapsed-menu')?.classList.remove('collapsed-menu'))
            if (await awaitElement('.menu-host')) new MutationObserver(update).observe(document.querySelector('.menu-host'), { attributes: true })
        }

        let interval = setIntervalImmediately(update, 25)
        setTimeout(() => clearInterval(interval), 3000)
        window.addEventListener('resize', update)
        function update() {
            updateSteps.forEach(x => x())
        }
    } else {
        createStyle('', 'study-tools-custom-css')
    }
}

const restyleFrame = () => studytoolsReady.then(() => runModule('theme', stylePopstate))
restyleFrame()
window.addEventListener('popstate', restyleFrame)
async function stylePopstate() {
    if (syncedStorage['module-style'] === false) return
    const frame = await awaitElement?.('.view iframe', false, 4000, true)
    if (!frame) return

    const iframeStyleInject = document.querySelector('#study-tools-vars').innerHTML +
        `
${currentTheme[0] === 'dark' ? '.no-selection-container object, .no-messages-container object { opacity: .75; filter: invert(1) hue-rotate(180deg) contrast(.86); }' : ''}

*, html, body, :root, :host, html *, body *, :root *, :host * {
    --dna-primary: var(--st-accent-primary) !important;
    --primary: var(--st-accent-primary) !important;
    --background: var(--st-background-secondary) !important;
    --title-color: var(--st-foreground-accent) !important;
    --title-font: var(--st-font-hero) !important;
    --separator-color: var(--st-foreground-accent) !important;
    --dna-background: var(--st-background-primary) !important;
    --dna-text-color-dark: var(--st-foreground-primary) !important;
    --dna-control-border: var(--st-border-color) !important;
    --backdrop-dark: var(--st-background-overlay) !important;
    --backdrop-light: var(--st-background-overlay) !important;
}

body, .nieuw-bericht-container, .header, cdk-virtual-scroll-viewport .cdk-virtual-scroll-content-wrapper {
    background-color: transparent !important;
    color: var(--st-foreground-primary);
}

app-bericht-details, .dna-cell, .dna-header-cell, .dna-footer-cell {
    background-color: var(--st-background-secondary) !important;
    border-color: var(--st-border-color) !important;
}

app-bericht-details, html:root body dna-search-input {
    border-radius: var(--st-border-radius) !important;
}

.dna-header-cell {
    background-color: var(--st-background-tertiary) !important;
    border-color: var(--st-border-color) !important;
}

dna-button-group, dna-button, :host, :host([default]), ::slotted(a[href]), dna-breadcrumbs > dna-breadcrumb > a {
    --primary: var(--st-foreground-accent) !important;
    --title-color: var(--st-foreground-accent);
    --title-font: var(--st-font-hero);
    --color: var(--st-foreground-accent);
    --background: var(--st-foreground-accent);
    --dna-text-color: var(--st-foreground-accent);
    --separator-color: var(--st-foreground-accent) !important;
    --background-secondary: var(--st-foreground-accent);
    --radius: var(--st-border-radius);
}

.separator, dna-breadcrumbs .separator, dna-breadcrumbs .separator svg, .separator svg.svg-inline--fa.fa-w-10, .svg-inline--fa.fa-w-10 {
    color: var(--st-foreground-accent) !important;
    fill: var(--st-foreground-accent) !important;
}

dna-button[fill=solid] {
    --color: var(--st-contrast-accent) !important;
    --background: var(--st-accent-primary) !important;
    border-color: var(--st-accent-primary) !important;
}

dna-button[fill=outline] {
    --color: var(--st-foreground-primary) !important;
    --background: transparent !important;
    border: 1px solid var(--st-accent-primary) !important;
}

html:root body dna-breadcrumbs, html:root body .action-buttons, .action-buttons * {
    --dna-primary: var(--st-foreground-accent) !important;
    --color: var(--st-foreground-accent) !important;
    --primary: var(--st-foreground-accent) !important;
}

html:root body dna-search-input, html:root body dna-card, html:root body app-logbook-item {
    --background: var(--st-background-secondary) !important;
    --border-color: var(--st-border-color) !important;
}

html:root body dna-card, html:root body dna-card *, html:root body app-logbook-item {
    color: var(--st-foreground-primary) !important;
}

.bericht-item, .dna-tree, .dna-tree-node, .dna-input-group, .dna-text-input, dna-editor, .dna-editor {
    background-color: var(--st-background-secondary) !important;
    color: var(--st-foreground-primary);
    border-color: var(--st-border-color) !important;
}

.container, .folders-container, #berichtenlijst, app-bericht-list, dna-file-preview, .recipients {
    border-color: var(--st-border-color) !important;
}

.dna-tree, .dna-tree-node, .folderName-container, .folderName-container * {
    background-color: transparent !important;
    color: var(--st-foreground-primary) !important;
}

.dna-tree-selectable .dna-tree-node-wrapper:hover, .dna-tree-selectable .dna-tree-node-selected, .dna-tree-selectable .dna-tree-node-selected:hover, .bericht-item.active, .bericht-item:hover {
    background-color: var(--st-highlight-primary) !important;
    color: var(--st-foreground-primary) !important;
}

h2 {
    color: var(--st-foreground-primary) !important;
}

.bijlagen a {
    color: var(--st-foreground-accent) !important;
}
            `

    let interval = setIntervalImmediately(async () => {
        if (!frame) {
            frame = await awaitElement('.view iframe', false, 500, true)
        }
        if (!(frame?.contentDocument?.head || frame?.contentDocument?.querySelector('head'))) {
            frame.classList.remove('st-approve')
            return
        }
        if (!frame.contentDocument.querySelector('#study-tools-iframe-style-inject')) {
            element('style', 'study-tools-iframe-style-inject', frame.contentDocument.head || frame.contentDocument.querySelector('head'), { innerHTML: iframeStyleInject })
            frame.classList.add('st-approve')
        }
    }, 50)
    setTimeout(() => clearInterval(interval), 5000)
}

async function handleSpecialTheme(type, customCss, customTheme, customColor) {
    if ((await getFromStorage('no-special-decorations', 'session') ?? '') === type) return
    const decoration = createStyle(customCss ||
        `nav.menu.ng-scope {
            background-image: url("https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/decorations/${type}.svg");
            background-size: 240px 480px;
            background-position: bottom center;
            background-repeat: no-repeat;
        }`, `st-special-decoration`)
    if (customTheme && customColor) applyStyles(true, customTheme, customColor)
    const disableButton = element('button', 'st-decoration-disable', document.body, { class: 'st-button text', innerText: "Speciaal thema..." })
    disableButton.addEventListener('click', () => {
        if (document.querySelector('.st-dialog')) return
        notify('dialog', `Magister ziet er vandaag anders uit vanwege een speciale gelegenheid ('${type}').\n\nJe kunt dit speciale thema uitschakelen. Hierna verschijnt het niet meer totdat je je browser opnieuw opent.`, [{
            innerText: "Thema uitschakelen", callback: () => {
                decoration.remove()
                applyStyles(true)
                disableButton.remove()
                saveToStorage('no-special-decorations', type, 'session')
                if (Math.random() < 0.3) notify('snackbar', `Oké ${type === 'christmas' ? 'grinch' : 'loser'}`)
                document.querySelector('.st-dialog-dismiss').click()
            }, 'data-icon': ''
        }], null, { closeIcon: '', closeText: "Thema behouden", primary: true })
    })
}
await Promise.all([studytoolsReady, studytoolsShim.domReady()]);
if (location.hostname === 'accounts.magister.net') {
if (location.pathname.toLowerCase().startsWith('/account/login')) {
runModule('login', login);

async function login() {
    chrome.runtime.sendMessage({ action: 'popstateDetected' });

    const footerNew = (await awaitElement('.app-container')).createChildElement('footer', {
        style: 'position: absolute; bottom: 0; left: 0; translate: 0 !important; width: 100%;'
    });
    footerNew.createChildElement('a', {
        innerText: "Study Tools",
        style: 'font-weight: bold; cursor: pointer;',
        href: ''
    })
    const footerNotice = footerNew.createChildElement('a', {
        innerText: "Automatisch inloggen ingeschakeld",
        title: "Meer informatie over automatisch inloggen",
        style: 'cursor: pointer;',
        href: ''
    })

    let autoLoginDisclaimer = "Study Tools is actief en er wordt een poging gedaan om automatisch in te loggen. \n\nControleer je instellingen als het inloggen niet slaagt."
    footerNew.addEventListener('click', (event) => {
        event.preventDefault()
        notify('dialog', autoLoginDisclaimer, [{
            innerText: "Instellingen",
            primary: true,
            onclick: () => chrome.runtime.sendMessage({ action: 'openOptions', data: 'tab=login' }),
        }])
    });

    if (!syncedStorage['magisterLogin-enabled'] || !syncedStorage['magisterLogin-username']) {
        footerNotice.innerText = "Automatisch inloggen uitgeschakeld";
        autoLoginDisclaimer = "Study Tools is actief, maar automatisch inloggen is nog niet ingesteld. \n\nGebruik onderstaande knop om de instellingen te openen.";
        return;
    }

    const forceLogoutTimestamp = await getFromStorage('force-logout', 'local')
    if (forceLogoutTimestamp && Math.abs(new Date().getTime() - forceLogoutTimestamp) <= 30000) {
        footerNotice.innerText = "Automatisch inloggen gepauzeerd";
        autoLoginDisclaimer = "Study Tools is actief, maar automatisch inloggen is tijdelijk gepauzeerd omdat je handmatig hebt uitgelogd. \n\nDe volgende keer zal er weer automatisch worden ingelogd.";
        return;
    }

    const usernameInput = await awaitElement('#username');
    usernameInput.value = syncedStorage['magisterLogin-username'];
    usernameInput.dispatchEvent(new Event('input'));

    const usernameSubmit = await awaitElement('#username_submit');
    usernameSubmit.click();
}
}
return;
}
if (!location.pathname.startsWith('/magister/')) return;
chrome.runtime.sendMessage({ action: 'popstateDetected' }) // Revive the service worker

// Run when the extension and page are loaded
runModule('menu', main)
async function main() {
    runModule('announcements', handleAnnouncements);

    const todayDate = new Date(new Date().setHours(0, 0, 0, 0))

    let appbar = await awaitElement('.appbar'),
        logos = await awaitElement('img.logo-expanded, img.logo-collapsed', true)

    let shortcuts = Object.values(syncedStorage.shortcuts),
        spacer = await awaitElement('.appbar>.spacer'),
        mappedHotkeys = {}

    // Change Vandaag to Start in appbar
    if (syncedStorage['start-enabled']) {
        let vandaagText = await awaitElement('a#menu-vandaag span')
        vandaagText.innerText = "Start"
        if (Math.random() < 0.009) createStyle(`.fa-home:before { content: '' !important; }`)
        if (Math.random() < 0.004) vandaagText.innerText = "Eind"
    }

    document.querySelector('.menu-footer > a > span').innerText = i18n('Inklappen')

    // Appbar metrics
    let appbarMetrics = element('div', 'st-appbar-metrics', appbar)
    if (spacer) spacer.before(appbarMetrics)
    else appbar.prepend(appbarMetrics)

    // Week number indicator
    if (syncedStorage['magister-appbar-week']) {
        let appbarWeek = element('a', 'st-appbar-week', appbarMetrics, { class: 'st-metric', 'data-description': i18n('dates.week'), innerText: new Date().getWeek(), href: '#/vandaag' })
        appbarWeek.addEventListener('click', async () => {
            let weekSel = await awaitElement('#st-start-today-view>button')
            if (weekSel) weekSel.click()
        })
    }

    // Custom shortcuts
    shortcuts.slice().reverse().forEach((shortcut, i, a) => {
        let url = shortcut.href.startsWith('https://') ? shortcut.href : `https://${shortcut.href}`
        url = url.replace('$SCHOOLNAAM', window.location.hostname.split('.')[0])
        saveToStorage('schoolName', window.location.hostname.split('.')[0], 'local')
        let shortcutDiv = element('div', `st-shortcut-${i}`, appbar, { class: 'menu-button' }),
            shortcutA = element('a', `st-shortcut-${i}-a`, shortcutDiv, { href: url, target: '_blank', }),
            shortcutI = element('i', `st-shortcut-${i}-i`, shortcutA, { class: 'st-shortcut-icon', innerText: shortcut.icon }),
            shortcutSpan = element('span', null, shortcutA, { innerText: url.replace('https://', '').split('/')?.[0] || "Ongeldige URL" })

        if (spacer) spacer.after(shortcutDiv)
    })

    // Handle forced logout
    let userMenuLink = await awaitElement('#user-menu')
    userMenuLink.addEventListener('click', async () => {
        let logoutLink = await awaitElement('#log-off')
        logoutLink?.addEventListener('click', async () => {
            await saveToStorage('force-logout', new Date().getTime(), 'local')
        })
    })

    // Easter egg
    if (Math.random() < 0.004) /* 0,6% */ setTimeout(() => logos.forEach(e => e.classList.add('dvd-screensaver')), 2000)
    if (Math.random() < 0.006) /* 0,8% */ setTimeout(() => createStyle(`:root{--mg-logo-expanded:url('https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/logo_mogister.svg')}`), 2000)
    if (Math.random() < 0.008) /* 1,0% */ notify('snackbar', "Bedankt voor het gebruiken van Study Tools 💚")
    if (Math.random() < 0.0002) /* 0,02% */ notify('snackbar', "Dit is zeldzaam. En niemand zal je geloven. Groetjes, Quinten")
    if (Math.random() < 0.003) /* 0,4% */ setTimeout(() => {
        const amogus = element('img', 'st-amogus', document.body, {
            src: 'https://static.wikia.nocookie.net/fnaf-tower-defense/images/7/77/Among-us-red-png-01.png', style: `position: absolute; bottom: 0; left: 20px; height: 32px; animation: 1000ms peekInLeft; z-index: 9000;`
        })
        amogus.addEventListener('click', () => {
            var audio = new Audio('https://www.myinstants.com/media/sounds/among-us-roundstart.mp3')
            audio.play()
        })
    }, 2000)
    if (
        ((new Date(new Date().getFullYear(), 11, 5) - new Date()) / 86400000 < 7) /* Between November 28th and December 5th */
        && ((new Date(new Date().getFullYear(), 11, 5) - new Date()) / 86400000 > 0)
        && Math.random() < (-0.25 * ((new Date(new Date().getFullYear(), 11, 5) - new Date()) / 86400000) + 1) /* Probability correlating to time until December 5th */
    ) {
        const mijter = element('img', 'st-mijter', document.body, {
            src: 'https://i.imgur.com/2NSn0gh.png', style: `position: absolute; top: 20px; left: 82px; height: 24px; z-index: 100;`
        })
        mijter.addEventListener('click', () => {
            mijter.remove()
        })
    }

    // Birthday party mode!
    const accountInfo = await magisterApi.accountInfo(),
        dateOfBirth = new Date(new Date(accountInfo?.Persoon?.Geboortedatum)?.setHours(0, 0, 0, 0)),
        birthday = new Date(new Date(dateOfBirth).setYear(now.getFullYear())),
        firstName = accountInfo?.Persoon?.Roepnaam || accountInfo?.Persoon?.OfficieleVoornamen,
        isBirthdayToday = birthday.isToday(),
        isBirthdayYesterday = todayDate.getDay() === 1 && birthday.isYesterday(),
        isBirthdayTomorrow = todayDate.getDay() === 5 && birthday.isTomorrow()

    if (isBirthdayToday || isBirthdayYesterday || isBirthdayTomorrow) {
        createStyle(`
        .menu-host, .appbar-host {
            animation: rainbow 5s linear 0s 3, red-accent 500ms 15s both;
        }

        @keyframes red-accent {
            from {
                --st-accent-primary: hsl(0, 50%, 60%);
                --st-accent-secondary: hsl(0, 50%, 55%);
            }
        }`, 'st-party-mode')
        if (isBirthdayTomorrow)
            notify('snackbar', `Alvast van harte gefeliciteerd met je verjaardag, ${firstName}!`, null, 15000)
        else if (isBirthdayYesterday)
            notify('snackbar', `Nog van harte gefeliciteerd met je verjaardag, ${firstName}!`, null, 15000)
        else if (isBirthdayToday)
            notify('snackbar', `Van harte gefeliciteerd met je verjaardag, ${firstName}!`, null, 15000)
    }

    await replaceMenuItemNames()
    if (syncedStorage['hotkeys-enabled']) handleHotkeys()

    async function replaceMenuItemNames() {
        return new Promise(async resolve => {
            const hotkeyMap = {
                "start": "s",
                "agenda": "a",
                "lijst": "j",
                "vandaag": "v",
                "inzicht": "h",
                "afwezigheid": "z",
                "cijfers": "c",
                "examen": "x",
                "logboeken": "g",
                "toetsen": "t",
                "opp": "p",
                "bronnen": "r",
                "studiewijzers": "w",
                "opdrachten": "o",
                "profiel": "f",
                "portfoliodocumenten": "d",
                "beoordeelde producten": "e",
                "activiteiten": "i",
                "leermiddelen": "l",
                "bestellen": "n",
                "berichten": "b"
            }
            const menuItems = await awaitElement('.main-menu a span, .main-menu .popup-menu a, #menu-berichten-new>span', true)
            for (const menuItem of menuItems) {
                const newItemName = i18n(`views.${menuItem.innerText}`, {}, false, true) || menuItem.innerText
                const hotkey = hotkeyMap[menuItem.innerText.toLowerCase()]
                if (!hotkey || mappedHotkeys[hotkey]) {
                    menuItem.innerHTML = newItemName
                } else if (newItemName.toLowerCase().includes(hotkey)) {
                    if (newItemName.replace(hotkey.toUpperCase(), `<u>${hotkey.toUpperCase()}</u>`) !== newItemName)
                        menuItem.innerHTML = newItemName.replace(hotkey.toUpperCase(), `<u>${hotkey.toUpperCase()}</u>`)
                    else
                        menuItem.innerHTML = newItemName.replace(hotkey, `<u>${hotkey}</u>`)
                    menuItem.title = i18n('hotkeyTooltip', { key: hotkey.toUpperCase() })
                    mappedHotkeys[hotkey] = menuItem
                } else {
                    menuItem.innerHTML = `${newItemName}<u class="extra">${hotkey.toUpperCase()}</u>`
                    menuItem.title = i18n('hotkeyTooltip', { key: hotkey.toUpperCase() })
                    mappedHotkeys[hotkey] = menuItem
                }
            }
            resolve()
        })
    }

    function handleHotkeys() {
        const container = document.querySelector('.container')
        document.addEventListener('keydown', (event) => {
            if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return
            if (event.shiftKey || event.ctrlKey || event.metaKey) return
            if (event.altKey) {
                container.dataset.hotkeysVisible = true
                document.addEventListener('mousedown', () => {
                    container.dataset.hotkeysVisible = false
                }, { once: true })
                window.addEventListener('blur', () => {
                    container.dataset.hotkeysVisible = false
                }, { once: true })
            }
            if (container.dataset.hotkeysVisible === 'true') {
                event.preventDefault()
                if (mappedHotkeys[event.key.toLowerCase()]) {
                    mappedHotkeys[event.key.toLowerCase()].click()
                    container.dataset.hotkeysVisible = false
                }
            }
        })
    }
}

async function handleAnnouncements() {
    const announcements = await (await fetch(`https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/announcements.json`)).json();

    announcements
        .filter(announcement => announcement.type === 'snackbar' || announcement.type === 'dialog')
        .forEach(async announcement => {
            if (await isAnnouncementValid(announcement)) {
                notify(announcement.type || 'snackbar', announcement.body, announcement.buttons, announcement.duration || 10000)
                if (announcement.showOnceId) setTimeout(() => {
                    saveToStorage(`announcement-${announcement.showOnceId}`, true, 'local')
                }, 5000)
            }
        })
}

function isAnnouncementValid(announcement) {
    return new Promise(async (resolve, reject) => {
        let now = new Date()
        if (!!announcement.requiredSettings && !announcement.requiredSettings.every(setting => syncedStorage[setting])) resolve(false)
        if (!!announcement.onlyForStudents && !announcement.onlyForStudents.includes((await awaitElement('.menu-button figure img')).getAttribute('alt'))) resolve(false)
        if (!!announcement.onlyForSchools && !announcement.onlyForSchools.includes(await getFromStorage('schoolName', 'local')) && !announcement.onlyForSchools.includes('studentname')) resolve(false)
        if (!!announcement.dateStart && (new Date(announcement.dateStart) > now)) resolve(false)
        if (!!announcement.dateEnd && (new Date(announcement.dateEnd) < now)) resolve(false)
        if (!!announcement.onlyOnWeekdays && !announcement.onlyOnWeekdays.includes(now.getDay())) resolve(false)
        if (!!announcement.onlyBeforeTime && (new Date(`${now.toDateString()} ${announcement.onlyBeforeTime}`) < now)) resolve(false)
        if (!!announcement.onlyAfterTime && (new Date(`${now.toDateString()} ${announcement.onlyAfterTime}`) > now)) resolve(false)
        if (!!announcement.showOnceId && (await getFromStorage(`announcement-${announcement.showOnceId}`, 'local') || false)) resolve(false)

        resolve(true)
    })
}

// TODO: ugly code
// Output eggs
fetch(`https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/eggs.json`)
    .then(response => {
        if (!response.ok) return
        response.json()
            .then(data => {
                eggs = data
            })
    })
    .catch(error => console.warn('[StudyTools] eggs.json failed', error))

// Run at start and when the URL changes
runModule('menu', mainPopstate)
window.addEventListener('popstate', () => runModule('menu', mainPopstate))
async function mainPopstate() {
    chrome.runtime.sendMessage({ action: 'popstateDetected' }) // Re-awaken the service worker

    element('meta', `st-${chrome.runtime.id.replace(/[^a-zA-Z0-9-_ ]/g, '')}`, document.head)
    setTimeout(upgradeAssistant, 200)

    document.querySelectorAll('*[id^="st-"][id$="-ghost"], *[id^="st-start"], *[id^="st-sg"], .k-animation-container, .st-tooltip').forEach(e => {
        e.remove()
    })
    document.querySelectorAll('.st-overlay').forEach(e => { if (e.open) e.close?.() })

    setTimeout(async () => {
        const header = await awaitElement('dna-page-header', false, 1000, true)
        if (header) {
            const title = header.shadowRoot.querySelector('div.container div.title')
            if (!(title?.innerText?.length > 1)) return
            title.innerText = i18n(`views.${title.innerText}`, {}, false, true) || title.innerText
        }

        const breadcrumbs = await awaitElement('dna-breadcrumb', true, 1000, true)
        if (breadcrumbs?.length > 0) {
            breadcrumbs.forEach(e => {
                const title = e
                if (!(title?.innerText?.length > 1)) return
                title.innerHTML = title.innerHTML.replace(title.innerText, i18n(`views.${title.innerText}`, {}, false, true) || title.innerText)
            })
        }

        let frame = await awaitElement('.view iframe', false, 1000, true)
        if (frame) {
            let interval = setIntervalImmediately(async () => {
                if (!frame?.contentDocument) {
                    frame = (await awaitElement('.view iframe', false, 500, true))
                    return
                }
                const header = frame.contentDocument.querySelector('dna-page-header')
                if (header) {
                    const title = header.shadowRoot.querySelector('div.container div.title')
                    title.innerText = i18n(`views.${title.innerText}`, {}, false, true) || title.innerText
                }
            }, 50)
            setTimeout(() => clearInterval(interval), 5000)
        }
    }, 100)

    if (new Date().getMonth() === 3 && new Date().getDate() === 1) {
        const allMenuItems = await awaitElement('ul.main-menu>li', true)
        const children = [...allMenuItems]
        children.sort(() => 0.5 - Math.random())
        children.forEach(async (child) => {
            (await awaitElement('ul.main-menu')).appendChild(child)
        })
    }
}

// The upgrade assistant ensures no two versions are installed at the same time, on top of offering an upgrade from the Edge Add-Ons version to the Chrome Web Store version
async function upgradeAssistant() {
    const otherExtensionInstances = [...document.querySelectorAll(`meta[id^="st-"]:not(#st-${chrome.runtime.id.replace(/[^a-zA-Z0-9-_ ]/g, '')})`)].map(e => e.id.split('-')[1])

    if (otherExtensionInstances.length > 0) console.info('This instance:', chrome.runtime.id, 'Other instances:', otherExtensionInstances)

    if (chrome.runtime.id === 'ohhafpjdnbhihibepefpcmnnodaodajc' && otherExtensionInstances.includes('hacjodpccmeoocakiahjfndppdeallak')) { // This is Edge Add-Ons version, detected Chrome Web Store version
        element('meta', `copy-settings-sync`, document.head, { innerText: JSON.stringify(await chrome.storage.sync.get()) })
        element('meta', `copy-settings-local`, document.head, { innerText: JSON.stringify(await chrome.storage.local.get()) })
        setTimeout(() => {
            if (document.querySelector('meta#copy-settings-success')) {
                notify('dialog', "De nieuwe extensie is geïnstalleerd en je instellingen zijn overgezet.\n\nKlik alsjeblieft op 'Voltooien' om de oude extensie te verwijderen.", [{
                    innerText: "Voltooien", primary: true, callback: () => {
                        chrome.runtime.sendMessage({ action: 'uninstallSelf' })
                        window.location.reload()
                    }
                }], null, { allowClose: false })
            }
        }, 500)
    } else if (chrome.runtime.id === 'ohhafpjdnbhihibepefpcmnnodaodajc') {
        notify('dialog', "Deze versie van Study Tools is verouderd. Binnenkort werkt deze niet meer.\n\nKlik op 'Upgraden' en installeer de extensie.\n\nVernieuw daarna deze pagina.", [{ innerText: "Upgraden", primary: true, href: 'https://chromewebstore.google.com/detail/study-tools-voor-magister/hacjodpccmeoocakiahjfndppdeallak?hl=nl-NL' }, { innerText: "Ondersteuning", href: 'mailto:quinten@althues.nl' }])
    } else if (chrome.runtime.id === 'hacjodpccmeoocakiahjfndppdeallak' && otherExtensionInstances.includes('ohhafpjdnbhihibepefpcmnnodaodajc')) { // This is Chrome Web Store version, detected Edge Add-Ons version
        setTimeout(async () => {
            newSyncedStorage = JSON.parse(document.querySelector('meta#copy-settings-sync')?.innerText)
            newLocalStorage = JSON.parse(document.querySelector('meta#copy-settings-local')?.innerText)
            await chrome.storage.sync.set(newSyncedStorage)
            await chrome.storage.local.set(newLocalStorage)
            initialiseStorage();
            element('meta', 'copy-settings-success', document.head)
        }, 250)
    } else if (otherExtensionInstances.length > 0) {
        notify('dialog', `Er zijn meerdere versies van Study Tools actief. Dit kan problemen veroorzaken!\n\nDeactiveer ${otherExtensionInstances.length === 1 ? 'één' : otherExtensionInstances.length} instantie van Study Tools via het extensiemenu.\n\nVernieuw daarna de pagina.`, [], null, { allowClose: false })
    }
}


function parseSubject(string, enabled, subjects) {
    return new Promise(async (resolve, reject) => {
        if (!enabled) resolve({ subjectAlias: '', subjectName: '', stringBefore: string, stringAfter: '', success: false })
        subjects.forEach(subjectEntry => {
            testArray = `${subjectEntry.name},${subjectEntry.aliases} `.split(',')
            testArray.forEach(testString => {
                testString = testString.toLowerCase().trim()
                if ((new RegExp(`^(${testString})$|^(${testString})[^a-z]|[^a-z](${testString})$|[^a-z](${testString})[^a-z]`, 'i')).test(string)) {
                    let stringBefore = string.replace(new RegExp(`(${testString})`, 'i'), '%%').split('%%')[0],
                        stringAfter = string.replace(new RegExp(`(${testString})`, 'i'), '%%').split('%%')[1]
                    resolve({ subjectAlias: testString, subjectName: subjectEntry.name, stringBefore, stringAfter, success: true })
                }
            })
        })
        resolve({ subjectAlias: '', subjectName: '', stringBefore: string, stringAfter: '', success: false })
    })
}

function formatKey(string) {
    if (!string) return string
    if (string === ' ') return "Spatie"
    return string.charAt(0).toUpperCase() + string.slice(1)
}

function calculateMean(values = [], weights = []) {
    let result = values.map((value, i) => {
        let weight = weights[i] ?? 1,
            sum = value * weight
        return [sum, weight]
    }).reduce((p, c) => {
        return [p[0] + c[0], p[1] + c[1]]
    }, [0, 0])
    return (result[0] / result[1])
}

function calculateMedian(values = []) {
    let sortedValues = [...values].sort()
    var half = Math.floor(sortedValues.length / 2)
    if (sortedValues.length % 2) return sortedValues[half]
    return (sortedValues[half - 1] + sortedValues[half]) / 2.0
}

function calculateMode(values = []) {
    if (values.length === 0) return { modes: [], occurrences: 0 }

    let frequencyMap = {}
    values.forEach(value => {
        frequencyMap[value] ??= 0
        frequencyMap[value]++
    })

    let maxOccurrences = 0
    let modes = []

    Object.entries(frequencyMap).forEach(([value, occurrences]) => {
        if (occurrences > maxOccurrences) {
            maxOccurrences = occurrences
            modes = [Number(value)]
        } else if (occurrences === maxOccurrences) {
            modes.push(Number(value))
        }
    })

    if (modes.length >= 1 && modes.length <= 2) return { modes, occurrences: maxOccurrences }
    else return { modes: [], occurrences: 0 }

}

function calculateVariance(values = []) {
    const average = calculateMean(values)
    const squareDiffs = values.map((value) => {
        const diff = value - average
        return diff * diff
    })
    const variance = calculateMean(squareDiffs)
    return variance
}

function calculateStandardDeviation(values = []) {
    const variance = calculateVariance(values)
    return Math.sqrt(variance)
}
let persistedScheduleView = localStorage['start-schedule-persisted-view'], persistedScheduleDate;

class Schedule {
    element;
    days = {};
    #body;
    #header;
    headerControls = {};
    #progressBar;

    #hourHeight = 110;
    get hourHeight() { return this.#hourHeight; }
    set hourHeight(newHeight) {
        const newScroll = this.#body.scrollTop / this.#hourHeight * newHeight;
        this.#hourHeight = Math.min(Math.max(45, newHeight), 450);
        this.element.style.setProperty('--hour-height', `${newHeight}px`);
        this.#body.scrollTop = newScroll;
        localStorage['start-hour-height'] = newHeight;
        // saveToStorage('start-hour-height', newHeight, 'local');
    }

    set scheduleView(newView) {
        switch (newView) {
            case 'workweek': this.scheduleSize = 5; this.snapToMonday = true; break;
            case 'week': this.scheduleSize = 7; this.snapToMonday = true; break;
            case 'day': this.scheduleSize = 1; this.snapToMonday = false; break;
            default: this.scheduleSize = parseInt(newView.replace('day', '')); this.snapToMonday = false; break;
        };
        persistedScheduleView = newView;
        if (syncedStorage['start-schedule-view-persist']) localStorage['start-schedule-persisted-view'] = newView;
    }
    get scheduleView() {
        if (this.#snapToMonday && this.#scheduleSize === 5) return 'workweek';
        if (this.#snapToMonday) return 'week';
        if (this.#scheduleSize === 1) return 'day';
        return `${this.#scheduleSize}day`;
    }

    #scheduleSize = 1;
    get scheduleSize() { return this.#scheduleSize; }
    set scheduleSize(newSize) {
        this.#scheduleSize = Math.min(Math.max(1, newSize), 7);
        this.element.style.setProperty('--size', this.#scheduleSize.toString());
        this.scheduleDate = this.scheduleDate;
    }

    #snapToMonday = false;
    get snapToMonday() { return this.#snapToMonday; }
    set snapToMonday(newSetting) {
        this.#snapToMonday = newSetting;
        this.scheduleDate = this.scheduleDate;
    }

    #scheduleDate = dates.today;
    get scheduleDate() { return this.#scheduleDate; }
    set scheduleDate(newDate) {
        this.#scheduleDate = midnight(newDate);
        this.scheduleRange = { start: midnight(this.#scheduleDate), end: midnight(this.#scheduleDate, this.#scheduleSize - 1) };
        persistedScheduleDate = this.#scheduleDate;
    }

    #scheduleRange = { start: this.#scheduleDate, end: this.#scheduleDate };
    get scheduleRange() { return this.#scheduleRange; }
    set scheduleRange(newRange) {
        if (this.#progressBar?.dataset.visible === 'true') return; // Prevent changing the schedule range while events are being fetched, to avoid race conditions

        if (this.#snapToMonday) {
            while (newRange.start.getDay() !== 1) {
                newRange.start.setDate(newRange.start.getDate() - 1);
                newRange.end.setDate(newRange.end.getDate() - 1);
            }
        }

        (async () => {
            // If any of the days in newRange don't have a corresponding entry in this.days, extend the schedule range to include the whole week.
            for (let d = new Date(newRange.start); d <= newRange.end; d.setDate(d.getDate() + 1)) {
                if (!this.days[d.toISOString()]) {
                    await this.#fetchAndAppendEvents(newRange.start.previousMonday());
                }
            }

            this.#scheduleRange = newRange;

            await this.#updateDayColumns();
            this.#updateHeaderStrip();
        })();
    }

    constructor(parentElement, hourHeight) {
        this.#hourHeight = hourHeight;
        this.element = createElement('div', parentElement, {
            id: 'st-sch',
            class: listViewEnabled ? 'list-view' : '',
            style: {
                '--hour-height': `${hourHeight}px`,
                '--size': this.#scheduleSize
            },
        });
        this.#initialise();
    }

    async #initialise() {
        this.#progressBar = createElement('div', this.element, { id: 'st-sch-progress', class: 'st-progress-bar' });
        createElement('div', this.#progressBar, { class: 'st-progress-bar-value indeterminate' });

        this.#header = element('div', 'st-start-header', this.element);

        this.#body = this.element.createChildElement('div', { id: 'st-sch-body' });
        this.#body.scrollTop = 8.25 * this.hourHeight; // Scroll to 8:00

        await this.#fetchAndAppendEvents(dates.lastMonday);

        await this.#updateDayColumns();
        await this.#createHeaderStrip();
        this.#updateHeaderStrip();

        if (persistedScheduleDate) this.scheduleDate = persistedScheduleDate;
        if (persistedScheduleView) this.scheduleView = persistedScheduleView;

        if (!persistedScheduleDate && !persistedScheduleView && showNextDaySetting) {
            let nextDayWithEvents = Object.values(this.days).find(day => day.hasFutureEvents);
            if (nextDayWithEvents && !nextDayWithEvents.isToday) {
                this.scheduleDate = nextDayWithEvents.date;
                notify('snackbar',
                    i18n('toasts.jumpedToDate', { date: this.scheduleDate.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }) })
                    + (this.scheduleDate.isTomorrow() ? ` (${i18n('dates.tomorrow')})` : ''),
                );
            }
        }

    }

    /** Clear all cached elements with keys containing 'event' */
    async refresh() {
        Object.keys(magisterApi.cache).forEach(key => {
            if (['event', 'kwt', 'electives'].some(type => key.includes(type))) delete magisterApi.cache[key];
        });

        this.redraw();
    }

    /** Clear the state and completely redraw the schedule */
    async redraw() {
        this.days = {};
        this.#body.querySelectorAll('.st-sch-day-body').forEach(day => day.remove());
        this.#header.querySelectorAll('.st-sch-day-head').forEach(day => day.remove());
        await this.#fetchAndAppendEvents(this.scheduleRange.start.previousMonday());
        this.#updateDayColumns();
    }

    #fetchAndAppendEvents(date) {
        return new Promise(async (resolve, _) => {
            const dateStart = midnight(date);
            const dateEnd = midnight(date, 7);

            this.#progressBar.dataset.visible = true;

            let events = await magisterApi.events(dateStart, dateEnd);

            await magisterApi.updateAccountInfo();
            let electives =
                (magisterApi.calendarFeatures?.isAdditionalAppointmentsEnabled && syncedStorage['additional-appointments'])
                    ? await magisterApi.electives(dateStart, dateEnd)
                    : [];

            const dayCount = Math.round((dateEnd.getTime() - dateStart.getTime()) / (1000 * 60 * 60 * 24));
            
            for (let i = 0; i <= dayCount; i++) {
                const date = midnight(dateStart, i);
                if (Object.values(this.days).some(day => day.date.getTime() === date.getTime())) continue;

                const eventsOfDay = events.filter(event => {
                    const startDate = new Date(event.Start);
                    return startDate >= date && startDate < midnight(date, 1);
                });

                const aaOfDay = electives
                    .filter(appointment => {
                        const startDate = new Date(appointment.start);
                        return startDate >= date && startDate < midnight(date, 1);
                    })
                    .sort((a, b) => {
                        const statusOrder = { 'accepted': 0, 'tentative': 1, 'declined': 2 };
                        const getStatus = (appointment) => appointment.participants.find(p => p.type === 'pupil' && !p.isOrganizer)?.status;
                        const statusA = statusOrder[getStatus(a)] ?? 1;
                        const statusB = statusOrder[getStatus(b)] ?? 1;
                        return statusA - statusB;
                    });

                if (i === dayCount && eventsOfDay.length < 1) break;
                if (this.days[date.toISOString()] || this.#header.querySelector(`#st-sch-day-body-${date.getTime()}`)) continue;
                this.days[date.toISOString()] = new ScheduleDay(date, eventsOfDay, aaOfDay, this.#body, this.#header);
            }

            this.#progressBar.dataset.visible = false;
            resolve();
        });
    }

    #updateDayColumns() {
        return new Promise(async (resolve, _) => {
            let difference = this.#scheduleDate.getTime() - new Date(this.element.dataset.date).getTime();

            for (const day of Object.values(this.days)) {
                // If the column should be shown, populate it with events
                if ((!day.rendered) && this.positionInRange(day.date) > -1) await day.drawContents();

                setTimeout(() => {
                    day.body.dataset.visible = this.positionInRange(day.date) > -1;
                    day.body.style.setProperty('--index', this.positionInRange(day.date));
                    day.head.dataset.visible = this.positionInRange(day.date) > -1;
                    day.head.style.setProperty('--index', this.positionInRange(day.date));
                }, difference !== 0 ? 60 : 0);
            }

            // Update the scheduleWrapper's navigate attribute to trigger the CSS animation
            this.#body.dataset.navigate = 'still';
            setTimeout(() => {
                this.#body.dataset.navigate = difference > 0 ? 'forwards' : difference < 0 ? 'backwards' : 'still';
                this.element.dataset.size = this.#scheduleSize.toString();
                this.element.dataset.date = this.#scheduleDate.toISOString();

                resolve();
            }, difference !== 0 ? 5 : 0);
        });
    }

    positionInRange(date) {
        if (date >= this.#scheduleRange.start && date <= this.#scheduleRange.end) {
            return Math.round((date.getTime() - this.#scheduleRange.start.getTime()) / 86400000);
        } else return -1;
    }

    #createHeaderStrip() {
        return new Promise((resolve, _) => {
            let headerStrip = this.#header.createChildElement('div', { id: 'st-start-header-strip' });

            let headerTextWrapper = headerStrip.createChildElement('button', {
                id: 'st-start-header-text-wrapper',
                title: i18n('selectDate'),
            });
            headerTextWrapper.addEventListener('click', () => {
                const dialog = new Dialog({ closeText: i18n('done'), closeIcon: '' });
                dialog.body.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('selectDate') });
                const input = dialog.body.createChildElement('input', {
                    class: 'st-input',
                    type: 'date',
                    value: `${this.scheduleDate.getFullYear()}-${String(this.scheduleDate.getMonth() + 1).padStart(2, '0')}-${String(this.scheduleDate.getDate()).padStart(2, '0')}`,
                });
                dialog.on('close', () => this.scheduleDate = new Date(input.value));
                dialog.show();
                input.focus();
                input.showPicker();
            });
            headerTextWrapper.addEventListener('auxclick', (e) => {
                e.preventDefault();
                if (headerTextWrapper.classList.contains('greet')) return;
                createGreetingMessage(this.headerControls.greeting);
                headerTextWrapper.classList.add('greet');
                setTimeout(() => headerTextWrapper.classList.remove('greet'), 2000);
            });

            this.headerControls.title = headerTextWrapper.createChildElement('span', {
                id: 'st-start-header-title',
                class: 'st-title',
                innerText: i18n('loading').replace('.', ''),
            });
            this.headerControls.shortTitle = headerTextWrapper.createChildElement('span', {
                id: 'st-start-header-short-title',
                class: 'st-title',
                innerText: i18n('loading').replace('.', ''),
            });
            this.headerControls.greeting = headerTextWrapper.createChildElement('span', {
                id: 'st-start-header-greeting',
                class: 'st-title',
                innerText: i18n('loading').replace('.', ''),
            });
            createGreetingMessage(this.headerControls.greeting);
            setTimeout(() => {
                if (document.body.contains(headerTextWrapper))
                    headerTextWrapper.classList.add('greet')
            }, 2000);
            setTimeout(() => {
                if (document.body.contains(headerTextWrapper))
                    headerTextWrapper.classList.remove('greet')
            }, 4000);

            let headerControls = headerStrip.createChildElement('div', { id: 'st-start-header-buttons' });

            // Buttons for moving one day backwards, moving to today's date, and moving one day forwards.
            this.headerControls.moveReset = element('button', 'st-start-today-offset-zero', headerControls, { class: 'st-button icon', 'data-icon': '', title: i18n('Vandaag'), disabled: true })
            this.headerControls.moveReset.addEventListener('click', () => {
                this.scheduleDate = dates.today;
            })
            this.headerControls.moveBackward = element('button', 'st-start-today-offset-minus', headerControls, { class: 'st-button icon', 'data-icon': '', title: i18n('Achteruit') })
            this.headerControls.moveBackward.addEventListener('click', () => {
                this.scheduleDate = this.scheduleDate.addDays(this.snapToMonday ? -7 : (-1 * this.scheduleSize));
            })
            this.headerControls.moveForward = element('button', 'st-start-today-offset-plus', headerControls, { class: 'st-button icon', 'data-icon': '', title: i18n('Vooruit') })
            this.headerControls.moveForward.addEventListener('click', () => {
                this.scheduleDate = this.scheduleDate.addDays(this.snapToMonday ? 7 : this.scheduleSize);
            })

            this.headerControls.viewMode = new Dropdown(
                createElement('button', headerControls, { id: 'st-start-today-view', class: 'st-segmented-control' }),
                {
                    'day': i18n('dates.day'), // 1 day
                    ...Object.fromEntries([2, 3, 4, 5].map(num => [`${num}day`, i18n('dates.nDays', { num })])), // 2, 3, 4, 5 days
                    'workweek': i18n('dates.workweek'), // workweek
                    'week': i18n('dates.week') // week
                },
                this.scheduleView,
                (newValue) => this.scheduleView = newValue,
                (currentValue) => currentValue === 'day' ? 'workweek' : 'day'
            );

            resolve();
        });
    }

    #updateHeaderStrip() {
        this.headerControls.moveReset.disabled = schedule.positionInRange(dates.today) > -1;

        const dateOptions = { timeZone: 'Europe/Amsterdam' };
        if (isYearNotCurrent(schedule.scheduleRange.start.getFullYear()) || isYearNotCurrent(schedule.scheduleRange.end.getFullYear())) dateOptions.year = 'numeric';

        if (schedule.snapToMonday) {
            if (schedule.scheduleRange.start.getMonth() === schedule.scheduleRange.end.getMonth()) {
                this.headerControls.title.innerText =
                    `${i18n('dates.week')} ${schedule.scheduleRange.start.getWeek()} (${schedule.scheduleRange.start.toLocaleDateString(locale, { ...dateOptions, month: 'long' })})`;
                this.headerControls.shortTitle.innerText =
                    `${i18n('dates.weekShort')} ${schedule.scheduleRange.start.getWeek()} (${schedule.scheduleRange.start.toLocaleDateString(locale, { ...dateOptions, month: 'short' })})`;

            } else {
                this.headerControls.title.innerText =
                    `${i18n('dates.week')} ${schedule.scheduleRange.start.getWeek()} (${schedule.scheduleRange.start.toLocaleDateString(locale, { ...dateOptions, month: 'short' })}–${schedule.scheduleRange.end.toLocaleDateString(locale, { ...dateOptions, month: 'short' })})`;
                this.headerControls.shortTitle.innerText =
                    `${i18n('dates.weekShort')} ${schedule.scheduleRange.start.getWeek()} (${schedule.scheduleRange.start.toLocaleDateString(locale, { ...dateOptions, month: 'short' })}–${schedule.scheduleRange.end.toLocaleDateString(locale, { ...dateOptions, month: 'short' })})`;
            }
        } else if (schedule.scheduleSize > 1) {
            if (schedule.scheduleRange.start.getMonth() === schedule.scheduleRange.end.getMonth()) {
                this.headerControls.title.innerText = this.headerControls.shortTitle.innerText =
                    `${schedule.scheduleRange.start.toLocaleDateString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric' })}–${schedule.scheduleRange.end.toLocaleDateString(locale, { ...dateOptions, weekday: 'short', day: 'numeric', month: 'long' })}`;
            } else {
                this.headerControls.title.innerText = this.headerControls.shortTitle.innerText =
                    `${schedule.scheduleRange.start.toLocaleDateString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'short' })}–${schedule.scheduleRange.end.toLocaleDateString(locale, { ...dateOptions, weekday: 'short', day: 'numeric', month: 'short' })}`;
            }
        } else {
            this.headerControls.title.innerText = schedule.scheduleRange.start.toLocaleDateString(locale, { ...dateOptions, weekday: 'long', month: 'long', day: 'numeric' });
            this.headerControls.shortTitle.innerText = schedule.scheduleRange.start.toLocaleDateString(locale, { ...dateOptions, weekday: 'short', month: 'short', day: 'numeric' });
        }

        this.headerControls.title.classList.toggle('not-today', schedule.scheduleDate.getTime() !== dates.today.getTime());
        this.headerControls.shortTitle.classList.toggle('not-today', schedule.scheduleDate.getTime() !== dates.today.getTime());

        if (document.body.contains(this.headerControls.greeting.parentElement))
            this.headerControls.greeting.parentElement.classList.remove('greet')
    }
}

class ScheduleDay {
    date;
    events;
    body;
    head;
    #nowMarker;
    rendered = false;
    #interval;

    constructor(date, eventsArray, electivesArray, body, header) {
        this.date = date;
        this.events = this.#calculateEventOverlap(eventsArray);
        this.electives = electivesArray;

        // Create the day head
        this.head = createElement('div', null, {
            class: 'st-sch-day-head',
            id: `st-sch-day-head-${date.getTime()}`,
            dataset: {
                visible: false,
                date: date.toISOString()
            }
        })

        // Create the day body
        this.body = createElement('div', null, {
            class: 'st-sch-day-body',
            id: `st-sch-day-body-${date.getTime()}`,
            dataset: {
                visible: false,
                date: date.toISOString()
            }
        })

        // Append the elements in their appropriate DOM positions based on the date
        const index = Array.from(header.children).findIndex(sibling => new Date(sibling.dataset.date) > date);
        if (index === -1) {
            body.appendChild(this.body);
            header.appendChild(this.head);
        } else {
            body.insertBefore(this.body, Array.from(body.children)[index]);
            header.insertBefore(this.head, Array.from(header.children)[index]);
        }
    }

    get isToday() {
        return this.date.getTime() === dates.today.getTime();
    }

    get isTomorrow() {
        return this.date.getTime() === dates.tomorrow.getTime();
    }

    get isPast() {
        return this.date.getTime() < dates.today.getTime();
    }

    get hasFutureEvents() {
        return this.events.some(event => new Date(event.Einde).getTime() > dates.now.getTime());
    }

    async drawContents() {
        return new Promise((resolve, _) => {
            this.head.innerText = '';
            this.body.innerText = '';

            const dateFormat = { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'short' };
            if (isYearNotCurrent(this.date)) dateFormat.year = 'numeric';
            this.head.createChildElement('span', {
                class: this.isToday ? 'st-sch-day-date today' : 'st-sch-day-date',
                innerText: this.date.toLocaleDateString(locale, dateFormat)
            });

            if (!this.events?.length) {
                this.head.createChildElement('span', {
                    class: 'st-sch-day-no-events',
                    innerText: this.isToday
                        ? i18n('noEventsToday')
                        : i18n('noEvents')
                });
            }

            for (const event of this.events) {
                const eventWrapperElement = createElement('div', event.DuurtHeleDag ? this.head : this.body, {
                    classList: ['st-event-wrapper', syncedStorage['start-event-display'] || 'normal'],
                    textContent: event.title,
                    style: {
                        '--top': `calc(${event.startH} * var(--hour-height))`,
                        '--height': `calc(${event.durationH} * var(--hour-height))`,
                        '--left': `calc(${event.left} * 100%)`,
                        '--width': `calc(${event.width} * 100%)`,
                        '--border-top-left-radius': this.events.some(el => el.Einde === event.Start) ? 0 : 'var(--st-border-radius)',
                        '--border-top-right-radius': this.events.some(el => el.Einde === event.Start) ? 0 : 'var(--st-border-radius)',
                        '--border-bottom-left-radius': this.events.some(el => el.Start === event.Einde) ? 0 : 'var(--st-border-radius)',
                        '--border-bottom-right-radius': this.events.some(el => el.Start === event.Einde) ? 0 : 'var(--st-border-radius)',
                    }
                });

                const eventElement = createElement('div', eventWrapperElement, {
                    classList: ['st-event',],
                    dataset: {
                        start: event.Start,
                        end: event.Einde,
                        ongoing: new Date(event.Start) < dates.now && new Date(event.Einde) > dates.now
                    }
                });

                // Event click handler
                eventWrapperElement.addEventListener('click', () => {
                    if (syncedStorage['start-event-details'])
                        new ScheduleEventDialog(event).show();
                    else
                        window.location.hash = `#/agenda/${(event.Type === 1 || event.Type === 16) ? 'afspraak' : 'huiswerk'}/${event.Id}?returnUrl=%252Fvandaag`;
                });

                // Draw the school hour label
                let eventHours = (event.LesuurVan === event.LesuurTotMet) ? event.LesuurVan : `${event.LesuurVan}-${event.LesuurTotMet}`
                const eventNumberEl = eventElement.createChildElement('div', { class: 'st-event-number', innerText: eventHours })
                if (event.Type === 1) {
                    eventNumberEl.classList.add('icon')
                    eventNumberEl.innerText = '' // Icon: user-lock
                } else if (event.Type === 16) {
                    eventNumberEl.classList.add('icon')
                    eventNumberEl.innerText = '' // Icon: user-edit
                } else if (!eventNumberEl.innerText) {
                    eventNumberEl.classList.add('icon')
                    eventNumberEl.innerText = '' // Icon: calendar-day
                }

                // Cancelled label
                if (event.Status == 4 || event.Status == 5) {
                    eventElement.dataset.cancelled = 'true';
                }

                // Draw the event details
                const eventDetailsEl = eventElement.createChildElement('div', { class: 'st-event-details' });

                const eventTitleWrapperEl = eventDetailsEl.createChildElement('span', { class: 'st-event-title' });

                eventTitleWrapperEl.createChildElement('b', {
                    innerText: syncedStorage['start-event-display'] === 'legacy'
                        ? event.Omschrijving
                        : eventSubjects(event) || event.Omschrijving?.split('-')[0]
                });

                if (eventLocations(event)?.length > 0) {
                    eventTitleWrapperEl.createChildElement('span', {
                        innerText: ` (${eventLocations(event)})`
                    });
                }

                // Render the time label
                eventDetailsEl.createChildElement('span', { class: 'st-event-time', innerText: event.DuurtHeleDag ? i18n('allDay') : new Date(event.Start).getFormattedTime() + '–' + new Date(event.Einde).getFormattedTime() })

                // Render the teacher label
                if (syncedStorage['start-event-display'] !== 'legacy' && eventTeachers(event)?.length > 0) {
                    const eventTeacherEl = eventDetailsEl.createChildElement('span', { class: 'st-event-teacher', innerText: eventTeachers(event) })
                    if (eventTeacherEl.innerText.includes('jeb_')) eventTeacherEl.setAttribute('style', 'animation: rainbow 5s linear 0s infinite; color: var(--st-accent-warn)')
                    if (eventTeacherEl.innerText.includes('dinnerbone')) eventTeacherEl.style.scale = '1 -1'
                }

                // Parse and render any chips
                let chips = getEventChips(event)

                const eventChipsWrapperEl = eventElement.createChildElement('div', { class: 'st-event-chips st-chips-wrapper' })
                chips.forEach(chip => {
                    eventChipsWrapperEl.createChildElement('span', { class: `st-chip ${chip.type || 'info'}`, innerText: chip.name })
                })
            }

            const occupiedRanges = this.events.map(event => ({
                start: new Date(event.Start).getTime(),
                end: new Date(event.Einde).getTime(),
            }));

            const overlapsOccupiedRange = (start, end) =>
                occupiedRanges.some(range => start < range.end && end > range.start);

            for (const appointment of this.electives) {
                const appointmentStart = new Date(appointment.start).getTime();
                const appointmentEnd = new Date(appointment.end).getTime();

                // Do not render additional appointments that overlap an event or already-rendered additional appointment.
                if (overlapsOccupiedRange(appointmentStart, appointmentEnd)) continue;
                occupiedRanges.push({ start: appointmentStart, end: appointmentEnd });

                const startH = new Date(appointment.start).getHoursWithDecimals();
                const endH = new Date(appointment.end).getHoursWithDecimals();
                const durationH = endH - startH;

                const participantStatus = appointment.participants.find(p => p.type === 'pupil' && !p.isOrganizer)?.status;

                const aaWrapperElement = createElement('div', this.body, {
                    classList: ['st-event-wrapper', 'optional', syncedStorage['start-event-display'] || 'normal'],
                    style: {
                        '--top': `calc(${startH} * var(--hour-height))`,
                        '--height': `calc(${durationH} * var(--hour-height))`,
                    }
                });

                const aaElement = createElement('div', aaWrapperElement, {
                    classList: ['st-event',],
                    dataset: {
                        start: appointment.start,
                        end: appointment.end,
                        ongoing: new Date(appointment.start) < dates.now && new Date(appointment.end) > dates.now
                    }
                });

                // Event click handler
                aaWrapperElement.addEventListener('click', () => {
                    new ScheduleEventDialog(appointment).show();
                });

                // Draw the school hour label
                let eventHours = (appointment.startTimeSlot === appointment.endTimeSlot) ? appointment.startTimeSlot : `${appointment.startTimeSlot}-${appointment.endTimeSlot}`
                const eventNumberEl = aaElement.createChildElement('div', { class: 'st-event-number', innerText: eventHours })

                // Draw the event details
                const eventDetailsEl = aaElement.createChildElement('div', { class: 'st-event-details' });

                const eventTitleWrapperEl = eventDetailsEl.createChildElement('span', { class: 'st-event-title' });

                switch (participantStatus) {
                    case 'accepted':
                        eventTitleWrapperEl.createChildElement('b', {
                            innerText: appointment.subjects.length > 0 ? `${eventSubjects(appointment.subjects)} (${appointment.topic})` : appointment.topic
                        });
                        break;

                    case 'declined':
                        eventTitleWrapperEl.createChildElement('b', { innerText: i18n('electivesUnavailable') });
                        break;

                    default:
                        eventTitleWrapperEl.createChildElement('b', { innerText: i18n('electivesAvailable') });
                        break;
                }

                // Render the time label
                eventDetailsEl.createChildElement('span', { class: 'st-event-time', innerText: new Date(appointment.start).getFormattedTime() + '–' + new Date(appointment.end).getFormattedTime() });

                if (participantStatus === 'accepted') {
                    eventDetailsEl.createChildElement('span', { innerText: i18n('electivesRegisteredDisclaimer') });
                }

            }

            if (this.isToday) {
                if (!listViewEnabled) {
                    if (this.body.lastElementChild) this.body.lastElementChild.scrollIntoView({ behavior: 'instant', block: 'center' });
                    if (this.body.firstElementChild) this.body.firstElementChild.scrollIntoView({ behavior: 'instant', block: 'nearest' });

                    this.#nowMarker = this.body.createChildElement('div', {
                        class: 'st-now-marker',
                        style: {
                            '--top': `calc(${dates.now.getHoursWithDecimals()})`
                        }
                    });

                    if (schedule.positionInRange(this.date)) {
                        setTimeout(() => { if (this.#nowMarker) this.#nowMarker.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 200);
                    }
                }

                setTimeout(() => {
                    this.#interval = setIntervalImmediately(() => {
                        if (!this.body || (!listViewEnabled && !this.#nowMarker)) return clearInterval(this.#interval);
                        if (!listViewEnabled && this.#nowMarker) this.#nowMarker.style.setProperty('--top', `calc(${dates.now.getHoursWithDecimals()})`);
                        this.body.querySelectorAll('.st-event').forEach(event => {
                            (event instanceof HTMLElement) && (event.dataset.ongoing = ((new Date(event.dataset.start) < dates.now && new Date(event.dataset.end) > dates.now) ? 'true' : 'false'));
                        });
                    }, 30000);
                }, 60000 - (new Date().getTime() % 60000));
            }

            this.rendered = true;

            resolve();
        });
    }

    #calculateEventOverlap(array) {
        // Step 1: Add event details
        array = array.map(item => {
            item.startH = new Date(item.Start).getHoursWithDecimals();
            item.endH = new Date(item.Einde).getHoursWithDecimals();
            item.durationH = item.endH - item.startH;
            return item;
        })
            // Step 2: Sort events by start time
            .sort((a, b) => a.startH - b.startH);


        let activeColumns = []; // Tracks currently overlapping events

        array.forEach(event => {
            // Remove finished events from activeColumns
            activeColumns = activeColumns.filter(e => e.endH > event.startH);

            // Assign the first available column index
            let columnIndex = 0;
            while (activeColumns.some(e => e.column === columnIndex)) {
                columnIndex++;
            }

            event.column = columnIndex;
            activeColumns.push(event);

            // Find max simultaneous overlaps for this event
            event.maxOverlap = activeColumns.length;
        });

        // Step 3: Compute width dynamically based on maxOverlap
        array.forEach(event => {
            // Get max overlap for events in the same timeslot
            let overlappingEvents = array.filter(e =>
                (e.startH < event.endH && e.endH > event.startH)
            );
            let maxColumns = Math.max(...overlappingEvents.map(e => e.column + 1));

            event.width = 1 / maxColumns; // Take up only necessary space
            event.left = (event.column / maxColumns); // Adjust left position
        });

        return array;
    }
}

class ScheduleEventDialog extends Dialog {
    event;
    #progressBar;
    #annotationCompletedTag = '[ST-completed]';
    #homeworkInfoTypes = {
        1: { name: i18n('chips.hw'), type: 'info' },
        2: { name: i18n('chips.pw'), type: 'important' },
        3: { name: i18n('chips.prelim'), type: 'important' },
        4: { name: i18n('chips.so'), type: 'important' },
        5: { name: i18n('chips.mo'), type: 'important' },
        6: { name: i18n('chips.info'), type: 'info' },
    };
    #attachmentFileTypes = [
        { extensions: ['pdf'], icon: '' },
        { extensions: ['txt', 'md'], icon: '' },
        { extensions: ['doc', 'docx', 'odt', 'csv'], icon: '', name: 'Word' },
        { extensions: ['ppt', 'pptx', 'odp'], icon: '', name: 'PowerPoint' },
        { extensions: ['xls', 'xlsx', 'ods'], icon: '', name: 'Excel' },
        { extensions: ['jpg', 'jpeg', 'png', 'bmp', 'gif'], icon: '' },
        { extensions: ['svg', 'eps'], icon: '' },
        { extensions: ['mp3', 'wav', 'avi', 'ogg'], icon: '' },
        { extensions: ['mp4', 'mov'], icon: '' },
        { extensions: ['zip', '7z', 'rar', 'tar', 'gz'], icon: '' },
        { extensions: ['exe', 'msi', 'cad'], icon: '' },
    ];

    constructor(event) {
        super(event?.Id ? {
            buttons: [{
                'data-icon': '',
                innerText: i18n('viewInAgenda'),
                callback: () => {
                    window.location.hash = `#/agenda/${(event.Type === 1 || event.Type === 16) ? 'afspraak' : 'huiswerk'}/${event.Id}?returnUrl=%252Fvandaag`;
                    this.close();
                }
            }]
        } : undefined);
        this.body.classList.add('st-event-dialog');

        this.event = event;

        if (schedule?.scheduleDate && schedule.positionInRange(new Date(this.event.Start || this.event.start)) < 0)
            schedule.scheduleDate = new Date(this.event.Start || this.event.start);

        this.#progressBar = createElement('div', this.element, { class: 'st-progress-bar' });
        createElement('div', this.#progressBar, { class: 'st-progress-bar-value indeterminate' });

        this.#drawDialogContents();
    }

    async #drawDialogContents() {
        this.body.innerText = '';
        this.#drawPrimaryDetailsColumn();
        this.#loadAdditionalEventInfo();
    }

    #setProgressVisible(visible) {
        this.#progressBar.dataset.visible = visible ? 'true' : 'false';
    }

    #refreshViews() {
        if (schedule?.refresh) schedule.refresh();
        if (widgets?.refresh) widgets.refresh();
    }

    #createColumn(title) {
        const column = createElement('div', this.body, { class: 'st-event-dialog-column' });
        createElement('h3', column, { class: 'st-section-heading', innerText: title });
        return column;
    }

    #drawPrimaryDetailsColumn() {
        const detailsTitle = (this.event?.Type === 1 || this.event?.Type === 16) ? i18n('eventDetails') : i18n('lessonDetails');
        const column = this.#createColumn(detailsTitle);
        const table = createElement('table', column, { class: 'st' });

        if (this.event.Omschrijving)
            this.#addRowToTable(table, i18n('title'), this.event.Omschrijving || '-');
        if (this.event.Vakken)
            this.#addRowToTable(table, i18n('subject'), eventSubjects(this.event) || '-');
        if (this.event.LesuurVan)
            this.#addRowToTable(table, i18n('schoolHour'), this.event.LesuurVan
                ? (this.event.LesuurVan === this.event.LesuurTotMet)
                    ? i18n('schoolHourNum', { num: this.event.LesuurVan, numOrdinal: formatOrdinals(this.event.LesuurVan) })
                    : i18n('closedInterval', { start: i18n('schoolHourNum', { num: this.event.LesuurVan, numOrdinal: formatOrdinals(this.event.LesuurVan) }), end: i18n('schoolHourNum', { num: this.event.LesuurTotMet, numOrdinal: formatOrdinals(this.event.LesuurTotMet) }) })
                : '-');

        const showYear = isYearNotCurrent(new Date(this.event.Start)) || isYearNotCurrent(new Date(this.event.Einde));
        const dateOptions = { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', year: showYear ? 'numeric' : undefined };
        // @ts-ignore
        this.#addRowToTable(table, i18n('start'), new Date(this.event.Start || this.event.start).toLocaleString(locale, dateOptions));
        // @ts-ignore
        this.#addRowToTable(table, i18n('end'), new Date(this.event.Einde || this.event.end).toLocaleString(locale, dateOptions));
        if (this.event.Lokalen || this.event.Lokatie)
            this.#addRowToTable(table, i18n('location'), eventLocations(this.event) || '-');
        if (this.event.Docenten)
            this.#addRowToTable(table, i18n('teacher'), eventTeachers(this.event) || '-');
        if (this.event.Herhaling)
            this.#addRowToTable(table, i18n('repetition'), i18n('untilDate', { date: new Date(this.event.Herhaling.EindDatum).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }));

        const chips = getEventChips(this.event);
        if (chips.length > 0) {
            const chipsWrapper = this.#addRowToTable(table, i18n('extra'));
            chipsWrapper.classList.add('st-chips-wrapper');
            chipsWrapper.style.justifyContent = 'flex-start';
            chips.forEach(chip => createElement('span', chipsWrapper, { class: `st-chip ${chip.type || 'info'}`, innerText: chip.name }));
        }
    }

    async #loadAdditionalEventInfo() {
        if (this.event?.Id) {
            const moreInfo = await magisterApi.event(this.event.Id);
            if (moreInfo) this.event = { ...this.event, ...moreInfo };
        }

        if (this.event?.Type === 7) await this.#drawKwtColumn();

        await magisterApi.updateAccountInfo();
        const aaChoices =
            (magisterApi.calendarFeatures?.isAdditionalAppointmentsEnabled && syncedStorage['additional-appointments'])
                ? await magisterApi.electives(new Date(this.event.Start || this.event.start), new Date(this.event.Einde || this.event.end))
                : [];
        if (aaChoices.length) await this.#drawElectivesColumn();

        if (this.event?.Opmerking) this.#drawRemarkColumn();
        if (this.event?.Inhoud?.length > 0) this.#drawHomeworkColumn();
        if (this.event?.Bijlagen?.length > 0) this.#drawAttachmentsColumn();
        if (this.event?.hasOwnProperty('Aantekening')) this.#drawAnnotationColumn();

        this.#setProgressVisible(false);
    }

    async #drawKwtColumn() {
        const kwtColumn = this.#createColumn(i18n('kwtRegistration'));
        const kwtChoices = await magisterApi.kwtChoices(new Date(this.event.Start), new Date(this.event.Einde));

        if (!kwtChoices?.[0]?.Keuzes?.[0]) {
            createElement('span', kwtColumn, { innerText: "KWT-keuzes konden niet worden geladen." });
            return;
        }

        kwtChoices[0].Keuzes.forEach(choice => {
            const percentageFull = parseInt(choice.AantalDeelnemers) / parseInt(choice.MaxDeelnemers);
            const label = createElement('label', kwtColumn, { class: 'st-checkbox-label st-start-kwt-choice', for: `st-start-${choice.Id}-kwt-choice` });
            createElement('b', label, { innerText: choice.Omschrijving });
            createElement('span', label, { innerText: ` (${eventLocations(choice)})` });
            createElement('span', label, { innerText: `(${choice.AantalDeelnemers ?? '?'}/${choice.MaxDeelnemers ?? '?'}${percentageFull === 1 ? ', vol' : ''})`, class: percentageFull > 0.85 ? 'st-tip nearly-full' : 'st-tip', title: "Aantal deelnemers" });
            createElement('span', label, { innerText: `\n${eventTeachers(choice)}` });
            const input = createElement('input', label, { id: `st-start-${choice.Id}-kwt-choice`, class: 'st-checkbox-input', type: 'checkbox' });
            input.checked = choice.Status > 0;
            input.disabled = !kwtChoices[0].MagInschrijven;
            input.addEventListener('input', async () => {
                this.#setProgressVisible(true);
                kwtColumn.querySelectorAll('input').forEach(i => i.disabled = true);
                try {
                    if (choice.Status == 0) {
                        await magisterApi.postKwtRegistration(choice);
                    } else {
                        await magisterApi.deleteKwtRegistration(choice.Id);
                    }
                } catch (e) {
                    new Dialog({ innerText: (await e.json())?.Message || i18n('error') }).show();
                } finally {
                    this.#refreshViews();
                    const newEvent = (await magisterApi.events(midnight(this.event.Start), midnight(this.event.Einde, 1)))
                        .find(e => new Date(e.Start).getTime() === new Date(this.event.Start).getTime() && new Date(e.Einde).getTime() === new Date(this.event.Einde).getTime());
                    if (newEvent) this.event = newEvent;
                    this.#drawDialogContents();
                }
            });
        });
    }

    async #drawElectivesColumn() {
        const aaColumn = this.#createColumn(i18n('electivesRegistration'));
        const aaChoices = (magisterApi.calendarFeatures?.isAdditionalAppointmentsEnabled && syncedStorage['additional-appointments'])
            ? await magisterApi.electives(new Date(this.event.Start || this.event.start), new Date(this.event.Einde || this.event.end))
            : [];

        if (!aaChoices?.[0]) {
            createElement('span', aaColumn, { innerText: "Keuzes konden niet worden geladen." });
            return;
        }

        aaChoices.forEach(choice => {
            const label = createElement('label', aaColumn, { class: 'st-checkbox-label st-start-aa-choice', for: `st-start-${choice.id}-aa-choice` });
            createElement('b', label, { innerText: choice.subjects.length > 0 ? `${eventSubjects(choice.subjects)} (${choice.topic})` : choice.topic });
            createElement('span', label, { innerText: ` (${eventLocations(choice.locations)})` });
            createElement('span', label, { innerText: `\n${eventTeachers(choice.participants.filter(p => p.type !== 'pupil'))}` });
            const input = createElement('input', label, { id: `st-start-${choice.id}-aa-choice`, class: 'st-checkbox-input', type: 'checkbox' });
            input.checked = choice.participants.find(p => p.type === 'pupil' && !p.isOrganizer)?.status === 'accepted';
            input.disabled = !choice.links.enroll && !choice.links.unenroll;
            input.addEventListener('input', async () => {
                this.#setProgressVisible(true);
                aaColumn.querySelectorAll('input').forEach(i => i.disabled = true);
                try {
                    if (choice.links.enroll?.href) {
                        await magisterApi.enrollElective(choice.links.enroll.href);
                    } else if (choice.links.unenroll?.href) {
                        await magisterApi.enrollElective(choice.links.unenroll.href);
                    }
                } catch (e) {
                    new Dialog({ innerText: (await e.json())?.ActionNotAvailableOrNotAllowed?.[0] || i18n('error') }).show();
                } finally {
                    this.#refreshViews();
                    const newEvent = (await magisterApi.events(midnight(this.event.Start), midnight(this.event.Einde, 1)))
                        .find(e => new Date(e.Start).getTime() === new Date(this.event.Start).getTime() && new Date(e.Einde).getTime() === new Date(this.event.Einde).getTime());
                    if (newEvent) this.event = newEvent;
                    this.#drawDialogContents();
                    new Dialog({ innerText: i18n('electivesRegisteredDisclaimer') }).show();
                }
            });
        });
    }

    #drawRemarkColumn() {
        const remarkColumn = this.#createColumn(i18n('remark'));

        const remarkContentsWrapper = remarkColumn.createChildElement('div', { class: 'st-event-dialog-event-content-wrapper' });
        const remarkContents = createElement('div', remarkContentsWrapper, { class: 'st-event-dialog-event-content', innerHTML: this.event.Opmerking });
    }

    #drawHomeworkColumn() {
        const infoType = this.#homeworkInfoTypes[this.event.InfoType];
        const homeworkColumn = this.#createColumn(infoType?.name || i18n('chips.info'));

        const homeworkContentsWrapper = homeworkColumn.createChildElement('div', { class: 'st-event-dialog-event-content-wrapper' });
        const homeworkContents = createElement('div', homeworkContentsWrapper, { class: 'st-event-dialog-event-content', innerHTML: this.event.Inhoud });

        const label = createElement('label', homeworkColumn, { class: 'st-checkbox-label', for: `st-start-${this.event.Id}-hw-complete`, innerText: i18n('completed') });
        const input = createElement('input', label, { id: `st-start-${this.event.Id}-hw-complete`, class: 'st-checkbox-input', type: 'checkbox' });
        input.checked = this.event.Afgerond;
        input.addEventListener('input', async () => {
            this.#setProgressVisible(true);
            await magisterApi.putEvent(this.event.Id, { ...(await magisterApi.event(this.event.Id)), Afgerond: input.checked });
            this.#refreshViews();
            this.event.Afgerond = input.checked;
            this.body.querySelectorAll('.st-chip').forEach(chip => {
                if ((chip instanceof HTMLElement) && chip.innerText === infoType?.name) {
                    chip.classList.toggle('ok', input.checked);
                    chip.classList.toggle('info', !input.checked);
                }
            });
            this.#setProgressVisible(false);
        });

        const table = createElement('table', homeworkColumn, { class: 'st' });
        const showYear = isYearNotCurrent(new Date(this.event.TaakAangemaaktOp)) || isYearNotCurrent(new Date(this.event.TaakGewijzigdOp));
        this.#addRowToTable(table, i18n('added'), this.event.TaakAangemaaktOp ? new Date(this.event.TaakAangemaaktOp).toLocaleString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', year: showYear ? 'numeric' : undefined }) : '-');
        this.#addRowToTable(table, i18n('lastModified'), this.event.TaakGewijzigdOp ? new Date(this.event.TaakGewijzigdOp).toLocaleString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', year: showYear ? 'numeric' : undefined }) : '-');
    }

    #drawAttachmentsColumn() {
        const attachmentsColumn = this.#createColumn(this.event.Bijlagen.length > 1 ? i18n('attachments') : i18n('attachment'));

        this.event.Bijlagen.forEach(bijlage => {
            const fileType = this.#attachmentFileTypes.find(type => type.extensions.some(ext => bijlage.Naam.toLowerCase().endsWith(ext)));
            const fileButton = attachmentsColumn.createChildElement('button', { class: 'st-button secondary st-event-dialog-event-attachment', innerText: bijlage.Naam, dataset: { icon: fileType?.icon || '' } });

            fileButton.addEventListener('click', async () => window.open((await magisterApi.eventAttachment(bijlage.Id)).location, '_blank'));
            fileButton.addEventListener('auxclick', async (e) => {
                e.preventDefault();
                const locationUrl = (await magisterApi.eventAttachment(bijlage.Id)).location;
                const file = await fetch(locationUrl);
                const blob = new Blob([await file.blob()], { type: bijlage.ContentType });
                window.open(URL.createObjectURL(blob), '_blank');
            });

            const table = createElement('table', attachmentsColumn, { class: 'st' });
            this.#addRowToTable(table, i18n('fileSize'), bijlage.Grootte ? `${Math.ceil(bijlage.Grootte / 1024)} ${i18n('units.kibibyte')}` : '-');
            this.#addRowToTable(table, i18n('fileType'), i18n('typeFile', { type: fileType?.name || /(?:\.([^.]+))?$/.exec(bijlage.Naam.toUpperCase())[1] }));
            const showYear = isYearNotCurrent(new Date(bijlage.Datum));
            this.#addRowToTable(table, i18n('uploaded'), bijlage.Datum ? new Date(bijlage.Datum).toLocaleString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', year: showYear ? 'numeric' : undefined }) : '-');
        });
    }

    #parseAnnotation(value) {
        const sanitized = (value || '').replace(/^\s*<br\s*\/?>\s*$/i, '');
        const isCompleted = /\s*\[ST-completed\]\s*$/.test(sanitized);
        return {
            content: sanitized.replace(/\s*\[ST-completed\]\s*$/, ''),
            isCompleted
        };
    }

    #drawAnnotationColumn() {
        const annotationColumn = this.#createColumn(i18n('annotation'));
        const initialAnnotation = this.#parseAnnotation(this.event?.Aantekening || '');
        let savedAnnotationContent = initialAnnotation.content;
        let savedAnnotationCompleted = initialAnnotation.isCompleted && savedAnnotationContent !== '';

        const annotationContentsWrapper = createElement('div', annotationColumn, { class: 'st-event-dialog-event-content-wrapper' });
        const annotationContents = createElement('div', annotationContentsWrapper, { class: 'st-event-dialog-event-content', innerHTML: savedAnnotationContent, contenteditable: true, placeholder: i18n('addAnnotation') });

        const annotationHint = annotationContentsWrapper.createChildElement('p', { class: 'st-event-dialog-event-content-hint' });
        Object.entries({ bold: ['Ctrl', 'B'], italic: ['Ctrl', 'I'], underline: ['Ctrl', 'U'] }).forEach(([value, keys]) => {
            keys.forEach(k => annotationHint.createChildElement('kbd', { innerText: k }));
            annotationHint.createChildElement('span', { innerText: i18n(value) });
        });

        const annotationCompletedLabel = createElement('label', annotationColumn, { class: 'st-checkbox-label st-hidden st-event-dialog-event-content-completed', for: `st-start-${this.event.Id}-annotation-complete`, innerText: i18n('completed') });
        const annotationCompletedInput = createElement('input', annotationCompletedLabel, { id: `st-start-${this.event.Id}-annotation-complete`, class: 'st-checkbox-input', type: 'checkbox' });
        annotationCompletedInput.checked = savedAnnotationCompleted;

        const saveButton = createElement('button', annotationColumn, { class: 'st-button st-hidden st-event-dialog-event-content-save', innerText: i18n('save') });

        const getCurrentAnnotationContent = () => this.#parseAnnotation(annotationContents.innerHTML).content;
        const getAnnotationToSave = () => {
            const content = getCurrentAnnotationContent();
            if (content === '') return null;
            return annotationCompletedInput.checked ? `${content}${this.#annotationCompletedTag}` : content;
        };

        const updateAnnotationUiState = () => {
            const currentAnnotationContent = getCurrentAnnotationContent();
            const isEmpty = currentAnnotationContent === '';
            const currentCompleted = isEmpty ? false : annotationCompletedInput.checked;
            const savedCompleted = savedAnnotationContent === '' ? false : savedAnnotationCompleted;
            const hasChanged = currentAnnotationContent !== savedAnnotationContent || currentCompleted !== savedCompleted;

            annotationContents.classList.toggle('empty', isEmpty);
            saveButton.classList.toggle('st-hidden', !hasChanged);
            annotationCompletedLabel.classList.toggle('st-hidden', !saveButton.classList.contains('st-hidden') || isEmpty);
        };

        const saveAnnotation = async () => {
            this.#setProgressVisible(true);
            const annotationToSave = getAnnotationToSave();
            await magisterApi.putEvent(this.event.Id, { ...(await magisterApi.event(this.event.Id)), Aantekening: annotationToSave });
            this.#refreshViews();
            this.event.Aantekening = annotationToSave;
            savedAnnotationContent = getCurrentAnnotationContent();
            savedAnnotationCompleted = savedAnnotationContent !== '' && annotationCompletedInput.checked;
            annotationCompletedInput.checked = savedAnnotationCompleted;
            updateAnnotationUiState();
            this.#setProgressVisible(false);
        };

        saveButton.addEventListener('click', saveAnnotation);
        annotationContents.addEventListener('input', updateAnnotationUiState);
        annotationCompletedInput.addEventListener('input', async () => {
            if (getCurrentAnnotationContent() === '') return;
            await saveAnnotation();
        });
        updateAnnotationUiState();
    }

    #addRowToTable(parentElement, label, value) {
        let row = createElement('tr', parentElement);
        createElement('td', row, { innerText: label || '' });
        return createElement('td', row, { innerText: value || '' });
    }
}
// @ts-nocheck

const defaultWidgetOrder = ['digitalclock', 'grades', 'activities', 'messages', 'logs', 'homework', 'assignments'];

class Widget {
    element;
    header;
    progressBar;

    constructor() {
        if (this.constructor == Widget) {
            throw new Error("Abstract classes can't be instantiated.");
        }
    }

    drawWidget(parentElement) {
        this.element = createElement('div', parentElement, {
            id: `st-widget-${this.constructor.id}`,
            dataset: { key: this.constructor.id },
            class: 'st-widget',
        });

        this.header = createElement('h3', this.element, {
            id: `st-widget-${this.constructor.id}-title`,
            class: 'st-widget-title',
            innerText: i18n(`widgets.${this.constructor.id}`),
            'data-amount': 0,
        });

        this.progressBar = this.element.createChildElement('div', {
            class: 'st-progress-bar'
        });
        createElement('div', this.progressBar, {
            class: 'st-progress-bar-value indeterminate',
        });

        this.initialise();

        return this.element;
    }

    async initialise() { }

    optionsUpdated() { }

    static id = '';
    static disclaimer = 'widgetDisclaimer';
    static requiredPermissions = [];
    static displayByDefault = true;
    static possibleOptions = {};

    static get options() {
        const options = {};
        for (const key in this.possibleOptions) {
            options[key] = syncedStorage[`widget-${this.id}-${key}`]
                || this.possibleOptions[key].choices.find(choice => choice.default)?.value
                || this.possibleOptions[key].choices[0].value;
        }
        return new Proxy(options, {
            get: (target, key) => target[key],
            set: (target, key, value) => {
                if (key in this.possibleOptions) {
                    target[key] = value;
                    syncedStorage[`widget-${this.id}-${key}`] = value;
                    return true;
                }
                return false;
            }
        });
    }

    static get hasRequiredPermissions() {
        return this.requiredPermissions.every(permission => magisterApi.permissions.includes(permission));
    }

    static get isEnabled() {
        return parseBoolean(localStorage[`widget-${this.id}-display`]) ?? this.displayByDefault;
    }
    static set isEnabled(value) {
        localStorage[`widget-${this.id}-display`] = value;
        // saveToStorage(`widget-${this.id}-display`, value, 'local');
    }
}

class ListWidget extends Widget {
    #listElement;
    listItems = [];

    async initialise() {
        this.#listElement = this.element.createChildElement('ul', {
            id: `st-widget-${this.constructor.id}-list`,
            class: 'st-widget-list',
            style: this.constructor.options.view === 'compact' ? 'display: none;' : '',
        });

        this.#drawList();
    }

    async #drawList() {
        this.#listElement.innerText = '';

        for (const item of this.listItems) {
            await this.drawListItem(item);
        }

        this.header.dataset.amount = this.listItems.length;
        if (this.listItems.length < 1) this.element.classList.add('empty');;

        this.progressBar.dataset.visible = false;
    }

    drawListItem() {
        return createElement('li', this.#listElement, {
            class: 'st-widget-subitem'
        })
    }
}

class SlideshowWidget extends Widget {
    #slideshowElement;
    listItems = [];
    #paginationElement;
    #currentSlide = 0;

    get currentSlide() { return this.#currentSlide; }
    set currentSlide(value) {
        let newValue = (this.listItems.length + value) % this.listItems.length;
        let difference = newValue - this.#currentSlide;
        this.#currentSlide = newValue;
        setTimeout(() => {
            this.#slideshowElement.querySelectorAll('div').forEach((node, i) => node.dataset.visible = i === newValue);
            this.element.dataset.unread = this.listItems[newValue]?.unread;
            this.#paginationElement.querySelectorAll('div').forEach((node, i) => node.dataset.current = i === newValue);
        }, 60);

        this.#slideshowElement.dataset.navigate = 'still';
        setTimeout(() => {
            this.#slideshowElement.dataset.navigate = difference > 0 ? 'forwards' : difference < 0 ? 'backwards' : 'still';
        }, 5);
    }

    async initialise() {
        this.#slideshowElement = this.element.createChildElement('div', {
            id: `st-widget-${this.constructor.id}-slideshow`,
            class: 'st-widget-slideshow',
        });

        this.element.createChildElement('button', {
            class: 'st-button icon tertiary st-widget-slideshow-previous',
            dataset: { icon: '' },
            title: i18n('Nieuwer')
        })
            .addEventListener('click', (event) => {
                event.stopPropagation();
                event.preventDefault();
                this.currentSlide--;
            });

        this.element.createChildElement('button', {
            class: 'st-button icon tertiary st-widget-slideshow-next',
            dataset: { icon: '' },
            title: i18n('Ouder')
        })
            .addEventListener('click', (event) => {
                event.stopPropagation();
                event.preventDefault();
                this.currentSlide++;
            });

        this.#paginationElement = this.element.createChildElement('div', { innerText: '', class: 'st-widget-slideshow-pagination' });

        this.#drawSlideshow();
    }

    async #drawSlideshow() {
        this.#slideshowElement.innerText = '';

        for (const [index, item] of this.listItems.entries()) {
            await this.drawSlideItem(item, index);
        }

        this.header.dataset.amount = this.listItems.length;
        if (this.listItems.length < 1) this.element.classList.add('empty');;
        this.element.dataset.unread = this.listItems[0]?.unread;

        this.progressBar.dataset.visible = false;
    }

    drawSlideItem(item, index) {
        this.#paginationElement.createChildElement('div', {
            dataset: { current: index === this.#currentSlide }
        })
            .addEventListener('click', (event) => {
                event.stopPropagation();
                event.preventDefault();
                this.currentSlide = index;
            });

        return this.#slideshowElement.createChildElement('div', {
            class: 'st-slideshow-item',
            dataset: { visible: index === this.#currentSlide }
        });
    }
}

class HomeworkWidget extends ListWidget {
    async initialise() {
        this.listItems = (await magisterApi.events()).filter(event => {
            if (this.constructor.options.annotations == 'true' && event.Aantekening?.length > 0 && new Date(event.Einde) > new Date()) return true;
            if (this.constructor.options.remarks == 'true' && event.Opmerking?.length > 0 && new Date(event.Einde) > new Date()) return true;
            if (this.constructor.options.filter == 'incomplete')
                return (event.Inhoud?.length > 0 && new Date(event.Einde) > new Date() && !event.Afgerond)
            else
                return (event.Inhoud?.length > 0 && new Date(event.Einde) > new Date())
        });
        super.initialise();
    }

    async drawListItem(event) {
        return new Promise(resolve => {
            let itemElement = super.drawListItem();

            itemElement.tabIndex = 0;
            itemElement.addEventListener('click', () => {
                if (this.element.getAttribute('disabled') == 'true') return;
                new ScheduleEventDialog(event).show();
            });

            itemElement.createChildElement('span', {
                class: 'st-widget-subitem-row'
            })
                .createChildElement('b', {
                    class: 'st-widget-subitem-title',
                    innerText: eventSubjects(event) || event.Omschrijving,
                })
                .createSiblingElement('span', {
                    class: 'st-widget-subitem-timestamp',
                    innerText: makeTimestamp(event.Start),
                });

            itemElement.createChildElement('span', {
                class: 'st-widget-subitem-row',
            })
                .createChildElement('div', {
                    class: 'st-widget-subitem-content',
                    innerHTML: (event.Afgerond ? (event.Aantekening || event.Opmerking || event.Inhoud) : (event.Inhoud || event.Aantekening || event.Opmerking)).replace(/(<br ?\/?>)/gi, ''),
                });

            let chips = getEventChips(event)
            const chipsWrapper = itemElement.createChildElement('div', {
                class: 'st-chips-wrapper',
            });
            chips.forEach(chip => {
                createElement('span', chipsWrapper, {
                    class: `st-chip ${chip.type || 'info'}`,
                    innerText: chip.name,
                });
            });

            resolve(itemElement);
        });
    }

    optionsUpdated() {
        this.initialise();
    }

    static id = 'homework';
    static requiredPermissions = ['Afspraken'];
    static possibleOptions = {
        filter: {
            title: "Afgeronde items tonen",
            type: 'select',
            choices: [
                {
                    title: "Alles",
                    value: 'all'
                },
                {
                    title: "Alleen onvoltooid",
                    value: 'incomplete',
                    default: true
                },
            ]
        },
        annotations: {
            title: "Aantekeningen tonen",
            type: 'select',
            choices: [
                {
                    title: "Ja",
                    value: 'true',
                    default: true
                },
                {
                    title: "Nee",
                    value: 'false'
                },
            ]
        },
        remarks: {
            title: "Opmerkingen tonen",
            type: 'select',
            choices: [
                {
                    title: "Ja",
                    value: 'true',
                    default: true
                },
                {
                    title: "Nee",
                    value: 'false'
                },
            ]
        },
        view: {
            title: "Weergave",
            type: 'select',
            choices: [
                {
                    title: "Lijst",
                    value: 'regular',
                    default: true
                },
                {
                    title: "Alleen aantal",
                    value: 'compact'
                }
            ]
        }
    };

}

class MessagesWidget extends ListWidget {
    async initialise() {
        this.listItems = await magisterApi.messages();
        super.initialise();

        this.element.tabIndex = 0;
        this.element.addEventListener('click', () => {
            if (this.element.getAttribute('disabled') == 'true') return;
            window.location.href = '#/berichten';
        });
    }

    async drawListItem(message) {
        return new Promise(resolve => {
            let itemElement = super.drawListItem();

            itemElement.createChildElement('span', {
                class: 'st-widget-subitem-row'
            })
                .createChildElement('b', {
                    class: 'st-widget-subitem-title',
                    innerText: message.afzender.naam,
                })
                .createSiblingElement('span', {
                    class: 'st-widget-subitem-timestamp',
                    innerText: makeTimestamp(message.verzondenOp),
                });


            itemElement.createChildElement('span', {
                class: 'st-widget-subitem-row',
            })
                .createChildElement('div', {
                    class: 'st-widget-subitem-content',
                    innerText: message.onderwerp,
                });

            let chips = []
            if (message.heeftPrioriteit) chips.push({ name: i18n('chips.important'), type: 'warn' })
            if (message.heeftBijlagen) chips.push({ name: i18n('chips.attachments'), type: 'info' })
            const chipsWrapper = itemElement.createChildElement('div', {
                class: 'st-chips-wrapper',
            });
            chips.forEach(chip => {
                createElement('span', chipsWrapper, {
                    class: `st-chip ${chip.type || 'info'}`,
                    innerText: chip.name,
                });
            });

            resolve(itemElement);
        });
    }

    static id = 'messages';
    static requiredPermissions = ['Berichten'];
    static possibleOptions = {
        view: {
            title: "Weergave",
            type: 'select',
            choices: [
                {
                    title: "Lijst",
                    value: 'regular',
                    default: true
                },
                {
                    title: "Alleen aantal",
                    value: 'compact'
                }
            ]
        }
    }
}

class AssignmentsWidget extends ListWidget {
    async initialise() {
        this.listItems = (await magisterApi.assignmentsTop()).filter(assignment => {
            switch (this.constructor.options.pastDue) {
                case 'all':
                    return (!assignment.Afgesloten && !assignment.IngeleverdOp);
                case 'none':
                    return (!assignment.Afgesloten && !assignment.IngeleverdOp && new Date(assignment.InleverenVoor) >= dates.now);
                case 'week':
                default:
                    return (!assignment.Afgesloten && !assignment.IngeleverdOp && new Date(assignment.InleverenVoor).getTime() - dates.now.getTime() > -604800000);
            }
        });
        super.initialise();

        this.element.tabIndex = 0;
        this.element.addEventListener('click', () => {
            if (this.element.getAttribute('disabled') == 'true') return;
            window.location.href = '#/elo/opdrachten';
        });
    }

    async drawListItem(assignment) {
        return new Promise(resolve => {
            let itemElement = super.drawListItem();

            itemElement.tabIndex = 0;
            itemElement.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.element.getAttribute('disabled') == 'true') return;
                window.location.href = `#/elo/opdrachten/${assignment.Id}`;
            });

            itemElement.createChildElement('span', {
                class: 'st-widget-subitem-row'
            })
                .createChildElement('b', {
                    class: 'st-widget-subitem-title',
                    innerText: assignment.Vak ? `${assignment.Titel} (${assignment.Vak})` : assignment.Titel,
                })
                .createSiblingElement('span', {
                    class: new Date(assignment.InleverenVoor) < dates.now ? 'st-widget-subitem-timestamp warn' : 'st-widget-subitem-timestamp',
                    innerText: makeTimestamp(assignment.InleverenVoor),
                });

            itemElement.createChildElement('span', {
                class: 'st-widget-subitem-row',
            })
                .createChildElement('div', {
                    class: 'st-widget-subitem-content',
                    innerHTML: assignment.Omschrijving?.replace(/(<br ?\/?>)/gi, '') || '',
                });

            let chips = [];
            if (assignment.BeoordeeldOp) chips.push({ name: i18n('chips.graded'), type: 'ok' });
            const chipsWrapper = itemElement.createChildElement('div', {
                class: 'st-chips-wrapper',
            });
            chips.forEach(chip => {
                createElement('span', chipsWrapper, {
                    class: `st-chip ${chip.type || 'info'}`,
                    innerText: chip.name,
                });
            });

            resolve(itemElement);
        });
    }

    optionsUpdated() {
        this.initialise();
    }

    static id = 'assignments';
    static requiredPermissions = ['EloOpdracht'];
    static possibleOptions = {
        pastDue: {
            title: "Niet-ingeleverde opdrachten na deadline",
            type: 'select',
            choices: [
                {
                    title: "Nog een week tonen",
                    value: 'week'
                },
                {
                    title: "Niet tonen",
                    value: 'none'
                },
                {
                    title: "Tonen",
                    value: 'all'
                }
            ]
        },
        view: {
            title: "Weergave",
            type: 'select',
            choices: [
                {
                    title: "Lijst",
                    value: 'regular',
                    default: true
                },
                {
                    title: "Alleen aantal",
                    value: 'compact'
                }
            ]
        }
    };
}

class LogsWidget extends Widget {
    async initialise() {
        let logs = await magisterApi.logs();

        this.header.dataset.amount = logs.length;
        if (logs.length < 1) this.element.classList.add('empty');;

        this.element.tabIndex = 0;
        this.element.addEventListener('click', () => {
            if (this.element.getAttribute('disabled') == 'true') return;
            window.location.href = '#/lvs-logboeken';
        });

        this.progressBar.dataset.visible = false;
    }

    static id = 'logs';
    static requiredPermissions = ['Logboeken'];
}

class ActivitiesWidget extends Widget {
    async initialise() {
        let logs = await magisterApi.activities();

        this.header.dataset.amount = logs.length;
        if (logs.length < 1) this.element.classList.add('empty');;

        this.element.tabIndex = 0;
        this.element.addEventListener('click', () => {
            if (this.element.getAttribute('disabled') == 'true') return;
            window.location.href = '#/elo/activiteiten';
        });

        this.progressBar.dataset.visible = false;
    }

    static id = 'activities';
    static requiredPermissions = ['Activiteiten'];
}

class GradesWidget extends SlideshowWidget {
    #hiddenItems;

    async initialise() {
        this.#hiddenItems = new Set(Object.values((await getFromStorage('hiddenGrades', 'local') || [])));

        this.listItems = [
            ...(await magisterApi.gradesRecent()),
            ...(magisterApi.permissions.includes('EloOpdracht') ? (await magisterApi.assignmentsTop()).filter(item => item.Beoordeling?.length > 0) : [])
        ]
            .map(item => {
                const id = item.Id || item.kolomId;
                const date = new Date(item.ingevoerdOp || item.BeoordeeldOp);
                const unread = date > new Date(new Date(localStorage['st-grade-last-viewed'] || 0));
                const result = item.waarde || item.Beoordeling || '?';
                const value = isNaN(Number(result.replace(',', '.'))) ? null : Number(result.replace(',', '.'));
                const isSufficient = item.isVoldoende ?? (value && value >= Number(syncedStorage['suf-threshold']) && value <= 10);
                return {
                    ...item, id, date, unread, result, value, isSufficient,
                    omschrijving: item.omschrijving || item.Titel,
                    vak: item.vak || {
                        code: item.Vak ? `${item.Vak} (opdr.)` : "opdr.",
                        omschrijving: item.Vak ? `${item.Vak} (beoordeelde opdracht)` : "Beoordeelde opdracht"
                    },
                    weegfactor: item.weegfactor || 0,
                    kolomId: item.kolomId || item.Id,
                    isAssignment: !!item.Id
                };
            })
            .sort((a, b) => b.date - a.date);

        super.initialise();

        this.header.innerText = this.listItems.some(grade => grade.unread) ? i18n('widgets.newGrades') : i18n('widgets.latestGrade')

        this.element.tabIndex = 0;

        if (this.constructor.options.rotate == 'true' && this.listItems?.length > 1) {
            let interval = setInterval(() => {
                if (!this.element || this.listItems?.length <= 1) clearInterval(interval)
                if (this.element.matches(':hover')) return
                this.currentSlide++;
            }, 20000)
        }
    }

    async drawSlideItem(grade, index) {
        return new Promise(resolve => {
            let itemElement = super.drawSlideItem(grade, index);

            itemElement.setAttributes({
                class: 'st-widget-grades-item',
                dataset: {
                    unread: grade.unread,
                    hidden: this.#hiddenItems.has(grade.id) || this.constructor.options.filter == 'never' || (this.constructor.options.filter == 'sufficient' && !grade.isSufficient),
                    great: this.constructor.options.rotate == 'true' && grade.value > 8.9 && grade.value <= 10,
                    insuf: syncedStorage['insuf-red'] && !grade.isSufficient && grade?.weegfactor > 0,
                    isAssignment: grade.isAssignment,
                }
            });

            itemElement.createChildElement('span', {
                class: 'st-widget-grades-item-rslt',
                innerText: grade.result,
            });

            itemElement.createChildElement('span', {
                class: 'st-widget-grades-item-subj',
                innerText: grade.vak.omschrijving.charAt(0).toUpperCase() + grade.vak.omschrijving.slice(1)
            });
            itemElement.createChildElement('span', {
                class: 'st-widget-grades-item-info',
                innerText: grade.isAssignment ? grade.omschrijving : `${grade.omschrijving} (${grade.weegfactor || 0}×)`
            });
            itemElement.createChildElement('span', {
                class: 'st-widget-grades-item-date',
                innerText: makeTimestamp(grade.date)
            });

            let itemHide = itemElement.createChildElement('button', {
                class: 'st-widget-grades-item-hide st-button icon tertiary',
                dataset: { icon: this.#hiddenItems.has(grade.id) ? '' : '' },
                title: this.#hiddenItems.has(grade.id) ? i18n('show') : i18n('hide')
            });

            itemHide.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();
                if (this.#hiddenItems.has(grade.id)) {
                    this.#hiddenItems.delete(grade.id);
                    localStorage['hiddenGrades'] = [...this.#hiddenItems];
                    itemHide.setAttributes({
                        dataset: { icon: this.#hiddenItems.has(grade.id) ? '' : '' },
                        title: this.#hiddenItems.has(grade.id) ? i18n('show') : i18n('hide')
                    });
                    itemElement.dataset.hidden = this.#hiddenItems.has(grade.id);
                } else {
                    this.#hiddenItems.add(grade.id);
                    localStorage['hiddenGrades'] = [...this.#hiddenItems];
                    itemHide.setAttributes({
                        dataset: { icon: this.#hiddenItems.has(grade.id) ? '' : '' },
                        title: this.#hiddenItems.has(grade.id) ? i18n('show') : i18n('hide')
                    });
                    itemElement.dataset.hidden = this.#hiddenItems.has(grade.id);
                }
            });

            itemElement.addEventListener('click', async (e) => {
                const years = await magisterApi.years();
                const gradesForYear = await magisterApi.gradesForYear(years[0]);

                const g = gradesForYear.find(g => grade.kolomId === g.CijferKolom.Id);
                if (!g) {
                    notify('snackbar', "Dit specifieke cijfer kon niet worden gevonden in je cijferlijst.");
                    return;
                }

                const dialog = new GradeDetailDialog(g, years[0]);
                dialog.show();
            });

            resolve(itemElement);
        });
    }

    optionsUpdated() {
        this.initialise();
    }

    static id = 'grades';
    static disclaimer = null;
    static requiredPermissions = ['Cijfers'];
    static possibleOptions = {
        rotate: {
            title: "Automatisch rouleren",
            type: 'select',
            choices: [
                {
                    title: "Elke 20 seconden",
                    value: 'true'
                },
                {
                    title: "Uit",
                    value: 'false'
                }
            ]
        },
        filter: {
            title: "Beoordeling weergeven",
            type: 'select',
            choices: [
                {
                    title: "Altijd",
                    value: 'always'
                },
                {
                    title: "Alleen voldoendes",
                    value: 'sufficient'
                },
                {
                    title: "Nooit",
                    value: 'never'
                }
            ]
        }
    }
}

class DigitalClockWidget extends Widget {
    timeElement;
    #interval;
    #lessonPeriods;
    #lessonPeriodsContainer;

    async initialise() {
        this.header.remove();

        if (this.constructor.options.shape == 'strip')
            this.element.classList.add('strip');

        this.timeElement = this.element.createChildElement('p', {
            id: 'st-widget-digitalclock-time',
        });
        for (let i = 0; i < 8; i++) {
            this.timeElement.createChildElement('span');
        }

        this.#updateClock();
        setTimeout(() => {
            this.#interval = setIntervalImmediately(() => {
                this.#updateClock();
            }, 1000);
        }, 1000 - (new Date().getTime() % 1000));

        this.element.tabIndex = 0;
        this.element.addEventListener('click', () => {
            if (this.element.getAttribute('disabled') == 'true') return;
            if (!document.fullscreenElement) this.element.requestFullscreen();
            else document.exitFullscreen();
        });

        const rawLessonPeriods = [
            ...new Set(
                (await magisterApi.events())
                    .filter(event => new Date(event.Start).isToday() && event.Lokatie?.length > 0 && event.LesuurVan && event.LesuurTotMet)
                    .map(event => JSON.stringify({ start: event.Start, end: event.Einde }))
            )
        ]
            .map(event => JSON.parse(event))
            .sort((a, b) => new Date(a.start) - new Date(b.start));

        this.#lessonPeriods = [];

        for (let i = 0; i < rawLessonPeriods.length; i++) {
            const current = rawLessonPeriods[i];
            this.#lessonPeriods.push(current);

            if (i < rawLessonPeriods.length - 1) {
                const next = rawLessonPeriods[i + 1];
                const currentEnd = new Date(current.end);
                const nextStart = new Date(next.start);

                // Insert break if there's a gap
                if (currentEnd < nextStart) {
                    this.#lessonPeriods.push({
                        start: current.end,
                        end: next.start,
                        break: true
                    });
                }
            }
        }

        this.#displayEvents();

        this.progressBar.dataset.visible = false;
    }

    async #displayEvents() {
        if (!this.#lessonPeriods?.length > 0) return;
        this.#lessonPeriodsContainer = this.element.createChildElement('div', {
            id: 'st-widget-digitalclock-lesson-periods',
            innerText: '',
        });

        for (const period of this.#lessonPeriods) {
            this.#lessonPeriodsContainer.createChildElement('div', {
                style: {
                    flexGrow: Math.max((new Date(period.end) - new Date(period.start)) / 60000, 1),
                    opacity: period.break ? 0.5 : 1
                }
            })
        }

        this.#updateClock();
    }

    #updateClock() {
        if (!this.element) return clearInterval(this.#interval);

        let timeString = document.fullscreenElement || this.constructor.options.showSeconds == 'show'
            ? dates.now.toLocaleTimeString('nl-NL', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', second: '2-digit' })
            : dates.now.toLocaleTimeString('nl-NL', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit' });

        for (let i = 0; i < this.element.children[1].children.length; i++) {
            const child = this.element.children[1].children[i];
            child.innerText = timeString[i] || '';
        }

        // logic to update the progress bars
        const now = new Date();
        if (this.#lessonPeriodsContainer) {
            for (const periodElement of this.#lessonPeriodsContainer.children) {
                const period = this.#lessonPeriods[Array.from(this.#lessonPeriodsContainer.children).indexOf(periodElement)];
                const start = new Date(period.start);
                const end = new Date(period.end);
                const progress = (now - start) / (end - start);
                periodElement.style.setProperty('--progress', Math.min(Math.max(progress, 0), 1));
                periodElement.dataset.done = now >= end;
            }
        }
    }

    optionsUpdated() {
        this.#updateClock();
    }

    static id = 'digitalclock';
    static disclaimer = 'widgetClockDisclaimer';
    static displayByDefault = false;
    static possibleOptions = {
        showSeconds: {
            title: "Seconden tonen",
            type: 'select',
            choices: [
                {
                    title: "Weergeven",
                    value: 'show'
                },
                {
                    title: "Verbergen",
                    value: 'hide'
                }
            ]
        },
        shape: {
            title: "Vorm",
            type: 'select',
            choices: [
                {
                    title: "Tegel",
                    value: 'regular'
                },
                {
                    title: "Strook",
                    value: 'strip',
                    default: true
                }
            ]
        }
    }
}
let schedule, widgets,
    listViewEnabledSetting = syncedStorage['start-schedule-view'] === 'list',
    listViewEnabled = listViewEnabledSetting,
    showNextDaySetting = syncedStorage['start-schedule-extra-day'] ?? true;

// Run at start and when the URL changes 
runModule('start', today)
addEventListener('hashchange', () => runModule('start', today))

// Page 'Vandaag'
async function today() {
    console.debug('hashchange', document.location.href)

    if (!(document.location.href.includes('#/vandaag') && syncedStorage['start-enabled'])) return

    console.debug("Rendering Start")

    let widgetsCollapsedSetting = await getFromStorage('start-widgets-collapsed', 'local') ?? false,
        widgetsCollapsed = widgetsCollapsedSetting ?? false,
        hourHeightSetting = await getFromStorage('start-hour-height', 'local') || 110,
        mainView = await awaitElement('div.view.ng-scope'),
        container = element('div', 'st-start', mainView, { 'data-widgets-collapsed': widgetsCollapsed }),
        fab = element('div', 'st-start-fab', container, { class: 'st-visible' })

    listViewEnabledSetting = syncedStorage['start-schedule-view'] === 'list'
    listViewEnabled = listViewEnabledSetting
    showNextDaySetting = syncedStorage['start-schedule-extra-day'] ?? true

    let todayCollapseWidgets

    // Automagically collapse the widgets panel when it's necessary
    widgetsCollapsed = widgetsCollapsed || window.innerWidth < 1100
    container.scrollLeft = 0
    verifyDisplayMode()
    window.addEventListener('resize', () => {
        widgetsCollapsed = widgetsCollapsed || window.innerWidth < 1100
        verifyDisplayMode()
    })

    schedule = new Schedule(container, hourHeightSetting);
    widgets = new Widgets(container);

    // Controls (bottom right of page)
    setTimeout(() => fab.classList.remove('st-visible'), 2000)

    const zoomWrapper = fab.createChildElement('div', {
        id: 'st-start-edit-zoom',
        class: 'st-widget-controls-button-group'
    })

    zoomWrapper.createChildElement('button', {
        id: 'st-start-edit-zoom-out',
        class: 'st-button icon',
        dataset: { icon: '' },
        title: i18n('scaleDown')
    }).addEventListener('click', () => modifyZoom(schedule.hourHeight - (0.05 * 110)));

    const zoomReset = zoomWrapper.createChildElement('button', {
        id: 'st-start-edit-zoom-reset',
        class: 'st-button tertiary',
        innerText: (schedule.hourHeight / 110).toLocaleString(locale, { style: 'percent' }),
        title: i18n('scaleReset')
    });
    zoomReset.addEventListener('click', () => modifyZoom(110));

    zoomWrapper.createChildElement('button', {
        id: 'st-start-edit-zoom-in',
        class: 'st-button icon',
        dataset: { icon: '+' },
        title: i18n('scaleUp')
    }).addEventListener('click', () => modifyZoom(schedule.hourHeight + (0.05 * 110)));

    function modifyZoom(newValue) {
        schedule.hourHeight = newValue;
        zoomReset.innerText = (schedule.hourHeight / 110).toLocaleString(locale, { style: 'percent' });
    }

    const editWrapper = fab.createChildElement('div', {
        id: 'st-start-edit',
        class: 'st-widget-controls-button-group'
    })

    // Teacher names editor button
    editWrapper.createChildElement('button', {
        id: 'st-start-edit-teachers',
        class: 'st-button icon',
        dataset: { icon: '' },
        title: i18n('editTeachers')
    })
        .addEventListener('click', () => new TeacherNamesDialog().show());

    const editWidgetsButton = editWrapper.createChildElement('button', {
        id: 'st-start-edit-widgets',
        class: 'st-button icon',
        dataset: { icon: '' },
        title: i18n('editWidgets')
    });
    editWidgetsButton.addEventListener('click', () => new WidgetEditorDialog().show());

    if (!widgetsCollapsed && Math.random() < 0.1 && !(await getFromStorage('tooltipdismiss-start-widgets-new2', 'local') ?? false)) {
        setTimeout(() => {
            if (!document.body.contains(editWidgetsButton)) return;
            const rect = editWidgetsButton.getBoundingClientRect()
            const tooltip = document.body.createChildElement('div', {
                id: 'st-widgets-edit-tooltip',
                innerText: i18n('tooltips.startWidgetsNew'),
                style: {
                    bottom: `${window.innerHeight - rect.top}px`,
                    right: `${window.innerWidth - rect.right}px`,
                    translate: '8px -16px'
                }
            })
            editWidgetsButton.addEventListener('click', () => {
                tooltip.classList.add('st-hidden')
                saveToStorage('tooltipdismiss-start-widgets-new2', true, 'local')
            })
            setTimeout(() => tooltip.classList.add('st-hidden'), 20000)
        }, 2000)
    }

    // Side panel collapse/expand button
    todayCollapseWidgets = element('button', 'st-sch-collapse-widgets', fab, { class: 'st-button icon', 'data-icon': '', title: i18n('collapseWidgets') })
    todayCollapseWidgets.addEventListener('click', () => {
        widgetsCollapsed = !widgetsCollapsed
        widgetsCollapsedSetting = widgetsCollapsed
        saveToStorage('start-widgets-collapsed', widgetsCollapsedSetting, 'local')
        verifyDisplayMode()
    })

    if (widgetsCollapsed && (!(await getFromStorage('start-widgets-collapsed-known', 'local') ?? false) || Math.random() < 0.01)) {
        setTimeout(() => {
            const rect = todayCollapseWidgets.getBoundingClientRect()
            const tooltip = element('div', 'st-widgets-collapsed-tooltip', document.body, { class: 'st-hidden', innerText: "Het widgetpaneel is ingeklapt. Gebruik de knop met de pijltjes om hem weer uit te klappen.", style: `bottom: ${window.innerHeight - rect.top} px; right: ${window.innerWidth - rect.right} px; translate: 8px - 16px; ` })
            setTimeout(() => tooltip.classList.remove('st-hidden'), 200)
            todayCollapseWidgets.addEventListener('click', () => {
                tooltip.classList.add('st-hidden')
                saveToStorage('start-widgets-collapsed-known', true, 'local')
            })
            setTimeout(() => {
                tooltip.classList.add('st-hidden')
            }, 20000)
        }, 2000)
    }

    // Allow for keyboard navigation
    document.removeEventListener('keydown', keydown); // Remove any existing listener
    document.addEventListener('keydown', keydown);

    function verifyDisplayMode() {
        container.setAttribute('data-widgets-collapsed', widgetsCollapsed)
        container.scrollLeft = 0
    }
}

class Widgets {
    element;

    static widgetClasses = {
        logs: LogsWidget,
        activities: ActivitiesWidget,
        grades: GradesWidget,
        messages: MessagesWidget,
        homework: HomeworkWidget,
        assignments: AssignmentsWidget,
        digitalclock: DigitalClockWidget
    }

    static get sortedWidgetClasses() {
        const widgetOrder = Object.values(localStorage['start-widget-order'] || defaultWidgetOrder);
        return Object.fromEntries(Object.entries(this.widgetClasses).sort((a, b) => {
            const indexA = widgetOrder.indexOf(a[0]) ?? 999;
            const indexB = widgetOrder.indexOf(b[0]) ?? 999;
            return indexA - indexB;
        }));
    }

    constructor(parentElement = document.getElementById('st-start')) {
        this.element = parentElement.createChildElement('div', { id: 'st-widgets', innerText: '' });

        this.#drawWidgets();
    }

    async refresh() {
        this.element.innerText = '';
        await this.#drawWidgets();
    }

    async #drawWidgets() {
        await magisterApi.updateAccountInfo();

        for (const [widgetKey, widgetClass] of Object.entries(Widgets.sortedWidgetClasses)) {
            if (widgetClass.isEnabled && widgetClass.hasRequiredPermissions) {
                await new Promise(async (resolve) => {
                    const widgetInstance = new widgetClass();
                    const widgetElement = widgetInstance.drawWidget(this.element);

                    resolve(widgetElement);
                });
            }
        }
    }
}

class WidgetEditorDialog extends Dialog {
    #progressBar;
    #column1;
    #column2;

    constructor() {
        super({ closeIcon: '' });

        this.body.classList.add('st-widget-editor-dialog');

        this.#column1 = createElement('div', this.body, { class: 'st-dialog-column' });
        this.#column1.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('editWidgets') });

        this.#column2 = createElement('div', this.body, { class: 'st-dialog-column', style: { display: 'none' } });
        this.#column2.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('editWidget') });

        this.#progressBar = this.element.createChildElement('div', { class: 'st-progress-bar' });
        this.#progressBar.createChildElement('div', { class: 'st-progress-bar-value indeterminate' });

        this.#drawWidgetEditorDialog();

        this.element.addEventListener('close', () => {
            widgets = new Widgets();
        })
    }

    async #drawWidgetEditorDialog() {
        await magisterApi.updateAccountInfo()


        for (const [widgetKey, widgetClass] of Object.entries(Widgets.sortedWidgetClasses)) {
            const widgetElement = this.#column1.createChildElement('div', {
                class: 'st-widget-list-item',
                style: widgetClass.hasRequiredPermissions ? '' : 'display: none;',
            });

            // Assign a data attribute to identify this widget and make it draggable
            widgetElement.dataset.widgetId = widgetClass.id;
            widgetElement.draggable = true;

            // Drag event listeners
            widgetElement.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', widgetClass.id);
                e.currentTarget.classList.add('dragging');
            });
            widgetElement.addEventListener('dragend', (e) => {
                e.currentTarget.classList.remove('dragging');
                this.#saveNewOrder();
            });
            widgetElement.addEventListener('dragover', (e) => {
                e.preventDefault();
                const dragging = this.#column1.querySelector('.dragging');
                if (dragging && dragging !== widgetElement) {
                    // Insert the dragged element before the current hovered element
                    this.#column1.insertBefore(dragging, widgetElement);
                }
            });

            widgetElement.createChildElement('h4', {
                innerText: i18n(`widgets.${widgetClass.id}`),
            });

            if (Object.keys(widgetClass.possibleOptions).length) {
                widgetElement.createChildElement('button', {
                    class: 'st-button icon',
                    dataset: { icon: '' },
                    title: i18n('editWidget')
                })
                    .addEventListener('click', () => this.#drawWidgetSettings(widgetClass));
            }

            const displayToggleWrapper = widgetElement.createChildElement('div', {
                class: 'st-segmented-control'
            });

            const show = displayToggleWrapper.createChildElement('button', {
                class: 'st-button segment icon',
                dataset: { icon: '' },
                title: i18n('show')
            });
            const hide = displayToggleWrapper.createChildElement('button', {
                class: 'st-button segment icon warn',
                dataset: { icon: '' },
                title: i18n('hide')
            });
            show.addEventListener('click', () => {
                widgetClass.isEnabled = true;
                updateState();
            });
            hide.addEventListener('click', () => {
                widgetClass.isEnabled = false;
                updateState();
            });

            updateState();

            function updateState() {
                widgetElement.classList.toggle('active', widgetClass.isEnabled);
                show.classList.toggle('active', widgetClass.isEnabled);
                hide.classList.toggle('active', !widgetClass.isEnabled);
            }
        }

        this.#progressBar.dataset.visible = false;
    }

    #saveNewOrder() {
        const newOrder = Array.from(this.#column1.querySelectorAll('.st-widget-list-item'))
            .map(el => (el instanceof HTMLElement ? el.dataset.widgetId : undefined));
        localStorage['start-widget-order'] = newOrder;
    }

    #drawWidgetSettings(widgetClass) {
        this.#column2.innerText = '';
        this.#column2.style.display = 'block';

        this.#column2.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('editWidget') + ': ' + i18n(`widgets.${widgetClass.id}`) });

        const optionsContainer = this.#column2.createChildElement('div', { class: 'st-widget-options' });

        for (const [optKey, opt] of Object.entries(widgetClass.possibleOptions)) {
            const label = optionsContainer.createChildElement('label', { innerText: opt.title });

            const select = label.createChildElement('select', { class: 'st-select' });
            for (const choice of opt.choices) {
                select.createChildElement('option', {
                    innerText: choice.title,
                    value: choice.value,
                    selected: widgetClass.options[optKey] === choice.value ? true : undefined
                });
            }
            select.addEventListener('change', () => {
                widgetClass.options[optKey] = select.value;
            });
        }
    }
}

function keydown(event) {
    // guard against focusing inputs, textareas or content-editable elements
    if (document.activeElement instanceof HTMLInputElement
        || document.activeElement instanceof HTMLTextAreaElement
        || (document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable)) return;
    if (event.key === 'ArrowLeft') schedule?.headerControls.moveBackward.click();
    else if (event.key === 'ArrowRight') schedule?.headerControls.moveForward.click();
}

function getEventChips(event) {
    const infoTypes = {
        1: { name: i18n('chips.hw'), type: 'info' },
        2: { name: i18n('chips.pw'), type: 'important' },
        3: { name: i18n('chips.prelim'), type: 'important' },
        4: { name: i18n('chips.so'), type: 'important' },
        5: { name: i18n('chips.mo'), type: 'important' },
        6: { name: i18n('chips.info'), type: 'info' },
    }

    let chips = []

    if (event.Status == 4 || event.Status == 5) chips.push({ name: i18n('chips.cancelled'), type: 'warn' })
    if (event.Type === 7 && event.Lokatie?.length > 0) chips.push({ name: i18n('chips.kwtregistered'), type: 'ok' })
    else if (event.Type === 7) chips.push({ name: i18n('chips.kwt'), type: 'info' })
    if (event.Type === 103) chips.push({ name: i18n('chips.exam'), type: 'info' })
    if (event.InfoType) {
        let chip = infoTypes[event.InfoType] || { name: `Infotype ${event.InfoType} `, type: 'info' }
        if (event.Afgerond) chip.type = 'ok'
        chips.push(chip)
    }
    if (event.HeeftBijlagen) chips.push({ name: i18n('chips.attachments'), type: 'info' })
    if (event.Opmerking?.length) chips.push({ name: i18n('chips.remark'), type: 'info' })
    if (event.Aantekening?.length) chips.push({ name: i18n('chips.annotation'), type: event.Aantekening.endsWith('[ST-completed]') ? 'ok' : 'info' })

    return chips
}

function isYearNotCurrent(fullYear) {
    if (fullYear instanceof Date) fullYear = fullYear.getFullYear();
    return fullYear !== dates.today.getFullYear();
}

function eventSubjects(event) {
    let subjectsArray = event.Vakken ? event.Vakken : event;
    let subjectsF = (subjectsArray?.map((vak, i) => {
        if (i === 0) return (vak.Naam || vak.description).charAt(0).toUpperCase() + (vak.Naam || vak.description).slice(1)
        return (vak.Naam || vak.description)
    }) || []).join(', ');
    if (!subjectsF?.length) return null;
    return subjectsF;
}

function eventTeachers(event) {
    let teachersArray = event.Docenten ? event.Docenten : event;
    return (teachersArray?.map((docent) => {
        return (syncedStorage['start-teacher-names']?.[(docent.Docentcode || docent.code)] || docent.Naam || `${docent.firstName} ${docent.lastName}`) + ` (${docent.Docentcode || docent.code})`;
    }) || []).join(', ');
}

function eventLocations(event) {
    let locationsArray = event.Lokalen ? event.Lokalen : event;
    return event.Lokatie || locationsArray.map(e => e.Naam || e.description).join(', ');
}

function makeTimestamp(d) {
    d = d instanceof Date ? d : new Date(d);

    const dateFormat = { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit' };
    if (isYearNotCurrent(d) || isYearNotCurrent(d)) dateFormat.year = 'numeric';

    if (d.isToday())
        return i18n('dates.todayAtTime', { time: d.toLocaleString(locale, { ...dateFormat }) })
    else if (d.isTomorrow())
        return i18n('dates.tomorrowAtTime', { time: d.toLocaleString(locale, { ...dateFormat }) })
    else if (d.isYesterday())
        return i18n('dates.yesterdayAtTime', { time: d.toLocaleString(locale, { ...dateFormat }) })
    else if (d.getTime() - dates.today.getTime() < daysToMs(5) && d.getTime() - dates.today.getTime() > 0)
        return i18n('dates.weekdayAtTime', { weekday: i18nArray('dates.weekdays')[d.getDay()], time: d.toLocaleString(locale, { ...dateFormat }) })
    else
        return d.toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', ...dateFormat })
}

async function createGreetingMessage(element) {
    const greetingsByHour = [
        [22, ...i18n('greetings.lateNight').split(';'), 'Bonsoir#', 'Buenas noches#', 'Guten Abend#'], // 22:00 - 23:59
        [18, ...i18n('greetings.evening').split(';'), 'Bonsoir#', 'Buenas tardes#', 'Guten Abend#'], // 18:00 - 21:59
        [12, ...i18n('greetings.afternoon').split(';'), 'Bonjour#', 'Buenas tardes!', 'Guten Mittag#'], // 12:00 - 17:59
        [6, ...i18n('greetings.morning').split(';'), 'Bonjour#', 'Buenos días#', 'Guten Morgen#'], // 6:00 - 11:59
        [0, ...i18n('greetings.earlyNight').split(';'), 'Bonjour#', 'Buenos días#', 'Guten Morgen#'] // 0:00 - 5:59
    ],
        greetingsGeneric = [...i18n('greetings.generic').split(';'), 'Yooo!', 'Hello, handsome.', 'Guten Tag#', 'Greetings#', 'Hey#', 'Hoi#', '¡Hola!', 'Ahoy!', 'Bonjour#', 'Buongiorno#', 'Namasté#', 'Howdy!', 'G\'day!', 'Oi mate!', 'Aloha!', 'Ciao!', 'Olá!', 'Salut#', 'Saluton!', 'Hei!', 'Hej!', 'Salve!', 'Bom dia#', 'Zdravo!', 'Shalom!', 'Γεια!', 'Привіт!', 'Здравейте!', '你好！', '今日は!', '안녕하세요!', 'Hé buur!']

    let possibleGreetings = []
    for (let i = 0; i < greetingsByHour.length; i++) {
        const e = greetingsByHour[i]
        if (dates.now.getHours() >= Number(e[0])) {
            e.shift()
            possibleGreetings.push(...e, ...e, ...e) // hour-bound greetings have 3x more chance than generic ones
            break
        }
    }
    possibleGreetings.push(...greetingsGeneric)
    const greeting = possibleGreetings.random()
        .replace('#', Math.random() < 0.8 ? '.' : '!')
        .replace('%s', dates.now.getFormattedDay())
        .replace('%n', (await magisterApi.accountInfo())?.Persoon?.Roepnaam || '');
    if (locale === 'fr-FR') greeting.replace(/\s*(!|\?)+/, ' $1')

    element.innerText = greeting.slice(0, -1);
    element.dataset.lastLetter = greeting.slice(-1);
}

class TeacherNamesDialog extends Dialog {
    #progressBar;
    #list;
    #newTeacherNames = {};

    constructor() {
        super({
            buttons: [
                {
                    innerText: i18n('save'),
                    dataset: { icon: '' },
                    callback: () => this.save()
                }
            ],
            closeText: i18n('cancel')
        });
        this.body.classList.add('st-teacher-names-dialog');

        this.body.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('editTeachers') });

        this.#list = this.body.createChildElement('div', { class: 'st-teacher-names-list' });

        this.#progressBar = this.element.createChildElement('div', { class: 'st-progress-bar' });
        this.#progressBar.createChildElement('div', { class: 'st-progress-bar-value indeterminate' });

        this.#loadAdditionalTeachers();
    }

    async save() {
        syncedStorage['start-teacher-names'] = this.#newTeacherNames;
        // await saveToStorage('start-teacher-names', this.#newTeacherNames);
        schedule?.redraw();
        // todayWidgets();

        notify('snackbar', i18n('saved'));

        this.close();
    }

    async #loadAdditionalTeachers() {
        const events = await magisterApi.events();
        if (!events) return;

        const eventsTeachers = events?.flatMap(item => item.Docenten).filter((value, index, self) =>
            index === self.findIndex((t) => (
                t.Docentcode === value.Docentcode
            ))
        );

        const allTeacherNames = {
            ...syncedStorage['start-teacher-names'],
            ...eventsTeachers.reduce((obj, item) => (obj[item.Docentcode] = syncedStorage['start-teacher-names']?.[item.Docentcode] || null, obj), {}),
        };

        this.#newTeacherNames = { ...syncedStorage['start-teacher-names'] };

        for (const [key, value] of Object.entries(allTeacherNames).sort((a, b) => a[0].localeCompare(b[0])) || []) {
            const teacherName = eventsTeachers.find(item => item.Docentcode === key)?.Naam
            this.#list.createChildElement('div')
                .createChildElement('label', {
                    innerText: key,
                    style: { textDecoration: teacherName ? 'underline' : 'none' },
                    title: teacherName
                        ? (value
                            ? `Je hebt ${key} (${teacherName}) een bijnaam gegeven en\ndeze docent komt ook voor in je rooster van de komende 6 weken.`
                            : `Je hebt ${key} (${teacherName}) geen bijnaam gegeven, maar\ndeze docent komt wel voor in je rooster van de komende 6 weken.`)
                        : `Je hebt ${key} eerder een bijnaam gegeven, maar\ndeze docent komt niet voor in je rooster van de komende 6 weken.`
                })
                .createSiblingElement('input', { class: 'st-input', value: value || '', placeholder: teacherName || '' })
                .addEventListener('change', async (event) => {
                    const newValue = event.target.value;

                    if (!newValue || newValue.length === 0) {
                        delete this.#newTeacherNames[key];
                    } else {
                        this.#newTeacherNames[key] = newValue;
                    }
                });

            this.#progressBar.dataset.visible = false;
        }
    }
}
let now = new Date()
let user = {}
let years = []
let wrappedPage = 0

const range1 = { start: new Date(now.getFullYear() + '-06-12 16:00'), end: new Date(now.getFullYear() + '-09-23 00:00') } // June 12 - September 22
const range2 = { start: new Date(now.getFullYear() + '-06-27 00:00'), end: new Date(now.getFullYear() + '-09-23 00:00') } // June 27 - September 22
const range3 = { start: new Date(now.getFullYear() + '-07-04 00:00'), end: new Date(now.getFullYear() + '-09-23 00:00') } // July  4 - September 22
const isInRange = (range) => now >= range.start && now <= range.end;
// vakantie N: 12 juli t/m 24 augustus 2025
// vakantie M: 19 juli t/m 31 augustus 2025
// vakantie Z: 5 juli t/m 17 augustus 2025

const gradients = ['linear-gradient(to right, #485563, #29323c)', 'linear-gradient(105deg, #485596, #29326A)', 'linear-gradient(105deg, #775596, #55326A)', 'linear-gradient(105deg, rgb(150,85,128), rgb(106,50,95))', 'linear-gradient(105deg, rgb(150,85,99), rgb(106,50,50))', 'linear-gradient(105deg, rgb(150,110,85), rgb(106,75,50))', 'linear-gradient(105deg, rgb(150,138,85), rgb(106,99,70))', 'linear-gradient(105deg, rgb(134,150,85), rgb(91,106,50))', 'linear-gradient(105deg, rgb(106,150,85), rgb(59,106,50))', 'linear-gradient(105deg, rgb(72,130,90), rgb(46,96,62))', 'linear-gradient(105deg, rgb(85,150,129), rgb(50,106,97))', 'linear-gradient(105deg, rgb(85,139,150), rgb(50,92,106))', 'linear-gradient(105deg, rgb(85,117,150), rgb(50,73,106))', 'linear-gradient(105deg, rgb(85,97,150), rgb(50,51,106))', 'linear-gradient(105deg, rgb(120,160,160), rgb(50,99,96))', 'linear-gradient(105deg, rgb(154,140,80), rgb(110,106,60))']

runModule('wrapped', checkWrapped);

async function checkWrapped() {
    if ((now >= range1.start && now <= range1.end)) {

        user = await magisterApi.accountInfo()

        years = [...await magisterApi.years()]
            .filter(year => Number(year.einde.split('-')[0]) <= now.getFullYear()) // Filter years to not include the upcoming school year
            .sort((a, b) => new Date(a.begin).getTime() - new Date(b.begin).getTime())

        let examInfo = {}
        let recentGrades = []

        await magisterApi.updateAccountInfo();

        if (magisterApi.permissions?.includes('ExamenTijdvak'))
            try {
                examInfo = await magisterApi.examsInfo(years.at(-1));
                years[years.length - 1].examInfo = examInfo;
            } catch (error) {
            }

        if (magisterApi.permissions?.includes('Cijfers'))
            try {
                recentGrades = await magisterApi.gradesRecent();
            } catch (error) {
            }

        // Determine if Wrapped should be shown

        if (true || examInfo && Object.keys(examInfo).length > 0 && !examInfo.doetVroegtijdig && isInRange(range1)) {
            // Final year student after exams in range1
            commenceWrapped(true);
        } else if (isInRange(range2) && recentGrades?.length > 0) {
            // Any student with grades in range2
            commenceWrapped(false);
        } else if (isInRange(range3)) {
            // Any student in range3
            commenceWrapped(false);
        }
    }

    let pressedKeys = [], konamiCode = "ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,KeyB,KeyA";
    window.addEventListener("keydown", function (e) {
        pressedKeys.push(e.code);
        if (pressedKeys.toString().indexOf(konamiCode) >= 0) {
            console.info("Konami code activated");
            pressedKeys = [];
            commenceWrapped(true);
        }
    }, true);
}

async function commenceWrapped(isFinalYearStudent) {
    let lastAccessYear = await getFromStorage('wrapped-accessed', 'local') || 0
    let used = false

    const appbarMetrics = await awaitElement('#st-appbar-metrics')

    const wrappedInvoke = element('button', 'st-wrapped-invoke', appbarMetrics, { title: "Study Tools Wrapped", innerText: "" })
    appbarMetrics.firstElementChild.before(wrappedInvoke)
    const endDateString = new Date(`${now.getFullYear()}-${range1.end.getMonth() + 1}-${range1.end.getDate() - 1}`).toLocaleDateString(locale, { day: 'numeric', month: 'long' })
    const wrappedInvokeTip = element('div', 'st-wrapped-invoke-tip', document.body, { class: 'hidden', innerText: `Study Tools Wrapped is terug!\nBeschikbaar t/m ${endDateString}.` })
    if (lastAccessYear !== now.getFullYear()) setTimeout(() => wrappedInvokeTip.classList.remove('hidden'), 100)
    setTimeout(() => wrappedInvokeTip.classList.add('hidden'), 30000)

    wrappedInvoke.addEventListener('click', async () => {
        if (wrappedInvoke.classList.contains('spinning')) return

        wrappedInvoke.innerText = ''
        wrappedInvoke.classList.add('spinning')

        let promiseArray = [constructWrapped(!isFinalYearStudent)]
        if ((now < range2.start) && !used) promiseArray.push(notify('dialog', "Je hebt toegang tot een voorproefje van Study Tools Wrapped. Er kan nog het één en ander veranderen.\n\nVergeet niet het overzicht van álle leerjaren aan het eind te bekijken!", null, null, { closeIcon: '', closeText: "Begrepen" }))

        const [wrappedDialog] = await Promise.all(promiseArray)

        wrappedInvoke.innerText = ''
        wrappedInvoke.classList.remove('spinning')

        wrappedDialog.showModal()

        if (wrappedPage === 0) {
            wrappedDialog.scrollLeft = 0
        }

        lastAccessYear = now.getFullYear()
        saveToStorage('wrapped-accessed', lastAccessYear, 'local')

        used = true
    })

}

async function constructWrapped(lastYearOnly) {
    return new Promise(async (resolve) => {

        if (document.getElementById('st-wrapped')) {
            resolve(document.getElementById('st-wrapped'))
            return
        }

        const dialog = element('dialog', 'st-wrapped', document.body, { class: 'st-modal' })
        const yearsWrapper = element('div', 'st-wrapped-years-wrapper', dialog)

        if (lastYearOnly) {
            years = [years.at(-1)]
        }

        for (let i = 0; i < years.length; i++) {
            const newElement = await constructWrappedForYear(i)
            yearsWrapper.append(newElement)
        }

        if (!lastYearOnly) {
            const newElement = await constructWrappedForYear(years.length)
            yearsWrapper.append(newElement)

            const previousButton = element('button', 'st-wrapped-prev', dialog, { class: 'st-button icon', 'data-icon': '', disabled: true })
            previousButton.addEventListener('click', () => {
                wrappedPage = Math.max(wrappedPage - 1, 0)
                document.querySelector(`.st-wrapped-year:nth-child(${wrappedPage + 1})`).scrollIntoView({ inline: 'start', behavior: 'smooth' })
                nextButton.disabled = wrappedPage === years.length - 1
                previousButton.disabled = wrappedPage === 0
            })
            const nextButton = element('button', 'st-wrapped-next', dialog, { class: 'st-button icon', 'data-icon': '' })
            nextButton.addEventListener('click', () => {
                wrappedPage = Math.min(wrappedPage + 1, years.length)
                document.querySelector(`.st-wrapped-year:nth-child(${wrappedPage + 1})`).scrollIntoView({ inline: 'start', behavior: 'smooth' })
                nextButton.disabled = wrappedPage === years.length - 1
                previousButton.disabled = wrappedPage === 0
            })
        }

        const escButton = element('button', 'st-wrapped-esc', dialog, { class: 'st-button icon', 'data-icon': '' })
        escButton.addEventListener('click', () => {
            dialog.close()
        })

        const infoButton = element('button', 'st-wrapped-info', dialog, { class: 'st-button icon', 'data-icon': '' })
        infoButton.addEventListener('click', async () => {
            await notify('dialog', "Welkom bij jouw Study Tools Wrapped!\n\nDeze samenvatting van het afgelopen jaar zie je aan het eind/begin van elk schooljaar in jouw Magister terug.\nHij geeft jou een gepersonaliseerde ervaring en zet je in de schijnwerpers door je prestaties van het jaar uit te lichten.\n\nVergelijk je Wrapped vooral met vrienden! Dat maakt mij blij :)", null, null, { index: 1, length: 3 })

            await notify('dialog', "Als je op bepaalde tegels klikt, krijg je meer informatie. \nExamenleerlingen kunnen door de verschillende leerjaren bladeren en zelfs een totaalplaatje zien.", null, null, { index: 2, length: 3 })

            await notify(
                'dialog',
                "Study Tools Wrapped is nog gloednieuw. De hele ervaring is veel te snel in elkaar geflanst, met relatief weinig tests en input.\nFeedback (in de vorm van suggesties en probleemrapporten) is daarom meer dan welkom!\n\nNeem contact met me op in de Discord-server. En deel ook vooral screenshots van jouw Wrapped of klets wat met de andere leden!",
                [
                    { innerText: "Discord", onclick: `window.open('https://discord.gg/2rP7pfeAKf')` },
                    // { innerText: "PayPal", onclick: `window.open('https://paypal.me/QkeleQ10')` }
                ], null, { index: 3, length: 3 })
        })

        resolve(dialog)

        async function constructWrappedForYear(i) {
            return new Promise(async (resolveYear) => {
                let year = JSON.parse(JSON.stringify((i === years.length ? {} : years[i]) || {}))

                let seed = cyrb128((year.groep?.code + year.lesperiode?.code) || (user.Persoon.Roepnaam + i))
                let rand = sfc32(seed[0], seed[1], seed[2], seed[3])

                const yearElement = element('div', null, null, { class: 'st-wrapped-year', style: `--gradient: ${gradients.random(seed)} ; --pattern: url('https://raw.githubusercontent.com/QkeleQ10/http-resources/main/study-tools/decorations/wrapped/${i === years.length ? 'a' : year.studie.code.match(/\d/gi)?.[0]}.svg')` })
                const yearTitleText = i === years.length ? "Study Tools Wrapped: alle leerjaren" : `Study Tools Wrapped: ${formatOrdinals(year.studie.code.match(/\d/gi)?.[0], true)} klas`
                const yearTitle = element('span', null, yearElement, { class: 'st-wrapped-year-title', innerText: yearTitleText })
                let cards = []

                yearTitle.addEventListener('click', () => {
                    yearTitle.innerText = `Study Tools Wrapped: ${year.groep?.omschrijving || '?'}`
                    setTimeout(() => {
                        yearTitle.innerText = yearTitleText
                    }, 2000)
                })

                yearTitle.addEventListener('dblclick', () => {
                    yearElement.style.setProperty('--gradient', gradients.random())
                })

                if (i === years.length) {
                    year.grades = years.filter(y => y.grades?.length).flatMap(y => y.grades)
                        .filter((grade, index, self) =>
                            index === self.findIndex((g) =>
                                g?.CijferKolom?.KolomKop === grade.CijferKolom.KolomKop &&
                                g?.CijferKolom?.KolomNaam === grade.CijferKolom.KolomNaam &&
                                g?.CijferStr === grade.CijferStr
                            )
                        )
                    year.events = years.filter(y => y.events?.length).flatMap(y => y.events)
                    year.absences = years.filter(y => y.absences?.length).flatMap(y => y.absences)
                    year.assignments = years.filter(y => y.assignments?.length).flatMap(y => y.assignments)
                } else {
                    if (magisterApi.permissions.includes('ExamenTijdvak'))
                        try {
                            if ((years.length - i) <= 2) year.examInfo ??= await magisterApi.examsInfo(year) || null
                            if ((years.length - i) <= 2) year.exams = await magisterApi.examsList(year) || []
                        } catch (error) { year.examInfo = null; year.exams = [] }
                    if (magisterApi.permissions.includes('Cijfers'))
                        try {
                            year.grades = (await magisterApi.gradesForYear(year) || [])
                                .filter(grade => grade.CijferKolom.KolomSoort == 1 && !isNaN(Number(grade.CijferStr.replace(',', '.'))) && (Number(grade.CijferStr.replace(',', '.')) <= 10) && (Number(grade.CijferStr.replace(',', '.')) >= 1))
                                .filter((grade, index, self) =>
                                    index === self.findIndex((g) =>
                                        g?.CijferKolom?.KolomKop === grade.CijferKolom.KolomKop &&
                                        g?.CijferKolom?.KolomNaam === grade.CijferKolom.KolomNaam &&
                                        g?.CijferStr === grade.CijferStr
                                    )
                                )
                                .sort((a, b) => new Date(a.DatumIngevoerd).getTime() - new Date(b.DatumIngevoerd).getTime())
                        } catch (error) { year.grades = [] }
                    if (magisterApi.permissions.includes('Afspraken'))
                        try {
                            year.events = (await magisterApi.events(new Date(year.begin), new Date(year.einde))).filter(event => !event.Omschrijving.includes('DrumWorks')) || []
                        } catch (error) { year.events = [] }
                    if (magisterApi.permissions.includes('Absenties'))
                        try {
                            year.absences = await magisterApi.absencesForYear(year) || []
                        } catch (error) { year.absences = [] }
                    if (magisterApi.permissions.includes('EloOpdracht'))
                        try {
                            year.assignments = await magisterApi.assignmentsForYear(year) || []
                        } catch (error) { year.assignments = [] }
                }

                years[i] = year

                const teacherNames = await getFromStorage('start-teacher-names') || await getFromStorage('teacher-names', 'local') || {}

                if (year.examInfo && Object.keys(year.examInfo).length > 0) {
                    if (year.exams?.length > 0) {
                        const card = element('div', null, null, { class: 'st-wrapped-card', style: 'grid-row: span 5;', 'data-icon': '' })
                        element('span', null, card, { class: 'st-w-text', innerText: `Dit jaar deed je ${year.examInfo.doetVroegtijdig ? 'vroegtijdig ' : ''}examen in ${year.exams.length > 1 ? (year.exams.length + ' vakken') : year.exams[0]?.omschrijving}.` })
                        let examLocationHashmap = {}
                        year.exams.map(exam => exam.lokalen?.[0]?.omschrijving).forEach(location => {
                            examLocationHashmap[location] ??= 0
                            examLocationHashmap[location]++
                        })
                        const mostCommonExamLocation = (Object.entries(examLocationHashmap).sort((a, b) => b[1] - a[1])?.[0])
                        if (year.exams.length > 1) element('span', null, card, { class: 'st-w-text-small', innerText: (mostCommonExamLocation[1] === year.exams.length ? 'Je maakte al je examens in ' : mostCommonExamLocation[1] + ' van je examens maakte je in ') + (mostCommonExamLocation[0] === 'Sporthal' ? 'de gymzaal' : mostCommonExamLocation[0]) + '.' })
                        cards.push(card)
                    } else {
                        const card = element('div', null, null, { class: 'st-wrapped-card', style: 'grid-row: span 4;', 'data-icon': '' })
                        element('span', null, card, { class: 'st-w-text', innerText: `Dit jaar deed je ${year.examInfo.doetVroegtijdig ? 'vroegtijdig ' : ''}examen.` })
                        cards.push(card)
                    }
                }

                const lowerBound = (syncedStorage['c-minimum'] ?? 1);
                const upperBound = (syncedStorage['c-maximum'] ?? 10);

                if (year.grades?.length > 0) {
                    const card1 = element('div', null, null, { class: 'st-wrapped-card', style: 'grid-row: span 7; grid-column: span 2;', innerText: `${year.grades.length} cijfers`, 'data-icon': '' })
                    const chartArea =
                        element('div', `st-wrapped-graph-${i}`, card1, { class: 'st-w-grade-chart st-force-light' })
                    createIndexedLineChart(
                        chartArea,
                        year.grades
                            .map(grade => Number(grade.CijferStr?.replace(',', '.'))),
                        null,
                        {
                            minY: lowerBound,
                            maxY: upperBound,
                            yGridCount: upperBound - lowerBound,
                            showMovingAverage: true,
                            label: (i, v, ma) => `${v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        }
                    )
                    cards.push(card1)

                    const card2 = element('div', null, null, { class: 'st-wrapped-card grid external-link', style: 'grid-row: span 4; grid-template-rows: auto auto; grid-template-columns: 5fr auto 4fr; padding-inline: 16px;', 'data-icon': '' })
                    element('div', null, card2, { class: 'st-w-text-small', innerText: 'gemiddeld cijfer', style: 'grid-row: 1; grid-column: 1;' })
                    element('div', null, card2, { class: 'st-w-metric', innerText: calculateMean(year.grades.map(grade => Number(grade.CijferStr?.replace(',', '.')))).toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 }), style: 'grid-row: 2; grid-column: 1;' })
                    element('div', null, card2, { class: 'st-w-line-vertical', style: 'grid-row: 1 / -1; grid-column: 2;' })
                    element('div', null, card2, { class: 'st-w-text-tiny', innerText: Number(syncedStorage['suf-threshold']) === 5.5 ? 'voldoendes' : `voldoendes (≥ ${Number(syncedStorage['suf-threshold']).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })})`, style: 'grid-row: 1; grid-column: 3;' })
                    element('div', null, card2, { class: 'st-w-metric-med', innerText: (year.grades.filter(grade => { return Number(grade.CijferStr?.replace(',', '.')) >= Number(syncedStorage['suf-threshold']) }).length / year.grades.length * 100).toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + '%', style: 'grid-row: 2; grid-column: 3;' })
                    card2.addEventListener('click', async (event) => { event.stopPropagation(); dialog.close(); window.location.hash = '#/cijfers/cijferoverzicht'; })
                    cards.push(card2)
                }

                if (year.events?.length > 0) {
                    const normalLessons = year.events.filter(event => event.LesuurVan && event.LesuurTotMet && event.Status !== 5 && event.Lokatie?.length > 0 && event.Omschrijving != 'amablok_bb')
                    const attendedLessons = normalLessons
                        .filter(event => !year.absences || !year.absences?.some(absence => absence.AfspraakId === event.Id))
                    const msAttended = attendedLessons
                        .reduce((accumulator, event) => accumulator + (new Date(event.Einde).getTime() - new Date(event.Start).getTime()), 0)
                    const kwtLessons = year.events.filter(event => event.Type === 7)
                    const kwtLessonsSignedUp = kwtLessons.filter(event => event.Lokatie?.length > 0 && event.Omschrijving?.length > 0)

                    {
                        const card1 = element('div', null, null, { class: 'st-wrapped-card interactable', style: 'grid-row: span 6;', 'data-icon': '' })
                        element('span', null, card1, { class: 'st-w-metric', innerText: year.events.length })
                        element('span', null, card1, { class: 'st-w-text', innerText: 'agenda-items' })

                        const slides = [`Waarvan ${normalLessons.length} gewone lesuren.`, `Waarvan er ${year.events.filter(item => item.Status === 5).length} uitvielen.`, `Waarvan je er bij ${year.events.filter(item => year.absences.some(absence => absence.AfspraakId === item.Id)).length} afwezig was.`]
                        if ((kwtLessons.length - kwtLessonsSignedUp.length) > 0) slides.push(`Waarvan ${kwtLessons.length - kwtLessonsSignedUp.length} niet ingeschreven.`)
                        let n = 0
                        const slideText = element('span', null, card1, { class: 'st-w-text-small', innerText: slides[n] })
                        card1.dataset.pages = slides.length
                        card1.dataset.page = n + 1
                        card1.addEventListener('click', () => {
                            n = (n + 1) % slides.length
                            card1.dataset.page = n + 1
                            slideText.innerText = slides[n]
                        })
                        cards.push(card1)
                    }

                    {
                        const card2 = element('div', null, null, { class: 'st-wrapped-card interactable', style: 'grid-row: span 6;', 'data-icon': '', 'data-page': 1, 'data-pages': 4 })
                        let n = 0
                        let eventSubjectHashmap = {}
                        year.events.filter(event => event.Vakken?.[0]?.Naam?.length > 0).map(event => event.Vakken?.[0]?.Naam.replace(/(e taal)$/gi, '')).forEach(subject => {
                            eventSubjectHashmap[subject] ??= 0
                            eventSubjectHashmap[subject]++
                        })
                        const mostCommonEventSubject = (Object.entries(eventSubjectHashmap).sort((a, b) => b[1] - a[1])?.[0]) || ['onbekend', 0]
                        let el1 = element('span', null, card2, { class: 'st-w-text-small', innerText: `De meeste van je blokken waren ${mostCommonEventSubject[0]} (${mostCommonEventSubject[1]}×).` })
                        cards.push(card2)
                        let eventLocationHashmap = {}
                        year.events.filter(event => event.Lokalen?.[0]?.Naam?.length > 0 || event.Lokatie?.length > 0).map(event => event.Lokalen?.[0]?.Naam || event.Lokatie).forEach(location => {
                            eventLocationHashmap[location] ??= 0
                            eventLocationHashmap[location]++
                        })
                        const mostCommonEventLocation = (Object.entries(eventLocationHashmap).sort((a, b) => b[1] - a[1])?.[0]) || ['onbekend', 0]
                        let el2 = element('span', null, card2, { class: 'st-w-text-small', innerText: `Je had de meeste lessen in ${mostCommonEventLocation[0]} (${mostCommonEventLocation[1]}×)` })
                        let eventTeacherHashmap = {}
                        year.events.filter(event => event.Docenten?.[0]?.Docentcode?.length > 0).map(event => teacherNames[event.Docenten?.[0]?.Docentcode] || event.Docenten?.[0]?.Naam || event.Docenten?.[0]?.Docentcode).forEach(teacher => {
                            eventTeacherHashmap[teacher] ??= 0
                            eventTeacherHashmap[teacher]++
                        })
                        const mostCommonEventTeacher = (Object.entries(eventTeacherHashmap).sort((a, b) => b[1] - a[1])?.[0]) || ['onbekend', 0]
                        let el3 = element('span', null, card2, { class: 'st-w-text-small', innerText: `en het vaakst van ${mostCommonEventTeacher[0]} (${mostCommonEventTeacher[1]}×).` })
                        cards.push(card2)

                        let el4 = element('div', `st-wrapped-graph-${i}-4`, card2, { class: 'st-w-bar-chart st-force-light', style: 'position: absolute; inset: 32px; visibility: hidden; width: calc(100% - 64px); height: calc(100% - 64px);' })
                        createBarChart(el4, Object.entries(eventSubjectHashmap).sort((a, b) => b[1] - a[1]).slice(0, 15), null,
                            {
                                yGridCount: 0,
                                threshold: 0,
                                label: (k, v) => `${k}: ${v} lessen`,
                                labelHeight: 0
                            })

                        let el5 = element('div', `st-wrapped-graph-${i}-2`, card2, { class: 'st-w-bar-chart st-force-light', style: 'position: absolute; inset: 32px; visibility: hidden; width: calc(100% - 64px); height: calc(100% - 64px);' })
                        createBarChart(el5, Object.entries(eventLocationHashmap).sort((a, b) => b[1] - a[1]).slice(0, 15), null,
                            {
                                yGridCount: 0,
                                threshold: 0,
                                label: (k, v) => `${k}: ${v} lessen`,
                                labelHeight: 0
                            })

                        let el6 = element('div', `st-wrapped-graph-${i}-3`, card2, { class: 'st-w-bar-chart st-force-light', style: 'position: absolute; inset: 32px; visibility: hidden; width: calc(100% - 64px); height: calc(100% - 64px);' })
                        createBarChart(el6, Object.entries(eventTeacherHashmap).sort((a, b) => b[1] - a[1]).slice(0, 15), null,
                            {
                                yGridCount: 0,
                                threshold: 0,
                                label: (k, v) => `${k}: ${v} lessen`,
                                labelHeight: 0
                            })

                        card2.addEventListener('click', () => {
                            n = (n + 1) % 4
                            card2.dataset.page = n + 1
                            el1.style.visibility = n === 0 ? 'visible' : 'hidden'
                            el2.style.visibility = n === 0 ? 'visible' : 'hidden'
                            el3.style.visibility = n === 0 ? 'visible' : 'hidden'
                            el4.style.visibility = n === 1 ? 'visible' : 'hidden'
                            el5.style.visibility = n === 2 ? 'visible' : 'hidden'
                            el6.style.visibility = n === 3 ? 'visible' : 'hidden'
                        })
                    }

                    if (kwtLessons.length > 0) {
                        const card3 = element('div', null, null, { class: 'st-wrapped-card', style: 'grid-row: span 4;', 'data-icon': '' })
                        element('span', null, card3, { class: 'st-w-text', innerText: `Je volgde ${kwtLessonsSignedUp?.length} keuzeblokken.` })
                        let kwtSubjectHashmap = {}
                        kwtLessonsSignedUp?.map(event => event.Omschrijving)?.forEach(description => {
                            kwtSubjectHashmap[description] ??= 0
                            kwtSubjectHashmap[description]++
                        }) || []
                        const mostCommonKwtSubject = (Object.entries(kwtSubjectHashmap)?.sort((a, b) => b[1] - a[1])?.[0])
                        if (mostCommonKwtSubject) element('span', null, card3, { class: 'st-w-text-small', innerText: `Daarvan koos je ${mostCommonKwtSubject?.[1]}× voor ${mostCommonKwtSubject?.[0]}.` })
                        if (kwtLessons.some(event => event.Omschrijving.includes('amablok') || event.Omschrijving.includes('ama_'))) {
                            element('span', null, card3, { class: 'st-w-text-small', innerText: `Je volgde ${kwtLessonsSignedUp.filter(event => event.Omschrijving.includes('ama_')).length} van de ${kwtLessons.filter(event => event.Omschrijving.includes('amablok') || event.Omschrijving.includes('ama_')).length} Amadeusblokken.` })
                            card3.style.gridRow = 'span 5'
                        }
                        cards.push(card3)
                    }

                    if (year.absences) {
                        const absencesIllicit = year.absences.filter(item => !item.Geoorloofd)
                        const absenceTypes = [...new Set(year.absences.map(item => (item.Omschrijving.toLowerCase() + (item.Geoorloofd ? ' (geoorloofd)' : ' (ongeoorloofd)'))))]

                        const card4 = element('div', null, null, { class: 'st-wrapped-card interactable', style: 'grid-row: span 6;', 'data-icon': '' })
                        element('span', null, card4, {
                            class: 'st-w-metric', innerText: `${Math.round(attendedLessons.length / normalLessons.length * 100)}%`
                        })
                        element('span', null, card4, { class: 'st-w-text', innerText: `aanwezigheid` })

                        const slides = [`Je had ${year.absences.length} absenties, \nwaarvan ${absencesIllicit.length} ongeoorloofd`, ...absenceTypes.map(type => `Je was ${year.absences.filter(item => (item.Omschrijving.toLowerCase() + (item.Geoorloofd ? ' (geoorloofd)' : ' (ongeoorloofd)')) === type).length}× absent vanwege: \n${type} `)]
                        let n = 0
                        const slideText = element('span', null, card4, { class: 'st-w-text-small', innerText: slides[n] })
                        card4.dataset.pages = slides.length
                        card4.dataset.page = n + 1
                        card4.addEventListener('click', () => {
                            n = (n + 1) % slides.length
                            card4.dataset.page = n + 1
                            slideText.innerText = slides[n]
                        })

                        cards.push(card4)

                        if (absenceTypes.some(type => type.includes('laat'))) {
                            const dayMostOftenTooLate = year.absences.filter(item => item.Omschrijving.toLowerCase().includes('laat')).map(item => new Date(item.Start).toLocaleDateString(locale, { weekday: 'long' }).toLowerCase()).mode()
                            const hourMostOftenTooLate = year.absences.filter(item => item.Omschrijving.toLowerCase().includes('laat')).map(item => `lesuur ${item.Afspraak.LesuurVan} `).mode()

                            const card5 = element('div', null, null, { class: 'st-wrapped-card interactable', style: 'grid-row: span 6;', 'data-icon': '' })
                            element('span', null, card5, { class: 'st-w-text', innerText: `${year.absences.filter(item => item.Omschrijving.toLowerCase().includes('laat')).length}× te laat` })

                            const slides = [`Je was het vaakst te laat op ${dayMostOftenTooLate}en.`, `Je was het vaakst te laat bij het ${hourMostOftenTooLate}e uur.`]
                            let n = 0
                            const slideText = element('span', null, card5, { class: 'st-w-text-small', innerText: slides[n] })
                            card5.dataset.pages = slides.length
                            card5.dataset.page = n + 1
                            card5.addEventListener('click', () => {
                                n = (n + 1) % slides.length
                                card5.dataset.page = n + 1
                                slideText.innerText = slides[n]
                            })
                        }
                    }

                    {
                        const card6 = element('div', null, null, { class: 'st-wrapped-card', style: 'grid-row: span 4;', 'data-icon': '' })
                        element('span', null, card6, {
                            class: 'st-w-text-small', innerText: `Je hebt ${attendedLessons.length} lessen bijgewoond.`
                        })
                        element('span', null, card6, {
                            class: 'st-w-text-small', innerText: `Dat is ${Math.ceil(msAttended / 3600000)} uur les: ${Math.round(msAttended / 86400000) === msAttended / 86400000 ? 'precies' : Math.round(msAttended / 86400000) > msAttended / 86400000 ? 'bijna' : 'ruim'} ${Math.round(msAttended / 86400000)} dagen.`
                        })
                        cards.push(card6)
                    }
                }

                if (year.assignments?.length > 0) {
                    const card1 = element('div', null, null, { class: 'st-wrapped-card', style: 'grid-row: span 6;', 'data-icon': '' })
                    element('span', null, card1, { class: 'st-w-metric', innerText: Math.round(year.assignments.filter(item => item.IngeleverdOp && new Date(item.InleverenVoor) < new Date(item.IngeleverdOp)).length / year.assignments.length * 100) + '%' })
                    element('span', null, card1, { class: 'st-w-text', innerText: `tijdigheid opdrachten` })
                    element('span', null, card1, { class: 'st-w-text-small', innerText: `Van de ${year.assignments.length} leverde je er ${year.assignments.filter(item => item.IngeleverdOp && new Date(item.InleverenVoor) < new Date(item.IngeleverdOp)).length} op tijd, ${year.assignments.filter(item => item.IngeleverdOp && new Date(item.InleverenVoor) >= new Date(item.IngeleverdOp)).length} te laat en ${year.assignments.filter(item => !item.IngeleverdOp).length} helemaal niet in.` })
                    cards.push(card1)
                }

                if (i === years.length) {
                    const card1 = element('div', null, null, { class: 'st-wrapped-card external-link', style: 'grid-row: span 5;', 'data-icon': '' })
                    element('span', null, card1, { class: 'st-w-text-small', innerText: `Vergeet niet dat je e-mailadres van school waarschijnlijk binnenkort wordt verwijderd.` })
                    element('span', null, card1, { class: 'st-w-text-small', innerText: `Maak ook even een back-up van je cijferlijst!` })
                    cards.push(card1)
                    card1.addEventListener('click', async (event) => { event.stopPropagation(); dialog.close(); window.location.hash = '#/cijfers/cijferoverzicht'; })
                }

                cards.forEach(card => {
                    yearElement.append(card)
                })

                resolveYear(yearElement)
            })
        }
    })
}
let statsGrades = [],
    gradeTables = [],
    currentGradeTable = null,
    displayStatistics

// Run at start and when the URL changes
runModule('grades', gradeOverview)
window.addEventListener('popstate', () => runModule('grades', gradeOverview))

let listPane, backupPane, statisticsPane, calculatorPane;

async function gradeOverview() {
    if (!document.location.href.includes('cijfers') || !syncedStorage['cc']) return;

    (await awaitElement('#cijfers-laatst-behaalde-resultaten-container, #cijfers-container')).style.display = 'none';

    const mainView = await awaitElement('div.view.ng-scope'),
        container = mainView.createChildElement('div', { id: 'st-grades' }),
        progressBar = container.createChildElement('div', { class: 'st-progress-bar' }),
        header = container.createChildElement('div', { id: 'st-grades-header' }),
        contentContainer = container.createChildElement('div', { id: 'st-grades-main' });

    progressBar.createChildElement('div', { class: 'st-progress-bar-value indeterminate' });

    header.createChildElement('div', {
        class: 'st-breadcrumbs', style: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '8px',
        }
    })
        .createChildElement('a', {
            class: 'st-button icon',
            innerText: '',
            style: {
                fontSize: '16px',
                color: 'var(--st-foreground-accent)',
                margin: '-6px',
            },
            href: '#/vandaag',
        })
        .createSiblingElement('span', {
            innerText: '',
            style: {
                font: '14px "Font Awesome 6 Pro"',
                color: 'var(--st-foreground-insignificant)',
            }
        })
        .createSiblingElement('span', {
            innerText: i18n('views.Cijfers'),
            style: {
                font: '12px var(--st-font-family-secondary)'
            }
        });
    header.createChildElement('span', { class: 'st-title', innerText: i18n('views.Cijfers'), });

    const toolbar = contentContainer.createChildElement('div', { id: 'st-grades-toolbar' });
    const yearFilter = toolbar.createChildElement('div', { id: 'st-grades-year-filter', class: 'st-horizontal-icon-radio st-tabs' });
    const tools = toolbar.createChildElement('div', { class: 'st-horizontal-icon-radio st-tabs' });

    const gradesContainer = contentContainer.createChildElement('div', { id: 'st-grades-container' });

    const panesContainer = contentContainer.createChildElement('div', { class: 'st-panes-container' });

    listPane = new GradeListPane(panesContainer);
    backupPane = new GradeBackupPane(panesContainer);
    statisticsPane = new GradeStatisticsPane(panesContainer);
    calculatorPane = new GradeCalculatorPane(panesContainer);

    const panes = [
        { instance: listPane },
        { instance: backupPane },
        { instance: statisticsPane },
        { instance: calculatorPane },
    ];

    const panesVisible = () => panes.some(p => p.instance.isVisible);

    panes.forEach(config => {
        const label = tools.createChildElement('label', {
            id: `st-grade-${config.instance.id}-button`,
            class: 'st-checkbox-label icon',
            title: i18n(`${config.instance.id}.title`),
            innerText: config.instance.icon,
        });
        const input = label.createChildElement('input', {
            id: `st-grade-${config.instance.id}-input`,
            class: 'st-checkbox-input',
            type: 'checkbox'
        });
        if (config.instance.isVisible) input.checked = true;
        config.input = input;
        input.addEventListener('change', () => {
            config.instance.toggle(input.checked);
            // close other panes
            panes.filter(p => p !== config).forEach(p => {
                if (p.input?.checked) p.input.click();
            });
            panesContainer.classList.toggle('st-hidden', !panesVisible());
        });
    });

    handleTooltips();

    const years = [...await magisterApi.years()].sort((a, b) => new Date(a.begin).getTime() - new Date(b.begin).getTime());

    years.forEach(async (year, i) => {
        let label = yearFilter.createChildElement('label', {
            class: 'st-checkbox-label',
            for: `st-year-filter-year${year.id}`,
            innerText: year.studie.code.match(/\d/gi)?.[0],
            title: `${year.groep.omschrijving || year.groep.code} (${year.studie.code} in ${year.lesperiode.code})`
        });
        if (!(label.innerText?.length > 0)) label.innerText = i + 1;
        let input = label.createChildElement('input', { id: `st-year-filter-year${year.id}`, class: 'st-checkbox-input', name: 'st-year-filter', type: 'radio' });

        input.addEventListener('change', async () => {
            progressBar.dataset.visible = 'true';
            if (!input.checked) return;
            let gradeTable = gradeTables.find(t => t.identifier.year?.id === year.id);
            if (!gradeTable) {
                gradeTable = new GradeTable(await magisterApi.gradesForYear(year), { year });
                gradeTables.push(gradeTable);
            }
            currentGradeTable?.destroy();
            currentGradeTable = gradeTable;
            currentGradeTable.draw();
            progressBar.dataset.visible = 'false';
        });

        if (i === years.length - 1) {
            input.click();
        };
    });

    progressBar.dataset.visible = 'false';
}

async function handleTooltips() {
    await new Promise(resolve => setTimeout(resolve, 200));
    if (!document.getElementById('st-grades')) return;

    if (!localStorage['st-tutorial-shown']) {
        const overlay = document.getElementById('st-grades').createChildElement('div', {
            style: {
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'var(--st-background-overlay)',
                transition: 'opacity 200ms',
                opacity: 0,
                zIndex: 1000,
                cursor: 'pointer',
            }
        });
        overlay.createChildElement('span', {
            class: 'st-title',
            innerText: i18n('tooltips.cNewH').slice(0, -1),
            dataset: { lastLetter: i18n('tooltips.cNewH').at(-1) }
        })
        overlay.createChildElement('p', {
            class: 'st-subtitle',
            innerText: i18n('tooltips.cNewDesc'),
            style: {
                maxWidth: '500px',
                marginTop: '12px',
                textAlign: 'center',
            }
        });

        overlay.style.opacity = '1';

        overlay.addEventListener('click', () => {
            overlay.style.opacity = '0';
            setTimeout(() => overlay.remove(), 200);
            localStorage['st-tutorial-shown'] = true;
            handleTooltips();
        }, { once: true });

        return;
    }

    await new Promise(resolve => setTimeout(resolve, 2000));

    const tooltipConfigs = [
        { key: 'st-tooltip-clNew-shown', textKey: 'tooltips.clNew', style: { top: '96px', right: '280px' }, trigger: 'body' },
        { key: 'st-tooltip-ccNew-shown', textKey: 'tooltips.ccNew', style: { top: '64px', right: '32px' }, triggerId: 'st-grade-cc-button' },
        { key: 'st-tooltip-csNew-shown', textKey: 'tooltips.csNew', style: { top: '64px', right: '68px' }, triggerId: 'st-grade-cs-button' },
    ];

    for (const cfg of tooltipConfigs) {
        if (!document.location.href.includes('cijfers') || !syncedStorage['cc']) return;
        if (localStorage[cfg.key]) continue;

        const tooltip = document.body.createChildElement('div', {
            class: 'st-tooltip bottom-right',
            innerText: i18n(cfg.textKey),
            style: {
                ...cfg.style,
                position: 'fixed',
                zIndex: 10,
            }
        });

        const closeHandler = () => {
            tooltip.classList.add('st-hidden');
            setTimeout(() => tooltip.remove(), 200);
            localStorage[cfg.key] = true;
            handleTooltips();
        };

        if (cfg.trigger === 'body') {
            document.body.addEventListener('click', closeHandler, { once: true });
        } else {
            const el = document.getElementById(cfg.triggerId);
            if (el) el.addEventListener('click', closeHandler, { once: true });
        }

        return;
    }
}

class Pane {
    id;
    icon;

    parentElement;
    element;
    progressBar;

    get isVisible() {
        return !this.element.classList.contains('st-hidden');
    }

    set isVisible(visible) {
        if (visible) this.show();
        else this.hide();
    }

    constructor(parentElement) {
        this.parentElement = parentElement;

        this.element = this.parentElement.createChildElement('div', { class: 'st-pane st-hidden', style: 'width: 300px;' });

        this.progressBar = this.element.createChildElement('div', {
            class: 'st-progress-bar', dataset: { visible: 'false' },
        });
        createElement('div', this.progressBar, {
            class: 'st-progress-bar-value indeterminate',
        });
    }

    show() {
        this.element.classList.remove('st-hidden');
    }

    hide() {
        this.element.classList.add('st-hidden');
    }

    toggle(force) {
        if (!force) this.hide();
        else this.show();
    }
}

class GradeTable {
    grades = [];
    identifier = {};
    date = null;
    #parentElement = null;
    element = null;

    constructor(grades = [], identifier = {}, parentElement = document.querySelector('#st-grades-container')) {
        this.grades = grades;
        this.identifier = identifier;
        this.#parentElement = parentElement;
    }

    draw() {
        const grades = this.grades;

        // const groupingVariable = syncedStorage['grade-col-grouping'] || 'KolomNummer';
        const groupingVariable = 'KolomNummer';

        const filteredGrades = grades.filter(g => g.CijferKolom?.Id);

        const sortedColumns = filteredGrades.sort((a, b) =>
            (a.CijferPeriode?.VolgNummer ?? 0) - (b.CijferPeriode?.VolgNummer ?? 0) ||
            Number(a.CijferKolom?.KolomVolgNummer ?? 0) - Number(b.CijferKolom?.KolomVolgNummer ?? 0)
        );
        const gradePeriods = [...new Set(sortedColumns.map(g => g.CijferPeriode?.Naam))];
        const gradeColumns = [...new Set(sortedColumns.map(g => g.CijferKolom?.[groupingVariable]))];
        const gradeSubjects = [...new Set(grades
            .slice()
            .sort((a, b) => (a.Vak?.Volgnr ?? 0) - (b.Vak?.Volgnr ?? 0))
            .map(g => g.Vak?.Omschrijving))];

        let detailsPopover = document.getElementById('st-grade-details-popover');
        if (!detailsPopover) {
            detailsPopover = createElement('div', document.body, { id: 'st-grade-details-popover', popover: 'auto' });
            const detailsPopoverTable = detailsPopover.createChildElement('table', { class: 'st-grade-details-table' });
            [].map((value, i) => {
                const tr = createElement('tr', detailsPopoverTable);
                const th = createElement('th', tr, { innerText: i18n(value) });
                const td = createElement('td', tr);
                return { th, td };
            });
        }

        if (!document.body.contains(this.#parentElement)) this.#parentElement = document.querySelector('#st-grades-container');

        // Create and store table element
        this.element = this.#parentElement.createChildElement('table', { class: 'st st-grade-table' });

        const headerRow1 = this.element.createChildElement('tr');
        headerRow1.createChildElement('th')
            .addEventListener('click', async () => {
                if (statisticsPane.isVisible) {
                    const subjectGrades = filteredGrades.filter(g => g.CijferKolom?.KolomSoort !== 2 && !syncedStorage['ignore-grade-columns'].includes(g.CijferKolom?.KolomKop || 'undefined'));
                    await statisticsPane.toggleMultipleGrades(subjectGrades);
                    statisticsPane.redraw();
                    return;
                }
            });
        for (const period of gradePeriods) {
            const numColumns = new Set(sortedColumns.filter(col => col.CijferPeriode?.Naam === period).map(g => g.CijferKolom?.[groupingVariable])).size;
            headerRow1.createChildElement('th', { innerText: period, colSpan: numColumns });
        }

        const headerRow2 = this.element.createChildElement('tr');
        headerRow2.createChildElement('th', { innerText: i18n('toggleAll') })
            .addEventListener('click', async () => {
                if (statisticsPane.isVisible) {
                    const subjectGrades = filteredGrades.filter(g => g.CijferKolom?.KolomSoort !== 2 && !syncedStorage['ignore-grade-columns'].includes(g.CijferKolom?.KolomKop || 'undefined'));
                    await statisticsPane.toggleMultipleGrades(subjectGrades);
                    statisticsPane.redraw();
                    return;
                }
            });
        for (const column of gradeColumns) {
            headerRow2.createChildElement('th')
                .createChildElement('span', { innerText: column });
        }

        for (const subject of gradeSubjects) {
            const subjectRow = this.element.createChildElement('tr');
            subjectRow.createChildElement('th', { innerText: subject })
                .addEventListener('click', async () => {
                    if (calculatorPane.isVisible) {
                        const subjectGrades = filteredGrades.filter(g => g.Vak?.Omschrijving === subject && g.CijferKolom?.KolomSoort !== 2 && !syncedStorage['ignore-grade-columns'].includes(g.CijferKolom?.KolomKop || 'undefined'));
                        await calculatorPane.toggleMultipleGrades(subjectGrades, this.identifier.year);
                        calculatorPane.redraw();
                        return;
                    }
                    if (statisticsPane.isVisible) {
                        const subjectGrades = filteredGrades.filter(g => g.Vak?.Omschrijving === subject && g.CijferKolom?.KolomSoort !== 2 && !syncedStorage['ignore-grade-columns'].includes(g.CijferKolom?.KolomKop || 'undefined'));
                        await statisticsPane.toggleMultipleGrades(subjectGrades);
                        statisticsPane.redraw();
                        return;
                    }
                });

            for (const column of gradeColumns) {
                let grade = filteredGrades.find(g => g.Vak?.Omschrijving === subject && g.CijferKolom?.[groupingVariable] === column);
                if (grade) {
                    const td = subjectRow.createChildElement('td', {
                        id: grade.CijferId,
                        innerText: grade.CijferStr,
                        classList: [
                            ['st-insufficient', grade.IsVoldoende === false],
                            ['inh', grade.Inhalen],
                            ['vr', grade.Vrijstelling],
                            ['not-counted', grade.TeltMee === false],
                            [`column-type-${grade.CijferKolom?.KolomSoort}`],
                            ['column-resit', grade.CijferKolom?.IsHerkansingKolom],
                            ['column-teacher', grade.CijferKolom?.IsDocentKolom],
                            ['column-underlying', grade.CijferKolom?.HeeftOnderliggendeKolommen],
                            ['column-pta', grade.CijferKolom?.IsPTAKolom],
                        ].filter(c => c[1] === true || (c.length === 1 && c[0])).map(c => c[0]),
                        title:
                            `${new Date(grade.DatumIngevoerd)?.toLocaleDateString(locale, { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', year: 'numeric' }) || '?'}
${grade.CijferKolom?.KolomOmschrijving || '?'}
${grade.CijferKolom?.KolomNaam || '?'}, ${grade.CijferKolom?.KolomKop || '?'}

${grade.CijferStr || '?'} ${grade.CijferKolom?.Weging ? `(${grade.CijferKolom?.Weging}×)` : ''}

` + [
                                ['onvoldoende', grade.IsVoldoende === false],
                                ['inhalen', grade.Inhalen],
                                ['vrijstelling', grade.Vrijstelling],
                                ['telt niet mee', grade.TeltMee === false],
                                ['gemiddeldekolom', grade.CijferKolom?.KolomSoort === 2],
                                ['PTA-kolom', grade.CijferKolom?.IsPTAKolom],
                                ['docentkolom', grade.CijferKolom?.IsDocentKolom],
                                ['heeft herkansing', grade.CijferKolom?.IsHerkansingKolom],
                                ['heeft onderliggende kolommen', grade.CijferKolom?.HeeftOnderliggendeKolommen],
                            ].filter(c => c[1] === true || (c.length === 1 && c[0])).map(c => c[0]).join(', '),
                        popovertarget: 'st-grade-details-popover',
                    });
                    if (grade.CijferStr.length > 5 && isNaN(Number(grade.CijferStr.replace(',', '.')))) {
                        td.classList.add('non-numeric');
                        td.innerText = '';
                    }
                    td.addEventListener('click', async () => {
                        if (calculatorPane.isVisible) {
                            await calculatorPane.toggleGrade(grade, this.identifier.year);
                            calculatorPane.redraw();
                            return;
                        }
                        if (statisticsPane.isVisible) {
                            await statisticsPane.toggleGrade(grade);
                            statisticsPane.redraw();
                            return;
                        }
                        const dialog = new GradeDetailDialog(grade, this.identifier.year);
                        dialog.show();
                        grade = dialog.grade;
                    });
                    td.addEventListener('auxclick', event => {
                        event.preventDefault();
                        event.stopPropagation();
                        const dialog = new GradeDetailDialog(grade, this.identifier.year);
                        dialog.show();
                        grade = dialog.grade;
                    });
                } else {
                    subjectRow.createChildElement('td', { class: 'empty' });
                }
            }
        }

        if (!this.grades.length) {
            this.element.remove();
            this.element = this.#parentElement.createChildElement('p', {
                innerText: i18n('cl.emptyDesc'), colSpan: gradeColumns.length + 1, style: {
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '100%',
                }
            });
        }

        if (listPane.isVisible) listPane.redraw();
        if (backupPane.isVisible) backupPane.redraw();
        if (calculatorPane.isVisible) calculatorPane.redraw();
        if (statisticsPane.isVisible) statisticsPane.redraw();
    }

    destroy() {
        if (this.element) {
            this.element.remove();
            this.element = null;
        }
    }
}

class GradeDetailDialog extends Dialog {
    grade;
    year;
    #progressBar;

    constructor(grade, year) {
        super({
            buttons: [
                {
                    innerText: i18n('reveal'),
                    onclick: async () => {
                        if (!location.href.includes('#/cijfers')) window.location.href = '#/cijfers';
                        this.close();
                        let elem = await awaitElement(`td[id="${grade.CijferId}"]`);
                        elem.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        elem.classList.add('st-highlight');
                        setTimeout(() => elem.classList.remove('st-highlight'), 3000);
                    },
                    primary: true,
                    'data-icon': ''
                }
            ]
        });
        this.body.classList.add('st-grade-detail-dialog');

        this.grade = grade;
        if (year) this.year = year;

        this.#progressBar = createElement('div', this.element, { class: 'st-progress-bar' })
        createElement('div', this.#progressBar, { class: 'st-progress-bar-value indeterminate' })

        this.#drawDialogContents();
    }

    async #drawDialogContents() {
        this.body.innerText = '';

        if (!this.grade?.CijferKolom) {
            this.body.innerText = i18n('unknown');
            return;
        }

        const column1 = createElement('div', this.body, { class: 'st-grade-detail-dialog-column' });
        createElement('h3', column1, { class: 'st-section-heading', innerText: this.grade.CijferKolom.KolomOmschrijving || i18n('details') });

        const gradeItem = new GradeListItem(column1, {
            subject: this.grade.Vak?.Omschrijving,
            title: this.grade.CijferKolom.WerkInformatieOmschrijving || this.grade.CijferKolom.KolomOmschrijving,
            date: this.grade.DatumIngevoerd,
            result: this.grade.CijferStr,
            isSufficient: this.grade.IsVoldoende,
            weight: this.grade.CijferKolom?.Weging,
        });
        gradeItem.element.style.fontSize = '12.5px';

        let table1 = createElement('table', column1, { class: 'st' });

        this.#addRowToTable(table1, i18n('column'), this.grade.CijferKolom.KolomKop ? `${this.grade.CijferKolom.KolomKop} (${this.grade.CijferKolom.KolomNaam})` : this.grade.CijferKolom.KolomNaam);
        this.#addRowToTable(table1, i18n('description'), this.grade.CijferKolom.KolomOmschrijving || '-');
        this.#addRowToTable(table1, i18n('level'), this.grade.CijferKolom.KolomNiveau || '-');
        this.#addRowToTable(table1, i18n('weight'), this.grade.CijferKolom.Weging >= 0 ? `${this.grade.CijferKolom.Weging}x` : '-');
        this.#addRowToTable(table1, i18n('assessment'), this.grade.CijferStr || '-');
        const showYear = isYearNotCurrent(new Date(this.grade.DatumIngevoerd)) || isYearNotCurrent(new Date(this.grade.CijferKolom.WerkinformatieDatumIngevoerd));
        this.#addRowToTable(table1, i18n('entered'),
            ((this.grade.DatumIngevoerd && new Date(this.grade.DatumIngevoerd).getTime() > 0)
                ? new Date(this.grade.DatumIngevoerd).toLocaleString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', year: showYear ? 'numeric' : undefined })
                : '') + (this.grade.IngevoerdDoor ? ` ${i18n('by')} ${this.grade.IngevoerdDoor}` : '')
        );
        this.#addRowToTable(table1, i18n('taken'),
            (this.grade.CijferKolom.WerkinformatieDatumIngevoerd && new Date(this.grade.CijferKolom.WerkinformatieDatumIngevoerd).getTime() > 0)
                ? new Date(this.grade.CijferKolom.WerkinformatieDatumIngevoerd).toLocaleString(locale, { timeZone: 'Europe/Amsterdam', weekday: 'short', day: 'numeric', month: 'short', year: showYear ? 'numeric' : undefined })
                : '-'
        );
        this.#addRowToTable(table1, i18n('productDescription'), this.grade.CijferKolom.WerkInformatieOmschrijving || '-');
        this.#addRowToTable(table1, i18n('teacher'), this.grade.Docent || '-');
        this.#addRowToTable(table1, i18n('subject'), this.grade.Vak?.Omschrijving || '-');
        this.#addRowToTable(table1, i18n('period'), this.grade.CijferPeriode?.Naam || '-');

        if (this.grade.CijferKolom.Weging == null && this.year) {
            const gradeColumnInfo = await magisterApi.gradesColumnInfo(this.year, this.grade.CijferKolom.Id);

            this.grade = {
                ...this.grade,
                CijferKolom: { ...this.grade.CijferKolom, ...gradeColumnInfo }
            }

            this.#drawDialogContents();
            return;
        }

        const relatedColumns = (await magisterApi.gradesRelatedColumns(this.grade.CijferKolom.Id)).filter(rc => rc.Kolomnaam !== this.grade.CijferKolom.KolomNaam);
        if (relatedColumns?.length > 0) {
            const column2 = createElement('div', this.body, { class: 'st-grade-detail-dialog-column' });
            createElement('h3', column2, { class: 'st-section-heading', innerText: i18n('calculation') });

            for (const relatedColumn of relatedColumns) {

                let relatedGrade = currentGradeTable.grades.find(g => g.CijferKolom?.KolomNaam === relatedColumn.Kolomnaam);
                const relatedGradeColumnInfo = await magisterApi.gradesColumnInfo(this.year, relatedGrade.CijferKolom.Id);

                relatedGrade = {
                    ...relatedGrade,
                    CijferKolom: {
                        ...relatedGrade?.CijferKolom,
                        ...relatedGradeColumnInfo,
                    }
                };

                const relatedGradeItem = new GradeListItem(column2, {
                    subject: relatedGrade.Vak?.Omschrijving,
                    title: relatedGrade.CijferKolom.WerkInformatieOmschrijving || relatedGrade.CijferKolom.KolomOmschrijving || relatedColumn.Kolomkop,
                    date: relatedGrade.DatumIngevoerd,
                    result: relatedColumn.Cijfer,
                    isSufficient: relatedColumn.IsVoldoende,
                    weight: relatedColumn.Weegfactor,
                });
                relatedGradeItem.element.style.fontSize = '11px';
                relatedGradeItem.element.classList.add('st-clickable');
                relatedGradeItem.element.addEventListener('click', () => {
                    if (!relatedGrade) return;
                    const dialog = new GradeDetailDialog(relatedGrade, this.year);
                    dialog.show();
                    dialog.closeCallback = () => {
                        this.close();
                    }
                });
            }
        }

        this.#progressBar.dataset.visible = 'false';
    }

    #addRowToTable(parentElement, label, value) {
        let row = createElement('tr', parentElement);
        createElement('td', row, { innerText: label || '' });
        return createElement('td', row, { innerText: value || '' });
    }
}

class GradeListItem {
    element;

    /**
     * @param {HTMLDivElement} parentElement
     * @param {{ subject: string; title: string; date: string|Date; result: string; isSufficient: boolean; weight: string; }} grade
     */
    constructor(parentElement, grade) {
        this.element = parentElement.createChildElement('li', { class: 'st-grade-list-item' });

        const col1 = this.element.createChildElement('div')
        if (grade.subject) col1.createChildElement('div', { class: 'st-subject', innerText: grade.subject || '-' })
        if (grade.title) col1.createChildElement('div', { innerText: grade.title || '-' })
        if (grade.date) col1.createChildElement('div', { innerText: makeTimestamp(grade.date) });

        const col2 = this.element.createChildElement('div')

        if (String(grade.result).length > 5 && isNaN(Number(grade.result.replace(',', '.')))) {
            col2.createChildElement('div', { innerText: '', classList: grade.isSufficient === false ? ['non-numeric', 'st-insufficient'] : ['non-numeric'] })
        } else {
            col2.createChildElement('div', { innerText: grade.result, classList: grade.isSufficient === false ? ['st-insufficient'] : [] })
        }
        if (grade.weight) col2.createChildElement('div', { innerText: grade.weight + 'x' });
    }
}
class GradeListPane extends Pane {
    id = 'cl';
    icon = '';

    #div1;
    #div2;

    sortingOptions = [
        {
            id: 'date_desc', label: i18n('cl.sortByDateDesc'), comparator: (a, b) => {
                const dateA = new Date(a.DatumIngevoerd);
                const dateB = new Date(b.DatumIngevoerd);
                return dateB.getTime() - dateA.getTime();
            }
        },
        {
            id: 'date_asc', label: i18n('cl.sortByDateAsc'), comparator: (a, b) => {
                const dateA = new Date(a.DatumIngevoerd);
                const dateB = new Date(b.DatumIngevoerd);
                return dateA.getTime() - dateB.getTime();
            }
        },
        {
            id: 'result_desc', label: i18n('cl.sortByResultDesc'), comparator: (a, b) => {
                const resultA = Number(a.CijferStr?.replace(',', '.'));
                const resultB = Number(b.CijferStr?.replace(',', '.'));
                if (isNaN(resultA) && isNaN(resultB)) return a.CijferStr.localeCompare(b.CijferStr);
                if (isNaN(resultA)) return 1;
                if (isNaN(resultB)) return -1;
                return resultB - resultA;
            }
        },
        {
            id: 'result_asc', label: i18n('cl.sortByResultAsc'), comparator: (a, b) => {
                const resultA = Number(a.CijferStr?.replace(',', '.'));
                const resultB = Number(b.CijferStr?.replace(',', '.'));
                if (isNaN(resultA) && isNaN(resultB)) return a.CijferStr.localeCompare(b.CijferStr);
                if (isNaN(resultA)) return 1;
                if (isNaN(resultB)) return -1;
                return resultA - resultB;
            }
        },
    ];
    sortingOption = this.sortingOptions[0];

    constructor(parentElement) {
        super(parentElement);

        this.element.id = 'st-grade-recents-pane';
        this.element.classList.remove('st-hidden');

        this.#div1 = this.element.createChildElement('div', { class: 'st-div', style: 'margin-bottom: 16px' });
        this.#div1.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('cl.title') });
        const select = this.#div1.createChildElement('select', { class: 'st-select', style: 'width: 100%' });
        for (const option of this.sortingOptions) {
            const optionElement = select.createChildElement('option', { value: option.id, innerText: option.label });
            if (option === this.sortingOption) {
                optionElement.selected = true;
            }
        }
        select.addEventListener('change', () => {
            const selectedOption = this.sortingOptions.find(option => option.id === select.value);
            if (selectedOption && selectedOption !== this.sortingOption) {
                this.sortingOption = selectedOption;
                this.redraw();
            }
        });
        this.element.createChildElement('hr');
        this.#div2 = this.element.createChildElement('div', { class: 'st-div' });
    }

    show() {
        this.redraw();
        super.show();
    }

    async redraw() {
        this.progressBar.dataset.visible = 'true';

        this.#div2.innerHTML = '';

        this.#div1.firstElementChild.innerText = this.sortingOption.id === 'date_desc' ? i18n('cl.recents') : i18n('cl.title');

        const recentGrades = await magisterApi.gradesRecent(currentGradeTable.grades.length);

        const grades = currentGradeTable.grades.filter(g => g.CijferStr?.length > 0 && g.CijferKolom?.KolomSoort !== 2 && !syncedStorage['ignore-grade-columns'].includes(g.CijferKolom?.KolomKop || 'undefined'));
        grades.sort(this.sortingOption.comparator);

        // === EMPTY ===

        if (grades.length === 0) {
            this.#div2.createChildElement('p', { innerText: i18n('cl.emptyDesc') });
            this.progressBar.dataset.visible = 'false';
            return;
        }

        // === LIST ===

        const list = this.#div2.createChildElement('ul', { class: 'st-grade-list' });
        for (const grade of grades) {
            const recentGrade = recentGrades.find(rg => rg.kolomId === grade.CijferKolom.Id);

            const gradeItem = new GradeListItem(list, {
                subject: grade.Vak?.Omschrijving,
                title: grade.CijferKolom.WerkInformatieOmschrijving || grade.CijferKolom.KolomOmschrijving || recentGrade?.omschrijving,
                date: grade.DatumIngevoerd,
                result: grade.CijferStr,
                isSufficient: grade.IsVoldoende,
                weight: grade.CijferKolom?.Weging ?? recentGrade?.weegfactor
            });

            if (
                new Date(grade.DatumIngevoerd) >= new Date(new Date(localStorage['st-grade-last-viewed'] || 0))
                && new Date(grade.DatumIngevoerd) >= new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000)
            )
                gradeItem.element.classList.add('st-highlight');

            gradeItem.element.classList.add('st-clickable');
            gradeItem.element.addEventListener('click', () => {
                const dialog = new GradeDetailDialog(grade, currentGradeTable.identifier.year);
                dialog.show();
            });
        }

        localStorage['st-grade-last-viewed'] = new Date().toISOString();

        this.progressBar.dataset.visible = 'false';
    }
}
class GradeBackupPane extends Pane {
    id = 'cb';
    icon = '';

    #div1;
    #div2;

    constructor(parentElement) {
        super(parentElement);

        this.element.id = 'st-grade-backup-pane';
        this.#div1 = this.element.createChildElement('div', { class: 'st-div' });
        this.element.createChildElement('hr');
        this.#div2 = this.element.createChildElement('div', { class: 'st-div' });
    }

    show() {
        this.redraw();
        super.show();
    }

    redraw() {
        this.#div1.innerHTML = '';
        this.#div2.innerHTML = '';

        this.#div1.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('cb.export') });
        this.#div2.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('cb.import') });

        const year = currentGradeTable?.identifier?.year;
        const { backupYear, backupDate } = currentGradeTable?.identifier || {};

        if (currentGradeTable?.identifier?.year?.id) {
            this.#div1.createChildElement('p', { innerText: i18n('cb.exportDesc', { study: year.studie.code, period: year.lesperiode.code }) });
            const exportButton = this.#div1.createChildElement('button', { id: 'st-grade-backup-export', class: 'st-button hero', innerText: i18n('cb.backUpThisTable'), 'data-icon': '' });
            exportButton.addEventListener('click', async () => {
                if (!currentGradeTable?.identifier?.year?.id) return;
                await this.#exportGrades(currentGradeTable);
            });
        } else if (backupYear && backupDate) {
            this.#div1.createChildElement('p', { innerText: i18n('cb.importedDesc', { study: backupYear.studie.code, period: backupYear.lesperiode.code, date: new Date(backupDate).toLocaleString(locale) }) });
        }

        this.#div2.createChildElement('p', { innerText: i18n('cb.importDesc') });
        const importButton = this.#div2.createChildElement('button', { id: 'st-grade-backup-import', class: 'st-button hero', innerText: i18n('cb.browse'), 'data-icon': '' });
        const input = this.#div2.createChildElement('input', { type: 'file', accept: '.stgrades,application/json', style: 'display:none' });
        importButton.addEventListener('click', () => input.click());
        input.addEventListener('change', async (event) => {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async (e) => {
                const json = JSON.parse(typeof e.target.result === 'string' ? e.target.result : new TextDecoder().decode(e.target.result));
                await this.#importBackup(json);
            };
            reader.readAsText(file);
        });

        this.progressBar.dataset.visible = 'false';
    }

    async #exportGrades(gradeTable) {
        return new Promise(async (resolve, reject) => {
            try {
                this.#div1.classList.add('st-disabled');

                const grades = await this.#gatherGrades(gradeTable);
                const year = gradeTable.identifier.year;

                this.progressBar.dataset.visible = 'true';

                let uri = `data:application/json;base64,${window.btoa(unescape(encodeURIComponent(JSON.stringify(
                    {
                        date: new Date(),
                        year: { groep: { omschrijving: year.groep.omschrijving, code: year.groep.code }, studie: { code: year.studie.code }, lesperiode: { code: year.lesperiode.code } },
                        grades
                    }
                ))))}`,
                    a = element('a', 'st-grade-backup-temp', document.body, {
                        download: `Cijferback-up ${year.studie.code} (${year.lesperiode.code}) ${(new Date).toLocaleString()}.stgrades`,
                        href: uri,
                        type: 'application/json'
                    });
                a.click();
                a.remove();

                setTimeout(() => {
                    this.progressBar.dataset.visible = 'false';
                }, 500);

                new Dialog({ innerText: i18n('cb.done') }).show();

                setTimeout(() => {
                    this.#div1.classList.remove('st-disabled');
                    resolve();
                }, 10000)

            } catch (error) {
                reject(error);
                new Dialog({ innerText: i18n('cb.error') }).show();
            }
        });
    }

    async #gatherGrades(gradeTable) {
        return new Promise(async (resolve, reject) => {
            try {
                this.progressBar.firstElementChild.classList.remove('indeterminate');
                this.progressBar.dataset.visible = 'true';

                const grades = gradeTable.grades.filter(grade => grade.CijferKolom?.Id > 0);

                for (let i = 0; i < grades.length; i++) {
                    this.progressBar.firstElementChild.style.width = `${(i / grades.length) * 100}%`;

                    await new Promise((resolve) => {
                        let delay = 5;
                        if (i > 0 && i % 100 === 0) {
                            delay = 8000;
                            const dialog = new Dialog({ innerText: i18n('cb.avoidingRateLimit'), allowClose: false });
                            dialog.show();
                            setTimeout(() => dialog.close(), 8000);
                        } else if (grades.length > 100) {
                            delay = 20;
                        }
                        setTimeout(resolve, delay);
                    });

                    const gradeColumnInfo = await magisterApi.gradesColumnInfo(gradeTable.identifier.year, grades[i].CijferKolom.Id);

                    grades[i] = {
                        ...grades[i],
                        CijferKolom: { ...grades[i].CijferKolom, ...gradeColumnInfo }
                    }
                }

                this.progressBar.firstElementChild.removeAttribute('style');
                this.progressBar.firstElementChild.classList.add('indeterminate');
                this.progressBar.dataset.visible = 'false';

                resolve(grades);
            } catch (error) {
                reject(error);
            }
        });
    }

    async #importBackup(json) {
        const { date, year, grades } = json;

        if (!date || !year || !grades || !Array.isArray(grades)) {
            new Dialog({
                innerText: "Je back-up is ongeldig of in een verouderde indeling.\n\nJe kunt oude back-ups importeren via onderstaande website.",
                buttons: [{ innerText: 'Importeren via website', primary: true, href: 'https://qkeleq10.github.io/studytools/grades#grades' }]
            }).show();
            return;
        }

        if (gradeTables.find(t => t.date?.getTime() === new Date(date).getTime())) {
            notify('snackbar', "Je hebt deze back-up al geïmporteerd.");
            return;
        }

        const newGradeTable = new GradeTable(grades, { backupDate: new Date(date), backupYear: year });
        gradeTables.push(newGradeTable);

        const label = document.getElementById('st-grades-year-filter')
            .createChildElement('label', {
                class: 'st-checkbox-label icon',
                for: `st-year-filter-yearimport${new Date(date).getTime()}`,
                innerText: '',
                title: `Back-up van ${year.studie.code} (${year.lesperiode.code}) ${new Date(date).toLocaleString()}`
            });
        const input = label.createChildElement('input', { id: `st-year-filter-yearimport${new Date(date).getTime()}`, class: 'st-checkbox-input', name: 'st-year-filter', type: 'radio' });

        input.checked = true;

        input.addEventListener('change', () => {
            if (!input.checked) return;
            currentGradeTable?.destroy();
            currentGradeTable = newGradeTable;
            currentGradeTable.draw();
        });

        currentGradeTable?.destroy();
        currentGradeTable = newGradeTable;
        currentGradeTable.draw();
    }
}
class GradeStatisticsPane extends Pane {
    id = 'cs';
    icon = '';

    #div1;
    #div2;
    selectedGrades = [];
    #initialised = false;

    constructor(parentElement) {
        super(parentElement);
        this.element.id = 'st-grade-statistics-pane';

        this.element.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('cs.title') });
        this.#div1 = this.element.createChildElement('div', { class: 'st-div' });
        this.#div2 = this.element.createChildElement('div', { class: 'st-div' });
    }

    show() {
        this.redraw();
        super.show();
    }

    hide() {
        document.querySelectorAll('.st-grade-statistics-selected').forEach(elem => elem.classList.remove('st-grade-statistics-selected'));
        currentGradeTable.element.classList.remove('st-cs-open');
        super.hide();
    }

    async redraw() {
        this.progressBar.dataset.visible = 'true';

        if (!this.#initialised && this.selectedGrades.length === 0) {
            for (const grade of currentGradeTable.grades) {
                await this.toggleGrade(grade);
            }
            this.#initialised = true;
        }

        this.#div1.innerHTML = '';
        this.#div2.innerHTML = '';

        document.querySelectorAll('.st-grade-statistics-selected').forEach(elem => elem.classList.remove('st-grade-statistics-selected'));
        currentGradeTable.element.classList.add('st-cs-open');

        let grades = this.selectedGrades.sort((a, b) => a.date && b.date ? a.date - b.date : 0);
        let values = grades.map(({ result }) => result);

        for (const { id } of grades) {
            const elem = document.getElementById(id);
            if (elem) elem.classList.add('st-grade-statistics-selected');
        }

        const filterButton = this.#div1.createChildElement('button', { class: 'st-button icon', 'data-icon': '', title: i18n('selection'), style: { position: 'absolute', top: '12px', right: '12px' } });
        filterButton.addEventListener('click', async () => {
            const dialog = new Dialog({
                innerText: i18n('cs.howToAdd'),
            });
            dialog.show();
        });

        // === EMPTY ===

        if (this.selectedGrades.length === 0) {
            this.#div1.createChildElement('p', { innerText: i18n('cs.emptyDesc') });
            this.progressBar.dataset.visible = 'false';
            return;
        } else {
            this.#div1.createChildElement('p', {
                class: 'remove',
                innerText: i18n(
                    grades.length === 1 ? 'cs.xGrade' : 'cs.xGrades',
                    { num: grades.length }
                ) + ' ' + i18n('cs.rangeDesc', {
                    min: Math.min(...values).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
                    max: Math.max(...values).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
                }),
                title: i18n('remove')
            })
                .addEventListener('click', () => {
                    this.selectedGrades = [];
                    this.redraw();
                });
        }

        // === CENTRAL TENDENCIES ===

        const divCentralTendencies = this.#div2.createChildElement('div', { class: 'st-cs-tile', id: 'st-cs-central-tendencies' });
        divCentralTendencies.createChildElement('div', {
            class: 'st-metric',
            'data-description': i18n('cs.mean'),
            title: i18n('cs.meanDescription'),
            innerText: calculateMean(values).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        });
        divCentralTendencies.createChildElement('div', {
            class: 'st-metric secondary',
            'data-description': i18n('cs.median'),
            title: i18n('cs.medianDescription'),
            innerText: calculateMedian(values).toLocaleString(locale)
        });
        const { modes, occurrences } = calculateMode(values);
        divCentralTendencies.createChildElement('div', {
            class: 'st-metric secondary',
            'data-description': i18n(modes.length > 1 ? 'cs.modes' : 'cs.mode'),
            title: i18n('cs.modeDescription'),
            innerText: modes.length > 0 ? modes.map(m => m.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })).join('; ') : i18n('none'),
            'data-extra': modes.length > 0 ? `${occurrences}x` : null
        });
        divCentralTendencies.createChildElement('div', {
            class: 'st-metric secondary',
            'data-description': i18n('cs.standardDeviation'),
            title: i18n('cs.standardDeviationDescription'),
            innerText: calculateStandardDeviation(values).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        });

        // === SUFFICIENT / INSUFFICIENT ===

        const numSufficient = grades.filter(g => g.sufficient).length;

        const divSufInsuf = this.#div2.createChildElement('div', { class: 'st-cs-tile', id: 'st-cs-suf-insuf' });
        const pieChart = divSufInsuf.createChildElement('div', { id: 'st-cs-pie' });
        pieChart.createChildElement('div', {
            class: 'st-circle-sector', style: {
                '--start': `0%`,
                '--end': `${(grades.length - numSufficient) / grades.length * 100}%`,
                outlineColor: 'var(--st-accent-warn)',
            }
        });
        pieChart.createChildElement('div', {
            class: 'st-circle-sector', style: {
                '--start': `${(grades.length - numSufficient) / grades.length * 100}%`,
                '--end': `100%`,
                outlineColor: 'var(--st-accent-ok)',
            }
        });
        divSufInsuf.createChildElement('div', {
            class: 'st-metric secondary',
            'data-description': i18n('cs.sufficient'),
            title: i18n('cs.sufficientDescription'),
            innerText: numSufficient,
            'data-extra': `${(numSufficient / grades.length * 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
        });
        divSufInsuf.createChildElement('div', {
            class: 'st-metric secondary',
            'data-description': i18n('cs.insufficient'),
            title: i18n('cs.insufficientDescription'),
            innerText: grades.length - numSufficient,
            'data-extra': `${((grades.length - numSufficient) / grades.length * 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
        });

        // === HISTOGRAM ===

        const lowerBound = (syncedStorage['c-minimum'] ?? 1);
        const upperBound = (syncedStorage['c-maximum'] ?? 10);
        const range = upperBound - lowerBound;
        const stepSize = Math.floor(range / 10) || 1;
        const roundedFrequencies = {};
        for (let i = Math.ceil(lowerBound); i <= Math.floor(upperBound); i += stepSize) {
            roundedFrequencies[i] = 0;
        }
        for (const value of values) {
            let roundedValue = Math.round((value - lowerBound) / stepSize) * stepSize + lowerBound;
            roundedFrequencies[roundedValue]++;
        }

        const divHistogram = this.#div2.createChildElement('div', { class: 'st-cs-tile', id: 'st-cs-histogram' });
        divHistogram.createChildElement('h4', { innerText: i18n('cs.histogram'), style: { marginBottom: '4px' } });
        const histogram = divHistogram.createChildElement('div', { class: 'st-histogram horizontal' });
        const maxFrequency = Math.max(...Object.values(roundedFrequencies));
        for (const [roundedValue, frequency] of Object.entries(roundedFrequencies)) {
            histogram.createChildElement('div', { class: 'st-cs-histogram-bar-label', innerText: roundedValue });
            histogram
                .createChildElement('div', {
                    class: 'st-cs-histogram-bar-container',
                    title: i18n('cs.histogramBarDescription', {
                        frequency,
                        rangeStart: Math.max(lowerBound, Number(roundedValue) - stepSize / 2).toLocaleString(locale),
                        rangeEnd: Math.min(upperBound, Number(roundedValue) + stepSize / 2).toLocaleString(locale)
                    }),
                })
                .createChildElement('div', {
                    class: 'st-cs-histogram-bar',
                    style: {
                        '--percentage': `${(frequency / maxFrequency) * 100}%`,
                        backgroundColor: roundedValue >= (syncedStorage['suf-threshold'] ?? 5.5) ? 'var(--st-accent-ok)' : 'var(--st-accent-warn)',
                    },
                    'data-percentage': frequency ? `${(frequency / values.length * 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : '',
                })
        }

        // === LINE CHART ===

        const divLineChart = this.#div2.createChildElement('div', {
            style: {
                position: 'relative',
                border: 'var(--st-border)',
                borderRadius: 'var(--st-border-radius)',
                height: '240px',
                cursor: 'pointer'
            }
        });

        createIndexedLineChart(divLineChart, values, i => {
            const grade = currentGradeTable.grades.find(g => g.CijferId === grades[i].id);
            const dialog = new GradeDetailDialog(grade, currentGradeTable.identifier.year);
            dialog.show();
        }, {
            minY: lowerBound,
            maxY: upperBound,
            yGridCount: upperBound - lowerBound,
            showMovingAverage: true,
            label: (_i, v, _mv) => `${v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        });

        const openChartButton = this.#div2.createChildElement('button', {
            class: 'st-button tertiary',
            'data-icon': '',
            innerText: i18n('cs.openChart'),
            style: {
                width: '100%',
                marginTop: '8px'
            }
        });

        openChartButton.addEventListener('click', () => {
            const chartDialog = new Dialog();
            const divLineChart = chartDialog.body.createChildElement('div', {
                style: {
                    position: 'relative',
                    border: 'var(--st-border)',
                    borderRadius: 'var(--st-border-radius)',
                    height: '360px',
                    width: '85vw',
                    cursor: 'pointer'
                }
            });

            createIndexedLineChart(divLineChart, values, i => {
                const grade = currentGradeTable.grades.find(g => g.CijferId === grades[i].id);
                const dialog = new GradeDetailDialog(grade, currentGradeTable.identifier.year);
                dialog.show();
            }, {
                minY: lowerBound,
                maxY: upperBound,
                yGridCount: upperBound - lowerBound,
                showMovingAverage: true,
                label: (_i, v, _mv) => `${v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            });

            chartDialog.show();
        });

        // === DONE ===

        this.progressBar.dataset.visible = 'false';


        // === SWITCHED TOOLTIP ===

        if (!localStorage['st-tooltip-csSwitched'] && this.selectedGrades.some(g => !currentGradeTable.grades.some(cg => cg.CijferId === g.id))) {
            const tooltip = document.body.createChildElement('div', {
                class: 'st-tooltip bottom-right',
                innerText: i18n('tooltips.csSwitched', {
                    text:
                        i18n(
                            grades.length === 1 ? 'cs.xGrade' : 'cs.xGrades',
                            { num: grades.length }
                        ) + ' ' + i18n('cs.rangeDesc').slice(0, 6) + '...'
                }),
                style: {
                    position: 'fixed',
                    top: '100px',
                    right: '260px',
                    zIndex: 10,
                }
            });

            document.body.addEventListener('click', () => {
                tooltip.classList.add('st-hidden');
                setTimeout(() => tooltip.remove(), 200);
                localStorage['st-tooltip-csSwitched'] = true;
            }, { once: true });

            return;
        }
    }

    async toggleGrade(grade, force) {
        this.progressBar.dataset.visible = 'true';

        if ((this.selectedGrades.some(g => g.id === grade.CijferId) || force === false) && force !== true) {
            this.selectedGrades = this.selectedGrades.filter(g => g.id !== grade.CijferId);
        } else {
            const result = Number(grade.CijferStr?.replace(',', '.'));
            if (grade.CijferKolom?.KolomSoort == 2 || syncedStorage['ignore-grade-columns'].includes(grade.CijferKolom?.KolomKop || 'undefined') || !grade.TeltMee || isNaN(result) || result < (syncedStorage['c-minimum'] ?? 1) || result > (syncedStorage['c-maximum'] ?? 10)) {
                // not a valid number or not a relevant grade
                this.progressBar.dataset.visible = 'false';
                return;
            }

            this.selectedGrades.push({
                id: grade.CijferId,
                result,
                sufficient: grade.IsVoldoende,
                date: grade.DatumIngevoerd ? new Date(grade.DatumIngevoerd) : null,
            });
        }
    }

    async toggleMultipleGrades(grades) {
        const someAlreadySelected = grades.some(g => this.selectedGrades.some(sg => sg.id === g.CijferId));

        for (const grade of grades) {
            await this.toggleGrade(grade, !someAlreadySelected);
        }
    }
}
class GradeCalculatorPane extends Pane {
    id = 'cc';
    icon = '';

    #div1;
    selectedGrades = [];
    futureWeight = null;

    constructor(parentElement) {
        super(parentElement);
        this.element.id = 'st-grade-calculator-pane';

        this.#div1 = this.element.createChildElement('div', { class: 'st-div' });
    }

    show() {
        this.redraw();
        super.show();
    }

    hide() {
        document.querySelectorAll('.st-grade-calculator-selected').forEach(elem => elem.classList.remove('st-grade-calculator-selected'));
        currentGradeTable.element.classList.remove('st-cc-open');
        super.hide();
    }

    async redraw() {
        this.progressBar.dataset.visible = 'true';

        this.#div1.innerHTML = '';

        document.querySelectorAll('.st-grade-calculator-selected').forEach(elem => elem.classList.remove('st-grade-calculator-selected'));
        currentGradeTable.element.classList.add('st-cc-open');

        // === ADDED GRADES ===

        const listSection = this.#div1.createChildElement('div', { class: 'added-list' });

        if (this.selectedGrades.length === 0) {
            listSection.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('cc.title') });
            listSection.createChildElement('p', { innerText: i18n('cc.emptyDesc') });
        } else {
            listSection.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('cc.gradesInCalculation') + ` (${this.selectedGrades.length})` });
        }

        const addCustomGradeButton = listSection.createChildElement('button', { class: 'st-button icon', 'data-icon': '+', title: i18n('cc.addCustomGrade'), style: { position: 'absolute', top: '12px', right: '12px' } });
        addCustomGradeButton.addEventListener('click', async () => {
            const dialog = new Dialog();
            dialog.body.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('cc.addCustomGrade') });
            dialog.body.createChildElement('p', { innerText: i18n('cc.howToAdd') });
            dialog.body.createChildElement('br');
            const flex = dialog.body.createChildElement('div', { style: { display: 'flex', gap: '8px' } });
            const gradeInput = flex.createChildElement('input', { type: 'number', class: 'st-input', placeholder: i18n('assessment'), min: (syncedStorage['c-minimum'] ?? 1), max: (syncedStorage['c-maximum'] ?? 10), step: '0.1', style: { flex: '1' } });
            const weightInput = flex.createChildElement('input', { type: 'number', class: 'st-input', placeholder: i18n('weight'), min: '0', style: { flex: '1' } });

            dialog.buttonsWrapper.createChildElement('button', {
                innerText: i18n('add'),
                'data-icon': '+',
                class: 'st-button primary',
            })
                .addEventListener('click', () => {
                    const gradeValue = Number(gradeInput.value);
                    const weightValue = Math.max(0, Number(weightInput.value));
                    if (isNaN(gradeValue) || gradeValue < (syncedStorage['c-minimum'] ?? 1) || gradeValue > (syncedStorage['c-maximum'] ?? 10)) {
                        new Dialog({ innerText: i18n('cc.invalidGradeValue', { min: (syncedStorage['c-minimum'] ?? 1), max: (syncedStorage['c-maximum'] ?? 10) }) }).show();
                        return;
                    }
                    this.selectedGrades.push({
                        id: `custom-grade-${Date.now()}`,
                        result: gradeValue,
                        weight: weightValue,
                        column: null,
                        title: null,
                        index: Infinity,
                    });
                    this.redraw();
                });

            dialog.show();
        });

        for (const { id, result, weight, column, title } of this.selectedGrades.sort((a, b) => a.index - b.index)) {
            listSection.createChildElement('p', {
                class: 'entry',
                innerText: `${result.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 })} (${weight}x) — ` + (column && title ? `${column}, ${title}` : i18n('cc.addedManually')),
                title: i18n('remove'),
            })
                .addEventListener('click', () => {
                    this.selectedGrades = this.selectedGrades.filter(g => g.id !== id);
                    this.redraw();
                });
            const elem = document.getElementById(id);
            if (elem) elem.classList.add('st-grade-calculator-selected');
        }

        // === EMPTY ===

        if (this.selectedGrades.length === 0) {
            this.progressBar.dataset.visible = 'false';
            return;
        }

        // === CENTRAL TENDENCY MEASURES ===

        const N = this.selectedGrades.length;
        const totalWeight = this.selectedGrades.reduce((sum, grade) => sum + grade.weight, 0);
        const weightedTotal = this.selectedGrades.reduce((sum, grade) => sum + (grade.result * grade.weight), 0);
        const unweightedTotal = this.selectedGrades.reduce((sum, grade) => sum + grade.result, 0);
        const weightedAverage = totalWeight > 0 ? weightedTotal / totalWeight : 0;
        const unweightedAverage = N > 0 ? unweightedTotal / N : 0;
        const median = calculateMedian(this.selectedGrades.map(item => item.result))

        this.#div1.createChildElement('hr');

        const tendencyMeasures = this.#div1.createChildElement('div', { style: { display: 'flex' } });
        tendencyMeasures.createChildElement('div', { class: 'st-metric secondary', dataset: { description: i18n(`cc.weightedAverage`) }, innerText: weightedAverage.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) });
        tendencyMeasures.createChildElement('div', { class: 'st-metric secondary', dataset: { description: i18n(`cc.median`) }, innerText: median.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });
        tendencyMeasures.createChildElement('div', { class: 'st-metric secondary', dataset: { description: i18n(`cc.totalWeight`) }, innerText: `${totalWeight}x` });

        // === FUTURE WEIGHT ===

        this.#div1.createChildElement('hr');

        const futureWeightSection = this.#div1.createChildElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlock: '-10px' } });
        futureWeightSection.createChildElement('p', { innerText: i18n('cc.futureWeight'), style: { textWrap: 'balance', flex: '2' } });
        const futureWeightInput = futureWeightSection.createChildElement('input', { type: 'number', class: 'st-input', value: this.futureWeight, min: '0', placeholder: `${Math.round(calculateMedian(this.selectedGrades.map(item => item.weight)) || 1)}x`, style: { flex: '1' } });

        // === PREDICTION ===

        this.#div1.createChildElement('hr');

        const predictionSection = this.#div1.createChildElement('div');
        futureWeightInput.addEventListener('input', () => {
            this.futureWeight = Math.max(0, Number(futureWeightInput.value));
            this.drawPredictionSection(predictionSection, weightedTotal, totalWeight)
        });
        this.drawPredictionSection(predictionSection, weightedTotal, totalWeight);

        this.progressBar.dataset.visible = 'false';
    }

    async drawPredictionSection(section, weightedTotal, totalWeight) {
        section.innerHTML = '';

        const target = (syncedStorage['suf-threshold'] || 5.5);
        const newWeight = this.futureWeight || Math.round(calculateMedian(this.selectedGrades.map(item => item.weight)) || 1);

        const x = (target * (totalWeight + newWeight) - weightedTotal) / newWeight;

        const upperBound = (syncedStorage['c-maximum'] ?? 10);
        const lowerBound = (syncedStorage['c-minimum'] ?? 1);

        let res = {
            achievable: true,
            message: i18n((weightedTotal / totalWeight) < target ? 'cc.adviceCurrentlyNotPassing' : 'cc.adviceCurrentlyPassing', {
                newResult: x.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1, roundingMode: 'ceil' }),
                newWeight,
                target: target.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
            }),
        };

        if (x > upperBound) {
            const newAverage = (weightedTotal + (upperBound * newWeight)) / (totalWeight + newWeight);
            res = {
                achievable: false,
                message: i18n('cc.adviceAboveUpperBound', {
                    newWeight,
                    newAverage: newAverage.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                }),
            };
        } else if (x < lowerBound) {
            const newAverage = (weightedTotal + (lowerBound * newWeight)) / (totalWeight + newWeight);
            res = {
                achievable: true,
                message: i18n('cc.adviceBelowLowerBound', {
                    newWeight,
                    newAverage: newAverage.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                }),
            };
        }

        section.createChildElement('p', { innerText: res.message, style: { color: res.achievable ? 'var(--st-foreground-primary)' : 'var(--st-accent-warn)', textWrap: 'balance' } });

        const chartContainer = section.createChildElement('div');

        // Calculate the linear function: newAverage = a * newResult + b
        //                                           = (weightedTotal + newResult * newWeight) / (totalWeight + newWeight)
        // Rearranging:                              = (newWeight / (totalWeight + newWeight)) * newResult + (weightedTotal / (totalWeight + newWeight))

        const slope = newWeight / (totalWeight + newWeight);
        const intercept = weightedTotal / (totalWeight + newWeight);

        createLinearLineChart(chartContainer, slope, intercept, lowerBound, upperBound, lowerBound, upperBound, upperBound - lowerBound, upperBound - lowerBound, (x, y) => `${x.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ➜ ${y.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 0.1);
    }

    async toggleGrade(grade, year, force) {
        this.progressBar.dataset.visible = 'true';

        if ((this.selectedGrades.some(g => g.id === grade.CijferId) || force === false) && force !== true) {
            this.selectedGrades = this.selectedGrades.filter(g => g.id !== grade.CijferId);
        } else {

            if (grade.CijferKolom.Weging == null && year) {
                const gradeColumnInfo = await magisterApi.gradesColumnInfo(year, grade.CijferKolom.Id);

                grade = {
                    ...grade,
                    CijferKolom: { ...grade.CijferKolom, ...gradeColumnInfo }
                };
            }

            const result = Number(grade.CijferStr.replace(',', '.'));
            if (isNaN(result) || result < (syncedStorage['c-minimum'] ?? 1) || result > (syncedStorage['c-maximum'] ?? 10)) {
                // not a valid number
                this.progressBar.dataset.visible = 'false';
                return;
            }

            this.selectedGrades.push({
                id: grade.CijferId,
                result,
                weight: grade.CijferKolom.Weging || 0,
                column: grade.CijferKolom.KolomNaam || '',
                title: grade.CijferKolom.KolomOmschrijving || '',
                index: grade.CijferKolom.KolomVolgNummer || 0,
            });
        }
    }

    async toggleMultipleGrades(grades, year) {
        const someAlreadySelected = grades.some(g => this.selectedGrades.some(sg => sg.id === g.CijferId));

        for (const grade of grades) {
            await this.toggleGrade(grade, year, !someAlreadySelected);
        }
    }
}
let overview, contents;
let currentStudyGuideId;

// Run at start and when the URL changes
runModule('studyguides', studyguidePopstate)
window.addEventListener('popstate', () => runModule('studyguides', studyguidePopstate))
async function studyguidePopstate() {
    if (document.location.href.split('?')[0].includes('/studiewijzer')) {
        if (!syncedStorage['sg-enabled']) return;

        (await awaitElement('#studiewijzer-container')).style.display = 'none';

        const mainView = await awaitElement('div.view.ng-scope');
        const page = new StudyGuidesPage(mainView);
    }
}

class StudyGuidesPage {
    element;
    studyguides;
    #main;
    #overview;
    #contents;

    constructor(parentElement) {
        this.element = parentElement.createChildElement('div', { id: 'st-sg' });

        const header = this.element.createChildElement('div', { id: 'st-sg-header' });

        {
            const breadcrumbs = header.createChildElement('div', {
                id: 'st-sg-breadcrumbs',
                class: 'st-breadcrumbs',
                style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '8px',
                }
            });
            breadcrumbs
                .createChildElement('a', {
                    class: 'st-button icon',
                    innerText: '',
                    style: {
                        fontSize: '16px',
                        color: 'var(--st-foreground-accent)',
                        margin: '-6px',
                    },
                    href: '#/vandaag',
                })
                .createSiblingElement('span', {
                    innerText: '',
                    style: {
                        font: '14px "Font Awesome 6 Pro"',
                        color: 'var(--st-foreground-insignificant)',
                    }
                })
                .createSiblingElement('span', {
                    innerText: i18n('views.ELO'),
                    style: {
                        font: '12px var(--st-font-family-secondary)'
                    }
                })
                .createSiblingElement('span', {
                    innerText: '',
                    style: {
                        font: '14px "Font Awesome 6 Pro"',
                        color: 'var(--st-foreground-insignificant)',
                    }
                })
                .createSiblingElement('span', {
                    id: 'st-sg-breadcrumbs-a',
                    innerText: i18n('views.Studiewijzers'),
                    style: {
                        font: '12px var(--st-font-family-secondary)'
                    }
                })
                .addEventListener('click', () => {
                    this.#overview.hideContents();
                });

            breadcrumbs
                .createChildElement('span', {
                    id: 'st-sg-breadcrumbs-b',
                    innerText: '',
                    style: {
                        font: '14px "Font Awesome 6 Pro"',
                        color: 'var(--st-foreground-insignificant)',
                        display: 'none'
                    }
                })
                .createSiblingElement('span', {
                    id: 'st-sg-breadcrumbs-c',
                    style: {
                        font: '12px var(--st-font-family-secondary)',
                        display: 'none'
                    }
                });
        }

        header.createChildElement('span', { class: 'st-title', innerText: i18n('views.Studiewijzers'), });

        this.#main = this.element.createChildElement('div', { id: 'st-sg-main' });

        this.#overview = new StudyGuidesOverview(this.#main, (studyguide) => this.navigateToStudyGuide(studyguide));
        overview = this.#overview;
        this.#fetchStudyGuides();

        this.#contents = new StudyGuideContents(this.#main);
        contents = this.#contents;

        this.element.createChildElement('a', {
            innerText: "Help Study Tools te verbeteren",
            style: { position: 'absolute', bottom: '10px', right: '32px' }
        }).addEventListener('click', () => this.#promptMachineLearning());
    }

    async #fetchStudyGuides() {
        this.studyguides = await magisterApi.studyguides();
        this.#overview.addStudyguides(this.studyguides);
    }

    navigateToStudyGuide(studyguide) {
        this.#main.classList.add('contents-visible');
        this.#contents.loadStudyGuide(studyguide);
        this.#overview.updateActiveStudyGuide(studyguide);
        this.#main.querySelector('#st-sg-sidebar-toggle').style.display = 'flex';
    }

    async #promptMachineLearning() {
        new Dialog({
            innerText: "Deze pagina gaat in de toekomst machinelearning gebruiken om studiewijzers in te delen. Dat algoritme moet ik eerst trainen. \nAangezien Study Tools niet automatisch gegevens verzamelt, heb ik jouw hulp nodig. \n\nIk wil je vragen om jouw studiewijzers in te delen in vakken. Daarna kan je je resultaten naar mij sturen en kan ik het algoritme gaan trainen.",
            closeText: "Niet meehelpen",
            clickOutsideToClose: false,
            buttons: [
                {
                    innerText: "Volgende",
                    primary: true,
                    onclick: (_, close) => {
                        close();
                        dialog2();
                    }
                }
            ]
        })
            .show();

        const dialog2 = () => {
            const dialog = new Dialog({
                innerText: "Kies voor elke studiewijzer het vak dat er het beste bij past. \nKiest het liefst een vaknaam uit de lijst. Je kan ook zelf een vaknaam typen als er echt geen geschikte keuze tussen staat.",
                closeText: "Annuleren",
                clickOutsideToClose: false,
                buttons: [
                    {
                        innerText: "Volgende",
                        primary: true,
                        onclick: (_, close) => {
                            close();
                            dialog3();
                        }
                    }
                ]
            });
            const list = dialog.body.createChildElement('ul', { class: 'st-sg-ml-editor' });

            this.studyguides
                .map(sg => {
                    const { Id: id, Titel: title, Van: from, TotEnMet: to, VakCodes: subjectCodes, InLeerlingArchief: isArchived } = sg;

                    let subject = syncedStorage['sg-override-subjects']?.[id] ?? autoStudyguideSubject(subjectCodes.join(' ') + ' ' + title);
                    let period = syncedStorage['sg-override-periods']?.[id] ?? autoStudyguidePeriod(title);
                    let isHidden = Object.values(syncedStorage['sg-hidden-studyguides'] || []).includes(id);

                    return { id, title, from, to, subjectCodes, subject, period, isArchived, isHidden };
                })
                .forEach(studyguide => {
                    const item = list.createChildElement('li');
                    item.createChildElement('span', { innerText: studyguide.subjectCodes.join(' ') + ' ' + studyguide.title });
                    const subjectButton = item.createChildElement('a', {
                        class: 'st-sg-edit',
                        innerText: syncedStorage['sg-override-subjects']?.[studyguide.id] || autoStudyguideSubject(studyguide.subjectCodes.join(' ') + ' ' + studyguide.title) || i18n('sw.unknownSubject'),
                        title: i18n('sw.editSubject')
                    });
                    subjectButton.addEventListener('click', () => {
                        const dialog = new StudyGuideEditSubjectDialog(studyguide, () => {
                            subjectButton.innerText = syncedStorage['sg-override-subjects']?.[studyguide.id] || autoStudyguideSubject(studyguide.subjectCodes.join(' ') + ' ' + studyguide.title) || i18n('sw.unknownSubject');
                        });
                        dialog.show();
                    });
                });

            dialog.body.createChildElement('p', {
                style: {
                    marginTop: '16px',
                    font: '600 14px var(--st-font-family-secondary)',
                },
                innerText: "Klik pas op Volgende als de hele lijst hierboven klopt!"
            });

            dialog.show();
        }

        const dialog3 = () => {
            const dialog = new Dialog({
                innerText: "Study Tools doet niet aan automatische gegevensverzameling. \nStuur daarom je resultaten via mail naar mij. Gebruik de Insturen-knop hieronder en verzend de mail!\n\nBedankt voor je hulp.",
                closeText: "Annuleren",
                clickOutsideToClose: false,
                buttons: [
                    {
                        innerText: "Insturen",
                        primary: true,
                        onclick: (_, close) => {
                            close();
                            window.open(`mailto:qkeleq10@gmail.com?subject=Trainingsdata studiewijzers (${makeId(6)})&body=` + encodeURIComponent('Verzend deze mail zonder hem aan te passen! Zo kan ik de data straks allemaal in één keer verwerken.\n\n' +
                                this.studyguides.map(sg => {
                                    const { Id: id, Titel: title, VakCodes: subjectCodes } = sg;
                                    return `${subjectCodes.join(' ')} ${title} => ${syncedStorage['sg-override-subjects']?.[id] ?? autoStudyguideSubject(subjectCodes.join(' ') + ' ' + title)}`;
                                }).join('\n')
                            ), '_blank');
                        }
                    }
                ]
            });
            dialog.show();
        }

        const makeId = (length) => {
            let result = '';
            let characters = 'abcdefghijklmnopqrstuvwxyz0123456789';
            let charactersLength = characters.length;
            for (let i = 0; i < length; i++) {
                result += characters.charAt(Math.floor(Math.random() * charactersLength));
            }
            return result;
        };
    }
}

class StudyGuidesOverview {
    element;
    #list;
    #emptyText;
    #progressBar;
    #sidebarToggle;
    #drawActiveButton;
    #drawArchivedButton;
    #studyguidesSource;
    studyguides;
    #drawMode = 'normal';
    #navigationCallback;

    get drawMode() {
        return this.#drawMode;
    }

    set drawMode(value) {
        const allowedModes = ['normal', 'archived'];
        this.#drawMode = allowedModes.includes(value) ? value : 'normal';
        this.#updateSegmentedControl();
        this.#draw();
    }

    constructor(parentElement, navigationCallback) {
        this.element = parentElement.createChildElement('div', { id: 'st-sg-overview' });

        const toolbar = this.element.createChildElement('div', { id: 'st-sg-overview-toolbar' });
        const segmentedControl = toolbar.createChildElement('div');
        this.#drawActiveButton = segmentedControl.createChildElement('button', { class: 'st-button segment active', dataset: { mode: 'normal' }, innerText: i18n('sw.viewActive') });
        this.#drawActiveButton.addEventListener('click', () => {
            this.drawMode = 'normal';
        });
        this.#drawArchivedButton = segmentedControl.createChildElement('button', { class: 'st-button segment', dataset: { mode: 'archived' }, innerText: i18n('sw.viewArchived') });
        this.#drawArchivedButton.addEventListener('click', () => {
            this.drawMode = 'archived';
        });

        this.#sidebarToggle = toolbar.createChildElement('button', {
            id: 'st-sg-sidebar-toggle',
            class: 'st-button icon',
            innerText: '',
            title: i18n('collapse'),
            style: { display: 'none' }
        });
        this.#sidebarToggle.addEventListener('click', () => this.hideContents());

        this.#list = this.element.createChildElement('div', { id: 'st-sg-list' });
        this.#emptyText = this.element.createChildElement('div', { id: 'st-sg-overview-empty', innerText: i18n('sw.noActiveItems') });

        this.#progressBar = this.element.createChildElement('div', { class: 'st-progress-bar' });
        this.#progressBar.createChildElement('div', { class: 'st-progress-bar-value indeterminate' });

        this.#navigationCallback = navigationCallback;
    }

    addStudyguides(studyguides) {
        this.#studyguidesSource = studyguides;
        this.studyguides = this.#studyguidesSource.map(sg => {
            const { Id: id, Titel: title, Van: from, TotEnMet: to, VakCodes: subjectCodes, InLeerlingArchief: isArchived } = sg;

            let subject = syncedStorage['sg-override-subjects']?.[id] ?? autoStudyguideSubject(subjectCodes.join(' ') + ' ' + title);
            let period = syncedStorage['sg-override-periods']?.[id] ?? autoStudyguidePeriod(title);
            let isHidden = Object.values(syncedStorage['sg-hidden-studyguides'] || []).includes(id);

            return { id, title, from, to, subjectCodes, subject, period, isArchived, isHidden };
        });

        this.#draw();
    }

    isStudyguideVisible(sg) {
        switch (this.drawMode) {
            case 'archived':
                return sg.isArchived || sg.isHidden;
            case 'normal':
            default:
                return !sg.isArchived && !sg.isHidden;
        }
    }

    refresh() {
        this.studyguides = this.#studyguidesSource.map(sg => {
            const { Id: id, Titel: title, Van: from, TotEnMet: to, VakCodes: subjectCodes, InLeerlingArchief: isArchived } = sg;

            let subject = syncedStorage['sg-override-subjects']?.[id] ?? autoStudyguideSubject(subjectCodes.join(' ') + ' ' + title);
            let period = syncedStorage['sg-override-periods']?.[id] ?? autoStudyguidePeriod(title);
            let isHidden = Object.values(syncedStorage['sg-hidden-studyguides'] || []).includes(id);

            return { id, title, from, to, subjectCodes, subject, period, isArchived, isHidden };
        });

        this.#draw();
    }

    #draw() {
        this.#list.innerText = '';


        this.#emptyText.innerText = i18n(this.drawMode === 'archived' ? 'sw.noArchivedItems' : 'sw.noActiveItems');
        this.#emptyText.style.display = this.studyguides.some(sg => this.isStudyguideVisible(sg)) ? 'none' : 'block';

        const subjects = Object.groupBy(this.studyguides.filter(sg => this.isStudyguideVisible(sg)), sg => sg.subject);

        const settingShowPeriod = syncedStorage['sg-show-period'];

        const subjectsSorted = Object.keys(subjects).sort((a, b) => a.localeCompare(b));

        subjectsSorted.forEach((subject, index) => {
            const subjectSection = this.#list.createChildElement('div', {
                class: 'st-sg-subject'
            });

            subjectSection.createChildElement('div', {
                innerText: subject,
                class: 'st-sg-subject-headline'
            });

            const studyguidesContainer = subjectSection.createChildElement('div', {
                class: 'st-sg-items'
            });

            subjects[subject].sort((a, b) => a.period - b.period).forEach(studyguide => {
                const sgElement = studyguidesContainer.createChildElement('button', {
                    class: 'st-button secondary st-sg-item',
                    innerText: settingShowPeriod && studyguide.period > 0 ? i18n('sw.periodN', { period: studyguide.period, periodOrdinal: formatOrdinals(studyguide.period, true) }) : studyguide.title,
                    title: `${studyguide.title}\n${studyguide.period > 0 ? i18n('sw.periodN', { period: studyguide.period, periodOrdinal: formatOrdinals(studyguide.period, true) }) : i18n('sw.periodMissing')}`,
                    'data-id': studyguide.id
                });

                if (currentStudyGuideId === studyguide.id) {
                    sgElement.classList.add('active');
                }

                sgElement.addEventListener('click', () => {
                    if (this.#navigationCallback) {
                        this.#navigationCallback(studyguide);
                    } else {
                        window.location.href = `#/elo/studiewijzer/${studyguide.id}`;
                    }
                });

                if (window.location.href.includes(`#/elo/studiewijzer/${studyguide.id}`)) {
                    sgElement.classList.add('active');
                }
            });
        });

        this.#progressBar.dataset.visible = false;
    }

    #updateSegmentedControl() {
        this.#drawActiveButton.classList.toggle('active', this.drawMode === 'normal');
        this.#drawArchivedButton.classList.toggle('active', this.drawMode === 'archived');
    }

    updateActiveStudyGuide(studyguide) {
        currentStudyGuideId = studyguide.id;
        this.#draw();

        document.getElementById('st-sg-breadcrumbs-a').classList.add('clickable');
        document.getElementById('st-sg-breadcrumbs-b').style.display = 'block';
        document.getElementById('st-sg-breadcrumbs-c').style.display = 'block';
        document.getElementById('st-sg-breadcrumbs-c').innerText = studyguide.title || i18n('views.Studiewijzer details');
    }

    hideContents() {
        currentStudyGuideId = null;
        this.#draw();

        this.element.closest('#st-sg-main')?.classList.remove('contents-visible');
        this.#sidebarToggle.style.display = 'none';

        document.getElementById('st-sg-breadcrumbs-a').classList.remove('clickable');
        document.getElementById('st-sg-breadcrumbs-b').style.display = 'none';
        document.getElementById('st-sg-breadcrumbs-c').style.display = 'none';
    }
}

class StudyGuideContents {
    element;
    studyguide;
    #progressBar;
    #titleElement;
    #subjectElement;
    #periodElement;
    #hideButton;
    #expandAllButton;
    #wrapper;
    #body;

    #attachmentFileTypes = [
        { extensions: ['pdf'], icon: '' },
        { extensions: ['txt', 'md'], icon: '' },
        { extensions: ['doc', 'docx', 'odt', 'csv'], icon: '', name: 'Word' },
        { extensions: ['ppt', 'pptx', 'odp'], icon: '', name: 'PowerPoint' },
        { extensions: ['xls', 'xlsx', 'ods'], icon: '', name: 'Excel' },
        { extensions: ['jpg', 'jpeg', 'png', 'bmp', 'gif'], icon: '' },
        { extensions: ['svg', 'eps'], icon: '' },
        { extensions: ['mp3', 'wav', 'avi', 'ogg'], icon: '' },
        { extensions: ['mp4', 'mov'], icon: '' },
        { extensions: ['zip', '7z', 'rar', 'tar', 'gz'], icon: '' },
        { extensions: ['exe', 'msi', 'cad'], icon: '' },
    ];

    constructor(parentElement) {
        this.element = parentElement.createChildElement('div', { id: 'st-sg-contents' });

        this.#progressBar = this.element.createChildElement('div', { class: 'st-progress-bar' });
        this.#progressBar.createChildElement('div', { class: 'st-progress-bar-value indeterminate' });

        this.#wrapper = this.element.createChildElement('div', { id: 'st-sg-contents-wrapper' });

        const header = this.#wrapper.createChildElement('div', { id: 'st-sg-contents-header' });
        this.#titleElement = header.createChildElement('h3', { class: 'st-section-heading' });
        const headerInfo = header.createChildElement('div', { id: 'st-sg-contents-header-info' });

        this.#subjectElement = headerInfo.createChildElement('a', { class: 'st-sg-edit', title: i18n('sw.editSubject') });
        this.#subjectElement.addEventListener('click', () => {
            const dialog = new StudyGuideEditSubjectDialog(this.studyguide, () => {
                this.studyguide.subject = syncedStorage['sg-override-subjects']?.[this.studyguide.id] || autoStudyguideSubject(this.studyguide.subjectCodes.join(' ') + ' ' + this.studyguide.title);
                this.#updateHeader();
                overview.refresh();
            });
            dialog.show();
        });

        this.#periodElement = headerInfo.createChildElement('a', { class: 'st-sg-edit', title: i18n('sw.editPeriod') });
        this.#periodElement.addEventListener('click', () => {
            const dialog = new StudyGuideEditPeriodDialog(this.studyguide, () => {
                this.studyguide.period = syncedStorage['sg-override-periods']?.[this.studyguide.id] ?? autoStudyguidePeriod(this.studyguide.title);
                this.#updateHeader();
                overview.refresh();
            });
            dialog.show();
        });

        const headerActions = headerInfo.createChildElement('div', { id: 'st-sg-contents-header-actions' });

        this.#hideButton = headerActions.createChildElement('button', { class: 'st-button icon', innerText: '', title: i18n('sw.moveTo') });
        this.#hideButton.addEventListener('click', () => this.moveStudyGuide());

        this.#expandAllButton = headerActions.createChildElement('button', { class: 'st-button icon', innerText: '', title: i18n('sw.expandAll') });
        this.#expandAllButton.addEventListener('click', () => this.expandAllSections());

        this.#body = this.#wrapper.createChildElement('div', { id: 'st-sg-contents-body' });
    }

    async loadStudyGuide(studyguide) {
        this.studyguide = studyguide;

        this.#progressBar.dataset.visible = true;

        this.#wrapper.scrollTo({ top: 0, behavior: 'smooth' });

        const studyguideDetails = await magisterApi.studyguide(studyguide.id);

        this.#updateHeader();
        this.#body.innerText = '';

        for (const section of studyguideDetails.Onderdelen?.Items || []) {
            const sectionElement = this.#body.createChildElement('div', { classList: ['st-sg-section', `st-color-${section.Kleur}`] });

            const sectionTop = sectionElement.createChildElement('button', { class: 'st-sg-section-top', title: i18n('expand') });
            sectionTop.createChildElement('h3', { class: 'st-section-heading', innerText: section.Titel });
            sectionTop.createChildElement('p', { class: 'st-sg-section-abstract', innerText: section.Omschrijving });

            if (autoSectionWeek(section.Titel).includes(new Date().getWeek())) {
                sectionTop.classList.add('current');
            }

            let expanded = false;

            const sectionBody = sectionElement.createChildElement('div', { class: 'st-sg-section-body st-collapsed', innerText: section.Omschrijving });

            sectionTop.addEventListener('click', async () => {
                if (!expanded) {
                    this.#progressBar.dataset.visible = true;
                    const item = await magisterApi.studyguideSection(studyguide.id, section.Id);

                    sectionBody.innerHTML = item.Omschrijving || '';

                    if (item.Bronnen?.length) {
                        const sourcesContainer = sectionBody.createChildElement('div', { class: 'st-sg-attachments' });
                        item.Bronnen.sort((a, b) => ((a.ParentId > 0) ? 1 : 0) - ((b.ParentId > 0) ? 1 : 0) || a.Volgnr - b.Volgnr).forEach(source => {
                            const sourceElement = sourcesContainer.createChildElement('button', {
                                id: `source-${source.Id}`,
                                class: 'st-sg-attachment',
                                dataset: {
                                    icon: this.#attachmentFileTypes.find(type => type.extensions.some(ext => source.Naam.toLowerCase().endsWith('.' + ext)))?.icon || '',
                                }
                            });
                            sourceElement.createChildElement('span', {
                                innerText: source.Naam
                            });

                            let infoRows = [];
                            if (source.GeplaatstDoor) infoRows.push(i18n('uploadedBy') + ': ' + source.GeplaatstDoor?.Naam);
                            if (source.GemaaktOp) infoRows.push(i18n('createdAt') + ': ' + new Date(source.GemaaktOp).toLocaleString());
                            if (source.GewijzigdOp) infoRows.push(i18n('modifiedAt') + ': ' + new Date(source.GewijzigdOp).toLocaleString());
                            if (source.Grootte) infoRows.push(i18n('fileSize') + ': ' + (source.Grootte ? `${Math.ceil(source.Grootte / 1024)} ${i18n('units.kibibyte')}` : ''));
                            sourceElement.title = infoRows.join('\n');

                            if (source.Uri?.length) {
                                sourceElement.dataset.icon = '';
                                sourceElement.addEventListener('click', () => {
                                    window.open(source.Uri, '_blank');
                                });
                            } else if (source.Links[0]?.Href?.length) {
                                sourceElement.addEventListener('click', async () => {
                                    const attachment = await magisterApi.studyguideAttachment(studyguide.id, section.Id, source.Id, syncedStorage['sg-inline-attachments']);
                                    const url = attachment?.location;
                                    window.open(url, '_blank');
                                });
                            }

                            if (source.ModuleSoort === 5) {
                                sourceElement.dataset.icon = '';
                                sourceElement.title = i18n('expand');
                                sourceElement.classList.add('folder');

                                const childrenContainer = sourcesContainer.createChildElement('div', { class: 'st-sg-attachments-children', id: `source-${source.Id}-children` });

                                childrenContainer.classList.add('st-collapsed')
                                sourceElement.addEventListener('click', () => {
                                    childrenContainer.classList.toggle('st-collapsed');
                                    sourceElement.dataset.icon = childrenContainer.classList.contains('st-collapsed') ? '' : '';
                                    sourceElement.title = i18n(childrenContainer.classList.contains('st-collapsed') ? 'expand' : 'collapse');
                                    sourceElement.classList.toggle('open');
                                });
                            }

                            if (source.ParentId && source.ParentId > 0) {
                                sourcesContainer.querySelector(`#source-${source.ParentId}-children`)?.appendChild(sourceElement);
                            }

                        });
                    }

                    expanded = true;

                    this.#progressBar.dataset.visible = false;
                }

                sectionBody.classList.toggle('st-collapsed');
                sectionTop.classList.toggle('st-collapsed');
                sectionTop.title = sectionTop.classList.contains('st-collapsed') ? i18n('collapse') : i18n('expand');
            });
        }

        if (syncedStorage['sg-scroll-current-week']) {
            const currentSection = this.#body.querySelector('.st-sg-section-top.current');
            if (currentSection) {
                currentSection.click();
                this.#wrapper.scrollTo({ top: currentSection.offsetTop - 200, behavior: 'smooth' });
            }
        }

        this.#progressBar.dataset.visible = false;
    }

    #updateHeader() {
        this.#titleElement.innerText = this.studyguide.title;
        this.#subjectElement.innerText = syncedStorage['sg-override-subjects']?.[this.studyguide.id] || autoStudyguideSubject(this.studyguide.subjectCodes.join(' ') + ' ' + this.studyguide.title);
        if (syncedStorage['sg-override-periods']?.[this.studyguide.id] !== undefined) {
            this.#periodElement.innerText =
                syncedStorage['sg-override-periods']?.[this.studyguide.id] > 0
                    ? i18n('sw.periodN', {
                        period: syncedStorage['sg-override-periods']?.[this.studyguide.id],
                        periodOrdinal: formatOrdinals(syncedStorage['sg-override-periods']?.[this.studyguide.id], true)
                    })
                    : i18n('sw.periodMissing');

        } else {
            this.#periodElement.innerText =
                autoStudyguidePeriod(this.studyguide.title) > 0
                    ? i18n('sw.periodN', {
                        period: autoStudyguidePeriod(this.studyguide.title),
                        periodOrdinal: formatOrdinals(autoStudyguidePeriod(this.studyguide.title), true)
                    })
                    : i18n('sw.periodMissing');
        }
        this.#hideButton.title = i18n('sw.moveTo', { destination: this.studyguide.isArchived ? i18n('sw.viewActive') : i18n('sw.viewArchived') });
    }

    moveStudyGuide() {
        const dialog = new Dialog({
            innerText: this.studyguide.isHidden
                ? i18n('sw.moveConfirm', { origin: i18n('sw.viewArchived'), destination: i18n('sw.viewActive') })
                : i18n('sw.moveConfirm', { origin: i18n('sw.viewActive'), destination: i18n('sw.viewArchived') }),
            buttons: [
                {
                    primary: true,
                    innerText: i18n('move'),
                    callback: () => {
                        if (this.studyguide.isHidden) {
                            syncedStorage['sg-hidden-studyguides'] = Object.values(syncedStorage['sg-hidden-studyguides'] || []).filter(id => id !== this.studyguide.id);
                        } else {
                            syncedStorage['sg-hidden-studyguides'] = [...Object.values(syncedStorage['sg-hidden-studyguides'] || []), this.studyguide.id];
                        }
                        this.studyguide.isHidden = !this.studyguide.isHidden;
                        this.#updateHeader();
                        overview.drawMode = this.studyguide.isHidden ? 'archived' : 'normal';
                        dialog.close();

                        notify('snackbar', i18n('sw.moved', { destination: this.studyguide.isHidden ? i18n('sw.viewArchived') : i18n('sw.viewActive') }));
                    }
                }
            ],
            closeText: i18n('cancel')
        });
        dialog.show();
    }

    expandAllSections() {
        const allCollapsedSections = this.#body.querySelectorAll('.st-sg-section-top:not(.st-collapsed)');
        if (allCollapsedSections.length === 0) {
            this.#body.querySelectorAll('.st-sg-section-top.st-collapsed').forEach(sectionTop => sectionTop.click());
        } else {
            allCollapsedSections.forEach(sectionTop => sectionTop.click());
        }
    }
}

class StudyGuideEditSubjectDialog extends Dialog {
    #studyguide;
    #old;
    #suggestion;
    #saveCallback;
    #input;
    #list;

    #subjectsSorted = [...SUBJECTS].sort((a, b) => a.name.localeCompare(b.name));

    constructor(studyguide, saveCallback) {
        super({
            buttons: [
                {
                    innerText: i18n('save'),
                    dataset: { icon: '' },
                    callback: () => this.save()
                }
            ],
            closeText: i18n('cancel')
        });

        this.#studyguide = studyguide;
        this.#saveCallback = saveCallback;
        this.#old = studyguide.subject;
        this.#suggestion = autoStudyguideSubject(studyguide.subjectCodes.join(' ') + ' ' + studyguide.title);

        this.body.classList.add('st-subject-dialog');

        this.body.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('sw.editSubject') });

        this.#input = this.body.createChildElement('input', { class: 'st-input', placeholder: i18n('sw.search') });
        this.#input.value = this.#studyguide.subject || '';
        this.#input.addEventListener('input', () => this.#populateList());

        this.body.createChildElement('br');
        this.body.createChildElement('br');
        this.body.createChildElement('small', { class: 'st-note', innerText: i18n('sw.searchResults') });
        this.#list = this.body.createChildElement('div', { class: 'st-subject-list' });
        this.#populateList();
    }

    #populateList() {
        const query = this.#input.value.trim().toLowerCase();
        const subjects = [...this.#subjectsSorted].sort((a, b) => {
            const scoreA = this.#matchScore(a, query);
            const scoreB = this.#matchScore(b, query);

            if (scoreA !== scoreB) return scoreA - scoreB;

            return a.name.localeCompare(b.name);
        });

        this.#list.innerText = '';
        subjects.forEach(subject => {
            const score = this.#matchScore(subject, query);
            const subjectButton = this.#list.createChildElement('button', {
                class: 'st-subject-list-item',
                innerText: subject.name,
            });

            if (score === Number.MAX_SAFE_INTEGER) {
                subjectButton.classList.add('muted');
            }

            if (subject.name === this.#input.value.trim()) {
                subjectButton.createChildElement('small', { innerText: i18n('sw.selected') });
                subjectButton.classList.add('active');
            } else if (subject.name === this.#old) {
                subjectButton.createChildElement('small', { innerText: i18n('sw.current') });
            }
            if (subject.name === this.#suggestion) {
                subjectButton.createChildElement('small', { innerText: i18n('sw.recognised') });
            }

            subjectButton.addEventListener('click', () => {
                this.#input.value = subject.name;
                setTimeout(() => {

                    this.#populateList();
                }, 5);
            });
        });
    }

    #matchScore(subject, query) {
        if (!query.length) return Number.MAX_SAFE_INTEGER - 1;

        const name = subject.name.toLowerCase();
        const aliases = subject.aliases.map(alias => alias.toLowerCase());

        if (name === query) return 0;

        if (name.startsWith(query)) return 10;

        const nameWordMatchIndex = name.search(new RegExp(`\\b${escapeRegExp(query)}`));
        if (nameWordMatchIndex >= 0) return 20 + nameWordMatchIndex;

        const nameContainsIndex = name.indexOf(query);
        if (nameContainsIndex >= 0) return 40 + nameContainsIndex;

        const aliasStartsWithIndex = aliases.findIndex(alias => alias.startsWith(query));
        if (aliasStartsWithIndex >= 0) return 60 + aliasStartsWithIndex;

        const aliasContainsIndex = aliases.findIndex(alias => alias.includes(query));
        if (aliasContainsIndex >= 0) return 80 + aliasContainsIndex;

        if (subject.name === this.#suggestion) return 90;
        if (subject.name === this.#old) return 91;

        return Number.MAX_SAFE_INTEGER;
    }

    async save() {
        syncedStorage['sg-override-subjects'] = {
            ...(syncedStorage['sg-override-subjects'] || {}),
            [this.#studyguide.id]: this.#input.value.trim() || undefined
        };

        notify('snackbar', i18n('saved'));

        this.close();

        if (this.#saveCallback) this.#saveCallback();
    }
}

class StudyGuideEditPeriodDialog extends Dialog {
    #studyguide;
    #old;
    #suggestion;
    #saveCallback;
    #input;

    constructor(studyguide, saveCallback) {
        super({
            buttons: [
                {
                    innerText: i18n('save'),
                    dataset: { icon: '' },
                    callback: () => this.save()
                }
            ],
            closeText: i18n('cancel')
        });

        this.#studyguide = studyguide;
        this.#saveCallback = saveCallback;
        this.#old = studyguide.period;
        this.#suggestion = autoStudyguidePeriod(studyguide.title);

        this.body.classList.add('st-subject-dialog');

        this.body.createChildElement('h3', { class: 'st-section-heading', innerText: i18n('sw.editPeriod') });

        this.#input = this.body.createChildElement('input', { class: 'st-input', placeholder: 0, type: 'number', min: 0 });
        this.#input.value = this.#studyguide.period ?? 0;

        this.body.createChildElement('br');
        this.body.createChildElement('small', { class: 'st-note', innerText: i18n('sw.recognised') + ': ' + i18n('sw.periodN', { period: this.#suggestion, periodOrdinal: formatOrdinals(this.#suggestion, true) }) });
        this.body.createChildElement('br');
        this.body.createChildElement('small', { class: 'st-note', innerText: i18n('sw.editPeriodDisclaimer') });
    }

    async save() {
        syncedStorage['sg-override-periods'] = {
            ...(syncedStorage['sg-override-periods'] || {}),
            [this.#studyguide.id]: this.#input.value.trim() ?? 0
        };

        notify('snackbar', i18n('saved'));

        this.close();

        if (this.#saveCallback) this.#saveCallback();
    }
}

const SUBJECTS = [
    { name: "Aardrijkskunde", aliases: ["aardrijkskunde", "ak"] },
    { name: "Bedrijfseconomie", aliases: ["bedrijfseconomie", "beco", "bec"] },
    { name: "Beeldende vorming", aliases: ["beeldend", "beeldende", "kubv", "be", "bv", "bha", "kbv", "tw"] },
    { name: "Biologie", aliases: ["biologie", "bio", "bi", "biol"] },
    { name: "Cambridge Engels", aliases: ["cambridge engels", "cambridge", "caeng", "ceng", "ce"] },
    { name: "Chinees", aliases: ["chinees", "chtl", "ch", "zh", "chinese", "中文"] },
    { name: "Culturele en kunstzinnige vorming", aliases: ["ckv"] },
    { name: "Digitale vaardigheden", aliases: ["digitale vaardigheden", "digitaal", "dv"] },
    { name: "Drama", aliases: ["drama", "kudr", "dr", "kdr", "da", "kda"] },
    { name: "Economie", aliases: ["economie", "eco", "ec", "econ", "eo"] },
    { name: "Filosofie", aliases: ["filosofie", "filo", "fil", "fie", "fi"] },
    { name: "Frans", aliases: ["frans", "fatl", "fa", "fr", "franse", "français"] },
    { name: "Geschiedenis", aliases: ["geschiedenis", "gs", "ges", "gst", "gm"] },
    { name: "Godsdienst", aliases: ["godsdienst", "religie", "god", "gd", "gds"] },
    { name: "Grieks", aliases: ["grieks", "gtc", "gr", "grkc", "grtl", "griekse"] },
    { name: "Kunst algemeen", aliases: ["kunst algemeen", "ku", "kua", "kv1"] },
    { name: "Klassieke culturele vorming", aliases: ["klassieke culturele vorming", "kc", "kcv"] },
    { name: "Latijn", aliases: ["latijn", "ltc", "la", "lakc", "latl", "latijnse"] },
    { name: "Levensbeschouwing", aliases: ["levensbeschouwing", "lv"] },
    { name: "Sport", aliases: ["sport", "lo", "s&b", "lichamelijke opvoeding", "gym", "bsm"] },
    { name: "Maatschappijleer", aliases: ["maatschappijleer", "ma", "malv", "maat"] },
    { name: "Maatschappij­wetenschappen", aliases: ["maatschappijwetenschappen", "ma", "maat", "maw", "mask"] },
    { name: "Mens en maatschappij", aliases: ["mens en maatschappij", "m&m", "mm"] },
    { name: "Mens en natuur", aliases: ["mens en natuur", "m&n", "mn", "groene vingers"] },
    { name: "Mentor", aliases: ["mentor", "mentoruur", "mentoraat", "mr"] },
    { name: "Muziek", aliases: ["muziek", "kumu", "mu", "kmu"] },
    { name: "Natuurkunde", aliases: ["natuurkunde", "na", "nat"] },
    { name: "Nederlands", aliases: ["nederlands", "netl", "ne", "nl", "nederlandse"] },
    { name: "Rekenen", aliases: ["rekenen", "reken", "rekenvaardigheid", "re", "rv"] },
    { name: "Scheikunde", aliases: ["scheikunde", "sk", "sch", "schk"] },
    { name: "Natuur- en scheikunde 1", aliases: ["natuur- en scheikunde 1", "natuur en scheikunde 1", "natuurkunde en scheikunde 1", "nask 1", "ns1", "nask1", "nsk1"] },
    { name: "Natuur- en scheikunde 2", aliases: ["natuur- en scheikunde 2", "natuur en scheikunde 2", "natuurkunde en scheikunde 2", "nask 2", "ns2", "nask2", "nsk2"] },
    { name: "Natuur- en scheikunde", aliases: ["natuur- en scheikunde", "natuur en scheikunde", "natuurkunde en scheikunde", "nask", "ns"] },
    { name: "Spaans", aliases: ["spaans", "sptl", "sp", "es", "spaanse", "español", "espanol"] },
    { name: "STEAM", aliases: ["steam", "stem"] },
    { name: "Techniek", aliases: ["techniek", "tech"] },
    { name: "Wiskunde A", aliases: ["wiskunde a", "wi a", "wa", "wis a", "wisa"] },
    { name: "Wiskunde B", aliases: ["wiskunde b", "wi b", "wb", "wis b", "wisb"] },
    { name: "Wiskunde C", aliases: ["wiskunde c", "wi c", "wc", "wis c", "wisc"] },
    { name: "Wiskunde D", aliases: ["wiskunde d", "wi d", "wd", "wis d", "wisd"] },
    { name: "Wiskunde", aliases: ["wiskunde", "wi", "wis"] },
    { name: "Examentraining", aliases: ["examentraining", "examenvoorbereiding", "examen"] },
    { name: "Loopbaan­oriëntatie en -begeleiding", aliases: ["loopbaan", "lob"] },
    { name: "Onderzoek en ontwerpen", aliases: ["onderzoek en ontwerpen", "o&o", "oo", "oe"] },
    { name: "Ontmoeten en verbinden", aliases: ["ontmoeten en verbinden", "o&v", "ov"] },
    { name: "Tekenen", aliases: ["tekenen", "teken", "bte", "te"] },
    { name: "Handarbeid", aliases: ["ha"] }, // Positioned very low to avoid 'ha' being recognised as 'Handarbeid'
    { name: "Informatica", aliases: ["informatica", "in", "ict"] }, // Positioned very low to avoid 'in' being recognised as 'Informatica'
    { name: "Duits", aliases: ["duits", "dutl", "du", "de", "duitse", "deutsch"] }, // Positioned very low to avoid 'de' being recognised as 'Duits'
    { name: "Engels", aliases: ["engels", "entl", "en", "engelse", "english"] }, // Positioned very low to avoid 'en' being recognised as 'Engels'
]
function autoStudyguideSubject(title) {
    const resultingSubject = SUBJECTS.find((subjectObject) => title?.split(/\s|-|_|\d/gi)?.some(titleWord => subjectObject.aliases.includes(titleWord.toLowerCase())))

    return resultingSubject?.name || 'Geen vak'
}

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function autoStudyguidePeriod(title) {
    let period = 0;
    let periodTextIndex = title.search(/(kw(t)?|(kwintaal)|(term)|t(hema)?|to|po|p(eriod(e)?)?)(\s|\d)/i);

    if (periodTextIndex > 0) {
        let periodNumberSearchString = title.slice(periodTextIndex),
            periodNumberIndex = periodNumberSearchString.search(/[1-9]/i);
        if (periodNumberIndex > 0) period = Number(periodNumberSearchString.charAt(periodNumberIndex));
    }

    return period;
}

function autoSectionWeek(sectionTitle) {
    // return an array of week numbers that are mentioned in the section title, or an empty array if no week numbers are found
    if (!sectionTitle || typeof sectionTitle !== 'string') return [];

    const keywordRegex = /(?:week|weken|woche|wochen|semaine|semaines|semana|semanas|sem)\b|wk(?=\s*\d)/gi;
    const numberRegex = /^(\d{1,2})(?![,.]\d)/;
    const delimiterRegex = /^\s*(?:-|\/|&|en|and|und|et|e|y|)\s*/i;
    const weekNumbers = [];

    let keywordMatch;
    while ((keywordMatch = keywordRegex.exec(sectionTitle)) !== null) {
        let cursor = keywordRegex.lastIndex;

        const prefixMatch = sectionTitle.slice(cursor).match(/^\s*[:.\-]?\s*/);
        cursor += prefixMatch?.[0]?.length || 0;

        const firstNumberMatch = sectionTitle.slice(cursor).match(numberRegex);
        if (!firstNumberMatch) continue;

        weekNumbers.push(Number(firstNumberMatch[1]));
        cursor += firstNumberMatch[0].length;

        while (true) {
            const remaining = sectionTitle.slice(cursor);
            const delimiterMatch = remaining.match(delimiterRegex);
            if (!delimiterMatch) break;

            const nextStart = cursor + delimiterMatch[0].length;
            const nextNumberMatch = sectionTitle.slice(nextStart).match(numberRegex);
            if (!nextNumberMatch) break;

            weekNumbers.push(Number(nextNumberMatch[1]));
            cursor = nextStart + nextNumberMatch[0].length;
        }
    }

    return [...new Set(weekNumbers)];
}
// Run at start and when the URL changes
runModule('books', booksPopstate)
window.addEventListener('popstate', () => runModule('books', booksPopstate))
async function booksPopstate() {
    if (document.location.href.split('?')[0].includes('/leermiddelen')) await booksList()
}

async function booksList() {
    let bookNames = syncedStorage['books'] || {}

    const bookEntries = await awaitElement('#leermiddelen-container tr[data-ng-repeat="leermiddel in items"]', true)
    if (!bookEntries?.length) return

    for (const bookEntry of bookEntries) {
        const ean = bookEntry.querySelector('td[data-ng-bind="leermiddel.EAN"]').innerText;
        const titleCell = bookEntry.querySelector('td>a[data-ng-bind="leermiddel.Titel"]');
        const originalTitle = `${titleCell.innerText}`;

        titleCell.title = originalTitle;

        if (bookNames[ean]?.length > 1) titleCell.innerText = bookNames[ean];

        titleCell.parentElement.createChildElement('button', {
            class: 'st-button icon',
            'data-icon': '',
            title: i18n('renameX', { item: originalTitle }),
            style: 'position: absolute; top: 50%; right: 4px; translate: 0 -50%; opacity: .5;'
        })
            .addEventListener('click', () => {
                const dialog = new Dialog({ closeText: i18n('cancel') })
                dialog.body.createChildElement('h3', {
                    class: 'st-section-heading',
                    innerText: i18n('renameX', { item: originalTitle })
                });
                dialog.body.createChildElement('input', {
                    class: 'st-input',
                    type: 'text',
                    value: bookNames[ean] || '',
                    placeholder: originalTitle,
                    style: 'width: 100%; box-sizing: border-box; margin-top: 8px; padding: 4px;'
                })
                dialog.buttonsWrapper.createChildElement('button', { innerText: i18n('save'), class: 'st-button primary', 'data-icon': '' }).addEventListener('click', () => {
                    const input = dialog.body.querySelector('input');
                    const result = input.value.trim();
                    dialog.close();
                    if (result?.length) {
                        bookNames[ean] = result;
                        titleCell.innerText = bookNames[ean];
                        saveToStorage('books', bookNames);
                    } else {
                        delete bookNames[ean];
                        titleCell.innerText = originalTitle;
                        saveToStorage('books', bookNames);
                    }
                    sortBookEntries();
                });
                dialog.show();
            })
    }

    sortBookEntries();

    function sortBookEntries() {
        const container = bookEntries[0].parentElement;
        const entriesArray = Array.from(bookEntries);
        entriesArray.sort((a, b) => {
            const titleA = a.querySelector('td>a[data-ng-bind="leermiddel.Titel"]').innerText.toLowerCase();
            const titleB = b.querySelector('td>a[data-ng-bind="leermiddel.Titel"]').innerText.toLowerCase();
            return titleA.localeCompare(titleB);
        });
        entriesArray.forEach(entry => container.appendChild(entry));
    }
}
})();
})();
