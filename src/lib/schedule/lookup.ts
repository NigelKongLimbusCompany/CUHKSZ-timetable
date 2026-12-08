import type { Course } from "./types";

/** 课程检索用的预归一化文本：每个课程只 toLowerCase 一次，而不是每次按键重算。 */
export interface CourseSearchText {
  code: string;
  codeCompact: string;
  name: string;
  nameCompact: string;
}

export function buildSearchText(courses: readonly Course[]): Map<string, CourseSearchText> {
  const index = new Map<string, CourseSearchText>();
  for (const course of courses) {
    index.set(course.code, {
      code: course.code.toLowerCase(),
      codeCompact: course.code.toLowerCase().replace(/\s+/g, ""),
      name: course.name.toLowerCase(),
      nameCompact: course.name.toLowerCase().replace(/\s+/g, ""),
    });
  }
  return index;
}

/** 关键词命中：保留原来的「带空格也能命中 CSC 3001」行为。 */
export function matchesKeyword(
  text: CourseSearchText | undefined,
  keyword: string,
  keywordCompact: string,
): boolean {
  if (!text) return false;
  return (
    text.code.includes(keyword) ||
    text.codeCompact.includes(keywordCompact) ||
    text.name.includes(keyword) ||
    text.nameCompact.includes(keywordCompact)
  );
}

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
