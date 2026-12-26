// verlanglijst.online as its own code builds it (December 2026): an Angular app that prints prices with the Dutch
// currency format, and only shows a price when a wish has one.
export const VERLANGLIJST = 'https://verlanglijst.online';
export const WISHES = [['Boek', 12.5], ['Fiets', 1234.56], ['Sokken', 0.99]];

function app(wishes) {
  const root = document.querySelector('app-root');
  const price = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });
  window.render = () => {
    const pages = {
      '/': '<h1>Verlanglijstje maken</h1>',
      '/mijnlijstjes': wishes.map(([name, value]) => `<mat-card>${name}<br><span class="product-price">${price.format(value)}</span></mat-card>`).join('')
    };
    root.innerHTML = `<nav><a href="/">home</a> <a href="/mijnlijstjes?id=1">Mijn Lijstjes</a> <a href="/help">help</a></nav><main>${pages[location.pathname] ?? '<h1>Help</h1>'}</main>`;
  };
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link) return;
    event.preventDefault();
    history.pushState({}, '', link.getAttribute('href'));
    setTimeout(render, 30);
  });
  window.addEventListener('popstate', () => setTimeout(render, 30));
  render();
}

export const PAGE = {
  contentType: 'text/html; charset=utf-8',
  body: `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Verlanglijst</title></head><body><app-root></app-root><script>(${app})(${JSON.stringify(WISHES)});</script></body></html>`
};
