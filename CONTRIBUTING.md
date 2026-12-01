# Contributing to council-loop-universal

Thank you for your interest in improving **council-loop-universal**!

## Core Design Invariants

Before submitting a PR, please ensure your changes preserve council-loop-universal's four foundational invariants:

1. **Zero External Dependencies**: `mcp-server/` MUST remain pure Node.js ESM (`node >= 20`) with zero external npm dependencies, zero external LLM API calls, and zero paid search keys.
2. **Deterministic Formatting & Validation**: Structural checks, placeholder scanning, TOC generation, citation linking, and source URL validation belong in deterministic local MCP code (`mcp-server/`), never left to LLM guesswork.
3. **Zero-Interruption Autonomy**: Never add interactive mid-run user questionnaires to `skills/council-loop-universal/SKILL.md` or `rules/AGENTS.md`.
4. **Cross-Platform & Cross-Agent Portability**: Never commit hardcoded machine-specific paths (e.g., Windows drive letters or local home directories), and keep role prompts host-agnostic.

## Local Development & Testing

```bash
# Run the complete unit & real stdio MCP test suite
node --test tests/mcp-server.test.mjs

# Export self-contained cross-agent Skill bundle & print MCP configs
node scripts/export-skill.mjs

# Install your local checkout into Google Antigravity
node scripts/install.mjs
```

## Pull Request Checklist

- [ ] All tests in `tests/mcp-server.test.mjs` pass on Node 20+.
- [ ] Any new MCP tool parameter is documented in `mcp-server/index.mjs`, `skills/council-loop-universal/SKILL.md`, and `DESIGN.md`.
- [ ] No hardcoded user paths or `.council-loop-universal/` / `dist/` runtime artifacts are committed.
- [ ] Prompts in `skills/council-loop-universal/prompts/` retain the `You Do Not Dispatch Subagents` budget guard.
