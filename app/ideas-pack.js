'use strict';

/* Shared pack for the 2.23 add-on side tables (localStorage overlay_ideas_v1_*).
   Loaded before app.js so the side tables saved inside the state JSON are put
   back before the app starts. State JSON stores them under the top-level key
   "__ideas", which the state loaders ignore. Backups, export files, import and
   restore keep this key, so add-on rules (repeat extras, snooze minutes, list
   pins, note aliases, tone settings and so on) travel with the user's data.
   Data from a file is cleaned: safe key names only, small values only. */
(function () {
  var PREFIX = 'overlay_ideas_v1_';
  var STATE_KEY = 'overlay-state-v3';
  var MAX_ONE = 120000;
  var MAX_TOTAL = 400000;
  var SAFE = /^[a-z0-9_]{1,60}$/;
  var BAD = ['__proto__', 'constructor', 'prototype', 'tostring', 'valueof', 'hasownproperty'];
  var Pack = {};

  function storage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch (err) {
      /* storage may be blocked */
    }
    return null;
  }
  function plain(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }
  function safeKey(key) {
    return typeof key === 'string' && SAFE.test(key) && BAD.indexOf(key.toLowerCase()) === -1;
  }

  /* Current side tables as a plain map (key without prefix -> value). */
  Pack.collect = function () {
    var out = Object.create(null);
    var store = storage();
    if (!store || typeof store.length !== 'number' || typeof store.key !== 'function') return out;
    var total = 0;
    try {
      for (var i = 0; i < store.length; i += 1) {
        var name = store.key(i);
        if (typeof name !== 'string' || name.indexOf(PREFIX) !== 0) continue;
        var key = name.slice(PREFIX.length);
        if (!safeKey(key)) continue;
        var raw = store.getItem(name);
        if (typeof raw !== 'string') continue;
        var value;
        try {
          value = JSON.parse(raw);
        } catch (err) {
          continue;
        }
        if (value === undefined) continue;
        var text = JSON.stringify(value);
        if (typeof text !== 'string' || text.length > MAX_ONE || total + text.length > MAX_TOTAL) continue;
        total += text.length;
        out[key] = value;
      }
    } catch (err) {
      return Object.create(null);
    }
    return out;
  };

  Pack.count = function () {
    return Object.keys(Pack.collect()).length;
  };

  /* Clean side-table data that comes from a file. Returns key -> JSON text, or null. */
  Pack.clean = function (raw) {
    if (!plain(raw)) return null;
    var out = Object.create(null);
    var total = 0;
    var keys = Object.keys(raw);
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      if (!safeKey(key)) continue;
      var text;
      try {
        text = JSON.stringify(raw[key]);
      } catch (err) {
        continue;
      }
      if (typeof text !== 'string' || text.length > MAX_ONE || total + text.length > MAX_TOTAL) continue;
      total += text.length;
      out[key] = text;
    }
    return out;
  };

  /* Write side tables. mode 'replace' removes the other overlay_ideas_v1_* keys first.
     Returns the number of side tables written. Empty or bad data changes nothing. */
  Pack.apply = function (raw, mode) {
    var clean = Pack.clean(raw);
    if (!clean) return 0;
    var keys = Object.keys(clean);
    if (!keys.length) return 0;
    var store = storage();
    if (!store) return 0;
    var done = 0;
    try {
      if (mode === 'replace' && typeof store.length === 'number' && typeof store.key === 'function') {
        var remove = [];
        for (var i = 0; i < store.length; i += 1) {
          var name = store.key(i);
          if (typeof name === 'string' && name.indexOf(PREFIX) === 0) remove.push(name);
        }
        remove.forEach(function (name) {
          try {
            store.removeItem(name);
          } catch (err) {
            /* keep going */
          }
        });
      }
      keys.forEach(function (key) {
        try {
          store.setItem(PREFIX + key, clean[key]);
          done += 1;
        } catch (err) {
          /* storage may be full */
        }
      });
    } catch (err) {
      /* storage may be blocked */
    }
    return done;
  };

  /* Add the side tables to a state JSON text. Bad or non-object text is returned as is. */
  Pack.attachText = function (text) {
    if (typeof text !== 'string' || !text) return text;
    var value;
    try {
      value = JSON.parse(text);
    } catch (err) {
      return text;
    }
    if (!plain(value)) return text;
    var ideas = Pack.collect();
    if (!Object.keys(ideas).length) return text;
    value.__ideas = ideas;
    try {
      return JSON.stringify(value);
    } catch (err) {
      return text;
    }
  };

  /* Shallow copy of a state object with "__ideas" added (for export files).
     The live state object is not changed. */
  Pack.withIdeas = function (stateObject) {
    if (!plain(stateObject)) return stateObject;
    var ideas = Pack.collect();
    if (!Object.keys(ideas).length) return stateObject;
    var copy = {};
    Object.keys(stateObject).forEach(function (key) {
      copy[key] = stateObject[key];
    });
    copy.__ideas = ideas;
    return copy;
  };

  /* Copy side tables from an incoming state object (import, merge, restore).
     mode 'replace' drops current side tables first; 'merge' overwrites matching keys. */
  Pack.applyFrom = function (stateObject, mode) {
    if (!plain(stateObject)) return 0;
    return Pack.apply(stateObject.__ideas, mode === 'replace' ? 'replace' : 'merge');
  };

  window.OverlayIdeasPack = Pack;

  /* First load: put back the side tables that were saved with the state.
     Only matching keys are overwritten, so a side table written after the last
     state save is not lost. */
  try {
    var store = storage();
    var raw = store && store.getItem(STATE_KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      if (plain(saved) && plain(saved.__ideas)) Pack.apply(saved.__ideas, 'merge');
    }
  } catch (err) {
    /* start with the side tables already in storage */
  }
})();
