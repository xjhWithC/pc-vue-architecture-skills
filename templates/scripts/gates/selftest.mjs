#!/usr/bin/env node
// ============================================================================
// scripts/gates/selftest.mjs — 判据自证（门禁自己也要被门禁测）
//
// 为什么必须有它：一条"永远通过"的门禁看起来和真门禁一模一样，直到出事那天。
// 尤其在 AI 参与改代码的场景里，"为了让检查通过而改检查"是最省力的作弊路径。
//
// 做法：给每条门禁两组**人造夹具**——
//   阴性对照（clean）：必须 exit 0，否则门禁在误伤，团队会把它关掉；
//   阳性对照（dirty）：必须 exit 1，且报出预期的规则号，否则它是空转的。
// 另加一条：空目录必须 exit 2（"扫到 0 个文件"绝不许当成通过）。
//
// 用法：node scripts/gates/selftest.mjs [--json]
// ============================================================================
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GATES = dirname(fileURLToPath(import.meta.url));
const TMP = mkdtempSync(join(os.tmpdir(), 'pc-gates-selftest-'));
const JSON_OUT = process.argv.includes('--json');

function writeFixture(name, files) {
  const root = join(TMP, name);
  for (const [rel, content] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, 'utf8');
  }
  return root;
}

function runGate(gate, root) {
  try {
    const stdout = execFileSync(process.execPath, [join(GATES, gate), '--root', root], {
      encoding: 'utf8',
      timeout: 30_000,
      // 显式 pipe stderr：默认会转发到父进程，夹具的"故意报错"会污染自证输出
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out: stdout };
  } catch (error) {
    return { code: typeof error.status === 'number' ? error.status : 1, out: `${error.stdout ?? ''}${error.stderr ?? ''}` };
  }
}

const GOOD_PAGE = `<script setup lang="ts">
defineOptions({ name: 'Home' });
const title = 'ok';
</script>

<template>
  <h1>{{ title }}</h1>
</template>
`;

const BAD_PAGE = `<script setup>
console.log('debug');
</script>

<template>
  <div>bad</div>
</template>
`;

const GOOD_ROUTES = `import type { RouteRecordRaw } from 'vue-router';
import { PERMS } from '@/api/permissions';

export const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'Login', component: () => import('@/features/demo/pages/LoginPage.vue') },
  {
    path: '/home',
    name: 'Home',
    component: () => import('@/features/demo/pages/HomePage.vue'),
    meta: { perm: PERMS.demoRead, keepAlive: true },
  },
];

export const fallbackRoute: RouteRecordRaw = {
  path: '/:pathMatch(.*)*',
  name: 'NotFound',
  component: () => import('@/features/demo/pages/NotFoundPage.vue'),
};
`;

const BAD_ROUTES = `import type { RouteRecordRaw } from 'vue-router';
import { PERMS } from '@/api/permissions';

export const routes: RouteRecordRaw[] = [
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/features/demo/pages/NotFoundPage.vue'),
  },
  {
    path: '/home',
    name: 'Home',
    component: () => import('@/features/demo/pages/HomePage.vue'),
    meta: { perm: PERMS.notExist, keepAlive: true },
  },
];
`;

const GOOD_GUARDS = `import type { Router } from 'vue-router';

export function setupGuards(router: Router): void {
  router.beforeEach(async (to) => {
    if (!to.meta.title) return true;
    return { path: to.fullPath, replace: true };
  });
}
`;

const PERMS_FILE = `export const PERMS = {
  demoRead: 'demo:read',
} as const;
`;

const SESSION_FILE = `export function installRoutes(router: { addRoute: (parent: string, route: unknown) => void }): void {
  router.addRoute('AppShell', {});
}
`;

/* 元门禁的夹具需要一份"完整的工程骨架"：把它自己的门禁目录复制过去，
   再补 README / ADR / 业务域规格 / 配置文件。这样测的是真实文件，不是假字符串。 */
const GATE_NAMES = readdirSync(GATES).filter((name) => /^check_.*\.mjs$/.test(name));
const META_README = `# 门禁表\n\n${GATE_NAMES.map((name) => `- scripts/gates/${name}`).join('\n')}\n`;
const META_ADR = `# ADR-0001\n\n## 背景\n\n需要固定技术栈。\n\n## 决定\n\n用 Vue 3。\n\n## 失效条件\n\nVue 4 进入 LTS 后重评。\n`;
const META_FEATURE = `# demo\n\n## 路由\n\n/home\n\n## 权限\n\ndemo:read\n\n## 验收\n\n- 能打开\n`;

const CASES = [
  {
    gate: 'check_stack.mjs',
    title: '技术栈基线',
    clean: {
      'package.json': JSON.stringify({
        dependencies: { vue: '^3.5.13', 'vue-router': '^4.5.0', pinia: '^2.3.0' },
        devDependencies: { vite: '^6.0.5', typescript: '~5.7.2' },
      }),
      'src/App.vue': GOOD_PAGE,
    },
    dirty: {
      'package.json': JSON.stringify({
        dependencies: { vue: '^2.6.14', 'vue-template-compiler': '^2.6.14', 'vue-router': '^3.5.1', vuex: '^3.6.2' },
      }),
      'src/main.js': "import Vue from 'vue';\nnew Vue({ el: '#app' });\n",
    },
    expect: 'C1',
  },
  {
    gate: 'check_structure.mjs',
    title: '结构红线',
    clean: {
      'src/features/demo/pages/HomePage.vue': GOOD_PAGE,
      'src/shared/utils/ok.ts': 'export const ok = 1;\n',
    },
    dirty: {
      'src/features/demo/pages/HomePage.vue': BAD_PAGE,
    },
    expect: 'S2',
  },
  {
    gate: 'check_deps.mjs',
    title: '架构依赖',
    clean: {
      'src/api/base.ts': 'export const base = 1;\n',
      'src/api/use.ts': "import { base } from './base';\n\nexport const value = base;\n",
      'src/features/demo/pages/HomePage.vue': `${GOOD_PAGE}\n`,
    },
    dirty: {
      'src/api/a.ts': "import { b } from './b';\n\nexport const a = b;\n",
      'src/api/b.ts': "import { a } from './a';\n\nexport const b = a;\n",
    },
    expect: 'D1',
  },
  {
    gate: 'check_tokens.mjs',
    title: 'token 棘轮',
    clean: {
      'src/theme/tokens.css': ':root { --color-brand: #1677ff; }\n',
      'src/App.vue': '<template><div class="a">ok</div></template>\n\n<style scoped>\n.a {\n  color: var(--color-brand);\n}\n</style>\n',
    },
    dirty: {
      'src/theme/tokens.css': ':root { --color-brand: #1677ff; }\n',
      'src/features/demo/pages/Bad.vue':
        '<template><div class="a">bad</div></template>\n\n<style scoped>\n.a {\n  color: #ff0000;\n  padding: 4px;\n}\n</style>\n',
    },
    expect: 'rawHexColor',
  },
  {
    gate: 'check_a11y.mjs',
    title: '无障碍红线',
    clean: {
      'src/App.vue':
        '<template>\n  <button type="button">ok</button>\n  <img alt="" src="/logo.png" />\n</template>\n\n<style scoped>\n.a:focus-visible {\n  outline: var(--ring) solid var(--color-brand);\n}\n</style>\n',
    },
    dirty: {
      'src/App.vue':
        '<template>\n  <div @click="go">点我</div>\n  <button>缺少 type</button>\n</template>\n\n<style scoped>\n.a {\n  outline: none;\n}\n</style>\n',
    },
    expect: 'A1',
  },
  {
    gate: 'check_routes.mjs',
    title: '路由与权限',
    clean: {
      'src/router/routes.ts': GOOD_ROUTES,
      'src/router/guards.ts': GOOD_GUARDS,
      'src/api/permissions.ts': PERMS_FILE,
      'src/stores/session.ts': SESSION_FILE,
      'src/features/demo/pages/LoginPage.vue': "<script setup lang=\"ts\">\ndefineOptions({ name: 'Login' });\n</script>\n",
      'src/features/demo/pages/HomePage.vue': GOOD_PAGE,
      'src/features/demo/pages/NotFoundPage.vue':
        "<script setup lang=\"ts\">\ndefineOptions({ name: 'NotFound' });\n</script>\n",
    },
    dirty: {
      'src/router/routes.ts': BAD_ROUTES,
      'src/router/guards.ts': GOOD_GUARDS,
      'src/api/permissions.ts': PERMS_FILE,
      'src/stores/session.ts': SESSION_FILE,
      'src/features/demo/pages/HomePage.vue': GOOD_PAGE,
      'src/features/demo/pages/NotFoundPage.vue':
        "<script setup lang=\"ts\">\ndefineOptions({ name: 'NotFound' });\n</script>\n",
    },
    expect: 'R3',
  },
  {
    gate: 'check_contract.mjs',
    title: '契约漂移',
    clean: {},
    dirty: {},
    expect: '契约漂移',
    contract: true,
  },
  {
    gate: 'check_meta.mjs',
    title: '元门禁',
    clean: {
      'architecture.config.json': JSON.stringify({ tier: 'm' }),
      'README.md': META_README,
      'docs/adr/0001-demo.md': META_ADR,
      'src/features/demo/README.md': META_FEATURE,
    },
    dirty: {
      'architecture.config.json': JSON.stringify({ tier: 'm' }),
      'README.md': META_README,
      'docs/adr/0001-demo.md': '# ADR-0001\n\n## 背景\n\n缺失效条件。\n',
      'src/features/demo/README.md': META_FEATURE,
    },
    expect: 'M4',
    copyGates: true,
  },
];

/* 契约用例要算真实 hash，所以单独构造夹具 */
function contractFixtures() {
  const openapi = JSON.stringify({ openapi: '3.0.0', paths: { '/a': {} } });
  const hash = createHash('sha256').update(openapi).digest('hex');
  return {
    clean: {
      'openapi.json': openapi,
      'src/api/schema.d.ts': `// contract-sha256: ${hash}\n// contract-source: openapi.json\nexport type A = string;\n`,
    },
    dirty: {
      'openapi.json': JSON.stringify({ openapi: '3.0.0', paths: { '/a': {}, '/b': {} } }),
      'src/api/schema.d.ts': `// contract-sha256: ${hash}\n// contract-source: openapi.json\nexport type A = string;\n`,
    },
  };
}

const results = [];
let failures = 0;

for (const testCase of CASES) {
  const fixtures = testCase.contract ? contractFixtures() : { clean: testCase.clean, dirty: testCase.dirty };
  const cleanRoot = writeFixture(`${testCase.gate}-clean`, fixtures.clean);
  const dirtyRoot = writeFixture(`${testCase.gate}-dirty`, fixtures.dirty);
  if (testCase.copyGates) {
    for (const root of [cleanRoot, dirtyRoot]) {
      cpSync(GATES, join(root, 'scripts', 'gates'), { recursive: true });
    }
  }

  const clean = runGate(testCase.gate, cleanRoot);
  const dirty = runGate(testCase.gate, dirtyRoot);

  const cleanOk = clean.code === 0;
  const dirtyOk = dirty.code === 1;
  const reported = dirty.out.includes(testCase.expect);

  if (!cleanOk || !dirtyOk || !reported) failures += 1;
  results.push({
    gate: testCase.gate,
    title: testCase.title,
    cleanOk,
    dirtyOk,
    reported,
    expect: testCase.expect,
    dirtyOut: dirty.out.split('\n').filter(Boolean).slice(0, 3).join(' | '),
    cleanOut: clean.out.split('\n').filter(Boolean).slice(0, 2).join(' | '),
  });
}

/* 空目录必须 exit 2：防止"扫到 0 个文件 = 通过"这类空转 */
const emptyRoot = writeFixture('empty', { 'docs/readme.txt': 'no src here\n' });
const emptyChecks = ['check_stack.mjs', 'check_deps.mjs', 'check_structure.mjs', 'check_tokens.mjs', 'check_a11y.mjs'].map(
  (gate) => {
    const result = runGate(gate, emptyRoot);
    const ok = result.code === 2;
    if (!ok) failures += 1;
    return { gate, code: result.code, ok };
  },
);

rmSync(TMP, { recursive: true, force: true });

if (JSON_OUT) {
  console.log(JSON.stringify({ results, emptyChecks, failures }, null, 2));
  process.exit(failures ? 1 : 0);
}

console.log('\n判据自证（每条门禁都要能被"写坏"弄红，也要能对"干净代码"放行）\n');
for (const result of results) {
  const icon = result.cleanOk && result.dirtyOk && result.reported ? '✅' : '❌';
  console.log(`${icon} ${result.title}：阴性(应绿)=${result.cleanOk ? '绿' : '红'}  阳性(应红)=${result.dirtyOk ? '红' : '绿'}`);
  if (!result.cleanOk && result.cleanOut) console.log(`   ⚠ 阴性被误伤：${result.cleanOut}`);
  if (!result.reported) console.log(`   ⚠ 阳性未报出预期规则 ${result.expect}；实际输出：${result.dirtyOut}`);
}

console.log('\n空目录（扫到 0 个文件）必须 exit 2，不能当通过：');
for (const check of emptyChecks) {
  console.log(`  ${check.ok ? '✅' : '❌'} ${check.gate.padEnd(22)} 退出码 ${check.code}`);
}

if (failures) {
  console.error(`\n❌ 判据自证失败：${failures} 项不符合预期。`);
  console.error('   最常见原因：门禁被改宽了（永远绿），或规则号被删了（报不出预期）。');
  console.error('   修门禁，不要修夹具——夹具是"故意写坏的代码"，它必须红。\n');
  process.exit(1);
}

console.log(`\n✅ 判据自证通过：${CASES.length} 条门禁各有阴性/阳性对照，空目录不被误判为通过`);
console.log('   这说明这些门禁**有能力变红**，不是摆设。\n');
