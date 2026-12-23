import { weightOf } from './grades.js'
import { clock, parseRange } from './schedule.js'

const DAY = 86400000

/** Dates arrive as "2025-10-09". Built locally so they never slip a day. */
export function readDate(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text ?? '')
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}

export function mondayOf(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

export const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

/** API response -> flat, dated list plus the events with no date. */
export function readEvents(response) {
  const dated = []
  const undated = []
  for (const [section, events] of Object.entries(response)) {
    for (const e of events) {
      const date = readDate(e.event_date)
      const minutes = parseRange(e.time)?.start ?? null
      const item = {
        id: e.id,
        section,
        course: section.split('*').slice(0, 2).join('*'),
        name: e.event_type,
        date,
        time: minutes === null ? '' : clock(minutes),
        minutes,
        location: e.location,
        description: e.description,
        weight: weightOf(e.weightage),
      }
      ;(date ? dated : undated).push(item)
    }
  }
  dated.sort((a, b) => a.date - b.date || (a.minutes ?? 1440) - (b.minutes ?? 1440))
  return { dated, undated }
}

const LULL = 10 // weeks

/**
 * Every week from the first deadline to the last, empty ones included. A gap
 * longer than any real one is a mistyped year in the outline, so skip over it.
 */
export function weeksOf(dated) {
  if (!dated.length) return []
  const weeks = []
  const last = mondayOf(dated[dated.length - 1].date)
  for (let start = mondayOf(dated[0].date); start <= last; ) {
    const upcoming = mondayOf(dated.find((e) => e.date >= start).date)
    if (upcoming - start > LULL * 7 * DAY) start = upcoming
    const next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)
    const items = dated.filter((e) => e.date >= start && e.date < next)
    weeks.push({
      key: dayKey(start),
      start,
      end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6),
      items,
      weight: items.reduce((sum, e) => sum + (e.weight ?? 0), 0),
    })
    start = next
  }
  return weeks
}

/**
 * The calendar export needs both a date and a time: an event without a date
 * fails the whole file, and one without a time is dropped silently. It also
 * misreads ranges like "12:30 - 1:50 PM", so times go over as a plain start.
 * Send only what will survive, and say what was left out.
 */
export function exportable(response) {
  const events = {}
  let sent = 0
  let skipped = 0
  for (const [section, list] of Object.entries(response)) {
    const keep = list
      .map((e) => ({ ...e, start: parseRange(e.time)?.start ?? null }))
      .filter((e) => readDate(e.event_date) && e.start !== null)
      .map(({ start, ...e }) => ({ ...e, time: clock(start) }))
    skipped += list.length - keep.length
    sent += keep.length
    if (keep.length) events[section] = keep
  }
  return { events, sent, skipped }
}

export const daysUntil = (date, now = new Date()) =>
  Math.round((date - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / DAY)
