// Course colours: a soft tint with text in a deep shade of the same hue. The
// first four are the easiest to tell apart, by lightness as well as hue. Past
// that, soft colours get close, so rely on the course code and not the tint.
const PAINTS = [
  ['#A6BCDC', '#2C3E58'],
  ['#DFADA0', '#593026'],
  ['#C1E1C6', '#39553F'],
  ['#E0CFF6', '#544566'],
  ['#D8C28C', '#52400D'],
  ['#9FCED1', '#1C4A4D'],
  ['#DDABB9', '#572F3C'],
  ['#CCD3A3', '#474C20'],
  ['#DEB089', '#573410'],
  ['#C7C3BD', '#45423C'],
]

/** Colours follow the order courses were added, so filtering never repaints. */
export function paintFor(courses) {
  const order = [...new Set(courses)]
  return (course) => {
    const i = Math.max(0, order.indexOf(course))
    const [background, color] = PAINTS[i % PAINTS.length]
    return { background, color }
  }
}

/** For names with no list to belong to: the same name always gets the same tint. */
export function paintName(name) {
  let sum = 7
  for (const c of name.trim().toLowerCase()) sum = (sum * 31 + c.codePointAt(0)) % 9973
  const [background, color] = PAINTS[sum % PAINTS.length]
  return { background, color }
}
