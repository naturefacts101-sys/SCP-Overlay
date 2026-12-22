'use strict';

/* 2.23 fix: another app in fullscreen. The detector must not count maximized
   windows (File Explorer, a browser, ...), our own windows or the shell, and
   it must wait for two "0" readings before it reports the end.
   Run: node tests/round223-fullscreen-test.js */

const { EventEmitter } = require('events');
const { createFullscreenWatcher, buildScript, SHELL_CLASSES, WIN32_MAXIMIZE } = require('../electron/fullscreen.js');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

/* ---------- 1. PowerShell script ---------- */
const script = buildScript(4321);
check('script excludes our own process windows', script.includes('GetWindowThreadProcessId') && script.includes('if (pid == appPid) return 0;'));
check('script passes the app pid to Check', script.includes('[OvFullscreen]::Check(4321)'));
check('script falls back to the current pid for bad input', buildScript('nope').includes(`[OvFullscreen]::Check(${process.pid})`) && buildScript(0).includes(`[OvFullscreen]::Check(${process.pid})`));
check('script excludes maximized windows', script.includes('GetWindowLong') && script.includes('& 0x1000000) != 0) return 0;') && WIN32_MAXIMIZE === 0x01000000);
check('script excludes the shell classes', SHELL_CLASSES.every((name) => script.includes(`c == "${name}"`)) && script.includes('GetClassName'));
check('script still uses the monitor rect test', script.includes('MonitorFromWindow(h, 2)') && script.includes('mi.rcMonitor') && script.includes('r.Bottom >= m.Bottom'));
check('script keeps the one-second loop', /Start-Sleep -Milliseconds 1000/.test(script) && script.includes('[Console]::Out.Flush()'));
check('script has no stray format braces', !/\{[01]\}/.test(script));

/* ---------- 2. Fake PowerShell child ---------- */
class FakeChild extends EventEmitter {
  constructor() {
    super();
    this.stdout = new EventEmitter();
    this.killed = false;
  }
  kill() {
    this.killed = true;
  }
  say(text) {
    this.stdout.emit('data', Buffer.from(text));
  }
}

function makeWatcher(extra) {
  const calls = { spawns: [], changes: [], children: [] };
  const spawn = (cmd, args, opts) => {
    const child = new FakeChild();
    calls.spawns.push({ cmd, args, opts, child });
    calls.children.push(child);
    return child;
  };
  const watcher = createFullscreenWatcher({
    spawn,
    platform: 'win32',
    appPid: 4321,
    onChange: (on) => calls.changes.push(on),
    ...(extra || {}),
  });
  return { watcher, calls };
}

/* Other platforms never spawn. */
{
  const calls = { spawns: 0 };
  const watcher = createFullscreenWatcher({ spawn: () => { calls.spawns += 1; return new FakeChild(); }, platform: 'linux', appPid: 1 });
  check('linux does not start the detector', watcher.start() === false && calls.spawns === 0 && watcher.isRunning() === false && watcher.isOther() === false);
  const noSpawn = createFullscreenWatcher({ platform: 'win32', appPid: 1 });
  check('win32 without spawn does not start', noSpawn.start() === false && noSpawn.isRunning() === false);
}

/* Start, fullscreen on, one 0 is not enough, a second 0 ends it. */
{
  const { watcher, calls } = makeWatcher();
  const started = watcher.start();
  const spawnInfo = calls.spawns[0];
  check('start spawns powershell hidden', started === true && spawnInfo.cmd === 'powershell.exe' && spawnInfo.args.includes('-NoProfile') && spawnInfo.args.includes('-Command') && spawnInfo.opts.windowsHide === true && spawnInfo.args[spawnInfo.args.length - 1].includes('[OvFullscreen]::Check(4321)'));
  check('start does not spawn twice', watcher.start() === false && calls.spawns.length === 1);
  const child = calls.children[0];
  child.say('1\n');
  check('a fullscreen reading turns it on at once', watcher.isOther() === true && calls.changes.join(',') === 'true');
  child.say('0\n');
  check('one clear reading keeps it on', watcher.isOther() === true && calls.changes.length === 1);
  child.say('1\n');
  child.say('0\n');
  check('a clear reading after a blip keeps it on again', watcher.isOther() === true && calls.changes.length === 1);
  child.say('0\n');
  check('two clear readings in a row report the end', watcher.isOther() === false && calls.changes.join(',') === 'true,false');
  child.say('0\n');
  check('more clear readings do not repeat the change', calls.changes.join(',') === 'true,false');
}

/* Chunks split in the middle of a line and CRLF endings. */
{
  const { watcher, calls } = makeWatcher();
  watcher.start();
  const child = calls.children[0];
  child.say('1');
  child.say('\n0');
  child.say('\r\n0\r');
  child.say('\n');
  check('split chunks and CRLF lines are parsed', watcher.isOther() === false && calls.changes.join(',') === 'true,false');
}

/* Clear readings before any fullscreen reading do nothing. */
{
  const { watcher, calls } = makeWatcher();
  watcher.start();
  calls.children[0].say('0\n0\n0\n');
  check('clear readings alone never fire a change', watcher.isOther() === false && calls.changes.length === 0);
}

/* settleTicks option: three clear readings. */
{
  const { watcher, calls } = makeWatcher({ settleTicks: 3 });
  watcher.start();
  const child = calls.children[0];
  child.say('1\n');
  child.say('0\n0\n');
  const stillOn = watcher.isOther() === true;
  child.say('0\n');
  check('settleTicks 3 needs three clear readings', stillOn && watcher.isOther() === false);
}

/* Process errors and exits clear the state; a late exit after stop is ignored. */
{
  const { watcher, calls } = makeWatcher();
  watcher.start();
  const child = calls.children[0];
  child.say('1\n');
  child.emit('error', new Error('spawn failed'));
  check('an error clears the state and the child', watcher.isOther() === false && watcher.isRunning() === false && calls.changes.join(',') === 'true,false');
  const restarted = watcher.start();
  const second = calls.children[1];
  second.say('1\n');
  second.emit('exit', 0);
  check('an exit clears the state and a restart works', restarted && watcher.isOther() === false && watcher.isRunning() === false && calls.changes.join(',') === 'true,false,true,false');
  watcher.start();
  const third = calls.children[2];
  third.say('1\n');
  watcher.stop();
  third.emit('exit', 1);
  check('stop kills the child and reports the change once', third.killed === true && watcher.isOther() === false && watcher.isRunning() === false && calls.changes.join(',') === 'true,false,true,false,true,false');
}

/* A spawn that throws is handled. */
{
  let changes = 0;
  const watcher = createFullscreenWatcher({ spawn: () => { throw new Error('boom'); }, platform: 'win32', appPid: 1, onChange: () => { changes += 1; } });
  check('a throwing spawn is handled', watcher.start() === false && watcher.isRunning() === false && changes === 0);
}

/* A callback that throws does not break the watcher. */
{
  const { watcher, calls } = makeWatcher({ onChange: () => { throw new Error('callback'); } });
  watcher.start();
  let threw = false;
  try {
    calls.children[0].say('1\n');
  } catch (err) {
    threw = true;
  }
  check('a throwing callback does not break the watcher', threw === false && watcher.isOther() === true);
}

let pass = 0;
results.forEach((r) => {
  if (r.ok) pass += 1;
  else console.log(`FAIL ${r.name}`, r.detail === undefined ? '' : JSON.stringify(r.detail));
});
console.log(`round223-fullscreen-test: ${pass}/${results.length} checks pass`);
if (pass !== results.length) process.exit(1);
