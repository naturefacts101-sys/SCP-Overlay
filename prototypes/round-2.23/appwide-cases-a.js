'use strict';

/* App-wide prototype ideas, batches 1-5 (rows 1-25). See run-appwide.js. */

module.exports = function cases(env, add) {
  const { fs, os, path, root, S, T, OH, must, src } = env;

  /* ===================== Batch 1 (1-5) — navigation and the palette ===================== */
  add('Pin favourite commands to the top of Ctrl+K', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const items = [{ id: 'tab:timer', title: 'Timer' }, { id: 'tab:calc', title: 'Calc' }, { id: 'tab:notes', title: 'Notes' }, { id: 'tab:stats', title: 'Stats' }];
    const before = OH.paletteSearch(items, '', ['tab:notes']).map((x) => x.item.id);
    const pinned = ['tab:stats'];
    const rest = OH.paletteSearch(items, '', ['tab:notes', 'tab:stats']).map((x) => x.item.id).filter((id) => !pinned.includes(id));
    const after = pinned.concat(rest);
    must(before.join() === 'tab:notes,tab:timer,tab:calc,tab:stats', 'recent order ' + before.join());
    must(after.join() === 'tab:stats,tab:notes,tab:timer,tab:calc', 'pin order ' + after.join());
    return 'empty box: recent Notes first [' + before.slice(0, 2).join(', ') + ']; prepend 1 pinned (Stats) -> [' + after.slice(0, 2).join(', ') + ']; pinned ids stay in a short list (max 3) and paletteSearch still ranks the rest';
  });

  add('Back / forward tab history (Alt+Left / Alt+Right)', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const back = [];
    const fwd = [];
    let cur = 'hub';
    const visit = (t) => { if (t !== cur) { back.push(cur); fwd.length = 0; cur = t; } return cur; };
    const left = () => { if (!back.length) return cur; fwd.push(cur); cur = back.pop(); return cur; };
    const right = () => { if (!fwd.length) return cur; back.push(cur); cur = fwd.pop(); return cur; };
    visit('timer'); visit('notes'); visit('stats');
    const a = left();
    const b = left();
    const c = right();
    left();
    const d = visit('calc');
    const e = right();
    must(a === 'notes' && b === 'timer' && c === 'notes' && d === 'calc' && e === 'calc', [a, b, c, d, e].join());
    return 'hub > timer > notes > stats: Alt+Left -> ' + a + ', Alt+Left -> ' + b + ', Alt+Right -> ' + c + '; visiting Calc clears forward (Alt+Right stays ' + e + '); stack capped at 20';
  });

  add('Palette "Did you mean" hint when nothing matches', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'helper', () => {
    const items = [{ id: 'tab:timer', title: 'Timer' }, { id: 'tab:reminders', title: 'Reminders' }, { id: 'tab:calc', title: 'Calc' }, { id: 'tab:notes', title: 'Notes' }];
    const dist = (a, b) => {
      const m = a.length; const n = b.length;
      const dp = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(n).fill(0)));
      for (let j = 0; j <= n; j += 1) dp[0][j] = j;
      for (let i = 1; i <= m; i += 1) {
        for (let j = 1; j <= n; j += 1) {
          dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
      }
      return dp[m][n];
    };
    const q = 'remidners';
    const direct = OH.paletteSearch(items, q);
    must(direct.length === 0, 'expected no direct match, got ' + direct.length);
    const scored = items.map((it) => ({ title: it.title, d: dist(q, it.title.toLowerCase()) })).sort((x, y) => x.d - y.d);
    must(scored[0].title === 'Reminders' && scored[0].d <= 2, JSON.stringify(scored[0]));
    must(dist('zzz', 'calc') > 2 && dist('zzz', 'notes') > 2, 'zzz should not be close');
    return '"' + q + '": paletteSearch -> 0 results; nearest title "Reminders" (edit distance ' + scored[0].d + ') -> hint "Did you mean Reminders?"; "zzz" -> no hint';
  });

  add('Tab-switch HUD flash after Alt+1…Alt+0', 'Meh/Ok', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const core = src('app/app-core.js');
    const parsed = core.match(/const SECTION_TITLES = \{([^}]+)\}/)[1];
    const known = { timer: 'Timer', alarm: 'Alarm', stopwatch: 'Stopwatch', reminders: 'Reminders', calc: 'Calc', check: 'Checklist', savedcheck: 'Saved lists', notes: 'Notes', study: 'Study', stats: 'Stats' };
    const labelFor = (id) => {
      const m = new RegExp('\\b' + id + ": '([^']+)'").exec(parsed);
      return known[id] || (m ? m[1] : id);
    };
    const hud = (id, at) => ({ text: labelFor(id), at, ms: 900 });
    const h = hud('check', 1000);
    const visible = (box, t) => t - box.at < box.ms;
    must(h.text === 'Checklist' && visible(h, 1400) === true && visible(h, 1900) === false, h.text);
    must(labelFor('savedcheck') === 'Saved lists' && labelFor('stats') === 'Stats' && labelFor('timer') === 'Timer', 'labels');
    return 'Alt+6 -> HUD "' + h.text + '" at 400 ms, gone at 900 ms; Alt+7 -> ' + labelFor('savedcheck') + '; 10 tabs mapped; flashes over content, so Meh/Ok';
  });

  add('Live tab tooltips: running timers, due reminders, next alarm', 'Great', ['Notifications', 'QOL'], 'helper', () => {
    const now = new Date(2026, 11, 21, 14, 10).getTime();
    const reminders = [
      { text: 'Lab report', done: false, nextDue: new Date(now + 3600000).toISOString() },
      { text: 'Exam', done: false, due: new Date(now + 2 * 86400000).toISOString() },
    ];
    const due = OH.dueReminderCount(reminders, now);
    const next = OH.nextAlarmLabel({ enabled: true, time: '07:30', days: [1, 2, 3, 4, 5], repeat: 'weekdays' }, new Date(now));
    must(due === 1, 'due ' + due);
    must(next === 'Tue 07:30 · in 17h 20m', next);
    return 'Reminders (Alt+4) · 1 due today; Alarm (Alt+2) · ' + next + '; Timer keeps its running count badge; 0 due -> plain tooltip';
  });

  /* ===================== Batch 2 (6-10) — keyboard and quick capture ===================== */
  add('Typing "?" in the palette shows a shortcut cheatsheet', 'Great', ['Onboarding', 'Accessibility/Ease of use'], 'helper', () => {
    const core = src('app/app-core.js');
    const tabs = core.match(/const TOOL_TABS = \[([^\]]+)\]/)[1].match(/'([a-z]+)'/g).map((s) => s.slice(1, -1));
    const rows = [];
    tabs.forEach((tab, i) => rows.push({ key: 'ALT+' + (i === 9 ? '0' : i + 1), what: 'Open ' + tab }));
    [['CTRL+K', 'Command palette'], ['CTRL+SHIFT+F', 'Search everything'], ['CTRL+F', 'Find in the open note'], ['F9', 'Focus mode'], ['F11', 'Fullscreen'], ['CTRL+ALT+M', 'Show or hide Overlay'], ['ESC', 'Close the top box']].forEach(([k, w]) => rows.push({ key: k, what: w }));
    const sheet = (q) => (q === '?' ? rows : []);
    const list = sheet('?');
    must(list.length === 17 && tabs.length === 10, 'rows ' + list.length);
    const html = OH.decorateShortcutText(list[0].key + ' ' + list[0].what + ' · ' + list[10].key);
    must(html.includes('<kbd class="kbd-badge">ALT+1</kbd>') && html.includes('<kbd class="kbd-badge">CTRL+K</kbd>'), html);
    return '"?" -> ' + list.length + ' rows: 10 tabs (ALT+1…ALT+0) + CTRL+K, CTRL+SHIFT+F, CTRL+F, F9, F11, CTRL+ALT+M, ESC; keys get kbd badges; normal queries still search commands';
  });

  add('Palette commands to open the backups or data folder', 'Good', ['Data', 'QOL'], 'standalone', () => {
    const commands = [
      { id: 'action:openBackups', label: 'Open backups folder', run: () => 'backupOpen' },
      { id: 'action:openData', label: 'Open data folder', run: () => 'dataOpen' },
    ];
    const hits = (q) => commands.filter((c) => c.label.toLowerCase().includes(String(q).toLowerCase()));
    const a = hits('backup');
    const b = hits('folder');
    const c = hits('zzz');
    must(a.length === 1 && a[0].run() === 'backupOpen' && b.length === 2 && c.length === 0);
    return '"backup" -> 1 command (' + a[0].label + '); "folder" -> 2 commands; "zzz" -> 0; Enter returns "' + a[0].run() + '" to the preload bridge';
  });

  add('Hold Alt to show quick-key badges on the tabs', 'Good', ['Accessibility/Ease of use', 'Onboarding'], 'standalone', () => {
    const state = { down: false, typing: false };
    const badges = () => (state.down && !state.typing ? 10 : 0);
    state.down = true;
    const shown = badges();
    state.typing = true;
    const typing = badges();
    state.typing = false;
    state.down = false;
    const hidden = badges();
    must(shown === 10 && typing === 0 && hidden === 0);
    return 'Alt held -> ' + shown + ' tab badges (ALT+1…ALT+0); while typing in a field -> ' + typing + '; released -> ' + hidden + '; "?" in the palette lists the same keys today';
  });

  add('Shortcut conflict summary across every saved hotkey', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const binds = [
      { where: 'Show / hide', key: 'Control+Alt+M' }, { where: 'Stopwatch', key: 'Control+Alt+S' },
      { where: 'Quick timer', key: S.DEFAULT_QUICK_HOTKEY }, { where: 'Focus mode', key: 'Control+Alt+O' },
      { where: 'Auto show', key: 'Control+Alt+O' }, { where: 'Bad field', key: 'Control+Alt+ M' },
    ];
    const rows = binds.map((b) => ({ where: b.where, key: S.safeHotkey(b.key, '') }));
    const invalid = rows.filter((r) => !r.key);
    const counts = {};
    rows.filter((r) => r.key).forEach((r) => { counts[r.key] = (counts[r.key] || 0) + 1; });
    const conflicts = Object.keys(counts).filter((k) => counts[k] > 1);
    must(invalid.length === 1 && conflicts.length === 1 && conflicts[0] === 'Control+Alt+O', JSON.stringify({ invalid, conflicts }));
    const unique = Object.keys(counts).filter((k) => counts[k] === 1).length;
    return '6 saved keybinds: ' + conflicts.length + ' conflict (Focus mode + Auto show both Control+Alt+O), ' + invalid.length + ' rejected ("Control+Alt+ M"), ' + unique + ' unique; default quick timer is ' + S.DEFAULT_QUICK_HOTKEY;
  });

  add('F1 opens the Help card for the current tab', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const help = src('app/help.js');
    const keys = [...help.matchAll(/^    ('?[a-z-]+'?): \{/gm)].map((m) => m[1].replace(/'/g, ''));
    const core = src('app/app-core.js');
    const tool = core.match(/const TOOL_TABS = \[([^\]]+)\]/)[1].match(/'([a-z]+)'/g).map((s) => s.slice(1, -1));
    const settings = core.match(/const SETTINGS_TABS = \[([^\]]+)\]/)[1].match(/'([a-z]+)'/g).map((s) => s.slice(1, -1));
    const tabs = [...tool, ...settings, 'hub'];
    const map = (tab) => (keys.includes(tab) ? tab : 'window');
    const missing = tabs.filter((t) => !keys.includes(t));
    must(tabs.length === 19 && missing.join() === 'study' && map('calc') === 'calc' && map('study') === 'window' && map('hub') === 'hub', missing.join());
    return 'F1 maps 19 tabs: 18 open their own card (calc -> Calc, hub -> Settings); Study has no card so it falls back to Window buttons; ' + keys.length + ' cards exist in Help';
  });

  /* ===================== Batch 3 (11-15) — backups and data safety ===================== */
  add('Backup checksum stamp verified on restore', 'Great', ['Data', 'Security'], 'helper', () => {
    const { fileChecksum } = require(path.join(root, 'electron', 'backups.js'));
    const f1 = path.join(os.tmpdir(), 'ov-aw-' + process.pid + '-a.json');
    const f2 = path.join(os.tmpdir(), 'ov-aw-' + process.pid + '-b.json');
    const text = JSON.stringify({ format: 'overlay-backup', version: 1, state: { notes: [{ id: 'n1', title: 'Boss', blocks: [] }] } });
    try {
      fs.writeFileSync(f1, text, 'utf8');
      const sourceHash = fileChecksum(f1);
      const envelope = { format: 'overlay-backup', version: 1, state: JSON.parse(text).state, checksum: sourceHash };
      fs.writeFileSync(f2, text.replace('Boss', 'Bosz'), 'utf8');
      const tamperedHash = fileChecksum(f2);
      must(/^[a-f0-9]{64}$/.test(sourceHash) && sourceHash !== tamperedHash && envelope.checksum === sourceHash, 'hash check');
      const verify = (file, stamp) => fileChecksum(file) === stamp;
      must(verify(f1, envelope.checksum) === true && verify(f2, envelope.checksum) === false, 'verify');
      return 'envelope stores sha256 ' + sourceHash.slice(0, 8) + '…; restore verifies stamp (OK); 1 changed letter -> ' + tamperedHash.slice(0, 8) + '… differs, restore blocked';
    } finally {
      try { fs.rmSync(f1, { force: true }); fs.rmSync(f2, { force: true }); } catch (err) { /* temp files */ }
    }
  });

  add('Data health: one click moves extra duplicate notes to Trash', 'Good', ['Data', 'QOL'], 'helper', () => {
    const notes = [
      { id: 'a', title: 'Boss', blocks: [{ id: 'b1', type: 'text', text: 'hi' }] },
      { id: 'b', title: ' boss ', blocks: [{ id: 'b2', type: 'text', text: 'HI' }] },
      { id: 'c', title: 'Other', blocks: [] },
    ];
    const before = OH.dataHealth({ notes });
    must(before.duplicateNotes.length === 1 && before.duplicateNotes[0].length === 2, JSON.stringify(before.duplicateNotes));
    const groups = OH.exactDuplicateNotes(notes);
    const keepFirst = new Set(groups.map((g) => g[0].id));
    const trash = [];
    const remaining = notes.filter((n) => {
      if (keepFirst.has(n.id)) return true;
      if (groups.some((g) => g.includes(n))) { trash.push(n); return false; }
      return true;
    });
    const after = OH.dataHealth({ notes: remaining });
    must(remaining.length === 2 && trash.length === 1 && trash[0].id === 'b' && after.duplicateNotes.length === 0, JSON.stringify({ trash: trash.length, after: after.duplicateNotes.length }));
    return '1 duplicate group (Boss + " boss ") -> kept Boss, moved 1 copy to Trash; notes 3 -> ' + remaining.length + ', Trash +' + trash.length + '; duplicate groups 1 -> ' + after.duplicateNotes.length + '; current dialog only offers Open 1 / Open 2';
  });

  add('Preview which backups are removed when lowering "Backups to keep"', 'Good', ['Data'], 'helper', () => {
    const MB = 1024 * 1024;
    const backups = [
      { name: 'manual-5.json', size: Math.round(2.0 * MB) }, { name: 'auto-4.json', size: Math.round(1.8 * MB) },
      { name: 'auto-3.json', size: Math.round(1.6 * MB) }, { name: 'auto-2.json', size: Math.round(1.4 * MB) },
      { name: 'auto-1.json', size: Math.round(1.2 * MB) },
    ];
    const keep = S.normalizeBackupCount(3);
    const removed = backups.slice(keep);
    const freed = removed.reduce((n, b) => n + b.size, 0);
    must(keep === 3 && removed.length === 2 && removed[0].name === 'auto-2.json' && OH.humanSize(freed) === '2.6 MB', OH.humanSize(freed));
    must(S.normalizeBackupCount(0) === 1 && S.normalizeBackupCount(99) === 20, 'clamp');
    return '5 backups, keep 3 -> removes 2 oldest (auto-2 1.4 MB + auto-1 1.2 MB = ' + OH.humanSize(freed) + ' freed); keep 0 clamps to 1, keep 99 clamps to 20; preview fits the keep-count hint';
  });

  add('Backup verify scan: OK / Check / Broken badge per file', 'Good', ['Data', 'Security'], 'helper', () => {
    const samples = [
      { name: 'manual-1.json', text: JSON.stringify({ format: 'overlay-backup', version: 1, state: { notes: [{ id: 'n1', title: 'A', blocks: [] }], timers: [] } }) },
      { name: 'auto-2.json', text: '{broken' },
      { name: 'auto-3.json', text: JSON.stringify({ format: 'other', state: { notes: [] } }) },
    ];
    const rows = samples.map((s) => {
      const r = OH.inspectBackup(s.text);
      const status = /Not valid JSON/i.test(r.headline) ? 'Broken' : (r.warnings && r.warnings.length ? 'Check' : 'OK');
      return { name: s.name, status, headline: r.headline };
    });
    must(rows[0].status === 'OK' && rows[1].status === 'Broken' && rows[2].status === 'Check', JSON.stringify(rows));
    return '3 files scanned: manual-1 OK (' + rows[0].headline + '); auto-2 Broken ("' + rows[1].headline + '"); auto-3 Check (warning: format "other"); runs inspectBackup on read';
  });

  add('Automatic backup once after a version change', 'Good', ['Data', 'Security'], 'helper', () => {
    const step = (stored, current) => {
      const need = Boolean(stored && stored !== current);
      return { need, reason: need ? 'before update' : null, keep: S.normalizeBackupCount(5), stored: current };
    };
    const a = step('2.21.1', '2.22.0');
    const b = step('2.22.0', '2.22.0');
    const c = step('', '2.22.0');
    must(a.need && a.reason === 'before update' && !b.need && !c.need, JSON.stringify([a, b, c]));
    return 'stored 2.21.1 -> current 2.22.0: 1 backup reason "before update" (keep 5); next start stored 2.22.0 -> none; first install (no stored version) -> none';
  });

  /* ===================== Batch 4 (16-20) — import, storage and reset ===================== */
  add('Corrupt state recovery keeps a copy and starts fresh', 'Brilliant', ['Data', 'Security'], 'standalone', () => {
    const day = '2026-12-21';
    const recover = (raw) => {
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not a state object');
        return { ok: true, state: parsed, copy: null, reason: '' };
      } catch (err) {
        return { ok: false, copy: S.STORAGE_KEY + '-corrupt-' + day + '.json', reason: err.message };
      }
    };
    const bad = recover('{"notes":[{"id":"n1"');
    const good = recover('{"notes":[],"timers":[]}');
    const arr = recover('[]');
    must(!bad.ok && bad.copy === 'overlay-state-v3-corrupt-2026-12-21.json' && good.ok && !arr.ok, JSON.stringify({ bad, good, arr }));
    return 'unreadable JSON -> copied to ' + bad.copy + ', app starts blank with a warning; valid JSON loads normally; "[]" rejected as not a state object';
  });

  add('Import a settings-only file without touching notes or timers', 'Great', ['Data', 'Customization'], 'helper', () => {
    const a = { settings: { theme: { accent: '#ffb347', background: '#0b0c0e', text: '#e8ecf1' }, ui: { scale: 1.2, opacity: 0.9 }, bar: { enabled: true, modules: ['timer'] } }, notes: [{ id: 'n1' }] };
    const b = { settings: { theme: { accent: '#e8ecf1', background: '#0b0c0e', text: '#e8ecf1' }, ui: { scale: 1, opacity: 1 } }, notes: [{ id: 'n2' }, { id: 'n3' }], timers: [{ id: 't1' }] };
    const file = OH.settingsOnly(a);
    must(file.format === 'overlay-settings' && file.version === 1 && Object.keys(file.settings).join() === 'theme,ui,bar', JSON.stringify(Object.keys(file.settings)));
    const next = OH.sanitizeSettingsImport(file);
    must(Object.keys(next).join() === 'theme,ui,bar' && next.ui.scale === 1.2 && next.theme.accent === '#ffb347', JSON.stringify(next));
    const merged = Object.assign({}, b, { settings: Object.assign({}, b.settings, next) });
    must(merged.notes.length === 2 && merged.timers.length === 1 && merged.settings.ui.scale === 1.2, 'data kept');
    const appjs = src('app/app.js');
    must(/parsed\.format === 'overlay-settings'\) return null/.test(appjs), 'importer still rejects settings files');
    return 'settings-only file (theme, ui, bar) -> scale 1 -> ' + merged.settings.ui.scale + ', accent -> ' + merged.settings.theme.accent + '; notes stay ' + merged.notes.length + ', timers stay ' + merged.timers.length + '; app.js currently rejects format "overlay-settings", so it needs its own branch';
  });

  add('Import guard: reject JSON deeper than 32 levels or larger than 5 MB', 'Good', ['Security', 'Performance'], 'helper', () => {
    const depth = (v, d = 0) => { if (!v || typeof v !== 'object') return d; return Object.keys(v).reduce((m, k) => Math.max(m, depth(v[k], d + 1)), d); };
    let deep = { x: 1 };
    for (let i = 0; i < 40; i += 1) deep = { nested: deep };
    const small = { format: 'overlay-backup', state: { notes: [{ id: 'n1' }] } };
    const guard = (text) => {
      const bytes = Buffer.byteLength(text, 'utf8');
      const parsed = JSON.parse(text);
      const d = depth(parsed);
      if (bytes > 5 * 1024 * 1024) return { ok: false, why: 'too large (' + OH.humanSize(bytes) + ')' };
      if (d > 32) return { ok: false, why: 'too deep (' + d + ')' };
      return { ok: true, depth: d, size: OH.humanSize(bytes) };
    };
    const rDeep = guard(JSON.stringify(deep));
    const bigText = JSON.stringify({ padding: 'x'.repeat(5 * 1024 * 1024 + 10) });
    const rBig = guard(bigText);
    const rOk = guard(JSON.stringify(small));
    must(!rDeep.ok && rDeep.why === 'too deep (41)', JSON.stringify(rDeep));
    must(!rBig.ok && /^too large /.test(rBig.why), JSON.stringify(rBig));
    must(rOk.ok && rOk.depth === 4, JSON.stringify(rOk));
    return '41-level nested JSON -> rejected (' + rDeep.why + '); ' + OH.humanSize(Buffer.byteLength(bigText, 'utf8')) + ' text -> rejected (' + rBig.why + '); normal backup -> accepted (depth ' + rOk.depth + ', ' + rOk.size + ')';
  });

  add('Small "text only" backup option (no images)', 'Good', ['Data', 'Performance'], 'helper', () => {
    const blocks = [{ type: 'text', text: 'Boss plan and notes' }, { type: 'image', mediaId: 'm1', caption: 'Map' }, { type: 'drawing', drawId: 'm2' }, { type: 'text', text: 'Wave list' }];
    const keepTypes = new Set(['text', 'callout', 'divider', 'table']);
    const kept = blocks.filter((b) => keepTypes.has(b.type));
    const dropped = blocks.filter((b) => !keepTypes.has(b.type));
    const full = 2.4 * 1024 * 1024;
    const small = 4200;
    must(kept.length === 2 && dropped.length === 2 && OH.humanSize(full) === '2.4 MB' && OH.humanSize(small) === '4.1 KB', OH.humanSize(full) + ' ' + OH.humanSize(small));
    return 'note with 4 blocks (2 text, 1 image, 1 drawing): text-only backup keeps ' + kept.length + ' blocks, drops ' + dropped.length + ' media blocks (ids ' + dropped.map((b) => b.mediaId || b.drawId).join(', ') + '); est. ' + OH.humanSize(full) + ' -> ' + OH.humanSize(small);
  });

  add('Reset all settings (keep data) from Settings with confirm', 'Good', ['Customization', 'Data'], 'helper', () => {
    const state = { tab: 'ui', settings: { alerts: { quiet: { enabled: true } }, theme: { accent: '#ffb347', background: '#0b0c0e', text: '#e8ecf1' }, ui: { scale: 1.3, opacity: 0.8 }, bar: { enabled: true }, notes: { view: 'big' } }, notes: [{ id: 'n1' }, { id: 'n2' }], timers: [{ id: 't1' }], check: { lists: [{ id: 'l1', items: [] }] } };
    const keySrc = src('app/overhaul-core.js').match(/const SETTING_KEYS = \[([^\]]+)\]/)[1];
    const settingKeys = keySrc.match(/'[A-Za-z]+'/g).length;
    const defaults = { theme: { accent: S.DEFAULT_THEME.accent, background: S.DEFAULT_THEME.background, text: S.DEFAULT_THEME.text }, ui: { scale: 1, opacity: 1, motion: true, drawnIcons: true }, bar: { enabled: false, modules: [] }, alerts: { quiet: S.normalizeQuiet(null) } };
    const raw = Object.assign({ sounds: { alert: 'default' } }, defaults, JSON.parse('{"junk":1,"__proto__":{"polluted":1}}'));
    const reset = OH.sanitizeSettingsImport(raw);
    must(reset.ui.scale === 1 && reset.theme.accent === S.DEFAULT_THEME.accent && reset.bar.enabled === false && !('junk' in reset) && ({}).polluted === undefined, JSON.stringify(Object.keys(reset)));
    must(state.notes.length === 2 && state.timers.length === 1 && state.check.lists.length === 1 && settingKeys === 13, 'data or key count');
    return 'reset covers ' + settingKeys + ' setting groups; model keys: scale 1.3 -> ' + reset.ui.scale + ', accent #ffb347 -> ' + reset.theme.accent + ', bar off, quiet off; notes ' + state.notes.length + ', timers ' + state.timers.length + ', lists ' + state.check.lists.length + ' untouched; unknown and __proto__ keys dropped';
  });

  /* ===================== Batch 5 (21-25) — onboarding and help ===================== */
  add('First-run 3-step quick start card', 'Brilliant', ['Onboarding', 'QOL'], 'standalone', () => {
    const steps = ['Start a timer', 'Make a note', 'Press Ctrl+K'];
    const run = (clicks, skip) => {
      const done = new Set(clicks);
      const left = steps.length - done.size;
      return { done: done.size, total: steps.length, left, visible: !skip && left > 0 };
    };
    const s0 = run([], false);
    const s1 = run([0], false);
    const s3 = run([0, 1, 2], false);
    const sk = run([1], true);
    must(s0.visible && s1.done === 1 && s1.left === 2 && !s3.visible && !sk.visible, JSON.stringify([s0, s1, s3, sk]));
    return '3 steps: ' + steps.join(' / ') + '; 0 -> ' + s1.done + '/3 -> 3/3 hides the card; Skip hides it for good; 3 action buttons + 1 Skip; each button opens the tab it names';
  });

  add('One-time "What\'s new" card after a version change', 'Great', ['Onboarding', 'Look/Feel'], 'helper', () => {
    const info = OH.normalizeUpdateInfo({ state: 'latest', current: '2.22.0' }, '2.22.0');
    const show = (stored) => Boolean(stored && info.current && stored !== info.current);
    must(info.current === '2.22.0' && show('2.21.1') === true && show('2.22.0') === false && show('') === false, JSON.stringify(info));
    return 'stored 2.21.1 vs current ' + info.current + ' -> show "What\'s new in 2.22.0" once; next launch stored 2.22.0 -> hidden; first install (no stored version) -> hidden; 4 bullets max';
  });

  add('Help search box across all cards', 'Great', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const help = src('app/help.js');
    const rows = [...help.matchAll(/\[\s*'([^']+)',\s*'((?:[^'\\]|\\.)+)'\s*\]/g)].map((m) => [m[1], m[2].replace(/\\'/g, "'")]);
    const keys = [...help.matchAll(/^    ('?[a-z-]+'?): \{/gm)].map((m) => m[1].replace(/'/g, ''));
    const search = (q) => { const s = q.trim().toLowerCase(); if (!s) return []; return rows.filter((r) => (r[0] + ' ' + r[1]).toLowerCase().includes(s)); };
    const b = search('backup');
    const sn = search('snooze');
    const z = search('zzz');
    must(rows.length === 409 && keys.length === 27 && b.length === 12 && sn.length === 1 && z.length === 0, [rows.length, keys.length, b.length, sn.length, z.length].join('/'));
    return 'indexed ' + rows.length + ' rows from ' + keys.length + ' Help cards; "backup" -> ' + b.length + ' rows, "snooze" -> ' + sn.length + ' row, "zzz" -> ' + z.length + ' ("No match"); clicking a row opens that card';
  });

  add('Copy a help card as Markdown', 'Good', ['Onboarding', 'Data'], 'standalone', () => {
    const help = src('app/help.js');
    const rows = [...help.matchAll(/\[\s*'([^']+)',\s*'((?:[^'\\]|\\.)+)'\s*\]/g)].map((m) => [m[1], m[2].replace(/\\'/g, "'")]);
    const pick = (term) => rows.find((r) => r[0] === term) || null;
    const r1 = pick('Ctrl+K') || rows[0];
    const r2 = pick('note: words') || rows[1];
    const card = { title: 'Command palette', sub: 'Press Ctrl+K to jump anywhere or run a common action.', groups: [{ title: 'What each part does', rows: [r1, r2] }] };
    const md = ['# ' + card.title, '', card.sub, '', '## ' + card.groups[0].title].concat(card.groups[0].rows.map((r) => '- **' + r[0] + '** — ' + r[1])).join('\n');
    must(md.startsWith('# Command palette') && md.includes('## What each part does') && md.includes('- **' + r1[0] + '** — ') && md.split('\n').length >= 7, md.slice(0, 90));
    const plain = ['# ' + card.title, card.sub, card.groups[0].title].concat(card.groups[0].rows.map((r) => r[0] + ': ' + r[1])).join('\n');
    return '"' + card.title + '" -> Markdown ' + md.length + ' chars (' + md.split('\n').length + ' lines) vs ' + plain.length + ' plain: "# Command palette", "## What each part does", "- **term** — text"; uses live rows ' + r1[0] + ' + ' + r2[0];
  });

  add('Help card "Open tab" button', 'Good', ['Onboarding', 'Integration'], 'standalone', () => {
    const help = src('app/help.js');
    const keys = [...help.matchAll(/^    ('?[a-z-]+'?): \{/gm)].map((m) => m[1].replace(/'/g, ''));
    const core = src('app/app-core.js');
    const tool = core.match(/const TOOL_TABS = \[([^\]]+)\]/)[1].match(/'([a-z]+)'/g).map((s) => s.slice(1, -1));
    const settings = core.match(/const SETTINGS_TABS = \[([^\]]+)\]/)[1].match(/'([a-z]+)'/g).map((s) => s.slice(1, -1));
    const tabs = [...tool, ...settings, 'hub'];
    const target = (key) => {
      if (tabs.includes(key)) return key;
      if (/^mod-/.test(key)) { const t = key.slice(4); return tabs.includes(t) ? t : null; }
      return null;
    };
    const reachable = tabs.filter((t) => keys.some((k) => target(k) === t));
    const missing = tabs.filter((t) => !reachable.includes(t));
    must(target('palette') === null && target('bar') === 'bar' && target('mod-calc') === 'calc' && reachable.length === 18 && missing.join() === 'study', reachable.length + ' ' + missing.join());
    return '"Open" target: bar card -> Bar, mod-calc card -> Calc, palette card -> none; ' + reachable.length + ' of ' + tabs.length + ' tabs reachable from a Help card; only Study has no card yet';
  });
};
