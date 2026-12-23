// Everything the timetable needs that isn't drawing: reading the registrar's
// time strings, measuring a week, filtering, sorting.

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const COMPACT = { M: 0, T: 1, W: 2, TH: 3, F: 4, S: 5, U: 6 }

/** "Tues, Thur" | "Monday Wednesday" | "MWF" | "TTh" -> [day indexes] */
export function parseDays(text) {
  if (!text) return []
  const named = text.match(/mon|tue|wed|thu|fri|sat|sun/gi)
  const found = named
    ? named.map((d) => DAYS.findIndex((x) => x.toLowerCase() === d.toLowerCase()))
    : /^[MTWHFSU\s,]+$/i.test(text)
      ? (text.toUpperCase().match(/TH|[MTWFSU]/g) ?? []).map((d) => COMPACT[d])
      : []
  return [...new Set(found)].sort((a, b) => a - b)
}

/** "2:30 PM" or "2:30pm" -> 870. Also reads "7 PM" and 24-hour "14:30". Null when there's no time. */
export function parseClock(text) {
  const m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b|(\d{1,2}):(\d{2})/i.exec(text ?? '')
  if (!m) return null
  let hour = Number(m[1] ?? m[4])
  const half = m[3]?.toLowerCase()
  if (half === 'p' && hour < 12) hour += 12
  if (half === 'a' && hour === 12) hour = 0
  return hour * 60 + Number(m[2] ?? m[5] ?? 0)
}

/** "8:30 AM - 9:50 AM" -> { start: 510, end: 590 } or null */
export function parseRange(text) {
  // Some scraped rows carry "?" where an en dash was lost in encoding.
  const parts = (text ?? '').split(/\s*(?:[-–—?]|\bto\b)\s*/i)
  const end = parseClock(parts[1])
  let start = parseClock(parts[0])
  // "2:30 - 3:50 PM" means the afternoon at both ends, "11:30 - 12:50 PM" doesn't.
  if (/\d\s*p\.?m/i.test(parts[1]) && !/[ap]\.?m/i.test(parts[0])) {
    const later = parseClock(`${parts[0]} PM`)
    if (later !== null && later < end) start = later
  }
  if (start === null) return null
  return { start, end: end !== null && end > start ? end : start + 60 }
}

export function clock(minutes) {
  const h = Math.floor(minutes / 60)
  const m = String(minutes % 60).padStart(2, '0')
  return `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`
}

export function hoursLabel(minutes) {
  if (minutes < 60) return `${Math.round(minutes)} min`
  const h = Math.round((minutes / 60) * 10) / 10
  return `${h} ${h === 1 ? 'hour' : 'hours'}`
}

export const courseOf = (key) => key.split('*').slice(0, 2).join('*')
const isExam = (type) => /exam|final/i.test(type ?? '')

/**
 * The API sends { "CIS*3750*01": [{ event_type, times, days, location }] }.
 * Returns weekly blocks, with one-off exams and unscheduled meetings set aside
 * so they are never drawn as if they happened every week.
 */
export function readSchedule(raw) {
  const blocks = []
  const exams = []
  const unscheduled = []
  for (const [section, events] of Object.entries(raw)) {
    events.forEach((event, i) => {
      if (isExam(event.event_type)) {
        exams.push({ section, ...event })
        return
      }
      const range = parseRange(event.times)
      const days = parseDays(event.days)
      if (!range || !days.length) {
        unscheduled.push({ section, ...event })
        return
      }
      days.forEach((day, n) =>
        blocks.push({
          // Stable across schedules, so a block slides instead of re-mounting.
          id: `${courseOf(section)}-${i}-${n}`,
          section,
          course: courseOf(section),
          type: event.event_type,
          location: event.location,
          day,
          ...range,
        }),
      )
    })
  }
  return {
    id: Object.keys(raw).sort().join('|'),
    sections: Object.keys(raw),
    blocks,
    exams,
    unscheduled,
    stats: measure(blocks),
  }
}

/** Gaps only count between classes on the same day. */
export function measure(blocks) {
  if (!blocks.length) return { days: [], start: null, end: null, gap: 0, gaps: 0, averageGap: 0 }
  const byDay = new Map()
  blocks.forEach((b) => byDay.set(b.day, [...(byDay.get(b.day) ?? []), b]))
  let gap = 0
  let gaps = 0
  let span = 0
  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start)
    let end = list[0].end
    for (const b of list.slice(1)) {
      if (b.start > end) {
        // The ten minutes between back-to-back slots isn't a break.
        if (b.start - end > 10) {
          gap += b.start - end
          gaps += 1
        }
      }
      end = Math.max(end, b.end)
    }
    span += end - list[0].start
  }
  return {
    days: [...byDay.keys()].sort((a, b) => a - b),
    start: Math.min(...blocks.map((b) => b.start)),
    end: Math.max(...blocks.map((b) => b.end)),
    gap,
    gaps,
    averageGap: gaps ? gap / gaps : 0,
    span,
  }
}

export const NO_FILTERS = {
  daysOff: [],
  notBefore: 0,
  doneBy: 0,
  maxDays: 0,
  minBreak: 0,
  sort: 'fewestDays',
}

export const SORTS = {
  fewestDays: ['Fewest days on campus', (a, b) => a.days.length - b.days.length || a.gap - b.gap],
  compact: ['Least waiting around', (a, b) => a.gap - b.gap],
  spread: ['Most spread out', (a, b) => b.days.length - a.days.length || b.gap - a.gap],
  latestStart: ['Latest start', (a, b) => b.start - a.start],
  earliestEnd: ['Earliest finish', (a, b) => a.end - b.end],
  earliestStart: ['Earliest start', (a, b) => a.start - b.start],
}

export function fits({ days, start, end, averageGap }, f) {
  if (f.daysOff.some((d) => days.includes(d))) return false
  if (f.notBefore && start !== null && start < f.notBefore) return false
  if (f.doneBy && end !== null && end > f.doneBy) return false
  if (f.maxDays && days.length > f.maxDays) return false
  if (f.minBreak && averageGap < f.minBreak) return false
  return true
}

export function arrange(schedules, filters) {
  const [, compare] = SORTS[filters.sort] ?? SORTS.fewestDays
  return schedules
    .filter((s) => fits(s.stats, filters))
    .sort((a, b) => compare(a.stats, b.stats) || (a.id < b.id ? -1 : 1))
}

const clash = (a, b) =>
  a.some((x) => b.some((y) => x.day === y.day && x.start < y.end && y.start < x.end))

/** Small in-browser version of the server's search. Runs the home page sample. */
export function combine(courses) {
  const options = courses.map((sections) =>
    sections.map(([key, events]) => ({ key, events, blocks: readSchedule({ [key]: events }).blocks })),
  )
  const found = []
  const walk = (i, picked) => {
    if (i === options.length) {
      found.push(readSchedule(Object.fromEntries(picked.map((p) => [p.key, p.events]))))
      return
    }
    for (const option of options[i]) {
      if (!picked.some((p) => clash(p.blocks, option.blocks))) walk(i + 1, [...picked, option])
    }
  }
  walk(0, [])
  return found
}

const SEASON = { winter: 0, spring: 1, summer: 1, fall: 2 }
const termValue = (term) =>
  Number(/\d{4}/.exec(term)?.[0] ?? 0) * 10 + (SEASON[/[a-z]+/i.exec(term)?.[0].toLowerCase()] ?? 0)

/** The API sorts terms by name, which puts Fall before Winter. Newest first. */
export const sortTerms = (terms) => [...terms].sort((a, b) => termValue(b) - termValue(a))
