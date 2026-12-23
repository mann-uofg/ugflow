// Blocks that travel between pages. Anything marked `data-block` can be lifted
// off the screen just before it's removed; whatever blocks appear next, on the
// same page or another one, are what they land on. The real elements never move:
// plain coloured stand-ins do the flying and the real ones appear on landing.
import { spring } from '../lib/flow'
import { calm } from './motion'

const FRESH = 700 // ms a lifted block waits for somewhere to go
const MOST = 56

let layer = null
let lifted = { blocks: [], at: -Infinity, taken: true }
let fliers = []
let frame = 0
let last = 0
const known = new WeakSet()

const onScreen = (b) =>
  b.w > 0 && b.y + b.h / 2 > 0 && b.y - b.h / 2 < window.innerHeight && b.x + b.w / 2 > 0 && b.x - b.w / 2 < window.innerWidth

/** Centre, size and tilt, which is what a rotated box needs. */
function read(el) {
  const box = el.getBoundingClientRect()
  if (!box.width) return { x: 0, y: 0, w: 0, h: 0, r: 0 }
  const { transform } = getComputedStyle(el)
  const m = transform === 'none' ? null : new DOMMatrixReadOnly(transform)
  return {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
    w: el.offsetWidth,
    h: el.offsetHeight,
    r: m ? (Math.atan2(m.b, m.a) * 180) / Math.PI : 0,
  }
}

const still = { vx: 0, vy: 0, vw: 0, vh: 0, vr: 0 }

/** Call right before `root` changes. Blocks already in the air keep their speed. */
export function lift(root = document.getElementById('main')) {
  if (calm() || !root) return
  const blocks = [...root.querySelectorAll('[data-block]')]
    .map((el) => {
      const flying = fliers.find((f) => f.el === el)
      if (flying) return { ...flying, node: undefined, el }
      return { ...read(el), ...still, el, color: getComputedStyle(el).backgroundColor, course: el.dataset.course }
    })
    .filter(onScreen)
    .slice(0, MOST)
  if (!blocks.length) return
  lifted = { blocks, at: performance.now(), taken: false }
  setTimeout(drop, FRESH)
}

const waiting = () => !lifted.taken && performance.now() - lifted.at < FRESH

/** For the home page, which animates its own blocks: hands over what was lifted. */
export function take() {
  if (performance.now() - lifted.at > FRESH) return []
  lifted.taken = true
  return lifted.blocks
}

/** Nowhere to land, so let go. */
function drop() {
  if (lifted.taken || performance.now() - lifted.at < FRESH - 20) return
  lifted.taken = true
  lifted.blocks.filter((b) => !b.el.isConnected).forEach((b) => launch(b, null, Math.random() * 120))
}

function launch(from, el, delay) {
  if (!layer) {
    layer = document.createElement('div')
    layer.className = 'sky'
    layer.setAttribute('aria-hidden', 'true')
    document.body.append(layer)
  }
  const node = document.createElement('div')
  node.style.background = from.color
  layer.append(node)
  if (el) el.dataset.away = ''
  fliers.push({ ...still, ...from, el, node, delay, age: 0, k: 58 + Math.random() * 34 })
  if (!frame) frame = requestAnimationFrame(tick)
}

/** Sends every waiting block to one of the elements that just appeared. */
function land(els) {
  const spots = els
    .map((el) => ({ el, course: el.dataset.course, ...read(el) }))
    .filter(onScreen)
    .sort((a, b) => a.x - b.x)
    .slice(0, MOST)
  if (!spots.length) return

  if (!waiting()) {
    // Nothing in the air, so new blocks come out of the name of their course.
    const main = document.getElementById('main')
    spots.forEach((spot, i) => {
      const chip = spot.course && main.querySelector(`[data-chip="${CSS.escape(spot.course)}"]`)
      if (!chip || chip === spot.el) return
      const from = read(chip)
      if (onScreen(from)) launch({ ...from, color: getComputedStyle(chip).backgroundColor }, spot.el, i * 28)
    })
    return
  }

  const from = lifted.blocks.filter((b) => !b.el.isConnected)
  if (!from.length) return
  lifted.taken = true
  const total = Math.max(spots.length, from.length)
  const used = new Set()
  for (let i = 0; i < total; i++) {
    const spot = spots[i % spots.length]
    let n = from.findIndex((b, j) => !used.has(j) && b.course && b.course === spot.course)
    if (n < 0) n = from.findIndex((_, j) => !used.has(j))
    if (n < 0) n = i % from.length
    used.add(n)
    launch(from[n], spot.el, (spot.x / window.innerWidth) * 260)
  }
}

function finish(f) {
  f.node.remove()
  if (!f.el) return
  // Left on for good: taking it off would replay the element's own entrance.
  f.el.dataset.landed = ''
  delete f.el.dataset.away
}

function tick(now) {
  const gone = Math.min(0.6, last ? (now - last) / 1000 : 0.016)
  last = now
  const steps = Math.max(1, Math.ceil(gone / 0.008))
  const dt = gone / steps
  fliers = fliers.filter((f) => {
    if (f.delay > 0) {
      f.delay -= gone * 1000
      draw(f)
      return true
    }
    f.age += gone
    if (f.el && !f.el.isConnected) f.el = null
    if (!f.el) {
      f.vy += 2600 * gone
      f.y += f.vy * gone
      f.x += f.vx * gone
      f.r += 40 * gone
      draw(f)
      if (f.y < window.innerHeight + 120) return true
      finish(f)
      return false
    }
    const to = read(f.el)
    if (!f.dyed) {
      f.dyed = true
      f.node.style.background = getComputedStyle(f.el).backgroundColor
    }
    // Small blocks lean into a turn. Wide ones stay level or they'd sweep the page.
    const lean = to.r + Math.max(-14, Math.min(14, f.vx / 80)) * Math.min(1, 130 / Math.max(f.w, to.w))
    for (let n = 0; n < steps; n++) {
      ;[f.x, f.vx] = spring(f.x, f.vx, to.x, f.k, 0.78, dt)
      ;[f.y, f.vy] = spring(f.y, f.vy, to.y, f.k * 0.86, 0.78, dt)
      ;[f.w, f.vw] = spring(f.w, f.vw, to.w, 90, 0.9, dt)
      ;[f.h, f.vh] = spring(f.h, f.vh, to.h, 90, 0.9, dt)
      ;[f.r, f.vr] = spring(f.r, f.vr, lean, 90, 0.8, dt)
    }
    draw(f)
    const off = Math.abs(f.x - to.x) + Math.abs(f.y - to.y) + Math.abs(f.w - to.w) + Math.abs(f.h - to.h)
    if ((off < 2 && Math.abs(f.vx) + Math.abs(f.vy) < 30) || f.age > 2 || !to.w) {
      finish(f)
      return false
    }
    return true
  })
  if (fliers.length) frame = requestAnimationFrame(tick)
  else frame = last = 0
}

function draw(f) {
  f.node.style.width = `${Math.max(1, f.w)}px`
  f.node.style.height = `${Math.max(1, f.h)}px`
  f.node.style.transform = `translate3d(${f.x - f.w / 2}px,${f.y - f.h / 2}px,0) rotate(${f.r}deg)`
}

/** Watches for blocks appearing. Runs before they're painted, so nothing flashes. */
export function watch(main) {
  const watcher = new MutationObserver((changes) => {
    if (calm()) return
    const fresh = new Set()
    for (const { addedNodes } of changes) {
      for (const node of addedNodes) {
        if (node.nodeType !== 1 || !node.isConnected) continue
        if (node.matches('[data-block]')) fresh.add(node)
        node.querySelectorAll('[data-block]').forEach((el) => fresh.add(el))
      }
    }
    const els = [...fresh].filter((el) => !known.has(el) && !el.closest('.flow'))
    els.forEach((el) => known.add(el))
    if (els.length) land(els)
  })
  watcher.observe(main, { childList: true, subtree: true })
  return () => watcher.disconnect()
}
