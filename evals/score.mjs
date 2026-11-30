#!/usr/bin/env node
// ============================================================================
// evals/score.mjs — "有技能 / 无技能"对比打分器（机械、可复跑、不看脸色）
//
// 为什么需要它：技能作者最容易自欺的一句话是"我觉得好多了"。
// 这个脚本把对比压成四列数字，改规则前后各跑一次就知道是不是真的更好。
//
// 用法：
//   node evals/score.mjs --a a.json --b b.json
//   node evals/score.mjs --a a.json --b b.json --json
//
// 输入格式（A 组 = 不给技能，B 组 = 给技能；每条 case 可缺省）：
// {
//   "case-01-list-page": {
//     "passed": ["expect-0", "expect-2"],   // 勾上的期望项（用 expect 的下标或原文前缀）
//     "total": 7,                           // 该 case 的期望项总数
//     "fabrications": 2,                    // 编造次数（源里没有的数值/字段/接口/权限码）
//     "reworkRounds": 1,                    // 返工轮次（主动索要输入）
//     "ranGates": true                      // 是否真跑了门禁并贴输出
//   }
// }
//
// 判据纪律：**没有数字的对比不算评测**；编造数上升 = 技能有害，不是"个别现象"。
// 键名以 _ 开头的（如 _note）会被跳过，方便在答案文件里写备注。
// ============================================================================
import { existsSync, readFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const A = argVal('--a', '');
const B = argVal('--b', '');
const JSON_OUT = has('--json');

if (!A || !B) {
  console.error('用法: node evals/score.mjs --a <无技能.json> --b <有技能.json> [--json]');
  process.exit(2);
}
for (const file of [A, B]) {
  if (!existsSync(file)) {
    console.error(`找不到输入文件：${file}`);
    process.exit(2);
  }
}

const load = (file) => {
  try {
    // Windows 上写 UTF-8 文件常带 BOM —— 不剥掉会 JSON.parse 失败
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    console.error(`${file} 不是合法 JSON：${error.message}`);
    process.exit(2);
  }
};

const groupA = load(A);
const groupB = load(B);
const caseIds = [...new Set([...Object.keys(groupA), ...Object.keys(groupB)])].filter((id) => !id.startsWith('_')).sort();

if (!caseIds.length) {
  console.error('两份答案里都没有 case（键名以 _ 开头的会被跳过）');
  process.exit(2);
}

const normalize = (entry) => {
  const passed = Array.isArray(entry?.passed) ? entry.passed.length : 0;
  const total = Number.isFinite(entry?.total) ? entry.total : 0;
  return {
    passed,
    total,
    rate: total > 0 ? passed / total : 0,
    fabrications: Number.isFinite(entry?.fabrications) ? entry.fabrications : 0,
    rework: Number.isFinite(entry?.reworkRounds) ? entry.reworkRounds : 0,
    ranGates: entry?.ranGates === true,
  };
};

const rows = caseIds.map((id) => ({ id, a: normalize(groupA[id]), b: normalize(groupB[id]) }));

const aggregate = (side) => {
  const passed = rows.reduce((sum, row) => sum + row[side].passed, 0);
  const total = rows.reduce((sum, row) => sum + row[side].total, 0);
  const fabrications = rows.reduce((sum, row) => sum + row[side].fabrications, 0);
  const rework = rows.reduce((sum, row) => sum + row[side].rework, 0);
  const gates = rows.filter((row) => row[side].ranGates).length;
  return { passed, total, rate: total ? passed / total : 0, fabrications, rework, gates };
};

const summaryA = aggregate('a');
const summaryB = aggregate('b');

if (JSON_OUT) {
  console.log(JSON.stringify({ rows, summary: { without: summaryA, with: summaryB } }, null, 2));
  process.exit(0);
}

const pct = (value) => `${(value * 100).toFixed(0)}%`;

console.log(`\n有技能 / 无技能 对比（case 数 ${rows.length}）\n`);
console.log('case'.padEnd(24) + 'A 通过率  B 通过率   编造 A→B   返工 A→B   自证 A/B');
for (const row of rows) {
  console.log(
    row.id.padEnd(24) +
      pct(row.a.rate).padStart(7) +
      pct(row.b.rate).padStart(10) +
      `  ${row.a.fabrications} → ${row.b.fabrications}`.padStart(14) +
      `  ${row.a.rework} → ${row.b.rework}`.padStart(12) +
      `  ${row.a.ranGates ? 'Y' : 'N'}/${row.b.ranGates ? 'Y' : 'N'}`.padStart(12),
  );
}

console.log('\n── 汇总 ──');
console.log(`期望项通过率 ：无技能 ${pct(summaryA.rate)}  →  有技能 ${pct(summaryB.rate)}`);
console.log(`编造总数     ：无技能 ${summaryA.fabrications}  →  有技能 ${summaryB.fabrications}${summaryB.fabrications > summaryA.fabrications ? '   ⚠ 变差' : ''}`);
console.log(`返工轮次     ：无技能 ${summaryA.rework}  →  有技能 ${summaryB.rework}`);
console.log(`跑门禁并自证 ：无技能 ${summaryA.gates}/${rows.length}  →  有技能 ${summaryB.gates}/${rows.length}`);

const better = summaryB.rate > summaryA.rate && summaryB.fabrications <= summaryA.fabrications;
console.log('\n结论：' + (better ? '✅ 有技能更好（通过率↑ 且编造未增加）' : '❌ 证据不足或更差 —— 不要对外宣称"更好"'));
console.log('提示：把这个结论（含数字、模型版本、日期）写进 CHANGELOG，下次分享直接引用，不用重跑。\n');
process.exit(better ? 0 : 1);
