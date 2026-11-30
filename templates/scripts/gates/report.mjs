#!/usr/bin/env node
// ============================================================================
// scripts/gates/report.mjs — 架构健康度报告（月度趋势用）
//
// 为什么要有它：规则会被人忽略，**趋势不会**。
// 单次的"红/绿"只能回答"这次能不能合"；只有看趋势才能回答"架构在变好还是变坏"。
//
// 用法：
//   node scripts/gates/report.mjs                 # 打印 Markdown 表格
//   node scripts/gates/report.mjs --out docs/health.md
//   node scripts/gates/report.mjs --json
//
// 口径（全部可从仓库直接算出，不依赖网络）：
//   模块数 / 页面数 / 页面最大行数 / 裸值数 / 豁免数 / 门禁数与自证覆盖率 /
//   依赖违规数 / ADR 数 / 产物体积（有 dist 时）
// ============================================================================
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  return fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const OUT = argVal('--out', '');
const JSON_OUT = has('--json');
const rel = (file) => relative(ROOT, file).split('\\').join('/');

const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git']);
function walk(dir, extensions, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, extensions, acc);
    else if (extensions.some((ext) => full.endsWith(ext))) acc.push(full);
  }
  return acc;
}

const srcFiles = walk(join(ROOT, 'src'), ['.ts', '.vue']);
const pageFiles = srcFiles.filter((file) => /\/features\/[^/]+\/pages\//.test(rel(file)));
const lineCount = (file) => readFileSync(file, 'utf8').split(/\r?\n/).length;
const pageLines = pageFiles.map(lineCount);
const maxPage = pageLines.length ? Math.max(...pageLines) : 0;
const avgPage = pageLines.length ? Math.round(pageLines.reduce((sum, n) => sum + n, 0) / pageLines.length) : 0;

/* 裸值：与 check_tokens 同口径（theme 目录除外） */
const RAW = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\b\d+(?:\.\d+)?px\b/g;
let rawValues = 0;
for (const file of srcFiles) {
  if (rel(file).startsWith('src/theme/')) continue;
  rawValues += (readFileSync(file, 'utf8').match(RAW) ?? []).length;
}

/* 豁免（gate-ok 登记） */
let waivers = 0;
for (const file of srcFiles) waivers += (readFileSync(file, 'utf8').match(/gate-ok:/g) ?? []).length;

/* 门禁与自证覆盖 */
const gatesDir = join(ROOT, 'scripts', 'gates');
const gateFiles = existsSync(gatesDir) ? readdirSync(gatesDir).filter((name) => /^check_.*\.mjs$/.test(name)) : [];
const selftestPath = join(gatesDir, 'selftest.mjs');
const selftestSource = existsSync(selftestPath) ? readFileSync(selftestPath, 'utf8') : '';
const covered = gateFiles.filter((name) => selftestSource.includes(name)).length;

/* 依赖违规：直接复用 check_deps 的 JSON 输出 */
let depViolations = null;
const depsScript = join(gatesDir, 'check_deps.mjs');
if (existsSync(depsScript)) {
  try {
    execFileSync(process.execPath, [depsScript, '--root', ROOT, '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    depViolations = 0;
  } catch (error) {
    try {
      depViolations = JSON.parse(error.stdout ?? '{}').violations?.length ?? null;
    } catch {
      depViolations = null;
    }
  }
}

/* ADR */
const adrDir = join(ROOT, 'docs', 'adr');
const adrCount = existsSync(adrDir) ? readdirSync(adrDir).filter((name) => name.endsWith('.md') && name !== 'README.md').length : 0;

/* 产物体积 */
let distKB = 0;
const distAssets = join(ROOT, 'dist', 'assets');
if (existsSync(distAssets)) {
  for (const name of readdirSync(distAssets).filter((item) => item.endsWith('.js'))) {
    distKB += gzipSync(readFileSync(join(distAssets, name))).length / 1024;
  }
}

const tier = (() => {
  const config = join(ROOT, 'architecture.config.json');
  if (!existsSync(config)) return '未声明';
  try {
    return JSON.parse(readFileSync(config, 'utf8')).tier ?? '未声明';
  } catch {
    return '未声明';
  }
})();

const rows = [
  ['规模档（tier）', tier, 's=≤3人/≤30页 · m=4–15人/30–150页 · l=>15人/>150页'],
  ['模块数（.ts/.vue）', srcFiles.length, '包括页面、组件、composable、api'],
  ['页面数', pageFiles.length, 'src/features/*/pages'],
  ['页面行数 max / avg', `${maxPage} / ${avgPage}`, '>400 就该拆；>600 基本是"一页三件事"'],
  ['裸值（#hex / px）', rawValues, '应为 0；上涨说明 token 在退化'],
  ['豁免登记数', waivers, '>10 需要安排一次清理'],
  ['门禁数 / 自证覆盖', `${gateFiles.length} / ${covered}`, '覆盖 < 门禁数 = 有门禁永远不会红'],
  ['依赖违规', depViolations === null ? '未检测' : depViolations, '环 / 反向依赖 / 跨域越界'],
  ['ADR 数', adrCount, '重大决策留档数'],
  ['产物 JS（gzip）', distKB ? `${distKB.toFixed(0)} KB` : '未构建', '预算见 scripts/gates/bundle_budget.json'],
];

if (JSON_OUT) {
  console.log(JSON.stringify(Object.fromEntries(rows.map(([key, value]) => [key, value])), null, 2));
  process.exit(0);
}

const today = new Date().toISOString().slice(0, 10);
const lines = [
  `# 架构健康度 · ${today}`,
  '',
  '| 指标 | 当前 | 说明 |',
  '|------|------|------|',
  ...rows.map(([key, value, hint]) => `| ${key} | ${value} | ${hint} |`),
  '',
  '## 趋势（手填，每月一行）',
  '',
  '| 月份 | 页面行数 max | 裸值 | 豁免 | 依赖违规 | 产物 KB |',
  '|------|-------------|------|------|---------|--------|',
  `| ${today.slice(0, 7)} | ${maxPage} | ${rawValues} | ${waivers} | ${depViolations ?? '-'} | ${distKB ? distKB.toFixed(0) : '-'} |`,
  '',
  '> 规则会被人忽略，趋势不会。每月贴一次，比任何"架构评审会"都有效。',
];

const text = `${lines.join('\n')}\n`;
if (OUT) {
  const target = join(ROOT, OUT);
  writeFileSync(target, text, 'utf8');
  console.log(`[report] ✅ 已写入 ${rel(target)}（${rows.length} 项指标）`);
} else {
  console.log(`\n${text}`);
}
