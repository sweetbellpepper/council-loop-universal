/**
 * Deterministic Markdown formatter, strict source URL validator,
 * Table-of-Contents (TOC) injector, and bidirectional citation linker.
 * Zero external dependencies, zero LLM calls.
 */

const TOC_START = '<!-- COUNCIL-LOOP:TOC:START -->';
const TOC_END = '<!-- COUNCIL-LOOP:TOC:END -->';
const REFS_START = '<!-- COUNCIL-LOOP:REFS:START -->';
const REFS_END = '<!-- COUNCIL-LOOP:REFS:END -->';

const LOCAL_FILE_EXT_RE =
  /\.(?:md|markdown|txt|pdf|json|ya?ml|toml|csv|tsv|xlsx?|docx?|pptx?|html?|xml|sql|py|mjs|cjs|js|ts|tsx|jsx|go|rs|java|kt|sh|ps1|log)$/i;

/**
 * Detect whether a document is predominantly CJK (Chinese) or English.
 * Defaults to English for open-source usage, mirroring Chinese automatically when CJK dominates.
 */
export function detectDocumentLanguage(markdown) {
  const text = String(markdown || '');
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  return cjk >= 24 && cjk * 3 >= latin ? 'zh' : 'en';
}

function escapeMdLinkText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function encodeMarkdownUrl(url) {
  return String(url || '')
    .trim()
    .replace(/\s/g, '%20')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
}

function isValidHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!/^https?:\/\//i.test(s) || /\s/.test(s)) return false;
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (!parsed.hostname) return false;
    return parsed.hostname === 'localhost' || parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

function normalizeLocalFilePath(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;

  if (/^file:\/\//i.test(s)) {
    const rest = s.slice(7);
    return rest.length > 1 ? s : null;
  }
  // Windows absolute path e.g. C:\foo\bar.md or C:/foo/bar.md
  if (/^[a-zA-Z]:[\\/]/.test(s)) {
    const posix = s.replace(/\\/g, '/');
    return `file:///${posix}`;
  }
  // POSIX absolute path e.g. /Users/alice/doc.md
  if (/^\/[^\s/].+/.test(s)) {
    return `file://${s}`;
  }
  // Relative workspace file path e.g. ./docs/spec.md or docs/spec.md
  if ((s.startsWith('./') || s.startsWith('../') || /[\\/]/.test(s)) && LOCAL_FILE_EXT_RE.test(s)) {
    return s.replace(/\\/g, '/');
  }
  return null;
}

function deriveTitleFromUrl(url) {
  const s = String(url || '').trim();
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      const pathTail = parsed.pathname.replace(/\/+$/, '').split('/').filter(Boolean).pop();
      return pathTail ? `${parsed.hostname} — ${decodeURIComponent(pathTail)}` : parsed.hostname;
    } catch {
      return s;
    }
  }
  const clean = s.replace(/^file:\/\/\/?/i, '');
  const base = clean.split('/').filter(Boolean).pop();
  return base || clean;
}

/**
 * Parse a single source descriptor (string or structured object) into
 * `{ title, url, type }` where type is 'web' | 'local_file' | 'standard_offline'.
 */
function parseSingleSource(input, fallbackType = null) {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const rawTitle = String(input.title || input.source_title || '').trim();
    const rawUrl = String(input.url || input.source_url || '').trim();
    const explicitType = String(input.type || input.source_type || fallbackType || '')
      .trim()
      .toLowerCase();

    if (explicitType === 'standard_offline') {
      const title = rawTitle || rawUrl;
      if (!title) {
        throw new Error(
          'Invalid offline standard source: provide a non-empty source_title (e.g. "ISO/IEC 27001:2022" or "GB 50016-2014 Section 5.5.8").'
        );
      }
      return {
        title,
        url: isValidHttpUrl(rawUrl) ? rawUrl : null,
        type: isValidHttpUrl(rawUrl) ? 'web' : 'standard_offline',
      };
    }

    if (isValidHttpUrl(rawUrl)) {
      return {
        title: rawTitle || deriveTitleFromUrl(rawUrl),
        url: rawUrl,
        type: 'web',
      };
    }

    const localUrl = normalizeLocalFilePath(rawUrl);
    if (localUrl) {
      return {
        title: rawTitle || deriveTitleFromUrl(localUrl),
        url: localUrl,
        type: 'local_file',
      };
    }

    throw new Error(
      `Invalid evidence source "${rawTitle || rawUrl || '(empty)'}": missing clickable URL. ` +
        'Provide a full "source_url" (https://... verbatim from search_web, or a local file path from read_file), ' +
        'or explicitly set source_type="standard_offline" for offline published standards.'
    );
  }

  // String form (legacy or shorthand): try extracting embedded Markdown link, pipe-delimited URL, or parenthesized URL
  const str = String(input || '').trim();
  const explicitType = String(fallbackType || '').trim().toLowerCase();

  if (!str) {
    throw new Error('Evidence source must be non-empty.');
  }

  if (explicitType === 'standard_offline') {
    return { title: str, url: null, type: 'standard_offline' };
  }

  // Pattern 1: Markdown link "[Title](https://...)" or "[Title](file:///...)"
  const mdLinkMatch = str.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
  if (mdLinkMatch) {
    return parseSingleSource({ title: mdLinkMatch[1], url: mdLinkMatch[2] }, explicitType);
  }

  // Pattern 2: Bare HTTP(S) URL
  if (isValidHttpUrl(str)) {
    return { title: deriveTitleFromUrl(str), url: str, type: 'web' };
  }

  // Pattern 3: Bare local file path
  const directLocal = normalizeLocalFilePath(str);
  if (directLocal) {
    return { title: deriveTitleFromUrl(directLocal), url: directLocal, type: 'local_file' };
  }

  // Pattern 4: "Title | https://..." or "Title - https://..." or "Title (https://...)"
  const embeddedUrlMatch = str.match(/(https?:\/\/[^\s)<>]+|file:\/\/\/?[^\s)<>]+)/i);
  if (embeddedUrlMatch) {
    const rawUrl = embeddedUrlMatch[1].replace(/[.,;:'"]+$/, '');
    const titlePart = str
      .replace(embeddedUrlMatch[0], '')
      .replace(/[()（）|\-—:：]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return parseSingleSource({ title: titlePart || deriveTitleFromUrl(rawUrl), url: rawUrl }, explicitType);
  }

  // Pattern 5: "Title | /path/to/file.md" or "Title | C:\path\file.md"
  if (str.includes('|')) {
    const [left, right] = str.split('|').map((p) => p.trim());
    const localRight = normalizeLocalFilePath(right);
    if (localRight) {
      return { title: left || deriveTitleFromUrl(localRight), url: localRight, type: 'local_file' };
    }
  }

  throw new Error(
    `Invalid evidence source "${str}": bare domains or plain titles without clickable URLs are not allowed. ` +
      'Provide full "source_title" + "source_url" (https://... verbatim from search_web or a local file path), ' +
      'or set source_type="standard_offline" for offline published standards.'
  );
}

/**
 * Normalize and strictly validate evidence sources supplied to add_evidence.
 */
export function normalizeAndValidateSources({
  source,
  source_title,
  source_url,
  source_type,
  sources,
} = {}) {
  const result = [];

  if (Array.isArray(sources) && sources.length > 0) {
    for (const s of sources) {
      result.push(parseSingleSource(s, source_type));
    }
  } else if (source_title || source_url) {
    result.push(
      parseSingleSource(
        { title: source_title, url: source_url, type: source_type },
        source_type
      )
    );
  } else if (source) {
    result.push(parseSingleSource(source, source_type));
  } else {
    throw new Error(
      'Missing evidence source. Provide "source_title" + "source_url" (or "sources" array, or legacy "source" containing a full URL).'
    );
  }

  // Deduplicate within the same evidence call
  const seen = new Set();
  const deduped = [];
  for (const item of result) {
    const key = `${item.type}|${(item.url || item.title).toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(item);
    }
  }
  return deduped;
}

/**
 * Canonical string representation for legacy `source` / dedup comparison.
 */
export function formatSourceCanonical(src) {
  if (!src) return '';
  if (src.type === 'standard_offline' || !src.url) {
    return `${src.title} [standard_offline]`;
  }
  return `${src.title} | ${src.url}`;
}

/**
 * Escape literal currency `$` immediately before digits (e.g. `$15k`, `S$20,001`, `-$801`)
 * so KaTeX-enabled Markdown viewers never misparse pairs of currency signs as inline LaTeX math.
 * Leaves genuine LaTeX math (e.g. `$x+y$`, `$\alpha$`), already-escaped `\$`, inline code,
 * and URLs inside markdown links completely untouched.
 */
export function escapeCurrencyDollarsInProse(text) {
  const s = String(text || '');
  // Protect inline code spans and markdown link destinations `](...)`
  const protectedRe = /(`[^`]+`|\]\([^)]*\))/g;
  return s
    .split(protectedRe)
    .map((seg, idx) => (idx % 2 === 1 ? seg : seg.replace(/(?<!\\)\$(?=\d)/g, '\\$')))
    .join('');
}

/**
 * Human-facing clickable Markdown source formatting for draft & final proposals.
 */
export function formatSourceForMarkdown(src) {
  if (!src) return '';
  if (src.type === 'standard_offline' || !src.url) {
    return `${escapeCurrencyDollarsInProse(src.title)} *(offline standard)*`;
  }
  return `[${escapeCurrencyDollarsInProse(escapeMdLinkText(src.title))}](${encodeMarkdownUrl(src.url)})`;
}

/**
 * Compact token-saving source summary for blind review packages (strips long tracking query strings).
 */
export function formatSourceForBlindReview(src) {
  if (!src) return '';
  if (src.type === 'standard_offline' || !src.url) {
    return `${src.title} (offline standard)`;
  }
  if (src.type === 'web') {
    try {
      const host = new URL(src.url).hostname.replace(/^www\./i, '');
      return `${src.title} (${host})`;
    } catch {
      return src.title;
    }
  }
  return `${src.title} (local file)`;
}

/**
 * Resolve structured sources from an evidence_bank item (supports both v1.1 structured & legacy v1.0 items).
 */
export function getItemStructuredSources(item) {
  if (Array.isArray(item.sources_structured) && item.sources_structured.length > 0) {
    return item.sources_structured;
  }
  const rawList = Array.isArray(item.sources) && item.sources.length > 0 ? item.sources : [item.source];
  return rawList.filter(Boolean).map((raw) => {
    try {
      return parseSingleSource(raw);
    } catch {
      return { title: String(raw).trim(), url: null, type: 'standard_offline' };
    }
  });
}

function isReferencesHeading(rawTitle) {
  const clean = String(rawTitle || '')
    .replace(/[《》「」【】*`]/g, '')
    .replace(/^[\d一二三四五六七八九十]+[\.、\s:：-]+/, '')
    .trim();
  return /^(?:evidence\s+references?|references?|evidence\s+bank|bibliography|参考证据索引|参考文献|证据索引|参考来源)(?:\s*[(（].*[)）])?$/i.test(
    clean
  );
}

/**
 * Strip previously generated council-loop TOC, References block, explicit anchors,
 * inline citation link wrappers, and (optionally) a trailing manual references section
 * so rendering is 100% idempotent across V1 -> V2 -> V3 re-saves.
 */
export function stripAutoGeneratedArtifacts(markdown, { stripTrailingManualRefs = false } = {}) {
  let text = String(markdown || '').replace(/\r\n/g, '\n');

  // 1. Remove bounded TOC and REFS blocks
  text = text.replace(
    new RegExp(`\\n*${TOC_START}[\\s\\S]*?${TOC_END}\\n*`, 'g'),
    '\n\n'
  );
  text = text.replace(
    new RegExp(`\\n*${REFS_START}[\\s\\S]*?${REFS_END}\\n*`, 'g'),
    '\n\n'
  );

  // 2. Process line-by-line (skipping fenced code blocks) to remove standalone anchors and unwrap inline links
  const lines = text.split('\n');
  const cleanedLines = [];
  let inFence = false;
  let fenceChar = '';

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      cleanedLines.push(line);
      continue;
    }

    if (inFence) {
      cleanedLines.push(line);
      continue;
    }

    // Drop standalone council-loop section anchor lines
    if (/^\s*<a\s+id="sec-[a-z0-9-]+"><\/a>\s*$/i.test(line)) {
      continue;
    }

    // Unwrap council-loop superscript wrappers, inline cite anchors & clickable links back to clean [N]
    const unwrapped = line
      .replace(
        /<sup>((?:<a\s+id="cite-\d+"><\/a>|\[\[\d+\]\]\(#ref-\d+\))+)<\/sup>/gi,
        '$1'
      )
      .replace(/<a\s+id="cite-\d+"><\/a>/gi, '')
      .replace(/\[\[(\d+)\]\]\(#ref-\1\)/g, '[$1]');
    cleanedLines.push(unwrapped);
  }

  // 3. Optionally strip a trailing manual LLM-written References section so there are never duplicates
  let finalLines = cleanedLines;
  if (stripTrailingManualRefs) {
    let lastHeadingIdx = -1;
    let lastHeadingIsRef = false;
    let inF = false;
    let fChar = '';

    for (let i = 0; i < cleanedLines.length; i++) {
      const l = cleanedLines[i];
      const fm = l.match(/^\s*(```+|~~~+)/);
      if (fm) {
        const m = fm[1][0];
        if (!inF) {
          inF = true;
          fChar = m;
        } else if (m === fChar) {
          inF = false;
          fChar = '';
        }
        continue;
      }
      if (inF) continue;
      const hm = l.match(/^(#{2,3})\s+(.+?)\s*#*$/);
      if (hm) {
        lastHeadingIdx = i;
        lastHeadingIsRef = isReferencesHeading(hm[2]);
      }
    }

    if (lastHeadingIsRef && lastHeadingIdx > 0) {
      let cutIdx = lastHeadingIdx;
      // Also trim an immediately preceding horizontal rule (---)
      let probe = cutIdx - 1;
      while (probe >= 0 && cleanedLines[probe].trim() === '') probe--;
      if (probe >= 0 && /^\s*[-*_]{3,}\s*$/.test(cleanedLines[probe])) {
        cutIdx = probe;
      }
      finalLines = cleanedLines.slice(0, cutIdx);
    }
  }

  return finalLines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/**
 * Check whether an index in a line sits inside unclosed parentheses or quotation marks,
 * preventing accidental splitting of parenthetical or quoted inline references like `（①+③）`.
 */
function isInsideParensOrQuotes(str, index) {
  let parenDepth = 0;
  let cnQuoteDepth = 0;
  let asciiDoubleQuotes = 0;
  for (let i = 0; i < index; i++) {
    const ch = str[i];
    if (ch === '(' || ch === '（') parenDepth++;
    else if ((ch === ')' || ch === '）') && parenDepth > 0) parenDepth--;
    else if (ch === '“') cnQuoteDepth++;
    else if (ch === '”' && cnQuoteDepth > 0) cnQuoteDepth--;
    else if (ch === '"') asciiDoubleQuotes++;
  }
  return parenDepth > 0 || cnQuoteDepth > 0 || asciiDoubleQuotes % 2 === 1;
}

/**
 * Expand genuine inline `① ...；② ...` parallel enumerations in prose into cleanly indented
 * sub-bullets (strictly skipping code fences, tables, blockquotes, headings, deeply nested lines,
 * and parenthetical/quoted mentions). 100% idempotent.
 */
function expandInlineCircledLine(line) {
  if (!line.includes('①') || !line.includes('②')) return line;
  if (/^\s*(?:#|>|\||```|~~~)/.test(line)) return line;
  // Cap list indentation at 2 levels (skip already deeply nested >= 4 spaces)
  if (/^\s{4,}/.test(line)) return line;

  const firstIdx = line.indexOf('①');
  if (firstIdx === -1 || isInsideParensOrQuotes(line, firstIdx)) return line;

  const prefix = line.slice(0, firstIdx).replace(/[：:]\s*$/, '').trimEnd();
  const tail = line.slice(firstIdx);
  const parts = tail.split(/(?:；|;)\s*(?=[②③④⑤⑥⑦⑧⑨⑩])/);
  if (parts.length < 2) return line;

  // Compute exact CommonMark child indent matching parent marker width (`- ` -> 2, `1. ` -> 3)
  const parentMatch = line.match(/^(\s*(?:[-*]|\d+\.)\s+)/);
  const subIndent = parentMatch ? ' '.repeat(parentMatch[1].length) : '';

  const out = [];
  if (prefix) {
    out.push(`${prefix}：`);
  }
  for (let i = 0; i < parts.length; i++) {
    let item = parts[i].trim();
    if (!item) continue;
    const isLast = i === parts.length - 1;
    const textWithoutTrailingCites = item.replace(/(?:\s*\[\d+\])+$/g, '').trim();
    if (!/[。！!；;：:.]$/.test(textWithoutTrailingCites)) {
      item += isLast ? '。' : '；';
    }
    out.push(`${subIndent}- ${item}`);
  }
  return out.length >= 2 ? out.join('\n') : line;
}

/**
 * Deterministic, 100% idempotent readability normalization for final proposal markdown:
 * 1. Escapes literal currency `$` before digits (preventing KaTeX math corruption).
 * 2. Expands genuine inline `①...；②...` prose lists into aligned sub-bullets.
 * 3. Inserts `<br>` inside table cells before parallel `②/③/④` steps or multi-condition `；或`.
 * 4. Ensures blank lines before and after H2/H3/H4 headings.
 * 5. Adds breathing blank lines between long (>85 visible chars) top-level parallel list items.
 * Strictly skips fenced code blocks and inline code spans.
 */
export function normalizeProposalReadability(markdown) {
  const rawLines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const pass1 = [];
  let inFence = false;
  let fenceChar = '';

  for (const line of rawLines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      pass1.push(line);
      continue;
    }

    if (inFence) {
      pass1.push(line);
      continue;
    }

    // 1. Escape currency `$` safely outside inline code & markdown link URLs
    let processed = escapeCurrencyDollarsInProse(line);

    // 2. Table body rows: add `<br>` for parallel `①/②/③` steps and multi-condition `；或`
    if (/^\|/.test(processed) && !/^\|[\s:|-]+\|$/.test(processed)) {
      const parts = processed.split(/(`[^`]+`)/g);
      processed = parts
        .map((seg, idx) => {
          if (idx % 2 === 1) return seg;
          let s = seg;
          if (s.includes('①') && s.includes('②')) {
            s = s.replace(/(?:；|;)\s*(?=[②③④⑤⑥⑦⑧⑨⑩])/g, '；<br>');
          }
          s = s.replace(/；(?=或)/g, '；<br>');
          return s;
        })
        .join('');
      pass1.push(processed);
      continue;
    }

    // 3. Expand genuine inline `①...；②...` prose lists
    const expanded = expandInlineCircledLine(processed);
    if (expanded.includes('\n')) {
      pass1.push(...expanded.split('\n'));
    } else {
      pass1.push(expanded);
    }
  }

  // Pass 2: Heading blank-line hygiene (H2–H4) & breathing space between long top-level list items
  const pass2 = [];
  inFence = false;
  fenceChar = '';

  // Visual display width: CJK characters count as 2 columns, ASCII as 1 column.
  // 130 columns ≈ 65 Chinese chars or 130 English chars (~1.5–2 full wrapped lines).
  const visualWidth = (s) => {
    const clean = String(s || '')
      .replace(/<[^>]+>/g, '')
      .replace(/\[(\d+)\]/g, '')
      .replace(/\*\*/g, '')
      .trim();
    const cjk = (clean.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g) || []).length;
    return clean.length + cjk;
  };

  for (let i = 0; i < pass1.length; i++) {
    const line = pass1[i];
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      pass2.push(line);
      continue;
    }

    if (inFence) {
      pass2.push(line);
      continue;
    }

    const prev = pass2.length > 0 ? pass2[pass2.length - 1] : '';
    const isH2to4 = /^#{2,4}\s+/.test(line);
    const prevIsH2to4 = /^#{2,4}\s+/.test(prev);

    // Ensure blank line before H2–H4 (unless start of doc, already blank, or anchor line)
    if (
      isH2to4 &&
      prev.trim() !== '' &&
      !/^\s*<a\s+id="sec-[a-z0-9-]+"><\/a>\s*$/i.test(prev)
    ) {
      pass2.push('');
    }

    // Ensure blank line after H2–H4 (unless current line is already blank)
    if (prevIsH2to4 && line.trim() !== '') {
      pass2.push('');
    }

    // Add natural breathing blank line before substantive top-level parallel list items (>85 visible chars)
    const isTopLevelItem = /^(?:- |\d+\. )/.test(line);
    const lastEmitted = pass2.length > 0 ? pass2[pass2.length - 1] : '';
    const lastWasProseOrList =
      lastEmitted.trim() !== '' &&
      !/^#{1,6}\s+/.test(lastEmitted) &&
      !/^>/.test(lastEmitted) &&
      !/^\|/.test(lastEmitted) &&
      !/^[-*_]{3,}$/.test(lastEmitted.trim()) &&
      !/^\s*<a\s+id=/.test(lastEmitted);

    if (
      isTopLevelItem &&
      lastWasProseOrList &&
      (visualWidth(line) >= 130 || visualWidth(lastEmitted) >= 130)
    ) {
      pass2.push('');
    }

    pass2.push(line);
  }

  return pass2.join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Transform valid inline citations `[N]` into grouped superscript clickable
 * `<sup>[[N]](#ref-N)</sup>` links with a `<a id="cite-N"></a>` return anchor
 * on the first occurrence.
 * Skips fenced code blocks, inline code spans, and existing markdown links.
 */
function transformInlineCitations(markdown, validIdSet) {
  const lines = markdown.split('\n');
  const out = [];
  const citedIds = new Set();
  const firstAnchored = new Set();
  const ghostIds = new Set();

  let inFence = false;
  let fenceChar = '';

  // Tokenize line into protected segments (inline code or existing markdown links) vs plain prose
  const protectedTokenRe = /(`[^`]+`|\[[^\]]*\]\([^)]*\))/g;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      out.push(line);
      continue;
    }

    if (inFence) {
      out.push(line);
      continue;
    }

    const isHeadingLine = /^#{1,6}\s+/.test(line);
    const parts = line.split(protectedTokenRe);

    const transformed = parts
      .map((part, idx) => {
        // Odd indices are protected inline-code / existing-link captures
        if (idx % 2 === 1) return part;

        // Match consecutive plain numeric citation tokens `[1]` or `[1][2]` or `[1] [2]`
        return part.replace(/(\s*)(\[\d+\](?:\s*\[\d+\])*)(?!\()/g, (fullMatch, leadingWs, group) => {
          const nums = Array.from(group.matchAll(/\[(\d+)\]/g)).map((m) => parseInt(m[1], 10));
          const validChunks = [];
          const renderedSegments = [];

          const flushValid = () => {
            if (validChunks.length > 0) {
              renderedSegments.push(`<sup>${validChunks.join('')}</sup>`);
              validChunks.length = 0;
            }
          };

          for (const num of nums) {
            if (!Number.isInteger(num) || num < 1 || !validIdSet.has(num)) {
              if (Number.isInteger(num) && num >= 1) ghostIds.add(num);
              flushValid();
              renderedSegments.push(`[${num}]`);
              continue;
            }
            citedIds.add(num);
            if (!isHeadingLine && !firstAnchored.has(num)) {
              firstAnchored.add(num);
              validChunks.push(`<a id="cite-${num}"></a>[[${num}]](#ref-${num})`);
            } else {
              validChunks.push(`[[${num}]](#ref-${num})`);
            }
          }
          flushValid();

          // If none of the tokens were valid citations, preserve original spacing verbatim
          const hasValid = renderedSegments.some((s) => s.startsWith('<sup>'));
          if (!hasValid) return fullMatch;
          // Drop leading whitespace right before a superscript citation so `cap [1].` -> `cap<sup>[1]</sup>.`
          const prefix = renderedSegments[0].startsWith('<sup>') ? '' : leadingWs;
          return `${prefix}${renderedSegments.join('')}`;
        });
      })
      .join('');

    out.push(transformed);
  }

  return {
    markdown: out.join('\n'),
    citedIds: Array.from(citedIds).sort((a, b) => a - b),
    firstAnchored,
    ghostIds: Array.from(ghostIds).sort((a, b) => a - b),
  };
}

function cleanTitleForToc(rawTitle) {
  return String(rawTitle || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\[\[(\d+)\]\]\(#ref-\1\)/g, '[$1]')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Inject explicit HTML section anchors above H2/H3 headings and build a
 * deterministic Table of Contents right below the H1 title.
 */
function injectTocAndAnchors(markdown, { lang, includeRefsEntry }) {
  const lines = markdown.split('\n');
  const out = [];
  const tocEntries = [];

  let inFence = false;
  let fenceChar = '';
  let h1LineOutIndex = -1;
  let h2Counter = 0;
  let h3Counter = 0;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      out.push(line);
      continue;
    }

    if (inFence) {
      out.push(line);
      continue;
    }

    const hMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const rawTitle = hMatch[2].trim();

      if (level === 1 && h1LineOutIndex === -1) {
        out.push(line);
        h1LineOutIndex = out.length - 1;
        continue;
      }

      if (level === 2 || level === 3) {
        let anchorId;
        if (level === 2) {
          h2Counter++;
          h3Counter = 0;
          anchorId = `sec-${h2Counter}`;
        } else {
          h3Counter++;
          anchorId = h2Counter > 0 ? `sec-${h2Counter}-${h3Counter}` : `sec-0-${h3Counter}`;
        }
        tocEntries.push({
          level,
          id: anchorId,
          title: cleanTitleForToc(rawTitle),
        });
        out.push(`<a id="${anchorId}"></a>`);
        out.push(line);
        continue;
      }
    }

    out.push(line);
  }

  const tocTitle = lang === 'zh' ? '目录' : 'Table of Contents';
  const refsTitle = lang === 'zh' ? '参考证据索引' : 'Evidence References';

  if (includeRefsEntry) {
    tocEntries.push({ level: 2, id: 'sec-refs', title: refsTitle });
  }

  if (tocEntries.length === 0) {
    return { markdown: out.join('\n'), tocEntries: [] };
  }

  const tocLines = [
    TOC_START,
    `### ${tocTitle}`,
    '',
    ...tocEntries.map((e) => {
      const indent = e.level === 3 ? '  ' : '';
      const escaped = escapeMdLinkText(e.title);
      const label = e.level === 2 ? `**${escaped}**` : escaped;
      return `${indent}- [${label}](#${e.id})`;
    }),
    '',
    '---',
    TOC_END,
  ];

  // Insert TOC right after H1 line (or at the very top if no H1)
  if (h1LineOutIndex !== -1) {
    const before = out.slice(0, h1LineOutIndex + 1);
    const after = out.slice(h1LineOutIndex + 1);
    // Avoid leading duplicate blank lines
    while (after.length > 0 && after[0].trim() === '') after.shift();
    const combined = [...before, '', ...tocLines, '', ...after];
    return { markdown: combined.join('\n'), tocEntries };
  }

  return { markdown: [...tocLines, '', ...out].join('\n'), tocEntries };
}

/**
 * Deterministically render the clickable Evidence References block from evidence_bank.json.
 */
function buildReferencesBlock(citedIds, evidenceItems, { lang, firstAnchored }) {
  if (!evidenceItems || evidenceItems.length === 0 || citedIds.length === 0) {
    return { block: '', renderedCount: 0, clickableCount: 0, offlineStandardCount: 0 };
  }

  const byId = new Map(evidenceItems.map((item) => [item.id, item]));
  const refsTitle =
    lang === 'zh'
      ? `参考证据索引（Evidence Bank，共 ${citedIds.length} 条）`
      : `Evidence References (${citedIds.length} Verified Sources)`;

  let clickableCount = 0;
  let offlineStandardCount = 0;

  const lines = [
    REFS_START,
    '---',
    '',
    '<a id="sec-refs"></a>',
    `## ${refsTitle}`,
    '',
  ];

  for (const id of citedIds) {
    const item = byId.get(id);
    if (!item) continue;
    const sources = getItemStructuredSources(item);
    const hasClickable = sources.some((s) => s.type === 'web' || s.type === 'local_file');
    if (hasClickable) clickableCount++;
    else offlineStandardCount++;

    const sourcesMd = sources.map(formatSourceForMarkdown).join(' · ');
    const backLink = firstAnchored.has(id) ? ` [↩](#cite-${id})` : '';
    const safeClaim = escapeCurrencyDollarsInProse(item.claim);
    lines.push(`- <a id="ref-${id}"></a>**[${id}]** ${safeClaim} — ${sourcesMd}${backLink}`);
  }

  lines.push(REFS_END);
  return {
    block: lines.join('\n'),
    renderedCount: citedIds.length,
    clickableCount,
    offlineStandardCount,
  };
}

/**
 * Full deterministic post-processing pipeline executed by save_draft:
 * 1. Idempotently strips prior TOC/REFS/anchors/citation wrappers & trailing manual refs.
 * 2. Normalizes heading blank lines, currency `$` escaping, and genuine inline/table parallel breaks.
 * 3. Links every valid inline `[N]` -> grouped `<sup>[[N]](#ref-N)</sup>` (+ first-mention `<a id="cite-N"></a>`).
 * 4. Injects explicit section anchors & subordinate Table of Contents (`### Table of Contents` / `### 目录` with bold H2 items).
 * 5. Appends deterministic clickable Evidence References block from `evidence_bank.json`.
 */
export function renderProposalMarkdown(rawMarkdown, evidenceItems = []) {
  const hasEvidence = Array.isArray(evidenceItems) && evidenceItems.length > 0;
  const cleaned = stripAutoGeneratedArtifacts(rawMarkdown, {
    stripTrailingManualRefs: hasEvidence,
  });

  const normalized = normalizeProposalReadability(cleaned);
  const lang = detectDocumentLanguage(normalized);
  const validIdSet = new Set((evidenceItems || []).map((item) => item.id));

  const citationPass = transformInlineCitations(normalized, validIdSet);
  const includeRefsEntry = hasEvidence && citationPass.citedIds.length > 0;

  const tocPass = injectTocAndAnchors(citationPass.markdown, {
    lang,
    includeRefsEntry,
  });

  const refsPass = buildReferencesBlock(citationPass.citedIds, evidenceItems, {
    lang,
    firstAnchored: citationPass.firstAnchored,
  });

  let finalMarkdown = tocPass.markdown.trim();
  if (refsPass.block) {
    finalMarkdown = `${finalMarkdown}\n\n${refsPass.block}`;
  }
  finalMarkdown = finalMarkdown.replace(/\n{3,}/g, '\n\n') + '\n';

  const uncitedIds = (evidenceItems || [])
    .map((i) => i.id)
    .filter((id) => !citationPass.citedIds.includes(id));

  return {
    markdown: finalMarkdown,
    language: lang,
    toc_entries_count: tocPass.tocEntries.length,
    cited_ids: citationPass.citedIds,
    uncited_ids: uncitedIds,
    ghost_citations: citationPass.ghostIds,
    references_rendered: refsPass.renderedCount,
    clickable_references: refsPass.clickableCount,
    offline_standard_references: refsPass.offlineStandardCount,
  };
}

/**
 * Prepare a clean, token-efficient candidate body for blind reviewers:
 * - Preserves the Table of Contents (so reviewers can cite exact sections).
 * - Strips HTML anchor tags & `[[N]](#ref-N)` link noise back to concise `[N]`.
 * - Drops the duplicated trailing Evidence References block (already summarized in Section 3 of blind-vN.md).
 */
export function prepareCandidateBodyForBlindReview(renderedMarkdown) {
  let text = String(renderedMarkdown || '').replace(/\r\n/g, '\n');

  // Remove the auto-generated trailing references block (already included cleanly in Section 3 of blind package)
  text = text.replace(
    new RegExp(`\\n*${REFS_START}[\\s\\S]*?${REFS_END}\\n*`, 'g'),
    '\n\n'
  );

  // Remove council-loop TOC marker comments without deleting the TOC content itself
  text = text.replace(new RegExp(`^\\s*${TOC_START}\\s*$`, 'gm'), '');
  text = text.replace(new RegExp(`^\\s*${TOC_END}\\s*$`, 'gm'), '');

  // Strip standalone section anchor lines and unwrap inline citation anchors/links
  const lines = text.split('\n');
  const out = [];
  let inFence = false;
  let fenceChar = '';

  for (const line of lines) {
    const fm = line.match(/^\s*(```+|~~~+)/);
    if (fm) {
      const m = fm[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = m;
      } else if (m === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    if (/^\s*<a\s+id="sec-[a-z0-9-]+"><\/a>\s*$/i.test(line)) {
      continue;
    }
    out.push(
      line
        .replace(
          /<sup>((?:<a\s+id="cite-\d+"><\/a>|\[\[\d+\]\]\(#ref-\d+\))+)<\/sup>/gi,
          '$1'
        )
        .replace(/<a\s+id="cite-\d+"><\/a>/gi, '')
        .replace(/\[\[(\d+)\]\]\(#ref-\1\)/g, '[$1]')
        .replace(/\\\$(?=\d)/g, '$')
    );
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export const MARKERS = {
  TOC_START,
  TOC_END,
  REFS_START,
  REFS_END,
};
