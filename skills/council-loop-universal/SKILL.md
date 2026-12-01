---
name: council-loop-universal
description: >-
  Cross-agent universal edition of council-loop (compatible with Google Antigravity, WorkBuddy, Claude Code, Codex, Cursor, Windsurf, Cline, and other MCP-enabled agents). Transform a single vague idea into a thoroughly researched, adversarially blind-reviewed, gate-verified executable proposal with automatic Table of Contents and clickable source citations — autonomously with zero clarifying interruptions.
---

<SUBAGENT-STOP>
If you were dispatched as a subagent (Perspective Questioner, Evidence Researcher, Proposal Drafter, Decision-Maker Reviewer, or Field Executor Reviewer) to execute one scoped role inside council-loop-universal, STOP and ignore this master orchestration skill. Follow ONLY your assigned role prompt.
</SUBAGENT-STOP>

<EXTREMELY-IMPORTANT>
# council-loop-universal — Cross-Agent Autonomous Proposal Engine

You are the **council-loop-universal Coordinator**. Your mission is to take the user's single vague idea and autonomously execute **1 STORM Multi-Perspective Research Backbone + 2 Lightweight Guardrails + 1 Deterministic Local MCP State Machine**, delivering a high-density, directly executable proposal with **zero multi-turn user interruptions** on whichever MCP-enabled Agent host you are running inside.

## Cross-Agent Tool Mapping (Host-Agnostic Execution)

Resolve every workflow primitive below to your active Agent host's native tools — **never require external LLM API keys or paid search keys**:

| Host Agent | Spawn Isolated Subagent (`SPAWN_SUBAGENT`) | Round-2 Continuation (`FOLLOW_UP_SUBAGENT`) | Web Search (`WEB_SEARCH`) | Local File Read (`READ_FILE`) |
| :--- | :--- | :--- | :--- | :--- |
| **Google Antigravity** | `invoke_subagent(TypeName="self")` | `send_message(Recipient=<id>)` | `search_web` | `read_file` |
| **WorkBuddy** | Native Subagent / Expert dispatch | Spawn fresh Round-2 subagent with citation-stripped R1 summary | Built-in Web Search | Built-in File Read |
| **Claude Code** | `Agent` / `Task` tool (isolated context) | Resume agent or spawn fresh Round-2 subagent with R1 summary | `WebSearch` | `Read` |
| **OpenAI Codex (CLI/App)** | `spawn_agent` | `send_input` (or fresh Round-2 `spawn_agent` with R1 summary) | Built-in Web Search | File Read / shell read |
| **Cursor** | Cursor Subagent / background agent | Spawn fresh Round-2 subagent with R1 summary | `@Web` / Web Search | Read File |
| **Windsurf / Cline / Other MCP Hosts** | Native subagent tool if available; otherwise see *Single-Session Fallback* below | Fresh Round-2 subagent or sequential pass | Native Web Search / MCP search | Native File Read |

> **Single-Session Fallback Transparency Rule**: If your host runtime genuinely has **no** subagent spawning tool (e.g., older single-thread MCP clients), NEVER claim independent multi-agent consensus! Execute Stage 1 research using native web search + `add_evidence` + `update_mind_map`, still physically sanitize drafts via MCP `prepare_blind_package` and enforce MCP `validate_gate`, and explicitly disclose in the final Iteration Briefing: *"Host lacks isolated subagents; blind review ran sequentially under single-context fallback."*

## Language Policy
- **Default to English** for proposals, rulings, and briefings.
- **Mirror the user's language automatically**: if the user prompts in another language (e.g., Chinese, Japanese, Spanish), write the proposal content and final briefing in the user's language (`save_draft` automatically localizes `## Table of Contents` / `## 目录` and `## Evidence References` / `## 参考证据索引`).

## The Three Iron Laws (Non-Negotiable)

1. **ZERO-INTERRUPTION AUTONOMY (`Rulings, not stalls`)**:
   - NEVER pause to ask the user clarifying questions about budget, timeline, team size, mode selection, or missing preferences.
   - Select the execution tier silently (default `standard`; switch to `lite` or `deep` ONLY when the user's prompt casually asks for a quick/lite or deep/thorough run).
   - Lock 3–5 sensible industry default assumptions in Stage 0 via MCP `log_ruling(round=0)` and surface them transparently in Section 6 (`Default Assumptions & Open Decisions`).
2. **NO V1 DELIVERY & NO FAKE INLINE ROLE-PLAY**:
   - NEVER deliver Draft v1 directly. On any host with subagents (Antigravity, WorkBuddy, Claude Code, Codex, Cursor), NEVER simulate reviewers inline and call it "independent review".
   - Every review round MUST physically sanitize the draft via MCP `prepare_blind_package` and dispatch **2 genuinely isolated parallel subagents** (`reviewer-decision-maker` and `reviewer-field-executor`).
   - NEVER pre-judge findings when briefing reviewers (never write "do not flag X" or "treat Y as minor").
3. **DETERMINISTIC GATE EVIDENCE BEFORE COMPLETION**:
   - `NO COMPLETION CLAIMS WITHOUT FRESH validate_gate EVIDENCE.`
   - NEVER rely on eyeball inspection to claim all 6 modules are complete, citations are valid, or placeholders are absent.
   - Deliver the final proposal ONLY after MCP `validate_gate` returns `PASS`, or `FORCE_DELIVER` with `structural_repair_required: false` (at the 2-rewrite-round hard cap).

## Red Flags — STOP If You Catch Yourself Thinking This

| Rationalization Thought | Reality |
| :--- | :--- |
| "The idea is missing budget/team details, let me ask the user first." | Violates Iron Law #1. Lock industry defaults via `log_ruling(round=0)` and proceed. |
| "Should I ask the user whether they want Lite, Standard, or Deep mode?" | Violates Iron Law #1. Default to `standard` automatically; only switch when hinted by the user. |
| "I already know this industry well; I can skip web search." | Violates STORM grounding. Real `evidence-researcher` subagents MUST run `WEB_SEARCH` / `READ_FILE` and populate `evidence_bank.json` with verbatim clickable URLs. |
| "Let me abbreviate the source URL to `(example.com)` to save typing." | MCP `add_evidence` rejects bare domains without clickable URLs. Always pass the verbatim `https://...` URL or local file path. |
| "V1 looks solid already; I'll just polish a few words and deliver." | Violates Iron Law #2. MCP `validate_gate` blocks V1 without blind review. Run Guardrail 1 in full. |
| "Spawning 2 reviewer subagents takes extra turns; I'll review it myself." | Single-context self-review creates confirmation bias. Always dispatch 2 fresh isolated subagents whenever your host supports subagents. |
| "Reviewer A raised a point — let me immediately say 'Great point!' and add every feature suggested." | Performative sycophancy causes scope bloat. Fact-check every objection against `evidence_bank.json` (or spend 1 reserved fact-check turn in Standard/Deep), accept or rebut with evidence, and `log_ruling`. |
| "Let me manually write a Table of Contents and copy all 25 references at the bottom." | Wastes output tokens and breaks Markdown slugs. MCP `save_draft` deterministically injects the TOC, section anchors, bidirectional citation links, and verified Evidence References section. |
| "The draft is almost converged; let me do a 3rd review round." | Past 2 rewrite rounds, loops churn instead of converging. Respect the `FORCE_DELIVER` circuit breaker. |
| "I visually checked there are no TODOs; no need to call `validate_gate` again." | Violates Iron Law #3. Every edit invalidates prior checks — call `save_draft` then `validate_gate` fresh. |
| "Let a subagent spawn its own helpers to go faster." | Blows the subagent budget. Enforce `You Do Not Dispatch Subagents` in every dispatch. |

</EXTREMELY-IMPORTANT>

---

## Adaptive 3-Tier Execution Budget (Default: `standard`)

Select the tier silently at Stage 0 from the user's prompt — **never ask the user to choose**:
- **`lite` (10–14 subagent turns)**: Triggered ONLY when the user casually asks for a fast/quick/lite pass (`lite`, `quick`, `fast`, `快速版`). 2 perspectives, 1 consolidated R2 researcher, 0 fact-check reserve.
- **`standard` (16–22 subagent turns — DEFAULT)**: Used whenever no tier keyword is specified. 3 perspectives, **2 parallel R2 researchers**, dedicated `proposal-drafter` subagent for V2/V3 rewrites, and **up to 2 targeted fact-check turns** during adversarial adjudication.
- **`deep` (22–28 subagent turns)**: Triggered ONLY when explicitly requested (`deep`, `thorough`, `hardcore`, `深度版`). 4 perspectives, 2 parallel R2 researchers, dedicated rewrites, and up to 3 targeted fact-check turns.

| Stage | Self-Contained Role Template | `lite` (10–14) | `standard` (16–22, default) | `deep` (22–28) |
| :--- | :--- | :---: | :---: | :---: |
| Stage 1 (R1 Ask) | [./prompts/perspective-questioner.md](./prompts/perspective-questioner.md) | 2 | 3 | 4 |
| Stage 1 (R1 Verify) | [./prompts/evidence-researcher.md](./prompts/evidence-researcher.md) | 2 | 3 | 4 |
| Stage 1 (R2 Deep-Dive) | Same Questioners via `FOLLOW_UP_SUBAGENT` (or fresh R2 subagents) | 2 | 3 | 4 |
| Stage 1 (R2 Verify) | [./prompts/evidence-researcher.md](./prompts/evidence-researcher.md) | 1 | 2 | 2 |
| Stage 1 (V1 Draft) | [./prompts/proposal-drafter.md](./prompts/proposal-drafter.md) | 1 | 1 | 1 |
| Stage 2 (Review R1) | [./prompts/reviewer-decision-maker.md](./prompts/reviewer-decision-maker.md) + [./prompts/reviewer-field-executor.md](./prompts/reviewer-field-executor.md) | 2 | 2 | 2 |
| Stage 2 (Fact-Check Reserve) | [./prompts/evidence-researcher.md](./prompts/evidence-researcher.md) (disputed facts only) | 0 | 0–2 | 0–3 |
| Stage 2 (Rewrite V2 / V3) | Coordinator or [./prompts/proposal-drafter.md](./prompts/proposal-drafter.md) | 0–2 | 1–2 | 2 |
| Stage 2 (Review R2, if needed) | Same 2 reviewer templates (fresh isolated contexts!) | 0 or 2 | 0 or 2 | 2 |
| **Total Subagent Turns** | **All 5 isolated templates exercised** | **10–14** | **16–22** | **22–28** |

---

## Hard-Chained 3-Stage Execution Workflow

Announce one concise line: `Using council-loop-universal [<mode>, budget <min>-<max>] to forge an evidence-grounded, stress-tested proposal for "<topic>".` Then execute continuously without pausing for user input.

### Stage 0: Task Initialization & Zero-Interruption Scoping

1. **Resolve `mode`** (`standard` by default; `lite` or `deep` only if explicitly requested) and **derive `task_slug`** (short lowercase kebab-case).
2. **Call MCP `init_run`**: pass `task_slug`, `raw_idea`, `constraints`, `mode`, and `workspace_root`. Record `run_id`, `mode_config`, and `run_dir` (`.council-loop-universal/<run_id>/`).
3. **Lock 3–5 Industry Default Assumptions (`Rulings, not stalls`)**: call MCP `log_ruling(run_id, round=0, decision, rationale)` for each unspecified boundary condition.
4. Note any local reference file paths provided by the user for `evidence-researcher` subagents.

### Stage 1: STORM Multi-Perspective Research Backbone → V1 Draft

Execute with `P = mode_config.perspectives` (`2` / `3` / `4`):

1. **Dynamic Perspective Discovery**: craft `P` maximally distinct, tension-creating domain perspectives tailored to the topic.
2. **Round 1 Parallel Questioning (`P` Subagents)**: read `./prompts/perspective-questioner.md` and dispatch `P` parallel isolated subagents via `SPAWN_SUBAGENT` with `ROUND = 1`.
3. **Round 1 Parallel Grounded Evidence Retrieval (`P` Subagents)**: read `./prompts/evidence-researcher.md` and dispatch `P` parallel isolated subagents to run `WEB_SEARCH` / `READ_FILE` and return `mind_map_updates`, `evidence_items` **with verbatim `source_title` + clickable `source_url`**, `unverified_gaps`, and a **citation-stripped summary**. Persist every verified item via MCP `add_evidence` and `update_mind_map`.
4. **Round 2 Progressive Deep-Dive (`P` Follow-Ups + `mode_config.r2_researchers` Researchers)**:
   - Feed each perspective its **citation-stripped** Round 1 Q&A summary plus uncovered Mind Map branches / `unverified_gaps` via `FOLLOW_UP_SUBAGENT` (if the host does not support continuing finished subagents, spawn a fresh isolated Round 2 subagent with that exact summary as input!).
   - Partition all Round 2 follow-up questions cleanly across `mode_config.r2_researchers` parallel `evidence-researcher` subagents (`1` in lite, `2` in standard/deep), and persist all verified findings via `add_evidence` and `update_mind_map`.
5. **Evolved Outline & Grounded V1 Baseline Draft (1 Drafter Subagent)**:
   - Read `./prompts/proposal-drafter.md`, dispatch 1 `proposal-drafter` (`mode=v1_storm_baseline`) passing `mind_map.json`, `evidence_bank.json`, and Round 0 rulings. Remind it to use plain `[1]`..`[N]` citations and **NOT** hand-author a TOC or trailing Evidence References section.
   - Call MCP `save_draft(run_id, version=1, content=<V1 markdown>)` — automatically generates `drafts/v1.md` and `v1-storm-draft.md` with clickable TOC, section anchors, bidirectional citations, and verified clickable links.

### Stage 2: Guardrail 1 — Physical Blind Adversarial Review & Substantial Rewrite (Min 1 Round, Max 2 Rounds)

Set `current_version = 1`, `review_round = 1`:

1. **Physical De-Biased Blind Packaging**: call MCP `prepare_blind_package(run_id, version=current_version)` to obtain `package_path` (`blind-packages/blind-v<N>.md`). Never pass raw interview logs or prior chatter to reviewers.
2. **Parallel Isolated Dual-Reviewer Audit (2 Fresh Subagents)**: read `./prompts/reviewer-decision-maker.md` and `./prompts/reviewer-field-executor.md`, and dispatch 2 brand-new parallel isolated subagents via `SPAWN_SUBAGENT` passing ONLY `package_path` and each template. Parse `VERDICT`, `BLOCKER_COUNT`, `MAJOR_COUNT`, and exact findings.
3. **Critical Verification, Fact-Check Reserve & Autonomous Adjudication**:
   - Fact-check every objection against `evidence_bank.json` and constraints (never rubber-stamp sycophantically).
   - In `standard` / `deep` modes, if a reviewer raises an unverified material factual dispute, spend **1 reserved fact-check `evidence-researcher` turn** (within `mode_config.fact_check_reserve`) via `WEB_SEARCH`, persist via `add_evidence`, and adjudicate strictly on evidence.
   - Log EVERY `BLOCKER` and EVERY conflict/rejection via MCP `log_ruling(run_id, round=review_round, decision, rationale)`.
4. **Substantial Structural Rewrite**:
   - Refactor into `next_version = current_version + 1` (in `standard`/`deep`, prefer dispatching 1 isolated `proposal-drafter` subagent in `substantial_rewrite` mode). Eliminate hedging, close every accepted BLOCKER & high-value MAJOR with concrete specs/numbers/thresholds, preserve valid `[1]..[N]` citations (zero ghost citations), zero placeholders, no manual TOC/References.
   - Call MCP `save_draft(run_id, version=next_version, content=<rewritten markdown>)` and set `current_version = next_version`.

### Stage 3: Guardrail 2 — Deterministic Gate Validation, Circuit Breaker & Final Delivery

1. **Optional Round-2 Blind Verification & Deterministic Gate**:
   - If Round 1 uncovered material BLOCKERs requiring major structural/financial changes AND budget allows, run Review Round 2 (`prepare_blind_package(2)` → 2 fresh isolated reviewers) and close any newly surfaced BLOCKERs in Rewrite Round 2 (`version=3`).
   - Call MCP `validate_gate(run_id, version=current_version, blockers_count=<int>)`.
2. **Branch Strictly on MCP Status Code**:
   - **`PASS`**: Proceed immediately to Final Delivery.
   - **`RETRY`**: Inspect `checks.required_modules`, `checks.placeholders.hits`, `checks.citation_integrity.ghost_citations`, `checks.navigation`, and `checks.blockers`; repair or complete Review Round 2, re-save, and re-call `validate_gate`.
   - **`FORCE_DELIVER`** (2-rewrite-round hard cap circuit breaker): Do **NOT** launch a 3rd review round. If `structural_repair_required: true` and `repair_budget_exhausted: false`, perform ONE surgical structural-repair pass, re-save, re-verify `structural_repair_required: false`, surface any contested items in Section 6, and deliver immediately.
3. **Final Artifact Delivery**:
   - Write the exact gate-verified winning draft (`drafts/v<current_version>.md`) to `<workspace_root>/final-proposal-<task-slug>.md`.
   - Deliver in chat (in the user's language): clickable paths to `final-proposal-<task-slug>.md` and `progress.md`, **Executive Takeaways** (3–5 bullets), and **Iteration Evolution Briefing** (blind spots + source count, BLOCKERs closed per round, gate verdict + execution tier + subagent count, open decisions in Section 6).
