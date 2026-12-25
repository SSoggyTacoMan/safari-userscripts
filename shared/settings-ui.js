import { createElement, createIcon } from './dom.js';
import { downloadFile } from './download.js';
import { createUiHost } from './ui-host.js';
import baseCss from './settings-ui.css';

const HOST_ID = 'us-settings-host';
const CLOSE_ICON = 'M18 6 6 18M6 6l12 12';

const DEFAULT_TEXT = {
  reset: 'Reset',
  confirmReset: 'Click again to reset',
  export: 'Export',
  import: 'Import',
  close: 'Close',
  imported: 'Settings imported',
  invalid: 'This is not a valid settings file',
  resetDone: 'Defaults restored'
};

const optionOf = (option) => (typeof option === 'object' ? option : { value: option, label: String(option) });

const readers = {
  checkbox: (input) => input.checked,
  number: (input) => {
    const value = input.valueAsNumber;
    if (!Number.isFinite(value)) return undefined;
    const min = input.min === '' ? -Infinity : Number(input.min);
    const max = input.max === '' ? Infinity : Number(input.max);
    return Math.min(max, Math.max(min, value));
  }
};

function createControl(field) {
  if (field.type === 'select') {
    return createElement(
      'select',
      {},
      ...field.options.map(optionOf).map(({ value, label }) => createElement('option', { value: String(value), text: label }))
    );
  }
  const { min, max, step, placeholder } = field;
  return createElement('input', { type: field.type, min, max, step, placeholder });
}

function createField(field, store) {
  const control = createControl(field);
  const read = () => {
    if (field.type === 'select') return field.options.map(optionOf).find(({ value }) => String(value) === control.value)?.value;
    return (readers[field.type] || ((input) => input.value))(control);
  };
  const show = (value) => {
    if (field.type === 'checkbox') control.checked = Boolean(value);
    else if (control.value !== String(value ?? '')) control.value = String(value ?? '');
  };
  control.addEventListener('change', () => {
    const value = read();
    show(value ?? store.get(field.key));
    if (value !== undefined) store.set({ [field.key]: value });
  });

  const row = createElement(
    'label',
    { class: 'us-field' },
    createElement(
      'span',
      { class: 'us-field__text' },
      createElement('span', { class: 'us-field__label', text: field.label }),
      field.description && createElement('span', { class: 'us-field__description', text: field.description })
    ),
    control
  );
  return { element: row, update: (values) => show(values[field.key]) };
}

function createItem(item, store) {
  if (item.type === 'heading') {
    const element = createElement(
      'div',
      {},
      createElement('h3', { class: 'us-heading', text: item.label }),
      item.description && createElement('p', { class: 'us-note', text: item.description })
    );
    return { element, update: () => {} };
  }
  if (item.type === 'custom') return item.render(store);
  return createField(item, store);
}

function pickValid(candidate, defaults) {
  if (!candidate || typeof candidate !== 'object') return null;
  const entries = Object.entries(candidate).filter(
    ([key, value]) => Object.hasOwn(defaults, key) && (defaults[key] === null || typeof value === typeof defaults[key])
  );
  return entries.length ? Object.fromEntries(entries) : null;
}

export function openSettings({ title, schema, store, css = '', text: textOverrides = {}, onClose }) {
  const text = { ...DEFAULT_TEXT, ...textOverrides };
  const { host, root } = createUiHost(HOST_ID, baseCss + css);
  const status = createElement('span', { class: 'us-status', role: 'status' });
  const setStatus = (message, error = false) => {
    status.textContent = message;
    status.classList.toggle('us-status--error', error);
  };

  const items = schema.map((item) => ({ ...createItem(item, store), visible: item.visible }));
  const update = (values) => {
    for (const { element, update: updateItem, visible } of items) {
      element.hidden = visible ? !visible(values) : false;
      updateItem(values);
    }
  };

  const button = (label, onclick, extraClass = '') =>
    createElement('button', { type: 'button', class: `us-button ${extraClass}`.trim(), text: label, onclick });

  let resetArmed = null;
  const resetButton = button(text.reset, async () => {
    if (!resetArmed) {
      resetButton.textContent = text.confirmReset;
      resetArmed = setTimeout(() => {
        resetArmed = null;
        resetButton.textContent = text.reset;
      }, 3000);
      return;
    }
    clearTimeout(resetArmed);
    resetArmed = null;
    resetButton.textContent = text.reset;
    await store.reset();
    setStatus(text.resetDone);
  });

  const exportButton = button(text.export, () => {
    const payload = { script: title, exportedAt: new Date().toISOString(), settings: store.get() };
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    downloadFile(JSON.stringify(payload, null, 2), `${slug}.json`, 'application/json');
  });

  const fileInput = createElement('input', { type: 'file', accept: '.json,application/json', hidden: true });
  fileInput.addEventListener('change', async () => {
    const [file] = fileInput.files;
    fileInput.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const patch = pickValid(parsed?.settings ?? parsed, store.defaults);
      if (!patch) throw new TypeError('No known settings in file');
      await store.set(patch);
      setStatus(text.imported);
    } catch (error) {
      console.warn(`[${title}] import failed`, error);
      setStatus(text.invalid, true);
    }
  });
  const importButton = button(text.import, () => fileInput.click());

  const dialog = createElement(
    'dialog',
    { class: 'us-dialog', 'aria-label': title },
    createElement(
      'header',
      { class: 'us-head' },
      createElement('h2', { text: title }),
      createElement(
        'button',
        { type: 'button', class: 'us-close', title: text.close, 'aria-label': text.close, onclick: () => dialog.close() },
        createIcon(CLOSE_ICON)
      )
    ),
    createElement('div', { class: 'us-body' }, ...items.map(({ element }) => element)),
    createElement('footer', { class: 'us-foot' }, resetButton, exportButton, importButton, fileInput, status)
  );

  const unsubscribe = store.subscribe(update);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('close', () => {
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
