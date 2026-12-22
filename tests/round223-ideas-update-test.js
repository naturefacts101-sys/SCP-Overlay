'use strict';

/* 2.23 Good/Great ideas: Update checks (22 ideas under 25% overlap).
   Run: node tests/round223-ideas-update-test.js */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { EventEmitter } = require('events');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

/* ---------- add-on pure helpers ---------- */

const ctx = {
  window: {},
  console,
  Date,
  Math,
  JSON,
  Number,
  String,
  Array,
  Object,
  Set,
  Map,
  RegExp,
  Error,
  Promise,
  parseFloat,
  parseInt,
  isNaN,
  setTimeout,
  clearTimeout,
};
ctx.window.localStorage = {
  _data: {},
  getItem(key) { return Object.prototype.hasOwnProperty.call(this._data, key) ? this._data[key] : null; },
  setItem(key, value) { this._data[key] = String(value); },
  removeItem(key) { delete this._data[key]; },
};
vm.createContext(ctx);
['app/ideas-kit.js', 'app/ideas-update.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const OI = ctx.window.OverlayIdeasKit;
const U = ctx.window.OverlayIdeasUpdate;
const MB = 1024 * 1024;

check('add-on exposes the update helper object', Boolean(OI && U && typeof U.formatBytes === 'function'));

/* 1. Release channel */
check('stable versions show the Stable channel', U.releaseChannel('2.23.0') === 'stable' && U.channelLabel('2.23.0') === 'Stable');
check('pre-release versions show the Pre-release channel', U.releaseChannel('2.24.0-beta.1') === 'pre' && U.channelLabel('2.24.0-rc.2') === 'Pre-release');
check('raw status channel follows the latest version', U.sanitizeRawStatus({ state: 'available', latest: '2.24.0-beta.1' }).channel === 'pre' && U.sanitizeRawStatus({ state: 'available', latest: '2.23.0', channel: 'pre' }).channel === 'pre');

/* 2. Download size */
check('formatBytes handles bytes, KB, MB and GB', U.formatBytes(512) === '512 B' && U.formatBytes(1536) === '1.5 KB' && U.formatBytes(50 * 1024) === '50 KB' && U.formatBytes(84.3 * MB) === '84.3 MB' && U.formatBytes(1.2 * 1024 * MB) === '1.2 GB');
check('formatBytes returns empty for bad sizes', U.formatBytes(0) === '' && U.formatBytes(-5) === '' && U.formatBytes('x') === '' && U.formatBytes(null) === '');
check('raw status keeps a download size in bytes', U.sanitizeRawStatus({ state: 'available', size: '84000000' }).size === 84000000 && U.sanitizeRawStatus({ size: -9 }).size === 0);

/* 3. Release age */
{
  const now = Date.parse('2026-12-21T12:00:00Z');
  check('release age shows minutes, hours and days', U.releaseAge('2026-12-21T10:00:00Z', now) === 'published 2 h ago' && U.releaseAge('2026-12-21T11:55:00Z', now) === 'published 5 min ago' && U.releaseAge('2026-12-19T12:00:00Z', now) === 'published 2 d ago');
  check('release age handles just now, old dates and junk', U.releaseAge('2026-12-21T11:59:40Z', now) === 'published just now' && /^published \d{4}-\d{2}-\d{2}$/.test(U.releaseAge('2026-09-01T12:00:00Z', now)) && U.releaseAge('not a date', now) === '' && U.releaseAge('', now) === '');
}

/* 4-7. Update log tools */
{
  check('log types classify each line kind', U.logType('Checking GitHub for updates.') === 'check' && U.logType('Version 2.23.0 is available.') === 'available' && U.logType('Up to date (2.22.0).') === 'latest' && U.logType('Download started for 2.23.0.') === 'download' && U.logType('Download failed: network') === 'error' && U.logType('Installing 2.23.0. Overlay will restart.') === 'install' && U.logType('Version 2.23.0 skipped.') === 'skipped' && U.logType('Something else') === 'other');
  const entries = U.normalizeLogEntries([
    { at: 1000, text: 'Checking GitHub for updates.' },
    { at: 3000, text: 'Version 2.23.0 is available.' },
    { at: 2000, text: 'Up to date (2.22.0).' },
    { at: 4000, text: 'Download failed: network' },
    { at: 'bad', text: 'junk' },
    null,
  ]);
  check('log entries sort newest first and drop junk', entries.length === 4 && entries[0].at === 4000 && entries[3].at === 1000);
  check('log filter keeps only the chosen type', U.filterLog(entries, 'error').length === 1 && U.filterLog(entries, 'error')[0].text === 'Download failed: network' && U.filterLog(entries, 'all').length === 4 && U.filterLog(entries, 'bogus').length === 4);
  check('cleared log hides entries at or before the clear time', U.visibleLog(entries, 2500).map((e) => e.at).join(',') === '4000,3000' && U.visibleLog(entries, 0).length === 4 && U.visibleLog(entries, 5000).length === 0);
  const plain = U.logPlainText(entries);
  check('plain log text has one dated line per entry', plain.split('\n').length === 4 && plain.includes('] Version 2.23.0 is available.') && /^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}\]/.test(plain));
  const json = JSON.parse(U.logJson(entries, { current: '2.22.0', now: Date.parse('2026-12-21T12:00:00Z') }));
  check('JSON log export has format, version, time and typed entries', json.format === 'overlay-update-log' && json.version === 1 && json.current === '2.22.0' && json.exportedAt === '2026-12-21T12:00:00.000Z' && json.entries.length === 4 && json.entries[0].type === 'error' && /^\d{4}-\d{2}-\d{2}T/.test(json.entries[0].time));
}

/* 8. Hold checks while busy */
{
  check('busy kinds name running timers and open alerts', U.busyKinds({ runningTimers: 2, alertActive: true }).join('|') === '2 timers are running|an alert is open' && U.busyKinds({ runningTimers: 1 }).join('|') === '1 timer is running' && U.busyKinds({}).length === 0);
  check('hold hint explains why and when the check runs', U.holdHintText({ runningTimers: 1 }).includes('Check held while 1 timer is running') && U.holdHintText({ runningTimers: 1 }).includes('runs by itself') && U.holdHintText({ alertActive: true }).includes('an alert is open') && U.holdHintText({}) === '');
}

/* 9. Download speed and ETA */
{
  const line = U.progressLine({ state: 'downloading', percent: 50, speed: MB, transferred: 5 * MB, total: 10 * MB, etaSeconds: 5 });
  check('progress line shows percent, speed, bytes and ETA', line === 'Downloading 50% · 1.0 MB/s · 5.0 MB of 10.0 MB · about 5 s left', line);
  check('progress line is empty outside a download', U.progressLine({ state: 'available', percent: 50 }) === '' && U.progressLine({ state: 'downloading', percent: 10 }) === 'Downloading 10%');
  check('speed and ETA formatters handle ranges', U.formatSpeed(2 * MB) === '2.0 MB/s' && U.formatSpeed(0) === '' && U.formatEta(45) === 'about 45 s left' && U.formatEta(75) === 'about 2 min left' && U.formatEta(3700) === 'about 1 h 2 min left' && U.formatEta(0) === '');
}

/* 10. Low disk warning */
{
  check('low disk warning compares free space with the update size', U.lowDiskWarning(100 * MB, 200 * MB).includes('Low disk space') && U.lowDiskWarning(100 * MB, 200 * MB).includes('needed for the update'));
  check('low disk warning stays quiet with enough space or no data', U.lowDiskWarning(10 * 1024 * MB, 200 * MB) === '' && U.lowDiskWarning(null, 200 * MB) === '' && U.lowDiskWarning(0, 200 * MB) === '');
  check('download need adds working room for an unknown size', U.downloadNeedBytes(100 * MB) === 230 * MB && U.downloadNeedBytes(0) === 250 * MB);
}

/* 11. Auto-retry once after 30 s */
{
  const errText = 'Could not check for updates now. Check your internet connection and try again.';
  const plan = U.autoRetryPlan({ autoRetry: true, alreadyRetried: false, state: 'error', statusText: errText });
  check('failed check plans one retry after 30 s', plan.retry === true && plan.delayMs === 30000);
  check('auto-retry is skipped when used, off, not an error or a download error', U.autoRetryPlan({ autoRetry: true, alreadyRetried: true, state: 'error', statusText: errText }).retry === false && U.autoRetryPlan({ autoRetry: false, alreadyRetried: false, state: 'error', statusText: errText }).retry === false && U.autoRetryPlan({ autoRetry: true, alreadyRetried: false, state: 'latest', statusText: errText }).retry === false && U.autoRetryPlan({ autoRetry: true, alreadyRetried: false, state: 'error', statusText: 'The download did not finish for 2.23.0.' }).retry === false);
}

/* 12. No restart during a RED ALERT */
check('install is blocked while an alert is open', U.installBlockMessage({ alertActive: true }).includes('RED ALERT') && U.installBlockMessage({ alertActive: true }).includes('after you dismiss') && U.installBlockMessage({ alertActive: false }) === '' && U.installBlockMessage({}) === '');

/* 13 & 19. Release notes: plain text, preview and escaping */
{
  const raw = '<h2>New</h2><p>Faster <b>search</b> &amp; fixes</p><script>alert("x")</script>';
  const notes = U.normalizeReleaseNotes(raw);
  check('release notes lose tags and scripts', notes.includes('New') && notes.includes('Faster search & fixes') && !notes.includes('<') && !notes.includes('alert('), notes);
  const fromList = U.normalizeReleaseNotes([{ version: '2.23.0', note: '<p>One</p>' }, { version: '2.22.1', note: 'Two' }]);
  check('release notes accept a list of versions', fromList === 'One\n\nTwo', fromList);
  check('long notes are capped', U.normalizeReleaseNotes('a'.repeat(9000)).length === 4000);
  check('notes preview fits a short summary', U.notesPreview('<p>Short note here</p>', 40) === 'Short note here' && U.notesPreview('word '.repeat(200), 40).endsWith('…') && U.notesPreview('word '.repeat(200), 40).length <= 41 && U.notesPreview('', 40) === '');
  const stripped = U.escNotes('<img src=x onerror="alert(1)"> <b>hi</b>');
  check('release notes lose raw HTML markup', !stripped.includes('<') && stripped.includes('hi'), stripped);
  const escaped = U.escNotes('&lt;img src=x onerror=1&gt; &lt;b&gt;hi&lt;/b&gt;');
  check('release notes are escaped for HTML output', !escaped.includes('<img') && !escaped.includes('<b>') && escaped.includes('&lt;img') && escaped.includes('&lt;b&gt;hi&lt;/b&gt;'), escaped);
}

/* 14-15. What changed since your version */
{
  const changed = U.whatChanged('2.22.0', '2.23.0', 'Added 37 ideas.');
  check('what changed names both versions and the gap', changed.visible && changed.title === 'What changed since v2.22.0' && changed.gap.includes('v2.22.0 → v2.23.0') && changed.gap.includes('1 minor version newer') && changed.preview === 'Added 37 ideas.');
  check('what changed notes a patch gap and a major gap', U.whatChanged('2.22.0', '2.22.1', '').gap.includes('1 patch version newer') && U.whatChanged('2.21.0', '3.0.0', '').gap.includes('1 major version newer'));
  check('what changed notes when you are already current', U.whatChanged('2.23.0', '2.23.0', 'x').title.includes('newest version') && U.whatChanged('2.23.0', '', 'x').visible === false);
  check('what changed says when the feed has no notes', U.whatChanged('2.22.0', '2.23.0', '').preview.includes('no release notes'));
  check('version compare handles numeric parts', U.compareVersions('2.23.0', '2.22.0') === 1 && U.compareVersions('2.9.0', '2.10.0') === -1 && U.compareVersions('2.23.0', '2.23.0') === 0);
}

/* 16. About details: build, channel, data folder */
{
  const about = U.aboutLines({ current: '2.23.0', latest: '2.23.0', dataDir: 'C:\\Users\\me\\AppData\\Roaming\\Overlay', build: { version: '2.23.0', electron: '32.3.3', chrome: '128.0.6613.186', platform: 'win32', arch: 'x64' } }, '2.23.0');
  check('about rows list build, channel and data folder', about[0][0] === 'Build' && about[0][1] === 'Overlay 2.23.0 · Electron 32.3.3 · Chromium 128.0.6613.186 · win32 x64' && about[1][1] === 'Stable' && about[2][1] === 'C:\\Users\\me\\AppData\\Roaming\\Overlay');
  check('about rows fall back when data is missing', U.aboutLines({}, '2.22.0')[0][1] === 'Overlay 2.22.0' && U.aboutLines({}, '2.22.0')[2][1] === 'Desktop app only' && U.buildLine(null, '') === '—');
}

/* 17-18. Footer chip, hub badge and skip reminder */
{
  check('footer chip shows checking, available, downloading, downloaded and latest', U.footerChip({ state: 'checking' }).text === 'Checking for updates…' && U.footerChip({ state: 'available', latest: '2.23.0' }).text === 'Update 2.23.0 available' && U.footerChip({ state: 'downloading', percent: 42 }).text === 'Downloading 42%' && U.footerChip({ state: 'downloaded' }).text === 'Update ready to install' && U.footerChip({ state: 'latest' }).text === 'Up to date');
  check('footer chip shows an error and hides when idle or disabled', U.footerChip({ state: 'error' }).show === true && U.footerChip({ state: 'error' }).text === 'Update failed' && U.footerChip({ state: 'idle' }).show === false && U.footerChip({ state: 'disabled' }).show === false);
  check('hub badge marks a new version and respects a skip', U.hubBadge({ state: 'available', latest: '2.23.0' }) === 'New' && U.hubBadge({ state: 'downloaded', latest: '2.23.0' }, '') === 'New' && U.hubBadge({ state: 'available', latest: '2.23.0' }, '2.23.0') === '' && U.hubBadge({ state: 'latest', latest: '2.23.0' }) === '' && U.hubBadge({}) === '');
  const base = Date.parse('2026-12-01T12:00:00Z');
  const due = U.skipReminder({ version: '2.23.0', at: base }, '2.23.0', base + 8 * 86400000);
  check('skip reminder fires after a week', due.due === true && due.days === 8 && due.text === 'You skipped Overlay 2.23.0 8 days ago. It is still available.');
  check('skip reminder waits for a full week and matches the version', U.skipReminder({ version: '2.23.0', at: base }, '2.23.0', base + 6 * 86400000).due === false && U.skipReminder({ version: '2.23.0', at: base }, '2.24.0', base + 9 * 86400000).due === false && U.skipReminder({ version: '2.23.0', at: base }, '', base + 9 * 86400000).due === false && U.skipReminder(null, '2.23.0', base).due === false);
}

/* 20. Update preferences backup and restore */
{
  check('default prefs are safe', U.defaultPrefs().logFilter === 'all' && U.defaultPrefs().quietInstall === false && U.defaultPrefs().autoRetry === true && U.defaultPrefs().logClearedAt === 0);
  const clean = U.sanitizePrefs({ logFilter: 'bogus', quietInstall: 'yes', autoRetry: 0, logClearedAt: -50, skipWatch: { version: '2.23.0', at: '123' }, skipToastAt: '300' });
  check('prefs sanitize bad values and keep good ones', clean.logFilter === 'all' && clean.quietInstall === false && clean.autoRetry === false && clean.logClearedAt === 0 && clean.skipWatch.version === '2.23.0' && clean.skipWatch.at === 123 && clean.skipToastAt === 300);
  const pack = U.prefsPack({ logFilter: 'error', quietInstall: true, autoRetry: false });
  const parsed = JSON.parse(pack);
  check('prefs pack has format, version and the three settings', parsed.format === 'overlay-update-prefs' && parsed.version === 1 && parsed.prefs.logFilter === 'error' && parsed.prefs.quietInstall === true && parsed.prefs.autoRetry === false);
  const round = U.parsePrefsPack(pack);
  check('prefs pack round-trips', round.ok && round.prefs.logFilter === 'error' && round.prefs.quietInstall === true && round.prefs.autoRetry === false);
  check('prefs import rejects bad files', U.parsePrefsPack('not json').ok === false && U.parsePrefsPack('{"format":"other"}').ok === false && U.parsePrefsPack('{"format":"overlay-update-prefs","version":2}').ok === false);
}

/* 21. Raw status sanitising */
{
  const raw = U.sanitizeRawStatus({ state: 'downloading', current: 'v2.22.0', latest: 'v2.23.0', percent: 142, size: '84000000', speed: 1024, etaSeconds: 51, transferred: 2048, total: 4096, releaseDate: '2026-12-21T10:00:00Z', dataDir: 'x'.repeat(400), freeBytes: 'bad', build: { version: 'v2.23.0', electron: '32.3.3', chrome: '128', platform: 'win32', arch: 'x64' } });
  check('raw status cleans versions, percent and numbers', raw.current === '2.22.0' && raw.latest === '2.23.0' && raw.percent === 100 && raw.size === 84000000 && raw.speed === 1024 && raw.etaSeconds === 51 && raw.freeBytes === null);
  check('raw status caps the data folder path and build fields', raw.dataDir.length === 260 && raw.build.electron === '32.3.3' && raw.build.platform === 'win32' && U.sanitizeRawStatus(null).state === 'idle');
  check('version cleaner accepts real versions and rejects junk', U.cleanVersionValue('v2.23.0') === '2.23.0' && U.cleanVersionValue('2.24.0-beta.1') === '2.24.0-beta.1' && U.cleanVersionValue('not a version') === '' && U.cleanVersionValue('') === '');
  check('log type labels cover every log type', U.LOG_TYPES.every((type) => typeof U.LOG_TYPE_LABELS[type] === 'string'));
}

/* ---------- electron/updater.js: extra status fields and quiet install ---------- */

const updaterMod = require(path.join(__dirname, '..', 'electron', 'updater.js'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

check('cleanIsoDate keeps ISO dates and drops junk', updaterMod.cleanIsoDate('2026-12-21T10:00:00Z') === '2026-12-21T10:00:00.000Z' && updaterMod.cleanIsoDate('nope') === '' && updaterMod.cleanIsoDate(null) === '');
check('plainReleaseNotes strips HTML and keeps text', updaterMod.plainReleaseNotes('<p>Hello <b>world</b></p><script>bad()</script>') === 'Hello world' && updaterMod.plainReleaseNotes([{ note: '<p>A</p>' }, { note: 'B' }]) === 'A\n\nB' && updaterMod.plainReleaseNotes('') === '');
check('releaseFileSize takes the largest listed file', updaterMod.releaseFileSize({ files: [{ size: 1000 }, { size: 2400 }, { size: 'x' }] }) === 2400 && updaterMod.releaseFileSize({}) === 0 && updaterMod.releaseFileSize(null) === 0);
check('releaseChannel spots pre-release suffixes', updaterMod.releaseChannel('2.23.0') === 'stable' && updaterMod.releaseChannel('2.24.0-beta.1') === 'pre' && updaterMod.releaseChannel('') === 'stable');
check('diskSpace returns null for a missing folder', updaterMod.diskSpace('') === null && updaterMod.diskSpace('Z:/definitely/not/here') === null);

async function updaterChecks() {
  class FakeUpdater extends EventEmitter {
    constructor() {
      super();
      this.installs = [];
    }
    checkForUpdates() { return Promise.resolve(null); }
    downloadUpdate() { return Promise.resolve([]); }
    quitAndInstall(isSilent, isForceRunAfter) { this.installs.push([isSilent, isForceRunAfter]); }
  }
  const sent = [];
  const fakeApp = { getVersion: () => '2.22.0', getPath: () => process.cwd(), isPackaged: true };
  const fake = new FakeUpdater();
  const updater = updaterMod.createUpdater({ app: fakeApp, isPackaged: () => true, portable: () => false, loadAutoUpdater: () => fake, send: (s) => sent.push(s) });

  let snap = updater.snapshot();
  check('snapshot has build, data folder and disk fields from the start', snap.state === 'idle' && snap.build.version === '2.22.0' && snap.dataDir === process.cwd() && (snap.freeBytes === null || snap.freeBytes > 0) && snap.channel === 'stable' && snap.size === 0 && snap.releaseNotes === '');

  await updater.check();
  fake.emit('update-available', { version: '2.23.0', files: [{ size: 84000000 }], releaseDate: '2026-12-21T10:00:00Z', releaseNotes: '<h2>Big</h2><p>New <b>toys</b></p><script>bad()</script>' });
  snap = updater.snapshot();
  check('available snapshot carries size, date, notes and channel', snap.state === 'available' && snap.latest === '2.23.0' && snap.size === 84000000 && snap.total === 84000000 && snap.releaseDate === '2026-12-21T10:00:00.000Z' && snap.releaseNotes.includes('Big') && snap.releaseNotes.includes('New toys') && !snap.releaseNotes.includes('<') && !snap.releaseNotes.includes('bad()') && snap.channel === 'stable', snap.releaseNotes);
  check('available snapshot was sent to the page', sent.length > 0 && sent[sent.length - 1].size === 84000000 && sent[sent.length - 1].latest === '2.23.0');

  await updater.download();
  fake.emit('download-progress', { percent: 50, bytesPerSecond: 2 * MB, transferred: 4 * MB, total: 8 * MB });
  snap = updater.snapshot();
  check('download progress carries speed, bytes and ETA', snap.state === 'downloading' && snap.percent === 50 && snap.speed === 2 * MB && snap.transferred === 4 * MB && snap.total === 8 * MB && snap.etaSeconds === 2, { speed: snap.speed, eta: snap.etaSeconds, total: snap.total });
  fake.emit('update-downloaded', { version: '2.23.0' });
  snap = updater.snapshot();
  check('downloaded snapshot clears speed and ETA and keeps the size', snap.state === 'downloaded' && snap.percent === 100 && snap.speed === 0 && snap.etaSeconds === 0 && snap.size === 84000000);

  const quietReply = updater.install({ quiet: true });
  await sleep(10);
  check('quiet install runs the installer without reopening the app', quietReply.ok === true && fake.installs.length === 1 && fake.installs[0][0] === true && fake.installs[0][1] === false, fake.installs);

  /* Default install still reopens the app. */
  const fake2 = new FakeUpdater();
  const updater2 = updaterMod.createUpdater({ app: fakeApp, isPackaged: () => true, portable: () => false, loadAutoUpdater: () => fake2, send: () => {} });
  await updater2.check();
  fake2.emit('update-available', { version: '2.24.0-beta.1' });
  fake2.emit('update-downloaded', { version: '2.24.0-beta.1' });
  const preSnap = updater2.snapshot();
  check('pre-release feed marks the channel and missing fields stay empty', preSnap.channel === 'pre' && preSnap.size === 0 && preSnap.releaseNotes === '' && preSnap.releaseDate === '');
  const normalReply = updater2.install();
  await sleep(10);
  check('normal install reopens the app after updating', normalReply.ok === true && fake2.installs.length === 1 && fake2.installs[0][0] === true && fake2.installs[0][1] === true, fake2.installs);

  const disabled = updaterMod.createUpdater({ app: fakeApp, isPackaged: () => false, portable: () => false, loadAutoUpdater: () => fake2, send: () => {} });
  const offSnap = disabled.status();
  check('disabled snapshot leaves free disk space empty', offSnap.state === 'disabled' && offSnap.freeBytes === null);
}

updaterChecks()
  .catch((err) => {
    results.push({ name: 'updater checks ran without throwing', ok: false, detail: String(err && err.stack ? err.stack : err) });
  })
  .then(() => {
    let failed = 0;
    results.forEach((r) => {
      if (!r.ok) failed += 1;
    });
    if (failed) {
      results
        .filter((r) => !r.ok)
        .forEach((r) => console.log('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
    }
    console.log(`OK: ${results.length - failed} checks passed (update).`);
    process.exit(failed ? 1 : 0);
  });
