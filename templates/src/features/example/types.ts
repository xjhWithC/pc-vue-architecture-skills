import type { Id } from '@/api/types';

export type OrderStatus = 'draft' | 'paid' | 'closed';

export interface OrderRow {
  id: Id;
  orderNo: string;
  customer: string;
  /** 金额一律用「分」传输（整数），展示时才转元 */
  amountFen: number;
  status: OrderStatus;
  createdAt: string;
}

export interface OrderDetail extends OrderRow {
  remark: string;
}

export interface OrderQuery {
  keyword: string;
  status: string;
  page: number;
  pageSize: number;
}

export interface OrderForm {
  customer: string;
  /** 表单里是"元"的字符串，提交前转成分；不要在表单里存浮点 */
  amountYuan: string;
  status: OrderStatus;
  remark: string;
}
