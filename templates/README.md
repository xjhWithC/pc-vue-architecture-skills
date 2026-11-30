# __NAME__

PC 后台的 Vue 3 中后台骨架。所有规则都可以被机器判（门禁 + 自证），不是"看着像规范"。

## 快速开始

    pnpm install
    pnpm run typecheck
    pnpm run lint
    pnpm run test
    pnpm run check          # 收尾门禁：类型 → lint → 单测 → 构建 → 体积 → 4 条红线 → 自证
    pnpm run dev            # http://127.0.0.1:5180

没有依赖时只能跑静态门禁（**不能**当作可合并的证据）：

    pnpm run check:structure

## 目录约定

    src/
      app 级：main.ts / App.vue / router/ / stores/ / layouts/
      api/        请求层（http / endpoints / errors / permissions / types）
      theme/      设计 token（唯一允许出现裸值的目录）
      shared/     跨域复用：components / composables / directives / utils
      features/   按**业务域**切：example / auth / common
        <域>/pages/    页面（必须有 defineOptions({ name })）
        <域>/api.ts    域内接口
        <域>/types.ts  域内模型
    tests/unit/   纯逻辑单测（Vitest）
    tests/e2e/    E2E（Playwright，视口钉死 1440x900）
    scripts/gates/ 门禁（node 标准库，无需安装依赖）

## 门禁一览

| 命令 | 拦什么 |
|------|--------|
| `node scripts/gates/check_stack.mjs` | **技术栈基线（Vue 3 固定）**：vue 3.x / vue-router 4.x / pinia ≥2；禁 `vue-template-compiler`、`element-ui`、Vue CLI、Vuex 3；禁 `new Vue()`、`$set`、`beforeDestroy` 等 Vue 2 写法 |
| `node scripts/gates/check_deps.mjs` | **架构依赖**：环依赖 / 反向依赖 / 跨域引用内部文件 / 装配层直接 import 页面 / 下层 import 路由实例；`--mermaid` 出依赖图 |
| `node scripts/gates/check_structure.mjs` | 13 条结构红线：目录形状 / script setup + TS / 页面组件名 / 文件过长 / v-html / 令牌存储 / 裸 axios / console.log / any / @ts-ignore / 监听解绑 / 硬跳转 / 豁免到期 |
| `node scripts/gates/check_tokens.mjs` | 裸值棘轮：`src/theme/` 之外出现 #hex / 数字px / border-radius 数字 / z-index 数字 |
| `node scripts/gates/check_a11y.mjs` | 5 条键盘与语义红线：焦点环 / 可点击 div / img alt / 正数 tabindex / button type |
| `node scripts/gates/check_routes.mjs` | 7 条路由与权限一致性：name / 重名 / 兜底位置 / 权限码 / keepAlive 组件名 / 注册后重解析 / 挂载布局壳 |
| `node scripts/gates/check_contract.mjs` | 接口契约漂移：openapi 文档的 sha256 与 `src/api/schema.d.ts` 头部不一致即红；未接入时 exit 3（不算通过） |
| `node scripts/gates/check_meta.mjs` | **元门禁**：门禁是否有自证 / 是否接进 `check_all` / 是否登记在本表；ADR 是否有「背景·决定·失效条件」；tier=m/l 时业务域是否有规格 README |
| `node scripts/gates/check_bundle.mjs` | 产物体积：dist/assets 下 JS 的 gzip 总量与单块上限 |
| `node scripts/gates/check_all.mjs` | 唯一收尾入口：类型 → lint → 单测 → 构建 → 体积 → 静态门禁（按 tier）→ 自证；`--structure-only` 无依赖可用 |
| `node scripts/gates/selftest.mjs` | **判据自证**：每条门禁都要能被"写坏"弄红，也要对干净代码放行；空目录必须 exit 2 |
| `node scripts/gates/explain.mjs` | 规则说明书：`explain S3` 给出「为什么 / 怎么改 / 读哪一节」，避免"红了我关掉它" |
| `node scripts/gates/report.mjs` | 架构健康度：模块数 / 页面行数 / 裸值 / 豁免 / 门禁自证覆盖率 / 依赖违规 / ADR 数 / 产物体积 |

所有门禁都支持 `--root <目录>`（用于夹具测试）与 `--json`（用于 CI 汇总）。
退出码统一：`0=通过 / 1=违规 / 2=扫不到东西 / 3=该门禁未接入（跳过，不算通过）`。

**规模档（`architecture.config.json` 的 `tier`）决定门禁强度**：
`s` 只跑 stack/deps/structure/tokens/a11y/routes/meta；`m` 与 `l` 追加 contract。
改档要同步写一条 ADR（`docs/adr/`），说明为什么现在需要更强的约束。

## 新增业务域

不要手写目录（漏 README → 元门禁红；漏 `defineOptions` → keep-alive 静默失效）：

```bash
node <技能目录>/scripts/new-feature.mjs --dir . --name billing --title "账单"
```

生成 `src/features/billing/`：README（路由/权限/验收）、types、api、index、pages/ListPage.vue、pages/FormPage.vue。
随后补权限码与路由（脚本会打印可粘贴片段），再跑 `pnpm run check`。

## 三条必须先读的设计决定

1. **Token 是唯一取色/取值入口**。`src/theme/tokens.css` 之外不许出现 #hex 与 px 数字；
   缺档就补语义 slot，不要在页面写近似值。密度（紧凑/默认/宽松）与暗色都只覆盖 L2 语义层。
2. **路由与权限是两道闸**。菜单/路由级（`meta.perm`）+ 操作级（`v-permission` / `usePermission`）。
   前端权限只做体验，**后端必须独立校验同一个权限码**。
3. **keep-alive 有上限**。多标签页缓存超过 12 个按 LRU 淘汰；页面必须有 `defineOptions({ name })`
   且与路由 name 一致，否则缓存静默失效（不报错，但状态全丢）。

## 已知边界

- 生成物只是**骨架**：`features/example` 是模板示例，接真实接口时替换 `api.ts`。
- 只有浏览器端：本骨架不含桌面客户端与移动端（那些是另一个立项）。
- 部署（Nginx fallback / 缓存头 / 子路径 / 安全头）见团队的部署文档；本骨架只保证产物可部署。
- `pnpm run build` 只做打包；类型检查是独立步骤（`pnpm run typecheck`），别用构建代替类型检查。
