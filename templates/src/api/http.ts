/* ============================================================================
   统一请求层：组件里禁裸 axios（结构门禁会判红）。
   这里做四件事：注入鉴权头 / 业务头、把响应包拆成 payload、把失败转成 AppError、
   401 单飞续期（多个请求同时 401 只刷新一次）。

   依赖方向：本文件属于基础层，**不 import stores**。
   取令牌与续期走 `api/runtime.ts` 的接口，由装配层（main.ts）注入实现。
   ============================================================================ */
import axios, { type AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { ElMessage } from 'element-plus';

import { AppError, toAppError } from './errors';
import { auth } from './runtime';

export interface RequestOptions extends AxiosRequestConfig {
  /** 静默：不弹全局错误提示（列表页自己渲染错误态时用） */
  silent?: boolean;
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean; silent?: boolean };

const instance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE,
  timeout: 20_000,
  // 若后端用 HttpOnly Cookie 承载会话，这里必须 true（推荐做法，见 auth-and-permission）
  withCredentials: true,
});

instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = auth().getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['X-Client'] = 'pc-web';
  return config;
});

instance.interceptors.response.use(
  (res) => {
    const body: unknown = res.data;
    if (body && typeof body === 'object' && 'code' in body) {
      const envelope = body as { code: number; message?: string; data?: unknown };
      if (envelope.code !== 0 && envelope.code !== 200) {
        throw new AppError('business', `B${envelope.code}`, envelope.message ?? '', res.status, envelope.data);
      }
      // 响应拦截器不持有泛型 T（这一层它是未知的），直接透传 payload，
      // 泛型断言交给下面的 request<T>。
      res.data = envelope.data;
    }
    return res;
  },
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;
    const status = error.response?.status;
    const silent = Boolean(config?.silent);

    if (status === 401 && config && !config._retried) {
      config._retried = true;
      try {
        await auth().ensureFresh(); // 内部单飞，见 session store
        return await instance.request(config); // 重放原请求
      } catch {
        auth().onExpired();
      }
    }

    const appError = normalize(error);
    if (!silent) ElMessage.error(appError.friendly);
    return Promise.reject(appError);
  },
);

function normalize(error: AxiosError): AppError {
  if (error.code === 'ECONNABORTED') return new AppError('timeout', 'E_TIMEOUT', '');
  const status = error.response?.status;
  if (!status) return new AppError('network', 'E_NETWORK', '');
  if (status === 401) return new AppError('auth', 'E_AUTH', '');
  if (status === 403) return new AppError('forbidden', 'E_FORBIDDEN', '');
  if (status === 404) return new AppError('notFound', 'E_NOT_FOUND', '');
  if (status >= 500) return new AppError('server', `E_SERVER_${status}`, '');
  return toAppError(error);
}

async function request<T>(config: RequestOptions): Promise<T> {
  const res = await instance.request<T>(config);
  return res.data;
}

export const http = {
  get<T>(url: string, options: RequestOptions = {}): Promise<T> {
    return request<T>({ ...options, url, method: 'GET' });
  },
  post<T>(url: string, data?: unknown, options: RequestOptions = {}): Promise<T> {
    return request<T>({ ...options, url, data, method: 'POST' });
  },
  put<T>(url: string, data?: unknown, options: RequestOptions = {}): Promise<T> {
    return request<T>({ ...options, url, data, method: 'PUT' });
  },
  del<T>(url: string, options: RequestOptions = {}): Promise<T> {
    return request<T>({ ...options, url, method: 'DELETE' });
  },
};
