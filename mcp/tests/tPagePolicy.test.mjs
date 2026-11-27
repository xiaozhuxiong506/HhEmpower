import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const skill = fs.readFileSync(path.join(repoRoot, "skills/t-page/SKILL.md"), "utf8");
const outputContract = skill.split(/^## 输出契约\r?$/m)[1]?.split(/^## /m)[0];
const overviewTemplate = outputContract?.match(/```markdown\r?\n([\s\S]*?)\r?\n```/)?.[1];

test("plugin discovery exposes both page modes once and matches the documented skill count", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, ".cursor-plugin/plugin.json"), "utf8"));
  const skillsRoot = path.resolve(repoRoot, manifest.skills);
  const skillNames = fs.readdirSync(skillsRoot).filter(name =>
    fs.existsSync(path.join(skillsRoot, name, "SKILL.md"))
  );
  const commandsRoot = path.resolve(repoRoot, manifest.commands);

  for (const name of ["t-page", "t-page-max"]) {
    assert.equal(skillNames.filter(item => item === name).length, 1, `${name} must be discoverable`);
    const entry = fs.readFileSync(path.join(skillsRoot, name, "SKILL.md"), "utf8");
    assert.equal(entry.match(/^name: ([^\r\n]+)$/m)?.[1], name);
    assert.equal(fs.existsSync(path.join(commandsRoot, `${name}.md`)), false, `${name} must not also be a command`);
  }

  const readme = fs.readFileSync(path.join(repoRoot, "README.md"), "utf8");
  const documentedCount = readme.match(/^\| Skills \| (\d+) \|/m)?.[1];
  assert.ok(documentedCount, "README must publish the skill count");
  assert.equal(Number(documentedCount), skillNames.length);
});

test("t-page overview template contains the required Markdown list fields", () => {
  assert.ok(overviewTemplate, "Markdown overview template must exist");
  const fields = overviewTemplate
    .split(/\r?\n/)
    .filter(line => line.startsWith("- "))
    .map(line => line.slice(2).split("：")[0]);

  assert.deepEqual(fields, [
    "【理解用户需求】",
    "归属系统",
    "归属模块",
    "参与当前模块 Git 修改人",
    "预计改动文件/行数",
    "现成可复用能力"
  ]);
  assert.match(overviewTemplate, /归属系统.*贸易系统.*展厅系统/);
  assert.match(overviewTemplate, /^  - utils：/m);
  assert.match(overviewTemplate, /^  - hook：/m);
  assert.match(overviewTemplate, /^  - fieldMapping(?:（[^）]*）)?：/m);
});

test("t-page overview is evidence-based and scoped to the current module", () => {
  assert.match(skill, /先读.*profiles\.md.*anchors\.md.*再输出/s);
  assert.match(skill, /当前模块.*Git|Git.*当前模块/s);
  assert.match(skill, /无法确认.*待确认|待确认.*无法确认/s);
  assert.match(skill, /不得猜测|不能猜测/);
  assert.match(skill, /只.*当前模块|仅.*当前模块/s);
  assert.ok(overviewTemplate, "overview template must exist before checking its fields");
  assert.doesNotMatch(overviewTemplate, /HEAD|工作区状态/);
});

test("new trade tasks render the whale-blue progress panel with honest statuses", () => {
  const progress = fs.readFileSync(path.join(repoRoot, "skills/t-page/progress.md"), "utf8");
  const standards = fs.readFileSync(path.join(repoRoot, "skills/t-standards/SKILL.md"), "utf8");
  const workflow = fs.readFileSync(path.join(repoRoot, "skills/t-workflow/SKILL.md"), "utf8");

  assert.match(skill, /tsb-new-trade-erp-pc.*progress\.md.*到此结束分流/s);
  assert.match(skill, /其他项目继续执行下文原流程，不使用进度回显/);
  for (const icon of ["🐋", "🛡️", "🌀", "⚡", "⏳", "🫧", "🚨"]) {
    assert.ok(progress.includes(icon), `progress.md must define icon ${icon}`);
  }
  assert.match(progress, /阶段顺序固定.*按需裁剪/s);
  assert.match(progress, /禁止预打印/s);
  assert.match(progress, /不涉及.*必须.*依据/s);
  assert.match(progress, /双引鲸 · 交付就绪/);
  assert.match(progress, /不替代任何治理/s);
  assert.match(readGuidance(), /progress\.md.*双引鲸进度回显/);
});

test("old flow content stays scoped away from new trade tasks", () => {
  assert.match(skill, /均属原流程，只约束旧贸易与展厅任务/s);
  assert.match(skill, /新贸易任务不输出页面任务概览.*不叠加第二套概览/s);
  assert.match(skill, /新贸易任务只适用下表的 progress\.md 行/s);
  assert.doesNotMatch(skill, /任何触发 `t-page`/);
  assert.match(readStandards(), /命中新贸易.*只保留职责边界、事实核对和最小充分实现治理.*`docs\/` 为准/s);
  assert.match(readWorkflow(), /命中新贸易.*以目标项目 `docs\/` 为准.*不使用旧贸易画像/s);
});

function readGuidance() {
  return fs.readFileSync(path.join(repoRoot, "rules/t-agent-guidance.mdc"), "utf8");
}

function readStandards() {
  return fs.readFileSync(path.join(repoRoot, "skills/t-standards/SKILL.md"), "utf8");
}

function readWorkflow() {
  return fs.readFileSync(path.join(repoRoot, "skills/t-workflow/SKILL.md"), "utf8");
}
