'use strict';

/* 2.23 Good/Great ideas: Alerts checks (19 ideas, under 25% overlap).
   Run: node tests/round223-ideas-alerts-test.js */

const fs = require('fs');
const vm = require('vm');

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
}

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
  setInterval,
  clearInterval,
};
vm.createContext(ctx);
['app/ideas-kit.js', 'app/ideas-alerts.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const A = ctx.window.OverlayIdeasAlerts;
check('alerts add-on exports its helpers', Boolean(A && typeof A.classifyUrgency === 'function'));

/* ---------- 1. Smart urgency from note text ---------- */
check('smart urgency: "Pasta !!!" is red', A.classifyUrgency('Pasta !!!') === 'red');
check('smart urgency: "Call mom" is mild', A.classifyUrgency('Call mom') === 'mild');
check('smart urgency: "URGENT: lab report" is alert', A.classifyUrgency('URGENT: lab report') === 'alert');
check('smart urgency: "RED ALERT: fire drill" is red', A.classifyUrgency('RED ALERT: fire drill') === 'red');
check('smart urgency: empty text is mild', A.classifyUrgency('') === 'mild' && A.classifyUrgency(null) === 'mild');
check('smart urgency only raises, never lowers', A.smartUrgency('alert', 'Call mom') === 'alert' && A.smartUrgency('mild', 'urgent fix') === 'alert' && A.smartUrgency('red', 'plain') === 'red');
check('urgency rank orders mild < alert < red', A.urgencyRank('mild') === 0 && A.urgencyRank('alert') === 1 && A.urgencyRank('red') === 2);

/* ---------- 2. Night profile for urgency ---------- */
check('night profile maps alert to mild and red to alert', A.nightUrgency('alert') === 'mild' && A.nightUrgency('red') === 'alert' && A.nightUrgency('mild') === 'mild');
check('night window 23:30 is night, 09:00 is day', A.isNightTime(new Date(2026, 11, 21, 23, 30), '22:00', '07:00') === true && A.isNightTime(new Date(2026, 11, 21, 9, 0), '22:00', '07:00') === false);
check('night window includes 06:59 but not 07:00', A.isNightTime(new Date(2026, 11, 21, 6, 59), '22:00', '07:00') === true && A.isNightTime(new Date(2026, 11, 21, 7, 0), '22:00', '07:00') === false);
{
  const prefs = { nightProfile: true, nightStart: '22:00', nightEnd: '07:00' };
  check('night profile softens a timer alert at 23:30', A.applyUrgencyRules('alert', null, new Date(2026, 11, 21, 23, 30), prefs) === 'mild');
  check('night profile keeps a timer alert by day', A.applyUrgencyRules('alert', null, new Date(2026, 11, 21, 9, 0), prefs) === 'alert');
  check('night profile is off unless chosen', A.applyUrgencyRules('alert', null, new Date(2026, 11, 21, 23, 30), { nightProfile: false }) === 'alert');
}
{
  const prefs = { smartUrgency: true, nightProfile: false };
  check('smart urgency raises an alert at fire time from the text', A.applyUrgencyRules('mild', { text: 'URGENT: lab report' }, new Date(2026, 11, 21, 9, 0), prefs) === 'alert');
  check('smart urgency leaves a plain note at mild', A.applyUrgencyRules('mild', { text: 'Call mom' }, new Date(2026, 11, 21, 9, 0), prefs) === 'mild');
  check('smart urgency can be turned off', A.applyUrgencyRules('mild', { text: 'URGENT: lab report' }, new Date(2026, 11, 21, 9, 0), { smartUrgency: false }) === 'mild');
}

/* ---------- 3. Confirm before saving RED ALERT ---------- */
check('confirm RED: mild to red asks', A.needsRedConfirm('mild', 'red') === true);
check('confirm RED: alert to red asks', A.needsRedConfirm('alert', 'red') === true);
check('confirm RED: red to red does not ask', A.needsRedConfirm('red', 'red') === false);
check('confirm RED: red to mild does not ask', A.needsRedConfirm('red', 'mild') === false);

/* ---------- 4. Reset urgences to Mild ---------- */
check('reset urgences: all three become mild', (() => { const r = A.resetUrgences(); return r.timer === 'mild' && r.alarm === 'mild' && r.reminder === 'mild'; })());
check('reset urgences: changed set is not all mild', A.urgencesAllMild({ timer: 'alert', alarm: 'mild', reminder: 'red' }) === false && A.urgencesAllMild({ timer: 'mild', alarm: 'mild', reminder: 'mild' }) === true);

/* ---------- 5. Quiet-hours badge on the Settings hub card ---------- */
{
  const quiet = { enabled: true, start: '22:00', end: '07:00' };
  check('quiet badge: 23:30 shows Quiet', A.quietBadgeState(new Date(2026, 11, 21, 23, 30), quiet) === 'Quiet');
  check('quiet badge: 09:00 hides', A.quietBadgeState(new Date(2026, 11, 21, 9, 0), quiet) === '');
  check('quiet badge: 06:59 shows Quiet, 07:00 hides', A.quietBadgeState(new Date(2026, 11, 21, 6, 59), quiet) === 'Quiet' && A.quietBadgeState(new Date(2026, 11, 21, 7, 0), quiet) === '');
  check('quiet badge: disabled quiet hides', A.quietBadgeState(new Date(2026, 11, 21, 23, 30), { enabled: false, start: '22:00', end: '07:00' }) === '');
}

/* ---------- 7. Popup card position + 6. skip fade while popup open (electron/alerts.js) ---------- */
const alerts = require('../electron/alerts.js');
check('card position defaults to top-center', alerts.normalizeCardPosition('weird') === 'top-center' && alerts.normalizeCardPosition('bottom-right') === 'bottom-right');
{
  const area = { x: 0, y: 0, width: 1920, height: 1040 };
  const topRight = alerts.cardBoundsFor(area, 'top-right');
  const bottomRight = alerts.cardBoundsFor(area, 'bottom-right');
  const center = alerts.cardBoundsFor(area, 'center');
  const topCenter = alerts.cardBoundsFor(area, 'top-center');
  check('popup card top-right sits at (1424, 16)', topRight.x === 1424 && topRight.y === 16 && topRight.width === 480 && topRight.height === 252);
  check('popup card bottom-right sits at (1424, 772)', bottomRight.x === 1424 && bottomRight.y === 772);
  check('popup card centre is centred', center.x === 720 && center.y === 394);
  check('popup card top-centre keeps the old spot', topCenter.x === 720 && topCenter.y === 146);
  check('popup card stays inside a small work area', (() => { const b = alerts.cardBoundsFor({ x: 10, y: 20, width: 400, height: 300 }, 'bottom-right'); return b.x >= 10 && b.y >= 20 && b.x + b.width <= 410 && b.y + b.height <= 320; })());
}
check('fade is skipped while a popup card is open', alerts.shouldSkipFade({ red: false, mode: 'done' }, { leadMs: 30000 }, true, {}) === true);
check('fade is not skipped when the popup is closed', alerts.shouldSkipFade(null, { leadMs: 30000 }, false, {}) === false);
check('fade still replaces another fade card', alerts.shouldSkipFade({ red: false, mode: 'lead' }, { leadMs: 30000 }, true, {}) === false);
check('a popup card still replaces a fade card', alerts.shouldSkipFade({ red: false, mode: 'lead' }, { leadMs: 0 }, true, {}) === false);
check('a preview card is never skipped', alerts.shouldSkipFade({ red: false, mode: 'done' }, { leadMs: 30000 }, true, { preview: true }) === false);
check('a red alert is never skipped', alerts.shouldSkipFade({ red: false, mode: 'done' }, { urgency: 'red', leadMs: 30000 }, true, {}) === false);
check('replay sound payload is cleaned and capped', (() => { const s = alerts.cleanReplaySound({ notes: ['E5', 'A5', 'bad long note'], speed: 5, wave: 'nope', gain: 9 }); return s && s.notes.join(',') === 'E5,A5,bad ' && s.speed === 1 && s.wave === 'sine' && s.gain === 0.3; })());
check('replay sound rejects junk', alerts.cleanReplaySound(null) === null && alerts.cleanReplaySound({ notes: [] }) === null);

/* ---------- 8. Notification shows the kind and timer length ---------- */
check('notification heading: Timer · 5:00', A.notificationHeading('timer', '5:00') === 'Timer · 5:00');
check('notification heading: Alarm · 07:30', A.notificationHeading('alarm', '07:30') === 'Alarm · 07:30');
check('notification heading: Reminder alone', A.notificationHeading('reminder', '') === 'Reminder');

/* ---------- 9. Snooze to the next full hour ---------- */
check('next full hour: 10:20 -> 40 min at 11:00', A.minutesToNextHour(new Date(2026, 11, 21, 10, 20, 0)) === 40 && A.nextHourInfo(new Date(2026, 11, 21, 10, 20, 0)).label === '11:00');
check('next full hour: 11:45 -> 15 min at 12:00', A.minutesToNextHour(new Date(2026, 11, 21, 11, 45, 0)) === 15 && A.nextHourInfo(new Date(2026, 11, 21, 11, 45, 0)).label === '12:00');
check('next full hour: 10:00 -> 60 min', A.minutesToNextHour(new Date(2026, 11, 21, 10, 0, 0)) === 60);
check('next full hour: 23:30 -> 30 min at 00:00', A.minutesToNextHour(new Date(2026, 11, 21, 23, 30, 0)) === 30 && A.nextHourInfo(new Date(2026, 11, 21, 23, 30, 0)).label === '00:00');

/* ---------- 10. Snooze countdown on the snoozed notice ---------- */
check('snooze countdown: 5:00 left', A.snoozeCountdownText(300000) === 'Back in 5:00');
check('snooze countdown: 2:00 left', A.snoozeCountdownText(120000) === 'Back in 2:00');
check('snooze countdown: due now', A.snoozeCountdownText(0) === 'Back now' && A.snoozeCountdownText(-5) === 'Back now');

/* ---------- 12. RED pause + 13. click card body + 17. louder repeat rings ---------- */
check('RED pause label counts down in seconds', A.redPauseLabel(3000) === 'RED ALERT in 3…' && A.redPauseLabel(1200) === 'RED ALERT in 2…' && A.redPauseLabel(0) === 'RED ALERT in 0…');
check('card click dismisses only after the ring', A.cardClickDismisses({ red: false, endsAt: 1000, now: 1000, onButton: false }) === true);
check('card click during the lead does nothing', A.cardClickDismisses({ red: false, endsAt: 2000, now: 1000, onButton: false }) === false);
check('card click on a button does nothing', A.cardClickDismisses({ red: false, endsAt: 1000, now: 1000, onButton: true }) === false);
check('red screen ignores card body clicks', A.cardClickDismisses({ red: true, endsAt: 1000, now: 2000, onButton: false }) === false);
check('RED repeat rings get louder: 0.26, 0.28, 0.30', A.redRepeatGain(0) === 0.26 && A.redRepeatGain(1) === 0.28 && A.redRepeatGain(2) === 0.3 && A.redRepeatGain(9) === 0.3 && A.redRepeatGain(-2) === 0.26);

/* ---------- 14. Muted-kind badge on the bell button ---------- */
{
  const now = 1000000;
  const one = A.mutedBellInfo({ timer: now + 42 * 60000 }, now, [['timer', 'Timer'], ['alarm', 'Alarm'], ['reminder', 'Reminder']]);
  check('muted bell shows a dot and the timer time', one.dot === true && one.count === 1 && one.title === 'Timer muted (42 min left)');
  const none = A.mutedBellInfo({}, now, [['timer', 'Timer'], ['alarm', 'Alarm'], ['reminder', 'Reminder']]);
  check('muted bell is plain when nothing is muted', none.dot === false && none.title === '');
  const two = A.mutedBellInfo({ alarm: now + 60000, reminder: now + 3600000 }, now, [['timer', 'Timer'], ['alarm', 'Alarm'], ['reminder', 'Reminder']]);
  check('muted bell lists each muted kind', two.count === 2 && two.title === 'Alarm muted (1 min left) · Reminder muted (60 min left)');
  const expired = A.mutedBellInfo({ timer: now - 1 }, now, [['timer', 'Timer']]);
  check('expired silence leaves no dot', expired.dot === false);
}

/* ---------- 16. High-contrast RED ALERT check ---------- */
check('white on #b00000 is 7.4:1 and passes AAA', A.RED_CONTRAST.rounded === 7.4 && A.RED_CONTRAST.passAAA === true && A.RED_CONTRAST.grade === 'AAA');
check('white on bright red #ff2e2e fails', (() => { const r = A.contrastCheck('#ffffff', '#ff2e2e'); return r.passAA === false && r.grade === 'Fail' && r.ratio > 3.5 && r.ratio < 3.9; })());
check('contrast helpers handle short hex and junk', A.contrastRatio('#fff', '#000') === 21 && A.contrastRatio('nope', '#000') === 0);

/* ---------- 18. Recent alerts history list ---------- */
{
  let list = [];
  for (let i = 1; i <= 7; i += 1) {
    list = A.pushAlertHistory(list, {
      id: 'a' + i,
      title: 'Alert ' + i,
      message: 'Message ' + i,
      kind: i === 1 ? 'reminder' : 'timer',
      urgency: i === 2 ? 'red' : 'mild',
      status: i <= 4 ? 'dismissed' : i === 5 ? 'snoozed' : 'shown',
      at: new Date(2026, 11, 21, 10, i).toISOString(),
    }, 5);
  }
  check('history keeps the last 5 of 7 alerts', list.length === 5 && list[0].id === 'a7' && list[4].id === 'a3');
  check('history keeps status and kind', list.find((row) => row.id === 'a5').status === 'snoozed' && list.find((row) => row.id === 'a3').status === 'dismissed' && list.find((row) => row.id === 'a5').kind === 'timer');
  check('history stores snoozed and dismissed rows', list.filter((row) => row.status === 'snoozed').length === 1 && list.filter((row) => row.status === 'dismissed').length === 2);
  const updated = A.updateAlertHistoryStatus(list, 'a7', 'snoozed');
  check('history status can change to snoozed', updated.find((row) => row.id === 'a7').status === 'snoozed' && list.find((row) => row.id === 'a7').status === 'shown');
  const deduped = A.pushAlertHistory(list, { id: 'a4', title: 'Again', kind: 'alarm' }, 5);
  check('history replaces a row with the same id and moves it first', deduped.length === 5 && deduped[0].id === 'a4' && deduped[0].title === 'Again' && deduped.filter((row) => row.id === 'a4').length === 1);
  check('history caps junk fields', (() => { const row = A.pushAlertHistory([], { title: 'x'.repeat(300), kind: 'bogus', status: 'weird', urgency: 'nope', at: 'bad' }, 5)[0]; return row.title.length === 120 && row.kind === 'alert' && row.status === 'shown' && row.urgency === 'mild' && Number.isFinite(Date.parse(row.at)); })());
}

/* ---------- Preferences and replay sound (add-on exports) ---------- */
check('prefs default: smart urgency, confirm RED and 3s pause are on', (() => { const p = A.sanitizePrefs(null); return p.smartUrgency === true && p.confirmRed === true && p.pauseBeforeRed === true && p.popupPosition === 'top-center' && p.steadyRed === false; })());
check('prefs reject a bad position and keep a good one', A.sanitizePrefs({ popupPosition: 'moon' }).popupPosition === 'top-center' && A.sanitizePrefs({ popupPosition: 'bottom-left' }).popupPosition === 'bottom-left');
check('replay sound helper clamps gain and keeps notes', (() => { const s = A.normalizeReplaySound({ notes: ['E5', 'A5', 'E5'], speed: 0.22, wave: 'sine', gain: 0.9, pace: 0.8 }); return s && s.notes.length === 3 && s.gain === 0.3 && s.speed === 0.22 && s.pace === 0.8; })());
check('replay sound helper rejects junk', A.normalizeReplaySound(null) === null && A.normalizeReplaySound({ notes: 'x' }) === null);

/* ---------- source checks on the owned files ---------- */
const appAlerts = fs.readFileSync('app/app-alerts.js', 'utf8');
const alertJs = fs.readFileSync('app/alert.js', 'utf8');
const electronAlerts = fs.readFileSync('electron/alerts.js', 'utf8');
const fadeCss = fs.readFileSync('app/fade.css', 'utf8');
const redCss = fs.readFileSync('app/red.css', 'utf8');
check('app-alerts sends display extras and sound to the alert card', appAlerts.includes('...alertDisplayExtras()') && appAlerts.includes('sound: replaySoundFor('));
check('app-alerts has the 3 second RED pause with cancel', appAlerts.includes('function startRedPause(') && appAlerts.includes('Cancel RED ALERT') && appAlerts.includes('3000'));
check('app-alerts raises RED repeat gain by ring index', appAlerts.includes('redRingGain(ringIndex)') && appAlerts.includes('redRingGain(slot.index)') === false && appAlerts.includes('source, slot.index)'));
check('app-alerts hooks snooze notice and history', appAlerts.includes('oiAlertsSnoozeNotice') && appAlerts.includes('oiAlertsHistoryAdd') && appAlerts.includes('markAlertHistory(\'dismissed\')') && appAlerts.includes('markAlertHistory(\'snoozed\')'));
const alertHtml = fs.readFileSync('app/alert.html', 'utf8');
check('alert card has no inline script and still loads alert.js', alertHtml.includes('<script src="alert.js"></script>') && !/onclick=/i.test(alertHtml));
check('alert.js adds Replay sound, next-hour snooze and body click dismiss', alertJs.includes('Replay sound') && alertJs.includes("Snooze to ${info.label}") && alertJs.includes('cardEl.addEventListener(\'click\'') && alertJs.includes('oi-alert-big-clock'));
check('alert.js applies steady and high-contrast classes', alertJs.includes('oi-red-steady') && alertJs.includes('oi-red-contrast'));
check('fade.css has the 64 px big clock', fadeCss.includes('body.oi-alert-big-clock .clock') && fadeCss.includes('font-size: 64px'));
check('red.css has steady and high-contrast red styles', redCss.includes('body.oi-red-steady .red-screen') && redCss.includes('body.oi-red-contrast .red-screen') && redCss.includes('#b00000'));
check('app-alerts pauses fade cards while the popup card is open', appAlerts.includes('function popupIsOpen()') && appAlerts.includes('popupCardOpen = true') && appAlerts.includes('ringOpen || popupIsOpen()'));
check('app-alerts tracks popup close on overlay click or focus', appAlerts.includes('oiAlertsPopupClosed') && fs.readFileSync('app/ideas-alerts.js', 'utf8').includes('oiAlertsPopupClosed'));
check('electron/alerts sends bigClock, steadyRed, highContrastRed and sound', electronAlerts.includes('bigClock: alertState.bigClock') && electronAlerts.includes('sound: alertState.sound') && electronAlerts.includes('shouldSkipFade(alertState, raw, visibleNow, opts)'));
check('electron/alerts positions the card by popupPosition', electronAlerts.includes('cardBounds(alertState.cardPos)') && electronAlerts.includes('normalizeCardPosition(raw.popupPosition'));

/* ---------- report ---------- */
const failed = results.filter((r) => !r.ok);
if (failed.length) {
  failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail ? ' — ' + r.detail : '')));
  console.log(`${failed.length} of ${results.length} checks failed (alerts).`);
  process.exit(1);
}
console.log(`OK: ${results.length} checks passed (alerts).`);
