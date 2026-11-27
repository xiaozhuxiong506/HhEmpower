# TSB 项目画像与系统定位

> 本文件是全部 `t-*` Skills、Commands、Rules 与 Agents 识别业务系统的唯一事实源。
> 任何任务开始前，先完成系统判定，再进入对应的规范体系。

## 第一步：判定所属系统

读取当前目标项目根目录的 `package.json`，**仅以顶层 `name` 字段**确定归属系统：

| `package.json.name` | 归属系统 | 画像标识 | 技术规范源 | 进度与展示 | 操作日志后台 / `roleId` | 禅道标识 |
| --- | --- | --- | --- | --- | --- | --- |
| `tsb-new-trade-erp-pc` | **新贸易系统** | `new-trade` | 目标项目 `docs/` + [new-trade.md](new-trade.md) | 双引鲸实时进度（[progress.md](progress.md)），不输出旧概览 | 新外贸系统 / `roleId: 17`（`src/utils/opHeaders.ts`） | `TSBERP2.0` |
| `tsb-erp` | **旧贸易系统** | `ts` | HhEmpower 原有 `ts` 画像与专业 Skills | 原「页面任务概览」（保持不变） | 外贸系统 / `roleId: 16`（`src/utils/operationLog.ts`） | `TSBERP1.0` |
| `tsb-hall-user` | **展厅系统** | `th` | HhEmpower 原有 `th` 画像与专业 Skills | 原「页面任务概览」（保持不变） | 后台展厅应用（现场核对）/ `roleId: 14`（`src/utils/operationLog.ts`） | `HALLERP1.0` |

### 判定准则

1. **直接取证**：在任意工作区或文件路径下，优先从目标文件所属仓库根目录读取 `package.json.name`，一次确认归属。
2. **多仓隔离**：跨仓库任务按各自根目录分别判定，不以一个仓库的结论覆盖另一个仓库。
3. **禅道对齐**：禅道工单先由项目/产品原名（`TSBERP2.0` / `TSBERP1.0` / `HALLERP1.0`）确定归属，进入代码前与目标仓库 `package.json.name` 交叉核对；不一致即暂停确认。
4. **全程继承**：架构识别完成后写入共享上下文，全部协作者直接沿用，不重复探测、不中途切换。
5. **未知即停**：`package.json` 缺失、不可读或 `name` 不在表内时，记为「待确认」并向用户求证，不凭经验推断。
6. **避免表象误判**：新旧贸易共用 `src/views/ts*` 目录前缀，因此 `src/views/ts*`、`src/views/th*`、`Th*`/`Re*`/`Ts*` 组件名、`docs/` 是否存在、Git remote 或后台地址（`thAppManagement`）均不作为系统判定依据；目录前缀仅在系统确定后用于定位内部页面。

### 分流去向

- **新贸易（`tsb-new-trade-erp-pc`）**：确认系统后，按 [progress.md](progress.md) 立即发出首条进度反馈，转入 [new-trade.md](new-trade.md)；若入口为 `/t-page-max`，同步采用 [新贸易并行编排](../t-page-max/new-trade-orchestration.md)。不读取下文旧 `ts`/`th` 画像与旧技术规范。
- **旧贸易（`tsb-erp`）或展厅（`tsb-hall-user`）**：保持原有触发方式与原流程不变，继续使用下文 `ts` / `th` 画像表、路径令牌与原有专业 Skills。

---

## 旧贸易 / 展厅画像（仅命中 `tsb-erp` / `tsb-hall-user` 时使用）

### 读取顺序

每个页面 skill 在旧贸易/展厅任务中引用项目特定路径、标准页、路由、API、权限、操作日志、字段设置前，先读本文件。

先完成系统判定与画像探测，再替换路径令牌；探测完成前不得硬编码 `ts` 或 `th` 专属路径。

### 画像探测

1. 按上方「第一步」读取 `package.json.name`：`tsb-erp` 对应 `ts`，`tsb-hall-user` 对应 `th`。
2. 在已确定的系统内，检查用户给出的路由、根目录、文件路径：`src/views/ts*` 选 `ts`，`src/views/th*` 选 `th`。
3. 检查同级现有页面、imports、组件、API、权限、操作日志、`locales`：用现有同模块写法校准细节。
4. 命中唯一画像后，整条链路只使用该画像；证据冲突或未知时继续只读探测或询问。

### 画像表

| 项 | `ts` 项目：TradeErp（`tsb-erp`） | `th` 项目：HallErp（`tsb-hall-user`） |
|----|---------------------|--------------------|
| 源码根 | `src/views/ts*/**` | `src/views/th*/**` |
| 标准列表页 | `src/views/tsProcurementManagement/tsMaterialOrdering/` | `src/views/thCustomerManagement/thCustomerInfo/` |
| 复杂参考页 | `src/views/tsProcurementManagement/tsProcurementOrdering/` | `src/views/thSampleSelectionManagement/thSampleSManagement/` |
| 路由形态 | `src/router/modules/ts{模块}Management.ts`；详情/静态页进 `src/router/modules/staticRoutes.ts` | `src/router/modules/th{模块}.ts`；详情/静态页进 `src/router/modules/staticRoutes.ts` |
| 列表/详情模式 | 列表与详情常分目录；新详情优先用单数 `Detail`，保留既有 legacy 目录名 | 详情多数内嵌在主单 `components/Detail.vue` 或 `MaiDetail.vue`；仅有证据时使用独立详情目录 |
| 详情模板 | `src/views/tsProcurementManagement/tsMaterialOrderingDetail/` | `thCustomerInfo/components/Detail.vue`；独立详情参考 `thOpenToPublicDetail` / `thSampleSelectionDetail` |
| 多 Tab 子页 | `src/views/tsDocumentaryManagement/tsOrderTracking/` | 扫描当前模块已有多 Tab 页 |
| 共享组件前缀 | `Th*`、`Re*` | `Th*`、`Re*` |
| i18n | `locales/zh-CN.yaml`、`locales/en.yaml`；常见命名空间含 `projectTitle`、`m`、`z`、`buttons`、`search`、`panel`、`menus`、`form`、`placeholder`、`label` | 同目录；额外常见命名空间含 `cm`、`tg`、`psv`、`product`、`so` |
| 权限 | `hasAuth(value, path?)`、`v-auth`、页内 `auth.ts` 导出 `AUTH_CODES` | `hasAuth(value, path?)`、`v-auth`、页内 `auth.ts` 或 `constants/` 导出权限码 |
| 操作日志 | `src/utils/operationLog.ts`；主流为 `OP_HEADERS[页名][动作].headers`，但存在混合写法，新增前先读同模块 | `src/utils/operationLog.ts`；主流为 `OP_HEADERS[PAGE{N}][AUTH{N}].headers`，但存在混合写法，新增前先读同模块 |
| API | `src/api/`；按域分文件，如 `procerement.ts`；POST + `Result` | `src/api/`；按域用 `hall*` 文件，如 `hallbasic.ts`、`hallnegotia.ts`、`hallquote.ts`、`hallroom.ts`；POST + `Result` |
| 字段设置 | `columns.field`、表单 `prop`、类型字段、API 字段、`fieldName`、i18n 标签必须指向同一业务字段；`sysRoleFiledCode` 跟随页面名 | 同左；遇 legacy 字段或文件名只在现有文件要求时保留 |

### 路径令牌

页面 skill 正文（旧贸易/展厅原流程）使用令牌描述画像差异，探测完成后再替换：

| 令牌 | 含义 | 示例 |
|------|------|------|
| `<profile-root>` | 当前画像的页面根范围 | `src/views/ts*/**` 或 `src/views/th*/**` |
| `<module>` | 当前业务模块目录 | `tsProcurementManagement`、`thCustomerManagement` |
| `<page>` | 列表页目录或页面名 | `tsMaterialOrdering`、`thCustomerInfo` |
| `<detail>` | 详情目录或内嵌详情组件 | `tsMaterialOrderingDetail`、`components/Detail.vue` |
| `<route-module>` | 路由模块文件 | `src/router/modules/tsXxxManagement.ts`、`src/router/modules/thXxx.ts` |
| `<api-file>` | 当前域 API 文件 | `src/api/procerement.ts`、`src/api/hallbasic.ts` |
| `<locale-file>` | 当前语言文件 | `locales/zh-CN.yaml`、`locales/en.yaml` |

不得在画像探测前把令牌替换成项目专属路径。

## API 文档归属

接口文档来源与分流门禁唯一见 [t-api-docs](../t-api-docs/SKILL.md)：

- **新贸易（`tsb-new-trade-erp-pc`）**：对应 Torna「贸易系统 v2.0」（`jP81wzqA`，`http://docs.internal.tsb.com/#/project/doc/jP81wzqA`），不与旧贸易 Torna（`RqXBwzEl`）混用。
- **旧贸易（`tsb-erp`）**：对应 Torna 贸易系统（`RqXBwzEl`）。
- **展厅（`tsb-hall-user`）**：对应 Torna 展厅系统（`kpX9MXr1`）。
- **商城与平台系统**：需用户明确指定或仓库唯一证据。

## 扩展与边界

- 新增同模板系统时，只在本文件「第一步」登记 `package.json.name` 与规范入口，不在各 skill 中散落判断逻辑。
- 未知画像不猜测；同一任务只采用一个已确认画像，证据冲突即停下确认。
- 新旧贸易共用 `ts*` 目录前缀，严禁仅凭 `ts*` 目录将新贸易判为旧贸易。
- `admin.tsbsoft.com/thAppManagement` 是共用后台应用入口，路径中的 `th` 不代表展厅；日志应用选择见 [t-oplog](../t-oplog/SKILL.md#触发与系统门禁)。
- 权限与操作日志写法始终以目标系统自身事实源为准，绝不跨系统套用。
