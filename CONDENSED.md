# 一页速查（CONDENSED）—— 小上下文模型 / 快速对齐用

> 本文件是「PC 后台 · Vue3 架构设计」技能的**压缩版**：把最常用的 20% 压成一页。
> **整页可直接粘进任意模型的上下文**；需要细节时按文末的"需要细节时取哪个分册"去取。
> 场景：上下文很短、只做一个小改动、或想让人快速过一遍规则。

---

## 1. 四条铁律

1. **先读再动手**：读设计稿标注 + 接口契约 + 同类页既有实现；样式权威是**标注值与 token**，
   不是截图取色、不是记忆。**拿不到稿就说"缺稿"，禁止编数值。**
2. **最小充分上下文**：一次只做一层（外壳 / 页面壳 / 区块 / 组件）；缺依赖就列清单索要，不许假设。
3. **不带病交付**：规则没覆盖的写法必须点明"这是盲区"，不许默默凭感觉。
4. **输出必须可核对**：每个结论指到文件与行号，或指到一条能跑的命令。

---

## 2. 八维（缺一维不算完成）

**结构**（区块逐节点）· **视觉**（token 逐项）· **状态**（初值/更新/重置 + URL 归属）
· **交互**（hover/active/focus/disabled/loading/selected + 键盘）· **生命周期**（挂载-卸载、activated-deactivated）
· **路由与权限**（可达/参数/深链/双闸）· **接口契约**（逐字段 + 可空 + 枚举）· **体验**（空/载/错/无更多）

> 递归判据：父级只有在**所有子级**完成后才算完成；目标结构不多节点、不漏节点。

---

## 3. 硬规则 20 条（违反即返工）

> **技术栈基线（不可协商）**：Vue 3.4+ / vue-router 4 / Pinia ≥2 / Vite 6 / Element Plus 2 / TS 5 strict。
> 禁 Vue 2 写法（`new Vue()`、`$set`、`beforeDestroy`）与 Vue 2 生态（`vue-template-compiler`、`element-ui`、Vue CLI、Vuex 3）。
> 机器判据：`check_stack.mjs`（C1–C6）。

| # | 规则 |
|---|------|
| 1 | **技术栈固定 Vue 3**（禁 Vue 2 写法、Options API、Vue CLI、Element UI）；只做 PC 后台（≥1024） |
| 2 | 所有 ID 一律 `String`（后端 long 超 2^53 会丢精度） |
| 3 | 请求只走统一客户端，禁裸 axios/fetch；失败落成 `AppError` 值 |
| 4 | 颜色/间距/字号/圆角/层级走 token；缺就补 slot，不写近似值 |
| 5 | 一律 `<script setup lang="ts">`；页面必须 `defineOptions({ name })` |
| 6 | 表单临时态不进 store；store 禁存 DOM / 组件实例 / 控制器 |
| 7 | 列表四态齐全、分页有界；>2000 行虚拟滚动或分页 |
| 8 | 筛选/分页/排序同步到 URL；刷新与返回要能恢复 |
| 9 | 权限双闸：路由级 + 操作级；前端只做体验，后端必须自己校验 |
| 10 | 动态路由注册后必须重新解析；`addRoute` 返回值留用（登出移除） |
| 11 | history 必须配服务端 fallback；子路径部署时 `base` 与 `location` 一致 |
| 12 | keep-alive 有上限与释放；标签唯一键 `fullPath`，缓存 key `path` |
| 13 | 监听/定时器/取消在 `onDeactivated` 与 `onBeforeUnmount` 双处释放 |
| 14 | 禁 `v-html` 无 sanitize；令牌禁进 localStorage 与 URL |
| 15 | 禁 `any`、禁 `@ts-ignore`；`@ts-expect-error` 必须带原因 |
| 16 | 金额用整数分；时间用 dayjs/Intl，禁手拼日期 |
| 17 | 提交幂等（入口守卫 + 按钮 loading + 服务端幂等键） |
| 18 | 键盘可达：焦点环、focus trap、Esc、焦点回触发元素 |
| 19 | 性能预算写进文件并由门禁检查；超预算先查依赖与懒加载 |
| 20 | 豁免必须登记（理由+到期+可执行清单）；禁为过检查而改检查 |

---

## 4. token / 单位速查

```
PC 基准：正文 14px，行高倍数（1.5），控件高 32（紧凑 28 / 宽松 36），表格行 40（32 / 48）
间距：4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48（只允许这几档）
圆角：2 / 4 / 8 / pill(999)；描边 1px / 2px；阴影三档
层级：sticky 100 / dropdown 1000 / fixed 1010 / modal 1050 / message 1060 / tooltip 1070
单位：用 px，不用 rem（用户改默认字号会崩）、不用 vw（1366 与 2560 变两个产品）
高 DPI：125%/150% 下 1px 会略粗，这是正常的；不要写 0.5px 追求"物理像素"
暗色：只覆盖 L2 语义槽位；Element Plus 暗色挂 html.dark，两处都要设
组件库：必须做变量适配层，且顺序是 tokens → base → adapter →（都在组件库 CSS 之后）
主题（默认藏蓝主；红金仅可选、不默认）：藏蓝=主操作，红=强调，青绿=达标，金=荣誉；危险色用深绛红以区别主色
```

---

## 5. 十二步流水线

`A01 约束盘点` → `A02 信息架构与路由树` → `A03 领域切分` → `A04 选型与版本锚`
→ `A05 分层与依赖方向` → `A06 token 与密度` → `A07 应用外壳` → `A08 横切通行证`
→ `A09 数据层` → `A10 页面解剖` → `A11 门禁与测试` → `A12 交付与部署`

**收尾门禁顺序（不能倒）**：`typecheck → lint → unit → build → 体积 → 结构/token/a11y/路由 → 自证`。

**单页 6 步**：读稿 → 定契约（先写 types/api）→ 定状态归属 → 搭壳（四态+权限位）
→ 填内容（一次一段）→ 收尾（门禁 + URL + 键盘 + 双闸）。

**新增业务域**：`node scripts/new-feature.mjs --dir . --name x --title "中文名"` → 补权限码与路由 → 门禁全绿（生成即过静态门禁）。

---

## 6. 环境与部署红线（要上线先看这几行）

PC 后台只有一个端：**浏览器**。没有跨端，也没有桌面客户端。

| 项 | 红线 |
|----|------|
| **内核** | Chromium 100+ / Firefox ESR 115+ / Safari 15.4+；Vue 3 不支持 IE11；国产双核必须真机验 |
| **路由** | history 必须 `try_files $uri $uri/ /index.html`，否则刷新子页 404 |
| **缓存** | `index.html` 禁缓存（`no-store`）；带 hash 资源 `immutable` 长缓存 |
| **子路径** | `base` 只写一处（`.env`），且与 Nginx `location` 一致 |
| **发版** | 保留上一代产物；懒加载失败要提示而不是白屏 |
| **同源** | 生产用 Nginx 反代 `/api`；前端不写死后端域名 |
| **安全头** | CSP / `X-Frame-Options` / `nosniff` / `Referrer-Policy`；`VITE_` 变量不放密钥 |

**明确不做**：打包桌面客户端、移动端适配、小程序端。

---

## 7. 最高频的 12 个坑

1. keep-alive 缓存失效 ⇒ `<script setup>` 没有 `defineOptions({ name })`，**不报错**。
2. 刷新先闪 404 ⇒ 动态路由注册后没 `return { path: to.fullPath, replace: true }`。
3. 同路由不同参数串数据 ⇒ 标签唯一键用了 `path`，应用 `fullPath`。
4. 改筛选不回第 1 页 ⇒ 用户看到空列表，以为没数据。
5. 连点两次查询显示旧结果 ⇒ 没有序号守卫或取消。
6. 双击提交生成两条单据 ⇒ 没有提交态守卫 + 服务端幂等键。
7. 金额差 0.01 ⇒ 用了浮点；一律整数分。
8. 长 ID 变成 …992 ⇒ 后端 long 超过 2^53；契约必须是 string。
9. 报错字段在屏幕外 ⇒ 提交失败必须滚动 + 聚焦首个错误。
10. 切走页面还在轮询 ⇒ 只写了 `onBeforeUnmount`，keep-alive 下不触发。
11. 发版后用户还是旧页面 ⇒ `index.html` 被缓存；必须 `no-store`。
12. 门禁"0 命中"就绿 ⇒ 判据空转；空扫必须 exit 2，且要有阳性对照。

---

## 8. 反哺三步（每次都做，5 分钟）

1. **定根因**：规则盲区（规则没这行）／规则缺陷（有但错）／实现偏差（规则对、没遵守）。
2. **选落点**：**能机器判 → 写成门禁**（阳性 + 阴性对照 + 接进唯一入口 + 当天真跑）；
   不能则写进规则本体；纯复盘写教训库（带根因族 + 复现条件）。
3. **防漂移**：规则只维护一处；分发靠导出 + 对账；演进记录写 `CHANGELOG`，**永不写进 frontmatter**。

> 一句话：**只改代码 = 这次对了；改成门禁 = 以后都不可能再错。**

---

## 9. 需要细节时取哪个分册

| 我要 | 取 |
|------|-----|
| 从 0 到 1 的顺序与判据 | `references/workflow.md` |
| 选型、分层、目录、页面解剖、组件契约 | `references/architecture.md` |
| 颜色/间距/字号/圆角/层级/密度/暗色 | `references/tokens.md` |
| 设计稿怎么写成页面（交互态、表格、表单、弹层） | `references/mapping.md` |
| 侧栏/顶栏/多标签/缓存/滚动归属 | `references/pc-shell.md` |
| 列表、分页、竞态、虚拟滚动、导出 | `references/data-and-table.md` |
| 表单校验、键盘、幂等、联动、上传 | `references/forms.md` |
| 登录、会话、401、动态路由、权限 | `references/auth-and-permission.md` |
| 部署（内核 / Nginx / 缓存 / 子路径 / 安全头） | `references/deploy.md` |
| 首屏、包体、内存、度量 | `references/performance.md` |
| 门禁、测试分层、视觉基线、自证 | `references/testing.md` |
| 48 个坑（按根因族） | `references/pitfalls.md` |
| 把 bug 变成永久防线 | `references/feedback-loop.md` |
| 可复制代码 | `references/templates.md` |
| 大屏/打印/i18n/契约生成（含"为什么不做微前端"） | `references/advanced-design.md` |
| 架构决策（决策卡 / ADR / 规模档 S·M·L / 反模式） | `references/decisions.md` |
| 可观测性 / 配置三分类 / CI 分层 / 健康度 / 规则折旧 | `references/operations.md` |
| 任务勾选清单 | `CHECKLIST.md` |
| 贴给任意模型的指令卡 | `PROMPT.md` |
