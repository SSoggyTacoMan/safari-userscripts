const MARGIN_MS = 5000;

function expiryOf(header) {
  try {
    const payload = header.split(' ').pop().split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).exp * 1000 || Infinity;
  } catch {
    return Infinity;
  }
}

function userIdIn(url) {
  const id = String(url).split('/personen/')[1]?.split(/[/?#]/)[0];
  return id?.length > 2 ? id : null;
}

function fromOidcStorage() {
  for (const storage of [sessionStorage, localStorage]) {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith('oidc.user:')) continue;
      try {
        const { access_token: token, expires_at: expiresAt } = JSON.parse(storage.getItem(key));
        if (token && (!expiresAt || expiresAt * 1000 > Date.now() + MARGIN_MS)) return `Bearer ${token}`;
      } catch {}
    }
  }
  return null;
}

function fromPerformance() {
  const entries = performance.getEntriesByType('resource');
  for (let index = entries.length - 1; index >= 0; index--) {
    const id = entries[index].name.startsWith(`${location.origin}/`) && userIdIn(entries[index].name);
    if (id) return id;
  }
  return null;
}

export function createAuth() {
  let captured = null;
  let capturedUserId = null;
  let accountUserId = null;
  let accountRequest = null;
  let accountAskedAt = 0;

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.source !== 'studytools-auth') return;
    const { authorization, url } = event.data;
    if (typeof authorization === 'string' && /^bearer /i.test(authorization)) {
      captured = { header: authorization, expires: expiryOf(authorization) };
    }
    capturedUserId = userIdIn(url) || capturedUserId;
  });

  const token = () => (captured && captured.expires > Date.now() + MARGIN_MS ? captured.header : fromOidcStorage());
  const userId = () => capturedUserId || fromPerformance() || accountUserId;

  const askAccount = (authorization) => {
    if (!accountUserId && Date.now() - accountAskedAt > 30000) accountRequest = null;
    if (!accountRequest) accountAskedAt = Date.now();
    accountRequest ||= fetch(`${location.origin}/api/account?noCache=0`, {
      headers: { Authorization: authorization, 'X-Request-Source': 'study-tools' }
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((account) => {
        accountUserId = account?.Persoon?.Id ? String(account.Persoon.Id) : null;
      })
      .catch((error) => console.warn('[StudyTools] account lookup failed', error));
    return accountRequest;
  };

  async function ready(timeout = 5000) {
    const deadline = Date.now() + timeout;
    for (;;) {
      const authorization = token();
      if (authorization && !userId()) {
        await Promise.race([askAccount(authorization), new Promise((resolve) => setTimeout(resolve, deadline - Date.now()))]);
      }
      if (authorization && userId()) return true;
      if (Date.now() >= deadline) return false;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  return { token, userId, ready };
}
