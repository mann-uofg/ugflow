// Pictures made only of blocks, on a grid 100 high. Every picture is a list of
// [centre x, centre y, width, height, tilt], so one can turn into another.

/** A line from one point to another, cut into `n` blocks. */
function line(x1, y1, x2, y2, n = 1, thick = 12, gap = 2.4) {
  const long = Math.hypot(x2 - x1, y2 - y1)
  const tilt = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n
    return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, long / n - gap, thick, tilt]
  })
}

/** Blocks laid in rows. Each row is a list of widths. */
function rows(list, { x = 0, y = 0, h = 14, gap = 3 } = {}) {
  return list.flatMap((widths, row) => {
    let left = x
    return widths.map((w) => {
      const block = [left + w / 2, y + row * (h + gap) + h / 2, w, h, 0]
      left += w + gap
      return block
    })
  })
}

const spokes = (count, turn, from, to, n = 1, thick = 14) =>
  Array.from({ length: count }, (_, i) => {
    const a = ((i * 360) / count + turn) * (Math.PI / 180)
    const at = (d) => [50 + Math.cos(a) * d, 50 + Math.sin(a) * d]
    return line(...at(from), ...at(to), n, thick)
  }).flat()

const frame = (l, t, r, b, across, down, thick) => [
  ...line(l - thick / 2, t, r + thick / 2, t, across, thick),
  ...line(r, t + thick * 0.62, r, b - thick * 0.62, down, thick),
  ...line(r + thick / 2, b, l - thick / 2, b, across, thick),
  ...line(l, b - thick * 0.62, l, t + thick * 0.62, down, thick),
]

const four = (x) => [
  ...line(x + 6, 4, x + 6, 62, 2, 13),
  ...line(x + 14, 62, x + 64, 62, 2, 13),
  ...line(x + 46, 28, x + 46, 54, 1, 13),
  ...line(x + 46, 70, x + 46, 98, 1, 13),
]

const shackle = (up) => [
  ...line(30, 40 - up, 30, 16 - up, 1, 11),
  ...line(26, 10 - up, 74, 10 - up, 2, 11),
  ...line(70, 16 - up, 70, 40 - up, 1, 11),
]
const body = rows([[24, 24, 24], [24, 24, 24], [24, 24, 24]], { x: 11, y: 44, h: 15 })

export const GLYPHS = {
  // Guelph's asterisk, as in CIS*3750.
  star: spokes(6, 30, 8, 48, 2),
  tick: [...line(12, 54, 38, 80, 2, 15), ...line(38, 80, 90, 20, 4, 15)],
  cross: spokes(4, 45, 4, 54, 2, 15),
  plus: spokes(4, 0, 4, 48, 2, 15),
  key: [...frame(8, 32, 40, 68, 2, 1, 11), ...line(48, 50, 96, 50, 3, 11), ...line(76, 58, 76, 74, 1, 11), ...line(91, 58, 91, 70, 1, 11)],
  envelope: [...frame(6, 20, 94, 80, 3, 2, 9), ...line(16, 31, 48, 55, 2, 8), ...line(52, 55, 84, 31, 2, 8)],
  lock: [...shackle(0), ...body],
  unlock: [...shackle(12), ...body],
  bubble: [...frame(6, 10, 94, 68, 3, 2, 9), ...line(24, 76, 24, 94, 1, 9), ...line(28, 39, 40, 39, 1, 10), ...line(46, 39, 58, 39, 1, 10), ...line(64, 39, 76, 39, 1, 10)],
  lost: [...four(0), ...frame(86, 10, 126, 92, 2, 2, 13), ...four(146)],
  // The About page's story, in order.
  dropped: [[16, 90, 26, 13, 4], [40, 87, 26, 13, -14], [66, 91, 26, 13, 2], [88, 84, 24, 13, 38], [28, 74, 26, 13, 21], [54, 73, 26, 13, -7], [76, 68, 26, 13, -31], [42, 58, 26, 13, 12], [62, 30, 26, 13, 48], [20, 18, 26, 13, -24], [86, 46, 24, 13, 64], [8, 62, 24, 13, 72]],
  checked: [0, 1, 2, 3, 4, 5].flatMap((c) => [0, 1, 2].slice(c % 3 === 1 ? 1 : 0).map((r) => [9 + c * 16.6, 20 + r * 30, 13, 26, 0])),
  calendar: rows(Array.from({ length: 4 }, () => [17, 17, 17, 17, 17]), { y: 6, h: 19, gap: 3.6 }),
  text: rows([[30, 44, 20], [52, 28], [22, 34, 36], [40, 18, 30], [26, 40]], { y: 4, h: 15, gap: 4 }),
  scheme: rows([[20, 20, 54], [10, 34, 50], [44, 53], [28, 14, 52]], { y: 4, h: 19, gap: 3 }),
}

export const WIDTHS = { lost: 216 }
export const widest = Math.max(...Object.values(GLYPHS).map((g) => g.length))
