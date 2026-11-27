---
name: t-zentao-collect
description: 单会话采集禅道“指派给我”的 Task 与 Bug，并进入 t-zentao 工作流
---

读取并严格执行 [../skills/t-zentao/SKILL.md](../skills/t-zentao/SKILL.md)，完成禅道“指派给我”工作项的采集、分析、规范输出，以及确认后的 Task 排期与 Bug 解决。

- 先提醒用户当前分支，再调用一次 MCP 工具 `zentao_collect_assigned_work_items`（列表参数固定 `pageSize: 2000`）；同一次工作流不重复采集、不重复登录。
- 首次出现登录页时，让用户在打开的浏览器中登录后重试同一工具；未登录或采集失败时禁止伪造、派发或批量操作。
- 逐单核对工单类型与 ID，阅读详情标题、描述和全部历史备注，展开并翻完历史记录；按 t-zentao 规则综合分析，读取不完整的工单保留原因，不派发开发。
- 按技能规则区分系统版本及 PC、API、APP 项目类型；PC 工单交接前先核对 `package.json.name` 并进入 [t-page 的项目分流](../skills/t-page/SKILL.md#项目分流)（新贸易 `TSBERP2.0-PC` 对应 `tsb-new-trade-erp-pc`，进入 [new-trade.md](../skills/t-page/new-trade.md) 与 [progress.md](../skills/t-page/progress.md)；旧贸易与展厅走原流程），API、APP 与待确认项分别保留。
- 排期仅限 Task（`zentao_schedule_tasks`），解决仅限已完成且验证通过的 Bug（`zentao_resolve_bugs`）；链路口径以 t-zentao/SKILL.md 为唯一标准，本命令不重复展开。
