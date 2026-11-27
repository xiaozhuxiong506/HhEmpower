export const DEVELOPER_TABLE_COLUMNS = Object.freeze([
  "ID/链接",
  "标题",
  "场景",
  "代码模块",
  "共享影响",
  "处理人/截止"
]);

function cell(value, fallback = "未设置") {
  const text = Array.isArray(value) ? value.filter(Boolean).join("、") : String(value || "");
  return (text || fallback).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

function workItemLink(workItem) {
  if (!workItem.id) return cell(workItem.url, "待确认");
  if (!workItem.url) return `#${cell(workItem.id)}`;
  return `[${cell(workItem.id)}](${String(workItem.url).replace(/\)/g, "%29")})`;
}

function summaryCounts(result, scene, system) {
  return (result.systemGroups || [])
    .filter(group => group.system === system)
    .flatMap(group => group.modules || [])
    .flatMap(group => group.workItems || [])
    .filter(item => item.scene === scene).length;
}

function isScreenshotOnlyIssue(readIssues = []) {
  return readIssues.length > 0 && readIssues.every(issue => issue.includes("截图"));
}

function appendCollectionAudit(lines, result) {
  const workItems = result.workItems || [];
  const stats = result.collectionStats;
  if (!workItems.length && !stats) return;

  const completeCount = stats?.completeCount
    ?? workItems.filter(item => item.readStatus === "complete").length;
  const screenshotPendingCount = stats?.screenshotPendingCount
    ?? workItems.filter(item => item.readStatus === "partial" && isScreenshotOnlyIssue(item.readIssues)).length;
  const partialCount = stats?.partialCount
    ?? workItems.filter(item => item.readStatus === "partial" && !isScreenshotOnlyIssue(item.readIssues)).length;
  const failedItems = workItems.filter(item => item.readStatus === "failed");
  const failedCount = stats?.failedCount ?? failedItems.length;
  const durationLabel = typeof stats?.durationMs === "number"
    ? ` · 耗时 ${(stats.durationMs / 1000).toFixed(1)}s`
    : "";

  lines.push("## 采集对账", "");
  lines.push(
    `- 采集覆盖：共 ${workItems.length} 单（Task ${result.taskCount || 0} · Bug ${result.bugCount || 0}）｜完整 ${completeCount} · 含截图待读图 ${screenshotPendingCount} · 部分读取 ${partialCount} · 读取失败 ${failedCount}${durationLabel}`
  );
  if (failedItems.length) {
    const failedSummary = failedItems
      .map(item => `#${item.id || "未知"}（${(item.readIssues || ["读取失败"])[0]}）`)
      .join("；");
    lines.push(`- 失败明细：${failedSummary}`);
  }
  lines.push("");
}

function appendSummary(lines, result) {
  appendCollectionAudit(lines, result);
  lines.push("## 禅道工作项摘要", "");
  lines.push("| 场景 | 新贸易系统 | 旧贸易系统 | 展厅系统 | 待确认 | 合计 |");
  lines.push("|---|---:|---:|---:|---:|---:|");
  for (const scene of ["禅道需求", "禅道Bug"]) {
    const newTrade = summaryCounts(result, scene, "新贸易系统");
    const oldTrade = summaryCounts(result, scene, "旧贸易系统");
    const hall = summaryCounts(result, scene, "展厅系统");
    const unknown = summaryCounts(result, scene, "待确认");
    lines.push(`| ${scene} | ${newTrade} | ${oldTrade} | ${hall} | ${unknown} | ${newTrade + oldTrade + hall + unknown} |`);
  }
  lines.push("");
}

function appendDeveloperTable(lines, system, moduleGroup) {
  lines.push(`## ${system} · ${moduleGroup.projectType} · ${moduleGroup.module}`, "");
  lines.push(`| ${DEVELOPER_TABLE_COLUMNS.join(" | ")} |`);
  lines.push(`|${DEVELOPER_TABLE_COLUMNS.map(() => "---").join("|")}|`);

  for (const workItem of moduleGroup.workItems || []) {
    const owner = [workItem.assignee, workItem.deadline].filter(Boolean).join(" / ");
    const row = [
      workItemLink(workItem),
      cell(workItem.title, "待确认"),
      cell(workItem.scene, "待确认"),
      cell(workItem.module, "待分析"),
      cell(workItem.sharedImpact, "无"),
      cell(owner)
    ];
    lines.push(`| ${row.join(" | ")} |`);
  }
  lines.push("");

  // 详细处理方案是长文本，禁止放进表格单元格（会把行撑得极高）；
  // 按条目输出小节，方案写在对应代码块上方。
  for (const workItem of moduleGroup.workItems || []) {
    lines.push(`### #${cell(workItem.id, workItem.url)} ${cell(workItem.title, "待确认")}（${cell(workItem.scene, "待确认")}）`);
    lines.push(`- 详细处理方案与对应位置：${cell(workItem.handlingPlan, "待分析")}`);
    lines.push(`- 待确认项：${cell(workItem.pendingQuestions, "无")}`);
    lines.push(`- 所属项目/产品：${cell(workItem.project)} / ${cell(workItem.product)}`);
    lines.push(`- 创建者：${cell(workItem.creator)}`, "");
    if (workItem.readStatus) {
      const screenshotOnly = workItem.readStatus === "partial" && isScreenshotOnlyIssue(workItem.readIssues);
      const imageCount = (workItem.images || []).length;
      const label = screenshotOnly
        ? `文本完整（含 ${imageCount} 张截图待视觉核验）`
        : ({ complete: "读取完整", partial: "部分读取", failed: "读取失败" }[workItem.readStatus] || "待核对");
      lines.push(`- 读取状态：${label}`);
      lines.push(`- 读取问题：${cell(workItem.readIssues, "无")}`);
    }
    lines.push(`- 原始描述：${cell(workItem.description, "未读取或未提供")}`);
    if (workItem.content) lines.push(`- 原始内容：${cell(workItem.content)}`);
    if (workItem.remarks) lines.push(`- 备注原文：${cell(workItem.remarks)}`);
    for (const entry of workItem.history || []) {
      lines.push(`- 历史备注：${cell(entry.time, "时间未显示")} · ${cell(entry.author, "作者未显示")} · ${cell(entry.text, "截图备注")}`);
      for (const image of entry.images || []) lines.push(`  - 截图链接：${cell(image.url)} ${cell(image.alt, "")}`);
    }
    for (const image of workItem.images || []) {
      lines.push(`- 截图链接：${cell(image.url)} ${cell(image.alt, "")}`);
    }
    lines.push("");
  }
}

function formatLegacyAnalysis(result) {
  const groups = result.groups || [];
  const lines = [
    "# 禅道指派给我工作项分析",
    "",
    `- 工作项数：${result.workItemCount || 0}`,
    `- 任务数：${result.taskCount || 0}`,
    `- Bug 数：${result.bugCount || 0}`,
    `- 分组数：${groups.length}`,
    ""
  ];

  for (const group of groups) {
    const workItems = group.workItems || group.tasks || [];
    lines.push(`## ${group.module}（${group.workItemCount ?? workItems.length}）`);
    for (const workItem of workItems) {
      const label = workItem.kind === "bug" ? "Bug" : "任务";
      lines.push(`- ${label}：${workItem.title}${workItem.id ? `（#${workItem.id}）` : ""}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

export function formatZentaoWorkItemAnalysisMarkdown(result = {}) {
  if (!Array.isArray(result.systemGroups)) return formatLegacyAnalysis(result);
  const lines = ["# 禅道指派给我工作项分析", ""];
  appendSummary(lines, result);

  for (const systemGroup of result.systemGroups || []) {
    for (const moduleGroup of systemGroup.modules || []) {
      appendDeveloperTable(lines, systemGroup.system, moduleGroup);
    }
  }

  return lines.join("\n").trim();
}
