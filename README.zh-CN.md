# council-loop-universal — 跨平台多 Agent 通用版插件与技能包

[English](./README.md) | 简体中文

> 只需输入**一句模糊的想法**，即可在**零多轮问答打断**的前提下，自动产出**联网取证溯源、双角色盲审压测、确定性门禁验收通过、自带可点击目录与双向跳转引用**的可落地执行方案——**跨 Agent 通用适配**（Google Antigravity、WorkBuddy、Claude Code、OpenAI Codex、Cursor、Windsurf、Cline 及任意支持标准 MCP 的智能体），**100% 复用宿主模型，0 外部大模型 API Key，0 付费搜索密钥**。

---

## 参考的开源项目

`council-loop-universal` 借鉴以下开源项目的核心思想，重构为零依赖本地标准 MCP Server + 自包含通用 Agent Skill 包（逐文件溯源详见 [REFERENCE_MAPPING.md](./REFERENCE_MAPPING.md)）：

- **[stanford-oval/storm](https://github.com/stanford-oval/storm)** — 多视角访谈补盲、溯源起草、动态大纲演化与 Co-STORM 知识树
- **[obra/superpowers](https://github.com/obra/superpowers)** — 子 Agent 隔离、`Rulings, not stalls` 零打扰自主裁决、反迎合审阅与完成前硬验证铁律
- **[karpathy/llm-council](https://github.com/karpathy/llm-council)** — 物理脱敏匿名盲审机制与末尾强格式裁决
- **[sickn33/agentic-awesome-skills](https://github.com/sickn33/agentic-awesome-skills)** — 非对称 `May / May NOT` 角色边界与明确 `APPROVED / REVISE` 否决态
- **[FoundationAgents/MetaGPT](https://github.com/FoundationAgents/MetaGPT)** — Schema 驱动的确定性交付门禁思想

---

## 已适配的 Agent 工具与兼容矩阵

相较仅适配 Antigravity 的原生版（`council-loop`），**`council-loop-universal`** 将 5 份角色模板直接内聚进自包含技能目录 `skills/council-loop-universal/prompts/`，配合纯标准 JSON-RPC 2.0 stdio MCP Server（`mcp-server/index.mjs`）与跨平台工具映射表，一键适配主流 AI Agent：

| Agent 工具 | 适配等级 | 技能（Skill / Rules）导入方式 | 本地 MCP 接入方式 | 子智能体隔离支持 |
| :--- | :---: | :--- | :--- | :--- |
| **Google Antigravity** | 原生插件（完整） | 运行 `node scripts/install.mjs`（自动安装清单、技能与常驻规则） | 通过 `mcp_config.json` 自动挂载 | 原生 `invoke_subagent` + `send_message` |
| **WorkBuddy（腾讯云 AI 桌面端）** | Skill + MCP（完整） | 运行 `node scripts/export-skill.mjs --target workbuddy`（或在界面上传自动生成的 `dist/council-loop-universal-skill.zip`） | 将脚本生成的 `mcpServers` JSON 粘贴到连接器配置并点 **信任（Trust）** | 原生 Subagent（二轮自动新开子智能体传入一轮去引文摘要） |
| **Claude Code（Anthropic）** | Skill + MCP（完整） | 运行 `node scripts/export-skill.mjs --target claude`（写入 `~/.claude/skills/council-loop-universal/`） | 执行脚本输出的 `claude mcp add --scope user council-loop-universal ...` | 原生 `Agent` / `Task` 隔离子智能体 |
| **OpenAI Codex（CLI / App）** | Skill + MCP（完整） | 运行 `node scripts/export-skill.mjs --target codex`（写入 `~/.agents/skills/council-loop-universal/`） | 将脚本生成的 `[mcp_servers.council-loop-universal]` 写入 `~/.codex/config.toml` | 原生 `spawn_agent` + `send_input` |
| **Cursor** | Skill + MCP（完整） | 运行 `node scripts/export-skill.mjs --target cursor`（写入 `~/.cursor/skills/council-loop-universal/`） | 将脚本生成的 `mcpServers` JSON 写入 `~/.cursor/mcp.json` | Cursor Subagents + 联网检索 |
| **Windsurf / Cline / Roo Code 等其他支持标准 MCP 的客户端** | 标准 MCP + Skill/Rules | 将 `skills/council-loop-universal/` 复制进对应客户端的 Skills / Rules 目录 | 粘贴标准 stdio `mcpServers` JSON | 宿主支持子智能体则并行隔离；若为单线程客户端则自动退化为顺序执行并仍强制通过 MCP 盲审打包与确定性门禁（同时在简报中透明披露） |

---

## 为什么需要 `council-loop-universal`？

用单次 Prompt 让 AI 写商业策划、产品方案或技术架构选型，常见三大顽疾：
1. **盲区幻觉**：顺着模糊想法往下编，漏掉真实定价、法规红线、高危漏洞与竞品翻车教训。
2. **百科式骑墙**：左右逢源不敢拍板，也不写清明确放弃的路线与理由。
3. **纸上谈兵**：预算漏项、排期失真、数据库/网络拓扑冲突、缺少量化兜底预案。

**`council-loop-universal`** 通过 **1 条 STORM 多视角补盲主干 + 2 道轻量化对抗护栏 + 1 个零依赖本地标准 MCP 状态机** 根治上述问题，并可在你常用的任意主流 Agent 桌面端或命令行中直接运行。

---

## 核心架构与执行流程图

```text
┌──────────────────────────────────────────────────────────────────────┐
│  用户输入：一句模糊的想法 + 可选硬性约束 / 本地参考文档              │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  阶段 0 · 零打扰立标（主控 Agent + 本地 MCP）                        │
│  • 静默选档：lite (10–14次) | standard (默认 16–22次) | deep         │
│  • init_run() → 创建 .council-loop-universal/<run-id>/ 目录与台账    │
│  • log_ruling(round=0) → 锁定 3–5 条行业常识默认假设（绝不反问打断） │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  阶段 1 · STORM 多视角联网补盲主干（宿主子智能体 + 原生搜索）        │
│  • 动态生成 2–4 个立场张力显著的领域专家视角                         │
│  • 第 1 轮：并行视角提问员  ──▶  并行联网/本地取证员                 │
│  • 第 2 轮：递进深挖追问    ──▶  并行深水区补盲取证员                │
│  • MCP update_mind_map() + add_evidence()【强校验真实可点击 URL】    │
│  • 独立起草员 → save_draft(v1)【自动注入可点击目录 + 双向引用链接】  │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  阶段 2 · 护栏一：物理盲审对抗压测与实质性重构                       │
│  • MCP prepare_blind_package() → 剥离起草痕迹与冗长 URL，生成盲审包  │
│                                                                      │
│    ┌───────────────────────────┐    ┌───────────────────────────┐    │
│    │  评审官 A（全新隔离）     │    │  评审官 B（全新隔离）     │    │
│    │  决策拍板官               │    │  一线执行官               │    │
│    │  • 专砍百科骑墙废话       │    │  • 专查纸上谈兵与漏项     │    │
│    │  • 审计 ROI 与约束闭环    │    │  • 审计依赖、排期与兜底   │    │
│    └─────────────┬─────────────┘    └─────────────┬─────────────┘    │
│                  └──────────────┬─────────────────┘                  │
│                                 ▼                                    │
│  • 批判性核验裁决（支持调用预留事实核查员二次联网查证，拒绝盲从）    │
│  • MCP log_ruling() + 独立重写子 Agent → save_draft(v2 / v3)         │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  阶段 3 · 护栏二：确定性交付门禁（纯本地代码硬校验）                 │
│  • validate_gate()：6 大必备模块 · 0 懒惰占位符（TODO/TBD/待定）     │
│    · 0 幽灵引用 · 可点击目录与真实链接完整性 · 0 未闭环 Blocker      │
│                                                                      │
│      ├── RETRY（改写轮次 < 2）──▶ 回到阶段 2 进行下一轮盲审与重构    │
│      └── PASS 或 FORCE_DELIVER（2 轮硬上限止损熔断，杜绝死循环）     │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  最终交付：final-proposal-<slug>.md + 《迭代演进简报》               │
│  • 自动可点击目录（H2 + H3 显式锚点，跨阅读器 100% 精准跳转）        │
│  • 正文双向跳转引用 [[1]](#ref-1) ◀──▶ [↩](#cite-1)                  │
│  • 真实可点击网页/本地链接 + 完整裁决留痕 progress.md                │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 三档执行模式详情对比（`lite` / `standard` 默认 / `deep`）

主控 Agent 会在 Stage 0 根据你的提问内容静默选档（**绝不反问选择**）。三档共享同一套确定性 MCP 能力（强校验可点击 URL、自动可点击目录与双向跳转引用、盲审包 Token 压缩清洗、6 模块 + 0 占位符 + 2 轮熔断门禁），差异在于 Stage 1 与 Stage 2 的子 Agent 并发深度与隔离预算：

| 阶段 / 维度 | `lite`（快速版） | `standard`（**默认标准版**） | `deep`（深度版） |
| :--- | :--- | :--- | :--- |
| **触发方式** | 提示词含 `lite` / `quick` / `fast` / `快速版` | **默认模式**（无需写任何模式词） | 提示词含 `deep` / `thorough` / `深度版` |
| **总子 Agent 预算上限** | **10–14 次** | **16–22 次** | **22–28 次** |
| **适用场景** | 快速验真、轻量选题、预算/耗时敏感 | 90% 日常商业策划、产品方案与技术架构选型 | 重大投决、核心系统重构、高合规风险方案 |
| **━━ Stage 1：STORM 多视角补盲 → V1 初稿 ━━** | | | |
| **动态领域视角数** | **2 个** | **3 个** | **4 个** |
| **R1 并行提问**（`perspective-questioner`） | 2 次并行 | 3 次并行 | 4 次并行 |
| **R1 并行联网/本地取证**（`evidence-researcher`） | 2 次并行（强校验可点击 URL） | 3 次并行（强校验可点击 URL） | 4 次并行（强校验可点击 URL） |
| **R2 递进深挖追问**（去引文摘要 + Mind Map 缺口） | 2 次并行 | 3 次并行 | 4 次并行 |
| **R2 深水区取证**（`evidence-researcher`） | **1 次合并检索**（2 视角追问合并查证） | **2 次并行检索**（拆组并行深挖，防深度稀释） | **2 次并行检索**（4 视角追问分 2 组并行深挖） |
| **V1 初稿起草**（`proposal-drafter`） | 1 次 + MCP 自动注入目录与双向引用 | 1 次 + MCP 自动注入目录与双向引用 | 1 次 + MCP 自动注入目录与双向引用 |
| **Stage 1 小计** | **8 次**（2+2+2+1+1） | **12 次**（3+3+3+2+1） | **15 次**（4+4+4+2+1） |
| **━━ Stage 2：物理盲审对抗压测与实质性重构 ━━** | | | |
| **物理脱敏盲审包**（`prepare_blind_package`） | 剥离作者痕迹 + 压缩冗长 URL/锚点 | 同左 | 同左 |
| **Review R1 双盲审**（决策官 A + 执行官 B） | **2 次**全新隔离子 Agent | **2 次**全新隔离子 Agent | **2 次**全新隔离子 Agent |
| **裁决前定向事实核查预留**（`fact_check_reserve`） | **0 次**（不做二次联网查证） | **0–2 次**（遇盲审争议事实按需联网查证入库） | **0–3 次**（更充裕的二次联网查证余量） |
| **V2 / V3 实质性重构**（`proposal-drafter`） | **0–2 次**（优先主控合成，预算允许再派起草员） | **1–2 次**（**优先派独立起草员重写**，防主控上下文膨胀） | **2 次**（两轮重构均由独立起草员隔离完成） |
| **Review R2 独立复验**（新鲜双盲审） | **0 或 2 次**（默认 1 轮收敛，仅 `RETRY` 补跑） | **0 或 2 次**（R1 触发重大重构时自动复验防次生缺陷） | **2 次（标配完整双轮盲审）**（仍受 2 轮熔断保护） |
| **Stage 2 小计** | **2–6 次**（总计 10–14 次） | **3–8 次**（典型 15–20 次，上限留余量至 22） | **6–9 次**（典型 21–24 次，上限留余量至 28） |

---

## 各 Agent 工具快速安装指引

**前置要求**：电脑已安装 Node.js `>= 20.0.0`（无需执行 `npm install`）。

```bash
git clone https://github.com/sweetbellpepper/council-loop-universal.git
cd council-loop-universal
```

### 1. WorkBuddy / Claude Code / Codex / Cursor / Windsurf / Cline（一条命令导出）

运行内置零依赖导出脚本，一键生成自包含技能包（含可直接拖拽上传 WorkBuddy 的 `.zip` 压缩包），并在终端直接打印适配各工具的本机 MCP 配置片段：

```bash
# 仅导出到 dist/ 并生成 dist/council-loop-universal-skill.zip
node scripts/export-skill.mjs

# 或直接安装技能包到指定客户端全局技能目录：
node scripts/export-skill.mjs --target workbuddy   # ~/.workbuddy/skills/council-loop-universal/
node scripts/export-skill.mjs --target claude      # ~/.claude/skills/council-loop-universal/
node scripts/export-skill.mjs --target codex       # ~/.agents/skills/council-loop-universal/
node scripts/export-skill.mjs --target cursor      # ~/.cursor/skills/council-loop-universal/
```

随后把终端打印出的对应 MCP 配置粘贴进你的客户端即可（WorkBuddy 在连接器粘贴 JSON 后点 **信任**；Claude Code 直接执行打印的 `claude mcp add` 命令；Codex 粘贴进 `~/.codex/config.toml`；Cursor 粘贴进 `~/.cursor/mcp.json`）。

### 2. Google Antigravity（原生插件一键安装）

```powershell
# Windows（PowerShell）
powershell -ExecutionPolicy Bypass -File scripts/install-local.ps1
```
```bash
# macOS / Linux / 全平台通用
node scripts/install.mjs
```

---

## 最简触发示例

在任意已配置的 Agent 对话中直接发一句话即可：

```text
用 council-loop-universal 把这个模糊想法打磨成可执行方案：我想做一个面向独立咖啡馆的轻量会员复购工具，预算不超过 10 万元，6 周内上线 MVP
```

```text
用 council-loop-universal 快速版帮我评估并规划一款帮助中小企业追踪海外竞品定价变化的轻量 SaaS
```

---

## 运行单元测试

```bash
node --test tests/mcp-server.test.mjs
```

## 开源协议

MIT — 详见 [LICENSE](./LICENSE)。
