'use strict';

/* The alert window. One page shows the notice card, the finished card and
   the full-screen RED ALERT. The main process sends the look in payload.mode. */

(function () {
  const $ = (id) => document.getElementById(id);
  const clockEl = $('fadeClock');
  const phaseEl = $('fadePhase');
  const actionsEl = $('fadeActions');
  const tagEl = $('fadeTag');
  const noteEl = $('fadeNote');
  const snoozeEl = $('fadeSnooze');
  const redSnoozeEl = $('redSnooze');
  const progressEl = $('fadeProgress');
  const progressFillEl = $('fadeProgressFill');

  const EXTRA_SNOOZE = [5, 15];
  let endsAt = 0;
  let leadMs = 0;
  let tickId = null;
  let mode = 'lead';
  let snoozeMinutes = 5;
  let red = false;
  let soundData = null;
  let audioCtx = null;
  const NOTE_FREQ = {
    rest: 0,
    C4: 261.63,
    D4: 293.66,
    E4: 329.63,
    F4: 349.23,
    G4: 392.0,
    A4: 440.0,
    B4: 493.88,
    C5: 523.25,
    D5: 587.33,
    E5: 659.25,
    G5: 783.99,
    A5: 880.0,
    C6: 1046.5,
  };
  const WAVES = ['sine', 'square', 'triangle', 'sawtooth'];

  function pad(n) {
    return String(Math.floor(n)).padStart(2, '0');
  }

  /* 2.23: minutes until the next full hour (1 to 60). */
  function nextHourInfo(now) {
    const d = now instanceof Date ? now : new Date();
    const leftSec = 3600 - (d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000);
    const minutes = Math.max(1, Math.ceil(leftSec / 60));
    const next = new Date(d.getTime());
    next.setHours(d.getHours() + 1, 0, 0, 0);
    return { minutes, label: `${pad2(next.getHours())}:00` };
  }

  function pad2(n) {
    return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
  }

  function normalizeSound(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.notes)) return null;
    const notes = raw.notes.slice(0, 64).map((note) => {
      if (typeof note === 'number' && Number.isFinite(note)) return note;
      if (typeof note === 'string') return note.slice(0, 4);
      return null;
    }).filter((note) => note !== null);
    if (!notes.length) return null;
    return {
      notes,
      speed: Math.max(0.08, Math.min(1, Number(raw.speed) || 0.2)),
      wave: WAVES.includes(raw.wave) ? raw.wave : 'sine',
      gain: Math.max(0.01, Math.min(0.3, Number(raw.gain) || 0.11)),
      pace: Math.max(0.4, Math.min(2, Number(raw.pace) || 1)),
    };
  }

  /* Replay the alert tone from the card. */
  function replaySound() {
    const data = soundData;
    if (!data) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const step = Math.max(0.08, data.speed * data.pace);
      data.notes.forEach((note, index) => {
        const freq = typeof note === 'number' ? note : NOTE_FREQ[note];
        if (!freq) return;
        setTimeout(() => {
          try {
            const at = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = data.wave;
            osc.frequency.setValueAtTime(freq, at);
            gain.gain.setValueAtTime(0.0001, at);
            gain.gain.exponentialRampToValueAtTime(data.gain, at + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, at + step * 0.85);
            osc.connect(gain).connect(audioCtx.destination);
            osc.start(at);
            osc.stop(at + step * 0.85 + 0.02);
          } catch (err) {
            /* audio may be blocked */
          }
        }, index * step * 1000);
      });
    } catch (err) {
      /* no audio engine */
    }
  }

  function makeActionButton(id, text, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.id = id;
    btn.textContent = text;
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick(event);
    });
    return btn;
  }

  const replayBtn = makeActionButton('oi-alert-replay', 'Replay sound', replaySound);
  const hourBtn = makeActionButton('oi-alert-hour', 'Snooze to next hour', () => send('snooze', nextHourInfo().minutes));
  replayBtn.hidden = true;
  if (snoozeEl && snoozeEl.parentNode === actionsEl) {
    snoozeEl.insertAdjacentElement('afterend', hourBtn);
    hourBtn.insertAdjacentElement('afterend', replayBtn);
  } else {
    actionsEl.append(hourBtn, replayBtn);
  }
  const redReplayBtn = makeActionButton('oi-alert-replay-red', 'Replay sound', replaySound);
  const redHourBtn = makeActionButton('oi-alert-hour-red', 'Snooze to next hour', () => send('snooze', nextHourInfo().minutes));
  redReplayBtn.hidden = true;
  if (redSnoozeEl && redSnoozeEl.parentNode) {
    redSnoozeEl.insertAdjacentElement('afterend', redHourBtn);
    redHourBtn.insertAdjacentElement('afterend', redReplayBtn);
  }

  function refreshHourLabels() {
    const info = nextHourInfo();
    hourBtn.textContent = `Snooze to ${info.label}`;
    redHourBtn.textContent = `Snooze to ${info.label}`;
    hourBtn.title = `Snooze until ${info.label} (${info.minutes} min).`;
    redHourBtn.title = `Snooze until ${info.label} (${info.minutes} min).`;
  }
  refreshHourLabels();
  setInterval(refreshHourLabels, 30000);

  /* Extra Snooze 5m / 15m chips when they differ from the main snooze button. */
  function renderSnoozeExtras(host, primary, anchor) {
    if (!host) return;
    Array.from(host.querySelectorAll('[data-extra-snooze]')).forEach((node) => node.remove());
    EXTRA_SNOOZE.filter((minutes) => minutes !== primary).forEach((minutes) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn';
      btn.dataset.extraSnooze = String(minutes);
      btn.textContent = `Snooze ${minutes}m`;
      btn.addEventListener('click', () => send('snooze', minutes));
      if (anchor && anchor.parentNode === host) host.insertBefore(btn, anchor.nextSibling);
      else host.append(btn);
    });
  }

  function setSnooze(minutes) {
    snoozeMinutes = Math.max(1, Math.min(120, Math.round(Number(minutes)) || 5));
    snoozeEl.textContent = `Snooze ${snoozeMinutes}m`;
    redSnoozeEl.textContent = `Snooze ${snoozeMinutes}m`;
    renderSnoozeExtras(actionsEl, snoozeMinutes, snoozeEl);
    renderSnoozeExtras(redSnoozeEl.parentElement, snoozeMinutes, redSnoozeEl);
  }

  function showActions() {
    actionsEl.hidden = false;
    if (!actionsEl.contains(document.activeElement)) $('fadeDismiss').focus();
  }

  function hideProgress() {
    if (progressEl) progressEl.hidden = true;
  }

  function update() {
    const now = Date.now();
    const left = Math.max(0, endsAt - now);
    const timed = mode === 'lead' && leadMs > 0 && endsAt > 0;
    if (mode === 'done' || left <= 0) {
      clockEl.textContent = 'TIME';
      clockEl.classList.add('done');
      phaseEl.textContent = 'ACKNOWLEDGE TO CLOSE';
      hideProgress();
      showActions();
      clearInterval(tickId);
      tickId = null;
      return;
    }
    const totalSeconds = Math.ceil(left / 1000);
    clockEl.textContent = `T-${pad(totalSeconds / 60)}:${pad(totalSeconds % 60)}`;
    phaseEl.textContent = 'STAND BY';
    actionsEl.hidden = true;
    if (progressEl) {
      progressEl.hidden = !timed;
      if (timed) {
        const startAt = endsAt - leadMs;
        const done = Math.min(1, Math.max(0, (now - startAt) / leadMs));
        const pct = Math.round(done * 100);
        progressFillEl.style.width = `${pct}%`;
        progressEl.setAttribute('aria-valuenow', String(pct));
      }
    }
  }

  function applyPalette(palette) {
    if (!palette || typeof palette !== 'object') return;
    const root = document.documentElement.style;
    const vars = {
      '--accent': palette.accent,
      '--accent-2': palette.accent2,
      '--accent-soft': palette.accentSoft,
      '--accent-line': palette.accentLine,
      '--accent-strong': palette.accentStrong,
      '--accent-glow': palette.accentGlow,
      '--accent-contrast': palette.contrast,
      '--bg': palette.bg,
      '--panel': palette.panel,
      '--text': palette.text,
      '--muted': palette.muted,
      '--dim': palette.dim,
    };
    Object.entries(vars).forEach(([key, value]) => {
      if (typeof value === 'string') root.setProperty(key, value);
    });
  }

  function send(type, minutes) {
    window.alertBridge.action(type, minutes === undefined ? snoozeMinutes : minutes);
  }

  window.alertBridge.onContent((payload) => {
    if (!payload || typeof payload !== 'object') return;
    applyPalette(payload.palette);
    red = payload.mode === 'red' || payload.urgency === 'red';
    document.body.classList.toggle('mode-red', red);
    document.body.classList.toggle('mode-card', !red);
    document.body.dataset.urgency = payload.urgency === 'alert' || payload.urgency === 'red' ? payload.urgency : 'mild';

    mode = payload.mode === 'done' ? 'done' : 'lead';
    endsAt = Number(payload.endsAt) || Date.now();
    leadMs = Math.max(0, Number(payload.leadMs) || 0);
    setSnooze(payload.snoozeMinutes);
    refreshHourLabels();

    /* 2.23 alert card options: bigger clock, steady red, high-contrast red. */
    document.body.classList.toggle('oi-alert-big-clock', payload.bigClock === true);
    document.body.classList.toggle('oi-red-steady', red && payload.steadyRed === true);
    document.body.classList.toggle('oi-red-contrast', red && payload.highContrastRed === true);
    soundData = normalizeSound(payload.sound);
    replayBtn.hidden = !soundData;
    redReplayBtn.hidden = !soundData;

    const title = String(payload.title || 'ALERT');
    const note = String(payload.note || 'Time is up.');
    tagEl.textContent = payload.tag || title || 'ALERT';
    noteEl.textContent = note;
    $('redTitle').textContent = title;
    $('redNote').textContent = note;
    $('redKicker').textContent = payload.tag || 'SCP FOUNDATION · CONTAINMENT ALERT';
    clockEl.classList.remove('done');
    actionsEl.hidden = true;
    hideProgress();
    clearInterval(tickId);
    tickId = null;

    if (red) {
      $('redDismiss').focus();
      return;
    }
    update();
    tickId = setInterval(update, 200);
  });

  $('fadeDismiss').addEventListener('click', () => send('dismiss'));
  snoozeEl.addEventListener('click', () => send('snooze'));
  $('fadeShow').addEventListener('click', () => send('show'));
  $('redDismiss').addEventListener('click', () => send('dismiss'));
  redSnoozeEl.addEventListener('click', () => send('snooze'));
  $('redShow').addEventListener('click', () => send('show'));

  /* 2.23: click the card body to dismiss after the ring. During the lead
     countdown, and clicks on a button, are ignored. */
  const cardEl = $('alertCard');
  if (cardEl) {
    cardEl.addEventListener('click', (event) => {
      if (red) return;
      if (Date.now() < endsAt) return;
      const target = event.target;
      if (target && target.closest && target.closest('button, a, input, select, textarea, label')) return;
      send('dismiss');
    });
  }
})();
