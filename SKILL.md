---
name: pc-vue-architecture
description: 后台/门户的 Vue3 架构设计规则库（PC 浏览器）。提供六层架构与依赖方向、脚手架 12 项、token 三层与两套主题预设（默认藏蓝/可选红金）、应用外壳与多标签缓存边界、表格与表单契约、权限双闸、性能预算、十条可执行门禁，自带可生成 79 文件工程的脚手架与 18 分册。用于设计或改造 PC 后台与门户的 Vue3 工程、定分层与 token、搭应用外壳与多标签、排查性能与缓存、生成带门禁的工程骨架。
whenToUse: 用户要设计/改造 PC 后台或门户（桌面浏览器端）的 Vue3 架构，需要分层与目录、token 与暗色密度、外壳与多标签、表格/表单/权限、性能预算、门禁与测试、部署与缓存，或生成自带门禁的 Vue3 工程骨架；做门户/公开页时加读 `references/portal-extension.md`。
version: 1.6.6
---

# PC 后台 / 门户 · Vue3 架构设计（通用规则库 + 可执行层）

**是什么**：与具体工程/AI 模型无关的架构规则库。**只有一个端：桌面浏览器**。
覆盖两种形态：**PC 后台**（登录后管理端）与 **PC 门户**（公开页+登录后入口，见
`references/portal-extension.md`），共享同一套 Vue3 底座与门禁。桌面客户端、移动端、小程序不在范围内。
规则/判据/模板/脚手架全在包内，不引用工程文件。
**怎么用**：本文件=总纲（每次加载）；细节在 `references/` 分册，按任务挑，别一次全读。

## 与工程既有规范的分工

| 场景 | 用哪个 |
|------|--------|
| 目标工程已有自己的架构规范 | **执行细则以那份为准**，本技能只补通用规则、判据与脚手架 |
| 换到新工程、还没有规范 | 以本技能为规则集；填 `references/workflow.md` 末尾的适配参数表即完成绑定 |
| 评审 / 返工 | 用第 5 章硬规则 + `references/pitfalls.md` 逐条核 |

冲突顺序：**用户指令 > 工程规范 > 本技能 > 通用教程**。

## 分册索引（按需读取，别一次全读）

| 分册 | 何时读 | 一句话内容 |
|------|--------|-----------|
| `references/workflow.md` | **每个任务开头** | 12 步流水线（A01→A12）+ 单页 6 步 + 适配参数表 |
| `references/architecture.md` | 起工程 / 判断抽不抽 | 选型、第 0 天 12 件、六层、目录、页面解剖、组件契约 |
| `references/tokens.md` | 动颜色/间距/字号 | 三层 token、px 与高 DPI、三档密度、两套主题预设、棘轮 |
| `references/mapping.md` | 把设计稿写成页面 | 栅格、间距档、控件高、交互六态、表格/表单/弹层选型 |
| `references/pc-shell.md` | 搭外壳 / 缓存异常 | 侧栏顶栏、多标签 LRU、keep-alive 三坑、滚动归属 |
| `references/data-and-table.md` | 列表 / 大数据 | 状态归属、缓存键、四种分页、四态与竞态、虚拟滚动 |
| `references/forms.md` | 表单 / 校验 | 字段契约、校验时机、键盘、幂等、离开确认、级联 |
| `references/auth-and-permission.md` | 接登录 / 权限 | 会话承载、401 单飞、守卫时序、权限双闸、菜单→路由 |
| `references/deploy.md` | 上线 / 刷新 404 | 内核矩阵、Nginx 四段、缓存与旧 chunk、安全头、回滚 |
| `references/performance.md` | 慢 / 卡 / 内存涨 | 预算、拆包、响应式开销、四类泄漏、度量 |
| `references/testing.md` | 收尾 / 加测试 | 门禁顺序、三层测试、视口钉死、视觉基线、自证 |
| `references/pitfalls.md` | 出 bug / 评审 | 48 个坑 / 8 个根因族（症状+根因+改法+怎么判） |
| `references/feedback-loop.md` | **每次修完 bug** | 根因三分类、落点三分、门禁四步、豁免到期 |
| `references/templates.md` | 要抄代码 | token、请求层、权限、列表闭环、门禁、Nginx、Playwright |
| `references/advanced-design.md` | 进阶需求 | 大仓/大屏/打印；并说明为什么不做微前端 |
| `references/decisions.md` | 定结构 / 评审 | 八张决策卡 + ADR 写法 + 规模档 S/M/L + 12 个反模式 |
| `references/operations.md` | 上线后 / 定 CI | 可观测性、配置三分类、工程效率、健康度、规则折旧 |
| `references/portal-extension.md` | **做门户 / 公开页** | 公开路由、双布局、CMS 安全、红金主题 |
| `RUNBOOK.md` | **要真正跑起来时** | 体检 → 装环境 → 生成骨架 → 起服务 → 出包部署；失败处置 |
| `scripts/*` | 同上 | doctor / install / scaffold（79 文件骨架） |
| `templates/*` | 想审阅生成物 | 与生成路径一一对应的纯文本模板（可读、可 diff） |
| `CHECKLIST.md` | 每个任务开头 | 可复制勾选清单（父级等子级） |
| `CONDENSED.md` | 上下文短 / 小改动 | 一页速查（可整页粘进任意模型） |
| `PROMPT.md` | 模型没有技能机制时 | 可整段粘贴的指令卡 |
| `evals/` | 想证明"用了更好" | 任务集 + 可勾选期望 + A/B 打分器 |

> English: `SKILL.en.md`

## 跨模型适配

本宿主有技能机制，按上面的分册索引取文件即可。换到无技能机制或上下文很短的宿主时，
用 `PROMPT.md` 的指令卡或 `CONDENSED.md` 全文代替本文件；环境对照表见 `PROMPT.md` 末尾。
多模型交叉评审：用 `CHECKLIST.md` 作共同判据，结论必须指到文件与行号。

**三条纪律**：① **缺稿就说缺稿**（拿不到设计稿/接口文档时"照印象写"必然编数值）；
② 规则要能**整段粘进上下文**（这就是 `CONDENSED.md` 存在的理由）；
③ **判据外置**：结论落到可复跑的门禁上，换模型也不飘。

## 三条铁律（违反必返工）

1. **先读再动手**：先读设计稿标注与接口契约，再读同类页的既有实现；
   样式权威是**设计稿的标注值 + 设计系统 token**，不是截图取色、不是记忆。
2. **最小充分上下文**：一次只做一层（外壳 / 页面壳 / 区块 / 组件）。禁止把整个 `src/` 灌进上下文。
3. **不带病交付**：发现的规则盲区，要么本轮补规则，要么在结论里挂账（位置 + 触发条件 + 到期）。

## 技术栈基线（不可协商：固定 Vue 3）

**这是硬约束，不是建议**。Vue 2、Options API、Vue CLI、Element UI 一律不接受——
它们能跑，但会架空类型、门禁与组合式复用。

| 层 | 固定 | 禁止 |
|----|------|------|
| 框架 | **Vue 3.4+**（`<script setup lang="ts">` + TS strict） | Vue 2.x、Options API、`new Vue()` |
| 路由 | vue-router **4.x** | vue-router 3.x、`window.location` 硬跳 |
| 状态 | Pinia **≥2** | Vuex 3（Vuex 4 可存在，但不当主状态层） |
| 构建 | Vite **6** | Vue CLI / `vue-cli-service` / 手配 webpack |
| UI | Element Plus **2.x**（配适配层） | element-ui（Vue 2 版） |
| 语言 | TypeScript **5**（strict） | `any`、`@ts-ignore` |

**机器判据**：`check_stack.mjs`（C1–C6 版本与 Vue 2 写法）+ `check_structure.mjs`（S2/S9/S10/S12）。
**主题**：默认**藏蓝主**（教育/政企，蓝=操作/红=强调/青=达标/金=荣誉）；红金仅可选、不默认（`theme-red-gold.css`）；换主题只改 L1。
**存量 Vue 2 工程**：先升级（`@vue/compat` → `<script setup>` → Vite → Element Plus），
`check_stack` 绿了再套其余规则；直接在 Vue 2 上套门禁只会得到一片红。

## 开工前的判定基准

### API 真伪优先级（高 → 低）

1. 工程**实际锁定版本**的依赖源码与类型定义（`node_modules` 里的 `.d.ts`）；
2. 工程内同用途代码的既有写法（先 `grep` 再写，禁止重复发明）；
3. 锁文件（`pnpm-lock.yaml`）**实际解析到**的版本文档；
4. 外部记忆 / 旧教程 / 别的工程代码 → 一律可疑，验证后才可用。

### 版本敏感清单（照抄会出事）

| 写法 | 事实 |
|------|------|
| `:key="index"` | 插入/删除会错位重渲染；用稳定 id |
| `<script setup>` 没有 name | keep-alive 的 `include` 匹配不上 ⇒ 缓存**静默失效**；用 `defineOptions({ name })` |
| 解构 `reactive` 对象 | 丢响应性；用 `toRefs` 或 `computed` |
| `route.query.x` 当 string 用 | 实际类型是 `string \| string[] \| null`，先归一化 |
| Element Plus 暗色 | 挂在 `html.dark` 类，不是 `data-theme` 属性；两处都要设 |
| Vite 里 `process.env` | 不存在，用 `import.meta.env` |
| `base` 写两处 | 只在 `.env` 写；构建命令行别再传 `--base`（会打架） |
| `<KeepAlive>` | 必须有单个子节点；`include` 用**组件名**不是路由名 |
| `watch(obj, fn)` | 默认浅层；大对象 `deep: true` 会明显变慢 |
| 自定义组件 `v-model` | 必须是 `modelValue` + `update:modelValue`（Vue 3） |
| `defineProps` 复杂类型 | 需要 Vue 3.3+；跨文件导入类型注意版本 |
| `nextTick` | DOM 更新是异步的；取尺寸/滚轮位置前必须 await |

## 可执行工具层

规则能被理解，但骨架建不出来、门禁跑不起来时，它仍只是提示词。故自带可执行脚本，**只用 Node 标准库**：

| 命令 | 作用 | 判据 |
|------|------|------|
| `scripts/doctor.mjs [--json] [--strict]` | 环境体检：必需 / 建议 / 可三分级，缺什么、版本够不够 | 必需组件 `fail=0` |
| `scripts/env/install.mjs [--component x] [--apply]` | 默认**只打印**计划；`--apply` 只跑 `mode=auto` 的命令 | 装完重跑 doctor |
| `scripts/scaffold.mjs --dir . --name x --title "…"` | 按 `templates/` + manifest 生成 79 文件骨架（含 9 条门禁 + 自证 + CI） | `typecheck` 0 error 且 `check_all` 全绿 |
| `scripts/new-feature.mjs --dir . --name x --title "…"` | 生成标准业务域文件夹（README/types/api/index/List/Form，6 文件），**生成即过静态门禁** | `check_all --structure-only` 绿 |
| `node scripts/gates/check_all.mjs` | 生成工程内的唯一收尾入口（按 tier 选门禁） | 全绿 |
| `node scripts/gates/report.mjs` / `explain.mjs` | 健康度报告 / 规则说明书（`explain S3` 讲清为什么与怎么改） | 报告进工程的 docs/health.md |

**两条使用注记**：
- **路径基准**：以上路径以**技能根目录**为基准；CWD 在工程根时写 `node <技能目录>/scripts/doctor.mjs`。
  例外：生成工程的 `scripts/gates/` 与 `new-feature` 的目标目录都相对**工程根**。
- frontmatter **不写死 `allowed-tools`**：各家语法不一，写窄会让安装/构建跑不动。

**三条诚实边界**：
1. **GUI / 许可证 / 账号 / 证书做不到**：给命令后**停下等人**；
2. **不装依赖、不生成锁文件**：锁文件必须由真实安装产生（手写等于假锁定）；
3. **部署不由脚本执行**：Nginx / 容器 / CDN / 回滚由运维或流水线做，脚本只验配置与产物。

## 运行环境与部署红线

> PC 后台只有一个端。要记的不是"几个端"，而是**内核底线**与**部署四段**。

**内核矩阵（写进构建配置与 README）**：

| 浏览器 | 最低版本 | 说明 |
|--------|---------|------|
| Chrome / Edge | 100+ | `build.target: chrome100` |
| Firefox | ESR 115+ | 企业内网常见通道 |
| Safari | 15.4+ | `:has()` / `structuredClone` 等 |
| 国产双核 | 以 Chromium 内核为准 | **必须真机验**：兼容模式会退回旧内核 |

**部署红线**（四条，缺一条就出事故）：

| # | 红线 | 错了的症状 |
|---|------|-----------|
| 1 | history 路由必须 `try_files $uri $uri/ /index.html` | 首页正常，刷新子页 404 |
| 2 | `index.html` 禁缓存，带 hash 资源长缓存（immutable） | 发版后部分用户仍是旧版；或每次全量重下 |
| 3 | `base` 只写一处，且与 Nginx `location` 一致 | 子路径部署白屏、资源 404 |
| 4 | 发版保留上一代产物 + 懒加载失败有提示 | 旧 chunk 404，用户白屏 |

**明确不做**：打包桌面客户端、移动端适配、小程序端。这些不在本技能范围内；
若业务确实需要，先看 `references/advanced-design.md` 的"不该做"信号，再单独立项。

## 八维（每个页面的实现维度）

| # | 维度 | 检查点 |
|---|------|--------|
| 1 | 结构 | 与稿逐节点对应，无遗漏、无多余 |
| 2 | 视觉 | 取值全部来自 token，逐项核对 |
| 3 | 状态 | 初值/更新/重置一致（含 URL 与 store 归属） |
| 4 | 交互 | 六态齐全（hover/active/focus/disabled/loading/selected）+ 键盘可达 |
| 5 | 生命周期 | 挂载-卸载配对；activated/deactivated 双处清理 |
| 6 | 路由与权限 | 跳转可达、参数一致、深链可刷新；双闸齐备 |
| 7 | 接口契约 | 端点/参数/响应字段/可空/枚举逐字段一致，禁发明接口 |
| 8 | 体验 | 四态齐备；分页有界；大数据有降级路径 |

**判据**：父级任务只有在**所有子级**完成并逐维核对后才可勾选。

## 硬规则 20 条（违反即返工）

| # | 规则 |
|---|------|
| 1 | **技术栈固定 Vue 3**（3.4+；禁 Vue 2 写法与生态）；只做 PC 后台（≥1024），其它端单独立项 |
| 2 | 所有 ID 一律 `String`（后端 long 超过 2^53 会丢精度） |
| 3 | 请求只走统一客户端；组件里禁裸 `axios/fetch`；失败落成 `AppError` 值 |
| 4 | 颜色/间距/字号/圆角/层级只走 token；缺档就补 slot，不写近似值 |
| 5 | 组件一律 `<script setup lang="ts">`；页面必须 `defineOptions({ name })` |
| 6 | 表单临时态不进 store；store 里禁存 DOM、组件实例、控制器 |
| 7 | 列表必须四态齐全；分页有界；>2000 行必须虚拟滚动或分页 |
| 8 | 筛选/分页/排序必须同步到 URL；返回与刷新要能恢复 |
| 9 | 权限双闸：路由级 + 操作级；前端只做体验，后端必须独立校验 |
| 10 | 动态路由注册后必须重新解析；`addRoute` 返回值要留用（登出移除） |
| 11 | history 路由必须配服务端 fallback；子路径部署时 `base` 与 `location` 一致 |
| 12 | keep-alive 必须有上限与关闭释放；唯一键用 `fullPath`，缓存 key 用 `path` |
| 13 | 所有监听/定时器/请求取消必须在 `onDeactivated` 与 `onBeforeUnmount` 释放 |
| 14 | 禁 `v-html` 无 sanitize；令牌禁进 localStorage 与 URL |
| 15 | 禁 `any`、禁 `@ts-ignore`；`@ts-expect-error` 必须带原因 |
| 16 | 金额用整数分或 decimal；时间用 dayjs/Intl，禁手拼日期字符串 |
| 17 | 提交必须幂等（入口守卫 + 按钮 loading + 服务端幂等键） |
| 18 | 键盘可达：焦点环可见、弹层 focus trap、Esc 关闭、焦点回到触发元素 |
| 19 | 性能预算写进文件并由门禁检查；超预算先查依赖与懒加载，不许直接抬预算 |
| 20 | 豁免必须登记（理由 + 到期日期 + 可执行清单）；**禁为过检查而改检查**，判据必须有阳性对照 |

## 十二步流水线（摘要，细节见 `references/workflow.md`）

| 步 | 动作 | 完成判据 |
|----|------|---------|
| A01 | 约束与人群盘点 | 角色、分辨率、内核底线、内网/离线都有结论 |
| A02 | 信息架构与路由树 | 一级 ≤7、二级 ≤9；name 唯一；面包屑可推导 |
| A03 | 领域切分 | 每个域能说清依赖谁；无双向依赖 |
| A04 | 选型与版本锚 | 每个依赖回答四问，并有 ADR |
| A05 | 分层与依赖方向 | `check_deps` 绿（无环 / 无反向） |
| A06 | token 与密度 | `src/theme/` 之外零裸值 |
| A07 | 应用外壳 | 1024→2560 不塌；标签自动开合；缓存有上限 |
| A08 | 横切通行证 | 401 只刷一次；无权限页面与按钮都不可达 |
| A09 | 数据层 | 刷新不丢筛选；并发响应只认最后一次 |
| A10 | 页面解剖与分层 | 页面 ≤400 行；基础组件不含业务 |
| A11 | 门禁与测试 | `check_all` 全绿且 `selftest` 证明能红 |
| A12 | 交付与部署 | 深链不 404；`index.html` 不缓存；可一键回滚 |

## 收尾门禁顺序（不能倒）

```
typecheck → lint → unit → build → 体积 → 静态门禁（按 tier）→ 自证
静态门禁顺序：技术栈 → 依赖 → 结构 → token → a11y → 路由 → 元门禁 → 契约
```

`tier`（`architecture.config.json`）决定强度：`s` 只跑基础六条；`m`/`l` 追加依赖、契约与元门禁。
改档必须写一条 ADR（见 `references/decisions.md`）。

理由：规则门禁"全绿"而 `typecheck`/`test` 长期红是常见事故；最硬的信号必须最先响。
自证的意义：**没有阳性对照的判据等于不存在的能力**（见 `references/testing.md`）。

## 维护约定

1. 本技能是**单一真源**，禁止在别处再维护一份并行副本（两份必然漂移，且漂移后无判据）。
2. 修订直接改对应分册；演进记录写 `CHANGELOG.md`，**禁止写进 frontmatter**（YAML 一坏，整份技能静默消失）。
3. 新增规则必须同时回答三件事：① 什么写法会踩 ② 正确写法 ③ **机器怎么判**。
   第三问答不出来时登记为"人工审查项"，不要假装它已被覆盖。
4. 移植：整目录复制到目标工程的技能扫描根，再填适配参数表；**不要只复制 `SKILL.md`**（分册与模板缺失会断链）。
