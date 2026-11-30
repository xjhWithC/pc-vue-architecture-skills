# 数据层与表格（状态归属 / 分页 / 竞态 / 大数据 / 导出）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：写列表页、接分页接口、做导出、处理"数据不刷新/串页/卡顿"。

## 目录

- **1. 状态分三类（先归属，再写代码）**
- **2. 缓存键与失效**
- **3. 分页的四种模型与选择**
- **4. 表格四态 + 竞态 + 取消**
- **5. 大数据量：虚拟滚动与列虚拟化**
- **6. 列配置与持久化**
- **7. 筛选条件与 URL**
- **8. 批量操作与选中**
- **9. 图表数据（形态 / 降采样 / 按需加载）**
- **10. 接口形状与适配层**
- **11. 状态机与字典（后台的领域模型）**
- **12. 判据清单**

---

## 1. 状态分三类（先归属，再写代码）

| 类型 | 定义 | 放哪 | 反例 |
|------|------|------|------|
| **服务端状态** | 属于后端的事实（列表、详情、统计） | 页面内的 `useTable` / 域 store；理想情况用查询库（TanStack Query 一类） | 塞进 Pinia 全局并手动清缓存 |
| **客户端状态** | 只属于当前用户的界面偏好（侧栏折叠、密度、列宽） | Pinia + localStorage（非敏感） | 每个页面各自 `ref`，切页就丢 |
| **表单状态** | 正在编辑、尚未提交的临时值 | 组件内 `reactive` | 塞进 store（离开页面还在，脏数据污染） |

**归属的判断口诀**：
"刷新页面后它还应该存在吗？"—— 应该 → 服务端或持久化偏好；不应该 → 组件内。
"别的页面要用吗？"—— 要 → store；不要 → 组件内。

**一条硬规则**：store 里**不许**存组件实例、DOM 引用、AbortController。
它们生命周期比 store 短，存进去必然泄漏。

---

## 2. 缓存键与失效

缓存键必须能唯一确定"这份数据是什么"：

```
list:${keyword}|${status}|${page}|${pageSize}
detail:${id}
stat:${rangeStart}|${rangeEnd}|${granularity}
```

四条纪律：

1. **参数顺序固定**（用数组 join，不要手拼字符串）；
2. **空值参与键**（`status=''` 与 `status=undefined` 是两种筛选，不能都省略）；
3. **失效要成组**：新增/编辑后，失效 `list:*` 与 `detail:${id}` 两类；
4. **不要缓存 401/403 的结果**（权限变了要能立刻看到）。

**没有查询库时**最小实现：把"最后一次请求的参数 + 时间戳"存下来，回到页面时比对参数，
参数相同且未过期就不重复请求。别自己造一个"完美缓存"，多数中后台只需要"返回不重复请求"。

---

## 3. 分页的四种模型与选择

| 模型 | 接口形态 | 适用 | 陷阱 |
|------|---------|------|------|
| **offset 分页** | `page` / `pageSize` / `total` | 90% 中后台列表 | 页码越界（删完最后一页）会返回空，要自动回退一页 |
| **cursor 分页** | `cursor` / `hasMore` | 无限滚动、数据变动频繁 | 无法"跳到第 5 页"；不能显示总数 |
| **前端分页** | 一次取全量，前端切页 | 数据 ≤200 行且不常变 | 数据涨到 5000 行时页面会卡死 |
| **虚拟滚动** | 前端持有大数组 | 10k+ 行且需要即时筛选 | 行高不固定时实现复杂；必须固定行高 |

**offset 分页的三个必备细节**：

1. 改变筛选条件 → `page = 1`（不重置是最高频 bug）；
2. `total` 变化导致当前页超出范围 → 自动回退到最后一页并重新请求；
3. `pageSize` 变化 → 同时重置页码。

```ts
async function goPage(page: number): Promise<void> {
  const maxPage = Math.max(1, Math.ceil(state.total / state.pageSize));
  state.page = Math.min(page, maxPage);
  await load();
}
```

---

## 4. 表格四态 + 竞态 + 取消

**四态**：加载 / 空 / 错 / 无更多。缺一个就会被投诉（详见 `references/mapping.md` §10）。

**竞态**：用户连点两次"查询"，第一个请求可能后回来，把新结果覆盖成旧结果。
最小修法是**序号守卫**：

```ts
let seq = 0;
async function load(): Promise<void> {
  const current = ++seq;
  state.loading = true;
  try {
    const result = await fetcher(state.page, state.pageSize);
    if (current !== seq) return; // 过期响应直接丢弃
    state.list = result.list;
    state.total = result.total;
  } finally {
    if (current === seq) state.loading = false;
  }
}
```

**取消**：页面离开或参数变化时，用 `AbortController` 真正取消请求（省流量，也让后端少算一次）。

```ts
let controller: AbortController | null = null;
async function load(): Promise<void> {
  controller?.abort();
  controller = new AbortController();
  await http.get('/orders', { params, signal: controller.signal });
}
onBeforeUnmount(() => controller?.abort());
onDeactivated(() => controller?.abort()); // keep-alive 下必须加这一条
```

**"数据不显示"的排查顺序**（不要跳步）：

```
① 请求发出去了吗（Network）→ ② 状态码与响应形状对吗 → ③ 解析/字段名对吗
→ ④ 赋值到响应式变量了吗（解构响应式对象会丢响应性）→ ⑤ 模板用的变量名一样吗
```

第 ④ 步最常见的写法错误：

```ts
const { list, total } = state; // ❌ 解构后不再是响应式
const list = computed(() => state.list); // ✅ 或者干脆别解构
```

---

## 5. 大数据量：虚拟滚动与列虚拟化

| 数据量 | 策略 |
|--------|------|
| ≤200 行 | 普通渲染，前端分页 |
| 200–2,000 行 | 后端分页；表格固定高度内部滚动 |
| 2,000–50,000 行 | **虚拟滚动**（只渲染可视区 ±10 行）；固定行高 |
| >50,000 行 | 不做前端渲染：让用户先筛选；或后端导出 |

**虚拟滚动的三条前提**（不满足就别上）：

1. 行高固定（或可提前算）；2. 不需要"跨行合并"；3. 不需要"自动高度"。
不满足时用分页，不要硬上虚拟滚动（会出现滚动跳动、行错位）。

**导出**：超过 1 万行走**后端异步导出**（生成文件 + 轮询进度 + 下载中心），
不要在前端拼 CSV —— 浏览器内存与主线程都扛不住。

---

## 6. 列配置与持久化

用户会反复调整"哪些列、什么顺序、多宽"。这套配置是**用户偏好**，必须持久化。

```ts
interface ColumnPref {
  key: string;
  visible: boolean;
  width?: number;
  order: number;
}
```

四条纪律：

1. 配置存 localStorage（**不带业务数据**，只带列 key 与宽度）；
2. 列 key 用**稳定语义名**（`orderNo` / `amountFen`），不要用下标或中文标题；
3. 接口新增列时，配置里没有的列**默认可见**（否则用户永远看不到新功能）；
4. 提供"恢复默认"，否则用户把列全隐藏后无法自救。

---

## 7. 筛选条件与 URL

筛选必须落 URL，但**不是所有状态都该进 URL**：

| 进 URL | 不进 URL |
|--------|---------|
| 关键字、状态、时间范围 | 展开/折叠的面板 |
| 页码、每页条数 | 表格列宽（用 localStorage） |
| 排序字段与方向 | 临时勾选的行 |
| 标签页签（tabs 内的当前页） | 悬浮提示的开关 |

**序列化规则**（写成函数，别散落各处）：

```ts
function toQuery(state: Record<string, unknown>): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(state)) {
    if (value === undefined || value === '' || value === null) continue;
    if (Array.isArray(value)) {
      if (value.length) query[key] = value.join(','); // 数组用逗号，别用重复 key
      continue;
    }
    query[key] = String(value);
  }
  return query;
}
```

**坑**：`route.query` 的值类型是 `string | string[] | null`。`?tag=a&tag=b` 会拿到数组，
自己拼的 `?tag=a,b` 拿到字符串 —— 两种都要能解析，否则"分享链接打不开"。

---

## 8. 批量操作与选中

| 项 | 做法 | 坑 |
|----|------|----|
| 跨页选中 | 用 `Set<id>` 保存选中，不要用行对象 | 行对象在翻页后是旧快照 |
| 全选当前页 | 只选当前页，明确文案"已选本页 N 条" | 说"全选"但只选了一页 = 欺骗用户 |
| 全选所有 | 必须二次确认，并显示总数 | 数据量大时后端要支持"按条件批量" |
| 部分选中 | 表头复选框用 `indeterminate` | 不设会显示"未选中" |
| 操作后 | 清空选中 + 刷新列表 | 不清空会"删了还显示选中" |
| 权限 | 批量删除/导出要单独权限码 | 只校验"查看"权限是常见漏洞 |

**判据**：选中 3 条 → 翻到第 2 页 → 回来，仍显示那 3 条选中且表头是 indeterminate。

---

## 9. 图表数据（形态 / 降采样 / 按需加载）

| 项 | 约定 |
|----|------|
| 数据形态 | 后端返回 `{ categories: string[], series: { name, data: number[] }[] }`，前端不重排 |
| 时间粒度 | 按范围自动选（≤7 天按小时、≤90 天按天、>90 天按周/月），由后端算，前端不猜 |
| 降采样 | 超过 2,000 个点必须降采样（后端做，或前端用 LTTB） |
| 加载 | `import('echarts')` 动态引入；首屏不加载图表库 |
| 空/错 | 每个图表卡片独立空态与错误态，一个图失败不能整页白 |
| 尺寸 | `resize` 防抖 100ms；容器宽度为 0 时不要初始化（会渲染成 0×0） |

**"图表空白"的排查顺序**：容器有没有宽高 → 数据是不是空数组 → `option` 的 `xAxis/yAxis`
是否与数据类型匹配（category vs value）→ 是否在隐藏的 tab 里初始化（宽度为 0）。

---

## 10. 接口形状与适配层

后端形状千奇百怪，**不要在页面里写适配**，集中在 `features/<域>/api.ts`：

```ts
// 后端返回 { records, total, current, size } → 统一成 PageResult
export async function fetchOrders(query: OrderQuery): Promise<PageResult<OrderRow>> {
  const raw = await http.get<{ records: OrderRow[]; total: number; current: number; size: number }>(
    endpoints.example.list,
    { params: query, silent: true },
  );
  return { list: raw.records ?? [], total: raw.total ?? 0, page: raw.current ?? 1, pageSize: raw.size ?? 20 };
}
```

**三条纪律**：

1. 后端字段拼写错误**照抄**（写成 `custName` 就照抄），在适配层注释里写清，不要"顺手修正"；
2. 可空字段一律显式处理（`?? 0` / `?? ''` / `?? []`），不要让 `undefined` 流到模板；
3. 枚举值用字面量联合类型（`'draft' | 'paid' | 'closed'`），并在适配层兜底未知值（不要直接渲染）。

---

## 11. 状态机与字典（后台的领域模型）

后台的核心不是"页面"，是**单据的状态流转**。状态写错，页面做得再漂亮也是错的。

### 11.1 状态机模板

一张表把"什么状态下、谁能做什么"固定下来（前端只渲染合法动作，后端必须再校验）：

| 当前状态 | 动作 | 结果状态 | 所需权限 | 按钮文案 | 备注 |
|---------|------|---------|---------|---------|------|
| 草稿 | 提交 | 待审核 | `order:write` | 提交审核 | 校验必填 |
| 待审核 | 通过 | 已生效 | `order:approve` | 通过 | 生成生效时间 |
| 待审核 | 驳回 | 草稿 | `order:approve` | 驳回 | 必填驳回原因 |
| 已生效 | 作废 | 已作废 | `order:void` | 作废 | 二次确认 + 记审计 |
| 已作废 | —（终态） | — | — | — | 只读 |

```ts
export type OrderStatus = 'draft' | 'pending' | 'active' | 'void';

interface Transition {
  from: OrderStatus;
  action: 'submit' | 'approve' | 'reject' | 'void';
  to: OrderStatus;
  perm: string;
  label: string;
}

export const TRANSITIONS: Transition[] = [
  { from: 'draft', action: 'submit', to: 'pending', perm: 'order:write', label: '提交审核' },
  { from: 'pending', action: 'approve', to: 'active', perm: 'order:approve', label: '通过' },
  { from: 'pending', action: 'reject', to: 'draft', perm: 'order:approve', label: '驳回' },
  { from: 'active', action: 'void', to: 'void', perm: 'order:void', label: '作废' },
];

/** 前端只渲染"当前状态 + 我有权限"的动作；非法转移在类型层就不该出现 */
export function availableActions(status: OrderStatus, can: (perm?: string) => boolean): Transition[] {
  return TRANSITIONS.filter((item) => item.from === status && can(item.perm));
}
```

**四条纪律**：

1. **状态是有限集**：用字面量联合类型，不用 `string`；新增状态必须同时补转移表。
2. **终态要显式**（已作废/已完成）：终态只读，任何"编辑"入口都不渲染。
3. **动作与权限绑定在转移表里**，不要在模板里写 `v-if="status === 'pending' && can(...)"` 的散装判断。
4. **后端是唯一裁判**：前端隐藏按钮只是体验，接口必须校验"这个状态允不允许这个动作"。

### 11.2 字典治理

| 项 | 约定 |
|----|------|
| 字典来源 | 后端下发（`/dict/:type`），前端**不硬编码**业务字典（尤其是会变的） |
| 缓存 | 进程内缓存 + 版本号；字典变更要能刷新（不必重启页面） |
| 未知值 | 渲染原值 + 控制台 warn，**不要**渲染 `undefined` 或空白 |
| 枚举 vs 字典 | 状态机用前端字面量（稳定）；业务分类用后端字典（会变） |
| 顺序 | 字典顺序由后端给（`sort`），前端不要按字典值重排 |

---

## 12. 判据清单

- [ ] 刷新页面后，筛选条件、页码、每页条数都还在
- [ ] 连点两次查询，最终展示的是**最后一次**的结果
- [ ] 删完最后一页的数据，自动回退到有效页而不是空页
- [ ] 选中 3 条后翻页再回来，选中仍在且表头是 indeterminate
- [ ] 空态、错误态、无更多三种文案**各不相同**
- [ ] 2,000 行以上不卡（虚拟滚动或分页），滚动时没有行错位
- [ ] 列配置持久化，且新增列默认可见
- [ ] 图表在隐藏 tab 里不会渲染成 0×0，切回来能正常显示
- [ ] 导出超过 1 万行走后端异步任务
- [ ] 所有适配逻辑在 `api.ts`，页面里没有 `raw.records` 这类后端字段名
