# t-browser-mcp

`t-erp-page` 插件内置 MCP server：Torna 接口文档、禅道任务、钉钉聊天记录，全部只读。

MCP 只提供事实源与执行包，不做业务、权限或上线批准。采集到的任务内容必须以原文传递，摘要不能替代原文。

## 安装

随插件自动安装，开箱即用：无需 `install-mcp.ps1`、无需 `npm install`、无需修改 `~/.cursor/mcp.json`。安装或更新后重启 Cursor，在 **Settings → Tools & MCP** 确认只存在一个启用的 `t-browser-mcp`。

内置 Playwright 运行库与钉钉官方 DWS `v1.0.51` 多平台二进制；浏览器复用本机 Chrome，不额外下载 Chromium。

> `scripts/install-mcp.ps1` 仅用于源码开发与旧版兼容调试。它会写入全局 MCP 配置，不能与插件内置 MCP 同时启用，否则出现重复工具与进程。

## 工具

### Torna · 接口文档

| 工具 | 说明 |
| --- | --- |
| `torna_search_api` | 按系统、名称/路径、模块、HTTP 方法检索 `docs.internal.tsb.com`；唯一命中时附请求/响应参数与格式化示例。默认走 Torna，仅用户明确指定 Swagger/OpenAPI 时不调用 |
| `torna_get_api_detail` | 按文档 ID 读取接口详情。只读，不调试、不编辑、不导入导出，不输出 Cookie、token 与敏感请求头 |

### 禅道 · 任务采集

| 工具 | 说明 |
| --- | --- |
| `zentao_collect_assigned_work_items` | 统一采集“指派给我”的 Task 与 Bug，一次登录会话内完成并复用。`TSBERP2.0` 为新贸易，`TSBERP1.0` 为旧贸易，`HALLERP1.0` 为展厅；按系统版本、PC/API/APP 项目类型和模块分组，保留原文及处理方案 |
| `zentao_collect_assigned_tasks` | 兼容入口：保留任务原文，按系统版本、项目类型和模块分类，仅为归属明确的 PC 工单生成 `agentPlan` |
| `zentao_analyze_work_items` | 不开浏览器，分析已有 Task/Bug JSON。PC 工单经 `t-page` 核对目标仓库，新贸易走根目录 `docs/`，旧贸易与展厅保留原流程；API、APP 和待确认项单独列出 |
| `zentao_analyze_tasks` | 不开浏览器，对已有任务 JSON 做同样分流。输入须保留 project/product 等原始归属字段，不能只有摘要 |
| `zentao_schedule_tasks` | 仅排期 Task：用户确认模块日期与工时（`1h`/`2h`）后按精确 ID 批量设置状态、截止日期、预计/消耗/剩余；拒绝 Bug 与不完整指令 |
| `zentao_resolve_bugs` | 仅解决已确认且验证通过的 Bug：解决版本=主干、解决日期=当前时间前 30 分钟，其余字段不改，不执行关闭 |

统一采集使用 Playwright 逐单打开实际详情链接，核对工单类型与 ID，读取完整标题、描述和全部历史备注，并处理历史区的展开与翻页。`history` 保留作者、时间和备注原文，`images` 保留截图链接；截图内容仍需实际查看。`readStatus` 区分完整、部分读取和失败，`readIssues` 记录原因。读取不完整的工单保留在报告中，不进入开发执行包；明确空内容不能与未读到内容混用。综合需求与前端改动分析按 `t-zentao` 技能执行，不由关键词分组代替。

### 钉钉 · 聊天只读

| 工具 | 说明 |
| --- | --- |
| `dingtalk_auth_status` / `dingtalk_auth_login` | 检查 DWS 与 OAuth 状态，未登录时走官方授权流程。不接收密码、Cookie 或固定 Token |
| `dingtalk_search_groups` | 按群名关键词检索当前用户可访问的群聊，多候选交用户确认 |
| `dingtalk_search_messages` | 按关键词、ISO-8601 时间范围与可选 `openConversationId` 搜索消息 |
| `dingtalk_list_messages` / `dingtalk_list_all_messages` | 读取指定会话或授权时间范围内的全部会话，返回分页游标与边界时间 |

## 首次登录

- **禅道** —— 持久化浏览器 profile。首次弹出登录页时在浏览器中登录后重跑同一工具；采集、排期、解决复用同一会话并串行执行
- **Torna** —— 非持久化 context。token 只存于当前 MCP 进程内存，浏览器关闭即失效，不落盘、不保存账号密码
- **钉钉** —— 需企业管理员为组织开启 CLI 访问。聊天记录只在当前响应中返回，禁止落盘；发送、回复、撤回、转发与群管理未开放
