import { courseIndex } from "./lookup";
import { isHexColor, presetAt } from "./palette";
import {
  CUSTOM_SECTION_ID,
  SECTION_TYPES,
  type Course,
  type Meeting,
  type Overrides,
  type PlanState,
  type SectionType,
  type Term,
} from "./types";

/** 链接参数：t=学期；s=课程（"~" 分隔）；o=改过的时间段（base64url）。 */
export interface PlanSearch {
  t?: "FALL" | "SPRING";
  s?: string;
  o?: string;
}

const MAX_MEETINGS = 12;
const MAX_LOCATION = 40;

/** Separates selections in `s`; "~" survives URLs untouched and occurs in no code or section id. */
const SELECTION_SEPARATOR = "~";
function splitSelections(raw: string): string[] {
  if (raw === "") return [];
  if (raw.includes(SELECTION_SEPARATOR)) return raw.split(SELECTION_SEPARATOR);
  // 旧链接用 "_" 连接，但班别 id 自带下划线（FALL_L01）：只在下划线后紧跟课程代码时才切。
  return raw.split(/_(?=[A-Z]{2,}\d{3,4}[A-Z]?-)/).filter(Boolean);
}

function toBase64Url(text: string): string {
  let binary = "";
  new TextEncoder().encode(text).forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

export function encodeState(state: PlanState): PlanSearch {
  const search: PlanSearch = { t: state.term };
  if (state.selections.length === 0) return search;
  search.s = state.selections
    .map((sel) =>
      [
        sel.code,
        SECTION_TYPES.map((type) => sel.picks[type])
          .filter((id) => id !== undefined)
          .join("."),
        sel.bg.replace("#", "").toLowerCase(),
        sel.fg.replace("#", "").toLowerCase(),
      ].join("-"),
    )
    .join(SELECTION_SEPARATOR);

  const compact: Record<string, Record<string, (number | string)[][]>> = {};
  for (const sel of state.selections) {
    const entries = Object.entries(state.overrides[sel.code] ?? {}).filter(
      ([sectionId, meetings]) => sectionId !== CUSTOM_SECTION_ID || meetings.length > 0,
    );
    if (entries.length === 0) continue;
    compact[sel.code] = Object.fromEntries(
      entries.map(([sectionId, meetings]) => [
        sectionId,
        meetings.map((m) => [m.day, m.start, m.end, m.location]),
      ]),
    );
  }
  if (Object.keys(compact).length > 0) search.o = toBase64Url(JSON.stringify(compact));
  return search;
}

function parseMeetings(raw: unknown): Meeting[] | null {
  if (!Array.isArray(raw)) return null;
  const meetings: Meeting[] = [];
  for (const item of raw.slice(0, MAX_MEETINGS)) {
    if (!Array.isArray(item)) continue;
    const [day, start, end, location] = item as unknown[];
    if (typeof day !== "number" || typeof start !== "number" || typeof end !== "number") continue;
    if (!Number.isInteger(day) || !Number.isInteger(start) || !Number.isInteger(end)) continue;
    if (day < 1 || day > 6 || start < 0 || end > 24 * 60 || start >= end) continue;
    meetings.push({
      day,
      start,
      end,
      location: typeof location === "string" ? location.slice(0, MAX_LOCATION) : "",
    });
  }
  return meetings;
}

function parseOverrides(value: string | undefined, selected: Course[]): Overrides {
  if (!value) return {};
  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64Url(value));
  } catch {
    return {};
  }
  if (typeof raw !== "object" || raw === null) return {};
  const data = raw as Record<string, unknown>;
  const overrides: Overrides = {};
  for (const course of selected) {
    const perCourse = data[course.code];
    if (typeof perCourse !== "object" || perCourse === null) continue;
    const result: Record<string, Meeting[]> = {};
    for (const [sectionId, rawMeetings] of Object.entries(perCourse as Record<string, unknown>)) {
      const known =
        sectionId === CUSTOM_SECTION_ID || course.sections.some((s) => s.id === sectionId);
      const meetings = parseMeetings(rawMeetings);
      if (known && meetings) result[sectionId] = meetings;
    }
    if (Object.keys(result).length > 0) overrides[course.code] = result;
  }
  return overrides;
}

/** Rebuilds the timetable from a link; unknown courses, sections and broken values are dropped. */

export function decodeState(search: PlanSearch, courses: readonly Course[]): PlanState {
  const raw = search.s ?? "";
  // 旧链接没有 t：班别 id 带学期前缀，按前缀推断，避免把春季课表当成秋季丢掉。
  const term: Term =
    search.t === "SPRING" || search.t === "FALL"
      ? search.t
      : raw.includes("SPRING_")
        ? "SPRING"
        : "FALL";
  const state: PlanState = { term, selections: [], overrides: {} };
  const selected: Course[] = [];
  const byCode = courseIndex(courses);
  const chunks = splitSelections(raw);
  for (const chunk of chunks) {
    const [code, sectionPart, bgPart, fgPart] = chunk.split("-");
    if (!code) continue;
    const course = byCode.get(code);
    if (!course || selected.includes(course)) continue;
    const sections = course.sections.filter((section) => section.term === term);
    if (sections.length === 0) continue;
    const ids = (sectionPart ?? "").split(".");
    const picks: Partial<Record<SectionType, string>> = {};
    for (const type of SECTION_TYPES) {
      const ofType = sections.filter((section) => section.type === type);
      const section = ofType.find((s) => ids.includes(s.id)) ?? ofType[0];
      if (section) picks[type] = section.id;
    }
    const preset = presetAt(selected.length);
    const bg = `#${bgPart ?? ""}`.toLowerCase();
    const fg = `#${fgPart ?? ""}`.toLowerCase();
    selected.push(course);
    state.selections.push({
      code: course.code,
      picks,
      bg: isHexColor(bg) ? bg : preset.bg,
      fg: isHexColor(fg) ? fg : preset.fg,
    });
  }
  state.overrides = parseOverrides(search.o, selected);
  return state;
}
