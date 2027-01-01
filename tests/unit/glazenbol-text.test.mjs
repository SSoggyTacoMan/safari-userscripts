import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { getCleanText, normalizeText } from '../../src/glazenbol/src/content/utils/textUtils.js';
import { cleanSellerName, isBolSeller } from '../../src/glazenbol/src/content/utils/sellerDetection.js';

class FakeElement {
  constructor(text = '', ...classes) {
    this.ownText = text;
    this.classes = new Set(classes);
    this.children = [];
    this.parentElement = null;
    this.classList = { contains: (name) => this.classes.has(name) };
  }

  get textContent() {
    return this.ownText + this.children.map((child) => child.textContent).join('');
  }

  append(...children) {
    for (const child of children) {
      child.parentElement = this;
      this.children.push(child);
    }
  }

  querySelectorAll(selector) {
    const name = selector.slice(1);
    const matches = [];
    for (const child of this.children) {
      if (child.classes.has(name)) matches.push(child);
      matches.push(...child.querySelectorAll(selector));
    }
    return matches;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  cloneNode(deep) {
    const clone = new FakeElement(this.ownText, ...this.classes);
    if (deep) clone.append(...this.children.map((child) => child.cloneNode(true)));
    return clone;
  }

  remove() {
    if (!this.parentElement) return;
    this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1);
    this.parentElement = null;
  }
}

describe('text utilities', () => {
  test('normalizeText trims and lowercases text', () => {
    assert.equal(normalizeText('  Héllo\nWORLD  '), 'héllo\nworld');
    assert.equal(normalizeText(''), '');
    assert.equal(normalizeText(null), '');
    assert.equal(normalizeText(undefined), '');
  });

  test('getCleanText handles missing elements and absent exclusion classes', () => {
    assert.equal(getCleanText(null, 'injected'), '');
    assert.equal(getCleanText(new FakeElement('  raw text  ')), '  raw text  ');
    assert.equal(getCleanText(new FakeElement('  raw text  ', 'injected'), 'injected'), '');
    assert.equal(getCleanText(new FakeElement('  raw text  '), 'injected'), 'raw text');
  });

  test('getCleanText removes nested injected elements from a clone', () => {
    const root = new FakeElement('Seller ');
    const label = new FakeElement('Shop');
    const button = new FakeElement('Block', 'injected');
    label.append(button);
    root.append(label);
    assert.equal(root.textContent, 'Seller ShopBlock');
    assert.equal(getCleanText(root, 'injected'), 'Seller Shop');
    assert.equal(root.textContent, 'Seller ShopBlock');
  });
});

describe('seller name utilities', () => {
  test('cleanSellerName removes labels, ratings, and duplicated accessible text', () => {
    assert.equal(cleanSellerName(' Verkoop   door Shop beoordeeld met een 8,8 uit 10Shop '), 'Shop');
    assert.equal(cleanSellerName('ShopShop'), 'Shop');
    assert.equal(cleanSellerName('Verkoop door  Two Words '), 'Two Words');
    assert.equal(cleanSellerName(null), '');
  });

  test('isBolSeller accepts only bol name variants', () => {
    for (const name of ['bol', 'BOL.com', 'Verkoop door bol']) assert.equal(isBolSeller(name), true);
    for (const name of ['bolshop', 'shop', '']) assert.equal(isBolSeller(name), false);
  });
});
