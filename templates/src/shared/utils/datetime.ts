import dayjs from 'dayjs';

export const DATETIME_FORMAT = 'YYYY-MM-DD HH:mm:ss';
export const DATE_FORMAT = 'YYYY-MM-DD';

/**
 * 时间格式化：后端返回字符串时**不要** new Date(str) ——
 * 「2024-01-01」会被按本地时区解析，在 UTC+8 以外的机器上整体偏一天。
 * dayjs 的解析规则一致，且不会因宿主时区跳日。
 */
export function formatDateTime(value?: string | number | null): string {
  if (value === undefined || value === null || value === '') return '--';
  const date = dayjs(value);
  return date.isValid() ? date.format(DATETIME_FORMAT) : '--';
}

export function formatDate(value?: string | number | null): string {
  if (value === undefined || value === null || value === '') return '--';
  const date = dayjs(value);
  return date.isValid() ? date.format(DATE_FORMAT) : '--';
}
