/** "7.5" | "20%" -> number. Null when the outline gave no usable weight. */
export function weightOf(value) {
  const n = Number.parseFloat(value)
  return Number.isFinite(n) ? n : null
}

const round = (n) => Math.round(n * 10) / 10

/** Blank, or a mark the API can store. Bonus marks can push past 100. */
export function readMark(value) {
  if (value === '' || value === null || value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 && n <= 999 ? n : null
}

/**
 * Where a course stands using the weights in its outline.
 *   earned: points already in the bank, out of the whole course
 *   marked: how much of the course those points came from
 */
export function standing(events, marks) {
  let earned = 0
  let marked = 0
  let total = 0
  for (const event of events) {
    const weight = weightOf(event.weightage) ?? 0
    total += weight
    const mark = readMark(marks[event.id])
    if (mark !== null) {
      earned += (mark * weight) / 100
      marked += weight
    }
  }
  return {
    earned: round(earned),
    marked: round(marked),
    left: round(Math.max(0, total - marked)),
    average: marked > 0 ? round((earned / marked) * 100) : null,
    exact: marked > 0 ? (earned / marked) * 100 : null,
  }
}

// The same cut-offs the server uses in gpacalc/models.py.
const SCALE = [
  [85, 4], [80, 3.7], [77, 3.3], [73, 3], [70, 2.7], [67, 2.3],
  [63, 2], [60, 1.7], [57, 1.3], [53, 1], [50, 0.7],
]
const points = (percent) => SCALE.find(([from]) => Math.round(percent * 100) / 100 >= from)?.[1] ?? 0

/** GPA if every course keeps going the way it has. Courses with no marks yet sit out. */
export function onPace(courses) {
  const going = courses.filter((c) => c.exact !== null)
  const credits = going.reduce((sum, c) => sum + c.credits, 0)
  return credits ? going.reduce((sum, c) => sum + points(c.exact) * c.credits, 0) / credits : null
}

/** The average needed on what's left to finish on `target`. */
export function needed(target, earned, left) {
  if (left <= 0) return { kind: earned >= target ? 'done' : 'missed', best: round(earned) }
  const need = round(((target - earned) / left) * 100)
  if (need <= 0) return { kind: 'done', best: round(earned + left) }
  if (need > 100) return { kind: 'out', need, best: round(earned + left) }
  return { kind: 'need', need }
}
