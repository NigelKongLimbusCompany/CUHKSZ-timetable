import { COURSES } from "./courses";
import type { Course } from "./types";

/** 课程目录的索引：多处按代码查找，避免每次线性扫 1243 门课。 */
export const COURSE_BY_CODE: ReadonlyMap<string, Course> = new Map(
  COURSES.map((course) => [course.code, course]),
);
