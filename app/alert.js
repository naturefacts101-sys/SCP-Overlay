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

  function pad(n) {
    return String(Math.floor(n)).padStart(2, '0');
  }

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
})();
