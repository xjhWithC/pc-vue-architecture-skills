import { createRouter, createWebHistory } from 'vue-router';
import type { RouteRecordRaw } from 'vue-router';

import { setupGuards } from './guards';
import { fallbackRoute, loginRoute, staticRoutes } from './routes';

/* 布局壳的路由放在这里（而不是 routes.ts）：
   它 import 了 AppShell，而 AppShell 下的菜单要读 routes.ts 的菜单数据；
   放到 routes.ts 会形成 `routes → AppShell → SideMenu → routes` 的环（D1）。 */
const layoutRoute: RouteRecordRaw = {
  path: '/',
  name: 'AppShell',
  component: () => import('@/layouts/AppShell.vue'),
  redirect: '/workbench',
  children: [],
};

export function createAppRouter() {
  const router = createRouter({
    // history 模式：部署必须配 Nginx try_files；子路径部署时还要与 base 一致
    history: createWebHistory(import.meta.env.VITE_BASE),
    routes: [loginRoute, ...staticRoutes, layoutRoute, fallbackRoute],
    // 返回时的滚动恢复由 KeepAlive + 页面自己管；这里只处理"新页面回到顶部"
    scrollBehavior: () => ({ top: 0 }),
  });
  setupGuards(router);
  return router;
}
