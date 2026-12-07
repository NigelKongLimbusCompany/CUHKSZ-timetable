import { AlertTriangle, Info } from "lucide-react";

import { groupConflicts, type Conflict, type ExclusionPair } from "@/lib/schedule/conflicts";
import { dayLabel, formatRange } from "@/lib/schedule/time";

export function ConflictBanner({
  conflicts,
  exclusions,
  onSelect,
}: {
  conflicts: Conflict[];
  exclusions: ExclusionPair[];
  onSelect?: ((code: string) => void) | undefined;
}) {
  if (conflicts.length === 0 && exclusions.length === 0) return null;
  const groups = groupConflicts(conflicts);
  return (
    <div className="mx-auto grid w-full max-w-[1500px] gap-2 px-4 pt-4">
      {conflicts.length > 0 && (
        <div
          role="status"
          data-testid="conflict-banner"
          className="animate-in fade-in slide-in-from-top-2 rounded-lg border-2 border-conflict motion-reduce:animate-none bg-conflict-soft px-4 py-3 text-conflict-foreground"
        >
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 shrink-0" />
            发现 {groups.length} 处时间冲突
          </p>
          <ul className="mt-1.5 grid gap-1 text-sm">
            {groups.map((group) => (
              <li key={`${group.a.code}-${group.b.code}-${group.start}-${group.end}`}>
                <button
                  type="button"
                  onClick={() => onSelect?.(group.a.code)}
                  className="cursor-pointer text-left underline-offset-2 hover:underline"
                >
                  <span className="font-semibold tabular-nums">
                    {group.days.map(dayLabel).join("/")} {formatRange(group.start, group.end)}
                  </span>
                  ：{group.a.code} {group.a.label} 与 {group.b.code} {group.b.label} 重叠
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {exclusions.length > 0 && (
        <div
          role="status"
          data-testid="exclusion-banner"
          className="animate-in fade-in slide-in-from-top-2 rounded-lg border border-caution motion-reduce:animate-none bg-caution-soft px-4 py-3 text-caution-foreground"
        >
          <p className="flex items-center gap-2 font-semibold">
            <Info className="size-4 shrink-0" />
            互斥课提示
          </p>
          <ul className="mt-1.5 grid gap-1 text-sm">
            {exclusions.map((pair) => (
              <li key={`${pair.a}|${pair.b}`}>
                {pair.a} 与 {pair.b} 互为互斥课，通常不能同时修读，选课前请再确认一下。
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
