/* kr/index.html을 읽어 최소한의 DOM 흉내를 만들고, app.js를 V8에서 그대로 돌립니다.
   실제 브라우저 대신 쓰는 테스트 전용 코드입니다. */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

function El(tag) {
  this.tagName = (tag || 'div').toUpperCase();
  this.children = [];
  this.attrs = {};
  this.style = {};
  this.listeners = {};
  this.className = '';
  this.hidden = false;
  this.value = '';
  this.tabIndex = 0;
  this._text = '';
  this._html = '';
}

Object.defineProperty(El.prototype, 'textContent', {
  get() {
    return this._text || this._html || '';
  },
  set(value) {
    this._text = String(value);
    this._html = '';
    this.children = [];
  }
});

Object.defineProperty(El.prototype, 'innerHTML', {
  get() {
    return this._html;
  },
  set(value) {
    this._html = String(value);
    this._text = '';
    this.children = [];
  }
});

El.prototype.setAttribute = function (name, value) {
  this.attrs[name] = String(value);
  if (name === 'class') this.className = String(value);
  if (name === 'hidden') this.hidden = true;
};

El.prototype.removeAttribute = function (name) {
  delete this.attrs[name];
  if (name === 'hidden') this.hidden = false;
};

El.prototype.getAttribute = function (name) {
  return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
};

El.prototype.addEventListener = function (type, handler) {
  if (!this.listeners[type]) this.listeners[type] = [];
  this.listeners[type].push(handler);
};

El.prototype.dispatch = function (type) {
  const list = this.listeners[type] || [];
  for (const handler of list) {
    handler.call(this, { preventDefault() {}, key: '' });
  }
};

El.prototype.dispatchKey = function (key) {
  const list = this.listeners.keydown || [];
  for (const handler of list) {
    handler.call(this, { preventDefault() {}, key });
  }
};

El.prototype.focus = function () {
  if (this.ownerDocument) this.ownerDocument.activeElement = this;
};

El.prototype.querySelectorAll = function () {
  return [];
};

El.prototype.querySelector = function () {
  return null;
};

El.prototype.appendChild = function (child) {
  child.parentNode = this;
  this.children.push(child);
  return child;
};

El.prototype.removeChild = function (child) {
  const index = this.children.indexOf(child);
  if (index !== -1) this.children.splice(index, 1);
  child.parentNode = null;
  return child;
};

El.prototype.click = function () {
  this.clicked = true;
};

function attr(attrs, name) {
  const match = attrs.match(new RegExp('\\s' + name + '="([^"]*)"'));
  return match ? match[1] : null;
}

function buildDocument(html) {
  const registry = new Map();

  const idPattern = /\sid="([^"]+)"/g;
  let match;
  while ((match = idPattern.exec(html)) !== null) {
    if (!registry.has(match[1])) registry.set(match[1], new El('div'));
  }

  const inputPattern = /<input\b([^>]*)>/g;
  while ((match = inputPattern.exec(html)) !== null) {
    const attrs = match[1];
    const id = attr(attrs, 'id');
    if (!id || !registry.has(id)) continue;
    const el = registry.get(id);
    el.value = attr(attrs, 'value') || '';
    el.checked = /\schecked\b/.test(attrs);
  }

  const selectPattern = /<select\b([^>]*)>([\s\S]*?)<\/select>/g;
  while ((match = selectPattern.exec(html)) !== null) {
    const id = attr(match[1], 'id');
    if (!id || !registry.has(id)) continue;
    const options = [...match[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)];
    let chosen = null;
    let first = null;
    for (const option of options) {
      const value = attr(option[1], 'value');
      if (first === null) first = value;
      if (/\sselected\b/.test(option[1])) chosen = value;
    }
    registry.get(id).value = chosen === null ? first || '' : chosen;
  }

  const classPattern = /<([a-z]+)\b([^>]*\sclass="[^"]*"[^>]*)>/g;
  while ((match = classPattern.exec(html)) !== null) {
    const id = attr(match[2], 'id');
    if (!id || !registry.has(id)) continue;
    registry.get(id).className = attr(match[2], 'class');
    registry.get(id).tagName = match[1].toUpperCase();
  }

  const document = {
    readyState: 'complete',
    activeElement: null,
    body: new El('body'),
    getElementById(id) {
      return registry.has(id) ? registry.get(id) : null;
    },
    createElement(tag) {
      return new El(tag);
    },
    addEventListener() {},
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    }
  };

  for (const el of registry.values()) el.ownerDocument = document;
  return { document, ids: [...registry.keys()] };
}

function createWith(html, scriptSource, pathname, search, filename) {
  const { document, ids } = buildDocument(html);
  const calls = [];
  const window = {
    document,
    location: { pathname: pathname || '/masterkey-tools/kr/', search: search || '', hash: '' },
    history: {
      replaceState(state, title, url) {
        calls.push(url);
        const query = url.indexOf('?');
        window.location.search = query === -1 ? '' : url.slice(query);
      }
    }
  };
  const context = vm.createContext({ document, window, console, location: window.location, history: window.history });
  vm.runInContext(scriptSource, context, { filename: filename || 'kr/app.js' });
  return { document, window, ids, calls, context };
}

function createFrom(html, search) {
  return createWith(html, APP, '/masterkey-tools/kr/', search, 'kr/app.js');
}

function createPage(search) {
  return createFrom(HTML, search);
}

module.exports = { createPage, createFrom, createWith, HTML, APP, ROOT };
