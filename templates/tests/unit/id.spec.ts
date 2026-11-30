import { describe, expect, it } from 'vitest';

import { toId } from '@/shared/utils/id';

describe('toId', () => {
  it('字符串与数字都收敛成 string', () => {
    expect(toId('100')).toBe('100');
    expect(toId(100)).toBe('100');
  });

  it('超过 2^53 的 ID 进入 JS 时已经丢精度 —— 所以接口契约必须是 string', () => {
    // 用字符串构造，避免源码里的数字字面量被 lint 的 no-loss-of-precision 拦下；
    // 而真实后端如果直接返回 JSON number，前端拿到的就已经是这个"被改过的"值。
    const alreadyLost = Number('9007199254740993');
    expect(toId(alreadyLost)).toBe('9007199254740992');
  });
});
