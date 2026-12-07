/** 在结果列表里移动选中项；列表为空时返回 -1。 */
export function moveSelection(current: number, count: number, delta: number): number {
  if (count <= 0) return -1;
  if (current < 0) return delta > 0 ? 0 : count - 1;
  return (current + delta + count) % count;
}
