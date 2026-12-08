import { COURSES } from "../src/lib/schedule/courses";
import { writeFileSync } from "node:fs";

/**
 * 把课程目录重写成「字符串池 + 数组元组」的紧凑形式。
 * 用法：bun scripts/compact-courses.ts（会用当前 courses.ts 的数据重新生成它自己）
 */
const TERMS = ["FALL", "SPRING"] as const;
const TYPES = ["LEC", "TUT", "LAB", "THE", "SEM"] as const;
const pool: string[] = [];
const poolIndex = new Map<string, number>();
const s = (value: string) => {
  let idx = poolIndex.get(value);
  if (idx === undefined) {
    idx = pool.length;
    pool.push(value);
    poolIndex.set(value, idx);
  }
  return idx;
};

const raw = COURSES.map((course) => [
  s(course.code),
  s(course.name),
  course.credits,
  s(course.language),
  course.quota,
  s(course.school),
  course.level === "PG" ? 1 : 0,
  course.terms.map((term) => TERMS.indexOf(term)),
  course.prerequisites.map(s),
  course.exclusions.map(s),
  s(course.note),
  course.sections.map((section) => [
    s(section.id),
    TERMS.indexOf(section.term),
    TYPES.indexOf(section.type),
    s(section.label),
    s(section.instructor),
    section.meetings.map((meeting) => [
      meeting.day,
      meeting.start,
      meeting.end,
      s(meeting.location),
    ]),
  ]),
]);

const output = `// 由 scripts/compact-courses.ts 从原始课程目录生成，勿手改。
import { applyCuratedRelations } from "./relations";
import type { Course, Meeting, Section, SectionType, Term } from "./types";

const TERMS = ${JSON.stringify(TERMS)} as const;
const TYPES = ${JSON.stringify(TYPES)} as const;

/** 去重后的字符串表：课名、教师、教室等重复字符串只存一份。 */
const S = ${JSON.stringify(pool)};

type RawMeeting = [number, number, number, number];
type RawSection = [number, number, number, number, number, RawMeeting[]];
type RawCourse = [
  number, number, number, number, number, number, number,
  number[], number[], number[], number, RawSection[],
];

const RAW: RawCourse[] = ${JSON.stringify(raw)};

export const COURSES: readonly Course[] = RAW.map((row) => {
  const [code, name, credits, language, quota, school, level, terms, prerequisites, exclusions, note, sections] = row;
  return {
    code: S[code] as string,
    name: S[name] as string,
    credits,
    language: S[language] as string,
    quota,
    school: S[school] as string,
    level: level === 1 ? "PG" : "UG",
    terms: terms.map((term) => TERMS[term] as Term),
    prerequisites: prerequisites.map((index) => S[index] as string),
    exclusions: exclusions.map((index) => S[index] as string),
    note: S[note] as string,
    sections: sections.map(([id, term, type, label, instructor, meetings]): Section => ({
      id: S[id] as string,
      term: TERMS[term] as Term,
      type: TYPES[type] as SectionType,
      label: S[label] as string,
      instructor: S[instructor] as string,
      meetings: meetings.map(([day, start, end, location]): Meeting => ({
        day,
        start,
        end,
        location: S[location] as string,
      })),
    })),
  };
});

// 目录本身没有互斥字段；把手工维护的「二选一」关系合并进来。
applyCuratedRelations(COURSES);
`;

writeFileSync("src/lib/schedule/courses.ts", output, "utf8");
console.log(
  "已生成 courses.ts：",
  (Buffer.byteLength(output) / 1024).toFixed(0),
  "KB，课程",
  COURSES.length,
);
