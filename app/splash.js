'use strict';

/* Splash progress bar. The main process calls window.splashFinish() when the
   overlay window is ready; the bar then fills and the window fades out. */
(() => {
  const fill = document.getElementById('splashFill');
  const status = document.getElementById('splashStatus');
  const bar = document.querySelector('.splash-bar');
  const card = document.querySelector('.splash');
  const started = performance.now();
  const target = 86;
  let finished = false;
  let raf = 0;

  const setProgress = (value) => {
    const v = Math.max(0, Math.min(100, value));
    if (fill) fill.style.width = `${v}%`;
    if (bar) bar.setAttribute('aria-valuenow', String(Math.round(v)));
  };
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const step = (now) => {
    if (finished) return;
    const t = Math.min(1, (now - started) / 650);
    setProgress(target * ease(t));
    if (t < 1) raf = requestAnimationFrame(step);
  };
  const reduceMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) setProgress(target);
  else raf = requestAnimationFrame(step);

  window.splashFinish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    setProgress(100);
    if (status) status.textContent = 'Ready';
    if (card) card.classList.add('done');
  };

  /* Standalone preview: finish on its own when no main process calls it. */
  const inElectron = /Electron/i.test(navigator.userAgent || '');
  if (!inElectron) setTimeout(() => window.splashFinish(), 1300);
})();
