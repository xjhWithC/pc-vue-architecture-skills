#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_bundle.mjs — 产物体积预算（总量 + 单块上限）
//
// 为什么 PC 项目也要管体积：内网带宽不可控（专线被占满时 2MB 的首屏就是 8 秒），
// 而"首屏变大"这件事永远不会有人主动报 bug —— 它只是慢慢变慢。所以用门禁兜住。
//
// 口径（诚实说明边界）：
//   · 只统计 dist/assets/*.js 的 **gzip 后**大小；
//   · 不区分"首屏必需"与"懒加载 chunk"（那需要 build manifest 的静态图分析）；
//   · 因此它拦的是"整体膨胀"和"某一块失控"，首屏精细口径请看构建输出的 chunk 表。
//
// 用法：node scripts/gates/check_bundle.mjs [--root <项目根>] [--json]
//   退出码 0=通过 1=超预算 2=还没有 dist（先 build，不算通过）
// ============================================================================
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const DIST = join(ROOT, 'dist/assets');
const BUDGET_FILE = join(ROOT, 'scripts/gates/bundle_budget.json');
const JSON_OUT = has('--json');

if (!existsSync(DIST)) {
  console.log('[bundle] ⏭ 还没有 dist/assets —— 先 `pnpm run build`（本次跳过，**不算通过**）');
  process.exit(2);
}

const budget = existsSync(BUDGET_FILE)
  ? JSON.parse(readFileSync(BUDGET_FILE, 'utf8').replace(/^\uFEFF/, ''))
  : { totalGzipKB: 1600, chunkGzipKB: 700 };

const chunks = readdirSync(DIST)
  .filter((name) => name.endsWith('.js'))
  .map((name) => {
    const full = join(DIST, name);
    const raw = statSync(full).size;
    const gzip = gzipSync(readFileSync(full)).length;
    return { name, rawKB: raw / 1024, gzipKB: gzip / 1024 };
  })
  .sort((a, b) => b.gzipKB - a.gzipKB);

if (!chunks.length) {
  console.error('[bundle] ❌ dist/assets 里没有 .js —— 构建产物异常，不能当"通过"');
  process.exit(2);
}

const totalGzipKB = chunks.reduce((sum, chunk) => sum + chunk.gzipKB, 0);
const biggest = chunks[0];
const overTotal = totalGzipKB > budget.totalGzipKB;
const overChunk = biggest.gzipKB > budget.chunkGzipKB;

if (JSON_OUT) {
  console.log(
    JSON.stringify({ totalGzipKB, budget, biggest, overTotal, overChunk, chunks: chunks.slice(0, 8) }, null, 2),
  );
  process.exit(overTotal || overChunk ? 1 : 0);
}

console.log(`\n产物体积（gzip）· ${chunks.length} 个 JS chunk`);
for (const chunk of chunks.slice(0, 6)) {
  console.log(`  ${chunk.gzipKB.toFixed(1).padStart(7)} KB  ${chunk.name}`);
}
console.log(`  ${'─'.repeat(7)}`);
console.log(`  ${totalGzipKB.toFixed(1).padStart(7)} KB  合计（预算 ${budget.totalGzipKB} KB）`);
console.log(`  ${biggest.gzipKB.toFixed(1).padStart(7)} KB  最大块 ${biggest.name}（预算 ${budget.chunkGzipKB} KB）`);

if (overTotal || overChunk) {
  console.error('\n❌ 体积超预算。处置顺序（别直接抬预算）：');
  console.error('   ① 重型依赖（图表/编辑器/导出）改动态 import；② 路由级懒加载是否漏了；');
  console.error('   ③ UI 库是否全量引入（可换按需）；④ 确认确实需要后，才调 bundle_budget.json 并写明原因。\n');
  process.exit(1);
}

console.log('\n✅ 体积在预算内\n');
