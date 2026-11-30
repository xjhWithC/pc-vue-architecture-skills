/** 所有 ID 一律 string：后端 long 超过 2^53 后 JSON 数字已经丢精度，转成 string 也救不回来 */
export type Id = string;

export interface PageQuery {
  page: number;
  pageSize: number;
}

export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 统一响应包：code=0 成功；非 0 由 http 层转成 AppError，页面永远看不到原始包 */
export interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
}

export interface UserInfo {
  id: Id;
  account: string;
  nickname: string;
  perms: string[];
}

export interface LoginPayload {
  account: string;
  password: string;
}

export interface LoginResult {
  token: string;
  refreshToken: string;
  user: UserInfo;
}
