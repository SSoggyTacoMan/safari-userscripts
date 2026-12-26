import { createElement, createIcon, domReady, onUrlChange, waitFor } from '@shared/dom.js';
import { createFloatingButton } from '@shared/floating-button.js';
import { injectPage } from '@shared/inject-page.js';
import { addStyle } from '@shared/styles.js';
import de from '../strings/de.json';
import en from '../strings/en.json';
import fr from '../strings/fr.json';
import la from '../strings/la.json';
import nl from '../strings/nl.json';
import sv from '../strings/sv.json';
import { createAuth } from './auth.js';
import { createSettingsDialog } from './settings-dialog.js';
import { createStorage } from './storage.js';

export { domReady };
export const strings = { nl, en, fr, de, sv, la };
export const auth = createAuth();

const storage = createStorage(auth);
const openSettingsDialog = createSettingsDialog(storage.sync);
const GEAR = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12l2 1-2 4-2-1-2 1v3h-6v-3l-2-1-2 1-2-4 2-1v-2L3 9l2-4 2 1 2-1V2h6v3l2 1 2-1 2 4-2 1Z';

const open = (section) => openSettingsDialog(section).catch((error) => console.error('[StudyTools] settings failed to open', error));

export const chrome = {
  storage,
  runtime: {
    id: 'studytools-userscript',
    lastError: undefined,
    sendMessage: (message) => {
      if (message?.action === 'openOptions') open(new URLSearchParams(message.data).get('tab'));
      return Promise.resolve();
    }
  }
};

async function addSettingsButton() {
  const appbar = await waitFor('.appbar', 20000);
  if (!appbar) {
    createFloatingButton({
      id: 'studytools-settings', title: 'Study Tools', icon: createIcon(GEAR), positionKey: 'studytools.button', onClick: () => open()
    }).attach();
    return;
  }
  const button = createElement(
    'div',
    { class: 'menu-button', id: 'st-userscript-settings' },
    createElement(
      'a',
      {
        href: '#',
        title: 'Study Tools instellen',
        onclick: (event) => {
          event.preventDefault();
          open();
        }
      },
      createIcon(GEAR, 24),
      createElement('span', { text: 'Study Tools' })
    )
  );
  const place = () => {
    if (button.isConnected) return;
    const current = document.querySelector('.appbar');
    const spacer = current?.querySelector(':scope > .spacer');
    if (spacer) spacer.after(button);
    else current?.append(button);
  };
  place();
  onUrlChange(place);
}

export function start({ css, hook }) {
  console.info(`[${__SCRIPT_NAME__}] v${__SCRIPT_VERSION__} loaded`);
  if (css) addStyle(css);
  if (hook && !injectPage(hook)) console.info('[StudyTools] the page blocked the request hook; using the stored sign-in only');
  if (location.pathname.startsWith('/magister/')) domReady().then(addSettingsButton);
}
