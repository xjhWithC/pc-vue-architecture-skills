# 认证、会话与权限（登录 / 401 / 动态路由 / 双闸）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：接登录、接权限、修"刷新后 404 / 一直掉登录 / 没权限也能点"。

## 目录

- **1. 登录链路的六个环节**
- **2. 会话承载：三种方案与取舍**
- **3. 请求头注入与 401 单飞续期**
- **4. 冷启动：守卫时序与动态路由重建**
- **5. 权限双闸：路由级 + 操作级**
- **6. 权限码设计（命名 / 粒度 / 前后端同源）**
- **7. 后端菜单 → 前端路由（组件映射表）**
- **8. 过期、多标签与"被踢下线"**
- **9. 安全红线**
- **10. 判据清单**

---

## 1. 登录链路的六个环节

```
① 用户输入 → ② 提交（前端不加密密码，靠 HTTPS） → ③ 后端下发凭证
→ ④ 前端存凭证（按 §2 选方案） → ⑤ 拉用户信息与权限 → ⑥ 重建动态路由 + 跳转原地址
```

**每一环的失败模式**（写下来，排障时逐条对）：

| 环节 | 失败表现 | 先查什么 |
|------|---------|---------|
| ② 提交 | 提示"账号或密码错误"但其实没错 | 是否把密码做了前端加密而后端没解（**不要自己发明加密**） |
| ③ 下发 | 登录成功但刷新就掉 | Cookie 是否 `SameSite` 过严 / `Secure` 配错 / 跨域没带凭证 |
| ④ 存储 | 换个标签页就掉登录 | 用了 sessionStorage（按设计如此）还是根本没存 |
| ⑤ 拉权限 | 登录成功但菜单是空的 | 权限接口返回空 / 权限码大小写不一致 |
| ⑥ 重建 | 登录后停在 404 或首页 | 动态路由没注册 / 注册后没重新解析（见 §4） |

---

## 2. 会话承载：三种方案与取舍

| 方案 | XSS 风险 | CSRF 风险 | 多标签 | 适用 |
|------|---------|----------|--------|------|
| **HttpOnly + Secure + SameSite=Lax Cookie**（首选） | 脚本读不到，XSS 也偷不走 | 需要 CSRF 防护（SameSite + 令牌） | 天然共享 | 同域或可控反代 |
| **内存 + sessionStorage**（次选） | 可被同源脚本读走 | 天然免疫（不会被自动携带） | 每标签独立 | 无法改 Cookie 的内网系统 |
| **localStorage** | 同上且**永不过期** | 同上 | 天然共享 | **不推荐**：一次 XSS 就是永久失守 |

**判据（结构门禁 S6）**：出现 `localStorage.setItem('...token...')` 直接判红。

**如果只能选次选**，必须补三条：① 令牌短时效（≤2h）+ 刷新令牌；② 所有用户输入渲染走转义（禁 `v-html` 无 sanitize）；
③ CSP 收紧（禁 `unsafe-inline`）。

**CSRF 的正确做法**（用 Cookie 时）：`SameSite=Lax` 打底；写操作再加
① 双提交 Cookie（`XSRF-TOKEN` + 请求头）或 ② 自定义头（跨站表单发不出来的头，如 `X-Requested-With`）。
**不要**只靠"检查 Referer"——代理与隐私设置会让它缺失。

---

## 3. 请求头注入与 401 单飞续期

```ts
instance.interceptors.request.use((config) => {
  const session = useSessionStore();
  if (session.token) config.headers.Authorization = `Bearer ${session.token}`;
  config.headers['X-Client'] = 'pc-web';
  return config;
});
```

**401 单飞**（并发 401 只刷新一次，否则互相把对方刷下线）：

```ts
let refreshing: Promise<void> | null = null;

function refreshOnce(): Promise<void> {
  refreshing ??= (async () => {
    const result = await http.post('/auth/refresh', { refreshToken });
    persist(result);
  })();
  return refreshing.finally(() => {
    refreshing = null;
  });
}
```

**四条纪律**：

1. **重放原请求**：刷新成功后要重发失败的那个请求（带 `_retried` 标记，避免无限循环）；
2. **刷新请求本身不参与拦截**（否则刷新失败会递归）；
3. **刷新失败 = 会话结束**：清凭证 → 广播事件 → 跳登录页并带 `redirect`；
4. **不要用 `location.href` 跳登录**（会丢整个 SPA 状态，且 base 路径容易写错）。

```ts
if (status === 401 && config && !config._retried) {
  config._retried = true;
  try {
    await session.refreshOnce();
    return await instance.request(config);
  } catch {
    session.reset();
    window.dispatchEvent(new CustomEvent('app:auth-expired')); // 由外壳层负责跳转
  }
}
```

> 为什么要"广播事件"而不是在 http 层直接 `router.push`：http ← stores ← router 三层互相 import
> 会形成循环依赖，表现为"某个 store 在初始化时 undefined"。用事件解耦是更稳的做法。

---

## 4. 冷启动：守卫时序与动态路由重建

刷新页面时，前端只有令牌、没有用户信息与动态路由。时序必须是：

```
① 有令牌？没有 → 去登录（带 redirect）
② 路由已就绪？没有 → 拉 profile + 注册动态路由
③ 注册完必须"重新解析一次"当前地址 —— 否则会落到 404
④ 权限校验（meta.perm）
⑤ 放行
```

```ts
router.beforeEach(async (to) => {
  const session = useSessionStore();
  if (WHITE_LIST.includes(to.path) || to.meta.public) return true;
  if (!session.token) return { path: '/login', query: { redirect: to.fullPath } };

  if (!session.routesReady) {
    try {
      await session.bootstrap();
      session.installRoutes(router);
    } catch {
      session.reset();
      return { path: '/login', query: { redirect: to.fullPath } };
    }
    // 关键：本次导航在注册前就解析过了，必须重来一次
    return { path: to.fullPath, replace: true };
  }

  const perm = to.meta.perm;
  if (typeof perm === 'string' && !session.hasPerm(perm)) return { name: 'Forbidden' };
  return true;
});
```

**三个高频坑**：

| 坑 | 症状 | 原因 |
|----|------|------|
| 刷新后先闪 404 | 地址栏正确但页面是 404 | 缺 `return { path: to.fullPath, replace: true }`（R6 拦它） |
| 深链接打不开 | 从邮件/IM 点进来的页面 404 | 兜底路由挡住了；Nginx 没配 `try_files` |
| 退出后再登录没有菜单 | 路由注册过一次就不再生效 | `routesReady` 没重置，或 `addRoute` 返回的移除函数没留用 |

**`addRoute` 必须留返回值**：登出时应把动态路由移除，否则下一个账号会看到上一个账号的菜单。

```ts
const removers: Array<() => void> = [];
function installRoutes(router: Router): void {
  for (const route of dynamicRoutes) removers.push(router.addRoute('AppShell', route));
  routesReady.value = true;
}
function reset(): void {
  while (removers.length) removers.pop()?.();
  routesReady.value = false;
}
```

---

## 5. 权限双闸：路由级 + 操作级

| 闸 | 拦什么 | 实现 | 失败表现 |
|----|--------|------|---------|
| **第一闸：路由/菜单** | 页面不可达 | `meta.perm` + 守卫 + 菜单过滤 | 直接 403 页 |
| **第二闸：操作** | 按钮/入口不可见 | `v-permission` / `usePermission` | 按钮消失或禁用 |

**两条必须记住的事实**：

1. 前端权限**只是体验**。任何人都能改前端代码，所以**后端必须对每个接口独立校验同一个权限码**。
2. 隐藏按钮 ≠ 安全。接口能被直接调用，所以"删除"按钮没了但接口仍可删，等于没做权限。

```vue
<el-button v-permission="PERMS.exampleWrite" type="primary" @click="create">新建</el-button>
```

**"禁用"还是"隐藏"**？判断标准：用户**需不需要知道有这个功能**。

| 场景 | 做法 |
|------|------|
| 功能对当前角色完全无关（如财务看不到运维菜单） | 隐藏 |
| 功能相关但额度/状态不满足（如"审核"要等提交后） | 禁用 + tooltip 说明原因 |
| 危险操作（删除、导出全量） | 隐藏 + 后端二次校验 |

---

## 6. 权限码设计（命名 / 粒度 / 前后端同源）

**命名**：`域:动作` 或 `域:资源:动作`，全小写。

```
order:read      order:write     order:export
finance:invoice:approve
system:user:reset-password
```

| 纪律 | 说明 |
|------|------|
| 动词用有限集 | `read / write / delete / export / approve / assign`（不要自创 `doSomething`） |
| 粒度到"动作"不到"按钮" | 按钮可以多个，权限码不要一个按钮一个（否则权限表爆炸） |
| 前后端**同一份**码 | 后端鉴权用同一个字符串；两边不一致 = 永远 403 |
| 码表集中定义 | `api/permissions.ts` 一个常量对象；路由与指令都引用它（R4 会校验引用存在） |
| 不要用数字 | `1001` 这类码没人看得懂，也无法 grep |

**数据范围权限**（只能看本部门的数据）属于**后端职责**：前端不要试图"过滤列表"，
那只是遮住眼睛。前端要做的是：不要在 UI 上承诺"你能看全部"。

### 6.1 权限矩阵模板

角色一多，权限码就会失控。用一张表把"谁能对什么做什么"固定下来，前后端共用同一份：

| 角色 | 资源 | 动作 | 权限码 | 数据范围 | 备注 |
|------|------|------|--------|---------|------|
| 业务员 | 订单 | 查看 | `order:read` | 本部门 | 列表默认过滤 |
| 业务员 | 订单 | 新建 / 编辑 | `order:write` | 本部门 | 草稿可改，已支付不可改 |
| 主管 | 订单 | 审核 | `order:approve` | 本部门及下级 | 与 write 分离，避免"能改就能批" |
| 财务 | 发票 | 查看 / 导出 | `invoice:read` / `invoice:export` | 全公司 | 导出单独授权 |
| 管理员 | 系统 | 用户管理 | `system:user:manage` | 全公司 | 高危，二次确认 |

**四条纪律**：

1. **动作是有限集**：`read / write / delete / export / approve / assign`；自创动词会让矩阵无法对齐。
2. **审批权限必须与编辑权限分开**（`approve` ≠ `write`）—— 否则"能改就能批"，是审计红线。
3. **数据范围是后端字段，不是前端开关**；前端最多用它决定"是否显示范围筛选器"。
4. **矩阵要能生成权限码清单**（`api/permissions.ts`）；前端引用的码必须都在表里（`check_routes` R4）。

---

## 7. 后端菜单 → 前端路由（组件映射表）

后端菜单只能给"路径 + 标题 + 权限码"，**给不出组件**。所以前端必须有一张映射表：

```ts
// 显式映射：白名单式，避免"后端给什么就渲染什么"（那等于让后端决定前端能加载哪些代码）
const componentMap: Record<string, () => Promise<unknown>> = {
  'order/list': () => import('@/features/order/pages/OrderListPage.vue'),
  'order/detail': () => import('@/features/order/pages/OrderDetailPage.vue'),
};

function toRoute(menu: MenuNode): RouteRecordRaw | null {
  const component = componentMap[menu.component];
  if (!component) return null; // 映射不到就跳过并记一条告警，不要渲染空白页
  return {
    path: menu.path.replace(/^\//, ''),
    name: menu.name,
    component,
    meta: { title: menu.title, perm: menu.perm, keepAlive: menu.keepAlive, menu: true },
  };
}
```

**三条纪律**：

1. 映射表是**白名单**：映射不到就跳过（并打一条 `console.warn`），不要用 `import(menu.path)` 动态拼路径
   （打包器无法分析，且等于把"加载哪段代码"的决定权交给后端）。
2. 后端菜单的 `name` 必须与组件 `defineOptions({ name })` 一致（否则缓存失效，R5 拦它）。
3. 菜单树的层级 ≤3；超过就说明该按模块拆应用了。

> **门禁边界（必须知道）**：`check_routes.mjs` 只解析 `routes.ts` 里的静态 `path:` 字面量。
> 一旦按本节改成「后端菜单 + componentMap」运行时挂载，`routes.ts` 只剩 login/403/兜底，
> 静态解析就只覆盖得到这 3 条 —— 所以门禁会**主动 `exit 3`（未接入，不算通过）**，
> 而不是拿 3 条路由报"全绿"（那是假绿）。
> 那种工程要覆盖真实页面，得把门禁扩成"读 componentMap → 校验每个 component 的 name 与菜单
> name/perm 一致"，在那之前把路由与权限的检查记为**人工项**。

---

## 8. 过期、多标签与"被踢下线"

| 场景 | 正确行为 |
|------|---------|
| 令牌过期（401） | 自动续期；续期失败才跳登录，且带 `redirect` 回原页 |
| 刷新令牌也过期 | 清会话 + 跳登录 + 提示"登录已过期" |
| 管理员踢下线 | 后端返回特定码（如 401 + `code=KICKED`），前端提示原因后跳登录 |
| 多标签页 | 用 `BroadcastChannel` 广播 logout，其它标签页同步清会话 |
| 网络恢复 | 不要自动重放"写"请求（可能重复提交）；只重放"读"请求 |

```ts
const channel = new BroadcastChannel('app');
channel.addEventListener('message', (event) => {
  if (event.data === 'logout') {
    session.reset();
    void router.replace('/login');
  }
});
onBeforeUnmount(() => channel.close());
```

---

## 9. 安全红线

| # | 红线 | 说明 |
|---|------|------|
| 1 | 前端不"加密"密码 | 自己发明的 RSA/AES 只会让人误以为安全；靠 HTTPS |
| 2 | 令牌不进 URL | URL 会进浏览器历史、Referer、日志 |
| 3 | 令牌不打日志 | 请求/响应日志要脱敏（`Authorization`、`Cookie`、密码字段） |
| 4 | `v-html` 必须 sanitize | 结构门禁 S5 |
| 5 | 关闭 sourcemap 上传到公网 | `sourcemap: true` 的生产包等于源码泄漏 |
| 6 | CSP 收紧 | 至少禁 `unsafe-eval`；内网也要配 |
| 7 | 点击劫持 | 响应头 `X-Frame-Options: SAMEORIGIN` 或 CSP `frame-ancestors` |
| 8 | 导出要鉴权 + 限流 | 导出全量数据是最常见的越权渠道 |
| 9 | 前端不做"数据范围"过滤 | 那只是遮住眼睛，后端必须做 |
| 10 | 退出要真的清干净 | 清会话 + 移除动态路由 + 清缓存 + 关通道 |

---

## 10. 判据清单

- [ ] 刷新任意深链接：不闪 404、不丢登录态
- [ ] 3 个请求同时 401：只发 1 次刷新，且 3 个请求都被重放成功
- [ ] 刷新失败：跳登录且回跳地址正确（登录后回到原页面）
- [ ] 退出登录：动态路由被移除（换账号登录看不到上个账号的菜单）
- [ ] 无权限的菜单不可见，直接输地址进不去（403 页）
- [ ] 无权限的按钮不可见或禁用（且有 tooltip 说明原因）
- [ ] 后端拒绝时前端能显示"没有权限"而不是"操作失败"
- [ ] 两个标签页：一个退出，另一个 1 秒内也变成未登录
- [ ] 令牌不在 URL、不在 localStorage、不出现在任何日志里
- [ ] 生产包没有 sourcemap，且 `v-html` 处有 sanitize
