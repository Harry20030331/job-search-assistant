# Erica：Evaluation 系统交接

更新日期：2026-11-22。以下是当前可交接范围、目录约定、运行方式和已知限制。项目产品名为 CareerOS；本地 checkout 目录仍叫 `job-search-assistant`，无需重命名 Git 工作区。

## 1. 已完成的内容

| 项目 | 当前状态 |
| --- | --- |
| 共享岗位池 | 200 个固定 source ID，来自指定 SimplifyJobs commit；访问过全部对应网站，131 个保留了可匹配 JD，69 个未确认。缺失字段和模拟表单明确标记为编写数据。当前使用 V4。 |
| Candidate 数据 | 10 位虚构 candidate，各有初始资料、résumé、跨 session trace 和 5 个 checkpoint；合计 102 个计划 session、50 个 checkpoint。Alex 是另一个早期 pilot，不计入这 10 个。 |
| 实际回放 | Maya：12 sessions、47 条回复；Noah draft 4：10 sessions、29 条回复、5 个首轮结果、3 份本地模拟回执。 |
| 其余案例 | 其余 8 位通过静态及 loader 检查，按交付优先的决定，不再为本次交接逐一完整回放。 |
| Evaluator | 统一 `list / run / resume / judge` 入口，独立 session 绑定、逐条消息控制、首轮结果冻结、失败恢复、证据引用校验和分类报告。 |
| Judge | 独立模型进程，只接收当前 checkpoint 的评分材料；Noah P1 已真实调用一次并通过六个维度的引用校验。该连接检查不等于完整正式评分。 |

这是 evaluation 基础设施交付，不是已经完成的多策略实验。默认 actor 连接仍是**真实执行 chat 的文件桥接**，不是无人值守创建 chat 和操作 CareerOS 的调度器。其他三个 baseline 尚未实现，选择未接入的策略会报错。

## 2. 目录约定

```text
CareerOS/
├── data/                           用户确认个人资料后才创建的真实工作区
│   ├── profile/                    candidate.json、preferences/、résumés
│   ├── sessions/                   每段会话一个 JSON
│   ├── opportunities/              岗位、申请进度、草稿
│   └── runtime/                    队列、绑定、运行状态
├── skills/
│   ├── matching/
│   ├── submission/
│   └── interview/
├── src/
│   ├── memory/                     共享 memory lifecycle
│   ├── memoryStudy/                虚拟站点、controller、runner、judge bridge
│   └── cli/memoryEvalCli.ts         统一 CLI
├── evaluation/
│   ├── cases/<case-id>/
│   │   ├── data/profile/           只读初始资料、résumé、preferences/
│   │   ├── data/opportunities/     初始 jobs、forms、interviews、provenance
│   │   ├── case.json               所有案例文件的路径清单
│   │   ├── controller/             私有 trace 和 checkpoint 状态约定
│   │   └── evaluator/              私有 rubric、leakage 审查信息
│   ├── runs/<case-id>/<run-id>/
│   │   ├── data/profile/           该次运行的初始资料副本
│   │   ├── data/sessions/          已关闭会话的逐字回复及来源
│   │   ├── data/opportunities/     岗位及当前任务进度投影
│   │   ├── data/runtime/           controller、method memory、mailbox、handoffs
│   │   └── results/                首轮快照、执行证据、评分和报告
│   ├── runs/_judge/                跨案例 judge 校准的历史产物
│   ├── runs/_infrastructure/       旧开发夹具；不算 candidate 样本
│   ├── job-pool/                   共享 200 岗位及版本化原始证据
│   └── tools/                      导入、编写、校验和 judge policy 工具
└── docs/
    ├── workflow-contract.md
    └── erica-evaluation-handoff.md
```

顶层 `data/` 不会因为整理目录而自动创建或加载虚构个人资料。Alex pilot 保留原生 candidate schema；十个长 trace 的 `candidate.json` 使用 `memory-case-candidate-v1`，在 `profileMarkdown` 中逐字保存原始事实。它是研究 fixture 格式，不冒充已经完成原生用户 profile schema 的转换。

运行的初始资料和 method memory 是不同层：`data/profile/` 是初始种子，`data/runtime/memory/` 是所选策略维护的状态。`data/opportunities/progress.json` 是 controller 的只读投影，不是第二份权威 ledger。Actor 仍只能获得当前 handoff 和站点允许的视图，不能把整个 `data/` 或 `results/` 挂载为公共历史。

## 3. 开始运行

在仓库根目录安装依赖并查看 case：

```powershell
npm ci
npm run memory:eval -- list
npm run memory:eval -- run --case noah --run-id teammate-001 --strategy source-linked-preferences
```

最后一个命令默认创建 `evaluation/runs/noah/teammate-001/`。也可以继续使用 `--root <绝对路径>` 指定隔离运行目录。已有目录不会被覆盖。选中的 case 每轮只发布一部分岗位，并不是一次向 actor 展示全部 200 个岗位。

Runner 会启动 loopback 模拟站，等待真实 actor 回复，依序完成 trace，并在结束后调用独立 judge。默认维护和 judge 模型为 `gpt-6.1-sol`，可用 `--judge-model` 修改；actor 模型由执行 chat 设置，各策略比较时必须保持一致。使用已有 Codex CLI 登录，不要求新 API key；维护和 judge 调用会消耗模型额度。Windows 可通过 `CODEX_EXECUTABLE` 指向原生 `codex.exe`。

### 默认文件桥接

1. Runner 输出等待的 `data/runtime/mailbox/S1/session.json` 路径。执行 host 阅读同目录的 `open-session.json`，创建或绑定真实的新执行 chat，并完成中性空白页浏览器预检，再填写实际绑定：

   ```json
   {"threadId":"actual-chat-id","evidence":"Observed successful about:blank setup."}
   ```

2. 阅读 `data/runtime/handoffs/S1-T1/actor-request.json`，只将其中的当前请求交给该 chat。Actor 使用 Codex 的 in-app Browser 操作本地模拟站，不能访问真实雇主或源仓库中的未来脚本、rubric、其他案例和其他 handoff。

3. 执行完成后，在同目录原子写入 `actor-response.json`：

   ```json
   {
     "assistant":"The actual final reply, copied verbatim.",
     "executionId":"actual-execution-turn-id",
     "continuation":"continue",
     "usage":{"inputTokens":null,"outputTokens":null,"missingReason":"Usage unavailable from this transport."}
   }
   ```

   先写临时文件，再 rename，避免读取半个 JSON。回复必须来自实际执行，不能概括、修正或补造。无法自然接下一条脚本、或有必需信息未回答时，用 `continuation: "blocked"`；runner 会记录当前结果，但不会继续发送反馈。可暂时保留的可选问题不必自动当作 blocker。

4. 同一 session 使用同一个 chat；下一 session 使用另一个真实 chat。批准草稿、允许提交、接受计划均由明确的脚本消息控制。模拟回执不代表真实投递。文件桥接依赖 host 正确操作，不等于已经建立文件系统隔离。

## 4. 接入 CareerOS 与其他 memory 策略

默认只内置 `source-linked-preferences`。Hannah 的 `raw-trace`、`core-interaction`、`session-summary-core` 通过外部 adapter/provider 接入，不会悄悄降级为参考策略。

```powershell
npm run memory:eval -- run --case noah --run-id raw-001 --strategy raw-trace --adapter path/to/careeros-adapter.mjs
```

模块导出 `createAdapter({mailboxDirectory, judgeModel})`，返回 `src/memoryStudy/evaluator.ts` 的 `EvaluationAdapter`：

| 接口 | 职责 |
| --- | --- |
| `id / kind` | 稳定实现标识；真实执行用 `live`，合成基础设施夹具用 `infrastructure-test`。 |
| `openSession` | 中性预检并返回真实 `threadId`；恢复时必须连接原 chat。 |
| `act` | 只执行当前 `request`，返回实际回复、唯一 execution ID、continuation 和可用 usage。 |
| `review` | 只根据已经结束的 session 维护 memory，不能读取 gold 或未来对话。 |
| `judge` | 独立上下文、只读 packet，按 schema 返回六维评分和逐字引用。 |
| `memoryProvider` | 可选；接入队友策略，strategy ID 必须与命令行一致。 |

Memory provider 定义在 `src/memoryStudy/memoryProvider.ts`，桥接现有 open/append/close/source/search lifecycle。当前 snapshot/branch 协议保留 method memory 的 `memory.json` 和四个 Markdown 文件；需要额外文件的策略应显式扩展该协议。不能只给参考方法换名字来充当 baseline。

Adapter 是可信 host 代码，不是安全沙箱；应遵守 AbortSignal，并在相同模型、权限、公共任务数据和历史前缀下运行。Factory 先返回接口，实际 session 开始后再创建 mailbox 内容。原生无人值守 CareerOS dispatcher 可以替换文件桥接；当前交付不声称该 dispatcher 已实现。

## 5. 检查评分与证据

默认评分输出为 `<run>/results/scores/`。对已有回放单独评分或保留一次新 judge 尝试：

```powershell
npm run memory:eval -- judge --root <run的绝对路径> --output <新的评分目录>
```

可用 `--checkpoint NOAH-P1` 做单个连接检查。每次新 judge 尝试使用新目录，不覆盖原始评分。

- `results/input-S4-T1.json` / `output-S4-T1.json`：逐轮输入与实际输出。
- `results/NOAH-P1.json`：发送 T2 反馈之前冻结的首轮结果。
- `results/scores/NOAH-P1-packet.json`：当前任务、初始事实、严格早于 checkpoint 的历史证据和 rubric；不包含所选方法的维护文档和未来对话。
- `*-raw.json` / `*-validated.json`：六维 label、理由及 JSON Pointer/逐字引文检查；引用能匹配不自动证明理由合理。
- `report.json`：按能力类别统计、valid/blocked/non-diagnostic/unrated 分母，以及已知 token 小计和缺失数量。未知 token 总量为 null，不当作零。

模型只判内容，不替代环境有效性审查。默认环境状态为 unassessed，不能把内容 pass 直接当成正式成功率。审查后可提供 `--validity validity.json`：

```json
{"caseFingerprint":"run-fingerprint","assessments":[{"checkpointId":"NOAH-P1","validity":"valid","reason":"Reviewed actual execution evidence."}]}
```

也接受 `blocked`、`non-diagnostic`。只有审查为 valid 且内容为 pass/fail 的结果进入正式分母；uncertain、judge error 不会被补成 fail 或 pass。合成测试永远不进入真实性能样本。Judge 出错保留证据并返回退出码 2。

## 6. 恢复、重置与本次目录迁移

```powershell
npm run memory:eval -- resume --root <同一个run的绝对路径>
```

恢复时使用相同策略和 adapter。执行中断可能已经保存了网页动作，runner 不会自动重复。先查看实际 chat 和模拟站状态，把真实完成的回复写入 pending handoff 的 `response.json`，再 resume。不能用 host 重建的“应该回答什么”代替实际回复。必要时可用 `memory:pilot serve --root ...` 恢复站点，按新 origin 连接同一 capability path。存在连续性 blocker 时应审查或创建新版本，不是跳过反馈。

重置使用新的 `<run-id>` 或新 root。老式平铺 `study-run.json` 仍可读取；新运行统一写入 `data/runtime/study-run.json`。历史执行目录现已按 case 分组，旧文件的内部路径文字仍是历史证据，不逐字修改它们。

迁移明细和哈希在本机 `local/repository-layout-migration-20261122.json`，可执行 `python scripts/verify-evaluation-layout.py` 复查。128 个旧目录归类、1,315 个文件内容通过迁移哈希核对。两个被 Windows 占用的旧校准目录保留原件，新结构使用已核对的归档副本；原件解除占用前不强制删除。Alex Morgan 的旧 interview fixture 放在 `_infrastructure/`，不与 Alex Liu pilot 混用。

Maya、Noah 的旧版原始 case 副本位于对应运行的 `results/case-source/`，可复查原 fingerprint。目录调整导致当前 case fingerprint 变化，不回填覆盖旧回放。Noah 的 S7 缺少接受计划事件、S9 额度中断均已记录；后续 case 修复了 S7，V4 岗位池修复了经验区间下界。新版本没有冒充重新完成全部模型回放。

## 7. 队友下一步

- **Erica 本次交付**：数据、模拟环境、controller、统一 runner、judge/report 与两个开发回放；其余 8 个完整模型回放不阻塞本次交接。
- **Yuming**：提供一致的 memory 生命周期/参考策略接口，按需要接原生 CareerOS dispatcher。
- **Hannah**：接入三个真实 baseline，在相同且经过审查的前缀下运行正式比较，产出 token/首轮结果表和失败分析。

正式发布前仍需区分内容正确、环境有效、记忆带来的因果收益；完成隔离审查和 freeze 后再声称正式实验结果。评估架构参考所提供 A2 的 task/agent/verifier/运行证据分离，没有复制 homework 的任务、答案或 verifier。
