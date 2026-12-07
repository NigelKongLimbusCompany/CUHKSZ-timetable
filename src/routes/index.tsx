import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Columns2, GraduationCap, ListChecks, Trash2 } from "lucide-react";
import { lazy, startTransition, Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

// 进度面板与培养方案数据只在用户打开该视图时才会用到，拆成独立 chunk。
const DegreeProgressPanel = lazy(() =>
  import("@/components/DegreeProgressPanel").then((module) => ({
    default: module.DegreeProgressPanel,
  })),
);

// 悬停/聚焦时预取进度面板，点击时通常已经就绪。
const prefetchProgress = () => {
  void import("@/components/DegreeProgressPanel");
};

function ProgressFallback() {
  return (
    <div className="grid min-h-[220px] place-items-center rounded-xl border border-border bg-card text-sm text-muted-foreground">
      正在加载修读进度…
    </div>
  );
}

import { ConflictBanner } from "@/components/schedule/ConflictBanner";
import { ControlPanel } from "@/components/schedule/ControlPanel";
import { ShareButton } from "@/components/schedule/ShareButton";
import { WeekCalendar } from "@/components/schedule/WeekCalendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { findConflicts, findExclusions, layoutBlocks } from "@/lib/schedule/conflicts";
import {
  buildCalendar,
  mondayOfWeek,
  nextMonday,
  parseDateInput,
  toDateInputValue,
} from "@/lib/schedule/ics";
import { isUsableMeeting } from "@/lib/schedule/time";
import { COURSE_BY_CODE } from "@/lib/schedule/catalogue";
import { COURSES } from "@/lib/schedule/courses";
import { EXAMPLE_CODES_BY_TERM } from "@/lib/schedule/examples";
import {
  addCourse,
  emptyPlan,
  getMeetings,
  fittingPicks,
  removeCourse,
  resetMeetings,
  resolveBlocks,
  setColors,
  setMeetings,
  setPick,
  switchTerm,
} from "@/lib/schedule/state";
import type { PlanState } from "@/lib/schedule/types";
import { decodeState, encodeState, type PlanSearch } from "@/lib/schedule/url-state";
import { isLang, useI18n, type Lang } from "@/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { COMPETITION_ZH as CREDIT, ORGANIZER_ZH, SiteFooter } from "@/components/Attribution";

const TITLE = "选课试排器｜课表试排与冲突检测";
const DESCRIPTION =
  "基于真实课程数据试排课表、检测冲突、用链接分享，实际开课与时间请以教务系统为准。";

type MainView = "schedule" | "progress" | "split";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): PlanSearch & { lang?: Lang } => {
    const result: PlanSearch & { lang?: Lang } = {};
    const t = search["t"];
    const s = search["s"];
    const o = search["o"];
    const lang = search["lang"];
    if (t === "FALL" || t === "SPRING") result.t = t;
    if (typeof s === "string" && s !== "") result.s = s;
    if (typeof o === "string" && o !== "") result.o = o;
    // 语言是纯展示参数，不参与课表解码，但要留在 URL 上供 SSR 与分享使用。
    if (isLang(lang)) result.lang = lang;
    return result;
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const search = Route.useSearch();
  const { lang, t } = useI18n();
  const navigate = Route.useNavigate();
  // The link is read once on load; afterwards this state is the working copy and the
  // effect below mirrors it back into the address bar.
  const [state, setState] = useState<PlanState>(() => decodeState(search, COURSES));
  const [ready, setReady] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState<"ALL" | "UG" | "PG">("ALL");
  const [mobileTab, setMobileTab] = useState<"panel" | "calendar">("panel");
  const [mainView, setMainView] = useState<MainView>("schedule");
  const [focusCode, setFocusCode] = useState<{ code: string; id: number } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportStart, setExportStart] = useState(() => toDateInputValue(nextMonday()));
  const [exportWeeks, setExportWeeks] = useState(16);
  // 与 lg: 断点（1024px）对齐：tab 栏在 lg 以下出现，挂载逻辑必须同源。
  const isMobile = useIsMobile(1024);
  useEffect(() => setReady(true), []);

  // 【2 的位置】从 state.selections 提取当前已选课程代码，传给修读进度组件做“本学期拟选”双色预览
  const plannedCourseCodes = useMemo(() => state.selections.map((s) => s.code), [state.selections]);

  // 课表属于一个学期：课程列表只列该学期开课的课程。
  const visibleCourses = useMemo(() => {
    return COURSES.filter((course) => {
      const matchesTerm = course.terms.includes(state.term);
      const level = (course as { level?: string }).level;
      const matchesLevel = selectedLevel === "ALL" || (level ? level === selectedLevel : true);
      return matchesTerm && matchesLevel;
    });
  }, [state.term, selectedLevel]);

  const encoded = useMemo(() => encodeState(state), [state]);
  useEffect(() => {
    // Short delay: dragging a color picker would otherwise hit the browser's history rate limit.
    const timer = window.setTimeout(() => {
      // 语言也在 URL 上，同步状态时不能把它冲掉。
      const next = lang === "zh-Hans" ? encoded : { ...encoded, lang };
      void navigate({ to: ".", search: next, replace: true, resetScroll: false });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [encoded, lang, navigate]);

  // 块只含当前学期。
  const blocks = useMemo(() => resolveBlocks(state, COURSES), [state]);
  useEffect(() => {
    if (!focusCode) return;
    document
      .getElementById(`selected-${focusCode.code}`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const timer = window.setTimeout(() => setFocusCode(null), 1600);
    return () => window.clearTimeout(timer);
  }, [focusCode]);

  const focusCourse = (code: string) => {
    // 卡片只在「排课表」视图里，定位前先切回去。
    setMainView("schedule");
    if (isMobile) setMobileTab("panel");
    setFocusCode({ code, id: Date.now() });
  };

  const occupiedMeetings = useMemo(
    () => blocks.map((b) => ({ day: b.day, start: b.start, end: b.end, location: b.location })),
    [blocks],
  );
  const termLabel = state.term === "FALL" ? t("term.fall") : t("term.spring");
  // 移动端两个面板都保持挂载，只隐藏不激活的那个：切回来时搜索词、筛选和抽屉都还在。
  const panelHidden = isMobile && mobileTab !== "panel";
  const calendarHidden = isMobile && mobileTab !== "calendar";
  const conflicts = useMemo(() => findConflicts(blocks), [blocks]);
  const slots = useMemo(() => layoutBlocks(blocks), [blocks]);
  const exclusions = useMemo(
    () =>
      findExclusions(
        state.selections.map((s) => s.code),
        COURSES,
      ),
    [state.selections],
  );
  const conflictKeys = useMemo(
    () => new Set(conflicts.flatMap((c) => [c.a.key, c.b.key])),
    [conflicts],
  );
  const conflictCodes = useMemo(
    () => new Set(conflicts.flatMap((c) => [c.a.code, c.b.code])),
    [conflicts],
  );
  const exclusionCodes = useMemo(
    () => new Set(exclusions.flatMap((pair) => [pair.a, pair.b])),
    [exclusions],
  );

  const credits = useMemo(
    () =>
      state.selections.reduce((sum, sel) => sum + (COURSE_BY_CODE.get(sel.code)?.credits ?? 0), 0),
    [state.selections],
  );

  const addByCode = (prev: PlanState, code: string) => {
    const course = COURSES.find((c) => c.code === code);
    // 课表只属于一个学期：本学期没开课的课程不能加进来。
    if (!course || !course.terms.includes(prev.term)) return prev;
    // 挑一组不撞当前课表的班别；优先本学期的班别。
    const occupied = resolveBlocks(prev, COURSES).map((block) => ({
      day: block.day,
      start: block.start,
      end: block.end,
      location: block.location,
    }));
    const picks = fittingPicks(prev, course, occupied, prev.term);
    return picks ? addCourse(prev, course, picks) : addCourse(prev, course);
  };

  // 切学期：重排班别，未开课课程移出（可撤销）。
  const changeTerm = (term: PlanState["term"]) => {
    const previous = state;
    const { state: next, dropped } = switchTerm(previous, term, COURSES);
    if (next === previous) return;
    // 切学期是一次大范围重算：放进 transition，界面先响应再换内容。
    startTransition(() => {
      setState((prev) => (prev === previous ? next : switchTerm(prev, term, COURSES).state));
    });
    if (dropped.length > 0) {
      toast(
        t("toast.dropped", {
          count: dropped.length,
          term: term === "FALL" ? t("term.fall") : t("term.spring"),
        }),
        {
          description: dropped.join(" / "),
          duration: 5000,
          action: {
            label: "撤销",
            // 函数式切回旧学期：期间新加的课不会被整份快照覆盖。
            onClick: () => setState((prev) => switchTerm(prev, previous.term, COURSES).state),
          },
        },
      );
    }
  };

  // addByCode 保持纯函数，示例批量载入也用它。
  const handleAdd = (code: string) => {
    const next = addByCode(state, code);
    if (next === state) return;
    // 常规路径直接用预算结果；若期间已有别的更新，则基于最新状态重算，快速连点不会丢课。
    setState((prev) => (prev === state ? next : addByCode(prev, code)));
    const course = COURSE_BY_CODE.get(code);
    const picks = Object.values(next.selections.find((s) => s.code === code)?.picks ?? {}).filter(
      (id): id is string => typeof id === "string",
    );
    const hasTime =
      course !== undefined &&
      picks.some((id) => getMeetings(next, course, id).some(isUsableMeeting));
    focusCourse(code);
    if (!hasTime) {
      toast(t("toast.noTime", { code }), {
        description: t("toast.noTimeHint"),
        duration: 5000,
      });
    }
  };

  const downloadCalendar = () => {
    const picked = parseDateInput(exportStart);
    if (!picked) {
      toast(t("export.badDate"), { description: t("export.badDateHint") });
      return;
    }
    // 事件按「周几」偏移，起点必须是周一；用户选到周中时归到那一周的周一。
    const start = mondayOfWeek(picked);
    const weeks = Math.min(30, Math.max(1, Math.floor(exportWeeks) || 1));
    const ics = buildCalendar(blocks, {
      startDate: start,
      weeks,
      calendarName: `CUHKSZ 课表 ${termLabel}`,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cuhksz-timetable-${state.term.toLowerCase()}.ics`;
    link.style.display = "none";
    // Firefox 需要锚点在文档里才会触发下载，Safari 需要延后 revoke 才能读完 Blob。
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      link.remove();
    }, 0);
    toast(t("export.ready"), {
      description: t("toast.exportDesc", {
        slots: blocks.length,
        weeks,
        date: toDateInputValue(start),
      }),
    });
  };

  // 移除后把焦点交给下一张卡片（没有则上一张，再没有就搜索框），键盘用户不会掉到 body。
  const focusCardAfterRemove = (code: string | undefined) => {
    window.setTimeout(() => {
      const target = code
        ? document.querySelector<HTMLElement>(`[aria-label="移除 ${code}"]`)
        : null;
      (target ?? document.querySelector<HTMLElement>('input[type="search"]'))?.focus();
    }, 0);
  };

  // 清空与移除都是破坏性操作：即时生效，但给 5 秒撤销窗口。
  const clearTimetable = () => {
    const previous = state;
    if (previous.selections.length === 0) return;
    setState(emptyPlan(state.term));
    focusCardAfterRemove(undefined);
    toast(t("toast.cleared", { count: previous.selections.length }), {
      description: t("toast.clearedDesc"),
      duration: 5000,
      action: {
        label: "撤销",
        // 只把少掉的课补回来，不动清空之后新加的课。
        onClick: () =>
          setState((prev) => {
            const missing = previous.selections.filter(
              (selection) =>
                !prev.selections.some((current) => current.code === selection.code) &&
                COURSE_BY_CODE.get(selection.code)?.terms.includes(prev.term),
            );
            if (missing.length === 0) return prev;
            return {
              ...prev,
              selections: [...missing, ...prev.selections],
              overrides: { ...previous.overrides, ...prev.overrides },
            };
          }),
      },
    });
  };

  const removeByCode = (code: string) => {
    const index = state.selections.findIndex((selection) => selection.code === code);
    if (index === -1) return;
    const removed = state.selections[index]!;
    const removedOverrides = state.overrides[code];
    const nextSelection = state.selections[index + 1] ?? state.selections[index - 1];
    setState((prev) => removeCourse(prev, code));
    focusCardAfterRemove(nextSelection?.code);
    toast(t("toast.removed", { code }), {
      duration: 5000,
      action: {
        label: "撤销",
        onClick: () =>
          setState((prev) => {
            if (prev.selections.some((selection) => selection.code === code)) return prev;
            // 撤销期间切过学期、或课在新学期不开，就不要把课插回一张不属于它的课表。
            if (!COURSE_BY_CODE.get(code)?.terms.includes(prev.term)) return prev;
            const selections = [...prev.selections];
            selections.splice(Math.min(index, selections.length), 0, removed);
            return {
              ...prev,
              selections,
              overrides: removedOverrides
                ? { ...prev.overrides, [code]: removedOverrides }
                : prev.overrides,
            };
          }),
      },
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background" data-ready={ready}>
      <header className="border-b border-border bg-card/70">
        <div className="mx-auto grid w-full max-w-[1500px] gap-3 px-3.5 py-3.5 sm:px-4 sm:py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
                {t("app.title")}
              </h1>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {CREDIT}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{t("app.subtitle")}</p>
            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
              {t("app.organizer")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LanguageSwitcher />
            <p
              className="mr-1 text-xs tabular-nums text-muted-foreground sm:text-sm"
              data-testid="summary"
            >
              {t("summary.selected")}{" "}
              <span className="font-semibold text-foreground">{state.selections.length}</span>{" "}
              {t("summary.courses")} ·{" "}
              <span className="font-semibold text-foreground">{credits}</span>{" "}
              {t("summary.credits")}
            </p>
            <ShareButton search={encoded} />
            <Button
              variant="outline"
              size="sm"
              disabled={state.selections.length === 0}
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((open) => !open)}
            >
              {t("action.export")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={state.selections.length === 0}
              onClick={clearTimetable}
              aria-label="清空课表"
              title="清空课表"
              className="gap-1.5"
            >
              <Trash2 className="size-3.5" />
              <span className="hidden sm:inline">{t("action.clear")}</span>
            </Button>
          </div>
        </div>

        {/* 【3 的位置】顶部主功能切换栏（排课表 / 修读进度 / 桌面对照） */}
        <div className="border-t border-border/70 bg-background/60 px-3.5 py-2 sm:px-4">
          <div className="mx-auto flex w-full max-w-[1500px] flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={mainView === "schedule" ? "default" : "outline"}
              onClick={() => setMainView("schedule")}
              className="gap-1.5"
            >
              <CalendarDays className="size-3.5" />
              {t("nav.schedule")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mainView === "progress" ? "default" : "outline"}
              onClick={() => setMainView("progress")}
              onPointerEnter={prefetchProgress}
              onFocus={prefetchProgress}
              className="gap-1.5"
            >
              <GraduationCap className="size-3.5" />
              {t("nav.progress")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mainView === "split" ? "default" : "outline"}
              onClick={() => setMainView("split")}
              onPointerEnter={prefetchProgress}
              onFocus={prefetchProgress}
              className="hidden gap-1.5 lg:inline-flex"
            >
              <Columns2 className="size-3.5" />
              {t("nav.split")}
            </Button>
          </div>
        </div>

        {/* 移动端视图切换栏（仅在“排课表”视图且 lg 以下显示） */}
        {mainView === "schedule" && (
          <div className="border-t border-border/70 bg-muted/30 px-3.5 py-2 lg:hidden">
            <div
              role="tablist"
              aria-label="移动端视图切换"
              className="mx-auto grid max-w-md grid-cols-2 gap-1.5 rounded-lg bg-muted p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "panel"}
                onClick={() => setMobileTab("panel")}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors",
                  mobileTab === "panel"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <ListChecks className="size-3.5" />
                {t("panel.mobilePanel", { count: state.selections.length })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "calendar"}
                onClick={() => setMobileTab("calendar")}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors",
                  mobileTab === "calendar"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <CalendarDays className="size-3.5" />
                {t("panel.mobileCalendar", { count: blocks.length })}
              </button>
            </div>
          </div>
        )}
      </header>

      {exportOpen && mainView === "schedule" && (
        <div className="mx-auto w-full max-w-[1500px] px-3.5 sm:px-4">
          <div className="mt-3 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-3 text-sm shadow-sm">
            <label className="grid gap-1">
              <span className="text-xs text-muted-foreground">开学第一周周一</span>
              <Input
                type="date"
                value={exportStart}
                onChange={(event) => setExportStart(event.target.value)}
                className="w-40"
              />
            </label>
            <label className="grid gap-1">
              <span className="text-xs text-muted-foreground">排几周</span>
              <Input
                type="number"
                min={1}
                max={30}
                value={exportWeeks}
                onChange={(event) => setExportWeeks(Number(event.target.value) || 1)}
                className="w-24"
              />
            </label>
            <Button size="sm" onClick={downloadCalendar}>
              下载 .ics
            </Button>
            <p className="pb-1 text-xs text-muted-foreground">
              首周日期默认下周一，导出后按周重复；导入手机日历会落在每周对应时段。
            </p>
          </div>
        </div>
      )}

      <ConflictBanner conflicts={conflicts} exclusions={exclusions} onSelect={focusCourse} />

      <main className="mx-auto w-full max-w-[1500px] flex-1 px-3.5 py-3.5 sm:px-4 sm:py-4">
        {mainView === "schedule" && (
          <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
            <div className={cn(panelHidden && "hidden")}>
              <ControlPanel
                focusedCode={focusCode?.code}
                courses={visibleCourses}
                allCourses={COURSES}
                selectedTerm={state.term}
                onSelectTerm={changeTerm}
                selectedLevel={selectedLevel}
                onSelectLevel={setSelectedLevel}
                state={state}
                occupiedMeetings={occupiedMeetings}
                conflictCodes={conflictCodes}
                exclusionCodes={exclusionCodes}
                onAdd={handleAdd}
                onRemove={removeByCode}
                onPick={(code, type, sectionId) =>
                  setState((prev) => setPick(prev, code, type, sectionId))
                }
                onColors={(code, colors) => setState((prev) => setColors(prev, code, colors))}
                onMeetings={(code, sectionId, meetings) =>
                  setState((prev) => setMeetings(prev, code, sectionId, meetings))
                }
                onResetMeetings={(code, sectionId) =>
                  setState((prev) => resetMeetings(prev, code, sectionId))
                }
                onLoadExample={() => {
                  const previous = state;
                  const next = EXAMPLE_CODES_BY_TERM[state.term].reduce(
                    addByCode,
                    emptyPlan(state.term),
                  );
                  // 示例只换课程，不推翻用户挑好的配色。
                  const selections = next.selections.map((selection) => {
                    const old = previous.selections.find((item) => item.code === selection.code);
                    return old ? { ...selection, bg: old.bg, fg: old.fg } : selection;
                  });
                  startTransition(() => setState({ ...next, selections }));
                  // 手机上载入示例后直接切到课表，省一次手动切标签。
                  if (isMobile) setMobileTab("calendar");
                  toast(t("panel.sampleLoaded"), {
                    description: t("toast.sampleDesc", { count: selections.length }),
                    duration: 5000,
                    action: {
                      label: "撤销",
                      onClick: () => setState(previous),
                    },
                  });
                }}
                onOpenMobileCalendar={() => setMobileTab("calendar")}
              />
            </div>

            <div className={cn("min-w-0", calendarHidden && "hidden")}>
              <WeekCalendar
                blocks={blocks}
                slots={slots}
                conflictKeys={conflictKeys}
                termLabel={termLabel}
                hasSelections={state.selections.length > 0}
                onSelectBlock={focusCourse}
              />
            </div>
          </div>
        )}

        {mainView === "progress" && (
          <Suspense fallback={<ProgressFallback />}>
            <DegreeProgressPanel
              plannedCourseCodes={plannedCourseCodes}
              onLocateCourse={focusCourse}
            />
          </Suspense>
        )}

        {mainView === "split" && (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <WeekCalendar
              blocks={blocks}
              slots={slots}
              conflictKeys={conflictKeys}
              termLabel={termLabel}
              hasSelections={state.selections.length > 0}
              onSelectBlock={focusCourse}
            />
            <Suspense fallback={<ProgressFallback />}>
              <DegreeProgressPanel
                plannedCourseCodes={plannedCourseCodes}
                onLocateCourse={focusCourse}
              />
            </Suspense>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
