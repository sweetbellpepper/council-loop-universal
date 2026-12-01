/**
 * Core deterministic state machine for council-loop-universal local MCP Server (v1.2.0).
 * Implements all 7 tools with zero external dependencies and zero LLM calls:
 * - 3-tier adaptive run modes (lite / standard / deep)
 * - Strict source URL validation & deduplicated evidence bank
 * - Automatic idempotent Table of Contents & bidirectional clickable citations
 * - Physical de-biased blind-review packaging (token-optimized for reviewers)
 * - Deterministic structural, citation-integrity, navigation, and circuit-breaker gate
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {
  extractSections,
  checkRequiredModules,
  scanPlaceholders,
  evaluateGate,
  MAX_REWRITE_ROUNDS,
} from './gate.mjs';
import {
  normalizeAndValidateSources,
  formatSourceCanonical,
  formatSourceForBlindReview,
  getItemStructuredSources,
  renderProposalMarkdown,
  prepareCandidateBodyForBlindReview,
} from './formatter.mjs';

export const RUN_MODES = {
  lite: {
    mode: 'lite',
    label: 'Lite',
    budget_min: 10,
    budget_max: 14,
    perspectives: 2,
    r2_researchers: 1,
    fact_check_reserve: 0,
    max_rewrite_rounds: MAX_REWRITE_ROUNDS,
  },
  standard: {
    mode: 'standard',
    label: 'Standard',
    budget_min: 16,
    budget_max: 22,
    perspectives: 3,
    r2_researchers: 2,
    fact_check_reserve: 2,
    max_rewrite_rounds: MAX_REWRITE_ROUNDS,
  },
  deep: {
    mode: 'deep',
    label: 'Deep',
    budget_min: 22,
    budget_max: 28,
    perspectives: 4,
    r2_researchers: 2,
    fact_check_reserve: 3,
    max_rewrite_rounds: MAX_REWRITE_ROUNDS,
  },
};

const DEFAULT_REGISTRY_PATH = path.join(os.homedir(), '.gemini', 'council-loop-universal-registry.json');

export function getRegistryPath() {
  return (process.env.COUNCIL_LOOP_UNIVERSAL_REGISTRY_PATH || process.env.COUNCIL_LOOP_REGISTRY_PATH) || DEFAULT_REGISTRY_PATH;
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeJsonAtomic(filePath, data) {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function loadRegistry() {
  return readJson(getRegistryPath(), { runs: {} });
}

function saveRegistry(reg) {
  writeJsonAtomic(getRegistryPath(), reg);
}

/**
 * Sanitize user-provided task_slug into a cross-platform kebab-case folder name.
 */
export function sanitizeSlug(rawSlug) {
  const input = String(rawSlug || '').trim();
  if (!input) {
    throw new Error('task_slug must be a non-empty string.');
  }
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  if (ascii.length >= 3) {
    return ascii;
  }
  const shortHash = crypto.createHash('sha1').update(input).digest('hex').slice(0, 8);
  return ascii ? `${ascii}-${shortHash}` : `task-${shortHash}`;
}

/**
 * Resolve run_dir from run_id via registry, direct path, or workspace `.council-loop/` fallback.
 */
export function resolveRunDir(runId) {
  if (!runId || typeof runId !== 'string') {
    throw new Error('run_id must be a non-empty string.');
  }
  const reg = loadRegistry();
  if (reg.runs && reg.runs[runId] && fs.existsSync(reg.runs[runId].run_dir)) {
    return reg.runs[runId].run_dir;
  }
  if (fs.existsSync(path.join(runId, 'state.json'))) {
    return path.resolve(runId);
  }
  const baseRoot = (process.env.COUNCIL_LOOP_UNIVERSAL_WORKSPACE_ROOT || process.env.COUNCIL_LOOP_WORKSPACE_ROOT) || process.cwd();
  const candidate = path.join(baseRoot, '.council-loop-universal', runId);
  if (fs.existsSync(path.join(candidate, 'state.json'))) {
    return candidate;
  }
  throw new Error(`Unknown run_id "${runId}". Call init_run first.`);
}

function loadRunState(runDir) {
  const statePath = path.join(runDir, 'state.json');
  const state = readJson(statePath);
  if (!state) {
    throw new Error(`Corrupted run directory: missing ${statePath}`);
  }
  return state;
}

function saveRunState(runDir, state) {
  state.updated_at = new Date().toISOString();
  writeJsonAtomic(path.join(runDir, 'state.json'), state);
}

function appendProgress(runDir, markdownChunk) {
  const progressPath = path.join(runDir, 'progress.md');
  fs.appendFileSync(progressPath, markdownChunk, 'utf8');
}

function normalizeConstraints(constraints) {
  if (!constraints) return [];
  if (Array.isArray(constraints)) {
    return constraints.map((c) => String(c).trim()).filter(Boolean);
  }
  return String(constraints)
    .split(/\r?\n|;|；/)
    .map((c) => c.trim())
    .filter(Boolean);
}

function resolveRunMode(rawMode) {
  if (rawMode === undefined || rawMode === null || String(rawMode).trim() === '') {
    return RUN_MODES.standard;
  }
  const key = String(rawMode).trim().toLowerCase();
  if (!RUN_MODES[key]) {
    throw new Error(`Invalid mode "${rawMode}". Expected one of: lite, standard, deep.`);
  }
  return RUN_MODES[key];
}

/**
 * Tool 1: init_run(task_slug, raw_idea, constraints?, mode?, workspace_root?)
 */
export function initRun({ task_slug, raw_idea, constraints = [], mode = 'standard', workspace_root } = {}) {
  if (!raw_idea || typeof raw_idea !== 'string' || !raw_idea.trim()) {
    throw new Error('raw_idea must be a non-empty string.');
  }
  const cleanSlug = sanitizeSlug(task_slug);
  const modeConfig = resolveRunMode(mode);
  const baseWorkspace = path.resolve(
    workspace_root || (process.env.COUNCIL_LOOP_UNIVERSAL_WORKSPACE_ROOT || process.env.COUNCIL_LOOP_WORKSPACE_ROOT) || process.cwd()
  );
  const councilLoopRoot = path.join(baseWorkspace, '.council-loop-universal');
  let runDir = path.join(councilLoopRoot, cleanSlug);
  let runId = cleanSlug;

  if (fs.existsSync(path.join(runDir, 'state.json'))) {
    const suffix = Date.now().toString(36).slice(-5);
    runId = `${cleanSlug}-${suffix}`;
    runDir = path.join(councilLoopRoot, runId);
  }

  ensureDir(path.join(runDir, 'drafts'));
  ensureDir(path.join(runDir, 'blind-packages'));

  const now = new Date().toISOString();
  const normalizedConstraints = normalizeConstraints(constraints);

  const state = {
    run_id: runId,
    task_slug: cleanSlug,
    mode: modeConfig.mode,
    mode_config: modeConfig,
    raw_idea: raw_idea.trim(),
    constraints: normalizedConstraints,
    workspace_root: baseWorkspace,
    run_dir: runDir,
    created_at: now,
    updated_at: now,
    current_version: 0,
    rewrite_rounds: 0,
    max_rewrite_rounds: modeConfig.max_rewrite_rounds,
    versions: {},
    blind_packages: [],
    rulings: [],
    gate_history: [],
    status: 'INITIALIZED',
  };

  const mindMap = {
    run_id: runId,
    updated_at: now,
    root: {
      name: cleanSlug,
      questions: [],
      findings: [],
      children: [],
    },
  };

  const evidenceBank = {
    run_id: runId,
    updated_at: now,
    next_id: 1,
    items: [],
  };

  const constraintsMd =
    normalizedConstraints.length > 0
      ? normalizedConstraints.map((c, idx) => `${idx + 1}. ${c}`).join('\n')
      : '(No explicit constraints provided; coordinator locks industry defaults in Stage 0.)';

  const progressMd = `# council-loop-universal Progress Ledger — ${runId}

- **Run ID**: \`${runId}\`
- **Task Slug**: \`${cleanSlug}\`
- **Execution Mode**: \`${modeConfig.mode}\` (${modeConfig.perspectives} perspectives, budget ${modeConfig.budget_min}–${modeConfig.budget_max} subagent turns, ${modeConfig.fact_check_reserve} fact-check reserve)
- **Created At**: ${now}
- **Workspace Root**: \`${baseWorkspace}\`
- **Max Rewrite Rounds**: ${modeConfig.max_rewrite_rounds}

## Original Vague Idea

> ${raw_idea.trim().replace(/\r?\n/g, '\n> ')}

## Hard Constraints

${constraintsMd}

---

## Timeline & Rulings Ledger

`;

  writeJsonAtomic(path.join(runDir, 'state.json'), state);
  writeJsonAtomic(path.join(runDir, 'mind_map.json'), mindMap);
  writeJsonAtomic(path.join(runDir, 'evidence_bank.json'), evidenceBank);
  fs.writeFileSync(path.join(runDir, 'progress.md'), progressMd, 'utf8');

  const reg = loadRegistry();
  reg.runs = reg.runs || {};
  reg.runs[runId] = {
    run_dir: runDir,
    workspace_root: baseWorkspace,
    task_slug: cleanSlug,
    mode: modeConfig.mode,
    created_at: now,
  };
  saveRegistry(reg);

  return {
    run_id: runId,
    task_slug: cleanSlug,
    mode: modeConfig.mode,
    mode_config: modeConfig,
    run_dir: runDir,
    constraints_count: normalizedConstraints.length,
    files: {
      state: path.join(runDir, 'state.json'),
      progress: path.join(runDir, 'progress.md'),
      mind_map: path.join(runDir, 'mind_map.json'),
      evidence_bank: path.join(runDir, 'evidence_bank.json'),
    },
  };
}

function parseBranchPath(branchPath) {
  if (Array.isArray(branchPath)) {
    return branchPath.map((s) => String(s).trim()).filter(Boolean);
  }
  return String(branchPath || '')
    .split(/[/>\\|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function mergeUniqueStrings(targetArr, incoming) {
  const list = Array.isArray(incoming)
    ? incoming
    : incoming
    ? [String(incoming)]
    : [];
  const existingNorm = new Set(targetArr.map((s) => normalizeText(s)));
  let added = 0;
  for (const raw of list) {
    const cleaned = String(raw || '').trim();
    if (!cleaned) continue;
    const norm = normalizeText(cleaned);
    if (!existingNorm.has(norm)) {
      existingNorm.add(norm);
      targetArr.push(cleaned);
      added++;
    }
  }
  return added;
}

function summarizeMindMap(node, depth = 0) {
  let nodes = 1;
  let questions = node.questions.length;
  let findings = node.findings.length;
  const indent = '  '.repeat(depth);
  const lines = [`${indent}- ${node.name} (Q:${node.questions.length}, F:${node.findings.length})`];

  for (const child of node.children) {
    const sub = summarizeMindMap(child, depth + 1);
    nodes += sub.nodes;
    questions += sub.questions;
    findings += sub.findings;
    lines.push(...sub.lines);
  }
  return { nodes, questions, findings, lines };
}

/**
 * Tool 2: update_mind_map(run_id, branch_path, questions, findings)
 */
export function updateMindMap({ run_id, branch_path, questions = [], findings = [] } = {}) {
  const runDir = resolveRunDir(run_id);
  const segments = parseBranchPath(branch_path);
  if (segments.length === 0) {
    throw new Error('branch_path must contain at least one branch segment.');
  }

  const mindMapPath = path.join(runDir, 'mind_map.json');
  const mindMap = readJson(mindMapPath);
  if (!mindMap || !mindMap.root) {
    throw new Error(`Corrupted mind_map.json in ${runDir}`);
  }

  let current = mindMap.root;
  const pathSegments =
    segments[0].toLowerCase() === mindMap.root.name.toLowerCase() ? segments.slice(1) : segments;

  for (const seg of pathSegments) {
    let child = current.children.find((c) => c.name.toLowerCase() === seg.toLowerCase());
    if (!child) {
      child = { name: seg, questions: [], findings: [], children: [] };
      current.children.push(child);
    }
    current = child;
  }

  const addedQuestions = mergeUniqueStrings(current.questions, questions);
  const addedFindings = mergeUniqueStrings(current.findings, findings);
  mindMap.updated_at = new Date().toISOString();

  writeJsonAtomic(mindMapPath, mindMap);

  const summary = summarizeMindMap(mindMap.root);
  appendProgress(
    runDir,
    `- **[MindMap]** \`${segments.join(' / ')}\` (+${addedQuestions} Q, +${addedFindings} F; total nodes=${summary.nodes})\n`
  );

  return {
    run_id,
    branch_path: segments,
    added_questions: addedQuestions,
    added_findings: addedFindings,
    node_totals: {
      questions: current.questions.length,
      findings: current.findings.length,
    },
    tree_totals: {
      nodes: summary.nodes,
      questions: summary.questions,
      findings: summary.findings,
    },
    tree_outline: summary.lines.join('\n'),
  };
}

export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, ' ')
    .trim();
}

function normalizeSourceKey(src) {
  if (!src) return '';
  const target = src.url || src.title || String(src);
  return String(target).trim().replace(/\/+$/, '').toLowerCase();
}

function extractSimilarityTokens(text) {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .trim();
  const tokens = new Set();
  for (const w of cleaned.split(/\s+/)) {
    if (w.length >= 2 && /^[a-z0-9]+$/.test(w)) {
      tokens.add(w);
    }
  }
  const compact = cleaned.replace(/\s+/g, '');
  if (compact.length <= 2) {
    if (compact) tokens.add(compact);
  } else {
    for (let i = 0; i < compact.length - 1; i++) {
      tokens.add(compact.slice(i, i + 2));
    }
  }
  return tokens;
}

function jaccardSimilarity(textA, textB) {
  const setA = extractSimilarityTokens(textA);
  const setB = extractSimilarityTokens(textB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Tool 3: add_evidence(run_id, claim, source_title/source_url/source_type/sources/source, category)
 * Enforces clickable URLs (https://... or local file paths) unless explicitly marked `standard_offline`.
 */
export function addEvidence({
  run_id,
  claim,
  source,
  source_title,
  source_url,
  source_type,
  sources,
  category = 'general',
} = {}) {
  const runDir = resolveRunDir(run_id);
  const cleanClaim = String(claim || '').trim();
  const cleanCategory = String(category || 'general').trim().toLowerCase() || 'general';

  if (!cleanClaim) throw new Error('claim must be a non-empty string.');

  const structuredSources = normalizeAndValidateSources({
    source,
    source_title,
    source_url,
    source_type,
    sources,
  });

  const bankPath = path.join(runDir, 'evidence_bank.json');
  const bank = readJson(bankPath);
  if (!bank || !Array.isArray(bank.items)) {
    throw new Error(`Corrupted evidence_bank.json in ${runDir}`);
  }

  const normClaim = normalizeText(cleanClaim);
  const incomingKeys = structuredSources.map(normalizeSourceKey);

  const existing = bank.items.find((item) => {
    const itemNormClaim = normalizeText(item.claim);
    if (itemNormClaim === normClaim) return true;
    const itemStructured = getItemStructuredSources(item);
    const itemKeys = itemStructured.map(normalizeSourceKey);
    const sharesSource = incomingKeys.some((k) => k && itemKeys.includes(k));
    if (sharesSource && jaccardSimilarity(item.claim, cleanClaim) >= 0.85) {
      return true;
    }
    if (jaccardSimilarity(item.claim, cleanClaim) >= 0.92) {
      return true;
    }
    return false;
  });

  if (existing) {
    existing.sources_structured = getItemStructuredSources(existing);
    const existingKeys = new Set(existing.sources_structured.map(normalizeSourceKey));
    for (const s of structuredSources) {
      const k = normalizeSourceKey(s);
      if (!existingKeys.has(k)) {
        existingKeys.add(k);
        existing.sources_structured.push(s);
      }
    }
    existing.sources = existing.sources_structured.map(formatSourceCanonical);
    existing.source = existing.sources[0] || existing.source;
    existing.categories = existing.categories || [existing.category];
    if (!existing.categories.includes(cleanCategory)) {
      existing.categories.push(cleanCategory);
    }
    bank.updated_at = new Date().toISOString();
    writeJsonAtomic(bankPath, bank);

    return {
      run_id,
      deduplicated: true,
      evidence_id: existing.id,
      citation: `[${existing.id}]`,
      sources: existing.sources_structured,
      total_evidence: bank.items.length,
    };
  }

  const id = bank.next_id++;
  const canonicalSources = structuredSources.map(formatSourceCanonical);
  const entry = {
    id,
    citation: `[${id}]`,
    claim: cleanClaim,
    source: canonicalSources[0],
    sources: canonicalSources,
    sources_structured: structuredSources,
    category: cleanCategory,
    categories: [cleanCategory],
    added_at: new Date().toISOString(),
  };

  bank.items.push(entry);
  bank.updated_at = new Date().toISOString();
  writeJsonAtomic(bankPath, bank);

  return {
    run_id,
    deduplicated: false,
    evidence_id: id,
    citation: `[${id}]`,
    sources: structuredSources,
    total_evidence: bank.items.length,
  };
}

function computeDraftStats(content, renderMeta) {
  const text = String(content || '');
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const cjkMatches = text.match(/[\u4e00-\u9fff]/g) || [];
  const latinWords = text.match(/[A-Za-z0-9_]+/g) || [];
  const citationMatches = text.match(/\[\[(\d+)\]\]\(#ref-\1\)/g) || text.match(/\[(\d+)\]/g) || [];

  const sections = extractSections(text);
  const modulesPreview = checkRequiredModules(text);
  const placeholderHits = scanPlaceholders(text);

  return {
    char_count: text.length,
    non_whitespace_chars: text.replace(/\s+/g, '').length,
    cjk_char_count: cjkMatches.length,
    latin_word_count: latinWords.length,
    line_count: lines.length,
    language: renderMeta.language,
    toc_entries_count: renderMeta.toc_entries_count,
    inline_citation_mentions: citationMatches.length,
    unique_citations: renderMeta.cited_ids.map((id) => `[${id}]`),
    uncited_evidence_ids: renderMeta.uncited_ids,
    ghost_citations: renderMeta.ghost_citations,
    references_rendered: renderMeta.references_rendered,
    clickable_references: renderMeta.clickable_references,
    offline_standard_references: renderMeta.offline_standard_references,
    headings: sections.map((s) => ({
      level: s.level,
      title: s.rawTitle,
      line: s.line,
      body_chars: s.bodyCharCount,
    })),
    modules_detected: modulesPreview.present.length,
    missing_modules: modulesPreview.missing.map((m) => m.title),
    empty_modules: modulesPreview.empty.map((m) => m.title),
    placeholder_count: placeholderHits.length,
  };
}

/**
 * Tool 4: save_draft(run_id, version, content)
 * Deterministically injects Table of Contents, section anchors, clickable `[N]` -> `[[N]](#ref-N)`
 * citations, and verified clickable Evidence References from evidence_bank.json.
 */
export function saveDraft({ run_id, version, content } = {}) {
  const runDir = resolveRunDir(run_id);
  const ver = Number(version);
  if (!Number.isInteger(ver) || ver < 1) {
    throw new Error(`version must be a positive integer (got ${version}).`);
  }
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('content must be a non-empty markdown string.');
  }

  const state = loadRunState(runDir);
  const evidenceBank = readJson(path.join(runDir, 'evidence_bank.json'), { items: [] });

  const rendered = renderProposalMarkdown(content, evidenceBank.items || []);
  const finalContent = rendered.markdown;

  const draftPath = path.join(runDir, 'drafts', `v${ver}.md`);
  fs.writeFileSync(draftPath, finalContent, 'utf8');

  let v1BaselinePath = null;
  if (ver === 1) {
    v1BaselinePath = path.join(runDir, 'v1-storm-draft.md');
    fs.writeFileSync(v1BaselinePath, finalContent, 'utf8');
  }
  fs.writeFileSync(path.join(runDir, 'latest-draft.md'), finalContent, 'utf8');

  const stats = computeDraftStats(finalContent, rendered);
  const rewriteRound = Math.max(0, ver - 1);

  state.versions[String(ver)] = {
    version: ver,
    path: draftPath,
    saved_at: new Date().toISOString(),
    rewrite_round: rewriteRound,
    char_count: stats.char_count,
    cjk_char_count: stats.cjk_char_count,
    toc_entries_count: stats.toc_entries_count,
    modules_detected: stats.modules_detected,
    placeholder_count: stats.placeholder_count,
    unique_citations_count: stats.unique_citations.length,
    ghost_citations_count: stats.ghost_citations.length,
    clickable_references: stats.clickable_references,
  };
  state.current_version = Math.max(state.current_version || 0, ver);
  state.rewrite_rounds = Math.max(state.rewrite_rounds || 0, rewriteRound);
  state.status = ver === 1 ? 'DRAFT_V1_SAVED' : `DRAFT_V${ver}_SAVED`;
  saveRunState(runDir, state);

  appendProgress(
    runDir,
    `- **[Draft v${ver}]** Saved (${stats.char_count} chars, TOC ${stats.toc_entries_count} items, ${stats.modules_detected}/6 modules, ${stats.placeholder_count} placeholders, ${stats.unique_citations.length} cited [${stats.clickable_references} clickable], ${stats.ghost_citations.length} ghost)\n`
  );

  return {
    run_id,
    version: ver,
    rewrite_round: rewriteRound,
    draft_path: draftPath,
    v1_baseline_path: v1BaselinePath,
    stats,
  };
}

/**
 * Strip drafting meta-commentary, author HTML comments, thinking blocks, and interview traces
 * for physical de-biasing (karpathy/llm-council Stage 2 principle).
 */
export function sanitizeProposalForBlindReview(markdown) {
  let strippedBlocks = 0;
  // First normalize council-loop auto-generated markers/anchors/refs cleanly without counting them as author leaks
  let text = prepareCandidateBodyForBlindReview(markdown);

  // Remove leaked author HTML comments and internal XML-like draft/thinking tags
  const stripRegexes = [
    /<!--[\s\S]*?-->/g,
    /<thinking>[\s\S]*?<\/thinking>/gi,
    /<draft-notes>[\s\S]*?<\/draft-notes>/gi,
    /<internal>[\s\S]*?<\/internal>/gi,
    /<self-review>[\s\S]*?<\/self-review>/gi,
  ];
  for (const re of stripRegexes) {
    text = text.replace(re, () => {
      strippedBlocks++;
      return '';
    });
  }

  // Strip leaked internal drafting meta-sections (English and CJK)
  const metaHeadingRe =
    /^(#{1,6})\s*(?:(?:起草说明|调研过程|思考过程|访谈记录|自检记录|修改说明|storm\s*调研|storm\s*访谈)(?:$|[\s:：(\（\[【—\-·]|日志|记录|摘要)|(?:drafting\s*notes|internal\s*notes|persona\s*interviews|self[-\s]?review|research\s*log)\b)/i;

  const lines = text.split('\n');
  const kept = [];
  let skippingLevel = null;

  for (const line of lines) {
    const hMatch = line.match(/^(#{1,6})\s+/);
    if (skippingLevel !== null) {
      if (hMatch && hMatch[1].length <= skippingLevel) {
        skippingLevel = null;
      } else {
        continue;
      }
    }
    const metaMatch = line.match(metaHeadingRe);
    if (metaMatch) {
      skippingLevel = metaMatch[1].length;
      strippedBlocks++;
      continue;
    }
    kept.push(line);
  }

  const sanitized = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { sanitized, strippedBlocks };
}

/**
 * Tool 5: prepare_blind_package(run_id, version)
 */
export function prepareBlindPackage({ run_id, version } = {}) {
  const runDir = resolveRunDir(run_id);
  const ver = Number(version);
  if (!Number.isInteger(ver) || ver < 1) {
    throw new Error(`version must be a positive integer (got ${version}).`);
  }

  const state = loadRunState(runDir);
  const draftPath = path.join(runDir, 'drafts', `v${ver}.md`);
  if (!fs.existsSync(draftPath)) {
    throw new Error(`Draft version ${ver} does not exist at ${draftPath}. Call save_draft first.`);
  }

  const rawDraft = fs.readFileSync(draftPath, 'utf8');
  const { sanitized, strippedBlocks } = sanitizeProposalForBlindReview(rawDraft);

  const evidenceBank = readJson(path.join(runDir, 'evidence_bank.json'), { items: [] });
  const roundZeroAssumptions = (state.rulings || []).filter((r) => r.round === 0);

  const constraintsBlock =
    state.constraints && state.constraints.length > 0
      ? state.constraints.map((c, idx) => `${idx + 1}. ${c}`).join('\n')
      : '- (None explicitly provided by user)';

  const assumptionsBlock =
    roundZeroAssumptions.length > 0
      ? roundZeroAssumptions
          .map((r, idx) => `${idx + 1}. **${r.decision}** — ${r.rationale}`)
          .join('\n')
      : '- (No round-0 default assumptions logged yet)';

  // Compact source formatting (Title + domain) saves reviewer input tokens while retaining full verifiability
  const evidenceBlock =
    evidenceBank.items && evidenceBank.items.length > 0
      ? evidenceBank.items
          .map((e) => {
            const compactSources = getItemStructuredSources(e)
              .map(formatSourceForBlindReview)
              .join('; ');
            return `- **[${e.id}]** (${e.category}) ${e.claim} — Source: ${compactSources}`;
          })
          .join('\n')
      : '- (Evidence bank is empty)';

  const packageContent = `# Blind Review Package — Candidate Proposal (Revision #${ver})

> **Anonymization Notice**: Author identity, drafting reasoning, interview transcripts, and prior review discussions have been physically stripped. Judge this candidate strictly on its own merits against the user's request, locked assumptions, and verified evidence below.

## 1. Original User Request & Hard Constraints

**Raw Idea:**
> ${state.raw_idea.replace(/\r?\n/g, '\n> ')}

**Explicit Hard Constraints:**
${constraintsBlock}

## 2. Locked Default Assumptions (Stage 0 Baseline)

${assumptionsBlock}

## 3. Verified Evidence Bank Summary (Fact-Check Reference)

${evidenceBlock}

## 4. Candidate Proposal Text (For Blind Audit)

${sanitized}
`;

  const packagePath = path.join(runDir, 'blind-packages', `blind-v${ver}.md`);
  fs.writeFileSync(packagePath, packageContent, 'utf8');

  if (!state.blind_packages.includes(ver)) {
    state.blind_packages.push(ver);
  }
  state.status = `BLIND_PACKAGE_V${ver}_READY`;
  saveRunState(runDir, state);

  appendProgress(
    runDir,
    `- **[Blind Package v${ver}]** Generated at \`blind-packages/blind-v${ver}.md\` (stripped ${strippedBlocks} meta blocks, ${evidenceBank.items.length} evidence items included)\n`
  );

  return {
    run_id,
    version: ver,
    package_path: packagePath,
    stripped_meta_blocks: strippedBlocks,
    assumptions_included: roundZeroAssumptions.length,
    evidence_items_included: evidenceBank.items.length,
    package_char_count: packageContent.length,
    package_content: packageContent,
  };
}

/**
 * Tool 6: log_ruling(run_id, round, decision, rationale)
 */
export function logRuling({ run_id, round, decision, rationale } = {}) {
  const runDir = resolveRunDir(run_id);
  const roundNum = Number(round);
  if (!Number.isInteger(roundNum) || roundNum < 0) {
    throw new Error(`round must be a non-negative integer (got ${round}).`);
  }
  const cleanDecision = String(decision || '').trim();
  const cleanRationale = String(rationale || '').trim();
  if (!cleanDecision) throw new Error('decision must be a non-empty string.');
  if (!cleanRationale) throw new Error('rationale must be a non-empty string.');

  const state = loadRunState(runDir);
  const rulingId = `R${roundNum}-${(state.rulings.length || 0) + 1}`;
  const entry = {
    ruling_id: rulingId,
    round: roundNum,
    decision: cleanDecision,
    rationale: cleanRationale,
    logged_at: new Date().toISOString(),
  };

  state.rulings.push(entry);
  saveRunState(runDir, state);

  const label = roundNum === 0 ? 'Stage 0 Assumption/Ruling' : `Round ${roundNum} Ruling`;
  appendProgress(
    runDir,
    `- **[${label} | ${rulingId}]** **Decision:** ${cleanDecision} — **Rationale:** ${cleanRationale}\n`
  );

  return {
    run_id,
    ruling_id: rulingId,
    round: roundNum,
    total_rulings: state.rulings.length,
    progress_path: path.join(runDir, 'progress.md'),
  };
}

/**
 * Tool 7: validate_gate(run_id, version, blockers_count)
 */
export function validateGate({ run_id, version, blockers_count } = {}) {
  const runDir = resolveRunDir(run_id);
  const ver = Number(version);
  const blockers = Number(blockers_count);

  const state = loadRunState(runDir);
  const draftPath = path.join(runDir, 'drafts', `v${ver}.md`);
  if (!fs.existsSync(draftPath)) {
    throw new Error(`Draft version ${ver} does not exist at ${draftPath}. Call save_draft first.`);
  }
  const content = fs.readFileSync(draftPath, 'utf8');
  const evidenceBank = readJson(path.join(runDir, 'evidence_bank.json'), { items: [] });

  const result = evaluateGate({
    content,
    version: ver,
    blockersCount: blockers,
    blindPackages: state.blind_packages || [],
    maxRewriteRounds: state.max_rewrite_rounds || MAX_REWRITE_ROUNDS,
    evidenceItems: evidenceBank.items || [],
    requireNavigation: true,
  });

  state.gate_history.push({
    checked_at: new Date().toISOString(),
    version: ver,
    blockers_count: blockers,
    status: result.status,
    missing_modules: result.checks.required_modules.missing.map((m) => m.title),
    empty_modules: result.checks.required_modules.empty.map((m) => m.title),
    placeholder_count: result.checks.placeholders.count,
    ghost_citations_count: result.checks.citation_integrity?.ghost_citations?.length ?? 0,
    toc_present: result.checks.navigation?.toc_present ?? false,
  });
  state.status = `GATE_${result.status}_V${ver}`;
  saveRunState(runDir, state);

  appendProgress(
    runDir,
    `- **[Gate v${ver}]** Status: \`${result.status}\` | Blockers: ${blockers} | Modules: ${result.checks.required_modules.present.length}/6 | Placeholders: ${result.checks.placeholders.count} | GhostCites: ${result.checks.citation_integrity?.ghost_citations?.length ?? 0} | TOC: ${result.checks.navigation?.toc_present ? 'OK' : 'MISSING'} | RewriteRound: ${result.rewrite_round}/${result.max_rewrite_rounds}\n`
  );

  return {
    run_id,
    ...result,
  };
}
