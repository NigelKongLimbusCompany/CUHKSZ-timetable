import type { Slot } from "@/lib/schedule/conflicts";
import { DAYS, DAY_END, DAY_START, dayLabel, formatRange, formatTime } from "@/lib/schedule/time";
import type { Block } from "@/lib/schedule/types";
import { cn } from "@/lib/utils";

const TOTAL = DAY_END - DAY_START;
/** One pixel per minute keeps a 50-minute tutorial tall enough to read. */
const HEIGHT_PX = TOTAL;
const HOUR_MARKS = Array.from({ length: TOTAL / 60 + 1 }, (_, i) => DAY_START + i * 60);
const HALF_MARKS = Array.from({ length: TOTAL / 60 }, (_, i) => DAY_START + i * 60 + 30);
const COLUMNS = "grid grid-cols-[3.25rem_repeat(6,minmax(0,1fr))]";

function percent(minutes: number) {
  return `${((minutes - DAY_START) / TOTAL) * 100}%`;
}

export function WeekCalendar({
  blocks,
  slots,
  conflictKeys,
}: {
  blocks: Block[];
  slots: Map<string, Slot>;
  conflictKeys: Set<string>;
}) {
  const hidden = blocks.filter((b) => b.end <= DAY_START || b.start >= DAY_END).length;

  return (
    <section aria-label="周历课程表" className="rounded-xl border border-border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <div className="min-w-[680px] px-2 pb-4 pt-2">
          <div className={cn(COLUMNS, "border-b border-border pb-2")}>
            <div />
            {DAYS.map((day) => (
              <div key={day} className="text-center font-display text-sm font-semibold">
                {dayLabel(day)}
              </div>
            ))}
          </div>

          <div className={cn(COLUMNS, "relative mt-3")} style={{ height: HEIGHT_PX }}>
            <div className="relative col-start-1 row-start-1">
              {HOUR_MARKS.map((mark) => (
                <span
                  key={mark}
                  className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-muted-foreground"
                  style={{ top: percent(mark) }}
                >
                  {formatTime(mark)}
                </span>
              ))}
            </div>

            <div className="pointer-events-none relative col-[2/8] row-start-1">
              {HOUR_MARKS.map((mark) => (
                <div
                  key={mark}
                  className="absolute inset-x-0 border-t border-grid-line"
                  style={{ top: percent(mark) }}
                />
              ))}
              {HALF_MARKS.map((mark) => (
                <div
                  key={mark}
                  className="absolute inset-x-0 border-t border-dashed border-grid-line/60"
                  style={{ top: percent(mark) }}
                />
              ))}
            </div>

            {DAYS.map((day) => (
              <div
                key={day}
                data-testid={`day-${day}`}
                className="relative row-start-1 border-l border-grid-line"
                style={{ gridColumnStart: day + 1 }}
              >
                {blocks
                  .filter((b) => b.day === day)
                  .map((b) => {
                    const start = Math.max(b.start, DAY_START);
                    const end = Math.min(b.end, DAY_END);
                    if (end <= start) return null;
                    const slot = slots.get(b.key) ?? { col: 0, cols: 1 };
                    const conflict = conflictKeys.has(b.key);
                    const minutes = end - start;
                    const range = formatRange(b.start, b.end);
                    const details = [
                      `${b.code} ${b.label}`,
                      `${dayLabel(b.day)} ${range}`,
                      b.location,
                      b.instructor,
                      conflict ? "时间冲突" : "",
                    ].filter(Boolean);
                    return (
                      <div
                        key={b.key}
                        data-testid="cal-block"
                        data-code={b.code}
                        data-conflict={conflict}
                        title={details.join("\n")}
                        aria-label={details.join("，")}
                        className="absolute p-px"
                        style={{
                          top: percent(start),
                          height: `${(minutes / TOTAL) * 100}%`,
                          left: `${(slot.col / slot.cols) * 100}%`,
                          width: `${100 / slot.cols}%`,
                        }}
                      >
                        <div
                          className={cn(
                            "h-full overflow-hidden rounded-md px-1.5 py-1 text-[11px] leading-[1.25] shadow-sm",
                            conflict
                              ? "border-[3px] border-conflict px-1 py-0.5"
                              : "border border-foreground/10",
                          )}
                          style={{ backgroundColor: b.bg, color: b.fg }}
                        >
                          <p className="truncate font-semibold">
                            {b.code} <span className="font-normal opacity-90">{b.label}</span>
                          </p>
                          {minutes >= 40 && <p className="truncate tabular-nums">{range}</p>}
                          {minutes >= 60 && b.location && (
                            <p className="truncate opacity-90">{b.location}</p>
                          )}
                          {minutes >= 80 && b.instructor && (
                            <p className="truncate opacity-80">{b.instructor}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            ))}

            {blocks.length === 0 && (
              <p className="pointer-events-none col-[2/8] row-start-1 self-center text-center text-sm text-muted-foreground">
                从左侧加入课程，课表会显示在这里
              </p>
            )}
          </div>
        </div>
      </div>
      {hidden > 0 && (
        <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
          有 {hidden} 个时间段在 8:30–21:30 之外，未在周历中显示。
        </p>
      )}
    </section>
  );
}
