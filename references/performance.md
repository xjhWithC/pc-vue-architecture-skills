# 性能（预算 / 首屏 / 包体 / 运行时 / 内存）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：首屏慢、切页卡、内存涨、包体突然变大。

## 目录

- **1. 预算（先定数字，再谈优化）**
- **2. 首屏：关键路径与请求瀑布**
- **3. 包体：懒加载 / 拆包 / 按需**
- **4. 运行时：响应式与大表格**
- **5. 内存：四类泄漏与处置**
- **6. 交互响应：防抖 / 虚拟化 / Worker**
- **7. 重型依赖（图表 / 富文本 / 导出）**
- **8. 度量：怎么知道真的变快了**
- **9. 三个排查流程**
- **10. 判据清单**

---

## 1. 预算（先定数字，再谈优化）

| 指标 | 建议预算（PC 中后台，gzip） | 说明 |
|------|---------------------------|------|
| 首屏 JS（含框架与 UI 库） | ≤400 KB | 内网 10MB/s 也要 0.5–1s 解析 |
| 首屏 CSS | ≤120 KB | UI 库全量 CSS 通常 60–90 KB |
| 首屏请求数 | ≤30 | 每个请求都有 RTT 成本 |
| 首屏可交互（内网） | ≤2.5s | 常温机器，1366×768 |
| 路由切换 | ≤300ms | 超了用户会觉得"点了没反应" |
| 单表渲染（200 行 × 10 列） | ≤150ms | 超过就考虑虚拟滚动 |
| 包体总量（JS gzip） | ≤1.6 MB | 见 `check_bundle.mjs` 的预算文件 |

**预算必须写成文件**（`bundle_budget.json`）+ 门禁（`check_bundle.mjs`）。
写在文档里没人看；写成门禁才会在超的时候红。

> 超预算时的正确顺序：**① 先查是不是误引入了整个库 → ② 改懒加载 → ③ 才谈调预算**。
> 直接调预算等于把门禁关掉，下次会涨得更多。

---

## 2. 首屏：关键路径与请求瀑布

**首屏慢的四个主要原因**（按出现频率）：

1. **串行请求**：先拉用户信息，再拉菜单，再拉列表 —— 三个 RTT 串起来。
   → 用户信息与菜单一起拉（或后端合成一个 `/bootstrap` 接口）。
2. **同步引入大依赖**：图表库/富文本/CSS 框架全量进主 chunk。
   → 动态 `import()`，只在真正用到时加载。
3. **骨架缺失**：白屏 2 秒，用户以为坏了。
   → 外壳先渲染（侧栏 + 顶栏 + 骨架），数据到了再填。
4. **字体阻塞**：自定义字体阻塞首屏文本渲染。
   → `font-display: swap`，或正文用系统字体（推荐）。

**首屏必须做到的三件事**：

```ts
// ① 先挂载外壳，再加载数据（不要 await 所有数据才 mount）
await router.isReady();
app.mount('#app');

// ② 路由级懒加载：每个页面一个 chunk
{ path: 'orders', component: () => import('@/features/order/pages/OrderListPage.vue') }

// ③ 并行：能并行的请求用 Promise.all，不要 await 串行
const [profile, menus] = await Promise.all([fetchProfile(), fetchMenus()]);
```

---

## 3. 包体：懒加载 / 拆包 / 按需

**拆包策略**（Vite / Rollup）：

```ts
build: {
  rollupOptions: {
    output: {
      manualChunks: {
        'vendor-vue': ['vue', 'vue-router', 'pinia'], // 极少变 → 长缓存
        'vendor-element': ['element-plus'],           // 变但比业务少
      },
    },
  },
}
```

**四条纪律**：

1. **框架与业务分开**：业务每周变，框架不变，混在一起会让用户每次发版都重下 300KB。
2. **不要过度拆包**：拆成 30 个 chunk 会让请求数爆炸（HTTP/2 也有并发与优先级成本）。8–15 个合适。
3. **UI 库按需**：`unplugin-vue-components` + resolver，或至少确认 `manualChunks` 把整个库单独拆出并可长缓存。
4. **依赖体检**：同一个库出现两个大版本（`lodash` 4 与 5、`dayjs` 两份）会让体积翻倍 ——
   `pnpm why <pkg>` 查清是谁带进来的。

**"我明明只用了 3 个组件，为什么 300KB"**：因为全量引入了整个库。
判据：`dist/assets/vendor-element-*.js` 的 gzip 是否 >200KB；是就上按需引入。

---

## 4. 运行时：响应式与大表格

| 问题 | 原因 | 改法 |
|------|------|------|
| 大数组变慢 | `reactive` 深度代理 5,000 行数据 | 用 `shallowRef` 存大数组；只对需要变化的字段建响应式 |
| 输入卡顿 | 每次输入都触发全表计算 | 输入用 `v-model.lazy` 或 debounce；派生值用 `computed` 而不是 `watch` 里改状态 |
| 列表重渲染 | `:key` 用 index | 用稳定 id；否则插入一行会导致整表重渲染 |
| 深层 watch 卡 | `watch(obj, ..., { deep: true })` 遍历大对象 | 只 watch 具体字段；或用 `watchEffect` + 显式依赖 |
| 表格滚动掉帧 | 每行有复杂插槽 + 阴影 | 去掉行内阴影与大图；必要时虚拟滚动 |

**一个真实的教训**：`tableData = reactive(jsonArray)` 对 8,000 行数据会让首次渲染多花 1.5 秒，
改成 `shallowRef` + 不可变替换（`tableData.value = next`）后降到 200ms。

---

## 5. 内存：四类泄漏与处置

| 类型 | 症状 | 处置 |
|------|------|------|
| **keep-alive 无限增长** | 开一天后内存 1G+ | 缓存上限 + LRU 淘汰（见 `references/pc-shell.md`） |
| **事件监听未解绑** | 离开页面后回调仍在跑 | `addEventListener` / `removeEventListener` 成对（结构门禁 S11） |
| **定时器/轮询未停** | 后台标签页仍在发请求 | `onDeactivated` 与 `onBeforeUnmount` 双处清理 |
| **大对象被闭包持有** | 图表实例、上传的文件对象 | 销毁时 `dispose()` / 置 `null`；不要把 File 存进 store |

**测量方法**（不要凭感觉）：

1. DevTools → Memory → 拍两次堆快照，在页面间切换 20 次后再拍；
2. 比较 `Detached DOM tree` 数量是否持续增长；
3. 增长时用 `Retainers` 面板找"谁还持有它"。

---

## 6. 交互响应：防抖 / 虚拟化 / Worker

| 场景 | 手段 | 参数 |
|------|------|------|
| 搜索输入 | 防抖 | 300ms（本地过滤 150ms） |
| 窗口 resize | 防抖 | 100–150ms |
| 滚动监听 | `passive: true` + 节流 | 16–50ms |
| 大列表 | 虚拟滚动 | 可视区 ±10 行 |
| 大计算（导出/解析） | Web Worker | 主线程只做 UI |
| 图片列表 | 懒加载 + 固定尺寸占位 | 避免布局抖动 |

```ts
// 防抖（同一个工具函数，不要每个页面各写一份）
export function debounce<T extends (...args: never[]) => void>(fn: T, wait = 300) {
  let timer: number | undefined;
  return (...args: Parameters<T>) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), wait);
  };
}
```

**Web Worker 的适用边界**：纯计算 >50ms 才值得；需要频繁与 DOM 交互的不要放进 Worker（通信成本 > 收益）。

---

## 7. 重型依赖（图表 / 富文本 / 导出）

| 依赖 | 体积（gzip 量级） | 策略 |
|------|------------------|------|
| ECharts 全量 | 300–400KB | 按需引入（`echarts/core` + 用到的 chart/component）+ 动态 import |
| 富文本编辑器 | 300–600KB | 动态 import，且只在编辑页加载 |
| xlsx 导出库 | 200–400KB | 动态 import；大数据量走后端 |
| 地图 SDK | 500KB+ | 动态 import + 懒初始化 |
| dayjs | 2–7KB | 静态引入（不值得懒加载） |

**判据**：首屏 Network 里不应该出现 `echarts` / `editor` / `xlsx` 的 chunk。

---

## 8. 度量：怎么知道真的变快了

**必测三项**（不需要接监控也能测）：

```ts
// ① 首屏关键时间
const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
console.warn('DOMContentLoaded', Math.round(nav.domContentLoadedEventEnd));
console.warn('load', Math.round(nav.loadEventEnd));

// ② 路由切换耗时（在守卫里埋）
const start = performance.now();
router.afterEach(() => {
  const cost = performance.now() - start;
  if (cost > 300) console.warn(`[perf] 路由切换 ${Math.round(cost)}ms`);
});

// ③ 长任务（>50ms 会阻塞交互）
new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) console.warn('[perf] 长任务', Math.round(entry.duration), 'ms');
}).observe({ entryTypes: ['longtask'] });
```

**PC 也要看 CLS**：中后台的 CLS 主要来自"骨架与真实内容的尺寸不一致"（表格从 3 行变 20 行、字体替换）。
固定占位高度即可。

**不要**用"我这台机器很快"作为性能结论。要在**最低配目标机**上测。

---

## 9. 三个排查流程

### 9.1 包体突然变大

```
① 对比上一版的 dist 体积（CI 里存一份基线）
② 看是哪个 chunk 变大（manualChunks 拆开就能定位）
③ 若是 vendor：查是不是新增了大依赖 / 是否重复版本（pnpm why）
④ 若是业务 chunk：查是不是某个路由不再懒加载（import 写在了顶层）
```

### 9.2 切页卡顿

```
① Performance 面板录一次切换
② 看 Long Task 出现在：渲染（大列表）/ 计算（同步处理数据）/ 布局（表格列宽重算）
③ 分别对症：虚拟滚动 / 移入 Worker / 固定列宽
```

### 9.3 内存持续增长

```
① 反复切换 20 次，看 Heap 是否单调上升
② 拍快照对比，看 Detached DOM 与 listener 数量
③ 检查三处：keep-alive include / 全局事件监听 / 定时器与轮询
```

---

## 10. 判据清单

- [ ] `node scripts/gates/check_bundle.mjs` 在预算内
- [ ] 首屏 Network 里没有 `echarts` / 编辑器 / 导出库
- [ ] 每个路由都是 `() => import(...)`（没有静态 import 的页面）
- [ ] 框架与 UI 库被拆成独立 chunk（可长缓存）
- [ ] 5,000 行数据的列表滚动不掉帧（虚拟化或分页）
- [ ] 输入框连续输入不触发全表重算
- [ ] 切页 20 次后内存不单调增长，Detached DOM 不增长
- [ ] 页面离开后没有仍在跑的定时器/轮询
- [ ] 路由切换 >300ms 时有 console 告警（说明埋点生效）
- [ ] 在最低配目标机（或 Chrome CPU 4x 降速）上测过
