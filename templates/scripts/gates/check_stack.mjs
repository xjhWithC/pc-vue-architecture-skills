#!/usr/bin/env node
// ============================================================================
// scripts/gates/check_stack.mjs — 技术栈基线（固定 Vue 3，不可协商）
//
// 为什么单列一条门禁：
//   "必须用 Vue 3"如果只写在文档里，半年后一定出现下面这些混入物——
//   · package.json 被某个脚手架改回 `vue@^2.6`（或装回 `vue-template-compiler`）
//   · 新同事照着旧博客写了 `new Vue({ el: '#app' })`、`beforeDestroy()`、`this.$set()`
//   · 引入 Vue 2 版组件库（element-ui）或 Vue CLI 工具链（vue-cli-service）
//   这些都能**跑起来**（部分场景下），所以代码评审很容易漏掉。
//
// 判定：C1–C3 版本主号；C4 禁用包；C5 禁用脚本；C6 源码里的 Vue 2 写法。
// 用法：node scripts/gates/check_stack.mjs [--root <项目根>] [--json]
//   退出码 0=符合 / 1=违规 / 2=读不到 package.json（不算通过）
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
const PKG_FILE = join(ROOT, 'package.json');
const JSON_OUT = has('--json');

if (!existsSync(PKG_FILE)) {
  console.error(`[stack] ❌ 找不到 ${PKG_FILE} —— 门禁接错目录，或这不是一个前端工程（不算通过）`);
  process.exit(2);
}

let pkg;
try {
  pkg = JSON.parse(readFileSync(PKG_FILE, 'utf8').replace(/^\uFEFF/, ''));
} catch (error) {
  console.error(`[stack] ❌ package.json 不是合法 JSON：${error.message}`);
  process.exit(2);
}

const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
const scripts = pkg.scripts || {};
const violations = [];
const rel = (file) => relative(ROOT, file).split('\\').join('/');
const at = (file, line, id, message) => violations.push({ file, line, id, message });

/** 取版本范围的主版本号（'^3.5.13' → 3；'>=3.4' → 3；'workspace:*' → NaN） */
function majorOf(range) {
  const match = /(\d+)/.exec(String(range ?? '').replace(/^[^\d]*/, ''));
  return match ? Number(match[1]) : Number.NaN;
}

/* C1 Vue 必须是 3.x */
if (!deps.vue) {
  at('package.json', 1, 'C1', '缺少 vue 依赖：本技能固定 Vue 3（≥3.4），不接受其他版本');
} else if (majorOf(deps.vue) !== 3) {
  at('package.json', 1, 'C1', `vue 版本是 "${deps.vue}"：必须是 3.x（本技能固定 Vue 3，不兼容 Vue 2）`);
}

/* C2 vue-router 必须是 4.x（3.x 是 Vue 2 的） */
if (deps['vue-router'] && majorOf(deps['vue-router']) !== 4) {
  at('package.json', 1, 'C2', `vue-router 版本是 "${deps['vue-router']}"：Vue 3 必须用 4.x`);
}

/* C3 状态库必须是 Pinia（2.x 或 3.x）；Vuex 4 允许存在但不推荐 */
if (!deps.pinia) {
  at('package.json', 1, 'C3', '缺少 pinia：Vue 3 官方推荐的状态库，本技能按 Pinia 组织（不引入 Vuex 作为主状态层）');
} else if (majorOf(deps.pinia) < 2) {
  at('package.json', 1, 'C3', `pinia 版本是 "${deps.pinia}"：需要 ≥2`);
}

/* C4 禁用 Vue 2 专属包 / 旧工具链 */
const FORBIDDEN = {
  'vue-template-compiler': 'Vue 2 专用模板编译器；Vue 3 用 @vue/compiler-sfc（已内置）',
  'element-ui': 'Vue 2 版 Element；Vue 3 用 element-plus',
  'vue-cli-service': 'Vue CLI 工具链；本技能固定 Vite 6',
  '@vue/cli-service': 'Vue CLI 工具链；本技能固定 Vite 6',
  'vue-server-renderer': 'Vue 2 的服务端渲染包',
};
for (const [name, why] of Object.entries(FORBIDDEN)) {
  if (deps[name]) at('package.json', 1, 'C4', `不允许依赖 ${name}：${why}`);
}
for (const name of Object.keys(deps)) {
  if (name.startsWith('@vue/cli-plugin-')) {
    at('package.json', 1, 'C4', `不允许依赖 ${name}：Vue CLI 插件属于旧工具链，本技能固定 Vite 6`);
  }
}
if (deps.vuex && majorOf(deps.vuex) < 4) {
  at('package.json', 1, 'C4', `vuex 版本是 "${deps.vuex}"：3.x 只服务 Vue 2；要用也必须 4.x，且不建议作为主状态层`);
}

/* C5 脚本里不许出现 Vue CLI */
for (const [name, command] of Object.entries(scripts)) {
  if (typeof command === 'string' && command.includes('vue-cli-service')) {
    at('package.json', 1, 'C5', `scripts.${name} 用了 vue-cli-service：改用 vite / vue-tsc`);
  }
}

/* C6 源码里不许出现 Vue 2 写法（能跑但不该存在，评审最容易漏） */
const SRC = join(ROOT, 'src');
const VUE2_PATTERNS = [
  [/\bnew\s+Vue\s*\(/, 'Vue 2 的 new Vue()：Vue 3 用 createApp()'],
  [/\bVue\.extend\s*\(/, 'Vue 2 的 Vue.extend()：Vue 3 用函数式组件 / defineComponent'],
  [/\bVue\.prototype\b/, 'Vue 2 的 Vue.prototype：Vue 3 用 app.config.globalProperties'],
  [/\bVue\.observable\s*\(/, 'Vue 2 的 Vue.observable()：Vue 3 用 reactive()'],
  [/\$set\s*\(/, 'Vue 2 的 this.$set()：Vue 3 的响应式不需要它'],
  [/\$delete\s*\(/, 'Vue 2 的 this.$delete()：Vue 3 直接 delete 即可（reactive 支持）'],
  [/\$scopedSlots\b/, 'Vue 2 的 $scopedSlots：Vue 3 统一为 $slots'],
  [/\$listeners\b/, 'Vue 2 的 $listeners：Vue 3 已移除，用 attrs + emits'],
  [/\bbeforeDestroy\b/, 'Vue 2 的 beforeDestroy：Vue 3 是 beforeUnmount'],
  [/\bdestroyed\b/, 'Vue 2 的 destroyed：Vue 3 是 unmounted'],
];

const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git', 'playwright-report', 'test-results']);
const EXTENSIONS = ['.vue', '.ts', '.js', '.mjs'];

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
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    // 允许用注释登记豁免，但必须带到期日期（与其他门禁一致）
    const exempt = /gate-ok:\s*C6/.test(line);
    if (exempt && !/到期[:：]\s*\d{4}-\d{2}-\d{2}/.test(line)) {
      at(rel(file), index + 1, 'C0', 'C6 豁免必须写到到期日期（格式：到期: 2026-12-31）');
      return;
    }
    if (exempt) return;
    for (const [pattern, message] of VUE2_PATTERNS) {
      if (pattern.test(line)) at(rel(file), index + 1, 'C6', message);
    }
  });
}

const RULES = {
  C0: '豁免登记不完整',
  C1: 'Vue 必须是 3.x',
  C2: 'vue-router 必须是 4.x',
  C3: '状态库必须是 Pinia ≥2',
  C4: '禁用 Vue 2 专属包 / 旧工具链',
  C5: '禁用 vue-cli-service 脚本',
  C6: '禁用 Vue 2 写法',
};

if (JSON_OUT) {
  console.log(JSON.stringify({ vue: deps.vue ?? null, scanned: files.length, violations, rules: RULES }, null, 2));
  process.exit(violations.length ? 1 : 0);
}

if (violations.length) {
  console.error(`\n❌ 技术栈基线：${violations.length} 处不符合「Vue 3」\n`);
  for (const item of violations) console.error(`  ${item.file}:${item.line}  [${item.id}] ${item.message}`);
  console.error('\n本技能不接受 Vue 2、Options API、Vue CLI、Element UI。');
  console.error('要迁移存量 Vue 2 工程：先升到 Vue 3 + <script setup> + Vite，再套本技能的门禁。\n');
  process.exit(1);
}

console.log(`\n✅ 技术栈基线通过：vue ${deps.vue} / vue-router ${deps['vue-router'] ?? '-'} / pinia ${deps.pinia}（扫描 ${files.length} 个源文件）`);
console.log('   固定 Vue 3：无 Vue 2 写法、无 Vue 2 专属包、无 Vue CLI。\n');
