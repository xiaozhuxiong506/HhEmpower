# TSB ERP 技能索引

21 个 Skills。统一使用 `/t-page + 任务描述` 与 `/t-page-max + 任务描述`（原有触发方式不变），入口读取 `package.json.name` 自动确认所属系统：新贸易项目（`tsb-new-trade-erp-pc`）转入 [new-trade.md](t-page/new-trade.md)、项目根目录 `docs/` 与 [实时进度](t-page/progress.md)（`/t-page-max` 采用 [新贸易并行编排](t-page-max/new-trade-orchestration.md)）；旧贸易（`tsb-erp`）与展厅（`tsb-hall-user`）完整保留原有流程。单独查询规范、接口、禅道、钉钉聊天或生成工作日报时可直达对应 Skill。

## 技能总览

| 任务 | Skill |
| --- | --- |
| 产品需求分析 · 前后端责任拆分 | [t-requirement](t-requirement/SKILL.md) |
| 页面按需入口 | [t-page](t-page/SKILL.md) |
| 页面全量入口 | [t-page-max](t-page-max/SKILL.md) |
| 需求澄清 | [t-clarify](t-clarify/SKILL.md) |
| 改动决策 · 必问单选 | [t-workflow](t-workflow/SKILL.md) |
| 新建模块 | [t-module](t-module/SKILL.md) |
| 主单列表 | [t-list](t-list/SKILL.md) |
| 详情明细 | [t-detail](t-detail/SKILL.md) |
| 弹窗抽屉 | [t-dialog](t-dialog/SKILL.md) |
| 页面标准 · 复杂度门禁 | [t-standards](t-standards/SKILL.md) |
| 权限边界 | [t-auth](t-auth/SKILL.md) |
| 字段设置 | [t-field](t-field/SKILL.md) |
| Tab 与保存编辑态 | [t-tab](t-tab/SKILL.md) |
| 操作日志 | [t-oplog](t-oplog/SKILL.md) |
| 操作日志模块验收（新贸易） | [t-oplog-verify](t-oplog-verify/SKILL.md) |
| 路由与 Tab 发现 | [t-registry](t-registry/SKILL.md) |
| API 文档 · Torna/Swagger 分流 | [t-api-docs](t-api-docs/SKILL.md) |
| 防御性编程 · 边界校验 · 吞异常 | [t-defense](t-defense/SKILL.md) |
| 禅道任务收集与分析 | [t-zentao](t-zentao/SKILL.md) |
| 钉钉聊天只读查询 | [t-dingtalk](t-dingtalk/SKILL.md) |
| Git 提交归并日报生成 | [t-daily](t-daily/SKILL.md) |

## 全局红线

所有页面类 skill 默认继承 [t-page/anchors.md](t-page/anchors.md)：范围、脚本禁令、业务闭环、责任审计、共享影响、Git 归因、权限等同用户、反绕过与临时产物清理。子 skill 未重复写明时，仍以 anchors 为准。

## 分组

| 分组 | Skills |
| --- | --- |
| 入口与调度 | `t-requirement` `t-page` `t-page-max` `t-clarify` `t-workflow` `t-zentao` `t-dingtalk` `t-daily` |
| 页面结构 | `t-module` `t-list` `t-detail` `t-dialog` `t-registry` |
| 能力规则 | `t-standards` `t-auth` `t-field` `t-tab` `t-oplog` `t-oplog-verify` `t-api-docs` `t-defense` |

## 单一事实源

[profiles](t-page/profiles.md) · [new-trade](t-page/new-trade.md) · [new-trade-page-checklist](t-page/new-trade-page-checklist.md) · [progress](t-page/progress.md) · [new-trade-orchestration](t-page-max/new-trade-orchestration.md) · [anchors](t-page/anchors.md) · [naming](t-page/naming.md) · [orchestration](t-page/orchestration.md) · [t-requirement/reference](t-requirement/reference.md) · [t-standards/reference](t-standards/reference.md) · [t-module/reference](t-module/reference.md) · [t-registry/examples](t-registry/examples.md)
