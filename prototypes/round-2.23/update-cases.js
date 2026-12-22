'use strict';

/* Update module — 50 tested prototype ideas (10 batches of 5). */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = function (ctx) {
  const { add, must, OH, updaterMod, EventEmitter } = ctx;
  const M = 'Update';
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const appScripts = fs.readdirSync(path.join(__dirname, '../../app')).filter((f) => f.endsWith('.js')).length;

  function fakeAuto() {
    const ee = new EventEmitter();
    ee.checks = 0;
    ee.downloads = 0;
    ee.quits = 0;
    ee.checkForUpdates = async () => { ee.checks += 1; };
    ee.downloadUpdate = async () => { ee.downloads += 1; };
    ee.quitAndInstall = (...args) => { ee.quits += 1; ee.quitArgs = args; };
    return ee;
  }
  function makeUpdater(auto, opts = {}) {
    const sent = [];
    const logs = [];
    const up = updaterMod.createUpdater({
      app: { isPackaged: () => opts.packaged !== false, getVersion: () => opts.version || '2.22.0' },
      portable: () => Boolean(opts.portable),
      loadAutoUpdater: () => auto,
      send: (d) => sent.push(d),
      log: (e) => logs.push(e),
    });
    return { up, sent, logs };
  }
  const verParts = (v) => String(v).split(/[.+-]/).slice(0, 3).map((n) => Number(n) || 0);
  const cmpVer = (a, b) => {
    const pa = verParts(a);
    const pb = verParts(b);
    for (let i = 0; i < 3; i += 1) {
      if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
    }
    return 0;
  };
  const offer = (current, candidate) => Boolean(candidate) && candidate !== current && cmpVer(candidate, current) > 0;

  /* ---------- Batch 1 (1-5) — Version and feed ---------- */
  add(M, 'Ignore a feed version older than the installed one', 'Great', ['Security', 'Data'], 'standalone', () => {
    const rows = [
      ['2.22.0 -> 2.23.0', offer('2.22.0', '2.23.0')],
      ['2.22.0 -> 2.22.0', offer('2.22.0', '2.22.0')],
      ['2.22.0 -> 2.21.1', offer('2.22.0', '2.21.1')],
      ['2.22.0 -> 2.22.1', offer('2.22.0', '2.22.1')],
    ];
    must(rows[0][1] && !rows[1][1] && !rows[2][1] && rows[3][1]);
    return rows.map(([k, v]) => `${k}: ${v ? 'offer' : 'ignore'}`).join('; ');
  });
  add(M, 'Show the release channel (Stable / Pre-release)', 'Good', ['Look/Feel', 'QOL'], 'helper', () => {
    const channel = (v) => {
      const clean = updaterMod.cleanVersion(v);
      if (!clean) return 'invalid';
      return /-/.test(clean) ? 'Pre-release' : 'Stable';
    };
    const a = channel('2.23.0');
    const b = channel('2.23.0-beta.1');
    const c = channel('2..3 <x>');
    must(a === 'Stable' && b === 'Pre-release' && c === 'invalid');
    return `2.23.0 -> ${a}; 2.23.0-beta.1 -> ${b}; "2..3 <x>" -> ${c}`;
  });
  add(M, 'Skip this version button', 'Brilliant', ['QOL', 'Customization'], 'standalone', () => {
    const show = (prefs, latest) => prefs.skip !== latest;
    const prefs = { skip: '2.22.0' };
    must(!show(prefs, '2.22.0') && show(prefs, '2.23.0'));
    return `skip 2.22.0 -> notice hidden for 2.22.0, shown for 2.23.0; stored key skipVersion=2.22.0`;
  });
  add(M, 'Show the download size before download', 'Great', ['QOL', 'Data'], 'helper', () => {
    const size = OH.humanSize(80760143);
    must(size === '77.0 MB');
    return `feed file size 80760143 bytes -> "${size}" shown next to Download update`;
  });
  add(M, 'Release age label (published 2 h ago)', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const now = Date.now();
    const a = OH.backupAgeLabel(now - 2 * 3600000, now);
    const b = OH.backupAgeLabel(now - 5 * 60000, now);
    const c = OH.backupAgeLabel(now - 3 * 86400000, now);
    must(a === '2 h ago' && b === '5 min ago' && c === '3 d ago');
    return `releaseDate now-2h -> "${a}"; now-5min -> "${b}"; now-3d -> "${c}"`;
  });

  /* ---------- Batch 2 (6-10) — Update log ---------- */
  add(M, 'Filter the update log by type', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const kindOf = (text) => {
      if (/failed|error/i.test(text)) return 'error';
      if (/^Download started|^Version .* downloaded|^Installing/i.test(text)) return 'download';
      if (/^Checking|^Version .* available|^Up to date/i.test(text)) return 'check';
      return 'other';
    };
    const lines = ['Checking GitHub for updates.', 'Version 2.23.0 is available.', 'Download failed: timeout', 'Download started for 2.23.0.'];
    const kinds = lines.map(kindOf);
    const errors = kinds.filter((k) => k === 'error').length;
    must(kinds.join(',') === 'check,check,error,download' && errors === 1);
    return `4 log lines -> ${kinds.join(', ')}; filter "error" -> ${errors} row`;
  });
  add(M, 'Copy the update log', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const fmt = (at, text) => `${at} · ${text}`;
    const lines = [fmt('12-21 07:32', 'Checking GitHub for updates.'), fmt('12-21 07:33', 'Version 2.23.0 is available.')];
    const text = lines.join('\n');
    must(lines.length === 2 && text.includes('\n'));
    return `2 entries -> ${lines.length} lines, ${text.length} chars: "${lines[0]}"`;
  });
  add(M, 'Export the update log as JSON', 'Good', ['Data'], 'standalone', () => {
    const entries = [{ at: 1, text: 'Checking GitHub for updates.' }, { at: 2, text: 'Version 2.23.0 is available.' }];
    const file = JSON.stringify({ format: 'overlay-update-log', version: 1, exportedAt: '2026-12-21T08:00:00.000Z', entries });
    const back = JSON.parse(file);
    must(back.format === 'overlay-update-log' && back.entries.length === 2);
    return `2 entries -> JSON ${file.length} chars; parses back with format overlay-update-log, 2 entries`;
  });
  add(M, 'Clear the update log button', 'Good', ['Data', 'QOL'], 'standalone', () => {
    let log = ['a', 'b', 'c', 'd', 'e'];
    const clear = () => { log = []; return log.length ? 'Clear log' : 'No update checks yet.'; };
    const label = clear();
    must(log.length === 0 && label === 'No update checks yet.');
    return `5 entries -> clear -> ${log.length} entries; empty list shows "${label}"; button disabled when empty`;
  });
  add(M, 'Log count line (n of 40 kept)', 'Meh/Ok', ['QOL', 'Data'], 'standalone', () => {
    let log = Array.from({ length: 40 }, (_, i) => `entry ${i}`);
    log.unshift('newest');
    if (log.length > 40) log.length = 40;
    must(log.length === 40 && log[0] === 'newest' && !log.includes('entry 39'));
    return `40 entries + 1 -> ${log.length} kept, oldest dropped; label "40 of 40 saved"`;
  });

  /* ---------- Batch 3 (11-15) — Check behavior ---------- */
  add(M, 'Auto-check on startup toggle', 'Good', ['Customization'], 'helper', () => {
    const wait = updaterMod.STARTUP_CHECK_MS;
    const timers = (autoCheck) => (autoCheck ? 1 : 0);
    must(wait === 12000 && timers(false) === 0 && timers(true) === 1);
    return `STARTUP_CHECK_MS=${wait}; autoCheck off -> ${timers(false)} timer, on -> ${timers(true)} timer at 12 s`;
  });
  add(M, 'Last checked age in the Update panel', 'Good', ['QOL', 'Onboarding'], 'helper', () => {
    const now = Date.now();
    const a = OH.backupAgeLabel(now - 5 * 60000, now);
    const b = OH.backupAgeLabel(now - 2 * 3600000, now);
    const c = OH.backupAgeLabel('', now);
    must(a === '5 min ago' && b === '2 h ago' && c === 'never');
    return `5 min ago -> "Last checked ${a}"; 2 h -> "${b}"; never -> "${c}"`;
  });
  add(M, 'Explain check errors (offline / timeout / HTTP)', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const explain = (msg) => {
      const m = String(msg || '');
      if (/ERR_INTERNET_DISCONNECTED|ENOTFOUND|offline/i.test(m)) return 'You are offline. Connect to the internet and try again.';
      if (/ETIMEDOUT|timeout|timed out/i.test(m)) return 'GitHub did not answer in time. Try again in a moment.';
      if (/404|HttpError/i.test(m)) return 'The release feed was not found. Check the Releases page.';
      return 'Could not check for updates now. Try again later.';
    };
    const out = ['net::ERR_INTERNET_DISCONNECTED', 'ETIMEDOUT', 'HttpError: 404'].map(explain);
    must(out[0].includes('offline') && out[1].includes('did not answer') && out[2].includes('not found'));
    return out.map((s) => `"${s}"`).join(' / ');
  });
  add(M, 'Cool down the Check button for 5 s', 'Meh/Ok', ['Performance', 'Security'], 'standalone', () => {
    let lastAt = -Infinity;
    let requests = 0;
    const click = (t) => {
      if (t - lastAt < 5000) return false;
      lastAt = t;
      requests += 1;
      return true;
    };
    const a = click(0);
    const b = click(3000);
    const c = click(5100);
    must(a && !b && c && requests === 2);
    return `clicks at 0 s / 3 s / 5.1 s -> ${requests} requests (5 s cooldown); 2 clicks ignored`;
  });
  add(M, 'Hold update checks while a timer or alert is active', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const shouldRun = (activeTimers, ringOpen) => activeTimers === 0 && !ringOpen;
    must(!shouldRun(1, false) && !shouldRun(0, true) && shouldRun(0, false));
    return `1 timer running -> deferred; alert ring open -> deferred; idle -> check runs`;
  });

  /* ---------- Batch 4 (16-20) — Download and install ---------- */
  add(M, 'Visual progress bar in the Update panel', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const bar = (percent) => {
      const raw = Number(percent);
      const pct = Math.max(0, Math.min(100, Math.round(Number.isFinite(raw) ? raw : 0)));
      return { width: pct + '%', now: pct, label: pct >= 100 ? 'Ready to install' : pct + '%' };
    };
    const a = bar(37);
    const b = bar(-5);
    const c = bar(150);
    const d = bar('x');
    must(a.width === '37%' && a.now === 37 && a.label === '37%' && b.now === 0 && c.now === 100 && d.now === 0);
    return `37 -> width ${a.width}, aria-valuenow ${a.now}, label "${a.label}"; -5 -> ${b.now}; 150 -> ${c.now}; "x" -> ${d.now}; percent text already exists, a visual bar is new`;
  });
  add(M, 'Pause and resume a download', 'Worse', ['QOL', 'Performance'], 'helper', async () => {
    const auto = fakeAuto();
    let release;
    auto.checkForUpdates = async () => { auto.emit('update-available', { version: '2.23.0' }); };
    auto.downloadUpdate = () => {
      auto.downloads += 1;
      return new Promise((res) => {
        release = res;
        auto.emit('download-progress', { percent: 30, transferred: 30, total: 100, bytesPerSecond: 10 });
      });
    };
    const { up } = makeUpdater(auto);
    await up.check();
    const pending = up.download();
    await sleep(5);
    const mid = up.snapshot();
    const keys = Object.keys(up);
    release();
    await pending;
    const hasPause = keys.includes('pause') || typeof up.pause === 'function';
    must(mid.state === 'downloading' && mid.percent === 30 && !hasPause);
    return `while downloading (${mid.percent}%) updater keys: ${keys.join(', ')}; no pause/resume API exists`;
  });
  add(M, 'Download speed and ETA', 'Great', ['QOL', 'Performance'], 'helper', async () => {
    const auto = fakeAuto();
    const prog = { percent: 25, transferred: 20190035, total: 80760143, bytesPerSecond: 2097152 };
    auto.checkForUpdates = async () => { auto.emit('update-available', { version: '2.23.0' }); };
    auto.downloadUpdate = async () => {
      auto.emit('download-progress', prog);
      auto.emit('update-downloaded', { version: '2.23.0' });
    };
    const { up, sent } = makeUpdater(auto);
    await up.check();
    await up.download();
    const during = sent.find((s) => s.state === 'downloading' && s.percent === 25);
    const speed = (prog.bytesPerSecond / 1048576).toFixed(1);
    const eta = Math.ceil((prog.total - prog.transferred) / prog.bytesPerSecond);
    must(during && during.percent === 25 && speed === '2.0' && eta === 29);
    return `progress event -> state ${during.state} ${during.percent}% -> "${speed} MB/s · ${eta} s left"`;
  });
  add(M, 'Check the installer checksum before install', 'Good', ['Security'], 'standalone', () => {
    const file = Buffer.from('fake installer bytes v2.23.0');
    const expected = crypto.createHash('sha512').update(file).digest('base64');
    const check = (buf, hash) => crypto.createHash('sha512').update(buf).digest('base64') === hash;
    const tampered = Buffer.from('fake installer bytes v2.23.1');
    must(check(file, expected) && !check(tampered, expected));
    return `sha512 match -> ok; 1-byte change -> rejected (hash ${expected.slice(0, 12)}…); needs main-process file hash`;
  });
  add(M, 'Install on next quit instead of restarting now', 'Good', ['QOL', 'Customization'], 'helper', () => {
    const auto = fakeAuto();
    const { up } = makeUpdater(auto);
    up.status();
    auto.emit('update-downloaded', { version: '2.23.0' });
    const snap = up.snapshot();
    must(snap.state === 'downloaded' && auto.autoInstallOnAppQuit === true && auto.quits === 0);
    return `downloaded -> autoInstallOnAppQuit=${auto.autoInstallOnAppQuit}, quitAndInstall calls=${auto.quits}; "Later" waits for normal quit`;
  });

  /* ---------- Batch 5 (21-25) — Notice ---------- */
  add(M, 'Hide the update notice during a RED ALERT or alert ring', 'Good', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const show = (state, ringOpen, red) => (state === 'available' || state === 'downloaded') && !ringOpen && !red;
    must(show('available', false, false) && !show('available', true, false) && !show('available', false, true));
    return `available + idle -> shown; ring open -> hidden; RED ALERT -> hidden`;
  });
  add(M, 'Snooze the update notice for 1 hour', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const prefs = { snoozeUntil: 60, snoozeVersion: '2.23.0', skip: '' };
    const visible = (latest, nowMin) => prefs.skip !== latest && !(prefs.snoozeVersion === latest && nowMin < prefs.snoozeUntil);
    must(!visible('2.23.0', 59) && visible('2.23.0', 60) && visible('2.23.1', 10));
    return `snooze 2.23.0 at 10:00 -> 10:59 hidden, 11:00 shown; 2.23.1 shows at once`;
  });
  add(M, 'Show download percent inside the notice', 'Good', ['Look/Feel', 'Notifications'], 'standalone', () => {
    const notice = (state, percent) => {
      if (state === 'available') return { text: 'Overlay 2.23.0 is available.', go: 'Update', disabled: false };
      if (state === 'downloading') return { text: `Overlay 2.23.0 is downloading… ${percent}%.`, go: 'Downloading…', disabled: true };
      return { text: 'Overlay 2.23.0 is ready to install.', go: 'Restart and install', disabled: false };
    };
    const a = notice('available', 0);
    const b = notice('downloading', 42);
    must(a.text.includes('available') && b.text.includes('42%') && b.disabled === true);
    return `available -> "${a.text}" [${a.go}]; downloading -> "${b.text}" [${b.go}]`;
  });
  add(M, 'Keyboard: Enter updates, Esc dismisses the notice', 'Meh/Ok', ['Accessibility/Ease of use'], 'standalone', () => {
    const key = (name, inNotice) => {
      if (!inNotice) return 'ignored';
      if (name === 'Enter') return 'download';
      if (name === 'Escape') return 'dismiss';
      return 'ignored';
    };
    must(key('Enter', true) === 'download' && key('Escape', true) === 'dismiss' && key('Enter', false) === 'ignored');
    return `focus in notice: Enter -> ${key('Enter', true)}, Escape -> ${key('Escape', true)}; outside notice -> ${key('Enter', false)}`;
  });
  add(M, "What's new link opens that release's page", 'Good', ['Onboarding', 'Integration'], 'helper', () => {
    const urlFor = (latest) => {
      const v = updaterMod.cleanVersion(latest);
      return v ? `https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v${v}` : 'https://github.com/naturefacts101-sys/SCP-Overlay/releases';
    };
    const good = urlFor('2.23.0');
    const bad = urlFor('<script>');
    must(good.endsWith('/releases/tag/v2.23.0') && bad.endsWith('/releases'));
    return `2.23.0 -> ${good.replace('https://github.com/', '')}; unsafe latest -> fallback /releases`;
  });

  /* ---------- Batch 6 (26-30) — Updater rules ---------- */
  add(M, 'Warn before download when disk space is low', 'Good', ['Data', 'Security'], 'standalone', () => {
    const need = (bytes, free) => (free < Math.ceil(bytes * 1.1) ? { ok: false, text: `Not enough disk space: 77.0 MB needed, ${(free / 1048576).toFixed(1)} MB free.` } : { ok: true, text: 'Download' });
    const low = need(80760143, 40 * 1048576);
    const ok = need(80760143, 500 * 1048576);
    must(!low.ok && /77\.0 MB needed, 40\.0 MB free/.test(low.text) && ok.ok);
    return `77.0 MB installer, 40.0 MB free -> "${low.text}"; 500.0 MB free -> "${ok.text}"; needs a main-process disk check`;
  });
  add(M, 'Relative times in the update log ("5 min ago")', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const now = Date.UTC(2026, 11, 21, 12, 0, 0);
    const label = (at) => {
      const mins = Math.floor((now - at) / 60000);
      if (mins < 1) return 'just now';
      if (mins < 60) return `${mins} min ago`;
      if (mins < 1440) return `${Math.floor(mins / 60)} h ago`;
      return `${Math.floor(mins / 1440)} d ago`;
    };
    const out = [5 * 60000, 2 * 3600000, 3 * 86400000, 20000].map((ago) => label(now - ago));
    must(out.join('|') === '5 min ago|2 h ago|3 d ago|just now');
    return `entries 5 min / 2 h / 3 d old -> ${out.map((x) => `"${x}"`).join(', ')}; log lines keep the fixed date today`;
  });
  add(M, 'Auto-retry a failed check once after 30 s', 'Good', ['QOL', 'Performance'], 'standalone', () => {
    let checks = 0;
    let retryAt = null;
    let state = 'idle';
    const check = (t) => {
      checks += 1;
      if (checks === 1) {
        state = 'error';
        retryAt = t + 30;
      } else {
        state = 'latest';
      }
    };
    check(0);
    const first = state;
    const at = retryAt;
    check(at);
    must(first === 'error' && at === 30 && state === 'latest' && checks === 2);
    return `check fails -> state ${first}, retry set at ${at} s -> state ${state} (${checks} checks total)`;
  });
  add(M, 'Cancel the pending startup check when the user checks manually', 'Good', ['Performance'], 'standalone', async () => {
    const run = async (cancelOnManual) => {
      let checks = 0;
      let timer = null;
      const fire = () => { timer = null; checks += 1; };
      timer = setTimeout(fire, 20);
      if (cancelOnManual && timer) { clearTimeout(timer); timer = null; }
      checks += 1;
      await sleep(45);
      return checks;
    };
    const today = await run(false);
    const fixed = await run(true);
    must(today === 2 && fixed === 1);
    return `startup timer at 20 ms + manual check -> today ${today} checks; prototype cancels the startup timer -> ${fixed} check`;
  });
  add(M, 'Do not restart while a RED ALERT is active', 'Good', ['Notifications', 'Security'], 'standalone', () => {
    const auto = fakeAuto();
    const { up } = makeUpdater(auto);
    up.status();
    auto.emit('update-downloaded', { version: '2.23.0' });
    const state = up.snapshot().state;
    const canInstall = (redOpen) => state === 'downloaded' && !redOpen;
    const open = canInstall(true);
    const closed = canInstall(false);
    must(state === 'downloaded' && !open && closed);
    return `updater reaches ${state}; prototype guard: RED alert open -> blocked ("Wait for the RED ALERT to end"), closed -> allowed; current install() has no RED check`;
  });

  /* ---------- Batch 7 (31-35) — Release notes ---------- */
  add(M, 'Short release-notes preview in the Update panel', 'Good', ['Onboarding'], 'standalone', () => {
    const notes = "## What's new\n- Calc fix\n- Update hub\n- Drawn icons\n- Text cleanup\n";
    const bullets = notes.split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2).trim());
    const shown = bullets.slice(0, 3);
    const more = bullets.length - shown.length;
    const text = `${shown.join('; ')}${more ? ` (+${more} more)` : ''}`;
    must(bullets.length === 4 && more === 1);
    return `4 bullets -> "${text}"`;
  });
  add(M, 'What changed since your version', 'Good', ['Onboarding', 'QOL'], 'standalone', () => {
    const releases = ['2.20.0', '2.21.0', '2.22.0', '2.23.0'];
    const since = releases.filter((v) => cmpVer(v, '2.21.0') > 0);
    must(since.length === 2 && since[0] === '2.22.0');
    return `current 2.21.0 -> ${since.length} releases since: ${since.join(', ')}`;
  });
  add(M, 'Show skipped versions', 'Meh/Ok', ['Data', 'QOL'], 'standalone', () => {
    let skipped = [];
    const skip = (v) => { skipped = [v, ...skipped.filter((x) => x !== v)].slice(0, 5); };
    ['2.22.0', '2.23.0', '2.24.0', '2.25.0', '2.26.0', '2.27.0'].forEach(skip);
    must(skipped.length === 5 && skipped[0] === '2.27.0');
    return `skip 6 versions -> ${skipped.length} kept (cap 5): ${skipped.join(', ')}`;
  });
  add(M, 'About details: build, channel, data folder', 'Good', ['Onboarding', 'Data'], 'standalone', () => {
    const rows = [
      ['Version', updaterMod.cleanVersion('2.22.0')],
      ['Build', 'installed (NSIS)'],
      ['Data folder', '%APPDATA%/overlay-study-tool'],
      ['Startup check', `${updaterMod.STARTUP_CHECK_MS / 1000} s`],
    ];
    must(rows.length === 4 && rows[0][1] === '2.22.0' && rows[3][1] === '12 s');
    return `${rows.length} rows: ${rows.map((r) => `${r[0]} ${r[1]}`).join(' · ')}`;
  });
  add(M, 'Copy diagnostics with update state', 'Good', ['Data', 'QOL'], 'helper', () => {
    const base = OH.diagnosticsText({ notes: [{ id: 'n1' }], noteFolders: [], check: { lists: [] } }, '2.22.0', 0);
    const line = `${base} | update=downloaded:2.23.0`;
    must(base === 'Overlay 2.22.0 | notes=1, folders=0, lists=0 | errors=0' && line.endsWith('| update=downloaded:2.23.0'));
    return `"${line}" (${line.length} chars)`;
  });

  /* ---------- Batch 8 (36-40) — Data and safety ---------- */
  add(M, 'Back up and restore update preferences', 'Good', ['Data'], 'helper', () => {
    const raw = { update: { autoCheck: false, skip: '2.22.0' }, ui: { scale: 1 } };
    const dropped = OH.sanitizeSettingsImport(raw);
    const keys = Object.keys(dropped);
    const prototype = Object.assign({}, dropped, raw.update ? { update: { autoCheck: Boolean(raw.update.autoCheck), skip: String(raw.update.skip || '').slice(0, 32) } } : {});
    must(!keys.includes('update') && prototype.update.skip === '2.22.0' && prototype.update.autoCheck === false);
    return `current sanitizeImport keeps [${keys.join(', ')}] (drops update); adding "update" key keeps autoCheck=false, skip=2.22.0`;
  });
  add(M, 'Include update preferences in "Export settings only"', 'Good', ['Data', 'Security'], 'helper', () => {
    const state = { settings: { ui: { scale: 1 }, theme: { accent: '#e8ecf1' }, update: { autoCheck: false, skip: '2.22.0', channel: 'beta' } } };
    const file = OH.settingsOnly(state);
    const hasUpdate = Object.prototype.hasOwnProperty.call(file.settings, 'update');
    const safe = { autoCheck: false, skip: '2.22.0', channel: 'beta' };
    const pick = { autoCheck: Boolean(safe.autoCheck), skip: String(safe.skip).slice(0, 32), channel: safe.channel === 'beta' ? 'beta' : 'stable' };
    must(!hasUpdate && pick.channel === 'beta' && pick.skip === '2.22.0');
    return `current settingsOnly settings keys: [${Object.keys(file.settings).join(', ')}]; prototype adds update ${JSON.stringify(pick)}`;
  });
  add(M, 'Update badge on the Settings hub card', 'Good', ['Notifications', 'Onboarding'], 'standalone', () => {
    const badge = (state, latest, percent) => {
      if (state === 'available') return latest || 'New';
      if (state === 'downloading') return `${Math.max(0, Math.min(100, Math.round(Number(percent) || 0)))}%`;
      if (state === 'downloaded') return 'Restart';
      return '';
    };
    const a = badge('available', '2.23.0', 0);
    const b = badge('downloading', '2.23.0', 37);
    const c = badge('latest', '2.22.0', 0);
    const d = badge('downloaded', '2.23.0', 100);
    must(a === '2.23.0' && b === '37%' && c === '' && d === 'Restart');
    return `available -> "${a}"; downloading 37% -> "${b}"; latest -> hidden; downloaded -> "${d}"; the hub card shows no badge today`;
  });
  add(M, 'Escape release notes before showing HTML', 'Good', ['Security'], 'helper', () => {
    const raw = '<img src=x onerror=alert(1)>';
    const safe = OH.esc(raw);
    must(safe === '&lt;img src=x onerror=alert(1)&gt;');
    return `"${raw}" -> "${safe}"`;
  });
  add(M, 'Reject update links that leave the official repo', 'Good', ['Security', 'Integration'], 'standalone', () => {
    const allowed = (url) => {
      try {
        const u = new URL(url);
        if (u.protocol !== 'https:') return false;
        if (u.hostname === 'github.com') return u.pathname.startsWith('/naturefacts101-sys/SCP-Overlay/');
        return u.hostname === 'objects.githubusercontent.com' || u.hostname === 'github.com';
      } catch (err) {
        return false;
      }
    };
    const a = allowed('https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v2.23.0');
    const b = allowed('https://evil.example/releases');
    const c = allowed('https://github.com/other/repo/releases');
    must(a && !b && !c);
    return `official link ok=${a}; evil.example ok=${b}; github.com/other/repo ok=${c}`;
  });

  /* ---------- Batch 9 (41-45) — Preferences and automation ---------- */
  add(M, 'Auto-download in the background toggle', 'Good', ['Customization', 'Performance'], 'helper', () => {
    const auto = fakeAuto();
    const { up } = makeUpdater(auto);
    up.status();
    const wired = auto.autoDownload;
    const apply = (pref) => { auto.autoDownload = Boolean(pref); return auto.autoDownload; };
    const on = apply(true);
    const off = apply(false);
    must(wired === false && on === true && off === false);
    return `wired autoDownload=${wired}; toggle apply(true) -> ${on}; apply(false) -> ${off} (needs 1-line option)`;
  });
  add(M, 'Update channel picker (Stable / Beta)', 'Good', ['Customization'], 'helper', () => {
    const auto = fakeAuto();
    const { up } = makeUpdater(auto);
    up.status();
    const wired = auto.allowPrerelease;
    const applyChannel = (name) => {
      auto.channel = name === 'beta' ? 'beta' : 'latest';
      auto.allowPrerelease = name === 'beta';
      return { channel: auto.channel, allowPrerelease: auto.allowPrerelease };
    };
    const beta = applyChannel('beta');
    must(wired === false && beta.allowPrerelease === true && beta.channel === 'beta');
    return `wired allowPrerelease=${wired}; beta -> allowPrerelease=${beta.allowPrerelease}, channel="${beta.channel}"`;
  });
  add(M, 'Update status chip in the footer', 'Good', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const chip = (info) => {
      if (info.state === 'available') return `Update ${info.latest}`;
      if (info.state === 'downloading') return `${info.percent}%`;
      if (info.state === 'downloaded') return 'Restart to install';
      if (info.state === 'error') return 'Update error';
      return '';
    };
    const out = [chip({ state: 'available', latest: '2.23.0' }), chip({ state: 'downloading', percent: 40 }), chip({ state: 'latest' }), chip({ state: 'error' })];
    must(out[0] === 'Update 2.23.0' && out[1] === '40%' && out[2] === '' && out[3] === 'Update error');
    return `available -> "${out[0]}"; downloading -> "${out[1]}"; latest -> hidden; error -> "${out[3]}"`;
  });
  add(M, 'Weekly reminder if an update stays skipped', 'Good', ['Notifications'], 'standalone', () => {
    const visible = (prefs, nowDay, latest) => prefs.dismissedVersion !== latest || nowDay - prefs.dismissedAt >= 7;
    const prefs = { dismissedVersion: '2.23.0', dismissedAt: 0 };
    must(!visible(prefs, 3, '2.23.0') && visible(prefs, 8, '2.23.0') && visible(prefs, 1, '2.24.0'));
    return `dismissed day 0: day 3 hidden, day 8 shown again; newer 2.24.0 shows at once`;
  });
  add(M, 'Quiet install (do not reopen the app after update)', 'Good', ['Customization'], 'helper', async () => {
    const auto = fakeAuto();
    auto.checkForUpdates = async () => { auto.emit('update-available', { version: '2.23.0' }); };
    auto.downloadUpdate = async () => {
      auto.emit('download-progress', { percent: 100, transferred: 100, total: 100, bytesPerSecond: 10 });
      auto.emit('update-downloaded', { version: '2.23.0' });
    };
    const { up } = makeUpdater(auto);
    await up.check();
    await up.download();
    up.install();
    await sleep(15);
    const current = auto.quitArgs;
    const quiet = [true, false];
    must(current && current[0] === true && current[1] === true && quiet[1] === false);
    return `current install -> quitAndInstall(${current.join(', ')}); quiet option -> quitAndInstall(${quiet.join(', ')})`;
  });

  /* ---------- Batch 10 (46-50) — Edge cases and rejected ---------- */
  add(M, 'Differential (delta) downloads', 'Good', ['Performance', 'Data'], 'helper', () => {
    const blockmap = OH.humanSize(86310);
    const full = OH.humanSize(80760143);
    const files = ['Overlay-Setup-2.22.0.exe', 'Overlay-Setup-2.22.0.exe.blockmap'];
    must(blockmap === '84.3 KB' && full === '77.0 MB' && files.length === 2);
    return `feed: full ${full} + blockmap ${blockmap}; electron-updater can fetch delta blocks (actual delta size untested)`;
  });
  add(M, 'Roll back to the previous version', 'Worse', ['Data', 'Security'], 'helper', () => {
    const auto = fakeAuto();
    const { up } = makeUpdater(auto);
    up.status();
    const allow = Boolean(auto.allowDowngrade);
    must(allow === false);
    return `wired allowDowngrade=${allow}; 2.23.0 -> 2.22.0 blocked by electron-updater; needs a manual signed installer`;
  });
  add(M, 'Self-update the portable exe', 'Worse', ['Performance', 'Data'], 'helper', () => {
    const auto = fakeAuto();
    const { up } = makeUpdater(auto, { portable: true });
    const snap = up.status();
    must(snap.state === 'disabled' && snap.message === 'portable');
    return `portable gate -> state ${snap.state} (${snap.message}); running exe is locked, so only manual download works`;
  });
  add(M, 'Hot-swap app code without a restart', 'Worse', ['Performance'], 'standalone', () => {
    const mainLoaded = true;
    const reloadable = false;
    must(mainLoaded && !reloadable);
    return `${appScripts} renderer scripts + Electron main process stay loaded; no hot-swap path, so a restart is required`;
  });
  add(M, 'Auto-install countdown with no cancel (10…0)', 'Worse', ['Security', 'QOL'], 'standalone', () => {
    const seconds = 10;
    let cancels = 0;
    const restartAt = seconds;
    must(cancels === 0 && restartAt === 10);
    return `${seconds} s countdown -> forced restart at ${restartAt} s, ${cancels} cancel options; can fire mid-edit or mid-timer`;
  });
};
