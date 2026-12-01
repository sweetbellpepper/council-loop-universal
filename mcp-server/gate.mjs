/**
 * Deterministic structural, citation, and navigation gate validator for council-loop.
 * Zero LLM inference, zero external dependencies.
 */

import { MARKERS, getItemStructuredSources } from './formatter.mjs';

export const MIN_MODULE_BODY_CHARS = 40;
export const MAX_REWRITE_ROUNDS = 2;

export const REQUIRED_MODULES = [
  {
    id: 'executive_summary',
    canonicalTitle: 'Executive Summary',
    patterns: [
      /executive\s+summary/i,
      /one[-\s]?page\s+(?:executive\s+)?summary/i,
      /一页纸执行摘要/,
      /执行摘要/,
    ],
  },
  {
    id: 'core_tradeoffs',
    canonicalTitle: 'Core Trade-offs & Rationale',
    patterns: [
      /core\s+(?:strategic\s+)?trade[-\s]?offs?/i,
      /strategic\s+trade[-\s]?offs?/i,
      /trade[-\s]?offs?\s*(?:&|and)\s*rationale/i,
      /核心路线取舍与理由/,
      /核心路线取舍/,
      /路线取舍与理由/,
      /路线取舍/,
    ],
  },
  {
    id: 'execution_plan',
    canonicalTitle: 'Detailed Execution Plan',
    patterns: [
      /detailed\s+(?:execution|implementation)\s+plan/i,
      /execution\s+(?:plan|blueprint)/i,
      /implementation\s+plan/i,
      /详尽主体落地方案/,
      /主体落地方案/,
      /详细落地方案/,
      /详尽.*落地方案/,
      /主体.*实施方案/,
      /^落地方案$/,
    ],
  },
  {
    id: 'phased_roadmap',
    canonicalTitle: 'Phased Roadmap & Acceptance Milestones',
    patterns: [
      /phased\s+roadmap/i,
      /roadmap\s*(?:&|and)\s*(?:acceptance\s+)?milestones?/i,
      /(?:implementation|delivery|execution)\s+roadmap/i,
      /分阶段路线图与验收里程碑/,
      /分阶段路线图/,
      /路线图与验收里程碑/,
      /实施路线图与验收/,
      /(?:施工|实施|落地|项目)路线图/,
      /路线图.*(?:里程碑|验收|演进|排期|阶段)/,
    ],
  },
  {
    id: 'risk_matrix',
    canonicalTitle: 'Risk Matrix & Triggered Fallbacks',
    patterns: [
      /risk\s+matrix/i,
      /risk(?:s)?\s*(?:&|and)\s*(?:triggered\s+)?fallbacks?/i,
      /risk\s+register\s*(?:&|and)\s*mitigation/i,
      /关键风险矩阵与触发式兜底预案/,
      /关键风险矩阵/,
      /风险矩阵与.*兜底/,
      /风险与兜底预案/,
    ],
  },
  {
    id: 'assumptions_decisions',
    canonicalTitle: 'Default Assumptions & Open Decisions',
    patterns: [
      /default\s+assumptions?/i,
      /assumptions?\s*(?:&|and)\s*(?:open\s+|pending\s+)?decisions?/i,
      /open\s+decisions?\s*(?:&|and)\s*assumptions?/i,
      /默认假设与待拍板清单/,
      /默认假设与.*拍板/,
      /默认假设/,
      /待拍板清单/,
    ],
  },
];

const NON_MODULE_HEADING_PATTERNS = [
  /^table\s+of\s+contents$/i,
  /^目录$/,
  /^evidence\s+references?\b/i,
  /^参考证据索引\b/,
];

const PLACEHOLDER_PATTERNS = [
  { name: 'TODO', regex: /\bTODO\b/gi },
  { name: 'TBD', regex: /\bTBD\b/gi },
  { name: 'FIXME', regex: /\bFIXME\b/gi },
  { name: 'XXX', regex: /\bXXX\b/gi },
  { name: 'coming soon', regex: /\bcoming\s+soon\b/gi },
  { name: 'to be determined', regex: /\bto\s+be\s+determined\b/gi },
  { name: 'to be added', regex: /\bto\s+be\s+added\b/gi },
  { name: 'fill in later', regex: /\bfill\s+in\s+later\b/gi },
  { name: '[placeholder]', regex: /\[\s*placeholder[^\]]*\]/gi },
  { name: '[insert ...]', regex: /\[\s*insert\s+[^\]]+\]/gi },
  { name: '<tbd>', regex: /<\s*(?:tbd|todo|insert[^>]*)>/gi },
  { name: '待补充', regex: /待补充/g },
  { name: '待定', regex: /待定/g },
  { name: '此处略', regex: /此处略/g },
  { name: '暂略', regex: /暂略/g },
  { name: '略去', regex: /略去/g },
  { name: '后续补全', regex: /后续补全/g },
  { name: '待完善', regex: /待完善/g },
  { name: '敬请期待', regex: /敬请期待/g },
  { name: '（略）', regex: /[（(]\s*略\s*[)）]/g },
  { name: '<待填>', regex: /<\s*待填[^>]*>/g },
];

/**
 * Extract markdown headings and the full scoped body text belonging to each heading
 * (including any nested child subsections, up to the next heading of same or higher level).
 */
export function extractSections(markdown) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const headings = [];
  let inFence = false;
  let fenceChar = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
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
      continue;
    }
    if (inFence) continue;

    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (headingMatch) {
      headings.push({
        level: headingMatch[1].length,
        rawTitle: headingMatch[2].trim(),
        cleanTitle: headingMatch[2]
          .replace(/<[^>]+>/g, '')
          .replace(/[《》「」【】*`]/g, '')
          .replace(/^[\d一二三四五六七八九十]+[\.、\s:：-]+/, '')
          .trim(),
        line: i + 1,
        lineIndex: i,
      });
    }
  }

  return headings.map((h, idx) => {
    let endIndex = lines.length;
    for (let j = idx + 1; j < headings.length; j++) {
      if (headings[j].level <= h.level) {
        endIndex = headings[j].lineIndex;
        break;
      }
    }
    const bodyLines = lines.slice(h.lineIndex + 1, endIndex);
    // Count substantive content excluding bare subheadings, HTML anchors, comments, and separators
    const substantiveText = bodyLines
      .filter((l) => !/^\s*#{1,6}\s+/.test(l))
      .filter((l) => !/^\s*[-*_]{3,}\s*$/.test(l))
      .filter((l) => !/^\s*<a\s+id="[^"]+"><\/a>\s*$/i.test(l))
      .filter((l) => !/^\s*<!--[\s\S]*?-->\s*$/.test(l))
      .join('\n')
      .replace(/\s+/g, '');

    return {
      level: h.level,
      rawTitle: h.rawTitle,
      cleanTitle: h.cleanTitle,
      line: h.line,
      endLine: endIndex,
      bodyCharCount: substantiveText.length,
    };
  });
}

/**
 * Scan document for banned lazy placeholder tokens (ignoring council-loop structural markers).
 */
export function scanPlaceholders(markdown) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const hits = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*<!--\s*COUNCIL-LOOP:/.test(line)) continue;
    for (const rule of PLACEHOLDER_PATTERNS) {
      rule.regex.lastIndex = 0;
      let match;
      while ((match = rule.regex.exec(line)) !== null) {
        hits.push({
          token: match[0],
          rule: rule.name,
          line: i + 1,
          snippet: line.trim().slice(0, 140),
        });
      }
    }
  }
  return hits;
}

/**
 * Check presence and non-empty body for all 6 required council-loop modules.
 */
export function checkRequiredModules(markdown) {
  const allSections = extractSections(markdown);
  // Exclude a single top-level H1 document title when the document uses H2+ headings for modules,
  // preventing false positives where the document title masks a missing Section 3.
  const h1Count = allSections.filter((s) => s.level === 1).length;
  const hasH2Plus = allSections.some((s) => s.level >= 2);
  const candidateSections = (
    h1Count === 1 && hasH2Plus ? allSections.filter((s) => s.level >= 2) : allSections
  ).filter(
    (s) => !NON_MODULE_HEADING_PATTERNS.some((re) => re.test(s.cleanTitle) || re.test(s.rawTitle))
  );

  const present = [];
  const missing = [];
  const empty = [];

  for (const mod of REQUIRED_MODULES) {
    const matched = candidateSections.find((sec) =>
      mod.patterns.some((re) => re.test(sec.cleanTitle) || re.test(sec.rawTitle))
    );
    if (!matched) {
      missing.push({
        id: mod.id,
        title: mod.canonicalTitle,
      });
    } else if (matched.bodyCharCount < MIN_MODULE_BODY_CHARS) {
      empty.push({
        id: mod.id,
        title: mod.canonicalTitle,
        matched_heading: matched.rawTitle,
        line: matched.line,
        body_chars: matched.bodyCharCount,
        min_required_chars: MIN_MODULE_BODY_CHARS,
      });
    } else {
      present.push({
        id: mod.id,
        title: mod.canonicalTitle,
        matched_heading: matched.rawTitle,
        line: matched.line,
        body_chars: matched.bodyCharCount,
      });
    }
  }

  return {
    passed: missing.length === 0 && empty.length === 0,
    present,
    missing,
    empty,
    total_headings: candidateSections.length,
  };
}

/**
 * Verify that every inline numeric citation `[N]` / `[[N]](#ref-N)` in the proposal body
 * maps to a real verified entry in evidence_bank.json (zero ghost citations).
 */
export function checkCitationIntegrity(markdown, evidenceItems = []) {
  const validIds = new Set((evidenceItems || []).map((item) => item.id));
  // Strip auto-generated refs block and TOC block before scanning body citations
  let body = String(markdown || '').replace(/\r\n/g, '\n');
  body = body.replace(
    new RegExp(`${MARKERS.REFS_START}[\\s\\S]*?${MARKERS.REFS_END}`, 'g'),
    ''
  );
  body = body.replace(
    new RegExp(`${MARKERS.TOC_START}[\\s\\S]*?${MARKERS.TOC_END}`, 'g'),
    ''
  );

  const lines = body.split('\n');
  const citedSet = new Set();
  const ghostSet = new Set();
  let inFence = false;
  let fenceChar = '';

  const inlineCodeRe = /(`[^`]+`)/g;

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
      continue;
    }
    if (inFence) continue;

    const segments = line.split(inlineCodeRe);
    for (let i = 0; i < segments.length; i += 2) {
      const seg = segments[i];
      // Match rendered clickable citations `[[N]](#ref-N)` first, then unwrap so plain `[N]` scanner sees everything cleanly
      const normalizedSeg = seg.replace(/\[\[(\d+)\]\]\(#ref-\1\)/g, '[$1]');
      // Strip ordinary non-citation markdown links `[text](url)` so numeric labels inside other links aren't miscounted
      const withoutOtherLinks = normalizedSeg.replace(/\[[^\]]*\]\([^)]*\)/g, '');

      const re = /\[(\d+)\]/g;
      let m;
      while ((m = re.exec(withoutOtherLinks)) !== null) {
        const id = parseInt(m[1], 10);
        if (!Number.isInteger(id) || id < 1) continue;
        if (validIds.has(id)) {
          citedSet.add(id);
        } else {
          ghostSet.add(id);
        }
      }
    }
  }

  const validCited = Array.from(citedSet).sort((a, b) => a - b);
  const ghostCitations = Array.from(ghostSet).sort((a, b) => a - b);

  return {
    passed: ghostCitations.length === 0,
    valid_cited_count: validCited.length,
    valid_cited_ids: validCited,
    ghost_citations: ghostCitations,
    evidence_bank_size: validIds.size,
  };
}

/**
 * Verify deterministic navigation deliverables:
 * 1. Table of Contents block exists with clickable section anchor links.
 * 2. When evidence is cited, the Evidence References block exists with clickable links or explicit offline standards.
 */
export function checkNavigation(markdown, evidenceItems = [], citationResult = null) {
  const text = String(markdown || '');
  const tocMatch = text.match(
    new RegExp(`${MARKERS.TOC_START}([\\s\\S]*?)${MARKERS.TOC_END}`)
  );
  const tocLinks = tocMatch ? tocMatch[1].match(/^\s*-\s+\[.+\]\(#sec-[a-z0-9-]+\)/gm) || [] : [];
  const tocPresent = Boolean(tocMatch) && tocLinks.length > 0;

  const citedCount = citationResult ? citationResult.valid_cited_count : 0;
  const requiresRefs = Array.isArray(evidenceItems) && evidenceItems.length > 0 && citedCount > 0;

  let refsPresent = true;
  let refsClickable = true;
  let unclickableIds = [];

  if (requiresRefs) {
    const refsMatch = text.match(
      new RegExp(`${MARKERS.REFS_START}([\\s\\S]*?)${MARKERS.REFS_END}`)
    );
    refsPresent = Boolean(refsMatch);

    const byId = new Map(evidenceItems.map((i) => [i.id, i]));
    const citedIds = citationResult ? citationResult.valid_cited_ids : [];
    for (const id of citedIds) {
      const item = byId.get(id);
      if (!item) continue;
      const sources = getItemStructuredSources(item);
      const ok = sources.some(
        (s) =>
          (s.type === 'web' && /^https?:\/\//i.test(s.url || '')) ||
          (s.type === 'local_file' && Boolean(s.url)) ||
          s.type === 'standard_offline'
      );
      if (!ok) {
        unclickableIds.push(id);
      }
    }
    refsClickable = refsPresent && unclickableIds.length === 0;
  }

  return {
    passed: tocPresent && refsPresent && refsClickable,
    toc_present: tocPresent,
    toc_link_count: tocLinks.length,
    references_required: requiresRefs,
    references_present: refsPresent,
    references_clickable: refsClickable,
    unclickable_evidence_ids: unclickableIds,
  };
}

/**
 * Evaluate full deterministic delivery gate with 2-rewrite-round hard circuit breaker.
 */
export function evaluateGate({
  content,
  version,
  blockersCount,
  blindPackages = [],
  maxRewriteRounds = MAX_REWRITE_ROUNDS,
  evidenceItems = null,
  requireNavigation = false,
}) {
  if (!Number.isInteger(version) || version < 1) {
    throw new Error(`Invalid version: ${version}. Must be a positive integer.`);
  }
  if (!Number.isInteger(blockersCount) || blockersCount < 0) {
    throw new Error(`Invalid blockers_count: ${blockersCount}. Must be a non-negative integer.`);
  }

  const rewriteRound = Math.max(0, version - 1);
  const modulesResult = checkRequiredModules(content);
  const placeholderHits = scanPlaceholders(content);
  const citationResult =
    evidenceItems !== null ? checkCitationIntegrity(content, evidenceItems) : null;
  const navigationResult = checkNavigation(content, evidenceItems || [], citationResult);

  // Iron Law: direct V1 delivery without executing at least 1 blind review round is forbidden.
  const blindReviewCompleted = version >= 2 ? true : blindPackages.includes(1);
  const blindReviewWarning =
    version >= 2 && blindPackages.length === 0
      ? 'No prepare_blind_package call recorded in state; ensure adversarial review was performed.'
      : null;

  const citationFailed = citationResult !== null && !citationResult.passed;
  const navigationFailed = requireNavigation && !navigationResult.passed;

  const structuralDefects =
    !modulesResult.passed || placeholderHits.length > 0 || citationFailed || navigationFailed;
  const blockersCleared = blockersCount === 0;
  const allChecksPassed = blindReviewCompleted && !structuralDefects && blockersCleared;

  let status;
  let actionGuidance;
  let structuralRepairRequired = false;
  let repairBudgetExhausted = false;

  if (allChecksPassed) {
    status = 'PASS';
    actionGuidance =
      'All hard structural checks, citation integrity checks, TOC/clickable references checks, zero-placeholder checks, and zero-blocker checks passed. Cleared for final delivery.';
  } else if (!blindReviewCompleted) {
    status = 'RETRY';
    actionGuidance =
      'IRON_LAW_NO_V1_DIRECT_DELIVERY: You cannot deliver Draft v1 before running at least 1 isolated blind adversarial review round. Call prepare_blind_package(version=1) and dispatch both reviewers.';
  } else if (rewriteRound >= maxRewriteRounds) {
    status = 'FORCE_DELIVER';
    structuralRepairRequired = structuralDefects;
    repairBudgetExhausted = version >= maxRewriteRounds + 2;
    if (structuralRepairRequired && !repairBudgetExhausted) {
      actionGuidance =
        'CIRCUIT_BREAKER_TRIGGERED (2 rewrite rounds reached): Do NOT start another review round. Perform ONE structural-repair-only pass to fix missing/empty modules, placeholders, ghost citations, or navigation artifacts, save as next version, re-verify gate, and deliver immediately.';
    } else {
      actionGuidance =
        'CIRCUIT_BREAKER_TRIGGERED (2 rewrite rounds reached): Force-deliver now. Record any remaining unresolved blockers as explicit risks / open decisions in Section 6 and the evolution briefing.';
    }
  } else {
    status = 'RETRY';
    const remaining = maxRewriteRounds - rewriteRound;
    actionGuidance = `Gate failed (${remaining} rewrite round(s) remaining before circuit breaker). Fix all missing/empty modules, placeholder hits, ghost citations, and open blockers, save version ${version + 1}, and re-validate.`;
  }

  return {
    status,
    version,
    rewrite_round: rewriteRound,
    max_rewrite_rounds: maxRewriteRounds,
    remaining_rewrite_rounds: Math.max(0, maxRewriteRounds - rewriteRound),
    structural_repair_required: structuralRepairRequired,
    repair_budget_exhausted: repairBudgetExhausted,
    checks: {
      blind_review_completed: blindReviewCompleted,
      blind_review_warning: blindReviewWarning,
      required_modules: modulesResult,
      placeholders: {
        passed: placeholderHits.length === 0,
        count: placeholderHits.length,
        hits: placeholderHits,
      },
      citation_integrity: citationResult,
      navigation: navigationResult,
      blockers: {
        passed: blockersCleared,
        count: blockersCount,
      },
    },
    action_guidance: actionGuidance,
  };
}
