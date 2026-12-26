import { createElement } from '@shared/dom.js';
import { downloadFile } from '@shared/download.js';
import { openSettings } from '@shared/settings-ui.js';
import { presets, propertyKeys } from '../themePresets.js';
import { categories, DEFAULTS } from './storage.js';
import css from './settings-dialog.css';

const HEADINGS = {
  theme: 'Thema', login: 'Inloggen', sidebar: 'Menubalk', start: 'Start', grades: 'Cijfers', studyguide: 'Studiewijzers', about: 'Overig',
  modules: 'Onderdelen'
};
const DECORATIONS = [['none', 'Geen'], ['waves', 'Golven'], ['zig-zag', 'Zigzag'], ['polka-dot', 'Stippen'], ['stripes', 'Strepen'], ['lego', 'Noppen'], ['custom', 'Eigen afbeelding (URL)']];
const WALLPAPERS = [['none', 'Geen'], ['custom', 'Eigen afbeelding (URL)']];
const THEMES = [['auto', 'Systeem'], ['light', 'Licht'], ['dark', 'Donker']];
const PICTURE_SIZE = 256;

function hslToHex(h, s, l) {
  const channel = (n) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - (s / 100) * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  const l = max - delta / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  const h = delta === 0 ? 0 : max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}

const row = (label, description, ...controls) =>
  createElement(
    'div',
    { class: 'us-field' },
    createElement(
      'span',
      { class: 'us-field__text' },
      createElement('span', { class: 'us-field__label', text: label }),
      description && createElement('span', { class: 'us-field__description', text: description })
    ),
    createElement('span', { class: 'st-controls' }, ...controls)
  );

const select = (options, label) =>
  createElement('select', { 'aria-label': label }, ...options.map(([value, text]) => createElement('option', { value, text })));

function colorParts(value, fallback) {
  const parts = String(value || fallback).split(',');
  return { head: parts[0], hsl: parts.slice(1, 4).map(Number) };
}

function themeColor(setting) {
  return (store) => {
    const mode = select(THEMES, 'Licht of donker');
    const color = createElement('input', { type: 'color', 'aria-label': 'Accentkleur' });
    const save = () => store.set({ [setting.id]: [mode.value, ...hexToHsl(color.value)].join(',') });
    mode.addEventListener('change', save);
    color.addEventListener('change', save);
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
    const enabled = createElement('input', { type: 'checkbox', 'aria-label': `${setting.title} aanpassen` });
    const color = createElement('input', { type: 'color', 'aria-label': setting.title });
    const save = () => store.set({ [setting.id]: [enabled.checked, ...hexToHsl(color.value)].join(',') });
    enabled.addEventListener('change', save);
    color.addEventListener('change', save);
    return {
      element: row(setting.title, null, enabled, color),
      update: (values) => {
        const { head, hsl } = colorParts(values[setting.id], setting.default);
        enabled.checked = head === 'true';
        color.value = hslToHex(...hsl);
        color.disabled = !enabled.checked;
      }
    };
  };
}

function imageChoice(setting) {
  return (store) => {
    const kind = select(setting.id === 'wallpaper' ? WALLPAPERS : DECORATIONS, setting.title);
    const url = createElement('input', { type: 'url', placeholder: 'https://', 'aria-label': `${setting.title} URL` });
    const save = () => store.set({ [setting.id]: `${kind.value},${kind.value === 'custom' ? url.value.trim() : ''}` });
    kind.addEventListener('change', save);
    url.addEventListener('change', save);
    return {
      element: row(setting.title, null, kind, url),
      update: (values) => {
        const [head, ...rest] = String(values[setting.id] || 'none,').split(',');
        kind.value = head;
        url.value = rest.join(',');
        url.hidden = head !== 'custom';
      }
    };
  };
}

function textArea(setting) {
  return (store) => {
    const area = createElement('textarea', { rows: 6, spellcheck: false, 'aria-label': setting.title });
    area.addEventListener('change', () => store.set({ [setting.id]: area.value, 'custom-css2': '' }));
    return {
      element: createElement('label', { class: 'st-block' }, createElement('span', { class: 'us-field__label', text: setting.title }), area),
      update: (values) => {
        area.value = `${values[setting.id] ?? ''}${values['custom-css2'] ?? ''}`;
      }
    };
  };
}

function shortcuts(setting) {
  return (store) => {
    const list = createElement('div', { class: 'st-shortcuts' });
    const read = () =>
      [...list.children]
        .map((line) => Object.fromEntries([...line.querySelectorAll('input')].map((input) => [input.name, input.value.trim()])))
        .filter((shortcut) => shortcut.href);
    const addLine = ({ icon = '', href = '', hotkey = '' } = {}) => {
      const input = (name, value, placeholder) => createElement('input', { name, value, placeholder, 'aria-label': placeholder });
      const line = createElement(
        'div',
        { class: 'st-shortcut' },
        createElement('input', { name: 'icon', type: 'hidden', value: icon }),
        input('href', href, 'Adres, bv. $SCHOOLNAAM.zportal.nl/app'),
        input('hotkey', hotkey, 'Toets'),
        createElement('button', {
          type: 'button', class: 'us-button', text: '×', 'aria-label': 'Snelkoppeling verwijderen',
          onclick: () => {
            line.remove();
            store.set({ [setting.id]: read() });
          }
        })
      );
      line.addEventListener('change', () => store.set({ [setting.id]: read() }));
      list.append(line);
    };
    const add = createElement('button', { type: 'button', class: 'us-button', text: 'Toevoegen', onclick: () => addLine({ icon: '' }) });
    return {
      element: createElement('div', { class: 'st-block' }, createElement('span', { class: 'us-field__label', text: setting.title }), list, add),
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
  const canvas = createElement('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

function picture(setting) {
  return (store) => {
    const input = createElement('input', { type: 'file', accept: 'image/*', 'aria-label': setting.title });
    input.addEventListener('change', async () => {
      if (!input.files[0]) return;
      try {
        await store.set({ [setting.id]: await shrink(input.files[0]) });
      } catch (error) {
        console.warn('[StudyTools] could not read the picture', error);
      }
    });
    return { element: row(setting.title, null, input), update: () => {} };
  };
}

const CUSTOM = {
  ThemeColors: themeColor,
  ColorOverrideSetting: colorOverride,
  DecorationPickerSetting: imageChoice,
  LinkToOptionsTab: textArea,
  ShortcutsEditor: shortcuts,
  ImageInput: picture
};

const visibleWhen = (conditions) =>
  conditions &&
  ((values) =>
    conditions.every(({ settingId, operator, value }) =>
      operator === 'equal' ? values[settingId] === value : !String(values[settingId]).startsWith(value)
    ));

function toItem(setting) {
  const base = { key: setting.id, label: setting.title, description: setting.subtitle, visible: visibleWhen(setting.conditions) };
  if (CUSTOM[setting.type]) return { ...base, type: 'custom', render: CUSTOM[setting.type](setting) };
  if (setting.type === 'SingleChoice') {
    return { ...base, type: 'select', options: setting.options.map(({ value, title }) => ({ value, label: title })) };
  }
  if (setting.type === 'Slider') {
    const { min, max, step } = setting;
    return { ...base, type: 'number', min: typeof min === 'number' ? min : 0, max: typeof max === 'number' ? max : 100, step };
  }
  if (setting.type === 'Text') return { ...base, type: setting.fieldType || 'text' };
  return { ...base, type: 'checkbox' };
}

const presetItem = {
  type: 'custom',
  render: (store) => {
    const picker = select([['', 'Kies een voorbeeld…'], ...presets.map((preset, index) => [String(index), preset.name])], 'Themavoorbeeld');
    picker.addEventListener('change', () => {
      const preset = presets[picker.value];
      if (preset) store.set(Object.fromEntries(propertyKeys.map((key) => [key, preset[key] ?? presets[0][key]])));
      picker.value = '';
    });
    return { element: row('Themavoorbeeld', null, picker), update: () => {} };
  }
};

// The .sttheme files the extension's popup saves: a theme as JSON, without what equals the default theme.
function parseThemeFile(content) {
  const theme = JSON.parse(content);
  if (![...propertyKeys, 'name', 'date'].some((key) => key in theme)) throw new TypeError('No theme in this file');
  const usable = (value) => ['string', 'number'].includes(typeof value);
  return Object.fromEntries(propertyKeys.map((key) => [key, usable(theme[key]) ? theme[key] : presets[0][key]]));
}

function createThemeFile(values) {
  const changed = propertyKeys.filter((key) => values[key] !== presets[0][key]);
  return JSON.stringify({ ...Object.fromEntries(changed.map((key) => [key, values[key]])), date: new Date().toISOString() });
}

const themeFileItem = {
  type: 'custom',
  render: (store) => {
    const button = (text, onclick) => createElement('button', { type: 'button', class: 'us-button', text, onclick });
    const input = createElement('input', { type: 'file', hidden: true, 'aria-label': 'Themabestand' });
    const element = row(
      'Themabestand (.sttheme)', 'Van Study Tools in een andere browser, of van iemand anders.',
      button('Openen', () => input.click()),
      button('Opslaan', () => downloadFile(createThemeFile(store.get()), 'study-tools.sttheme', 'application/json')),
      input
    );
    const note = element.querySelector('.us-field__description');
    input.addEventListener('change', async () => {
      const [file] = input.files;
      input.value = '';
      if (!file) return;
      try {
        await store.set(parseThemeFile(await file.text()));
        note.textContent = 'Thema toegepast.';
      } catch (error) {
        console.warn('[StudyTools] could not read the theme file', error);
        note.textContent = 'Dit is geen themabestand.';
      }
    });
    return { element, update: () => {} };
  }
};

function createSettingsStore(area) {
  let values = structuredClone(DEFAULTS);
  const subscribers = new Set();
  const load = async () => {
    values = await area.get(Object.keys(DEFAULTS));
    subscribers.forEach((subscriber) => subscriber(values));
  };
  area.onChanged.addListener(load);
  return {
    defaults: DEFAULTS,
    get: (key) => (key === undefined ? { ...values } : values[key]),
    load,
    set: (patch) => area.set(patch),
    reset: () => area.remove(Object.keys(DEFAULTS)),
    subscribe: (subscriber) => {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    }
  };
}

export function createSettingsDialog(area) {
  const store = createSettingsStore(area);
  const schema = categories.flatMap((category) => [
    { type: 'heading', label: HEADINGS[category.id] || category.id, description: category.description },
    ...(category.id === 'theme' ? [presetItem, themeFileItem] : []),
    ...category.settings.filter((setting) => !setting.hide).map(toItem)
  ]);

  return async (section) => {
    await store.load();
    const dialog = openSettings({
      title: 'Study Tools',
      schema,
      store,
      css,
      text: {
        reset: 'Standaardinstellingen', confirmReset: 'Klik nogmaals om te wissen', export: 'Exporteren', import: 'Importeren',
        close: 'Sluiten', imported: 'Instellingen geïmporteerd', invalid: 'Dit is geen instellingenbestand', resetDone: 'Standaard hersteld'
      }
    });
    const heading = [...dialog.root.querySelectorAll('.us-heading')].find((element) => element.textContent === HEADINGS[section]);
    heading?.scrollIntoView({ block: 'start' });
  };
}
