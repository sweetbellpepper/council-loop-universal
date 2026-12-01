# 80 人 B2B SaaS 私有化 AI 工单分流、知识辅助与研发升级闭环落地方案

<!-- COUNCIL-LOOP:TOC:START -->
## 目录

- [1. 一页纸执行摘要](#sec-1)
- [2. 核心路线取舍与理由](#sec-2)
  - [2.1 一期（8 周 MVP）锁定范围 vs 移入 Phase 2 vs 永久放弃](#sec-2-1)
  - [2.2 四大关键技术层竞品路线对比矩阵](#sec-2-2)
  - [2.3 CFO 双账本财务核算与真实 ROI 模型](#sec-2-3)
- [3. 详尽主体落地方案](#sec-3)
  - [3.1 私有化双 AZ 物理闭合网络拓扑、统一工作台与零外联红线](#sec-3-1)
  - [3.2 单卡 L20 显存精算、Infinity + vLLM v0.14+ 生产基线与 A10 灾备编排](#sec-3-2)
  - [3.3 无死锁 PostgreSQL 16 数据底座：短事务 UoW、多角色强 RLS、无分叉哈希链与栅栏队列](#sec-3-3)
  - [3.4 纵深安全防御：入库前线性脱敏、防逃逸/XSS 与分前缀 OSS ObjectWorm 归档](#sec-3-4)
  - [3.5 三大业务闭环、确定性置信度流式终判与最小 RBAC 人机协同](#sec-3-5)
  - [3.6 跨部门防扯皮治理、分阶 80/20 原子冷启动与 KCS 防腐化](#sec-3-6)
  - [3.7 全口径年化 TCO 预算清单（账本一 <= 12 万元/年与首年现金流核对）](#sec-3-7)
- [4. 分阶段路线图与验收里程碑](#sec-4)
  - [4.1 1.5 人双周人日负荷分配表（显式覆盖全部核心模块，含 ~19%–20% 刚性缓冲）](#sec-4-1)
  - [4.2 四阶段里程碑与刚性 Go / No-Go 验收门禁](#sec-4-2)
  - [4.3 Phase 2（W9–W14）演进清单](#sec-4-3)
- [5. 关键风险矩阵与触发式兜底预案](#sec-5)
- [6. 默认假设与待拍板清单](#sec-6)
  - [表 6-1：核心基线假设（R0-1 至 R0-4）与调节杠杆](#sec-6-1)
  - [表 6-2：管理层上线前待拍板决策清单](#sec-6-2)
- [参考证据索引](#sec-refs)

---
<!-- COUNCIL-LOOP:TOC:END -->

<a id="sec-1"></a>
## 1. 一页纸执行摘要

**核心判断**：80 人规模（300–800 家 B2B 客户、客服 4–8 人、研发 30–35 人、日均 150–400 单）的 SaaS 企业被重复咨询、查日志排障与跨部门扯皮拖垮，根因是缺失一条**“数据不出私网、单库无死锁、人审防幻觉、准入防扯皮”的确定性闭环**。在严禁明文外发公有大模型 API、外部采购年化 `<= 12` 万元、8 周由 **1.5 人（1.0 全栈/AI 应用 + 0.5 运维）**交付的三重硬约束下，最优路线为：**阿里云同区私有 VPC 独享单卡 NVIDIA L20（48GB / ECC 实际可用 ~44.99 GiB）+ `network_mode: host` 宿主机 `nftables` 气隙隔离 + `Infinity` 同卡 BGE 双模型 + `vLLM >= 0.14.1`（`Qwen3-14B-FP8` 全局禁思考）+ 双 AZ 冗余 DMZ（`2×1C2G`）与对称应用层（`2×2C4G` FastAPI）+ 单一托管 HA PostgreSQL 16（短事务 Unit-of-Work + `pgvector 0.8.0` 多角色强 RLS + 中文分词 + 栅栏令牌队列 + 分链防分叉审计账本）** <a id="cite-1"></a>[[1]](#ref-1)<a id="cite-4"></a>[[4]](#ref-4)<a id="cite-9"></a>[[9]](#ref-9)<a id="cite-10"></a>[[10]](#ref-10)<a id="cite-12"></a>[[12]](#ref-12)<a id="cite-31"></a>[[31]](#ref-31)<a id="cite-33"></a>[[33]](#ref-33)<a id="cite-45"></a>[[45]](#ref-45)。

**三大核心闭环**：
1. **入库前脱敏与自动分流**：Webhook 验签后先经纯文本白名单（`<= 50KB`，全部附件仅录元数据）与进程内 `google-re2` 同步剥离云凭证、JWT/Bearer/Cookie、DB URI、PEM 与国标身份证/大陆手机（排除 13 位毫秒时间戳）/银行卡 <a id="cite-37"></a>[[37]](#ref-37)<a id="cite-38"></a>[[38]](#ref-38)<a id="cite-39"></a>[[39]](#ref-39)，再由短事务 Unit-of-Work 解耦 DB 连接与推理 I/O，经 `Qwen3-14B-FP8` + `XGrammar`（合规率 96%–99%+）<a id="cite-6"></a>[[6]](#ref-6)<a id="cite-32"></a>[[32]](#ref-32) 秒级分流；断路器故障 50ms 降级为规则与 PG 全文检索，零丢单 <a id="cite-17"></a>[[17]](#ref-17)<a id="cite-18"></a>[[18]](#ref-18)。
2. **L1 单屏 Copilot（强制 HITL 与流式终判解锁）**：采用“**原生侧边栏 / MV3 轻量插件 + 双 AZ 冗余办公网 IP 白名单受控 HTTPS DMZ 网关 + 弹窗 `window.open` OIDC / `chrome.identity` + `fetch()` 流式 SSE**”绕开 Chrome 142 LNA 与第三方 Cookie 拦截 <a id="cite-36"></a>[[36]](#ref-36)，消除日均 ~1,200 次切窗 <a id="cite-25"></a>[[25]](#ref-25) 并通过反代关缓冲严守 NN/g 1s 首字流式、10s 整篇红线 <a id="cite-27"></a>[[27]](#ref-27)；吸取 *Moffatt v. Air Canada* 判例硬编码禁无审外发 <a id="cite-15"></a>[[15]](#ref-15)，流式吐字期锁定禁用填入按钮，待尾部 `verdict` 事件完成 Top-5 合法 ID 集合核验、后端确定性置信度计算与输出红灯词典终判后再解锁对应分级 CFF（终判红灯即刻清空折叠）<a id="cite-28"></a>[[28]](#ref-28)。
3. **L2 强 DoR 门禁与值班盾**：跨 VPC 只读日志快照+确定性堆栈聚类封装排障单，消除占研发升级耗时 50%–70% 的扯皮 <a id="cite-20"></a>[[20]](#ref-20)<a id="cite-21"></a>[[21]](#ref-21)；组织侧推行 6–7 人 1 周轮值“值班盾”（1:1 调休制不虚增现金）与 W5 私聊禁令阻断 23 分 15 秒打断 <a id="cite-19"></a>[[19]](#ref-19)<a id="cite-40"></a>[[40]](#ref-40)，配一期极简 P0 `break-glass` 应急通道与 24h 模板 PIR <a id="cite-41"></a>[[41]](#ref-41)。

**CFO 双账本与 8 周 MVP 瘦身**：
- **账本一（外部采购 <= 12.00 万/年，双 AZ DMZ 冗余零预算增幅）**：一期将无 Docling 的对称应用层收敛为 `2×2C4G`（节省 4,000 元/年）并升级为双 AZ 冗余 DMZ（`2×1C2G`，4,800 元/年），目录硬支出 **`108,727 元/年`** + 弹性预备金 **`9,273 元/年`** = **`118,000 元/年`**（商用授权 0 元）[[1]](#ref-1)<a id="cite-7"></a>[[7]](#ref-7)<a id="cite-8"></a>[[8]](#ref-8)<a id="cite-34"></a>[[34]](#ref-34)<a id="cite-46"></a>[[46]](#ref-46)；包年商务假设下稳态硬支出 `83,782–92,097 元/年`（含同等预备金净结余 `18,630–26,945 元/年`），首月试错+次月包年的首年现金流出及 M1–M12 权责年化亦严格 `<= 12` 万元（见 3.7 节）。
- **账本二（CFO 全口径净 ROI 与双口径回收期）**：计入 8 周建设人力 `8.10–10.40 万` 与全年运维/CSC 抽检 `5.50–6.80 万/年`，首年全成本 **`25.40–29.00 万元`**（另单列业务侧冷启动一次性机会成本 `2.0–4.0 万元` 备查）；收益扣建设期与爬坡（等效 9.0 月），单列客服编制规避 `0.5–1.0 FTE`（`6.0–15.0 万/年`）<a id="cite-26"></a>[[26]](#ref-26) 与研发产能释放 `1.5–2.0 FTE`（`52.5–90.0 万/年`）。基准下限**首年净 ROI `+51.3%` 至 `+72.8%`**（立项起 **6.6–7.5 月** / 上线起 **4.6–5.5 月**回本）；50% 研发折价压力测试**首年净 ROI `-16.6%` 至 `-4.8%`**，次年 **`+73.4%` 至 `+86.4%`**（立项起 **13.0–16.2 月** / 上线起 **11.0–14.2 月**回本，详算见 2.3 节）。
- **MVP 瘦身与分阶冷启动**：Docling/夜间 EasyOCR、ChatOps 自动拉群+AI 写 PIR、Fix-It 在线 PR 流与前端 BI 移入 **Phase 2（W9–W14）**；一期全栈 `32.5d + 7.5d` 缓冲（显式涵盖混合 RAG+SSE 流式 `2.5d` 与断路器+PG 全文降级 `1.5d`）、运维 `16.0d + 4.0d` 缓冲，业务冷启动分阶达标（W4 先交付 Top-10 主题 40–60 篇卡片 + 50 条黄金集保上线，W6 补齐 80–120 篇），以**重开率 < 5%、FCR > 70%、CSAT > 85%** 守质量底线 <a id="cite-29"></a>[[29]](#ref-29)。

---

<a id="sec-2"></a>
## 2. 核心路线取舍与理由

<a id="sec-2-1"></a>
### 2.1 一期（8 周 MVP）锁定范围 vs 移入 Phase 2 vs 永久放弃

| 战略维度 | 一期 8 周 MVP 锁定（1.5 人可控） | 移入 Phase 2（W9–W14） | 永久放弃（否决理由） |
| :--- | :--- | :--- | :--- |
| **算力与拓扑** | 阿里云同区 VPC 单卡 L20 `gn8is`（`network_mode: host` + 宿主机 `nftables`）+ 双 AZ 对称 `2×2C4G` ECS + **双 AZ 冗余 `2×1C2G` DMZ 网关** + 托管 HA RDS PG 16 + 代码库预置 A10 灾备编排 [[1]](#ref-1)[[34]](#ref-34)。 | 日均超 1,500–2,000 单后扩双 L20 或增 CPU 意图小模型；应用层按需升配 `4C8G`。 | **自购 GPU + IDC 托管**（3–6 周采买期与 0.5 运维 RMA 单点断服风险，见 2.2）；**禁 RTX 4090D**（违 GeForce EULA `No Datacenter Deployment`）<a id="cite-3"></a>[[3]](#ref-3)。 |
| **编排与观测** | **极简 FastAPI** + 短事务 Unit-of-Work 直连 RDS PG 16（**移 PgBouncer**）+ IM OIDC 最小 RBAC + `security_invoker` 视图/脱敏聚合函数周报与现有 Grafana + 分前缀 OSS `ObjectWorm` [[9]](#ref-9)[[46]](#ref-46)。 | 前端 BI 看板；未来扩容需引入 PgBouncer 时按严格事务池规约实施 <a id="cite-35"></a>[[35]](#ref-35)。 | **Dify/FastGPT/n8n/RAGFlow/Langfuse v3**：多租户/去版权/SUL 商用受限，SSO 与审计锁商业版 [[7]](#ref-7)[[8]](#ref-8)；组件重（Dify 10 容器、RAGFlow 5 类中间件 >=16GB、Langfuse v3 6 容器含 ClickHouse）[[8]](#ref-8)[[9]](#ref-9) 且高频爆 SSRF/RCE [[10]](#ref-10)。 |
| **知识防腐化** | **分阶冷启动 80–120 篇原子 Markdown 卡片**（W4 先交 40–60 篇保上线，W6 补齐；YAML 元数据）脚本切块+脱敏入库；`Flag-It` 软锁（经 `kb_publisher` 窄函数）+ 外链飞书/Git；CI 发版单 `affected_kb_modules` 自动标旧 <a id="cite-22"></a>[[22]](#ref-22)<a id="cite-43"></a>[[43]](#ref-43)。 | **Docling 纯 CPU 异步解析 + 夜间限速 EasyOCR** <a id="cite-30"></a>[[30]](#ref-30)；**KCS `Fix-It` 在线 PR 审批流**。 | **首期脏 Wiki 全量灌库与发文配额 KPI**：脏库致自助有效率仅 10%–15% 且 3 轮放弃率 74% <a id="cite-42"></a>[[42]](#ref-42)；硬配额诱发垃圾文档毒化 RAG <a id="cite-24"></a>[[24]](#ref-24)。 |
| **模型与闭环** | `Qwen3-14B-FP8`（禁思考）+ `Infinity` 单容器 BGE 双模型 + XGrammar + 1 条主力渠道 + L1 侧边栏/MV3 插件（弹窗 OIDC + 流式 `verdict` 终判解锁 + 确定性置信度 CFF）+ L2 强 DoR 只读快照 + 极简 P0 `break-glass` 与 24h 模板 PIR [[6]](#ref-6)[[15]](#ref-15)[[28]](#ref-28)[[41]](#ref-41)[[45]](#ref-45)。 | 多渠道（邮件/企微群/电话）接入；**ChatOps `/p0` 自动拉群 + AI 爬群 PIR** [[41]](#ref-41)。 | **模型微调、单卡并跑双模型与无审自动外发**：缺算法团队；单卡并跑 14B+32B 必 OOM <a id="cite-5"></a>[[5]](#ref-5)；*Moffatt v. Air Canada* 确立 AI 错答法定赔责 [[15]](#ref-15)。 |

<a id="sec-2-2"></a>
### 2.2 四大关键技术层竞品路线对比矩阵

| 维度 | 备选方案 | 性能 / 架构特性 | 成本（目录 / 折旧 / 运维） | 合规与风险 | 结论 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. GPU 算力** | **A. 阿里云 L20 48GB `gn8is`（本案）** | CC 8.9 原生 FP8 与 FP8 KV，864 GB/s，ECC 可用 ~44.99 GiB；稳容 `14B-FP8`+`Infinity` BGE [[1]](#ref-1)[[4]](#ref-4)[[5]](#ref-5) | 目录 **8.32 万/年**（6,929.25/月，盘/带宽另计）[[1]](#ref-1)；包年按 7–8 折商务商谈假设约 5.82–6.65 万/年（非目录承诺） | 私网隔离无 EULA 风险；故障 30 分钟跨 AZ 重建 | **首选** |
| | **B. 阿里云/腾讯云 A10 24GB `gn7i`** | CC 8.6 回退 Marlin W8A16，600 GB/s；仅容 `14B-AWQ` 且 BGE 须下沉 32C188G CPU [[4]](#ref-4)[[5]](#ref-5) | 阿里云 ~3.84 万/年，腾讯云 ~1.44–3.84 万/年（目录 6.77 万）[[1]](#ref-1)<a id="cite-2"></a>[[2]](#ref-2) | 高峰易 OOM；**定位为 L20 断货时的二档按量灾备卡（预置 `docker-compose.a10-dr.yml`）** [[1]](#ref-1)[[5]](#ref-5) | **灾备** |
| | **C. L40S 或 2×L20** | 2×L20 跑 32B 单流仍仅 20–21 tok/s [[31]](#ref-31) | 均 >12–16 万/年，击穿预算红线 [[1]](#ref-1)[[2]](#ref-2) | 违 12 万/年硬约束 | **淘汰** |
| | **D. 自购 L20（或 4090D）+ IDC 托管** | 物理独占，单机无备机冗余 | L20 整机 2.5–3.5 万 + 4U 托管 3.0–5.0 万/年 [[3]](#ref-3)：**首年现金 5.5–8.5 万**；**3 年直线折旧年化 3.83–6.17 万/年**（不含库/网/ECS） | **正面权衡**：3 年折旧虽低于云目录价，但采买上架耗 3–6 周击穿 8 周窗口，0.5 运维无力扛 3–10 天厂商 RMA 断服；4090D 违 GeForce EULA [[3]](#ref-3) | **淘汰** |
| **2. 应用编排** | **A. FastAPI + 单一 RDS PG 16（本案）** | 双 AZ 对称 `2×2C4G` + 托管 HA PG；短事务 UoW 全自主控脱敏、置信度与 DoR [[9]](#ref-9) | 商用授权 **0 元**；全栈 32.5d 闭环，0.5 运维零中间件负担 | 纯 MIT/PG 宽松授权，CVE 攻击面最小 [[9]](#ref-9)[[10]](#ref-10) | **首选** |
| | **B. Dify/FastGPT + Langfuse v3** | 画布快，但深度定制侧边栏与 DoR 仍须魔改 | Dify 10 容器 + Langfuse v3 6 容器（ClickHouse）；审计锁 EE [[8]](#ref-8)[[9]](#ref-9) | 多租户/去版权受限，高危 SSRF/RCE 频发 [[7]](#ref-7)[[8]](#ref-8)[[10]](#ref-10) | **淘汰** |
| | **C. RAGFlow + n8n** | 模板与连接器丰富 | RAGFlow 需 ES+MySQL+MinIO+Redis+NATS（>=16GB）[[9]](#ref-9) | n8n SUL 禁白标 [[7]](#ref-7)；5 类集群超 0.5 运维承载 | **淘汰** |
| **3. 向量隔离** | **A. RDS PG 16 + `pgvector 0.8.0` + `zhparser`（本案）** | 短事务多角色 `FORCE RLS` 融合“公共+租户”；10 万×1024d `halfvec` 仅 ~200–225 MB [[9]](#ref-9)[[12]](#ref-12)[[33]](#ref-33) | 复用主库（4,176 元/年 HA），0 额外同步与向量库费 [[34]](#ref-34) | 启 `iterative_scan='relaxed_order'` 治小租户召回归零；补全多角色读写策略 [[12]](#ref-12) | **首选** |
| | **B. Qdrant（自建）** | `is_tenant: true` 子图隔离 <a id="cite-13"></a>[[13]](#ref-13) | 需独立内存型 ECS 与双写维护 | `m=0, payload_m=16` 禁全局查，“公共+专属”须拆集合合并 [[13]](#ref-13) | **淘汰** |
| | **C. ES / Milvus** | 亿级分布式检索 | 起步 >=16–32GB 内存，重运维 [[9]](#ref-9) | 严重过度设计，无原生 ACID/RLS 隔离 | **淘汰** |
| **4. 基座模型** | **A. `Qwen3-14B-FP8`（禁思考）（本案）** | ~15.5 GiB 权重，FP8 KV 80 KiB/tok；L20 原生 FP8 低延迟 [[4]](#ref-4)[[5]](#ref-5)[[31]](#ref-31)[[45]](#ref-45) | 与 `Infinity` BGE 同卡混部（37.5–39.5 GiB / 44.99 GiB），零增硬件 [[5]](#ref-5) | 复杂日志多跳靠确定性聚类与原子卡片弥补 | **首选** |
| | **B. `Qwen3-32B-AWQ`** | ~18–20 GB 权重 [[5]](#ref-5) | 单卡 L20 单流仅 13–14 tok/s，4 并发破 10s 线 [[27]](#ref-27)[[31]](#ref-31) | 与 14B 互斥不可并跑；仅作压测达标后整卡替代 | **备选** |
| | **C. `Qwen3-32B-FP8`** | ~33–34 GB 权重 [[5]](#ref-5) | 迫使 BGE 下沉 CPU 且 KV 紧张、单流慢 [[5]](#ref-5)[[31]](#ref-31) | OOM 与延迟弃用双高风险 | **淘汰** |

<a id="sec-2-3"></a>
### 2.3 CFO 双账本财务核算与真实 ROI 模型

为经得起财务审计，严格拆分**账本一（新增外部现金采购预算）**与**账本二（CFO 全口径投资回报）**，全篇统一单一净 ROI 公式，并**确保回收期现金流模型与首年全成本口径 100% 同步（云费与全年运维/抽检人力均按月均摊销）**：

$$\text{净 ROI} = \frac{\text{计入期总收益} - \text{计入期全口径总成本}}{\text{计入期全口径总成本}}$$

- **账本一（外部采购合规口径）**：按官方保守目录价硬性支出 **`108,727 元/年`** + 弹性预备金 **`9,273 元/年`** = **`118,000 元/年`**（严格 <= 12 万元，明细见 3.7 节）[[1]](#ref-1)[[7]](#ref-7)[[8]](#ref-8)[[34]](#ref-34)。
- **账本二投入端（首年立项起 12 个月全成本）**（研发/运维人力假设 `35–45 万元/人·年`、客服 `12–15 万元/人·年`）：
  1. 外部云与预备金（按目录满额保守计，按月均摊销）：**`11.80 万元/年`**（`0.983 万元/月`）；
  2. 8 周一次性建设人力机会成本（`1.5 FTE × 8/52 年 ≈ 0.231 FTE·年`）：**`8.10–10.40 万元`**；
  3. 持续运维与 CSC 跨组抽检人力（全年等效 `0.15 FTE`：**0.10 FTE 研发运维 @ 35–45 万/年 + 0.05 FTE 客服主管/模块研发主管跨组 CSC 抽检 @ 主管级混合单价 40–46 万/年**，对应月均 2–3 小时/人非惩罚抽检 [[43]](#ref-43)）：**`5.50–6.80 万元/年`**（`0.458–0.567 万元/月`；为与首年满额计提口径一致，回收期测算同步自 M1 起按月均计入，不人为压低前 2 个月流出）；
  4. 值班盾激励：**采用 1:1 调休制，不虚增现金成本（0 元）**（若 `D-3b` 另批小额现金津贴，单列部门管理费）；
  5. **业务侧冷启动一次性机会成本备注（单列备查）**：W1–W6 客服主管与资深研发分阶整理 80–120 篇原子卡片与黄金集约投入 `0.08–0.12 FTE·年`（折合 **`2.0–4.0 万元`**）；该项属存量知识债清理，不占账本一外部采购额度，若 CFO 要求全额计入账本二建造成本，下表真实回收期相应顺延约 **0.6–1.5 个月**。
  - **合计**：首年全口径成本 $C_{\text{Y1}}$ = **`25.40–29.00 万元`**；次年稳态全成本 $C_{\text{Y2+}}$ = **`17.30–18.60 万元/年`**（月均 `1.442–1.550 万元/月`）。
- **账本二收益端（扣除第 1–2 月建设 0%、M3 爬坡 30%、M4 爬坡 70%、M5–M12 稳态 100% -> 首年等效 `9.0` 个满产月即 `75%`）**：
  - **显性收益 A（L1 客服编制规避，严格按 HITL 人审提效口径，不混用自助拦截率指标）**：依据 Brynjolfsson 等人（QJE 2025）实证，AI 助手使坐席平均每小时解单率提升 **14%–15%**（新手 34%）[[26]](#ref-26)，叠加 KCS 缩短新人达标 70% <a id="cite-23"></a>[[23]](#ref-23)。核算 `4–8 人 × 14%–15% = 0.56–1.20 FTE`，保守计扩容期规避 **`0.5–1.0 名`**编制 = **`6.0–15.0 万元/年`**（保守下限 `6.0 万/年`）。
  - **隐性收益 B（L2 研发产能释放）**：按 `30–35 名`研发、救火态支持占比 `20%–30%` [[20]](#ref-20)，借自动诊断快照与 DoR 门禁压降无效升级 40%–50%、降 MTTR 60%–70% [[21]](#ref-21)，配合值班盾隔离 23 分 15 秒专注打断 [[19]](#ref-19)[[40]](#ref-40)，保守压降支持占比 **5–7 个百分点**：`30–35 人 × 5%–7% = 1.50–2.45 FTE`，保守取整 **`1.5–2.0 FTE`** = **`52.5–90.0 万元/年`**（保守下限 `52.5 万/年`；同步做 **50% 变现折价压力测试**按 `26.25 万/年` 计）。

| 财务情景 | 稳态年化收益（万元/年） | 首年实现收益（9.0 月） | 首年全成本（万元） | 首年净 ROI | 次年稳态净 ROI | 真实回收期（立项日起） | 真实回收期（上线日起） |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **基准保守下限**（客服下限 + 研发下限全额） | 客服 6.0 + 研发 52.5 = **58.50**（4.88/月） | 43.88 | 25.40–29.00 | **+51.3% 至 +72.8%** | **+214.5% 至 +238.2%** | **6.6–7.5 个月** | **4.6–5.5 个月** |
| **CFO 压力测试**（客服下限 + 研发 50% 折价） | 客服 6.0 + 研发 26.25 = **32.25**（2.69/月） | 24.19 | 25.40–29.00 | **-16.6% 至 -4.8%** | **+73.4% 至 +86.4%** | **13.0–16.2 个月** | **11.0–14.2 个月** |
| **纯显性客服现金**（研发价值记 0） | 仅客服 6.0–15.0 | 4.50–11.25 | 25.40–29.00 | **负值** | **负值** | 无法单靠客服回本 | 无法单靠客服回本 |

> **CFO 立项否决门槛**：仅靠 4–8 名客服提效无法覆盖私有 GPU 全成本；本项目财务成立的本质是以 11.8 万元/年外部支出解放 30–35 名高薪研发的排障产能。若基线核查发现当前研发支持工时占比本就 **< 8%**，应直接否决私有 GPU 采购，仅零成本推行人工 DoR 与值班盾。

---

<a id="sec-3"></a>
## 3. 详尽主体落地方案

<a id="sec-3-1"></a>
### 3.1 私有化双 AZ 物理闭合网络拓扑、统一工作台与零外联红线

系统部署于公司主生产云同地域的**独立私有 VPC** 内（阿里云基准，腾讯云可全对等映射 [[1]](#ref-1)[[2]](#ref-2)），采用**双 AZ 冗余 DMZ 网关（`2×1C2G`）+ 双 AZ 完全对称应用层（`2×2C4G`）+ 跨 VPC 只读日志通路 + 气隙 GPU 宿主机网络**实现高可用物理闭合：

```mermaid
flowchart TB
    subgraph Ext["办公网 / 主力工单 SaaS / 企业 IM"]
        Agent["客服/研发浏览器 (侧边栏 / MV3插件 + 弹窗OIDC)"]
        SaaS["主力工单 SaaS (Webhook / API)"]
        IM["企业 IM (OIDC / #triage-l2)"]
    end
    subgraph DMZ["双 AZ 冗余 DMZ 网关 (2×1C2G ECS + 高可用 EIP)"]
        InGW["HTTPS 反代 (关缓冲 proxy_buffering off + IP白名单/HMAC)"]
        OutProxy["双活 Squid/Envoy L7 出向白名单代理 (封禁公有 LLM API)"]
    end
    subgraph App["双 AZ 对称应用子网 (无公网IP / 无NAT, 配置 NO_PROXY 内网直连)"]
        SLB["内网 SLB (HTTPS)"]
        A["ECS-A 2C4G: FastAPI + RE2 + 短事务UoW + 断路器 + Worker"]
        B["ECS-B 2C4G: FastAPI + RE2 + 短事务UoW + 断路器 + Worker"]
    end
    subgraph Prod["生产观测 VPC"]
        Log["生产日志平台 (只读接口)"]
    end
    subgraph Data["托管数据子网 (私网 Endpoint)"]
        PG["RDS PG 16 主备 (pgvector 0.8.0 + zhparser + 多角色 FORCE RLS)"]
        OSS["OSS ObjectWorm (standard-180d/ & enterprise-3y/ + 签名)"]
    end
    subgraph GPU["气隙 GPU 子网 (无EIP/NAT, Egress Deny-All, host网络+nftables)"]
        L20["gn8is L20 48GB (vllm.internal.corp): Infinity(8001) -> vLLM>=0.14.1(8000)"]
    end
    Agent -- "受控CA HTTPS / SSE" --> InGW
    SaaS -- "HMAC Webhook" --> InGW
    InGW --> SLB
    SLB --> A
    SLB --> B
    A --> OutProxy
    B --> OutProxy
    OutProxy -- "仅工单/IM白名单" --> SaaS
    OutProxy --> IM
    A -- "NO_PROXY 直连 VPC Peering 只读" --> Log
    B -- "NO_PROXY 直连 VPC Peering 只读" --> Log
    A -- "直连池<=15 (UoW<50ms)" --> PG
    B -- "直连池<=15 (UoW<50ms)" --> PG
    A -- "NO_PROXY 水位小时归档" --> OSS
    A -- "NO_PROXY 内网API-Key" --> L20
    B -- "NO_PROXY 内网API-Key" --> L20
```

1. **物理与软件零外联红线（彻底消除 DMZ 单点与 GPU 容器网络冲突）**：
   - **GPU 气隙宿主机网络隔离（解决 `Errno 99`）**：GPU 独占 ECS 本身**无公网 IP、无 EIP、无 NAT 路由**，云安全组出向强制 `Deny All`（入向仅放行 ECS-A/B 安全组访问 `8000`/`8001`）。严禁在 Docker 桥接 `internal: true` 网络内绑定宿主机私有 IP（会触发 `OSError: [Errno 99]` 且阻断应用子网访问）；统一改为容器 **`network_mode: host` + 宿主机 `nftables/iptables` 出向禁外联规则**，使 `vllm serve` 与 `Infinity` 合法绑定 `${GPU_PRIVATE_IP}` 并被 ECS-A/B 经阿里云 PrivateZone（`vllm.internal.corp`）直达。离线校验 SHA256 只读挂载 `/models`，注入 `HF_HUB_OFFLINE=1`、`VLLM_NO_USAGE_STATS=1`、`DO_NOT_TRACK=1` 清零遥测 <a id="cite-11"></a>[[11]](#ref-11)。
   - **双 AZ 冗余 `2×1C2G` DMZ 网关与流式透传**：将一期应用层合理收敛为 `2×2C4G` 并将结余投入双 AZ `2×1C2G` DMZ 节点（零预算增幅消除 DMZ 单点）。入向 `/webhooks/*` 强校验工单/IM **源 IP 白名单 + HMAC-SHA256 签名 + 5 分钟防重放**，`/api/v1/*` 强校验**办公网/VPN 固定出口 IP 白名单 + 企业 IM OIDC JWT**；反代显式关闭流式缓冲（`proxy_buffering off; proxy_cache off; proxy_read_timeout 120s;` 并下发响应头 `X-Accel-Buffering: no`）确保 SSE 毫秒级透传不破坏 1.0s 首字红线 [[27]](#ref-27)。出向经双活 **Squid/Envoy L7 代理**仅放行主力工单 API 与企业 IM 域名，物理阻断全部公有云大模型 API 域名。
   - **应用节点 `NO_PROXY` 内网直连白名单与跨 VPC 只读日志**：ECS-A/B 无公网 IP，注入精确 `NO_PROXY` 列表（`127.0.0.1,localhost,.internal.corp,<VPC_CIDR>,<RDS_PRIVATE_HOST>,<OSS_INTERNAL_ENDPOINT>,<PROD_LOG_CIDR>`），强制 RDS、OSS、GPU（`vllm.internal.corp`）及通过同地域 **VPC Peering（跨账号用 PrivateLink）**访问的生产只读日志接口 100% 走私网直连，严禁绕经 DMZ 代理引入额外延迟或单点。
2. **统一 L1 工作台三阶接入路线与无 Cookie iframe OIDC 闭环**：
   公网 SaaS 工单前端普遍强绑定 CSRF/Cookie/CSP/CDN，严禁穿透反代第三方 SaaS 前端。锁定三阶接入与标准认证流：
   - **主选（零 LNA 弹窗、3.5 人日）**：采用**主力工单原生侧边栏或 Manifest V3 轻量浏览器插件**，请求持合法公网 CA 证书且仅放行办公网/VPN 出口 IP 的双 AZ 受控 HTTPS DMZ 网关（`https://ai-gw.corp.example`），彻底绕开 Chrome 142 / Edge Local Network Access (LNA) 跨界拦截 [[36]](#ref-36)。为解决第三方 SaaS 侧边栏 `iframe` 遭 IdP `X-Frame-Options: DENY` 及浏览器阻断第三方 Cookie 的痛点，统一锁定：**点击登录由 `window.open` 弹出独立顶层窗口完成企业 IM OIDC -> 回调页严格校验 `event.origin === 'https://ai-gw.corp.example'` 后经 `postMessage` 向侧边栏注入内存态短期 Access Token（禁写 `localStorage`；MV3 插件则调用 `chrome.identity` 静默获取）-> 前端统一使用 `fetch()` + `ReadableStream` 携带 `Authorization: Bearer` 消费 SSE 流式输出**（替代不支持自定义鉴权头的原生 `EventSource`）。
   - **备选 A（纯私网直连 + 全员 MDM）**：若严禁挂受控 EIP 须 VPN 直连私网 SLB（配企业 CA HTTPS 证书 [[36]](#ref-36)），由 IT 经 MDM 下发 `LocalNetworkAccessAllowedForUrls`；**按 Chrome/Edge 官方规范 <a id="cite-44"></a>[[44]](#ref-44)，白名单必须填发起请求的公网工单 SaaS 源站域名（如 `https://*.udesk.cn`），切忌误填内网 AI 域名或私网 IP** [[44]](#ref-44)。
   - **兜底 B（无侧边栏点且不便装插件）**：部署**独立内网 HTTPS 伴随面板**分屏联动，零侵入第三方 DOM。

<a id="sec-3-2"></a>
### 3.2 单卡 L20 显存精算、Infinity + vLLM v0.14+ 生产基线与 A10 灾备编排

#### 1. 安全基线、`Infinity` BGE 引擎与 `vLLM >= 0.14.1` 精确启动命令
vLLM `< 0.14.1` 含 CVSS 9.8 预认证 RCE（`CVE-2026-22778`）及 `CVE-2026-22807`/`CVE-2026-24779` [[10]](#ref-10)，生产锁死 **`vLLM >= 0.14.1`**。同卡 BGE 推理引擎明确锁定为单容器 **`Infinity`**（`network_mode: host`，监听 `${GPU_PRIVATE_IP}:8001`，强制 `--api-key "${INTERNAL_BGE_KEY}"` 鉴权，单实例同驻 `BAAI/bge-m3` 与 `BAAI/bge-reranker-v2-m3`，并内置 `max_concurrent_batches <= 2` 并发信号量限流杜绝高并发 320 序列瞬时 OOM）。vLLM 适配 v0.12–0.15+ CLI 变更（废弃旧版 `guided_json` 与旧式请求日志参数），全局关闭 `Qwen3` 默认思考模式以防 `<think>` 击穿时延并破坏 JSON 输出 [[31]](#ref-31)[[32]](#ref-32)[[45]](#ref-45)：

```bash
# 1. 同卡 BGE 引擎（Infinity 单容器，先启动并完成预热脚本探活）
infinity_emb v2 \
  --model-id /models/bge-m3 --model-id /models/bge-reranker-v2-m3 \
  --host "${GPU_PRIVATE_IP}" --port 8001 --api-key "${INTERNAL_BGE_KEY}" \
  --device cuda --dtype float16 --batch-size 16

# 2. 主推理引擎（待 Infinity service_healthy 后启动，network_mode: host）
vllm serve /models/Qwen3-14B-FP8 \
  --host "${GPU_PRIVATE_IP}" --port 8000 --api-key "${INTERNAL_VLLM_KEY}" \
  --quantization fp8 --kv-cache-dtype fp8 \
  --gpu-memory-utilization 0.70 --max-model-len 8192 --max-num-seqs 16 \
  --enable-chunked-prefill --structured-outputs-config.backend xgrammar \
  --default-chat-template-kwargs '{"enable_thinking": false}' \
  --no-enable-log-requests --disable-uvicorn-access-log
```

FastAPI 客户端双保险透传 `extra_body={"chat_template_kwargs": {"enable_thinking": False}, "structured_outputs": {"json": <Schema>}}`，依托 XGrammar 达 96%–99%+ JSON 合规率与最高 3.5 倍提速 [[6]](#ref-6)[[32]](#ref-32)[[45]](#ref-45)。

#### 2. 单卡 L20（48GB / ECC 可用 ~44.99 GiB）物理显存精算与启动编排
单卡 L20（Ada CC 8.9，864 GB/s）开启 ECC 后操作系统实际可见显存为 **46,068 MiB（约 `44.99 GiB`）**，原生支持 W8A8 FP8 与 FP8 KV [[4]](#ref-4)；收紧 `--gpu-memory-utilization 0.70`（`44.99 × 0.70 ≈ 31.5 GiB`），余 **~13.5 GiB** 供 `Infinity` 双模型与驱动碎片安全垫：

| 显存占用项 | 规格 / 模型选型 | 预算（GiB） | 防 OOM 硬约束 |
| :--- | :--- | ---: | :--- |
| **1. 主模型权重** | `Qwen3-14B-FP8`（W8A8 原生 FP8） | ~15.5 | CC 8.9 原生 FP8 加速，权重 ~15–16 GB [[4]](#ref-4)[[5]](#ref-5) |
| **2. CUDA Graph 与激活** | `--enable-chunked-prefill` + `--max-model-len 8192` | ~3.5 | 分块预填充削平长输入瞬时尖峰 [[18]](#ref-18) |
| **3. FP8 KV Cache 池** | `--kv-cache-dtype fp8`（含于 `0.70` ≈ 31.5 GiB 内） | ~12.5 | `14B` FP8 KV 为 80 KiB/tok（单路 8K ~0.64 GiB），理论撑 ~19 路 8K，生产以 `--max-num-seqs 16` 封顶保 P95 [[5]](#ref-5)[[18]](#ref-18) |
| **4. 向量与精排容器** | 单容器 `Infinity`（`bge-m3` + `bge-reranker-v2-m3`） | 6.0–8.0 | 运行实占 4–8 GB [[5]](#ref-5)；**Reranker 严控 RRF Top-20、单段 <=512 tok、batch <=16 且 `max_concurrent_batches <= 2`** |
| **5. 驱动与碎片留白** | CUDA Driver / ECC 后显存安全垫 | 5.5–7.5 | 峰值总占 **37.5–39.5 GiB / 44.99 GiB**（Gate 1 验收上限 `<= 40.5 GiB`）[[18]](#ref-18) |

- **固定启动顺序与独立二档 A10 灾备编排**：主节点 `docker-compose.yml` 强制编排 **`Infinity` 先启动并执行 `/embeddings`+`/rerank` 预热脚本达 `service_healthy` -> 再启动 `vLLM`（配 `/health` 探针、`start_period: 180s`）**。同时在代码库预置独立二档灾备编排 **`docker-compose.a10-dr.yml`**，面向 L20 跨 AZ 缺货时的按量 `gn7i`（A10 24GB，32C188G [[1]](#ref-1)）：因 Ampere CC 8.6 无原生 FP8 算子且强开 FP8 KV 有反量化惩罚 [[4]](#ref-4)，灾备编排锁定 **`--quantization awq_marlin --kv-cache-dtype auto --max-model-len 4096 --max-num-seqs 4`** 运行 `Qwen3-14B-AWQ` [[5]](#ref-5)，并将 `Infinity` 双模型下沉至 `gn7i` 32C188G CPU（`--device cpu`）；每日 **200GB 模型 ESSD 快照**同步预置 `Qwen3-14B-FP8`、`Qwen3-14B-AWQ` 与 BGE 权重，并纳入 Gate 4 冷启动演练。

#### 3. Phase 2 离线文档解析演进与算力边界（一期不引入）
一期冷启动仅用脚本切块 80–120 篇原子 Markdown。进入 Phase 2 需解析历史 PDF 时，引入 **Docling（MIT）**：官方基准（arXiv:2408.09869）实测纯 CPU 4 线程关 OCR 约 **3.1 秒/页**，但 CPU 开 216 DPI EasyOCR 暴增 **>30 秒/页**不可同步；MarkItDown/PyMuPDF 遇扫描件静默返空，MinerU 需 >=16–32GB RAM [[30]](#ref-30)。Phase 2 上线须强制：**离线镜像预置权重 + 独立容器限额（`cpus: "2.0"`, `mem_limit: 4g`）+ 默认 `do_ocr=False`（单页 <30 字符含大图打标 `needs_ocr` 走夜间限速队列）** [[30]](#ref-30)。

<a id="sec-3-3"></a>
### 3.3 无死锁 PostgreSQL 16 数据底座：短事务 UoW、多角色强 RLS、无分叉哈希链与栅栏队列

所有业务数据、向量、中文全文索引、无明文任务队列与防篡改审计账本收敛至**单一阿里云 RDS PostgreSQL 16 高可用主备（2C4G + 50GB）** [[9]](#ref-9)[[33]](#ref-33)[[34]](#ref-34)。

1. **移除 PgBouncer + 严禁跨 I/O 长事务（短事务 Unit-of-Work 消除 30 连接池雪崩）**：
   - ECS-A/B 各配 SQLAlchemy 异步连接池（`asyncpg`，`pool_size=10, max_overflow=5`），总连接数 **`<= 30`** 远低于 RDS `400+` 上限。直接移除 PgBouncer 彻底消除单点及 `server_reset_query_always=1` 冲毁 `asyncpg` 预编译语句崩溃隐患（*若未来大幅扩容需引入 PgBouncer，须按官方规约 [[35]](#ref-35) 严禁会话级 `SET`、仅用显式事务内 `SET LOCAL` 并设 `statement_cache_size=0`*）。RDS 先在控制台 `shared_preload_libraries` 添加 `zhparser,pg_bigm` 并**重启实例**后再 `CREATE EXTENSION` [[33]](#ref-33)；向量用 `halfvec(1024)`，10 万条索引仅 **~200–225 MB**（召回损失 <1%）全驻热内存 [[9]](#ref-9)。
   - **严禁在 FastAPI 全局 HTTP 中间件跨 8–10s LLM/SSE/BGE 外部 I/O 长持 PG 显式事务**（否则 15 路并发流式即占满 30 连接池引发 Webhook 丢单与 PG 降级通道瘫痪）。强制改用**短事务 Unit-of-Work 封装（`async with tenant_tx(tenant_id):`）+ CI AST 静态扫描护栏**（禁会话级 `SET`，禁在 `tenant_tx` 块内发起任何 `httpx`/vLLM/Infinity 调用），将单次 Copilot/Worker 严格拆为三段：① **`< 50ms` 短事务**读取工单与混合检索（HNSW Top-30 + `zhparser`/`pg_bigm` Top-30 -> RRF Top-20）后立即 `COMMIT` 归还连接；② **无 DB 连接态**执行 `Infinity` BGE 精排 Top-5 与 vLLM SSE 流式输出；③ **`< 30ms` 短事务**落库草稿、终判结果与审计日志。同步在 RDS 配置会话级硬兜底 **`idle_in_transaction_session_timeout = '5s'`**（在线读事务 `statement_timeout = '3s'`）。
2. **多角色强 RLS 全策略与受控窄函数（彻底消除 RDS 无 `BYPASSRLS` 下的 0 行锁死）**：
   建表归 `db_migrator`，全库严格按最小权限拆分 5 个低权角色（均无 `SUPERUSER`/表所有者/`BYPASSRLS`）：`app_runtime`、`kb_publisher`、`audit_archiver`、`metrics_reader`、`queue_owner`。`tickets`、`kb_chunks`、`diag_snapshots`、`audit_logs` 全启 `ENABLE` + `FORCE ROW LEVEL SECURITY` [[12]](#ref-12)：

```sql
-- 1. 短事务 Unit-of-Work 模板（每次调用 < 50ms，绝不包裹 LLM/SSE 外部 I/O）
BEGIN;
SELECT set_config('app.tenant_id', :tenant_uuid, true);
SET LOCAL hnsw.iterative_scan = 'relaxed_order';
-- ... 仅执行纯 DB 读写后立即 COMMIT ...

-- 2. kb_chunks 多角色强 RLS（app_runtime 仅写租户行；kb_publisher 管理公共卡片）
ALTER TABLE kb_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE kb_chunks FORCE ROW LEVEL SECURITY;

CREATE POLICY kb_sel_app ON kb_chunks FOR SELECT TO app_runtime
USING (scope = 'public' OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY kb_ins_app ON kb_chunks FOR INSERT TO app_runtime
WITH CHECK (scope = 'tenant' AND tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY kb_upd_app ON kb_chunks FOR UPDATE TO app_runtime
USING (scope = 'tenant' AND tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
WITH CHECK (scope = 'tenant' AND tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

CREATE POLICY kb_pub_all ON kb_chunks FOR ALL TO kb_publisher
USING (scope = 'public') WITH CHECK (scope = 'public');

-- 3. audit_logs 多角色强 RLS（app_runtime 租户写读 + audit_archiver 全局只读归档）
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM PUBLIC, app_runtime, audit_archiver;

CREATE POLICY audit_ins_app ON audit_logs FOR INSERT TO app_runtime
WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY audit_sel_app ON audit_logs FOR SELECT TO app_runtime
USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY audit_sel_arch ON audit_logs FOR SELECT TO audit_archiver USING (true);
```

   - **`kb_publisher` 标旧窄函数**：L1 `Flag-It` 软锁、CI 发版 `affected_kb_modules` 自动标旧与超 7 工作日定时下线（置 `f_fresh = 0.0`），均封装为 `kb_publisher` 持有、显式锁定 `SET search_path = public, pg_temp` 的 `SECURITY DEFINER` 窄函数（`flag_public_card` / `mark_modules_stale`），仅向 `app_runtime` 授 `EXECUTE`（`REVOKE ALL FROM PUBLIC`），彻底阻断 `app_runtime` 越权篡改公共知识正文。
   - **脱敏管理聚合视图安全隔离**：`v_ops_metrics_daily` 显式声明 `WITH (security_invoker = true)` 杜绝直查绕过 RLS；跨租户运营周报与 Grafana 统一经 `metrics_reader` 专用脱敏 `SECURITY DEFINER` 聚合函数 `get_ops_metrics_daily(p_start, p_end)`（锁 `SET search_path = public, pg_temp`）输出纯统计计数与比率，严禁暴露任何租户原文。`tickets` 与 `diag_snapshots` 同理配置严格等值 `SELECT`/`INSERT`/`UPDATE` 的 `USING` + `WITH CHECK` [[12]](#ref-12)。
3. **无分叉租户哈希链、水位表防漏数归档、栅栏令牌队列与断路器**：
   - **`audit_logs` 按租户分链防并发分叉**：建独立链头表 `audit_chain_heads(tenant_id uuid PRIMARY KEY, last_id bigint, last_hash text)`（归 `db_migrator` 持有并 `REVOKE ALL FROM PUBLIC, app_runtime`）。`BEFORE INSERT` 触发器以 `SECURITY DEFINER SET search_path = public, pg_temp` 运行，先执行 `SELECT last_hash FROM audit_chain_heads WHERE tenant_id = NEW.tenant_id FOR UPDATE` 行锁串行化同租户并发写入，再计算 `sha256(prev_hash || '|' || tenant_id || '|' || payload_digest || '|' || created_at)` 并推进链头，彻底杜绝并发分叉；挂 `BEFORE UPDATE OR DELETE` 异常阻断触发器。
   - **水位表 + 5 分钟安全滞后窗杜绝跨整点漏归档**：放弃易受在途事务漏数的 `created_at` 整点切片，改建自增 `bigserial id` 水位表 `audit_archive_checkpoints(tier text PRIMARY KEY, last_archived_id bigint)`。`audit_archiver` 每小时按 `WHERE id > last_archived_id AND created_at < now() - interval '5 minutes' ORDER BY id ASC` 扫描落盘 OSS 并校验回执后再推进水位，保证跨整点提交的在途事务 100% 不漏数。
   - **`app_queue` 栅栏令牌（`attempt_no`）与租户强校验**：`app_queue.jobs` 仅存无明文调度元数据且不启 RLS，归 `queue_owner` 所有并 `REVOKE ALL FROM PUBLIC, app_runtime`。5 个 `SECURITY DEFINER` 窄函数（均锁 `SET search_path = app_queue, pg_temp`）：① `enqueue_job` 强校验 `p_tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid` 防伪造跨租户入队；② `claim_next_job` 以 `FOR UPDATE SKIP LOCKED` 原子领单并自增栅栏令牌 `attempt_no = attempt_no + 1`、写 `locked_by`/`locked_at` [[17]](#ref-17)；③ `heartbeat_job`（20s 续约）与 ④ `complete_job` 强制校验 `(job_id, locked_by, attempt_no)` 栅栏匹配，彻底防止被 `reap_stale_jobs`（每 30s 回收超 90s 无心跳僵死单）回收重派后的僵尸 Worker 覆写新运行结果。
   - **AI 网关断路器**：60 秒错误率 >= 30% 或连续 5 次 TTFT > 8s 即置 `OPEN`，50ms 切入“规则路由 + PG 全文检索 + 空白 DoR 表单”，30s 周期 `HALF-OPEN` 探测自愈 [[18]](#ref-18)。

<a id="sec-3-4"></a>
### 3.4 纵深安全防御：入库前线性脱敏、防逃逸/XSS 与分前缀 OSS ObjectWorm 归档

1. **纯文本白名单 + 进程内同步 `google-re2` 脱敏前置至写入 PG 之前**：
   - **纯文本白名单附件防线**：一期严格收紧输入为 **“<= 50KB 纯文本工单正文/回复白名单”**，全部附件（`.har`、`.env`、客户截图、PDF、Office、压缩包）均禁止进入脱敏解析与模型推理，仅在元数据表记录文件名/大小/哈希提示人工核查；公共知识卡片（`scope='public'`）入库前强制过检同套脱敏门禁，命中凭据或客户真实域名即阻断发布。
   - **进程内 `google-re2` 线性脱敏**：严禁 `subprocess` 调 Gitleaks CLI，脱敏引擎编译为 FastAPI 进程内同步中间件，在 Webhook 验签后、**写入 PostgreSQL 前**执行。基于 **Google RE2** 有限自动机严格 `O(n)` 消除 ReDoS，统一无环视捕获组 + Python 后置校验 [[37]](#ref-37)：
     - **云与通用凭据**：阿里云 `LTAI` + 20 位字母数字（香农熵 >= 2）[[38]](#ref-38)、腾讯云 `AKID` + 32 位 [[38]](#ref-38)、**无前缀 SecretKey/API Key**（关键词邻近高熵 24–64 位串）、**JWT（`eyJ...`）**、**HTTP `Authorization: Bearer` / `Cookie` / `Set-Cookie`**、**DB URI（含密码段）**及 **PEM 私钥块**；
     - **国内 PII 与精确边界排障白名单**：18 位身份证严格按 **GB 11643-1999** 行政区划+出生日期+ISO 7064 MOD 11-2 校验位（权值 `[7,9,10,5,8,4,2,1,6,3,7,9,10,5,8,4,2]`）防误杀订单号 [[39]](#ref-39)；11 位大陆手机号锁定无环视非数字边界正则 `(?:^|[^0-9])(1[3-9]\d{9})(?:[^0-9]|$)`，**并在后置校验中显式排除 13 位 Unix 毫秒时间戳（如 `1700000000000` 级时间戳）**；补全**银行卡（Luhn 模 10 校验）**与**邮箱**；白名单放行 UUID/TraceID/RequestID/错误码 [[38]](#ref-38)。
2. **随机 Nonce 抗注入 + 侧边栏完整 CSP 与 Markdown/XSS 外带防御**：
   按 OWASP LLM01:2025 <a id="cite-14"></a>[[14]](#ref-14)，每请求由 `secrets.token_hex(8)` 生成**动态 Nonce 边界标签**（`<untrusted_ticket_{nonce}>...</untrusted_ticket_{nonce}>`）防闭合逃逸，模型无任何写库/外发 Tool Call 权限 [[6]](#ref-6)[[14]](#ref-14)。侧边栏前端三重防外带：① 禁原始 HTML 并全量经 **`DOMPurify`** 净化；② 下发完整严格 **CSP**：`default-src 'self'; img-src 'self' data:; script-src 'self'; connect-src 'self' https://ai-gw.corp.example; frame-ancestors https://<saas-origin>; base-uri 'none'; object-src 'none'; form-action 'self'`，物理封禁外链图片、防点击劫持与表单劫持；③ 超链接启用**域名白名单**（非白名单剥离跳转降为纯文本）。
3. **分前缀 OSS `ObjectWorm` COMPLIANCE + 水位小时归档 + 存量 KMS 核验**：
   满足《网络安全法》第 21 条与等保 2.0 最低 180 天、及《网络数据安全管理条例》大客户 3 年追溯要求 <a id="cite-16"></a>[[16]](#ref-16)。因阿里云 `BucketWorm` 与 `ObjectWorm` 互斥 [[46]](#ref-46)，选用 **`ObjectWorm`（COMPLIANCE 合规模式）**：开启不可逆版本控制，并**按合规档位物理拆分对象前缀为 `standard-180d/` 与 `enterprise-3y/`**。每次归档上传均显式写全请求头 **`x-oss-object-worm-mode: COMPLIANCE`**、**`x-oss-object-worm-retain-until-date`**（按前缀分别写 +180 天或 +3 年 UTC 时间戳）及 **`Content-MD5`**（WORM 零功能费，LRS 0.12 元/GB/月）[[34]](#ref-34)[[46]](#ref-46)。签名环节在 `D-4` 优先核验主账号**存量 KMS 实例复用**（仅计约 480 元/年密钥调用额度）；若主账号无存量 KMS 实例，改走**离线受控非对称密钥签名（Ed25519/RSA-PSS）+ OSS 对象校验**并经法务书面确认，绝不因新购独立 KMS 实例击穿 12 万预算。**红线：开发与灰度期仅写未锁测试桶，严格待 Gate 4 终验签字切换正式合规生产桶后方执行不可逆合规锁定** [[46]](#ref-46)。

<a id="sec-3-5"></a>
### 3.5 三大业务闭环、确定性置信度流式终判与最小 RBAC 人机协同

- **闭环一（自动分流）**：验签 -> 纯文本白名单与进程内 RE2 脱敏 -> 短事务入 `tickets` 并 `enqueue_job` -> Worker `claim_next_job`（持 `attempt_no` 栅栏）-> 无 DB 连接态调用 `Qwen3-14B-FP8`（XGrammar 输出意图/优先级/队列/缺项清单）-> 短事务落库并校验栅栏 `complete_job`，全链路 P95 **<= 2.5s**；P0 高危关键词由前置规则引擎 **< 100ms** 直推告警。
- **闭环二（L1 单屏 Copilot 与流式 `verdict` 终判解锁 CFF）**：严守 NN/g 0.1s 响应、1.0s 首字流式、10s 整篇上限 [[27]](#ref-27)。**严禁取 LLM 自报置信度，且流式吐字期间前端强制禁用“一键填入”按钮并显示“校验中”**，彻底杜绝坐席在流式未完结前抢发潜在红灯草稿。生成结束瞬间后端推送尾部 SSE **`verdict`** 事件，基于后端确定性三因子完成终判：
  $$\text{confidence} = \text{sigmoid}\big(s_{\text{rerank, top1}}\big) \times r_{\text{cite}} \times f_{\text{fresh}}$$
  其中 $\text{sigmoid}(s_{\text{rerank, top1}})$ 为 `Infinity` Reranker Top-1 Sigmoid 值；$r_{\text{cite}} \in [0, 1]$ 经服务端强核验草稿所引 `[chunk_id]` 全部属于本次检索 **Top-5 合法 ID 集合**（伪造/越界 ID 一律计 `0`，无引用断言强制上限 `0.50`）；$f_{\text{fresh}} \in \{1.0, 0.75, 0.0\}$ 为新鲜度衰减（有效 `1.0`；超 90 天或标旧软锁 `0.75` 必跌破绿灯；下线 `0.0`）[[22]](#ref-22)；同时对**完整生成草稿 + 原工单**执行输出红灯词典（退款/赔偿/SLA/数据删改/法务）终判。仅当尾部 `verdict` 返回后解锁分级 CFF [[15]](#ref-15)[[28]](#ref-28)：**绿灯（>=0.85 且常规咨询有效文档）**解锁一键填入回复框编辑发（禁直发）；**黄灯（0.65–0.85 或标旧）**须勾选核验或修改 >=1 处解锁发送；**终判红灯（<0.65 或命中输入/输出红灯词典）即刻清空/折叠已流式展示的草稿**，隐藏填入按钮强制人工起草或转主管。
- **闭环三（L2 强 DoR 门禁与确定性日志聚类）**：跨 VPC 只读拉取目标租户近 15 分钟网关 5xx/报错栈/TraceID -> 进程内 RE2 脱敏 -> **确定性脚本归一化聚类提取 Top-5 异常栈**（压噪提精度）-> 14B 按 Schema 封装 L2 排障单；缺项自动退回并生成精准追问话术，目标 MTTI 降 ~80%（15–25m -> 1–3m）、MTTR 降 60%–70%、无效升级降 40%–50% [[20]](#ref-20)[[21]](#ref-21)。
- **最小 RBAC 与免手工度量护栏**：对接企业 IM OIDC 映射 4 角色（`L1_AGENT`/`L2_ENGINEER`/`KB_OWNER`/`ADMIN`）。管理指标经 `metrics_reader` 脱敏聚合函数输出（周报推 IM + 复用 Grafana），**研发支持工时免手工填报**（自动按 L2 单 `l2_ack_at -> l2_resolved_at`、缺陷标签与值班日历折算），以**重开率 < 5%** 为一票否决红线绑定 **FCR > 70%、CSAT > 85%** [[29]](#ref-29)。

<a id="sec-3-6"></a>
### 3.6 跨部门防扯皮治理、分阶 80/20 原子冷启动与 KCS 防腐化

1. **值班盾与一期极简 P0 `break-glass`**：借鉴 Intercom 实践从 30–35 名研发遴选 **6–7 人 1 周轮值 SPOC**（1:1 调休补偿零现金虚增），工程经理任 L2 仲裁，第 5 周生效 IM 私聊禁令收敛至 `#triage-l2`，隔绝 23 分 15 秒专注打断 [[19]](#ref-19)[[40]](#ref-40) 将支持工时压回 **< 10%** [[20]](#ref-20)。严守 P0 前 5 分钟绝不阻塞 MTTA [[41]](#ref-41)：一期由侧边栏一键勾选 **`P0 break-glass`** 绕过 DoR 推高优卡片至 `#triage-l2` `@` 值班盾与经理 -> 人工拉群止血 -> **24 小时内用固定模板人工补录 PIR**（滥用率 > 15% 收回免审权）[[41]](#ref-41)。
2. **分阶 80/20 原子冷启动与发版自动标旧**：按 B2B 80/20 幂律聚类近 90 天高频主题并由 `D-3b` 签发业务侧受保护工时，采取**两阶达标**消解排期瓶颈：**W4 末先交付 Top-10 主题 40–60 篇原子 Markdown 卡片 + 50 条黄金集**保障 Gate 2 与灰度启动；**W6 末补齐至 80–120 篇原子卡片 + 80–100 条黄金集**（强制 YAML：`product_version`/`owner_team`/`valid_until` 90 天/`affected_kb_modules`）[[42]](#ref-42)。针对过时文档翻转 Qwen 75% 正确回答的毒化风险（纯时效重排仅缓解 4.6–10.0pp）[[22]](#ref-22)，在 **CI/CD 发版单新增必填 `affected_kb_modules`**，发版自动调 `mark_modules_stale` 将对应卡片软锁（$f_{\text{fresh}}=0.75$ 进黄灯）。落实 KCS v6 双循环（基准降 TTR 50%–60%、升 FCR 30%–50%、新人达标提速 70%）[[23]](#ref-23)：**严禁个人发文配额 KPI** [[24]](#ref-24)，侧边栏提供 **`Flag-It` 一键软锁（调 `flag_public_card`）+ 外链飞书/Git 修订**，配合客服主管与值班研发每月各 2–3 小时非惩罚性 **CSC 抽检**（10–15 篇）[[43]](#ref-43)。

<a id="sec-3-7"></a>
### 3.7 全口径年化 TCO 预算清单（账本一 <= 12 万元/年与首年现金流核对）

按全口径 TCO 边界（`R0-3`）闭合全部新增基础设施、存储快照、双 AZ 冗余网关、归档与软件费用（一期无 Docling，应用层收敛为 `2×2C4G` 腾挪出双 AZ 冗余 DMZ 预算；右列包年折扣仅对 GPU 做 **7–8 折商务商谈假设**，非目录承诺，不纳入 12 万元目录合规口径）：

| 成本分类 | 具体资源与规格配置 | 计费依据（实证标价 / 工程估算） | 目录年化（元/年） | 包年商谈参考（商务假设） |
| :--- | :--- | :--- | ---: | ---: |
| **1. 私有 VPC GPU 节点** | 阿里云 `gn8is`（L20 48GB，8C64G）单卡独享 | 官方目录包月 6,929.25 元/月 × 12 [[1]](#ref-1)；右列按 7–8 折商务商谈假设估算 | 83,151 | 58,206–66,521 |
| **2. GPU 系统盘/模型盘与快照** | 100GB 系统盘 + 200GB 模型 ESSD（含 14B-FP8/AWQ 与 BGE）+ 快照 | 工程估算（1,200 + 2,400 + 600） | 4,200 | 4,200 |
| **3. 托管高可用数据库** | 阿里云 RDS PostgreSQL 16（2C4G 主备 + 50GB） | 官方日常参考包年标价 [[34]](#ref-34) | 4,176 | 4,176 |
| **4. 数据库备份与扩容预留** | 额外日志备份空间与 50GB 增长缓冲 | 工程估算 | 1,200 | 1,200 |
| **5. 双 AZ 完全对称应用节点** | **2 台跨 AZ `2C4G` ECS**（FastAPI + RE2 + UoW + Worker） | 工程估算（~2,000 元/台/年 × 2；一期无 Docling 稳容峰值） | 4,000 | 4,000 |
| **6. 双 AZ 冗余 DMZ 网关与 EIP** | **2 台跨 AZ `1C2G` DMZ ECS + 高可用 EIP**（消除单点、替代万元 NAT） | 工程估算（~200 元/台/月 × 2 × 12） | 4,800 | 4,800 |
| **7. 私网 SLB/证书/DNS/跨 VPC** | 内网 SLB + CA HTTPS + PrivateZone + VPC Peering | 工程估算（~400 元/月 × 12） | 4,800 | 4,800 |
| **8. 法定归档与签名校验** | 分前缀 OSS `ObjectWorm`（500GB LRS）+ 存量 KMS 密钥复用额度 | WORM 零功能费，LRS 0.12×500×12=720 [[34]](#ref-34)[[46]](#ref-46) + KMS 复用 480（无存量则改离线密钥 0 元） | 1,200 | 1,200 |
| **9. 镜像分发与基础告警** | ACR 免费个人版/离线分发（0 元）+ 告警短信包 | 工程估算（0 + 100 元/月 × 12） | 1,200 | 1,200 |
| **10. 商业软件授权与公有 API** | 全开源宽松授权栈，物理封禁公有大模型 API | 零商用续费 [[7]](#ref-7)[[8]](#ref-8) | 0 | 0 |
| **小计（硬性运维支出）** | **目录月均基线 9,061 元/月（折后稳态 6,982–7,675 元/月）** | — | **108,727** | **83,782–92,097** |
| **11. 弹性与灾备按量预备金** | 约占硬性支出 8.5%（按量压测/跨 AZ L20 或 A10 灾备应急） | 工程估算（目录与折后口径同等足额保留） | 9,273 | 9,273 |
| **账本一年化 TCO 合计（含预备金）** | **严格 <= 120,000 元/年红线（目录留白 2,000 元）** | **留足 `9,273` 元预备金后净结余 `18,630–26,945 元/年`** | **118,000** | **93,055–101,370** |

> **首年权责发生制年化（M1–M12）vs 稳态包年年化（M2–M13）vs 首年现金流出精确核对**：
> 1. **谈成 7–8 折包年分支（推荐）**：非 GPU 基础资源首月按 12 个月包年结算（`25,576 元`），仅 `gn8is` 首月目录月付 `6,929 元` 过 Gate 1–2，W4 末签第 2–13 月包年合同（`58,206–66,521 元`）。对应：**M1–M12 首年权责发生制硬支出** = `6,929 + (58,206–66,521)×11/12 + 25,576` = **`85,861–93,483 元`**（加 `9,273` 预备金为 `95,134–102,756 元`）；**M2–M13 稳态包年硬支出** = **`83,782–92,097 元/年`**（加 `9,273` 预备金为 `93,055–101,370 元/年`，距 12 万净结余 `18,630–26,945 元/年`）；**首年实际现金流出（含第 13 月 GPU 预付）** = `6,929 + (58,206–66,521) + 25,576` = **`90,711–99,026 元`**（加 `9,273` 预备金为 `99,984–108,299 元 <= 120,000 元`）。
> 2. **未谈成包年折扣分支**：若 W4 末商务谈判未获得实质折扣，则 `gn8is` **继续按目录包月续费（6,929.25 元/月 × 12 = 83,151 元），严禁强签第 13 个月预付**，全年目录硬支出恒定锁定 `108,727 元` + 预备金 `9,273 元` = **`118,000 元 <= 120,000 元`**。

---

<a id="sec-4"></a>
## 4. 分阶段路线图与验收里程碑

<a id="sec-4-1"></a>
### 4.1 1.5 人双周人日负荷分配表（显式覆盖全部核心模块，含 ~19%–20% 刚性缓冲）

| 周期 | 1.0 全栈/AI 应用（40d：计划 32.5d + 缓冲 7.5d） | 0.5 运维/DevOps（20d：计划 16.0d + 缓冲 4.0d） | 业务协同（分阶冷启动，`D-3b` 锁工时） |
| :--- | :--- | :--- | :--- |
| **W1–W2** | **8.0d + 2.0d 缓冲**：PG Schema/多角色 RLS/`audit_chain_heads`/`audit_archive_checkpoints`/`queue_owner` 栅栏与 `kb_publisher` 窄函数（3.0d）；SQLAlchemy 异步池/`tenant_tx` 短事务 UoW 与 CI 扫描/IM OIDC RBAC（2.5d）；MD 切块脱敏 CLI + **生产日志字段契约核验**（2.5d）。 | **4.0d + 1.0d 缓冲**：双 AZ VPC/`2×1C2G` 冗余 DMZ/PrivateZone/日志 Peering（2.0d）；RDS 预加载重启与 `idle_in_transaction` 参数、L20 `network_mode: host`/`nftables`/离线镜像/`Infinity`->`vLLM` 编排（2.0d）。 | 导出 90 天工单定 Top-10/Top 20% 聚类；输出首批 20–30 篇卡片与日志字段文档；W1D3 批 `D-3a`、W2D5 签 `D-3b`。 |
| **W3–W4** | **9.0d + 1.0d 缓冲**：Webhook 验签/幂等分流 + 进程内 `google-re2` 全规则脱敏与纯文本白名单（3.0d）；**混合 RAG 检索 + SSE 流式后端（含 Top-5 ID 核验与尾部 `verdict` 终判）**（2.5d）；L1 侧边栏/MV3 插件（弹窗 OIDC/`fetch` 流式终判解锁/`DOMPurify`+完整 CSP/`Flag-It`）（3.5d）。 | **4.0d + 1.0d 缓冲**：双 DMZ Squid/Envoy 白名单、反代关缓冲与 `NO_PROXY`/HMAC 联调（1.5d）；OSS `ObjectWorm` 分前缀测试桶/KMS 核验与水位小时归档（1.5d）；CI 自动化 1000:1 倾斜压测与 UoW 静态门禁（1.0d）。 | **一阶达标保上线**：W4 交付 **Top-10 主题 40–60 篇原子卡片 + 50 条黄金集**；法务签红灯词典与 `D-4` 方案。 |
| **W5–W6** | **9.0d + 1.0d 缓冲**：**AI 网关断路器 + 50ms PG 全文降级实现**（1.5d）；跨 VPC 日志快照与确定性异常栈聚类（2.0d）；强 DoR 门禁/退单话术/发版 `affected_kb_modules` 标旧（2.5d）；`#triage-l2` 播报/P0 `break-glass`/`v_ops_metrics_daily` 脱敏聚合周报与灰度修复（3.0d）。 | **4.0d + 1.0d 缓冲**：日志只读账号收敛限流与 **`docker-compose.a10-dr.yml`** 预置（1.5d）；断路器与现有 Grafana 告警联调（1.5d）；30% 灰度观测与 DMZ 单节点切流验证（1.0d）。 | **二阶全覆盖**：W6 补齐 **80–120 篇原子卡片 + 80–100 条黄金集**；发布 6–7 人值班盾与 W5 私聊禁令；培训灰度坐席 CFF；首轮 CSC 抽检。 |
| **W7–W8** | **6.5d + 3.5d 缓冲**：长尾 Prompt、阈值调优与 80–100 条黄金集全量回归（3.0d）；降级/故障回归与维护窗全量切流（2.0d）；运维交接与 Phase 2 需求冻结（1.5d）。 | **4.0d + 1.0d 缓冲**：GPU/RDS/A10 灾备冷启动混沌演练（1.5d）；维护窗全量切流 + 切正式合规生产桶与 **Gate 4 后 `ObjectWorm` 终锁**（1.5d）；拆项账单告警与 SOP（1.0d）。 | 全员切换值班盾与工作台；结项转每周/每月低工时 CSC 运维。 |
| **合计** | **计划 `32.5d`（<=32.5d）+ 缓冲 `7.5d`（18.75%）= `40.0d`** | **计划 `16.0d`（<=16d）+ 缓冲 `4.0d`（20.0%）= `20.0d`** | 零新增编制。 |

<a id="sec-4-2"></a>
### 4.2 四阶段里程碑与刚性 Go / No-Go 验收门禁

| 门禁 | 刚性量化验收标准（严格对齐当期施工交付，任一未过禁入下阶段） |
| :--- | :--- |
| **Gate 1（W2 末）** | ① 应用子网物理无公网 IP / 无 NAT 阻断验证通过；GPU 节点 `network_mode: host` + 安全组/宿主机 `nftables` 出向探测 100% 超时，离线重启 `vLLM >= 0.14.1` 合法绑定 `${GPU_PRIVATE_IP}` 且不输出 `<think>` [[10]](#ref-10)[[11]](#ref-11)[[45]](#ref-45)；② **生产日志字段契约核验通过**（按 `tenant_id`+时间窗只读返回且 QPS 达标；若日志尚未埋点 `tenant_id`，按 **过渡期 `trace_id` 精确查询 + W2–W3 业务网关补 `X-Tenant-ID` 埋点**条件放行，不阻塞 W3）；③ 预发 RDS **手工脚本 1000:1 倾斜压测**（10 万 `kb_chunks`，大租户 50,000 vs 小租户 50）：多角色（`app_runtime`/`kb_publisher`/`audit_archiver`/`metrics_reader`）跨租户读/写及越权改 `scope='public'` 泄漏 `= 0`，`EXPLAIN (ANALYZE, BUFFERS)` 证实 **0 `Seq Scan`**（允许 HNSW `iterative_scan='relaxed_order'` 或租户索引位图扫描）+ 召回 >= 98% + P95 < 150ms（必要时调高 `hnsw.max_scan_tuples` 与 `work_mem`）[[12]](#ref-12)；并发写 `audit_logs` 验证单租户哈希链零分叉；④ `Infinity`（预热 + `max_concurrent_batches <= 2`）-> `vLLM` 顺序重启 3 次零 OOM，16 并发 XGrammar 合规 >= 98%、峰值显存 <= 40.5 GiB（L20 ECC 可用 44.99 GiB）[[6]](#ref-6)[[18]](#ref-18)。 |
| **Gate 2（W4 末）** | ① **双 DMZ L7 白名单拦截与内网直连验收**：应用访公有 LLM API 100% 遭双活 Squid/Envoy 拦截，`NO_PROXY` 内网直连生效，单 DMZ 停机自动切流 < 30s；② **CI 自动化 1000:1 倾斜压测 + 短事务 UoW 静态扫描通过**：16 路 10s 慢 SSE 下 PG 活跃连接 <= 6（远低于 30 上限）、0 次 `idle_in_transaction` 超时、Webhook 0 丢单；③ 50KB 畸形栈 `google-re2` 脱敏 **< 50ms**（零 ReDoS），云凭证/JWT/Bearer/DB URI/PEM 与身份证/大陆手机（排除 13 位毫秒时间戳）/银行卡召回 >= 99%、误杀 < 1%，PG `tickets` 原始明文 `= 0`，非纯文本附件 100% 仅录元数据 [[37]](#ref-37)[[38]](#ref-38)[[39]](#ref-39)；④ >= 20 例逃逸与 Markdown 外链/XSS 注入 **100% 拦截**，验证弹窗 OIDC、`DOMPurify`+完整 CSP 及**流式禁用填入 + 尾部 `verdict` 红灯即刻清空** [[14]](#ref-14)；⑤ 首批 **50 条黄金集**（Top-10 主题 40–60 篇原子卡片）分类 >= 88%、Top-5 召回 >= 85%，TTFT <= 1.0s、整篇 P95 <= 8.0s [[27]](#ref-27)。 |
| **Gate 3（W6 末）** | ① 二阶补齐 **80–120 篇原子卡片 + 80–100 条黄金集** 复测达标；30% 灰度 **0 起**无审自动外发、**0 起**串租、**0 起**公共库夹带私密配置 [[15]](#ref-15)；② 草稿采纳率 >= 55% 且重开率 **< 5%** [[29]](#ref-29)；③ DoR 退单率 <= 10%；发版 `affected_kb_modules` 标旧 100% 生效；P0 `break-glass` 告警 < 5s 且 24h 模板 PIR 补录率 100% [[41]](#ref-41)；④ `audit_archive_checkpoints` 滞后窗小时归档演练跨整点在途事务 0 漏数。 |
| **Gate 4（W8 末）** | ① 全量切流与演练严格在**非工作时间维护窗（如周六 22:00–24:00）**执行，验证 5 分钟一键回滚；② 强杀 vLLM 后断路器 <= 60s 切规则+PG 全文，恢复后 100% 幂等消化 0 丢单；完成 **200GB 模型快照跨 AZ 拉起 `gn8is` 与二档 `docker-compose.a10-dr.yml`（`gn7i` A10 + `Qwen3-14B-AWQ` + CPU `Infinity`）冷启动演练** [[17]](#ref-17)[[18]](#ref-18)；③ 全员连跑 5 工作日无 P1，**终验签字后切换至正式合规生产桶执行分前缀 OSS `ObjectWorm` COMPLIANCE 不可逆终锁**并验签名 [[16]](#ref-16)[[46]](#ref-46)；实付云账单年化 <= 12 万。 |

<a id="sec-4-3"></a>
### 4.3 Phase 2（W9–W14）演进清单

1. **Docling 纯 CPU 异步解析 + 夜间限速 EasyOCR**：独立离线权重与容器限额（按需将 ECS 升配至 `4C8G`），批量消化历史 PDF 并自动路由扫描件 [[30]](#ref-30)。
2. **ChatOps `/p0` 自动拉群 + AI 爬群 PIR**：对接企业 IM 建群 API，脱敏汇总群消息生成复盘时间线 [[41]](#ref-41)。
3. **KCS `Fix-It` 在线 PR 审批流**：侧边栏内嵌 Diff 修订与 `KB_OWNER` 一键合入重索引 [[43]](#ref-43)。
4. **多渠道与前端 BI 看板**：复用同套脱敏 Webhook 接入邮件/企微群，按需补建交互分析页。

---

<a id="sec-5"></a>
## 5. 关键风险矩阵与触发式兜底预案

| 风险类别 | 量化触发阈值（`IF`） | 触发式确定性兜底动作（`THEN`） | 责任人 |
| :--- | :--- | :--- | :--- |
| **1. 单点 GPU 宕机、AZ 故障或显存告警** | `IF` 60s 内 vLLM 5xx/失败率 >= 30%，或连续 5 次 TTFT > 8s，或显存 > 90%（>40.5 GiB）超 3 分钟 | `THEN` 断路器转 `OPEN`，50ms 降级为规则路由+PG 全文+空白 DoR，PG 队列保零丢单 [[17]](#ref-17)[[18]](#ref-18)；15 分钟原地重启失败即走三档灾备：**一档**跨 AZ 按量拉起 `gn8is` 挂每日 **200GB 模型快照**（或同区 OSS 内网镜像回拉，RTO <= 30m，**按量溢价约 320–420 元/天**从预备金出）；**二档**跨 AZ L20 缺货则按量拉 `gn7i`（A10 24GB 32C188G，**按量溢价约 150–190 元/天**）[[1]](#ref-1) 启动代码库预置 **`docker-compose.a10-dr.yml`**（`awq_marlin` + `Qwen3-14B-AWQ` + BGE 下沉 32C CPU）维持有损辅助 [[4]](#ref-4)[[5]](#ref-5)；**三档**维持无 AI 规则+全文运行。 | 运维/DevOps |
| **2. `14B-FP8` 复杂排障归纳质量不达标** | `IF` 黄金集或首月运行 L2 摘要研发不满意率 > 20%，或分类准确率 < 85% | `THEN` **严禁单卡 48GB L20 并跑 `14B-FP8` 与 `32B-AWQ`（物理互斥必 OOM）[[5]](#ref-5)**。**第一步（3 天）**：改两步法 Prompt（先确定性日志聚类去重 -> 窄上下文抽取）、收紧 XGrammar 枚举并补原子卡片；**第二步**：两轮优化仍不达标则按量拉临时 `gn8is` 压测 48h，评估**整卡单模型切换**至 `Qwen3-32B-AWQ`（必要时 `Infinity` BGE 下沉 CPU [[5]](#ref-5)），仅确认午高峰未击穿 10s 红线 [[27]](#ref-27)[[31]](#ref-31) 方维护窗替换。 | 全栈/AI 应用工程师 |
| **3. PG 多角色 RLS、哈希链、连接池或全表扫描异常** | `IF` 巡检现表未启 `FORCE RLS`、多角色策略缺失、`idle_in_transaction` 报错 > 0、连接池占用 > 80%、链头校验异常，或向量 P95 > 300ms 现 `Seq Scan` | `THEN` CI 与探针立即熔断异常路由；核验 `tenant_tx` 短事务 UoW 与 CI 静态扫描 100% 覆盖、恢复内置等值 RLS、核对 `audit_chain_heads` 串行链与 `attempt_no` 栅栏；重跑 1000:1 倾斜 `EXPLAIN (ANALYZE, BUFFERS)` 确认 **0 `Seq Scan`**，必要时调高 `hnsw.max_scan_tuples` 与 `work_mem` 并执行 `REINDEX CONCURRENTLY` [[12]](#ref-12)。 | 全栈 + 运维 |
| **4. 过时文档毒化 RAG 或发版后答复旧步骤** | `IF` 卡片单周 `Flag-It` >= 2、关联重开率 > 5%、超 90 天，或发版单命中 `affected_kb_modules` | `THEN` 经 `kb_publisher` 窄函数即刻置**标旧软锁**（$f_{\text{fresh}}=0.75$，置信度必跌破 0.85 进黄灯 CFF [[22]](#ref-22)[[28]](#ref-28)）并通知 `owner_team`；超 7 工作日未外链修订重索引则自动置 $f_{\text{fresh}}=0.0$ 从 RAG 下线，阻断翻转 Qwen 75% 回答的过时毒化 [[22]](#ref-22)[[43]](#ref-43)。 | 客服主管 + 模块研发 |
| **5. 坐席盲发、刷速度或弃用侧边栏** | `IF` 连续 7 天重开率 > 5%，或零编辑发送 > 70% 伴 CSAT < 85%，或采纳率 < 30% | `THEN` 重开/盲发超标立即上调绿灯置信度门槛（0.85 -> 0.92）扩大黄灯核验并做非惩罚回放辅导 [[28]](#ref-28)[[29]](#ref-29)；采纳率过低则排查 TTFT > 1s/整篇 > 10s [[27]](#ref-27) 与 Top-10/Top 20% 卡片缺口 [[42]](#ref-42)。 | 客服主管 |
| **6. 跨部门私聊绕道或滥用 P0 `break-glass`** | `IF` 抽查每周私聊派活 >= 3 起，或月度 P0 放行非真实 P0 > 15% | `THEN` 研发统一回复 `#triage-l2` 链接“无单不排” [[40]](#ref-40)；对频繁误触发者收回免 DoR 放行权改为客服主管二次确认，未 24h 补录模板 PIR 纳入双周复盘通报 [[41]](#ref-41)。 | 工程经理 + 客服主管 |
| **7. DMZ 单节点宕机或流式反代缓冲异常** | `IF` 单台 `1C2G` DMZ 节点健康检查连续 3 次失败（>15s），或 SSE 首字延迟异常突增 > 2s | `THEN` 双 AZ 公网入口自动摘除故障节点，30 秒内将入向 Webhook/侧边栏与出向 Squid/Envoy 全部平滑切流至另一 AZ 存活 DMZ 节点；核查反代 `proxy_buffering off` / `X-Accel-Buffering: no` 与应用节点 `NO_PROXY` 白名单，15 分钟内由运维重建故障节点恢复双活冗余。 | 运维/DevOps |
| **8. 浏览器 LNA/弹窗策略或出口 IP 变动致侧边栏失联** | `IF` 侧边栏接口报 `403` / `Failed to fetch` / OIDC 回调拦截或网络阻断率 > 1% | `THEN` ① 主路径下 15 分钟核验办公网出口 IP 变动并热更双 DMZ 安全组、证书链与 `event.origin` 白名单；② 纯私网路径遭 Chrome 142/Edge LNA 阻断时，2 小时内经 MDM 核验重推 `LocalNetworkAccessAllowedForUrls`（**确认填发起请求的公网 SaaS 源站域名而非内网 AI 域名**）[[36]](#ref-36)[[44]](#ref-44)；③ 极端异常 5 分钟切至独立内网伴随面板兜底。 | 运维/DevOps |
| **9. 隐性云费用击穿 12 万账本一红线** | `IF` **档位一（首月目录月付试错期，拆项监控防误告警）**：首月 GPU 月付 **> 6,929 元** 或非包年按量增量 **> 640 元/月**；或 **档位二（稳态期）**：额外按量支出 **> 640 元/月** 或累计预备金消耗 **> 50%（4,637 元）** | `THEN` 立即运维财务联审：清理闲置按量压测机与过期快照、核查双 DMZ 异常出向流量；W4 末谈成折扣按 `D-1` 签 1 年包年，未谈成折扣则续按月付不强签 13 月；若无存量 KMS 实例则改离线非对称签名释放 480 元/年额度，死守全年 <= 120,000 元红线 [[1]](#ref-1)[[34]](#ref-34)。 | 运维 + 研发负责人 |

---

<a id="sec-6"></a>
## 6. 默认假设与待拍板清单

<a id="sec-6-1"></a>
### 表 6-1：核心基线假设（R0-1 至 R0-4）与调节杠杆

| 编号 | 锁定假设 | 偏离阈值与影响 | 调节杠杆 |
| :--- | :--- | :--- | :--- |
| **R0-1** | **业务体量**：300–800 B2B 客户，日均 150–400 单（40%–55% 咨询、30% 查日志、15%–25% 升级），客服 4–8 人、研发 30–35 人。 | 日均超 **1,500–2,000 单**或并发持续 > 16 路时，单卡 L20 延迟破 10s [[27]](#ref-27)。 | Phase 2 扩第 2 台 `gn8is`（+6–8 万/年）或前置 CPU 意图小模型分流 50% 负载。 |
| **R0-2** | **实施人力**：8 周 1.0 全栈 + 0.5 运维，无专职算法、不做微调。 | 全栈投入 < 80% 时，上线顺延 2–4 周。 | 书面豁免常规迭代并纳入免打断；0.5 运维缺位采购云原厂运维包。 |
| **R0-3** | **双账本边界**：账本一（<= 12 万/年）覆全外部支出；账本二显性计建造成本与运维抽检人力（业务冷启动机会成本单列备查）。 | ① 落地本地机房因采买（3–6 周）与 RMA 击穿 8 周 [[3]](#ref-3)；② 研发支持占比本就 **< 8%** 则无正向 ROI。 | 坚守云 VPC；若研发支持已 < 8% 则停购 GPU，零成本推行人工 DoR 与值班盾。 |
| **R0-4** | **8 周 MVP 范围**：1 条主力渠道 + 入库纯文本脱敏分流 + L1 HITL 流式终判 + L2 强 DoR；重型模块入 Phase 2。 | 临时塞入多渠道、OCR 或 BI 致工时溢出 > 140%。 | 严守 4.1 节人日表与 4.3 节隔离池，加需求须等量置换或顺延。 |
| **E-1** | **单价与接口前提**：研发 35–45 万/年、客服 12–15 万/年；工单支持 Webhook，日志支持按 `tenant_id` 只读查。 | W1 契约核验若日志未埋点 `tenant_id` 或工单无侧边栏点将影响集成。 | Gate 1 按 `trace_id` 过渡放行并由业务网关 W2–W3 补 `X-Tenant-ID` 埋点；无侧边栏用独立伴随面板。 |

<a id="sec-6-2"></a>
### 表 6-2：管理层上线前待拍板决策清单

| 序号 | 待拍板事项 | 推荐选项 | 备选选项 | 决策人 | 截止日 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **D-1** | **云厂商与 GPU 锁价** | 复用主云（优先阿里云 VPC），`gn8is` 首月月付 `6,929 元` [[1]](#ref-1) 过 Gate 1–2，W4 末谈成 7–8 折再签 1 年包年（未谈成则续按月付不强签 13 月，首年现金严格 <= 12 万）。 | 腾讯云独享 L20（6,900–7,500 元/月同档）[[2]](#ref-2)，或直接签 1 年包年。 | CTO / 财务 | **W1 第 3 天** |
| **D-2** | **主力渠道与 L1 接入** | 锁占单 >= 60% 主力渠道；**原生侧边栏 / MV3 插件 + 双 AZ 受控 HTTPS DMZ + 弹窗 `window.open` OIDC / `chrome.identity`**（免 LNA 弹窗 [[36]](#ref-36)）。 | 纯私网直连须全员 MDM 于 W2 前推 `LocalNetworkAccessAllowedForUrls`（**填公网 SaaS 源站域名**）[[44]](#ref-44)；无扩展点用独立伴随面板。 | 客服主管 + 运维 | **W1 第 3 天** |
| **D-3a** | **跨 VPC 日志只读授权** | 批复生产日志只读账号与同地域 VPC Peering / PrivateLink 链路，保障 W1–W2 日志字段契约核验落地。 | 若日志尚未埋点 `tenant_id`，同步批复 W2–W3 业务网关补 `X-Tenant-ID`（Gate 1 先以 `trace_id` 过渡放行）。 | CTO / 生产运维 | **W1 第 3 天** |
| **D-3b** | **“值班盾”与冷启动受保护工时** | 敲定 6–7 人 1 周轮值池及 **1:1 调休补偿**（0 新增现金）、工程经理 L2 仲裁、W5 私聊禁令 [[40]](#ref-40)，并书面签发**业务侧 W1–W6 冷启动受保护工时**（保障 W4 交 40–60 篇、W6 补齐 80–120 篇）。 | 初期 2 组双人轮值试跑 1 月；如加现金津贴单列部门管理预算。 | CTO / 工程经理 / 客服主管 | **W2 第 5 天** |
| **D-4** | **红灯词典、分前缀 `ObjectWorm` 与 KMS 复用** | 锁退款/SLA 赔偿/数据删改/法务强制**输入+输出红灯禁草稿** [[15]](#ref-15)[[28]](#ref-28)；审计桶用分前缀 OSS `ObjectWorm` COMPLIANCE（`standard-180d/` + `enterprise-3y/`）[[16]](#ref-16)[[46]](#ref-46)，**仅 Gate 4 切正式合规生产桶后不可逆终锁**；核验复用主账号存量 KMS 实例（无存量则改离线受控非对称密钥签名+OSS 校验并经法务确认，绝不击穿预算）。 | 全量统一 3 年保留（**按年增 500GB 计，3 年滚动累计至 1.5TB，年存储费 720–2,160 元**在账本一预备金余量内 [[34]](#ref-34)[[46]](#ref-46)）。 | 法务 / 客户成功 / 运维 | **W2 第 3 天** |
| **D-5** | **护栏考核与发版标旧** | 废止个人发文配额 KPI [[24]](#ref-24)，锁**重开率 < 5%、FCR > 70%、CSAT > 85%** 与免手工研发支持占比 **< 10%** [[20]](#ref-20)[[29]](#ref-29)；CI 发版单增 `affected_kb_modules` 必填联动标旧 [[22]](#ref-22)。 | 上线前 60 天为观测校准期，仅团队周报复盘暂不挂钩个人奖金。 | 客服主管 + 工程经理 / HRBP | **W4 第 5 天** |

<!-- COUNCIL-LOOP:REFS:START -->
---

<a id="sec-refs"></a>
## 参考证据索引（Evidence Bank，共 46 条）

- <a id="ref-1"></a>**[1]** 阿里云 VPC 独享 GPU 实例参考包月价：gn7i（A10 24GB，32C188G）约 3,203.99 元/月起（年化约 3.84 万元）；gn8is（L20 48GB，8C64G）约 6,929.25 元/月起（不计折扣年化约 8.32 万元，ESSD 云盘与带宽另计），12 万元/年红线下可稳妥容纳单卡 L20 并留出约 3.68 万元/年以上余量，但双卡 L20 将击穿红线。 — [阿里云 GPU 云服务器（EGS）gn7i / gn8is 实例规格与包月参考价](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFcsSqcBDAqUAxrpJP1WAaVYB9m1aY9_wwMbBYdwrtkSrHD4ukBqS6KYZGfM7TYfXlnRTB8IYs2SuOMa416pX42hTFfHuO0N0khEt5oCoYcczBo-NyB8TFMn2-qN6QUuVkH) [↩](#cite-1)
- <a id="ref-2"></a>**[2]** 腾讯云 GPU 体系下，NVIDIA A10 24GB 单卡包月参考约 1,200–3,200 元/月（PNV4.7XLARGE116 目录价约 5,644 元/月），NVIDIA L20 48GB（8C64G）包月参考约 6,900–7,500 元/月，与阿里云定价带高度一致，L40S 48GB 处于万元/月以上档位。 — [腾讯云 GPU 云服务器（A10 / L20 / L40S）选型与包月价格参考](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEbmO427MJB3M8h6pWRV7-2fEYtTTEN-ZfqZNGcGek6a9ypUhTf7G7NCLtbW49j3yRfkhstsUNYSgXN6Y3qhleIGGsuOU1R3CwPCAMIJ7xPOf0hCKC63mE1n_P2w5s1tKD2hypZPVLAS7GOEXsN6W2W4fDssXpzm65Npf2axgctSjV9Cgg=) [↩](#cite-2)
- <a id="ref-3"></a>**[3]** 自购 GPU 托管存在高昂物理电力与合规边界：高电机柜月租 5,000–9,000 元/月（单台 4U 托管+电费 3–5 万元/年），叠加单卡 L20 整机 2.5–3.5 万元首年并不低于云包年；且 NVIDIA GeForce EULA 明确规定 'No Datacenter Deployment'，RTX 4090D 用于机房生产存在明确授权合规风险。 — [NVIDIA GeForce Software EULA Datacenter Deployment Restriction Analysis](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQElhWv_nwFrFQ3t93GyuePdwk-QjI88zwZrIAI6mDyTXXKBmMO5q6-6SnaF4IfhlfW7-z2ANlscky9RfF2GPsjOIswXYO7h9HCJdmIKGrwOnOJvw_X4VTk0CIMnbxBy6oYxwUlvcK-xPX90xeStZZQXdP-juQ2KEmroF69ZPT09IjpT6LCXJGwCtZYj-jjrLtIBjbTH6w==) [↩](#cite-3)
- <a id="ref-4"></a>**[4]** vLLM 官方 FP8 量化执行严格区分计算能力（CC）：Ada Lovelace（CC 8.9，如 NVIDIA L20 48GB / 864 GB/s）具备原生 FP8 Tensor Core 与 FP8 KV Cache 硬件加速；Ampere（CC 8.6，如 A10 24GB / 600 GB/s）无原生 FP8 算子，加载 FP8 权重回退 Marlin W8A16 动态反量化且强开 FP8 KV 会引入反量化延迟惩罚。 — [vLLM Official Documentation — FP8 Quantization & Compute Capability Support](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHeZu9_kV29CYgvKWC-3WbjYaQgmGJWpz3VzdAE007MzUM9MCs_ofqrVD1uSid7O0uevmpQzpZC5ER3N2Zn65Qc3za8k3M09r4FkRXFL9ROxGDHsp_qNGTMMKZ1h0pp-ES_PzsUNe4eXeMgb3q_tkvy6dc3EmBfeeg_2I9E3r8=) [↩](#cite-4)
- <a id="ref-5"></a>**[5]** Qwen2.5-32B 与 Qwen3-32B（64层/8 GQA KV Heads）FP16 KV Cache 为 256 KiB/token（8K 占 2.0 GiB、16K 占 4.0 GiB，L20 FP8 KV 减半），Qwen3-14B 为 160 KiB/token；叠加 BAAI/bge-m3 与 bge-reranker-v2-m3（双模型运行时占 4–8 GB），24GB A10 混部仅可跑 14B AWQ，48GB L20 混部 BGE 后稳跑 32B AWQ（~18–20 GB）或 14B FP8（~15–16 GB），若跑 32B FP8（~33–34 GB）则须将 BGE 下沉至 CPU。 — [Qwen2.5-32B & Qwen3-32B KV Cache Architecture & Per-Token Memory Footprint](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHvDEDNx7H7g_m9-lHc_otgBaEP8Y3MnNmaYl21IHMq6ej00G_0M2zPsdD0-Ba4gVMdL3naZqPhgw4BfWE3XwDhy3jJei6rma2qALwIy3IB8wIJjJs_PfEeZYB7uHL83OAhmpd4wOE=) [↩](#cite-5)
- <a id="ref-6"></a>**[6]** C++ 语法引擎 XGrammar 被 vLLM 与 SGLang 共同采纳为结构化输出主力后端，在 JSON Schema 约束解码上较传统后端提速最高达 3.5 倍、复杂 CFG 提速超 10 倍，JSON 合规率达 96%–99%+ 且几乎无 CPU-GPU 同步停顿。 — [MLC XGrammar — Structured Generation Engine Benchmark vs Legacy Backends](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG-mBYpEPQq50AZuIKVAhtWCm73vd-eQFCdaNH3VPQMQxfCCFm0wDAwknLOKF-idKzO6Lhtaaei8XPRkt2VZLoDdEYxj01bnoMpyGsRcq8tSA7jpnIcKAZ6ohWj0_yQafAiQHOFqccqYrnQ6W8Joe6qyEEVbtoGoC1ZSSe5YXyGcv3aUjMfsyOFlerUx4mTSEYagF08hTf_AxgKipFrIQ==) [↩](#cite-6)
- <a id="ref-7"></a>**[7]** Dify（修改版 Apache 2.0）与 FastGPT（Apache 2.0 + 商业条款）禁止未经授权多租户 SaaS 及去除官方前端 LOGO/版权，n8n（SUL）禁止托管转售与白标嵌入，三者企业 SSO（SAML/OIDC）与细粒度 RBAC 均锁定在商业付费版。 — [Dify Modified Apache 2.0 License, Multi-Tenant & Copyright/Logo Restrictions](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFD3Hti1Fl20gJO5v08dKOLs2p9sd683w5IjzC6CQGXp2fVUtvUTmYRqP8UfypQQDHLo8_BgLKrgVGTxqFAn5swJ2IfLzlo3o_b-YcQc3lfGDBUgwKkVipVKuqsZ_COI4amA6mualU=) [↩](#cite-7)
- <a id="ref-8"></a>**[8]** Langfuse 核心为 MIT 且开源版含标准 SSO 与组织级 RBAC，但项目级细粒度 RBAC、审计日志（Audit Logs）与 SCIM 须购买 Enterprise License Key；且 Langfuse v3 引入 ClickHouse 后标准部署膨胀至 6 容器 4 类有状态中间件，生产建议 8–16 GB RAM。 — [Langfuse v3 Self-Hosted Docker Compose Stack (ClickHouse/Postgres/Redis/MinIO)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFOQDlxNwPlrPN4_T2SmiGWU-jP64SgujdHgQ2Ou_dGsyBiMu5_IEsDVUwi2QJfnhX6nTFCNZBTaz__IGx91QrxEWOIBUVF3zIcv5f25Q-wEwqu1SwCerzBQ-vhc5AAqWj5uhIAjQXvhE3bz04x9Xc__Q==) [↩](#cite-8)
- <a id="ref-9"></a>**[9]** RAGFlow 依赖 ES+MySQL+MinIO+Redis+NATS（≥16 GB RAM 且调 vm.max_map_count）、Dify 需 10 容器（推荐 16 GB RAM）、FastGPT 需 MongoDB+PG+Redis；对比极简自研 FastAPI + 单一 PostgreSQL（pgvector HNSW），10 万条 1024 维 HNSW 索引仅占 ~400–450 MB（halfvec 减半且召回损失 <1%），在 2–4 GB RAM 单库即可亚毫秒热检索。 — [PostgreSQL pgvector HNSW Memory & Storage Sizing for 1024-Dimension Vectors](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHORXcmWThrnJ9ds9ZAU2ooUJ4Hz3rKn0KCj7LgRXvJCwmmk6szE_dS9LQ1ee5TtN-z4K2Ev9o65wPnHaF2mqWpIP3muVSv2OUJx-Fom5qjmdbtziNfb81PEENdydM-aURi_ZCBmJkRSlv7D3ckYAs8fQ9uCTnpoA==) [↩](#cite-9)
- <a id="ref-10"></a>**[10]** vLLM 在 0.14.1 之前存在预认证远程代码执行漏洞 CVE-2026-22778（CVSS 9.8），叠加 CVE-2026-22807（动态模块 RCE）与 CVE-2026-24779（MediaConnector SSRF），生产必须锁定 vLLM >= 0.14.1 且禁止公网裸露端口；同期 Dify/n8n/RAGFlow/FastGPT/Ollama 均多发高危 SSRF/RCE。 — [Orca Security - vLLM CVE-2026-22778 Pre-Authenticated RCE Advisory](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE3UlXPQ6-AdaKDtvZR_JYd4tccI04hbbC5fb2rWQsMLBNYZr98SDw6ihhzRLNxPieJiQ1d3lUC5tGAYAxoPmihpRNRi4rblwA_pUz9dmzHDM_yn5PsCn9laFmK_QI8zeNA_08mDqdvoO8KmNKsHgco0zZViRyDhfpS94qYE8GD1Q==) [↩](#cite-10)
- <a id="ref-11"></a>**[11]** 纯内网/气隙离线 VPC 部署 vLLM 必须同时配置 HF_HUB_OFFLINE=1、VLLM_NO_USAGE_STATS=1、DO_NOT_TRACK=1 并指向本地挂载模型目录，结合容器 internal: true 彻底杜绝隐蔽遥测外联与离线启动挂起。 — [vLLM Official Documentation - Offline Mode and Disabling Telemetry](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQExumN7s0vSrT_Vox2zQxLLecdC0NWDjRl7KG9RF5EYJmiDdqSRmBo2fxhXW3UceJLlorgUG6lTfxMkKdsstof1E442kvwai7aoW2ZVqLQYk_lgQmU1o9KdQtx3m7F-KKAIsVX18loiH84_ve-D3688IEZOACm1Gq3yxMW3lfgl) [↩](#cite-11)
- <a id="ref-12"></a>**[12]** PostgreSQL 多租户向量检索须以非表所有者且无 BYPASSRLS 权限角色连接，对表启用 FORCE ROW LEVEL SECURITY 配合事务内 SET LOCAL app.tenant_id，并升级至 pgvector 0.8.0 开启 hnsw.iterative_scan = 'relaxed_order'（默认 max_scan_tuples=20000）防止小租户先搜后滤召回归零。 — [iMasters - Multi-Tenant Vector Search with pgvector 0.8.0 Iterative Scans and RLS](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFh-0qA3RmsMjxWju2hDWUw5cK80BnH0DlmBvcL3FXYL1J_yReFJdaib91uJ8KFRifLymRNwxNZL6FJsSdOTMO_oJEzShHDwneXPianVg0kA8W0V8J8uRnBDtCO55VYN-PHYToaoS_TdPMGKT0vH7EfGb6gCwUPanoarhlROx4iif9SbYRazIImuV-twDsjXmkkSJ6T_l6XMXlCYZcJTxX_-4Gl) [↩](#cite-12)
- <a id="ref-13"></a>**[13]** Qdrant 单集合多租户需配置 hnsw_config: { m: 0, payload_m: 16 } 与 v1.11.0+ is_tenant: true 索引构建按租户隔离的 HNSW 子图，但 m=0 禁止无租户过滤全局查询（意味着跨“公共文档 + 租户专属文档”联合查询需额外拆库或两次查询合并）。 — [Qdrant Official Documentation - Multitenancy Configuration (m=0, payload_m, is_tenant)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEtDsnvtOrSgd_J54mMHSlkjgI18qi0VISTgy2JAY2sRwfhbV0XLsBzTmwOvOrm_DbMSzxhspdrYHV64sWwA3KiLQiGYBXlFZ9qLUvR7H4ol0GAzpKXTJEg48DbJ54kGxwiLmRVyGOVhPebbcEF5tsaPrzadGdM4mbFttFh) [↩](#cite-13)
- <a id="ref-14"></a>**[14]** OWASP Top 10 for LLM Applications (2025) 将提示词注入（LLM01）列为头号风险，明确防御间接注入不可仅靠 Prompt，必须落实外部非可信内容标签隔离、最小权限与代码侧确定性控制、高危动作人工审批（HITL）及输出 Schema 校验。 — [OWASP GenAI Security Project - LLM01:2025 Prompt Injection Mitigation](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEMYueVR6C3hNKlzvmCK2VhHrs_2Z2AntkjRr86A_z_PLDawEWkkmGqiruFhT_KCLdYaPlLGDiGzOKwk2JuDl3y2M2RE1gKyXn1tLFNl4ShsW4zN288oCRh2xIjTKz98t6-gO_0PU3qxXUpb6YA) [↩](#cite-14)
- <a id="ref-15"></a>**[15]** Moffatt v. Air Canada（2024 BCCRT 149）确立企业必须为官网 AI 客服虚构退款政策承担过失不实陈述法律赔偿责任，正式驳回“聊天机器人系独立责任主体”及“用户应自行核对条款”抗辩，直接佐证 B2B 严禁无审核自动外发。 — [Moffatt v. Air Canada (2024 BCCRT 149) - Case Summary](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFLqlEBfxOEJqAw5zNY4CTUnnGE5jfaVnmYfWzxgoGm-0GpKCjx-fJ6QwXFjAoCf3mJmFbgKPyop8SQDmaUQtuTl5rrLkOAzoKDIQD5jcG1a1_Qh_zuspY-whprMi1_-RhzYMlXZ4TVVg==) [↩](#cite-15)
- <a id="ref-16"></a>**[16]** 《中华人民共和国网络安全法》第二十一条第三项及等保 2.0（GB/T 22239-2019）强制要求网络运营者留存网络运行与安全审计日志不少于六个月（180 天）并具备防篡改保护（《网络数据安全管理条例》在委托/对外提供场景更提出 3 年留存要求）。 — [中央网信办 - 《中华人民共和国网络安全法》第二十一条](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQECDHAPDDdBDh9HUdcF1SIOSi4Wnd1dzPlom9B3VMRU_lmJ7CIxUdAR9-891RkZK1hzBczN8k_KuR_e_HByF4ITR3w9F7oSaZGQ1jlne2980MZy23H3D4RRGbFnxGEwXwy6MnPVLuhvIM4=) [↩](#cite-16)
- <a id="ref-17"></a>**[17]** PostgreSQL 官方文档确认 SELECT ... FOR UPDATE SKIP LOCKED 直接跳过已锁定行，消除多 Worker 并发争抢队列任务的锁阻塞，结合短事务 locked_at 租约超时回收与幂等账本表可实现零丢单事务队列。 — [PostgreSQL Official Documentation - Explicit Locking and SKIP LOCKED](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHKyO48SfjgJovcAzp-ct-RjHPKv2iNU3IgKGSmxw2uCOwlpyiA2kqh7u0-FZpoc4uc6CDQgzXYHePqLtYbPLwP9yHls9nS33emzpmhg_ShWpeR6efRevCbv-cKzP7TjwWyABMCZZfigUYvFmFF) [↩](#cite-17)
- <a id="ref-18"></a>**[18]** vLLM 官方显存调优文档指出，--gpu-memory-utilization（默认 0.9）控制权重、激活与 KV Cache 显存上限，并发场景须结合 --enable-chunked-prefill、适当下调显存占比（0.80–0.85）及收紧 --max-num-seqs / --max-model-len 留出峰值余量防 CUDA OOM。 — [vLLM Official Documentation - Optimization and Memory Utilization Tuning](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHbHwMwePJPqQ8tAzuhCmn8flooZU1P5LMDzpYuLp8evB0CvNvoGjQivYMvFd4x3_lldH1PdlhmN8o06dMRRsGccyG1w98CMu10lcL8QGRiNKGutasW4YTPk--ipFetpLe0WmOmq_L-NBq05K7tNcuD) [↩](#cite-18)
- <a id="ref-19"></a>**[19]** UC Irvine 教授 Gloria Mark 等人（ACM CHI 2008）实证指出，知识工作者被打断后平均需 23 分 15 秒才能恢复原任务同等专注度，且强行加速补进度会显著推高压力、挫败感与心智负荷。 — [The Cost of Interrupted Work: More Speed and Stress (Gloria Mark et al., ACM CHI 2008)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHWj1mnnZGeEf1-u1lDctDLrYqkvEoAF-H5JDuzRtSAkz2G41OLhdjrq-Hi4Qu79XdaqWWbPSNew5ikis2njUQSXKj_NXF9b-Rybc8msKaT8VWNsYp4ixm39uTp84Q4mQ==) [↩](#cite-19)
- <a id="ref-20"></a>**[20]** B2B SaaS 支持升级基准显示，诊断上下文收集（查日志、问复现步骤、定位租户环境）占研发处理升级工单总耗时的 50%–70%；健康团队研发支持占比应 <10%，中断救火型团队常吞噬 20%–30%+ 冲刺产能。 — [B2B SaaS Support Escalations and Engineering Troubleshooting Time Benchmarks (BarkoLabs)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHWg4rpkGUlcOqeEuLz3XjPE26QRe0w_t3anMxLZo51M_mD1FE-JXw2Jtghs1O1idWtoqvEtgi4kEKet7SgW2KfBtF8cs2kk7kFMRQZCVCTffePcNkVpdh51PuWTDdpo16mjCHeefs3bLer1HakYIPEbpmy525VOLFNCb04mmPl) [↩](#cite-20)
- <a id="ref-21"></a>**[21]** SRE 与技术支持引入自动化诊断快照与分诊门禁的行业基准显示，平均分诊耗时（MTTI）可从 15–25 分钟降至 1–3 分钟（降幅 ~80%），MTTR 降 60%–70%，无效高层级研发升级减少 40%–50%（模型案例降 41%）。 — [Automated Diagnostics and Diagnostic Snapshots Benchmarks (AgentHanks)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFrnYE9gj5zEIzO06WO4WyRUrlGVZMaY_VkTBryaTCyjI6RqdUsAS2DerVvRFnoAeF8jFEkhM68xptnEtDUaL4BmuYPUxut9aFJvJX0kwtCva3ONFtkYRGCp1rHfGwioZOtP3l6vdCaFUgQ-fdRAtobJ10=) [↩](#cite-21)
- <a id="ref-22"></a>**[22]** arXiv 论文《Stale-Document Poisoning》基于四大领域 317 例知识逆转实证证实：加入显式遵循文档指令后，过时检索翻转 Llama 66%、Qwen 75% 的正确回答（全范围 17%–91%），纯时效重排器仅缓解 4.6–10.0 个百分点，必须显式标注文档失效期并淘汰旧稿。 — [Stale-Document Poisoning: When Outdated Retrieval Overrides Correct Model Answers (arXiv)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGYKOZl3IzXuRFU_iKLHoS2fHZZEureXboATsQ9fPqIWnF3Hm51fsMuo-d-7EUCpqRSZY-9TIE8qpSJPpO96MC8DE1JnP_tPblb0kGtWa9O3v-tESQpHg==) [↩](#cite-22)
- <a id="ref-23"></a>**[23]** Consortium for Service Innovation 官方 KCS（Knowledge-Centered Service）基准显示，推行需求驱动双循环运营通常实现工单解决耗时（TTR）改善 50%–60%、首次解决率（FCR）提升 30%–50%、新人达标时间缩短 70%。 — [KCS Benefits and Operational Outcomes (Consortium for Service Innovation)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFhdCAEmDZOl5ifqGsdCUtMtrFzpjBI-PB5xrlXqpvipbsOYRjLOdJpuc-xb2B2bPf070PEuP5XY51vzLsD36a9VF6JBYU8r_ylhHffa6Fdb0QRZEgL6B15ePPVNJDTSIqjkc28KfA43czYlhMm_SD5NCXB0XyyH2T2vMj8pW_nSsEUZJjoH1H5ZWI=) [↩](#cite-23)
- <a id="ref-24"></a>**[24]** KCS 治理指南（Yosemite Analogy）明确警告严禁对发文/修改/关联数量设硬性配额，否则会迅速诱发员工刷指标制造垃圾重复文章毒化知识库，应改用非惩罚性内容标准检查清单做抽检教练辅导。 — [KCS Measurement Principles: Avoiding Quotas and Gaming the System (Consortium for Service Innovation)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGBsK3KMJe3Asij1DKjtvUKrhCljDhqNEB5ihqyokihjTh3D6ziVk6Vx7Btk-XTHDMoJwMuNLc0lSkuyvYaD3BSH-KERipQb3ppm1HSBj_md-ME5dWuqNN6__LFD9CmddVicqc7mMXT0_iD_6lYQEs9pVWVzaqLFST8DuLL1kLceejK67qMXeLxB5b6NWiOiQ150pdsZ04aCudarHWfueDyJdZMq1w6UdIVr3EfRcnnB7gGFC1cGG8t6-mHIPtn9LRNKsFEBgmrUg==) [↩](#cite-24)
- <a id="ref-25"></a>**[25]** HBR 对《财富》500 强员工的追踪实证发现，孤立工具栈导致员工日均跨应用/网页切换约 1,200 次，印证 AI Copilot 必须无缝内嵌客服单屏工作台以消除切窗摩擦。 — [How Much Time and Energy Do We Waste Toggling Between Applications? (Harvard Business Review)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE9BM67H6xaGTx3jZ4TrzlEXAA6Uaz23Doslo0_4evaF76BST6wY80WHB6CWm69phOGhq8ODEpLUoV_0treAdj_FHd0nh_UI5vFVjW10oKGcQxZLP5_mzTw-YmbGxj6wdaCAtyuYw==) [↩](#cite-25)
- <a id="ref-26"></a>**[26]** Brynjolfsson、Li 与 Raymond（QJE 2025 / NBER）实证证实，生成式 AI 客服助手使每小时解决工单量平均提升 14%–15%，其中新手坐席提效高达 34%（通过隐性扩散头部专家最佳实践），而资深坐席提速微弱。 — [Generative AI at Work (Brynjolfsson, Li & Raymond, QJE 2025 / NBER)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEzovjPYF2dbxk_KoU-awtLV7HXvd05t0_EDH5D10zk7Zsp9Cuiq8Fdc6A0Hy9FPaaNkg9h80sYpvoLILO-JN-Xjfj4aFCUUdt7XYq7pnxiSbglBRQH8CtG) [↩](#cite-26)
- <a id="ref-27"></a>**[27]** Nielsen Norman Group（NN/g）交互延迟三阈值：0.1s 瞬时感、1.0s 思维流不中断上限、10s 注意力极限；超过 1s 必须提供流式输出/进度反馈，超过 10s 用户注意力转移并倾向弃用工具。 — [Response Times: The 3 Important Limits (Nielsen Norman Group)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFWZ1V3iIRq-waCVsKkf6K8F7rGzNQgovZE5J49JV9i_yqEfNpSdUdhgGo3lNP9Uy47yGUqhqhYEK0kWNp9Q1LYldgx2BaEhXpPMGs7zOw_mvlR7-hjA4tMtPl0oQgMb1XifteFXNEoK8ubEYLXEwepMcCHIc4qEVVF) [↩](#cite-27)
- <a id="ref-28"></a>**[28]** Buçinca 等人（ACM CSCW 2021）证实传统被动解释（XAI）无法抑制人类自动化盲从，认知强迫函数（CFF）可显著压降对错误 AI 建议的过度依赖，但强摩擦设计会拉低主观满意度，故应按风险/低置信分级触发轻量 CFF。 — [To Trust or to Think: Cognitive Forcing Functions Can Reduce Overreliance on AI (ACM CSCW 2021)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGBwj4ERMgE2hNLUaVQ7lNnQcpWhEy_F7-x4747Yb5MikXjF4PynRCQd7IrhyDSHhYG41Mmgt2KkIy04oeml9Nn8CGA7NeopbZkJ85fJmTPHjIaaMePNw==) [↩](#cite-28)
- <a id="ref-29"></a>**[29]** Atlassian / MetricNet 服务台行业基准将工单重开率（Reopen Rate）< 5%（伴随 FCR > 70%、CSAT > 85%）划为高绩效门槛；重开率攀升超 5% 警示坐席刷速度过早关单或研发升级断层。 — [Service Desk Reopen Rate, FCR, and CSAT Benchmarks (Atlassian / MetricNet)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF333R4-Kzl4mgXPZXaRsJ__v3JErSSvmv9Z2nZmgq3DDOXy2ZBvvWDHs1dPaj_0maZgvATnur4AwP8lyms9U_DU3WuzGZHNvAQfvfKst_Z02H3FzZeVEqLQzNCWl8e2tsFqyXAIumXaxADC2Zt4iN_hJpJoxO15a7xQdcjomx5bbsSaeWHS9pdgiIRh_d5sEUmM2HZzVNtXgXuy-HA0lyA0SNEDdaw2X1P9bF7W7H9bTtmf8Pf-27UHhtE) [↩](#cite-29)
- <a id="ref-30"></a>**[30]** Docling Technical Report（arXiv:2408.09869）在 225 页关 OCR 基准中实测：纯 CPU 4 线程 docling-parse 约 3.1 秒/页（若 CPU 开 216 DPI EasyOCR 则额外增超 30 秒/页不可同步）；MarkItDown/PyMuPDF 遇扫描件静默返空，MinerU 需 ≥16–32GB RAM。 — [Docling Technical Report (arXiv:2408.09869) — ResearchGate](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE-79juEqEkY8orUm20uHga-6iMgKHhv8WoxeNHhGWwfOgXHJSl5GRdEyW6DFQlP3TT9HA_oigU3X7mn8XN1grbAZdDmFrI9tw1DRbi8JLL1RaO3dWHmqGPfw-6O6qxT3jqWguOiAi2CP4Pi9LAo-avcdnPeVcUDV6pkMpqN8hSbWM=) [↩](#cite-30)
- <a id="ref-31"></a>**[31]** 单卡 NVIDIA L20 运行 Qwen3-32B（vLLM）低并发单流解码吞吐实测仅约 13–14 tokens/s，扩展至双卡 2×L20 张量并行也仅约 20–21 tokens/s，直接印证单卡 L20 实时交互应优先选型 Qwen3-14B-FP8 并关闭 thinking 模式（enable_thinking=False）。 — [Qwen3-32B vLLM Single/Multi-L20 Inference Throughput Benchmark (GitHub)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHe_40jHZ5aFSy5DcOp8geWsJtpZ7dX5NKLzqfRM5y0Mtb9sYDc4mtyoOo-cK4bi2vP0LoD-hooE1XmHESXEj3xXzjJz3iV14R90mU98wEUbClnDkUIJN2Rj8G0vnaptM5ip0VmbxQ=) [↩](#cite-31)
- <a id="ref-32"></a>**[32]** vLLM 自 v0.12.0 起已废弃移除旧版 guided_json 与 guided_decoding_backend 参数，统一迁移至请求级 structured_outputs={"json": ...} 与服务端参数 --structured-outputs-config.backend xgrammar（配合 vLLM >=0.14.1 规避 RCE）。 — [vLLM Official Documentation — Structured Outputs Migration & Deprecations](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG7VLtN4o_KMS32WTuloAlEM6YHEj1WDsPn3MVh_391YsTSaaPL3zRwnn8lX4S_oQgmkogSI-aVawqfb0dm9WIt3vcBw2FIZ4vMmyGiG3cs-NujbDRIWCVaHqlIx2n3czyBtuN1ug0juDIyuMqsqugtzg==) [↩](#cite-32)
- <a id="ref-33"></a>**[33]** 阿里云 RDS PostgreSQL 16 官方原生支持 pgvector（0.8.0+）、zhparser、pg_bigm 与 pg_jieba 扩展；其中三个中文分词扩展均为预加载插件，必须先在控制台 shared_preload_libraries 中添加并重启实例后再执行 CREATE EXTENSION。 — [阿里云帮助文档 — RDS PostgreSQL 16 支持的扩展插件与预加载配置](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGj0khywmRlBaAn6_9EoAj2vD5Sqe43Q-2qm0rjMjqiGmZIzLGmfVu3vO0Z8tmN_q3LHmK1jjdPjtUI6hwykvYgc0Z9IN5oecIIFCGOvfQQpU9KpmqmOPfv3_i6D4Iuu2W6IDLJll6JTAhAPelBurpbJLi40l1DsgXUP7MMmxNr61qzf6Kgb2X6I0cZOJAISql6NdRcdwNWDAtd92C-JRnyS98-Cg==) [↩](#cite-33)
- <a id="ref-34"></a>**[34]** 阿里云 RDS PostgreSQL 2核4G 高可用系列（主备双节点 + 50GB 高性能云盘）官方日常参考包年标价约 4,100–4,200 元/年（约 4,176 元/年）；阿里云 OSS 合规保留策略（WORM）无额外功能费，仅按标准存储 LRS 0.12 元/GB/月计费。 — [阿里云官网 — RDS PostgreSQL 2核4G 高可用系列参考定价](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEApzeXHzVyTVsviDhmDNM_eIZpX7JgSllga-r9LPwAHlLxtjNjyyOUzS3PJmuQb7b4cpQBVz8U3VAZMk9L3IZ5a9bcT8KwwTH943AlV0Dv_HUqMLgWIzWdctg70XirsMyKNg==) [↩](#cite-34)
- <a id="ref-35"></a>**[35]** PgBouncer 官方文档明确指出，transaction 事务连接池模式下默认不在事务结束后执行 DISCARD ALL，因此应用严禁使用会话级 SET 写入租户变量，必须在显式事务块（BEGIN...COMMIT）内执行 SET LOCAL（可辅以 server_reset_query_always = 1 兜底）。 — [PgBouncer Official Documentation — Transaction Pooling & server_reset_query](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEV4892nUZTK3bk2mcbEEu0x9b_lUuoTfosvJ5IqGnn_Mx6Sv9SGQPg5vVjr1eM0zbvSs3DipLEnhKsz6JsE33UzSe-JjhIDNf6STpUGtaImGJ3DIztVHRRrQU=) [↩](#cite-35)
- <a id="ref-36"></a>**[36]** Chrome 已搁置早期仅依赖 Access-Control-Allow-Private-Network 预检头的纯 PNA 方案，转为推行基于用户授权弹窗的 Local Network Access (LNA) 模型并于 Chrome 142 默认生效且强制 HTTPS；Edge 同步废弃旧 PNA 策略迁往 LocalNetworkAccessAllowedForUrls，因此公私网跨界直连需优先选用服务端代理中转或企业策略白名单。 — [Chrome Developers - Local Network Access (PNA to LNA Transition)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQErtywZzKGXdBcr_tGnaJJ-xU9nSCZpeiVIEgQI51HRSAMPjLTcrbkCtUiQzLCpgJsZD1rvKPv9OwElx3exDR2UTulZbhpymNGVcUHOo_6Lq9WP6-RF00wFb2XzdmTwDeK8kNZSLRXenw82Vk=) [↩](#cite-36)
- <a id="ref-37"></a>**[37]** Google RE2（Python 官方包 google-re2）采用有限自动机保证严格 O(n) 线性时间匹配，彻底消除 Python 内置 re 处理畸形长日志时的 ReDoS 灾难性回溯风险（不支持环视与反向引用，须改用无环视捕获组配合后置校验函数）。 — [Google RE2 Regular Expression Engine Repository](https://github.com/google/re2) [↩](#cite-37)
- <a id="ref-38"></a>**[38]** Gitleaks v8+ 默认规则内置阿里云 AccessKey ID 检测（LTAI + 20 位字母数字，结合 entropy=2 降误报），腾讯云永久凭证 AKID + 32 位字母数字需自定义规则扩展，配合白名单规避误杀 UUID/TraceID。 — [Gitleaks Default Rules Configuration (alibaba-access-key-id)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGtdg-NjSqtUy_m1CIWSm-oAyCpM0PIzVwEtn5cdYGxgQwI89NBl2EppNMDYv8f_8tyz_xOpKWooJ7T6AlCulUA8HTVMpzuMFb4S7S7_CLR9YBG-9pbps0LDXEnJxCOy5QVYQdVYr0c2tQKXi_aDyjwsqwBypUZhBLTcVQ=) [↩](#cite-38)
- <a id="ref-39"></a>**[39]** 中国公民身份号码 18 位严格执行 ISO 7064 MOD 11-2 校验位（前 17 位权值 [7,9,10,5,8,4,2,1,6,3,7,9,10,5,8,4,2] 模 11 映射校验码）叠加合法出生日期与行政区划前缀校验，可将 18 位订单号/流水号误脱敏率降至趋近于零。 — GB 11643-1999《公民身份号码》国家标准 *(offline standard)* [↩](#cite-39)
- <a id="ref-40"></a>**[40]** Intercom 工程实践将分散在 4–5 个团队 30+ 工程师的响应收敛为 6–7 人精干轮值池，采用 1 周标准轮值周期、透明补贴与工程经理 L2 升级防线，并强制关闭私聊统一收敛至单一分诊频道，显著降低研发打断与倦怠。 — [Intercom Engineering - How we fixed our on call process to avoid engineer burnout](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF394QnBXUSQNlIdoVPhuR6Q7Y7YrHjaawsnJKWw0vb6fFudZQ3AloUxP7nz80gjDqO08QPx6YjNaO9O9Fr_CeY3-S7U_3V3LY9F88Kv3dHVrT8oooW6LSPU3K1F8ntiWM4M-0jARa6sPQi3bCT_Mny8D3UNh4-7HtufywqnM4DLGnesV15_UtXnCsIyrS9) [↩](#cite-40)
- <a id="ref-41"></a>**[41]** P0 应急响应须坚持“前 5 分钟绝不因填单门禁阻塞 MTTA”，通过 ChatOps 一键拉起应急频道并联动自动生成/补录带 break-glass 标签的追溯工单与 AI 事后复盘时间线，兼顾止血速度与防后门审计。 — [Slack & PagerDuty Incident Response and Automated PIR Workflow](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFokB02Uk0XW8y7keYHlgNZ_ADKm-d6OoY0OoG9tS2wxgDK2Jufs1g8VfaiEhGtIsL29kTu9E7-BRJum4uv3wYQ9swOe_P5H-wtY1y_MFntbiNtJdr1Cy5bn12cL4NlVxCVMwjLzy6f_XSscMGZDZbjoQ==) [↩](#cite-41)
- <a id="ref-42"></a>**[42]** B2B SaaS 客服呈显著 80/20 幂律分布：冷启动期直接灌入脏文档拦截率仅 10%–15% 且 3 轮无解放弃率高达 74%，优先针对 Top 20% 高频主题原子化清洗并维持新鲜度后，成熟期真实工单拦截率可达 30%–45%。 — [HappySupport - B2B SaaS Ticket Deflection & Self-Service Benchmarks](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGXJERfxhh-XxhHsJWmTCNX2x_nok-AJAJEqpB7D3rmWYxKArAWhDwaEcIEX1qpXuvjRqRsDuRLJwuW5Ja5AUNp7h3Z9i0U7kQHsbEFALI6Cg8iJCBA6h0kIXPSGx9VkKQIjCkPck4G_gbLKsK16xmNC9BtjPR7VIqrJ7Zj3gatRhBEsQ==) [↩](#cite-42)
- <a id="ref-43"></a>**[43]** KCS v6 将原 AQI 更名为非惩罚性 Content Standard Checklist (CSC)，推行期每周、成熟期每月跨组随机抽检（每位评审人月耗仅数小时），依靠“复用即评审”与 Flag-It / Fix-It 实时纠偏替代低效全量定时删文。 — [Consortium for Service Innovation - KCS v6 Content Standard Checklist & Knowledge Sampling](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFbgPY3NBO1wxMrUZUnPsqI_aR7-QjAx-H1H7NwgZLBNcqmulmqcr0MTtPLfH6miDAy3BIQUh0Ve7qRPxOUDQt6zprjOTx8JnzpwPIkyvCwwNvsyw94ytc7h5UrX2KSMJD5elN1WWRz5A86MqWNlU0pxJWIPKwdUhQdi_J_xUUKbi4jYYEmmpAAxLkLRa0=) [↩](#cite-43)
- <a id="ref-44"></a>**[44]** Chrome Enterprise 与 Edge 企业策略 LocalNetworkAccessAllowedForUrls 中的 URL 模式指定的是发起请求的公网源站（如 https://*.udesk.cn），而非目标私网 IP 或内网主机域名。 — [Chrome Enterprise Policy List — LocalNetworkAccessAllowedForUrls](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHr_nwvWwOkNJujlC_ojbYRDWNLfGYOb72zpj-dzMKA_tJQ9wuXH6ZmUknD8OZdih1dh0FW3JQ1BWLH3tN8XrbfsIBexEQ38vPpHOflNzD5usIDOpla2T1XPWpnOMhkUPDpe7xJMx917QC-Yn_ImTbbD1tAwxWViQJMYL_aFkPBbXkrblED) [↩](#cite-44)
- <a id="ref-45"></a>**[45]** vLLM（v0.12–0.15+）服务端全局关闭 Qwen3 默认思考模式须配置 --default-chat-template-kwargs '{"enable_thinking": false}'（或请求体 extra_body 传入 chat_template_kwargs）；且旧参数 --disable-log-requests 已被移除，改由默认关闭的 --no-enable-log-requests（配 --disable-uvicorn-access-log）替代。 — [vLLM Documentation — OpenAI-Compatible Server CLI Arguments (vllm serve)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFHmc_7LX9YawohHlbvhdeL1XS_hLv8HcDYkWGLN8BGc4tzNxT_YQ5SvwzfW6uurcafxrshIQE3qB4XSQL1qAzHIFpBE02OLxKZNVXEDZE2mQC3Ubh5_Mm8Um035jxAcQ==) [↩](#cite-45)
- <a id="ref-46"></a>**[46]** 阿里云 OSS WORM 提供互斥的 BucketWorm（桶级统一保留期）与 ObjectWorm（COMPLIANCE 合规模式，开启不可逆版本控制后支持默认 180 天并按对象通过 x-oss-object-worm-retain-until-date 覆写大客户 3 年保留期）两种模式，须在生产终验后方可执行不可逆锁定。 — [Alibaba Cloud OSS Documentation — ObjectWorm & BucketWorm Retention Policies](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHcQX-0FReLOlb4x_Qygqx6ZQgBGC2m7nzmx_OcRfDDUP4Ck5175JRwzH0dJszWW3ghU0t4Ji1OlwqIiQe2zhZd615r-Miwdhui2hBhWwHeJ9nkjKq-rR8zvMdmacQNY3EN0rnCsPhoUwegYSXQ_G9HS3t2lmFxJT9frpu3TbGSxRmsbNRSOC2ICUGc_HwZv1ABgHU=) [↩](#cite-46)
<!-- COUNCIL-LOOP:REFS:END -->
