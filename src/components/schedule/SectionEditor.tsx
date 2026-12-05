import { Plus, RotateCcw, Trash2 } from "lucide-react";

import { DAYS, dayLabel, fromInputTime, toInputTime } from "@/lib/schedule/time";
import type { Meeting } from "@/lib/schedule/types";

const FIELD =
  "h-8 min-w-0 rounded-md border border-input bg-background px-1.5 text-xs tabular-nums focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring";
const DEFAULT_LENGTH = 50;
const NEW_MEETING: Meeting = { day: 1, start: 12 * 60, end: 12 * 60 + 50, location: "" };

export function SectionEditor({
  name,
  title,
  meetings,
  overridden,
  onChange,
  onReset,
}: {
  /** Prefix for accessible names, e.g. "STA2001 LEC 01". */
  name: string;
  title: string;
  meetings: Meeting[];
  overridden: boolean;
  onChange: (meetings: Meeting[]) => void;
  onReset?: () => void;
}) {
  const update = (index: number, patch: Partial<Meeting>) =>
    onChange(meetings.map((m, i) => (i === index ? { ...m, ...patch } : m)));

  // A slot always keeps start before end: moving one past the other drags the other along.
  const setStart = (index: number, meeting: Meeting, value: string) => {
    const start = fromInputTime(value);
    if (start === null || start >= 24 * 60 - 1) return;
    const end = meeting.end > start ? meeting.end : Math.min(start + DEFAULT_LENGTH, 24 * 60);
    update(index, { start, end });
  };
  const setEnd = (index: number, meeting: Meeting, value: string) => {
    const end = fromInputTime(value);
    if (end === null || end < 1) return;
    const start = meeting.start < end ? meeting.start : Math.max(end - DEFAULT_LENGTH, 0);
    update(index, { start, end });
  };

  return (
    <div className="rounded-md border border-border bg-background/60 p-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold">
          {title}
          {overridden && <span className="ml-1.5 font-normal text-primary">已修改</span>}
        </p>
        {overridden && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3" />
            恢复默认
          </button>
        )}
      </div>

      <ul className="mt-1.5 grid gap-2">
        {meetings.map((meeting, index) => (
          <li key={index} className="grid gap-1">
            <div className="grid grid-cols-[4.25rem_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-1">
              <select
                aria-label={`${name} 时间段 ${index + 1} 星期`}
                value={meeting.day}
                onChange={(e) => update(index, { day: Number(e.target.value) })}
                className={FIELD}
              >
                {DAYS.map((day) => (
                  <option key={day} value={day}>
                    {dayLabel(day)}
                  </option>
                ))}
              </select>
              <input
                type="time"
                aria-label={`${name} 时间段 ${index + 1} 开始时间`}
                value={toInputTime(meeting.start)}
                onChange={(e) => setStart(index, meeting, e.target.value)}
                className={FIELD}
              />
              <input
                type="time"
                aria-label={`${name} 时间段 ${index + 1} 结束时间`}
                value={toInputTime(meeting.end)}
                onChange={(e) => setEnd(index, meeting, e.target.value)}
                className={FIELD}
              />
              <button
                type="button"
                aria-label={`删除 ${name} 时间段 ${index + 1}`}
                onClick={() => onChange(meetings.filter((_, i) => i !== index))}
                className="grid size-8 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-conflict"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
            <input
              type="text"
              aria-label={`${name} 时间段 ${index + 1} 地点或备注`}
              placeholder="地点 / 备注"
              maxLength={40}
              value={meeting.location}
              onChange={(e) => update(index, { location: e.target.value })}
              className={`${FIELD} w-full`}
            />
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => onChange([...meetings, NEW_MEETING])}
        disabled={meetings.length >= 12}
        className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Plus className="size-3" />
        添加时间段
      </button>
    </div>
  );
}
