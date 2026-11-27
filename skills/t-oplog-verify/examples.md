# t-oplog-verify 产出模板与试点

## 表模板

### 词库快照表

| pageTitle | useTitle | pageId | 常用标题(项名) | 正则匹配(项名) | 单选项(是) | 备注 |
|-----------|----------|--------|----------------|----------------|------------|------|

### 对照矩阵

| OP_HEADERS 键 | 动作 | 词库 pageId | opHeaders pageId | 代码位置 | 状态 |
|---------------|------|-------------|------------------|----------|------|

状态：`OK` | `MISS` | `MISMATCH` | `UNWIRED`

### E2E 结果表

| 动作 | 请求 headers 含 pageId | tsOperationLog 可见 | 备注 |
|------|------------------------|---------------------|------|

---

## 试点：tsManufacturerManagement（代码 Phase 2，2026-10-30）

**范围**

- 目录：`src/views/tsCustomerManagement/tsManufacturerManagement/`
- 路由：`/tsManufacturerManagement`（菜单同源）
- 主 key：`tsManufacturerManagement`；关联：`tsManufacturerRecover`、`tsManufacturerHome`、`tsImportManufacturer`（导入子流程）

**Phase 1**：需浏览器读 admin 新外贸 PC 词库；pageTitle 预期含「厂商管理」等。未跑浏览器时 pageId 以下栏来自 `opHeaders.ts`，词库列标「待 Phase 1 回填」。

**对照矩阵（仅源码审计）**

| OP_HEADERS 键 | 动作 | 词库 pageId | opHeaders pageId | 代码位置 | 状态 |
|---------------|------|-------------|------------------|----------|------|
| tsManufacturerManagement | SEARCH | 待核对 | 3512 | `hook/useManufacturerManagement.ts` ~304–307 | OK* |
| tsManufacturerManagement | CREATE | 待核对 | 3513 | 同上 ~342–350 | OK |
| tsManufacturerManagement | UPDATE | 待核对 | 3514 | 同上 | OK |
| tsManufacturerManagement | DELETE | 待核对 | 3515 | 同上 ~366–368 | OK |
| tsManufacturerManagement | PRINT | 待核对 | 3516 | `index.vue` resolvePageIds | OK |
| tsManufacturerManagement | EXPORT | 待核对 | 3517 | `index.vue` resolvePageIds | OK |
| tsManufacturerManagement | IMPORT_IMAGE | 待核对 | 3518 | `useManufacturerManagement.ts` ~408–410 | OK |
| tsManufacturerRecover | SEARCH | 待核对 | 3519 | fetcher searchItem deleted 分支 | OK* |
| tsManufacturerRecover | RESTORE / BATCH_RESTORE | 待核对 | opHeaders 内 | recover ~381–384 | OK |
| tsManufacturerHome | EDIT | 待核对 | 3524 | save 当 logPage===home | OK |
| tsImportManufacturer | READ_EXCEL 等 | 待核对 | opHeaders 内 | `tsStandardImport/index.vue` | 待 Phase 0 确认是否纳入 |

\* **SEARCH 触发条件（模块特例，写入矩阵备注）**：主列表除 `keyWord` 非空外，`advancedActive` 为 true 时也会传 SEARCH（`useManufacturerManagement.ts` ~305–307）。误删恢复列表仍仅关键字。

**Phase 3 E2E 检查单（人工/浏览器待跑）**

1. 关键字查询厂商 → Network 见 pageId 3512 → 操作日志页筛「厂商管理 / 查询」。
2. 新增/编辑/删除各一次（测试数据）→ 3513/3514/3515。
3. 导出或打印一次 → AddBehaviorLog 或工具栏链 pageId 3517/3516。
4. 导入图片（若有权限）→ 3518。
5. 误删恢复 Tab：恢复单条 → RESTORE pageId。

**登录约定（试点校准）**

- admin 与 `localhost:8868` 可同账号或分账号；Skill 启动时 AskQuestion 确认。
- 优先手动登录后会话交接；若用户当次提供密码，仅内存使用、不写仓库。

**试点结论（当前）**

- Phase 2 主模块写操作与 pageIds 接线完整；词库数字需 Phase 1 与 3512–3518 逐条比对。
- E2E 未执行 → 完整跑通后报告结论方可标 PASS。
