import { useSessionStore } from '@/stores/session';

/** 操作级权限（第二闸）：只控制"显示与可达"，真正的拦截在后端 */
export function usePermission() {
  const session = useSessionStore();

  function can(code?: string): boolean {
    return session.hasPerm(code);
  }

  return { can };
}
