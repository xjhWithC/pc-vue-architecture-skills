import { describe, expect, it } from 'vitest';

import { AppError } from '@/api/errors';
import type { PageResult } from '@/api/types';
import { useTable } from '@/shared/composables/useTable';

interface Row {
  id: string;
  orderNo: string;
}

function page(orderNo: string): PageResult<Row> {
  return { list: [{ id: '1', orderNo }], total: 1, page: 1, pageSize: 10 };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('useTable', () => {
  it('丢弃过期响应：并发请求只认最后一次', async () => {
    const first = deferred<PageResult<Row>>();
    const second = deferred<PageResult<Row>>();
    let call = 0;
    const { state, load } = useTable<Row>({
      fetcher: () => {
        call += 1;
        return call === 1 ? first.promise : second.promise;
      },
    });

    const p1 = load(true);
    const p2 = load(true);
    first.resolve(page('A'));
    await p1;
    second.resolve(page('B'));
    await p2;

    expect(call).toBe(2);
    expect(state.list[0]?.orderNo).toBe('B');
    expect(state.loading).toBe(false);
  });

  it('失败落成 error 值并清空列表，而不是抛进控制台', async () => {
    const { state, load } = useTable<Row>({
      fetcher: () => Promise.reject(new AppError('server', 'E_SERVER_500', '')),
    });
    await load();
    expect(state.error?.kind).toBe('server');
    expect(state.list).toHaveLength(0);
    expect(state.loaded).toBe(true);
  });
});
