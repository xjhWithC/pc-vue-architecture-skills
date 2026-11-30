/* 端点唯一真源：页面与 store 不许拼 URL */
export const endpoints = {
  auth: {
    login: '/auth/login',
    logout: '/auth/logout',
    refresh: '/auth/refresh',
    profile: '/auth/profile',
  },
  example: {
    list: '/example/orders',
    detail: (id: string) => `/example/orders/${id}`,
    save: '/example/orders',
  },
} as const;
