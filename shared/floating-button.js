import { createElement } from './dom.js';
import { gmGet, gmSet } from './gm.js';
import { createUiHost } from './ui-host.js';
import css from './floating-button.css';

const DRAG_THRESHOLD_PX = 5;
const MARGIN_PX = 8;

export function createFloatingButton({ id, label, title, icon, positionKey, onClick }) {
  const { host, root } = createUiHost(id, css);
  const button = createElement(
    'button',
    { type: 'button', class: label ? 'us-fab' : 'us-fab us-fab--icon', title, 'aria-label': title },
    icon,
    label && createElement('span', { text: label })
  );
  root.append(button);

  const clamp = (value, max) => Math.min(Math.max(MARGIN_PX, value), Math.max(MARGIN_PX, max));
  let placed = null;
  const moveTo = ({ right, bottom }) => {
    placed = { right, bottom };
    host.style.setProperty('--us-fab-right', `${clamp(right, window.innerWidth - button.offsetWidth - MARGIN_PX)}px`);
    host.style.setProperty('--us-fab-bottom', `${clamp(bottom, window.innerHeight - button.offsetHeight - MARGIN_PX)}px`);
  };
  const position = () => {
    const rect = button.getBoundingClientRect();
    return { right: window.innerWidth - rect.right, bottom: window.innerHeight - rect.bottom };
  };

  let drag = null;
  let suppressClick = false;

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, start: position(), moved: false };
    suppressClick = false;
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      drag.moved = true;
      button.classList.add('us-fab--dragging');
    }
    moveTo({ right: drag.start.right - dx, bottom: drag.start.bottom - dy });
  });
  const endDrag = () => {
    if (drag?.moved) {
      suppressClick = true;
      button.classList.remove('us-fab--dragging');
      if (positionKey) gmSet(positionKey, position());
    }
    drag = null;
  };
  button.addEventListener('pointerup', endDrag);
  button.addEventListener('pointercancel', endDrag);
  button.addEventListener('click', (event) => {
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
  window.addEventListener('resize', reclamp);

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
      window.removeEventListener('resize', reclamp);
      host.remove();
    }
  };
}
