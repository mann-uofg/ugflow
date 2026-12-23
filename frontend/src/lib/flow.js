// The home page has one set of blocks. Each is a deadline, and it travels down
// the page: part of a class in the week, a piece of a term, a slice of a grade,
// and finally a bit of a blank line. Everything here is geometry and springs, no DOM.

/** Splits a course's deadlines across its classes in the week. */
export function deal(blocks, week) {
  const next = {}
  return blocks.map((b) => {
    const classes = week.filter((c) => c.course === b.course).sort((x, y) => x.day - y.day || x.start - y.start)
    const n = next[b.course] ?? 0
    next[b.course] = n + 1
    return { meet: classes[n % classes.length], lead: n < classes.length }
  })
}

/** Days run down, time runs across. */
export function weekShape(dealt, box, from, to) {
  const row = box.h / 5
  return dealt.map(({ meet }) => ({
    x: box.x + ((meet.start - from) / (to - from)) * box.w,
    y: box.y + meet.day * row + 3,
    w: ((meet.end - meet.start) / (to - from)) * box.w - 2,
    h: row - 6,
  }))
}

/** Weeks run across, and each deadline is as tall as it is heavy. */
export function termShape(blocks, box, weeks, heaviest) {
  const column = box.w / weeks
  const gap = Math.min(8, column * 0.12)
  const filled = {}
  return blocks.map((b) => {
    const h = Math.max(4, (b.weight / heaviest) * box.h)
    const top = (filled[b.week] ?? 0) + h
    filled[b.week] = top
    return { x: box.x + b.week * column + gap / 2, y: box.y + box.h - top, w: column - gap, h: h - 2 }
  })
}

/** One bar per course, cut by what each piece is worth. */
export function barShape(blocks, box, courses) {
  const row = box.h / courses.length
  const used = {}
  return blocks.map((b) => {
    const x = used[b.course] ?? 0
    used[b.course] = x + b.weight
    return {
      x: box.x + (x / 100) * box.w,
      y: box.y + courses.indexOf(b.course) * row + 5,
      w: Math.max(2, (b.weight / 100) * box.w - 3),
      h: row - 10,
    }
  })
}

/** Laid end to end as the blanks in a sentence. */
export function lineShape(blocks, lines) {
  const total = lines.reduce((sum, l) => sum + l.w, 0)
  const split = Math.round((lines[0].w / total) * blocks.length)
  return blocks.map((_, i) => {
    const first = i < split
    const line = lines[first ? 0 : 1]
    const w = line.w / (first ? split : blocks.length - split)
    return { x: line.x + (first ? i : i - split) * w, y: line.y + line.h - 4, w: w + 0.5, h: 4 }
  })
}

/** Loose, the way a course list feels in July. Fixed seed, so it can be tuned. */
export function looseShape(blocks, box) {
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return blocks.map((_, i) => {
    const w = 56 + random() * 70
    return {
      x: box.x + ((i + random()) / blocks.length) * (box.w - w),
      y: box.y + random() * box.h,
      w,
      h: 34 + random() * 14,
      r: (random() - 0.5) * 50,
    }
  })
}

/** Left to right, so a shape fills in the direction it's read. 0 to 1. */
export function order(shape) {
  const ranked = shape.map((s, i) => [s.x + s.y / 1000, i]).sort((a, b) => a[0] - b[0])
  const at = []
  ranked.forEach(([, i], n) => (at[i] = n / shape.length))
  return at
}

/** One step of a damped spring. `soft` below 1 overshoots a little. */
export function spring(at, speed, goal, stiffness, soft, dt) {
  const v = speed + ((goal - at) * stiffness - speed * 2 * soft * Math.sqrt(stiffness)) * dt
  return [at + v * dt, v]
}
