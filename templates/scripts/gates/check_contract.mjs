#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_contract.mjs — 接口契约漂移（零依赖）
//
// 背景：后台系统最大的返工源不是样式，是**后端字段变了前端不知道**。
// 理想做法是从 OpenAPI 生成类型（`pnpm exec openapi-typescript`），
// 但生成需要网络与依赖。本脚本做零依赖的那一半：**检测漂移**。
//
// 用法：
//   node scripts/gates/check_contract.mjs                  # 有 openapi 就校验，没有则 exit 3
//   node scripts/gates/check_contract.mjs --update --from <新生成的 schema.d.ts>
//
// 判定：
//   · 没有 openapi 文档 → exit 3（未接入，**不算通过**；check_all 会显示 ⏭）
//   · 有文档但没有 src/api/schema.d.ts → 失败
//   · schema.d.ts 顶部 `contract-sha256:` 与当前文档 hash 不一致 → 失败
//
// 【为什么 --update 必须带 --from】以前它只改 hash 头，等于把"契约漂移"变成一个过闸按钮：
//   后端加必填字段后谁跑一次 --update 就绿，而 schema.d.ts 仍是旧字段（编译无感、运行时 undefined）。
//   现在它只接受一份**重新生成出来的文件**作为证据，把"改数字"变成"采纳新产物"。
//
// 为什么用 hash 而不是 diff：hash 能放进代码评审，diff 会淹没在生成物里。
// ============================================================================
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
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

/* 只剥掉**本脚本自己写的**那几行头，不再用 /^\/\/[^\n]*\n/gm 把全文注释一起删掉。 */
const HEADER_PREFIXES = ['// contract-sha256:', '// contract-source:', '// 由 openapi-typescript 生成'];
function stripKnownHeader(text) {
  const lines = text.replace(/^\uFEFF/, '').split('\n');
  let i = 0;
  while (i < lines.length && HEADER_PREFIXES.some((p) => lines[i].startsWith(p))) i++;
  while (i < lines.length && lines[i].trim() === '') i++;
  return lines.slice(i).join('\n');
}
const buildHeader = () => [
  `// contract-sha256: ${hash}`,
  `// contract-source: ${relOpenapi}`,
  '// 由 openapi-typescript 生成；不要手改。改契约请重新生成并用 --update --from 采纳。',
  '',
].join('\n');

const REGENERATE_HINT =
  `  先重新生成：pnpm exec openapi-typescript ${relOpenapi} -o src/api/schema.d.ts.new\n`
  + '  确认字段变更无误后：node scripts/gates/check_contract.mjs --update --from src/api/schema.d.ts.new';

if (!existsSync(SCHEMA)) {
  console.error(`[contract] ❌ 有 ${relOpenapi} 但没有 src/api/schema.d.ts：契约没有生成物，前端无法被类型约束`);
  console.error(REGENERATE_HINT);
  process.exit(1);
}

const schema = readFileSync(SCHEMA, 'utf8');
const current = /contract-sha256:\s*([a-f0-9]{64})/.exec(schema)?.[1] ?? '';

if (UPDATE) {
  const fromArg = argVal('--from');
  if (!fromArg) {
    console.error('[contract] ❌ --update 必须带 --from <重新生成的文件>：不接受只改 hash 头的"过闸"操作。');
    console.error(REGENERATE_HINT);
    process.exit(2);
  }
  const from = resolve(fromArg);
  if (from === resolve(SCHEMA)) {
    console.error('[contract] ❌ --from 不能指向 src/api/schema.d.ts 本身：那等于没重新生成。');
    console.error(REGENERATE_HINT);
    process.exit(2);
  }
  if (!existsSync(from)) {
    console.error(`[contract] ❌ --from 指向的文件不存在：${from}`);
    console.error(REGENERATE_HINT);
    process.exit(2);
  }
  const fresh = readFileSync(from, 'utf8');
  if (!fresh.trim()) {
    console.error(`[contract] ❌ --from 指向的文件是空的：${from}`);
    process.exit(2);
  }
  const body = stripKnownHeader(fresh);
  if (!body.trim()) {
    console.error('[contract] ❌ 剥掉头之后正文为空：这不像 openapi-typescript 的产物，拒绝采纳。');
    process.exit(2);
  }
  if (body === stripKnownHeader(schema)) {
    console.log('[contract] ⚠️  新产物正文与现有 schema.d.ts 完全一致：本次只更新了 hash 头。');
    console.log('           若文档确实只是改了描述/示例，这没问题；若是字段变了，说明生成没成功。');
  }
  writeFileSync(SCHEMA, buildHeader() + body, 'utf8');
  try {
    if (from !== resolve(SCHEMA)) unlinkSync(from);
  } catch {
    /* 删不掉临时文件不影响结果，留给人手动清理 */
  }
  console.log(`[contract] ✅ 已采纳新生成物：${hash.slice(0, 12)}…（来源 ${relOpenapi}）`);
  process.exit(0);
}

if (!current) {
  console.error('[contract] ❌ src/api/schema.d.ts 缺少 contract-sha256 头：无法判断生成物是否过期');
  console.error(REGENERATE_HINT);
  process.exit(1);
}

if (current !== hash) {
  console.error(`[contract] ❌ 契约漂移：文档 hash ${hash.slice(0, 12)}… ≠ 生成物 ${current.slice(0, 12)}…`);
  console.error('           处置：按下面的步骤重新生成并采纳（不要只改 hash 头）。');
  console.error(REGENERATE_HINT);
  process.exit(1);
}

console.log(`\n✅ 接口契约一致（${relOpenapi} → src/api/schema.d.ts，sha256 ${hash.slice(0, 12)}…）\n`);
