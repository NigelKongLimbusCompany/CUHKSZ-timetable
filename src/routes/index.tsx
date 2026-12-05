import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { ConflictBanner } from "@/components/schedule/ConflictBanner";
import { ControlPanel } from "@/components/schedule/ControlPanel";
import { ShareButton } from "@/components/schedule/ShareButton";
import { WeekCalendar } from "@/components/schedule/WeekCalendar";
import { Button } from "@/components/ui/button";
import { findConflicts, findExclusions, layoutBlocks } from "@/lib/schedule/conflicts";
import { COURSES, EXAMPLE_CODES } from "@/lib/schedule/courses";
import {
  addCourse,
  EMPTY_STATE,
  removeCourse,
  resetMeetings,
  resolveBlocks,
  setColors,
  setMeetings,
  setPick,
} from "@/lib/schedule/state";
import type { PlanState } from "@/lib/schedule/types";
import { decodeState, encodeState, type PlanSearch } from "@/lib/schedule/url-state";

const CREDIT = "2026 AI Vibe Coding 大赛";
const TITLE = "选课试排器｜课表试排与冲突检测";
const DESCRIPTION =
  "免登录的大学选课试排小工具：挑选课程与班别，周历实时显示，自动检测时间冲突与互斥课，并可用链接分享课表。";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): PlanSearch => {
    const result: PlanSearch = {};
    const s = search["s"];
    const o = search["o"];
    if (typeof s === "string" && s !== "") result.s = s;
    if (typeof o === "string" && o !== "") result.o = o;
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
  const navigate = Route.useNavigate();
  // The link is read once on load; afterwards this state is the working copy and the
  // effect below mirrors it back into the address bar.
  const [state, setState] = useState<PlanState>(() => decodeState(search, COURSES));
  const [ready, setReady] = useState(false);
  const [selectedTerm, setSelectedTerm] = useState<"ALL" | "FALL" | "SPRING">("ALL");
  const [selectedLevel, setSelectedLevel] = useState<"ALL" | "UG" | "PG">("ALL");
  useEffect(() => setReady(true), []);

  const visibleCourses = useMemo(() => {
    return COURSES.filter((course) => {
      const terms = (course as { terms?: string[] }).terms;
      const matchesTerm =
        selectedTerm === "ALL" || (Array.isArray(terms) ? terms.includes(selectedTerm) : true);

      const level = (course as { level?: string }).level;
      const matchesLevel =
        selectedLevel === "ALL" || (level ? level === selectedLevel : true);

      return matchesTerm && matchesLevel;
    });
  }, [selectedTerm, selectedLevel]);

  const encoded = useMemo(() => encodeState(state), [state]);
  useEffect(() => {
    // Short delay: dragging a color picker would otherwise hit the browser's history rate limit.
    const timer = window.setTimeout(() => {
      void navigate({ to: ".", search: encoded, replace: true, resetScroll: false });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [encoded, navigate]);

  const blocks = useMemo(() => resolveBlocks(state, COURSES), [state]);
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

  const credits = state.selections.reduce(
    (sum, sel) => sum + (COURSES.find((c) => c.code === sel.code)?.credits ?? 0),
    0,
  );

  const addByCode = (prev: PlanState, code: string) => {
    const course = COURSES.find((c) => c.code === code);
    return course ? addCourse(prev, course) : prev;
  };

  return (
    <div className="flex min-h-screen flex-col bg-background" data-ready={ready}>
      <header className="border-b border-border bg-card/70">
        <div className="mx-auto grid w-full max-w-[1500px] gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-display text-2xl font-semibold tracking-tight">选课试排器</h1>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {CREDIT}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              试排课表、检测冲突、用链接分享。课程班别时间为模拟数据。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-1 text-sm tabular-nums text-muted-foreground" data-testid="summary">
              已选 <span className="font-semibold text-foreground">{state.selections.length}</span>{" "}
              门 · <span className="font-semibold text-foreground">{credits}</span> 学分
            </p>
            <ShareButton search={encoded} />
            <Button
              variant="outline"
              size="sm"
              disabled={state.selections.length === 0}
              onClick={() => setState(EMPTY_STATE)}
            >
              清空课表
            </Button>
          </div>
        </div>
      </header>

      <ConflictBanner conflicts={conflicts} exclusions={exclusions} />
      
      <main className="mx-auto grid w-full max-w-[1500px] flex-1 items-start gap-5 px-4 py-4 lg:grid-cols-[380px_minmax(0,1fr)]">
        <ControlPanel
          courses={visibleCourses}
          selectedTerm={selectedTerm}
          onSelectTerm={setSelectedTerm}
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          state={state}
          conflictCodes={conflictCodes}
          exclusionCodes={exclusionCodes}
          onAdd={(code) => setState((prev) => addByCode(prev, code))}
          onRemove={(code) => setState((prev) => removeCourse(prev, code))}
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
          onLoadExample={() => setState(EXAMPLE_CODES.reduce(addByCode, EMPTY_STATE))}
        />
        <WeekCalendar blocks={blocks} slots={slots} conflictKeys={conflictKeys} />
      </main>

      <footer className="border-t border-border bg-card/70">
        <div className="mx-auto w-full max-w-[1500px] px-4 py-4 text-sm">
          <p className="font-display font-semibold">{CREDIT}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            课程代码与名称仅作参考，班别时间、教室与教师均为模拟数据，请以学校教务系统为准。本页未使用任何学校官方标识。
          </p>
        </div>
      </footer>
    </div>
  );
}
