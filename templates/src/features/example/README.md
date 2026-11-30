# 业务域：example（模板示例）

> 每个 `src/features/<域>/` 都应有一份这样的 README。
> `check_meta.mjs` 的 M5 会在 tier=m/l 时检查「路由 / 权限 / 验收」三段是否存在。

## 职责

演示一个完整的后台页面闭环：列表（筛选 + 分页 + 四态）→ 详情/新建（校验 + 幂等 + 离开确认）。
真实业务把这里替换成自己的域，**结构保持不变**。

## 路由

| path | name | 组件 | 说明 |
|------|------|------|------|
| `/workbench` | `Workbench` | `pages/ExampleListPage.vue` | 工作台列表，`keepAlive: true` |
| `/workbench/:id` | `WorkbenchDetail` | `pages/ExampleFormPage.vue` | `id === 'new'` 时为新建 |

## 权限

| 权限码 | 控制什么 | 后端必须校验 |
|--------|---------|-------------|
| `example:read` | 页面可达（`meta.perm`） | 是 |
| `example:write` | 新建/编辑按钮（`v-permission`） | 是 |
| `example:export` | 导出按钮（`usePermission`） | 是（且要限流） |

## 数据契约

- 列表：`GET /example/orders` → `PageResult<OrderRow>`；
- 详情：`GET /example/orders/:id` → `OrderDetail`；
- 保存：`POST /example/orders`（金额用**分**传输）。

## 状态归属

| 状态 | 归属 | 理由 |
|------|------|------|
| 筛选 / 页码 / 每页条数 | URL（`useQuerySync`） | 刷新、分享、后退都要能恢复 |
| 列表数据 / 加载 / 错误 | 页面内 `useTable` | 只服务当前页，不跨页共享 |
| 表单草稿 | 组件内 `reactive` | 离开即弃，不进 store |

## 验收

- [ ] 刷新页面后筛选与页码不丢
- [ ] 空 / 载 / 错 / 无更多四态都能人为触发
- [ ] 无 `example:write` 时「新建」按钮不出现
- [ ] 双击保存只产生一条记录
- [ ] 有未保存修改时离开会提示
- [ ] 全部操作可键盘完成（焦点环可见）

## 已知边界

- 列表为演示数据，接真实接口时替换 `api.ts`；
- 导出为占位提示，真实实现应走"后端生成 + 前端轮询进度"。
