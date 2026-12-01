# council-loop-universal — Cross-Agent Universal Plugin & Skill

English | [简体中文](./README.zh-CN.md)

> Turn a **single vague idea** into an **evidence-grounded, blind-reviewed, gate-verified execution proposal** — **cross-agent compatible** (Google Antigravity, WorkBuddy, Claude Code, OpenAI Codex, Cursor, Windsurf, Cline, and any MCP-enabled Agent), **100% host model, zero external LLM API keys, zero paid search keys**.

---

## Referenced Open-Source Projects

`council-loop-universal` adapts core ideas from the following open-source projects into a zero-dependency local MCP Server + self-contained Agent Skill bundle (see [REFERENCE_MAPPING.md](./REFERENCE_MAPPING.md) for exact file-level provenance):

- **[stanford-oval/storm](https://github.com/stanford-oval/storm)** — Multi-perspective questioning, grounded citation synthesis, evolved outlines, and Co-STORM knowledge tree probing.
- **[obra/superpowers](https://github.com/obra/superpowers)** — Subagent context isolation, `Rulings, not stalls`, anti-sycophancy review discipline, and verification-before-completion gates.
- **[karpathy/llm-council](https://github.com/karpathy/llm-council)** — Physical anonymization for de-biased blind peer evaluation.
- **[sickn33/agentic-awesome-skills](https://github.com/sickn33/agentic-awesome-skills)** — Asymmetric `May / May NOT` reviewer scope boundaries and explicit `APPROVED / REVISE` verdicts.
- **[FoundationAgents/MetaGPT](https://github.com/FoundationAgents/MetaGPT)** — Schema-driven deterministic handoff gate inspiration.

---

## Supported Agent Tools (Compatibility Matrix)

Unlike the Antigravity-only edition (`council-loop`), **`council-loop-universal`** packages all 5 role templates directly inside `skills/council-loop-universal/prompts/` (a standard self-contained Agent Skill) paired with a pure JSON-RPC 2.0 stdio MCP Server (`mcp-server/index.mjs`) and a host-agnostic tool mapping layer:

| Agent Tool | Support Level | Skill / Rule Installation | MCP Server Registration | Subagent Isolation |
| :--- | :---: | :--- | :--- | :--- |
| **Google Antigravity** | Native Plugin (Full) | `node scripts/install.mjs` (auto-installs `plugin.json` + `skills/` + `rules/AGENTS.md`) | Automatic via `mcp_config.json` | Native `invoke_subagent` + `send_message` |
| **WorkBuddy (Tencent Cloud)** | Skill + MCP (Full) | `node scripts/export-skill.mjs --target workbuddy` (or upload `dist/council-loop-universal-skill.zip` via UI) | Paste generated `mcpServers` JSON in Connectors & click **Trust** | Native Subagent (fresh R2 subagent with R1 summary) |
| **Claude Code (Anthropic)** | Skill + MCP (Full) | `node scripts/export-skill.mjs --target claude` (`~/.claude/skills/council-loop-universal/`) | `claude mcp add --scope user council-loop-universal -- node <path>/mcp-server/index.mjs` | Native `Agent` / `Task` isolated subagents |
| **OpenAI Codex (CLI / App)** | Skill + MCP (Full) | `node scripts/export-skill.mjs --target codex` (`~/.agents/skills/council-loop-universal/`) | Add `[mcp_servers.council-loop-universal]` in `~/.codex/config.toml` | Native `spawn_agent` + `send_input` |
| **Cursor** | Skill + MCP (Full) | `node scripts/export-skill.mjs --target cursor` (`~/.cursor/skills/council-loop-universal/`) | Paste generated `mcpServers` JSON into `~/.cursor/mcp.json` | Cursor Subagents + Web Search |
| **Windsurf / Cline / Roo Code & Other MCP Hosts** | Standard MCP + Skill/Rules | Copy `skills/council-loop-universal/` into host rules/skills directory | Paste standard `mcpServers` stdio JSON | Uses native subagents if available; otherwise runs transparent single-context sequential fallback while enforcing MCP blind packaging & deterministic gate |

---

## Why `council-loop-universal`?

Single-prompt AI proposals fail in three predictable ways:
1. **Blind-spot hallucination** — accepting a vague idea at face value without verifying real pricing, regulations, CVEs, or failure modes.
2. **Encyclopedic fence-sitting** — hedging ("on the one hand A, on the other hand B") instead of making a unilateral strategic commitment.
3. **Armchair planning** — budgets, timelines, databases, and fallbacks that collapse on Day 1 of execution.

**`council-loop-universal`** fixes all three with **1 STORM Multi-Perspective Research Backbone + 2 Lightweight Adversarial Guardrails + 1 Zero-Dependency Local MCP Server** running entirely on your Agent's own model.

---

## Architecture & Workflow

```text
┌──────────────────────────────────────────────────────────────────────┐
│  INPUT: One vague idea + optional hard constraints / local docs      │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  STAGE 0 · Zero-Interruption Scoping (Coordinator + Local MCP)       │
│  • Select tier silently: lite (10–14) | standard (16–22) | deep      │
│  • init_run() → create .council-loop-universal/<run-id>/ workspace   │
│  • log_ruling(round=0) → lock 3–5 sensible industry defaults         │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  STAGE 1 · STORM Research Backbone (Host Subagents + Native Search)  │
│  • Dynamically craft 2–4 orthogonal domain perspectives              │
│  • Round 1: Parallel Questioners  ──▶  Parallel Web/Local Researchers│
│  • Round 2: Progressive Follow-up ──▶  Parallel Deep-Dive Researchers│
│  • MCP update_mind_map() + add_evidence() [strict clickable URLs]    │
│  • Proposal Drafter → save_draft(v1) [auto TOC + clickable refs]     │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  STAGE 2 · Guardrail 1: Physical Blind Review & Substantial Rewrite  │
│  • MCP prepare_blind_package() → strip author notes & tracking URLs  │
│                                                                      │
│    ┌───────────────────────────┐    ┌───────────────────────────┐    │
│    │  Reviewer A (Isolated)    │    │  Reviewer B (Isolated)    │    │
│    │  Decision-Maker Auditor   │    │  Field Executor Auditor   │    │
│    │  • Kills fence-sitting    │    │  • Kills armchair plans   │    │
│    │  • Audits ROI & scope     │    │  • Audits deps & fallbacks│    │
│    └─────────────┬─────────────┘    └─────────────┬─────────────┘    │
│                  └──────────────┬─────────────────┘                  │
│                                 ▼                                    │
│  • Critical Adjudication (+ optional Fact-Check Reserve)             │
│  • MCP log_ruling() + Dedicated Rewrite → save_draft(v2 / v3)        │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  STAGE 3 · Guardrail 2: Deterministic Delivery Gate (Local MCP)      │
│  • validate_gate(): 6 required modules · 0 lazy placeholders         │
│    · 0 ghost citations · clickable TOC & URLs · 0 open blockers      │
│                                                                      │
│      ├── RETRY (round < 2) ──────▶ Back to Stage 2 Blind Review      │
│      └── PASS or FORCE_DELIVER (2-round hard circuit breaker)        │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  DELIVERABLE: final-proposal-<slug>.md + Iteration Briefing          │
│  • Auto clickable Table of Contents (H2 + H3 explicit anchors)       │
│  • Bidirectional inline citations [[1]](#ref-1) ◀──▶ [↩](#cite-1)    │
│  • Verified clickable external/local source links + progress.md      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Quick Start by Agent Host

**Prerequisite**: Node.js `>= 20.0.0` (zero `npm install` needed).

```bash
git clone https://github.com/sweetbellpepper/council-loop-universal.git
cd council-loop-universal
```

### 1. WorkBuddy / Claude Code / Codex / Cursor / Windsurf / Cline (One Command)

Run the zero-dependency exporter to deploy the self-contained skill (`SKILL.md` + `prompts/`) AND print copy-pasteable MCP configs with your resolved local Node path:

```bash
# Export to dist/ + generate upload-ready dist/council-loop-universal-skill.zip
node scripts/export-skill.mjs

# Or install the skill folder directly into your host:
node scripts/export-skill.mjs --target workbuddy   # ~/.workbuddy/skills/council-loop-universal/
node scripts/export-skill.mjs --target claude      # ~/.claude/skills/council-loop-universal/
node scripts/export-skill.mjs --target codex       # ~/.agents/skills/council-loop-universal/
node scripts/export-skill.mjs --target cursor      # ~/.cursor/skills/council-loop-universal/
```

Then paste the printed MCP block into your Agent's MCP configuration (e.g., WorkBuddy Connectors JSON + click **Trust**, Claude Code `claude mcp add`, Codex `~/.codex/config.toml`, or Cursor `~/.cursor/mcp.json`).

### 2. Google Antigravity (Native Plugin Install)

```powershell
# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File scripts/install-local.ps1
```
```bash
# macOS / Linux / Universal
node scripts/install.mjs
```

---

## Usage Examples

Send one sentence in any supported Agent:

```text
Use council-loop-universal to turn this rough idea into an executable proposal: a lightweight loyalty & repeat-visit SaaS for independent specialty coffee shops, budget under $15k, MVP in 6 weeks
```

```text
Use council-loop-universal lite to quickly validate and plan a micro-SaaS tracking overseas competitor pricing for SMB e-commerce brands
```

---

## Repository Structure

```text
council-loop-universal/
├── assets/logo.svg                            # Plugin icon (128x128 SVG)
├── mcp-server/                                # Standard zero-dependency stdio MCP Server (ESM)
│   ├── core.mjs                               # 7 deterministic tools & 3-tier mode state machine
│   ├── formatter.mjs                          # Strict URL validator, idempotent TOC & citation linker
│   ├── gate.mjs                               # 6-module, placeholder, ghost-citation & breaker gate
│   ├── index.mjs                              # JSON-RPC 2.0 stdio transport (newline + Content-Length)
│   └── package.json
├── skills/
│   └── council-loop-universal/                # ★ Self-contained cross-agent Skill bundle
│       ├── SKILL.md                           # Host-agnostic orchestration + Cross-Agent Tool Mapping
│       └── prompts/                           # All 5 isolated role templates bundled inside the skill
│           ├── perspective-questioner.md
│           ├── evidence-researcher.md
│           ├── proposal-drafter.md
│           ├── reviewer-decision-maker.md
│           └── reviewer-field-executor.md
├── rules/AGENTS.md                            # Always-on trigger rule (Antigravity / rule-aware hosts)
├── scripts/
│   ├── export-skill.mjs                       # ★ Multi-agent skill exporter (.zip) & MCP config generator
│   ├── install.mjs                            # Cross-platform Antigravity plugin installer
│   ├── install-local.ps1                      # Windows PowerShell Antigravity installer
│   └── install.sh                             # macOS / Linux Antigravity installer
├── examples/                                  # Live-rendered English & Chinese proposal previews
├── tests/                                     # 8-suite MCP unit tests & empirical A/B eval reports
├── DESIGN.md / REFERENCE_MAPPING.md / LICENSE
├── mcp_config.json / plugin.json
└── README.md / README.zh-CN.md
```

---

## Running Tests

```bash
node --test tests/mcp-server.test.mjs
```

## License

MIT — see [LICENSE](./LICENSE).
