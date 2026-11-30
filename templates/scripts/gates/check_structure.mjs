#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_structure.mjs — 结构红线（S1–S12）
//
// 为什么是"结构"而不是"风格"：下面每一条都对应一类**已经发生过**的事故。
// 风格问题交给 lint；这里只拦"会让后面的人踩坑"的结构。
//
// 用法：
//   node scripts/gates/check_structure.mjs [--root <项目根>] [--json]
//
// 豁免：行尾写 `gate-ok: S9 第三方类型没给 d.ts（到期: 2026-12-31）`
//   必须带**到期日期**，否则本身算违规（S0）——否则豁免会变成永久债。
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

const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git', 'playwright-report', 'test-results']);
const EXTENSIONS = ['.vue', '.ts'];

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

const files = walk(SRC);
if (!files.length) {
  console.error(`[structure] ❌ ${SRC} 下没有扫到 .vue/.ts —— 门禁可能接错了目录（这本身就是事故）`);
  process.exit(2);
}

const violations = [];
const exemptions = [];
const rel = (file) => relative(ROOT, file).split('\\').join('/');
const at = (file, line, id, message) => violations.push({ file: rel(file), line, id, message });

/* S1 按类型平铺：views/ 与 pages/ 是"按文件类型"的旧结构，业务一多必然互相 import */
for (const dir of ['src/views', 'src/pages']) {
  if (existsSync(join(ROOT, dir))) {
    at(join(ROOT, dir), 1, 'S1', `存在 ${dir}/：请按业务域组织（src/features/<域>/pages/），否则跨域引用会失控`);
  }
}

for (const file of files) {
  let source;
  try {
    source = readFileSync(file, 'utf8');
  } catch {
    at(file, 1, 'S0', '文件读不出来（编码/权限？）');
    continue;
  }
  const lines = source.split(/\r?\n/);

  /* S4 单文件过长：>400 行基本等于"这一页有 3 件事"，先拆分再谈测试 */
  if (lines.length > 400) {
    at(file, 1, 'S4', `${lines.length} 行 > 400：拆页面壳 / 区块 / composable，而不是继续堆`);
  }

  if (file.endsWith('.vue')) {
    /* S2 必须是 <script setup lang="ts">：Options API + 无类型会让"改一个字段"变成全页试错 */
    const scriptIndex = lines.findIndex((line) => /<script\b/.test(line));
    const scriptTag = scriptIndex >= 0 ? lines[scriptIndex] : '';
    if (!/\bsetup\b/.test(scriptTag) || !/\blang=["']ts["']/.test(scriptTag)) {
      at(file, scriptIndex + 1 || 1, 'S2', '缺少 <script setup lang="ts">');
    }

    /* S3 页面必须显式声明组件名：keep-alive 的 include 匹配的是**组件名**，
       而 <script setup> 默认没有 name —— 缓存会静默失效（看起来"没报错但状态全丢"） */
    if (/\/features\/[^/]+\/pages\//.test(rel(file)) && !/defineOptions\(\s*\{[^}]*name\s*:/.test(source)) {
      at(file, 1, 'S3', '页面缺 defineOptions({ name })：keep-alive include 会匹配不上（静默失效）');
    }

    /* S5 v-html 是 XSS 入口：要么同文件有 sanitize，要么改用渲染函数 */
    if (/\bv-html\b/.test(source) && !/sanitize|DOMPurify/i.test(source)) {
      const index = lines.findIndex((line) => /\bv-html\b/.test(line));
      at(file, index + 1, 'S5', 'v-html 未见 sanitize：任何用户可控内容都会变成可执行脚本');
    }
  }

  /* S11 事件监听必须成对：加了不删 = 离开页面后回调仍在跑（内存泄漏 + 幽灵请求） */
  if (/addEventListener\(/.test(source) && !/removeEventListener\(/.test(source)) {
    const index = lines.findIndex((line) => /addEventListener\(/.test(line));
    at(file, index + 1, 'S11', 'addEventListener 未见 removeEventListener（必须在 onBeforeUnmount 解绑）');
  }

  lines.forEach((line, i) => {
    const lineNo = i + 1;
    const okIds = [...line.matchAll(/gate-ok:\s*(S\d+)/g)].map((m) => m[1]);
    if (okIds.length && !/到期[:：]\s*\d{4}-\d{2}-\d{2}/.test(line)) {
      at(file, lineNo, 'S0', '豁免必须写到到期日期（格式：到期: 2026-12-31），否则等于永久豁免');
    }
    const exempt = (id) => {
      if (!okIds.includes(id)) return false;
      exemptions.push({ file: rel(file), line: lineNo, id });
      return true;
    };

    /* S6 令牌不许落 Web Storage：localStorage 永不过期且任何同源脚本可读 */
    if (/(?:local|session)Storage\.setItem\(\s*['"`][^'"`]*token/i.test(line) && !exempt('S6')) {
      at(file, lineNo, 'S6', '令牌写入 Web Storage：改用 HttpOnly Cookie 或仅内存（见 auth-and-permission）');
    }

    /* S7 业务层禁裸 axios：绕过统一请求层就等于丢掉鉴权头、401 单飞、错误值化 */
    if (/\/features\//.test(rel(file)) && /from\s+['"]axios['"]/.test(line) && !exempt('S7')) {
      at(file, lineNo, 'S7', "features 内直接 import axios：请走 @/api/http");
    }

    /* S8 调试输出：会带进生产包，且经常顺手打印了不该打印的东西 */
    if (/console\.log\(/.test(line) && !exempt('S8')) {
      at(file, lineNo, 'S8', 'console.log 残留（用 console.warn/error，或交给监控 SDK）');
    }

    /* S9 显式 any：一处 any 会让整条调用链的类型检查失效 */
    if (/(?::\s*any\b|\bas\s+any\b|<any>)/.test(line) && !exempt('S9')) {
      at(file, lineNo, 'S9', '显式 any：请给真实类型，或用 unknown + 收窄');
    }

    /* S10 @ts-ignore 会把"错误"变成"沉默"，且下一版 TS 升级后无从发现 */
    if (/@ts-ignore\b/.test(line) && !exempt('S10')) {
      at(file, lineNo, 'S10', '禁用 @ts-ignore：改用 @ts-expect-error + 原因（它会在错误消失后自己报红）');
    }

    /* S12 window.location 硬跳：刷新整个 SPA，丢掉内存态，并且 base 路径容易写错 */
    if (/window\.location\.href\s*=/.test(line) && !exempt('S12')) {
      at(file, lineNo, 'S12', 'window.location.href 硬跳转：改用 router.push / router.replace');
    }
  });
}

const RULES = {
  S0: '豁免登记不完整',
  S1: '按类型平铺目录',
  S2: '缺少 script setup + TS',
  S3: '页面缺 defineOptions name',
  S4: '单文件过长',
  S5: 'v-html 无 sanitize',
  S6: '令牌写 Web Storage',
  S7: 'features 内裸 axios',
  S8: 'console.log 残留',
  S9: '显式 any',
  S10: '@ts-ignore',
  S11: '事件监听未解绑',
  S12: 'window.location 硬跳',
};

if (JSON_OUT) {
  console.log(JSON.stringify({ scanned: files.length, violations, exemptions, rules: RULES }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 结构红线：${violations.length} 处违规（扫描 ${files.length} 个文件）\n`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}  [${v.id}] ${v.message}`);
  }
  console.error('\n规则说明：S0 豁免到期 / S1 目录形状 / S2 TS 组件 / S3 缓存名 / S4 拆文件 / S5 XSS');
  console.error('          S6 令牌存储 / S7 统一请求 / S8 调试输出 / S9 any / S10 类型屏蔽 / S11 解绑 / S12 软跳转');
  console.error('\n如果你的场景确实要例外：行尾写 `gate-ok: S9 理由（到期: 2026-12-31）`，并同步更新规则文档。\n');
  process.exit(1);
}

console.log(`\n✅ 结构红线通过（扫描 ${files.length} 个文件，13 条规则）`);
if (exemptions.length) {
  console.log(`   已登记豁免 ${exemptions.length} 处（每条都带到期日期，到期必须重新评估）：`);
  for (const e of exemptions.slice(0, 10)) console.log(`   · ${e.file}:${e.line} ${e.id}`);
}
console.log('');
