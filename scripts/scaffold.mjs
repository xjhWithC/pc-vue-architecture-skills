#!/usr/bin/env node
// ============================================================================
// scripts/scaffold.mjs — 生成「PC 后台 · Vue3」架构骨架（第 0 天脚手架）
//
// 用法（在本技能目录执行；--dir 指向目标目录）：
//   node scripts/scaffold.mjs --dir . --name my_console --dry      # 先看清单，不写盘
//   node scripts/scaffold.mjs --dir . --name my_console            # 真生成（默认不覆盖）
//   node scripts/scaffold.mjs --dir . --name my_console --title "运营控制台"
//   node scripts/scaffold.mjs --dir . --name my_console --force    # 覆盖同名文件
//
// 设计说明（为什么不是"一大坨模板字符串"）：
//   生成物全部放在 `templates/` 下，**按真实路径一一对应**——可以像读工程一样读它们、
//   diff 它们、改它们；本脚本只做三件事：读 manifest → 变量替换 → 落地。
//   直接收益：模板里的反引号、`${}`、中文都不需要转义，
//   "生成器里的转义/编码事故"这一整类问题被消掉。
//
// 三条边界（不假装自动化）：
//   1. 只生成 **一个浏览器端应用**；没有多端、没有桌面壳（那不属于本技能范围）；
//   2. 不执行 pnpm install（网络与镜像不可控）；装依赖由人做，然后按打印的顺序自证；
//   3. 不生成 pnpm-lock.yaml（锁文件必须由真实安装产生，手写等于假锁定）。
// ============================================================================
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TPL_ROOT = join(HERE, '..', 'templates');
const MANIFEST = join(TPL_ROOT, '_manifest.json');

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const DIR = resolve(argVal('--dir', '.'));
const NAME = (argVal('--name', 'pc-console') || 'pc-console').replace(/[^a-zA-Z0-9-_]/g, '-');
const TITLE = argVal('--title', 'PC 控制台');
const DRY = has('--dry');
const FORCE = has('--force');

// ── 读 manifest（单一真源：哪些文件会被生成）────────────────────────────────
if (!existsSync(MANIFEST)) {
  console.error(`[scaffold] 找不到清单：${MANIFEST}（本脚本必须在技能目录内运行）`);
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8').replace(/^\uFEFF/, ''));
const paths = manifest.files;
if (!Array.isArray(paths) || !paths.length) {
  console.error('[scaffold] manifest 里没有 files 数组，或为空');
  process.exit(2);
}

const vars = { __NAME__: NAME, __TITLE__: TITLE };
const render = (text) => text.replace(/__(?:NAME|TITLE)__/g, (token) => vars[token] ?? token);

// 先全部读进内存：任何缺失都在写盘**之前**暴露（避免生成一半的工程）
const rendered = new Map();
const missing = [];
for (const rel of paths) {
  const src = join(TPL_ROOT, rel);
  if (!existsSync(src)) {
    missing.push(rel);
    continue;
  }
  rendered.set(rel, render(readFileSync(src, 'utf8')));
}
if (missing.length) {
  console.error(`[scaffold] ❌ 模板缺失 ${missing.length} 个（manifest 与实际文件不一致）：\n  · ` + missing.join('\n  · '));
  process.exit(2);
}

// ── 落地 ────────────────────────────────────────────────────────────────────
if (DRY) {
  console.log(`\n[dry] 将生成 ${rendered.size} 个文件到 ${DIR}\n`);
  for (const rel of [...rendered.keys()].sort()) {
    console.log('  ' + rel + (existsSync(join(DIR, rel)) ? '   （已存在，将被跳过）' : ''));
  }
  console.log('\n[dry] 未写入任何文件。去掉 --dry 才会真正落地。\n');
  process.exit(0);
}

const written = [];
const skipped = [];
for (const [rel, content] of rendered) {
  const full = join(DIR, rel);
  if (existsSync(full) && !FORCE) {
    skipped.push(rel);
    continue;
  }
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  written.push(rel);
}

console.log(`\n[scaffold] ✅ 写入 ${written.length} 个文件` + (skipped.length ? `，跳过 ${skipped.length} 个已存在文件（--force 可覆盖）` : ''));
for (const rel of skipped) console.log('  跳过 ' + rel);

// 目录树：只打印两层，避免刷屏（也被 assets/samples 采集）
const tree = (dir, depth) => {
  if (depth > 2) return;
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = join(dir, entry.name);
    console.log('  '.repeat(depth) + (entry.isDirectory() ? '[dir] ' : '') + entry.name);
    if (entry.isDirectory()) tree(full, depth + 1);
  }
};
console.log('\n[scaffold] 目录（两层）：');
tree(DIR, 1);

console.log('\n[scaffold] 下一步（按顺序，别跳步）：');
console.log(`  1) cd ${relative(process.cwd(), DIR) || '.'}`);
console.log('  2) pnpm install                     # 生成的 pnpm-lock.yaml 必须提交');
console.log('  3) pnpm run typecheck               # 必须先绿：类型错误会掩盖一切');
console.log('  4) pnpm run lint');
console.log('  5) pnpm run test');
console.log('  6) pnpm run check                   # 类型 → lint → 单测 → 构建 → 体积 → 4 个红线门禁 → 自证');
console.log('  7) pnpm run dev                     # http://127.0.0.1:5180');
console.log('\n  注意：生成物里的业务页是**模板示例**（演示四态 / 权限 / URL 同步），接真实接口时替换 features/ 下的 api 实现。');
console.log('  部署（Nginx fallback / 缓存头 / 子路径）见 references/deploy.md。\n');
