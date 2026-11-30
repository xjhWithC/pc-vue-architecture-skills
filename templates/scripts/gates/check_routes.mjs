#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_routes.mjs — 路由与权限一致性（R1–R9）
//
// 这 7 条是 PC 中后台最高频的"看起来能跑、上线才炸"：
//   R1 路由缺 name → keep-alive / addRoute / 面包屑全部退化成字符串匹配
//   R2 name 重名 → 缓存串到别的页面（症状：A 页数据出现在 B 页）
//   R3 兜底不在最后 → 复制代码的人会以为"兜底优先"，动态路由永远进不去
//   R4 meta.perm 写了不存在的权限码 → 永远 403，且没人知道为什么
//   R5 keepAlive 路由的组件名与 route.name 不一致 → 缓存静默失效
//   R6 动态路由注册后没有"重新解析" → 刷新页面 100% 先闪一次 404
//   R7 动态路由没挂到布局壳 → 业务页没有侧栏/顶栏（或直接 404）
//   R8 redirect 指向不存在的路由 → 一进站就 404（典型：删了示例页，根路由还 redirect 到 /workbench）
//   R9 兜底路由标了 public → 未登录访问动态路由直接 404（应先去登录页，而不是"页面不存在"）
//
// 说明：这是**静态启发式**，字段级真相由 vue-tsc 兜底；
//       它拦的是"结构上一定错"的写法，不试图替代类型检查。
//
// 用法：node scripts/gates/check_routes.mjs [--root <项目根>] [--json]
// ============================================================================
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const ROUTES_FILE = join(ROOT, 'src/router/routes.ts');
const PERMS_FILE = join(ROOT, 'src/api/permissions.ts');
const GUARDS_FILE = join(ROOT, 'src/router/guards.ts');
const SESSION_FILE = join(ROOT, 'src/stores/session.ts');
const JSON_OUT = has('--json');

for (const file of [ROUTES_FILE, PERMS_FILE, GUARDS_FILE]) {
  if (!existsSync(file)) {
    console.error(`[routes] ❌ 缺少必需文件：${file}（门禁接错目录，或路由结构被改动）`);
    process.exit(2);
  }
}

const routesSource = readFileSync(ROUTES_FILE, 'utf8');
const permsSource = readFileSync(PERMS_FILE, 'utf8');
const guardsSource = readFileSync(GUARDS_FILE, 'utf8');
const sessionSource = existsSync(SESSION_FILE) ? readFileSync(SESSION_FILE, 'utf8') : '';

const violations = [];
const at = (line, id, message) => violations.push({ file: 'src/router/routes.ts', line, id, message });

/* ── 切段：每个 path: 之后到下一个 path: 之前，视为一个路由对象 ── */
const matches = [...routesSource.matchAll(/path:\s*'([^']*)'/g)];
const paths = matches.map((match, index) => {
  const start = match.index;
  const end = index + 1 < matches.length ? matches[index + 1].index : routesSource.length;
  const segment = routesSource.slice(start, end);
  return {
    path: match[1],
    line: routesSource.slice(0, start).split('\n').length,
    name: /name:\s*'([^']+)'/.exec(segment)?.[1] ?? '',
    component: /component:\s*\(\)\s*=>\s*import\('([^']+)'\)/.exec(segment)?.[1] ?? '',
    keepAlive: /keepAlive:\s*true/.test(segment),
    permKey: /perm:\s*PERMS\.(\w+)/.exec(segment)?.[1] ?? '',
  };
});

if (!paths.length) {
  console.error('[routes] ❌ 一个 path: 都没解析到 —— 路由写法已变更，门禁需要同步（否则它在空转）');
  process.exit(2);
}

/* ── 运行时路由检测 ─────────────────────────────────────────────────────
   auth-and-permission.md §9 推荐「后端菜单 + componentMap」运行时建路由。
   那种写法下 routes.ts 只剩 login/403/兜底，静态解析会把
   "3 条路由全绿" 当成 "整个前端的路由与权限都对" —— 这是假绿。
   检测到就 exit 3（未接入，不算通过），与 check_contract 的口径一致。 */
const listPages = (dir) => {
  const out = [];
  const walk = (d) => {
    let entries = [];
    try {
      entries = readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.vue') && /[\\/]pages[\\/]/.test(full)) out.push(full);
    }
  };
  walk(dir);
  return out;
};

const pageFiles = listPages(join(ROOT, 'src/features'));
const pageNames = pageFiles.map((file) => basename(file));
const covered = pageNames.filter((name) => routesSource.includes(name)).length;
const runtimeSignals = [/componentMap/, /import\.meta\.glob/, /build\w*Routes?\s*\(/, /menuToRoutes/];
const hitSignal = runtimeSignals.find((re) => re.test(routesSource));
const lowCoverage = pageFiles.length >= 8 && covered / pageFiles.length < 0.5;

if (hitSignal || lowCoverage) {
  console.error('[routes] ⏭ 路由是运行时生成的，静态解析覆盖不到真实页面 —— **不算通过**');
  if (hitSignal) console.error(`         命中运行时信号：${hitSignal}`);
  console.error(`         静态解析到 ${paths.length} 条路由；工程里有 ${pageFiles.length} 个页面组件，其中 ${covered} 个被 routes.ts 引用。`);
  console.error('         处置：本门禁只审静态路由。要覆盖运行时路由，需读 componentMap 并校验每个 component 的');
  console.error('               defineOptions({ name }) 与菜单 name / perm 一致（见 auth-and-permission.md §7）。');
  process.exit(3);
}

/* R1 每条路由必须有 name */
for (const route of paths) {
  if (!route.name) at(route.line, 'R1', `path "${route.path}" 没有 name：keep-alive / addRoute / 面包屑都会退化`);
}

/* R2 name 必须唯一 */
const seen = new Map();
for (const route of paths) {
  if (!route.name) continue;
  if (seen.has(route.name)) {
    at(route.line, 'R2', `name "${route.name}" 与第 ${seen.get(route.name)} 行重复：缓存会串页`);
  } else {
    seen.set(route.name, route.line);
  }
}

/* R3 兜底必须存在，且是最后一个路由对象 */
const catchAllIndex = paths.findIndex((route) => route.path.includes(':pathMatch'));
const catchAllCount = paths.filter((route) => route.path.includes(':pathMatch')).length;
if (catchAllIndex < 0) {
  at(1, 'R3', '缺少兜底路由（path 含 :pathMatch）—— 不存在的地址会白屏');
} else {
  if (catchAllCount > 1) at(paths[catchAllIndex].line, 'R3', '兜底路由出现了多次');
  if (catchAllIndex !== paths.length - 1) {
    at(paths[catchAllIndex].line, 'R3', `兜底路由不是最后一个（后面还有 ${paths.length - 1 - catchAllIndex} 条）`);
  }
}

/* R4 meta.perm 引用的权限码必须真的存在 */
const permsBlock = /export\s+const\s+PERMS\s*=\s*\{([\s\S]*?)\}/.exec(permsSource)?.[1] ?? '';
const permKeys = new Set([...permsBlock.matchAll(/(\w+)\s*:\s*'/g)].map((match) => match[1]));
if (!permKeys.size) {
  console.error('[routes] ❌ 解析不到 PERMS 的 key —— permissions.ts 结构已变更，门禁需要同步');
  process.exit(2);
}
for (const route of paths) {
  if (route.permKey && !permKeys.has(route.permKey)) {
    at(route.line, 'R4', `meta.perm 引用了不存在的权限码 PERMS.${route.permKey}（会导致永久 403）`);
  }
}

/* R5 keepAlive 路由 → 组件必须用同名 defineOptions */
for (const route of paths) {
  if (!route.keepAlive) continue;
  if (!route.component) {
    at(route.line, 'R5', `${route.name} 声明了 keepAlive，但 component 不是 () => import(...)：无法核对组件名`);
    continue;
  }
  const file = route.component.replace(/^@\//, 'src/');
  const full = join(ROOT, file);
  if (!existsSync(full)) {
    at(route.line, 'R5', `${route.name} 指向的组件不存在：${file}`);
    continue;
  }
  const componentName = /defineOptions\(\s*\{[^}]*name\s*:\s*'([^']+)'/.exec(readFileSync(full, 'utf8'))?.[1] ?? '';
  if (componentName !== route.name) {
    at(
      route.line,
      'R5',
      `${route.name} 声明了 keepAlive，但 ${file} 的组件名是 "${componentName || '（未声明）'}" —— 缓存会静默失效`,
    );
  }
}

/* R6 动态路由注册后必须重新解析（否则刷新先闪 404） */
if (!/path:\s*to\.fullPath\s*,\s*replace:\s*true/.test(guardsSource)) {
  at(1, 'R6', 'guards.ts 里没有 `return { path: to.fullPath, replace: true }`：动态路由注册后不会重新解析');
}

/* R7 动态路由必须挂到布局壳（否则没有侧栏/顶栏） */
if (sessionSource && !/addRoute\(\s*'AppShell'/.test(sessionSource)) {
  at(1, 'R7', "session.ts 未把动态路由挂到 'AppShell'：业务页会失去布局壳");
}

/* R8 redirect 目标必须是已定义路由（删示例页后根路由还 redirect 过去 → 进站即 404） */
const definedPaths = new Set(['/']);
for (const route of paths) {
  if (!route.path) continue;
  definedPaths.add(route.path.startsWith('/') ? route.path : `/${route.path}`);
}
const routerIndexFile = join(ROOT, 'src/router/index.ts');
const indexSource = existsSync(routerIndexFile) ? readFileSync(routerIndexFile, 'utf8') : '';
for (const { source, file } of [
  { source: routesSource, file: 'src/router/routes.ts' },
  { source: indexSource, file: 'src/router/index.ts' },
]) {
  for (const match of source.matchAll(/redirect:\s*'([^']+)'/g)) {
    const target = match[1];
    if (!definedPaths.has(target)) {
      violations.push({
        file,
        line: source.slice(0, match.index).split('\n').length,
        id: 'R8',
        message: `redirect 目标 "${target}" 不存在：一进站就 404`,
      });
    }
  }
}

/* R9 兜底路由不能标 public：否则未登录访问未注册的动态路由会直接落到 404（而不是登录页） */
if (catchAllIndex >= 0) {
  const catchStart = routesSource.lastIndexOf('path:', routesSource.indexOf(':pathMatch'));
  const catchSegment = routesSource.slice(Math.max(0, catchStart));
  if (/public:\s*true/.test(catchSegment)) {
    at(paths[catchAllIndex].line, 'R9', '兜底路由标了 public: true —— 未登录访问 /overview 这类动态路由会直接 404，应先去登录页');
  }
}

const RULES = {
  R1: '路由缺 name',
  R2: 'name 重复',
  R3: '兜底位置/缺失',
  R4: '权限码不存在',
  R5: 'keepAlive 组件名不匹配',
  R6: '注册后未重新解析',
  R7: '动态路由未挂布局壳',
  R8: 'redirect 目标不存在',
  R9: '兜底不得 public',
};

if (JSON_OUT) {
  console.log(JSON.stringify({ routes: paths.length, violations, rules: RULES }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 路由与权限：${violations.length} 处违规（解析 ${paths.length} 条路由）\n`);
  for (const item of violations) console.error(`  ${item.file}:${item.line}  [${item.id}] ${item.message}`);
  console.error('\n这些都属于"编译通过、运行才炸"，必须在合并前拦住。\n');
  process.exit(1);
}

console.log(`\n✅ 路由与权限一致（${paths.length} 条路由，9 条规则）`);
console.log(`   兜底：${paths[catchAllIndex].path}（最后一条）/ 权限码：${permKeys.size} 个已核对`);
console.log('');
