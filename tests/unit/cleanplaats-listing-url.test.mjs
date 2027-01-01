import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { getModifiedUrl } from '../../src/cleanplaats/src/shim/listing-url.js';

const LISTING = 'https://www.marktplaats.nl/q/kast/?x=1';
const hashOptions = (url) => Object.fromEntries(new URL(url).hash.slice(1).split('|').filter(Boolean).map((part) => part.split(':')));

describe('getModifiedUrl', () => {
  test('returns null when the limit and standard sort already match', () => {
    assert.equal(getModifiedUrl(`${LISTING}#limit:30|view:gallery-view`, '30', 'standard'), null);
    assert.equal(getModifiedUrl(`${LISTING}#limit:30|sortBy:PRICE`, '30', 'standard'), null);
  });

  test('changes only the limit while preserving the URL and other hash options', () => {
    const result = getModifiedUrl(`${LISTING}#view:gallery-view|limit:30`, '50', 'standard');
    const url = new URL(result);
    assert.equal(url.origin + url.pathname + url.search, LISTING);
    assert.deepEqual(hashOptions(result), { view: 'gallery-view', limit: '50' });
  });

  test('applies every supported non-standard sort mode', () => {
    const modes = {
      date_new_old: ['SORT_INDEX', 'DECREASING'],
      date_old_new: ['SORT_INDEX', 'INCREASING'],
      price_low_high: ['PRICE', 'INCREASING'],
      price_high_low: ['PRICE', 'DECREASING'],
      distance: ['LOCATION', 'INCREASING']
    };
    for (const [mode, [sortBy, sortOrder]] of Object.entries(modes)) {
      const result = getModifiedUrl(`${LISTING}#limit:30`, '30', mode);
      assert.deepEqual(hashOptions(result), { limit: '30', sortBy, sortOrder }, mode);
    }
    assert.equal(getModifiedUrl(`${LISTING}#limit:30`, '30', 'standard'), null);
  });

  test('standard sort removes a complete existing sort pair', () => {
    const result = getModifiedUrl(`${LISTING}#limit:30|sortBy:PRICE|sortOrder:INCREASING|view:gallery-view`, '30', 'standard');
    assert.deepEqual(hashOptions(result), { limit: '30', view: 'gallery-view' });
  });

  test('ignores malformed pairs and drops empty values while preserving valid options', () => {
    const result = getModifiedUrl(`${LISTING}#broken|too:many:parts|limit:20|sortBy:PRICE|empty:`, '50', 'unknown');
    assert.deepEqual(hashOptions(result), { limit: '50', sortBy: 'PRICE' });
  });
});
