'use strict';

/* 2.23: side-table pack checks (app/ideas-pack.js).
   Run: node tests/round223-ideas-pack-test.js */

const fs = require('fs');
const vm = require('vm');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

function makeStore(seed) {
  const map = new Map(Object.entries(seed || {}));
  const store = {
    get length() {
      return map.size;
    },
    key: (i) => Array.from(map.keys())[i] ?? null,
    getItem: (key) => (map.has(String(key)) ? map.get(String(key)) : null),
    setItem: (key, value) => {
      map.set(String(key), String(value));
    },
    removeItem: (key) => {
      map.delete(String(key));
    },
    dump: () => Object.fromEntries(map.entries()),
  };
  return store;
}

function loadPack(store) {
  const window = { localStorage: store };
  const ctx = { window, localStorage: store, console, JSON, Object, Array, String, Number, Boolean, RegExp, Date };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('app/ideas-pack.js', 'utf8'), ctx, { filename: 'app/ideas-pack.js' });
  return window.OverlayIdeasPack;
}

/* ---------- 1. basic collect / attachText / withIdeas ---------- */

const store = makeStore();
const P = loadPack(store);
check('exports the pack API', Boolean(P) && ['collect', 'count', 'clean', 'apply', 'attachText', 'withIdeas', 'applyFrom'].every((k) => typeof P[k] === 'function'));

check('collect is empty with no side tables', Object.keys(P.collect()).length === 0 && P.count() === 0);

const plainState = JSON.stringify({ tab: 'timers', timers: [{ id: 't1', text: 'Study' }] });
check('attachText leaves state text unchanged when there are no side tables', P.attachText(plainState) === plainState);
check('attachText returns bad JSON as is', P.attachText('{oops') === '{oops');
check('attachText returns array JSON as is', P.attachText('[1,2]') === '[1,2]');
check('attachText returns empty text as is', P.attachText('') === '');

store.setItem('overlay_ideas_v1_reminders', JSON.stringify({ r1: { repeatDays: 3, snoozeMinutes: 12 } }));
store.setItem('overlay_ideas_v1_savedlists', JSON.stringify({ l1: { pinned: true, lock: '1234' } }));
store.setItem('overlay_ideas_v1_badalias', JSON.stringify({ note: 'n1' }));
store.setItem('overlay_ideas_v2_other', JSON.stringify({ nope: true }));
store.setItem('overlay-state-v3', JSON.stringify({ tab: 'notes' }));
check('collect reads only overlay_ideas_v1_ keys', Object.keys(P.collect()).sort().join(',') === 'badalias,reminders,savedlists' && P.count() === 3);
check('collect skips keys that are not valid JSON', (() => {
  const s2 = makeStore({ overlay_ideas_v1_broken: '{oops', overlay_ideas_v1_ok: JSON.stringify(1) });
  const p2 = loadPack(s2);
  return Object.keys(p2.collect()).join(',') === 'ok';
})());

const attached = JSON.parse(P.attachText(plainState));
check('attachText adds __ideas and keeps the state fields', attached.tab === 'timers' && attached.timers.length === 1 && attached.__ideas.reminders.r1.snoozeMinutes === 12);
check('attachText keeps the other side tables', attached.__ideas.savedlists.l1.pinned === true && attached.__ideas.badalias.note === 'n1');
const liveState = { tab: 'notes', notes: [{ id: 'n1' }] };
const copy = P.withIdeas(liveState);
check('withIdeas returns a copy with __ideas', copy !== liveState && !('__ideas' in liveState) && copy.__ideas.reminders.r1.repeatDays === 3 && copy.notes === liveState.notes);
check('withIdeas returns the same object when there are no side tables', (() => {
  const p3 = loadPack(makeStore());
  const s = { tab: 'notes' };
  return p3.withIdeas(s) === s;
})());

/* ---------- 2. apply / clean ---------- */

const s3 = makeStore();
const P3 = loadPack(s3);
const incoming = { alpha: { a: 1 }, beta: [1, 2, 3], gamma: 'text', delta: 7, epsilon: false };
check('apply merge writes all value kinds', P3.apply(incoming, 'merge') === 5 && JSON.parse(s3.getItem('overlay_ideas_v1_beta')).length === 3 && s3.getItem('overlay_ideas_v1_gamma') === '"text"' && s3.getItem('overlay_ideas_v1_epsilon') === 'false');

P3.apply({ alpha: { a: 2 } }, 'merge');
check('apply merge overwrites matching keys only', JSON.parse(s3.getItem('overlay_ideas_v1_alpha')).a === 2 && s3.getItem('overlay_ideas_v1_delta') === '7');

P3.apply({ fresh: { x: true } }, 'replace');
check('apply replace removes old side tables first', s3.getItem('overlay_ideas_v1_alpha') === null && s3.getItem('overlay_ideas_v1_beta') === null && JSON.parse(s3.getItem('overlay_ideas_v1_fresh')).x === true);

P3.apply({ fresh: { x: false } }, 'replace');
const untouched = s3.dump();
check('apply with bad data changes nothing', P3.apply(null, 'replace') === 0 && P3.apply([1, 2], 'replace') === 0 && P3.apply({}, 'replace') === 0 && P3.apply({ __proto__: { x: 1 } }, 'replace') === 0 && JSON.stringify(s3.dump()) === JSON.stringify(untouched));
check('clean rejects non-objects', P3.clean(null) === null && P3.clean('x') === null && P3.clean([]) === null);
check('clean keeps safe keys and drops unsafe ones', (() => {
  const raw = JSON.parse('{"good_key":1,"bad-key":2,"UPPER":3,"has space":4,"__proto__":5,"constructor":6,"also_ok_2":"x"}');
  const out = P3.clean(raw);
  return Object.keys(out).sort().join(',') === 'also_ok_2,good_key' && out.good_key === '1' && out.also_ok_2 === '"x"';
})());
check('clean skips values that cannot be stored as JSON', (() => {
  const raw = { ok: 1, fn: function () {}, cyc: null };
  raw.cyc = raw;
  const out = P3.clean(raw);
  return Object.keys(out).join(',') === 'ok';
})());
check('clean drops a value over 120,000 characters', (() => {
  const raw = { big: 'x'.repeat(120001), small: 'y'.repeat(10) };
  const out = P3.clean(raw);
  return Object.keys(out).join(',') === 'small';
})());
check('clean stops at the 400,000 character total limit', (() => {
  const raw = {};
  for (let i = 0; i < 5; i += 1) raw['k' + i] = 'z'.repeat(100000);
  const out = P3.clean(raw);
  return Object.keys(out).length === 3;
})());
check('collect skips oversized and unsafe side tables', (() => {
  const s4 = makeStore();
  const p4 = loadPack(s4);
  s4.setItem('overlay_ideas_v1_big', JSON.stringify('x'.repeat(120001)));
  s4.setItem('overlay_ideas_v1_bad-key', JSON.stringify(1));
  s4.setItem('overlay_ideas_v1_fine', JSON.stringify({ ok: 1 }));
  return Object.keys(p4.collect()).join(',') === 'fine';
})());

/* ---------- 3. applyFrom (import, merge, restore) ---------- */

const s5 = makeStore({ overlay_ideas_v1_keepme: JSON.stringify({ a: 1 }), overlay_ideas_v1_setting: JSON.stringify({ v: 'old' }) });
const P5 = loadPack(s5);
const file = { tab: 'timers', __ideas: { setting: { v: 'new' }, added: { b: 2 } } };
check('applyFrom merge keeps current keys and adds new ones', P5.applyFrom(file, 'merge') === 2 && JSON.parse(s5.getItem('overlay_ideas_v1_keepme')).a === 1 && JSON.parse(s5.getItem('overlay_ideas_v1_setting')).v === 'new' && JSON.parse(s5.getItem('overlay_ideas_v1_added')).b === 2);
check('applyFrom replace drops keys the file does not have', P5.applyFrom({ __ideas: { only: 1 } }, 'replace') === 1 && s5.getItem('overlay_ideas_v1_keepme') === null && s5.getItem('overlay_ideas_v1_setting') === null && s5.getItem('overlay_ideas_v1_only') === '1');
check('applyFrom with an old backup (no __ideas) keeps current side tables', P5.applyFrom({ tab: 'notes' }, 'replace') === 0 && s5.getItem('overlay_ideas_v1_only') === '1');
check('applyFrom ignores bad state values', P5.applyFrom(null, 'replace') === 0 && P5.applyFrom('x', 'merge') === 0 && s5.getItem('overlay_ideas_v1_only') === '1');

/* ---------- 4. first load: saved __ideas come back ---------- */

const saved = { tab: 'timers', timers: [], __ideas: { reminders: { r1: { repeatDays: 3 } }, tones: { t1: { loudness: 8 } } } };
const s6 = makeStore({ 'overlay-state-v3': JSON.stringify(saved), overlay_ideas_v1_newer: JSON.stringify({ kept: true }) });
const P6 = loadPack(s6);
check('first load writes the side tables saved with the state', JSON.parse(s6.getItem('overlay_ideas_v1_reminders')).r1.repeatDays === 3 && JSON.parse(s6.getItem('overlay_ideas_v1_tones')).t1.loudness === 8);
check('first load keeps a side table written after the last state save', JSON.parse(s6.getItem('overlay_ideas_v1_newer')).kept === true);
check('first load reads the saved state without a second parse error', P6.count() === 3);

const s7 = makeStore({ 'overlay-state-v3': '{broken', overlay_ideas_v1_ok: JSON.stringify({ a: 1 }) });
const P7 = loadPack(s7);
check('first load ignores a damaged state text', P7.count() === 1 && JSON.parse(s7.getItem('overlay_ideas_v1_ok')).a === 1);

const s8 = makeStore({ 'overlay-state-v3': JSON.stringify({ tab: 'notes', __ideas: { bad: 'x'.repeat(120001), list: [1, 2] } }) });
const P8 = loadPack(s8);
check('first load skips oversized __ideas values and keeps valid arrays', P8.count() === 1 && s8.getItem('overlay_ideas_v1_bad') === null && s8.getItem('overlay_ideas_v1_list') === '[1,2]');

/* ---------- summary ---------- */

const failed = results.filter((r) => !r.ok);
if (failed.length) {
  failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' :: ' + JSON.stringify(r.detail))));
  console.log(`${failed.length} of ${results.length} checks failed (pack).`);
  process.exit(1);
}
console.log(`OK: ${results.length} checks passed (pack).`);
