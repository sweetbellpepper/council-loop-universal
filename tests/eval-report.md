# council-loop Automated Test & Dual-Case A/B Empirical Evaluation Report

> **Evaluation Scope**: Pure local zero-dependency Node.js ESM stdio MCP Server (`v1.1.0`) + 5 isolated role templates + 3-stage hard-chained orchestration protocol.
> **Hard Compliance Baseline**: `0` external LLM API keys, `0` paid search keys, `100%` native Antigravity host model & isolated subagents, `100%` deterministic local MCP persistence and gate verification.

---

## 1. Executive Verdict

| Evaluation Dimension | Target Criterion | Measured Result | Verdict |
| --- | --- | --- | :---: |
| **Local MCP Unit & Stdio E2E Suite** | All 7 tools, strict URL validation, idempotent TOC/citation rendering, ghost-citation gate, newline & `Content-Length` stdio | **100% PASS** (`node --test tests/mcp-server.test.mjs`, 0 failures) | **PASS** |
| **Case 1 (Commercial / Product Plan)** | End-to-end vague idea → V1 baseline vs Final A/B, 0 interruptions, gate `PASS` | **25 verified sources** (100% cited); **12 / 12 BLOCKERs** caught & closed across 2 fresh blind rounds; **-11.5%** tighter; gate **`PASS`** | **PASS** |
| **Case 2 (Private AI Workflow Architecture)** | End-to-end vague idea → V1 baseline vs Final A/B, 0 interruptions, gate `PASS` | **29 verified sources** (100% cited); **10 / 10 root BLOCKERs** caught & closed across 2 fresh blind rounds; **-30.4%** tighter; gate **`PASS`** | **PASS** |
| **Self-Discovered Defect Fixes** | Any false positive or workflow defect exposed during testing must be fixed & regression-tested | Fixed & regression-tested 3 v1.0 defects (`core.mjs` CJK `\b` boundary, `gate.mjs` H1 heading false positive, PowerShell 5.1 `$PSScriptRoot`) + added v1.1 upgrades (3-tier budgets, strict URL validation, deterministic TOC & bidirectional clickable citations) | **PASS** |

---

## 2. Dual-Case End-to-End A/B Comparison (Pure STORM V1 vs Dual-Guardrail Final)

### Test Cases Designed
1. **Case 1 — Non-Code Commercial / Product Strategy (`night-study-social-lounge`)**:
   - *Vague Idea*: Launch a hybrid "quiet paid study space by day + low-friction social lounge by night" for solo young professionals in a Tier-1/New-Tier-1 community.
   - *Hard Constraints*: Total launch CAPEX `<= ¥450k`; open and validate positive monthly operating cash flow within 3 months.
2. **Case 2 — Technical / Workflow Architecture Selection (`local-ticket-triage-workflow`)**:
   - *Vague Idea*: Design an AI ticket auto-triage, RAG reply copilot, and structured L2 engineering escalation workflow for an 80-person B2B SaaS company.
   - *Hard Constraints*: Strictly zero customer PII sent to public LLM APIs; incremental all-in annual TCO `<= ¥120k`; core closed loop live within 8 weeks.

### Quantitative A/B Results

| Metric | Case 1: V1 (Pure STORM) | Case 1: Final (Dual-Guardrail) | Case 2: V1 (Pure STORM) | Case 2: Final (Dual-Guardrail) |
| --- | :---: | :---: | :---: | :---: |
| **Length (chars / lines)** | 30,086 / 314 | 26,636 / 281 (**-11.5%**) | 40,253 / 494 | 28,013 / 252 (**-30.4%**) |
| **Verified Evidence / Citation Coverage** | 25 / 25 (100%) | 25 / 25 (100%) | 29 / 29 (100%) | 29 / 29 (100%) |
| **Mind-Map Coverage (Branches / Leaves)** | 10 / 11 | 10 / 11 | 10 / 13 | 10 / 13 |
| **Logged Autonomous Rulings (`log_ruling`)** | 4 (Stage 0 only) | **15** (R0:4 + R1:6 + R2:5) | 4 (Stage 0 only) | **15** (R0:4 + R1:6 + R2:5) |
| **Round 1 Blind Review Defects** | **8 BLOCKER** / 9 MAJOR / 6 MINOR | All closed in V2 | **6 root BLOCKER** (A:3 + B:5) / 8 MAJOR / 6 MINOR | All closed in V2 |
| **Round 2 Independent Blind Review Defects** | — | **4 unique BLOCKER** / 6 MAJOR / 6 MINOR → closed in V3 | — | **4 unique BLOCKER** / 6 MAJOR / 6 MINOR → closed in V3 |
| **Blocker Closure Rate** | 0% (unreviewed) | **100%** (12 / 12) | 0% (unreviewed) | **100%** (10 / 10) |
| **Deterministic Gate (`validate_gate`)** | Blocked (Iron Law) | **`PASS`** (6/6 modules, 0 placeholders, 0 blockers) | Blocked (Iron Law) | **`PASS`** (6/6 modules, 0 placeholders, 0 blockers) |
| **Subagent Turns (v1.0 Run)** | 11 | **15** | 11 | **15** |

---

## 3. Qualitative Findings Across Five Dimensions

1. **Information Gain**: Multi-perspective STORM research uncovered concrete regulatory, hardware, and market cliffs completely invisible in the original 1-sentence prompts — including fire-egress rules (`GB 50016` Section 5.5.8), prepaid-card insolvency liability (`Fa Shi [2025] No. 4`), commercial coffee-machine licensing fines, Ada SM 8.9 vs Ampere SM 8.6 FP8 quantization behavior, `pgvector 0.8.0` `iterative_scan`, `Dify`/`FastGPT` CVEs, `Moffatt v. Air Canada` AI liability precedent, and stale-knowledge RAG poisoning benchmarks.
2. **De-Hedging**: Pure STORM V1 drafts exhibited classic multi-perspective blending and optimistic assumptions (e.g., cross-tier rent/price arbitrage and optimistic payback math in Case 1; simultaneously keeping vLLM/SGLang and cramming OCR/NER/HHEM into an 8-week MVP in Case 2). Dual-guardrail adjudication forced sharp unilateral decisions, honest CFO-grade payback disclosure (43.1 months in Case 1 with an explicit lean ¥250k alternative; 15–16 months in Case 2 with a W1D2 ¥115k budget circuit breaker), and ruthless Phase 1.5 scope cuts.
3. **Why 2 Fresh Blind Rounds Matter**: In both cases, Round 2 fresh isolated reviewers uncovered **real secondary defects introduced during the Round 1 rewrite** — e.g., an 8㎡ vestibule colliding with fire egress widths and a `2.03 yr` → `20.3 mo` arithmetic slip in Case 1; `FORCE RLS` breaking a global `SKIP LOCKED` queue worker, a deprecated `vLLM v0.8.5` structured-output CLI flag, and a physical 864 GB/s GPU decode bandwidth violation in Case 2.
4. **Discipline Compliance**: Zero user interruptions, zero placeholders, 100% real isolated subagent invocations (zero inline role-play), and deterministic `PASS` gate evidence before delivery.
5. **Evolution from v1.0 → v1.1 Driven Directly by These E2E Findings**:
   - **Adaptive 3-Tier Budgets (`lite` 10–14 / `standard` 16–22 / `deep` 22–28)**: Relieves the tight 16-turn ceiling observed in v1.0, allowing 2 parallel R2 researchers, dedicated rewrite subagents, and a 2-turn fact-check reserve during adjudication.
   - **Deterministic TOC + Clickable Citations + Strict URL Validation**: Eliminates bare-domain citations observed in v1.0 evidence banks, provides instant click-to-jump navigation across long proposals, and cuts ~5,000–6,500 redundant LLM output tokens per run by moving bibliography generation into local MCP code.
