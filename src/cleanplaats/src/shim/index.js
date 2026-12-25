import { domReady, onUrlChange } from '@shared/dom.js';
import { gmGet, gmSet } from '@shared/gm.js';
import { injectPage } from '@shared/inject-page.js';
import { createStorageArea } from '@shared/storage-area.js';
import { addStyle } from '@shared/styles.js';
import alertIcon from '../icons/alert-icon.png';
import darkmodeIcon from '../icons/darkmode_icon.svg';
import icon from '../icons/icon.svg';
import darkLogo from '../icons/marktplaats-logo-darkmode.svg';
import telegramQr from '../icons/telegram-bot-qr.svg';
import { rewriteListingUrl } from './listing-url.js';
import { answerSellerAdsMessage } from './seller-ads.js';

export { rewriteListingUrl };

const CONSENT_KEY = 'cleanplaats.alertsDataConsent';
const svg = (source) => `data:image/svg+xml,${encodeURIComponent(source).replace(/'/g, '%27')}`;
const ASSETS = {
  'icons/alert-icon.png': alertIcon,
  'icons/darkmode_icon.svg': svg(darkmodeIcon),
  'icons/icon.svg': svg(icon),
  'icons/marktplaats-logo-darkmode.svg': svg(darkLogo),
  'icons/telegram-bot-qr.svg': svg(telegramQr)
};

const area = createStorageArea('cleanplaats.', 'local');

const isBillingPageUrl = (url) => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' || (protocol === 'http:' && ['localhost', '127.0.0.1'].includes(hostname));
  } catch {
    return false;
  }
};

const HANDLERS = {
  keepAlive: () => ({ status: 'acknowledged', timestamp: Date.now() }),
  forceRefresh: () => ({ status: 'refreshed' }),
  getAlertsDataConsent: async () => ({ granted: (await gmGet(CONSENT_KEY, false)) === true }),
  openAlertsDataConsent: async () => {
    await gmSet(CONSENT_KEY, true);
    return { status: 'opened' };
  },
  openBillingPage: async ({ url }) => {
    if (!isBillingPageUrl(url)) return { status: 'refused' };
    await GM.openInTab(url);
    return { status: 'opened' };
  }
};

async function answer(message) {
  if (message?.action?.startsWith('sellerAds:')) return answerSellerAdsMessage(message);
  return HANDLERS[message?.action]?.(message);
}

function withCallback(promise, callback, fallback) {
  if (typeof callback !== 'function') return promise;
  promise.then(callback, (error) => {
    browserAPI.runtime.lastError = error;
    try {
      callback(fallback);
    } finally {
      browserAPI.runtime.lastError = undefined;
    }
  });
  return undefined;
}

export const browserAPI = {
  runtime: {
    lastError: undefined,
    getURL: (file) => ASSETS[file] || '',
    getManifest: () => ({ version: '3.0.4' }),
    sendMessage: (message, callback) => withCallback(answer(message), callback)
  },
  storage: {
    local: {
      get: (query, callback) => withCallback(area.get(query), callback, {}),
      set: (items, callback) => withCallback(area.set(items), callback),
      remove: (keys, callback) => withCallback(area.remove(keys), callback)
    },
    onChanged: area.onChanged
  }
};

export function startPage({ darkModeCss, bridgeSource }) {
  addStyle(darkModeCss);
  if (window.top !== window.self) return;
  console.info(`[${__SCRIPT_NAME__}] v${__SCRIPT_VERSION__} loaded`);
  if (!injectPage(bridgeSource)) console.warn('Cleanplaats: the page blocked the search bridge');
  let page = location.pathname + location.search;
  onUrlChange(() => {
    const next = location.pathname + location.search;
    if (next === page) return;
    page = next;
    rewriteListingUrl();
  });
}

export function whenReady(contentCss, run) {
  if (window.top !== window.self) return;
  domReady().then(() => {
    addStyle(contentCss);
    run();
  });
}
