import type { Block } from "./types";

export interface CalendarOptions {
  /** 开学第一周的周一（本地时间）。 */
  startDate: Date;
  /** 重复周数；1 表示只排一周。 */
  weeks: number;
  calendarName?: string;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** ICS 使用本地“浮动”时间：YYYYMMDDTHHMMSS。 */
export function formatIcsDateTime(date: Date): string {
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}00`
  );
}

/** 下一次周一；如果今天是周一，返回下周一。 */
export function nextMonday(from: Date = new Date()): Date {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const delta = (8 - date.getDay()) % 7 || 7;
  date.setDate(date.getDate() + delta);
  return date;
}

/** 该日期所在周的周一；周日归到前一周。 */
export function mondayOfWeek(from: Date): Date {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const offset = date.getDay() === 0 ? 6 : date.getDay() - 1;
  date.setDate(date.getDate() - offset);
  return date;
}

/** 转成 input[type=date] 需要的本地日期串。 */
export function toDateInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 解析 input[type=date] 的值；无效时返回 null。 */
export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    return null;
  }
  return date;
}

/** ICS 文本需要转义反斜杠、分号、逗号和换行。 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** 按 RFC 5545 折行：每行不超过 75 字节，续行以空格开头。 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 73 && current !== "") {
      parts.push(current);
      current = " " + char;
      bytes = 1 + size;
    } else {
      current += char;
      bytes += size;
    }
  }
  parts.push(current);
  return parts.join("\r\n");
}

function stamp(date: Date): string {
  const iso = date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  return iso;
}

function blockTimes(block: Block, start: Date): { start: Date; end: Date } {
  const dayOffset = block.day - 1;
  const startDate = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + dayOffset,
    Math.floor(block.start / 60),
    block.start % 60,
  );
  const endDate = new Date(startDate.getTime() + (block.end - block.start) * 60_000);
  return { start: startDate, end: endDate };
}

/** 把周历上的块导出成可导入日历的 .ics。 */
export function buildCalendar(blocks: readonly Block[], options: CalendarOptions): string {
  const weeks = Math.min(60, Math.max(1, Math.floor(options.weeks) || 1));
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CUHKSZ Timetable//Course Planner//CN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(options.calendarName ?? "CUHKSZ Timetable")}`,
  ];
  const created = stamp(new Date());

  for (const block of blocks) {
    if (block.day < 1 || block.day > 6 || block.end <= block.start) continue;
    const { start, end } = blockTimes(block, options.startDate);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(`${block.key}@cuhksz-timetable`)}`,
      `DTSTAMP:${created}`,
      `DTSTART:${formatIcsDateTime(start)}`,
      `DTEND:${formatIcsDateTime(end)}`,
      `RRULE:FREQ=WEEKLY;COUNT=${weeks}`,
      `SUMMARY:${escapeIcsText(`${block.code} ${block.label}`)}`,
      `LOCATION:${escapeIcsText(block.location)}`,
      `DESCRIPTION:${escapeIcsText(block.instructor)}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}
