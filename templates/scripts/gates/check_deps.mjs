#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_deps.mjs — 架构依赖（环 / 反向依赖 / 跨域 / 装配越界）
//
// 为什么这是"架构"而不是"规范"：
//   分层写在文档里，永远只能靠人记得。一旦出现 A→B→A 的环，
//   「这个模块能不能单独编译/单独测」这个判据就永久失效了，而症状往往只是
//   "某个常量偶尔是 undefined" —— 排障成本极高。
//
// 规则：
//   D1 环依赖：禁止任何循环 import（含 .vue）
//   D2 反向依赖：基础/能力/状态层不得 import 页面层、外壳层
//   D3 跨域越界：features/a 只能 import features/b 的 index.ts（出口），不能进内部文件
//   D4 装配越界：main.ts 不得直接 import 具体页面（只能经 router）
//   D5 路由实例：除装配/路由层外，不得 import src/router/index.ts（可读 routes 数据）
//
// 用法：
//   node scripts/gates/check_deps.mjs [--root <项目根>] [--mermaid] [--json]
//   退出码 0=通过 / 1=违规 / 2=扫不到 src
// ============================================================================
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  return fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const SRC = join(ROOT, 'src');
const JSON_OUT = has('--json');
const MERMAID = has('--mermaid');

const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git']);
const EXTENSIONS = ['.ts', '.vue'];

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (EXTENSIONS.some((ext) => full.endsWith(ext))) acc.push(full);
  }
  return acc;
}

const files = walk(SRC);
if (!files.length) {
  console.error(`[deps] ❌ ${SRC} 下没有 .ts/.vue —— 门禁接错目录（不算通过）`);
  process.exit(2);
}

const rel = (file) => relative(ROOT, file).split('\\').join('/');

/** 把 import 说明符解析成 src 内的真实文件；解析不到（外部包/别名外）返回 null */
function resolveSpecifier(fromFile, specifier) {
  let base;
  if (specifier.startsWith('@/')) base = join(SRC, specifier.slice(2));
  else if (specifier.startsWith('.')) base = resolve(dirname(fromFile), specifier);
  else return null;

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.vue`,
    join(base, 'index.ts'),
    join(base, 'index.vue'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && !candidate.endsWith('/')) {
      try {
        readFileSync(candidate);
        return candidate;
      } catch {
        // 目录或无权限：继续试下一个
      }
    }
  }
  return null;
}

function readImports(file) {
  const source = readFileSync(file, 'utf8');
  const edges = [];
  // 静态 import（含 import type → 不产生运行时边，跳过）
  for (const match of source.matchAll(/\bimport\s+(type\s+)?[\s\S]*?from\s*['"]([^'"]+)['"]/g)) {
    const typeOnly = Boolean(match[1]);
    edges.push({ specifier: match[2], typeOnly, dynamic: false });
  }
  // 动态 import('...')：存在运行时边
  for (const match of source.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    edges.push({ specifier: match[1], typeOnly: false, dynamic: true });
  }
  return edges;
}

const graph = new Map();
for (const file of files) {
  const targets = new Set();
  for (const edge of readImports(file)) {
    const target = resolveSpecifier(file, edge.specifier);
    if (target) targets.add(target);
  }
  graph.set(file, [...targets]);
}

/* ── 分层：顺序敏感（先匹配到的层胜出）────────────────────────────────── */
const LAYERS = [
  { name: '基础', test: (path) => /^src\/(api|theme)\//.test(path) || /^src\/shared\/(utils|directives)\//.test(path) },
  { name: '状态', test: (path) => /^src\/stores\//.test(path) },
  { name: '能力', test: (path) => /^src\/shared\//.test(path) },
  { name: '页面', test: (path) => /^src\/features\//.test(path) },
  { name: '外壳', test: (path) => /^src\/layouts\//.test(path) },
  { name: '路由', test: (path) => /^src\/router\//.test(path) },
  { name: '装配', test: (path) => /^src\/(main\.ts|App\.vue)$/.test(path) },
];

const layerOf = (path) => LAYERS.find((layer) => layer.test(path))?.name ?? '其它';
const violations = [];
const at = (file, line, id, message) => violations.push({ file, line, id, message });

/* D1 环检测 */
const WHITE = 0;
const GRAY = 1;
const BLACK = 2;
const color = new Map(files.map((file) => [file, WHITE]));
const stack = [];
const seenCycles = new Set();

function visit(node) {
  color.set(node, GRAY);
  stack.push(node);
  for (const target of graph.get(node) ?? []) {
    if (!color.has(target)) continue;
    if (color.get(target) === GRAY) {
      const start = stack.indexOf(target);
      const cycle = [...stack.slice(start), target];
      const key = [...new Set(cycle.map(rel))].sort().join('|');
      if (!seenCycles.has(key)) {
        seenCycles.add(key);
        const path = cycle.map(rel).join(' → ');
        const line = readFileSync(node, 'utf8').split(/\r?\n/).findIndex((text) => text.includes(target.split('/').pop()?.replace(/\.\w+$/, '') ?? '\u0000'));
        at(rel(node), line >= 0 ? line + 1 : 1, 'D1', `循环依赖：${path}`);
      }
    } else if (color.get(target) === WHITE) {
      visit(target);
    }
  }
  stack.pop();
  color.set(node, BLACK);
}

for (const file of files) if (color.get(file) === WHITE) visit(file);

/* D2/D3/D4/D5 */
for (const [file, targets] of graph) {
  const from = rel(file);
  const fromLayer = layerOf(from);
  const source = readFileSync(file, 'utf8').split(/\r?\n/);
  const lineOf = (fragment) => {
    const index = source.findIndex((text) => text.includes(fragment));
    return index >= 0 ? index + 1 : 1;
  };

  for (const target of targets) {
    const to = rel(target);
    const toLayer = layerOf(to);

    /* D2 反向依赖：基础/能力/状态 不得指向 页面/外壳（路由只允许读 routes 数据） */
    if (['基础', '能力', '状态'].includes(fromLayer) && ['页面', '外壳'].includes(toLayer)) {
      at(from, lineOf(target.split('/').pop() ?? ''), 'D2', `${fromLayer}层（${from}）依赖了${toLayer}层（${to}）：依赖方向反了`);
    }

    /* D3 跨域：features/a → features/b 只允许 index.ts */
    const fromFeature = /^src\/features\/([^/]+)\//.exec(from)?.[1];
    const toFeature = /^src\/features\/([^/]+)\//.exec(to)?.[1];
    if (fromFeature && toFeature && fromFeature !== toFeature && !to.endsWith('/index.ts')) {
      at(from, lineOf(target.split('/').pop() ?? ''), 'D3', `跨域引用：${fromFeature} → ${toFeature} 的内部文件（只允许引用 ${toFeature}/index.ts）`);
    }

    /* D4 装配越界：main.ts 不得直接 import 页面 */
    if (from === 'src/main.ts' && toLayer === '页面') {
      at(from, lineOf(target.split('/').pop() ?? ''), 'D4', 'main.ts 直接 import 了页面：页面必须经 router 懒加载');
    }

    /* D5 路由实例：只有装配/路由层能 import router/index.ts */
    if (to === 'src/router/index.ts' && !['装配', '路由'].includes(fromLayer)) {
      at(from, lineOf("router"), 'D5', `${fromLayer}层 import 了 router 实例：会形成反向依赖；需要路由数据请用 router/routes.ts`);
    }
  }
}

if (MERMAID) {
  console.log('```mermaid');
  console.log('graph LR');
  const aliases = new Map();
  let index = 0;
  for (const file of files) {
    const name = rel(file).replace(/^src\//, '').replace(/[./]/g, '_');
    aliases.set(file, name);
    console.log(`  ${name}["${rel(file).replace(/^src\//, '')}"]`);
  }
  for (const [file, targets] of graph) {
    for (const target of targets) {
      if (!aliases.has(target)) continue;
      console.log(`  ${aliases.get(file)} --> ${aliases.get(target)}`);
      index += 1;
    }
  }
  console.log('```');
  console.log(`\n（${files.length} 个模块，${index} 条内部边）`);
  if (!violations.length) process.exit(0);
}

const RULES = {
  D1: '循环依赖',
  D2: '反向依赖（下层 import 上层）',
  D3: '跨域引用内部文件',
  D4: '装配层直接 import 页面',
  D5: '下层 import 路由实例',
};

if (JSON_OUT) {
  console.log(
    JSON.stringify(
      {
        modules: files.length,
        edges: [...graph.values()].reduce((sum, list) => sum + list.length, 0),
        violations,
        rules: RULES,
      },
      null,
      2,
    ),
  );
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 架构依赖：${violations.length} 处违规（${files.length} 个模块）\n`);
  for (const item of violations) console.error(`  ${item.file}:${item.line}  [${item.id}] ${item.message}`);
  console.error('\n分层不是风格偏好：回流会让"这个模块能不能单独测"永久失效。');
  console.error('看依赖图：node scripts/gates/check_deps.mjs --mermaid\n');
  process.exit(1);
}

console.log(`\n✅ 架构依赖通过（${files.length} 个模块，无环 / 无反向依赖 / 无跨域越界）`);
console.log('   看依赖图：node scripts/gates/check_deps.mjs --mermaid\n');
