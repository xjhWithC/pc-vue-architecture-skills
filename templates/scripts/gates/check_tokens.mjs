#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_tokens.mjs — 设计 token 棘轮（只许降，不许升）
//
// 规则：`src/theme/` 是**唯一**允许出现裸值的目录（那是 token 的定义处）。
// 其它任何文件里出现 #hex / 数字px / border-radius 数字 / z-index 数字，都算违规。
//
// 为什么用"棘轮（ratchet）"而不是"一次清零"：
//   存量工程一定有历史裸值，一刀切会让人直接关掉门禁（然后就永远关着）。
//   棘轮允许把当前数量记成基线，之后**任何文件都不许上涨**；改一处销一处。
//
// 用法：
//   node scripts/gates/check_tokens.mjs                # 对比基线，上涨即 exit 1
//   node scripts/gates/check_tokens.mjs --update-baseline   # 存量确认后重置基线（需人审）
//   node scripts/gates/check_tokens.mjs --root <目录> [--json]
// ============================================================================
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const SRC = join(ROOT, 'src');
const BASELINE = join(ROOT, 'scripts/gates/token_baseline.json');
const JSON_OUT = has('--json');
const UPDATE = has('--update-baseline');

const ALLOW_DIR = 'src/theme/';
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git']);
const EXTENSIONS = ['.vue', '.ts', '.css', '.scss', '.html'];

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

/* 四个指标：都是"看得见的视觉决定"。少一个，就会有人从没被量的那一维绕过去。 */
const METRICS = {
  rawHexColor: /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g,
  rawPx: /\b\d+(?:\.\d+)?px\b/g,
  rawBorderRadius: /border-radius:\s*[^;{}]*\d/g,
  rawZIndex: /z-index:\s*-?\d+/g,
};

const rel = (file) => relative(ROOT, file).split('\\').join('/');
const scanned = walk(SRC).filter((file) => !rel(file).startsWith(ALLOW_DIR));
const themed = walk(SRC).length - scanned.length;

if (!scanned.length) {
  console.error(`[tokens] ❌ ${SRC} 下没有可扫描的业务文件（token 目录之外）—— 门禁空转，比红更危险`);
  process.exit(2);
}

const current = {};
const samples = {};
for (const file of scanned) {
  const source = readFileSync(file, 'utf8');
  for (const [metric, pattern] of Object.entries(METRICS)) {
    const matches = source.match(pattern);
    if (!matches || !matches.length) continue;
    const key = `${rel(file)}::${metric}`;
    current[key] = matches.length;
    samples[key] = matches.slice(0, 3).join(' , ');
  }
}

const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8').replace(/^\uFEFF/, '')) : {};
const baselineKeys = Object.keys(baseline).filter((key) => !key.startsWith('_'));

if (UPDATE) {
  writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`, 'utf8');
  console.log(`[tokens] 基线已更新：${Object.keys(current).length} 项（请先人审每一处，别把它当"通过"按钮）`);
  process.exit(0);
}

const regressions = [];
for (const [key, count] of Object.entries(current)) {
  const allowed = baseline[key] ?? 0;
  if (count > allowed) regressions.push({ key, allowed, count, sample: samples[key] });
}

const debt = baselineKeys.length;
const cleared = baselineKeys.filter((key) => !(key in current) || current[key] < baseline[key]).length;

if (JSON_OUT) {
  console.log(JSON.stringify({ scanned: scanned.length, themed, regressions, debt, cleared }, null, 2));
  process.exit(regressions.length ? 1 : 0);
}

if (regressions.length) {
  console.error(`\n❌ token 棘轮上涨：${regressions.length} 个文件出现新的裸值\n`);
  for (const r of regressions) {
    console.error(`  ${r.key}  基线 ${r.allowed} → 现在 ${r.count}   例：${r.sample}`);
  }
  console.error('\n改法：① 在 src/theme/tokens.css 里补一个语义 slot；② 页面引用 var(--…)；');
  console.error('      ③ 不要 --update-baseline 把违规"洗白"——那等于关掉这条门禁。\n');
  process.exit(1);
}

console.log(`\n✅ token 棘轮通过（业务文件 ${scanned.length} 个 / token 文件 ${themed} 个，无上涨）`);
console.log(`   存量基线 ${debt} 项，本次已销账 ${cleared} 项（只许降，不许升）`);
if (debt === 0) console.log('   基线为空 = 当前零裸值，保持住。');
console.log('');
