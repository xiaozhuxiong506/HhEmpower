---
name: t-page-max
description: Use when 用户在 TSB ERP 页面任务中使用 /t-page-max，或明确要求全部 22 个角色参与、全量子代理调度。普通页面开发、局部修改和默认 /t-page 请求使用 t-page。
---

# t-page-max

先执行 [t-page 的项目分流](../t-page/SKILL.md#项目分流)（读取目标项目根目录 `package.json.name` 确认归属系统）：

- **新贸易（`tsb-new-trade-erp-pc`）**：按 [progress.md](../t-page/progress.md) 实时回显双引鲸进度，转入 [新贸易总纲](../t-page/new-trade.md) 与 [新贸易并行编排](new-trade-orchestration.md)（共享上下文 + 按需四波次并行 + `t-spec`/`t-code`/`t-build` 并行终审），依据目标项目 `docs/` 完成交付，不进入下文旧贸易/展厅的 22 角色串行流程。
- **旧贸易（`tsb-erp`）或展厅（`tsb-hall-user`）**：其他项目继续执行下文全量流程，原有触发方式与 22 角色阶段表保持不变。
- **未命中三系统表**：标为「待确认」并询问用户，不凭前缀猜测。

`/t-page-max + 任务` 是页面工作的全量入口。全部 22 个角色按阶段实际参与，无关角色也须自行核查后返回不适用。

1. 将当前任务的调度模式设为全量，读取 [t-page](../t-page/SKILL.md)，复用其需求分析、画像、规范和页面任务概览，只执行一次。
2. 读取 [共用调度约定](../t-page/orchestration.md) 和 [全量阶段表](orchestration.md)。主 Agent 派发全部角色、收齐真实回执，完成规范/文案审查、代码终审与最终验证。
3. 同一任务后续调用 `t-start`、`t-new-module`、`t-review` 或专业 Skill 时保留全量模式；子代理接单不重新启动入口。用户明确切换模式时采用新选择，新任务不继承历史 max。

全量只改变参与范围，不扩大需求、读写权限或外部访问。只读请求仍只读；缺少子代理工具或角色文件时报告阻塞，不以主 Agent 自检冒充全员完成。Git 提交、推送和发布仍需用户授权。
