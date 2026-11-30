#!/usr/bin/env node
// ============================================================================
// scripts/new-feature.mjs — 生成一个标准业务域文件夹（通用"功能文件夹"骨架）
//
// 为什么需要它：`scaffold.mjs` 建的是**整个工程**；真实开发中更高频的动作是
// "再加一个业务域"。手写一遍目录很容易漏东西（漏 README → 元门禁红；
// 漏 defineOptions → 缓存静默失效；漏四态 → 上线被投诉）。
// 这条命令把"一个域该有的东西"固化成模板，保证**生成即过门禁**。
//
// 用法（在本技能目录执行）：
//   node scripts/new-feature.mjs --dir <工程根> --name billing --title "账单"
//   node scripts/new-feature.mjs --dir <工程根> --name billing --title "账单" --dry
//   node scripts/new-feature.mjs --dir <工程根> --name billing --title "账单" --force
//
// 生成（src/features/<name>/）：
//   README.md        业务域规格（路由 / 权限 / 验收）—— 元门禁 M5 要求
//   types.ts         Row / Query / Form（ID 用 string、状态用字面量联合）
//   api.ts           走统一请求层（不是裸 axios）
//   index.ts         出口（跨域只允许引用它）
//   pages/ListPage.vue   列表：筛选进 URL + 四态 + 分页
//   pages/FormPage.vue   表单：校验 + 幂等 + 离开确认
//
// 不做的事：不自动改 `router/routes.ts`（那需要人确认权限码与菜单位置）。
// 生成后会把**可直接粘贴的路由片段与权限码片段**打印出来。
// ============================================================================
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TPL_ROOT = join(HERE, '..', 'templates');
const MANIFEST = join(TPL_ROOT, '_manifest.json');

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  return fallback;
};

const DIR = resolve(argVal('--dir', '.'));
const NAME = (argVal('--name', '') || '').trim().toLowerCase();
const TITLE = (argVal('--title', '') || '').trim();
const DRY = has('--dry');
const FORCE = has('--force');

if (!/^[a-z][a-z0-9-]*$/.test(NAME)) {
  console.error(`[feature] --name 非法："${NAME}"。只能用小写字母、数字、短横线，且以字母开头（如 billing / finance-invoice）`);
  process.exit(2);
}
if (!TITLE) {
  console.error('[feature] 缺少 --title：请给中文标题（会用在菜单、面包屑、页面标题上）');
  process.exit(2);
}

if (!existsSync(MANIFEST)) {
  console.error(`[feature] 找不到清单：${MANIFEST}（本脚本必须在技能目录内运行）`);
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8').replace(/^\uFEFF/, ''));
const featureFiles = manifest.feature;
if (!Array.isArray(featureFiles) || !featureFiles.length) {
  console.error('[feature] manifest 缺少 feature 数组：无法生成业务域骨架');
  process.exit(2);
}

const PASCAL = NAME.split('-')
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join('');

const vars = { __FEATURE__: NAME, __PASCAL__: PASCAL, __TITLE__: TITLE };
const render = (text) => text.replace(/__(?:FEATURE|PASCAL|TITLE)__/g, (token) => vars[token] ?? token);

const target = join(DIR, 'src', 'features', NAME);
const rendered = new Map();
const missing = [];
for (const rel of featureFiles) {
  const src = join(TPL_ROOT, 'feature', rel);
  if (!existsSync(src)) {
    missing.push(rel);
    continue;
  }
  rendered.set(rel, render(readFileSync(src, 'utf8')));
}
if (missing.length) {
  console.error(`[feature] ❌ 模板缺失：${missing.join(', ')}（manifest 与实际文件不一致）`);
  process.exit(2);
}

if (DRY) {
  console.log(`\n[dry] 将在 ${target} 生成 ${rendered.size} 个文件\n`);
  for (const rel of [...rendered.keys()].sort()) console.log(`  src/features/${NAME}/${rel}`);
  console.log('\n[dry] 未写入任何文件。\n');
  process.exit(0);
}

const written = [];
const skipped = [];
for (const [rel, content] of rendered) {
  const full = join(target, rel);
  if (existsSync(full) && !FORCE) {
    skipped.push(rel);
    continue;
  }
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  written.push(rel);
}

console.log(`\n[feature] ✅ ${NAME}（${TITLE}）写入 ${written.length} 个文件 → ${relative(process.cwd(), target) || target}`);
for (const rel of skipped) console.log(`  跳过已存在：${rel}（--force 可覆盖）`);

console.log(`\n[feature] 下一步（三步，缺一步都会让门禁红）：`);

console.log(`
1) 加权限码 → src/api/permissions.ts
   ${NAME}Read: '${NAME}:read',
   ${NAME}Write: '${NAME}:write',

2) 加路由 → src/router/routes.ts 的 dynamicRoutes（放在 fallbackRoute 之前）
   {
     path: '${NAME}',
     name: '${PASCAL}List',
     component: () => import('@/features/${NAME}/pages/ListPage.vue'),
     meta: { title: '${TITLE}', perm: PERMS.${NAME}Read, keepAlive: true, menu: true },
   },
   {
     path: '${NAME}/:id',
     name: '${PASCAL}Form',
     component: () => import('@/features/${NAME}/pages/FormPage.vue'),
     meta: { title: '${TITLE}详情', perm: PERMS.${NAME}Write },
   },

3) 验收
   node scripts/gates/check_all.mjs --structure-only
`);

console.log('[feature] 注意：route 的 name 必须与页面里的 defineOptions({ name }) 完全一致（否则 keep-alive 静默失效）。');
console.log('           两份端点字符串只是占位，接真实接口时收进 src/api/endpoints.ts。\n');
