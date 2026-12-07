import type { Block, Course } from "./types";

interface TimeSpan {
  day: number;
  start: number;
  end: number;
}

/** Two spans clash only when they share time: one ending as the other starts is fine. */
export function overlaps(a: TimeSpan, b: TimeSpan): boolean {
  return a.day === b.day && a.start < b.end && b.start < a.end;
}

export interface Conflict {
  a: Block;
  b: Block;
  day: number;
  start: number;
  end: number;
}

export function findConflicts(blocks: Block[]): Conflict[] {
  const conflicts: Conflict[] = [];
  blocks.forEach((a, i) => {
    for (const b of blocks.slice(i + 1)) {
      if (!overlaps(a, b)) continue;
      conflicts.push({
        a,
        b,
        day: a.day,
        start: Math.max(a.start, b.start),
        end: Math.min(a.end, b.end),
      });
    }
  });
  return conflicts.sort((x, y) => x.day - y.day || x.start - y.start);
}

export interface ExclusionPair {
  a: string;
  b: string;
}

/** Pairs of selected courses where either one lists the other as an exclusion. */
export function findExclusions(codes: string[], courses: readonly Course[]): ExclusionPair[] {
  const excludes = (from: string, to: string) =>
    courses.find((c) => c.code === from)?.exclusions.includes(to) ?? false;
  const pairs: ExclusionPair[] = [];
  codes.forEach((a, i) => {
    for (const b of codes.slice(i + 1)) {
      if (excludes(a, b) || excludes(b, a)) pairs.push({ a, b });
    }
  });
  return pairs;
}

export interface Slot {
  col: number;
  cols: number;
}

/**
 * Side-by-side layout: blocks that overlap (directly or through a chain) form a cluster, and
 * every block in a cluster gets an equal share of the day column, so two clashing blocks
 * take half each.
 */
export function layoutBlocks(blocks: Block[]): Map<string, Slot> {
  const slots = new Map<string, Slot>();
  const days = new Set(blocks.map((b) => b.day));
  for (const day of days) {
    const sorted = blocks
      .filter((b) => b.day === day)
      .sort((a, b) => a.start - b.start || a.end - b.end);
    let cluster: { key: string; col: number }[] = [];
    let columnEnds: number[] = [];
    let clusterEnd = -1;
    const flush = () => {
      for (const item of cluster) slots.set(item.key, { col: item.col, cols: columnEnds.length });
      cluster = [];
      columnEnds = [];
    };
    for (const block of sorted) {
      if (block.start >= clusterEnd) flush();
      let col = columnEnds.findIndex((end) => end <= block.start);
      if (col === -1) col = columnEnds.length;
      columnEnds[col] = block.end;
      cluster.push({ key: block.key, col });
      clusterEnd = Math.max(clusterEnd, block.end);
    }
    flush();
  }
  return slots;
}

export interface ConflictGroup {
  a: Block;
  b: Block;
  days: number[];
  start: number;
  end: number;
}

/** 同一对班别、同一重叠区间的冲突合并成一行，days 为发生的星期。 */
export function groupConflicts(conflicts: Conflict[]): ConflictGroup[] {
  const groups = new Map<string, ConflictGroup>();
  for (const conflict of conflicts) {
    const key = `${conflict.a.code}:${conflict.a.sectionId}|${conflict.b.code}:${conflict.b.sectionId}|${conflict.start}|${conflict.end}`;
    const existing = groups.get(key);
    if (existing) {
      if (!existing.days.includes(conflict.day)) existing.days.push(conflict.day);
    } else {
      groups.set(key, {
        a: conflict.a,
        b: conflict.b,
        days: [conflict.day],
        start: conflict.start,
        end: conflict.end,
      });
    }
  }
  for (const group of groups.values()) group.days.sort((x, y) => x - y);
  return [...groups.values()];
}
