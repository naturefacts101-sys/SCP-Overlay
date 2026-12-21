'use strict';

/* Experimental "Obsidian-style" live preview test.
   Every line is rendered, including the line you edit. Inside the active
   line, only the token that touches the cursor shows its raw marks; all
   other tokens stay formatted. This is a separate test dialog, not the
   default Notes editor style. */

(function (root) {
  const MD = root.NotesMd;
  const esc = (value) =>
    String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  const SAMPLE = [
    '# Obsidian-style preview test',
    'This line has **bold**, *italic* and ==yellow|a highlighter box==.',
    'More colours: ==green|green==, ==blue|blue==, ==pink|pink==, ==orange|orange==.',
    'A link: [web link](https://example.com "brave") and some `inline code`.',
    '## How it works',
    'Click a line to edit it. Marks hide until the cursor touches that token.',
    '- A list line with **bold text**',
    '- A line with ==blue|a blue box==',
    '1. Ordered item',
    'Plain text stays plain. Type **marks** or ==green|boxes== and watch them fold.',
  ];

  const PATTERNS = [
    (raw, i, rest) => {
      const m = /^(#{1,6}\s+)/.exec(rest);
      return m ? { kind: 'hmark', len: m[0].length, text: m[0] } : null;
    },
    (raw, i, rest) => {
      const m = /^==(?:(yellow|green|blue|pink|orange)\|)?([^=\n]+)==/.exec(rest);
      return m ? { kind: 'highlight', len: m[0].length, color: m[1] || 'yellow', text: m[2] } : null;
    },
    (raw, i, rest) => {
      const m = /^\*\*([^*\n]+)\*\*/.exec(rest);
      return m ? { kind: 'bold', len: m[0].length, text: m[1] } : null;
    },
    (raw, i, rest) => {
      const m = /^~~([^~\n]+)~~/.exec(rest);
      return m ? { kind: 'strike', len: m[0].length, text: m[1] } : null;
    },
    (raw, i, rest) => {
      const m = /^\*([^*\n]+)\*/.exec(rest);
      return m ? { kind: 'italic', len: m[0].length, text: m[1] } : null;
    },
    (raw, i, rest) => {
      const m = /^_([^_\n]+)_/.exec(rest);
      return m ? { kind: 'italic', len: m[0].length, text: m[1] } : null;
    },
    (raw, i, rest) => {
      const m = /^`([^`\n]+)`/.exec(rest);
      return m ? { kind: 'code', len: m[0].length, text: m[1] } : null;
    },
    (raw, i, rest) => {
      const m = /^\[([^\]\n]+)\]\(([^)\s]+)(?:\s+"([^"\n]*)")?\)/.exec(rest);
      return m ? { kind: 'link', len: m[0].length, label: m[1], url: m[2], title: m[3] || '' } : null;
    },
  ];

  function tokenize(raw) {
    if (!raw) return [{ kind: 'plain', start: 0, end: 0, raw: '' }];
    const tokens = [];
    let i = 0;
    while (i < raw.length) {
      const rest = raw.slice(i);
      let found = null;
      for (const match of PATTERNS) {
        found = match(raw, i, rest);
        if (found) break;
      }
      if (found) {
        tokens.push({ kind: found.kind, start: i, end: i + found.len, raw: raw.slice(i, i + found.len), ...found });
        i += found.len;
        continue;
      }
      const last = tokens[tokens.length - 1];
      if (last && last.kind === 'plain') {
        last.raw += raw.charAt(i);
        last.end = i + 1;
      } else {
        tokens.push({ kind: 'plain', start: i, end: i + 1, raw: raw.charAt(i) });
      }
      i += 1;
    }
    return tokens;
  }

  function tokenDisplay(tok) {
    if (tok.kind === 'hmark') return '';
    if (tok.kind === 'highlight') return `<mark class="hl hl-${esc(tok.color)}">${esc(tok.text)}</mark>`;
    if (tok.kind === 'bold') return `<strong>${esc(tok.text)}</strong>`;
    if (tok.kind === 'strike') return `<del>${esc(tok.text)}</del>`;
    if (tok.kind === 'italic') return `<em>${esc(tok.text)}</em>`;
    if (tok.kind === 'code') return `<code class="md-code-inline">${esc(tok.text)}</code>`;
    if (tok.kind === 'link') {
      const browser = MD && MD.browserKey ? MD.browserKey(tok.title) : '';
      return `<a href="#" class="nt-link nt-link-ext" data-href="${esc(tok.url)}" data-browser="${esc(browser)}" title="${esc(tok.url)}">${esc(tok.label)}</a>`;
    }
    return `<span class="nl-plain">${esc(tok.raw)}</span>`;
  }

  /* Token coverage for one line: how many tokens and which kinds appear. */
  function tokenSummary(raw) {
    const tokens = tokenize(raw).filter((tok) => !(tok.kind === 'plain' && !tok.raw));
    const kinds = [];
    tokens.forEach((tok) => {
      if (!kinds.includes(tok.kind)) kinds.push(tok.kind);
    });
    return { count: tokens.length, kinds };
  }

  function summaryText(summary) {
    const s = summary && typeof summary === 'object' ? summary : { count: 0, kinds: [] };
    const count = Math.max(0, Math.floor(Number(s.count) || 0));
    const kinds = Array.isArray(s.kinds) ? s.kinds : [];
    return `${count} ${count === 1 ? 'token' : 'tokens'}${kinds.length ? `: ${kinds.join(', ')}` : ''}`;
  }

  function mount(host, options) {
    const opts = options && typeof options === 'object' ? options : {};
    let lines = SAMPLE.slice();
    let activeLine = -1;
    let caret = 0;

    host.innerHTML = `
      <div class="nl-wrap">
        <div class="nl-head">
          <div class="nl-title">Obsidian-style preview test</div>
          <div class="nl-sub">Experimental. Lines stay formatted while you edit; only the token at the cursor shows its marks.</div>
        </div>
        <div class="nl-lines" data-role="nlLines" aria-label="Preview test editor"></div>
        <div class="nl-foot">
          <span class="nl-tokens" data-role="nlTokens" aria-live="polite"></span>
          <button class="btn slim" type="button" data-nl="copyHtml" title="Copy the rendered preview as HTML">Copy HTML</button>
          <button class="btn slim" type="button" data-nl="toNote" title="Make a new note from these lines">Save as note</button>
          <button class="btn slim" type="button" data-nl="reset">Reset sample</button>
          <button class="btn slim" type="button" data-nl="close">Close</button>
        </div>
      </div>`;

    const wrap = host.querySelector('.nl-wrap');
    const linesEl = host.querySelector('[data-role="nlLines"]');

    function focusInput() {
      const input = linesEl.querySelector('.nl-input');
      if (!input) return;
      const start = Number(input.dataset.start) || 0;
      const pos = Math.max(0, Math.min(input.value.length, caret - start));
      try {
        input.focus({ preventScroll: true });
        input.setSelectionRange(pos, pos);
      } catch (err) {
        /* focus is optional */
      }
    }

    function render() {
      const parts = [];
      lines.forEach((line, index) => {
        if (index !== activeLine) {
          const body = MD ? MD.renderLine(line, {}) : esc(line);
          parts.push(`<div class="nl-line" data-line="${index}">${body || '<span class="nl-blank">&#8203;</span>'}</div>`);
          return;
        }
        const tokens = tokenize(line);
        let html = '';
        let inputMade = false;
        tokens.forEach((tok) => {
          const hit = caret >= tok.start && caret <= tok.end;
          if (hit) {
            inputMade = true;
            const width = Math.max(1, tok.raw.length);
            html += `<input class="nl-input" type="text" spellcheck="false" autocomplete="off" data-start="${tok.start}" data-end="${tok.end}" value="${esc(tok.raw)}" size="${width}" style="width:${width}ch" aria-label="Line text" />`;
          } else {
            const shown = tokenDisplay(tok);
            if (shown) html += shown.replace('>', ` data-tok="${tok.start}" data-tokend="${tok.end}">`);
          }
        });
        if (!inputMade) {
          html += `<input class="nl-input" type="text" spellcheck="false" autocomplete="off" data-start="${line.length}" data-end="${line.length}" value="" size="1" style="width:1ch" aria-label="Line text" />`;
        }
        parts.push(`<div class="nl-line nl-active" data-line="${index}">${html}</div>`);
      });
      linesEl.innerHTML = parts.join('');
      const tokEl = host.querySelector('[data-role="nlTokens"]');
      if (tokEl) tokEl.textContent = activeLine >= 0 ? summaryText(tokenSummary(lines[activeLine] || '')) : '';
      if (activeLine >= 0) focusInput();
    }

    function activate(index, at) {
      if (index < 0 || index >= lines.length) return;
      activeLine = index;
      caret = at === undefined || at === null ? lines[index].length : Math.max(0, Math.min(lines[index].length, at));
      render();
    }

    function currentInput() {
      return linesEl.querySelector('.nl-input');
    }

    linesEl.addEventListener('input', (event) => {
      const input = event.target.closest && event.target.closest('.nl-input');
      if (!input || activeLine < 0) return;
      const start = Number(input.dataset.start) || 0;
      const end = Number(input.dataset.end) || start;
      const raw = lines[activeLine];
      lines[activeLine] = raw.slice(0, start) + input.value + raw.slice(end);
      caret = start + (input.selectionStart == null ? input.value.length : input.selectionStart);
      render();
    });

    linesEl.addEventListener('keydown', (event) => {
      const input = event.target.closest && event.target.closest('.nl-input');
      if (!input || activeLine < 0) return;
      const raw = lines[activeLine];
      if (event.key === 'Enter') {
        event.preventDefault();
        const pos = input.selectionStart == null ? raw.length : input.selectionStart + (Number(input.dataset.start) || 0);
        const before = raw.slice(0, pos);
        const after = raw.slice(pos);
        lines.splice(activeLine, 1, before, after);
        activeLine += 1;
        caret = 0;
        render();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        activeLine = -1;
        render();
      } else if (event.key === 'Backspace' && input.selectionStart === 0 && input.selectionEnd === 0) {
        const tokenStart = Number(input.dataset.start) || 0;
        if (tokenStart === 0 && activeLine > 0) {
          event.preventDefault();
          const joinAt = lines[activeLine - 1].length;
          lines[activeLine - 1] += raw;
          lines.splice(activeLine, 1);
          activeLine -= 1;
          caret = joinAt;
          render();
        }
      } else if (event.key === 'Delete' && input.selectionStart === input.value.length && input.selectionEnd === input.value.length) {
        const tokenEnd = Number(input.dataset.end) || 0;
        if (tokenEnd === raw.length && activeLine < lines.length - 1) {
          event.preventDefault();
          lines[activeLine] += lines[activeLine + 1];
          lines.splice(activeLine + 1, 1);
          render();
        }
      }
    });

    linesEl.addEventListener('click', (event) => {
      const lineEl = event.target.closest && event.target.closest('.nl-line');
      if (!lineEl) return;
      const index = Number(lineEl.dataset.line);
      if (index !== activeLine) {
        activate(index, lines[index].length);
        return;
      }
      const tokEl = event.target.closest && event.target.closest('[data-tok]');
      if (tokEl) {
        caret = Number(tokEl.dataset.tokend) || caret;
        render();
        return;
      }
      if (event.target.closest && event.target.closest('.nl-input')) return;
      render();
    });

    wrap.addEventListener('mousedown', (event) => {
      if (event.target.closest && event.target.closest('.nl-input, .nl-line, [data-nl]')) return;
      if (activeLine >= 0) {
        activeLine = -1;
        render();
      }
    });

    const flash = (btn, text) => {
      if (!btn) return;
      if (!btn.dataset.label) btn.dataset.label = btn.textContent;
      btn.textContent = text;
      clearTimeout(btn._nlTimer);
      btn._nlTimer = setTimeout(() => {
        if (btn.isConnected) btn.textContent = btn.dataset.label;
      }, 1200);
    };
    host.querySelector('[data-nl="copyHtml"]').addEventListener('click', async (event) => {
      const btn = event.currentTarget;
      const html = lines.map((line) => (MD ? MD.renderLine(line, {}) : esc(line))).join('\n');
      let ok = false;
      try {
        if (typeof root.copyNoteText === 'function') ok = await root.copyNoteText(html);
        else if (root.navigator && root.navigator.clipboard) {
          await root.navigator.clipboard.writeText(html);
          ok = true;
        }
      } catch (err) {
        ok = false;
      }
      flash(btn, ok ? 'Copied' : 'Could not copy');
    });
    const toNoteBtn = host.querySelector('[data-nl="toNote"]');
    if (typeof root.createNote !== 'function') toNoteBtn.hidden = true;
    toNoteBtn.addEventListener('click', () => {
      if (typeof root.createNote !== 'function') return;
      const text = lines.join('\n').slice(0, 10000);
      const note = root.createNote(null);
      if (!note) return;
      if (Array.isArray(note.blocks) && note.blocks[0] && note.blocks[0].type === 'text') note.blocks[0].text = text;
      if (typeof root.noteTouch === 'function') root.noteTouch(note);
      if (typeof root.renderNotes === 'function') root.renderNotes();
      if (typeof opts.onClose === 'function') opts.onClose();
    });
    host.querySelector('[data-nl="reset"]').addEventListener('click', () => {
      lines = SAMPLE.slice();
      activeLine = -1;
      caret = 0;
      render();
    });
    host.querySelector('[data-nl="close"]').addEventListener('click', () => {
      if (typeof opts.onClose === 'function') opts.onClose();
    });

    render();
    return { destroy() {} };
  }

  root.NotesLab = { mount, tokenize, tokenSummary, summaryText, SAMPLE };
})(typeof window !== 'undefined' ? window : globalThis);
