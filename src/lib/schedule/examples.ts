import type { Term } from "./types";

/** 「载入示例」按学期给一组真有上课时间的课。 */
export const EXAMPLE_CODES_BY_TERM: Record<Term, readonly string[]> = {
  FALL: ["STA2001", "MAT1001", "ACT3011"],
  SPRING: ["STA2001", "ACT3011", "CSC3002"],
};
