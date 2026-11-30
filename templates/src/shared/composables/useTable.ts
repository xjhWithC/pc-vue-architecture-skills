import { reactive } from 'vue';

import type { AppError } from '@/api/errors';
import type { PageResult } from '@/api/types';

export interface TableState<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
  loading: boolean;
  /** 失败是**值**不是异常：页面按 error 渲染错误态与重试，而不是弹一个糊掉的 toast */
  error: AppError | null;
  /** 是否已完成过一次加载：区分"还没加载"与"加载完是空"（否则首帧会闪空态） */
  loaded: boolean;
}

export interface UseTableOptions<T> {
  fetcher: (page: number, pageSize: number) => Promise<PageResult<T>>;
  pageSize?: number;
}

export function useTable<T>(options: UseTableOptions<T>) {
  const state = reactive<TableState<T>>({
    list: [],
    total: 0,
    page: 1,
    pageSize: options.pageSize ?? 20,
    loading: false,
    error: null,
    loaded: false,
  });

  /* 竞态守卫：用户连点两次筛选时，先发的请求可能后回；只认最后一次 */
  let seq = 0;

  async function load(reset = false): Promise<void> {
    if (reset) state.page = 1;
    const current = ++seq;
    state.loading = true;
    state.error = null;
    try {
      const result = await options.fetcher(state.page, state.pageSize);
      if (current !== seq) return;
      /* reactive 的深层解包会把泛型 T 变成 UnwrapRefSimple<T>，直接赋值 state.list 会被 TS 判成不兼容；
         Object.assign 写的是同一份响应式对象，运行时语义不变，只绕开这处索引访问的类型展开 */
      Object.assign(state, { list: result.list, total: result.total });
      state.loaded = true;
    } catch (error) {
      if (current !== seq) return;
      state.error = error as AppError;
      state.list = [];
      state.loaded = true;
    } finally {
      if (current === seq) state.loading = false;
    }
  }

  async function goPage(page: number): Promise<void> {
    state.page = page;
    await load();
  }

  async function changePageSize(size: number): Promise<void> {
    state.pageSize = size;
    await load(true);
  }

  return { state, load, goPage, changePageSize };
}
