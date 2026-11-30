# 可复制代码（token / 请求 / 权限 / 列表 / 门禁 / 部署）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：要抄代码。全部片段可直接粘进工程，改三处：路径别名、权限码、接口地址。

## 目录

- **B.1 token 三件套骨架**
- **B.2 请求层 + 401 单飞**
- **B.3 权限双闸**
- **B.4 列表页最小闭环**
- **B.5 动态路由 + 兜底 + 重新解析**
- **B.6 门禁脚本骨架（含自证）**
- **B.7 Nginx（history fallback + 缓存头）**
- **B.8 Playwright（视口钉死）**
- **B.9 命令速查**

---

## B.1 token 三件套骨架

```css
/* src/theme/tokens.css —— 唯一允许出现裸值的文件 */
:root {
  /* L1 基础量值 */
  --gray-0: #ffffff;
  --gray-50: #f7f8fa;
  --gray-200: #e5e6eb;
  --gray-500: #86909c;
  --gray-700: #4e5969;
  --gray-900: #1d2129;
  --brand-500: #1677ff;

  /* L2 语义槽位（页面只用这层） */
  --color-bg-page: var(--gray-50);
  --color-bg-container: var(--gray-0);
  --color-bg-hover: var(--gray-50);
  --color-text-primary: var(--gray-900);
  --color-text-regular: var(--gray-700);
  --color-text-secondary: var(--gray-500);
  --color-border: var(--gray-200);
  --color-brand: var(--brand-500);
  --color-focus-ring: var(--brand-500);

  /* 间距（4pt 起步，8pt 对齐） */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;

  /* 描边 / 圆角 / 阴影 */
  --border-width: 1px;
  --border-width-strong: 2px;
  --radius-sm: 2px;
  --radius-md: 4px;
  --radius-lg: 8px;
  --radius-pill: 999px;
  --shadow-1: 0 1px 2px rgba(29, 33, 41, 0.06);
  --shadow-2: 0 4px 12px rgba(29, 33, 41, 0.1);
  --shadow-3: 0 8px 24px rgba(29, 33, 41, 0.14);

  /* 字号 / 行高 */
  --font-family-base: -apple-system, 'Segoe UI', 'Microsoft YaHei', 'PingFang SC', sans-serif;
  --font-size-xs: 12px;
  --font-size-sm: 13px;
  --font-size-base: 14px;
  --font-size-lg: 16px;
  --font-size-xl: 20px;
  --line-height-tight: 1.25;
  --line-height-normal: 1.5;

  /* 控件与行高（密度档覆盖这三档） */
  --control-height-sm: 28px;
  --control-height-md: 32px;
  --control-height-lg: 40px;
  --row-height-sm: 32px;
  --row-height-md: 40px;
  --row-height-lg: 48px;

  /* 层级（六档，禁止页面自定义） */
  --z-sticky: 100;
  --z-dropdown: 1000;
  --z-fixed: 1010;
  --z-modal: 1050;
  --z-message: 1060;
  --z-tooltip: 1070;

  /* 布局契约 */
  --layout-sider-width: 208px;
  --layout-sider-collapsed-width: 64px;
  --layout-header-height: 48px;
  --layout-tabs-height: 36px;
  --layout-content-padding: var(--space-4);
  --layout-min-width: 1024px;
  --layout-content-max-width: 1600px;
}

[data-theme='dark'] {
  --color-bg-page: #14161a;
  --color-bg-container: #1d2129;
  --color-text-primary: #f2f3f5;
  --color-text-regular: #c9cdd4;
  --color-border: #323944;
}

[data-density='compact'] {
  --control-height-md: 28px;
  --row-height-md: 32px;
  --layout-content-padding: var(--space-3);
}
```

```css
/* src/theme/element-adapter.css —— 让组件库内建值也走 token（必须在本文件之后引入组件库 CSS） */
:root {
  --el-color-primary: var(--color-brand);
  --el-bg-color: var(--color-bg-container);
  --el-text-color-primary: var(--color-text-primary);
  --el-text-color-regular: var(--color-text-regular);
  --el-border-color: var(--color-border);
  --el-border-radius-base: var(--radius-md);
  --el-font-family: var(--font-family-base);
  --el-font-size-base: var(--font-size-base);
  --el-component-size: var(--control-height-md);
}
```

---

## B.2 请求层 + 401 单飞

```ts
// src/api/http.ts
import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useSessionStore } from '@/stores/session';
import { AppError } from './errors';

type Retriable = InternalAxiosRequestConfig & { _retried?: boolean; silent?: boolean };

const instance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE,
  timeout: 20_000,
  withCredentials: true, // 用 HttpOnly Cookie 承载会话时必须为 true
});

instance.interceptors.request.use((config) => {
  const session = useSessionStore();
  if (session.token) config.headers.Authorization = `Bearer ${session.token}`;
  return config;
});

instance.interceptors.response.use(
  (res) => {
    const body = res.data as { code?: number; message?: string; data?: unknown } | null;
    if (body && typeof body === 'object' && 'code' in body) {
      if (body.code !== 0 && body.code !== 200) {
        throw new AppError('business', `B${body.code}`, body.message ?? '', res.status);
      }
      res.data = body.data as never;
    }
    return res;
  },
  async (error: AxiosError) => {
    const config = error.config as Retriable | undefined;
    const status = error.response?.status;

    if (status === 401 && config && !config._retried) {
      config._retried = true;
      const session = useSessionStore();
      try {
        await session.refreshOnce(); // 内部单飞，见 session store
        return await instance.request(config); // 重放原请求
      } catch {
        session.reset();
        window.dispatchEvent(new CustomEvent('app:auth-expired')); // 由外壳层跳登录
      }
    }

    const kind = status === 403 ? 'forbidden' : status === 404 ? 'notFound' : status && status >= 500 ? 'server' : 'network';
    if (!config?.silent) ElMessage.error(new AppError(kind, `E_${status ?? 'NET'}`, '').friendly);
    return Promise.reject(new AppError(kind, `E_${status ?? 'NET'}`, '', status));
  },
);

export const http = {
  get: <T>(url: string, options = {}) => instance.request<T>({ ...options, url, method: 'GET' }).then((r) => r.data),
  post: <T>(url: string, data?: unknown, options = {}) =>
    instance.request<T>({ ...options, url, data, method: 'POST' }).then((r) => r.data),
};
```

```ts
// src/stores/session.ts（单飞部分）
let refreshing: Promise<void> | null = null;

function refreshOnce(): Promise<void> {
  refreshing ??= (async () => {
    const result = await http.post<LoginResult>('/auth/refresh', { refreshToken: refreshToken.value }, { silent: true });
    persist(result);
  })();
  return refreshing.finally(() => {
    refreshing = null;
  });
}
```

---

## B.3 权限双闸

```ts
// src/api/permissions.ts —— 唯一真源
export const PERMS = {
  orderRead: 'order:read',
  orderWrite: 'order:write',
  orderExport: 'order:export',
} as const;

export function hasPerm(owned: readonly string[], code?: string): boolean {
  return !code || owned.includes(code);
}
```

```ts
// src/shared/directives/permission.ts —— 操作级闸门
import type { Directive } from 'vue';
import { useSessionStore } from '@/stores/session';

export const permission: Directive<HTMLElement, string> = {
  mounted(el, binding) {
    const session = useSessionStore();
    if (binding.value && !session.hasPerm(binding.value)) el.parentNode?.removeChild(el);
  },
};
```

```ts
// 路由级闸门
export const route: RouteRecordRaw = {
  path: 'orders',
  name: 'OrderList',
  component: () => import('@/features/order/pages/OrderListPage.vue'),
  meta: { title: '订单', perm: PERMS.orderRead, keepAlive: true, menu: true },
};

router.beforeEach((to) => {
  const session = useSessionStore();
  const perm = to.meta.perm;
  if (typeof perm === 'string' && !session.hasPerm(perm)) return { name: 'Forbidden' };
  return true;
});
```

> 前端权限只做体验；**后端必须对每个接口校验同一个权限码**。

---

## B.4 列表页最小闭环

```ts
// useTable：竞态守卫 + 失败值化
import { reactive } from 'vue';
import type { AppError } from '@/api/errors';
import type { PageResult } from '@/api/types';

export function useTable<T>(options: {
  fetcher: (page: number, pageSize: number) => Promise<PageResult<T>>;
  pageSize?: number;
}) {
  const state = reactive({
    list: [] as T[],
    total: 0,
    page: 1,
    pageSize: options.pageSize ?? 20,
    loading: false,
    error: null as AppError | null,
    loaded: false,
  });

  let seq = 0;

  async function load(reset = false): Promise<void> {
    if (reset) state.page = 1;
    const current = ++seq;
    state.loading = true;
    state.error = null;
    try {
      const result = await options.fetcher(state.page, state.pageSize);
      if (current !== seq) return; // 丢弃过期响应
      state.list = result.list;
      state.total = result.total;
      state.loaded = true;
    } catch (error) {
      if (current !== seq) return;
      state.error = error as AppError;
      state.list = [];
      state.loaded = true;
    } finally {
      if (current === seq) state.loading = false;
    }
  }

  return { state, load };
}
```

```ts
// 筛选条件 ↔ URL
const { state: query, commit } = useQuerySync({ keyword: '', status: '', page: 1, pageSize: 20 });

function search(): void {
  query.page = 1; // 必须重置页码
  commit();
  void load(true);
}
```

```vue
<template>
  <PageContainer title="订单列表">
    <template #extra>
      <el-button v-permission="PERMS.orderWrite" type="primary" @click="create">新建</el-button>
    </template>

    <el-form inline @submit.prevent>
      <el-form-item label="关键字">
        <el-input v-model="keyword" clearable @keyup.enter="search" />
      </el-form-item>
      <el-form-item><el-button type="primary" @click="search">查询</el-button></el-form-item>
    </el-form>

    <EmptyState v-if="state.error" title="加载失败" :desc="state.error.friendly" retry-text="重试" @retry="load(true)" />
    <el-table v-else v-loading="state.loading" :data="state.list" row-key="id">
      <el-table-column prop="orderNo" label="单号" min-width="160" />
      <el-table-column label="操作" width="120" fixed="right">
        <template #default="{ row }"><el-button link @click="open(row)">查看</el-button></template>
      </el-table-column>
      <template #empty>
        <EmptyState v-if="state.loaded" title="暂无数据" desc="调整筛选条件后再试" />
        <span v-else>加载中…</span>
      </template>
    </el-table>
  </PageContainer>
</template>
```

---

## B.5 动态路由 + 兜底 + 重新解析

```ts
// src/router/guards.ts
const WHITE_LIST = ['/login', '/403'];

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
    // 必须重来一次：本次导航在动态路由注册前就解析过了
    return { path: to.fullPath, replace: true };
  }

  const perm = to.meta.perm;
  if (typeof perm === 'string' && !session.hasPerm(perm)) return { name: 'Forbidden' };
  return true;
});
```

```ts
// 注册与移除要成对（登出必须移除，否则换账号看到旧菜单）
const removers: Array<() => void> = [];

function installRoutes(router: Router): void {
  for (const route of dynamicRoutes) removers.push(router.addRoute('AppShell', route));
  routesReady.value = true;
}

function reset(): void {
  while (removers.length) removers.pop()?.();
  routesReady.value = false;
  /* 清会话、权限、标签缓存 */
}
```

---

## B.6 门禁脚本骨架（含自证）

```js
// scripts/gates/check_something.mjs —— 三态退出码 + --root 支持
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const ROOT = resolve(argVal('--root', process.cwd()));
const SRC = join(ROOT, 'src');

if (!existsSync(SRC)) {
  console.error('[gate] 没有 src 目录 —— 接错目录了');
  process.exit(2); // 2 = 扫不到东西，绝不当作通过
}

const files = readdirSync(SRC, { recursive: true })
  .map((p) => join(SRC, String(p)))
  .filter((p) => p.endsWith('.vue') || p.endsWith('.ts'));

if (!files.length) {
  console.error('[gate] 扫到 0 个文件 —— 门禁空转');
  process.exit(2);
}

const violations = [];
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/console\.log\(/.test(line)) violations.push(`${file}:${i + 1} console.log`);
  });
}

if (violations.length) {
  console.error(`❌ ${violations.length} 处违规\n  ` + violations.join('\n  '));
  process.exit(1);
}
console.log(`✅ 通过（扫描 ${files.length} 个文件）`);
```

```js
// scripts/gates/selftest.mjs —— 阳性 + 阴性对照（骨架）
const cases = [
  {
    gate: 'check_something.mjs',
    clean: { 'src/App.vue': '<template><div>ok</div></template>\n' },
    dirty: { 'src/App.vue': '<template><div>bad</div></template>\n<script>console.log(1)</script>\n' },
  },
];

for (const testCase of cases) {
  const clean = runGate(testCase.gate, writeFixture(`${testCase.gate}-clean`, testCase.clean));
  const dirty = runGate(testCase.gate, writeFixture(`${testCase.gate}-dirty`, testCase.dirty));
  if (clean.code !== 0) throw new Error(`${testCase.gate} 误伤干净代码`);
  if (dirty.code !== 1) throw new Error(`${testCase.gate} 没有能力变红`);
}
```

**四条自证纪律**：阳性对照必须红 / 阴性对照必须绿 / 空目录必须 exit 2 / 自证本身接入 `check_all`。

---

## B.7 Nginx（history fallback + 缓存头）

```nginx
server {
  listen 80;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  location / {
    try_files $uri $uri/ /index.html;   # history 路由必须
  }

  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  location = /index.html {
    add_header Cache-Control "no-store, must-revalidate";
  }

  location /api/ {
    proxy_pass http://backend:8080/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
  }
}
```

---

## B.8 Playwright（视口钉死）

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1440, height: 900 }, // 必须钉死
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-1440', use: { ...devices['Desktop Chrome'] } },
    { name: 'laptop-1366', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: {
    command: 'pnpm run build && pnpm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
});
```

---

## B.9 命令速查

```bash
# 技能包（在技能目录执行）
node verify.mjs                                            # 包自检
node scripts/doctor.mjs                                    # 环境体检（必需/建议/可选）
node scripts/doctor.mjs --strict                           # 必需组件缺失即 exit 1
node scripts/env/install.mjs                               # 只打印安装计划（安全）
node scripts/env/install.mjs --level required --apply       # 只装必需项
node scripts/scaffold.mjs --dir . --name my_console --dry
node scripts/scaffold.mjs --dir . --name my_console --title "运营控制台"

# 生成出来的工程（在工程根执行）
pnpm install
pnpm run typecheck && pnpm run lint && pnpm run test
pnpm run build
node scripts/gates/check_bundle.mjs
node scripts/gates/check_structure.mjs
node scripts/gates/check_tokens.mjs
node scripts/gates/check_a11y.mjs
node scripts/gates/check_routes.mjs
node scripts/gates/selftest.mjs
node scripts/gates/check_all.mjs                            # 一键收尾
node scripts/gates/check_all.mjs --structure-only           # 无依赖时只跑静态门禁
```
