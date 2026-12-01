# council-loop Upstream Provenance & Adaptation Mapping (`REFERENCE_MAPPING.md`)

This document traces the exact algorithms, prompt engineering structures, and engineering disciplines adapted from upstream open-source repositories into **council-loop** — specifying what was extracted, how it was clean-room re-engineered for native Google Antigravity subagents and a zero-dependency local MCP server, and what was deliberately stripped.

---

## 1. `stanford-oval/storm` — Research Backbone (Multi-Perspective Probing → Knowledge Tree → Grounded Drafting)

| Upstream Source File | Extracted Mechanism / Prompt Logic | Native Antigravity & Local MCP Adaptation | Deliberately Stripped |
| :--- | :--- | :--- | :--- |
| `knowledge_storm/storm_wiki/engine.py` | `STORMWikiRunnerArguments` (`max_perspective`, `max_conv_turn`, `max_search_queries_per_turn`); `STORMWikiRunner.run()` 4-stage pipeline and persistent disk artifacts (`conversation_log.json`, `raw_search_results.json`, outline, article) | Adapted into Stage 1 of `skills/council-loop/SKILL.md` with adaptive 3-tier budgets (`lite` 2 / `standard` 3 / `deep` 4 perspectives × 2 rounds) and deterministic local MCP persistence (`.council-loop/<run-id>/`: `mind_map.json`, `evidence_bank.json`, `v1-storm-draft.md`, `progress.md`) | `STORMWikiLMConfigs` (OpenAI / Azure / `LitellmModel`), `dspy` decorator chains, paid `Retriever(rm=...)` wrappers, `llm_call_history.jsonl` |
| `knowledge_storm/storm_wiki/modules/persona_generator.py` | `FindRelatedTopic` & `GenPersona` structured perspective framing; `StormPersonaGenerator.generate_persona()` complementary orthogonal persona synthesis | Adapted into Stage 1 Dynamic Perspective Discovery: coordinator dynamically synthesizes `2–4` domain-tailored, tension-creating practitioner perspectives (product, architecture, finance, compliance, ops) rather than Wikipedia editors | `get_wiki_page_title_and_toc()` (`requests` + `BeautifulSoup` Wikipedia scraping), DSPy `ChainOfThought` |
| `knowledge_storm/storm_wiki/modules/knowledge_curation.py` | `ConvSimulator` interview loop; `WikiWriter` calling `remove_citations` before feeding Q&A back into follow-up questions; `AskQuestionWithPersona` non-repetitive questioning & convergence signal; `TopicExpert` `QuestionToQuery` → Retrieve → `AnswerQuestion` strict grounding & explicit refusal when unverified | Split into 2 isolated role templates:<br/>1. `prompts/perspective-questioner.md`: 2-round progressive questioning via `send_message` fed citation-stripped R1 summaries + Mind Map gaps, supporting `NO_MORE_QUESTIONS`.<br/>2. `prompts/evidence-researcher.md`: query decomposition using native `search_web` & `read_file`, enforcing verbatim clickable URLs and explicit `UNVERIFIED_GAP` declarations | `ThreadPoolExecutor`, `streamlit` callbacks, `ground_truth_url` academic eval filters, `dspy.Predict`, paid search engines |
| `knowledge_storm/storm_wiki/modules/storm_dataclass.py` | `StormInformationTable.construct_url_to_info()` URL aggregation; `StormArticle._merge_new_info_to_references()` unified sequential `[1]`, `[2]` numbering | Implemented deterministically in `mcp-server/core.mjs` (`add_evidence`) + `formatter.mjs`: strict clickable URL validation, normalized exact + Jaccard deduplication (`>= 0.85` same-source / `>= 0.92` cross-source), sequential `[1]..[N]` IDs, and automatic clickable `[[N]](#ref-N)` linking | `SentenceTransformer("paraphrase-MiniLM-L6-v2")`, `sklearn` cosine similarity |
| `knowledge_storm/storm_wiki/modules/outline_generation.py` | `WriteOutline` two-phase outline evolution (`WritePageOutline` → `WritePageOutlineFromConv` integrating newly unearthed interview dimensions) | Built into `prompts/proposal-drafter.md`: drafter evolves the naive outline using every newly discovered branch in `mind_map.json` before populating the 6 mandatory proposal modules | `NaiveOutlineGen` control baseline, DSPy signatures, Wikipedia-only heading format |
| `knowledge_storm/storm_wiki/modules/article_generation.py` | `StormArticleGenerationModule` & `WriteSection` strict inline `[1][2]` evidence-grounded synthesis | Built into `prompts/proposal-drafter.md` + `save_draft(version=1)`: outputs `v1-storm-draft.md` as full-density STORM baseline with deterministic TOC & clickable citations | Multi-threaded DSPy section generators, vector `retrieve_information` |
| `knowledge_storm/storm_wiki/modules/article_polish.py` | `WriteLeadSection` post-body standalone summary synthesis; `PolishPage` deduplication while preserving inline citations | Adapted into Section 1 (`Executive Summary`) synthesis discipline and substantial-rewrite citation preservation (`PolishPage`), verified by `gate.mjs` ghost-citation checks | Separate DSPy `PolishPageModule` extra LLM passes |
| `knowledge_storm/collaborative_storm/modules/co_storm_agents.py` & `dataclass.py` | `KnowledgeNode` hierarchical tree (`add_child`, path resolution); `Moderator` injecting uncovered blind-spot fragments to prevent conversational stagnation | Implemented in MCP `update_mind_map` (`mind_map.json` tree with deduplicated questions/findings and `tree_outline`) + Stage 1 Round 2 Moderator gap injection | Embedding `Encoder`, `numpy`/`sklearn` reranking, `SimulatedUser`, roundtable scheduler |

---

## 2. `obra/superpowers` — Guardrail Discipline & Native Antigravity Plugin Conventions

| Upstream Source File | Extracted Mechanism / Prompt Logic | Native Antigravity & Local MCP Adaptation | Deliberately Stripped |
| :--- | :--- | :--- | :--- |
| `.antigravity-plugin/plugin.json` & Antigravity `plugin` spec | Native plugin manifest schema (`name`, `displayName`, `version`, `description`, `logo`, `author`, `suggestedPrompts`) and root bundle layout (`plugin.json`, `mcp_config.json`, `rules/AGENTS.md`, `skills/`) | Native root `plugin.json` (strictly official fields), portable `mcp_config.json`, always-on lightweight `rules/AGENTS.md`, and `skills/council-loop/SKILL.md` | Multi-host shims (`.claude-plugin`, `.codex-plugin`, `.cursor-plugin`, `.opencode`, `gemini-extension.json`), shell `hooks/` |
| `skills/using-superpowers/SKILL.md` & `references/antigravity-tools.md` | `<SUBAGENT-STOP>` anti-recursion guard; `<EXTREMELY-IMPORTANT>` mandate block; `Red Flags` anti-rationalization table; native `invoke_subagent` tool mapping | Placed at the top of `skills/council-loop/SKILL.md` with 3 Iron Laws + 12-row Red Flags table; 100% native `invoke_subagent` / `send_message` | Interactive `brainstorming` Q&A prerequisite |
| `skills/subagent-driven-development/SKILL.md`, `task-reviewer-prompt.md` & `references/fix-loop.md` | Fresh isolated subagent contexts; file-based artifact handoffs; `Rulings, not stalls` autonomous adjudication; persistent `progress.md` ledger; `You Do Not Dispatch Subagents` budget contract; `Do not pre-judge findings`; hard cap circuit breaker | Core engine across Stages 0–3: zero user interruptions, MCP `log_ruling` → `progress.md`, `You Do Not Dispatch Subagents` in all 5 `prompts/*.md`, and 2-rewrite-round `FORCE_DELIVER` breaker in `gate.mjs` | Git worktree management, serial coding task commits, bash packaging scripts, diff-based model switching |
| `skills/requesting-code-review/SKILL.md` & `code-reviewer.md` | Severity calibration (`BLOCKER / MAJOR / MINOR`); `Do Not Trust the Report`; strengths-first structured findings with exact anchors; `Declined to Judge` transparency | Embedded verbatim in `prompts/reviewer-decision-maker.md` and `prompts/reviewer-field-executor.md` | `git diff BASE..HEAD`, code-line review items |
| `skills/receiving-code-review/SKILL.md` | Anti-sycophancy (forbid performative "Great point!"); verify external critiques against evidence & YAGNI before accepting; evidence-backed rebuttal | Stage 2 Step 2.3 Critical Verification + optional targeted fact-check researcher reserve (Standard/Deep) + mandatory `log_ruling` for every BLOCKER & conflict | Human `STOP & ASK` escalation, GitHub PR inline reply rules |
| `skills/verification-before-completion/SKILL.md` | Iron Law (`NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE`); 5-step Gate Function; anti-eyeball-check Red Flags | Stage 3 Hard Gate Iron Law: coordinator may deliver ONLY after a fresh MCP `validate_gate` call returns `PASS` or structurally clean `FORCE_DELIVER` | Compiler/linter/TDD Red-Green verification checklists |

---

## 3. `sickn33/agentic-awesome-skills` (`multi-agent-brainstorming`) — Asymmetric Reviewer Boundaries

| Upstream Source File | Extracted Mechanism / Prompt Logic | Native Antigravity & Local MCP Adaptation | Deliberately Stripped |
| :--- | :--- | :--- | :--- |
| `skills/multi-agent-brainstorming/SKILL.md` | Never claim independent consensus from single-context role-play; asymmetric `Role / Focus / May / May NOT` role boundaries; structured Decision Log; explicit `APPROVED / REVISE` verdicts | Distilled into 2 parallel isolated harsh reviewers:<br/>- **Reviewer A (Decision-Maker)**: kills fence-sitting & verifies ROI/constraint alignment; forbidden from nitpicking ops runbooks.<br/>- **Reviewer B (Field Executor)**: exposes armchair planning, missing dependencies, & unquantified risks; forbidden from overturning valid strategy. | 5-role serial loop, interactive Phase 1 `Understanding Lock`, deadlocking `REJECT` state |

---

## 4. `karpathy/llm-council` — Physical Blind De-Biasing

| Upstream Source File | Extracted Mechanism / Prompt Logic | Native Antigravity & Local MCP Adaptation | Deliberately Stripped |
| :--- | :--- | :--- | :--- |
| `CLAUDE.md` & `backend/council.py` | Stage 2 anonymized evaluation stripping author identity and reasoning traces to eliminate self-preference bias; detailed critique followed by strict machine-parseable `FINAL VERDICT:` footer | Deterministic `prepare_blind_package` in `mcp-server/core.mjs` strips author comments, drafting meta-sections, and verbose tracking URLs while bundling raw request, locked assumptions, compact evidence, and neutral `Candidate Proposal (Revision #N)`; reviewers end with strict `FINAL VERDICT:` counts | OpenRouter multi-provider API calls, ranked-choice candidate aggregation, FastAPI backend, React frontend |

---

## 5. Schema-Driven Deterministic Gate Inspiration

- **Inspiration**: `FoundationAgents/MetaGPT` structured artifact handoff contracts.
- **Implementation**: Zero-dependency `mcp-server/gate.mjs` + `formatter.mjs` enforcing 6 mandatory non-empty modules, zero lazy placeholders, zero ghost citations, clickable TOC & Evidence References integrity, anti-V1 direct delivery, and a 2-rewrite-round hard circuit breaker.
