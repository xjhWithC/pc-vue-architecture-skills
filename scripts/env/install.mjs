#!/usr/bin/env node
// ============================================================================
// scripts/env/install.mjs — 安装计划（默认**只打印**，不执行）
//
// 用法：
//   node scripts/env/install.mjs                       # 打印所有"未就绪"组件的计划
//   node scripts/env/install.mjs --level required      # 只看必需
//   node scripts/env/install.mjs --component nginx     # 只装一个
//   node scripts/env/install.mjs --component nginx --apply   # 真执行（仅 mode=auto）
//   node scripts/env/install.mjs --json
//
// 三条纪律：
//   1. 默认不执行任何命令。`--apply` 是显式动作，且只跑 plan 里 mode=auto 的 cmd。
//   2. GUI / 许可证 / 账号 / 证书 **永远不自动**：只给精确命令或操作，然后停下。
//   3. 每一步执行完立刻打印退出码；任何一步失败就**整体停下**，不"继续装下一个掩盖问题"。
// ============================================================================
import { execFileSync, spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMPONENTS, LEVELS, LEVEL_LABELS, installFor, platformKey } from './plan.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DOCTOR = join(HERE, '..', 'doctor.mjs');

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const many = (flag) => {
  const out = [];
  argv.forEach((item, index) => {
    if (item === flag && argv[index + 1]) out.push(argv[index + 1]);
  });
  return out;
};

const componentIds = many('--component');
const levelFilter = argVal('--level', '');
const APPLY = has('--apply');
const JSON_OUT = has('--json');
const platform = platformKey();

if (componentIds.length) {
  const unknown = componentIds.filter((id) => !COMPONENTS.some((comp) => comp.id === id));
  if (unknown.length) {
    console.error(`[install] 未知组件：${unknown.join(', ')}`);
    console.error(`          可用：${COMPONENTS.map((comp) => comp.id).join(', ')}`);
    process.exit(2);
  }
}
if (levelFilter && !LEVELS.includes(levelFilter)) {
  console.error(`[install] --level 取值非法，应为 ${LEVELS.join(' | ')}`);
  process.exit(2);
}

/** 先跑一次 doctor --json，把它判为"不 ok"的组件作为安装对象（避免装已装好的东西）。 */
function detect() {
  try {
    const out = execFileSync(process.execPath, [DOCTOR, '--json'], { encoding: 'utf8', timeout: 120000 });
    return JSON.parse(out);
  } catch (error) {
    console.error(`[install] 无法运行 doctor.mjs：${error.message}`);
    process.exit(2);
  }
}

const report = detect();

const rows = [];
for (const comp of COMPONENTS) {
  const seen = report.results.find((item) => item.id === comp.id);
  if (!seen) continue; // 本平台不适用 → 跳过，不猜
  if (componentIds.length && !componentIds.includes(comp.id)) continue;
  if (levelFilter && comp.level !== levelFilter) continue;
  const plan = installFor(comp, platform);
  rows.push({
    id: comp.id,
    label: comp.label,
    level: comp.level,
    status: seen.status,
    mode: plan.mode,
    cmd: plan.cmd,
    notes: plan.notes,
    needed: seen.status !== 'ok',
  });
}

const todo = componentIds.length ? rows : rows.filter((row) => row.needed);

if (JSON_OUT) {
  console.log(JSON.stringify({ platform, apply: APPLY, rows }, null, 2));
  process.exit(0);
}

console.log(`\n安装计划 · ${platform}${levelFilter ? ` · 只含${LEVEL_LABELS[levelFilter]}` : ''}`);
console.log(`模式：${APPLY ? '**--apply（会真的执行 mode=auto 的命令）**' : '只打印（不加 --apply 不执行任何命令）'}\n`);

if (!todo.length) {
  console.log('✅ 没有需要安装的组件（doctor 全部 ok）。若仍想重装，用 --component <id> 强制指定。\n');
  process.exit(0);
}

for (const row of todo) {
  const tag = row.status === 'ok' ? '✅ 已就绪' : row.status === 'warn' ? '⚠️  建议/可选' : '❌ 缺失';
  console.log(`${tag}  ${row.id.padEnd(20)} ${row.label}`);
  console.log(`   等级：${LEVEL_LABELS[row.level]}　方式：${row.mode === 'auto' ? '可自动安装' : row.mode === 'manual' ? '需人工（脚本不做）' : '本机无法提供'}`);
  for (const cmd of row.cmd) console.log(`   命令：${cmd}`);
  for (const note of row.notes) console.log(`   说明：${note}`);
  console.log('');
}

if (!APPLY) {
  console.log('以上仅为计划。确认后加 --apply 执行（只会执行"命令："行，说明行由人处理）。\n');
  process.exit(0);
}

const auto = todo.filter((row) => row.mode === 'auto' && row.cmd.length);
if (!auto.length) {
  console.log('⚠️  没有可自动执行的步骤：全部需要人工处理。按上面的"命令/说明"做完后**重跑 doctor**。\n');
  process.exit(0);
}

for (const row of auto) {
  console.log(`\n▶ ${row.id}（${row.cmd.length} 步）`);
  for (const cmd of row.cmd) {
    console.log(`  $ ${cmd}`);
    // stdio: 'inherit' —— 安装器常需要 TTY 交互（许可、镜像选择）；捕获管道会让它挂住
    const result = spawnSync(cmd, { shell: true, stdio: 'inherit' });
    if (result.status !== 0) {
      console.error(`\n❌ 该步失败（退出码 ${result.status ?? 'null'}），已停下。`);
      console.error('   不要重试到"看起来成功"：先读上面的报错，常见原因是网络/代理、权限（需管理员）、或包名已改名。');
      process.exit(result.status || 1);
    }
  }
}

console.log('\n✅ 自动步骤执行完。**必须重跑体检**自证（不要凭"我记得装过了"）：');
console.log('   node scripts/doctor.mjs --strict\n');
