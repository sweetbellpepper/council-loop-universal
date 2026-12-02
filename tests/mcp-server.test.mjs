import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  initRun,
  updateMindMap,
  addEvidence,
  saveDraft,
  prepareBlindPackage,
  logRuling,
  validateGate,
} from '../mcp-server/core.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ENTRY = path.resolve(__dirname, '..', 'mcp-server', 'index.mjs');

function makeTempEnv() {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'council-loop-test-'));
  const registryPath = path.join(tmpBase, 'registry.json');
  process.env.COUNCIL_LOOP_REGISTRY_PATH = registryPath;
  process.env.COUNCIL_LOOP_WORKSPACE_ROOT = tmpBase;
  return {
    tmpBase,
    registryPath,
    cleanup() {
      fs.rmSync(tmpBase, { recursive: true, force: true });
    },
  };
}

function buildEnglishProposal({
  includePlaceholder = false,
  omitSection = null,
  emptySection = null,
  includeGhostCitation = false,
  includeManualRefs = false,
} = {}) {
  const sections = [
    {
      id: 'executive_summary',
      heading: '## 1. Executive Summary',
      body:
        'This proposal commits to a focused specialty-coffee loyalty loop delivered via QR-first digital stamp cards and automated 7-day win-back messages, targeting a 15% repeat-visit lift within 6 weeks under a $15k cap [1].' +
        (includeGhostCitation ? ' Unverified ghost stat [99].' : ''),
    },
    {
      id: 'core_tradeoffs',
      heading: '## 2. Core Trade-offs & Rationale',
      body: 'We commit to a browser-based QR wallet pass plus POS webhook integration and explicitly reject building native iOS/Android apps. Rationale: zero app-store friction at the counter, faster barista onboarding, and sub-2-person-month engineering scope [2].',
    },
    {
      id: 'execution_plan',
      heading: '## 3. Detailed Execution Plan',
      body:
        '### 3.1 System Architecture\n' +
        'Consume Square POS webhooks via a single Node.js service backed by PostgreSQL; emit triggered loyalty offers 7 days post-visit [1][2]. Inline code `[1]` must stay untouched.\n\n' +
        '```json\n{"example_array": [1], "note": "citations in code fences stay raw [2]"}\n```\n\n' +
        '### 3.2 Pilot Operations\n' +
        'Launch across 10 independent cafes for a 14-day pilot with printed counter tent cards and deterministic redemption tracking [3].',
    },
    {
      id: 'phased_roadmap',
      heading: '## 4. Phased Roadmap & Acceptance Milestones',
      body: 'Phase 1 (Weeks 1–3): POS webhook ingestion and pass issuance; exit gate is 1,000 simulated orders processed with 0 dropped events. Phase 2 (Weeks 4–6): 10-cafe pilot; exit gate is >= 12% coupon redemption rate.',
    },
    {
      id: 'risk_matrix',
      heading: '## 5. Risk Matrix & Triggered Fallbacks',
      body: 'Risk 1: SMS carrier filtering on automated win-back bursts. Trigger: IF SMS delivery rate drops below 92% over any rolling 24h window, THEN throttle sends to 48h cooldown queues and fall back to Apple/Google Wallet push notifications.',
    },
    {
      id: 'assumptions_decisions',
      heading: '## 6. Default Assumptions & Open Decisions',
      body: 'Locked assumption: total initial budget <= $15,000, 1 full-stack engineer + 0.5 ops lead, 6-week pilot window across 10 cafes. Open decision: confirm whether Square or Toast POS is the primary launch connector by Day 3.',
    },
  ];

  const md = ['# Independent Coffee Shop Loyalty Engine — Execution Plan', ''];
  for (const sec of sections) {
    if (sec.id === omitSection) continue;
    md.push(sec.heading);
    if (sec.id === emptySection) {
      md.push('Short.');
    } else {
      let body = sec.body;
      if (includePlaceholder && sec.id === 'execution_plan') {
        body += '\nAuth headers: TBD coming soon after vendor call.';
      }
      md.push(body);
    }
    md.push('');
  }
  if (includeManualRefs) {
    md.push('---', '', '### Evidence References', '- [1] Manual duplicate ref written by LLM');
  }
  return md.join('\n');
}

function buildChineseProposal() {
  return [
    '# 轻量私域复购引擎落地方案',
    '',
    '## 1. 一页纸执行摘要',
    '本方案聚焦独立咖啡馆复购痛点，锁定轻量化企微自动回访闭环，目标 6 周上线并验证 15% 复购提升 [1]。',
    '',
    '## 2. 核心路线取舍与理由',
    '明确选择轻量侧边栏触发规则，放弃重型独立 App 与全行业定制，研发控制在 2 人月内 [2]。',
    '',
    '## 3. 详尽主体落地方案',
    '### 3.1 技术架构',
    '通过单节点 Webhook 消费订单回调并在消费后 7 天推送差异化回访券 [1][2]。',
    '',
    '## 4. 分阶段路线图与验收里程碑',
    'Phase 1（第 1–3 周）：订单同步与任务调度上线，验收 1,000 单零漏发；Phase 2（第 4–6 周）：10 店灰度，核销率 >= 12%。',
    '',
    '## 5. 关键风险矩阵与触发式兜底预案',
    '风险一：高频触达触发限流。触发条件：单日投诉率超过 0.5%；兜底预案：自动切入 48 小时冷却队列并降级为服务通知。',
    '',
    '## 6. 默认假设与待拍板清单',
    '默认假设：初始预算 <= 10 万元，周期 6 周。待拍板项：首期优先接入有赞或美团收银接口。',
    '',
  ].join('\n');
}

function seedThreeSources(runId, tmpBase) {
  const localDoc = path.join(tmpBase, 'local-notes.md');
  fs.writeFileSync(localDoc, '# Local pricing notes\n', 'utf8');

  addEvidence({
    run_id: runId,
    claim: 'Specialty coffee repeat-visit lift averages 14%-18% with digital stamp passes.',
    source_title: 'Square Loyalty Benchmark Report',
    source_url: 'https://squareup.com/us/en/townsquare/coffee-loyalty-benchmark?utm_source=test&ref=longparam',
    category: 'market',
  });
  addEvidence({
    run_id: runId,
    claim: 'Single-node PostgreSQL handles >3,000 webhook writes/sec on 2c4G hardware.',
    source_title: 'PostgreSQL Official Performance Benchmarks',
    source_url: 'https://www.postgresql.org/docs/current/performance-tips.html',
    category: 'technical',
  });
  addEvidence({
    run_id: runId,
    claim: 'Internal pilot cafe survey confirms counter QR adoption exceeds native app installs by 4x.',
    source_title: 'Local Pilot Notes',
    source_url: localDoc,
    source_type: 'local_file',
    category: 'workspace',
  });
}

test('1. init_run supports adaptive 3-tier modes (lite / standard default / deep), rejects invalid modes, and handles Unicode slugs', () => {
  const env = makeTempEnv();
  try {
    const std = initRun({
      task_slug: 'AI Ticket Triage / SaaS',
      raw_idea: 'Build a private AI support triage workflow',
      constraints: ['No public LLM APIs', 'Annual TCO <= $18k'],
      workspace_root: env.tmpBase,
    });
    assert.equal(std.mode, 'standard');
    assert.equal(std.mode_config.perspectives, 3);
    assert.equal(std.mode_config.budget_min, 16);
    assert.equal(std.mode_config.budget_max, 22);
    assert.equal(std.mode_config.fact_check_reserve, 2);
    assert.ok(fs.existsSync(std.files.state));
    assert.ok(fs.existsSync(std.files.progress));

    const lite = initRun({
      task_slug: '测试中文任务',
      raw_idea: 'Quick validation test',
      mode: 'lite',
      workspace_root: env.tmpBase,
    });
    assert.equal(lite.mode, 'lite');
    assert.equal(lite.mode_config.perspectives, 2);
    assert.equal(lite.mode_config.budget_min, 10);
    assert.equal(lite.mode_config.budget_max, 14);
    assert.match(lite.run_id, /^task-[0-9a-f]{8}$/);

    const deep = initRun({
      task_slug: 'deep-migration',
      raw_idea: 'Multi-region database migration',
      mode: 'DEEP',
      workspace_root: env.tmpBase,
    });
    assert.equal(deep.mode, 'deep');
    assert.equal(deep.mode_config.perspectives, 4);
    assert.equal(deep.mode_config.budget_max, 28);

    assert.throws(
      () =>
        initRun({
          task_slug: 'bad-mode',
          raw_idea: 'Test invalid mode',
          mode: 'turbo',
          workspace_root: env.tmpBase,
        }),
      /Invalid mode/
    );
  } finally {
    env.cleanup();
  }
});

test('2. update_mind_map builds nested tree and deduplicates questions and findings', () => {
  const env = makeTempEnv();
  try {
    const { run_id } = initRun({
      task_slug: 'coffee-retention',
      raw_idea: 'Coffee shop loyalty SaaS',
      workspace_root: env.tmpBase,
    });

    const r1 = updateMindMap({
      run_id,
      branch_path: 'Unit Economics/Pricing Strategy',
      questions: ['What is the average specialty coffee ticket size?', 'Will shops pay monthly?'],
      findings: ['Average specialty coffee order is $5.50-$7.50'],
    });
    assert.equal(r1.added_questions, 2);
    assert.equal(r1.added_findings, 1);
    assert.equal(r1.tree_totals.nodes, 3);

    const r2 = updateMindMap({
      run_id,
      branch_path: ['Unit Economics', 'Pricing Strategy'],
      questions: ['What is the average specialty coffee ticket size?', 'What is competitor churn?'],
      findings: ['Average specialty coffee order is $5.50-$7.50'],
    });
    assert.equal(r2.added_questions, 1);
    assert.equal(r2.added_findings, 0);
    assert.equal(r2.node_totals.questions, 3);
  } finally {
    env.cleanup();
  }
});

test('3. add_evidence enforces clickable URLs, supports multi-source & offline standards, rejects bare domains, and deduplicates', () => {
  const env = makeTempEnv();
  try {
    const { run_id } = initRun({
      task_slug: 'evidence-strict-url',
      raw_idea: 'Strict URL evidence test',
      workspace_root: env.tmpBase,
    });

    // Reject bare domain or title-only source without full URL
    assert.throws(
      () =>
        addEvidence({
          run_id,
          claim: 'Cloud GPU L20 costs $950/month.',
          source: 'Tencent Cloud Pricing (tencent.com)',
          category: 'pricing',
        }),
      /missing clickable URL|without clickable URLs/i
    );

    assert.throws(
      () =>
        addEvidence({
          run_id,
          claim: 'Cloud GPU L20 costs $950/month.',
          source_title: 'Industry Report',
          source_url: 'example.com/pricing',
          category: 'pricing',
        }),
      /missing clickable URL/i
    );

    // Accept structured web URL
    const e1 = addEvidence({
      run_id,
      claim: 'NVIDIA L20 48GB cloud instance lists at $950/month on-demand.',
      source_title: 'Cloud Provider GPU Pricing',
      source_url: 'https://cloud.example.com/pricing/gpu-l20/',
      category: 'pricing',
    });
    assert.equal(e1.deduplicated, false);
    assert.equal(e1.evidence_id, 1);
    assert.equal(e1.sources[0].type, 'web');

    // Exact/near duplicate merges cleanly
    const e2 = addEvidence({
      run_id,
      claim: 'NVIDIA L20 48GB cloud instance lists at $950/month on-demand',
      source: 'Cloud Provider GPU Pricing | https://cloud.example.com/pricing/gpu-l20',
      category: 'pricing',
    });
    assert.equal(e2.deduplicated, true);
    assert.equal(e2.evidence_id, 1);

    // Accept explicit offline published standard
    const e3 = addEvidence({
      run_id,
      claim: 'Second-floor commercial units require two independent fire exits unless whole-building exemptions apply.',
      source_title: 'GB 50016-2014 (2018 Edition) Section 5.5.8',
      source_type: 'standard_offline',
      category: 'regulation',
    });
    assert.equal(e3.evidence_id, 2);
    assert.equal(e3.sources[0].type, 'standard_offline');

    // Accept multi-source array + local file path normalization
    const e4 = addEvidence({
      run_id,
      claim: 'Local architecture notes confirm PostgreSQL 16 + pgvector 0.8.0 support.',
      sources: [
        { title: 'pgvector Releases', url: 'https://github.com/pgvector/pgvector/releases' },
        { title: 'Architecture Doc', url: './docs/architecture.md' },
      ],
      category: 'technical',
    });
    assert.equal(e4.evidence_id, 3);
    assert.equal(e4.sources.length, 2);
    assert.equal(e4.sources[1].type, 'local_file');
  } finally {
    env.cleanup();
  }
});

test('4. save_draft deterministically injects TOC, section anchors, bidirectional clickable citations, protects code blocks, is idempotent, and mirrors language', () => {
  const env = makeTempEnv();
  try {
    const { run_id } = initRun({
      task_slug: 'toc-citations-en',
      raw_idea: 'English coffee loyalty SaaS',
      workspace_root: env.tmpBase,
    });
    seedThreeSources(run_id, env.tmpBase);

    // Include a manual trailing references section to prove save_draft replaces it cleanly without duplicates
    const rawV1 = buildEnglishProposal({ includeManualRefs: true });
    const s1 = saveDraft({ run_id, version: 1, content: rawV1 });
    const renderedV1 = fs.readFileSync(s1.draft_path, 'utf8');

    assert.equal(s1.stats.language, 'en');
    assert.ok(s1.stats.toc_entries_count >= 9); // 6 H2 + 2 H3 + 1 Refs
    assert.equal(s1.stats.references_rendered, 3);
    assert.equal(s1.stats.clickable_references, 3);
    assert.deepEqual(s1.stats.ghost_citations, []);

    // Verify subordinate TOC (`###`), bold H2 entries, indented H3 entries, and explicit anchors
    assert.match(renderedV1, /### Table of Contents/);
    assert.match(renderedV1, /- \[\*\*1\. Executive Summary\*\*\]\(#sec-1\)/);
    assert.match(renderedV1, /  - \[3\.1 System Architecture\]\(#sec-3-1\)/);
    assert.match(renderedV1, /- \[\*\*Evidence References\*\*\]\(#sec-refs\)/);
    assert.match(renderedV1, /<a id="sec-3-1"><\/a>\n### 3\.1 System Architecture\n\n/);

    // Verify grouped superscript bidirectional clickable citations & clickable external/local URLs
    assert.match(renderedV1, /<sup><a id="cite-1"><\/a>\[\[1\]\]\(#ref-1\)<\/sup>/);
    assert.match(renderedV1, /<sup>\[\[1\]\]\(#ref-1\)\[\[2\]\]\(#ref-2\)<\/sup>/);
    assert.match(renderedV1, /- <a id="ref-1"><\/a>\*\*\[1\]\*\* .* \[Square Loyalty Benchmark Report\]\(https:\/\/squareup\.com\/.*\) \[↩\]\(#cite-1\)/);
    assert.match(renderedV1, /- <a id="ref-3"><\/a>\*\*\[3\]\*\* .* \[Local Pilot Notes\]\(file:\/\/\/.*local-notes\.md\) \[↩\]\(#cite-3\)/);

    // Verify currency `$` before digits is safely escaped to prevent KaTeX math corruption
    assert.match(renderedV1, /\\\$15k/);
    assert.match(renderedV1, /\\\$15,000/);

    // Verify inline code and fenced code blocks were NOT corrupted
    assert.match(renderedV1, /Inline code `\[1\]` must stay untouched\./);
    assert.match(renderedV1, /\{"example_array": \[1\], "note": "citations in code fences stay raw \[2\]"\}/);

    // Verify manual duplicate references section was cleanly stripped (only 1 Evidence References section)
    assert.doesNotMatch(renderedV1, /Manual duplicate ref written by LLM/);
    assert.equal((renderedV1.match(/<a id="sec-refs"><\/a>/g) || []).length, 1);

    // Idempotency check: re-saving the ALREADY-rendered markdown must produce identical output
    const s2 = saveDraft({ run_id, version: 2, content: renderedV1 });
    const renderedV2 = fs.readFileSync(s2.draft_path, 'utf8');
    assert.equal(renderedV2, renderedV1);

    // Language mirroring check: CJK draft automatically gets Chinese TOC & References headings
    const zhRun = initRun({
      task_slug: 'zh-mirror-test',
      raw_idea: '独立咖啡馆复购方案',
      workspace_root: env.tmpBase,
    });
    seedThreeSources(zhRun.run_id, env.tmpBase);
    const zhSaved = saveDraft({ run_id: zhRun.run_id, version: 1, content: buildChineseProposal() });
    const zhRendered = fs.readFileSync(zhSaved.draft_path, 'utf8');
    assert.equal(zhSaved.stats.language, 'zh');
    assert.match(zhRendered, /### 目录/);
    assert.match(zhRendered, /## 参考证据索引/);
  } finally {
    env.cleanup();
  }
});

test('5. prepare_blind_package strips leaked author meta-blocks, compacts long URLs, preserves TOC, and strips HTML anchor noise', () => {
  const env = makeTempEnv();
  try {
    const { run_id } = initRun({
      task_slug: 'blind-test',
      raw_idea: 'Blind sanitization test',
      constraints: ['Zero paid external APIs'],
      workspace_root: env.tmpBase,
    });

    logRuling({
      run_id,
      round: 0,
      decision: 'Assume 2-person team and 6-week pilot',
      rationale: 'Standard SMB SaaS baseline; cut phase 2 if team is smaller',
    });
    seedThreeSources(run_id, env.tmpBase);

    const dirtyDraft =
      `<!-- INTERNAL: author thinks this is brilliant -->\n` +
      `<thinking>I interviewed 3 personas and struggled with section 2.</thinking>\n\n` +
      `## Drafting Notes\nGenerated after 3 interviews with great effort.\n\n` +
      `## 起草说明\n中文内部起草日志也必须被剥离。\n\n` +
      buildEnglishProposal();

    const saved = saveDraft({ run_id, version: 1, content: dirtyDraft });
    assert.ok(fs.existsSync(saved.v1_baseline_path));

    const pkg = prepareBlindPackage({ run_id, version: 1 });
    assert.ok(fs.existsSync(pkg.package_path));
    assert.equal(pkg.stripped_meta_blocks, 4);
    assert.equal(pkg.assumptions_included, 1);
    assert.equal(pkg.evidence_items_included, 3);

    // Leaked meta blocks stripped
    assert.doesNotMatch(pkg.package_content, /author thinks this is brilliant/);
    assert.doesNotMatch(pkg.package_content, /struggled with section 2/);
    assert.doesNotMatch(pkg.package_content, /Generated after 3 interviews/);
    assert.doesNotMatch(pkg.package_content, /中文内部起草日志/);

    // Compact URL format in Section 3 (tracking query stripped, domain preserved)
    assert.match(pkg.package_content, /Square Loyalty Benchmark Report \(squareup\.com\)/);
    assert.doesNotMatch(pkg.package_content, /utm_source=test/);

    // Candidate body keeps TOC for navigation but strips HTML anchor clutter, superscript wrappers & duplicate trailing refs
    assert.match(pkg.package_content, /### Table of Contents/);
    assert.doesNotMatch(pkg.package_content, /<a id="sec-1"><\/a>/);
    assert.doesNotMatch(pkg.package_content, /<a id="cite-1"><\/a>/);
    assert.doesNotMatch(pkg.package_content, /<a id="ref-1"><\/a>/);
    assert.doesNotMatch(pkg.package_content, /<sup>/);
    assert.match(pkg.package_content, /\$15k/);
  } finally {
    env.cleanup();
  }
});

test('6. validate_gate enforces Iron Law, 6 modules (+ H1 non-false-positive), placeholders, ghost citations, navigation, PASS, and 2-round FORCE_DELIVER breaker', () => {
  const env = makeTempEnv();
  try {
    const { run_id } = initRun({
      task_slug: 'gate-check',
      raw_idea: 'Gate enforcement test',
      workspace_root: env.tmpBase,
    });
    seedThreeSources(run_id, env.tmpBase);

    // 6a. Iron Law blocks V1 direct delivery before prepare_blind_package
    saveDraft({ run_id, version: 1, content: buildEnglishProposal() });
    const gV1NoReview = validateGate({ run_id, version: 1, blockers_count: 0 });
    assert.equal(gV1NoReview.status, 'RETRY');
    assert.equal(gV1NoReview.checks.blind_review_completed, false);

    // Run blind package for v1
    prepareBlindPackage({ run_id, version: 1 });

    // 6b. Missing Section 3 must fail even though H1 contains "Execution Plan"
    saveDraft({ run_id, version: 2, content: buildEnglishProposal({ omitSection: 'execution_plan' }) });
    const gMissingExec = validateGate({ run_id, version: 2, blockers_count: 0 });
    assert.equal(gMissingExec.status, 'RETRY');
    assert.equal(gMissingExec.checks.required_modules.passed, false);
    assert.equal(gMissingExec.checks.required_modules.missing[0].id, 'execution_plan');

    // 6c. Empty section fails
    saveDraft({ run_id, version: 2, content: buildEnglishProposal({ emptySection: 'risk_matrix' }) });
    const gEmpty = validateGate({ run_id, version: 2, blockers_count: 0 });
    assert.equal(gEmpty.status, 'RETRY');
    assert.equal(gEmpty.checks.required_modules.empty.length, 1);

    // 6d. Placeholder hit fails
    saveDraft({ run_id, version: 2, content: buildEnglishProposal({ includePlaceholder: true }) });
    const gPlaceholder = validateGate({ run_id, version: 2, blockers_count: 0 });
    assert.equal(gPlaceholder.status, 'RETRY');
    assert.ok(gPlaceholder.checks.placeholders.count >= 2);

    // 6e. Ghost citation [99] not in evidence_bank fails deterministically!
    saveDraft({ run_id, version: 2, content: buildEnglishProposal({ includeGhostCitation: true }) });
    const gGhost = validateGate({ run_id, version: 2, blockers_count: 0 });
    assert.equal(gGhost.status, 'RETRY');
    assert.equal(gGhost.checks.citation_integrity.passed, false);
    assert.deepEqual(gGhost.checks.citation_integrity.ghost_citations, [99]);

    // 6f. Clean V2 with 0 blockers passes all structural, citation, and navigation checks!
    saveDraft({ run_id, version: 2, content: buildEnglishProposal() });
    const gPass = validateGate({ run_id, version: 2, blockers_count: 0 });
    assert.equal(gPass.status, 'PASS');
    assert.equal(gPass.checks.required_modules.passed, true);
    assert.equal(gPass.checks.placeholders.passed, true);
    assert.equal(gPass.checks.citation_integrity.passed, true);
    assert.equal(gPass.checks.navigation.passed, true);
    assert.equal(gPass.checks.navigation.toc_present, true);
    assert.equal(gPass.checks.navigation.references_clickable, true);

    // 6g. Round-2 circuit breaker (version=3 with remaining blockers -> FORCE_DELIVER)
    saveDraft({ run_id, version: 3, content: buildEnglishProposal() });
    const gBreaker = validateGate({ run_id, version: 3, blockers_count: 2 });
    assert.equal(gBreaker.status, 'FORCE_DELIVER');
    assert.equal(gBreaker.rewrite_round, 2);
    assert.equal(gBreaker.structural_repair_required, false);

    // 6h. Round-2 circuit breaker with structural defect flags structural_repair_required
    saveDraft({ run_id, version: 3, content: buildEnglishProposal({ includePlaceholder: true }) });
    const gBreakerRepair = validateGate({ run_id, version: 3, blockers_count: 1 });
    assert.equal(gBreakerRepair.status, 'FORCE_DELIVER');
    assert.equal(gBreakerRepair.structural_repair_required, true);
  } finally {
    env.cleanup();
  }
});

test('7. Stdio MCP Server JSON-RPC 2.0 end-to-end handshake, tools/list (7 tools), and full tool workflow over real child process', async () => {
  const env = makeTempEnv();
  const child = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      COUNCIL_LOOP_REGISTRY_PATH: env.registryPath,
      COUNCIL_LOOP_WORKSPACE_ROOT: env.tmpBase,
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let stdoutBuf = '';
  const pending = new Map();
  child.stdout.on('data', (chunk) => {
    stdoutBuf += chunk.toString('utf8');
    let nl;
    while ((nl = stdoutBuf.indexOf('\n')) !== -1) {
      const line = stdoutBuf.slice(0, nl).trim();
      stdoutBuf = stdoutBuf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    }
  });

  let nextId = 1;
  const rpc = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => reject(new Error(`RPC timeout: ${method}`)), 5000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });

  try {
    const init = await rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test-client', version: '1.0.0' },
    });
    assert.equal(init.result.serverInfo.name, 'council-loop-universal');
    assert.equal(init.result.serverInfo.version, '1.2.0');

    const list = await rpc('tools/list', {});
    const toolNames = list.result.tools.map((t) => t.name);
    assert.deepEqual(toolNames, [
      'init_run',
      'update_mind_map',
      'add_evidence',
      'save_draft',
      'prepare_blind_package',
      'log_ruling',
      'validate_gate',
    ]);

    const rInit = await rpc('tools/call', {
      name: 'init_run',
      arguments: {
        task_slug: 'stdio-e2e',
        raw_idea: 'Private AI ticket triage for B2B SaaS',
        mode: 'deep',
        workspace_root: env.tmpBase,
      },
    });
    const initData = JSON.parse(rInit.result.content[0].text);
    assert.equal(initData.mode, 'deep');

    // Add 3 verified clickable sources
    const localDoc = path.join(env.tmpBase, 'local-notes.md');
    fs.writeFileSync(localDoc, '# notes\n', 'utf8');
    for (const ev of [
      { claim: 'Repeat lift 15%', source_title: 'Square', source_url: 'https://squareup.com/loyalty', category: 'market' },
      { claim: 'PG handles 3k/s', source_title: 'PostgreSQL', source_url: 'https://www.postgresql.org/docs/', category: 'technical' },
      { claim: 'Pilot notes', source_title: 'Local Notes', source_url: localDoc, source_type: 'local_file', category: 'workspace' },
    ]) {
      const res = await rpc('tools/call', {
        name: 'add_evidence',
        arguments: { run_id: initData.run_id, ...ev },
      });
      assert.equal(res.result.isError, false);
    }

    await rpc('tools/call', {
      name: 'save_draft',
      arguments: { run_id: initData.run_id, version: 1, content: buildEnglishProposal() },
    });
    await rpc('tools/call', {
      name: 'prepare_blind_package',
      arguments: { run_id: initData.run_id, version: 1 },
    });
    await rpc('tools/call', {
      name: 'save_draft',
      arguments: { run_id: initData.run_id, version: 2, content: buildEnglishProposal() },
    });
    const rGate = await rpc('tools/call', {
      name: 'validate_gate',
      arguments: { run_id: initData.run_id, version: 2, blockers_count: 0 },
    });
    const gateData = JSON.parse(rGate.result.content[0].text);
    assert.equal(gateData.status, 'PASS');
    assert.equal(gateData.checks.navigation.toc_present, true);
    assert.equal(gateData.checks.citation_integrity.passed, true);
  } finally {
    child.kill();
    env.cleanup();
  }
});

test('8. Stdio MCP Server supports Content-Length framing with multi-byte UTF-8 and returns graceful errors for bare-domain URLs and unknown tools', async () => {
  const env = makeTempEnv();
  const child = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      COUNCIL_LOOP_REGISTRY_PATH: env.registryPath,
      COUNCIL_LOOP_WORKSPACE_ROOT: env.tmpBase,
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let rawBuf = Buffer.alloc(0);
  const pending = new Map();
  child.stdout.on('data', (chunk) => {
    rawBuf = Buffer.concat([rawBuf, chunk]);
    while (true) {
      const sep = rawBuf.indexOf('\r\n\r\n');
      if (sep === -1) break;
      const header = rawBuf.subarray(0, sep).toString('ascii');
      const lenMatch = header.match(/Content-Length:\s*(\d+)/i);
      if (!lenMatch) break;
      const len = parseInt(lenMatch[1], 10);
      const start = sep + 4;
      if (rawBuf.length < start + len) break;
      const body = rawBuf.subarray(start, start + len).toString('utf8');
      rawBuf = rawBuf.subarray(start + len);
      const msg = JSON.parse(body);
      if (msg.id !== undefined && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    }
  });

  let nextId = 1;
  const rpcFramed = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => reject(new Error(`Framed RPC timeout: ${method}`)), 5000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      const json = JSON.stringify({ jsonrpc: '2.0', id, method, params });
      const bytes = Buffer.byteLength(json, 'utf8');
      child.stdin.write(`Content-Length: ${bytes}\r\n\r\n${json}`, 'utf8');
    });

  try {
    const init = await rpcFramed('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'framed-client', version: '1.0.0' },
    });
    assert.equal(init.result.serverInfo.name, 'council-loop-universal');

    const rInit = await rpcFramed('tools/call', {
      name: 'init_run',
      arguments: {
        task_slug: 'framed-utf8',
        raw_idea: '跨平台多语言方案测试 — Café & 咖啡馆',
        workspace_root: env.tmpBase,
      },
    });
    const initData = JSON.parse(rInit.result.content[0].text);
    assert.equal(rInit.result.isError, false);

    // Graceful tool error when bare domain is passed
    const badEv = await rpcFramed('tools/call', {
      name: 'add_evidence',
      arguments: {
        run_id: initData.run_id,
        claim: 'Bare domain must fail gracefully',
        source: 'Report (example.com)',
        category: 'market',
      },
    });
    assert.equal(badEv.result.isError, true);
    assert.match(badEv.result.content[0].text, /clickable URL/i);

    // Graceful JSON-RPC error for unknown tool
    const unknown = await rpcFramed('tools/call', {
      name: 'does_not_exist',
      arguments: {},
    });
    assert.equal(unknown.error.code, -32602);
  } finally {
    child.kill();
    env.cleanup();
  }
});

test('9. Final deliverable readability formatter enforces heading spacing, currency $ escaping, inline/table parallel breaks, Chinese H2 gate PASS, and strict idempotency', () => {
  const env = makeTempEnv();
  try {
    const { run_id } = initRun({
      task_slug: 'readability-hygiene',
      raw_idea: '新加坡出海方案排版测试',
      workspace_root: env.tmpBase,
    });

    addEvidence({
      run_id,
      claim: 'Singapore SCT covers B2B claims up to S$20,000 (or S$30,000 with consent).',
      source_title: 'Singapore State Courts S$20,000 Guide',
      source_url: 'https://www.judiciary.gov.sg/civil/file-small-claim',
      category: 'regulation',
    });
    addEvidence({
      run_id,
      claim: 'Standard air freight rate from China to Singapore averages $2.50-$3.50/kg.',
      source_title: 'Freight Benchmark',
      source_url: 'https://example.com/freight',
      category: 'pricing',
    });

    const rawZh = [
      '# 跨境冷启动执行方案',
      '',
      '## 一、执行摘要',
      '### 1.1 核心结论',
      '本方案预算上限 S$20,001–S$30,000（行内代码 `$100` 与数学公式 $x+y$ 不应被破坏），核心要点如下 [1][2]：',
      '1. **第一项长条目用于验证松散列表留白**：这是一段超过八十五个可见字符的较长核心战略阐述，包含完整的数据口径、预算边界、合规依据以及可验证的落地动作说明，避免上下条黏连 [1]。',
      '2. **第二项长条目同样具备高信息密度**：另一段超过八十五个可见字符的并列要点，验证两条长并列条目之间会自动插入自然空行而不影响任何原始信息密度 [2]。',
      '',
      '## 二、核心路线取舍与理由',
      '### 2.1 否决核心依据',
      '1. **否决竞品路线**：存在三大硬伤：① **清关死结**：无法办理样品暂准进口 [1]；② **周期过长**：海运长达 45 天击穿窗口 [2]；③ **成本倒挂**：隐性税费过高（参见括号内①+②组合不受误拆）。',
      '',
      '## 三、详尽主体落地方案',
      '#### （1）紧贴正文的四级标题应自动补空行',
      '依据官方规则 [1]：① 正常B2B开票不收本地税；② 个人买方按实计入总包。',
      '```txt',
      '代码块内 $500 与 ① A；② B 必须保持原样',
      '```',
      '',
      '## 四、分阶段路线图与验收里程碑',
      '### 4.1 Phase 1（Day 1–30）：合规与冷启动',
      '完成主体设立、检测送样与首批客户邀约，验收标准为取得检测报告并锁定 12 家面访日程 [1]。',
      '',
      '## 五、关键风险矩阵与触发式兜底预案',
      '| 编号 | 风险 | 触发条件（IF） | 兜底预案（THEN） |',
      '| :--- | :--- | :--- | :--- |',
      '| **R-01** | 违约与账期风险 | `IF` 逾期超 10 天；或余额低于 S$5,000；或KYC未批 | `THEN` ① 立即暂停发货；② 启动 S$20,000–S$30,000 调解 [1]；③ 切换备用通道 [2] |',
      '',
      '## 六、默认假设与待拍板清单',
      '### 6.1 表 1：阶段 0 锁定默认假设',
      '默认团队 2–5 人、增量预算 RMB 30–50 万，待拍板项为 Day 3 确认首期预算档位与收款主体 [1]。',
      '',
    ].join('\n');

    const v1 = saveDraft({ run_id, version: 1, content: rawZh });
    const rendered1 = fs.readFileSync(v1.draft_path, 'utf8');

    assert.match(rendered1, /### 目录/);
    assert.match(rendered1, /- \[\*\*一、执行摘要\*\*\]\(#sec-1\)/);
    assert.match(rendered1, /  - \[1\.1 核心结论\]\(#sec-1-1\)/);
    assert.match(rendered1, /#### （1）紧贴正文的四级标题应自动补空行\n\n依据官方规则/);
    assert.match(rendered1, /S\\\$20,001–S\\\$30,000/);
    assert.match(rendered1, /行内代码 `\$100` 与数学公式 \$x\+y\$ 不应被破坏/);
    assert.match(rendered1, /代码块内 \$500 与 ① A；② B 必须保持原样/);
    assert.match(rendered1, /Singapore State Courts S\\\$20,000 Guide/);
    assert.match(rendered1, /1\. \*\*否决竞品路线\*\*：存在三大硬伤：\n   - ① \*\*清关死结\*\*：/);
    assert.match(rendered1, /\n   - ② \*\*周期过长\*\*：/);
    assert.match(rendered1, /\n   - ③ \*\*成本倒挂\*\*：.*（参见括号内①\+②组合不受误拆）。/);
    assert.match(rendered1, /依据官方规则<sup>\[\[1\]\]\(#ref-1\)<\/sup>：\n- ① 正常B2B开票不收本地税；\n- ② 个人买方按实计入总包。/);
    assert.match(rendered1, /逾期超 10 天；<br>或余额低于 S\\\$5,000；<br>或KYC未批/);
    assert.match(rendered1, /① 立即暂停发货；<br>② 启动 S\\\$20,000–S\\\$30,000 调解/);
    assert.match(rendered1, /；<br>③ 切换备用通道/);
    assert.match(rendered1, /避免上下条黏连<sup>\[\[1\]\]\(#ref-1\)<\/sup>。\n\n2\. \*\*第二项长条目/);

    prepareBlindPackage({ run_id, version: 1 });
    const v2 = saveDraft({ run_id, version: 2, content: rendered1 });
    const rendered2 = fs.readFileSync(v2.draft_path, 'utf8');
    assert.equal(rendered2, rendered1);

    const gate = validateGate({ run_id, version: 2, blockers_count: 0 });
    assert.equal(gate.status, 'PASS');
    assert.equal(gate.checks.required_modules.passed, true);
    assert.equal(gate.checks.citation_integrity.passed, true);
    assert.equal(gate.checks.navigation.passed, true);
  } finally {
    env.cleanup();
  }
});
