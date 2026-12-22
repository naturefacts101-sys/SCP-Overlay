'use strict';

/* Another app in fullscreen (Windows only, best effort).
   A small PowerShell loop prints 1 when the foreground window covers the whole
   monitor of its display and 0 when it does not. Only real fullscreen windows
   count: our own windows, the shell and maximized windows (File Explorer, a
   browser, ...) never do. A maximized window on a monitor without a taskbar
   covers the monitor rect too, so the window style is checked: a maximized
   window has WS_MAXIMIZE, a fullscreen window usually does not. (A few apps,
   such as some UWP video players and borderless games, keep WS_MAXIMIZE when
   they go fullscreen; those are not detected.)

   The watcher keeps its own state. It needs two "0" readings in a row before
   it reports that the fullscreen app ended, so a short menu or dialog over a
   fullscreen app does not count as the end. */

const WIN32_MAXIMIZE = 0x01000000;
const SHELL_CLASSES = ['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'Windows.UI.Core.CoreWindow', 'MultitaskingViewFrame'];

function buildScript(appPid) {
  const pid = Math.max(1, Math.floor(Number(appPid) || process.pid));
  const shellTest = SHELL_CLASSES.map((name) => `c == "${name}"`).join(' || ');
  return [
    'Add-Type @"',
    'using System;',
    'using System.Runtime.InteropServices;',
    'using System.Text;',
    'public class OvFullscreen {',
    '  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }',
    '  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }',
    '  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
    '  [DllImport("user32.dll")] public static extern IntPtr GetDesktopWindow();',
    '  [DllImport("user32.dll")] public static extern IntPtr GetShellWindow();',
    '  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT r);',
    '  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr hWnd, uint flags);',
    '  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr hMon, ref MONITORINFO mi);',
    '  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);',
    '  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetClassName(IntPtr hWnd, StringBuilder name, int max);',
    '  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int index);',
    '  public static int Check(uint appPid) {',
    '    IntPtr h = GetForegroundWindow();',
    '    if (h == IntPtr.Zero || h == GetDesktopWindow() || h == GetShellWindow()) return 0;',
    '    uint pid; GetWindowThreadProcessId(h, out pid);',
    '    if (pid == appPid) return 0;',
    '    StringBuilder name = new StringBuilder(64);',
    '    if (GetClassName(h, name, name.Capacity) > 0) {',
    '      string c = name.ToString();',
    `      if (${shellTest}) return 0;`,
    '    }',
    '    /* Maximized windows (File Explorer, a browser, ...) are not fullscreen apps. */',
    `    if ((GetWindowLong(h, -16) & 0x${WIN32_MAXIMIZE.toString(16)}) != 0) return 0;`,
    '    RECT r; if (!GetWindowRect(h, out r)) return 0;',
    '    IntPtr mon = MonitorFromWindow(h, 2);',
    '    MONITORINFO mi = new MONITORINFO();',
    '    mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));',
    '    if (!GetMonitorInfo(mon, ref mi)) return 0;',
    '    RECT m = mi.rcMonitor;',
    '    return (r.Left <= m.Left && r.Top <= m.Top && r.Right >= m.Right && r.Bottom >= m.Bottom) ? 1 : 0;',
    '  }',
    '}',
    '"@',
    `while ($true) { [Console]::Out.WriteLine([OvFullscreen]::Check(${pid})); [Console]::Out.Flush(); Start-Sleep -Milliseconds 1000 }`,
  ].join('\n');
}

function createFullscreenWatcher(deps) {
  const opts = deps && typeof deps === 'object' ? deps : {};
  const spawnFn = typeof opts.spawn === 'function' ? opts.spawn : null;
  const platform = opts.platform || process.platform;
  const appPid = Number.isFinite(Number(opts.appPid)) ? Math.round(Number(opts.appPid)) : process.pid;
  const settleTicks = Math.max(1, Math.round(Number(opts.settleTicks) || 2));
  const onChange = typeof opts.onChange === 'function' ? opts.onChange : () => {};
  let child = null;
  let other = false;
  let zeros = 0;

  function setOther(next) {
    const value = Boolean(next);
    if (value === other) return;
    other = value;
    try {
      onChange(other);
    } catch (err) {
      /* the callback must never stop the watcher */
    }
  }

  function handleLine(raw) {
    const value = String(raw == null ? '' : raw).trim();
    if (value === '1') {
      zeros = 0;
      setOther(true);
    } else if (value === '0') {
      /* A short menu or dialog over the fullscreen app prints a 0 or two:
         only a run of clear readings ends the state, so pollAuto restores
         the overlay only when the fullscreen app is really gone. */
      zeros += 1;
      if (other && zeros >= settleTicks) setOther(false);
    }
  }

  function start() {
    if (child || platform !== 'win32' || !spawnFn) return false;
    const script = buildScript(appPid);
    let proc = null;
    try {
      proc = spawnFn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
    } catch (err) {
      proc = null;
    }
    if (!proc) {
      zeros = 0;
      setOther(false);
      return false;
    }
    child = proc;
    zeros = 0;
    let buf = '';
    if (proc.stdout && typeof proc.stdout.on === 'function') {
      proc.stdout.on('data', (chunk) => {
        if (child !== proc) return;
        buf += String(chunk || '');
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() || '';
        lines.forEach(handleLine);
      });
    }
    const finish = () => {
      if (child !== proc) return;
      child = null;
      zeros = 0;
      setOther(false);
    };
    if (typeof proc.on === 'function') {
      proc.on('error', finish);
      proc.on('exit', finish);
    }
    return true;
  }

  function stop() {
    const proc = child;
    child = null;
    zeros = 0;
    if (proc) {
      try {
        proc.kill();
      } catch (err) {
        /* already gone */
      }
    }
    setOther(false);
  }

  return {
    start,
    stop,
    isOther: () => other,
    isRunning: () => Boolean(child),
  };
}

module.exports = {
  createFullscreenWatcher,
  buildScript,
  SHELL_CLASSES,
  WIN32_MAXIMIZE,
};
