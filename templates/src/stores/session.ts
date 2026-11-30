import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { RouteRecordRaw, Router } from 'vue-router';

import { endpoints } from '@/api/endpoints';
import { http } from '@/api/http';
import type { LoginPayload, LoginResult, UserInfo } from '@/api/types';

/* 会话令牌的存放策略（重要，别随手改成 localStorage）：
   ① 首选：后端下发 HttpOnly + Secure + SameSite=Lax 的 Cookie，JS 完全接触不到 —— XSS 也偷不走；
   ② 次选（本骨架）：内存 + sessionStorage（关标签即失效）。**禁止 localStorage**：
      它可被任意同源脚本读走，且永不过期，是内网系统最常见的会话失窃路径；
   ③ 无论哪种，401 都只代表"令牌过期"，不要让用户看到堆栈。 */
const TOKEN_KEY = 'pc_access_token';
const REFRESH_KEY = 'pc_refresh_token';

function read(store: Storage | undefined, key: string): string {
  try {
    return store ? store.getItem(key) ?? '' : '';
  } catch {
    return '';
  }
}

function write(store: Storage | undefined, key: string, value: string): void {
  try {
    if (!store) return;
    if (value) store.setItem(key, value);
    else store.removeItem(key);
  } catch {
    // 隐私模式 / 配额满：降级为"仅内存"，不阻断登录
  }
}

export const useSessionStore = defineStore('session', () => {
  const storage = (): Storage | undefined => (typeof window === 'undefined' ? undefined : window.sessionStorage);

  const token = ref(read(storage(), TOKEN_KEY));
  const refreshToken = ref(read(storage(), REFRESH_KEY));
  const user = ref<UserInfo | null>(null);
  const perms = ref<string[]>([]);
  const routesReady = ref(false);

  /* 单飞：多个请求同时 401 时只发一次刷新，否则会互相把对方刷下线 */
  let refreshing: Promise<void> | null = null;
  /* addRoute 的移除函数：登出必须移除，否则换账号会看到上一个账号的菜单 */
  const removers: Array<() => void> = [];

  const displayName = computed(() => user.value?.nickname || user.value?.account || '未登录');
  const isLogged = computed(() => Boolean(token.value));

  function persist(next: { token: string; refreshToken: string }): void {
    token.value = next.token;
    refreshToken.value = next.refreshToken;
    write(storage(), TOKEN_KEY, next.token);
    write(storage(), REFRESH_KEY, next.refreshToken);
  }

  function hasPerm(code?: string): boolean {
    return !code || perms.value.includes(code);
  }

  async function login(payload: LoginPayload): Promise<void> {
    const result = await http.post<LoginResult>(endpoints.auth.login, payload, { silent: true });
    persist(result);
    user.value = result.user;
    perms.value = result.user.perms;
  }

  function refreshOnce(): Promise<void> {
    if (!refreshing) {
      refreshing = (async () => {
        const result = await http.post<LoginResult>(
          endpoints.auth.refresh,
          { refreshToken: refreshToken.value },
          { silent: true },
        );
        persist(result);
      })();
    }
    // 先取到本地常量再挂 finally：避免"可能为 null"的窄化陷阱
    const pending = refreshing;
    return pending.finally(() => {
      refreshing = null;
    });
  }

  /** 冷启动恢复：拉用户信息与权限（路由守卫里调用，失败就回登录页） */
  async function bootstrap(): Promise<void> {
    const profile = await http.get<UserInfo>(endpoints.auth.profile, { silent: true });
    user.value = profile;
    perms.value = profile.perms;
  }

  /**
   * 注册动态路由。
   * 参数量：routes 由调用方（路由层）传入 —— store 不 import 路由表，
   * 否则 `stores → router` 会形成反向依赖（check_deps 的 D5）。
   */
  function installRoutes(router: Router, routes: RouteRecordRaw[]): void {
    for (const route of routes) {
      removers.push(router.addRoute('AppShell', route));
    }
    routesReady.value = true;
  }

  function clearRoutes(): void {
    while (removers.length) removers.pop()?.();
    routesReady.value = false;
  }

  function reset(): void {
    clearRoutes();
    persist({ token: '', refreshToken: '' });
    user.value = null;
    perms.value = [];
  }

  async function logout(): Promise<void> {
    try {
      await http.post(endpoints.auth.logout, undefined, { silent: true });
    } finally {
      reset();
    }
  }

  return {
    token,
    refreshToken,
    user,
    perms,
    routesReady,
    displayName,
    isLogged,
    hasPerm,
    login,
    refreshOnce,
    bootstrap,
    installRoutes,
    clearRoutes,
    reset,
    logout,
  };
});
