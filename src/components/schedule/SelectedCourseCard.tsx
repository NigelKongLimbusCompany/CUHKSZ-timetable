import { CalendarClock, X } from "lucide-react";
import { useState } from "react";

import { getMeetings, isOverridden } from "@/lib/schedule/state";
import { summarizeMeetings } from "@/lib/schedule/time";
import {
  CUSTOM_SECTION_ID,
  SECTION_TYPES,
  type Course,
  type Meeting,
  type PlanState,
  type SectionType,
  type Selection,
} from "@/lib/schedule/types";
import { cn } from "@/lib/utils";

import { ColorPicker } from "./ColorPicker";
import { SectionEditor } from "./SectionEditor";

export interface SelectedCourseCardProps {
  course: Course;
  selection: Selection;
  state: PlanState;
  hasConflict: boolean;
  hasExclusion: boolean;
  onPick: (type: SectionType, sectionId: string) => void;
  onColors: (colors: Partial<Pick<Selection, "bg" | "fg">>) => void;
  onMeetings: (sectionId: string, meetings: Meeting[]) => void;
  onResetMeetings: (sectionId: string) => void;
  onRemove: () => void;
}

export function SelectedCourseCard({
  course,
  selection,
  state,
  hasConflict,
  hasExclusion,
  onPick,
  onColors,
  onMeetings,
  onResetMeetings,
  onRemove,
}: SelectedCourseCardProps) {
  const [editing, setEditing] = useState(false);

  const picked = SECTION_TYPES.flatMap((type) => {
    const ofType = course.sections.filter((s) => s.type === type);
    const current = ofType.find((s) => s.id === selection.picks[type]) ?? ofType[0];
    return current ? [{ type, ofType, current }] : [];
  });

  return (
    <li
      data-testid={`selected-${course.code}`}
      className={cn(
        "rounded-lg border bg-card p-3 shadow-xs",
        hasConflict ? "border-conflict" : hasExclusion ? "border-caution" : "border-border",
      )}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2">
        <span
          aria-hidden
          className="mt-0.5 grid size-6 place-items-center rounded text-[10px] font-semibold"
          style={{ backgroundColor: selection.bg, color: selection.fg }}
        >
          Aa
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold tabular-nums">{course.code}</span>
            <span className="text-xs text-muted-foreground">
              {course.credits} 学分 · {course.language}
            </span>
            {hasConflict && (
              <span className="rounded bg-conflict px-1.5 py-0.5 text-[10px] font-semibold text-background">
                时间冲突
              </span>
            )}
            {hasExclusion && (
              <span className="rounded bg-caution px-1.5 py-0.5 text-[10px] font-semibold text-caution-foreground">
                互斥
              </span>
            )}
          </p>
          <p className="truncate text-sm text-muted-foreground" title={course.name}>
            {course.name}
          </p>
        </div>
        <button
          type="button"
          aria-label={`移除 ${course.code}`}
          onClick={onRemove}
          className="grid size-7 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="mt-2.5 grid gap-1.5">
        {picked.map(({ type, ofType, current }) => (
          <label key={type} className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">{type}</span>
            <select
              aria-label={`${course.code} ${type} 班别`}
              value={current.id}
              onChange={(e) => onPick(type, e.target.value)}
              className="h-8 w-full min-w-0 cursor-pointer rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
            >
              {ofType.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.label} · {summarizeMeetings(getMeetings(state, course, section.id))} ·{" "}
                  {section.instructor}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <dl className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-xs">
        <dt className="text-muted-foreground">先修</dt>
        <dd>{course.prerequisites.length > 0 ? course.prerequisites.join("、") : "无"}</dd>
        <dt className="text-muted-foreground">互斥</dt>
        <dd className={cn(hasExclusion && "font-semibold text-caution-foreground")}>
          {course.exclusions.length > 0 ? course.exclusions.join("、") : "无"}
        </dd>
        <dt className="text-muted-foreground">名额</dt>
        <dd className="tabular-nums">{course.quota}</dd>
        {course.note && (
          <>
            <dt className="text-muted-foreground">备注</dt>
            <dd>{course.note}</dd>
          </>
        )}
      </dl>

      <div className="mt-3 border-t border-border pt-2.5">
        <ColorPicker code={course.code} bg={selection.bg} fg={selection.fg} onChange={onColors} />
      </div>

      <div className="mt-2.5">
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => setEditing((open) => !open)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <CalendarClock className="size-3.5" />
          {editing ? "收起时间段编辑" : "编辑时间段"}
        </button>
        {editing && (
          <div className="mt-2 grid gap-2">
            {picked.map(({ current }) => (
              <SectionEditor
                key={current.id}
                name={`${course.code} ${current.label}`}
                title={current.label}
                meetings={getMeetings(state, course, current.id)}
                overridden={isOverridden(state, course.code, current.id)}
                onChange={(meetings) => onMeetings(current.id, meetings)}
                onReset={() => onResetMeetings(current.id)}
              />
            ))}
            <SectionEditor
              name={`${course.code} 自定义`}
              title="自定义时间段"
              meetings={state.overrides[course.code]?.[CUSTOM_SECTION_ID] ?? []}
              overridden={false}
              onChange={(meetings) => onMeetings(CUSTOM_SECTION_ID, meetings)}
            />
          </div>
        )}
      </div>
    </li>
  );
}
