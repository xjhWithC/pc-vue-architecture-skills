import { describe, expect, it } from 'vitest';

import { fenToYuan, yuanToFen } from '@/shared/utils/money';

describe('money', () => {
  it('分 → 元：永远两位小数', () => {
    expect(fenToYuan(0)).toBe('0.00');
    expect(fenToYuan(1)).toBe('0.01');
    expect(fenToYuan(123456)).toBe('1234.56');
    expect(fenToYuan(-5)).toBe('-0.05');
  });

  it('非法数字给占位符，不抛异常（UI 不该因数据脏而白屏）', () => {
    expect(fenToYuan(Number.NaN)).toBe('--');
  });

  it('元 → 分：只接受最多两位小数', () => {
    expect(yuanToFen('12.34')).toBe(1234);
    expect(yuanToFen('12.3')).toBe(1230);
    expect(yuanToFen('12')).toBe(1200);
    expect(yuanToFen('12.345')).toBeNull();
    expect(yuanToFen('abc')).toBeNull();
  });
});
