export function injectPage(code) {
  const script = document.createElement('script');
  const nonce = document.querySelector('script[nonce]')?.nonce;
  if (nonce) script.nonce = nonce;
  script.textContent = `document.currentScript.dataset.ran = '1';\n${code}`;
  (document.head || document.documentElement).append(script);
  const ran = script.dataset.ran === '1';
  script.remove();
  return ran;
}
