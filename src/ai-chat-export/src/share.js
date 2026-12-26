import { gmFetch } from '@shared/gm.js';

export const SHARE_ORIGIN = 'https://ai.ssoggy.com';

export async function uploadChat(messages) {
  let response;
  try {
    response = await gmFetch(`${SHARE_ORIGIN}/api/chats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages)
    });
  } catch {
    throw new Error(`Could not reach ${new URL(SHARE_ORIGIN).host}. Is Userscripts allowed on that site?`);
  }
  if (!response.ok) throw new Error(`Server error: ${response.status} - ${(await response.text()).slice(0, 200)}`);
  const { id } = await response.json().catch(() => ({}));
  if (!id) throw new Error('The server did not return a link.');
  return `${SHARE_ORIGIN}/c/${id}`;
}
