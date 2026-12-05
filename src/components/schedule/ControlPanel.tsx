import { CalendarDays, Plus, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { summarizeMeetings } from "@/lib/schedule/time";
import type { Course, Meeting, PlanState, SectionType, Selection } from "@/lib/schedule/types";
import { cn } from "@/lib/utils";

import { SelectedCourseCard } from "./SelectedCourseCard";

const ALL = "全部";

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
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-2">
      <span className="pt-1 text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${label}筛选`}>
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
  courses: readonly Course[];
  selectedTerm: "ALL" | "FALL" | "SPRING";
  onSelectTerm: (term: "ALL" | "FALL" | "SPRING") => void;
  selectedLevel: "ALL" | "UG" | "PG";
  onSelectLevel: (level: "ALL" | "UG" | "PG") => void;
  state: PlanState;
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
  selectedTerm,
  onSelectTerm,
  selectedLevel,
  onSelectLevel,
  state,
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
  const [query, setQuery] = useState("");
  const [school, setSchool] = useState(ALL);

  const schools = useMemo(() => Array.from(new Set(courses.map((c) => c.school))), [courses]);
  const selectedCodes = new Set(state.selections.map((s) => s.code));

  const keyword = query.trim().toLowerCase();
  const filtered = courses.filter(
    (c) =>
      (school === ALL || c.school === school) &&
      (keyword === "" ||
        c.code.toLowerCase().includes(keyword) ||
        c.name.toLowerCase().includes(keyword)),
  );

  return (
    <aside
      aria-label="选课控制面板"
      className="grid content-start gap-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:gap-5 lg:overflow-y-auto lg:pr-1"
    >
      <section className="grid gap-3 rounded-xl border border-border bg-card p-3 shadow-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="搜索课程"
            placeholder="按课程代码或名称搜索，如 STA2001"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        <Chips label="学院" options={schools} value={school} onChange={setSchool} />
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-muted-foreground">学期</span>
          {(
            [
              { value: "ALL", label: "全部" },
              { value: "FALL", label: "秋季" },
              { value: "SPRING", label: "春季" },
            ] as const
          ).map((item) => {
            const active = selectedTerm === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onSelectTerm(item.value)}
                className={
                  active
                    ? "cursor-pointer rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
                    : "cursor-pointer rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground hover:bg-muted"
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-muted-foreground">层次</span>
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
                    ? "cursor-pointer rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
                    : "cursor-pointer rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground hover:bg-muted"
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="selected-heading" className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 id="selected-heading" className="font-display text-base font-semibold">
            已选课程
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {state.selections.length} 门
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
            <p>还没有选课。从下方列表加入课程，或先看一份示例。</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={onLoadExample}>
              <Sparkles />
              载入示例课表
            </Button>
          </div>
        ) : (
          <ul className="grid gap-2">
            {state.selections.map((selection) => {
              const course = courses.find((c) => c.code === selection.code);
              if (!course) return null;
              return (
                <SelectedCourseCard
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
          可选课程
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            {filtered.length} / {courses.length} 门
          </span>
        </h2>
        {filtered.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            没有符合条件的课程，换个关键词或筛选试试。
          </p>
        ) : (
          <ul className="grid gap-2">
            {filtered.map((course) => {
              const selected = selectedCodes.has(course.code);
              const lecture = course.sections.find((s) => s.type === "LEC");
              return (
                <li
                  key={course.code}
                  data-testid={`available-${course.code}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold tabular-nums">{course.code}</span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
                        {course.school}
                      </span>
                    </p>
                    <p className="truncate text-sm" title={course.name}>
                      {course.name}
                    </p>
                    <p className="truncate text-xs tabular-nums text-muted-foreground">
                      {course.credits} 学分 · {course.language} · 名额 {course.quota}
                      {lecture ? ` · ${summarizeMeetings(lecture.meetings)}` : ""}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={selected ? "ghost" : "outline"}
                    disabled={selected}
                    aria-label={selected ? `${course.code} 已选` : `加入 ${course.code}`}
                    onClick={() => onAdd(course.code)}
                    className="shrink-0"
                  >
                    {selected ? (
                      "已选"
                    ) : (
                      <>
                        <Plus />
                        加入
                      </>
                    )}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </aside>
  );
}