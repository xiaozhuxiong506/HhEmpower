import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeZentaoTasks,
  analyzeZentaoWorkItems,
  classifyTaskModule,
  groupTasksByModule,
  groupWorkItemsBySystemAndModule,
  groupWorkItemsByModule,
  mapZentaoSystem,
  normalizeWorkItem,
  normalizeTaskText,
  toAgentExecutionPlan
} from "../src/zentaoAnalyzer.mjs";

test("normalizes Zentao scene, ownership facts, and ERP system", () => {
  const task = normalizeWorkItem({
    kind: "task",
    title: "采购单调整",
    project: "TSBERP一期",
    product: "TSBERP1.0",
    creator: "林彦林",
    assignee: "黄河",
    deadline: "2026-09-02",
    status: "未开始",
    priority: "3"
  });

  assert.deepEqual(
    {
      scene: task.scene,
      project: task.project,
      product: task.product,
      system: task.system,
      creator: task.creator,
      assignee: task.assignee,
      deadline: task.deadline,
      status: task.status,
      priority: task.priority
    },
    {
      scene: "禅道需求",
      project: "TSBERP一期",
      product: "TSBERP1.0",
      system: "旧贸易系统",
      creator: "林彦林",
      assignee: "黄河",
      deadline: "2026-09-02",
      status: "未开始",
      priority: "3"
    }
  );

  const bug = normalizeWorkItem({ kind: "bug", title: "展厅页面错误", project: "HALLERP二期", product: "HALLERP1.0" });
  assert.equal(bug.scene, "禅道Bug");
  assert.equal(bug.system, "展厅系统");
});

test("does not guess a system when project and product conflict", () => {
  assert.equal(mapZentaoSystem({ project: "HALLERP", product: "TSBERP1.0" }), "待确认");
  assert.equal(mapZentaoSystem({ project: "其他项目", product: "" }), "待确认");
});

test("routes confirmed system versions and PC API APP project labels", () => {
  for (const [code, system] of [
    ["TSBERP2.0", "新贸易系统"],
    ["TSBERP1.0", "旧贸易系统"],
    ["HALLERP1.0", "展厅系统"]
  ]) {
    for (const projectType of ["PC", "API", "APP"]) {
      const item = normalizeWorkItem({
        title: "采购单调整",
        project: `${code}-${projectType}`,
        product: code
      });
      assert.equal(item.system, system);
      assert.equal(item.projectType, projectType);
    }
  }

  assert.equal(normalizeWorkItem({ project: "tsberp2.0pc" }).projectType, "PC");
  assert.equal(normalizeWorkItem({ project: "TSBERP1.0_API" }).projectType, "API");
  assert.equal(normalizeWorkItem({ project: "HALLERP1.0 APP小组" }).projectType, "APP");
});

test("keeps ambiguous ownership out of PC development", () => {
  for (const item of [
    { project: "TSBERP2.0-PC", product: "TSBERP1.0" },
    { project: "TSBERP2.0-PC", product: "HALLERP1.0" },
    { project: "TSBERP2.01-PC" },
    { project: "TSBERP3.0-PC", product: "TSBERP1.0" },
    { project: "TSBERP3-PC", product: "TSBERP2.0" },
    { project: "HALLERP2-PC", product: "HALLERP1.0" },
    { project: "TSBERP一期-PC" }
  ]) {
    const analysis = analyzeZentaoWorkItems([{ ...item, title: "采购单调整" }]);
    assert.equal(analysis.workItems[0].system, "待确认");
    assert.equal(analysis.agentPlan.length, 0);
  }
  for (const item of [
    { project: "TSBERP2.0-PC", product: "TSBERP2.0-API" },
    { project: "TSBERP2.0 PC/API" },
    { project: "TSBERP2.0-RPC", title: "PC 页面调用 API" },
    { project: "TSBERP2.0", title: "APP 页面" }
  ]) {
    const analysis = analyzeZentaoWorkItems([{ ...item, title: item.title || "采购单调整" }]);
    assert.equal(analysis.workItems[0].projectType, "待确认");
    assert.ok(analysis.workItems[0].pendingQuestions.includes("项目类型待确认"));
    assert.equal(analysis.agentPlan.length, 0);
  }
});

test("separates same-module systems and project types before developer handoff", () => {
  const analysis = analyzeZentaoWorkItems([
    { id: "new-pc", project: "TSBERP2.0-PC" },
    { id: "old-pc", project: "TSBERP1.0-PC" },
    { id: "hall-pc", project: "HALLERP1.0-PC" },
    { id: "new-api", project: "TSBERP2.0-API" },
    { id: "new-app", project: "TSBERP2.0-APP" },
    { id: "unknown", project: "TSBERP2.0" }
  ].map(item => ({ ...item, title: "采购单调整", module: "采购模块" })));

  assert.equal(analysis.workItemCount, 6);
  assert.equal(analysis.groups.length, 6);
  assert.ok(analysis.groups.every(group => group.workItems.length === 1));
  assert.equal(analysis.agentPlan.length, 3);
  assert.ok(analysis.agentPlan.every(plan => plan.projectType === "PC"));
  assert.equal(new Set(analysis.agentPlan.map(plan => plan.agentName)).size, 3);
  const newPlan = analysis.agentPlan.find(plan => plan.system === "新贸易系统");
  assert.match(newPlan.prompt, /tsb-new-trade-erp-pc/);
  assert.match(newPlan.prompt, /docs/);
  assert.match(newPlan.prompt, /TSBERP2\.0-PC/);
  assert.doesNotMatch(newPlan.prompt, /anchors\.md/);
  const oldPlan = analysis.agentPlan.find(plan => plan.system === "旧贸易系统");
  assert.match(oldPlan.prompt, /tsb-erp/);
  assert.match(oldPlan.prompt, /原有流程/);
  assert.doesNotMatch(analysis.agentPlan.map(plan => plan.prompt).join("\n"), /禅道ID：new-api|禅道ID：new-app|禅道ID：unknown/);
});

test("carries the complete reading evidence into the eligible work item handoff", () => {
  const history = [
    { id: "1", author: "张三", time: "2026-10-18 09:00:00", text: "补充详情页展示" },
    { id: "2", author: "李四", time: "2026-10-19 10:00:00", text: "更正：只改列表" }
  ];
  const analysis = analyzeZentaoWorkItems([
    { id: "1", title: "采购单调整", project: "TSBERP2.0-PC", readStatus: "complete", history },
    { id: "2", title: "采购单调整", project: "TSBERP2.0-PC", readStatus: "partial", readIssues: ["历史未加载完"] },
    { id: "3", title: "采购单调整", project: "TSBERP2.0-PC", readStatus: "failed", readIssues: ["工单编号不匹配"] },
    { id: "4", title: "采购单调整", project: "TSBERP2.0-PC", readStatus: "complete", readIssues: ["截图尚未查看"] }
  ]);
  assert.equal(analysis.workItemCount, 4);
  assert.deepEqual(analysis.workItems[0].history, history);
  assert.equal(analysis.agentPlan.length, 1);
  assert.equal(analysis.agentPlan[0].workItemCount, 1);
  assert.match(analysis.agentPlan[0].prompt, /2026-10-18.*张三.*补充详情页展示/s);
  assert.match(analysis.agentPlan[0].prompt, /2026-10-19.*李四.*更正：只改列表/s);
  assert.doesNotMatch(analysis.agentPlan[0].prompt, /禅道ID：2|禅道ID：3|禅道ID：4/);
  assert.ok(analysis.workItems[1].pendingQuestions.includes("历史未加载完"));
  const imageHistory = [{ id: "88", author: "张三", time: "2026-10-19", text: "", images: [{ url: "http://example/note.png", alt: "字段要求" }] }];
  const imageAnalysis = analyzeZentaoWorkItems([
    { id: "5", title: "采购单调整", project: "TSBERP2.0-PC", history: imageHistory, readStatus: "partial", readIssues: ["截图未读"] }
  ]);
  assert.deepEqual(imageAnalysis.workItems[0].history, imageHistory);
  assert.equal(imageAnalysis.agentPlan.length, 0);
});

test("groups normalized work items by system and module", () => {
  const groups = groupWorkItemsBySystemAndModule([
    { kind: "task", title: "采购订单新增", product: "TSBERP1.0", module: "采购模块" },
    { kind: "bug", title: "采购订单报错", product: "TSBERP1.0", module: "采购模块" },
    { kind: "bug", title: "展厅订单报错", product: "HALLERP1.0", module: "销售模块" }
  ]);

  assert.deepEqual(
    groups.map(systemGroup => ({
      system: systemGroup.system,
      modules: systemGroup.modules.map(moduleGroup => ({
        module: moduleGroup.module,
        ids: moduleGroup.workItems.map(item => item.title)
      }))
    })),
    [
      {
        system: "旧贸易系统",
        modules: [{ module: "采购模块", ids: ["采购订单新增", "采购订单报错"] }]
      },
      {
        system: "展厅系统",
        modules: [{ module: "销售模块", ids: ["展厅订单报错"] }]
      }
    ]
  );
});

test("classifies common ERP module keywords", () => {
  assert.equal(
    classifyTaskModule({
      title: "采购模块-复制产品后供应商价格未带出",
      description: "采购单新增时产品资料字段异常"
    }),
    "采购模块"
  );

  assert.equal(
    classifyTaskModule({
      title: "销售订单详情页按钮权限异常",
      description: "客户报价后生成销售订单失败"
    }),
    "销售模块"
  );

  assert.equal(
    classifyTaskModule({
      title: "仓库入库单列表查询字段缺失",
      description: "库存流水筛选条件不完整"
    }),
    "库存仓储模块"
  );

  assert.equal(
    classifyTaskModule({
      title: "登录后菜单折叠状态不正确",
      description: "没有明显业务关键词"
    }),
    "公共基础模块"
  );

  assert.equal(
    classifyTaskModule({
      title: "产品资料-新增货号校验异常",
      description: "列表导出字段缺失"
    }),
    "产品管理"
  );

  assert.equal(
    classifyTaskModule({
      title: "厂商管理列表 LOGO 图片加载优化",
      description: "列表虚拟滚动渲染卡顿"
    }),
    "厂商管理"
  );

  assert.equal(
    classifyTaskModule({
      title: "客户管理-新增唛头默认勾选",
      description: "客户详情抽屉联动"
    }),
    "客户管理"
  );

  assert.equal(
    classifyTaskModule({
      title: "综合设置-国家资料维护",
      description: "币种与国家字典配置"
    }),
    "综合设置"
  );
});

test("normalizes empty Zentao description placeholders", () => {
  assert.equal(normalizeTaskText("暂无描述"), "");
  assert.equal(normalizeTaskText(" 暂无描述\n"), "");
  assert.equal(normalizeTaskText("暂无"), "");
  assert.equal(normalizeTaskText("  修复列表字段  "), "修复列表字段");
});

test("groups tasks by module and emits multi-agent execution prompts", () => {
  const tasks = [
    {
      id: "101",
      project: "TSBERP1.0-PC",
      url: "http://hallzd.internal.tsb.com/zentao/task-view-101.html",
      title: "采购订单复制产品失败",
      description: "产品资料复制后采购价格字段为空",
      remarks: "复现环境 trade.tsbsoft.com"
    },
    {
      id: "102",
      project: "TSBERP1.0-PC",
      url: "http://hallzd.internal.tsb.com/zentao/task-view-102.html",
      title: "销售订单导出缺少客户字段",
      description: "销售列表导出字段不全",
      remarks: ""
    },
    {
      id: "103",
      project: "TSBERP1.0-PC",
      url: "http://hallzd.internal.tsb.com/zentao/task-view-103.html",
      title: "采购供应商选择弹窗分页错误",
      description: "供应商列表分页切换后未刷新",
      remarks: ""
    }
  ];

  const groups = groupTasksByModule(tasks);

  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map(group => group.module), ["采购模块", "销售模块"]);
  assert.equal(groups[0].tasks.length, 2);
  assert.equal(groups[1].tasks.length, 1);

  const plan = toAgentExecutionPlan(groups);
  assert.equal(plan.length, 2);
  assert.equal(plan[0].agentName, "t-mod-旧贸易系统-PC-采购模块");
  assert.match(plan[0].prompt, /采购订单复制产品失败/);
  assert.match(plan[0].prompt, /供应商选择弹窗分页错误/);
  assert.match(plan[1].prompt, /销售订单导出缺少客户字段/);
});

test("analyzes mixed Zentao tasks and bugs as work items", () => {
  const analysis = analyzeZentaoWorkItems([
    { id: "1", kind: "task", title: "采购订单增加审批详情", project: "TSBERP1.0-PC" },
    { id: "2", kind: "bug", title: "销售出货生成应收单报错", project: "TSBERP1.0-PC" }
  ]);

  assert.equal(analysis.workItemCount, 2);
  assert.equal(analysis.taskCount, 1);
  assert.equal(analysis.bugCount, 1);
  assert.deepEqual(
    analysis.groups.flatMap(group => group.workItems.map(item => item.kind)),
    ["task", "bug"]
  );
  assert.match(
    analysis.agentPlan.find(plan => plan.module === "销售模块").prompt,
    /类型：Bug/
  );
  assert.match(analysis.agentPlan[0].prompt, /completed/);
  assert.match(analysis.agentPlan[0].prompt, /verified/);
  assert.match(analysis.agentPlan[0].prompt, /completionSummary/);
});

test("normalizes unknown work item kinds to task", () => {
  assert.equal(normalizeWorkItem({ kind: "story", title: "新增报表" }).kind, "task");
});

test("preserves explicit module values without normalization", () => {
  assert.equal(
    normalizeWorkItem({ module: "  自定义模块  ", title: "新增报表" }).module,
    "  自定义模块  "
  );
  assert.equal(normalizeWorkItem({ module: 42, title: "新增报表" }).module, 42);
});

test("keeps tasks synchronized with workItems through mutation and reassignment", () => {
  const [group] = groupWorkItemsByModule([
    { kind: "task", title: "采购订单增加审批详情" }
  ]);

  assert.ok(Object.keys(group).includes("tasks"));
  assert.strictEqual(group.tasks, group.workItems);

  group.tasks.push({ kind: "bug", title: "采购订单审批报错" });
  assert.equal(group.workItems.length, 2);
  assert.equal(group.workItemCount, 2);
  assert.equal(group.taskCount, 1);
  assert.equal(group.bugCount, 1);

  const tasksReplacement = [{ kind: "task", title: "采购订单修改" }];
  group.tasks = tasksReplacement;
  assert.strictEqual(group.workItems, tasksReplacement);
  assert.strictEqual(group.tasks, tasksReplacement);
  assert.equal(group.workItemCount, 1);
  assert.equal(group.taskCount, 1);
  assert.equal(group.bugCount, 0);

  const workItemsReplacement = [{ kind: "bug", title: "采购订单保存报错" }];
  group.workItems = workItemsReplacement;
  assert.strictEqual(group.tasks, workItemsReplacement);
  assert.equal(group.workItemCount, 1);
  assert.equal(group.taskCount, 0);
  assert.equal(group.bugCount, 1);

  const serializedGroup = JSON.parse(JSON.stringify(group));
  assert.equal(serializedGroup.workItemCount, 1);
  assert.equal(serializedGroup.taskCount, 0);
  assert.equal(serializedGroup.bugCount, 1);
});

test("counts mixed same-module work items and sorts groups by work item count", () => {
  const analysis = analyzeZentaoWorkItems([
    { kind: "task", title: "销售订单增加审批详情", project: "TSBERP1.0-PC" },
    { kind: "bug", title: "销售出货生成应收单报错", project: "TSBERP1.0-PC" },
    { kind: "task", title: "采购订单增加审批详情", project: "TSBERP1.0-PC" }
  ]);

  assert.deepEqual(analysis.groups.map(group => group.module), ["销售模块", "采购模块"]);

  const salesGroup = analysis.groups[0];
  assert.equal(salesGroup.workItemCount, 2);
  assert.equal(salesGroup.taskCount, 1);
  assert.equal(salesGroup.bugCount, 1);

  const salesPlan = analysis.agentPlan[0];
  assert.equal(salesPlan.workItemCount, 2);
  assert.equal(salesPlan.taskCount, 1);
  assert.equal(salesPlan.bugCount, 1);
});

test("analyzeZentaoTasks treats inputs carrying bug kinds as tasks", () => {
  const analysis = analyzeZentaoTasks([
    { kind: "bug", title: "销售出货生成应收单报错", project: "TSBERP1.0-PC" }
  ]);

  assert.equal(analysis.taskCount, 1);
  assert.equal(analysis.groups[0].taskCount, 1);
  assert.equal(analysis.agentPlan[0].taskCount, 1);
  assert.equal(analysis.groups[0].workItems[0].kind, "task");
  assert.match(analysis.agentPlan[0].prompt, /类型：任务/);
});
