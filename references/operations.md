# 运营与治理（可观测性 / 配置 / 工程效率 / 健康度 / 折旧）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：上线后要排障、要加监控、要定分支与 CI、要做月度架构体检。

## 目录

- **1. 可观测性三件套（没有它，排障只能靠猜）**
- **2. 配置三分类（构建期 / 运行期 / 用户偏好）**
- **3. 工程效率（分支 / 提交 / CI 分层 / 依赖升级）**
- **4. 架构健康度报告（怎么读、阈值多少）**
- **5. 规则折旧与豁免清理**
- **6. 日常命令速查**

---

## 1. 可观测性三件套

后台系统"坏得不明不白"的唯一原因：**没有证据**。至少要三样：

### 1.1 错误上报

- 捕获三类：`window.onerror`、`unhandledrejection`、路由/组件级错误边界；
- 上报内容：**消息 + 堆栈 + 路由 + 用户标识（脱敏后）+ 构建版本**；
- 生产包不带 sourcemap，但要**上传 sourcemap 到监控平台**（否则堆栈全是压缩后的 `a1b2`）。

```ts
// src/main.ts（片段）
app.config.errorHandler = (error, _instance, info) => {
  reportError({ message: String(error), stack: (error as Error)?.stack, info, route: router.currentRoute.value.fullPath });
};

window.addEventListener('unhandledrejection', (event) => {
  reportError({ message: 'unhandledrejection', stack: String(event.reason), route: location.pathname });
});
```

### 1.2 白屏兜底（后台最常见的"最坏体验"）

打包产物加载失败（旧 chunk 404、CDN 抖动、CSP 拦了脚本）时，页面是**纯白**，用户只会说"打不开"。

```ts
// index.html 里加一段极简兜底（不依赖任何构建产物）
window.setTimeout(() => {
  if (!document.querySelector('#app')?.childElementCount) {
    document.body.innerHTML =
      '<div style="padding:48px;font:14px/1.6 system-ui;color:#4a3c33">' +
      '页面加载失败，请刷新重试；若反复失败请联系管理员。</div>';
  }
}, 8000);
```

### 1.3 慢请求与路由耗时

- 请求层埋点：`method + path + status + cost`，超过 1s 打 warn（不要打 body）；
- 路由埋点：`to.path + cost`，超过 300ms 打 warn（`performance.md` 有片段）；
- 关键操作日志（审计类）**必须后端做**：前端日志可被篡改，只能辅助。

**判据**：线上出现"白屏/点了没反应"时，能在 5 分钟内回答三个问题：
是谁（用户/版本）、哪一步（路由/接口）、为什么（错误码/状态码）。

---

## 2. 配置三分类

| 类型 | 例子 | 放哪 | 什么时候能改 |
|------|------|------|-------------|
| **构建期** | 接口前缀、base、是否开启 mock | `.env.*` + `import.meta.env` | 改完要重新构建 |
| **运行期** | 功能开关、公告、灰度比例 | 后端下发 / 运行时拉 `config.json` | 刷新即生效 |
| **用户偏好** | 主题、密度、列宽 | localStorage（**非敏感**） | 立即生效，跨会话保留 |

**三条纪律**：

1. `VITE_` 前缀的变量会**被打进产物**，只放公开配置；密钥一律不进前端；
2. 运行期配置要有**默认值**：拉不到时按"关闭/保守"处理，不能白屏；
3. 用户偏好不许放业务数据（缓存列表、令牌、权限）。

**判据（可加为门禁）**：`VITE_*` 变量白名单——新增变量必须登记在 `.env.example` 与 README，
且名字里不许出现 `SECRET` / `KEY` / `TOKEN` / `PASSWORD`。

---

## 3. 工程效率

### 3.1 分支与提交

| 项 | 建议 | 理由 |
|----|------|------|
| 分支模型 | trunk-based（主干 + 短分支，≤2 天） | 长分支 = 合并地狱 |
| 提交粒度 | 一个提交一件事，可单独回滚 | 回滚是运维的基本能力 |
| 提交信息 | `type(scope): 说明`（feat/fix/refactor/docs/chore） | 便于生成变更日志 |
| 合并前 | `pnpm run check` 全绿 + 1 人 review | 门禁是底线，review 是判断力 |

### 3.2 CI 分层

```
PR 快检（≤5 分钟）：install → typecheck → lint → unit → 静态门禁 → 自证
主干/夜间（可慢）  ：+ build → 体积 → E2E（1440/1366 两个视口）→ 视觉回归
发布前            ：+ 产物自检（无 map、带 hash、体积）→ 预发 → 灰度
```

**不要让 PR 跑全量 E2E**：20 分钟的 CI 会让人绕过它。

### 3.3 依赖升级

- 锁文件入库；`pnpm-lock.yaml` 变更要单独提交；
- 每季度一个"升级窗口"，一次性升 minor，**major 单独评估**（写 ADR）；
- 升级后必须跑：`typecheck + unit + build + 体积`（这四项能挡住 90% 的破坏性升级）。

---

## 4. 架构健康度报告

```bash
node scripts/gates/report.mjs              # 打印
node scripts/gates/report.mjs --out docs/health.md   # 写入仓库，月度贴一次
```

| 指标 | 健康 | 警告 | 说明 |
|------|------|------|------|
| 页面行数 max | ≤300 | >400 | 超了就该拆（S4） |
| 裸值（#hex/px） | 0 | 持续上涨 | token 在退化 |
| 豁免登记数 | ≤5 | >10 | 临时方案在变成永久债 |
| 门禁自证覆盖率 | = 门禁数 | 有缺口 | 有门禁永远不会红 |
| 依赖违规 | 0 | 出现环 | 分层在腐化（`check_deps`） |
| ADR 数 | 随决策增长 | 长期为 0 | 决策没有留痕 |
| 产物 JS（gzip） | 在预算内 | 超预算 | 先查依赖与懒加载 |

**用法**：每月一行贴进 docs/health.md 的趋势表。规则会被人忽略，**趋势不会**。

---

## 5. 规则折旧与豁免清理

规则和代码一样会腐化。建议每季度做一次（30 分钟）：

1. **删 10%**：过去一个季度没人踩过、也没有门禁覆盖的规则，删掉或合并；
2. **清豁免**：`gate-ok` 里到期的，全部处理；未到期的逐条确认还有效；
3. **复核版本敏感项**：`SKILL.md` 的版本敏感清单，升级 Vue / Vite / Element Plus 后逐条验证；
4. **改档评审**：团队规模变了就改 `tier`，并写 ADR；
5. **更新 ADR 状态**：失效的决策标记"已废弃（被取代）"，不要删。

**判据**：`CHANGELOG.md` 里记录了删了什么、为什么删；否则下一个人会把删掉的规则再加回来。

---

## 6. 日常命令速查

```bash
# 环境（技能目录）
node scripts/doctor.mjs
node scripts/env/install.mjs --component nginx --apply

# 工程（工程根）
pnpm run check                      # 收尾门禁（按 tier）
pnpm run check -- --tier s          # 临时按 s 档跑
pnpm run gates                      # 只跑静态门禁
pnpm run report                     # 健康度报告
pnpm run explain S3                 # 规则说明
pnpm run contract:check             # 契约漂移
node scripts/gates/check_deps.mjs --mermaid   # 依赖图（贴 PR 里）
```
