import type { Id } from '@/api/types';

/** 业务状态：字面量联合；新增状态时同步补状态机（见 references/data-and-table.md §11） */
export type __PASCAL__Status = 'enabled' | 'disabled';

export interface __PASCAL__Row {
  id: Id;
  code: string;
  name: string;
  status: __PASCAL__Status;
  createdAt: string;
}

export interface __PASCAL__Query {
  keyword: string;
  status: string;
  page: number;
  pageSize: number;
}

export interface __PASCAL__Form {
  code: string;
  name: string;
  status: __PASCAL__Status;
  remark: string;
}
