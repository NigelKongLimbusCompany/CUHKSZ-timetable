import { AlertTriangle, Info } from "lucide-react";

import type { Conflict, ExclusionPair } from "@/lib/schedule/conflicts";
import { dayLabel, formatRange } from "@/lib/schedule/time";
import type { Block } from "@/lib/schedule/types";

function describe(block: Block) {
  return `${block.code} ${block.label}（${formatRange(block.start, block.end)}）`;
}

export function ConflictBanner({
  conflicts,
  exclusions,
}: {
  conflicts: Conflict[];
  exclusions: ExclusionPair[];
}) {
  if (conflicts.length === 0 && exclusions.length === 0) return null;
  return (
    <div className="mx-auto grid w-full max-w-[1500px] gap-2 px-4 pt-4">
      {conflicts.length > 0 && (
        <div
          role="alert"
          data-testid="conflict-banner"
          className="animate-in fade-in slide-in-from-top-2 rounded-lg border-2 border-conflict bg-conflict-soft px-4 py-3 text-conflict-foreground"
        >
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 shrink-0" />
            发现 {conflicts.length} 处时间冲突
          </p>
          <ul className="mt-1.5 grid gap-1 text-sm">
            {conflicts.map((c) => (
              <li key={`${c.a.key}|${c.b.key}`} className="tabular-nums">
                <span className="font-semibold">
                  {dayLabel(c.day)} {formatRange(c.start, c.end)}
                </span>
                ：{describe(c.a)} 与 {describe(c.b)} 重叠
              </li>
            ))}
          </ul>
        </div>
      )}
      {exclusions.length > 0 && (
        <div
          role="status"
          data-testid="exclusion-banner"
          className="animate-in fade-in slide-in-from-top-2 rounded-lg border border-caution bg-caution-soft px-4 py-3 text-caution-foreground"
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
