import type { Router } from 'vue-router';

import { useSessionStore } from '@/stores/session';

import { dynamicRoutes } from './routes';

/** 白名单按 path 而不是 name：name 一改就会失配，path 是唯一稳定标识 */
const WHITE_LIST = ['/login', '/403'];

export function setupGuards(router: Router): void {
  router.beforeEach(async (to) => {
    const session = useSessionStore();

    if (WHITE_LIST.includes(to.path)) return true;
    if (to.meta.public) return true;

    if (!session.token) {
      return { path: '/login', query: { redirect: to.fullPath } };
    }

    if (!session.routesReady) {
      try {
        await session.bootstrap();
        // 路由表由路由层提供给 store：store 不反向 import 路由表（D5）
        session.installRoutes(router, dynamicRoutes);
      } catch {
        session.reset();
        return { path: '/login', query: { redirect: to.fullPath } };
      }
      // 动态路由是"这一刻"才注册的：本次导航已在注册前解析过，必须重新解析一次，
      // 否则用户会看到一次 404（刷新页面时 100% 复现）。
      return { path: to.fullPath, replace: true };
    }

    const perm = to.meta.perm;
    if (typeof perm === 'string' && !session.hasPerm(perm)) {
      return { name: 'Forbidden' };
    }

    return true;
  });

  router.afterEach((to) => {
    const title = typeof to.meta.title === 'string' ? to.meta.title : '';
    document.title = title ? `${title} · ${import.meta.env.VITE_APP_TITLE}` : import.meta.env.VITE_APP_TITLE;
  });
}
