// ==UserScript==
// @name         uitval
// @namespace    local.maaren.userscripts
// @version      0.1.0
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

  function apply() {
    if (!enabled) return;
    for (const el of document.getElementsByClassName('appointmentItem'))
      if (el.className !== BIG) el.className = BIG;
    for (const el of document.getElementsByClassName('compactAppointmentItem'))
      if (el.className !== SMALL) el.className = SMALL;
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

  // Initial pass + debounced observer (replaces the original 500 ms polling loop).
  apply();
  const obs = new MutationObserver(schedule);
  obs.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  });

  // SPA navigation: DOM changes are covered by the observer above; these are extra triggers.
  window.addEventListener('popstate', schedule);
  window.addEventListener('hashchange', schedule);
  try {
    const origPush = history.pushState;
    history.pushState = function () {
      const result = origPush.apply(this, arguments);
      schedule();
      return result;
    };
  } catch (err) {
    console.warn('[uitval] could not hook history.pushState', err);
  }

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
    try {
      await GM.setValue(STORAGE_KEY, enabled);
    } catch (err) {
      console.warn('[uitval] could not save state', err);
    }
    console.info('[uitval] enabled =', enabled);
  });
})();
