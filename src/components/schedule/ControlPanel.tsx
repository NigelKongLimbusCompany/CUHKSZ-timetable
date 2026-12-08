import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n, type MessageKey } from "@/i18n";
import {
  blockedBySelection,
  buildExclusionIndex,
  buildGramIndex,
  searchCodes,
} from "@/lib/schedule/lookup";
import { moveSelection } from "@/lib/schedule/search-nav";
import { fittingPicks, getMeetings, switchTerm } from "@/lib/schedule/state";
import { isUsableMeeting, summarizeMeetings } from "@/lib/schedule/time";
import type {
  Course,
  Meeting,
  PlanState,
  SectionType,
  Selection,
  Term,
} from "@/lib/schedule/types";
import { cn } from "@/lib/utils";

import { SelectedCourseCard } from "./SelectedCourseCard";

const ALL = "全部";
/** 首屏不渲染全部课程：每次「显示更多」追加这么多行。 */
const LIST_STEP = 60;

const DAY_OPTIONS = [
  { value: 1, label: "周一" },
  { value: 2, label: "周二" },
  { value: 3, label: "周三" },
  { value: 4, label: "周四" },
  { value: 5, label: "周五" },
  { value: 6, label: "周六" },
] as const;

type TimeSlotId = "ALL" | "MORNING" | "AFTERNOON" | "EVENING";

const TIME_SLOT_OPTIONS: readonly {
  id: TimeSlotId;
  label: string;
  hint: string;
  startMin: number;
  endMin: number;
}[] = [
  { id: "ALL", label: "不限时段", hint: "", startMin: 0, endMin: 24 * 60 },
  { id: "MORNING", label: "上午", hint: "08:00-12:30", startMin: 8 * 60, endMin: 12 * 60 + 30 },
  { id: "AFTERNOON", label: "下午", hint: "12:30-18:00", startMin: 12 * 60 + 30, endMin: 18 * 60 },
  { id: "EVENING", label: "晚间", hint: "18:00后", startMin: 18 * 60, endMin: 24 * 60 },
];

/** 加入判定结果：驱动徽章与过滤。 */
type FitStatus = "selected" | "no-time" | "excluded" | "clash" | "fit";

function Chips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-2">
      <span className="pt-1 text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {[ALL, ...options].map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={cn(
              "cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors",
              value === option
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background hover:bg-accent",
            )}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface ControlPanelProps {
  /** 当前学期/层次下要列出的课程行。 */
  courses: readonly Course[];
  /** 全量课程：查找、占用与互斥不能用过滤后的列表。 */
  allCourses: readonly Course[];
  /** 这份课表所属的学期；切换它会重排班别并移出未开课课程。 */
  selectedTerm: Term;
  onSelectTerm: (term: Term) => void;
  selectedLevel: "ALL" | "UG" | "PG";
  /** 被定位到的课程代码：卡片短暂高亮。 */
  focusedCode?: string | undefined;
  onSelectLevel: (level: "ALL" | "UG" | "PG") => void;
  state: PlanState;
  /** 已选课表占用的时间块，由页面统一算一次传进来。 */
  occupiedMeetings: readonly Meeting[];
  conflictCodes: Set<string>;
  exclusionCodes: Set<string>;
  onAdd: (code: string) => void;
  onRemove: (code: string) => void;
  onPick: (code: string, type: SectionType, sectionId: string) => void;
  onColors: (code: string, colors: Partial<Pick<Selection, "bg" | "fg">>) => void;
  onMeetings: (code: string, sectionId: string, meetings: Meeting[]) => void;
  onResetMeetings: (code: string, sectionId: string) => void;
  onLoadExample: () => void;
  onOpenMobileCalendar?: () => void;
}

export function ControlPanel({
  courses,
  allCourses,
  selectedTerm,
  onSelectTerm,
  selectedLevel,
  onSelectLevel,
  focusedCode,
  state,
  occupiedMeetings,
  conflictCodes,
  exclusionCodes,
  onAdd,
  onRemove,
  onPick,
  onColors,
  onMeetings,
  onResetMeetings,
  onLoadExample,
  onOpenMobileCalendar,
}: ControlPanelProps) {
  const LABEL_KEYS: Record<string, MessageKey> = {
    周一: "day.1",
    周二: "day.2",
    周三: "day.3",
    周四: "day.4",
    周五: "day.5",
    周六: "day.6",
    不限时段: "slot.all",
    上午: "slot.morning",
    下午: "slot.afternoon",
    晚间: "slot.evening",
    全部: "filter.all",
    "本科 (UG)": "filter.ug",
    "研究生 (PG)": "filter.pg",
  };
  const { t } = useI18n();
  const label = (value: string) => {
    const key = LABEL_KEYS[value];
    return key ? t(key) : value;
  };
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchRef = useRef<HTMLInputElement>(null);
  const [school, setSchool] = useState(ALL);

  // 渐进式披露：第一层高频开关 + 第二层折叠高级筛选
  const [onlyAvailableNoConflict, setOnlyAvailableNoConflict] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<TimeSlotId>("ALL");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      )
        return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const schools = useMemo(() => Array.from(new Set(courses.map((c) => c.school))), [courses]);
  // 首屏的「从学院开始」快捷入口，按课程数取前四个。
  const topSchools = useMemo(() => {
    const counts = new Map<string, number>();
    for (const course of courses) counts.set(course.school, (counts.get(course.school) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [courses]);
  const selectedCodeList = useMemo(() => state.selections.map((s) => s.code), [state.selections]);
  // 配色不影响「能不能排进来」：把拟合依赖收窄到班别选择与自定义时段。
  // 否则拖动配色选择器时，每一帧都会对全目录重跑贪心排班。
  const fitSignature = useMemo(
    () =>
      state.selections
        .map(
          (selection) =>
            `${selection.code}:${Object.entries(selection.picks)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([type, id]) => `${type}=${id ?? ""}`)
              .join("/")}`,
        )
        .join("|"),
    [state.selections],
  );
  // fitFor 每次渲染会对可见行逐行重算；键不变时直接复用上次结果。
  type FitResult = { status: FitStatus; picks: Partial<Record<SectionType, string>> | null };
  const fitCacheRef = useRef(new Map<string, FitResult>());
  const fitPlan = useMemo(
    () => ({
      term: state.term,
      selections: state.selections.map((selection) => ({
        code: selection.code,
        picks: selection.picks,
        // 排班不读配色；留空串只是为了满足 Selection 的类型。
        bg: "",
        fg: "",
      })),
      overrides: state.overrides,
    }),
    // fitSignature 就是 selections 的语义内容（配色除外），换色不该重新排班。
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fitSignature, state.term, state.overrides],
  );
  // 切到另一个学期会移出几门课；只看选课，改配色/时间段不需要重算。
  // 学期间能开课的对照表：只依赖课程目录，建一次。
  const termsByCode = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const course of allCourses) {
      map.set(course.code, new Set(course.sections.map((section) => section.term)));
    }
    return map;
  }, [allCourses]);

  // 「切到另一个学期会移出几门」= 目标学期没有班别的已选课程数，O(n) 就够，
  // 之前每次都跑两遍完整 switchTerm（包含重排与冲突计数）。
  const termSwitchCost = useMemo(() => {
    const count = (term: Term) =>
      state.selections.filter((selection) => !termsByCode.get(selection.code)?.has(term)).length;
    return { FALL: count("FALL"), SPRING: count("SPRING") } as Record<Term, number>;
  }, [state.selections, termsByCode]);

  const selectedCodes = useMemo(() => new Set(selectedCodeList), [selectedCodeList]);

  // 与已选课程互为互斥的课程代码（任一方列出即算）。
  // 互斥关系只随课程目录变化：索引建一次，选课变化时按索引直接取。
  const exclusionIndex = useMemo(() => buildExclusionIndex(allCourses), [allCourses]);
  const excludedBySelection = useMemo(
    () => blockedBySelection(exclusionIndex, selectedCodeList),
    [exclusionIndex, selectedCodeList],
  );

  // 按需判定某一门课能否加入：只在渲染到的行或打开「仅看无冲突」时才计算。
  const fitFor = useCallback(
    (course: Course): FitResult => {
      if (selectedCodes.has(course.code)) return { status: "selected", picks: null };
      if (excludedBySelection.has(course.code)) return { status: "excluded", picks: null };
      const cached = fitCacheRef.current.get(course.code);
      if (cached) return cached;
      const picks = fittingPicks(fitPlan, course, occupiedMeetings, fitPlan.term);
      if (picks) {
        const result: FitResult = { status: "fit", picks };
        if (fitCacheRef.current.size > 800) fitCacheRef.current.clear();
        fitCacheRef.current.set(course.code, result);
        return result;
      }
      const anyUsable = course.sections.some(
        (section) =>
          section.term === fitPlan.term &&
          getMeetings(fitPlan, course, section.id).some(isUsableMeeting),
      );
      const result: FitResult = { status: anyUsable ? "clash" : "no-time", picks: null };
      if (fitCacheRef.current.size > 800) fitCacheRef.current.clear();
      fitCacheRef.current.set(course.code, result);
      return result;
    },
    [selectedCodes, excludedBySelection, fitPlan, occupiedMeetings],
  );

  // 统计高级筛选抽屉里当前激活的条件数量（用于在折叠态展示角标）
  useEffect(() => {
    fitCacheRef.current.clear();
  }, [fitPlan, occupiedMeetings]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (school !== ALL) count += 1;
    if (selectedLevel !== "ALL") count += 1;
    if (selectedDays.length > 0) count += 1;
    if (selectedTimeSlot !== "ALL") count += 1;
    return count;
  }, [school, selectedLevel, selectedDays, selectedTimeSlot]);

  const toggleDay = (day: number) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  };

  const resetAllFilters = () => {
    setQuery("");
    setSchool(ALL);
    onSelectLevel("ALL");
    setSelectedDays([]);
    setSelectedTimeSlot("ALL");
    setOnlyAvailableNoConflict(false);
  };

  // 输入框立即回显，列表用延迟值：打第一个字时不会等 1200 门课筛完才动光标。
  const deferredQuery = useDeferredValue(query);
  const keyword = deferredQuery.trim().toLowerCase();
  const keywordCompact = keyword.replace(/\s+/g, "");
  const searchIndex = useMemo(() => buildGramIndex(courses), [courses]);
  const matchedCodes = useMemo(
    () => (keyword === "" ? null : searchCodes(searchIndex, deferredQuery)),
    [searchIndex, keyword, deferredQuery],
  );
  const activeSlotConfig =
    TIME_SLOT_OPTIONS.find((t) => t.id === selectedTimeSlot) ?? TIME_SLOT_OPTIONS[0];

  // 便宜筛选只依赖筛选项：改配色/时间段不会重算 1243 门课。
  const baseFiltered = useMemo(() => {
    return courses.filter((c) => {
      if (school !== ALL && c.school !== school) return false;
      if (matchedCodes && !matchedCodes.has(c.code)) return false;
      return true;
    });
  }, [courses, school, matchedCodes]);

  // 周几/时段要看改过的时间，因此单独一段；没有这两个条件时直接沿用便宜结果。
  const slotFiltered = useMemo(() => {
    if (selectedDays.length === 0 && selectedTimeSlot === "ALL") return baseFiltered;
    return baseFiltered.filter((c) =>
      c.sections.some((sec) =>
        getMeetings(fitPlan, c, sec.id).some((m) => {
          const matchDay = selectedDays.length === 0 || selectedDays.includes(m.day);
          const matchSlot =
            !activeSlotConfig ||
            activeSlotConfig.id === "ALL" ||
            (m.start < activeSlotConfig.endMin && m.end > activeSlotConfig.startMin);
          return matchDay && matchSlot;
        }),
      ),
    );
  }, [baseFiltered, selectedDays, selectedTimeSlot, activeSlotConfig, fitPlan]);

  const filtered = useMemo(
    () =>
      onlyAvailableNoConflict
        ? slotFiltered.filter((c) => fitFor(c).status === "fit")
        : slotFiltered,
    [slotFiltered, onlyAvailableNoConflict, fitFor],
  );

  // 没有任何检索条件时只展示引导，不渲染上千行课程。
  const hasCriteria =
    keyword !== "" || onlyAvailableNoConflict || activeAdvancedCount > 0 || school !== ALL;

  const [visibleLimit, setVisibleLimit] = useState(LIST_STEP);
  const rows = filtered.slice(0, visibleLimit);
  // 只有结果列表真的渲染时，输入框才声明展开并关联该列表。
  const listOpen = hasCriteria && rows.length > 0;

  useEffect(() => {
    setActiveIndex(-1);
  }, [
    query,
    school,
    courses,
    selectedLevel,
    selectedDays,
    selectedTimeSlot,
    onlyAvailableNoConflict,
  ]);

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // 中文输入法组词时 Enter/Esc 是选字键，不能当作加课或清空。
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    if (!listOpen) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) =>
        moveSelection(index, rows.length, event.key === "ArrowDown" ? 1 : -1),
      );
      return;
    }
    if (event.key === "Enter") {
      // 没有用方向键选中时，直接加入第一行。
      const course = rows[activeIndex] ?? rows[0];
      if (course && !selectedCodes.has(course.code)) {
        event.preventDefault();
        onAdd(course.code);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (query !== "") setQuery("");
      setActiveIndex(-1);
    }
  };

  const activeCode = rows[activeIndex]?.code;
  useEffect(() => {
    if (!activeCode) return;
    document.getElementById(`course-option-${activeCode}`)?.scrollIntoView?.({ block: "nearest" });
  }, [activeCode]);
  useEffect(() => {
    setVisibleLimit(LIST_STEP);
  }, [keyword, school, selectedLevel, selectedDays, selectedTimeSlot, onlyAvailableNoConflict]);

  return (
    <aside
      aria-label={t("panel.aria")}
      className="grid content-start gap-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:gap-5 lg:overflow-y-auto lg:pr-1"
    >
      <section className="grid gap-2.5 rounded-xl border border-border bg-card p-3 shadow-sm">
        {/* 第一层：学期（决定整张课表，不放进高级筛选） */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" role="group" aria-label={t("panel.termGroup")}>
            {(["FALL", "SPRING"] as const).map((term) => {
              const active = selectedTerm === term;
              const cost = active ? 0 : termSwitchCost[term];
              return (
                <button
                  key={term}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTerm(term)}
                  className={
                    active
                      ? "cursor-pointer rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                      : "cursor-pointer rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground hover:bg-muted"
                  }
                >
                  {term === "FALL" ? t("term.fall") : t("term.spring")}
                  {cost > 0 && (
                    <span className="ml-1 text-[10px] opacity-80">
                      {t("term.drop", { n: cost })}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-muted-foreground">{t("term.switchHint")}</span>
        </div>

        {/* 第一层：搜索框 */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            type="search"
            role="combobox"
            aria-label={t("search.label")}
            aria-autocomplete="list"
            aria-controls={listOpen ? "course-options" : undefined}
            aria-expanded={listOpen}
            aria-activedescendant={
              listOpen && activeIndex >= 0 && rows[activeIndex]
                ? `course-option-${rows[activeIndex].code}`
                : undefined
            }
            placeholder={t("search.placeholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            className={cn("pl-8", query === "" && "pr-9")}
          />
          {query === "" && (
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:block">
              /
            </kbd>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground">{t("search.hint")}</p>

        {/* 第一层：高频快捷开关 + 渐进式高级筛选触发器 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            aria-pressed={onlyAvailableNoConflict}
            onClick={() => setOnlyAvailableNoConflict((prev) => !prev)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              onlyAvailableNoConflict
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-border bg-background text-foreground hover:bg-accent",
            )}
          >
            <CheckCircle2 className="size-3.5" />
            {t("panel.onlyFit")}
          </button>

          <div className="flex items-center gap-1.5">
            {hasCriteria && (
              <button
                type="button"
                onClick={resetAllFilters}
                title={t("panel.resetTitle")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <RotateCcw className="size-3" />
                {t("panel.reset")}
              </button>
            )}
            <button
              type="button"
              aria-expanded={showAdvancedFilters}
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                showAdvancedFilters || activeAdvancedCount > 0
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              <SlidersHorizontal className="size-3.5" />
              {t("panel.filters")}
              {activeAdvancedCount > 0 && (
                <span className="ml-0.5 rounded-full bg-primary px-1.5 py-0.2 text-[10px] font-semibold text-primary-foreground">
                  {activeAdvancedCount}
                </span>
              )}
              {showAdvancedFilters ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* 折叠态摘要提示：收起时仍让用户一眼看到当前限制了哪些条件 */}
        {!showAdvancedFilters && activeAdvancedCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-muted/50 px-2.5 py-1.5 text-[11px] text-muted-foreground">
            <span>{t("panel.active")}</span>
            {school !== ALL && (
              <span className="rounded bg-background px-1.5 py-0.5 text-foreground shadow-2xs">
                {school}
              </span>
            )}
            {selectedLevel !== "ALL" && (
              <span className="rounded bg-background px-1.5 py-0.5 text-foreground shadow-2xs">
                {selectedLevel}
              </span>
            )}
            {selectedDays.length > 0 && (
              <span className="rounded bg-background px-1.5 py-0.5 text-foreground shadow-2xs">
                {selectedDays
                  .map((d) => DAY_OPTIONS.find((item) => item.value === d)?.label)
                  .join("/")}
              </span>
            )}
            {selectedTimeSlot !== "ALL" && activeSlotConfig && (
              <span className="rounded bg-background px-1.5 py-0.5 text-foreground shadow-2xs">
                {label(activeSlotConfig.label)}
              </span>
            )}
          </div>
        )}

        {/* 第二层：渐进式展开的精细筛选抽屉 */}
        {showAdvancedFilters && (
          <div className="grid gap-3 border-t border-border/70 pt-2.5">
            {/* 周几筛选（支持多选） */}
            <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-2">
              <span className="pt-1 text-xs text-muted-foreground">{t("panel.weekday")}</span>
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label={t("panel.weekdayGroup")}
              >
                <button
                  type="button"
                  aria-pressed={selectedDays.length === 0}
                  onClick={() => setSelectedDays([])}
                  className={cn(
                    "cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors",
                    selectedDays.length === 0
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background hover:bg-accent",
                  )}
                >
                  不限
                </button>
                {DAY_OPTIONS.map((day) => {
                  const active = selectedDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDay(day.value)}
                      className={cn(
                        "cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background hover:bg-accent",
                      )}
                    >
                      {label(day.label)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 上课时段筛选 */}
            <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-2">
              <span className="pt-1 text-xs text-muted-foreground">{t("panel.slot")}</span>
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label={t("panel.slotGroup")}
              >
                {TIME_SLOT_OPTIONS.map((slot) => {
                  const active = selectedTimeSlot === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedTimeSlot(slot.id)}
                      className={cn(
                        "cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background hover:bg-accent",
                      )}
                    >
                      {label(slot.label)}
                      {slot.hint ? (
                        <span
                          className={cn(
                            "ml-1 text-[10px]",
                            active ? "text-primary-foreground/85" : "text-muted-foreground",
                          )}
                        >
                          {slot.hint}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <Chips
              label={t("panel.school")}
              options={schools}
              value={school}
              onChange={setSchool}
            />

            <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-2">
              <span className="text-xs text-muted-foreground">{t("panel.level")}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { value: "ALL", label: "全部" },
                    { value: "UG", label: "本科 (UG)" },
                    { value: "PG", label: "研究生 (PG)" },
                  ] as const
                ).map((item) => {
                  const active = selectedLevel === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => onSelectLevel(item.value)}
                      className={
                        active
                          ? "cursor-pointer rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                          : "cursor-pointer rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground hover:bg-muted"
                      }
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="selected-heading" className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 id="selected-heading" className="font-display text-base font-semibold">
            {t("panel.selected")}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {state.selections.length} {t("summary.courses")}
            </span>
          </h2>
          {onOpenMobileCalendar && state.selections.length > 0 && (
            <button
              type="button"
              onClick={onOpenMobileCalendar}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline lg:hidden"
            >
              <CalendarDays className="size-3.5" />
              查看课表
            </button>
          )}
        </div>
        {state.selections.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card/60 p-4 text-sm text-muted-foreground">
            <p>{t("panel.emptySelected")}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={onLoadExample}>
              <Sparkles />
              {t("panel.loadSample")}
            </Button>
          </div>
        ) : (
          <ul className="grid gap-2">
            {state.selections.map((selection) => {
              const course = allCourses.find((c) => c.code === selection.code);
              if (!course) return null;
              return (
                <SelectedCourseCard
                  focused={focusedCode === selection.code}
                  key={course.code}
                  course={course}
                  selection={selection}
                  state={state}
                  hasConflict={conflictCodes.has(course.code)}
                  hasExclusion={exclusionCodes.has(course.code)}
                  onPick={(type, sectionId) => onPick(course.code, type, sectionId)}
                  onColors={(colors) => onColors(course.code, colors)}
                  onMeetings={(sectionId, meetings) => onMeetings(course.code, sectionId, meetings)}
                  onResetMeetings={(sectionId) => onResetMeetings(course.code, sectionId)}
                  onRemove={() => onRemove(course.code)}
                />
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="available-heading" className="grid gap-2">
        <h2 id="available-heading" className="font-display text-base font-semibold">
          {t("panel.available")}
          {hasCriteria && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {t("panel.countSuffix", { shown: filtered.length, total: courses.length })}
            </span>
          )}
        </h2>
        {!hasCriteria ? (
          <div className="rounded-lg border border-dashed border-border bg-card/60 p-4 text-sm text-muted-foreground">
            <p>{t("panel.start")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {topSchools.map(([name, count]) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSchool(name)}
                  className="cursor-pointer rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                >
                  {name}
                  <span className="ml-1 text-muted-foreground">{count}</span>
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-[11px]">{t("panel.total", { count: courses.length })}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            <p>{t("panel.noResult")}</p>
            {hasCriteria && (
              <Button variant="outline" size="sm" className="mt-2.5" onClick={resetAllFilters}>
                清空筛选条件
              </Button>
            )}
          </div>
        ) : (
          <>
            <ul
              id="course-options"
              role="listbox"
              aria-label={t("panel.results")}
              className="grid gap-2"
            >
              {rows.map((course, index) => {
                const selected = selectedCodes.has(course.code);
                const fit = fitFor(course);
                const fitStatus = fit.status;
                // 摘要显示点「加入」后真正会用的班别；没有可用班别时退回到第一个有时间段的班别。
                const lectures = course.sections.filter(
                  (s) => s.type === "LEC" && s.term === state.term,
                );
                const lecture =
                  lectures.find((s) => s.id === fit.picks?.LEC) ??
                  lectures.find((s) => s.meetings.some((m) => m.start < m.end)) ??
                  lectures[0];
                const lectureMeetings = lecture
                  ? getMeetings(state, course, lecture.id).filter(isUsableMeeting)
                  : [];
                return (
                  <li
                    key={course.code}
                    id={`course-option-${course.code}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    aria-disabled={selected}
                    onClick={() => {
                      if (!selected) onAdd(course.code);
                    }}
                    data-testid={`available-${course.code}`}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg border border-border bg-card p-3",
                      index === activeIndex && "border-primary ring-2 ring-primary/30",
                      selected ? "opacity-70" : "cursor-pointer hover:border-primary/50",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold tabular-nums">{course.code}</span>
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
                          {course.school}
                        </span>
                        {!selected && (state.selections.length > 0 || fitStatus === "no-time") && (
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-medium",
                              fitStatus === "fit"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : fitStatus === "no-time"
                                  ? "bg-muted text-muted-foreground"
                                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                            )}
                          >
                            {fitStatus === "fit"
                              ? t("status.fit")
                              : fitStatus === "no-time"
                                ? t("status.noTime")
                                : fitStatus === "excluded"
                                  ? t("status.excluded")
                                  : t("status.clash")}
                          </span>
                        )}
                      </p>
                      <p className="truncate text-sm" title={course.name}>
                        {course.name}
                      </p>
                      <p className="truncate text-xs tabular-nums text-muted-foreground">
                        {course.credits} 学分 · {course.language} · 名额 {course.quota}
                        {lecture ? ` · ${summarizeMeetings(lectureMeetings)}` : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium",
                        selected
                          ? "border-transparent text-muted-foreground"
                          : "border-border bg-background text-foreground",
                      )}
                      aria-hidden
                    >
                      {selected ? (
                        t("status.added")
                      ) : (
                        <>
                          <Plus className="size-3.5" />
                          加入
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
            {filtered.length > visibleLimit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setVisibleLimit((limit) => limit + LIST_STEP)}
              >
                {t("panel.showMore", { count: filtered.length - visibleLimit })}
              </Button>
            )}
          </>
        )}
      </section>
    </aside>
  );
}
