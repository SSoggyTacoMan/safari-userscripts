// ==UserScript==
// @name         uitval
// @namespace    local.maaren.userscripts
// @version      0.2.0
// @description  Laat alle afspraken op zportal.nl/app als uitgevallen/vrij zien (port van de Firefox-extensie "uitval" 1.1)
// @match        *://*.zportal.nl/app/*
// @run-at       document-idle
// @inject-into  auto
// @grant        GM.getValue
// @grant        GM.setValue
// @noframes
// ==/UserScript==

(async () => {
  'use strict';
  if (window.__uitvalLoaded) return;
  window.__uitvalLoaded = true;

  // Target class lists, copied verbatim from the original uitval.js (v1.1).
  const BIG = 'appointmentItem enrolledMandatory cancelled free lesson scheduleInfoAvailable';
  const SMALL = 'compactAppointmentItem enrolledMandatory cancelled free lesson scheduleInfoAvailable';
  const STORAGE_KEY = 'uitval.enabled';
  const DEBOUNCE_MS = 150;

  let enabled = true;
  try {
    enabled = (await GM.getValue(STORAGE_KEY, true)) !== false;
  } catch (err) {
    console.warn('[uitval] could not read saved state, defaulting to enabled', err);
  }

  // What each appointment really looked like, so switching off shows the real timetable again.
  const originals = new WeakMap();

  function overwrite(el, classes) {
    if (el.className === classes) return;
    if (!originals.has(el)) originals.set(el, el.className);
    el.className = classes;
  }

  function apply() {
    if (!enabled) return;
    for (const el of document.getElementsByClassName('appointmentItem')) overwrite(el, BIG);
    for (const el of document.getElementsByClassName('compactAppointmentItem')) overwrite(el, SMALL);
  }

  function restore() {
    for (const name of ['appointmentItem', 'compactAppointmentItem']) {
      for (const el of document.getElementsByClassName(name)) {
        if (originals.has(el)) el.className = originals.get(el);
        originals.delete(el);
      }
    }
  }

  let toast = null;
  let toastTimer = null;
  function showToast(text) {
    if (!toast) {
      toast = document.createElement('div');
      toast.setAttribute('role', 'status');
      toast.style.cssText =
        'position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 2147483647; padding: 8px 14px; ' +
        'border-radius: 8px; background: #111827; color: #fff; font: 500 14px/1.4 -apple-system, sans-serif; pointer-events: none;';
    }
    toast.textContent = text;
    document.body.append(toast);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.remove(), 1500);
  }

  let timer = null;
  function schedule() {
    if (!enabled || timer) return;
    if (document.hidden) return; // applied on visibilitychange instead
    timer = setTimeout(() => {
      timer = null;
      apply();
    }, DEBOUNCE_MS);
  }

  console.info(`[uitval] v${GM.info?.script?.version} loaded`);

  // Initial pass + debounced observer (replaces the original 500 ms polling loop).
  apply();
  const obs = new MutationObserver(schedule);
  obs.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  });

  // Catch up on anything that changed while the tab was hidden.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) apply();
  });

  // Toggle: Alt+Shift+U, persisted via GM storage.
  window.addEventListener('keydown', async (e) => {
    if (e.repeat || !e.altKey || !e.shiftKey || e.code !== 'KeyU') return;
    e.preventDefault();
    enabled = !enabled;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (enabled) apply();
    else restore();
    showToast(enabled ? 'uitval aan' : 'uitval uit: dit is je echte rooster');
    try {
      await GM.setValue(STORAGE_KEY, enabled);
    } catch (err) {
      console.warn('[uitval] could not save state', err);
    }
    console.info('[uitval] enabled =', enabled);
  });
})();
