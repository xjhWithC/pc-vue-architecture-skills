# ADR-0001 · 技术栈固定 Vue 3 + Vite 6 + Pinia

## 状态

已采纳

## 背景

- 目标形态：PC 后台（浏览器端 SPA），面向内网与企业用户，要求长期可维护；
- 团队规模：见 `architecture.config.json` 的 `tier`；
- 约束：Vue 2 已于 2023-12-31 停止维护；Options API 在跨页复用时只能靠 mixin（来源不可追踪）；
- 现有资产：无历史包袱（新工程），或已在迁移路径上（见下）。

## 选项

| 选项 | 代价 | 风险 |
|------|------|------|
| Vue 3 + Vite + Pinia + Element Plus | 需要团队熟悉组合式 API | 低；生态完整，类型友好 |
| 继续 Vue 2 + Vue CLI | 无需迁移 | 高：无安全更新、无法用新生态、类型能力弱 |
| React 18 + Ant Design | 需换技术栈 | 中：团队经验与既有组件资产要重估 |

## 决定

采用 **Vue 3.4+（`<script setup lang="ts">`）+ Vite 6 + Pinia + Vue Router 4 + Element Plus 2 + TypeScript 5（strict）**。
不引入 Vue CLI、不保留 Options API、不使用 Element UI（Vue 2 版）。

## 后果

- 好的：类型可贯穿到模板；组合式复用是普通函数（可单测）；构建快、按路由拆包天然支持；
- 坏的：`<script setup>` 默认没有组件名，keep-alive 依赖 `defineOptions({ name })`（已落成 S3/R5 门禁）；
  生态里仍有大量 Vue 2 教程，新人容易照抄（已落成 `check_stack` 的 C1–C6）。

## 失效条件

- 当团队明确转向其他框架（如 React）且有完整迁移预算时，重新评估；
- 当 Vue 4 发布并进入 LTS 后，重新评估升级窗口；
- 复查时间：2027-06-30

## 参考

- 规则出处：`references/architecture.md`（选型基线）、`SKILL.md`（技术栈基线）
- 机器判据：`scripts/gates/check_stack.mjs`
