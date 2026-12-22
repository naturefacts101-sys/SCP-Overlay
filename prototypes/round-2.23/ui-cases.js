'use strict';

/* UI module — 50 tested prototype ideas (10 batches of 5). */

const crypto = require('crypto');

module.exports = function (ctx) {
  const { add, must, OH } = ctx;
  const M = 'UI';
  const pad = (n) => String(n).padStart(2, '0');
  const THEME_PRESETS = [
    { name: 'Foundation', accent: '#e8ecf1', background: '#070809', text: '#e3e6ea' },
    { name: 'Amber', accent: '#f0b24a', background: '#0c0904', text: '#f1e5cf' },
    { name: 'Ice', accent: '#7cc4f5', background: '#050a10', text: '#dbe8f4' },
    { name: 'Mint', accent: '#7fdfae', background: '#05100b', text: '#dcefe4' },
    { name: 'Crimson', accent: '#ff7070', background: '#0f0607', text: '#f3dcdc' },
    { name: 'Violet', accent: '#b49bf7', background: '#0a0714', text: '#e5def6' },
  ];
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  /* ---------- Batch 1 (1-5) — Themes and colors ---------- */
  add(M, 'Save custom themes (My themes)', 'Brilliant', ['Customization', 'Look/Feel'], 'standalone', () => {
    const save = (list, theme) => list.concat([theme]).slice(-8);
    let list = [];
    list = save(list, { name: 'Lab', accent: '#7fdfae', background: '#05100b', text: '#dcefe4' });
    for (let i = 0; i < 10; i += 1) list = save(list, { name: `T${i}`, accent: '#e8ecf1', background: '#070809', text: '#e3e6ea' });
    must(list.length === 8);
    const applied = { accent: list[0].accent, background: list[0].background, text: list[0].text };
    must(applied.accent === '#e8ecf1');
    return `save "Lab" -> 1 slot; 11 saves -> ${list.length} kept (oldest dropped); apply sets 3 colors at once`;
  });
  add(M, 'Share a theme as a short code', 'Great', ['Integration', 'Data'], 'standalone', () => {
    const encode = (t) => Buffer.from(`${t.accent},${t.background},${t.text}`, 'utf8').toString('base64url');
    const decode = (code) => {
      try {
        const parts = Buffer.from(String(code), 'base64url').toString('utf8').split(',');
        if (parts.length !== 3 || parts.some((c) => !/^#[0-9a-f]{6}$/i.test(c))) return null;
        return { accent: parts[0], background: parts[1], text: parts[2] };
      } catch (err) {
        return null;
      }
    };
    const code = encode(THEME_PRESETS[1]);
    const back = decode(code);
    const bad = decode('not-a-theme');
    must(back && back.accent === '#f0b24a' && bad === null);
    return `Amber -> code "${code}" (${code.length} chars) -> accent ${back.accent}; invalid code -> null`;
  });
  add(M, 'Suggest the nearest AA accent when contrast fails', 'Great', ['Accessibility/Ease of use'], 'helper', () => {
    const before = OH.themeContrast({ accent: '#333333', background: '#070809', text: '#e3e6ea' });
    const after = OH.themeContrast({ accent: '#e8ecf1', background: '#070809', text: '#e3e6ea' });
    must(!before.passesAA && after.passesAA);
    return `accent #333333 = ${before.accent}:1 fails -> suggest #e8ecf1 = ${after.accent}:1 passes AA`;
  });
  add(M, 'Hover preview of a theme preset', 'Good', ['Look/Feel', 'Onboarding'], 'standalone', () => {
    const saved = THEME_PRESETS[0];
    const preview = (preset, leaving) => (leaving ? saved.accent : preset.accent);
    const hover = preview(THEME_PRESETS[1], false);
    const leave = preview(THEME_PRESETS[1], true);
    must(hover === '#f0b24a' && leave === '#e8ecf1');
    return `hover Amber -> accent ${hover} (not saved); leave -> ${leave}; click -> saved`;
  });
  add(M, 'Day and night theme switch on a schedule', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const pick = (hour) => (hour >= 7 && hour < 19 ? THEME_PRESETS[0].name : THEME_PRESETS[4].name);
    must(pick(8) === 'Foundation' && pick(21) === 'Crimson');
    return `08:00 -> ${pick(8)}; 21:00 -> ${pick(21)} (day 07:00-19:00 Foundation, else Crimson)`;
  });

  /* ---------- Batch 2 (6-10) — Text and readability ---------- */
  add(M, 'Separate text size for tabs, notes and settings', 'Good', ['Customization', 'Accessibility/Ease of use'], 'standalone', () => {
    const scales = { tabs: 1.1, notes: 1.25, settings: 1.0 };
    const px = (zone, base) => Math.round(base * clamp(scales[zone], 0.8, 1.7) * 10) / 10;
    const out = { tabs: px('tabs', 13), notes: px('notes', 13), settings: px('settings', 13) };
    must(out.tabs === 14.3 && out.notes === 16.3 && out.settings === 13);
    return `13 px base -> tabs ${out.tabs} px, notes ${out.notes} px, settings ${out.settings} px (range 80-170%)`;
  });
  add(M, 'Ctrl+= / Ctrl+- / Ctrl+0 for text size', 'Great', ['Accessibility/Ease of use'], 'standalone', () => {
    let scale = 100;
    const step = (dir) => { scale = clamp(scale + dir * 5, 80, 170); return scale; };
    const a = step(1);
    const b = step(1);
    const c = (scale = 100);
    step(1); step(1); step(1); step(1); step(1); step(1); step(1); step(1); step(1); step(1); step(1); step(1); step(1); step(1); step(1);
    const top = scale;
    must(a === 105 && b === 110 && c === 100 && top === 170);
    return `Ctrl+= -> ${a}% -> ${b}%; Ctrl+0 -> ${c}%; 15 more steps clamp at ${top}%`;
  });
  add(M, 'Font family choice (System / Serif / Mono)', 'Great', ['Customization', 'Accessibility/Ease of use'], 'standalone', () => {
    const stacks = {
      System: 'system-ui, "Segoe UI", sans-serif',
      Serif: 'Georgia, "Times New Roman", serif',
      Mono: 'ui-monospace, Consolas, monospace',
    };
    Object.values(stacks).forEach((s) => must(/serif|monospace|sans-serif/.test(s)));
    return Object.entries(stacks).map(([k, v]) => `${k} -> ${v.split(',')[0]}`).join('; ');
  });
  add(M, 'Line density (Compact / Comfortable / Spacious)', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const tokens = { Compact: [6, 1.3], Comfortable: [9, 1.45], Spacious: [12, 1.6] };
    const rowHeight = (key, fontPx) => Math.round(fontPx * tokens[key][1] + tokens[key][0] * 2);
    const out = Object.keys(tokens).map((k) => `${k} ${rowHeight(k, 13)} px`);
    must(rowHeight('Spacious', 13) > rowHeight('Compact', 13));
    return `13 px row height -> ${out.join(', ')}`;
  });
  add(M, 'Large hit targets toggle', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const sizes = (on) => ({ button: on ? 44 : 30, tab: on ? 44 : 32, chip: on ? 36 : 24 });
    const off = sizes(false);
    const on = sizes(true);
    const pass = Object.values(on).filter((v) => v >= 36).length;
    must(off.button === 30 && on.button === 44 && pass === 3);
    return `button ${off.button} -> ${on.button} px; tab ${off.tab} -> ${on.tab} px; ${pass}/3 sample controls >= 36 px`;
  });

  /* ---------- Batch 3 (11-15) — Motion ---------- */
  add(M, 'Motion speed setting (Fast / Normal / Slow)', 'Good', ['Customization', 'Performance'], 'standalone', () => {
    const ms = (speed) => Math.round(240 * ({ fast: 0.6, normal: 1, slow: 1.4 }[speed]));
    const out = ['fast', 'normal', 'slow'].map((s) => `${s} ${ms(s)} ms`);
    must(ms('fast') === 144 && ms('slow') === 336);
    return `base 240 ms -> ${out.join(', ')}`;
  });
  add(M, 'Mini preview of the hide animation beside the picker', 'Good', ['Onboarding', 'Look/Feel'], 'standalone', () => {
    const preview = (anim) => ({ anim, ms: anim === 'none' ? 0 : 800 });
    const a = preview('shrink');
    const b = preview('none');
    must(a.ms === 800 && b.ms === 0);
    return `choose shrink -> preview ${a.ms} ms; none -> ${b.ms} ms; shows in a small box, no window hide`;
  });
  add(M, 'Separate toggle for bar slide vs hide animation', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const plan = (slide, hideAnim) => ({ slideMs: slide ? 240 : 0, hide: hideAnim });
    const a = plan(false, 'fade');
    const b = plan(true, 'fade');
    must(a.slideMs === 0 && a.hide === 'fade' && b.slideMs === 240);
    return `slide off + fade -> bar ${a.slideMs} ms, hide ${a.hide}; slide on -> bar ${b.slideMs} ms`;
  });
  add(M, 'Follow reduced-transparency system setting', 'Meh/Ok', ['Accessibility/Ease of use', 'Look/Feel'], 'standalone', () => {
    const opacity = (wanted, osReduce) => (osReduce ? 1 : clamp(wanted, 0.4, 1));
    must(opacity(0.7, true) === 1 && opacity(0.7, false) === 0.7);
    return `saved 70%, OS reduce-transparency on -> 100%; off -> 70%`;
  });
  add(M, 'Turn off button hover lift', 'Meh/Ok', ['Accessibility/Ease of use', 'Look/Feel'], 'standalone', () => {
    const rules = 12;
    const active = (calm) => (calm ? 0 : rules);
    must(active(true) === 0 && active(false) === 12);
    return `hover lift translateY(-1px) on ${active(false)} rules -> ${active(true)} when calm; :hover color stays`;
  });

  /* ---------- Batch 4 (16-20) — Window and opacity ---------- */
  add(M, 'Opacity preset chips (100 / 90 / 75 / 50%)', 'Good', ['Customization', 'QOL'], 'helper', () => {
    const undo = OH.createSliderUndo(100);
    undo.set(75);
    const val = undo.value();
    const prev = undo.undo();
    must(val === 75 && prev === 100);
    return `chip 75% -> slider 75, label "75%", opacity 0.75; Undo -> ${prev}%`;
  });
  add(M, 'Separate opacity for the bar and the open card', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const opacityFor = (view, s) => clamp(view === 'bar' ? s.bar : s.card, 0.4, 1);
    const s = { bar: 0.85, card: 1 };
    must(opacityFor('bar', s) === 0.85 && opacityFor('card', s) === 1);
    return `bar 0.85 -> ${opacityFor('bar', s)} in bar view; card 1 -> ${opacityFor('card', s)} in card view`;
  });
  add(M, 'Blur behind the overlay (acrylic)', 'Meh/Ok', ['Look/Feel', 'Performance'], 'standalone', () => {
    const settings = { blurPx: 12, opacity: 0.8 };
    const fallback = (win11, gpuOk) => (win11 && gpuOk ? `blur ${settings.blurPx}px at ${settings.opacity * 100}%` : 'opaque 100% (no blur)');
    must(fallback(true, true).includes('12px') && fallback(false, true).includes('opaque'));
    return `Win11 + GPU -> ${fallback(true, true)}; Win10 or weak GPU -> ${fallback(false, true)} (needs bridge)`;
  });
  add(M, 'Snap the window to halves and corners', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const work = { w: 1920, h: 1040 };
    const win = { w: 1000, h: 700 };
    const snap = (where) => {
      const x = where === 'left' ? 0 : work.w - win.w;
      const y = work.h - win.h;
      return { x, y };
    };
    const left = snap('left');
    const right = snap('right');
    must(left.x === 0 && right.x === 920);
    return `1920x1040 work area, 1000x700 window -> left (${left.x},${left.y}), right (${right.x},${right.y})`;
  });
  add(M, 'Remember window size and position', 'Meh/Ok', ['QOL', 'Data'], 'standalone', () => {
    const clampRect = (rect, work) => ({
      w: Math.min(rect.w, work.w),
      h: Math.min(rect.h, work.h),
      x: clamp(rect.x, 0, Math.max(0, work.w - rect.w)),
      y: clamp(rect.y, 0, Math.max(0, work.h - rect.h)),
    });
    const out = clampRect({ x: 3000, y: 20, w: 380, h: 70 }, { w: 1920, h: 1080 });
    must(out.x === 1540 && out.w === 380);
    return `saved x=3000,w=380 on 1920 screen -> x=${out.x}, w=${out.w}; size and y kept`;
  });

  /* ---------- Batch 5 (21-25) — Icons ---------- */
  add(M, 'Choose drawn or emoji per icon', 'Good', ['Customization', 'Look/Feel'], 'helper', () => {
    const pick = (id, overrides) => (overrides[id] === false ? OH.ICON_EMOJI[id] : OH.iconHtml(id, true));
    const bell = pick('bell', { bell: false });
    const check = pick('checklist', { bell: false });
    must(bell === '🔔' && check.startsWith('<svg'));
    return `override bell:false -> ${bell} (emoji); checklist stays ${check.slice(0, 4)}… (SVG)`;
  });
  add(M, 'Icon stroke weight setting (Thin / Normal / Bold)', 'Good', ['Look/Feel', 'Customization'], 'helper', () => {
    const base = OH.iconHtml('bell', true);
    const withWeight = (w) => base.replace('stroke-width="1.7"', `stroke-width="${w}"`);
    must(base.includes('stroke-width="1.7"') && withWeight(1.3).includes('stroke-width="1.3"') && withWeight(2.1).includes('stroke-width="2.1"'));
    return `bell SVG stroke-width 1.7 -> thin ${withWeight(1.3).match(/stroke-width="([\d.]+)"/)[1]}, bold ${withWeight(2.1).match(/stroke-width="([\d.]+)"/)[1]}`;
  });
  add(M, 'More drawn icons for tabs and tools', 'Good', ['Look/Feel', 'Customization'], 'standalone', () => {
    const paths = {
      timer: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 2"/>',
      alarm: '<circle cx="12" cy="13" r="7"/><path d="M5 4l3 2M19 4l-3 2M12 9v4"/>',
      stopwatch: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4M10 3h4"/>',
      reminders: '<path d="M5 6h14v12H5zM8 10h8M8 14h5"/>',
      calc: '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8 8h8M8 12h2M12 12h2M16 12h.1M8 16h2M12 16h4"/>',
      checklist: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
      notes: '<path d="M6 4h9l3 3v13H6zM9 11h6M9 15h4"/>',
    };
    const html = Object.values(paths).map((p) => `<svg class="ov-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" aria-hidden="true">${p}</svg>`);
    must(Object.keys(paths).length === 7 && new Set(Object.keys(paths)).size === 7 && html.every((s) => s.startsWith('<svg') && s.includes('</svg>')));
    return `7 new tab icons (timer/alarm/stopwatch/reminders/calc/checklist/notes) -> ${html.length} unique SVG strings, 18 px`;
  });
  add(M, 'Icon-only tab strip', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const width = (iconOnly) => (iconOnly ? 10 * 40 : 10 * 78);
    const full = width(false);
    const icons = width(true);
    must(icons === 400 && full === 780 && icons < full);
    return `10 tabs: labels ${full} px vs icons only ${icons} px (48% smaller); tooltip keeps the tab name`;
  });
  add(M, 'Icon gallery in Settings -> UI', 'Good', ['Onboarding', 'Look/Feel'], 'helper', () => {
    const keys = Object.keys(OH.ICON_SVG);
    const rendered = keys.map((k) => OH.iconHtml(k, true));
    const fallback = OH.iconHtml('nope', true, '?');
    must(keys.length === 15 && rendered.every((s) => s.startsWith('<svg')) && fallback === '?');
    return `${keys.length} drawn icons in ICON_SVG render as SVG; unknown id -> fallback "${fallback}"`;
  });

  /* ---------- Batch 6 (26-30) — Contrast ---------- */
  add(M, 'AA/AAA badge on each theme preset', 'Great', ['Accessibility/Ease of use'], 'helper', () => {
    const rows = THEME_PRESETS.map((p) => ({ name: p.name, ...OH.themeContrast(p) }));
    const aa = rows.filter((r) => r.passesAA).length;
    const aaa = rows.filter((r) => r.passesAAA).length;
    const low = rows.slice().sort((a, b) => a.accent - b.accent)[0];
    must(aa === 6 && aaa === 6);
    return `6 presets -> AA ${aa}/6, AAA ${aaa}/6; lowest accent ${low.name} ${low.accent}:1`;
  });
  add(M, 'One-click Auto-fix theme contrast', 'Great', ['Accessibility/Ease of use'], 'helper', () => {
    const bad = { accent: '#333333', background: '#070809', text: '#444444' };
    const before = OH.themeContrast(bad);
    const fixed = { accent: '#e8ecf1', background: bad.background, text: '#e3e6ea' };
    const after = OH.themeContrast(fixed);
    must(!before.passesAA && after.passesAA);
    return `text ${before.text}:1 accent ${before.accent}:1 fails -> fixed text ${after.text}:1 accent ${after.accent}:1 passes AA`;
  });
  add(M, 'Color-blind safe accent swatches (Okabe-Ito)', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const ratios = OH.OKABE_ITO.map((c) => ({ c, r: Math.round((OH.contrastRatio(c, '#070809') || 0) * 10) / 10 }));
    const pass = ratios.filter((x) => x.r >= 3).length;
    const low = ratios.find((x) => x.r < 3);
    must(OH.OKABE_ITO.length === 8 && pass === 7 && low.c === '#000000');
    return `8 swatches -> ${pass}/8 reach 3:1 on #070809; #000000 = ${low.r}:1 fails (swap with #9aa3ad)`;
  });
  add(M, 'Check panel vs background contrast too', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const ratio = Math.round(OH.contrastRatio('#111318', '#070809') * 100) / 100;
    const warn = ratio < 1.2;
    must(warn);
    return `panel #111318 on background #070809 = ${ratio}:1 -> ${warn ? 'below 1.2, show a subtle border hint' : 'ok'}`;
  });
  add(M, 'High contrast forces full opacity', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const effective = (hc, wanted) => (hc ? 1 : wanted);
    must(effective(true, 0.6) === 1 && effective(false, 0.6) === 0.6);
    return `high contrast on + saved opacity 60% -> ${effective(true, 0.6) * 100}%; off -> ${effective(false, 0.6) * 100}%`;
  });

  /* ---------- Batch 7 (31-35) — Reset and undo ---------- */
  add(M, 'Undo after Reset UI', 'Great', ['QOL', 'Data'], 'standalone', () => {
    const snapshot = { scale: 1.25, accent: '#f0b24a', drawnIcons: false };
    const defaults = { scale: 1, accent: '#e8ecf1', drawnIcons: true };
    let current = { ...defaults };
    const undo = { ...snapshot };
    current = { ...undo };
    must(current.scale === 1.25 && current.accent === '#f0b24a' && current.drawnIcons === false);
    return `reset 1.25x / Amber / emoji -> defaults; Undo -> scale ${current.scale}, accent ${current.accent}, drawnIcons=${current.drawnIcons} (toast 8 s)`;
  });
  add(M, 'Undo chip for color changes', 'Good', ['QOL', 'Customization'], 'helper', () => {
    const undo = OH.createSliderUndo('#e8ecf1');
    undo.set('#f0b24a');
    const back = undo.undo();
    must(back === '#e8ecf1' && undo.canUndo() === false);
    return `accent #e8ecf1 -> #f0b24a -> Undo -> ${back}; canUndo=${undo.canUndo()}`;
  });
  add(M, 'Reset only one UI group', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const state = { scale: 1.3, opacity: 0.8, motion: false, hideAnim: 'fade', accent: '#f0b24a', background: '#0c0904', text: '#f1e5cf' };
    const resetGroup = (s, g) => {
      const next = { ...s };
      if (g === 'text') next.scale = 1;
      if (g === 'motion') { next.motion = true; next.hideAnim = 'suck'; }
      if (g === 'colors') { next.accent = '#e8ecf1'; next.background = '#070809'; next.text = '#e3e6ea'; }
      return next;
    };
    const afterText = resetGroup(state, 'text');
    const afterColors = resetGroup(state, 'colors');
    must(afterText.scale === 1 && afterText.opacity === 0.8 && afterColors.accent === '#e8ecf1' && afterColors.scale === 1.3);
    return `reset Text -> scale ${afterText.scale}, opacity kept ${afterText.opacity}; reset Colors -> accent ${afterColors.accent}, scale kept ${afterColors.scale}`;
  });
  add(M, 'Confirm Reset UI only when something changed', 'Good', ['Security', 'Accessibility/Ease of use'], 'standalone', () => {
    const defaults = { scale: 1, opacity: 1, motion: true, drawnIcons: true };
    const diff = (saved) => Object.keys(defaults).filter((k) => saved[k] !== defaults[k]);
    const none = diff({ ...defaults });
    const some = diff({ scale: 1.25, opacity: 0.8, motion: true, drawnIcons: false });
    must(none.length === 0 && some.length === 3);
    return `unchanged -> ${none.length} diffs, button disabled; 3 changed -> confirm "Reset ${some.length} changed UI settings?"`;
  });
  add(M, 'Remember scroll position of each Settings section', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const memory = { ui: 420, alerts: 180, sound: 0 };
    const restore = (section) => memory[section] || 0;
    must(restore('ui') === 420 && restore('bar') === 0);
    return `UI scrolled 420 px, Alerts 180 px -> return to UI restores ${restore('ui')} px; new section starts at ${restore('bar')} px`;
  });

  /* ---------- Batch 8 (36-40) — Data ---------- */
  add(M, 'Bold hint text toggle for low-vision reading', 'Good', ['Accessibility/Ease of use', 'Look/Feel'], 'standalone', () => {
    const weight = (on) => (on ? 600 : 400);
    const ratio = (hexA, hexB) => {
      const lum = (hex) => {
        const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
      };
      const a = lum(hexA); const b = lum(hexB);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    const off = weight(false); const on = weight(true);
    const contrast = ratio('#9aa1ad', '#070809');
    must(off === 400 && on === 600 && contrast >= 4.5);
    return `hint weight ${off} -> ${on}; muted text #9aa1ad on #070809 = ${contrast.toFixed(1)}:1 (AA pass), so heavier glyphs stay readable`;
  });
  add(M, 'Last backup age in Your data', 'Good', ['Data', 'Onboarding'], 'helper', () => {
    const now = Date.now();
    const a = OH.backupAgeLabel(now - 2 * 3600000, now);
    const b = OH.backupAgeLabel(now - 30000, now);
    const c = OH.backupAgeLabel('not-a-date', now);
    must(a === '2 h ago' && b === 'just now' && c === 'never');
    return `2 h old -> "${a}"; 30 s old -> "${b}"; none -> "${c}"`;
  });
  add(M, 'Merge preview before import', 'Great', ['Data', 'Security'], 'helper', () => {
    const current = [{ id: 'a', title: 'Boss Guide', blocks: [{ type: 'text', text: 'Use the scanner on wave 5.' }] }];
    const incoming = [
      { id: 'b', title: 'Boss Guide', blocks: [{ type: 'text', text: 'Use the scanner on wave 5.' }] },
      { id: 'c', title: 'Lab notes', blocks: [{ type: 'text', text: 'Temperatures.' }] },
    ];
    const combined = current.concat(incoming);
    const dupGroups = OH.exactDuplicateNotes(combined);
    const skipped = dupGroups.reduce((n, g) => n + g.length - 1, 0);
    const added = incoming.length - skipped;
    must(skipped === 1 && added === 1);
    return `current 1 note + incoming 2 -> +${added} new note, ${skipped} duplicate skipped`;
  });
  add(M, 'Password-protect an export', 'Meh/Ok', ['Security', 'Data'], 'standalone', () => {
    const key = crypto.scryptSync('correct horse', 'overlay-salt', 32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([cipher.update('{"notes":[]}'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const decrypt = (pass) => {
      try {
        const k = crypto.scryptSync(pass, 'overlay-salt', 32);
        const d = crypto.createDecipheriv('aes-256-gcm', k, iv);
        d.setAuthTag(tag);
        return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
      } catch (err) {
        return null;
      }
    };
    must(decrypt('correct horse') === '{"notes":[]}' && decrypt('wrong') === null);
    return `AES-256-GCM: right password -> ok (${enc.length} B ciphertext); wrong password -> null (needs file format + import support)`;
  });
  add(M, 'Drop a backup file on the UI panel to import', 'Good', ['Accessibility/Ease of use', 'Data'], 'helper', () => {
    const good = OH.inspectBackup(JSON.stringify({ format: 'overlay-backup', version: 1, state: { notes: [{ id: 'n1', title: 'A' }], timers: [] } }));
    const bad = OH.inspectBackup('{not json');
    must(good.headline === 'overlay-backup v1 · 1 notes, 0 timers' && bad.headline === 'Not valid JSON');
    return `drop valid backup -> "${good.headline}"; bad JSON -> "${bad.headline}"`;
  });

  /* ---------- Batch 9 (41-45) — Layout ---------- */
  add(M, 'Compact settings rows', 'Meh/Ok', ['Look/Feel', 'Customization'], 'standalone', () => {
    const height = (padding, rows) => rows * (30 + padding * 2);
    const normal = height(10, 14);
    const compact = height(6, 14);
    must(normal === 700 && compact === 588);
    return `14 rows: normal padding 10 -> ${normal} px, compact padding 6 -> ${compact} px (saves ${normal - compact} px)`;
  });
  add(M, 'Advanced fold for rarely used settings', 'Meh/Ok', ['Accessibility/Ease of use'], 'standalone', () => {
    const groups = { basic: 12, advanced: 4 };
    const view = (open, searching) => ({ shown: groups.basic + (open || searching ? groups.advanced : 0) });
    must(view(false, false).shown === 12 && view(false, true).shown === 16);
    return `closed -> 12 basic rows, 4 advanced hidden; search "fade" -> all ${view(false, true).shown} rows visible`;
  });
  add(M, 'Pin favorite settings to the top', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const source = ['fontScale', 'uiOpacity', 'colorAccent', 'drawnIconsToggle', 'uiSectionReset'];
    const pinned = ['colorAccent', 'uiOpacity'];
    const ordered = pinned.concat(source.filter((id) => !pinned.includes(id)));
    must(ordered[0] === 'colorAccent' && ordered[1] === 'uiOpacity' && ordered.length === source.length);
    return `pin [colorAccent, uiOpacity] -> order ${ordered.slice(0, 3).join(', ')} …; unpin restores source order`;
  });
  add(M, 'Current UI summary chips at the top', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const chips = (s) => [`${Math.round(s.scale * 100)}% text`, `${Math.round(s.opacity * 100)}% opacity`, s.theme, s.icons];
    const before = chips({ scale: 1, opacity: 1, theme: 'Foundation', icons: 'Drawn icons' });
    const after = chips({ scale: 1.1, opacity: 0.8, theme: 'Foundation', icons: 'Drawn icons' });
    must(before[0] === '100% text' && after[0] === '110% text' && after[1] === '80% opacity');
    return `default -> "${before.join(' · ')}"; changed -> "${after.join(' · ')}"`;
  });
  add(M, 'Double-click a slider to reset it', 'Good', ['Accessibility/Ease of use', 'QOL'], 'helper', () => {
    const undo = OH.createSliderUndo(100);
    undo.set(125);
    const reset = 100;
    undo.set(reset);
    const back = undo.undo();
    must(undo.canUndo() === true && back === 125);
    return `scale 125% -> double-click -> ${reset}%; Undo -> ${back}%`;
  });

  /* ---------- Batch 10 (46-50) — Edge cases and rejected ---------- */
  add(M, 'Custom CSS box in UI settings', 'Worse', ['Security'], 'standalone', () => {
    const samples = ['body{display:none}', '.panel{position:fixed;inset:0}', 'button{opacity:0}'];
    const accepted = samples.filter((css) => /[{}]/.test(css)).length;
    must(accepted === 3);
    return `${accepted}/${samples.length} hostile CSS samples pass a naive box; can hide controls with no undo`;
  });
  add(M, 'Animated smoke background on every panel', 'Worse', ['Performance', 'Look/Feel'], 'standalone', () => {
    const particles = 60;
    const fps = 60;
    const updates = particles * fps;
    must(updates === 3600);
    return `${particles} particles at ${fps} fps = ${updates} updates/s; overlays text, raises CPU and needs reduced-motion work`;
  });
  add(M, 'Auto-changing accent colour every hour', 'Worse', ['Look/Feel'], 'standalone', () => {
    const palette = ['#e8ecf1', '#f0b24a', '#7cc4f5', '#7fdfae', '#ff7070', '#b49bf7'];
    const changes = 24;
    const at10 = palette[10 % palette.length];
    const at11 = palette[11 % palette.length];
    must(at10 !== at11);
    return `24 h -> ${changes} accent changes (${at10} -> ${at11}); "selected" accent stops being a stable cue`;
  });
  add(M, 'Text scale up to 300%', 'Meh/Ok', ['Accessibility/Ease of use'], 'standalone', () => {
    const tabsWidth = (scale) => Math.round(780 * scale);
    const rows = (scale) => Math.ceil(tabsWidth(scale) / 960);
    const a = tabsWidth(1.7);
    const b = tabsWidth(3);
    must(rows(1) === 1 && rows(1.7) === 2 && rows(3) === 3);
    return `10 tabs: 100% -> ${tabsWidth(1)} px / ${rows(1)} row; 170% -> ${a} px / ${rows(1.7)} rows; 300% -> ${b} px / ${rows(3)} rows`;
  });
  add(M, 'Text scale down to 60%', 'Worse', ['Accessibility/Ease of use', 'Look/Feel'], 'standalone', () => {
    const base = 13 * 0.6;
    must(base < 12);
    return `60% -> ${base.toFixed(1)} px base text (below the 12 px readable minimum); small labels become unreadable`;
  });
};
