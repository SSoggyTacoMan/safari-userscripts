// Minimal dependency-free DOM stand-in for exercising src/index.js under Node.
// It is NOT a browser: only the handful of APIs the userscript touches are
// modelled (events with capture/bubble, input/textarea selection & value,
// contenteditable text nodes, a single Range/Selection, shadow hosts, a fake
// execCommand('insertText') with an undo-log, and fake GM storage).

export function createFakeEnvironment({ navigatorLanguage = 'en-US' } = {}) {
  const env = {};

  // ---- events -------------------------------------------------------------
  class FakeEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = !!init.bubbles;
      this.cancelable = !!init.cancelable;
      this.composed = !!init.composed;
      this.defaultPrevented = false;
      this.propagationStopped = false;
      this.target = null;
      this.currentTarget = null;
      for (const [k, v] of Object.entries(init)) {
        if (!(k in this)) this[k] = v;
      }
      this.altKey = !!init.altKey;
      this.shiftKey = !!init.shiftKey;
      this.ctrlKey = !!init.ctrlKey;
      this.metaKey = !!init.metaKey;
      this.repeat = !!init.repeat;
      this.isComposing = !!init.isComposing;
      this.code = init.code || '';
      this.key = init.key || '';
    }
    preventDefault() { this.defaultPrevented = true; }
    stopPropagation() { this.propagationStopped = true; }
    composedPath() { return (this._path || []).slice(); }
  }

  const listenerStore = new WeakMap();
  function listenersOf(target) {
    let map = listenerStore.get(target);
    if (!map) {
      map = new Map();
      listenerStore.set(target, map);
    }
    return map;
  }
  const eventTargetMixin = {
    addEventListener(type, fn, opts) {
      const capture = typeof opts === 'boolean' ? opts : !!(opts && opts.capture);
      const map = listenersOf(this);
      let arr = map.get(type);
      if (!arr) {
        arr = [];
        map.set(type, arr);
      }
      if (!arr.some((l) => l.fn === fn && l.capture === capture)) arr.push({ fn, capture });
    },
    removeEventListener(type, fn, opts) {
      const capture = typeof opts === 'boolean' ? opts : !!(opts && opts.capture);
      const arr = listenersOf(this).get(type);
      if (!arr) return;
      const i = arr.findIndex((l) => l.fn === fn && l.capture === capture);
      if (i !== -1) arr.splice(i, 1);
    },
    _invokeListeners(ev, capture) {
      const arr = listenersOf(this).get(ev.type);
      if (!arr) return;
      ev.currentTarget = this;
      for (const l of arr.slice()) {
        if (l.capture === capture) l.fn.call(this, ev);
      }
    },
    dispatchEvent(ev) {
      ev.target = this;
      const path = [];
      let n = this;
      for (let guard = 0; n && guard < 100; guard++) {
        path.push(n);
        if (n === env.window) break;
        if (n.nodeType === 11) n = n.host; // shadow root -> host
        else if (n === env.document) n = env.window;
        else n = n.parentNode;
      }
      ev._path = path.slice();
      for (let i = path.length - 1; i > 0 && !ev.propagationStopped; i--) path[i]._invokeListeners(ev, true);
      if (!ev.propagationStopped) {
        this._invokeListeners(ev, true);
        this._invokeListeners(ev, false);
      }
      if (ev.bubbles) {
        for (let i = 1; i < path.length && !ev.propagationStopped; i++) path[i]._invokeListeners(ev, false);
      }
      return !ev.defaultPrevented;
    },
  };

  class FakeStyle {
    constructor() {
      this._props = new Map();
      this.cssText = '';
      this.background = '';
    }
    setProperty(name, value, priority = '') {
      this._props.set(String(name), { value: String(value), priority: priority || '' });
    }
    getPropertyValue(name) {
      const p = this._props.get(String(name));
      return p ? p.value : '';
    }
    getPropertyPriority(name) {
      const p = this._props.get(String(name));
      return p ? p.priority : '';
    }
  }

  // ---- nodes --------------------------------------------------------------
  class FakeNode {
    constructor(nodeType) {
      this.nodeType = nodeType;
      this.parentNode = null;
      this.childNodes = [];
    }
    get parentElement() {
      return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
    }
    get isConnected() {
      let n = this;
      for (let guard = 0; n && guard < 100; guard++) {
        if (n === env.document) return true;
        if (n.nodeType === 11) n = n.host;
        else n = n.parentNode;
      }
      return false;
    }
    appendChild(child) {
      if (child.parentNode) {
        const i = child.parentNode.childNodes.indexOf(child);
        if (i !== -1) child.parentNode.childNodes.splice(i, 1);
      }
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    get textContent() {
      if (this.nodeType === 3) return this.data;
      return this.childNodes.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      if (this.nodeType === 3) {
        this.data = String(v);
        return;
      }
      this.childNodes = [];
      if (v !== '' && v != null) this.appendChild(new FakeText(String(v)));
    }
    contains(node) {
      let n = node;
      for (let guard = 0; n && guard < 100; guard++) {
        if (n === this) return true;
        n = n.parentNode;
      }
      return false;
    }
    getRootNode() {
      let n = this;
      while (n.parentNode) n = n.parentNode;
      return n;
    }
  }
  Object.assign(FakeNode.prototype, eventTargetMixin);

  class FakeText extends FakeNode {
    constructor(data) {
      super(3);
      this.data = String(data);
    }
    get length() { return this.data.length; }
  }

  class FakeShadowRoot extends FakeNode {
    constructor(host) {
      super(11);
      this.host = host;
    }
  }

  function attrIsTrue(value) {
    const v = String(value).toLowerCase();
    return v === '' || v === 'true' || v === 'plaintext-only';
  }

  class FakeElement extends FakeNode {
    constructor(tagName, ownerDocument) {
      super(1);
      this.tagName = String(tagName).toUpperCase();
      this.ownerDocument = ownerDocument;
      this.attributes = new Map();
      this.style = new FakeStyle();
      this.shadowRoot = null;
      this.dataset = {};
      this._rect = { left: 20, top: 100, right: 220, bottom: 130, width: 200, height: 30 };
      this.dispatchLog = [];
    }
    get id() { return this.attributes.get('id') || ''; }
    set id(v) { this.attributes.set('id', String(v)); }
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
      if (name === 'type') this.type = String(value);
    }
    getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
    hasAttribute(name) { return this.attributes.has(name); }
    get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
    get firstElementChild() { return this.children[0] || null; }
    attachShadow() {
      const sr = new FakeShadowRoot(this);
      this.shadowRoot = sr;
      return sr;
    }
    get isContentEditable() {
      if (this.ownerDocument && this.ownerDocument.designMode === 'on') return true;
      let n = this;
      while (n && n.nodeType === 1) {
        if (n.hasAttribute('contenteditable')) return attrIsTrue(n.getAttribute('contenteditable'));
        n = n.parentElement;
      }
      return false;
    }
    closest(selector) {
      if (selector !== '[contenteditable]') return null;
      let n = this;
      while (n && n.nodeType === 1) {
        if (n.hasAttribute('contenteditable')) return n;
        n = n.parentElement;
      }
      return null;
    }
    focus() { this.ownerDocument.activeElement = this; }
    getBoundingClientRect() { return { ...this._rect }; }
    querySelector(selector) {
      // Used by tests only: supports '#id' and tag names in the light tree.
      const all = [];
      (function walk(node) {
        for (const c of node.childNodes) {
          if (c.nodeType === 1) {
            all.push(c);
            walk(c);
          }
        }
      })(this);
      if (selector.startsWith('#')) return all.find((el) => el.id === selector.slice(1)) || null;
      return all.find((el) => el.tagName === selector.toUpperCase()) || null;
    }
  }

  // ---- <input> / <textarea> ----------------------------------------------
  function inputSupportsSelection(el) {
    if (el.tagName === 'TEXTAREA') return true;
    const t = String(el.type || 'text').toLowerCase();
    return ['text', 'search', 'url', 'tel', 'password', 'email'].includes(t);
  }
  class FakeInput extends FakeElement {
    constructor(tagName, ownerDocument) {
      super(tagName, ownerDocument);
      this._value = '';
      this._selStart = 0;
      this._selEnd = 0;
      this.readOnly = false;
      this.disabled = false;
      this.type = 'text';
      this.rangeTextLog = [];
      this._valueTracker = null;
    }
    get value() { return this._value; }
    set value(v) {
      this._value = String(v);
      this._selStart = Math.min(this._selStart, this._value.length);
      this._selEnd = Math.min(this._selEnd, this._value.length);
    }
    get selectionStart() {
      if (!inputSupportsSelection(this)) throw new Error('selectionStart not supported for this input type');
      return this._selStart;
    }
    get selectionEnd() {
      if (!inputSupportsSelection(this)) throw new Error('selectionEnd not supported for this input type');
      return this._selEnd;
    }
    setSelectionRange(start, end) {
      if (!inputSupportsSelection(this)) throw new Error('setSelectionRange not supported for this input type');
      this._selStart = start;
      this._selEnd = end;
    }
    setRangeText(replacement, start, end, mode = 'preserve') {
      if (!inputSupportsSelection(this)) throw new Error('setRangeText not supported for this input type');
      const text = String(replacement);
      const s = start == null ? this._selStart : start;
      const e = end == null ? this._selEnd : end;
      this.rangeTextLog.push({ replacement: text, start: s, end: e, mode });
      this._value = this._value.slice(0, s) + text + this._value.slice(e);
      const newEnd = s + text.length;
      if (mode === 'select') {
        this._selStart = s;
        this._selEnd = newEnd;
      } else if (mode === 'end') {
        this._selStart = newEnd;
        this._selEnd = newEnd;
      } else {
        this._selStart = s;
        this._selEnd = s;
      }
    }
  }

  // ---- ranges & selection -------------------------------------------------
  function flatten(node, out = []) {
    if (node.nodeType === 3) {
      out.push({ node, start: 0 });
      return out;
    }
    for (const c of node.childNodes) {
      if (c.nodeType === 11) flatten(c, out);
      else flatten(c, out);
    }
    return out;
  }
  function positionOf(root, container, offset) {
    let pos = 0;
    let found = null;
    (function walk(node) {
      if (found !== null) return;
      if (node.nodeType === 3) {
        if (node === container) {
          found = pos + Math.max(0, Math.min(offset, node.data.length));
          return;
        }
        pos += node.data.length;
        return;
      }
      const kids = node.childNodes;
      for (let i = 0; i < kids.length; i++) {
        if (node === container && offset === i) {
          found = pos;
          return;
        }
        walk(kids[i]);
        if (found !== null) return;
      }
      if (node === container) found = pos; // offset >= childNodes.length
      else if (node.parentNode === null && node !== container) {
        // not found in this tree
      }
    })(root);
    return found;
  }
  function rootOf(node) {
    let n = node;
    while (n.parentNode) n = n.parentNode;
    return n;
  }
  function ancestors(node) {
    const out = [];
    let n = node;
    while (n) {
      out.push(n);
      n = n.parentNode;
    }
    return out;
  }

  class FakeRange {
    constructor() {
      this.startContainer = null;
      this.startOffset = 0;
      this.endContainer = null;
      this.endOffset = 0;
      this._rect = { left: 40, top: 200, right: 240, bottom: 220, width: 200, height: 20 };
    }
    get collapsed() {
      return this.startContainer === this.endContainer && this.startOffset === this.endOffset;
    }
    setStart(node, offset) {
      this.startContainer = node;
      this.startOffset = offset;
    }
    setEnd(node, offset) {
      this.endContainer = node;
      this.endOffset = offset;
    }
    cloneRange() {
      const r = new FakeRange();
      r.startContainer = this.startContainer;
      r.startOffset = this.startOffset;
      r.endContainer = this.endContainer;
      r.endOffset = this.endOffset;
      r._rect = { ...this._rect };
      return r;
    }
    get commonAncestorContainer() {
      const a = ancestors(this.startContainer);
      const b = new Set(ancestors(this.endContainer));
      for (const n of a) if (b.has(n)) return n;
      return null;
    }
    getBoundingClientRect() {
      return { ...this._rect };
    }
    toString() {
      if (!this.startContainer || !this.endContainer) return '';
      if (this.startContainer === this.endContainer && this.startContainer.nodeType === 3) {
        return this.startContainer.data.slice(this.startOffset, this.endOffset);
      }
      const root = rootOf(this.startContainer);
      const parts = flatten(root);
      const full = parts.map((p) => p.node.data).join('');
      const s = positionOf(root, this.startContainer, this.startOffset);
      const e = positionOf(root, this.endContainer, this.endOffset);
      if (s === null || e === null || e < s) return '';
      return full.slice(s, e);
    }
  }

  class FakeSelection {
    constructor() {
      this._ranges = [];
      this.anchorNode = null;
      this.focusNode = null;
    }
    get rangeCount() { return this._ranges.length; }
    get isCollapsed() {
      return this._ranges.length === 0 || this._ranges[0].collapsed;
    }
    getRangeAt(i) { return this._ranges[i]; }
    removeAllRanges() {
      this._ranges = [];
      this.anchorNode = null;
      this.focusNode = null;
    }
    addRange(range) {
      const r = range.cloneRange();
      this._ranges = [r];
      this.anchorNode = r.startContainer;
      this.focusNode = r.endContainer;
    }
    toString() {
      return this._ranges.length ? this._ranges[0].toString() : '';
    }
  }

  // ---- document -----------------------------------------------------------
  class FakeDocument extends FakeNode {
    constructor() {
      super(9);
      this.documentElement = new FakeElement('html', this);
      this.documentElement.parentNode = this;
      this.body = new FakeElement('body', this);
      this.body.parentNode = this.documentElement;
      this.documentElement.childNodes.push(this.body);
      this.activeElement = this.body;
      this.designMode = 'off';
      this._selection = new FakeSelection();
      this.execLog = [];
      this.failExec = false;
    }
    createElement(tag) {
      const t = String(tag).toUpperCase();
      if (t === 'INPUT' || t === 'TEXTAREA') return new FakeInput(t, this);
      return new FakeElement(t, this);
    }
    createTextNode(text) { return new FakeText(text); }
    createRange() { return new FakeRange(); }
    getSelection() { return this._selection; }
    hasFocus() { return true; }
    getElementById(id) {
      const all = [];
      (function walk(node) {
        for (const c of node.childNodes || []) {
          if (c.nodeType === 1) {
            all.push(c);
            walk(c);
            if (c.shadowRoot) walk(c.shadowRoot);
          }
        }
      })(this.documentElement);
      return all.find((el) => el.id === id) || null;
    }
    execCommand(command, _showUI, value) {
      this.execLog.push([command, value]);
      if (this.failExec) return false;
      if (command === 'insertText') {
        const active = this.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
          if (!inputSupportsSelection(active) || active.readOnly || active.disabled) return false;
          const s = active._selStart;
          const e = active._selEnd;
          const text = String(value);
          active._value = active._value.slice(0, s) + text + active._value.slice(e);
          active._selStart = s + text.length;
          active._selEnd = s + text.length;
          active.dispatchEvent(new FakeEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
          return true;
        }
        // contenteditable path: replace the current page selection
        const sel = this._selection;
        if (!sel || sel.rangeCount === 0) return false;
        const range = sel.getRangeAt(0);
        const node = range.startContainer;
        if (!node || node.nodeType !== 3 || range.endContainer !== node) return false;
        // only editable roots are accepted
        const editable = active && active.isContentEditable;
        if (!editable) return false;
        const text = String(value);
        const s = range.startOffset;
        const e = range.endOffset;
        node.data = node.data.slice(0, s) + text + node.data.slice(e);
        const after = new FakeRange();
        after.setStart(node, s + text.length);
        after.setEnd(node, s + text.length);
        sel.removeAllRanges();
        sel.addRange(after);
        active.dispatchEvent(new FakeEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
        return true;
      }
      if (command === 'delete') return true;
      return false;
    }
  }
  Object.assign(FakeDocument.prototype, eventTargetMixin);

  // ---- window -------------------------------------------------------------
  const document = new FakeDocument();
  const window = {
    document,
    innerWidth: 1024,
    innerHeight: 768,
    getSelection: () => document.getSelection(),
  };
  Object.assign(window, eventTargetMixin);
  env.window = window;
  env.document = document;
  env.Event = FakeEvent;

  return {
    env,
    window,
    document,
    FakeEvent,
    FakeRange,
    FakeSelection,
    setPageSelection(node, startNode, startOffset, endNode, endOffset) {
      const r = new FakeRange();
      r.setStart(startNode, startOffset);
      r.setEnd(endNode, endOffset);
      document._selection.removeAllRanges();
      document._selection.addRange(r);
    },
    selectInput(el, start, end) {
      document.activeElement = el;
      el._selStart = start;
      el._selEnd = end;
    },
  };
}
