#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_all.mjs — 唯一收尾入口（顺序不能倒）
//
//   typecheck → lint → unit → build → 体积预算 → 静态门禁（按 tier）→ 判据自证
//
// 为什么这个顺序：
//   · 类型检查最硬（一个类型错误会让后面所有"绿"都无意义），必须最先响；
//   · 构建放中间：它同时验证"能打包"和"产物尺寸"两件事；
//   · 静态门禁很快，放在构建之后便于一次看完；
//   · 判据自证放最后：它证明前面那些门禁**有能力变红**。
//
// 规模档（architecture.config.json 的 tier）决定静态门禁的强度：
//   s：stack / structure / tokens / a11y / routes / meta
//   m：+ deps / contract
//   l：同 m（更重的视觉回归与 E2E 放在 CI 的夜间任务里）
//
// 退出码约定：0=通过 1=失败 2=用法/环境错误 3=该门禁"未接入"（跳过，不算通过）
//
// 用法：
//   node scripts/gates/check_all.mjs                  # 全套（需先 pnpm install）
//   node scripts/gates/check_all.mjs --structure-only # 只跑静态门禁（无依赖时可用）
//   node scripts/gates/check_all.mjs --tier s         # 临时按 s 档跑（覆盖配置）
//   node scripts/gates/check_all.mjs --json           # 机器可读汇总
//
// 诚实边界：--structure-only **跳过了**类型/单测/构建，它不能作为"可以合并"的证据。
// ============================================================================
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  return fallback;
};

const STRUCTURE_ONLY = has('--structure-only');
const JSON_OUT = has('--json');
const hasDeps = existsSync('node_modules');

/* ── 规模档 ─────────────────────────────────────────────────────────── */
const CONFIG = 'architecture.config.json';
const rawTier = argVal('--tier', '');
if (rawTier && !['s', 'm', 'l'].includes(rawTier)) {
  console.error(`[check_all] --tier 取值非法：${rawTier}（只能是 s / m / l）`);
  process.exit(2);
}
let tier = rawTier;
if (!tier && existsSync(CONFIG)) {
  try {
    tier = JSON.parse(readFileSync(CONFIG, 'utf8')).tier ?? 'm';
  } catch {
    tier = 'm';
  }
}
tier = ['s', 'm', 'l'].includes(tier) ? tier : 'm';
const TIER_RANK = { s: 1, m: 2, l: 3 };

/* ── 步骤定义 ───────────────────────────────────────────────────────── */
const DEP_STEPS = [
  ['类型检查', ['pnpm', 'run', 'typecheck']],
  ['ESLint', ['pnpm', 'run', 'lint']],
  ['单元测试', ['pnpm', 'run', 'test']],
  ['构建', ['pnpm', 'run', 'build']],
];

const STATIC_GATES = [
  ['技术栈基线（Vue 3）', 'scripts/gates/check_stack.mjs', 's'],
  ['架构依赖（环/反向/跨域）', 'scripts/gates/check_deps.mjs', 's'],
  ['结构红线', 'scripts/gates/check_structure.mjs', 's'],
  ['token 棘轮', 'scripts/gates/check_tokens.mjs', 's'],
  ['无障碍红线', 'scripts/gates/check_a11y.mjs', 's'],
  ['路由与权限', 'scripts/gates/check_routes.mjs', 's'],
  ['元门禁（自证/接线/登记/ADR）', 'scripts/gates/check_meta.mjs', 's'],
  ['接口契约漂移', 'scripts/gates/check_contract.mjs', 'm'],
];

if (!hasDeps && !STRUCTURE_ONLY) {
  console.error('\n❌ 没有 node_modules：先在工程根执行 `pnpm install`。');
  console.error('   只想跑静态门禁（不装依赖）可以加 --structure-only，但它**不能**当作"可合并"的证据。\n');
  process.exit(1);
}

const results = [];

function runStep(name, args, { node = false } = {}) {
  const start = Date.now();
  const command = node ? process.execPath : args[0];
  const rest = node ? args : args.slice(1);
  const result = spawnSync(command, rest, { stdio: JSON_OUT ? 'pipe' : 'inherit', shell: !node });
  const ms = Date.now() - start;
  const status = typeof result.status === 'number' ? result.status : 1;
  results.push({ name, status, ms });
  return status;
}

console.log(`\n=== 收尾门禁（${STRUCTURE_ONLY ? '仅静态' : '全套'} · tier=${tier}）===\n`);

if (!STRUCTURE_ONLY) {
  for (const [name, command] of DEP_STEPS) {
    console.log(`\n── ${name} ──`);
    if (runStep(name, command) !== 0) {
      console.error(`\n❌ 在「${name}」失败，已停止。先修它，不要跳过去看后面的绿。\n`);
      process.exit(1);
    }
  }

  console.log('\n── 体积预算 ──');
  // exit 2 = 没有 dist（不该发生，因为上面刚 build 过）→ 视为失败，不允许"跳过当通过"
  if (runStep('体积预算', ['scripts/gates/check_bundle.mjs'], { node: true }) !== 0) {
    console.error('\n❌ 体积预算未通过（或产物缺失）。\n');
    process.exit(1);
  }
} else {
  for (const [name] of DEP_STEPS) results.push({ name, status: null, ms: 0 });
  results.push({ name: '体积预算', status: null, ms: 0 });
}

for (const [name, script, minTier] of STATIC_GATES) {
  if (TIER_RANK[tier] < TIER_RANK[minTier]) {
    results.push({ name, status: null, ms: 0, reason: `tier=${tier} 不需要（需 ${minTier}+）` });
    console.log(`\n── ${name} ──\n⏭ 跳过：tier=${tier}，该项从 ${minTier} 档起要求`);
    continue;
  }
  console.log(`\n── ${name} ──`);
  const status = runStep(name, [script], { node: true });
  if (status === 3) {
    results[results.length - 1].skipped = true;
    console.log(`⏭ ${name}：未接入（exit 3），**不算通过**`);
    continue;
  }
  if (status !== 0) {
    console.error(`\n❌ 在「${name}」失败，已停止。\n`);
    process.exit(1);
  }
}

console.log('\n── 判据自证 ──');
if (runStep('判据自证', ['scripts/gates/selftest.mjs'], { node: true }) !== 0) {
  console.error('\n❌ 判据自证失败：门禁可能已经空转或被改宽。\n');
  process.exit(1);
}

const summarize = (item) => {
  if (item.skipped) return { name: item.name, result: 'skipped' };
  if (item.status === null) return { name: item.name, result: item.reason ? 'not-required' : 'skipped' };
  return { name: item.name, result: item.status === 0 ? 'pass' : 'fail', ms: item.ms };
};

if (JSON_OUT) {
  console.log(JSON.stringify({ tier, structureOnly: STRUCTURE_ONLY, steps: results.map(summarize) }, null, 2));
  process.exit(0);
}

console.log('\n=== 汇总 ===');
for (const item of results) {
  const mark = item.skipped ? '⏭ ' : item.status === null ? '⏭ ' : item.status === 0 ? '✅' : '❌';
  const suffix = item.skipped ? '（未接入）' : item.status === null ? `（${item.reason ?? '跳过'}）` : `  ${item.ms} ms`;
  console.log(`${mark} ${item.name}${suffix}`);
}

if (STRUCTURE_ONLY) {
  console.log('\n⚠️  这是 --structure-only：类型检查 / ESLint / 单测 / 构建 / 体积**都没有跑**。');
  console.log('   合并前必须跑一次不带参数的 `pnpm run check`。\n');
} else {
  console.log('\n✅ 全部通过：类型 + lint + 单测 + 构建 + 体积 + 静态门禁 + 自证');
  console.log(`   健康度报告：pnpm run report　规则说明：pnpm run explain <规则号>\n`);
}
process.exit(0);
