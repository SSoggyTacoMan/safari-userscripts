import { createElement } from './dom.js';
import { createUiHost } from './ui-host.js';
import css from './toast.css';

const HOST_ID = 'us-toast-host';
const FADE_MS = 200;
let dismiss = null;

export function toast(message, { duration = 2500, error = false } = {}) {
  dismiss?.();
  const { host, root } = createUiHost(HOST_ID, css);
  const element = createElement('div', {
    class: `us-toast${error ? ' us-toast--error' : ''}`,
    role: error ? 'alert' : 'status',
    text: message
  });
  root.append(element);
  requestAnimationFrame(() => element.classList.add('us-toast--visible'));

  const timer = setTimeout(() => {
    element.classList.remove('us-toast--visible');
    setTimeout(() => host.remove(), FADE_MS);
  }, duration);
  dismiss = () => {
    clearTimeout(timer);
    host.remove();
  };
}
