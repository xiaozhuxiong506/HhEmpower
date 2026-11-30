<div align="center">
  <img src="assets/logo.png" alt="TSB ERP" width="96" />
  <h1>TSB ERP</h1>
  <p>面向 TSB ERP 研发的工程治理与多代理编排插件</p>
  <p>需求拆解 · 事实核验 · 最小实现 · 独立终审</p>
  <p><strong>简体中文</strong> · <a href="README.en.md">English</a></p>
  <p><code>t-erp-page</code> · <code>v2.8.0</code> · <code>Cursor Plugin</code> · <code>MIT</code></p>
</div>

## 核心原则

- **先析后写** — 经 `t-requirement` 拆清前端边界，定稿再动源码。
- **事实为锚** — 字段与规则取自接口与源码，绝不凭名猜测。
- **最小实现** — 改动严守当前需求闭环，杜绝冗余抽象层。
- **单锁协同** — 单文件唯有一处写入，按依赖波次有序推进。
- **独立终审** — 规范合标、代码终审与定向构建逐项对账放行。
- **权限严守** — 遵守用户权限边界，不越权代批或擅自提交代码。

## 能力总览

| 模块 | 数量 | 定位 |
| --- | ---: | --- |
| Skills | 21 | 需求解析、页面工作流、日志验收、禅道对接与日报生成 |
| Subagents | 22 | 传统 22 角色串行链路与新贸易四波次并行独立三审 |
| Rules | 2 | 页面开发全局红线与钉钉聊天隐私边界 |
| Commands | 6 | 覆盖开发启动、建模块、审查、禅道、钉钉与日报指令 |
| Built-in MCP | 1 | 插件内置 MCP，提供 Torna 接口、禅道任务与钉钉只读能力 |

> 独立钉钉技能目录位于 [dingtalk/](dingtalk/README.md)，默认不随 ERP 技能加载。

## 三系统自动分流

任务启动即读取根目录 `package.json.name`，依据[项目画像](skills/t-page/profiles.md)自动锁定所属体系并隔离规范：

| 系统标识 | 归属 | 标准源 | 日志角色 | 进度与编排模式 |
| --- | --- | --- | --- | --- |
| `tsb-new-trade-erp-pc` | **新贸易** | 项目 `docs/` · [新贸易总纲](skills/t-page/new-trade.md) | `roleId=17` · `opHeaders.ts` | [双引鲸实时进度](skills/t-page/progress.md) · [四波次并行](skills/t-page-max/new-trade-orchestration.md) |
| `tsb-erp` | 旧贸易 | `src/views/ts*` · `tsMaterialOrdering` | `roleId=16` · 页面级词库 | 页面任务概览 · [22 角色全量链路](skills/t-page-max/orchestration.md) |
| `tsb-hall-user` | 展厅 | `src/views/th*` · `thCustomerInfo` | `roleId=14` · `PAGE/AUTH` 映射 | 页面任务概览 · [22 角色全量链路](skills/t-page-max/orchestration.md) |

## 指令速查

| 指令 | 调度模式 | 核心作用 |
| --- | --- | --- |
| `/t-page` | 按需直达或分工 | 日常业务开发、局部缺陷修复与定向排查 |
| `/t-page-max` | 全量编排与终审 | 复杂模块研发、跨页联动改造与高标审计 |
| `/t-start` | 沿用当前模式 | 经 `t-page` 启动完整页面研发标准流程 |
| `/t-new-module` | 沿用当前模式 | 按标准骨架新建完整业务模块与六处对齐 |
| `/t-review` | 全程只读 | 对照规范与变更 diff 输出只读问题报告 |
| `/t-zentao-collect` | 独立采集 | 单次统一采集禅道待办并输出开发对账报告 |
| `/t-dingtalk-read` | 只读查询 | 在 OAuth 授权范围内检索群聊与历史消息 |
| `/t-daily` | 只读归并 | 基于当日 Git 提交记录生成书面工作日报 |

## 编排与交付链路

### 新贸易四波次并行编排

| 波次 | 阶段 | 执行策略 | 核心产出 |
| --- | --- | --- | --- |
| `Wave 0` | 上下文与边界 | 主控一次载入 `docs/` 与档案，不重复读取 | 共享 Context Packet 与业务边界结论 |
| `Wave 1` | 并行侦察 | 按需并发 `t-scout` · `t-survey` · `t-impact` | 现成组件复用表、导入序与调用影响面 |
| `Wave 2` | 分层落地 | 按文件锁分层并发 `api / type → col / view / dialog` | 最小充分变更代码（单模块 ≤4 文件内聚落地） |
| `Wave 3` | 独立三审 | 并行终审 `t-spec` · `t-code` · `t-build`（单轮返工） | 规范合标、代码终审与定向类型静态检查回执 |

### 交付五道门禁

| 阶段 | 核心能力 | 准出标准 |
| --- | --- | --- |
| 需求解析 | `t-requirement` | 输出前后端责任拆分与十节《前端需求分析报告》 |
| 边界澄清 | `t-clarify` | 歧义、共享影响与权限缺口均以互斥选项拍板 |
| 方案规划 | `t-page` · `t-workflow` | 确认改动范围、文件清单、现成复用项与复杂度预算 |
| 精准实现 | `t-list` · `t-detail` · `t-dialog` · `t-auth` | 严禁擅加隐式兜底，杜绝无关存量重构与批改脚本 |
| 独立终审 | `t-spec` · `t-code` · `t-build` | 零 Critical 与 Warning，通过 `tsc` 与定向 `eslint` |

## 技能与子代理全景

### 21 个专业技能

| 分组 | Skill | 核心职责 |
| --- | --- | --- |
| 入口与协同 | [t-requirement](skills/t-requirement/SKILL.md) | 产品文档只读拆解与十节前端需求分析报告 |
| 入口与协同 | [t-page](skills/t-page/SKILL.md) | 统一路由入口、三系统分流、边界控制与交付收官 |
| 入口与协同 | [t-page-max](skills/t-page-max/SKILL.md) | 高标准全量编排入口与并行独立终审控制 |
| 入口与协同 | [t-clarify](skills/t-clarify/SKILL.md) | 歧义硬澄清关卡、互斥选项提问与反绕过拦截 |
| 入口与协同 | [t-workflow](skills/t-workflow/SKILL.md) | 方案蓝图、必问单选、复杂度预算与纠错复原 |
| 入口与协同 | [t-zentao](skills/t-zentao/SKILL.md) | 禅道工单统一采集、全历史核对、排期与解决闭环 |
| 入口与协同 | [t-dingtalk](skills/t-dingtalk/SKILL.md) | OAuth 只读聊天检索，结果严禁落盘 |
| 入口与协同 | [t-daily](skills/t-daily/SKILL.md) | 只读归并当日 Git 提交，生成书面克制日报 |
| 页面与结构 | [t-module](skills/t-module/SKILL.md) | 完整新模块边界规划、详情形态定型与结构自检 |
| 页面与结构 | [t-list](skills/t-list/SKILL.md) | 主单列表、查询区、表格与写操作闭环规范 |
| 页面与结构 | [t-detail](skills/t-detail/SKILL.md) | 详情主子解耦、明细列表与主单只读引用守卫 |
| 页面与结构 | [t-dialog](skills/t-dialog/SKILL.md) | 弹窗抽屉入口定位、复用方核查与只读态保护 |
| 页面与结构 | [t-registry](skills/t-registry/SKILL.md) | 路由注册、菜单配置与多标签 Tab 发现同步 |
| 规则与质量 | [t-standards](skills/t-standards/SKILL.md) | 代码规范、最小充分实现、防冗余与精炼注释 |
| 规则与质量 | [t-auth](skills/t-auth/SKILL.md) | 按钮与数据权限守卫、真实权限码来源核验 |
| 规则与质量 | [t-field](skills/t-field/SKILL.md) | 接口字段、值域、精度、列定义与表单零偏差对齐 |
| 规则与质量 | [t-tab](skills/t-tab/SKILL.md) | Tab 显隐与编辑态矩阵分离、只读态隐藏操作 |
| 规则与质量 | [t-oplog](skills/t-oplog/SKILL.md) | 后台日志词库核对、`OP_HEADERS` 接线与 `pageId` 回填 |
| 规则与质量 | [t-oplog-verify](skills/t-oplog-verify/SKILL.md) | 新贸易 `roleId=17` 日志词库与 E2E 五阶段验收 |
| 规则与质量 | [t-api-docs](skills/t-api-docs/SKILL.md) | Torna 默认检索、Swagger 显式分流与多候选确认 |
| 规则与质量 | [t-defense](skills/t-defense/SKILL.md) | 边界归一化决策模型、禁止吞异常与禁隐式兜底 |

### 22 个专项子代理

| 职能域 | 数量 | 核心职责 |
| --- | ---: | --- |
| 侦察取证 | 4 | 业务模块勘察、代码基线取证、改动影响分析、钉钉只读协同 |
| 页面落地 | 9 | 脚手架、API、类型、列配置、视图、弹窗、样式、共享组件与跨模块改造 |
| 契约注册 | 5 | 路由菜单、权限码、路由注册表、操作日志接线与国际化文案同步 |
| 独立验收 | 4 | 文案独立复核、规范合规审查、代码质量终审与定向构建核验 |

<details>
<summary>展开 22 个子代理完整清单</summary>

| 子代理 | 职能域 | 职责 |
| --- | --- | --- |
| [t-scout](agents/t-scout.md) | 侦察取证 | 定位所属系统、业务模块、参考页面与目录范围 |
| [t-survey](agents/t-survey.md) | 侦察取证 | 取证目标文件导入序、表格 Hook 与可复用公共能力 |
| [t-impact](agents/t-impact.md) | 侦察取证 | 评估公共组件/Hook 改动调用方与跨模块联动风险 |
| [t-dingtalk](agents/t-dingtalk.md) | 侦察取证 | 受限只读检索关联群聊背景，不修改任何仓库文件 |
| [t-scaffold](agents/t-scaffold.md) | 页面落地 | 按标准参考页创建新模块目录骨架与基础占位 |
| [t-api](agents/t-api.md) | 页面落地 | 核对接口文档，编写 API 声明与日志请求头传参 |
| [t-type](agents/t-type.md) | 页面落地 | 对齐请求与响应数据结构，定义精准 TypeScript 类型 |
| [t-col](agents/t-col.md) | 页面落地 | 声明列配置、检索项与列宽格式化，禁止列工厂抽象 |
| [t-view](agents/t-view.md) | 页面落地 | 编排列表/详情主视图、状态流转、Hook 接线与事件 |
| [t-dialog](agents/t-dialog.md) | 页面落地 | 实现业务弹窗与抽屉表单、校验规则与只读态守卫 |
| [t-style](agents/t-style.md) | 页面落地 | 统一布局间距、表格高度、组件类名与局部样式规范 |
| [t-shared](agents/t-shared.md) | 页面落地 | 经影响确认后修改公共组件、通用 Hook 与工具函数 |
| [t-mod](agents/t-mod.md) | 页面落地 | 批量任务中按单个业务菜单隔离实施局部文件改动 |
| [t-route](agents/t-route.md) | 契约注册 | 配置页面路由定义、权限元数据与菜单路径映射 |
| [t-auth](agents/t-auth.md) | 契约注册 | 声明 `AUTH_CODES` 权限码与页面按钮权限绑定 |
| [t-registry](agents/t-registry.md) | 契约注册 | 同步路由注册表、动态菜单 mock 与多标签配置 |
| [t-oplog](agents/t-oplog.md) | 契约注册 | 接线 `OP_HEADERS` 操作日志请求头与核验后 `pageId` |
| [t-i18n](agents/t-i18n.md) | 契约注册 | 补全中英文国际化文案 key 并遵循命名空间排序 |
| [t-i18n-check](agents/t-i18n-check.md) | 独立验收 | 核验新增文案完整性、命名空间位置与无硬编码文本 |
| [t-spec](agents/t-spec.md) | 独立验收 | 对照需求与规范核验范围边界、最小实现与业务闭环 |
| [t-code](agents/t-code.md) | 独立验收 | 独立审校代码质量、类型零偏差、注释与隐式兜底禁令 |
| [t-build](agents/t-build.md) | 独立验收 | 运行类型检查与改动文件定向静态检查，禁跑全仓打包 |

</details>

## 内置 MCP 只读能力

插件自带 `t-browser-mcp` 打包产物，安装后自动注册，无需额外运行安装脚本，详见 [mcp/README.md](mcp/README.md)：

| 能力域 | 数据源 | 安全与边界约束 |
| --- | --- | --- |
| 接口文档 | Torna（默认） · Swagger（显式指定） | 只读检索模块与接口参数；多候选必须由用户拍板，禁止凭空猜字段 |
| 禅道协同 | 企业禅道（浏览器持久化会话） | 单次统一采集并读取全历史备注与操作记录；排期与解决前强制确认 |
| 钉钉只读 | 钉钉开放平台 OAuth + DWS | 仅访问授权会话且严禁消息落盘；拦截发送/回复/群管等写命令 |

## 快速开始与分发

### 本地安装

```powershell
cd D:\company\HhEmpower
.\scripts\install-local.ps1
```

1. 重启 Cursor，进入 **Settings → Customize → Plugins** 确认启用 `t-erp-page`（默认符号链接实时生效，无权限时加 `-Copy`）。
2. 在 ERP 项目内输入 `/t-page + 任务描述` 启动日常开发，复杂或跨页需求使用 `/t-page-max + 任务描述`。
3. 如需卸载本地链接或副本，执行 `.\scripts\install-local.ps1 -Uninstall`。

### 团队分发

| 场景 | 适用方式 | 执行脚本 |
| --- | --- | --- |
| 个人开发调试 | 本地符号链接，修改仓库源码即时生效 | `.\scripts\install-local.ps1` |
| Team Marketplace | 导出剥离本地配置的纯净分发仓 | `.\scripts\export-github-repo.ps1` |
| 业务仓同步 | 从 ERP 主仓 `.cursor/` 目录双向同步 | `.\scripts\sync-skills.ps1` |

> 完整发版与导出流程见 [PUBLISH.md](PUBLISH.md)。本仓库仅托管治理规范与只读工具链，不含任何 ERP 业务源码。

## 仓库结构

```text
HhEmpower/
├── .cursor-plugin/          插件清单与 Marketplace 元数据
├── agents/                  22 个专项子代理定义
├── commands/                6 个斜杠快捷指令
├── dingtalk/                16 个独立钉钉只读技能
├── mcp/                     内置 MCP 源码、构建产物与策略测试
├── rules/                   页面全局红线与钉钉隐私规则
├── scripts/                 本地安装、同步与发版导出脚本
├── skills/                  21 个核心领域技能（见 skills/README.md）
├── tests/                   多代理编排回归场景测试
├── assets/logo.png          插件品牌图标
├── CHANGELOG.md             版本变更记录
├── PUBLISH.md               发布与分发指南
└── README.en.md             英文文档
```

---

<div align="center">
  <p>
    <a href="skills/README.md">技能索引</a> ·
    <a href="skills/t-page/profiles.md">项目画像</a> ·
    <a href="skills/t-page/anchors.md">全局红线</a> ·
    <a href="skills/t-page/output-format.md">输出规范</a> ·
    <a href="dingtalk/README.md">钉钉技能</a> ·
    <a href="PUBLISH.md">发布指南</a> ·
    <a href="CHANGELOG.md">版本记录</a>
  </p>
  <p>v2.8.0 · <a href="LICENSE">MIT License</a></p>
</div>
