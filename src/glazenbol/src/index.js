import { startPanel } from './content/main.js';
import { startSiteFixes } from './content/siteFixes.js';
import { startTheme } from './content/theme.js';

if (!window.__glazenBolUserscript) {
  window.__glazenBolUserscript = true;
  startSiteFixes();
  startTheme();
  startPanel();
  console.info(`[${__SCRIPT_NAME__}] v${__SCRIPT_VERSION__} loaded`);
}
