# PC 后台 / 门户 · Vue3 架构 · pc-vue-architecture

> PC 浏览器端的 **Vue3 中后台架构规则库**：六层分层、三层 token、应用外壳与多标签缓存、权限双闸，配上 10 条能跑红的门禁。

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Skill" src="https://img.shields.io/badge/format-AI%20Skill-6f42c1">
  <img alt="Version" src="https://img.shields.io/badge/version-1.6.6-informational">
  <img alt="Vue" src="https://img.shields.io/badge/Vue-3.4-42B883">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-6-646CFF">
</p>

## 这是什么

一个可直接被 AI 编程助手加载的 **Skill**，也是一份可执行的架构规范。**只有一个端：桌面浏览器**，覆盖两种形态：

- **PC 后台**：登录后的管理端；
- **PC 门户**：公开页 + 登录后入口/工作台（差异见 `references/portal-extension.md`，共享同一套底座与门禁）。

它把"架构规范"落成**能红的判据**：技术栈、依赖图、目录结构、token、无障碍、路由、契约、元门禁、体积、收尾共 **10 条门禁**，每条都能自证（`selftest.mjs` 故意制造违规，证明门禁真的会红）。

规则、决策卡、量值表、模板、脚手架全在包内，**不引用任何工程文件**。

## 技术栈（不可协商的基线）

| 层 | 固定 | 禁止 |
|---|---|---|
| 框架 | **Vue 3.4+**（`<script setup lang="ts">` + TS strict） | Vue 2.x、Options API、`new Vue()` |
| 路由 | **vue-router 4.x** | vue-router 3.x、`window.location` 硬跳 |
| 状态 | **Pinia ≥2** | Vuex 3（Vuex 4 可共存，但不当主状态层） |
| 构建 | **Vite 6** | Vue CLI / `vue-cli-service` / 手配 webpack |
| UI | **Element Plus 2.x**（配适配层） | element-ui（Vue 2 版） |
| 语言 | **TypeScript 5**（strict） | `any`、`@ts-ignore` |
| 测试 | **Vitest + Playwright** | 只写单测或只写 E2E |
| 工具脚本 | Node 标准库 | 需要 `npm install` 才能跑的门禁 |

**机器判据**：`check_stack.mjs`（C1–C6 版本与 Vue 2 写法）+ `check_structure.mjs`（S2/S9/S10/S12）。
**存量 Vue 2 工程**：先升级（`@vue/compat` → `<script setup>` → Vite → Element Plus），`check_stack` 绿了再套其余规则。

## 架构

### 六层与依赖方向

```
┌──────────────────────────────────────────────┐
│ 装配层  main.ts（createApp / 插件 / 主题装配） │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 路由层  routes / guards / 动态注册 / 404 兜底  │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 外壳层  layouts（侧栏 / 顶栏 / 标签 / 内容区） │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 页面层  features/<域>/pages（只做编排 + 渲染） │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 能力层  composables / 域组件 / 域 api         │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 基础层  token / 请求 / 错误 / 权限 / 工具      │
└──────────────────────────────────────────────┘
```

**硬约束**：下层不许 import 上层（基础层 import 页面层、能力层 import 外壳层都是违规），否则"这层能不能单独测"这个判据永久失效。

| 层 | 职责 | 禁止 |
|---|---|---|
| 装配 | 建应用、装插件、装配主题与指令 | 业务逻辑、路由守卫 |
| 路由 | 路由表、守卫、动态注册、兜底、标题 | 页面里 `window.location` 硬跳 |
| 外壳 | 布局、导航、多标签、主题/密度切换 | 直接调业务接口（会话相关除外） |
| 页面 | 编排（取数/校验/跳转）+ 渲染 | 直连 axios、裸色值、单文件 >400 行 |
| 能力 | 可复用逻辑（分页、查询同步、导出、域组件） | 依赖具体页面的 props 形状 |
| 基础 | token、请求封装、错误模型、权限常量、工具 | 反向依赖任何上层 |

### token 三层与主题

L1 品牌色板 → L2 语义变量 → L3 组件取值，页面只允许消费 L3。默认**藏蓝主**（教育/政企场景：蓝=操作、红=强调、青=达标、金=荣誉）；**红金仅作可选预设**（`theme-red-gold.css`，只覆盖 L1/L2，不默认启用）。换主题只改 L1，密度三档，暗色只改 L2。

## 特点

- **六层单向依赖**：每层职责与禁止写死，`check_structure` 机器判。
- **10 条门禁 + 自证**：技术栈 / 依赖图 / 结构 / token / a11y / 路由 / 契约 / 元门禁 / 体积 / 收尾；`selftest.mjs` 证明每条会红，`explain.mjs` 解释规则，`report.mjs` 出健康度报告。
- **多标签缓存讲清边界**：`keep-alive` 三个坑（`<script setup>` 没有 name 导致 `include` 静默失效、LRU 上限、滚动归属），配 `TabsBar` 与 `stores/tabs.ts`。
- **表格与表单契约**：四种分页、四态与竞态取消、缓存键、筛选与 URL 同步；表单的校验时机、离开确认、幂等提交。
- **权限双闸**：路由守卫（能不能进）+ `v-permission` 指令 / `usePermission`（能不能点），权限码与菜单同源。
- **48 个坑**按 8 个根因族组织（布局 / 路由权限 / 缓存 / 精度 / 竞态 / 表单 / 样式 / 部署），每条含症状 + 根因 + 改法 + 怎么判。
- **有评测**：`evals/` 提供 A/B 任务集与 `score.mjs` 打分器（有技能 vs 无技能，出通过率 / 编造数 / 返工 / 自证四列数字）。
- **79 文件可运行骨架**：`scaffold.mjs` 一次生成 token、请求层、权限、外壳、表格表单示例、ADR、10 门禁、CI。

## 快速开始

需要 Node ≥ 18、pnpm ≥ 9、Git。

```bash
# 1. 体检 → 安装计划（默认只打印）
node scripts/doctor.mjs
node scripts/env/install.mjs

# 2. 生成 79 文件骨架
node scripts/scaffold.mjs --dir ../my-admin --name my-admin --title "我的后台" --dry
node scripts/scaffold.mjs --dir ../my-admin --name my-admin --title "我的后台"

cd ../my-admin
pnpm install
pnpm dev                 # 起开发服务器
node scripts/gates/check_all.mjs   # 10 条门禁一起跑

# 3. 加一个标准业务域（生成即过静态门禁）
node ../pc-vue-architecture/scripts/new-feature.mjs --name order --title "订单"
```

生成物是**骨架**：外壳、登录、四态、列表/表单示例、token、门禁都在；接真后端时改 `vite` 代理与 `.env.*`。

## 仓库结构

| 路径 | 作用 |
|---|---|
| `SKILL.md` | 总纲：分工、18 分册索引、三条铁律、版本敏感清单、硬规则 20 条、12 步摘要、门禁顺序 |
| `references/` | 18 个分册：工作流 / 架构 / token / 映射 / 外壳 / 数据表格 / 表单 / 鉴权 / 部署 / 性能 / 测试 / 踩坑 / 反哺 / 模板 / 进阶 / 决策 / 运营 / 门户 |
| `templates/` | 79 文件工程模板 + 业务域模板（纯文本，可读可 diff） |
| `scripts/scaffold.mjs` | 生成器（manifest 驱动、`--dry`、默认不覆盖） |
| `scripts/new-feature.mjs` | 生成标准业务域（README/types/api/index/List/Form），不自动改路由，打印可粘贴片段 |
| `scripts/doctor.mjs` / `env/` | 体检 + 按 OS 给安装计划（`--apply` 只跑可自动项） |
| `evals/` | A/B 任务集、标注模板、`score.mjs` 打分器 |
| `assets/` | 真实采集的运行输出（doctor / scaffold / selftest），对照用 |
| `verify.mjs` | 技能包自检（体积、frontmatter、悬挂路径、项目信息泄漏） |
| `SKILL.en.md` / `VERSION` | 英文入口 / 版本号 |

## 作为 AI Skill 安装

```bash
git clone https://github.com/xjhWithC/pc-vue-architecture-skills.git \
  ~/.agents/skills/pc-vue-architecture

# 或放进具体工程：<项目>/.claude/skills/ 、<项目>/.agents/skills/
node ~/.agents/skills/pc-vue-architecture/verify.mjs   # 装完先自检
```

技能没出现，先跑 `node verify.mjs`。没有技能机制时贴 `PROMPT.md` 或 `CONDENSED.md`（一页速查，可整页粘进任意模型）。

## 适用与边界

**适用**：PC 后台 / 门户的 Vue3 工程设计与改造、token 与暗色/密度、应用外壳与多标签、表格表单契约、权限、性能预算、门禁与 CI、评审别人的 Vue3 工程。

**不适用**：Vue 2 / Options API / Element UI 工程（先升级再套规则）；桌面客户端、移动端、小程序；需要 SSR 的项目（模板按 Vite + SPA 组织）；微前端拆分（`advanced-design.md` 说明了为什么不做与替代路径）。

## 相关技能（同系列）

| Skill | 技术栈 | 解决什么 |
|---|---|---|
| [java-backend-architecture-skills](https://github.com/xjhWithC/java-backend-architecture-skills) | Spring Boot 3 · MyBatis · MySQL · Redis | 服务端分层、事务边界、鉴权与多模块骨架 |
| [kotlin-kmp-android-skills](https://github.com/xjhWithC/kotlin-kmp-android-skills) | Kotlin · Compose · KMP | 纯 Kotlin 安卓 0→1、共享层与设备门禁 |
| [pc-react-architecture-skills](https://github.com/xjhWithC/pc-react-architecture-skills) | React 18 · TS · Vite · AntD 5 | 同一套 PC 端架构的 React 版本 |
| [rn-android-app-skills](https://github.com/xjhWithC/rn-android-app-skills) | React Native 0.81 | RN 安卓 0→1 与 release 交付 |
| [vue-flutter-translate-skills](https://github.com/xjhWithC/vue-flutter-translate-skills) | Vue3 → Flutter · 四端 | 把 Vue 页面逐页翻译成 Flutter |

## 许可证

[MIT](LICENSE) —— 可商用、可修改、可再分发，保留版权声明即可。
