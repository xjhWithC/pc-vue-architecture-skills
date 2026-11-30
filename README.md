# PC 后台 / 门户 · Vue3 架构设计技能包（v1.6.6）

一个**与具体工程无关**的架构规则库：为 PC 后台（登录后管理端）与 PC 门户（公开页 + 登录后入口/工作台）
设计 Vue3 架构，并把"规范"落成**能红的判据**。两者共享同一套工程底座，门户差异见
`references/portal-extension.md`。

- **只有一个端**：PC 后台/门户都是浏览器里的 SPA。没有跨端，没有桌面客户端，也没有移动端适配。
- **自包含**：规则、决策卡、量值表、模板、可执行脚本、脚手架模板全在包内（48 个核心文件 + 79 个工程模板 + 6 个业务域模板）。
- **按需加载**：`SKILL.md` 是总纲（每次读），细节在 `references/` 18 个分册（用到了再读）。
- **可执行**：
  - 技能层：`doctor` 体检、`install` 按 OS 给安装计划、`scaffold` 生成可运行骨架；
  - 工程层：**10 条门禁**（技术栈 / 依赖图 / 结构 / token / a11y / 路由 / 契约 / 元门禁 / 体积 / 收尾）
    + 判据自证 + 健康度报告 + 规则说明书 + CI。**脚本只用 Node 标准库**，无需 `npm install`。
- **有主题**：默认**藏蓝主**（教育/政企，与常见后台/门户系统一致）；**红金仅作可选预设**（节庆/文化展示，`templates/src/theme/theme-red-gold.css`，只覆盖 L1/L2，不默认启用），密度三档，暗色可比。

> **由来**：本包由一份「Vue → Flutter 四端翻译」技能变形而来 —— 保留了它的方法论骨架
> （铁律 / 八维 / 硬规则 / 门禁 / 自证 / 反哺闭环 / 跨模型适配 / 诚实边界）。
> 初稿曾照搬"四端"的组织方式写成"四宿主"，评审后判定 **PC 后台不存在跨端**，已收敛：
> 只做浏览器端，桌面客户端与移动端明确不在范围内（见文末"边界"）。

---

## 一、包内结构

| 文件 | 作用 | 什么时候读 |
|------|------|-----------|
| [`SKILL.md`](SKILL.md) | **总纲**：分工、分册索引、跨模型适配、三条铁律、版本敏感清单、八维、**硬规则 20 条**、十二步摘要、环境与部署红线、门禁顺序 | 每次加载 |
| [`references/workflow.md`](references/workflow.md) | 12 步流水线（A01 盘点 → A12 交付）+ 单页 6 步闭环 + 存量改造排序 + **适配参数表** | 每个任务开头 |
| [`references/architecture.md`](references/architecture.md) | 选型基线、第 0 天 12 件、六层架构与依赖方向、目录命名、页面解剖、组件三层与契约、边界判据、monorepo 决策与「为什么不做微前端」 | 起新工程 / 判断抽不抽 |
| [`references/tokens.md`](references/tokens.md) | token 三层模型、px 与高 DPI、间距档位、字号行高、暗色与对比度、三档密度、层级、字体、**棘轮** | 动任何颜色/间距/字号 |
| [`references/mapping.md`](references/mapping.md) | 设计稿 → 实现：栅格、间距表、控件高度、**交互态全表**、表格/表单映射、四态、弹层选型、图标、页面骨架、量测十条 | 把稿子写成页面 |
| [`references/pc-shell.md`](references/pc-shell.md) | 外壳四块与尺寸契约、侧栏、顶栏、**多标签 LRU**、keep-alive 三个坑、滚动归属、折叠断点、水印全屏、跨标签页通信 | 搭外壳 / 缓存异常 |
| [`references/data-and-table.md`](references/data-and-table.md) | 状态三类归属、缓存键、四种分页、四态与竞态/取消、虚拟滚动、列配置、筛选与 URL、批量选中、图表、适配层 | 列表页 / 大数据 |
| [`references/forms.md`](references/forms.md) | 四种表单形态、字段契约、校验时机与错误定位、label 布局、**键盘可达**、幂等、离开确认与草稿、级联联动、上传、超大表单 | 表单页 / 校验 |
| [`references/auth-and-permission.md`](references/auth-and-permission.md) | 登录六环、会话三种承载、401 单飞、守卫时序与动态路由重建、**权限双闸**、权限码设计、菜单→路由映射、多标签、安全红线 | 接登录 / 权限 |
| [`references/deploy.md`](references/deploy.md) | 浏览器内核矩阵、构建与 base/子路径、**Nginx 四段**、缓存与旧 chunk、同源反代、安全头、容器与离线包、灰度回滚、失败处置 | 上线 / 子路径 / 刷新 404 |
| [`references/performance.md`](references/performance.md) | 预算表、首屏关键路径、拆包、响应式与大表、四类内存泄漏、防抖与 Worker、重型依赖、度量、三个排查流程 | 慢 / 卡 / 内存涨 |
| [`references/testing.md`](references/testing.md) | 门禁顺序、三层测试分工、E2E 视口与选择器、视觉基线纪律、**判据自证**、覆盖率用法、七个反模式 | 收尾 / 加测试 |
| [`references/pitfalls.md`](references/pitfalls.md) | **48 个坑**按 8 个根因族（布局 / 路由权限 / 缓存 / 精度 / 竞态 / 表单 / 样式 / 部署），每条含症状+根因+改法+怎么判 | 出 bug / 评审 |
| [`references/feedback-loop.md`](references/feedback-loop.md) | 反哺闭环：根因三分类、落点三分、门禁四步、教训库、豁免到期、空表假绿、防漂移、验收 5 条 | **每次修完 bug** |
| [`references/templates.md`](references/templates.md) | 可复制代码：token 三件套、请求层、权限、列表闭环、动态路由、门禁骨架、Nginx、Playwright、命令速查 | 要抄代码 |
| [`references/advanced-design.md`](references/advanced-design.md) | monorepo / 大屏 / 打印导出 / 富文本 / 拖拽 / i18n / a11y 深水区 / 换肤 / OpenAPI 类型 / 埋点 / 开关 / 生成器；§1 说明**为什么不做微前端**与替代路径 | 进阶需求 |
| [`references/decisions.md`](references/decisions.md) | **架构决策**：八张决策卡（单仓/域切分/分页/表格/表单/缓存/状态/SSR）+ ADR 写法 + 规模档 S/M/L + 12 个架构反模式 + 评审六问 | 定结构 / 上重架构 / 评审 |
| [`references/operations.md`](references/operations.md) | **运营与治理**：可观测性三件套（错误上报/白屏兜底/慢请求）、配置三分类、CI 分层与依赖升级、健康度指标与阈值、规则折旧 | 上线后 / 定 CI / 月度体检 |
| [`references/portal-extension.md`](references/portal-extension.md) | **门户扩展层**：公开路由与匿名访问、PortalLayout 双布局、CMS 内容安全、服务目录、全局搜索、门户首页组件契约、红金主题预设启用方式、移动端/企业用户边界 | 做门户 / 公开页 / CMS |
| [`RUNBOOK.md`](RUNBOOK.md) | **动作顺序**：体检 → 装环境 → 生成骨架 → 起服务 → 出包部署 → 收尾；能自动/必须人做/做不到；失败处置 | 要真正跑起来时 |
| [`scripts/doctor.mjs`](scripts/doctor.mjs) | 环境体检（Node / pnpm / git / 浏览器 / Playwright / Nginx / Docker），必需·建议·可三分级，`--json` / `--strict` | 任何环境异常第一站 |
| [`scripts/env/plan.mjs`](scripts/env/plan.mjs) | 组件清单与安装计划（数据层，不执行命令）、静态边界 | 想知道"缺什么、怎么装" |
| [`scripts/env/install.mjs`](scripts/env/install.mjs) | 按当前系统给安装计划（默认只打印），`--apply` 只执行 `mode=auto` | doctor 报 fail 时 |
| [`scripts/scaffold.mjs`](scripts/scaffold.mjs) | 读 manifest + `templates/` 生成 79 文件骨架（token / 请求 / 权限 / 外壳 / 表格表单示例 / ADR / 10 门禁 / 自证 / CI），默认不覆盖、可 `--dry` | 从 0 建工程 |
| [`scripts/new-feature.mjs`](scripts/new-feature.mjs) | 生成**标准业务域文件夹**（README / types / api / index / List / Form，6 文件），**生成即过静态门禁**；不自动改路由，打印可粘贴片段 | 加一个业务域 |
| [`templates/`](templates/_manifest.json) | 生成物的**纯文本模板**（与落地路径一一对应），可读、可 diff、可审计 | 想审阅/改生成物 |
| [`CHECKLIST.md`](CHECKLIST.md) | 每个任务开头复制的勾选清单（**父级条目必须在所有子级完成后才勾**） | 每个任务开头 |
| [`CONDENSED.md`](CONDENSED.md) | **一页速查**：四铁律 + 八维 + 20 条硬规则 + 换算 + 环境与部署红线 + 最高频 12 坑 + 反哺三步 | 上下文短 / 小改动 |
| [`PROMPT.md`](PROMPT.md) | **模型无关的指令卡**：整段粘给任意 AI 即可开工 | 目标模型没有技能机制时 |
| [`CHANGELOG.md`](CHANGELOG.md) | 规则演进记录（含"哪些认知是踩出来的"、以及这次范围收敛的原因） | 想知道某条规则为什么存在 |
| [`LICENSE`](LICENSE) | MIT 许可证（发人前改署名，或换成公司内部授权声明） | 分发前必看 |
| [`verify.mjs`](verify.mjs) | **包自检**：文件齐全 / frontmatter 合法 / 相对引用不悬空 / 无信息泄漏 / 模板与 manifest 双向对账 | 拿到包先跑一次 |
| [`scripts/conventions.mjs`](scripts/conventions.mjs) | 工程约定审计（体积 / frontmatter / 长文件目录 / 版本对账 / 许可署名 / 占位符），由 `verify.mjs` 调用 | 改包之后 |
| [`SKILL.en.md`](SKILL.en.md) | **英文入口**：路由表、四铁律、20 条硬规则一行版、环境与部署红线、命令、安装 | 英文读者 |
| [`VERSION`](VERSION) | 版本号（与 `SKILL.md` frontmatter 的 version 对账，不一致会被自检判红） | 发版 |
| [`evals/`](evals/README.md) | 评测：5 个任务 + 可勾选期望 + A/B 打分器 + 执行包 | 想证明"用了更好" |
| [`assets/`](assets/README.md) | 真实采集的运行输出（doctor / scaffold 目录树 / selftest），**不进上下文** | 演示 / 对照 |

---

## 一点五、3 分钟跑起来

> 需要 Node ≥ 20（脚本**只用标准库**，不需要 npm install）。
> **路径基准**：下面命令的相对路径以**本包目录**为准；若 CWD 是工程根，请写 `node <技能目录>/scripts/...`。

```bash
# ① 体检：缺什么、版本够不够（只读，安全）
node scripts/doctor.mjs

# ② 看安装计划（默认只打印，不执行）
node scripts/env/install.mjs

# ③ 生成骨架（先 --dry 看清单）
node scripts/scaffold.mjs --dir . --name my_console --dry
node scripts/scaffold.mjs --dir . --name my_console --title "运营控制台"

# ③' 再加一个业务域（可选；生成即过门禁）
node scripts/new-feature.mjs --dir <工程> --name billing --title "账单"

# ④ 在生成出来的工程里（相对工程根）
pnpm install
pnpm run typecheck && pnpm run lint && pnpm run test
pnpm run check          # 一键收尾：类型 → lint → 单测 → 构建 → 体积 → 4 条红线 → 自证
```

**能自动的**：node / pnpm / git / 浏览器 / Playwright 内核 / Nginx。
**必须人做的**：Docker Desktop（GUI）、内网证书与域名、发布权限。
**脚本不负责的**：真正上线（Nginx / 容器 / CDN / 回滚由运维或流水线执行）。

---

## 二、怎么用

### 方式 A：装成技能（推荐，AI Agent 会自动挑分册）

```bash
# 复制成"技能名 = 目录名"的形态（多数工具按目录名识别技能）
cp -r <本包> <你的工程>/.agents/skills/pc-vue-architecture
# 重开会话：技能列表里应出现 pc-vue-architecture
```

> 若技能没出现，**99% 是 `SKILL.md` 的 frontmatter 解析失败**（不是"没扫到"）。
> 判据：`node verify.mjs` 会直接告诉你 frontmatter 是否合法。

### 方式 B：当纯文档读（不装技能）

按这个顺序看：`SKILL.md` → `references/workflow.md` → 干活时查 `references/mapping.md` 与 `references/tokens.md`。

### 三种入口（挑一个，别混用）

| 场景 | 走法 |
|------|------|
| **从 0 建工程** | `RUNBOOK.md`（体检→装→生成）+ `references/architecture.md`（分层与目录）+ `CHECKLIST.md` |
| **加一个业务域** | `node scripts/new-feature.mjs --name x --title "中文名"`（6 文件骨架）→ 补 `permissions.ts` 与 `routes.ts` → 跑门禁 |
| **加一个页面** | `references/workflow.md` 的 6 步闭环 + `references/mapping.md` + `references/data-and-table.md` / `references/forms.md` |
| **修 bug / 评审** | `references/pitfalls.md`（按根因族定位）→ `SKILL.md` 硬规则 20 条 → `references/feedback-loop.md`（把它变成门禁） |

---

## 三、环境与部署红线（一句话版）

- **内核底线**：Chromium 100+ / Firefox ESR 115+ / Safari 15.4+；Vue 3 不支持 IE11；
  国产双核浏览器必须真机验（兼容模式会退回旧内核）。
- **部署四段**：history 路由必须 `try_files $uri $uri/ /index.html`；`index.html` 禁缓存、
  带 hash 资源长缓存；`base` 只写一处且与 Nginx `location` 一致；发版保留上一代产物
  （旧 chunk 404 是白屏的头号原因）。
- **同源**：生产用 Nginx 反代 `/api`，别在前端写死后端域名（换环境就要重新构建）。
- **安全头**：CSP / `X-Frame-Options` / `nosniff` / `Referrer-Policy`，`VITE_` 变量里不许放密钥。

细节见 [`references/deploy.md`](references/deploy.md)。

---

## 四、拿到包先自检

```bash
node verify.mjs
```

它会检查五件事，任何一项不通过都会打印具体文件与原因：

1. **文件齐全**：43 个核心文件都在且非空；
2. **frontmatter 合法**：`SKILL.md` 有 `name`/`description`/`whenToUse`，`name` 合规，
   `description` 单行且不含"半角冒号+空格"（这一条不满足会让**整份技能静默消失**，且不报错）；
3. **相对路径不悬空**：所有 `references/*.md`、`CHECKLIST.md`、`CHANGELOG.md` 的引用都能解析；
4. **无信息泄漏**：不应出现具体工程名、绝对路径、内部编号；
5. **模板与 manifest 双向对账**：manifest 列了必须存在、`templates/` 下也不许有未列出的文件。

---

## 五、维护约定（重要）

1. **本包是导出产物**：规则正文若在别处维护，那边才是真源；本包只做"分发快照"。
   只拿到本包时，直接以本包为准。
2. 更新流程：**改真源 → 重新导出整包 → `node verify.mjs` 通过**，三步齐全才算更新完。
3. 新增规则必须同时回答三件事：① 什么写法会踩 ② 正确写法 ③ **机器怎么判**。
   第三问答不出来就登记为"人工审查项"，不要假装已覆盖。
4. **不要把演进记录写进 `SKILL.md` 的 frontmatter**：一个非法 YAML 转义会让整份技能静默失效。
5. 改 `templates/` 必须同步改 `templates/_manifest.json`（`verify.mjs` 会双向核对）。

---

## 六、边界（先说清楚，免得误用）

- **只覆盖 PC 后台（浏览器端）**。桌面客户端（Electron/Tauri）、移动端、小程序**不在范围内**；
  要做那些属于另一个立项，不要在本技能里"顺手加个 if"。
- 本包是**规则与模板**，不含任何业务代码；具体页面仍要读设计稿标注与接口契约。
- 脚手架生成的是**骨架**：示例页面演示四态/权限/URL 同步，接真实接口时替换 `features/` 下的实现。
- 部署与发布由运维/流水线执行；本包只提供配置与检查清单，不代跑线上操作。
- 若目标工程已有自己的架构规范，**执行细则以那份为准**；本包只提供通用规则与可移植模板。
- 冲突时的优先级：**用户明确指令 > 工程规范 > 本包 > 通用教程**。
