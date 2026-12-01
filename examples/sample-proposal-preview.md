# Private AI Ticket Triage & Escalation Blueprint (Sample Rendered Output)

<!-- COUNCIL-LOOP:TOC:START -->
## Table of Contents

- [1. Executive Summary](#sec-1)
- [2. Core Trade-offs & Rationale](#sec-2)
- [3. Detailed Execution Plan](#sec-3)
  - [3.1 Isolated Serving & Tenant Data Layer](#sec-3-1)
  - [3.2 Human-in-the-Loop Safety Guardrails](#sec-3-2)
- [4. Phased Roadmap & Acceptance Milestones](#sec-4)
- [5. Risk Matrix & Triggered Fallbacks](#sec-5)
- [6. Default Assumptions & Open Decisions](#sec-6)
- [Evidence References](#sec-refs)

---
<!-- COUNCIL-LOOP:TOC:END -->

<a id="sec-1"></a>
## 1. Executive Summary

This sample showcases council-loop v1.1's deterministic Markdown output: an auto-generated clickable Table of Contents, explicit cross-renderer section anchors, bidirectional inline citations <a id="cite-1"></a>[[1]](#ref-1)<a id="cite-2"></a>[[2]](#ref-2), and verified clickable external links. Every claim stays anchored to `evidence_bank.json` while blocking unreviewed outbound automation <a id="cite-3"></a>[[3]](#ref-3).

<a id="sec-2"></a>
## 2. Core Trade-offs & Rationale

We commit to a single self-hosted `vLLM` serving node paired with PostgreSQL 16 + `pgvector 0.8.0` [[1]](#ref-1)[[2]](#ref-2), explicitly rejecting third-party multi-tenant SaaS LLM wrappers to uphold strict zero-PII-egress and immutable audit-log retention <a id="cite-4"></a>[[4]](#ref-4).

<a id="sec-3"></a>
## 3. Detailed Execution Plan

<a id="sec-3-1"></a>
### 3.1 Isolated Serving & Tenant Data Layer

Deploy PostgreSQL 16 with row-level security (`FORCE RLS`) and `hnsw.iterative_scan = 'relaxed_order'` so small B2B tenants never suffer silent zero-recall failures [[1]](#ref-1). Serve structured JSON triage labels via `vLLM` XGrammar guided decoding [[2]](#ref-2).

<a id="sec-3-2"></a>
### 3.2 Human-in-the-Loop Safety Guardrails

Enforce strict instruction/data boundaries and require explicit support-agent sign-off before sending customer replies [[3]](#ref-3). Export append-only hash-chained audit logs daily to WORM storage [[4]](#ref-4).

<a id="sec-4"></a>
## 4. Phased Roadmap & Acceptance Milestones

- **Phase 1 (Weeks 1–3)**: Provision isolated VPC subnet, verify `pgvector >= 0.8.0` [[1]](#ref-1), and pass 1,000-ticket shadow replay with >= 96% valid JSON output [[2]](#ref-2).
- **Phase 2 (Weeks 4–6)**: Roll out inline copilot drafts to 100% of Tier-1 agents with < 1.5s streaming TTFT and 0 cross-tenant leaks [[3]](#ref-3)[[4]](#ref-4).

<a id="sec-5"></a>
## 5. Risk Matrix & Triggered Fallbacks

| Risk | Quantified Trigger | Executable Fallback Action | Owner |
| :--- | :--- | :--- | :--- |
| Tenant RAG zero-recall | IF filtered top-5 recall drops below 85% on tenants < 50 docs | Switch query planner to `hnsw.iterative_scan = 'strict_order'` [[1]](#ref-1) | Infra Lead |
| Prompt injection attempt | IF output policy filter flags unauthorized refund/SLA text [[3]](#ref-3) | Block auto-draft rendering and route directly to L2 human queue | Security Lead |

<a id="sec-6"></a>
## 6. Default Assumptions & Open Decisions

| Item | Locked Default | Impact If Wrong | Decision Deadline |
| :--- | :--- | :--- | :---: |
| Workload volume | 150–400 B2B tickets/day | Above 2,000/day requires a second GPU replica | Week 1 Day 2 |
| Audit retention | 180-day immutable WORM archive [[4]](#ref-4) | Regulated finance tenants may require 365-day retention | Week 1 Day 3 |

<!-- COUNCIL-LOOP:REFS:START -->
---

<a id="sec-refs"></a>
## Evidence References (4 Verified Sources)

- <a id="ref-1"></a>**[1]** PostgreSQL 16 with pgvector 0.8.0 iterative index scans resolves filtered HNSW recall collapse on small tenants. — [pgvector v0.8.0 Release Notes](https://github.com/pgvector/pgvector/releases/tag/v0.8.0) [↩](#cite-1)
- <a id="ref-2"></a>**[2]** vLLM guided decoding with XGrammar sustains high-throughput JSON schema compliance under concurrent serving. — [vLLM Structured Outputs Documentation](https://docs.vllm.ai/en/latest/features/structured_outputs.html) [↩](#cite-2)
- <a id="ref-3"></a>**[3]** OWASP LLM01 (Prompt Injection) and LLM06 (Excessive Agency) require strict instruction/data separation and human-in-the-loop approval for external actions. — [OWASP Top 10 for LLM Applications (2025)](https://genai.owasp.org/llm-top-10/) [↩](#cite-3)
- <a id="ref-4"></a>**[4]** Security audit logs must remain tamper-evident and retained for >= 180 days under baseline enterprise compliance controls. — ISO/IEC 27001:2022 Annex A.8.15 (Logging) *(offline standard)* [↩](#cite-4)
<!-- COUNCIL-LOOP:REFS:END -->
