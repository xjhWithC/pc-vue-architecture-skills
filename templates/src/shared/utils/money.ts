/**
 * 金额工具：前后端一律用**分**（整数）传输，只在展示时转元。
 * 为什么不用浮点：0.1 + 0.2 !== 0.3；100 万条单据里的 0.01 误差会被财务一眼看出。
 */
export function fenToYuan(fen: number): string {
  if (!Number.isFinite(fen)) return '--';
  const sign = fen < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(fen));
  const yuan = Math.floor(abs / 100);
  const cent = abs % 100;
  return `${sign}${yuan}.${String(cent).padStart(2, '0')}`;
}

/** 元字符串 → 分；非法输入返回 null（调用方决定如何提示，这里不抛） */
export function yuanToFen(yuan: string): number | null {
  const text = yuan.trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) return null;
  const negative = text.startsWith('-');
  const body = negative ? text.slice(1) : text;
  const [intPart, decPart = ''] = body.split('.');
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, '0'));
  return negative ? -cents : cents;
}
