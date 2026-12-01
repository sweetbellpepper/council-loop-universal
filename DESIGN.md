# council-loop Architecture & Engineering Decision Record (`DESIGN.md`)

This document records the key architectural decisions made while designing, implementing, stress-testing, and open-sourcing **council-loop** (`v1.1.0`) for Google Antigravity.

---

## 1. Local MCP Server Runtime & Transport

### Decision 1: Zero-Dependency Pure Node.js (ESM) Stdio MCP Server
- **Choice**: Node.js `>= 20` ESM (`mcp-server/index.mjs`, `core.mjs`, `formatter.mjs`, `gate.mjs`) with zero external packages.
- **Rationale**:
  1. Zero `npm install` or `pip install` friction — clones and runs immediately on macOS, Linux, and Windows.
  2. Built-in `node:test` and `node:assert/strict` provide fast (~500ms) zero-dependency CI across all platforms.
  3. Clean raw-`Buffer` JSON-RPC 2.0 stdio transport supports both standard newline-delimited JSON and `Content-Length` framing with safe multi-byte UTF-8 handling.

### Decision 2: Portable Manifest + Dynamic Local Runtime Resolution
- **Choice**: Keep the repository's `mcp_config.json` portable (`"command": "node"`, `"args": ["./mcp-server/index.mjs"]`), while `scripts/install.mjs` (and wrappers `install.sh` / `install-local.ps1`) dynamically resolves the user's active `node` executable path into `~/.gemini/config/plugins/council-loop/mcp_config.json`.
- **Rationale**: On Windows, sandboxed IDE shells frequently do not inherit User-level `PATH` entries. Resolving `node.exe` dynamically during installation (checking active `PATH`, Windows User/Machine Registry `PATH`, and Antigravity's bundled Node shim) guarantees zero hardcoded personal paths in git while remaining 100% reliable locally.

---

## 2. Deterministic State Machine & Workspace Isolation

### Decision 3: Workspace-Scoped `.council-loop/<run-id>/` + Atomic JSON Persistence
- Each run writes to `<workspace_root>/.council-loop/<run-id>/`:
  - `state.json` — run metadata, tier config, versions, blind packages, rulings, gate history
  - `progress.md` — append-only human-readable ledger resilient to context compaction
  - `mind_map.json` — hierarchical Co-STORM knowledge tree
  - `evidence_bank.json` — deduplicated verified evidence with structured clickable sources
  - `drafts/v1.md`, `v1-storm-draft.md`, `drafts/v2.md`, `drafts/v3.md`, `latest-draft.md`
  - `blind-packages/blind-v1.md`, `blind-v2.md`
- All JSON files use temp-file + atomic rename (`writeJsonAtomic`). A lightweight registry (default `~/.gemini/council-loop-registry.json`, overridable via `COUNCIL_LOOP_REGISTRY_PATH` for isolated tests) resolves `run_id` across tool invocations.

### Decision 4: Deterministic Evidence Deduplication & Strict Clickable URL Validation (v1.1)
- **Problem exposed in v1.0**: Allowing free-form `source` strings caused search subagents to occasionally abbreviate URLs to bare domains like `(example.com)`, rendering proposal references unclickable.
- **Solution**: `add_evidence` accepts structured `source_title` + `source_url` (or `sources: [{ title, url, type }]` or legacy `source` containing a full URL) and deterministically enforces valid `https?://` URLs or local file paths (auto-normalized to `file:///`), rejecting bare domains unless `source_type="standard_offline"` is explicitly set for offline published codes/standards.
- Deduplication remains deterministic via normalized exact-claim match, shared-source Jaccard `>= 0.85`, or cross-source Jaccard `>= 0.92` (using word + character bigram tokens for English & CJK compatibility).

---

## 3. Deterministic Formatting: Auto TOC & Bidirectional Clickable Citations (v1.1)

### Decision 5: Offload TOC & References Rendering from the LLM to `mcp-server/formatter.mjs`
- **Problem exposed in v1.0**:
  1. Proposals lacked a Table of Contents, reducing scanability on 25k–30k-character documents.
  2. Inline `[N]` citations were plain text and could not jump to the bibliography.
  3. Having the LLM hand-copy 25–30 reference entries in V1, V2, and V3 wasted ~5,000–6,500 output tokens per run and risked dropped citations or broken Markdown slugs across renderers.
- **Solution**: `save_draft` runs `renderProposalMarkdown()` deterministically on **every draft and final version** (V1, V2, V3):
  1. **Idempotent stripping**: Clears prior `<!-- COUNCIL-LOOP:TOC:... -->`, `<!-- COUNCIL-LOOP:REFS:... -->`, explicit anchors, inline link wrappers, and any accidental trailing manual references block before re-rendering.
  2. **Explicit HTML section anchors + H2/H3 TOC**: Injects standalone `<a id="sec-..."></a>` anchors directly above each H2/H3 heading and builds `## Table of Contents` (or localized `## 目录` when CJK dominates) right under H1. Explicit IDs guarantee 100% consistent anchor jumps across GitHub, VS Code, Antigravity, Typora, and Obsidian regardless of punctuation or CJK characters.
  3. **Bidirectional clickable citations**: Converts every valid prose `[N]` (skipping fenced code blocks, inline code spans, and existing links) into `[[N]](#ref-N)`, placing `<a id="cite-N"></a>` at the first mention and appending `[↩](#cite-N)` in the auto-generated `## Evidence References` block.
  4. **Token-saving blind review**: `prepare_blind_package` retains the TOC for reviewer navigation, strips HTML anchors back to clean `[N]`, drops the duplicated trailing References block, and compacts source URLs in Section 3 to `Title (domain)` so reviewer input token overhead stays minimal.

---

## 4. Adaptive 3-Tier Subagent Budget (v1.1)

### Decision 6: Replace Rigid 10–16 Cap with 3 Adaptive Tiers (`lite` / `standard` / `deep`)
- **Problem exposed in v1.0**: With 3 perspectives × 2 rounds consuming 11 turns and 2 blind reviews consuming 4 turns (15 total), a hard cap of 16 forced R2 research into a single overloaded researcher, forced the coordinator to rewrite long drafts inline, and left zero headroom for targeted fact-checking during review disputes.
- **Solution**: Introduce three silent, zero-interruption tiers controlled via `init_run(mode)`:
  - **`lite` (10–14 turns)**: 2 perspectives, 1 R2 researcher, 0 fact-check reserve — triggered casually via `lite`/`quick`/`fast`.
  - **`standard` (16–22 turns — Default)**: 3 perspectives, **2 parallel R2 researchers**, dedicated rewrite subagents, and **up to 2 fact-check reserve turns** during adversarial adjudication.
  - **`deep` (22–28 turns)**: 4 perspectives, 2 R2 researchers, dedicated rewrites, and up to 3 fact-check reserve turns — triggered explicitly via `deep`/`thorough`.
- Defaulting to `standard` guarantees predictable latency and token cost without ever interrupting the user to pick a tier.

---

## 5. Deterministic Delivery Gate & Hard Fixes

### Decision 7: Multi-Layer `validate_gate` with 2-Rewrite-Round Circuit Breaker
`mcp-server/gate.mjs` deterministically enforces:
1. **Iron Law (Anti-V1 Direct Delivery)**: Blocks `version === 1` unless at least 1 `prepare_blind_package` call occurred.
2. **6 Mandatory Non-Empty Modules**: Bilingual heading recognition (English & CJK) with single-H1 document title exclusion (fixes a v1.0 E2E bug where `# ... Execution Plan` H1 titles could mask a missing Section 3).
3. **Zero Lazy Placeholders**: Regex scanner blocking `TODO`, `TBD`, `FIXME`, `XXX`, `coming soon`, `to be determined`, `[placeholder]`, `[insert ...]`, and CJK stubs while ignoring council-loop structural comments.
4. **Zero Ghost Citations (v1.1)**: Verifies every `[N]` cited in the proposal body exists in `evidence_bank.json`.
5. **Navigation Integrity (v1.1)**: Verifies the TOC and clickable Evidence References blocks are present whenever evidence is cited.
6. **2-Round Circuit Breaker**: At `rewrite_round >= 2`, returns `FORCE_DELIVER` (allowing at most 1 surgical structural-repair pass if `structural_repair_required: true`) to prevent infinite review churn.

### Decision 8: Empirical Bug Fixes Locked by Regression Tests
- **CJK Meta-Heading Boundary Fix (`core.mjs`)**: Replaced ASCII `\b` after CJK keywords with explicit boundary matching so `prepare_blind_package` reliably strips both English and Chinese leaked drafting notes.
- **H1 Heading False-Positive Fix (`gate.mjs`)**: Excluded single top-level H1 titles when checking H2+ required modules; locked with negative regression assertions in `tests/mcp-server.test.mjs`.
- **Windows PowerShell 5.1 `$PSScriptRoot` Fix (`scripts/install-local.ps1`)**: Moved path resolution out of `param()` defaults into the script body for PowerShell 5.1 compatibility.
