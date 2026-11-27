# 新贸易建页确认模板

适用于新贸易系统（`tsb-new-trade-erp-pc`）新建菜单、主单列表页、独立详情页或业务模块。编码前先向用户输出确认卡，获确认后再落地；旧贸易与展厅不使用本模板。

## 输出规则

1. **顶部固定 4 行事实摘要**：当前分支（实查 `git branch --show-current`）、调整模块（`一级模块 - 页面名（范围）`，范围用 `（主单）`、`（主单和明细）`、`（明细）` 或 `（明细弹窗）`）、目标目录、接口文件（只写 `src/api/<网关>.ts`）。不输出仓库包名、Torna 后缀或菜单与日志行。
2. **选项独立成行且无圆点**：每题下方用 `[A]`、`[B]`、`[C]` 换行排列，**前面不加 `- ` / `* `**；输出时用代码块包裹确保逐行对齐。
3. **简洁精准**：选项用「简短中文 + 关键组件/方法名」表达，方便一眼确认落地能力，不写冗长参数说明；推荐项标 `（默认）`。
4. **按范围精简**：仅建主单且不涉独立详情页时，省略第 14 项。

## 标准确认卡模板

```text
🐋 双引鲸 · 新贸易建页确认
当前分支：dev
调整模块：销售管理 - 销售报价（主单）
目标目录：src/views/tsSalesManagement/tsSalesQuotation/
接口文件：src/api/tsl.ts

请确认本次建模块规格（回复「按默认」即刻启动，或仅报变更项如「2B、7C、9C」）：

1. 页面视图：
   [A] 标准列表 TsListView（默认）
   [B] 列表 + 宫格双视图 cutList
   [C] 自定义布局

2. 表格行形态（可多选）：
   [A] 标准平铺行（默认）
   [B] 展开明细子表 useVxeExpand
   [C] 树形层级表 useTreeSubLeafIcon
   [D] 底部合计行 showFooter

3. 状态页签：
   [A] 不接入（默认）
   [B] 接入 TsQueryTabs

4. 查询区能力：
   [A] 标准 TsSearch（默认）
   [B] 关键词记忆 TsKeywordSearch
   [C] 高级查询抽屉 TsOverlayDrawer

5. 翻页保持勾选：
   [A] 保持勾选 fetchListKeepSelection（默认）
   [B] 不保持勾选

6. 勾选收集顺序：
   [A] 按主列表顺序 sortRowsByListOrder（默认）
   [B] 按点击先后顺序

7. 删除后勾选策略：
   [A] 仅剔除已删行 uncheckRowsByIds（默认）
   [B] 删除后清空勾选

8. 导出与打印：
   [A] 公共顺序导出 TsPrintExport（默认）
   [B] 模板弹窗导出 TsPrintExportDialog
   [C] 两者并存
   [D] 不接入

9. 列偏好与字段权限：
   [A] TsColumn + useColWidthSave + UserFinalPermission（默认）
   [B] 仅 TsColumn + useColWidthSave
   [C] 均不接入

10. 列表联动预览（可多选）：
    [A] 无（默认）
    [B] 缩略图预览 TsTableThumbImg
    [C] 侧拉客户详情 TsCustomerDetailDrawer
    [D] 侧拉产品详情 TsProductDetailDrawer

11. 现成业务选择器与通用弹窗（可多选）：
    [A] 无（默认）
    [B] 客户 / 产品选择器（TsCustomerSelectDialog / TsProductSelectDialog）
    [C] 员工 / 厂商选择器（TsEmployeePicker / TsManufacturerPicker）
    [D] 业务员 / 付款天数 / 唛头（TsChangeSalesmanDialog / TsPaymentMethodDays / TsShippingMarkViewDrawer）

12. 增改查形态：
    [A] 抽屉 TsOverlayDrawer（默认）
    [B] 弹窗 TsOverlayDialog
    [C] 独立详情页 *Detail

13. 扩展子能力（可多选）：
    [A] 无（默认）
    [B] 批量编辑
    [C] 标准导入页
    [D] 误删恢复页

14. 独立详情配置（选 12C 或涉及明细页时确认）：
    [A] TsMasterInfo + useSeqSortHeader（默认）
    [B] 仅 TsMasterInfo
    [C] 均不接入
    路由 query 简写键（1~2 位小写字母）：待确认

15. 权限码与操作日志：
    [A] 已有 AUTH_CODES 与动作清单（请提供）
    [B] 先登记 opHeaders.ts（pageId 留空），权限码待补充
```

## 确认后实现映射（内部执行参照，不向用户展示）

| 确认项 | 选中值 | 落地实现 |
| --- | --- | --- |
| 1. 页面视图 | `A` / `B` | `TsListView` + `useVxePage`；选 `B` 开启 `cutList` 并提供 `#grid` 插槽 |
| 2. 表格行形态 | `B` / `C` / `D` | 选 `B` 接 `useVxeExpand` 展开明细；选 `C` 接 `useTreeSubLeafIcon` 树形子叶节点；选 `D` 开启 `vxe-grid` `showFooter` + `footerMethod` |
| 3. 状态页签 | `B` | 接入 `TsQueryTabs`，切 Tab 走统一取数与勾选保留逻辑 |
| 4. 查询区能力 | `B` / `C` | 选 `B` 用 `TsSearch` `type: "keyword"`；选 `C` 用 `TsOverlayDrawer`（`overlay-close-policy="query"`） |
| 5. 翻页保持勾选 | `A` / `B` | 选 `A` 保留 `TsTableSelect` `showRemember: true` + `checkboxConfig.reserve: true`，封装 `fetchListKeepSelection` 并覆写 `pageChange`；选 `B` 关闭两者 |
| 6. 勾选收集顺序 | `A` | 按 `gridRef.getTableData().visibleData / fullData` 重排本页已选，跨页 `reserve` 排在本页之后（参考 `sortRowsByListOrder`） |
| 7. 删除后勾选策略 | `A` / `B` | `useDeleteConfirm` 传 `clearCheckboxOnBatch: false`（配合 `uncheckRowsByIds`）或 `true` |
| 8. 导出与打印 | `A` / `B` / `C` / `D` | 选 `A` 走 `TsToolbar` 内置 `TsPrintExport`（`orderByPage` + `resolvePageIds(EXPORT, PRINT)`）；选 `B` 接 `TsPrintExportDialog`；选 `C` 两者并行；选 `D` 从 `showButtonList` 移除 `export`/`print` |
| 9. 列偏好与字段权限 | `A` / `B` | 接 `TsColumn` + `useColWidthSave`；含字段权限时建单页 `utils/*FieldPerm.ts` 接入 `UserFinalPermission`（禁调 `SysRoleGetField`） |
| 10. 列表联动预览 | `B` / `C` / `D` | 按需复用 `TsTableThumbImg`、`TsCustomerDetailDrawer`、`TsProductDetailDrawer`，不重复自建预览抽屉 |
| 11. 业务选择器复用 | `B` / `C` / `D` | 直接复用 `TsCustomerSelectDialog`、`TsProductSelectDialog`、`TsEmployeePicker`、`TsManufacturerPicker`、`TsChangeSalesmanDialog`、`TsPaymentMethodDays`、`TsShippingMarkViewDrawer`（或 `TsSalesMarkSettingDialog`），严禁重复造弹窗 |
| 12. 增改查形态 | `A` / `B` / `C` | 选 `A`/`B` 用 `TsOverlayDrawer`/`TsOverlayDialog` 并将状态沉入子组件（`destroy-on-close` 重置）；选 `C` 建 `*Detail` 目录并在 `src/router/modules/<业务域>.ts` 静态注册平级叶子路由（`meta.activePath` + `meta.pagePath`，query 键名 1~2 字母） |
| 14. 独立详情配置 | `A` / `B` | 主单头用 `TsMasterInfo`，明细拖拽/双击改序号用 `useSeqSortHeader`，操作列复用主单权限传 `rowActionAuthPath` |

## 默认基线（自动落地，无需逐项询问）

- **目录骨架与命名**：`index.vue`、`columns.ts`、`types.d.ts`，按需建 `search.ts`、`auth.ts`、`hook/useXxx.ts`、`components/tsXxx.vue`（不建纯转发 `index.ts`）。严格对齐六处业务词（目录 / 路由 path / 路由 name / `defineOptions` / API / `OP_HEADERS`）。
- **自动导入边界**：`src/components/Ts*`（`TsDialog` 除外）与 `src/hooks/*` 由 `unplugin` 自动注册，不写冗余 import；页内私有 `components/ts*.vue` 须显式 `import` 且模板用小写 `tsXxx`。
- **表格基线**：每页默认 `500`（`[500, 1000, 2000]`）、`virtualYConfig: { enabled: true, gt: 10, oSize: 5 }`、不写列 `minWidth` 与 `headerAlign`、操作列按钮用 `TsActionBtns` 并以 `estimateOperationColumnWidth` 计算列宽、单元格框选与右键复制/刷新开启且 `@toolbar-button-click` 必接 `refresh`（`useAsyncAction(..., { throttle: 1000 })`）。
- **公共能力与防护**：空态 `TsNoData`、状态点 `TsStatusTag`、时间轴 `TsTimeLine`、只读模拟下拉 `TsArrowInput`、删除/批删 `useDeleteConfirm`/`openDeleteConfirm`、轻量确认 `openActionConfirm`、写操作按钮 `TsAsyncButton`、输入与长度统一约束 `inputLimits.ts`/`fieldMaxLength.ts`、上传校验 `blockedUploadExt.ts`/`useVideoCompress`、金额展示 `formatAmountDisplay`（导出取原始值）、文件导出入 `downloadHistory`、跨页跳转用 `multiTagsRoute.ts`/`goCustomerDetail`/`goProductDetail`。
- **菜单、接口与日志**：新菜单同步对齐 `mock/menu.json`；接口核对 Torna 贸易系统 v2.0（`jP81wzqA`）并归入对应网关文件（`tbs`/`tpd`/`tsl`/`tpc`/`tmg`/`tss`/`tlb`，类型入 `src/api/types.d.ts`）；操作日志唯一登记在 `src/utils/opHeaders.ts`（新外贸 `roleId=17`，仅关键字有值时传 `SEARCH`）。
