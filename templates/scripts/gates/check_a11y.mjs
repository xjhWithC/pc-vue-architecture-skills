#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_a11y.mjs — 无障碍红线（PC 专属：键盘与焦点）
//
// 为什么要单列一条门禁：PC 用户有键盘，内网/政务/财务场景还要求"可键盘操作"。
// 下面 5 条都是**看一眼代码就能判**的，不需要跑浏览器：
//   A1 只删 outline 不补 :focus-visible → 键盘用户彻底看不见焦点
//   A2 <div @click> 没有 role/tabindex → 鼠标专属，Tab 键永远到不了
//   A3 <img> 缺 alt
//   A4 tabindex 为正数 → 打乱页面 Tab 顺序（正数是反模式）
//   A5 <button> 缺 type → 在表单里默认 submit，回车就悄悄提交
//
// 用法：node scripts/gates/check_a11y.mjs [--root <项目根>] [--json]
// ============================================================================
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const SRC = join(ROOT, 'src');
const JSON_OUT = has('--json');

const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git']);

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (full.endsWith('.vue')) acc.push(full);
  }
  return acc;
}

const files = walk(SRC);
if (!files.length) {
  console.error(`[a11y] ❌ ${SRC} 下没有 .vue 文件 —— 门禁接错目录了（空扫等于通过，是最危险的假绿）`);
  process.exit(2);
}

const violations = [];
const rel = (file) => relative(ROOT, file).split('\\').join('/');
const lineOf = (source, index) => source.slice(0, index).split('\n').length;
const at = (file, line, id, message) => violations.push({ file: rel(file), line, id, message });

for (const file of files) {
  const source = readFileSync(file, 'utf8');

  /* A1 焦点可见 */
  const outlineMatches = [...source.matchAll(/outline\s*:\s*(?:none|0)\b/g)];
  if (outlineMatches.length && !/:focus-visible/.test(source)) {
    at(file, lineOf(source, outlineMatches[0].index), 'A1', '删掉了 outline 但没有 :focus-visible 替代方案');
  }

  /* A2 可点击 div */
  for (const match of source.matchAll(/<div\b[^>]*@click[^>]*>/g)) {
    const attrs = match[0];
    if (!/\brole=/.test(attrs) || !/\btabindex=/.test(attrs)) {
      at(file, lineOf(source, match.index), 'A2', '<div @click> 缺 role 或 tabindex：Tab 键到不了，读屏也读不出');
    }
  }

  /* A3 图片替代文本 */
  for (const match of source.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt=/.test(match[0])) {
      at(file, lineOf(source, match.index), 'A3', '<img> 缺 alt（装饰图也要写 alt="" 显式声明）');
    }
  }

  /* A4 正数 tabindex */
  for (const match of source.matchAll(/tabindex\s*=\s*["']?([1-9]\d*)["']?/g)) {
    at(file, lineOf(source, match.index), 'A4', `tabindex="${match[1]}" 是正数：会打乱全局 Tab 顺序，用 0 或 -1`);
  }

  /* A5 原生 button 缺 type */
  for (const match of source.matchAll(/<button\b[^>]*>/g)) {
    if (!/\btype=/.test(match[0])) {
      at(file, lineOf(source, match.index), 'A5', '<button> 缺 type：在表单里会默认 submit');
    }
  }
}

const RULES = {
  A1: '焦点环缺失',
  A2: '可点击 div 不可键盘到达',
  A3: '图片缺 alt',
  A4: '正数 tabindex',
  A5: 'button 缺 type',
};

if (JSON_OUT) {
  console.log(JSON.stringify({ scanned: files.length, violations, rules: RULES }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 无障碍红线：${violations.length} 处违规（扫描 ${files.length} 个 .vue）\n`);
  for (const v of violations) console.error(`  ${v.file}:${v.line}  [${v.id}] ${v.message}`);
  console.error('\n这 5 条不需要浏览器就能判：键盘用户能不能用，取决于你有没有写那一行。\n');
  process.exit(1);
}

console.log(`\n✅ 无障碍红线通过（扫描 ${files.length} 个 .vue，5 条规则）\n`);
