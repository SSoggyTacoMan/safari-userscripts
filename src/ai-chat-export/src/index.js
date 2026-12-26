import { createIcon, debounce, observe, onUrlChange } from '@shared/dom.js';
import { createFloatingButton } from '@shared/floating-button.js';
import { detectParser } from './content/main.js';
import { openExportDialog } from './ui.js';

const DOWNLOAD_ICON = ['M12 3v12', 'M7 10l5 5 5-5', 'M5 21h14'];
const GOOGLE_AI_ANSWER = '[data-container-id="main-col"], [data-container-id="model-response-placeholder"]';

function start() {
  const pill = createFloatingButton({
    id: 'ai-chat-export-button',
    label: 'Export',
    title: 'Export this chat',
    icon: createIcon(DOWNLOAD_ICON, 16),
    positionKey: 'ace.buttonPosition',
    onClick: openExportDialog
  });

  const isGoogle = location.hostname === 'www.google.com';
  const update = () => {
    pill.attach();
    pill.setVisible(Boolean(detectParser()) && (!isGoogle || Boolean(document.querySelector(GOOGLE_AI_ANSWER))));
  };

  update();
  onUrlChange(update);
  observe(document.body, debounce(update, 250), { childList: true, subtree: isGoogle });
}

if (!window.__aiChatExportUserscript) {
  window.__aiChatExportUserscript = true;
  start();
  console.info(`[${__SCRIPT_NAME__}] v${__SCRIPT_VERSION__} loaded`);
}
