import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ControlPanel } from "@/components/schedule/ControlPanel";
import { COURSES } from "@/lib/schedule/courses";
import { addCourse, emptyPlan, resolveBlocks } from "@/lib/schedule/state";

const handler = () => undefined;

function renderPanel(
  state = addCourse(
    emptyPlan("SPRING"),
    COURSES.find((c) => c.code === "CSC3050")!,
  ),
) {
  return render(
    <ControlPanel
      courses={COURSES}
      allCourses={COURSES}
      selectedTerm={state.term}
      onSelectTerm={handler}
      selectedLevel="ALL"
      onSelectLevel={handler}
      state={state}
      occupiedMeetings={resolveBlocks(state, COURSES).map((b) => ({
        day: b.day,
        start: b.start,
        end: b.end,
        location: b.location,
      }))}
      conflictCodes={new Set()}
      exclusionCodes={new Set()}
      onAdd={handler}
      onRemove={handler}
      onPick={handler}
      onColors={handler}
      onMeetings={handler}
      onResetMeetings={handler}
      onLoadExample={handler}
    />,
  );
}

/** 首屏只显示引导；搜索后才渲染课程行，所以每个用例先输入。 */
function search(value: string) {
  fireEvent.change(screen.getByLabelText("搜索课程"), { target: { value } });
}

describe("course list disclosure", () => {
  it("shows a prompt instead of thousands of rows before any criteria", () => {
    const { container } = renderPanel();
    expect(container.textContent).toContain("输入课号或课名开始");
    expect(screen.queryAllByTestId(/^available-/)).toHaveLength(0);
  });
});

describe("conflict-aware availability", () => {
  it("labels a course that cannot be placed at all as 时间冲突", () => {
    renderPanel();
    search("CSS5110");
    expect(screen.getByTestId("available-CSS5110").textContent).toContain("时间冲突");
  });

  it("labels a course without any timetable slot as 时间待定", () => {
    renderPanel();
    search("ACT3121");
    expect(screen.getByTestId("available-ACT3121").textContent).toContain("时间待定");
  });

  it("judges availability inside the plan's term, not another semester", () => {
    renderPanel(emptyPlan("FALL"));
    search("BSC6212B");
    expect(screen.getByTestId("available-BSC6212B").textContent).toContain("时间待定");
  });

  it("treats zero-length sections as 时间待定", () => {
    renderPanel();
    search("ACT4111");
    expect(screen.getByTestId("available-ACT4111").textContent).toContain("时间待定");
  });

  it("treats Sunday-only sections as 时间待定", () => {
    renderPanel();
    search("ECO6128");
    expect(screen.getByTestId("available-ECO6128").textContent).toContain("时间待定");
  });

  it("labels a course that still has a free section as 可无冲突加入", () => {
    renderPanel();
    search("MAT3007");
    expect(screen.getByTestId("available-MAT3007").textContent).toContain("可无冲突加入");
  });

  it("actually filters the list when 仅看无冲突可选课 is enabled", () => {
    renderPanel();
    search("CSC");
    const before = screen.getAllByTestId(/^available-/).length;

    fireEvent.click(screen.getByRole("button", { name: /仅看无冲突可选课/ }));

    expect(screen.queryByTestId("available-CSS5110")).toBeNull();
    expect(screen.getAllByTestId(/^available-/).length).toBeLessThan(before);
  });
});
