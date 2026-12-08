import type { Course } from "./types";

/**
 * 互斥关系索引：code → 与它互斥的课程代码。
 * 原来每次选课变化都要扫一遍全部课程，现在按索引直接取。
 */
export function buildExclusionIndex(courses: readonly Course[]): Map<string, readonly string[]> {
  const index = new Map<string, string[]>();
  const add = (from: string, to: string) => {
    const list = index.get(from);
    if (list) {
      if (!list.includes(to)) list.push(to);
    } else {
      index.set(from, [to]);
    }
  };
  for (const course of courses) {
    for (const other of course.exclusions) {
      add(course.code, other);
      // 互斥是双向的：课程目录里可能只写在一侧。
      add(other, course.code);
    }
  }
  return index;
}

export function blockedBySelection(
  index: Map<string, readonly string[]>,
  selected: readonly string[],
): Set<string> {
  const blocked = new Set<string>();
  for (const code of selected) {
    for (const other of index.get(code) ?? []) blocked.add(other);
    blocked.add(code);
  }
  return blocked;
}

/**
 * 2 元组倒排索引：把「每次都扫 1243 门课 string.includes」换成倒排表交集。
 */
export interface SearchIndex {
  courses: readonly Course[];
  haystacks: readonly string[];
  grams: Map<string, readonly number[]>;
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, "");

export function buildGramIndex(courses: readonly Course[]): SearchIndex {
  const haystacks: string[] = [];
  const grams = new Map<string, number[]>();
  courses.forEach((course, index) => {
    const haystack = normalize(course.code) + "|" + normalize(course.name);
    haystacks.push(haystack);
    const seen = new Set<string>();
    for (let i = 0; i < haystack.length - 1; i += 1) {
      const gram = haystack.slice(i, i + 2);
      if (gram.includes("|") || seen.has(gram)) continue;
      seen.add(gram);
      const bucket = grams.get(gram);
      if (bucket) bucket.push(index);
      else grams.set(gram, [index]);
    }
  });
  return { courses, haystacks, grams };
}

/** 返回命中课程的代码集合；空查询返回 null 表示「不过滤」。 */
export function searchCodes(index: SearchIndex, query: string): Set<string> | null {
  const compact = normalize(query);
  if (compact === "") return null;
  const hits = new Set<string>();
  if (compact.length < 2) {
    index.haystacks.forEach((haystack, i) => {
      if (haystack.includes(compact)) hits.add(index.courses[i]!.code);
    });
    return hits;
  }
  let candidates: number[] | null = null;
  for (let i = 0; i < compact.length - 1; i += 1) {
    const bucket = index.grams.get(compact.slice(i, i + 2));
    if (!bucket) return hits;
    if (candidates === null) {
      candidates = [...bucket];
    } else {
      const set = new Set(bucket);
      candidates = candidates.filter((idx) => set.has(idx));
    }
    if (candidates.length === 0) return hits;
  }
  for (const i of candidates ?? []) {
    if (index.haystacks[i]!.includes(compact)) hits.add(index.courses[i]!.code);
  }
  return hits;
}

/** 课程代码 → 课程。按数组身份缓存，避免每次解析链接 / 重排都重建 1243 项 Map。 */
const courseIndexCache = new WeakMap<readonly Course[], Map<string, Course>>();
export function courseIndex(courses: readonly Course[]): Map<string, Course> {
  let map = courseIndexCache.get(courses);
  if (!map) {
    map = new Map(courses.map((course) => [course.code, course]));
    courseIndexCache.set(courses, map);
  }
  return map;
}
