// A small stand-in for the browser DOM, so unit tests can run the bundle's real functions in Node (no dependencies).
// It reads well-formed HTML (what a browser serialises) and knows only what the tests need: elements, text,
// attributes, and selectors made of tag, #id, .class and [attr] parts joined by spaces, ">" and ",".
'use strict';
const VOID = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'];
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', rarr: '→', raquo: '»', hellip: '…' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e) => (e[0] === '#'
  ? String.fromCodePoint(parseInt(e.slice(e[1] === 'x' ? 2 : 1), e[1] === 'x' ? 16 : 10))
  : NAMED[e] === undefined ? all : NAMED[e]));
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

class Node {
  constructor(doc) { this.ownerDocument = doc; this.parentNode = null; this.childNodes = []; }
  appendChild(n) { return this.insertBefore(n, null); }
  insertBefore(n, ref) {
    if (n.parentNode) n.parentNode.removeChild(n);
    const at = ref ? this.childNodes.indexOf(ref) : this.childNodes.length;
    if (at < 0) throw new Error('insertBefore: not a child');
    this.childNodes.splice(at, 0, n); n.parentNode = this; return n;
  }
  removeChild(n) {
    const at = this.childNodes.indexOf(n);
    if (at < 0) throw new Error('removeChild: not a child');
    this.childNodes.splice(at, 1); n.parentNode = null; return n;
  }
  replaceChild(n, old) { this.insertBefore(n, old); return this.removeChild(old); }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  get firstChild() { return this.childNodes[0] || null; }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] || null; }
  sibling(step, elementsOnly) {
    if (!this.parentNode) return null;
    const list = this.parentNode.childNodes;
    for (let i = list.indexOf(this) + step; i >= 0 && i < list.length; i += step) if (!elementsOnly || list[i].nodeType === 1) return list[i];
    return null;
  }
  get nextSibling() { return this.sibling(1); }
  get nextElementSibling() { return this.sibling(1, true); }
  get previousElementSibling() { return this.sibling(-1, true); }
  get textContent() { return this.childNodes.filter((n) => n.nodeType !== 8).map((n) => n.textContent).join(''); }
  set textContent(v) { this.childNodes.slice().forEach((n) => this.removeChild(n)); if (v !== '') this.appendChild(new Text(this.ownerDocument, String(v))); }
  querySelectorAll(selector) {
    const out = [], walk = (n) => n.children.forEach((c) => { if (c.matches(selector)) out.push(c); walk(c); });
    walk(this); return out;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

class Text extends Node {
  constructor(doc, data) { super(doc); this.nodeType = 3; this.data = data; }
  get textContent() { return this.data; }
  set textContent(v) { this.data = String(v); }
  cloneNode() { return new Text(this.ownerDocument, this.data); }
}

class Element extends Node {
  constructor(doc, tag) {
    super(doc); this.nodeType = 1; this.localName = tag.toLowerCase(); this.tagName = tag.toUpperCase();
    this.attrs = new Map(); this.listeners = {}; this.offsetHeight = 0; this.offsetWidth = 0;
    const el = this;
    this.style = { setProperty(k, v) { const kept = (el.getAttribute('style') || '').split(';').filter((p) => p.trim() && p.split(':')[0].trim() !== k); el.setAttribute('style', kept.concat(k + ': ' + v).join(';')); } };
    Object.defineProperty(this.style, 'minHeight', { get: () => el.minHeight || '', set: (v) => { el.minHeight = v; } });
  }
  getAttribute(k) { return this.attrs.has(k.toLowerCase()) ? this.attrs.get(k.toLowerCase()) : null; }
  setAttribute(k, v) { this.attrs.set(k.toLowerCase(), String(v)); }
  hasAttribute(k) { return this.attrs.has(k.toLowerCase()); }
  removeAttribute(k) { this.attrs.delete(k.toLowerCase()); }
  get id() { return this.getAttribute('id') || ''; }
  set id(v) { this.setAttribute('id', v); }
  get className() { return this.getAttribute('class') || ''; }
  set className(v) { this.setAttribute('class', v); }
  get classList() {
    const el = this, list = () => el.className.split(/\s+/).filter(Boolean);
    return {
      contains: (c) => list().includes(c),
      add: (...c) => { el.className = [...new Set(list().concat(c))].join(' '); },
      remove: (...c) => { el.className = list().filter((x) => !c.includes(x)).join(' '); },
      toggle(c, on) { const want = on === undefined ? !list().includes(c) : on; this[want ? 'add' : 'remove'](c); return want; }
    };
  }
  matches(selector) { return selector.split(',').some((s) => matchChain(this, s.trim())); }
  closest(selector) { for (let n = this; n && n.nodeType === 1; n = n.parentNode) if (n.matches(selector)) return n; return null; }
  cloneNode(deep) {
    const c = new Element(this.ownerDocument, this.localName);
    this.attrs.forEach((v, k) => c.attrs.set(k, v));
    if (deep) this.childNodes.forEach((n) => c.appendChild(n.cloneNode(true)));
    return c;
  }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn); }
  dispatch(type, target) { for (let n = target || this; n; n = n.parentNode) (n.listeners && n.listeners[type] || []).forEach((f) => f({ target: target || this, preventDefault() {} })); }
  click() { this.dispatch('click', this); }
  focus() { this.ownerDocument.activeElement = this; }
  get innerHTML() { return this.childNodes.map(serialize).join(''); }
  set innerHTML(html) { this.childNodes.slice().forEach((n) => this.removeChild(n)); parseInto(this, html); }
  get outerHTML() { return serialize(this); }
}

class Comment extends Node {
  constructor(doc, data) { super(doc); this.nodeType = 8; this.data = data; }
  get textContent() { return this.data; }
  cloneNode() { return new Comment(this.ownerDocument, this.data); }
}

function serialize(n) {
  if (n.nodeType === 3) return escape(n.data);
  if (n.nodeType === 8) return '<!--' + n.data + '-->';
  const attrs = [...n.attrs].map(([k, v]) => ' ' + k + '="' + escape(v).replace(/"/g, '&quot;') + '"').join('');
  const open = '<' + n.localName + attrs + (n.minHeight ? ' data-min-height="' + n.minHeight + '"' : '') + '>';
  return VOID.includes(n.localName) ? open : open + n.childNodes.map(serialize).join('') + '</' + n.localName + '>';
}

// One compound ("a.x[href^=\"tel:\"]") against one element.
function matchOne(el, compound) {
  const parts = compound.match(/^[a-z0-9]+|[#.][a-zA-Z0-9_-]+|\[[^\]]+\]|\*/g);
  if (!parts || parts.join('') !== compound) throw new Error('fake DOM: selector not supported: ' + compound);
  return parts.every((p) => {
    if (p === '*') return true;
    if (p[0] === '#') return el.id === p.slice(1);
    if (p[0] === '.') return el.classList.contains(p.slice(1));
    if (p[0] === '[') {
      const m = /^\[([a-zA-Z0-9_-]+)(?:([\^$*]?)=["']?([^"'\]]*)["']?)?\]$/.exec(p), v = el.getAttribute(m[1]);
      if (v === null) return false;
      if (m[3] === undefined) return true;
      return m[2] === '^' ? v.startsWith(m[3]) : m[2] === '$' ? v.endsWith(m[3]) : m[2] === '*' ? v.includes(m[3]) : v === m[3];
    }
    return el.localName === p;
  });
}
function matchChain(el, selector) {
  const tokens = selector.replace(/\s*>\s*/g, ' > ').split(/\s+(?![^\[]*\])/);
  const test = (node, i) => {
    if (!node || node.nodeType !== 1 || !matchOne(node, tokens[i])) return false;
    if (i === 0) return true;
    if (tokens[i - 1] === '>') return test(node.parentNode, i - 2);
    for (let up = node.parentNode; up; up = up.parentNode) if (test(up, i - 1)) return true;
    return false;
  };
  return test(el, tokens.length - 1);
}

function parseInto(root, html) {
  const doc = root.ownerDocument, stack = [root];
  const re = /<!--([\s\S]*?)-->|<\/([a-zA-Z0-9:-]+)\s*>|<([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+[^\s=\/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+|<)/g;
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.appendChild(new Comment(doc, m[1]));
    else if (m[2]) { const at = stack.map((e) => e.localName).lastIndexOf(m[2].toLowerCase()); if (at > 0) stack.length = at; }
    else if (m[3]) {
      const el = new Element(doc, m[3]);
      let a; const attr = /([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
      while ((a = attr.exec(m[4]))) el.setAttribute(a[1], decode(a[2] ?? a[3] ?? a[4] ?? ''));
      top.appendChild(el);
      if (el.localName === 'script' || el.localName === 'style') {
        const end = html.indexOf('</' + el.localName, re.lastIndex);
        if (end > re.lastIndex) el.appendChild(new Text(doc, html.slice(re.lastIndex, end)));
        re.lastIndex = html.indexOf('>', end) + 1;
      } else if (!VOID.includes(el.localName) && !m[5]) stack.push(el);
    } else {
      const last = top.childNodes[top.childNodes.length - 1];
      if (last && last.nodeType === 3) last.data += decode(m[6]); else top.appendChild(new Text(doc, decode(m[6])));
    }
  }
}

// A document around the given body HTML.
function fakeDocument(bodyHtml) {
  const doc = { title: '', readyState: 'complete', activeElement: null };
  doc.documentElement = new Element(doc, 'html');
  doc.head = new Element(doc, 'head');
  doc.body = new Element(doc, 'body');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.createElement = (tag) => new Element(doc, tag);
  doc.createTextNode = (s) => new Text(doc, s);
  doc.querySelectorAll = (s) => [doc.documentElement].filter((e) => e.matches(s)).concat(doc.documentElement.querySelectorAll(s));
  doc.querySelector = (s) => doc.querySelectorAll(s)[0] || null;
  doc.getElementById = (id) => doc.querySelector('#' + id);
  doc.contains = (n) => doc.documentElement.contains(n);
  doc.addEventListener = () => {};
  doc.removeEventListener = () => {};
  doc.body.innerHTML = bodyHtml || '';
  return doc;
}

module.exports = { fakeDocument };
