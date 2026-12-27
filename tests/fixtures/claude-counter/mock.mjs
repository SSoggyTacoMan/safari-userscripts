// A small claude.ai: chats behind client-side navigation, the API calls Claude Counter listens to, and the real CSP.
export const CLAUDE = 'https://claude.ai';
export const ORG = '11111111-2222-4333-8444-555555555555';
export const CHATS = {
  short: 'aaaaaaaa-0000-4000-8000-000000000001',
  long: 'aaaaaaaa-0000-4000-8000-000000000002',
  old: 'aaaaaaaa-0000-4000-8000-000000000003'
};
const NONCE = 'dGVzdC1ub25jZQ==';
const ROOT_MESSAGE = '00000000-0000-4000-8000-000000000000';

// As claude.ai sent it on 2026-12-01 (web.archive.org), without the lists of image and frame hosts.
const CSP = `script-src 'nonce-${NONCE}' 'strict-dynamic' 'wasm-unsafe-eval'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'`;

const json = (value) => ({ contentType: 'application/json', body: JSON.stringify(value) });

// Adds a question and an answer, and so on, below the newest message of the chat.
function addMessages(conversation, texts, minutesAgo = 0) {
  const { uuid, chat_messages: messages } = conversation;
  let parent = messages.at(-1)?.uuid ?? ROOT_MESSAGE;
  for (const [index, text] of texts.entries()) {
    const message = {
      uuid: `${uuid.slice(0, 23)}-${String(messages.length + 1).padStart(12, '0')}`,
      parent_message_uuid: parent,
      sender: index % 2 ? 'assistant' : 'human',
      created_at: new Date(Date.now() - minutesAgo * 60000).toISOString(),
      content: [{ type: 'text', text }],
      attachments: []
    };
    parent = message.uuid;
    messages.push(message);
  }
  conversation.current_leaf_message_uuid = parent;
  return conversation;
}

const chat = (uuid, name, texts, minutesAgo) => addMessages({ uuid, name, chat_messages: [] }, texts, minutesAgo);

// The layout and marks follow claude.ai's own front end, build 9abbb1f586 of 2026-12-01.
function app({ org, transport }) {
  const root = document.getElementById('root');
  const api = `/api/organizations/${org}`;
  const chatId = () => location.pathname.match(/\/chat\/([^/]+)/)?.[1];
  const tree = (id) => `${api}/chat_conversations/${id}?tree=True&rendering_mode=messages&render_all_tools=true&renders_source_card=true`;
  const load = (url) => fetch(url).then((reply) => reply.json());
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const model = '<div style="overflow: hidden; min-width: 0"><button data-testid="model-selector-dropdown">Sonnet 5</button></div>';

  const show = (conversation) =>
    root.querySelector('article').replaceChildren(
      ...conversation.chat_messages.map((message) => {
        const element = document.createElement('div');
        element.setAttribute('data-testid', message.sender === 'human' ? 'user-message' : 'assistant-message');
        element.textContent = message.content[0]?.text ?? '';
        return element;
      })
    );

  async function render() {
    const id = chatId();
    root.innerHTML = `
      <nav>${window.chats.map(([name, uuid]) => `<a href="/chat/${uuid}">${name}</a>`).join(' ')} <a href="/new">new chat</a></nav>
      <main>
        ${id ? `<header data-testid="chat-header" data-chat-header>
          <div class="row"><div class="row" style="margin-inline-start: -4px">
            <div class="row" data-testid="chat-title-split"><button id="title">A rather long title that claude.ai cuts off when the window is narrow</button><button data-testid="chat-title-menu">⌄</button></div>
          </div></div>
          <div class="row" style="flex-shrink: 0; margin-inline-start: auto"><button data-testid="version">‹ 2 / 2 ›</button><button id="share">Share</button></div>
        </header>` : ''}
        <article></article>
        <div data-chat-input-container>
          <div data-cds="ChatComposer">
            <div data-cds-part="composer-card">
              <div data-cds="ChatComposerEditor"><div contenteditable="true" data-testid="chat-input"></div></div>
              <div data-cds="ChatComposerActions"><button>+</button><div class="row">${id ? '' : model}<button id="send">Send</button></div></div>
            </div>
            <div data-cds="ChatComposerChin"><span>Claude is AI and can make mistakes.</span>${id ? model : ''}</div>
          </div>
        </div>
      </main>`;
    if (!id) return;
    const conversation = await load(tree(id));
    if (id === chatId()) show(conversation);
  }

  async function send(id) {
    const turn = Object.assign(document.createElement('div'), { textContent: 'Here is' });
    const composer = root.querySelector('[data-cds="ChatComposer"]');
    const reply =
      transport === 'timeline'
        ? fetch('/claudeai-rpc/anthropic.bard.api.v1alpha.ConversationService/PerformAction', { method: 'POST' })
        : fetch(`${api}/chat_conversations/${id}/completion`, { method: 'POST', body: JSON.stringify({ prompt: 'And another question' }) });
    turn.dataset.isStreaming = 'true';
    composer.dataset.busy = '';
    root.querySelector('article').append(turn);
    await (await reply).text();
    await wait(1200);
    turn.dataset.isStreaming = 'false';
    delete composer.dataset.busy;
    if (transport !== 'timeline') await load(`${tree(id)}&bodies=window&bodies_limit=2`);
  }

  document.addEventListener('click', async (event) => {
    const link = event.target.closest('a');
    if (link) {
      event.preventDefault();
      history.pushState({}, '', link.getAttribute('href'));
      await render();
    } else if (event.target.closest('#send')) {
      await send(chatId());
    } else if (event.target.closest('[data-testid="version"]')) {
      await fetch(`${api}/chat_conversations/${chatId()}/current_leaf_message_uuid`, { method: 'PUT' });
      event.target.textContent = '‹ 1 / 2 ›';
    }
  });
  window.addEventListener('popstate', render);
  render();
}

const STYLES = `
  body { margin: 0; font: 14px/1.4 Verdana, "DejaVu Sans", sans-serif; --cds-text-muted: #73726c }
  button { font: inherit }
  main { display: flex; flex-direction: column; height: 560px }
  article { flex: 1; overflow: auto; padding: 12px }
  header { display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 12px }
  .row { display: flex; align-items: center; min-width: 0; flex-shrink: 1 }
  .flex { display: flex } .inline-flex { display: inline-flex } .items-center { align-items: center } .gap-3 { gap: 12px } .w-full { width: 100% }
  .text-xs { font-size: 12px; line-height: 16px } .text-\\[11px\\] { font-size: 11px }
  #title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  [data-chat-input-container] { width: 100%; max-width: 720px; margin: 0 auto }
  [data-cds="ChatComposer"] { display: flex; flex-direction: column; width: 100%; min-width: 0 }
  [data-cds-part="composer-card"] { position: relative; z-index: 1; display: flex; flex-direction: column; padding: 8px 12px; border: 1px solid #ccc; border-radius: 14px }
  [data-testid="chat-input"] { min-height: 28px; padding-bottom: 36px }
  [data-cds="ChatComposerActions"] { position: absolute; inset: auto 12px 8px; display: flex; justify-content: space-between }
  [data-cds="ChatComposerChin"] { display: flex; justify-content: space-between; padding: 4px 12px }`;

const answer = (conversation) => addMessages(conversation, ['And another question', 'Here is another answer. '.repeat(20)]);

export function createClaude({ csp = CSP, usage, transport = 'completion', cookie = true, mode = 'light' } = {}) {
  const chats = {
    [CHATS.short]: chat(CHATS.short, 'short', ['Hello there', 'Hi! How can I help you today?'], 1),
    [CHATS.long]: chat(CHATS.long, 'long', ['Tell me about Rome', 'Rome was founded in 753 BC. '.repeat(200)], 2),
    [CHATS.old]: chat(CHATS.old, 'old', ['An old question', 'An old answer'], 600)
  };
  const windows = usage || {
    five_hour: { utilization: 42.04, resets_at: new Date(Date.now() + 90.5 * 60000).toISOString() },
    seven_day: { utilization: 95, resets_at: new Date(Date.now() + 50.5 * 3600000).toISOString() }
  };
  const requests = [];

  const reply = (url, request) => {
    const { pathname, searchParams } = url;
    if (!pathname.startsWith('/api/') && !pathname.startsWith('/claudeai-rpc/')) {
      const html = `<!doctype html><html lang="en" data-mode="${mode}"><head><meta charset="utf-8"><title>Claude</title><style>${STYLES}</style>
<script nonce="${NONCE}">window.chats = ${JSON.stringify(Object.values(chats).map(({ name, uuid }) => [name, uuid]))};</script></head>
<body><div id="root"></div><script nonce="${NONCE}">(${app})(${JSON.stringify({ org: ORG, transport })});</script></body></html>`;
      return {
        contentType: 'text/html; charset=utf-8',
        headers: { ...(csp && { 'content-security-policy': csp }), 'set-cookie': `lastActiveOrg=${ORG}; Path=/${cookie ? '' : '; HttpOnly'}` },
        body: html
      };
    }
    const windowed = searchParams.has('bodies');
    requests.push(`${request.method()} ${pathname.replace(`/api/organizations/${ORG}`, '')}${windowed ? ' (last messages)' : ''}`);
    if (pathname.endsWith('/usage')) return json(windows);
    if (pathname.endsWith('/PerformAction')) {
      answer(chats[CHATS.short]);
      if (windows.five_hour) windows.five_hour = { ...windows.five_hour, utilization: 57 };
      return { contentType: 'application/proto', body: '' };
    }
    const conversation = chats[pathname.split('/')[5]];
    if (!conversation) return { status: 404, body: '' };
    if (pathname.endsWith('/completion')) {
      answer(conversation);
      const limit = { type: 'message_limit', message_limit: { type: 'within_limit', windows: { '5h': { utilization: 0.57, resets_at: Math.floor(Date.now() / 1000) + 5400 }, '7d': { utilization: 0.96, resets_at: Math.floor(Date.now() / 1000) + 180000 } } } };
      return { contentType: 'text/event-stream', body: `event: completion\ndata: {"type":"completion","completion":"Here"}\n\nevent: message_limit\ndata: ${JSON.stringify(limit)}\n\n` };
    }
    if (pathname.endsWith('/current_leaf_message_uuid')) {
      conversation.current_leaf_message_uuid = conversation.chat_messages[0].uuid;
      return json({});
    }
    if (!windowed) return json(conversation);
    const recent = conversation.chat_messages.length - Number(searchParams.get('bodies_limit'));
    return json({ ...conversation, chat_messages: conversation.chat_messages.map((message, index) => (index < recent ? { ...message, content: [] } : message)) });
  };
  return { reply, requests, chats };
}
