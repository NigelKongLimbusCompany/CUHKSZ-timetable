import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ConflictBanner } from "@/components/schedule/ConflictBanner";
import { SelectedCourseCard } from "@/components/schedule/SelectedCourseCard";
import { WeekCalendar } from "@/components/schedule/WeekCalendar";
import type { Slot } from "@/lib/schedule/conflicts";
import type { Block, Course, PlanState } from "@/lib/schedule/types";

const handler = () => undefined;

function renderCalendar(props: { hasSelections: boolean; termLabel?: string }) {
  return render(
    <WeekCalendar
      blocks={[]}
      slots={new Map()}
      conflictKeys={new Set()}
      hasSelections={props.hasSelections}
      {...(props.termLabel ? { termLabel: props.termLabel } : {})}
    />,
  );
}

describe("empty timetable message", () => {
  it("invites the user to add a course when nothing is selected", () => {
    renderCalendar({ hasSelections: false });
    expect(screen.getByText("从左侧加入课程，课表会显示在这里")).toBeTruthy();
  });

  it("points at missing meeting times instead of pretending nothing was selected", () => {
    renderCalendar({ hasSelections: true, termLabel: "秋季" });
    expect(screen.getByText(/先确认所选班别是否有上课时间/)).toBeTruthy();
    expect(screen.queryByText("从左侧加入课程，课表会显示在这里")).toBeNull();
  });
});

describe("selected course without meeting times", () => {
  const course: Course = {
    code: "TEST1000",
    name: "没有时间的课",
    credits: 3,
    language: "English",
    quota: 10,
    school: "SDS",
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
        instructor: "TBA",
        meetings: [],
      },
    ],
  };
  const state: PlanState = {
    term: "FALL",
    selections: [{ code: course.code, picks: { LEC: "FALL_L01" }, bg: "#2f6f5e", fg: "#ffffff" }],
    overrides: {},
  };

  it("warns that the section will not appear on the calendar", () => {
    render(
      <SelectedCourseCard
        course={course}
        selection={state.selections[0]!}
        state={state}
        hasConflict={false}
        hasExclusion={false}
        onPick={handler}
        onColors={handler}
        onMeetings={handler}
        onResetMeetings={handler}
        onRemove={handler}
      />,
    );
    expect(screen.getByText(/不会出现在周历上，也不参与冲突检测/)).toBeTruthy();
  });
});

describe("calendar blocks are reachable without a mouse", () => {
  const block: Block = {
    key: "CSC3050:FALL_L01:0",
    code: "CSC3050",
    sectionId: "FALL_L01",
    term: "FALL",
    label: "LEC 01",
    day: 1,
    start: 540,
    end: 620,
    location: "Teaching B 201",
    instructor: "Rui CHEN",
    bg: "#2f6f5e",
    fg: "#ffffff",
  };
  const slots = new Map<string, Slot>([["CSC3050:FALL_L01:0", { col: 0, cols: 1 }]]);

  it("is focusable and announces code, time, term and place", () => {
    render(<WeekCalendar blocks={[block]} slots={slots} conflictKeys={new Set()} hasSelections />);
    const item = screen.getByRole("button", { name: /CSC3050 LEC 01/ });
    expect(item.getAttribute("tabindex")).toBe("0");
    const label = item.getAttribute("aria-label") ?? "";
    expect(label).toContain("周一 9:00–10:20");
    expect(label).toContain("秋季");
    expect(label).toContain("Teaching B 201");
  });

  it("reports the course code when a block is clicked", () => {
    const onSelectBlock = vi.fn();
    render(
      <WeekCalendar
        blocks={[block]}
        slots={slots}
        conflictKeys={new Set()}
        hasSelections
        onSelectBlock={onSelectBlock}
      />,
    );
    fireEvent.click(screen.getByTestId("cal-block"));
    expect(onSelectBlock).toHaveBeenCalledWith("CSC3050");
  });

  it("mentions the clash in the announced text", () => {
    render(
      <WeekCalendar
        blocks={[block]}
        slots={slots}
        conflictKeys={new Set([block.key])}
        hasSelections
      />,
    );
    expect(screen.getByRole("button", { name: /时间冲突/ })).toBeTruthy();
  });
});

describe("conflict banner counting", () => {
  const base: Block = {
    key: "A:L1:0",
    code: "AAAA1001",
    sectionId: "L1",
    label: "LEC 01",
    day: 1,
    start: 540,
    end: 600,
    location: "R1",
    instructor: "T",
    bg: "#000000",
    fg: "#ffffff",
  };
  const other: Block = {
    ...base,
    key: "B:L1:0",
    code: "BBBB2002",
    sectionId: "L1",
    label: "LEC 01",
  };

  it("counts merged rows, not raw overlaps", () => {
    render(
      <ConflictBanner
        conflicts={[
          { a: base, b: other, day: 1, start: 560, end: 590 },
          { a: base, b: other, day: 3, start: 560, end: 590 },
        ]}
        exclusions={[]}
      />,
    );
    expect(screen.getByText(/发现 1 处时间冲突/)).toBeTruthy();
    expect(screen.getByText(/周一\/周三/)).toBeTruthy();
  });
});
