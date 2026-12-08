import { describe, expect, it } from "vitest";

import { findConflicts, findExclusions, layoutBlocks, overlaps } from "@/lib/schedule/conflicts";
import { COURSES } from "@/lib/schedule/courses";
import { buildCalendar, formatIcsDateTime, mondayOfWeek, nextMonday } from "@/lib/schedule/ics";
import { moveSelection } from "@/lib/schedule/search-nav";
import { PRESETS } from "@/lib/schedule/palette";
import {
  addCourse,
  emptyPlan,
  fittingPicks,
  resolveBlocks,
  setColors,
  setMeetings,
  setPick,
  switchTerm,
} from "@/lib/schedule/state";
import {
  CUSTOM_SECTION_ID,
  type Block,
  type Course,
  type PlanState,
  type Section,
  type SectionType,
} from "@/lib/schedule/types";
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

/** Section ids in the real course data look like "FALL_L03", i.e. they contain the character that
 * used to separate selections in the link, so these fixtures keep that shape on purpose. */
function section(id: string, type: SectionType, day: number, start = 540): Section {
  return {
    id,
    term: "FALL",
    type,
    label: `${type} ${id.slice(-2)}`,
    instructor: "TBA",
    meetings: [{ day, start, end: start + 80, location: "LT-1" }],
  };
}

const ALPHA: Course = {
  code: "ALPHA1000",
  name: "Fixture Alpha",
  credits: 3,
  language: "English",
  quota: 40,
  school: "SDS",
  level: "UG",
  terms: ["FALL"],
  prerequisites: [],
  exclusions: [],
  note: "",
  sections: [
    section("FALL_L01", "LEC", 1),
    section("FALL_L03", "LEC", 1, 700),
    section("FALL_T01", "TUT", 2),
  ],
};

const BETA: Course = {
  ...ALPHA,
  code: "BETA2000",
  name: "Fixture Beta",
  sections: [section("FALL_L02", "LEC", 3)],
};

const FIXTURES: Course[] = [ALPHA, BETA];

describe("link sharing", () => {
  it("restores courses, chosen sections, colors and edited time slots from the link", () => {
    let state: PlanState = addCourse(addCourse(emptyPlan("FALL"), ALPHA), BETA);
    state = setPick(state, "ALPHA1000", "LEC", "FALL_L03");
    state = setPick(state, "ALPHA1000", "TUT", "FALL_T01");
    state = setColors(state, "BETA2000", { bg: "#123abc", fg: "#fefefe" });
    state = setMeetings(state, "ALPHA1000", "FALL_L01", [
      { day: 5, start: 600, end: 680, location: "新教室 A" },
    ]);
    state = setMeetings(state, "ALPHA1000", CUSTOM_SECTION_ID, [
      { day: 6, start: 1140, end: 1200, location: "答疑" },
    ]);

    const restored = decodeState(encodeState(state), FIXTURES);

    expect(restored).toEqual(state);
    expect(resolveBlocks(restored, FIXTURES)).toEqual(resolveBlocks(state, FIXTURES));
  });

  it("keeps every selection apart and keeps the section the user picked", () => {
    let state: PlanState = addCourse(addCourse(emptyPlan("FALL"), ALPHA), BETA);
    state = setPick(state, "ALPHA1000", "LEC", "FALL_L03");

    const search = encodeState(state);
    const restored = decodeState(search, FIXTURES);

    expect(search.s?.split("~")).toHaveLength(2);
    expect(restored.selections.map((s) => s.code)).toEqual(["ALPHA1000", "BETA2000"]);
    expect(restored.selections[0]?.picks).toEqual({ LEC: "FALL_L03", TUT: "FALL_T01" });
  });

  it("drops unknown courses and falls back to the first section for unknown ids", () => {
    const restored = decodeState(
      { s: "ZZZ9999-FALL_L01-000000-ffffff~ALPHA1000-NOPE-zzz-ffffff" },
      FIXTURES,
    );

    expect(restored.selections.map((s) => s.code)).toEqual(["ALPHA1000"]);
    expect(restored.selections[0]?.picks).toEqual({ LEC: "FALL_L01", TUT: "FALL_T01" });
    expect(restored.selections[0]?.bg).toBe(PRESETS[0]?.bg);
    expect(restored.selections[0]?.fg).toBe(PRESETS[0]?.fg);
  });

  it("writes nothing to the link for an empty timetable", () => {
    expect(encodeState(emptyPlan("FALL"))).toEqual({ t: "FALL" });
  });
});

describe("resolved blocks", () => {
  it("never emits a block the calendar cannot draw", () => {
    const undrawable: string[] = [];
    for (const course of COURSES) {
      for (const block of resolveBlocks(addCourse(emptyPlan("FALL"), course), COURSES)) {
        const drawable =
          block.end > block.start && block.day >= 1 && block.day <= 6 && block.start >= 0;
        if (!drawable) {
          undrawable.push(
            `${course.code} ${block.sectionId} day=${block.day} ${block.start}–${block.end}`,
          );
        }
      }
    }
    expect(undrawable.length, undrawable.slice(0, 5).join("\n")).toBe(0);
  });

  it("never pairs a section with itself as a conflict", () => {
    const selfConflicts: string[] = [];
    for (const course of COURSES) {
      const state = addCourse(emptyPlan("FALL"), course);
      for (const conflict of findConflicts(resolveBlocks(state, COURSES))) {
        if (conflict.a.sectionId === conflict.b.sectionId) {
          selfConflicts.push(
            `${course.code} ${conflict.a.sectionId} day=${conflict.day} ${conflict.start}–${conflict.end}`,
          );
        }
      }
    }
    expect(selfConflicts.length, selfConflicts.slice(0, 5).join("\n")).toBe(0);
  });

  it("tags each block with the term of the section it came from", () => {
    const course = COURSES.find((c) => c.code === "STA2001")!;
    const state = addCourse(emptyPlan("SPRING"), course);
    const blocks = resolveBlocks(state, COURSES);
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.every((block) => block.term === "SPRING")).toBe(true);
  });
});

describe("plan semester", () => {
  const sta = () => COURSES.find((c) => c.code === "STA2001")!;

  it("round-trips the semester through the shared link", () => {
    const spring = setPick(addCourse(emptyPlan("SPRING"), sta()), "STA2001", "LEC", "SPRING_L01");

    const search = encodeState(spring);
    expect(search.t).toBe("SPRING");

    const restored = decodeState(search, COURSES);
    expect(restored.term).toBe("SPRING");
    expect(restored.selections[0]?.picks).toEqual({ LEC: "SPRING_L01" });
  });

  it("drops courses the new semester does not offer and re-picks the rest", () => {
    const fall = addCourse(
      addCourse(emptyPlan("FALL"), sta()),
      COURSES.find((c) => c.code === "MAT1001")!,
    );
    expect(fall.selections).toHaveLength(2);

    const { state, dropped } = switchTerm(fall, "SPRING", COURSES);

    expect(state.term).toBe("SPRING");
    expect(dropped).toEqual(["MAT1001"]);
    expect(state.selections.map((s) => s.code)).toEqual(["STA2001"]);
    expect(state.selections[0]?.picks).toEqual({ LEC: "SPRING_L01" });
  });

  it("keeps the chosen colours when switching semester", () => {
    const fall = setColors(addCourse(emptyPlan("FALL"), sta()), "STA2001", {
      bg: "#123abc",
      fg: "#fefefe",
    });
    const { state } = switchTerm(fall, "SPRING", COURSES);
    expect(state.selections[0]?.bg).toBe("#123abc");
    expect(state.selections[0]?.fg).toBe("#fefefe");
  });

  it("infers the semester for links written before t existed", () => {
    const restored = decodeState({ s: "STA2001-SPRING_L01-2f6f5e-ffffff" }, COURSES);
    expect(restored.term).toBe("SPRING");
  });
});

describe("search result navigation", () => {
  it("moves, wraps and starts from either end", () => {
    expect(moveSelection(-1, 3, 1)).toBe(0);
    expect(moveSelection(-1, 3, -1)).toBe(2);
    expect(moveSelection(2, 3, 1)).toBe(0);
    expect(moveSelection(0, 3, -1)).toBe(2);
  });

  it("returns -1 when there is nothing to select", () => {
    expect(moveSelection(0, 0, 1)).toBe(-1);
  });
});

describe("meetings that cannot be drawn are unusable", () => {
  it("treats a Sunday-only section as having no time", () => {
    const course = COURSES.find((c) => c.code === "ECO6128")!;
    const state = addCourse(emptyPlan("SPRING"), course);
    expect(resolveBlocks(state, COURSES)).toHaveLength(0);
    expect(fittingPicks(state, course, [])).toBeNull();
  });
});

describe("a plan only shows sections of its semester", () => {
  it("falls back to the current semester when a pick points elsewhere", () => {
    const course = COURSES.find((c) => c.code === "STA2001")!;
    const state = setPick(addCourse(emptyPlan("FALL"), course), "STA2001", "LEC", "SPRING_L01");
    const terms = resolveBlocks(state, COURSES).map((block) => block.term);
    expect(terms.length).toBeGreaterThan(0);
    expect(terms.every((term) => term === "FALL")).toBe(true);
  });
});

describe("fitting never reaches into another semester", () => {
  it("only returns sections of the requested term", () => {
    for (const course of COURSES.filter((c) => c.terms.includes("FALL"))) {
      const picks = fittingPicks(emptyPlan("FALL"), course, [], "FALL");
      if (!picks) continue;
      for (const id of Object.values(picks)) {
        expect(course.sections.find((s) => s.id === id)?.term, `${course.code} ${id}`).toBe("FALL");
      }
    }
  });

  it("returns null when the only usable sections are in another term", () => {
    const course = COURSES.find((c) => c.code === "BSC6212B")!;
    expect(fittingPicks(emptyPlan("FALL"), course, [], "FALL")).toBeNull();
  });
});

describe("a plan only holds courses of its semester", () => {
  it("ignores a course the semester does not offer", () => {
    const springOnly = COURSES.find((c) => c.code === "ACT3121")!;
    const state = addCourse(emptyPlan("FALL"), springOnly);
    expect(state.selections).toHaveLength(0);
  });
});

describe("default section choice", () => {
  it("prefers a section of the plan's semester", () => {
    const state = addCourse(
      emptyPlan("FALL"),
      COURSES.find((c) => c.code === "STA2001")!,
    );
    expect(state.selections[0]?.picks.LEC?.startsWith("FALL_")).toBe(true);
  });
});

describe("link decoding is total", () => {
  it("never throws on malformed or hostile input", () => {
    const inputs: Array<Record<string, string>> = [
      {},
      { s: "" },
      { s: "~" },
      { s: "-" },
      { s: "~~~" },
      { s: "ABC-DEF" },
      { s: "A".repeat(5000) },
      { s: "STA2001", o: "%%%" },
      { s: "STA2001", o: "abc" },
      { s: "STA2001", o: "AAAAAAAA" },
      { t: "SUMMER", s: "STA2001-FALL_L01-2f6f5e-ffffff" },
    ];
    for (const search of inputs) {
      expect(() => decodeState(search, COURSES)).not.toThrow();
    }
  });

  it("keeps custom time slots and colours through a round trip", () => {
    const course = COURSES.find((c) => c.code === "STA2001")!;
    const custom = { day: 3, start: 600, end: 660, location: "Library" };
    const state = setMeetings(
      setColors(addCourse(emptyPlan("FALL"), course), "STA2001", { bg: "#123456", fg: "#ffffff" }),
      "STA2001",
      CUSTOM_SECTION_ID,
      [custom],
    );

    const restored = decodeState(encodeState(state), COURSES);

    expect(restored.term).toBe("FALL");
    expect(restored.selections[0]?.bg).toBe("#123456");
    expect(restored.selections[0]?.picks).toEqual(state.selections[0]?.picks);
    expect(restored.overrides["STA2001"]?.[CUSTOM_SECTION_ID]).toEqual([custom]);
  });
});

describe("switching term keeps only the new term's edits", () => {
  const course = () => COURSES.find((c) => c.code === "STA2001")!;

  it("drops overrides that point at the old semester's sections", () => {
    const state = setMeetings(addCourse(emptyPlan("FALL"), course()), "STA2001", "FALL_L01", [
      { day: 1, start: 600, end: 660, location: "X" },
    ]);
    const { state: spring } = switchTerm(state, "SPRING", COURSES);
    expect(spring.overrides["STA2001"]?.["FALL_L01"]).toBeUndefined();
  });

  it("re-picks sections so the new semester stays conflict free", () => {
    let state = emptyPlan("FALL");
    for (const code of ["ACT3011", "CLC1201"]) {
      const course = COURSES.find((c) => c.code === code)!;
      const occupied = resolveBlocks(state, COURSES).map((block) => ({
        day: block.day,
        start: block.start,
        end: block.end,
        location: block.location,
      }));
      state = addCourse(state, course, fittingPicks(state, course, occupied, "FALL") ?? undefined);
    }

    const { state: spring, dropped } = switchTerm(state, "SPRING", COURSES);

    expect(dropped).toEqual([]);
    expect(spring.selections).toHaveLength(2);
    expect(findConflicts(resolveBlocks(spring, COURSES))).toHaveLength(0);
  });

  it("uses the better order when a greedy pass leaves a clash", () => {
    let state = emptyPlan("FALL");
    for (const course of COURSES.filter((c) => c.terms.includes("FALL"))) {
      if (state.selections.length >= 10) break;
      const occupied = resolveBlocks(state, COURSES).map((block) => ({
        day: block.day,
        start: block.start,
        end: block.end,
        location: block.location,
      }));
      const picks = fittingPicks(state, course, occupied, "FALL");
      if (picks) state = addCourse(state, course, picks);
    }

    const { state: spring } = switchTerm(state, "SPRING", COURSES);

    expect(spring.selections).toHaveLength(state.selections.length);
    expect(findConflicts(resolveBlocks(spring, COURSES))).toHaveLength(0);
  });

  it("keeps the user's own extra time slots", () => {
    const custom = [{ day: 5, start: 700, end: 760, location: "Y" }];
    const state = setMeetings(
      addCourse(emptyPlan("FALL"), course()),
      "STA2001",
      CUSTOM_SECTION_ID,
      custom,
    );
    const { state: spring } = switchTerm(state, "SPRING", COURSES);
    expect(spring.overrides["STA2001"]?.[CUSTOM_SECTION_ID]).toEqual(custom);
  });
});

describe("link round trip over generated timetables", () => {
  it("restores random plans exactly", () => {
    let seed = 7;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const pool = COURSES.filter((course) => course.sections.length > 0);

    for (let round = 0; round < 40; round += 1) {
      const term = rand() < 0.5 ? "FALL" : "SPRING";
      let state = emptyPlan(term);
      const count = 1 + Math.floor(rand() * 5);
      for (let k = 0; k < count; k += 1) {
        state = addCourse(state, pool[Math.floor(rand() * pool.length)]!);
      }

      const restored = decodeState(encodeState(state), COURSES);

      expect(restored.term).toBe(term);
      expect(restored.selections.map((s) => s.code)).toEqual(state.selections.map((s) => s.code));
      expect(restored.selections.map((s) => s.picks)).toEqual(state.selections.map((s) => s.picks));
      expect(restored.selections.map((s) => s.bg)).toEqual(state.selections.map((s) => s.bg));
      expect(restored.overrides).toEqual(state.overrides);
    }
  });
});

describe("calendar export", () => {
  const block = {
    key: "STA2001:FALL_L01:0",
    code: "STA2001",
    sectionId: "FALL_L01",
    label: "LEC 01",
    day: 1,
    start: 510,
    end: 590,
    location: "Teaching Complex C301",
    instructor: "Minghua CHEN",
    bg: "#2f6f5e",
    fg: "#ffffff",
  } as const;

  const start = new Date(2026, 8, 7); // 2026-09-07 周一

  it("writes one weekly event per block with the right local times", () => {
    const ics = buildCalendar([block], { startDate: start, weeks: 16 });

    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20260907T083000");
    expect(ics).toContain("DTEND:20260907T095000");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;COUNT=16");
    expect(ics).toContain("SUMMARY:STA2001 LEC 01");
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
  });

  it("escapes text and folds long lines", () => {
    const ics = buildCalendar([{ ...block, label: "LEC 01; A,B", location: "Room 1\\2" }], {
      startDate: start,
      weeks: 2,
    });
    expect(ics).toContain("SUMMARY:STA2001 LEC 01\\; A\\,B");
    expect(ics).toContain("LOCATION:Room 1\\\\2");
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });

  it("skips blocks that cannot be drawn", () => {
    const ics = buildCalendar([{ ...block, day: 7 }], { startDate: start, weeks: 1 });
    expect(ics).not.toContain("BEGIN:VEVENT");
  });

  it("advances to the next Monday", () => {
    expect(formatIcsDateTime(nextMonday(new Date(2026, 8, 7)))).toBe("20260914T000000");
    expect(formatIcsDateTime(nextMonday(new Date(2026, 8, 2)))).toBe("20260907T000000");
  });

  it("snaps the chosen date back to the Monday of its week", () => {
    // 2026-09-09 是周三，导出要落到 09-07，否则全部课会整体后移两天。
    expect(formatIcsDateTime(mondayOfWeek(new Date(2026, 8, 9)))).toBe("20260907T000000");
    expect(formatIcsDateTime(mondayOfWeek(new Date(2026, 8, 7)))).toBe("20260907T000000");
    // 周日属于上一周。
    expect(formatIcsDateTime(mondayOfWeek(new Date(2026, 8, 13)))).toBe("20260907T000000");
  });

  it("clamps the repeat count to a sane range", () => {
    const many = buildCalendar([block], { startDate: start, weeks: 999 });
    expect(many).toContain("COUNT=60");
    const none = buildCalendar([block], { startDate: start, weeks: 0 });
    expect(none).toContain("COUNT=1");
  });
});

describe("old underscore links", () => {
  it("restores every course instead of only the first chunk", () => {
    // 旧格式用 "_" 拼接，而班别 id 本身带下划线，旧解码会把整串当成一个块。
    const state = decodeState(
      { s: "STA2001-FALL_L01-2f6f5e-ffffff_MAT1001-FALL_L03-3b5b92-ffffff" },
      COURSES,
    );
    expect(state.term).toBe("FALL");
    expect(state.selections.map((selection) => selection.code)).toEqual(["STA2001", "MAT1001"]);
    expect(state.selections[0]?.picks.LEC).toBe("FALL_L01");
  });
});

describe("fitting keeps timed sections when a part has no time", () => {
  const synthetic: Course = {
    code: "TST1000",
    name: "混合时间",
    credits: 3,
    language: "English",
    quota: 10,
    school: "S",
    level: "UG",
    terms: ["FALL"],
    prerequisites: [],
    exclusions: [],
    note: "",
    sections: [
      {
        id: "FALL_L01",
        term: "FALL",
        type: "LEC",
        label: "LEC 01",
        instructor: "",
        meetings: [{ day: 1, start: 540, end: 600, location: "R1" }],
      },
      {
        id: "FALL_T01",
        term: "FALL",
        type: "TUT",
        label: "TUT 01",
        instructor: "",
        meetings: [],
      },
    ],
  };

  it("adds the course with the timed lecture and an undated tutorial", () => {
    expect(fittingPicks(emptyPlan("FALL"), synthetic, [], "FALL")).toEqual({
      LEC: "FALL_L01",
      TUT: "FALL_T01",
    });
  });

  it("still refuses a course whose sections can never fit the timetable", () => {
    const blocked = [{ day: 1, start: 540, end: 600, location: "R1" }];
    expect(fittingPicks(emptyPlan("FALL"), synthetic, blocked, "FALL")).toBeNull();
  });
});

describe("compact catalogue", () => {
  it("decodes the generated data back into complete courses", () => {
    expect(COURSES.length).toBe(1243);
    const sections = COURSES.reduce((sum, course) => sum + course.sections.length, 0);
    expect(sections).toBe(1698);
    for (const course of COURSES.slice(0, 50)) {
      expect(course.code.length).toBeGreaterThan(2);
      expect(typeof course.name).toBe("string");
      expect(course.terms.length).toBeGreaterThan(0);
      for (const section of course.sections) {
        expect(["FALL", "SPRING"]).toContain(section.term);
        for (const meeting of section.meetings) expect(typeof meeting.location).toBe("string");
      }
    }
  });
});
