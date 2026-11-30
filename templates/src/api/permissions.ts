/* 权限码唯一真源：路由 meta.perm 与 v-permission 都引用这里的 key（check_routes 会核对） */
export const PERMS = {
  exampleRead: 'example:read',
  exampleWrite: 'example:write',
  exampleExport: 'example:export',
} as const;

export type PermCode = (typeof PERMS)[keyof typeof PERMS];

/** 前端权限只做**体验**（少显示 / 少走弯路）；真正的校验必须在后端 */
export function hasPerm(owned: readonly string[], code?: string): boolean {
  return !code || owned.includes(code);
}
