'use strict';

/* Shared helpers for the 2.23 Good/Great idea add-on scripts (app/ideas-*.js).
   Each add-on script runs after app.js, so it can wrap render functions and add
   controls without changing the core files. Side data is kept in localStorage
   under overlay_ideas_v1_<key>. This file has no DOM side effects on load, so
   Node tests can load it with a small window stub. */
(function () {
  const PREFIX = 'overlay_ideas_v1_';
  const OI = {};
  OI.PREFIX = PREFIX;

  /* ---------- small storage side tables ---------- */
  function storage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch (err) {
      /* storage may be blocked */
    }
    return null;
  }
  OI.read = function (key, fallback) {
    const store = storage();
    if (!store) return fallback;
    try {
      const raw = store.getItem(PREFIX + key);
      if (raw == null) return fallback;
      const value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (err) {
      return fallback;
    }
  };
  OI.write = function (key, value) {
    const store = storage();
    if (!store) return false;
    try {
      store.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  };
  OI.remove = function (key) {
    const store = storage();
    if (!store) return false;
    try {
      store.removeItem(PREFIX + key);
      return true;
    } catch (err) {
      return false;
    }
  };

  /* ---------- strings and numbers ---------- */
  OI.esc = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  };
  OI.pad2 = function (n) {
    return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
  };
  OI.clamp = function (n, lo, hi) {
    const v = Number(n);
    if (!Number.isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  };
  OI.uid = function (prefix) {
    return `${prefix || 'oi'}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  };
  OI.dayKey = function (date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    return `${d.getFullYear()}-${OI.pad2(d.getMonth() + 1)}-${OI.pad2(d.getDate())}`;
  };
  OI.plural = function (n, one, many) {
    return `${n} ${Number(n) === 1 ? one : many || `${one}s`}`;
  };

  /* ---------- DOM helpers (only call these in the browser) ---------- */
  OI.byId = function (id) {
    return typeof document === 'undefined' ? null : document.getElementById(id);
  };
  OI.el = function (tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  OI.html = function (markup) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(markup || '').trim();
    return tpl.content.firstElementChild;
  };
  OI.escAttr = function (value) {
    return OI.esc(value).replace(/\n/g, ' ');
  };
  OI.on = function (selector, type, fn, root) {
    if (typeof document === 'undefined') return;
    (root || document).addEventListener(type, (event) => {
      const target = event.target && event.target.closest ? event.target.closest(selector) : null;
      if (target) fn(event, target);
    });
  };

  /* Wrap a global function so extra UI runs right after the original. The wrap
     is done once per name and never throws into the original caller. */
  OI.wrap = function (name, after) {
    const original = window[name];
    if (typeof original !== 'function') return false;
    const wrapped = function () {
      const out = original.apply(this, arguments);
      try {
        after.apply(this, arguments);
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) console.error('[ideas] ' + name, err);
      }
      return out;
    };
    /* Function declarations are window properties, so bare calls in the other
       classic scripts pick up the wrapper. Other add-ons can wrap it again. */
    window[name] = wrapped;
    return true;
  };

  OI.ready = function (fn) {
    if (typeof document === 'undefined') return;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  };

  /* ---------- actions ---------- */
  OI.copy = function (text) {
    const value = String(text == null ? '' : text);
    if (!value) return Promise.resolve(false);
    try {
      if (typeof window.copyNoteText === 'function') return Promise.resolve(window.copyNoteText(value)).catch(() => false);
      if (typeof window.Tools === 'object' && window.Tools && typeof window.Tools.copyText === 'function') return Promise.resolve(window.Tools.copyText(value)).catch(() => false);
      if (window.overlay && typeof window.overlay.copy === 'function') return Promise.resolve(window.overlay.copy(value)).then(() => true).catch(() => false);
    } catch (err) {
      /* fall back below */
    }
    return Promise.resolve(false);
  };
  OI.toast = function (text, kind) {
    try {
      if (typeof window.toolToast === 'function') {
        window.toolToast(String(text || ''), kind === 'bad' ? 'bad' : kind === 'good' ? 'good' : '');
        return;
      }
      if (window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.toast === 'function') {
        window.OverlayOverhaulUI.toast(String(text || ''), kind || '');
        return;
      }
    } catch (err) {
      /* ignore */
    }
    let box = OI.byId('oiToast');
    if (!box && typeof document !== 'undefined') {
      box = OI.el('div', 'oi-toast');
      box.id = 'oiToast';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    if (!box) return;
    box.textContent = String(text || '');
    box.classList.toggle('bad', kind === 'bad');
    box.classList.toggle('good', kind === 'good');
    box.classList.add('show');
    clearTimeout(OI._toastTimer);
    OI._toastTimer = setTimeout(() => box.classList.remove('show'), 2600);
  };

  window.OverlayIdeasKit = OI;
})();
