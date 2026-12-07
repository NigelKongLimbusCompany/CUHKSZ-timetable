import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { DegreeProgressPanel } from "@/components/DegreeProgressPanel";
import { MAJOR_PLANS, MINOR_PLANS } from "@/lib/degreeRequirements";

const STORAGE_KEY = "cuhksz_timetable_degree_progress_v3";
const LEGACY_KEY = "cuhksz_timetable_degree_progress_v2";

beforeEach(() => {
  window.localStorage.clear();
});

describe("study scheme picker", () => {
  it("flags every placeholder plan explicitly", () => {
    for (const plan of [...MAJOR_PLANS, ...MINOR_PLANS]) {
      const hasPlaceholderCourse = plan.courses.some((course) => course.code.startsWith("TODO-"));
      // 有占位课程 ⇔ 被标记为 placeholder；两者不一致就说明生成脚本没跟上。
      expect(hasPlaceholderCourse, plan.id).toBe(plan.placeholder === true);
    }
  });

  it("only offers plans that carry real course data", () => {
    render(<DegreeProgressPanel plannedCourseCodes={[]} />);
    const [major, minor] = screen.getAllByRole("combobox") as HTMLSelectElement[];
    expect(major!.options.length).toBe(
      MAJOR_PLANS.filter((plan) => plan.placeholder !== true).length,
    );
    expect(minor!.options.length).toBe(
      MINOR_PLANS.filter((plan) => plan.placeholder !== true).length,
    );
    expect(major!.options.length).toBeLessThan(MAJOR_PLANS.length);
  });
});

describe("completed courses are scoped to their plan", () => {
  it("keeps each plan's records separate", () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        majorId: "cse-2026",
        minorId: "none",
        completedByPlan: { "cse-2026|none": ["CSC1001"] },
      }),
    );

    render(<DegreeProgressPanel />);
    expect(screen.getByText(/方案修读进度：3 \/ 70 学分/)).toBeTruthy();

    const [major] = screen.getAllByRole("combobox") as HTMLSelectElement[];

    fireEvent.change(major!, { target: { value: "econ-biz-2026" } });
    expect(screen.getByText(/方案修读进度：0 \//)).toBeTruthy();

    fireEvent.change(major!, { target: { value: "cse-2026" } });
    expect(screen.getByText(/方案修读进度：3 \/ 70 学分/)).toBeTruthy();
  });

  it("caps the progress bar when completed credits exceed the target", () => {
    const cse = MAJOR_PLANS.find((plan) => plan.id === "cse-2026")!;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        majorId: "cse-2026",
        minorId: "none",
        completedByPlan: { "cse-2026|none": cse.courses.map((course) => course.code) },
      }),
    );

    const totalCredits = cse.courses.reduce((sum, course) => sum + course.credits, 0);
    const { container } = render(<DegreeProgressPanel />);
    expect(screen.getByText(new RegExp(`方案修读进度：${totalCredits} / 70`))).toBeTruthy();

    const doneBar = container.querySelector(".bg-indigo-600[style]");
    expect(doneBar?.getAttribute("style") ?? "").toContain("width: 100%");
  });

  it("falls back to defaults when the stored value is corrupt", () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    render(<DegreeProgressPanel />);
    expect(screen.getByText(/方案修读进度：0 \//)).toBeTruthy();
  });

  it("migrates the old single list into the plan it belonged to", () => {
    window.localStorage.setItem(
      LEGACY_KEY,
      JSON.stringify({
        majorId: "cse-2026",
        minorId: "none",
        completedCodes: ["CSC1001"],
      }),
    );

    render(<DegreeProgressPanel />);

    expect(screen.getByText(/方案修读进度：3 \/ 70 学分/)).toBeTruthy();
    expect(window.localStorage.getItem(LEGACY_KEY)).toBeNull();
  });

  it("keeps the legacy record when the new key cannot be written", () => {
    window.localStorage.setItem(
      LEGACY_KEY,
      JSON.stringify({
        majorId: "cse-2026",
        minorId: "none",
        completedCodes: ["CSC1001"],
      }),
    );
    const setItem = window.localStorage.setItem;
    window.localStorage.setItem = () => {
      throw new Error("quota exceeded");
    };
    try {
      render(<DegreeProgressPanel />);
      expect(window.localStorage.getItem(LEGACY_KEY)).not.toBeNull();
    } finally {
      window.localStorage.setItem = setItem;
    }
  });

  it("falls back to a listed plan when the stored one is hidden", () => {
    const hidden = MAJOR_PLANS.find((plan) => plan.placeholder === true)!;
    const listed = MAJOR_PLANS.filter((plan) => plan.placeholder !== true);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        majorId: hidden.id,
        minorId: "none",
        completedByPlan: { [`${hidden.id}|none`]: ["CSC1001"] },
      }),
    );

    render(<DegreeProgressPanel />);
    const [major] = screen.getAllByRole("combobox") as HTMLSelectElement[];
    expect(major!.value).toBe(listed[0]!.id);
    // 旧键的记录不能因为方案被隐藏而清零。
    expect(screen.getByText(/方案修读进度：3 \/ 70 学分/)).toBeTruthy();
  });
});
