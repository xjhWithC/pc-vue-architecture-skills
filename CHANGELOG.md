## 1.6.6

- **定位扩展**：SKILL/README 从"PC 后台架构"扩展为 **"PC 后台 + PC 门户"** 两种形态的规则库；门户差异仍放在 `references/portal-extension.md`，后台主体规则不变。
- **默认主题明确**：默认藏蓝主（教育/政企，与常见后台/门户系统一致）；红金仅作节庆/文化展示的可选预设，**不默认启用**。README/CONDENSED/SKILL.en 的表述同步校正。
- **轻量门户模式**：`references/portal-extension.md` 增加"桥梁型门户"最小集（登录 + 系统入口 + SSO/外链 + 简单公告），明确不强制 CMS/搜索/驾驶舱——门户可以只做串联，不必做成内容平台。

## 1.6.5

- **新增门户扩展分册** `references/portal-extension.md`（18 个分册）：公开路由与匿名访问、PortalLayout 与 AppShell 双布局、CMS 内容安全、服务目录、全局搜索、门户首页组件契约、红金主题预设启用方式、移动端/企业用户边界；回答"后台规范能否直接做门户"。
- **新增红金主题预设** `templates/src/theme/theme-red-gold.css`：只覆盖 L1/L2，`data-theme-preset="red-gold"` 启用；默认藏蓝主题行为不变；工程模板 78 → **79 个**。
- **补 L2 语义槽位**：`--color-honor` / `--color-honor-soft` / `--color-accent-soft` / `--color-success-soft`，解决"荣誉金没有 L2、页面被迫直接引用 L1"的问题。
- **修正陈旧描述**：README 标题版本、默认主题（此前多处仍写红金）、47/17/78 等计数、SKILL.en 的引用数与模板数；`verify.mjs` 的 EXPECTED 增加门户扩展分册（47 → 48 个核心文件）。

## 1.6.4

- `references/pitfalls.md` 新增 57：数据范围必须收敛成 `scopedX()` + `canManage()` 两个函数，新增端点先套再写业务（并提醒别把定义放在使用之后，避免 TDZ 500）。
- 判据：角色越权用"教师/学院负责人逐端点实测 403 或空集"固定住，而不是靠代码评审记忆。

## 1.6.3

- `references/pitfalls.md` 新增 56：导出一张表不必引整包表格库——stored ZIP + 最小 OOXML 即可，并提醒补 `cellStyles` 以消除 openpyxl 告警。
- 通用做法：导出接口写审计、`Content-Disposition` 用 UTF-8 文件名、前端沿用统一请求层拿 blob 下载。

## 1.6.2

- `references/pitfalls.md` 新增 54/55：聚合统计的"未分类"必须单列（各分类之和 + 未分类 = 总数）；目标值/阈值/状态判定放后端，前端只渲染现值与差距。
- 来源：一个真实项目的团队/师资分析模块（未编入团队被当成最大团队、缺口阈值散落前端）。

## 1.5.0

- **新增门禁 R8**：`redirect` 目标必须是已定义路由。防的是"删掉示例域后根路由还 redirect 到 /workbench → 一进站就 404"这类问题（已在真实项目里踩到）。
- `NotFoundPage` / `ForbiddenPage` 的返回目标从硬编码 `/workbench` 改为 `/`（根路由一定存在），文案改"回到首页"。
- 验证：新生成工程 `check_routes` 5 条路由 8 条规则全绿；删掉 `features/example` 后 R8 立即报红（阳性对照通过）。
# CHANGELOG

版本号与 `SKILL.md` frontmatter 的 `version` 必须一致（`verify.mjs` 会对账）。
本文件记录**规则为什么变成现在这样**；frontmatter 里禁止写演进记录（YAML 一坏，整份技能静默消失）。

---

## 1.4.0 — 2026-10-31

**移除微前端；补上"按业务域生成标准文件夹"的能力。**

### 1. 微前端：从"进阶选项"改为"明确不做"

- `references/advanced-design.md` §1 改写为「明确不做：微前端（以及替代方案）」：
  说明**为什么不提供**（后台的登录/导航/权限/主题/标签缓存是一套，拆多应用要重写五遍；
  依赖图、取色、缓存、错误模型判据全部失效），并给出按代价排序的替代路径（域切分 → 懒加载 → monorepo 包 → iframe）。
- `references/architecture.md` §9 去掉"微前端"选项，只留 monorepo 与 iframe，并说明理由。
- `references/decisions.md` 决策卡 2 从「模块化 vs 微前端」换成「**业务域怎么切**」；
  反模式 #7 从"提前微前端"换成"**页面自建布局**"；tier 表与评审六问同步去掉微前端选项。
- 配置、ADR 模板、门禁注释、README / CONDENSED / SKILL / SKILL.en 的措辞统一为"明确不做"。

> 不是"以后再说"，而是：**多团队拼一个页面属于产品/组织决策，另立项**，不要用本技能的门禁去套。

### 2. `new-feature.mjs`：通用"功能文件夹"骨架

```bash
node scripts/new-feature.mjs --dir . --name billing --title "账单"
```

生成 `src/features/billing/` 6 个文件，**生成即过静态门禁**：

| 文件 | 作用 |
|------|------|
| `README.md` | 业务域规格：路由 / 权限 / 数据契约 / 状态归属 / 验收（元门禁 M5 要求） |
| `types.ts` | Row / Query / Form；ID 用 string、状态用字面量联合 |
| `api.ts` | 走统一请求层（不是裸 axios），端点先占位 |
| `index.ts` | 域出口（跨域只允许引用它，`check_deps` D3） |
| `pages/ListPage.vue` | 列表：筛选进 URL + 四态 + 分页 + 权限位 |
| `pages/FormPage.vue` | 表单：校验 + 幂等提交 + 离开确认 + 首个错误聚焦 |

不自动改 `router/routes.ts`（权限码与菜单位置要人确认），生成后打印**可直接粘贴**的路由片段与权限码片段。

### 3. 三层"文件夹架构"都有入口

```
① 工程骨架   scaffold.mjs      78 文件（分层 / token / 外壳 / 门禁 / CI）
② 业务域     new-feature.mjs   6 文件（规格 / 契约 / 列表 / 表单 / 出口）
③ 页面内分区  PageContainer + 组件三层（见 references/architecture.md §5）
```

`templates/feature/` 的 6 个模板纳入 `_manifest.json` 的 `feature` 数组，
`verify.mjs` 做**双向对账**（清单 ↔ 磁盘，防"加了模板忘了登记"）。

---

## 1.3.0 — 2026-10-31

**从"编码规范"补成"架构设计"：门禁 +2，分册 +2，主题落地，规模分档。**

### P0 · 架构性缺口（能机器判）

1. **`check_deps.mjs`（新）**：解析 import 建图，判 D1 环 / D2 反向依赖 / D3 跨域越界 / D4 装配越界 / D5 下层 import 路由实例；
   `--mermaid` 直接出依赖图贴 PR。**它一上线就抓到了两个真实架构缺陷**：
   - `api/http.ts ↔ stores/session.ts` 循环依赖（取令牌 / 续期导致）→ 改为 `api/runtime.ts` 的 `AuthBridge`，由装配层注入；
   - `routes.ts → AppShell → SideMenu → routes.ts` 环（壳路由写在数据文件里）→ 拆到 `router/index.ts`。
   这两条都是"能跑但不可判定"的典型：ESM 下不报错，只让"能否单独测/改一处影响谁"永久失效。
2. **`check_meta.mjs`（新）**：M0 配置合法 / M1 门禁有自证且三态退出码 / M2 接进 `check_all` / M3 登记在 README /
   M4 ADR 含「背景·决定·失效条件」/ M5 业务域有规格。守的是"守门人"。
3. **规模档 S/M/L**：`architecture.config.json` 的 `tier` 决定门禁强度（s 不跑契约），
   `check_all --tier` 可临时覆盖，改档要求写 ADR。
4. **`check_contract.mjs`（新）**：零依赖检测契约漂移（openapi 的 sha256 vs `schema.d.ts` 头），
   未接入时 **exit 3（跳过，不算通过）**；`--update` 写 hash。

### P1 · 把"设计"做深

5. **`references/decisions.md`（新）**：八张决策卡（单仓/域切分/分页/表格/表单/缓存/状态/SSR）+ ADR 写法 +
   规模档 + **12 个架构反模式**（万能 store、路由当状态、页面自建布局…）+ 评审六问。
6. **ADR 落地**：`docs/adr/` 模板 + 示例 ADR-0001（Vue 3 + Vite + Pinia）+ 索引；`check_meta` M4 校验结构。
7. **权限矩阵与状态机**：`references/auth-and-permission.md` 增权限矩阵模板（角色×资源×动作×数据范围）；
   `references/data-and-table.md` 增状态机模板（状态→动作→权限→文案）与字典治理。
8. **业务域规格**：每个 `features/<域>/README.md` 必含「路由 / 权限 / 验收」，M5 按 tier 校验
   （脚手架已带 3 份：example / auth / common）。

### P2 · 运营与治理

9. **`references/operations.md`（新）**：可观测性三件套（错误上报 / 白屏兜底 / 慢请求）、配置三分类、
   CI 分层与依赖升级、健康度阈值、规则折旧（每季度删 10%）。
10. **`report.mjs`（新）**：健康度报告（模块数 / 页面行数 / 裸值 / 豁免 / 门禁自证覆盖率 / 依赖违规 / ADR / 体积），
    `--out docs/health.md` 存趋势。
11. **`explain.mjs`（新）**：`explain S3` 讲清「为什么 / 怎么改 / 读哪一节」——把"红了我关掉它"换成"红了我改它"。
12. **`check_all` 升级**：`--tier` 分档、`--json` 汇总、exit 3 = 未接入（显示 ⏭，不计通过）。

### 主题：红金主白

生成工程的 token 换成**红金白**：`#c8102e` 主红 + `#c9a227` 金 + 暖白（`ink` 暖灰阶）+ 墨字；
危险色用深绛红 `#7d0a1c`（避免"删除"像主按钮），金色只做"当前所在/徽标"。
换主题只改 L1，L2 语义槽位与页面零改动（`references/tokens.md` 新增 6.1 节 + 三条判据）。

脚手架生成物 65 → **78 个文件**；门禁 7 → **10 条**；分册 15 → **17 个**。

---

## 1.2.0 — 2026-10-31

**技术栈从"建议"升级为"门禁"：固定 Vue 3。**

此前只是各处分册都写"Vue 3"，但**没有一条判据**。这类约定最容易在半年后失效：
某个脚手架把 `vue` 改回 `^2.6`、有人照旧博客写 `new Vue({ el })`、有人顺手装了 `element-ui`——
这些都能跑起来，评审几乎必然漏掉。

1.2.0 新增第 7 条门禁 `check_stack.mjs`：

| 规则 | 判什么 |
|------|--------|
| C1 | `vue` 必须存在且**主版本 = 3**（Vue 2 直接红） |
| C2 | `vue-router` 必须是 **4.x**（3.x 是 Vue 2 的） |
| C3 | 状态库必须是 **Pinia ≥2**（不把 Vuex 当主状态层） |
| C4 | 禁 Vue 2 专属包：`vue-template-compiler`、`element-ui`、`vue-server-renderer`、`@vue/cli-*`、`vuex@3` |
| C5 | 禁 `vue-cli-service` 脚本（本技能固定 Vite 6） |
| C6 | 源码禁 Vue 2 写法：`new Vue()`、`Vue.extend`、`Vue.prototype`、`Vue.observable`、`$set/$delete`、`$scopedSlots`、`$listeners`、`beforeDestroy`、`destroyed` |

同时落地：`check_all` 把技术栈放在**静态门禁第一位**（框架错了，后面的绿都没意义）；
`selftest` 增加第 5 组对照（Vue 3 工程必须绿、Vue 2 工程必须红）；
SKILL 新增「技术栈基线（不可协商）」一节，硬规则 #1 改为"技术栈固定 Vue 3 + 只做 PC 后台"；
PROMPT / CHECKLIST / CONDENSED / SKILL.en / eval 用例同步。
脚手架生成物从 64 → 65 个文件（多一条门禁）。

**给存量 Vue 2 工程的路径**（写进 SKILL，避免直接套门禁得到一片红）：
`@vue/compat` 过渡 → 换 `<script setup>` → 换 Vite → 换 Element Plus → `check_stack` 绿 → 再套其余规则。

---

## 1.1.0 — 2026-10-31

**范围收敛：PC 后台只有一个端。**

初稿（1.0 内部稿，未分发）照搬了原技能的"四端"组织方式，写成"四宿主：
浏览器 / 内网静态 / Electron / Tauri"。评审时判定这是**把迁移技能的框架错套到了架构技能上**：

- PC 后台就是一个浏览器端 SPA。"内网静态"是**部署方式**，不是另一个端；
- 桌面客户端（Electron/Tauri）是**另一套构建 + 签名 + 更新**的产品形态，不属于中后台架构；
- 引入"四宿主"会让读者以为要写跨端适配层（`isElectron` 分支、平台能力注入），
  而这类分支恰恰是架构腐化的起点。

因此 1.1.0 做了四件事：

1. **删除"四宿主 / 跨端 / 接入顺序"**，改为 **运行环境基线**（浏览器内核矩阵）+ **部署四段**（fallback / 缓存 / base / 旧产物）；
2. **删除桌面壳全部内容**（Electron 三进程、Tauri WebView、签名与公证），
   原「桌面与部署」分册收敛为 `references/deploy.md`（只讲浏览器端的构建、Nginx、缓存、子路径、安全头、灰度回滚）；
3. **脚本去目标化**：`doctor` 不再需要 `--for <宿主>`，改为 **必需 / 建议 / 可选** 三级；
   `install` 改为 `--component` / `--level`；`scaffold` 去掉 `--for` 与 `--org`（那是桌面壳的 appId）；
4. **明确边界写进各处**：README 边界、SKILL 的"明确不做"、RUNBOOK 的执行约束、PROMPT 的禁止项。

**为什么值得记一笔**：套用框架比没有框架更危险 —— 它会让团队为一个不存在的需求写抽象层。
判据很简单：**问一句"第二个端在哪"**。答不出来，就不该有多端抽象。

---

## 1.0.0 — 2026-10-31（内部稿，未分发）

由「Vue → Flutter 四端翻译」技能变形而来：保留方法论骨架，替换领域。

### 保留（验证过有效的部分）

- **三条铁律 + 八维**：把"先读源再动手 / 最小上下文 / 不带病交付"迁移过来，
  八维里的"样式"改成"视觉（token 逐项）"，"生命周期"补上 keep-alive 的 activated/deactivated。
- **硬规则 20 条**：结构不变，条目按 PC 重写（权限双闸、URL 同步、缓存上限、体积预算）。
- **门禁 + 判据自证**：门禁必须能红，且要有阴性对照。
  演进成**三态退出码**（0 通过 / 1 违规 / 2 扫不到东西），因为"空扫也绿"是最危险的假绿。
- **反哺闭环**：根因三分类、落点三分、豁免到期、反模式清单，原样保留。
- **跨模型适配 + 诚实边界**：规则内联、判据外置、脚本做不到的事明说。

### 新增 / 重构（PC 领域）

- **六层架构**：装配 / 路由 / 外壳 / 页面 / 能力 / 基础；新增"外壳层"（PC 独有的大块）。
- **应用外壳分册**：多标签、keep-alive 三个坑（组件名 / key / activated）、滚动归属、折叠断点。
- **设计 token**：从 rpx→dp 换算改为 **px + 4pt 栅格 + 三档密度**；
  新增"高 DPI 下 1px 会略粗，不要写 0.5px"这条（踩过）。
- **数据层**：缓存键、四种分页模型、竞态守卫、列配置持久化、批量选中的跨页语义。
- **权限**：从"单闸"升级为**双闸**，并明确"前端权限只是体验，后端必须独立校验"。
- **6 条门禁**：结构 13 条 / token 棘轮 4 指标 / a11y 5 条 / 路由 7 条 / 体积预算 / 自证。
- **脚手架从"一大坨模板字符串"改为 `templates/` 纯文本 + manifest**：
  起因是生成器里的转义与编码事故把生成物写坏过一次，而这类错误在生成时**不会报错**。
  改成模板文件后，生成物可以像工程一样被审阅、diff、修改；`verify.mjs` 做 manifest 与模板的**双向对账**。

### 认知修正（写下来免得下次再犯）

1. **"keep-alive 不生效"不是配置问题**：`<script setup>` 没有 name，include 就静默匹配不上。
   → 变成门禁 S3 + R5（静态可判）。
2. **"刷新先闪 404"不是路由库的 bug**：动态路由在守卫里注册时，本次导航已经解析过了。
   → 变成门禁 R6（能 grep 到那一行）。
3. **"门禁全绿但线上出事"多半是空转**：扫到 0 个文件也返回 0，看起来和真通过一样。
   → 三态退出码 + 空目录自证。
4. **裸值不能一次清零**：存量工程一刀切会让人直接关掉门禁。
   → 棘轮（只许降）+ `--update-baseline` 必须人审。

### 已知边界（不假装已覆盖）

- 脚手架只生成 **Web 应用**，只覆盖浏览器端；桌面客户端与移动端不在范围内。
- 不生成锁文件、不执行安装（网络与镜像不可控）。
- 视觉回归只给了配置与纪律，没有内置基线图（基线必须来自真实页面）。
- 对比度检查是"建议加的第 7 条门禁"，未内置（不同团队的品牌色策略不同）。

## 1.6.0

- **门禁 R9**：兜底路由不得标 `public: true`（未登录访问 `/overview` 这类动态路由会直接 404，而不是去登录页）。
- **R8 补充说明**：同时检查 `router/index.ts` 的根 `redirect`，覆盖"删示例域后根路由仍 redirect"这一类。
- `references/tokens.md`：新增 **§6.2 藏蓝主 · 中国红强调 · 青绿正向**（政企/教育默认），原红金改为"预设 A（节庆/校园文化）"。
- `templates/src/theme/tokens.css`：默认色板切到藏蓝预设（冷灰底、青绿成功色、金色仅荣誉），暗色同步改冷色。
- `references/pitfalls.md`：新增 49–53（子路径被正则 location 抢走 / sed 去 CR 吃字符 / 换 release 丢依赖 / 容器库 hba 源地址 / 国产库口令算法）。
- `references/deploy.md`：新增 **§12 单机部署（systemd + release + vendor）**，含 unit 要点、安装脚本 5 件事、发版自证命令、子路径反代正确写法。


## 1.6.1

- **反哺不带服务器信息**：`verify.mjs` 的信息泄漏扫描新增 4 类模式——公网 IPv4、SSH 登录串、口令赋值、云厂商内部镜像/主机名（本机回环与 RFC1918 网段除外）。
- `references/pitfalls.md` 52/53 去具体化：数据库端口改 `<db-port>`、管理员账号与厂商名改通用表述。
- 阳性对照：临时写入一条含公网 IP、SSH 登录串与口令赋值的文本，verify 一次报出 3 条并 exit 1；删除后恢复 exit 0。
