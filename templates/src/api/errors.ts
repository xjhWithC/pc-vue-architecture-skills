/** 可预期失败建模成**值**：类型稳定、文案与类型分离、堆栈不进 UI */
export type ErrorKind =
  | 'network'
  | 'timeout'
  | 'auth'
  | 'forbidden'
  | 'notFound'
  | 'server'
  | 'business'
  | 'unknown';

export class AppError extends Error {
  readonly kind: ErrorKind;
  readonly code: string;
  readonly status: number | undefined;
  readonly detail: unknown;

  constructor(kind: ErrorKind, code: string, message: string, status?: number, detail?: unknown) {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
    this.code = code;
    this.status = status;
    this.detail = detail;
  }

  /** 给用户看的文案：按 kind 兜底，业务 message 优先 */
  get friendly(): string {
    if (this.message) return this.message;
    switch (this.kind) {
      case 'network':
        return '网络不可达，请检查内网或代理';
      case 'timeout':
        return '请求超时，请重试';
      case 'auth':
        return '登录已失效，请重新登录';
      case 'forbidden':
        return '没有该操作权限';
      case 'notFound':
        return '数据不存在或已被删除';
      case 'server':
        return '服务异常，请稍后重试或联系管理员';
      default:
        return '操作失败，请重试';
    }
  }
}

export function toAppError(input: unknown): AppError {
  if (input instanceof AppError) return input;
  if (input instanceof Error) return new AppError('unknown', 'E_UNKNOWN', input.message);
  return new AppError('unknown', 'E_UNKNOWN', '');
}

/** 期望失败不抛异常的写法：调用方拿到 Result 而不是 try/catch 套娃 */
export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };

export async function attempt<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    return { ok: false, error: toAppError(error) };
  }
}
