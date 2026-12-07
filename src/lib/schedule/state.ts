import { overlaps } from "./conflicts";
import { isUsableMeeting } from "./time";
import { PRESETS, presetAt } from "./palette";
import {
  CUSTOM_SECTION_ID,
  SECTION_TYPES,
  type Block,
  type Course,
  type Meeting,
  type Overrides,
  type PlanState,
  type Section,
  type SectionType,
  type Selection,
  type Term,
} from "./types";

export function emptyPlan(term: Term): PlanState {
  return { term, selections: [], overrides: {} };
}

/** 换学期：班别按新学期重挑，未开课的课移出，指向旧班别的覆盖值丢弃。 */
export function switchTerm(
  state: PlanState,
  term: Term,
  courses: readonly Course[],
): { state: PlanState; dropped: string[] } {
  if (state.term === term) return { state, dropped: [] };

  const byCode = new Map(courses.map((course) => [course.code, course]));
  const target = { ...state, term };
  const dropped: string[] = [];

  const assemble = (order: readonly Selection[]): PlanState => {
    const selections: Selection[] = [];
    const overrides: Overrides = {};
    const occupied: Meeting[] = [];

    for (const selection of order) {
      const course = byCode.get(selection.code);
      const sections = course?.sections.filter((section) => section.term === term) ?? [];
      if (!course || sections.length === 0) {
        if (!dropped.includes(selection.code)) dropped.push(selection.code);
        continue;
      }
      const fallback: Partial<Record<SectionType, string>> = {};
      for (const type of SECTION_TYPES) {
        const first = sections.find((section) => section.type === type);
        if (first) fallback[type] = first.id;
      }
      const picks = fittingPicks(target, course, occupied, term) ?? fallback;
      const next = { ...selection, picks };
      selections.push(next);
      for (const { section } of pickedSections(course, next, term)) {
        occupied.push(...getMeetings(target, course, section.id));
      }

      const kept = state.overrides[selection.code] ?? {};
      const filtered: Record<string, Meeting[]> = {};
      for (const [sectionId, meetings] of Object.entries(kept)) {
        if (sectionId === CUSTOM_SECTION_ID || sections.some((s) => s.id === sectionId)) {
          filtered[sectionId] = meetings;
        }
      }
      // 用户手加的时间段也算占用，否则新班别可能正好压在它上面。
      occupied.push(...(filtered[CUSTOM_SECTION_ID] ?? []));
      if (Object.keys(filtered).length > 0) overrides[selection.code] = filtered;
    }

    return { term, selections, overrides };
  };

  // 顺序会影响贪心结果；正反各排一次，取冲突更少的那份。
  const forward = assemble(state.selections);
  const forwardConflicts = countConflicts(forward, courses);
  const best =
    forwardConflicts === 0
      ? forward
      : (() => {
          const reverse = assemble([...state.selections].reverse());
          return countConflicts(reverse, courses) < forwardConflicts ? reverse : forward;
        })();

  return { state: best, dropped };
}

/** 数一下这份课表里有多少对重叠的块（只用于比较两种重排结果）。 */
function countConflicts(plan: PlanState, courses: readonly Course[]): number {
  const blocks = resolveBlocks(plan, courses);
  let count = 0;
  for (let i = 0; i < blocks.length; i += 1) {
    for (let j = i + 1; j < blocks.length; j += 1) {
      const a = blocks[i]!;
      const b = blocks[j]!;
      // 与 UI 的 findConflicts 同口径：同一门课的 LEC/TUT 自身重叠也算冲突。
      if (overlaps(a, b)) count += 1;
    }
  }
  return count;
}

export function defaultPicks(
  course: Course,
  preferredTerm?: Term,
): Partial<Record<SectionType, string>> {
  const picks: Partial<Record<SectionType, string>> = {};
  for (const type of SECTION_TYPES) {
    const sections = course.sections.filter((s) => s.type === type);
    const chosen =
      (preferredTerm ? sections.find((s) => s.term === preferredTerm) : undefined) ?? sections[0];
    if (chosen) picks[type] = chosen.id;
  }
  return picks;
}

/** 每种班别各挑一个，互不重叠并避开 occupied；无解返回 null。 */
export function fittingPicks(
  state: PlanState,
  course: Course,
  occupied: readonly Meeting[],
  preferredTerm?: Term,
): Partial<Record<SectionType, string>> | null {
  // 指定学期时只在该学期内挑班别；某类班别只存在于别的学期则视为排不进来。
  if (
    preferredTerm &&
    SECTION_TYPES.some((type) => {
      const ofType = course.sections.filter((section) => section.type === type);
      return ofType.length > 0 && !ofType.some((section) => section.term === preferredTerm);
    })
  ) {
    return null;
  }
  const groups = SECTION_TYPES.map((type) => {
    const sections = course.sections.filter((section) => section.type === type);
    return preferredTerm ? sections.filter((section) => section.term === preferredTerm) : sections;
  }).filter((sections) => sections.length > 0);
  if (groups.length === 0) return null;

  const chosen: Section[] = [];
  let chosenMeetings: Meeting[] = [];

  const timed = (section: Section) => getMeetings(state, course, section.id).some(isUsableMeeting);

  const fits = (meetings: readonly Meeting[]) =>
    !meetings.some(
      (meeting) =>
        occupied.some((other) => overlaps(meeting, other)) ||
        chosenMeetings.some((other) => overlaps(meeting, other)),
    );

  // 有时间的班别先试；只有整门课都没时间时才允许挑「时间待定」的班别。
  const hasTimed = groups.some((sections) => sections.some(timed));

  const search = (index: number, allowUntimed: boolean): boolean => {
    if (index === groups.length) return true;
    const candidates = groups[index] ?? [];
    const ordered = allowUntimed
      ? [...candidates].sort((a, b) => Number(timed(b)) - Number(timed(a)))
      : candidates;
    for (const section of ordered) {
      const meetings = getMeetings(state, course, section.id).filter(isUsableMeeting);
      if (meetings.length === 0) {
        if (!allowUntimed) continue;
        chosen.push(section);
        if (search(index + 1, allowUntimed)) return true;
        chosen.pop();
        continue;
      }
      if (!fits(meetings)) continue;
      chosen.push(section);
      chosenMeetings = [...chosenMeetings, ...meetings];
      if (search(index + 1, allowUntimed)) return true;
      chosen.pop();
      chosenMeetings = chosenMeetings.slice(0, chosenMeetings.length - meetings.length);
    }
    return false;
  };

  // 先严格排：每个班别都有时间且不撞课表。排不出来再放宽到「有时间的班别优先，其余时间待定」。
  const placed = search(0, false) || (hasTimed && search(0, true));
  if (!placed) return null;
  const picks: Partial<Record<SectionType, string>> = {};
  for (const section of chosen) picks[section.type] = section.id;
  return picks;
}

function nextPreset(selections: Selection[]) {
  const used = new Set(selections.map((s) => s.bg.toLowerCase()));
  return PRESETS.find((p) => !used.has(p.bg)) ?? presetAt(selections.length);
}

export function addCourse(
  state: PlanState,
  course: Course,
  picks?: Partial<Record<SectionType, string>>,
): PlanState {
  if (state.selections.some((s) => s.code === course.code)) return state;
  // 课表只属于一个学期：本学期没开课的课程不能进状态，否则链接解码会把它丢掉。
  if (!course.sections.some((section) => section.term === state.term)) return state;
  const preset = nextPreset(state.selections);
  return {
    ...state,
    selections: [
      ...state.selections,
      {
        code: course.code,
        picks: picks ?? defaultPicks(course, state.term),
        bg: preset.bg,
        fg: preset.fg,
      },
    ],
  };
}

export function removeCourse(state: PlanState, code: string): PlanState {
  return {
    ...state,
    selections: state.selections.filter((s) => s.code !== code),
    overrides: Object.fromEntries(Object.entries(state.overrides).filter(([key]) => key !== code)),
  };
}

function mapSelection(
  state: PlanState,
  code: string,
  fn: (selection: Selection) => Selection,
): PlanState {
  return { ...state, selections: state.selections.map((s) => (s.code === code ? fn(s) : s)) };
}

export function setPick(
  state: PlanState,
  code: string,
  type: SectionType,
  sectionId: string,
): PlanState {
  return mapSelection(state, code, (s) => ({ ...s, picks: { ...s.picks, [type]: sectionId } }));
}

export function setColors(
  state: PlanState,
  code: string,
  colors: Partial<Pick<Selection, "bg" | "fg">>,
): PlanState {
  return mapSelection(state, code, (s) => ({ ...s, ...colors }));
}

export function setMeetings(
  state: PlanState,
  code: string,
  sectionId: string,
  meetings: Meeting[],
): PlanState {
  return {
    ...state,
    overrides: {
      ...state.overrides,
      [code]: { ...(state.overrides[code] ?? {}), [sectionId]: meetings },
    },
  };
}

export function resetMeetings(state: PlanState, code: string, sectionId: string): PlanState {
  const rest = Object.fromEntries(
    Object.entries(state.overrides[code] ?? {}).filter(([key]) => key !== sectionId),
  );
  const others = Object.entries(state.overrides).filter(([key]) => key !== code);
  return {
    ...state,
    overrides: Object.fromEntries(
      Object.keys(rest).length > 0 ? [...others, [code, rest] as const] : others,
    ),
  };
}

export function isOverridden(state: PlanState, code: string, sectionId: string): boolean {
  return state.overrides[code]?.[sectionId] !== undefined;
}

/** Meetings in effect for a section: the user's edit when there is one, else the built-in ones. */
export function getMeetings(state: PlanState, course: Course, sectionId: string): Meeting[] {
  const override = state.overrides[course.code]?.[sectionId];
  if (override) return override;
  return course.sections.find((s) => s.id === sectionId)?.meetings ?? [];
}

export interface PickedSection {
  type: SectionType;
  section: Section;
}

/** 生效班别：只在该学期内挑，picks 指向别的学期时回退到本学期第一个。 */
export function pickedSections(course: Course, selection: Selection, term?: Term): PickedSection[] {
  const result: PickedSection[] = [];
  for (const type of SECTION_TYPES) {
    const ofType = course.sections.filter((s) => s.type === type);
    const sections = term ? ofType.filter((s) => s.term === term) : ofType;
    const section = sections.find((s) => s.id === selection.picks[type]) ?? sections[0];
    if (section) result.push({ type, section });
  }
  return result;
}

/** Every time block the current plan puts on the calendar. */
export function resolveBlocks(state: PlanState, courses: readonly Course[]): Block[] {
  const blocks: Block[] = [];
  const byCode = new Map(courses.map((course) => [course.code, course]));
  for (const selection of state.selections) {
    const course = byCode.get(selection.code);
    if (!course) continue;
    const push = (
      sectionId: string,
      label: string,
      instructor: string,
      meetings: Meeting[],
      term?: Term,
    ) => {
      meetings.forEach((meeting, index) => {
        // 目录数据里有 start === end === 0 的坏时间段；它画不出来，也不能参与冲突计算。
        if (!isUsableMeeting(meeting)) return;
        blocks.push({
          key: `${course.code}:${sectionId}:${index}`,
          code: course.code,
          sectionId,
          ...(term ? { term } : {}),
          label,
          day: meeting.day,
          start: meeting.start,
          end: meeting.end,
          location: meeting.location,
          instructor,
          bg: selection.bg,
          fg: selection.fg,
        });
      });
    };
    for (const { section } of pickedSections(course, selection, state.term)) {
      push(
        section.id,
        section.label,
        section.instructor,
        getMeetings(state, course, section.id),
        section.term,
      );
    }
    push(CUSTOM_SECTION_ID, "自定义", "", state.overrides[course.code]?.[CUSTOM_SECTION_ID] ?? []);
  }
  return blocks;
}
