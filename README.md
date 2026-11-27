<div align="center">
  <img src="assets/logo.png" alt="TSB ERP" width="96">
  <h1>TSB ERP 页面开发规范插件</h1>
  <p>需求分析 · 前端拆分 · 页面实现 · 交付审查，一条可追溯链路走完。</p>
  <p><code>t-erp-page</code> · <code>Cursor Plugin</code> · <code>v2.8.0</code> · <code>MIT</code></p>
</div>

## 项目定位

面向 TSB ERP 业务页面的 Cursor 插件，把页面开发中最容易失控的环节固化为可执行规则：

- **先分析后动手** —— 从前后端混写文档中拆出前端改动点，才进入实现
- **事实优先** —— 字段、类型、值域以接口与现有代码为准，不凭命名猜测
- **最小充分实现** —— 不为小功能引入多余文件、依赖和抽象
- **交付可对账** —— 需求、代码、权限、业务闭环与验证结果构成完整记录

## 能力版图

| 能力 | 数量 | 说明 |
| --- | ---: | --- |
| Skills | 21 | ERP 工作流、操作日志验收、Git 日报生成与钉钉聊天只读查询 |
| Subagents | 22 | 旧贸易/展厅：`/t-page` 按需、`/t-page-max` 22 角色全量；新贸易：`/t-page-max` 自动切换四波次并行与独立三审 |
| Rules | 2 | 页面开发通用指引与钉钉聊天隐私边界 |
| Commands | 6 | `/t-start` `/t-new-module` `/t-review` `/t-zentao-collect` `/t-dingtalk-read` `/t-daily` |
| 内置 MCP | 1 | Torna 接口文档、禅道任务、钉钉聊天记录只读能力 |

完整钉钉技能单独保存在 [dingtalk/](dingtalk/README.md)，不在 ERP 插件的默认技能加载范围内。

## 工作流

日常任务输入 `/t-page + 任务描述`；需要全部角色参与时输入 `/t-page-max + 任务描述`。两种入口自动匹配专业规范，不需要逐个点名 Skill。

| 入口 | 调度方式 | 适用场景 |
| --- | --- | --- |
| `/t-page` | 简单任务主 Agent 直接处理，其他任务按职责派发 | 日常开发、局部修改、按需审查 |
| `/t-page-max` | 全部 22 个角色分阶段核查、实施和审查 | 明确需要完整角色覆盖的任务 |

`/t-start`、`/t-new-module`、`/t-review` 默认按需，同一任务已选择 max 时沿用全量模式。新任务回到默认模式。

| 阶段 | 入口 | 交付 |
| --- | --- | --- |
| 需求分析 | `t-requirement` | 从混写文档拆出前端责任、改动点与阻塞项，输出十节规范化报告 |
| 页面规划 | `t-page` · `t-workflow` | 确认项目画像、主单与详情边界、权限、字段、路由与复杂度预算 |
| 局部实现 | `t-list` · `t-detail` · `t-dialog` · `t-auth` 等 | 沿用既有结构，优先复用，只改已确认范围 |
| 审查验证 | 简单任务自检；其他任务 `t-spec` → `t-code` → `t-build` | 文案工作加 `t-i18n-check`，max 始终保留；适用规范未通过不自动放行 |

需求分析只理解、不写码。用户纠正 AI 时，流程恢复到正向需求基线，不把被否决内容写进注释、命名、测试或 PR 文案。

### 按职责交接

普通模式仅执行任务所需环节。全量模式按“范围定位 → 规范与事实 → 模块与骨架 → 契约与注册 → 页面实现 → 登记与影响复核 → 规范/文案审查 → 代码终审 → 运行验证”推进。

- **写入前取证**：必读代码规范，核查 import 顺序、公共表格 Hook 和现成能力；列表检查恢复、保存与事件接线，不止检查导入名称。
- **单一调度**：主 Agent 按依赖和并发额度排队，每个文件只有一个当前写入者；按需模式不派无关角色，全量模式由角色核查后说明不适用。
- **真实回执**：只记录实际执行者、范围、证据和结果。普通简单任务可直接自检，缺少必需独立审查或全量调度能力时报告阻塞，不伪称执行。
- **权限明确**：开发任务审查不通过就返工复查；只读任务不自动修复。两种入口均不授权 Git 提交、推送或发布。

交接与验收见 [共用调度约定](skills/t-page/orchestration.md)，完整角色顺序见 [全量阶段表](skills/t-page-max/orchestration.md)。子代理执行依赖宿主能力，Skill 本身不会新增调度工具。

## 工程原则

**需求范围可对账** —— diff 的每一处修改，都对应已确认需求或其直接依赖。范围外问题只记录，不扩散修改。

**复杂度匹配问题规模** —— 小改动在现有职责内完成；只有真实复用点才新增文件、依赖或抽象。存在更简单方案时，采用更简单方案。允许局部完整的适度重复，不为 DRY 强行引入状态机、策略表或转发层。

**事实优先于猜测** —— 字段与规则取自用户确认、Torna 文档、接口类型和现有模块代码，事实冲突时暂停确认。外部数据只在边界归一化一次，业务分支直接使用领域类型。

**权限与责任不可绕过** —— AI 不代做业务、权限、数据或上线批准；工具与脚本遵守当前用户权限。

**规则可被验证** —— 多条件共同决定行为时，先整理行为矩阵，再用重叠条件、未知状态与返回顺序测试固定规则。

## 三系统自动分流

触发方式保持完全一致（`/t-page`、`/t-page-max`、`/t-start`、`/t-new-module`、`/t-review` 等旧触发方式不变）。进入任意任务后，AI 第一步读取项目根目录 `package.json.name`，按[项目画像](skills/t-page/profiles.md)自动锁定系统并隔离规范：

| `package.json.name` | 系统 | 规范与标准源 | 进度与 `/t-page-max` 模式 |
| --- | --- | --- | --- |
| `tsb-new-trade-erp-pc` | **新贸易** | 目标项目 `docs/` + [新贸易总纲](skills/t-page/new-trade.md)（`opHeaders.ts` / `roleId=17`） | [实时双引鲸进度](skills/t-page/progress.md) · [四波次并行与独立三审](skills/t-page-max/new-trade-orchestration.md) |
| `tsb-erp` | 旧贸易 | `src/views/ts*` · `tsMaterialOrdering` · `OP_HEADERS[页名][动作]`（`roleId=16`） | 原页面任务概览 · 原 22 角色全量流程（不动） |
| `tsb-hall-user` | 展厅 | `src/views/th*` · `thCustomerInfo` · `OP_HEADERS[PAGE{N}][AUTH{N}]`（`roleId=14`） | 原页面任务概览 · 原 22 角色全量流程（不动） |

## 快速开始

```powershell
cd D:\company\HhEmpower
.\scripts\install-local.ps1
```

默认符号链接模式，源码改动即时生效；无符号链接权限时使用 `-Copy`。卸载：`.\scripts\install-local.ps1 -Uninstall`。

安装后三步启用：

1. 重启 Cursor
2. **Settings → Customize → Plugins** 确认 `t-erp-page` 已启用
3. 输入 `/t-page + 任务描述`；需要全员覆盖时使用 `/t-page-max`，核对页面概览与实际执行结果

内置 MCP `t-browser-mcp` 随插件自动安装，开箱即用，详见 [mcp/README.md](mcp/README.md)。

## 团队分发

| 方式 | 适用场景 | 操作 |
| --- | --- | --- |
| 本地开发机 | 个人开发调试 | Clone 后运行 `install-local.ps1` |
| Team Marketplace | 团队统一安装 | `export-github-repo.ps1` 导出后导入私有仓库 |
| ERP 主仓维护 | 规范与业务仓同步 | 从 ERP 主仓 `.cursor` 目录运行 `sync-skills.ps1` |

导出与发布详见 [PUBLISH.md](PUBLISH.md)。插件仓库只分发 Skills、Commands、Rules、Agents 与 MCP，不含 ERP 业务代码。

## 仓库结构

```text
HhEmpower/
├── .cursor-plugin/plugin.json       插件清单
├── agents/                          22 个专业 subagent
├── commands/                        5 个快捷命令
├── dingtalk/                        16 个独立收纳的钉钉技能
├── mcp/                             内置只读 MCP 与构建产物
├── rules/                           页面指引与隐私边界
├── scripts/                         安装、同步、导出脚本
├── skills/                          20 个专业 skill（见 skills/README.md）
├── tests/                           调度行为回归场景
├── assets/logo.png                  插件图标
├── CHANGELOG.md                     版本记录
└── PUBLISH.md                       发布说明
```

## 与 ERP 项目的关系

| 位置 | 用途 |
| --- | --- |
| ERP 项目内 `.cursor\` | 可选的项目级 Skills、Commands、Rules、Agents 源 |
| `D:\company\HhEmpower\` | 插件源码与分发仓库 |
| `rules/t-agent-guidance.mdc` | 编辑 `src/views/{ts,th}*/**` 时自动加载的全局规则 |

## 命名规范

技术标识统一使用 `t-*`；`tsb-new-trade-erp-pc`、`tsb-erp` 与 `tsb-hall-user` 是 ERP 项目的探测值，不属于插件命名。

## 延伸阅读

[技能索引](skills/README.md) · [项目画像](skills/t-page/profiles.md) · [全局边界与红线](skills/t-page/anchors.md) · [多 Agent 编排](skills/t-page/orchestration.md) · [发布指南](PUBLISH.md) · [版本记录](CHANGELOG.md)

---

v2.8.0 · [MIT License](LICENSE) · [CHANGELOG](CHANGELOG.md)
