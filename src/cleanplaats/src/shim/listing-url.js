const SORT_MODES = {
  standard: { sortBy: 'OPTIMIZED', sortOrder: 'DECREASING' },
  date_new_old: { sortBy: 'SORT_INDEX', sortOrder: 'DECREASING' },
  date_old_new: { sortBy: 'SORT_INDEX', sortOrder: 'INCREASING' },
  price_low_high: { sortBy: 'PRICE', sortOrder: 'INCREASING' },
  price_high_low: { sortBy: 'PRICE', sortOrder: 'DECREASING' },
  distance: { sortBy: 'LOCATION', sortOrder: 'INCREASING' }
};

const LISTING_PAGE = /^https:\/\/www\.(marktplaats\.nl|2dehands\.be|2ememain\.be)\/(l|q|u)\//;

export function getModifiedUrl(urlString, resultsPerPage, sortMode) {
  const url = new URL(urlString);
  const options = {};
  for (const part of url.hash.slice(1).split('|')) {
    const pair = part.split(':');
    if (pair.length === 2) options[pair[0]] = pair[1];
  }
  let changed = false;
  if (options.limit !== resultsPerPage) {
    options.limit = resultsPerPage;
    changed = true;
  }
  const sort = SORT_MODES[sortMode];
  const hasSort = Boolean(options.sortBy && options.sortOrder);
  if (sortMode === 'standard') {
    if (hasSort) {
      delete options.sortBy;
      delete options.sortOrder;
      changed = true;
    }
  } else if (sort && (options.sortBy !== sort.sortBy || options.sortOrder !== sort.sortOrder)) {
    Object.assign(options, sort);
    changed = true;
  }
  if (!changed) return null;
  url.hash = Object.entries(options)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}:${value}`)
    .join('|');
  return url.href;
}

let replaced = { url: '', at: 0 };

export function rewriteListingUrl() {
  if (window.top !== window.self || !LISTING_PAGE.test(location.href)) return;
  let resultsPerPage;
  let sortMode;
  try {
    resultsPerPage = localStorage.getItem('cleanplaats:resultsPerPage') || '30';
    sortMode = localStorage.getItem('cleanplaats:sortMode');
  } catch (error) {
    console.warn('Cleanplaats: Failed to read listing preferences from localStorage', error);
    return;
  }
  const next = getModifiedUrl(location.href, resultsPerPage, sortMode);
  // Should the site ever undo the rewrite, do not fight it in a loop.
  if (!next || (next === replaced.url && Date.now() - replaced.at < 5000)) return;
  replaced = { url: next, at: Date.now() };
  location.replace(next);
}
