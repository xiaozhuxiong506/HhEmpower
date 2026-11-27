import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from "@modelcontextprotocol/sdk/types.js";
import { analyzeZentaoTasks, analyzeZentaoWorkItems } from "./zentaoAnalyzer.mjs";
import {
  collectAssignedZentaoTasks,
  collectAssignedZentaoWorkItems,
  formatZentaoAnalysisMarkdown
} from "./zentaoCollector.mjs";
import { formatZentaoWorkItemAnalysisMarkdown } from "./zentaoReporter.mjs";
import { resolveZentaoBugs, scheduleZentaoTasks } from "./zentaoWriter.mjs";
import {
  getDingTalkAuthStatus,
  listAllDingTalkMessages,
  listDingTalkMessages,
  loginDingTalk,
  searchDingTalkGroups,
  searchDingTalkMessages
} from "./dingtalkClient.mjs";
import { getTornaApiDetail, searchTornaApi } from "./tornaClient.mjs";

const server = new Server(
  {
    name: "t-browser-mcp",
    version: "0.1.0"
  },
  {
    capabilities: {
      tools: {}
    }
  }
);

const imageSchema = {
  type: "array",
  items: { type: "object", properties: { url: { type: "string" }, alt: { type: "string" } }, required: ["url"] }
};

const readingProperties = {
  history: {
    type: "array",
    items: {
      type: "object",
      properties: {
        id: { type: "string" }, author: { type: "string" },
        time: { type: "string" }, text: { type: "string" }, images: imageSchema
      },
      required: ["text"]
    }
  },
  images: imageSchema,
  readStatus: { type: "string", enum: ["complete", "partial", "failed"] },
  readIssues: { type: "array", items: { type: "string" } }
};

const tools = [
  {
    name: "torna_search_api",
    description:
      "只读检索 TSB Torna API 文档。普通接口/API 文档查询优先使用此工具；仅当用户明确指定 Swagger/OpenAPI 时不要使用。返回整洁的候选表格，唯一命中时默认附带入参与出参详情。",
    inputSchema: {
      type: "object",
      properties: {
        system: {
          type: "string",
          description: "目标系统：贸易、展厅、商城或平台。无法从当前项目唯一判断时必须先询问用户。"
        },
        query: {
          type: "string",
          description: "接口名称、接口路径或 Torna 文档 ID。"
        },
        moduleName: {
          type: "string",
          description: "可选的 Torna 应用模块名称，例如 Procurement、Finance。"
        },
        method: {
          type: "string",
          description: "可选 HTTP 方法，例如 GET、POST。"
        },
        includeDetail: {
          type: "boolean",
          description: "唯一命中时是否附带完整详情，默认 true。"
        },
        limit: {
          type: "number",
          description: "最多返回多少个候选，默认 20，最大 100。"
        },
        loginWaitMs: {
          type: "number",
          description: "检测到登录页时等待人工登录的毫秒数，默认 120000。"
        },
        headless: {
          type: "boolean",
          description: "是否无头运行，默认 false；首次登录必须为 false。"
        }
      },
      required: ["system", "query"]
    }
  },
  {
    name: "torna_get_api_detail",
    description:
      "按 Torna 文档 ID 只读获取 TSB API 详情，以整洁表格返回基本信息、请求参数、响应参数和示例。不得用于 Swagger/OpenAPI 查询。",
    inputSchema: {
      type: "object",
      properties: {
        docId: {
          type: "string",
          description: "Torna 文档 ID。"
        },
        loginWaitMs: {
          type: "number",
          description: "检测到登录页时等待人工登录的毫秒数，默认 120000。"
        },
        headless: {
          type: "boolean",
          description: "是否无头运行，默认 false；首次登录必须为 false。"
        }
      },
      required: ["docId"]
    }
  },
  {
    name: "dingtalk_auth_status",
    description:
      "只读检查插件内钉钉 DWS 版本和当前 OAuth 登录状态。读取聊天记录前必须先调用；不得要求用户提供密码、Cookie 或 Token。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        profile: {
          type: "string",
          description: "可选的钉钉组织 profile 名或 corpId。"
        }
      }
    }
  },
  {
    name: "dingtalk_auth_login",
    description:
      "启动钉钉官方 OAuth 登录，为当前用户建立本机授权。只建立授权，不读取或修改聊天消息；不得接收密码、Cookie 或固定 Token。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        profile: {
          type: "string",
          description: "可选的钉钉组织 profile 名或 corpId。"
        }
      }
    }
  },
  {
    name: "dingtalk_search_groups",
    description:
      "按连续的群名称关键词只读检索当前钉钉用户可访问的群聊。多候选时必须把候选交给用户确认，禁止自行选择。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: {
          type: "string",
          description: "群名称中的连续核心词。"
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 20
        },
        cursor: {
          type: "string",
          description: "分页游标，首页传 0，默认 0。"
        },
        excludeMuted: {
          type: "boolean",
          description: "是否排除免打扰群，默认 false。"
        },
        profile: {
          type: "string",
          description: "可选的钉钉组织 profile 名或 corpId。"
        }
      },
      required: ["query"]
    }
  },
  {
    name: "dingtalk_search_messages",
    description:
      "在当前授权用户可访问的钉钉会话中按关键词和 ISO-8601 时间范围只读搜索消息，可选限定唯一群聊 openConversationId。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: {
          type: "string",
          description: "消息关键词。"
        },
        start: {
          type: "string",
          description: "开始时间，ISO-8601 格式，例如 2026-07-01T00:00:00+08:00。"
        },
        end: {
          type: "string",
          description: "结束时间，ISO-8601 格式。"
        },
        group: {
          type: "string",
          description: "可选的群聊 openConversationId。"
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 100
        },
        cursor: {
          type: "string",
          description: "分页游标，首页传 0，默认 0。"
        },
        profile: {
          type: "string",
          description: "可选的钉钉组织 profile 名或 corpId。"
        }
      },
      required: ["query", "start", "end"]
    }
  },
  {
    name: "dingtalk_list_messages",
    description:
      "只读拉取一个指定钉钉群聊或单聊的历史消息。group、user、openDingTalkId 必须且只能提供一个；hasMore=true 时使用返回的下一页 time 继续查询，禁止扩大到其他会话。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        group: {
          type: "string",
          description: "群聊 openConversationId，与 user/openDingTalkId 互斥。"
        },
        user: {
          type: "string",
          description: "单聊 userId，与 group/openDingTalkId 互斥。"
        },
        openDingTalkId: {
          type: "string",
          description: "单聊 openDingTalkId，与 group/user 互斥。"
        },
        time: {
          type: "string",
          description: "起点时间，格式 yyyy-MM-dd HH:mm:ss。"
        },
        direction: {
          type: "string",
          enum: ["newer", "older"],
          default: "newer"
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 50
        },
        profile: {
          type: "string",
          description: "可选的钉钉组织 profile 名或 corpId。"
        }
      },
      required: ["time"],
      oneOf: [
        { required: ["group"] },
        { required: ["user"] },
        { required: ["openDingTalkId"] }
      ]
    }
  },
  {
    name: "dingtalk_list_all_messages",
    description:
      "按时间范围分页只读拉取当前钉钉授权用户可访问的全部会话消息。必须使用用户明确给出的时间范围，不得自动扩大。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        start: {
          type: "string",
          description: "开始时间，格式 yyyy-MM-dd HH:mm:ss。"
        },
        end: {
          type: "string",
          description: "结束时间，格式 yyyy-MM-dd HH:mm:ss。"
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 50
        },
        cursor: {
          type: "string",
          description: "分页游标，首页传 0，默认 0。"
        },
        profile: {
          type: "string",
          description: "可选的钉钉组织 profile 名或 corpId。"
        }
      },
      required: ["start", "end"]
    }
  },
  {
    name: "zentao_collect_assigned_tasks",
    description:
      "采集指派给我的禅道任务，保留任务原文及项目、产品名称，按系统版本、PC/API/APP 项目类型和模块分类，仅为归属明确的 PC 工单生成开发交接包。",
    inputSchema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "禅道入口 URL，默认 http://hallzd.internal.tsb.com/zentao/my.html"
        },
        maxTasks: {
          type: "number",
          description: "最多采集多少个任务，默认 2000"
        },
        pageSize: {
          type: "number",
          description: "列表每页条数，默认 2000"
        },
        loginWaitMs: {
          type: "number",
          description: "检测到登录页时等待人工登录的毫秒数，默认 120000"
        },
        keepBrowserOpen: {
          type: "boolean",
          description: "采集后是否保持浏览器打开，默认 true"
        },
        headless: {
          type: "boolean",
          description: "是否无头运行，默认 false。首次登录建议 false"
        },
        profileDir: {
          type: "string",
          description: "Playwright 持久化浏览器 profile 目录，用于保存禅道登录态"
        },
        browserChannel: {
          type: "string",
          description: "浏览器 channel，默认 chrome；目标电脑需已安装对应浏览器"
        }
      }
    }
  },
  {
    name: "zentao_analyze_tasks",
    description:
      "不打开浏览器，按系统版本、PC/API/APP 项目类型和模块分析禅道任务；仅为归属明确的 PC 工单生成保留原文的开发交接包。",
    inputSchema: {
      type: "object",
      properties: {
        tasks: {
          type: "array",
          description: "任务列表，保留 id/url/title/content/remarks/description 及用于归属判断的 project/product 原文。",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              url: { type: "string" },
              title: { type: "string" },
              content: { type: "string" },
              remarks: { type: "string" },
              description: { type: "string" },
              project: { type: "string" },
              product: { type: "string" },
              ...readingProperties
            },
            required: ["title"]
          }
        }
      },
      required: ["tasks"]
    }
  },
  {
    name: "zentao_collect_assigned_work_items",
    description:
      "使用一个共享禅道登录会话采集指派给我的 Task 和 Bug，列表页每页固定尝试 2000 条；按新贸易、旧贸易、展厅及 PC/API/APP 项目类型分组，输出紧凑总览表与逐条处理方案。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        url: { type: "string", description: "禅道入口 URL。" },
        maxTasks: { type: "integer", minimum: 1, maximum: 2000, default: 2000 },
        maxBugs: { type: "integer", minimum: 1, maximum: 2000, default: 2000 },
        pageSize: { type: "integer", const: 2000, default: 2000 },
        loginWaitMs: { type: "integer", minimum: 0, default: 120000 },
        keepBrowserOpen: { type: "boolean", default: true },
        headless: { type: "boolean", default: false },
        profileDir: { type: "string", description: "持久化浏览器 profile；相同 profile 自动共用会话。" },
        browserChannel: { type: "string", default: "chrome" },
        includeRawText: { type: "boolean", default: false }
      }
    }
  },
  {
    name: "zentao_analyze_work_items",
    description:
      "不打开浏览器，按系统版本、PC/API/APP 项目类型和代码模块分析已有 Task/Bug JSON；PC 经 t-page 按目标仓库交接，新贸易走 docs，旧贸易与展厅保留原流程，API/APP 和待确认项单独列出。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        workItems: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: ["string", "number"] },
              kind: { type: "string", enum: ["task", "bug"] },
              url: { type: "string" },
              title: { type: "string" },
              content: { type: "string" },
              remarks: { type: "string" },
              description: { type: "string" },
              project: { type: "string" },
              product: { type: "string" },
              creator: { type: "string" },
              assignee: { type: "string" },
              deadline: { type: "string" },
              status: { type: "string" },
              priority: { type: "string" },
              severity: { type: "string" },
              ...readingProperties
            },
            required: ["kind", "title"]
          }
        }
      },
      required: ["workItems"]
    }
  },
  {
    name: "zentao_schedule_tasks",
    description:
      "按用户已给出的模块日期直接批量排期禅道 Task。严格按 ID 勾选，pageSize=2000，设置状态=进行中，截止日期，以及预计/消耗/剩余工时为每项指定的 1h 或 2h；拒绝 Bug。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        groups: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              module: { type: "string" },
              deadline: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
              tasks: {
                type: "array",
                minItems: 1,
                items: {
                  type: "object",
                  additionalProperties: false,
                  properties: {
                    id: { type: ["string", "number"] },
                    kind: { type: "string", const: "task" },
                    hours: { type: "number", enum: [1, 2] }
                  },
                  required: ["id", "hours"]
                }
              }
            },
            required: ["module", "deadline", "tasks"]
          }
        },
        url: { type: "string" },
        loginWaitMs: { type: "integer", minimum: 0, default: 120000 },
        keepBrowserOpen: { type: "boolean", default: true },
        headless: { type: "boolean", default: false },
        profileDir: { type: "string" },
        browserChannel: { type: "string", default: "chrome" }
      },
      required: ["groups"]
    }
  },
  {
    name: "zentao_resolve_bugs",
    description:
      "在用户已确认解决后，逐个处理已完成且已验证的禅道 Bug：点击解决，仅把解决版本设为主干、解决日期设为执行时 Asia/Shanghai 当前时间前 30 分钟，其他字段保持不变。",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              id: { type: ["string", "number"] },
              kind: { type: "string", const: "bug" },
              completed: { type: "boolean", const: true },
              verified: { type: "boolean", const: true },
              url: { type: "string" },
              title: { type: "string" }
            },
            required: ["id", "kind", "completed", "verified"]
          }
        },
        url: { type: "string" },
        loginWaitMs: { type: "integer", minimum: 0, default: 120000 },
        keepBrowserOpen: { type: "boolean", default: true },
        headless: { type: "boolean", default: false },
        profileDir: { type: "string" },
        browserChannel: { type: "string", default: "chrome" }
      },
      required: ["items"]
    }
  }
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));

function dingtalkContent(result) {
  const structured = result.pagination
    ? { result: result.data, pagination: result.pagination }
    : result.data;
  return {
    content: [
      { type: "text", text: result.markdown },
      { type: "text", text: JSON.stringify(structured, null, 2) }
    ]
  };
}

server.setRequestHandler(CallToolRequestSchema, async request => {
  const name = request.params.name;
  const args = request.params.arguments || {};

  if (name === "torna_search_api") {
    const result = await searchTornaApi(args);
    return { content: [{ type: "text", text: result.markdown }] };
  }

  if (name === "torna_get_api_detail") {
    const result = await getTornaApiDetail(args);
    return { content: [{ type: "text", text: result.markdown }] };
  }

  if (name === "dingtalk_auth_status") {
    return dingtalkContent(await getDingTalkAuthStatus(args));
  }

  if (name === "dingtalk_auth_login") {
    return dingtalkContent(await loginDingTalk(args));
  }

  if (name === "dingtalk_search_groups") {
    return dingtalkContent(await searchDingTalkGroups(args));
  }

  if (name === "dingtalk_search_messages") {
    return dingtalkContent(await searchDingTalkMessages(args));
  }

  if (name === "dingtalk_list_messages") {
    return dingtalkContent(await listDingTalkMessages(args));
  }

  if (name === "dingtalk_list_all_messages") {
    return dingtalkContent(await listAllDingTalkMessages(args));
  }

  if (name === "zentao_collect_assigned_tasks") {
    const result = await collectAssignedZentaoTasks(args);
    return {
      content: [
        {
          type: "text",
          text: result.markdown
        },
        {
          type: "text",
          text: JSON.stringify(result, null, 2)
        }
      ]
    };
  }

  if (name === "zentao_analyze_tasks") {
    const analysis = analyzeZentaoTasks(args.tasks || []);
    const result = {
      ...analysis,
      markdown: formatZentaoAnalysisMarkdown(analysis)
    };
    return {
      content: [
        {
          type: "text",
          text: result.markdown
        },
        {
          type: "text",
          text: JSON.stringify(result, null, 2)
        }
      ]
    };
  }

  if (name === "zentao_collect_assigned_work_items") {
    const result = await collectAssignedZentaoWorkItems({ ...args, pageSize: 2000 });
    return {
      content: [
        { type: "text", text: result.markdown },
        { type: "text", text: JSON.stringify(result, null, 2) }
      ]
    };
  }

  if (name === "zentao_analyze_work_items") {
    const analysis = analyzeZentaoWorkItems(args.workItems || []);
    const result = {
      ...analysis,
      markdown: formatZentaoWorkItemAnalysisMarkdown(analysis)
    };
    return {
      content: [
        { type: "text", text: result.markdown },
        { type: "text", text: JSON.stringify(result, null, 2) }
      ]
    };
  }

  if (name === "zentao_schedule_tasks") {
    const result = await scheduleZentaoTasks(args);
    return {
      content: [
        { type: "text", text: `禅道 Task 排期完成：成功 ${result.succeeded.length}，失败 ${result.failed.length}。` },
        { type: "text", text: JSON.stringify(result, null, 2) }
      ]
    };
  }

  if (name === "zentao_resolve_bugs") {
    const result = await resolveZentaoBugs(args);
    return {
      content: [
        { type: "text", text: `禅道 Bug 解决完成：成功 ${result.succeeded.length}，失败 ${result.failed.length}。` },
        { type: "text", text: JSON.stringify(result, null, 2) }
      ]
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
