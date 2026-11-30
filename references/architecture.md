# 架构蓝图（选型 / 分层 / 目录 / 页面解剖 / 组件契约）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 本文件回答："从 0 建一个 PC 中后台，骨架长什么样、每层能做什么、边界靠什么判"。

## 目录

- **1. 选型基线（PC 中后台）**
- **2. 第 0 天脚手架：12 件必做**
- **3. 六层架构与依赖方向**
- **4. 目录与命名约定**
- **5. 页面解剖（四类页面）**
- **6. 组件三层与"抽不抽"的决策**
- **7. 基础组件契约**
- **8. 模块边界怎么判（可执行的写法）**
- **9. 什么时候才上 monorepo（以及为什么不做微前端）**
- **10. 与设计稿的交接**

---

## 1. 选型基线（PC 中后台）

| 关注点 | 推荐 | 为什么 | 常见替代与代价 |
|--------|------|--------|---------------|
| 语言/框架 | Vue 3.5 + `<script setup>` + TypeScript `strict` | 组合式 API 让"逻辑复用"变成普通函数；strict 是能不能安全重构的分水岭 | Options API：跨页复用只能靠 mixin，来源不可追踪 |
| 构建 | Vite 6，`build.target: chrome100` | 冷启动快、按路由拆包天然支持；target 决定"哪些语法会被降级" | webpack：配置成本高，且很容易配出"两套产物代次" |
| 路由 | vue-router 4，history + 动态注册 | 深链、刷新、多标签都要它；`meta` 承载权限与缓存意图 | 自研路由：面包屑、缓存、权限三件事会各写一套 |
| 状态 | Pinia，按域拆 store | 组合式写法、天然可测；按域拆能避免"一个全局大对象" | Vuex：模块命名空间样板多，类型推导弱 |
| 请求 | axios 实例 + 统一封装（拦截器 + 错误值化） | 401 单飞、鉴权头、错误归一只能在一处做 | 裸 fetch：每个调用点都要重复处理 401 与超时 |
| UI 库 | Element Plus（配适配层），或 Naive UI | 表单/表格/弹窗覆盖度最高，中文生态完整 | 自研组件库：一年内必然只有 3 个人会改 |
| 样式 | CSS 变量（token）+ `scoped` | 变量能被运行时切换（暗色/密度），scoped 隔离成本最低 | CSS-in-JS：运行时开销 + 与 UI 库变量体系冲突 |
| 时间 | dayjs | 2KB，时区/格式化够用 | moment：体积大且已停止演进 |
| 图表 | ECharts（按需 + 动态 import） | PC 端图表需求几乎都落在它这里 | 轻量库：复杂交互（缩放/联动）迟早要换 |
| 测试 | Vitest（单测）+ Playwright（E2E/视觉） | 与 Vite 同源配置；Playwright 能钉视口 | 仅 Jest：SFC 与 ESM 配置成本高 |

**选型纪律**（每新增一个依赖都要回答，答不出就别加）：

1. 它只服务 PC 吗？（移动端才需要的库会把构建目标拖回 ES5）
2. 版本能锁定吗？维护者是谁？最后一次发布是什么时候？
3. 它的**失败模式**是什么？（抛异常 / 静默返回空 / 阻塞主线程）
4. 不用它，用现有依赖 + 50 行代码能不能覆盖 80% 场景？

> 版本一律写**精确或小范围**（`^1.7.9` 可接受，`latest` 不可接受）。
> 锁文件（`pnpm-lock.yaml`）必须入库 —— 它是"同一份代码在别人机器上行为一致"的唯一凭证。

---

## 2. 第 0 天脚手架：12 件必做

先建这 12 样，再写第一个业务页。顺序不能倒：后面每一项都依赖前面。

| # | 产出 | 作用 | 判据 |
|---|------|------|------|
| 1 | 目录骨架 + `@` 别名 | 让"文件该放哪"有唯一答案 | 新人能在 1 分钟内说出 `features/x/pages/Y.vue` 的归属 |
| 2 | `tsconfig` strict + 路径别名 + `noUnusedLocals` | 类型即文档；未使用变量当场暴露 | `pnpm run typecheck` 0 error |
| 3 | ESLint flat config（Vue + TS 推荐集） | 拦"一定会错"的写法，不追求风格统一 | `pnpm run lint` 0 warning |
| 4 | token 三件套 + 组件库适配层 | 页面取值只有一个来源 | `check_tokens.mjs` 绿 |
| 5 | 统一请求层 + 错误模型 | 鉴权头/超时/错误文案只在一处 | 组件里 grep 不到 `axios` |
| 6 | 会话 store + 401 单飞续期 | 并发 401 不会互相踢下线 | 人为造 3 个并发 401，只发 1 次刷新 |
| 7 | 路由表 + 守卫 + 权限码常量 | 动态路由 + 权限双闸的第一闸 | `check_routes.mjs` 绿 |
| 8 | 布局壳 + 多标签（keep-alive 有上限） | 所有页面的共同容器 | 开关 15 个标签，内存不单调增长 |
| 9 | `PageContainer` + 四态组件 | 页面结构统一，空/载/错有标准答案 | 任取一个页面，四态都能被人为触发 |
| 10 | `useTable` + 查询参数同步两个组合式函数 | 列表页不各写一遍分页与竞态 | 连点两次筛选，只展示最后一次结果 |
| 11 | 7 条门禁 + 自证 + CI | 让规则能被执行 | `pnpm run check` 全绿，且 `selftest` 证明能红 |
| 12 | 环境变量 + 部署说明（含 fallback 与缓存头） | 出包那一步不靠口口相传 | 部署后刷新深链不 404 |

---

## 3. 六层架构与依赖方向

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

**硬约束**：**下层不许 import 上层**。基础层 import 页面层、能力层 import 外壳层，都属于架构违规 ——
它会让"这一层能不能单独测"这个判据永久失效。

| 层 | 职责 | 禁止 |
|----|------|------|
| 装配 | 建应用、装插件、装配主题与指令 | 任何业务逻辑、任何路由守卫 |
| 路由 | 路由表、守卫、动态注册、兜底、标题 | 在页面里 `window.location` 硬跳 |
| 外壳 | 布局、导航、多标签、主题/密度切换 | 直接调业务接口（除会话相关） |
| 页面 | 编排（取数 / 校验 / 跳转）+ 渲染 | 直连 axios、写裸色值、单文件 >400 行 |
| 能力 | 可复用逻辑（分页、查询同步、导出、域组件） | 依赖具体页面的 props 形状 |
| 基础 | token、请求封装、错误模型、权限常量、工具 | 反向依赖任何上层 |

**三条收敛原则**：

1. **端点收敛**：URL 只写在 `api/endpoints.ts`；后端拼写错误也照抄（"修正"它等于对不上）。
2. **文案收敛**：错误文案只在 `AppError.friendly` 一处；页面不自己拼"网络错误"。
3. **权限收敛**：权限码只在 `api/permissions.ts` 定义；路由 `meta.perm` 与 `v-permission` 都引用它。

---

## 4. 目录与命名约定

```
src/
  main.ts / App.vue / env.d.ts
  router/        index.ts  routes.ts  guards.ts
  stores/        app.ts（偏好）  session.ts（会话）  tabs.ts（多标签）
  layouts/       AppShell.vue  SideMenu.vue  TabsBar.vue
  theme/         tokens.css  base.css  element-adapter.css
  api/           http.ts  endpoints.ts  errors.ts  permissions.ts  types.ts
  shared/
    components/  PageContainer.vue  EmptyState.vue  …（跨域复用才放这里）
    composables/ useTable.ts  useQuerySync.ts  usePermission.ts
    directives/  permission.ts
    utils/       money.ts  datetime.ts  id.ts
  features/
    <域>/
      pages/     XxxListPage.vue  XxxFormPage.vue
      api.ts     域内接口（只被本域引用）
      types.ts   域内模型（字段逐个对齐后端）
      components/（可选）只在本域复用的组件
```

| 对象 | 约定 | 反例 |
|------|------|------|
| 页面文件 | `XxxListPage.vue` / `XxxFormPage.vue` / `XxxDetailPage.vue` | `index.vue`（三个目录里三个 index，跳转时看不出是哪页） |
| 组件名（`defineOptions`） | 与路由 `name` **完全一致** | `MyPage` 对 `Workbench`（keep-alive 静默失效） |
| 组合式函数 | `useXxx.ts`，返回对象而不是数组 | `useXxx` 返回 `[a, b, c]`（加字段就破坏调用方） |
| store | `useXxxStore`，按域命名 | `useGlobalStore`（所有东西都往里塞） |
| 类型 | 后端模型 `Xxx`，列表行 `XxxRow`，详情 `XxxDetail`，表单 `XxxForm` | 全叫 `Data` / `Info`（三个月后没人分得清） |
| 常量 | `UPPER_SNAKE`；权限码小写 `域:动作` | `perm1`（谁也不知道它控制什么） |

---

## 5. 页面解剖（四类页面）

四类页面覆盖 90% 的中后台需求。**先把壳定下来，再填业务**。

| 类型 | 文件构成 | 必备要素 | 常见错误 |
|------|---------|---------|---------|
| **列表页** | `XxxListPage.vue` + `api.ts` + `types.ts` | 筛选（进 URL）、四态、分页、批量操作、列宽与固定列、行操作权限 | 筛选不进 URL；四态共用一段文案；分页不重置页码 |
| **表单页** | `XxxFormPage.vue` | 校验（失焦 + 提交）、首个错误聚焦、离开确认、幂等提交、加载态 | 双击重复提交；报错字段在屏幕外；取消后脏数据还在 |
| **详情页** | `XxxDetailPage.vue` | 只读分组、字段空值占位、关联区块懒加载、返回保留来源 | 直接复用表单页（可编辑态与只读态混在一起） |
| **看板页** | `XxxDashboardPage.vue` | 时间范围、图表按需加载、空数据文案、导出 | 首屏同步加载 5 个图表库；窗口 resize 不重排 |

**页面壳的三条硬规则**：

1. 页面只做**编排**：取数、校验、跳转。计算下沉到 `utils` / `composables` / `types` 的纯函数。
2. 页面文件 ≤400 行；超了就说明"这一页有 3 件事"，先拆再谈复用。
3. 页面组件必须 `defineOptions({ name: '<路由 name>' })` —— 否则多标签缓存静默失效。

---

## 6. 组件三层与"抽不抽"的决策

| 层 | 放哪 | 特征 | 能不能碰业务 |
|----|------|------|-------------|
| 基础组件 | `shared/components` | 受控、无业务语义、只有 props/emit | 不能（不能 import 任何 `features/*`） |
| 业务组件 | `features/<域>/components` | 懂本域模型，可能自己取数 | 只能碰本域 |
| 页面 | `features/<域>/pages` | 编排 + 渲染 | 是业务终点 |

**抽不抽**（答"是"就抽，答"否"就内联）：

| 条件 | 决策 |
|------|------|
| 被 **≥2 个页面**复用 | 抽到 `shared/`（跨域）或 `features/<域>/components`（域内） |
| 同一段视觉在 **≥3 处逐值相同** | 抽组件，并把参数与默认值 1:1 暴露（别顺手"优化"默认值） |
| 只有一页用（弹窗 / 特定表单） | **内联**，过度抽象比重复更难改 |
| 各处文案/内距/图标都不同 | **不抽**，写清理由登记，别造一个全是 `v-if` 的万能组件 |

**契约约定**：

- 基础组件用 `defineProps<{ ... }>()` + `withDefaults`；**不读 store、不调接口**。
- 双向绑定统一 `v-model`（`modelValue` + `update:modelValue`），不要发明 `:value` + `@change` 双份 API。
- 事件命名用"发生了什么"（`change` / `submit` / `close`），不用"要做什么"（`doSubmit`）。
- 插槽名用语义（`extra` / `actions` / `empty`），不要 `slot1`。

---

## 7. 基础组件契约

这一层的目的是**把裸控件禁掉**，让"每个页面自己写一套"变成不可能。

```ts
// ① 页面容器：标题 / 描述 / 右上角操作 / 内容区
interface PageContainerProps {
  title: string;
  desc?: string;
}
// slots: default（内容）、extra（右上角操作）

// ② 空态：标题 + 描述 + 可选重试（空态与错误态**必须**用不同文案）
interface EmptyStateProps {
  title: string;
  desc?: string;
  retryText?: string; // 传了才显示重试按钮
}
// emit: retry

// ③ 表格包装（可选）：统一 loading / 空态 / 行高 / 分页位置
interface DataTableProps<T> {
  rows: T[];
  loading: boolean;
  rowKey: keyof T & string;
  emptyText?: string;
  height?: string; // 由 token 提供，如 var(--table-height-md)
}

// ④ 弹窗：统一确认/取消文案、Esc 关闭、焦点回到触发元素
interface AppModalProps {
  modelValue: boolean;
  title: string;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
}
```

**每个基础组件都要有一条"禁裸控件"的说明**：比如"页面不许直接 `el-dialog` 写关闭逻辑，
用 `AppModal`，因为它负责 Esc、遮罩、焦点回归三件事"。

---

## 8. 模块边界怎么判（可执行的写法）

规则不写成判据就没有人守。下面三条都能直接落到 ESLint 或门禁里。

**(1) 反向依赖**：用 `no-restricted-imports` 禁止基础层引用上层。

```js
// eslint.config.js（片段）
{
  files: ['src/shared/**/*', 'src/api/**/*', 'src/theme/**/*'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [
        { group: ['@/features/*'], message: '基础层/能力层不许 import 业务域（依赖方向反了）' },
        { group: ['@/layouts/*'], message: '基础层不许 import 外壳层' },
        { group: ['@/router/*'], message: '基础层不许 import 路由层（会形成循环依赖）' },
      ],
    }],
  },
}
```

**(2) 跨域引用**：`features/a` 不许直接 import `features/b/pages/*`，只允许走 `features/b/index.ts` 的导出。
判据：`grep -r "features/b/pages" src/features/a` 必须为 0。

**(3) 目录形状**：`src/views` 或 `src/pages` 一旦出现，说明结构正在退化成"按文件类型平铺"。
判据：`check_structure.mjs` 的 S1。

---

## 9. 什么时候才上 monorepo（以及为什么不做微前端）

先回答"**不做会怎样**"，答不出来就别做。

| 形态 | 上它的条件 | 不该上的信号 |
|------|-----------|-------------|
| pnpm workspace 单仓多包 | 有 ≥2 个应用共用 token/组件/工具，且**同步发版** | 只有一个应用；共用代码 <200 行 |
| monorepo + 独立发布 | 组件库被 ≥3 个团队消费，需要独立版本号 | 消费方只有自己团队 |
| iframe 隔离 | 需要强隔离（第三方页面 / 完全不同技术栈） | 需要共享登录态与路由（iframe 会让这些全部变难） |

**微前端不在本技能的方案里**（刻意不做，不是暂不支持）：
PC 后台的登录、导航、权限、主题、标签缓存是一套；拆成多个应用后这五样都要重写一遍，
而本技能的依赖图/取色/缓存/错误模型判据也会全部退化成"约定"。
确实需要"多团队拼一个页面"时，那是产品与组织决策，**另立项**；替代路径见 `references/advanced-design.md` §1。

---

## 10. 与设计稿的交接

设计稿到代码之间最容易丢的三样东西：**尺寸基准、间距体系、交互态**。
它们不该靠"看稿子估"，而该落成 token 与组件契约。

- 尺寸与间距的对照表见 `references/mapping.md`；
- token 的三层模型与密度/暗色见 `references/tokens.md`；
- 外壳的尺寸契约见 `references/pc-shell.md`。

**交接的完成判据**：拿到一份新稿，你能在不问设计师的情况下说出
"这个间距用哪个 token、这个控件高度落在哪一档、这个悬停态归哪个组件"。
