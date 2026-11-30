# 业务域：__FEATURE__（__TITLE__）

> 由 `node scripts/new-feature.mjs --name __FEATURE__ --title __TITLE__` 生成。
> 每个 `src/features/<域>/` 都应有这份规格；`check_meta.mjs` 的 M5 会检查「路由 / 权限 / 验收」三段。

## 职责

（一句话说清：这个域负责什么业务对象 / 业务流，**不负责**什么。越界的功能放到别的域。）

## 路由

| path | name | 组件 | 说明 |
|------|------|------|------|
| `__FEATURE__` | `__PASCAL__List` | `pages/ListPage.vue` | 列表，`keepAlive: true` |
| `__FEATURE__/:id` | `__PASCAL__Form` | `pages/FormPage.vue` | `id === 'new'` 时为新建 |

把上面两行加进 `src/router/routes.ts` 的 `dynamicRoutes`（**别忘 `meta.perm`**）：

```ts
{
  path: '__FEATURE__',
  name: '__PASCAL__List',
  component: () => import('@/features/__FEATURE__/pages/ListPage.vue'),
  meta: { title: '__TITLE__', perm: PERMS.__FEATURE__Read, keepAlive: true, menu: true },
},
{
  path: '__FEATURE__/:id',
  name: '__PASCAL__Form',
  component: () => import('@/features/__FEATURE__/pages/FormPage.vue'),
  meta: { title: '__TITLE__详情', perm: PERMS.__FEATURE__Write },
},
```

## 权限

| 权限码 | 控制什么 | 后端必须校验 |
|--------|---------|-------------|
| `__FEATURE__:read` | 页面可达（`meta.perm`） | 是 |
| `__FEATURE__:write` | 新建 / 编辑按钮（`v-permission`） | 是 |

先在 `src/api/permissions.ts` 里加 `__FEATURE__Read: '__FEATURE__:read'` 与 `__FEATURE__Write: '__FEATURE__:write'`，
否则 `check_routes` 的 R4 会报"权限码不存在"。

## 数据契约

- 列表：`GET /__FEATURE__` → `PageResult<__PASCAL__Row>`
- 保存：`POST /__FEATURE__`（新增与编辑共用一个端点时，用 `id` 区分）
- 端点**最终要收进** `src/api/endpoints.ts`；`api.ts` 里的字符串只是占位。

## 状态归属

| 状态 | 归属 | 理由 |
|------|------|------|
| 筛选 / 页码 | URL（`useQuerySync`） | 刷新、分享、后退都要能恢复 |
| 列表 / 加载 / 错误 | 页面内 `useTable` | 只服务当前页 |
| 表单草稿 | 组件内 `reactive` | 离开即弃，不进 store |

## 验收

- [ ] 刷新页面后筛选与页码不丢
- [ ] 空 / 载 / 错 / 无更多四态都能人为触发
- [ ] 无 `__FEATURE__:write` 时「新建」按钮不出现
- [ ] 双击保存只产生一条记录
- [ ] 有未保存修改时离开会提示
- [ ] 全部操作可用键盘完成（焦点环可见）
- [ ] `node scripts/gates/check_all.mjs --structure-only` 全绿

## 已知边界

- 页面是**模板**：字段与列按真实业务替换；
- 权限码是占位，务必先补 `permissions.ts` 与后端鉴权。
