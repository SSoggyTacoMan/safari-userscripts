import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createBlockedItemStore } from '../../src/glazenbol/src/content/state/blockedItemStore.js';
import { createBlockedSellerStore } from '../../src/glazenbol/src/content/state/blockedSellerState.js';
import { createBlockedBrandStore } from '../../src/glazenbol/src/content/state/blockedBrandState.js';
import { createToggleStore } from '../../src/glazenbol/src/content/state/toggleState.js';

describe('blocked item stores', () => {
  test('normalizes initial entries and preserves the first spelling', () => {
    const store = createBlockedItemStore([' Alice ', 'alice', '', null, 42, 'Bob'], 'sellers');
    let snapshot;
    const unsubscribe = store.subscribe((value) => (snapshot = value));
    assert.deepEqual(snapshot.sellers, ['Alice', 'Bob']);
    assert.deepEqual([...snapshot.normalized], ['alice', 'bob']);
    unsubscribe();
  });

  test('adds and removes case-insensitively without duplicate notifications', () => {
    const store = createBlockedItemStore(['Alice', 'Bob'], 'sellers');
    const events = [];
    store.subscribe((snapshot) => events.push(snapshot.sellers));
    store.add(' ALICE ');
    store.add(' Carol ');
    store.add('');
    store.remove('bOb');
    store.remove('missing');
    assert.deepEqual(events, [['Alice', 'Bob'], ['Alice', 'Bob', 'Carol'], ['Alice', 'Carol']]);
  });

  test('replace filters invalid entries and notifies for every replacement', () => {
    const store = createBlockedItemStore(['Alice']);
    const events = [];
    store.subscribe((snapshot) => events.push(snapshot.items));
    store.replace([' Delta ', 'delta', false, 'Echo']);
    store.replace(null);
    assert.deepEqual(events, [['Alice'], ['Delta', 'Echo'], []]);
  });

  test('seller and brand wrappers expose their own snapshot keys', () => {
    const sellers = createBlockedSellerStore(['Shop']);
    const brands = createBlockedBrandStore(['Acme']);
    let sellerSnapshot;
    let brandSnapshot;
    sellers.subscribe((snapshot) => (sellerSnapshot = snapshot));
    brands.subscribe((snapshot) => (brandSnapshot = snapshot));
    sellers.addSeller('Other');
    sellers.removeSeller('shop');
    brands.addBrand('Other');
    brands.removeBrand('acme');
    assert.deepEqual(sellerSnapshot.sellers, ['Other']);
    assert.deepEqual(brandSnapshot.brands, ['Other']);
  });
});

describe('toggle store', () => {
  test('updates known toggles and ignores unknown or unchanged values', () => {
    const initial = [{ id: 'ads', enabled: true, label: 'Ads' }];
    const store = createToggleStore(initial);
    const events = [];
    store.subscribe((snapshot) => events.push(snapshot));
    assert.notEqual(store.getAll()[0], initial[0]);
    store.setToggle('missing', false);
    store.setToggle('ads', true);
    assert.equal(events.length, 1);
    store.setToggle('ads', false);
    assert.deepEqual(events.at(-1), [{ id: 'ads', enabled: false, label: 'Ads' }]);
  });

  test('replace adds and updates toggles and subscription can be cancelled', () => {
    const store = createToggleStore([{ id: 'ads', enabled: true }]);
    const events = [];
    const unsubscribe = store.subscribe((snapshot) => events.push(snapshot));
    store.replace([{ id: 'ads', enabled: false }, { id: 'brands', enabled: true }]);
    assert.deepEqual(store.getAll(), [{ id: 'ads', enabled: false }, { id: 'brands', enabled: true }]);
    assert.equal(events.length, 2);
    unsubscribe();
    store.setToggle('ads', true);
    assert.equal(events.length, 2);
  });
});
