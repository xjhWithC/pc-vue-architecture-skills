import { endpoints } from '@/api/endpoints';
import { http } from '@/api/http';
import type { PageResult } from '@/api/types';

import type { OrderDetail, OrderForm, OrderQuery, OrderRow } from './types';

/** 列表：silent 由页面自己渲染错误态，避免全局 toast 与错误页同时出现 */
export function fetchOrders(query: OrderQuery): Promise<PageResult<OrderRow>> {
  return http.get<PageResult<OrderRow>>(endpoints.example.list, { params: query, silent: true });
}

export function fetchOrder(id: string): Promise<OrderDetail> {
  return http.get<OrderDetail>(endpoints.example.detail(id));
}

/** 提交体：amountYuan 是表单态（元/字符串），落库前必须换成 amountFen，故从 OrderForm 里剔除 */
export type OrderSavePayload = Omit<OrderForm, 'amountYuan'> & { id: string; amountFen: number };

export function saveOrder(payload: OrderSavePayload): Promise<void> {
  return http.post<void>(endpoints.example.save, payload);
}
