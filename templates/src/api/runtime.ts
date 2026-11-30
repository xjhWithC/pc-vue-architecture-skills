/**
 * 基础层的「反向依赖出口」：装配层注入，基础层只依赖接口。
 *
 * 为什么需要它：请求层要拿令牌、要续期，很自然会 import `stores/session`；
 * 而 session 又要 import `api/http` 去发请求 —— 于是 `api ↔ stores` 形成环。
 * 环本身在 ESM 下常能"跑起来"（因为都在函数体内调用），但它会让
 * 「这一层能不能单独测」「改一个文件影响谁」永久不可判定，也会让构建顺序依赖运气。
 *
 * 解法：基础层只认这个接口，由 `main.ts`（装配层）把真实实现注入进来。
 * 判据：`node scripts/gates/check_deps.mjs` 的 D1（环检测）。
 */
export interface AuthBridge {
  /** 当前访问令牌（没登录时返回空串） */
  getToken(): string;
  /** 确保令牌可用（内部单飞续期）；失败时抛错 */
  ensureFresh(): Promise<void>;
  /** 会话彻底失效：清凭证 + 通知外壳跳登录 */
  onExpired(): void;
}

const anonymous: AuthBridge = {
  getToken: () => '',
  ensureFresh: () => Promise.resolve(),
  onExpired: () => undefined,
};

let bridge: AuthBridge | null = null;

export function configureAuth(next: AuthBridge): void {
  bridge = next;
}

/** 取当前桥接实现；未注入时退化为匿名实现（例如单元测试里只测 http 本身） */
export function auth(): AuthBridge {
  return bridge ?? anonymous;
}
