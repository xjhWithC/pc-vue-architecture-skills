#!/usr/bin/env node
// ============================================================================
// scripts/gates/explain.mjs — 规则说明书（让"红"能被理解，而不是被绕过）
//
// 为什么需要它：门禁只报"违规"，使用者最常见的反应是加 ignore 或关掉门禁。
// 这条命令把每条规则翻成三句话：为什么存在 / 怎么改 / 去哪读全文。
//
// 用法：
//   node scripts/gates/explain.mjs S3
//   node scripts/gates/explain.mjs D1 R5 C1
//   node scripts/gates/explain.mjs --all
// ============================================================================
const RULES = {
  C1: ['Vue 必须是 3.x', '技术栈固定 Vue 3；Vue 2 会架空类型、门禁与组合式复用', '升级到 Vue 3 后再套其余规则', 'references/architecture.md'],
  C2: ['vue-router 必须是 4.x', '3.x 只服务 Vue 2，API 与守卫语义不同', '升级 vue-router 到 4.x 并改守卫写法', 'references/architecture.md'],
  C3: ['状态库必须是 Pinia ≥2', 'store 的组织方式决定了跨页状态是否可测', '用 defineStore + setup 写法', 'references/architecture.md'],
  C4: ['禁用 Vue 2 专属包', 'vue-template-compiler / element-ui / Vue CLI 会把构建链拉回 Vue 2', '换 @vue/compiler-sfc / element-plus / Vite', 'references/architecture.md'],
  C5: ['禁用 vue-cli-service', '本技能固定 Vite 6；两套构建链会产出不同结果', '改 scripts 为 vite / vue-tsc', 'references/deploy.md'],
  C6: ['禁用 Vue 2 写法', 'new Vue / $set / beforeDestroy 在 Vue 3 里不生效或语义变了', '改 createApp / 直接赋值 / beforeUnmount', 'references/pitfalls.md'],
  S1: ['禁止按类型平铺目录', 'views/ 与 pages/ 会让业务一多就跨目录互相 import', '按业务域组织 src/features/<域>', 'references/architecture.md'],
  S2: ['必须是 script setup + TS', 'Options API 与无类型让"改一个字段"变成全页试错', '改 <script setup lang="ts">', 'references/architecture.md'],
  S3: ['页面必须声明组件名', 'keep-alive 的 include 匹配组件名，缺了会静默失效', 'defineOptions({ name: 与路由 name 一致 })', 'references/pc-shell.md'],
  S4: ['单文件不要过长', '超过 400 行通常说明这一页有 3 件事', '拆页面壳 / 区块 / composable', 'references/architecture.md'],
  S5: ['v-html 必须有 sanitize', '否则任何用户可控内容都会变成可执行脚本', '用 DOMPurify 或改渲染方式', 'references/auth-and-permission.md'],
  S6: ['令牌禁入 Web Storage', 'localStorage 永不过期且任何同源脚本可读', 'HttpOnly Cookie 或仅内存 + sessionStorage', 'references/auth-and-permission.md'],
  S7: ['features 内禁裸 axios', '绕过统一请求层就丢了鉴权头、401 单飞、错误值化', '改 import @/api/http', 'references/auth-and-permission.md'],
  S8: ['禁 console.log', '会带进生产包，且常顺手打印不该打印的东西', '用 console.warn/error 或监控 SDK', 'references/operations.md'],
  S9: ['禁显式 any', '一处 any 会让整条调用链的类型检查失效', '给真实类型，或 unknown + 收窄', 'references/architecture.md'],
  S10: ['禁用 @ts-ignore', '它会把错误变成沉默，升级 TS 后无从发现', '改 @ts-expect-error + 原因', 'references/architecture.md'],
  S11: ['事件监听必须解绑', '加了不删 = 离开页面后回调仍在跑', 'removeEventListener 放 onBeforeUnmount', 'references/pc-shell.md'],
  S12: ['禁 window.location 硬跳', '整页刷新会丢 SPA 状态，且 base 容易写错', '用 router.push / replace', 'references/auth-and-permission.md'],
  A1: ['焦点环不可删', '键盘用户会完全不知道焦点在哪', ':focus-visible 加 2px 焦点环', 'references/tokens.md'],
  A2: ['可点击 div 要可键盘到达', 'Tab 键到不了的元素等于不可用', '换 <button> 或加 role + tabindex', 'references/tokens.md'],
  A3: ['img 必须有 alt', '读屏用户与图片加载失败时都靠它', '装饰图写 alt=""', 'references/tokens.md'],
  A4: ['禁止正数 tabindex', '会打乱全局 Tab 顺序', '用 0 或 -1', 'references/tokens.md'],
  A5: ['button 必须有 type', '表单里默认 submit，回车就悄悄提交', 'type="button" 或 "submit"', 'references/forms.md'],
  R1: ['路由必须有 name', 'name 缺失会让缓存、跳转、面包屑全部退化', '补 name 且全局唯一', 'references/pc-shell.md'],
  R2: ['路由 name 禁止重复', '重名会让 keep-alive 缓存串页', '改成唯一 name', 'references/pc-shell.md'],
  R3: ['兜底路由必须最后', '写在中间会被当成"兜底优先"复制走', '把 catch-all 放到最后', 'references/auth-and-permission.md'],
  R4: ['权限码必须存在', '引用不存在的码 = 永久 403，且没人知道为什么', '在 api/permissions.ts 里补码', 'references/auth-and-permission.md'],
  R5: ['keepAlive 组件名必须匹配', '不匹配则缓存静默失效（不报错，但状态全丢）', 'defineOptions name = 路由 name', 'references/pc-shell.md'],
  R6: ['注册动态路由后必须重解析', '否则刷新深链会先闪一次 404', 'return { path: to.fullPath, replace: true }', 'references/auth-and-permission.md'],
  R7: ['动态路由必须挂到布局壳', '否则业务页没有侧栏/顶栏', "router.addRoute('AppShell', route)", 'references/pc-shell.md'],
  D1: ['禁止循环依赖', '环会让"能不能单独编译/测试"永久不可判定', '抽出共享模块，或改依赖注入', 'references/architecture.md'],
  D2: ['禁止反向依赖', '下层 import 上层会让分层名存实亡', '把共用逻辑下沉到 shared/api', 'references/architecture.md'],
  D3: ['跨域只能引用出口', '直接引用内部文件会让两个域绑死', '在域内建 index.ts 暴露对外 API', 'references/architecture.md'],
  D4: ['装配层不得直接 import 页面', '页面必须经 router 懒加载，否则首屏全量加载', '把页面注册进路由表', 'references/architecture.md'],
  D5: ['下层禁 import 路由实例', '会形成反向依赖；需要数据请用 router/routes.ts', '把路由数据与实例分开', 'references/architecture.md'],
  M0: ['必须有架构配置', 'tier 决定门禁强度，没有档位就无法判断"该不该上重架构"', '写 architecture.config.json', 'references/workflow.md'],
  M1: ['门禁必须有自证', '不会红的门禁等于不存在', '加进 selftest 的 CASES（阳性+阴性）', 'references/testing.md'],
  M2: ['门禁必须接进收尾入口', '没接线的门禁从来没跑过', '在 check_all 里加一行', 'references/testing.md'],
  M3: ['门禁必须登记', '没登记的门禁，新人不知道它存在', '写进 README 门禁表', 'references/testing.md'],
  M4: ['ADR 必须完整', '没有"失效条件"的决策会变成永久教条', '补背景/决定/失效条件', 'references/decisions.md'],
  M5: ['业务域必须有规格', '模块规格是架构的输入，不是事后补的文档', '补路由/权限/验收三段', 'references/decisions.md'],
  T1: ['体积超预算', '首屏变大不会有人报 bug，只是慢慢变慢', '先查依赖与懒加载，再谈调预算', 'references/performance.md'],
};

const alias = new Map();
for (const [id, value] of Object.entries(RULES)) alias.set(id.toUpperCase(), { id, value });

const args = process.argv.slice(2).filter((item) => !item.startsWith('--'));

if (process.argv.includes('--all')) {
  for (const [id, [title, why, fix, doc]] of Object.entries(RULES)) {
    console.log(`${id}  ${title}\n    为什么：${why}\n    怎么改：${fix}\n    全文：${doc}\n`);
  }
  process.exit(0);
}

if (!args.length) {
  console.error('用法: node scripts/gates/explain.mjs <规则号…> | --all');
  console.error(`可用规则号：${Object.keys(RULES).join(' ')}`);
  process.exit(2);
}

let unknown = 0;
for (const arg of args) {
  const hit = alias.get(arg.toUpperCase());
  if (!hit) {
    console.error(`未知规则号：${arg}`);
    unknown += 1;
    continue;
  }
  const [title, why, fix, doc] = hit.value;
  console.log(`\n${hit.id} · ${title}`);
  console.log(`  为什么：${why}`);
  console.log(`  怎么改：${fix}`);
  console.log(`  全文  ：${doc}`);
}

process.exit(unknown ? 2 : 0);
