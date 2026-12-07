import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ControlPanel } from "@/components/schedule/ControlPanel";
import { COURSES } from "@/lib/schedule/courses";
import { addCourse, emptyPlan, resolveBlocks } from "@/lib/schedule/state";
import type { PlanState } from "@/lib/schedule/types";

const noop = () => undefined;

function renderPanel({
  onAdd = vi.fn<(code: string) => void>(),
  onSelectTerm = noop,
  state = emptyPlan("FALL"),
}: {
  onAdd?: (code: string) => void;
  onSelectTerm?: (term: "FALL" | "SPRING") => void;
  state?: PlanState;
} = {}) {
  render(
    <ControlPanel
      courses={COURSES}
      allCourses={COURSES}
      selectedTerm={state.term}
      onSelectTerm={onSelectTerm}
      selectedLevel="ALL"
      onSelectLevel={noop}
      state={state}
      occupiedMeetings={resolveBlocks(state, COURSES).map((b) => ({
        day: b.day,
        start: b.start,
        end: b.end,
        location: b.location,
      }))}
      conflictCodes={new Set()}
      exclusionCodes={new Set()}
      onAdd={onAdd}
      onRemove={noop}
      onPick={noop}
      onColors={noop}
      onMeetings={noop}
      onResetMeetings={noop}
      onLoadExample={noop}
    />,
  );
  return onAdd;
}

const course = (code: string) => COURSES.find((c) => c.code === code)!;

describe("search keyboard", () => {
  it("selects the first row with ArrowDown and adds it with Enter", () => {
    const onAdd = vi.fn<(code: string) => void>();
    renderPanel({ onAdd });
    const input = screen.getByLabelText("搜索课程");

    fireEvent.change(input, { target: { value: "STA2001" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });

    expect(screen.getByTestId("available-STA2001").getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onAdd).toHaveBeenCalledWith("STA2001");
  });

  it("adds the first row with Enter even without arrowing down", () => {
    const onAdd = vi.fn<(code: string) => void>();
    renderPanel({ onAdd });
    const input = screen.getByLabelText("搜索课程");

    fireEvent.change(input, { target: { value: "STA2001" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onAdd).toHaveBeenCalledWith("STA2001");
  });

  it("clears the query with Escape without leaving the field", () => {
    renderPanel();
    const input = screen.getByLabelText("搜索课程") as HTMLInputElement;
    input.focus();

    fireEvent.change(input, { target: { value: "STA" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(input.value).toBe("");
    expect(document.activeElement).toBe(input);
  });

  it("focuses the search box when / is pressed anywhere", () => {
    renderPanel();
    fireEvent.keyDown(window, { key: "/" });
    expect(document.activeElement).toBe(screen.getByLabelText("搜索课程"));
  });
});

describe("search query normalisation", () => {
  it("finds CSC3001 when the query has a space", () => {
    renderPanel();
    const input = screen.getByLabelText("搜索课程");
    fireEvent.change(input, { target: { value: "csc 3001" } });
    expect(screen.getByTestId("available-CSC3001")).toBeTruthy();
  });
});

describe("term switch", () => {
  it("previews how many courses switching would drop", () => {
    const onSelectTerm = vi.fn();
    const state = addCourse(addCourse(emptyPlan("FALL"), course("STA2001")), course("MAT1001"));
    renderPanel({ state, onSelectTerm });

    fireEvent.click(screen.getByRole("button", { name: /春季/ }));

    expect(onSelectTerm).toHaveBeenCalledWith("SPRING");
    expect(screen.getByRole("button", { name: /春季.*移出 1/ })).toBeTruthy();
  });
});
