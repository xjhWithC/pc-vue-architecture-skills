# RUNBOOK · 让 AI（或人）把这套东西真正跑起来

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> `SKILL.md` 讲**规则**，本文件讲**动作顺序**：先体检 → 再装环境 → 再生成骨架 → 再起服务 → 再出包部署 → 再收尾。
> 目标：任何有 shell 与文件工具的模型，照这份顺序都能把环境与工程"从 0 建起来"，且**每步都能自证**。
> **范围**：PC 后台 = 一个浏览器端。没有多端，没有桌面壳。

---

## 0. 三条执行纪律（先读，否则后面每条命令都会用错）

1. **每步之后复检，以脚本输出为准**。不许写"应该已经装好了"——`doctor` 说 ok 才叫 ok。
2. **能自动的自动，不能自动的停下问人**。GUI 安装（Docker Desktop）、许可证、账号登录、
   证书与域名——**这些脚本做不到**，写到这一步必须停下来交接。
3. **不碰线上环境**。不写用户级 PATH；不为了"能跑"关掉杀软；不在生产机上装开发依赖；
   不自行执行部署与回滚（那是运维或流水线的动作）。

---

## 0.1 路径基准（先看这一条，否则第一条命令就报错）

下面所有命令里的相对路径都以**本技能目录**为基准。如果你的终端在**工程根目录**，要写成：

```bash
node <技能目录>/scripts/doctor.mjs
node <技能目录>/scripts/env/install.mjs --apply
node <技能目录>/scripts/scaffold.mjs --dir . --name my_console
```

> 唯一例外：`scripts/scaffold.mjs` 生成的**新工程**里自带一份 `scripts/gates/`，
> 那些命令是相对**新工程根**的（`cd 新工程 && node scripts/gates/check_all.mjs`）。
> 这两套基准混用会报 `Cannot find module` —— 真实踩过。

## 0.2 权限分级（决定 agent 被允许做到哪一步）

| 档 | 能做什么 | 需要什么权限 | 适用 |
|----|---------|-------------|------|
| **只读体检** | `scripts/doctor.mjs`（只跑版本命令、只读路径） | 读文件 + 执行 node | 陌生环境、别人机器、生产机 |
| **生成骨架** | `scripts/scaffold.mjs`（只写目标目录） | 读 + 写目标目录 + 执行 node | 新工程初始化 |
| **安装环境** | `scripts/env/install.mjs --apply` | 额外：包管理器（winget/brew/apt/corepack） | 自己的开发机 |
| **构建与本地验证** | pnpm / vite / nginx（本地） | 额外：这些工具的执行权 + 网络 | 出包机 |
| **部署** | 发布流水线 / 运维 | 生产权限 | **不由 agent 执行** |

**给 agent 的默认建议**：先在**只读体检**档工作，需要写盘或安装时再逐档升级，并说明要做什么。

---

## 1. 启动三步（10 分钟，任何平台）

```bash
# ① 体检：先知道缺什么（不猜）
node scripts/doctor.mjs

# ② 看安装计划（默认只打印）→ 再执行可自动项
node scripts/env/install.mjs
node scripts/env/install.mjs --level required --apply

# ③ 复检：必须重跑（装完不重跑 = 没验证）
node scripts/doctor.mjs --strict
```

**判据**：**必需**组件 `fail=0`。`建议/可选` 缺失不阻塞开工，按提示按需处理。

---

## 2. 真实边界（哪些能自动，哪些必须人做）

| 组件 | 能自动 | 必须人做 | 脚本不做 |
|------|--------|---------|---------|
| Node / pnpm / git | winget / brew / corepack | — | — |
| 浏览器（Chrome/Edge） | winget / brew | 企业内网常由 IT 统一下发，别自己装 | 决定支持矩阵（内核底线是团队决策） |
| Playwright 内核 | 不支持全自动（需在工程目录执行） | `pnpm exec playwright install chromium` | — |
| Nginx | winget / brew | 内网证书、域名、上线权限 | 真正部署（改线上配置/切流量） |
| Docker | — | 装 Docker Desktop（GUI，需虚拟化） | 推镜像、起生产容器 |

**三条要如实告知的事**：
- **浏览器支持矩阵是团队决策**，不是脚本能"检测"出来的；脚本只能发现本机装了哪个浏览器。
- **部署配置改了不等于上线**：Nginx / CDN / 回滚都由运维或流水线执行，本包只提供配置与检查清单。
- **本技能不覆盖桌面客户端与移动端**。若有人要求"打包成 exe / 上小程序"，先明确这是另一个立项。

---

## 3. 生成项目骨架（第 0 天脚手架）

```bash
# 先看要生成什么（不写盘）
node scripts/scaffold.mjs --dir . --name my_console --title "运营控制台" --dry

# 真生成（默认不覆盖已有文件；--force 才覆盖）
node scripts/scaffold.mjs --dir . --name my_console --title "运营控制台"
```

生成内容 = 规则的可运行版本：token 三件套（L1/L2 + 暗色 + 三档密度）+ 组件库适配层、
统一请求层（头注入 / 401 单飞 / 错误值化）、会话 store、路由表 + 守卫 + 兜底、
布局壳（侧栏 / 顶栏 / 多标签 + keep-alive LRU）、页面容器 + 空态、
`useTable`（竞态守卫）+ 查询同步、权限指令、列表示例（四态）、表单示例（校验/幂等/离开确认）、
单测 + E2E、**7 条门禁 + 判据自证 + CI**。

**生成后按顺序执行**（脚本会把这几条打印出来）：

```bash
pnpm install          # 生成的 pnpm-lock.yaml 必须提交
pnpm run typecheck    # 必须先绿：类型错误会掩盖一切
pnpm run lint
pnpm run test
pnpm run check        # 一键收尾
pnpm run dev          # http://127.0.0.1:5180
```

---

## 3.5 生成业务域（更高频的动作）

工程骨架只建一次；日常真正高频的是"再加一个业务域"。**不要手写目录**（漏 README 元门禁红、漏 `defineOptions` 缓存静默失效）：

```bash
node <技能目录>/scripts/new-feature.mjs --dir . --name billing --title "账单" --dry
node <技能目录>/scripts/new-feature.mjs --dir . --name billing --title "账单"
```

生成 `src/features/<name>/` 6 个文件（README / types / api / index / pages/ListPage.vue / pages/FormPage.vue），
**生成即过静态门禁**。随后三步（脚本会打印可粘贴片段）：

1. 在 `src/api/permissions.ts` 加 `<name>Read` / `<name>Write`；
2. 在 `src/router/routes.ts` 的 `dynamicRoutes` 加两条（列表 + 详情），`meta.perm` 引用上面的码；
3. `node scripts/gates/check_all.mjs --structure-only` 必须全绿。

**判据**：`check_meta` 的 M5 认这个域的 README；`check_routes` 的 R4 认权限码；R5 认组件名与路由 name 一致。

---

## 4. 从 0 到 1 的完整时序

```
① doctor                    → 必需组件 fail=0
② install 可自动项 + 人做项   → doctor 复检 fail=0
③ scaffold 生成骨架          → typecheck 0 error + check 全绿
④ 补 token 与适配层（按设计稿）→ check_tokens 绿
⑤ 接登录与权限（真实接口）    → 深链刷新不闪 404；无权限按钮消失
⑥ 写第一个页面（6 步闭环）    → CHECKLIST 全勾 + 1366 实机看过
⑦ 构建与本地验证
   pnpm run build            → dist/ 产物自检（无 map、带 hash、体积在预算内）
   本地 Nginx 验一次          → 深链刷新 200、index.html 是 no-store、/api 反代通
⑧ 交付部署（运维/流水线执行）  → 预发 → 灰度 → 全量；回滚演练过一次
⑨ 收尾：check 全绿 + 台账 + 反哺（references/feedback-loop.md）
```

每完成 ①–③ 之一就**立刻复检**，不要攒到最后一起验。

---

## 5. 常见失败与处置

| 现象 | 先查什么 | 处置 |
|------|---------|------|
| `pnpm` 找不到 | doctor 的 pnpm 行 | `corepack enable && corepack prepare pnpm@latest --activate` |
| 版本过低（Node < 20.19 / pnpm < 9） | `node -v` / `pnpm -v` | 升版本；Vite 6 要求 Node ≥ 18，但工程按 20 走 |
| `pnpm install` 卡住 / 401 | 镜像与代理配置 | 配 `.npmrc` 的 registry；内网用私有源；不要 `--force` 硬来 |
| typecheck 报"找不到模块 @/xxx" | `tsconfig.json` 的 `paths` 与 `vite.config.ts` 的 alias | 两处必须一致 |
| ESLint 报 `not found by the project service` | 用了类型感知规则但文件不在 tsconfig 里 | 该文件纳入 tsconfig，或退回 `recommended`（见 `references/architecture.md`） |
| `check_tokens` 红 | 页面写了裸值 | 在 `src/theme/tokens.css` 补 slot，页面改用 `var(--…)`；**不要** `--update-baseline` 洗白 |
| `check_routes` 报 R5 | keepAlive 路由的组件名与 route.name 不一致 | 补 `defineOptions({ name })` |
| `check_bundle` 报 exit 2 | 还没有 `dist/` | 先 `pnpm run build`；它**不算通过** |
| `selftest` 红 | 门禁被改宽了 / 规则号被删了 | 修门禁，不要修夹具（夹具是"故意写坏的代码"，必须红） |
| `check_deps` 报 D1 环 | 谁和谁互相 import（`--mermaid` 看图） | 抽共享模块或改依赖注入（如 `api/runtime.ts` 的 auth 桥） |
| `check_meta` 报 M1/M2 | 新门禁没自证 / 没接进 check_all | 补 selftest 夹具 + 在 check_all 里加一行 |
| `check_contract` exit 3 | 还没接 OpenAPI | 放 `openapi.json` → 生成 `schema.d.ts` → `--update` 写 hash |
| 部署后刷新子页 404 | Nginx 有没有 `try_files ... /index.html` | 补 fallback（见 `references/deploy.md` §4） |
| 发版后用户仍是旧版 | `index.html` 缓存头 / CDN 的 HTML 缓存 | 改 `no-store`；主动刷 CDN |
| 控制台 `Failed to fetch dynamically imported module` | 旧 chunk 被删 | 保留上一代产物 + 路由错误兜底提示 |
| 子路径部署白屏、资源 404 | `base` 与 `location` 是否一致 | 只改 `.env` 的 `VITE_BASE` |
| 接口 CORS / Cookie 带不上 | 是否同源反代 | 配 `location /api/` + 透传 Cookie 头 |
| 登录成功但刷新就掉 | Cookie 的 `SameSite`/`Secure`/域 | 按 `references/auth-and-permission.md` §2 逐条查 |
| 首屏 5 秒以上 | 体积 / 请求瀑布 / 同步请求 | 拆包 + 并行请求 + 骨架屏 |

---

## 6. 每步"做完了"的判据（不许含糊）

| 步 | 判据 |
|----|------|
| 环境 | `node scripts/doctor.mjs --strict` 退出码 0（必需组件全绿） |
| 骨架 | `pnpm run typecheck` 0 error 且 `pnpm run check` 全绿 |
| token | `node scripts/gates/check_tokens.mjs` 绿且基线未上涨 |
| 单页 | `CHECKLIST.md` 全勾 + 深链刷新不闪 404 + 四态可见 |
| 权限 | 去掉某权限码后页面与按钮同时不可达；后端仍拒绝 |
| 构建 | `dist/` 无 sourcemap、资源带 hash、体积在预算内 |
| 部署（本地验） | 深链刷新 200；`curl -I index.html` 见 `no-store`；`/api` 反代通 |
| 收尾 | `pnpm run check` 全绿（按 tier）+ `pnpm run report` 趋势 + 本轮 bug 已按 `references/feedback-loop.md` 反哺 |

---

## 7. 给 AI 的执行约束（把这段直接当指令用）

```text
你在驱动一个 PC 后台（浏览器端）的 Vue3 工程。规则见 SKILL.md 与 references/，动作顺序见 RUNBOOK.md。

硬性约束：
1. 每条命令执行后都要读输出并复检；不许说"应该装好了 / 应该通过了"。
2. 需要人做的步骤（GUI 安装、许可证、账号、证书与域名）必须**停下来交接**，
   给出精确命令或操作，以及"做完怎么自证"；不许假装自动化，也不许跳过。
3. 不修改全局环境变量与用户级 PATH；不在生产机上装开发依赖。
4. 报错时先跑 `node scripts/doctor.mjs --json`，按 status/hint 处置，不要凭印象重装。
5. 任何"为通过检查而改检查"（改门禁、加 ignore、调宽阈值、把文件加白名单）一律禁止；
   缺 token 就补 token，缺判据就补判据。
6. 不执行部署、发版、回滚、改线上配置，也不 git push，除非我明确要求。
7. 只做 PC 后台这一个端：不引入桌面客户端/移动端方案，也不为它们预留条件分支。
8. 每完成一步，输出三段：做了什么 / 怎么自证的（命令 + 关键输出）/ 还剩什么。
```
