/* Minimal DOM shim so the real app.js wiring can run inside plain V8.
   It implements only what assets/app.js touches. Test-only code. */
(function () {
  function El(tag) {
    this.tagName = (tag || 'div').toUpperCase();
    this.children = [];
    this.attrs = {};
    this.style = {};
    this.dataset = {};
    this.listeners = {};
    this.className = '';
    this._text = '';
    this.hidden = false;
    this.value = '';
    this.type = '';
    this.tabIndex = 0;
    this.inputMode = '';
    this.parentNode = null;
  }

  Object.defineProperty(El.prototype, 'textContent', {
    get: function () {
      if (!this.children.length) return this._text;
      var parts = [this._text];
      for (var i = 0; i < this.children.length; i++) parts.push(this.children[i].textContent);
      return parts.join('');
    },
    set: function (value) {
      this._text = String(value);
      this.children = [];
    }
  });

  Object.defineProperty(El.prototype, 'innerHTML', {
    get: function () {
      return this._html || '';
    },
    set: function (value) {
      this._html = String(value);
      this.children = [];
      this._text = '';
    }
  });

  El.prototype.appendChild = function (child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  };

  El.prototype.setAttribute = function (name, value) {
    this.attrs[name] = String(value);
    if (name.indexOf('data-') === 0) {
      this.dataset[name.slice(5).replace(/-([a-z])/g, function (m, c) {
        return c.toUpperCase();
      })] = String(value);
    }
    if (name === 'hidden') this.hidden = true;
  };

  El.prototype.getAttribute = function (name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
  };

  El.prototype.addEventListener = function (type, handler) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(handler);
  };

  El.prototype.dispatch = function (type, event) {
    var list = this.listeners[type] || [];
    for (var i = 0; i < list.length; i++) list[i].call(this, event || { preventDefault: function () {} });
  };

  El.prototype.focus = function () {
    if (globalThis.document) globalThis.document.activeElement = this;
  };

  El.prototype.select = function () {
    this.selected = true;
  };

  El.prototype.removeChild = function (child) {
    var index = this.children.indexOf(child);
    if (index !== -1) this.children.splice(index, 1);
    child.parentNode = null;
    return child;
  };

  El.prototype.click = function () {
    this.clicked = true;
    if (globalThis.document) globalThis.document.lastClicked = this;
  };

  function walk(node, out) {
    for (var i = 0; i < node.children.length; i++) {
      out.push(node.children[i]);
      walk(node.children[i], out);
    }
    return out;
  }

  function matches(el, selector) {
    if (selector.charAt(0) === '.') {
      var wanted = selector.slice(1);
      return el.className.split(/\s+/).indexOf(wanted) !== -1;
    }
    return el.tagName === selector.toUpperCase();
  }

  El.prototype.querySelectorAll = function (selector) {
    return walk(this, []).filter(function (child) {
      return matches(child, selector);
    });
  };

  El.prototype.querySelector = function (selector) {
    return this.querySelectorAll(selector)[0] || null;
  };

  function makeDocument(ids) {
    var registry = {};
    (ids || []).forEach(function (id) {
      var node = new El('div');
      node.id = id;
      registry[id] = node;
    });

    var document = {
      readyState: 'complete',
      activeElement: null,
      body: new El('body'),
      lastClicked: null,
      ids: registry,
      getElementById: function (id) {
        return registry[id] || null;
      },
      createElement: function (tag) {
        return new El(tag);
      },
      execCommand: function () {
        return false;
      },
      addEventListener: function () {},
      querySelectorAll: function () {
        return [];
      },
      querySelector: function () {
        return null;
      }
    };
    return document;
  }

  function applyLocationUrl(url) {
    var loc = globalThis.window.location;
    if (!url) return;
    if (url.charAt(0) === '#') {
      loc.hash = url;
      return;
    }
    var hashIndex = url.indexOf('#');
    var beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
    loc.hash = hashIndex === -1 ? '' : url.slice(hashIndex);
    var queryIndex = beforeHash.indexOf('?');
    if (queryIndex === -1) {
      loc.pathname = beforeHash;
      loc.search = '';
    } else {
      loc.pathname = beforeHash.slice(0, queryIndex);
      loc.search = beforeHash.slice(queryIndex);
    }
  }

  globalThis.__setLocation = function (url) {
    globalThis.window.location.pathname = '/masterkey-tools/';
    globalThis.window.location.search = '';
    globalThis.window.location.hash = '';
    var loc = globalThis.window.location;
    var hashIndex = url.indexOf('#');
    loc.hash = hashIndex === -1 ? '' : url.slice(hashIndex);
    var beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
    var queryIndex = beforeHash.indexOf('?');
    if (queryIndex !== -1) {
      loc.pathname = beforeHash.slice(0, queryIndex);
      loc.search = beforeHash.slice(queryIndex);
    }
  };

  globalThis.__installDom = function (ids) {
    var document = makeDocument(ids);
    globalThis.document = document;
    globalThis.window = {
      document: document,
      location: { pathname: '/masterkey-tools/', search: '', hash: '' },
      history: {
        replaceState: function (a, b, url) {
          applyLocationUrl(url);
        }
      },
      listeners: {},
      addEventListener: function (type, handler) {
        if (!this.listeners[type]) this.listeners[type] = [];
        this.listeners[type].push(handler);
      }
    };
    return document;
  };

  globalThis.__El = El;
})();
