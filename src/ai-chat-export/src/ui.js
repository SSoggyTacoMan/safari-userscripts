import { createElement, createIcon } from '@shared/dom.js';
import { downloadFile } from '@shared/download.js';
import { copyText } from '@shared/gm.js';
import { createUiHost } from '@shared/ui-host.js';
import { getMessages } from './content/main.js';
import './excerpt-utils.js';
import { convertToDOCX, convertToHTML, convertToJSON, convertToMarkdown, convertToText, sanitizeFilename } from './export-utils.js';
import logo from './images/icon-128.png';
import { SHARE_ORIGIN, uploadChat } from './share.js';
import css from './ui.css';

const HOST_ID = 'ai-chat-export-dialog';
const CLOSE_ICON = 'M18 6 6 18M6 6l12 12';

const FORMATS = [
  { ext: 'md', mime: 'text/markdown', convert: convertToMarkdown },
  { ext: 'txt', mime: 'text/plain', convert: convertToText },
  { ext: 'json', mime: 'application/json', convert: convertToJSON },
  { ext: 'html', mime: 'text/html', convert: convertToHTML },
  {
    ext: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    convert: convertToDOCX
  }
];

let dialog = null;

export function openExportDialog() {
  if (dialog?.open) return;
  const { host, root } = createUiHost(HOST_ID, css);
  const status = createElement('p', { class: 'ace-status', role: 'status' });
  const buttons = [];

  const setStatus = (message, error = false) => {
    status.textContent = message;
    status.classList.toggle('ace-status--error', error);
  };

  const action = (label, run, { primary = false } = {}) => {
    const button = createElement('button', {
      type: 'button',
      class: primary ? 'ace-button ace-button--primary' : 'ace-button',
      text: label,
      onclick: async () => {
        for (const other of buttons) other.disabled = true;
        try {
          setStatus('Reading the chat...');
          await run(await getMessages());
        } catch (error) {
          console.warn(`[${__SCRIPT_NAME__}]`, error);
          setStatus(error.message || String(error), true);
        } finally {
          for (const other of buttons) other.disabled = false;
        }
      }
    });
    buttons.push(button);
    return button;
  };

  const share = action(
    'Share Online',
    async (messages) => {
      setStatus('Uploading...');
      const url = await uploadChat(messages);
      // The upload already happened, so a failed copy must not lose the link.
      const copied = await copyText(url).then(() => true, () => false);
      setStatus(copied ? 'Link copied. Opening it in a new tab...' : `Could not copy. Your link: ${url}`);
      await GM.openInTab(url);
    },
    { primary: true }
  );
  const copy = action('Copy as Markdown', async ({ title, content }) => {
    await copyText(convertToMarkdown(title, content));
    setStatus('Copied');
  });
  const downloads = FORMATS.map(({ ext, mime, convert }) =>
    action(`.${ext.toUpperCase()}`, async ({ title, content }) => {
      const filename = `${sanitizeFilename(title)}.${ext}`;
      downloadFile(convert(title, content), filename, mime);
      setStatus(`Saved ${filename}`);
    })
  );

  dialog = createElement(
    'dialog',
    { class: 'ace-dialog', 'aria-label': __SCRIPT_NAME__ },
    createElement(
      'header',
      { class: 'ace-header' },
      createElement('img', { src: logo, alt: '' }),
      createElement('h2', { text: __SCRIPT_NAME__ }),
      createElement(
        'button',
        { type: 'button', class: 'ace-close', title: 'Close', 'aria-label': 'Close', onclick: () => dialog.close() },
        createIcon(CLOSE_ICON)
      )
    ),
    createElement('p', { class: 'ace-label', text: 'Download' }),
    createElement('div', { class: 'ace-row' }, ...downloads.slice(0, 3)),
    createElement('div', { class: 'ace-row' }, ...downloads.slice(3)),
    createElement('div', { class: 'ace-row' }, copy),
    createElement('div', { class: 'ace-row' }, share),
    createElement('p', {
      class: 'ace-note',
      text: `Share uploads this chat to ${new URL(SHARE_ORIGIN).host}. Anyone with the link can read it.`
    }),
    status
  );
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('close', () => {
    host.remove();
    dialog = null;
  });
  root.append(dialog);
  dialog.showModal();
}
