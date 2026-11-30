#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_meta.mjs — 元门禁：守住"门禁本身"与"设计记录"
//
// 为什么需要它：门禁最危险的退化不是"报错"，而是**悄悄不跑了**。
// 三个月后常见三种：
//   ① 新增了一条 check_xxx.mjs，但没加进 check_all → 它从来没执行过；
//   ② 加了门禁却没有自证夹具 → 它永远不会红，等于没有；
//   ③ 架构决策没有记录 → 半年后没人知道"为什么不用 monorepo"，于是又讨论一遍。
//
// 规则：
//   M0 架构配置存在且合法（tier: s/m/l）
//   M1 每条门禁都有自证夹具（除 3 条已说明原因的：check_all / check_bundle / check_meta）
//   M2 每条门禁都被 check_all 引用
//   M3 每条门禁都登记在 README 的门禁表里
//   M4 ADR 必须有「背景 / 决定 / 失效条件」三节（没有失效条件的决策 = 永久教条）
//   M5 tier ≠ s 时，每个业务域必须有 README（路由 / 权限 / 验收）
//
// 用法：node scripts/gates/check_meta.mjs [--root <项目根>] [--json]
// ============================================================================
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  return fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const GATES_DIR = join(ROOT, 'scripts', 'gates');
const JSON_OUT = has('--json');

if (!existsSync(GATES_DIR)) {
  console.error(`[meta] ❌ 找不到 ${GATES_DIR} —— 门禁接错目录（不算通过）`);
  process.exit(2);
}

const violations = [];
const at = (file, id, message) => violations.push({ file, id, message });
const rel = (file) => relative(ROOT, file).split('\\').join('/');

/* M0 架构配置 */
const CONFIG = join(ROOT, 'architecture.config.json');
let tier = 'm';
if (!existsSync(CONFIG)) {
  at('architecture.config.json', 'M0', '缺少架构配置：tier 决定门禁强度，必须先明确团队规模档');
} else {
  try {
    const config = JSON.parse(readFileSync(CONFIG, 'utf8').replace(/^\uFEFF/, ''));
    if (!['s', 'm', 'l'].includes(config.tier)) {
      at('architecture.config.json', 'M0', `tier="${config.tier}" 非法：只能是 s / m / l`);
    } else {
      tier = config.tier;
    }
  } catch (error) {
    at('architecture.config.json', 'M0', `不是合法 JSON：${error.message}`);
  }
}

/* 门禁清单 */
const gateFiles = readdirSync(GATES_DIR)
  .filter((name) => /^check_.*\.mjs$/.test(name))
  .sort();
const selftestPath = join(GATES_DIR, 'selftest.mjs');
const checkAllPath = join(GATES_DIR, 'check_all.mjs');
const selftestSource = existsSync(selftestPath) ? readFileSync(selftestPath, 'utf8') : '';
const checkAllSource = existsSync(checkAllPath) ? readFileSync(checkAllPath, 'utf8') : '';
const readmePath = join(ROOT, 'README.md');
const readmeSource = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : '';

if (!selftestSource) at('scripts/gates/selftest.mjs', 'M1', '缺少 selftest.mjs：没有自证，门禁等于没有');
if (!checkAllSource) at('scripts/gates/check_all.mjs', 'M2', '缺少 check_all.mjs：没有唯一收尾入口');
if (!readmeSource) at('README.md', 'M3', '缺少 README.md：门禁没有登记处');

/* 这三条不自证的原因必须写在文档里（M1 的豁免也是登记制） */
const NO_SELFTEST = {
  'check_all.mjs': '编排器：它跑的就是别的门禁，自证由 selftest 覆盖',
  'check_bundle.mjs': '依赖 dist 产物：只有 build 之后才有意义，放在 check_all 的构建之后',
  'check_meta.mjs': '自指：它校验的就是"是否都有自证"，自证自己会无限递归',
};

for (const name of gateFiles) {
  const source = readFileSync(join(GATES_DIR, name), 'utf8');

  /* M1 自证 */
  if (!NO_SELFTEST[name] && !selftestSource.includes(name)) {
    at(`scripts/gates/${name}`, 'M1', '没有自证夹具：请把它加进 selftest.mjs 的 CASES（阳性必须红、阴性必须绿）');
  }

  /* M2 接线 */
  if (name !== 'check_all.mjs' && !checkAllSource.includes(name)) {
    at(`scripts/gates/${name}`, 'M2', '没有被 check_all 引用：这条门禁从来没在收尾时跑过');
  }

  /* M3 登记 */
  if (!readmeSource.includes(name)) {
    at(`scripts/gates/${name}`, 'M3', '没有登记在 README 的门禁表里：新人不看代码就不知道它存在');
  }

  /* 结构性检查：三态退出码必须显式出现，否则"扫不到东西"会被当成通过 */
  if (!/process\.exit\(2\)/.test(source)) {
    at(`scripts/gates/${name}`, 'M1', '没有 exit(2) 分支：扫不到文件时可能被当成"通过"（空表假绿）');
  }
}

/* M4 ADR */
const ADR_DIR = join(ROOT, 'docs', 'adr');
if (!existsSync(ADR_DIR)) {
  at('docs/adr', 'M4', '缺少 docs/adr/：重大架构决策必须留档，否则半年后要重新讨论一遍');
} else {
  const adrFiles = readdirSync(ADR_DIR).filter((name) => name.endsWith('.md') && name !== 'README.md');
  if (!adrFiles.length) {
    at('docs/adr', 'M4', '目录里没有任何 ADR：至少为"选 Vue 3 + Vite + Pinia"写一条');
  }
  for (const name of adrFiles) {
    const text = readFileSync(join(ADR_DIR, name), 'utf8');
    for (const [label, pattern] of [
      ['背景', /##\s*背景/],
      ['决定', /##\s*决定/],
      ['失效条件', /##\s*失效条件/],
    ]) {
      if (!pattern.test(text) && !name.startsWith('0000')) {
        at(`docs/adr/${name}`, 'M4', `缺少「${label}」一节：没有${label}的决策无法被复盘`);
      }
    }
  }
}

/* M5 业务域规格（tier m/l） */
if (tier !== 's') {
  const FEATURES = join(ROOT, 'src', 'features');
  if (existsSync(FEATURES)) {
    for (const entry of readdirSync(FEATURES, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const readme = join(FEATURES, entry.name, 'README.md');
      if (!existsSync(readme)) {
        at(`src/features/${entry.name}`, 'M5', '业务域缺少 README（路由 / 权限 / 验收）：模块规格是架构的输入');
        continue;
      }
      const text = readFileSync(readme, 'utf8');
      for (const label of ['路由', '权限', '验收']) {
        if (!text.includes(label)) at(`src/features/${entry.name}/README.md`, 'M5', `缺少「${label}」段`);
      }
    }
  }
}

const RULES = {
  M0: '架构配置（tier）',
  M1: '门禁自证 / 三态退出码',
  M2: '门禁接线（check_all）',
  M3: '门禁登记（README）',
  M4: 'ADR 完整（背景/决定/失效条件）',
  M5: '业务域规格（路由/权限/验收）',
};

if (JSON_OUT) {
  console.log(JSON.stringify({ tier, gates: gateFiles.length, violations, rules: RULES }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 元门禁：${violations.length} 处问题（tier=${tier}，${gateFiles.length} 条门禁）\n`);
  for (const item of violations) console.error(`  ${item.file}  [${item.id}] ${item.message}`);
  console.error('\n这条门禁守的是"守门人"：不跑的门禁、不会红的门禁、没登记的决策，都算架构债。\n');
  process.exit(1);
}

console.log(`\n✅ 元门禁通过（tier=${tier}）：${gateFiles.length} 条门禁均已自证 / 接线 / 登记；ADR 与业务域规格齐备`);
console.log('   不自证的三条（check_all / check_bundle / check_meta）原因已写在 RULES 注释里。\n');
