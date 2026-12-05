import { describe, expect, it } from "vitest";

import { findConflicts, findExclusions, layoutBlocks, overlaps } from "@/lib/schedule/conflicts";
import { COURSES } from "@/lib/schedule/courses";
import {
  addCourse,
  EMPTY_STATE,
  resolveBlocks,
  setColors,
  setMeetings,
  setPick,
} from "@/lib/schedule/state";
import type { Block, Course, PlanState } from "@/lib/schedule/types";
import { decodeState, encodeState } from "@/lib/schedule/url-state";

function course(code: string): Course {
  const found = COURSES.find((c) => c.code === code);
  if (!found) throw new Error(`missing ${code}`);
  return found;
}

function block(key: string, day: number, start: number, end: number): Block {
  return {
    key,
    code: key,
    sectionId: "L1",
    label: "LEC 01",
    day,
    start,
    end,
    location: "",
    instructor: "",
    bg: "#000000",
    fg: "#ffffff",
  };
}

describe("time conflicts", () => {
  it("flags two slots that share time on the same day", () => {
    expect(overlaps({ day: 1, start: 630, end: 710 }, { day: 1, start: 700, end: 760 })).toBe(true);
  });

  it("does not flag slots that only touch, or that fall on different days", () => {
    expect(overlaps({ day: 1, start: 540, end: 620 }, { day: 1, start: 620, end: 700 })).toBe(
      false,
    );
    expect(overlaps({ day: 1, start: 630, end: 710 }, { day: 2, start: 630, end: 710 })).toBe(
      false,
    );
  });

  it("reports the clashing courses and the shared time span", () => {
    const conflicts = findConflicts([
      block("A", 3, 630, 710),
      block("B", 3, 690, 760),
      block("C", 4, 630, 710),
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({ day: 3, start: 690, end: 710 });
    expect([conflicts[0]?.a.code, conflicts[0]?.b.code]).toEqual(["A", "B"]);
  });
});

describe("exclusions", () => {
  it("flags selected courses that are exclusions of each other, in either direction", () => {
    const oneWay: Course[] = [
      { ...course("STA2001"), exclusions: [] },
      { ...course("ECO2121"), exclusions: ["STA2001"] },
    ];
    expect(findExclusions(["STA2001", "ECO2121"], oneWay)).toEqual([
      { a: "STA2001", b: "ECO2121" },
    ]);
    expect(findExclusions(["STA2001", "CSS3310"], COURSES)).toEqual([]);
  });
});

describe("side-by-side layout", () => {
  it("gives two clashing blocks half the column each", () => {
    const slots = layoutBlocks([block("A", 1, 630, 710), block("B", 1, 630, 710)]);
    expect(slots.get("A")).toEqual({ col: 0, cols: 2 });
    expect(slots.get("B")).toEqual({ col: 1, cols: 2 });
  });

  it("keeps a block with no clash at full width and splits three ways for three", () => {
    const slots = layoutBlocks([
      block("A", 1, 630, 710),
      block("B", 1, 640, 700),
      block("C", 1, 650, 720),
      block("D", 1, 800, 850),
    ]);
    expect(slots.get("C")).toEqual({ col: 2, cols: 3 });
    expect(slots.get("D")).toEqual({ col: 0, cols: 1 });
  });
});

describe("link sharing", () => {
  it("restores courses, chosen sections, colors and edited time slots from the link", () => {
    let state: PlanState = addCourse(addCourse(EMPTY_STATE, course("STA2001")), course("PHY1001"));
    state = setPick(state, "STA2001", "TUT", "T3");
    state = setColors(state, "PHY1001", { bg: "#123abc", fg: "#fefefe" });
    state = setMeetings(state, "STA2001", "L1", [
      { day: 5, start: 600, end: 680, location: "新教室 A" },
    ]);
    state = setMeetings(state, "PHY1001", "X", [
      { day: 6, start: 1140, end: 1200, location: "答疑" },
    ]);

    const restored = decodeState(encodeState(state), COURSES);

    expect(restored).toEqual(state);
    expect(resolveBlocks(restored, COURSES)).toEqual(resolveBlocks(state, COURSES));
  });

  it("ignores unknown courses and falls back to the first section for unknown ones", () => {
    const restored = decodeState({ s: "ZZZ9999-L1-000000-ffffff_CSS3310-L9-zzz-ffffff" }, COURSES);
    expect(restored.selections.map((s) => s.code)).toEqual(["CSS3310"]);
    expect(restored.selections[0]?.picks).toEqual({ LEC: "L1" });
  });

  it("writes nothing to the link for an empty timetable", () => {
    expect(encodeState(EMPTY_STATE)).toEqual({});
  });
});
