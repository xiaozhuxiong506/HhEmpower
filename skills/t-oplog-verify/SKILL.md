---
name: t-oplog-verify
description: Use when 核对操作日志、验日志、oplog audit、指定模块日志验收、词库与 opHeaders 对照、E2E 操作日志页验证。新贸易 PC（roleId=17）按模块跑 Phase 0–4；改词库保存规则转 t-oplog。不适用于新增 pageId 登记（t-oplog）、控制台/接口调试日志。
---

# t-oplog-verify

> **系统前提**：先经 [profiles.md](../t-page/profiles.md#第一步判定所属系统) 确认目标仓库为 `tsb-new-trade-erp-pc`（非新贸易即停），并在 Phase 0 → 4 切换时按 [progress.md](../t-page/progress.md) 实时单行回显双引鲸进度。

指定业务模块，核对「后台 PC 词库 ↔ `opHeaders.ts` ↔ 模块内 `resolveOpHeaders` 接线 ↔ 本地 E2E ↔ 操作日志列表」是否闭环。本技能只做**核对与验收报告**；新增/改词库/回填 pageId 的保存门禁仍走 [t-oplog](../t-oplog/SKILL.md)。

新贸易 PC 仓库（`tsb-new-trade-erp-pc`）事实源：业务仓 `docs/操作日志规范.md`。`OP_HEADERS` **唯一登记**在 `src/utils/opHeaders.ts`；`src/utils/operationLog.ts` 仅类型、`resolveOpHeaders`、`addOperationLog` 与再导出。

## 与 t-oplog 分工

| 场景 | 使用 |
|------|------|
| 新页面登记、迁移、配词库、Console 脚本、pageId 回填 | t-oplog |
| 已有模块：词库快照 + 代码对照 + E2E + 失败分流 | **t-oplog-verify** |
| 发现需改词库/改正则 | 按 t-oplog 后台流程保存；verify 只重测失败动作 |

## 系统门禁（新贸易）

| 项 | 值 |
|----|-----|
| 后台应用 | **新外贸系统**（非旧「外贸系统」） |
| 日志 roleId | **17**（代码 `OP_LOG_ROLE_ID`） |
| 平台 | PC，`platform: 0` |
| 词库入口 | admin → `thAppManagement` → 更多 → 操作日志词库管理 → PC 端 |
| E2E 操作日志页 | `{devOrigin}/#/tsOperationLog`（默认 dev `http://localhost:8868`） |

## 触发词

核对操作日志、验日志、日志验收、oplog audit、检查某模块 pageId、词库和代码是否一致。

## 执行顺序（Phase 0 → 4）

不可跳过 Phase 2 直接 E2E；无 pageId 时 E2E 失败**不等于**正则错误。

### Phase 0：模块边界

用 AskQuestion + 短文本确认：

1. **模块标识**：页面目录名或 `OP_HEADERS` 一级 key（如 `tsManufacturerManagement`）。
2. **关联 key**：是否包含同域弹窗/子页/导入（如 `tsManufacturerRecover`、`tsManufacturerHome`、`tsImportManufacturer`）。
3. **环境**：本地 dev 是否已起（端口）；admin / ERP 登录方式（见「账号与浏览器」）。
4. **动作范围**：只列源码中**已实现**的动作；不自动补 CRUD。

解析产出（写入报告头）：

- 页面目录 `src/views/.../`
- 路由 path（查 `mock/menu.json` 或 `router/modules`）
- `OP_HEADERS` key 列表
- 待验动作清单（SEARCH / CREATE / UPDATE / DELETE / EXPORT / PRINT / 业务自定义）

### Phase 1：后台词库快照（只读优先）

1. 打开 `http://admin.tsbsoft.com/`，完成登录（见下）。
2. 进入新外贸系统 PC 词库，按 Phase 0 的 `pageTitle` 检索。
3. 每条记录采集：**操作页面、操作功能、pageId、常用标题（下拉项名）、正则匹配（下拉项名）、四个单选项（仅一个为「是」）**。

产出 **词库快照表**（模板见 [examples.md](examples.md)）。这是后续对照的**后台事实源**。

无浏览器 MCP 时：请用户导出/截图词库列表，或粘贴 pageTitle 下各条 pageId 与 useTitle；仍填快照表，标注「来源：用户粘贴」。

### Phase 2：前端定义与接线

**2A `opHeaders.ts`**

对每个动作核对：`pageTitle`、`useTitle` 与词库中文一致；`pageId` 与词库数字一致。未回填 → `resolveOpHeaders` 返回 `{}`，归类为前端问题。

**2B 模块内接线（仅 Phase 0 目录及子组件/hook）**

搜索 `resolveOpHeaders(OP_HEADERS.<key>.` 与 `resolvePageIds(`：

- 写操作、状态变更：第二参数必须 `resolveOpHeaders(...)`。
- 列表 SEARCH：**仅关键字有值**时传 SEARCH；无关键字刷新/翻页传 `{}`。若模块有「高级查询激活也传 SEARCH」等业务例外，在对照矩阵备注中写明（见试点 [examples.md](examples.md)）。
- 打印/导出：`index.vue` → `page-ids="resolvePageIds(EXPORT, PRINT)"`；禁止业务直调 `AddBehaviorLog`（打印导出链除外）。
- API 第二参类型：`OpRequestHeaders | Record<string, never>`。

**2C `operationLog.ts`**

只检查 import 与工具函数用法；**不在此文件按页登记**。

产出 **对照矩阵**（动作 | 词库 pageId | opHeaders pageId | 引用位置 | 状态 OK/MISS/MISMATCH/UNWIRED）。

状态定义：

- **OK**：三项一致且代码有 resolve。
- **MISS**：opHeaders 无项或缺 pageId。
- **MISMATCH**：pageId 或中文与词库不符。
- **UNWIRED**：opHeaders 有 pageId 但代码未传 resolveOpHeaders。

### Phase 3：E2E 验收

前置：测试账号有模块按钮权限；dev 可访问。

对每个矩阵项 **OK 或已修复为 OK** 的动作：

1. 打开业务路由，执行**最小可逆**操作（删改需与用户确认测试数据策略）。
2. DevTools Network：对应请求 **headers 含 pageId**（出网不传 pageTitle/useTitle）。
3. 打开 `#/tsOperationLog`，**当天时间范围**，按 pageTitle / useTitle 或关键字筛选。
4. 记录是否出现与当前用户、时间匹配的一条。

查询动作：必须带关键字（或模块 documented 的等效触发条件）再期望有日志。

产出 **E2E 结果表**（动作 | 请求含 pageId | 日志页可见 | 备注）。

### Phase 4：失败分流

| 现象 | 优先原因 | 处理 |
|------|----------|------|
| 无 pageId | 未回填 / 漏接线 / 查询无关键字 | Phase 2；**不是**正则 |
| pageId 与词库不一致 | opHeaders 错误 | 改 opHeaders（用户授权） |
| 有 pageId，日志页无记录 | 词库无项或正则未命中真实入参 | 后台「正则匹配测试」贴 DevTools 真实 body/query，`ig` 测通后按 t-oplog 保存 |
| 有记录但页面/功能不对 | 正则过宽或单选项错 | 仿同 pageTitle 同类动作条目调整 |

正则修复：只参照**同应用、PC 端、同 pageTitle、同类动作**既有条目；禁止照抄旧外贸 roleId 16 或其他系统样例。

修复后：**仅重跑 Phase 3 失败项**。

## 最终交付：核对报告

合并三张表 + 摘要：

```markdown
## 操作日志核对报告 — {模块名}

- 系统：新外贸 / roleId=17 / PC
- 范围：{OP_HEADERS keys}
- 结论：PASS | PARTIAL | FAIL（{n}/{total} 动作 E2E 通过）

### 词库快照表
...

### 对照矩阵
...

### E2E 结果表
...

### 待办（若有）
- [ ] ...
```

PARTIAL：代码 OK 但 E2E 未跑（无浏览器/无登录）时标明阻塞项。

## 账号与浏览器

- **推荐**：用户在 admin 与 ERP **各手动登录一次**，AI 使用已登录会话；密码**不写入** Skill、仓库、Automation 或 commit。
- **用户当次提供账号密码**：仅用于当次会话自动化登录，任务结束不持久化；admin 与 ERP 分开确认。
- 无浏览器能力：Phase 1/3 降级为用户贴词库与日志截图；Phase 2 仍可完成并交付 PARTIAL 报告。

禁止：AI 直接调用生产 `AddBeHaviorLogRegex`（与 t-oplog 一致）。

## 禁止事项

- 把「无日志记录」默认等同于正则错误（须先 Network 看 pageId）。
- 在 `operationLog.ts` 或业务页散落登记 `OP_HEADERS`。
- 无关键字时期望 SEARCH 日志。
- 混用旧外贸词库 pageId（16）回填新贸易 opHeaders。
- 未用户授权修改业务代码或后台词库。

## 关联

- [t-oplog](../t-oplog/SKILL.md) — 配词库与回填
- [t-page](../t-page/SKILL.md) — 页面任务路由
- 试点样例：[examples.md](examples.md)
