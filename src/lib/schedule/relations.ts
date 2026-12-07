import type { Course } from "./types";

/** 课程目录没有互斥字段；只收学校培养方案里明写的「二选一」关系。 */
export const CURATED_EXCLUSIONS: readonly (readonly [string, string])[] = [
  // CSE school package: "CSC1001+1002 或 CSC1003+1004 二選一"
  ["CSC1001", "CSC1003"],
  // "可選 STA2001H" / "可選 DDA3020H"
  ["STA2001", "STA2001H"],
  ["DDA3020", "DDA3020H"],
];

/** Adds the curated pairs to both sides of each relation, skipping codes the catalogue lacks. */
export function applyCuratedRelations(courses: readonly Course[]): void {
  const byCode = new Map(courses.map((course) => [course.code, course]));
  for (const [leftCode, rightCode] of CURATED_EXCLUSIONS) {
    const left = byCode.get(leftCode);
    const right = byCode.get(rightCode);
    if (!left || !right) continue;
    if (!left.exclusions.includes(rightCode)) left.exclusions.push(rightCode);
    if (!right.exclusions.includes(leftCode)) right.exclusions.push(leftCode);
  }
}
