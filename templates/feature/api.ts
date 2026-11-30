import { http } from '@/api/http';
import type { PageResult } from '@/api/types';

import type { __PASCAL__Form, __PASCAL__Query, __PASCAL__Row } from './types';

/* 端点：`BASE` 只是占位。真实项目请把路径收进 @/api/endpoints.ts（端点唯一真源），
   否则换个环境就要全局搜字符串。 */
const BASE = '/__FEATURE__';

export function fetch__PASCAL__List(query: __PASCAL__Query): Promise<PageResult<__PASCAL__Row>> {
  return http.get<PageResult<__PASCAL__Row>>(BASE, { params: query, silent: true });
}

export function fetch__PASCAL__(id: string): Promise<__PASCAL__Row> {
  return http.get<__PASCAL__Row>(`${BASE}/${id}`);
}

export function save__PASCAL__(payload: __PASCAL__Form & { id: string }): Promise<void> {
  return http.post<void>(BASE, payload);
}
