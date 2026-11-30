/**
 * ID 一律 string。后端 long 超过 2^53 后，JSON.parse 出来的数字**已经**丢精度，
 * 再转 string 也救不回来 —— 所以契约层必须一开始就要求 string。
 * 这个函数的存在意义：把"顺手写 Number(id)"的成本抬高，并在单测里把危害显性化。
 */
export function toId(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value);
}
