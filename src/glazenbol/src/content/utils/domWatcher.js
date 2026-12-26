/**
 * One shared MutationObserver for all filters.
 *
 * Mutations caused by GlazenBol itself (block buttons, Behalve-mode rows, the
 * panel host) are ignored. Without that, a filter that touches the DOM
 * triggers its own observer, rescans, touches the DOM again, and keeps the
 * page busy forever.
 */

import { observe } from "@shared/dom.js";

const OWN_SELECTOR = ".bf-block-btn, .bf-inverse-facet-mode-row, #bol-filter-root";

const subscribers = new Set();
let stopObserver = null;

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

/**
 * Calls `callback` after any page change that GlazenBol did not cause.
 * @param {Function} callback
 * @returns {Function} unsubscribe
 */
export function watchDom(callback) {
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
