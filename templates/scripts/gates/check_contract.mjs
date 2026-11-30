#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_contract.mjs — 接口契约漂移（零依赖）
//
// 背景：后台系统最大的返工源不是样式，是**后端字段变了前端不知道**。
// 理想做法是从 OpenAPI 生成类型（`pnpm exec openapi-typescript`），
// 但生成需要网络与依赖。本脚本做零依赖的那一半：**检测漂移**。
//
// 用法：
//   node scripts/gates/check_contract.mjs            # 有 openapi 就校验，没有则 exit 3
//   node scripts/gates/check_contract.mjs --update   # 重写 schema.d.ts 的 hash 头（人工确认后）
//
// 判定：
//   · 没有 openapi 文档 → exit 3（未接入，**不算通过**；check_all 会显示 ⏭）
//   · 有文档但没有 src/api/schema.d.ts → 失败
//   · schema.d.ts 顶部 `contract-sha256:` 与当前文档 hash 不一致 → 失败
//
// 为什么用 hash 而不是 diff：hash 能放进代码评审，diff 会淹没在生成物里。
// ============================================================================
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const argVal = (flag, fallback) => {
  const i = argv.indexOf(flag);
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  return fallback;
};

const ROOT = resolve(argVal('--root', process.cwd()));
const UPDATE = has('--update');
const JSON_OUT = has('--json');

if (!existsSync(ROOT) || !statSync(ROOT).isDirectory()) {
  console.error(`[contract] ❌ --root 不是目录：${ROOT}`);
  process.exit(2);
}

const OPENAPI_CANDIDATES = ['openapi.json', 'docs/openapi.json', 'api/openapi.json', 'openapi.yaml'];
const SCHEMA = join(ROOT, 'src', 'api', 'schema.d.ts');

const openapi = OPENAPI_CANDIDATES.map((path) => join(ROOT, path)).find((path) => existsSync(path));
if (!openapi) {
  if (JSON_OUT) console.log(JSON.stringify({ status: 'not-configured' }, null, 2));
  else {
    console.log('[contract] ⏭ 未接入接口契约（找不到 openapi.json）—— 跳过，**不算通过**');
    console.log('           接入方式：把后端 openapi.json 放到仓库根，pnpm exec openapi-typescript openapi.json -o src/api/schema.d.ts');
  }
  process.exit(3);
}

const hash = createHash('sha256').update(readFileSync(openapi)).digest('hex');
const relOpenapi = relative(ROOT, openapi).split('\\').join('/');

if (!existsSync(SCHEMA)) {
  console.error(`[contract] ❌ 有 ${relOpenapi} 但没有 src/api/schema.d.ts：契约没有生成物，前端无法被类型约束`);
  process.exit(1);
}

const schema = readFileSync(SCHEMA, 'utf8');
const current = /contract-sha256:\s*([a-f0-9]{64})/.exec(schema)?.[1] ?? '';

if (UPDATE) {
  const header = `// contract-sha256: ${hash}\n// contract-source: ${relOpenapi}\n// 由 openapi-typescript 生成；不要手改。改契约请重新生成并提交本文件。\n`;
  const body = schema.replace(/^\/\/[^\n]*\n/gm, '');
  writeFileSync(SCHEMA, header + body, 'utf8');
  console.log(`[contract] ✅ 已更新契约 hash：${hash.slice(0, 12)}…（来源 ${relOpenapi}）`);
  process.exit(0);
}

if (!current) {
  console.error('[contract] ❌ src/api/schema.d.ts 缺少 contract-sha256 头：无法判断生成物是否过期');
  console.error('           处置：node scripts/gates/check_contract.mjs --update');
  process.exit(1);
}

if (current !== hash) {
  console.error(`[contract] ❌ 契约漂移：文档 hash ${hash.slice(0, 12)}… ≠ 生成物 ${current.slice(0, 12)}…`);
  console.error(`           处置：重新生成 src/api/schema.d.ts（来源 ${relOpenapi}），确认字段变更后再 --update`);
  process.exit(1);
}

console.log(`\n✅ 接口契约一致（${relOpenapi} → src/api/schema.d.ts，sha256 ${hash.slice(0, 12)}…）\n`);
