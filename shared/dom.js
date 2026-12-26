export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

export function debounce(fn, ms) {
  let timer = null;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, ms);
  };
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  return debounced;
}

export function domReady() {
  if (document.readyState !== 'loading') return Promise.resolve();
  return new Promise((resolve) => document.addEventListener('DOMContentLoaded', () => resolve(), { once: true }));
}

export function onVisible(callback) {
  const onVisibility = () => {
    if (!document.hidden) callback();
  };
  const onPageShow = (event) => {
    if (event.persisted) callback();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pageshow', onPageShow);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pageshow', onPageShow);
  };
}

export function observe(root, callback, options = { childList: true, subtree: true }) {
  const observer = new MutationObserver(callback);
  const onVisibility = () => {
    observer.disconnect();
    if (document.hidden) return;
    observer.observe(root, options);
    callback([], observer);
  };
  observer.observe(root, options);
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

export function waitFor(selector, ms = 10000, root = document) {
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

export function onUrlChange(callback) {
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

  listen(window, 'popstate');
  listen(window, 'hashchange');
  if (window.navigation) {
    listen(window.navigation, 'currententrychange');
  } else {
    const timer = setInterval(() => {
      if (!document.hidden) check();
    }, 1000);
    stops.push(() => clearInterval(timer));
  }
  return () => stops.forEach((stop) => stop());
}

export function createElement(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    if (key === 'class') element.className = value;
    else if (key === 'text') element.textContent = value;
    else if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key in element && key !== 'role') element[key] = value;
    else element.setAttribute(key, value);
  }
  element.append(...children.filter((child) => child !== undefined && child !== null));
  return element;
}

export function createIcon(paths, size = 18) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  const attributes = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.75,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true'
  };
  for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);
  for (const d of [].concat(paths)) {
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
