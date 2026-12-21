'use strict';

const API = window.overlayModule || null;
const $ = (id) => document.getElementById(id);
const body = $('modBody');
const NAMES = { timer: 'Timer', alarm: 'Alarm', stopwatch: 'Stopwatch', reminders: 'Reminders', calc: 'Calc', check: 'Checklist', savedcheck: 'Saved lists' };

let data = null;
let signature = '';
let config = null;
let showSettings = false;
let calcSignature = '';
let checkSignature = '';
let savedSignature = '';
let closing = false;

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function pad(value) {
  return String(Math.floor(Math.abs(value))).padStart(2, '0');
}

function fmtClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function fmtStopwatch(ms) {
  const total = Math.max(0, ms);
  const centis = Math.floor((total % 1000) / 10);
  const seconds = Math.floor((total % 60000) / 1000);
  const minutes = Math.floor(total / 60000);
  const hours = Math.floor(minutes / 60);
  const head = hours > 0 ? `${pad(hours)}:${pad(minutes % 60)}` : pad(minutes);
  return `${head}:${pad(seconds)}.${pad(centis)}`;
}

function hexGlow(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!match) return 'rgba(232, 236, 241, 0.28)';
  const num = parseInt(match[1], 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, 0.3)`;
}

function applyTheme(theme) {
  if (!theme) return;
  const root = document.documentElement.style;
  if (theme.accent) {
    root.setProperty('--accent', theme.accent);
    root.setProperty('--accent-glow', hexGlow(theme.accent));
  }
  if (theme.bg) root.setProperty('--bg', theme.bg);
  if (theme.text) root.setProperty('--text', theme.text);
  root.setProperty('--fs', String(theme.scale || 1));
}

function empty(text) {
  body.innerHTML = `<p class="empty">${esc(text)}</p>`;
}

function configure(payload) {
  if (closing) return;
  data = payload;
  if (!data) return;
  applyTheme(data.theme);
  if (data.config) config = data.config;
  if (!API) {
    empty('This window works in the desktop app only.');
    return;
  }
  if (showSettings) return;
  if (API.id === 'timer') renderTimers(data.timers || []);
  else if (API.id === 'alarm') renderAlarms(data.alarms || []);
  else if (API.id === 'stopwatch') renderStopwatch(data);
  else if (API.id === 'reminders') renderReminders(data.reminders || []);
  else if (API.id === 'calc') renderCalcWindow();
  else if (API.id === 'check') renderCheckWindow();
  else if (API.id === 'savedcheck') renderSavedCheckWindow();
}

function renderCalcWindow() {
  if (!window.Tools || !data || !data.state) {
    empty('The calculator is not ready.');
    return;
  }
  const key = JSON.stringify(data.state);
  if (key === calcSignature) return;
  calcSignature = key;
  Tools.renderCalc(body, data.state, {
    action: (action) => {
      const result = Tools.calcAction(data.state, action);
      if (result.ok) API.action({ module: 'calc', ...action });
      return result;
    },
    rerender: renderCalcWindow,
  });
}

function renderCheckWindow() {
  if (!window.Tools || !data || !data.state) {
    empty('The checklist is not ready.');
    return;
  }
  const key = JSON.stringify(data.state);
  if (key === checkSignature) return;
  checkSignature = key;
  Tools.renderChecklist(body, data.state, {
    action: (action) => {
      const result = Tools.checkAction(data.state, action);
      if (result.ok) {
        API.action({ module: 'check', ...action });
      }
      return result;
    },
    rerender: renderCheckWindow,
  });
}

function renderSavedCheckWindow() {
  if (!window.Tools || typeof Tools.renderSavedCheck !== 'function') {
    empty('Saved lists are not ready yet.');
    return;
  }
  if (!data || !data.state) {
    empty('The saved lists are not ready.');
    return;
  }
  const key = JSON.stringify({
    saved: data.state.saved || [],
    clean: data.state.clean || {},
    open: data.state.cleanOpen || '',
  });
  if (key === savedSignature) return;
  savedSignature = key;
  Tools.renderSavedCheck(body, data.state, {
    action: (action) => {
      const result = typeof Tools.checkAction === 'function' ? Tools.checkAction(data.state, action) : { ok: false };
      if (result.ok) API.action({ module: 'savedcheck', ...action });
      return result;
    },
    rerender: renderSavedCheckWindow,
  });
}

function renderSettings() {
  /* The body was replaced, so every list must draw again when settings close. */
  signature = '';
  calcSignature = '';
  checkSignature = '';
  savedSignature = '';
  const cfg = config || {};
  const opacity = Math.round(Math.min(1, Math.max(0.3, Number(cfg.opacity) || 1)) * 100);
  const dimTo = Math.round(Math.min(1, Math.max(0.05, Number(cfg.dimTo) || 0.3)) * 100);
  const dimBy = Math.round(Math.min(0.95, Math.max(0.05, Number(cfg.dimBy) || 0.5)) * 100);
  const delay = Math.round((Math.max(500, Number(cfg.delayMs) || 2000) / 1000) * 10) / 10;
  body.innerHTML = `
    <div class="mod-settings">
      <div class="set-title">Window settings</div>
      <label class="set-row"><span>Opacity</span><input type="range" data-cfg="opacity" min="30" max="100" step="5" value="${opacity}" /><b data-out="opacity">${opacity}%</b></label>
      <label class="set-row"><span>When not focused</span>
        <select data-cfg="action">
          <option value="off">Do nothing</option>
          <option value="dim">Dim</option>
          <option value="click">Click-through</option>
        </select>
      </label>
      <label class="set-row"><span>Wait (seconds)</span><input type="number" data-cfg="delay" min="0.5" max="3600" step="0.5" value="${delay}" /></label>
      <label class="set-row"><span>Dim mode</span>
        <select data-cfg="dimMode">
          <option value="to">Dim to</option>
          <option value="by">Dim by</option>
        </select>
      </label>
      <label class="set-row"><span>Dim to</span><input type="range" data-cfg="dimTo" min="5" max="100" step="5" value="${dimTo}" /><b data-out="dimTo">${dimTo}%</b></label>
      <label class="set-row"><span>Dim by</span><input type="range" data-cfg="dimBy" min="5" max="95" step="5" value="${dimBy}" /><b data-out="dimBy">${dimBy}%</b></label>
      <div class="set-acts">
        <button type="button" data-cfg-act="done">Done</button>
        <button type="button" class="danger" data-cfg-act="return">Return to bar</button>
      </div>
    </div>`;
  const opacityEl = body.querySelector('[data-cfg="opacity"]');
  const actionEl = body.querySelector('[data-cfg="action"]');
  const delayEl = body.querySelector('[data-cfg="delay"]');
  const dimModeEl = body.querySelector('[data-cfg="dimMode"]');
  const dimToEl = body.querySelector('[data-cfg="dimTo"]');
  const dimByEl = body.querySelector('[data-cfg="dimBy"]');
  actionEl.value = ['off', 'dim', 'click'].includes(cfg.action) ? cfg.action : 'off';
  dimModeEl.value = cfg.dimMode === 'by' ? 'by' : 'to';
  const readConfig = () => ({
    opacity: Number(opacityEl.value) / 100,
    action: actionEl.value,
    delayMs: Math.round(Math.max(0.5, Number(delayEl.value) || 2) * 1000),
    dimMode: dimModeEl.value,
    dimTo: Number(dimToEl.value) / 100,
    dimBy: Number(dimByEl.value) / 100,
  });
  const sendConfig = () => {
    config = { ...(config || {}), ...readConfig() };
    API.action({ module: API.id, action: 'config', config: readConfig() });
  };
  opacityEl.addEventListener('input', () => {
    body.querySelector('[data-out="opacity"]').textContent = `${opacityEl.value}%`;
    sendConfig();
  });
  dimToEl.addEventListener('input', () => {
    body.querySelector('[data-out="dimTo"]').textContent = `${dimToEl.value}%`;
    sendConfig();
  });
  dimByEl.addEventListener('input', () => {
    body.querySelector('[data-out="dimBy"]').textContent = `${dimByEl.value}%`;
    sendConfig();
  });
  [actionEl, delayEl, dimModeEl].forEach((el) => el.addEventListener('change', sendConfig));
  body.querySelector('[data-cfg-act="done"]').addEventListener('click', () => {
    showSettings = false;
    $('modGear').classList.remove('on');
    $('modGear').setAttribute('aria-pressed', 'false');
    calcSignature = '';
    checkSignature = '';
    savedSignature = '';
    configure(data);
  });
  body.querySelector('[data-cfg-act="return"]').addEventListener('click', () => {
    if (closing) return;
    closing = true;
    API.action({ module: API.id, action: 'reattach' });
  });
}

function send(moduleId, action, id, extra) {
  if (!API) return;
  API.action({ module: moduleId, action, id, ...(extra || {}) });
}

/* Running timers first, then paused, then finished. */
function sortTimers(timers) {
  const rank = (item) => (item.running ? 0 : item.left > 0 ? 1 : 2);
  return (Array.isArray(timers) ? timers : []).slice().sort((a, b) => rank(a) - rank(b));
}

function renderTimers(timers) {
  timers = sortTimers(timers);
  const next = timers.map((item) => `${item.id}:${item.running}:${item.note}:${item.urgency}`).join('|') || 'empty';
  if (next === signature) {
    timers.forEach((item) => {
      const time = body.querySelector(`[data-id="${item.id}"] .time`);
      if (time) time.textContent = fmtClock(item.left);
    });
    return;
  }
  signature = next;

  const oldMin = body.querySelector('#addMin');
  const oldSec = body.querySelector('#addSec');
  const draftMin = oldMin ? oldMin.value : '';
  const draftSec = oldSec ? oldSec.value : '';

  const rows = timers
    .map((item) => {
      const tag = item.urgency === 'red' ? 'RED ALERT' : item.urgency === 'alert' ? 'ALERT' : '';
      return `
        <div class="row ${esc(item.urgency)}" data-id="${esc(item.id)}">
          <div class="row-main">
            <div class="row-top">
              <span class="time">${fmtClock(item.left)}</span>
              <span class="tag">${item.running ? 'RUNNING' : item.left > 0 ? 'PAUSED' : 'DONE'}${tag ? ` · ${tag}` : ''}</span>
            </div>
            ${item.note ? `<div class="note" title="${esc(item.note)}">${esc(item.note)}</div>` : ''}
          </div>
          <div class="row-acts">
            <button type="button" data-act="toggle" title="${item.running ? 'Pause' : 'Start'}" aria-label="${item.running ? 'Pause timer' : 'Start timer'}">${item.running ? '❚❚' : '▶'}</button>
            <button type="button" data-act="add5" title="Add 5 minutes" aria-label="Add 5 minutes">+5</button>
            <button type="button" data-act="reset" title="Reset" aria-label="Reset timer">↺</button>
          </div>
        </div>`;
    })
    .join('');

  body.innerHTML = `
    <form class="mod-add" id="timerAdd">
      <input id="addMin" type="number" min="0" max="1439" step="1" placeholder="00" value="${esc(draftMin)}" aria-label="Timer minutes" />
      <span class="unit">M</span>
      <input id="addSec" type="number" min="0" max="59" step="1" placeholder="00" value="${esc(draftSec)}" aria-label="Timer seconds" />
      <span class="unit">S</span>
      <button type="submit">Start</button>
    </form>
    ${rows}
    ${timers.length ? '' : '<p class="empty">No timers. Set a time above and start one.</p>'}`;

  const form = body.querySelector('#timerAdd');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const min = Math.max(0, Math.min(1439, parseInt(body.querySelector('#addMin').value, 10) || 0));
    const sec = Math.max(0, Math.min(59, parseInt(body.querySelector('#addSec').value, 10) || 0));
    const ms = (min * 60 + sec) * 1000;
    if (ms < 1000) return;
    send('timer', 'add', null, { duration: ms });
  });

  body.querySelectorAll('[data-id]').forEach((row) => {
    const id = row.dataset.id;
    row.querySelector('[data-act="toggle"]').addEventListener('click', () => send('timer', 'toggle', id));
    row.querySelector('[data-act="add5"]').addEventListener('click', () => send('timer', 'add5', id));
    row.querySelector('[data-act="reset"]').addEventListener('click', () => send('timer', 'reset', id));
  });
}

function renderAlarms(alarms) {
  const next = alarms.map((item) => `${item.id}:${item.enabled}:${item.label}:${item.pretty}:${item.note}`).join('|') || 'empty';
  if (next === signature) return;
  signature = next;

  const oldTime = body.querySelector('#addTime');
  const draftTime = oldTime ? oldTime.value : '08:00';

  const rows = alarms
    .map(
      (item) => `
      <div class="row${item.enabled ? '' : ' dim'}" data-id="${esc(item.id)}">
        <div class="row-main">
          <div class="row-top">
            <span class="alarm-time">${esc(item.pretty)}</span>
            <span class="tag">${item.enabled ? 'ON' : 'OFF'}</span>
          </div>
          <div class="note" title="${esc(item.label)}">${esc(item.label)}</div>
        </div>
        <button class="toggle${item.enabled ? ' on' : ''}" type="button" data-act="toggle" title="${item.enabled ? 'Turn off' : 'Turn on'}" aria-label="${item.enabled ? 'Turn off alarm' : 'Turn on alarm'}">${item.enabled ? '◉' : '○'}</button>
      </div>`
    )
    .join('');

  body.innerHTML = `
    <form class="mod-add" id="alarmAdd">
      <input id="addTime" type="time" value="${esc(draftTime)}" aria-label="New alarm time" />
      <button type="submit">Add</button>
    </form>
    ${rows}
    ${alarms.length ? '' : '<p class="empty">No alarms. Pick a time above and add one.</p>'}`;

  body.querySelector('#alarmAdd').addEventListener('submit', (event) => {
    event.preventDefault();
    const time = body.querySelector('#addTime').value;
    if (!/^\d{2}:\d{2}$/.test(time)) return;
    send('alarm', 'add', null, { time });
  });

  body.querySelectorAll('[data-id]').forEach((row) => {
    const id = row.dataset.id;
    row.querySelector('[data-act="toggle"]').addEventListener('click', () => send('alarm', 'toggle', id));
  });
}

function renderStopwatch(payload) {
  const running = Boolean(payload.running);
  const next = `${running}:${Boolean(payload.ready)}:${payload.laps}`;
  if (next === signature) {
    const time = body.querySelector('.sw-time');
    if (time) time.textContent = fmtStopwatch(payload.elapsed);
    return;
  }
  signature = next;
  body.innerHTML = `
    <div class="sw">
      <div class="sw-time">${fmtStopwatch(payload.elapsed)}</div>
      <div class="sw-btns">
        <button type="button" class="primary" data-act="toggle">${running ? 'Pause' : 'Start'}</button>
        <button type="button" data-act="lap" ${running ? '' : 'disabled'}>Lap</button>
        <button type="button" data-act="reset" ${running || payload.elapsed > 0 ? '' : 'disabled'}>Reset</button>
      </div>
      <div class="sw-meta">${payload.laps} ${payload.laps === 1 ? 'LAP' : 'LAPS'}${!running && !payload.ready ? ' · READY' : ''}</div>
    </div>`;
  body.querySelector('[data-act="toggle"]').addEventListener('click', () => send('stopwatch', 'toggle'));
  body.querySelector('[data-act="lap"]').addEventListener('click', () => send('stopwatch', 'lap'));
  body.querySelector('[data-act="reset"]').addEventListener('click', () => send('stopwatch', 'reset'));
}

function renderReminders(reminders) {
  if (!reminders.length) {
    if (signature !== 'empty') {
      signature = 'empty';
      empty('No reminders. Add one in the main card.');
    }
    return;
  }
  const next = reminders.map((item) => `${item.id}:${item.done}:${item.text}:${item.due}:${item.overdue}`).join('|');
  if (next === signature) return;
  signature = next;
  body.innerHTML = reminders
    .map(
      (item) => `
      <div class="row${item.done ? ' done' : ''}${item.overdue ? ' alert' : ''}" data-id="${esc(item.id)}">
        <button class="check${item.done ? ' on' : ''}" type="button" data-act="toggle" aria-pressed="${item.done}" aria-label="${item.done ? 'Mark as not done' : 'Mark as done'}">${item.done ? '✓' : ''}</button>
        <div class="row-main">
          <div class="note" title="${esc(item.text)}">${esc(item.text)}</div>
          <div class="meta">${item.overdue ? 'OVERDUE · ' : ''}${esc(item.due)}</div>
        </div>
      </div>`
    )
    .join('');
  body.querySelectorAll('[data-id]').forEach((row) => {
    const id = row.dataset.id;
    row.querySelector('[data-act="toggle"]').addEventListener('click', () => send('reminders', 'toggle', id));
  });
}

$('modName').textContent = NAMES[API ? API.id : ''] || 'Module';
$('modName').title = 'Drag this window to the bar to put it back';

/* Small lift while the window is on the move. The main window reports
   this because a drag region does not send pointer events. */
if (API && API.onDrag) {
  API.onDrag((active) => document.body.classList.toggle('win-dragging', Boolean(active)));
}
$('modClose').addEventListener('click', () => {
  if (closing) return;
  closing = true;
  $('modClose').disabled = true;
  if (API) API.close();
});
$('modGear').addEventListener('click', () => {
  if (!config) config = {};
  showSettings = !showSettings;
  $('modGear').classList.toggle('on', showSettings);
  $('modGear').setAttribute('aria-pressed', String(showSettings));
  if (showSettings) renderSettings();
  else {
    calcSignature = '';
    checkSignature = '';
    savedSignature = '';
    configure(data || {});
  }
});

if (API) {
  API.onData((payload) => {
    if (closing) return;
    configure(payload);
  });
} else {
  empty('This window works in the desktop app only.');
}
