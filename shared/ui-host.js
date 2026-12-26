import { addStyle } from './styles.js';
import themeCss from './theme.css';

export function createUiHost(id, css) {
  document.getElementById(id)?.remove();
  const host = document.createElement('div');
  host.id = id;
  const root = host.attachShadow({ mode: 'open' });
  addStyle(themeCss, root);
  if (css) addStyle(css, root);
  (document.body || document.documentElement).append(host);
  return { host, root };
}
