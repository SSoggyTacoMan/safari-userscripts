// A small Marktplaats: a photo grid, the homepage feed and ad pages, with the APIs their scripts and Cleanplaats use.
export const SITE = 'https://www.marktplaats.nl';

const SELLERS = { 501: 'Jan', 502: 'Kees', 503: 'Truus', 504: 'Wim' };
const BIDS = { m107: [{ id: 1, value: 2500 }], m109: [{ id: 2, value: 100 }] };
const PROFILES = {
  504: { bankAccount: true, phoneNumber: true, identification: false, smbVerified: false, reviews: [{ rating: 4.5, numberOfReviews: 12 }] }
};

const photo = (number) => `/images/aa/00000${number}-1111-4111-8111-111111111111`;
const adPath = (number) => `/v/huis-en-inrichting/kasten/m${number}-advertentie`;

const ad = (number, title, sellerId, { price = 'FIXED', category = [205, 201], link = true, ...rest } = {}) => ({
  number,
  link,
  itemId: `m${number}`,
  title,
  description: 'Mooi en heel',
  sellerInformation: { sellerId, sellerName: SELLERS[sellerId] },
  priceInfo: { priceCents: 1000, priceType: price },
  categoryId: category[0],
  l1CategoryId: category[1],
  imageUrls: [photo(number)],
  pictures: [{ url: photo(number) }],
  ...rest
});

const GRID = [
  ad(101, 'Eiken kast', 501),
  ad(102, 'Grenen kast', 502),
  ad(103, 'Witte kast', 501, { reserved: true }),
  ad(104, 'Zwarte kast', 501, { opvalStickerText: 'Moet weg' }),
  ad(105, 'Ladekast', 501, { description: 'Kapotte lade' }),
  ad(106, 'Boek over kasten', 501, { category: [310, 300] }),
  ad(107, 'Antieke kast', 501, { price: 'MIN_BID' }),
  ad(108, 'Moderne kast', 501, { price: 'FAST_BID' }),
  ad(109, 'Dure kast', 501),
  ad(110, 'Kast zonder link', 501, { link: false, reserved: true })
];

const FEED = [
  ad(201, 'Fiets', 502),
  ad(202, 'Lamp', 501),
  ad(203, 'Tafel zonder link', 502, { link: false }),
  ad(204, 'Roman', 501, { category: [310, 300] }),
  ad(205, 'Stoel', 503),
  ad(206, 'Bank', 503)
];

const card = ({ number, title, link }) => `
<div class="hz-StructuredListing" data-card="${number}" style="min-height: 60px">
  ${link ? `<a href="${adPath(number)}">` : '<div>'}<img class="hz-Image" src="${photo(number)}" alt="">${link ? '</a>' : '</div>'}
  <div class="hz-StructuredListing-body"><h3 class="hz-StructuredListing-title">${title}</h3><span class="hz-StructuredListing-price">€ 10,00</span></div>
</div>`;

const page = (body, script = '') => ({
  contentType: 'text/html; charset=utf-8',
  body: `<!doctype html><html lang="nl" data-theme="light"><head><meta charset="utf-8"><title>Marktplaats</title></head>
<body><main>${body}</main><script>${script}</script></body></html>`
});
const json = (value) => ({ contentType: 'application/json', body: JSON.stringify(value) });

// The site asks for its results once its own scripts have started. Cleanplaats has to be there first to read the answer, so
// this waits for its hook instead of depending on how fast the test machine is.
const later = (url) => `
const timer = setInterval(() => {
  if (Function.prototype.toString.call(window.fetch).includes('[native code]')) return;
  clearInterval(timer);
  fetch('${url}');
}, 50);`;

function searchReply(params) {
  const sellers = params.getAll('sellerIds[]').map(Number);
  const query = params.get('query');
  const all = [...GRID, ...FEED];
  const listings = sellers.length
    ? all.filter((listing) => sellers.includes(listing.sellerInformation.sellerId))
    : /^m\d+$/.test(query)
      ? all.filter((listing) => listing.itemId === query)
      : GRID;
  return json({ listings, topBlock: [], totalResultCount: listings.length, facets: [] });
}

export function siteReply(url, requests = []) {
  const { pathname, searchParams } = url;
  if (pathname.startsWith('/images/')) return { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' };
  if (pathname.startsWith('/v/api/seller-profile/')) {
    requests.push(pathname);
    const profile = PROFILES[pathname.split('/').pop()];
    return profile ? json(profile) : { status: 500, body: '' };
  }
  if (pathname === '/lrp/api/search') {
    if (searchParams.has('sellerIds[]') || /^m\d+$/.test(searchParams.get('query'))) {
      requests.push(`search ${searchParams.getAll('sellerIds[]').sort().join() || searchParams.get('query')}`);
    }
    return searchReply(searchParams);
  }
  if (pathname === '/hp/api/feed-items') {
    const items = FEED.map(({ itemId, title, categoryId, l1CategoryId, number }) => ({
      itemId, title, category: { id: categoryId, parentId: l1CategoryId }, picture: { url: photo(number) }, url: adPath(number)
    }));
    return json({ items });
  }
  if (pathname === '/q/raster/') return page(`<div class="hz-Listings">${GRID.map(card).join('')}</div>`, later('/lrp/api/search?limit=30&offset=0&query=kast'));
  if (pathname === '/q/gratis/') {
    return page('<div role="group" aria-labelledby="range-PriceCents"><input name="from"><input name="to"></div>' + card(GRID[0]));
  }
  if (pathname === '/') {
    return page(
      `<div class="FeedItemList-module-container"><div class="hz-ContentCards">${FEED.map(card).join('')}</div></div>`,
      later('/hp/api/feed-items?feedType=FOR_YOU&page=0')
    );
  }
  if (pathname.startsWith('/v/')) {
    requests.push(pathname);
    const itemId = pathname.match(/\/(m\d+)-/)[1];
    const seller = itemId === 'm302' ? { id: 599, name: 'Onbekend' } : { id: 504, name: 'Wim' };
    const config = { listing: { itemId, seller: { ...seller, showVerifications: true }, bidsInfo: { bids: BIDS[itemId] || [] } } };
    return page(
      `<h1>Kast</h1><div class="SellerInfoSmall-module-root"><div class="SellerInfoSmall-module-row"><span class="SellerInfoSmall-name">${seller.name}</span></div></div>`,
      `window.__CONFIG__ = ${JSON.stringify(config)};`
    );
  }
  return pathname.endsWith('.svg') ? { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' } : { status: 404, body: '' };
}
