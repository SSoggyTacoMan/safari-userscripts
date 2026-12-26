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

function chat(uuid, name, texts, minutesAgo) {
  let parent = ROOT_MESSAGE;
  const messages = texts.map((text, index) => {
    const message = {
      uuid: `${uuid.slice(0, 23)}-${String(index + 1).padStart(12, '0')}`,
      parent_message_uuid: parent,
      sender: index % 2 ? 'assistant' : 'human',
      created_at: new Date(Date.now() - minutesAgo * 60000).toISOString(),
      content: [{ type: 'text', text }],
      attachments: []
    };
    parent = message.uuid;
    return message;
  });
  return { uuid, name, current_leaf_message_uuid: parent, chat_messages: messages };
}

function app({ org }) {
  const root = document.getElementById('root');
  const api = `/api/organizations/${org}`;
  const chatId = () => location.pathname.match(/\/chat\/([^/]+)/)?.[1];
  const load = (id) => fetch(`${api}/chat_conversations/${id}?tree=True&rendering_mode=messages&render_all_tools=true`).then((reply) => reply.json());

  async function render() {
    const id = chatId();
    root.innerHTML = `
      <nav>${window.chats.map(([name, uuid]) => `<a href="/chat/${uuid}">${name}</a>`).join(' ')} <a href="/new">new chat</a></nav>
      <main>
        ${id ? '<header><div class="chat-project-wrapper"><button data-testid="chat-menu-trigger">Title</button></div></header>' : ''}
        <article></article>
        <div data-testid="chat-input-grid-container"><div data-testid="chat-input-grid-area">
          <div style="display: flex"><button>+</button><div><button data-testid="model-selector-dropdown">Model</button></div><button id="send">Send</button></div>
        </div></div>
      </main>`;
    if (!id) return;
    const conversation = await load(id);
    if (id !== chatId()) return;
    root.querySelector('article').innerHTML = `<div class="inline-flex"><button aria-label="Previous">‹</button><span>2 / 2</span><button aria-label="Next">›</button></div>`;
    root.querySelector('article').append(...conversation.chat_messages.map((message) => Object.assign(document.createElement('p'), { textContent: message.content[0].text })));
  }

  document.addEventListener('click', async (event) => {
    const link = event.target.closest('a');
    if (link) {
      event.preventDefault();
      history.pushState({}, '', link.getAttribute('href'));
      await render();
    } else if (event.target.closest('#send')) {
      const id = chatId();
      const reply = await fetch(`${api}/chat_conversations/${id}/completion`, { method: 'POST', body: JSON.stringify({ prompt: 'And another question' }) });
      await reply.text();
      await load(id);
    } else if (event.target.closest('[aria-label="Previous"]')) {
      await fetch(`${api}/chat_conversations/${chatId()}/current_leaf_message_uuid`, { method: 'PUT' });
      root.querySelector('.inline-flex span').textContent = '1 / 2';
    }
  });
  window.addEventListener('popstate', render);
  render();
}

export function createClaude({ csp = CSP, usage } = {}) {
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
    const { pathname } = url;
    if (!pathname.startsWith('/api/')) {
      const html = `<!doctype html><html lang="en" data-mode="light"><head><meta charset="utf-8"><title>Claude</title>
<script nonce="${NONCE}">window.chats = ${JSON.stringify(Object.values(chats).map(({ name, uuid }) => [name, uuid]))};</script></head>
<body><div id="root"></div><script nonce="${NONCE}">(${app})(${JSON.stringify({ org: ORG })});</script></body></html>`;
      return {
        contentType: 'text/html; charset=utf-8',
        headers: { ...(csp && { 'content-security-policy': csp }), 'set-cookie': `lastActiveOrg=${ORG}; Path=/` },
        body: html
      };
    }
    requests.push(`${request.method()} ${pathname.replace(`/api/organizations/${ORG}`, '')}`);
    if (pathname.endsWith('/usage')) return json(windows);
    const conversation = chats[pathname.split('/')[5]];
    if (!conversation) return { status: 404, body: '' };
    if (pathname.endsWith('/completion')) {
      const last = conversation.chat_messages.at(-1);
      const next = chat(conversation.uuid, '', ['', '', 'And another question', 'Here is another answer. '.repeat(20)], 0).chat_messages.slice(2);
      next[0].parent_message_uuid = last.uuid;
      conversation.chat_messages.push(...next);
      conversation.current_leaf_message_uuid = next[1].uuid;
      const limit = { type: 'message_limit', message_limit: { type: 'within_limit', windows: { '5h': { utilization: 0.57, resets_at: Math.floor(Date.now() / 1000) + 5400 }, '7d': { utilization: 0.96, resets_at: Math.floor(Date.now() / 1000) + 180000 } } } };
      return { contentType: 'text/event-stream', body: `event: completion\ndata: {"type":"completion","completion":"Here"}\n\nevent: message_limit\ndata: ${JSON.stringify(limit)}\n\n` };
    }
    if (pathname.endsWith('/current_leaf_message_uuid')) {
      conversation.current_leaf_message_uuid = conversation.chat_messages[0].uuid;
      return json({});
    }
    return json(conversation);
  };
  return { reply, requests, chats };
}
