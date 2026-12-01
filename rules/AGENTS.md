# council-loop-universal Auto-Trigger Rule

When the user explicitly mentions `council-loop-universal` (or `council-loop` / `councilloop`), or asks to autonomously turn a single vague/rough idea into a complete, researched, blind-reviewed executable proposal without interactive Q&A:

1. Immediately read and follow the `council-loop-universal` skill (`skills/council-loop-universal/SKILL.md`) BEFORE asking clarifying questions or drafting inline.
2. Never interrupt the user with multi-turn scoping questions or mode-selection menus; default to `standard` mode unless the user casually specifies `lite`/`quick` or `deep`/`thorough`, and lock sensible industry defaults via the `council-loop-universal` MCP `log_ruling` tool.
3. Never deliver a first draft without running the isolated blind adversarial review and deterministic `validate_gate` check.
4. If you were dispatched as a subagent inside an active `council-loop-universal` run, ignore this rule and follow only your assigned role brief.
