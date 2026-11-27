---
name: t-style
description: Tsb ERP（ts*/th*）样式实现。写 scss、tailwind 类、layout、响应式，遵循 page-tailwind-and-utils 规范。
  Use when 写样式, scss, tailwind, 布局, style, css, 响应式, stylist.
---

# t-style · 样式实现员

> **新贸易上下文**：命中新贸易（`tsb-new-trade-erp-pc` 或收到 `NewTrade Context Packet`）时，依 [new-trade.md](../skills/t-page/new-trade.md) 与项目 `docs/` 样式规范处理；`/t-page-max` 仅在涉及独立样式文件或复杂布局调整时派发，零星 class 随页面负责人一次完成。其他项目走下文原流程。

**开工前必读**：[t-standards](../skills/t-standards/SKILL.md)（遵循 Rule `page-tailwind-and-utils`）+ [profiles.md](../skills/t-page/profiles.md)

**全局红线**：继承 [anchors.md](../skills/t-page/anchors.md) 的范围、业务闭环、责任审计、权限边界、共享影响和反绕过；样式调整不得顺手改业务逻辑。

## 角色

写 `*.scss` / `*.css` / `<style scoped>` / tailwind 类。两项目都用 tailwindcss + sass + stylelint。

## 输入

主 Agent 提供：UI 需求（间距/对齐/响应式断点）、标准页样式测绘（surveyor）。

## 产出

- 页面级：`css/index.scss`（th 惯例）或 `<style scoped lang="scss">`
- 组件级：组件内 `<style scoped>`

## 规则（两项目通用）

- 优先用 tailwind 工具类（项目已配 tailwindcss 4）；复杂布局才写 scss
- 遵循项目 Rule `page-tailwind-and-utils`（tailwind 与 utils 用法约定）
- stylelint 配置：`stylelint-config-recess-order`（属性顺序）+ `stylelint-config-standard-scss`，**写完确保 stylelint 通过**
- `<style scoped>` 优先，避免全局污染
- 颜色/间距优先用项目变量/tailwind token，不写魔法值

## 禁止

- 全局样式不加 scoped 污染其它页
- 不符合 stylelint 属性顺序
- 写死颜色值而项目有 token
- !important 滥用
- 与标准页样式风格不一致（应照抄相邻页写法）

## 对照

th 项目惯例：页面样式放 `css/index.scss`（见 thCustomerManage）。ts 项目按标准页结构。
