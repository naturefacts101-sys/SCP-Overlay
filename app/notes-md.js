'use strict';

/* Markdown engine for Notes. No dependencies.
   Covers headings, bold, italic, strike, inline code, fenced code, quotes,
   lists (nested and task lists), tables, links, internal links, highlights
   (==text== or ==color|text==) and optional raw HTML with a strict cleaner. */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NotesMd = api;
})(typeof window !== 'undefined' ? window : null, function () {
  const HIGHLIGHTS = ['yellow', 'green', 'blue', 'pink', 'orange'];
  const BROWSER_KEYS = ['default', 'edge', 'brave', 'chrome', 'firefox'];
  const TAB_IDS = ['timer', 'alarm', 'stopwatch', 'reminders', 'calc', 'check', 'savedcheck', 'notes', 'stats', 'hub', 'sound', 'tones', 'alerts', 'ui', 'focus', 'bar', 'backups'];
  const HTML_TAGS = new Set([
    'a', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'ins', 'mark', 'small', 'sub', 'sup', 'br', 'hr',
    'p', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
    'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'details', 'summary', 'dl', 'dt', 'dd',
    'figure', 'figcaption', 'center', 'img',
  ]);
  const HTML_ATTRS = new Set(['class', 'style', 'title', 'colspan', 'rowspan', 'align', 'width', 'height', 'alt', 'href', 'src', 'start', 'open']);
  const DROP_BLOCKS_RE = /<(script|style|iframe|object|embed|svg|math|template|textarea|title|noscript)\b[\s\S]*?<\/\1\s*>/gi;
  const DROP_OPEN_RE = /<(script|style|iframe|object|embed|svg|math|template|textarea|title|noscript)\b[^>]*>[\s\S]*$/gi;
  const RAW_HTML_RE = /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?\/?>/;
  const DATA_IMG_RE = /^(overlay:media\/[A-Za-z0-9_-]{1,64}|data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+)$/i;

  const esc = (value) =>
    String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  function hasRawHtml(text) {
    return RAW_HTML_RE.test(String(text || ''));
  }

  /* Clean raw HTML: drop active content and event handlers, keep simple tags. */
  function sanitizeHtml(html) {
    let s = String(html == null ? '' : html);
    s = s.replace(/<!--[\s\S]*?-->/g, '');
    s = s.replace(DROP_BLOCKS_RE, '');
    s = s.replace(DROP_OPEN_RE, '');
    return s.replace(/<[^>]*>|[^<]+/g, (token) => {
      if (token.charAt(0) !== '<') return esc(token);
      if (token.startsWith('<!')) return '';
      const m = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9-]*)([\s\S]*?)\s*(\/?)\s*>$/.exec(token);
      if (!m) return esc(token);
      const closing = Boolean(m[1]);
      const tag = m[2].toLowerCase();
      if (!HTML_TAGS.has(tag)) return esc(token);
      if (closing) return `</${tag}>`;
      const rawAttrs = m[3] || '';
      let attrs = '';
      const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
      let am;
      while ((am = re.exec(rawAttrs))) {
        const name = am[1].toLowerCase();
        const val = am[3] !== undefined ? am[3] : am[4] !== undefined ? am[4] : am[5] || '';
        if (!HTML_ATTRS.has(name)) continue;
        let clean = val;
        if (name === 'href') {
          clean = clean.trim();
          if (!/^https?:\/\//i.test(clean)) continue;
        } else if (name === 'src') {
          clean = clean.trim();
          if (!DATA_IMG_RE.test(clean)) continue;
        } else if (name === 'style') {
          if (/(expression|javascript:|url\s*\(|@import|behavior\s*:)/i.test(clean)) continue;
        }
        attrs += ` ${name}="${esc(clean)}"`;
      }
      return `<${tag}${attrs}${m[4] ? ' /' : ''}>`;
    });
  }

  function isHttpUrl(url) {
    return /^https?:\/\/[^\s]+$/i.test(String(url || '').trim()) && !/^https?:\/\s*$/i.test(String(url || '').trim());
  }

  function browserKey(value) {
    const key = String(value || '').trim().toLowerCase();
    return BROWSER_KEYS.includes(key) ? key : '';
  }

  /* Classify a link target. Returns null for unsafe or unknown targets. */
  function classifyLink(url, title) {
    const raw = String(url || '').trim();
    const browser = browserKey(title);
    if (isHttpUrl(raw)) return { kind: 'web', url: raw, browser, label: '' };
    const noteMatch = /^overlay:note\/([A-Za-z0-9_-]{1,64})$/.exec(raw);
    if (noteMatch) return { kind: 'note', id: noteMatch[1], browser: '', label: '' };
    const folderMatch = /^overlay:folder\/([A-Za-z0-9_-]{1,64})$/.exec(raw);
    if (folderMatch) return { kind: 'folder', id: folderMatch[1], browser: '', label: '' };
    const jumpMatch = /^overlay:jump\/([A-Za-z0-9_-]{1,64})$/.exec(raw);
    if (jumpMatch) return { kind: 'jump', id: jumpMatch[1], browser: '', label: '', missing: false };
    const tabMatch = /^overlay:tab\/([a-z]+)$/.exec(raw);
    if (tabMatch && TAB_IDS.includes(tabMatch[1])) return { kind: 'tab', tab: tabMatch[1], browser: '', label: '' };
    return null;
  }

  function linkHtml(info, labelHtml) {
    if (!info) return `<span class="nt-link-bad" title="Only http, https and app links work">${labelHtml}</span>`;
    if (info.kind === 'web') {
      return `<a href="#" class="nt-link nt-link-ext" data-href="${esc(info.url)}" data-browser="${esc(info.browser || '')}" title="${esc(info.url)}">${labelHtml}</a>`;
    }
    if (info.kind === 'note') {
      const anchor = info.anchor ? ` data-anchor="${esc(info.anchor)}"` : '';
      return `<a href="#" class="nt-link nt-link-internal" data-note="${esc(info.id)}"${anchor} title="Open note">${labelHtml}</a>`;
    }
    if (info.kind === 'folder') {
      return `<a href="#" class="nt-link nt-link-internal nt-link-folder" data-folder-page="${esc(info.id)}" title="Open folder page">${labelHtml}</a>`;
    }
    if (info.kind === 'jump') {
      const missing = Boolean(info.missing);
      return `<a href="#" class="nt-link nt-link-internal nt-link-jump${missing ? ' nt-link-missing' : ''}" data-jump="${esc(info.id)}" title="${missing ? 'Jump marker not found' : 'Jump to marker'}">${labelHtml}</a>`;
    }
    return `<a href="#" class="nt-link nt-link-internal nt-link-tab" data-tab="${esc(info.tab)}" title="Open ${esc(info.tab)}">${labelHtml}</a>`;
  }

  function headingSlug(text) {
    const plain = String(text || '')
      .replace(/[\u0000-\u001f]/g, '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/[\s-]+/g, '-');
    return plain || 'section';
  }

  function resolveTarget(rawTarget, opts) {
    const raw = String(rawTarget || '').trim();
    const hashAt = raw.indexOf('#');
    const anchor = hashAt > 0 ? headingSlug(raw.slice(hashAt + 1)) : '';
    const target = hashAt > 0 ? raw.slice(0, hashAt).trim() : raw;
    const direct = classifyLink(raw, '');
    if (direct) return direct;
    const folderTarget = /^folder\s*:\s*(.+)$/i.exec(target);
    if (folderTarget && typeof opts.resolveFolder === 'function') {
      let folder = null;
      try {
        folder = opts.resolveFolder(folderTarget[1].trim());
      } catch (err) {
        folder = null;
      }
      if (folder && folder.id) return { kind: 'folder', id: folder.id, title: folder.title || folderTarget[1].trim(), browser: '' };
    }
    if (typeof opts.resolveWiki === 'function') {
      let found = null;
      try {
        found = opts.resolveWiki(target);
      } catch (err) {
        found = null;
      }
      if (found && found.id) {
        const kind = found.kind === 'folder' ? 'folder' : 'note';
        return { kind, id: found.id, title: found.title || target, browser: '', anchor };
      }
    }
    return null;
  }

  /* Inline markdown. Returns safe HTML. */
  function renderInline(raw, opts, depth) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const level = Number(depth) || 0;
    const src = String(raw == null ? '' : raw);
    if (level > 8) return esc(src);
    const tokens = [];
    const put = (html) => {
      tokens.push(html);
      return `\uE000${tokens.length - 1}\uE001`;
    };
    let out = '';
    let i = 0;
    while (i < src.length) {
      const rest = src.slice(i);
      let m;
      /* Code span */
      m = /^`([^`\n]+)`/.exec(rest);
      if (m) {
        out += put(`<code class="md-code-inline">${esc(m[1])}</code>`);
        i += m[0].length;
        continue;
      }
      /* Footnote reference */
      m = /^\[\^([A-Za-z0-9_-]{1,20})\]/.exec(rest);
      if (m && options._fnDefs && options._fnDefs.has(m[1])) {
        const key = m[1];
        if (!options._fnOrder) options._fnOrder = [];
        if (!options._fnOrder.includes(key)) options._fnOrder.push(key);
        const num = options._fnOrder.indexOf(key) + 1;
        out += put(`<sup class="md-fn-ref"><a href="#fn-${esc(key)}" data-footnote="${esc(key)}">[${num}]</a></sup>`);
        i += m[0].length;
        continue;
      }
      /* Image */
      m = /^!\[([^\]\n]*)\]\(([^)\s]+)(?:\s+"([^"\n]*)")?\)/.exec(rest);
      if (m) {
        const target = m[2].trim();
        const media = /^overlay:media\/([A-Za-z0-9_-]{1,64})$/.exec(target);
        if (media) out += put(`<img class="md-img" data-media="${esc(media[1])}" alt="${esc(m[1])}" />`);
        else if (DATA_IMG_RE.test(target)) out += put(`<img class="md-img" src="${esc(target)}" alt="${esc(m[1])}" />`);
        else out += put(`<span class="nt-link-bad">${esc(m[1] || 'image')}</span>`);
        i += m[0].length;
        continue;
      }
      /* Link */
      m = /^\[([^\]\n]+)\]\(([^)\s]+)(?:\s+"([^"\n]*)")?\)/.exec(rest);
      if (m) {
        const info = classifyLink(m[2], m[3]);
        if (info && info.kind === 'jump' && (!Array.isArray(options.jumpIds) || !options.jumpIds.includes(info.id))) info.missing = true;
        const label = renderInline(m[1], options, level + 1);
        out += put(linkHtml(info, label));
        i += m[0].length;
        continue;
      }
      /* Wiki link */
      m = /^\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/.exec(rest);
      if (m) {
        const target = m[1].trim();
        const info = resolveTarget(target, options);
        const labelText = m[2] !== undefined ? m[2] : info && info.title ? info.title : target;
        const label = esc(labelText);
        if (info) out += put(linkHtml(info, label));
        else out += put(`<span class="nt-link-missing" title="Note not found">${label}</span>`);
        i += m[0].length;
        continue;
      }
      /* Highlight: ==text== or ==color|text== */
      m = /^==(?:(yellow|green|blue|pink|orange)\|)?([^=\n]+)==/.exec(rest);
      if (m) {
        const color = m[1] || 'yellow';
        const inner = renderInline(m[2], options, level + 1);
        out += put(`<mark class="hl hl-${color}">${inner}</mark>`);
        i += m[0].length;
        continue;
      }
      /* Raw HTML tag (only when allowed) */
      if (options.allowHtml) {
        m = /^<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?\/?>/.exec(rest);
        if (m) {
          out += put(sanitizeHtml(m[0]));
          i += m[0].length;
          continue;
        }
      }
      /* DOI reference: doi:10... or a bare 10.... DOI */
      m = /^(?:doi:\s*)?(10\.\d{4,9}\/[^\s<>"')\]]+)/i.exec(rest);
      if (m && (i === 0 || /[\s(]/.test(src.charAt(i - 1)))) {
        let doi = m[1];
        let tail = '';
        while (/[.,;:!?]$/.test(doi)) {
          tail = doi.slice(-1) + tail;
          doi = doi.slice(0, -1);
        }
        const label = `doi:${doi}`;
        out += put(linkHtml({ kind: 'web', url: `https://doi.org/${doi}`, browser: '', label: '' }, esc(label)));
        out += esc(tail);
        i += m[0].length;
        continue;
      }
      /* Bare web URL */
      m = /^https?:\/\/[^\s<>"')\]]+/i.exec(rest);
      if (m && (i === 0 || /[\s(]/.test(src.charAt(i - 1)))) {
        let url = m[0];
        let tail = '';
        while (/[.,;:!?]$/.test(url)) {
          tail = url.slice(-1) + tail;
          url = url.slice(0, -1);
        }
        if (isHttpUrl(url)) {
          out += put(linkHtml({ kind: 'web', url, browser: '', label: '' }, esc(url)));
          out += esc(tail);
          i += m[0].length;
          continue;
        }
      }
      /* HTML-looking tags when raw HTML is blocked: escape so they show as text */
      if (!options.allowHtml && src.charAt(i) === '<') {
        m = /^<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?\/?>/.exec(rest);
        if (m) {
          out += esc(m[0]);
          i += m[0].length;
          continue;
        }
      }
      /* Markdown link with angle-bracket URL <https://...> */
      m = /^<(https?:\/\/[^>\s]+)>/i.exec(rest);
      if (m && isHttpUrl(m[1])) {
        out += put(linkHtml({ kind: 'web', url: m[1], browser: '', label: '' }, esc(m[1])));
        i += m[0].length;
        continue;
      }
      /* Escaped character */
      if (src.charAt(i) === '\\' && i + 1 < src.length && /[\\`*_{}\[\]()#+\-.!|~=<>]/.test(src.charAt(i + 1))) {
        out += put(esc(src.charAt(i + 1)));
        i += 2;
        continue;
      }
      out += esc(src.charAt(i));
      i += 1;
    }
    /* Emphasis on the escaped text (placeholders are untouched) */
    out = out
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
      .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
      .replace(/(^|[^~])~([^~\s](?:[^~\n]*[^~\s])?)~(?!~)/g, '$1<del>$2</del>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
    /* Restore tokens (tokens can contain placeholders from deeper inline runs). */
    let changed = true;
    let guard = 0;
    while (changed && guard < 6) {
      changed = false;
      guard += 1;
      out = out.replace(/\uE000(\d+)\uE001/g, (match, idx) => {
        changed = true;
        return tokens[Number(idx)] !== undefined ? tokens[Number(idx)] : '';
      });
    }
    return out;
  }

  function splitRow(line) {
    let s = String(line || '').trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    const cells = [];
    let cur = '';
    let escaped = false;
    for (let i = 0; i < s.length; i += 1) {
      const ch = s.charAt(i);
      if (escaped) {
        cur += ch === '|' ? '|' : `\\${ch}`;
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '|') {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  }

  function isTableSep(line) {
    const s = String(line || '').trim();
    if (!s || !s.includes('-')) return false;
    if (!/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(s)) return false;
    return s.includes('|') || /^:?-{2,}:?$/.test(s);
  }

  function isTableStart(lines, i) {
    return i + 1 < lines.length && String(lines[i] || '').includes('|') && isTableSep(lines[i + 1]);
  }

  const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

  /* Read one table cell as a number. Returns { n, percent } or null. */
  function parseNumericCell(value) {
    let s = String(value == null ? '' : value).trim();
    if (!s) return null;
    s = s
      .replace(/==(?:(?:yellow|green|blue|pink|orange)\|)?([^=]+)==/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/~~([^~]+)~~/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[\u00a0\u202f\s]/g, '')
      .replace(/,/g, '')
      .replace(/^[$£€¥]/, '')
      .trim();
    const percent = /%$/.test(s);
    if (percent) s = s.slice(0, -1);
    if (!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? { n, percent } : null;
  }

  /* Totals for table columns where every filled body cell is a number.
     One entry per column: { total, percent, count } or null. */
  function tableColumnTotals(header, rows) {
    const list = Array.isArray(rows) ? rows : [];
    let cols = Array.isArray(header) ? header.length : 0;
    list.forEach((row) => {
      if (Array.isArray(row) && row.length > cols) cols = row.length;
    });
    const out = [];
    for (let c = 0; c < cols; c += 1) {
      let sum = 0;
      let count = 0;
      let allPercent = true;
      let numeric = true;
      list.forEach((row) => {
        const cell = Array.isArray(row) ? row[c] : '';
        const raw = String(cell == null ? '' : cell).trim();
        if (!raw) return;
        const num = parseNumericCell(raw);
        if (!num) {
          numeric = false;
          return;
        }
        sum += num.n;
        count += 1;
        if (!num.percent) allPercent = false;
      });
      if (!numeric || !count) {
        out.push(null);
        continue;
      }
      const rounded = Math.round(sum * 10000) / 10000;
      out.push({ total: Object.is(rounded, -0) ? 0 : rounded, percent: allPercent, count });
    }
    return out;
  }

  function countTasks(items) {
    let total = 0;
    let done = 0;
    items.forEach((item) => {
      if (/^\[[ xX]\]\s+/.test(item.text)) {
        total += 1;
        if (/^\[[xX]\]/.test(item.text)) done += 1;
      }
      const nested = countTasks(item.children || []);
      total += nested.total;
      done += nested.done;
    });
    return { total, done };
  }

  function listHtml(items) {
    if (!items.length) return '';
    const tag = items[0].ordered ? 'ol' : 'ul';
    const body = items
      .map((item) => {
        let text = item.text;
        let lead = '';
        const task = /^\[([ xX])\]\s+([\s\S]*)$/.exec(text);
        if (task) {
          const done = task[1].toLowerCase() === 'x';
          lead = `<span class="md-task${done ? ' done' : ''}" aria-hidden="true">${done ? '☑' : '☐'}</span> `;
          text = task[2];
        }
        const nested = item.children.length ? listHtml(item.children) : '';
        return `<li>${lead}${renderInline(text, item.opts)}${nested}</li>`;
      })
      .join('');
    return `<${tag} class="md-list">${body}</${tag}>`;
  }

  function renderList(items, opts) {
    const root = { children: [] };
    const stack = [{ indent: -1, node: root }];
    items.forEach((entry) => {
      while (stack.length > 1 && entry.indent <= stack[stack.length - 1].indent) stack.pop();
      const parent = stack[stack.length - 1].node;
      const node = { text: entry.text, ordered: entry.ordered, children: [], opts };
      parent.children.push(node);
      stack.push({ indent: entry.indent, node });
    });
    const tasks = countTasks(root.children);
    const progress = tasks.total
      ? `<div class="md-task-progress">${tasks.done}/${tasks.total} tasks done (${Math.round((tasks.done / tasks.total) * 100)}%)</div>`
      : '';
    return progress + listHtml(root.children);
  }

  function isBlockStart(lines, i, opts) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) return true;
    if (/^```/.test(trimmed)) return true;
    if (/^#{1,6}\s+/.test(trimmed)) return true;
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return true;
    if (/^>\s?/.test(trimmed)) return true;
    if (LIST_RE.test(line)) return true;
    if (isTableStart(lines, i)) return true;
    if (opts.allowHtml && /^<(?:[a-zA-Z][a-zA-Z0-9-]*)(?:\s[^<>]*)?>/.test(trimmed)) return true;
    return false;
  }

  function renderBody(lines, options) {
    let html = '';
    let i = 0;
    const slugs = options._slugCounts || (options._slugCounts = new Map());
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        i += 1;
        continue;
      }
      /* Fenced code */
      const fence = /^```\s*([A-Za-z0-9_+-]*)\s*$/.exec(trimmed);
      if (fence) {
        const body = [];
        let j = i + 1;
        while (j < lines.length && !/^```\s*$/.test(lines[j].trim())) {
          body.push(lines[j]);
          j += 1;
        }
        html += `<pre class="md-code"><code>${esc(body.join('\n'))}</code></pre>`;
        i = j + 1;
        continue;
      }
      /* Heading */
      const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
      if (heading) {
        const level = heading[1].length;
        const base = headingSlug(heading[2]);
        const seen = slugs.get(base) || 0;
        slugs.set(base, seen + 1);
        const slug = seen ? `${base}-${seen + 1}` : base;
        html += `<h${level} id="${esc(slug)}" class="md-h md-h${level}">${renderInline(heading[2], options)}</h${level}>`;
        i += 1;
        continue;
      }
      /* Horizontal rule */
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        html += '<hr class="md-hr" />';
        i += 1;
        continue;
      }
      /* Blockquote and callout */
      if (/^>\s?/.test(trimmed)) {
        const inner = [];
        let j = i;
        while (j < lines.length && /^>\s?/.test(lines[j].trim())) {
          inner.push(lines[j].trim().replace(/^>\s?/, ''));
          j += 1;
        }
        const callout = /^\[!(note|tip|warning|danger|info)\]\s*(.*)$/i.exec((inner[0] || '').trim());
        if (callout) {
          const tone = callout[1].toLowerCase();
          const title = callout[2] ? `<div class="md-callout-title">${renderInline(callout[2], options)}</div>` : '';
          html += `<div class="md-callout md-callout-${tone}" role="note">${title}${renderBody(inner.slice(1), options)}</div>`;
        } else {
          html += `<blockquote class="md-quote">${renderBody(inner, options)}</blockquote>`;
        }
        i = j;
        continue;
      }
      /* Definition list: Term followed by one or more ": definition" lines */
      if (i + 1 < lines.length && /^\s*:\s+/.test(lines[i + 1]) && !/^\s*:/.test(line)) {
        let j = i + 1;
        const defs = [];
        while (j < lines.length && /^\s*:\s+/.test(lines[j])) {
          defs.push(lines[j].replace(/^\s*:\s+/, '').trim());
          j += 1;
        }
        html += `<dl class="md-dl"><dt>${renderInline(trimmed, options)}</dt>${defs.map((item) => `<dd>${renderInline(item, options)}</dd>`).join('')}</dl>`;
        i = j;
        continue;
      }
      /* Table */
      if (isTableStart(lines, i)) {
        const header = splitRow(lines[i]);
        const seps = splitRow(lines[i + 1]);
        const aligns = header.map((_, idx) => {
          const cell = (seps[idx] || '').trim();
          if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
          if (cell.endsWith(':')) return 'right';
          if (cell.startsWith(':')) return 'left';
          return '';
        });
        const cellHtml = (tag, cell, idx) => {
          const align = aligns[idx] ? ` style="text-align:${aligns[idx]}"` : '';
          return `<${tag}${align}>${renderInline(cell, options)}</${tag}>`;
        };
        let rows = '';
        const rawRows = [];
        let j = i + 2;
        while (j < lines.length && lines[j].trim() && lines[j].includes('|')) {
          const cells = splitRow(lines[j]);
          rawRows.push(cells);
          rows += `<tr>${header.map((_, idx) => cellHtml('td', cells[idx] === undefined ? '' : cells[idx], idx)).join('')}</tr>`;
          j += 1;
        }
        /* Numeric columns get a totals row under the table. */
        const totals = tableColumnTotals(header, rawRows);
        const hasTotals = totals.some((entry) => entry != null);
        let foot = '';
        if (hasTotals) {
          const labelCol = totals.findIndex((entry) => entry == null);
          const footCells = header.map((_, idx) => {
            const align = aligns[idx] ? ` style="text-align:${aligns[idx]}"` : '';
            const entry = totals[idx];
            let text = '';
            if (entry) text = `${entry.total}${entry.percent ? '%' : ''}`;
            else if (idx === labelCol) text = 'Total';
            return `<td${align}>${esc(text)}</td>`;
          }).join('');
          foot = `<tfoot><tr class="md-total-row" aria-label="Column totals">${footCells}</tr></tfoot>`;
        }
        html += `<div class="md-table-wrap"><table class="md-table"><thead><tr>${header.map((cell, idx) => cellHtml('th', cell, idx)).join('')}</tr></thead><tbody>${rows}</tbody>${foot}</table></div>`;
        i = j;
        continue;
      }
      /* List */
      if (LIST_RE.test(line)) {
        const items = [];
        let j = i;
        while (j < lines.length) {
          const m = LIST_RE.exec(lines[j]);
          if (!m) break;
          const indent = Math.min(20, Math.floor(m[1].replace(/\t/g, '  ').length / 2));
          items.push({ indent, ordered: /\d/.test(m[2]), text: m[3] });
          j += 1;
        }
        html += renderList(items, options);
        i = j;
        continue;
      }
      /* Raw HTML block (allowed only) */
      if (options.allowHtml && /^<(?:[a-zA-Z][a-zA-Z0-9-]*)(?:\s[^<>]*)?>/.test(trimmed)) {
        const chunk = [];
        let j = i;
        while (j < lines.length && lines[j].trim() && !(j > i && isBlockStart(lines, j, { allowHtml: false }) && !/^</.test(lines[j].trim()))) {
          chunk.push(lines[j]);
          j += 1;
        }
        html += `<div class="md-html">${sanitizeHtml(chunk.join('\n'))}</div>`;
        i = j;
        continue;
      }
      /* Paragraph (keeps single line breaks) */
      const para = [line];
      let j = i + 1;
      while (j < lines.length && !isBlockStart(lines, j, options)) {
        para.push(lines[j]);
        j += 1;
      }
      html += `<p class="md-p">${para.map((l) => renderInline(l, options)).join('<br />')}</p>`;
      i = j;
    }
    return html;
  }

  function renderMarkdown(src, opts) {
    const base = opts && typeof opts === 'object' ? opts : {};
    const rawLines = String(src == null ? '' : src).replace(/\r\n?/g, '\n').split('\n');
    const fnDefs = new Map();
    const lines = [];
    rawLines.forEach((line) => {
      const m = /^\s*\[\^([A-Za-z0-9_-]{1,20})\]:\s*(.*)$/.exec(line);
      if (m) {
        if (!fnDefs.has(m[1])) fnDefs.set(m[1], []);
        fnDefs.get(m[1]).push(m[2]);
      } else {
        lines.push(line);
      }
    });
    const options = Object.assign({}, base, { _fnDefs: fnDefs, _fnOrder: base._fnOrder || [] });
    let html = renderBody(lines, options);
    if (options._fnOrder.length) {
      const items = options._fnOrder
        .filter((key) => fnDefs.has(key))
        .map((key) => `<li id="fn-${esc(key)}">${fnDefs.get(key).map((part) => renderInline(part, options)).join(' ')}</li>`)
        .join('');
      html += `<section class="md-footnotes" aria-label="Footnotes"><hr class="md-hr" /><ol>${items}</ol></section>`;
    }
    return html;
  }

  function headingSlugs(src) {
    const counts = new Map();
    const out = [];
    String(src == null ? '' : src)
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .forEach((line) => {
        const m = /^(#{1,6})\s+(.*)$/.exec(line.trim());
        if (!m) return;
        const base = headingSlug(m[2]);
        const seen = counts.get(base) || 0;
        counts.set(base, seen + 1);
        out.push({ level: m[1].length, text: plainText(m[2]), slug: seen ? `${base}-${seen + 1}` : base });
      });
    return out;
  }

  function tableOfContents(src) {
    return headingSlugs(src)
      .map((entry) => `${'  '.repeat(Math.max(0, entry.level - 1))}- [${entry.text}](#${entry.slug})`)
      .join('\n');
  }

  /* One source line, with simple indentation for nested list lines. */
  function renderLine(line, opts) {
    const src = String(line == null ? '' : line);
    const lead = /^(\s*)/.exec(src)[1].replace(/\t/g, '  ').length;
    const body = renderMarkdown(src.replace(/^\s+/, ''), opts);
    if (!body) return '';
    if (lead >= 2) return `<div class="md-indent md-indent-${Math.min(6, Math.floor(lead / 2))}">${body}</div>`;
    return body;
  }

  /* Split lines into single-line chunks plus multi-line constructs (code fences, tables). */
  function lineChunks(text) {
    const lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    const chunks = [];
    let i = 0;
    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (/^```/.test(trimmed)) {
        let j = i + 1;
        while (j < lines.length && !/^```\s*$/.test(lines[j].trim())) j += 1;
        if (j >= lines.length) j = lines.length - 1;
        chunks.push({ start: i, end: j, multi: true, kind: 'fence' });
        i = j + 1;
        continue;
      }
      if (isTableStart(lines, i)) {
        let j = i + 2;
        while (j < lines.length && lines[j].trim() && lines[j].includes('|')) j += 1;
        chunks.push({ start: i, end: j - 1, multi: true, kind: 'table' });
        i = j;
        continue;
      }
      chunks.push({ start: i, end: i, multi: false, kind: 'line', text: lines[i] });
      i += 1;
    }
    return { lines, chunks };
  }

  /* All links in a text chunk, for the web view and link lists. */
  function linksInText(text) {
    const out = [];
    const src = String(text || '');
    let m;
    const mdRe = /(!?)\[([^\]\n]+)\]\(([^)\s]+)(?:\s+"([^"\n]*)")?\)/g;
    while ((m = mdRe.exec(src))) {
      if (m[1] === '!') continue;
      const info = classifyLink(m[3], m[4]);
      out.push({ raw: m[0], label: m[2], target: m[3], title: m[4] || '', info });
    }
    const wikiRe = /\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g;
    while ((m = wikiRe.exec(src))) {
      out.push({ raw: m[0], label: m[2] || m[1].trim(), target: m[1].trim(), title: '', info: null, wiki: true });
    }
    const hrefRe = /<a\b[^>]*\bhref\s*=\s*["'](https?:\/\/[^"']+)["']/gi;
    while ((m = hrefRe.exec(src))) {
      out.push({ raw: m[0], label: m[1], target: m[1], title: '', info: { kind: 'web', url: m[1], browser: '', label: '' } });
    }
    return out;
  }

  /* Split a notes search into plain words and operators: tag:x, folder:x,
     is:pinned, is:locked. */
  function noteSearchQuery(query) {
    const tags = [];
    const folders = [];
    const words = [];
    let pinned = false;
    let locked = false;
    String(query == null ? '' : query)
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .forEach((token) => {
        if (!token) return;
        let m = /^tag:(.*)$/.exec(token);
        if (m) {
          const tag = m[1].replace(/^#/, '').trim();
          if (tag) tags.push(tag);
          return;
        }
        m = /^folder:(.*)$/.exec(token);
        if (m) {
          const folder = m[1].replace(/^["']|[^A-Za-z0-9 _/-]/g, '').replace(/\s*\/\s*/g, ' / ').trim();
          if (folder) folders.push(folder);
          return;
        }
        if (token === 'is:pinned') {
          pinned = true;
          return;
        }
        if (token === 'is:locked') {
          locked = true;
          return;
        }
        words.push(token);
      });
    return { tags, words, folders, pinned, locked };
  }

  /* A folder filter matches the folder and all its subfolders. */
  function matchesFolderPath(folderPath, wanted) {
    const path = String(folderPath || '').trim().toLowerCase().replace(/\s*\/\s*/g, ' / ');
    if (!path || !wanted) return false;
    const segs = path.split(' / ');
    for (let i = 1; i <= segs.length; i += 1) {
      if (segs.slice(0, i).join(' / ') === wanted) return true;
    }
    return false;
  }

  /* Search one note. tag:boss keeps notes with the #boss hashtag; folder:guides
     keeps notes in Guides and its subfolders; is:pinned and is:locked check the
     note flags. info.folderPath is the note folder path with " / " between
     names. Plain queries keep the old rule: the whole text must be in the note. */
  function matchesNoteQuery(note, query, tags, info) {
    const raw = String(query == null ? '' : query).trim().toLowerCase();
    if (!raw) return true;
    const parsed = noteSearchQuery(query);
    if (!parsed.tags.length && !parsed.words.length && !parsed.folders.length && !parsed.pinned && !parsed.locked) return true;
    const hay = `${note && note.title != null ? note.title : ''} ${note && note.text != null ? note.text : ''}`.toLowerCase();
    if (parsed.pinned && !(note && note.pinned)) return false;
    if (parsed.locked && !(note && note.locked)) return false;
    if (parsed.folders.length) {
      const path = info && info.folderPath ? info.folderPath : '';
      if (!parsed.folders.every((folder) => matchesFolderPath(path, folder))) return false;
    }
    const plainOnly = !parsed.tags.length && !parsed.folders.length && !parsed.pinned && !parsed.locked;
    if (plainOnly) return hay.includes(raw);
    const have = new Set(
      (Array.isArray(tags) ? tags : []).map((tag) => String(tag || '').trim().toLowerCase().replace(/^#/, '')).filter(Boolean)
    );
    if (parsed.tags.some((tag) => !have.has(tag))) return false;
    const rest = parsed.words.join(' ');
    return !rest || hay.includes(rest);
  }

  /* Headings in note blocks, in reading order, with the block and line to jump to. */
  function outlineFromBlocks(blocks) {
    const out = [];
    const counts = new Map();
    const walk = (list, depth) => {
      if (!Array.isArray(list) || depth > 8) return;
      list.forEach((block) => {
        if (!block || typeof block !== 'object') return;
        if (block.type === 'text') {
          let fence = false;
          String(block.text || '')
            .replace(/\r\n?/g, '\n')
            .split('\n')
            .forEach((rawLine, line) => {
              const text = rawLine.trim();
              if (/^```/.test(text)) {
                fence = !fence;
                return;
              }
              if (fence) return;
              const m = /^(#{1,6})\s+(.*)$/.exec(text);
              if (!m) return;
              const base = headingSlug(m[2]);
              const seen = counts.get(base) || 0;
              counts.set(base, seen + 1);
              out.push({
                level: m[1].length,
                text: plainText(m[2]) || 'Section',
                slug: seen ? `${base}-${seen + 1}` : base,
                blockId: block.id || '',
                line,
              });
            });
        } else if (block.type === 'zone') {
          walk(block.blocks, depth + 1);
        } else if (block.type === 'row' && Array.isArray(block.columns)) {
          block.columns.forEach((col) => walk(col && col.blocks, depth + 1));
        }
      });
    };
    walk(blocks, 0);
    return out;
  }

  function noteDisplayTitle(note) {
    const title = note && typeof note.title === 'string' ? note.title.trim() : '';
    if (title) return title;
    const src = note && typeof note.text === 'string' && note.text ? note.text : blocksToMarkdown((note && note.blocks) || []);
    return deriveTitle(src) || 'Untitled note';
  }

  /* Wiki links that point to no note title, note alias and no folder.
     aliasMap = { noteId: ['Other Name', ...] }. */
  function brokenWikiLinks(notes, folders, aliasMap) {
    const list = Array.isArray(notes) ? notes : [];
    const folderList = Array.isArray(folders) ? folders : [];
    const byId = new Map(folderList.filter((folder) => folder && folder.id).map((folder) => [folder.id, folder]));
    const pathOf = (folder) => {
      const parts = [];
      let cur = folder;
      const seen = new Set();
      while (cur && !seen.has(cur.id)) {
        seen.add(cur.id);
        parts.unshift(String(cur.name || 'Folder'));
        cur = cur.parentId ? byId.get(cur.parentId) : null;
      }
      return parts.join(' / ').toLowerCase();
    };
    const folderKeys = new Set();
    folderList.forEach((folder) => {
      if (!folder) return;
      folderKeys.add(String(folder.name || '').trim().toLowerCase());
      folderKeys.add(pathOf(folder));
    });
    const titles = new Set(list.map((note) => noteDisplayTitle(note).toLowerCase()));
    const aliasKeys = new Set();
    if (aliasMap && typeof aliasMap === 'object') {
      Object.keys(aliasMap).forEach((noteId) => {
        const value = aliasMap[noteId];
        if (!Array.isArray(value)) return;
        if (!list.some((note) => note && note.id === noteId)) return;
        value.forEach((alias) => {
          const key = String(alias || '').trim().toLowerCase();
          if (key) aliasKeys.add(key);
        });
      });
    }
    const out = [];
    const seen = new Map();
    list.forEach((note) => {
      if (!note) return;
      const text = typeof note.text === 'string' && note.text ? note.text : blocksToMarkdown(note.blocks || []);
      linksInText(text).forEach((link) => {
        if (!link.wiki) return;
        const rawTarget = String(link.target || '').trim();
        const hashAt = rawTarget.indexOf('#');
        const target = (hashAt > 0 ? rawTarget.slice(0, hashAt) : rawTarget).trim();
        if (!target) return;
        const key = target.toLowerCase();
        const folderTarget = /^folder\s*:\s*(.+)$/i.exec(key);
        const exists = folderTarget ? folderKeys.has(folderTarget[1].trim()) : titles.has(key) || aliasKeys.has(key) || folderKeys.has(key);
        if (exists) return;
        const dedupe = `${note.id || ''}|${key}`;
        if (seen.has(dedupe)) {
          seen.get(dedupe).count += 1;
          return;
        }
        const entry = { noteId: note.id || '', noteTitle: noteDisplayTitle(note), target, label: link.label || target, count: 1 };
        seen.set(dedupe, entry);
        out.push(entry);
      });
    });
    return out;
  }

  /* Reminder defaults for a note: its title, due tomorrow at 09:00 local time. */
  function reminderDefaultsFromNote(title, now) {
    let base = now === undefined || now === null ? new Date() : new Date(now);
    if (Number.isNaN(base.getTime())) base = new Date();
    const at = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1, 9, 0, 0, 0);
    return {
      text: String(title == null ? '' : title).trim().slice(0, 120) || 'Untitled note',
      due: at.toISOString(),
      label: 'tomorrow 09:00',
    };
  }

  /* Markdown task lines (- [ ] text and - [x] text) in reading order. */
  function checklistLinesFromText(text) {
    const out = [];
    String(text == null ? '' : text)
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .forEach((line) => {
        if (out.length >= 200) return;
        const m = /^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.+)$/.exec(line);
        if (!m) return;
        const label = plainText(m[2]).slice(0, 120);
        if (!label) return;
        out.push({ text: label, done: m[1].toLowerCase() === 'x' });
      });
    return out;
  }

  /* Put task lines in a new simple checklist with their done state. Needs the Tools API. */
  function addTasksToChecklist(Tools, check, title, lines) {
    const items = (Array.isArray(lines) ? lines : []).filter((line) => line && line.text);
    if (!Tools || !check || !items.length) return { ok: false, error: 'No checklist lines found.' };
    const previous = check.active;
    const made = Tools.checkAction(check, { action: 'new-simple' });
    if (!made || !made.ok) return { ok: false, error: (made && made.error) || 'Could not make a new checklist.' };
    const list = (check.lists || []).find((entry) => entry.id === made.id);
    if (!list) return { ok: false, error: 'Could not make a new checklist.' };
    list.title = String(title || 'Note tasks').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Note tasks';
    const add = Tools.checkAction(check, { action: 'bulk-add', text: items.map((line) => line.text).join('\n') });
    if (!add || !add.ok) {
      check.lists = (check.lists || []).filter((entry) => entry.id !== made.id);
      if (previous) check.active = previous;
      return { ok: false, error: (add && add.error) || 'Could not add the tasks.' };
    }
    let done = 0;
    items.forEach((entry) => {
      if (!entry.done) return;
      const item = (list.items || []).find((it) => !it.done && it.text.toLowerCase() === entry.text.toLowerCase());
      if (item) {
        Tools.checkAction(check, { action: 'toggle-item', id: item.id });
        done += 1;
      }
    });
    return { ok: true, listId: list.id, added: add.added, skipped: add.skipped || 0, done };
  }

  const NOTE_VERSION_LIMIT = 5;

  /* Keep the last 5 earlier versions of a note. History order: oldest first. */
  function pushNoteVersion(history, snapshot) {
    const ring = (Array.isArray(history) ? history : [])
      .filter((entry) => entry && Array.isArray(entry.blocks) && entry.blocks.length)
      .slice(-NOTE_VERSION_LIMIT);
    if (!snapshot || !Array.isArray(snapshot.blocks) || !snapshot.blocks.length) return ring;
    ring.push({
      savedAt: typeof snapshot.savedAt === 'string' && snapshot.savedAt ? snapshot.savedAt : new Date().toISOString(),
      title: String(snapshot.title || '').slice(0, 120),
      blocks: JSON.parse(JSON.stringify(snapshot.blocks)),
    });
    while (ring.length > NOTE_VERSION_LIMIT) ring.shift();
    return ring;
  }

  /* Short one-line preview of an old version. */
  function versionPreview(entry, max = 60) {
    const clean = plainText(blocksToMarkdown((entry && entry.blocks) || [])).trim();
    if (!clean) return 'Empty note';
    const limit = Math.max(8, Number(max) || 60);
    return clean.length > limit ? `${clean.slice(0, limit)}…` : clean;
  }

  /* First heading-like line, without marks. Used for titles and lists. */
  function deriveTitle(markdown) {
    const lines = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      let line = lines[i].trim();
      if (!line) continue;
      if (/^```/.test(line)) continue;
      line = line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^>\s?/, '')
        .replace(/^(?:[-*+]|\d+[.)])\s+/, '')
        .replace(/^\[[ xX]\]\s+/, '')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (all, target, label) => label || target)
        .replace(/<\/?[^<>]+>/g, '')
        .replace(/==(?:(?:yellow|green|blue|pink|orange)\|)?([^=]+)==/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/~~([^~]+)~~/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .trim();
      if (line) return line.slice(0, 60);
    }
    return '';
  }

  /* Plain text from markdown, for search. */
  function plainText(markdown) {
    return String(markdown == null ? '' : markdown)
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/==(?:(?:yellow|green|blue|pink|orange)\|)?([^=]+)==/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (all, target, label) => label || target)
      .replace(/[#>*_`~|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ---------- Export to Markdown ---------- */

  /* Inside one exported file, a jump link becomes a normal #anchor link. */
  function rewriteJumpLinksMarkdown(text) {
    return String(text == null ? '' : text).replace(/(!?)\[([^\]\n]+)\]\(overlay:jump\/([A-Za-z0-9_-]{1,64})(?:\s+"[^"\n]*")?\)/g, (all, bang, label, id) => {
      if (bang === '!') return all;
      return `[${label}](#jump-${id})`;
    });
  }

  function markerLabelMarkdown(label) {
    return String(label == null || !String(label).trim() ? 'Marker' : label)
      .replace(/([\\`*_{}[\]()#+.!|~=<>-])/g, '\\$1')
      .slice(0, 160);
  }

  /* Blocks to plain Markdown text. mediaUrl(id) returns a data URL, relative path, or ''. */
  function blocksToMarkdown(blocks, mediaUrl, depth = 0, opts = {}) {
    const getMedia = typeof mediaUrl === 'function' ? mediaUrl : () => '';
    const options = opts && typeof opts === 'object' ? opts : {};
    const rewrite = typeof options.rewriteText === 'function' ? options.rewriteText : rewriteJumpLinksMarkdown;
    const parts = [];
    (Array.isArray(blocks) ? blocks : []).forEach((block) => {
      if (!block || typeof block !== 'object' || depth > 12) return;
      if (block.type === 'text') {
        const text = String(rewrite(String(block.text || '').trim()) || '').trim();
        if (text) parts.push(text);
      } else if (block.type === 'marker') {
        const id = String(block.id || '');
        const label = String(block.label || 'Marker').trim() || 'Marker';
        parts.push(`<a id="jump-${esc(id)}"></a>\n\n**⚑ Jump marker: ${markerLabelMarkdown(label)}**`);
      } else if (block.type === 'image') {
        const alt = String(block.alt || block.name || 'Image').replace(/[\[\]]/g, '');
        const url = getMedia(block.mediaId);
        parts.push(url ? `![${alt}](${url})` : `*[Image: ${alt} — file not available]*`);
        if (block.drawId) {
          const draw = getMedia(block.drawId);
          if (draw) parts.push(`![Drawing on top of ${alt}](${draw})`);
        }
        const caption = String(block.caption || '').replace(/\s+/g, ' ').trim();
        if (caption) parts.push(caption);
      } else if (block.type === 'drawing') {
        const url = getMedia(block.mediaId);
        parts.push(url ? `![Drawing](${url})` : '*[Drawing — file not available]*');
      } else if (block.type === 'divider') {
        parts.push('---');
      } else if (block.type === 'zone') {
        const inner = blocksToMarkdown(block.blocks, getMedia, depth + 1, options);
        if (inner) parts.push(inner);
      } else if (block.type === 'row') {
        (Array.isArray(block.columns) ? block.columns : []).forEach((col) => {
          const inner = blocksToMarkdown(col && col.blocks, getMedia, depth + 1, options);
          if (inner) parts.push(inner);
        });
      }
    });
    return parts.join('\n\n');
  }

  /* Hashtags in a note (#topic), lower case, without repeats. */
  function hashtagsInNote(note) {
    const src = note && typeof note === 'object' ? note : {};
    const body = Array.isArray(src.blocks) ? blocksToMarkdown(src.blocks, () => '') : String(src.text || '');
    const text = `${String(src.title || '')} ${body}`;
    const out = [];
    const seen = new Set();
    const re = /(^|\s)#([a-zA-Z][a-zA-Z0-9_-]{0,30})/g;
    let m;
    while ((m = re.exec(text))) {
      const tag = m[2].toLowerCase();
      if (seen.has(tag)) continue;
      seen.add(tag);
      out.push(tag);
      if (out.length >= 30) break;
    }
    return out;
  }

  /* YAML front matter for a Markdown note export. */
  function yamlFrontMatter(note, opts) {
    const source = note && typeof note === 'object' ? note : {};
    const options = opts && typeof opts === 'object' ? opts : {};
    const body = Array.isArray(source.blocks) ? blocksToMarkdown(source.blocks, () => '') : String(source.text || '');
    const title = String(options.title || source.title || deriveTitle(body) || 'Untitled note').trim() || 'Untitled note';
    const tags = hashtagsInNote(source);
    const quote = (value) => JSON.stringify(String(value == null ? '' : value));
    const lines = ['---', `title: ${quote(title)}`];
    if (options.folderPath) lines.push(`folder: ${quote(options.folderPath)}`);
    if (source.createdAt) lines.push(`created: ${quote(source.createdAt)}`);
    if (source.updatedAt) lines.push(`updated: ${quote(source.updatedAt)}`);
    if (tags.length) lines.push(`tags: [${tags.join(', ')}]`);
    lines.push('---', '');
    return lines.join('\n');
  }

  /* One note as a Markdown document: title heading, folder line, body.
     opts.frontMatter adds YAML front matter. opts.backlinks (array of note
     titles) appends a Linked from list. */
  function noteToMarkdown(note, mediaUrl, opts) {
    const source = note && typeof note === 'object' ? note : {};
    const markdownOpts = opts && typeof opts.rewriteText === 'function' ? { rewriteText: opts.rewriteText } : {};
    const body = blocksToMarkdown(source.blocks, mediaUrl, 0, markdownOpts);
    const title = String((opts && opts.title) || source.title || deriveTitle(body) || 'Untitled note').trim() || 'Untitled note';
    const heading = opts && opts.heading ? opts.heading : '#';
    const lines = [];
    if (opts && opts.frontMatter) lines.push(yamlFrontMatter(source, { title, folderPath: opts.folderPath }).trimEnd(), '');
    lines.push(`${heading} ${title}`);
    if (opts && opts.folderPath) lines.push('', `*Folder: ${opts.folderPath}*`);
    if (opts && opts.date) lines.push('', `*Exported: ${opts.date}*`);
    lines.push('', body || '_Empty note_');
    const linked = opts && Array.isArray(opts.backlinks) ? opts.backlinks.map((name) => String(name || '').trim()).filter(Boolean) : [];
    if (linked.length) {
      lines.push('', '## Linked from', '');
      linked.forEach((name) => lines.push(`- [[${name}]]`));
    }
    return `${lines.join('\n').trim()}\n`;
  }

  function noteOrder(a, b) {
    return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  }

  /* All notes and folders as one Markdown file. Folders keep their paths. */
  function exportAllMarkdown(notes, folders, mediaUrl, opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const list = Array.isArray(notes) ? notes.filter((n) => n && typeof n === 'object') : [];
    const folderList = Array.isArray(folders) ? folders.filter((f) => f && typeof f === 'object' && f.id) : [];
    const byId = new Map(folderList.map((f) => [f.id, f]));
    const childrenOf = new Map();
    folderList.forEach((f) => {
      const key = f.parentId && byId.has(f.parentId) && f.parentId !== f.id ? f.parentId : null;
      if (!childrenOf.has(key)) childrenOf.set(key, []);
      childrenOf.get(key).push(f);
    });
    childrenOf.forEach((arr) => arr.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')) || String(a.createdAt || '').localeCompare(String(b.createdAt || ''))));
    const pathOf = (folder) => {
      const parts = [];
      const seen = new Set();
      let cur = folder;
      while (cur && !seen.has(cur.id) && parts.length < 100) {
        parts.unshift(String(cur.name || 'Folder'));
        seen.add(cur.id);
        cur = cur.parentId ? byId.get(cur.parentId) : null;
      }
      return parts.join(' / ');
    };
    const notesIn = new Map();
    const unfiled = [];
    list.forEach((note) => {
      const fid = note.folderId && byId.has(note.folderId) ? note.folderId : null;
      if (!fid) unfiled.push(note);
      else {
        if (!notesIn.has(fid)) notesIn.set(fid, []);
        notesIn.get(fid).push(note);
      }
    });
    notesIn.forEach((arr) => arr.sort(noteOrder));
    unfiled.sort(noteOrder);
    const incoming = options.backlinks ? linkIndex(options.allNotes || list, folderList, options.aliases).incoming : null;
    const perNoteOpts = (note) => ({
      heading: '###',
      frontMatter: Boolean(options.frontMatter),
      backlinks: incoming ? incoming.get(note.id) || [] : null,
    });
    const titleFor = (note) => {
      const body = blocksToMarkdown(note.blocks, mediaUrl);
      return String(note.title || deriveTitle(body) || 'Untitled note').trim() || 'Untitled note';
    };
    const day = options.date || '';
    const title = options.title || 'Overlay Notes';
    const out = [`# ${title}`, '', day ? `Exported: ${day}` : '', ''].filter((line, i, arr) => line !== '' || arr[i - 1] !== '');
    if (options.contents !== false && (list.length || folderList.length)) {
      const contents = [];
      const walkContents = (parentId, depth) => {
        (childrenOf.get(parentId) || []).forEach((folder) => {
          const pad = '  '.repeat(depth);
          contents.push(`${pad}- Folder: ${pathOf(folder)}`);
          (notesIn.get(folder.id) || []).forEach((note) => contents.push(`${pad}  - ${titleFor(note)}`));
          walkContents(folder.id, depth + 1);
        });
      };
      walkContents(null, 0);
      if (unfiled.length) {
        contents.push('- Unfiled');
        unfiled.forEach((note) => contents.push(`  - ${titleFor(note)}`));
      }
      if (contents.length) out.push('## Contents', '', ...contents, '');
    }
    const walk = (parentId) => {
      (childrenOf.get(parentId) || []).forEach((folder) => {
        const bucket = notesIn.get(folder.id) || [];
        const kids = childrenOf.get(folder.id) || [];
        if (bucket.length) {
          out.push(`## Folder: ${pathOf(folder)}`, '');
          bucket.forEach((note) => out.push(noteToMarkdown(note, mediaUrl, perNoteOpts(note)).trim(), '', '---', ''));
        } else if (!kids.length) {
          out.push(`## Folder: ${pathOf(folder)}`, '', '_No notes in this folder._', '', '---', '');
        }
        walk(folder.id);
      });
    };
    walk(null);
    if (unfiled.length) {
      out.push('## Unfiled', '');
      unfiled.forEach((note) => out.push(noteToMarkdown(note, mediaUrl, perNoteOpts(note)).trim(), '', '---', ''));
    }
    if (!list.length && !folderList.length) out.push('_No notes yet._', '');
    let text = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    /* A note that ends with a divider must not double the note rule. */
    while (text.includes('\n---\n\n---\n')) text = text.replace(/\n---\n\n---\n/g, '\n---\n');
    /* Drop a trailing rule left by the last note. */
    text = text.replace(/\n+---\s*$/, '');
    return `${text}\n`;
  }

  /* One folder and its subfolders as one Markdown file. */
  function exportFolderMarkdown(notes, folders, folderId, mediaUrl, opts) {
    const folderList = Array.isArray(folders) ? folders.filter((f) => f && typeof f === 'object' && f.id) : [];
    const byId = new Map(folderList.map((f) => [f.id, f]));
    const root = byId.get(folderId);
    if (!root) return '';
    const inside = (fid) => {
      let cur = byId.get(fid);
      let guard = 0;
      while (cur && guard < 200) {
        if (cur.id === root.id) return true;
        cur = cur.parentId ? byId.get(cur.parentId) : null;
        guard += 1;
      }
      return false;
    };
    const subtreeFolders = folderList.filter((f) => inside(f.id));
    const subtreeIds = new Set(subtreeFolders.map((f) => f.id));
    const subtreeNotes = (Array.isArray(notes) ? notes : []).filter((n) => n && n.folderId && subtreeIds.has(n.folderId));
    const mapped = subtreeFolders.map((f) => (f.id === root.id ? { ...f, parentId: null } : { ...f, parentId: subtreeIds.has(f.parentId) ? f.parentId : null }));
    const base = opts && typeof opts === 'object' ? opts : {};
    return exportAllMarkdown(subtreeNotes, mapped, mediaUrl, { ...base, title: base.title || root.name, allNotes: base.allNotes || notes });
  }

  /* Incoming and outgoing note links (wiki links, aliases and overlay:note links). */
  function linkIndex(notes, folders, aliasMap) {
    const list = Array.isArray(notes) ? notes.filter((note) => note && typeof note === 'object') : [];
    const folderList = Array.isArray(folders) ? folders : [];
    const byTitle = new Map();
    const byAlias = new Map();
    list.forEach((note) => {
      const title = noteDisplayTitle(note).toLowerCase();
      if (title) byTitle.set(title, note.id || '');
    });
    if (aliasMap && typeof aliasMap === 'object') {
      Object.keys(aliasMap).forEach((noteId) => {
        if (!list.some((note) => note.id === noteId)) return;
        (Array.isArray(aliasMap[noteId]) ? aliasMap[noteId] : []).forEach((alias) => {
          const key = String(alias || '').trim().toLowerCase();
          if (key && !byTitle.has(key) && !byAlias.has(key)) byAlias.set(key, noteId);
        });
      });
    }
    const incoming = new Map();
    const outgoing = new Map();
    list.forEach((note) => {
      const out = new Set();
      const text = typeof note.text === 'string' && note.text ? note.text : blocksToMarkdown(note.blocks || [], () => '');
      linksInText(text).forEach((link) => {
        let targetId = '';
        if (link.wiki) {
          const rawTarget = String(link.target || '').trim();
          const hashAt = rawTarget.indexOf('#');
          const target = (hashAt > 0 ? rawTarget.slice(0, hashAt) : rawTarget).trim();
          const key = target.toLowerCase();
          if (!key || /^folder\s*:/.test(key)) return;
          if (byTitle.has(key)) targetId = byTitle.get(key);
          else if (byAlias.has(key)) targetId = byAlias.get(key);
        } else if (link.info && link.info.kind === 'note' && link.info.id) {
          targetId = link.info.id;
        }
        if (!targetId || targetId === note.id) return;
        out.add(targetId);
        const title = noteDisplayTitle(note);
        if (!incoming.has(targetId)) incoming.set(targetId, []);
        const arr = incoming.get(targetId);
        if (!arr.includes(title)) arr.push(title);
      });
      outgoing.set(note.id, out);
    });
    return { incoming, outgoing };
  }

  /* Notes with no links in and no links out (folder links do not count). */
  function orphanNotes(notes, folders, aliasMap) {
    const list = Array.isArray(notes) ? notes.filter((note) => note && typeof note === 'object') : [];
    const { incoming, outgoing } = linkIndex(list, folders, aliasMap);
    return list
      .filter((note) => {
        const out = outgoing.get(note.id);
        const inc = incoming.get(note.id);
        return (!out || out.size === 0) && (!inc || inc.length === 0);
      })
      .map((note) => ({ id: note.id || '', title: noteDisplayTitle(note) }))
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  /* Titles of notes that link to noteId. */
  function backlinkTitles(notes, noteId, folders, aliasMap) {
    return (linkIndex(notes, folders, aliasMap).incoming.get(noteId) || []).slice();
  }

  /* Strip Markdown marks for a plain-text paste. Keeps words and line breaks. */
  function stripMarkdownMarks(text) {
    const lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let fence = false;
    lines.forEach((line) => {
      if (/^\s*```/.test(line)) {
        fence = !fence;
        return;
      }
      if (fence) {
        out.push(line);
        return;
      }
      let next = line
        .replace(/^\s{0,3}#{1,6}\s+/, '')
        .replace(/^\s{0,3}>\s?/, '')
        .replace(/^\s{0,3}(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, '');
      next = next
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (all, target, label) => String(label || target).trim())
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/==(?:(?:yellow|green|blue|pink|orange)\|)?([^=]+)==/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/~~([^~]+)~~/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1');
      out.push(next);
    });
    return out.join('\n');
  }

  function syllableCount(word) {
    let w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const groups = w.match(/[aeiouy]{1,2}/g);
    return Math.max(1, groups ? groups.length : 0);
  }

  /* Flesch Reading Ease for plain text: 100 = very easy, 0 = very hard. */
  function readabilityScore(text) {
    const clean = stripMarkdownMarks(text).replace(/\s+/g, ' ').trim();
    const words = clean ? clean.match(/[A-Za-z0-9]+(?:['\u2019-][A-Za-z0-9]+)*/g) || [] : [];
    if (!words.length) return { words: 0, sentences: 0, syllables: 0, score: 0, label: 'No text' };
    const sentences = Math.max(1, (clean.match(/[.!?]+(?:\s|$)/g) || []).length);
    const syllables = words.reduce((total, word) => total + syllableCount(word), 0);
    const raw = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length);
    const score = Math.max(0, Math.min(100, Math.round(raw)));
    let label = 'Very hard';
    if (score >= 90) label = 'Very easy';
    else if (score >= 80) label = 'Easy';
    else if (score >= 70) label = 'Fairly easy';
    else if (score >= 60) label = 'Plain English';
    else if (score >= 50) label = 'Fairly hard';
    else if (score >= 30) label = 'Hard';
    return { words: words.length, sentences, syllables, score, label };
  }

  /* Clean a list of note aliases from text (comma or newline) or an array. */
  function normalizeAliasList(input) {
    const raw = Array.isArray(input) ? input : String(input == null ? '' : input).split(/[,\n]/);
    const out = [];
    const seen = new Set();
    raw.forEach((part) => {
      const alias = String(part == null ? '' : part).replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!alias) return;
      const key = alias.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(alias);
    });
    return out.slice(0, 12);
  }

  /* Rename one #hashtag in Markdown text. Returns { text, count }. */
  function renameTagInMarkdown(text, from, to) {
    const clean = (value) => String(value == null ? '' : value).trim().replace(/^#/, '').toLowerCase();
    const a = clean(from);
    const b = clean(to);
    const src = String(text == null ? '' : text);
    if (!a || !b || !/^[a-z][a-z0-9_-]{0,30}$/.test(b) || a === b) return { text: src, count: 0 };
    let count = 0;
    const out = src.replace(/(^|[\s(])#([A-Za-z][A-Za-z0-9_-]{0,30})\b/g, (all, lead, tag) => {
      if (tag.toLowerCase() !== a) return all;
      count += 1;
      return `${lead}#${b}`;
    });
    return { text: out, count };
  }

  /* Markdown text as a new note. The first "# Heading" line becomes the title. */
  function importMarkdownToNote(markdown, titleOverride) {
    const lines = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n').split('\n');
    let title = String(titleOverride == null ? '' : titleOverride).trim().slice(0, 120);
    let start = 0;
    while (start < lines.length && !lines[start].trim()) start += 1;
    const h1 = start < lines.length ? /^#\s+(.+?)\s*#*\s*$/.exec(lines[start]) : null;
    if (h1) {
      if (!title) title = plainText(h1[1]).slice(0, 120) || 'Untitled note';
      start += 1;
    } else {
      start = 0;
    }
    let body = lines.slice(start).join('\n');
    body = body.replace(/^\n+/, '').replace(/\s+$/, '');
    if (!title) title = deriveTitle(body) || 'Untitled note';
    return {
      title,
      blocks: [{ id: 'import-1', type: 'text', text: body.slice(0, 200000), htmlOk: false, size: 0 }],
    };
  }

  /* Words in a plain text string: split on runs of white space. */
  function countWords(text) {
    const list = String(text == null ? '' : text).trim().match(/\S+/g);
    return list ? list.length : 0;
  }

  /* Meta line label shared by the editor word counter: count and reading time. */
  function wordMetaLabel(wordCount, minutes) {
    const n = Math.max(0, Math.floor(Number(wordCount) || 0));
    const min = Math.max(0, Math.floor(Number(minutes) || 0));
    return `${n} ${n === 1 ? 'word' : 'words'} · ${min} min read`;
  }

  /* Markdown table from rows of cell text. Without a header the first row stays empty. */
  function tableMarkdown(rows, opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const list = (Array.isArray(rows) ? rows : []).map((row) => (Array.isArray(row) ? row : []));
    const cols = Math.max(1, Math.floor(Number(o.cols) || (list[0] ? list[0].length : 1) || 1));
    const cell = (value) => String(value == null ? '' : value).replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ').trim();
    const line = (values) => `| ${Array.from({ length: cols }, (_, i) => cell(values[i]) || ' ').join(' | ')} |`;
    const sep = `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`;
    const header = o.header !== false;
    if (header) {
      const first = list[0] || [];
      return [line(first), sep].concat(list.slice(1).map(line)).join('\n');
    }
    return [line([]), sep].concat(list.map(line)).join('\n');
  }

  return {
    HIGHLIGHTS,
    BROWSER_KEYS,
    TAB_IDS,
    countWords,
    wordMetaLabel,
    tableMarkdown,
    esc,
    hasRawHtml,
    sanitizeHtml,
    isHttpUrl,
    browserKey,
    classifyLink,
    headingSlug,
    headingSlugs,
    tableOfContents,
    renderInline,
    renderMarkdown,
    renderLine,
    lineChunks,
    linksInText,
    noteSearchQuery,
    matchesNoteQuery,
    outlineFromBlocks,
    brokenWikiLinks,
    parseNumericCell,
    tableColumnTotals,
    hashtagsInNote,
    yamlFrontMatter,
    linkIndex,
    orphanNotes,
    backlinkTitles,
    stripMarkdownMarks,
    syllableCount,
    readabilityScore,
    normalizeAliasList,
    renameTagInMarkdown,
    importMarkdownToNote,
    reminderDefaultsFromNote,
    checklistLinesFromText,
    addTasksToChecklist,
    NOTE_VERSION_LIMIT,
    pushNoteVersion,
    versionPreview,
    deriveTitle,
    plainText,
    blocksToMarkdown,
    noteToMarkdown,
    exportAllMarkdown,
    exportFolderMarkdown,
    rewriteJumpLinksMarkdown,
  };
});
