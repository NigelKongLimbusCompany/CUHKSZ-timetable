import { ChevronDown, ChevronUp } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/i18n";
import {
  DEMO_PROGRESS_PRESET,
  MAJOR_PLANS,
  MINOR_PLANS,
  type CourseRequirementItem,
  type ProgramPlan,
} from "../lib/degreeRequirements";

interface DegreeProgressPanelProps {
  /** 传入当前排课表已加入课表的课程代码列表，用于计算“本学期拟选”预览 */
  plannedCourseCodes?: string[];
  /** 在课表中定位某门课（仅对已在本学期课表中的课程有意义）。 */
  onLocateCourse?: ((code: string) => void) | undefined;
}

const STORAGE_KEY = "cuhksz_timetable_degree_progress_v3";
const LEGACY_STORAGE_KEY = "cuhksz_timetable_degree_progress_v2";

interface SavedState {
  majorId: string;
  minorId: string;
  /** 已修记录按方案分开存：换专业不会沿用旧方案的标记。 */
  completedByPlan: Record<string, string[]>;
}

const planKey = (majorId: string, minorId: string) => `${majorId}|${minorId}`;

/** 某些运行环境（含 Node 的全局和隐私模式）没有完整 Storage，读写都要兜底。 */
function getStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readCodes(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((c): c is string => typeof c === "string") : [];
}

function loadSavedState(): SavedState {
  const fallback = { majorId: FALLBACK_MAJOR.id, minorId: FALLBACK_MINOR.id };
  const storage = getStorage();
  if (!storage) return { ...fallback, completedByPlan: {} };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedState>;
      const completedByPlan: Record<string, string[]> = {};
      for (const [key, codes] of Object.entries(parsed.completedByPlan ?? {})) {
        completedByPlan[key] = readCodes(codes);
      }
      return normalizeSavedState({
        majorId: typeof parsed.majorId === "string" ? parsed.majorId : fallback.majorId,
        minorId: typeof parsed.minorId === "string" ? parsed.minorId : fallback.minorId,
        completedByPlan,
      });
    }

    // 旧格式只有一份全局已修记录，迁移到它当时所属的方案下。
    const legacy = storage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as {
        majorId?: unknown;
        minorId?: unknown;
        completedCodes?: unknown;
      };
      const majorId = typeof parsed.majorId === "string" ? parsed.majorId : fallback.majorId;
      const minorId = typeof parsed.minorId === "string" ? parsed.minorId : fallback.minorId;
      const codes = readCodes(parsed.completedCodes);
      const migrated: SavedState = {
        majorId,
        minorId,
        completedByPlan: codes.length > 0 ? { [planKey(majorId, minorId)]: codes } : {},
      };
      // 先确认 v3 写成功再删 v2，避免写失败时记录两边都没了。
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        storage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // 写不进去就留着 v2，下次还能再迁一次。
      }
      return normalizeSavedState(migrated);
    }
  } catch {
    // ignore storage errors
  }
  return { ...fallback, completedByPlan: {} };
}

const FALLBACK_MAJOR: ProgramPlan = MAJOR_PLANS[0] ?? {
  id: "fallback-major",
  name: "Default Major",
  type: "major",
  schemeCreditsRequired: 70,
  modules: [],
  courses: [],
};

const FALLBACK_MINOR: ProgramPlan = MINOR_PLANS[0] ?? {
  id: "none",
  name: "无副修 No Minor",
  type: "minor",
  schemeCreditsRequired: 0,
  modules: [],
  courses: [],
};

/** 占位方案（只有 TODO 课程）不进选择器。 */
function isCompletePlan(plan: ProgramPlan): boolean {
  return (
    plan.placeholder !== true && !plan.courses.some((course) => course.code.startsWith("TODO-"))
  );
}

const LISTED_MAJORS = MAJOR_PLANS.filter(isCompletePlan);
const LISTED_MINORS = MINOR_PLANS.filter(isCompletePlan);

/** 存的方案可能已经被隐藏（骨架方案）：落到首个可选方案，并把旧键的记录并过去。 */
function normalizeSavedState(saved: SavedState): SavedState {
  const majorId = LISTED_MAJORS.some((plan) => plan.id === saved.majorId)
    ? saved.majorId
    : (LISTED_MAJORS[0]?.id ?? FALLBACK_MAJOR.id);
  const minorId = LISTED_MINORS.some((plan) => plan.id === saved.minorId)
    ? saved.minorId
    : (LISTED_MINORS[0]?.id ?? FALLBACK_MINOR.id);
  if (majorId === saved.majorId && minorId === saved.minorId) return saved;

  const targetKey = planKey(majorId, minorId);
  const sourceKey = planKey(saved.majorId, saved.minorId);
  const completedByPlan = { ...saved.completedByPlan };
  const source = completedByPlan[sourceKey];
  delete completedByPlan[sourceKey];
  if (source && source.length > 0) {
    completedByPlan[targetKey] = [...new Set([...(completedByPlan[targetKey] ?? []), ...source])];
  }
  return { majorId, minorId, completedByPlan };
}

export const DegreeProgressPanel: React.FC<DegreeProgressPanelProps> = ({
  plannedCourseCodes = [],
  onLocateCourse,
}) => {
  const { t } = useI18n();
  const [state, setState] = useState<SavedState>(loadSavedState);

  const [moduleOpen, setModuleOpen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      getStorage()?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const majorPlan: ProgramPlan = useMemo(
    () => LISTED_MAJORS.find((p) => p.id === state.majorId) ?? LISTED_MAJORS[0] ?? FALLBACK_MAJOR,
    [state.majorId],
  );

  const minorPlan: ProgramPlan = useMemo(
    () => LISTED_MINORS.find((p) => p.id === state.minorId) ?? LISTED_MINORS[0] ?? FALLBACK_MINOR,
    [state.minorId],
  );

  const currentCompleted = useMemo(
    () => state.completedByPlan[planKey(state.majorId, state.minorId)] ?? [],
    [state.completedByPlan, state.majorId, state.minorId],
  );

  const completedSet = useMemo(
    () => new Set(currentCompleted.map((c) => c.trim().toUpperCase())),
    [currentCompleted],
  );

  const plannedSet = useMemo(() => {
    const codes = new Set(plannedCourseCodes.map((c) => c.trim().toUpperCase()));
    for (const c of completedSet) {
      codes.delete(c);
    }
    return codes;
  }, [plannedCourseCodes, completedSet]);

  const activeCourses: CourseRequirementItem[] = useMemo(
    () => [...majorPlan.courses, ...minorPlan.courses],
    [majorPlan, minorPlan],
  );

  const { summary, moduleStats } = useMemo(() => {
    const modules = [...majorPlan.modules, ...minorPlan.modules];
    const byModule = new Map<string, CourseRequirementItem[]>();
    const doneByModule = new Map<string, number>();
    const plannedByModule = new Map<string, number>();
    let completedCredits = 0;
    let plannedCredits = 0;

    for (const course of activeCourses) {
      const key = course.code.toUpperCase();
      const done = completedSet.has(key);
      const planned = !done && plannedSet.has(key);
      if (done) completedCredits += course.credits;
      else if (planned) plannedCredits += course.credits;

      const list = byModule.get(course.category) ?? [];
      list.push(course);
      byModule.set(course.category, list);
      if (done)
        doneByModule.set(
          course.category,
          (doneByModule.get(course.category) ?? 0) + course.credits,
        );
      else if (planned)
        plannedByModule.set(
          course.category,
          (plannedByModule.get(course.category) ?? 0) + course.credits,
        );
    }

    const totalTarget = Math.max(
      1,
      majorPlan.schemeCreditsRequired + minorPlan.schemeCreditsRequired,
    );
    const remainingCredits = Math.max(0, totalTarget - completedCredits);
    const completedPct = Math.min(100, (completedCredits / totalTarget) * 100);

    const summary = {
      completedCredits,
      plannedCredits,
      totalTarget,
      remainingCredits,
      remainingAfterPlanned: Math.max(0, totalTarget - completedCredits - plannedCredits),
      estimatedRemainingCourses: Math.ceil(remainingCredits / 3),
      completedPct,
      plannedPct: Math.min(100 - completedPct, (plannedCredits / totalTarget) * 100),
    };

    const moduleStats = modules.map((mod) => {
      const doneCredits = doneByModule.get(mod.id) ?? 0;
      const planCredits = plannedByModule.get(mod.id) ?? 0;
      const req = Math.max(1, mod.requiredCredits);
      const donePct = Math.min(100, (doneCredits / req) * 100);
      const needCredits = Math.max(0, mod.requiredCredits - doneCredits);
      const perCourse = mod.estimatedCourseCredits || 3;
      return {
        ...mod,
        doneCredits,
        planCredits,
        donePct,
        planPct: Math.min(100 - donePct, (planCredits / req) * 100),
        needCredits,
        needCourses: Math.ceil(needCredits / perCourse),
        courses: byModule.get(mod.id) ?? [],
      };
    });

    return { summary, moduleStats };
  }, [majorPlan, minorPlan, activeCourses, completedSet, plannedSet]);

  const toggleCourseCompleted = (code: string) => {
    const upper = code.trim().toUpperCase();
    setState((prev) => {
      const key = planKey(prev.majorId, prev.minorId);
      const codes = prev.completedByPlan[key] ?? [];
      const exists = codes.some((c) => c.trim().toUpperCase() === upper);
      const next = exists
        ? codes.filter((c) => c.trim().toUpperCase() !== upper)
        : [...codes, upper];
      const completedByPlan = { ...prev.completedByPlan };
      if (next.length > 0) completedByPlan[key] = next;
      else delete completedByPlan[key];
      return { ...prev, completedByPlan };
    });
  };

  // 折叠状态按方案隔离：三套主修共用模块 id，切方案不该串。
  const moduleScope = planKey(state.majorId, state.minorId);

  return (
    <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {/* 专业与副修选择器 */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-slate-700">{t("progress.majorLabel")}</span>
            <select
              value={majorPlan.id}
              onChange={(e) => setState((prev) => ({ ...prev, majorId: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              {LISTED_MAJORS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-slate-700">{t("progress.minorLabel")}</span>
            <select
              value={minorPlan.id}
              onChange={(e) => setState((prev) => ({ ...prev, minorId: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              {LISTED_MINORS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                majorId: DEMO_PROGRESS_PRESET.majorId,
                minorId: DEMO_PROGRESS_PRESET.minorId,
                // 只覆盖示例方案自己的记录，其它方案的已修标记保留。
                completedByPlan: {
                  ...prev.completedByPlan,
                  [planKey(DEMO_PROGRESS_PRESET.majorId, DEMO_PROGRESS_PRESET.minorId)]: [
                    ...DEMO_PROGRESS_PRESET.completedCodes,
                  ],
                },
              }))
            }
            className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            {t("progress.sampleScheme")}
          </button>
          <button
            type="button"
            onClick={() =>
              setState((prev) => {
                const key = planKey(prev.majorId, prev.minorId);
                if (!prev.completedByPlan[key]) return prev;
                const completedByPlan = { ...prev.completedByPlan };
                delete completedByPlan[key];
                return { ...prev, completedByPlan };
              })
            }
            disabled={currentCompleted.length === 0}
            title={t("progress.clearTitle")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("progress.clear")}
          </button>
        </div>
      </div>

      {/* 总修读进度条 */}
      <div className="space-y-2 rounded-lg bg-slate-50 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <span className="text-base font-semibold text-slate-900">
              {t("progress.summary", {
                done: summary.completedCredits,
                target: summary.totalTarget,
              })}
            </span>
            {summary.plannedCredits > 0 && (
              <span className="ml-2 text-xs font-medium text-amber-700">
                {t("progress.plannedLine", {
                  planned: summary.plannedCredits,
                  total: summary.completedCredits + summary.plannedCredits,
                })}
              </span>
            )}
          </div>
          <span className="text-sm font-medium text-indigo-700">
            {t("progress.remainingLine", {
              credits: summary.remainingCredits,
              courses: summary.estimatedRemainingCourses,
            })}
          </span>
        </div>

        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="bg-indigo-600 transition-all duration-300"
            style={{ width: `${summary.completedPct}%` }}
          />
          <div
            className="bg-amber-400 transition-all duration-300"
            style={{ width: `${summary.plannedPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
            {t("progress.completedLegend")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
            {t("progress.plannedLegend")}
          </span>
          <span>{t("progress.afterPlanned", { credits: summary.remainingAfterPlanned })}</span>
        </div>

        {summary.plannedCredits === 0 && plannedCourseCodes.length > 0 && (
          <p className="text-[11px] text-slate-500">{t("progress.noPlanned")}</p>
        )}

        <p className="text-[11px] text-slate-500">{t("progress.disclaimer")}</p>
      </div>

      {/* 分模块进度与课程清单：已修满的模块默认收起（渐进式披露） */}
      <div className="space-y-4">
        {moduleStats.map((mod) => {
          const open = moduleOpen[`${moduleScope}|${mod.id}`] ?? mod.needCredits > 0;
          return (
            <div key={mod.id} className="rounded-lg border border-slate-200 p-4">
              <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-800">{mod.label}</h2>
                  <p className="text-xs text-slate-500">
                    {t("progress.moduleDone", {
                      done: mod.doneCredits,
                      required: mod.requiredCredits,
                    })}
                    {mod.planCredits > 0
                      ? t("progress.modulePlanned", { planned: mod.planCredits })
                      : ""}
                  </p>
                  {mod.ruleHint && (
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {t("progress.ruleHint", { hint: mod.ruleHint })}
                    </p>
                  )}
                </div>

                <div className="flex items-start gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      mod.needCredits === 0
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {mod.needCredits === 0
                      ? t("progress.met")
                      : t("progress.remainingLine", {
                          credits: mod.needCredits,
                          courses: mod.needCourses,
                        })}
                  </span>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-label={`${open ? t("progress.collapse") : t("progress.expand")}${mod.label}`}
                    onClick={() =>
                      setModuleOpen((prev) => ({ ...prev, [`${moduleScope}|${mod.id}`]: !open }))
                    }
                    className="grid size-6 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="mb-3 flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="bg-indigo-600 transition-all duration-300"
                  style={{ width: `${mod.donePct}%` }}
                />
                <div
                  className="bg-amber-400 transition-all duration-300"
                  style={{ width: `${mod.planPct}%` }}
                />
              </div>

              {open && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {mod.courses.map((course) => {
                    const upper = course.code.toUpperCase();
                    const isDone = completedSet.has(upper);
                    const isPlanned = !isDone && plannedSet.has(upper);

                    return (
                      <div key={course.code} className="flex items-stretch gap-1">
                        <button
                          type="button"
                          onClick={() => toggleCourseCompleted(course.code)}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${
                            isDone
                              ? "border-indigo-200 bg-indigo-50/70 text-indigo-950"
                              : isPlanned
                                ? "border-amber-200 bg-amber-50/70 text-amber-950"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-semibold">
                              {course.code}{" "}
                              <span className="font-normal text-slate-600">
                                · {t("progress.courseCredits", { n: course.credits })}
                              </span>
                            </div>
                            <div className="truncate text-[11px] text-slate-700">
                              {course.nameZh}
                            </div>
                            <div className="truncate text-[10px] text-slate-500">
                              {course.nameEn}
                              {course.note ? `（${course.note}）` : ""}
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${
                              isDone
                                ? "bg-indigo-600 text-white"
                                : isPlanned
                                  ? "bg-amber-400 text-slate-950"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {isDone
                              ? t("progress.statusDone")
                              : isPlanned
                                ? t("progress.statusPlanned")
                                : t("progress.statusNotDone")}
                          </span>
                        </button>
                        {isPlanned && onLocateCourse && (
                          <button
                            type="button"
                            onClick={() => onLocateCourse(course.code)}
                            title={t("progress.locateTitle")}
                            className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-600 transition hover:bg-slate-50"
                          >
                            {t("progress.locate")}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
