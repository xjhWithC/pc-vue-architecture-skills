#!/usr/bin/env node
// ============================================================================
// scripts/doctor.mjs — 环境体检（真跑，不猜）
//
// 用法：
//   node scripts/doctor.mjs                     # 检查全部组件（必需 / 建议 / 可选）
//   node scripts/doctor.mjs --only node,pnpm    # 只看指定组件
//   node scripts/doctor.mjs --json              # 机器可读（给 AI 或 CI 用）
//   node scripts/doctor.mjs --strict            # 有任何"必需"缺失即 exit 1
//
// 输出三态：
//   ok    = 已装且可用（版本达标、输出含预期片段）
//   warn  = 装了但版本/路径可疑，或它是"建议/可选"且缺失（不阻塞开工）
//   fail  = 必需组件缺失或版本过低
//
// 为什么要有这个脚本：前端九成的"莫名其妙失败"是环境问题（Node 版本、包管理器不一致、
//   Playwright 内核没装、Nginx 没配 fallback）。先体检再排代码，能省掉一半冤枉路。
// 设计约束：**只用 Node 标准库**（同事无需 npm install），每条检查带 15s 超时。
//
// 范围：PC 后台 = 一个浏览器端。**没有多端**，所以这里不检查任何桌面壳/移动端工具链。
// ============================================================================
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import { BOUNDARIES, COMPONENTS, LEVELS, LEVEL_LABELS, appliesHere, installFor, platformKey } from './env/plan.mjs';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const only = (argVal('--only', '') || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const JSON_OUT = has('--json');
const STRICT = has('--strict');
const platform = platformKey();

if (only.length) {
  const unknown = only.filter((id) => !COMPONENTS.some((comp) => comp.id === id));
  if (unknown.length) {
    console.error(`[doctor] --only 里有未知组件：${unknown.join(', ')}`);
    console.error(`         可用：${COMPONENTS.map((comp) => comp.id).join(', ')}`);
    process.exit(2);
  }
}

/** 跑命令，返回 { ok, out }（stderr 也算输出：nginx -v 就走 stderr） */
function run(cmd, args) {
  try {
    const out = execFileSync(cmd, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 15000,
      shell: process.platform === 'win32', // Windows 上 pnpm/corepack 是 .cmd
    });
    return { ok: true, out: (out || '').trim() };
  } catch (error) {
    const out = `${error.stdout || ''}${error.stderr || ''}`.trim();
    return { ok: false, out };
  }
}

/** 从版本输出里抠出一个像版本的片段 */
function pickVersion(text) {
  const match = /(\d+\.\d+(?:\.\d+)?(?:[-+][\w.]+)?)/.exec(text || '');
  return match ? match[1] : '';
}

/** 展开 ${VAR}（支持 ${ProgramFiles(x86)} 这类带括号的名字） */
function expand(template) {
  return template.replace(/\$\{([A-Za-z0-9_() ]+)\}/g, (_, key) => process.env[key] || '');
}

const results = [];

for (const comp of COMPONENTS) {
  if (only.length && !only.includes(comp.id)) continue;
  if (!appliesHere(comp, platform)) continue;

  const entry = { id: comp.id, label: comp.label, level: comp.level, status: 'ok', version: '', detail: '', hint: '' };

  if (comp.detect.files) {
    const found = comp.detect.files.map(expand).filter((path) => path && existsSync(path));
    if (found.length) {
      entry.detail = found[0];
    } else {
      entry.status = comp.level === 'required' ? 'fail' : 'warn';
      entry.detail = `未找到：${comp.detect.files.map(expand).filter(Boolean).slice(0, 3).join(' / ')}`;
    }
  } else if (comp.detect.env) {
    const found = comp.detect.env.map((key) => [key, process.env[key]]).filter(([, value]) => Boolean(value));
    if (found.length) {
      entry.detail = found.map(([key, value]) => `${key}=${value}`).join(' · ');
      const missingDir = found.filter(([, value]) => !existsSync(value));
      if (missingDir.length) {
        entry.status = 'warn';
        entry.detail += `（目录不存在：${missingDir.map(([key]) => key).join('/')}）`;
      }
    } else {
      entry.status = comp.level === 'required' ? 'fail' : 'warn';
      entry.detail = `未设置 ${comp.detect.env.join(' / ')}`;
    }
  } else if (comp.detect.cmd) {
    const result = run(comp.detect.cmd, comp.detect.args);
    // 【判据纪律】成功 = **退出码 0** 且（若声明了 expect）输出必须真的含该片段。
    // 踩过的坑：把"xxx is not recognized as a command"当成成功，因为它里面出现了命令名 —— 假绿。
    const expectOk = comp.detect.expect ? new RegExp(comp.detect.expect, 'i').test(result.out || '') : true;
    if (result.ok && expectOk) {
      entry.version = pickVersion(result.out);
      entry.detail = (result.out.split('\n')[0] || '').slice(0, 110);
      if (comp.minMajor && Number(entry.version.split('.')[0]) < comp.minMajor) {
        entry.status = 'fail';
        entry.detail += ` ｜ 版本过低：需要主版本 ≥ ${comp.minMajor}`;
      }
    } else {
      entry.status = comp.level === 'required' ? 'fail' : 'warn';
      entry.detail =
        result.ok && !expectOk
          ? `命令成功但输出不含 "${comp.detect.expect}"`
          : result.out
            ? result.out.split('\n')[0].slice(0, 90)
            : `${comp.detect.cmd} 未找到`;
    }
  }

  if (entry.status !== 'ok') {
    const plan = installFor(comp, platform);
    const how = (plan.cmd.length ? plan.cmd : plan.notes).join('；') || '（无可用步骤）';
    entry.hint =
      plan.mode === 'auto'
        ? `可自动安装：node <技能目录>/scripts/env/install.mjs --component ${comp.id} --apply`
        : plan.mode === 'impossible'
          ? `本机无法提供：${how}`
          : `需人工：${how}`;
  }
  results.push(entry);
}

const summary = {};
for (const level of LEVELS) {
  const list = results.filter((item) => item.level === level);
  summary[level] = {
    ok: list.filter((item) => item.status === 'ok').length,
    warn: list.filter((item) => item.status === 'warn').length,
    fail: list.filter((item) => item.status === 'fail').length,
    total: list.length,
  };
}
const requiredFails = results.filter((item) => item.level === 'required' && item.status !== 'ok');

if (JSON_OUT) {
  console.log(JSON.stringify({ platform, arch: process.arch, release: os.release(), results, summary, boundaries: BOUNDARIES }, null, 2));
} else {
  const icon = { ok: '✅', warn: '⚠️ ', fail: '❌' };
  console.log(`\n环境体检 · ${platform}/${process.arch} · ${os.release()}`);
  console.log('范围：PC 后台（浏览器端）—— 无多端 / 无桌面壳\n');

  for (const level of LEVELS) {
    const list = results.filter((item) => item.level === level);
    if (!list.length) continue;
    console.log(`── ${LEVEL_LABELS[level]} ──`);
    for (const item of list) {
      console.log(`${icon[item.status]} ${item.id.padEnd(20)} ${item.label}`);
      if (item.version) console.log(`   ${' '.repeat(23)}版本 ${item.version}${item.detail ? ' ｜ ' + item.detail : ''}`);
      else if (item.detail) console.log(`   ${' '.repeat(23)}${item.detail}`);
      if (item.hint) console.log(`   ${' '.repeat(23)}→ ${item.hint}`);
    }
    console.log('');
  }

  console.log('── 结论 ──');
  for (const level of LEVELS) {
    const item = summary[level];
    if (!item.total) continue;
    console.log(`${item.fail ? '❌' : '✅'} ${LEVEL_LABELS[level]}  ok=${item.ok} warn=${item.warn} fail=${item.fail}（共 ${item.total}）`);
  }
  console.log(
    requiredFails.length
      ? `\n❌ 必需组件缺 ${requiredFails.length} 项。按上面的 → 提示补齐，然后**重跑本脚本**自证（不要凭"我记得装过"）。`
      : '\n✅ 必需组件齐全。建议/可选缺失的不阻塞开工，按提示按需处理。',
  );

  console.log('\n── 静态边界（脚本不负责，别承诺做不到的事）──');
  for (const item of BOUNDARIES) console.log(`· ${item}`);
  console.log('\n提示：装完任何一项都**重跑** `node <技能目录>/scripts/doctor.mjs`，以脚本输出为准。\n');
}

process.exit(STRICT && requiredFails.length ? 1 : 0);
