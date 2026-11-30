import type { RouteRecordRaw } from 'vue-router';

import { PERMS } from '@/api/permissions';

/* 路由表的三块，注册顺序有讲究：
   ① 静态路由：不依赖后端菜单，登录前后都能进（登录页、403）；
   ② 动态路由：真实项目由后端菜单树生成，这里用静态声明代替，结构保持一致；
   ③ 兜底：必须是**最后一个**路由对象（写在它后面的路由，读代码的人会以为兜底优先）。

   注意：布局壳（AppShell）的路由写在 router/index.ts ——
   因为它 import 了 layouts，而 layouts 下的菜单又要读本文件的菜单数据；
   把壳放进这里会形成 `routes → AppShell → SideMenu → routes` 的环（check_deps 的 D1）。
   「路由数据」与「路由实例」分开，是这一层唯一的纪律。 */

export const loginRoute: RouteRecordRaw = {
  path: '/login',
  name: 'Login',
  component: () => import('@/features/auth/pages/LoginPage.vue'),
  meta: { public: true, title: '登录' },
};

export const staticRoutes: RouteRecordRaw[] = [
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/features/common/pages/ForbiddenPage.vue'),
    meta: { public: true, title: '无访问权限' },
  },
];

/* 动态路由：由路由层传给 session store 注册（store 不反向 import 本文件，见 D5） */
export const dynamicRoutes: RouteRecordRaw[] = [
  {
    path: 'workbench',
    name: 'Workbench',
    component: () => import('@/features/example/pages/ExampleListPage.vue'),
    meta: {
      title: '工作台',
      perm: PERMS.exampleRead,
      keepAlive: true,
      menu: true,
      affix: true,
    },
  },
  {
    path: 'workbench/:id',
    name: 'WorkbenchDetail',
    component: () => import('@/features/example/pages/ExampleFormPage.vue'),
    meta: { title: '工单详情', perm: PERMS.exampleWrite, keepAlive: false },
  },
];

/* 兜底必须在最后：Vue Router 4 按"具体度"排序，但**读代码的人**按顺序理解，
   写在中间会被下一个人当成"动态路由优先"的写法复制走。 */
export const fallbackRoute: RouteRecordRaw = {
  path: '/:pathMatch(.*)*',
  name: 'NotFound',
  component: () => import('@/features/common/pages/NotFoundPage.vue'),
  meta: { title: '页面不存在' },
};
