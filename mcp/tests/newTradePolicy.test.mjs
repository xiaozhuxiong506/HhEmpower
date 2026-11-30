import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function listMarkdownFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(path.join(repoRoot, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listMarkdownFiles(rel));
    } else if (entry.name.endsWith(".md") || entry.name.endsWith(".mdc")) {
      results.push(rel);
    }
  }
  return results;
}

test("profiles.md is the 3-system single source of truth and forbids ts* prefix guessing", () => {
  const profiles = read("skills/t-page/profiles.md");

  for (const pkgName of ["tsb-new-trade-erp-pc", "tsb-erp", "tsb-hall-user"]) {
    assert.ok(profiles.includes(pkgName), `profiles.md must register ${pkgName}`);
  }
  assert.match(profiles, /package\.json/);
  assert.match(profiles, /roleId:\s*17/);
  assert.match(profiles, /opHeaders\.ts/);
  assert.match(profiles, /严禁.*ts\*.*判为旧贸易|不作为系统判定依据/s);
  assert.match(profiles, /new-trade\.md/);
  assert.match(profiles, /new-trade-orchestration\.md/);
});

test("progress.md enforces real-time incremental updates and avoids batch dumping", () => {
  const progress = read("skills/t-page/progress.md");
  const examples = progress.split(/^## 实时回显示例\r?$/m)[1] ?? "";

  assert.match(progress, /立即输出/);
  assert.match(progress, /禁止囤积补打/);
  assert.match(progress, /不提前铺陈整张未执行清单/);
  assert.match(progress, /禁止预打印/);
  assert.match(progress, /双引鲸 · 交付就绪/);
  for (const stage of ["架构识别", "docs载入", "需求解析", "边界确认", "现状勘察", "方案落地", "双轨审校", "构建核验"]) {
    assert.ok(progress.includes(stage), `progress.md must define stage ${stage}`);
  }
  for (const icon of ["🐋", "🛡️", "🌀", "⚡", "⏳", "🫧", "🚨"]) {
    assert.ok(progress.includes(icon), `progress.md must keep icon ${icon}`);
  }
  assert.doesNotMatch(progress, /[🟣💜🔮🐳💙🌊]/u);
  assert.ok(examples.length > 0, "progress.md must include real-time output examples");
  assert.match(examples, /^🐋 双引鲸 · 新贸易研发引擎\r?$/m);
  assert.match(examples, /^🐋 双引鲸 · 交付就绪\r?$/m);
  assert.doesNotMatch(examples, /\b0[1-8]\b/);
  assert.doesNotMatch(examples, /主 Agent/);
});

test("new-trade.md covers docs strategy, quality standards, and all 20 t-* skills", () => {
  const newTrade = read("skills/t-page/new-trade.md");

  for (const required of [
    "tsb-new-trade-erp-pc",
    "docs/项目规范.md",
    "docs/框架规范.md",
    "docs/操作日志规范.md",
    "src/utils/opHeaders.ts",
    "roleId = 17",
    "新外贸系统",
    "双源核实",
    "克制实现",
    "新贸易规范审查",
    "新贸易代码终审",
    "最终版本构建核验",
    "新贸易现成能力速查地图",
    "estimateOperationColumnWidth",
    "unplugin",
    "yarn generate:unplugin-dts",
    "mock/menu.json",
    "禁止未经授权的隐式兜底",
    "贴出拟写代码片段",
    "产品要求：",
    "过于简单的代码不写注释"
  ]) {
    assert.ok(newTrade.includes(required), `new-trade.md must include: ${required}`);
  }

  const skillDirs = fs.readdirSync(path.join(repoRoot, "skills"), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name.startsWith("t-") && fs.existsSync(path.join(repoRoot, "skills", entry.name, "SKILL.md")))
    .map(entry => entry.name);

  assert.equal(skillDirs.length, 21, "expected 21 t-* skills");
  for (const skillName of skillDirs) {
    assert.ok(newTrade.includes(`\`${skillName}\``), `new-trade.md must map skill ${skillName}`);
  }
});

test("t-page-max routes New Trade to parallel orchestration while preserving legacy 22-role flow", () => {
  const maxSkill = read("skills/t-page-max/SKILL.md");
  const newTradeMax = read("skills/t-page-max/new-trade-orchestration.md");
  const legacyMax = read("skills/t-page-max/orchestration.md");

  assert.match(maxSkill, /tsb-new-trade-erp-pc.*new-trade-orchestration\.md/s);
  assert.match(maxSkill, /其他项目继续执行下文全量流程/);
  assert.match(maxSkill, /全部 22 个角色/);

  assert.match(newTradeMax, /NewTrade Context Packet/);
  assert.match(newTradeMax, /只派真正命中的角色/);
  assert.match(newTradeMax, /Wave 0/);
  assert.match(newTradeMax, /Wave 1/);
  assert.match(newTradeMax, /Wave 2/);
  assert.match(newTradeMax, /Wave 3/);
  assert.match(newTradeMax, /同波并行/);
  assert.match(newTradeMax, /t-spec/);
  assert.match(newTradeMax, /t-code/);
  assert.match(newTradeMax, /t-build/);
  assert.match(newTradeMax, /单轮聚合返工/);
  assert.match(newTradeMax, /单模块内聚落地/);
  assert.match(newTradeMax, /electron-builder/);
  assert.match(newTradeMax, /yarn browser:build/);
  assert.match(newTradeMax, /防卡死止损/);

  const tBuild = read("agents/t-build.md");
  const legacyOrch = read("skills/t-page/orchestration.md");
  assert.match(tBuild, /新旧贸易均严禁跑全仓 eslint/);
  assert.match(tBuild, /新旧贸易均严禁执行 `yarn build`/);
  assert.match(legacyOrch, /新旧贸易均严禁执行 `yarn build` 与全仓 eslint/);

  // Legacy 22-role orchestration remains intact
  assert.match(legacyMax, /22 角色执行清单/);
  assert.match(legacyMax, /1\. 范围定位/);
  assert.match(legacyMax, /9\. 运行验证/);
});

test("every t-* skill, agent, ERP command, and guidance rule routes New Trade cleanly", () => {
  const skillDirs = fs.readdirSync(path.join(repoRoot, "skills"), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name.startsWith("t-") && fs.existsSync(path.join(repoRoot, "skills", entry.name, "SKILL.md")))
    .map(entry => entry.name);

  for (const skillName of skillDirs) {
    const content = read(`skills/${skillName}/SKILL.md`);
    assert.match(
      content,
      /tsb-new-trade-erp-pc|新贸易/,
      `skills/${skillName}/SKILL.md must handle New Trade routing`
    );
  }

  const agentFiles = fs.readdirSync(path.join(repoRoot, "agents"))
    .filter(name => name.startsWith("t-") && name.endsWith(".md"));
  assert.equal(agentFiles.length, 22, "expected 22 t-* agents");

  for (const agentFile of agentFiles) {
    const content = read(`agents/${agentFile}`);
    assert.match(
      content,
      /tsb-new-trade-erp-pc|新贸易/,
      `agents/${agentFile} must handle New Trade routing`
    );
  }

  for (const cmd of ["commands/t-start.md", "commands/t-new-module.md", "commands/t-review.md", "commands/t-zentao-collect.md"]) {
    const content = read(cmd);
    assert.match(content, /tsb-new-trade-erp-pc/, `${cmd} must route tsb-new-trade-erp-pc`);
    assert.match(content, /new-trade\.md/, `${cmd} must link new-trade.md`);
  }

  const guidance = read("rules/t-agent-guidance.mdc");
  assert.match(guidance, /tsb-new-trade-erp-pc/);
  assert.match(guidance, /new-trade\.md/);
  assert.match(guidance, /new-trade-orchestration\.md/);
  assert.match(guidance, /progress\.md/);
});

test("t-oplog binds New Trade to roleId 17 and src/utils/opHeaders.ts without breaking legacy roles", () => {
  const oplog = read("skills/t-oplog/SKILL.md");

  assert.match(oplog, /TSBERP2.*tsb-new-trade-erp-pc.*新外贸系统.*`17`.*opHeaders\.ts/s);
  assert.match(oplog, /TSBERP.*tsb-erp.*外贸系统.*`16`.*operationLog\.ts/s);
  assert.match(oplog, /HALLERP.*tsb-hall-user.*`14`.*operationLog\.ts/s);
});

test("new-trade-page-checklist publishes the clean multi-line confirmation card and implementation map", () => {
  const checklist = read("skills/t-page/new-trade-page-checklist.md");
  const template = checklist.split(/^## 标准确认卡模板\r?$/m)[1]?.split(/^## /m)[0];
  assert.ok(template, "standard confirmation card template must exist");

  assert.match(template, /🐋 双引鲸 · 新贸易建页确认/);
  assert.doesNotMatch(template, /[🟣💜🔮🐳💙🌊]/u);
  assert.doesNotMatch(template, /主 Agent/);
  assert.doesNotMatch(template, /tsb-new-trade-erp-pc/);
  assert.doesNotMatch(template, /菜单与日志/);
  assert.doesNotMatch(template, /Torna/);
  assert.match(template, /^当前分支：/m);
  assert.match(template, /^调整模块：销售管理 - 销售报价（主单）\r?$/m);
  assert.match(template, /^接口文件：src\/api\/tsl\.ts\r?$/m);
  assert.match(template, /请确认本次建模块规格/);
  assert.match(template, /\n   \[A\] /);
  assert.match(template, /\n   \[B\] /);
  assert.doesNotMatch(template, /^\s*[-*]\s*\[[A-D]\]/m);

  for (const capability of [
    "TsListView",
    "useVxeExpand",
    "useTreeSubLeafIcon",
    "fetchListKeepSelection",
    "sortRowsByListOrder",
    "TsPrintExport",
    "TsPrintExportDialog",
    "useColWidthSave",
    "UserFinalPermission",
    "TsTableThumbImg",
    "TsCustomerDetailDrawer",
    "TsProductDetailDrawer",
    "TsCustomerSelectDialog",
    "TsManufacturerPicker",
    "TsOverlayDrawer",
    "TsMasterInfo",
    "useSeqSortHeader",
    "TsActionBtns",
    "estimateOperationColumnWidth"
  ]) {
    assert.ok(checklist.includes(capability), `checklist must cover ${capability}`);
  }

  for (const linked of ["skills/t-page/new-trade.md", "skills/t-module/SKILL.md", "commands/t-new-module.md", "agents/t-scaffold.md"]) {
    assert.match(read(linked), /new-trade-page-checklist\.md/, `${linked} must reference new-trade-page-checklist.md`);
  }
});

test("t-daily enforces Git-evidenced, de-AI-ified daily report generation with the company template", () => {
  const dailySkill = read("skills/t-daily/SKILL.md");
  const dailyCmd = read("commands/t-daily.md");

  assert.match(dailyCmd, /t-daily\/SKILL\.md/);
  for (const required of [
    "git log",
    "git status --short",
    "一、今日总结",
    "1. 任务进展",
    "1.1",
    "1.2 重点任务",
    "2. 线上问题",
    "2.1",
    "3. 会议/沟通",
    "3.1",
    "4. 技术优化",
    "4.1",
    "二、次日计划",
    "1. 工作计划",
    "2. 需要协助",
    "3. 风险预警",
    "书面语",
    "不夸大范围",
    "禁用空洞 AI 套话",
    "待确认"
  ]) {
    assert.ok(dailySkill.includes(required), `t-daily must include: ${required}`);
  }
});

test("all relative Markdown links in ERP skills, agents, commands, and rules resolve to existing files", () => {
  const files = [
    ...listMarkdownFiles("skills"),
    ...listMarkdownFiles("agents"),
    ...listMarkdownFiles("commands"),
    ...listMarkdownFiles("rules")
  ];
  const broken = [];
  const linkPattern = /\[[^\]]*\]\(([^)]+)\)/g;

  for (const relFile of files) {
    const fullFile = path.join(repoRoot, relFile);
    const content = fs.readFileSync(fullFile, "utf8");
    for (const match of content.matchAll(linkPattern)) {
      const rawTarget = match[1].trim();
      if (!rawTarget || /^(https?:|mailto:|#)/i.test(rawTarget)) continue;
      const targetPath = rawTarget.split("#")[0];
      if (!targetPath) continue;
      const resolved = path.resolve(path.dirname(fullFile), targetPath);
      if (!fs.existsSync(resolved)) {
        broken.push(`${relFile} -> ${rawTarget}`);
      }
    }
  }

  assert.deepEqual(broken, [], `Broken relative links:\n${broken.join("\n")}`);
});

test("output-format.md enforces structured 4-column tables, multi-scope code cards, blank lines, and formal style", () => {
  const outputFormat = read("skills/t-page/output-format.md");

  for (const required of [
    "字段",
    "国际化中文",
    "调整前",
    "调整后",
    "涉及范围",
    "①",
    "②",
    "±3 行",
    "空行",
    "书面语",
    "排比",
    "修辞",
    "---"
  ]) {
    assert.ok(outputFormat.includes(required), `output-format.md must include: ${required}`);
  }
  assert.match(outputFormat, /`A`.*`B`/s);

  for (const docPath of [
    "skills/t-page/progress.md",
    "skills/t-page/new-trade.md",
    "skills/t-page/SKILL.md",
    "skills/t-clarify/SKILL.md",
    "rules/t-agent-guidance.mdc"
  ]) {
    assert.ok(read(docPath).includes("output-format.md"), `${docPath} must reference output-format.md`);
  }
});
