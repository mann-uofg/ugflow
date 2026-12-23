import { useLayoutEffect, useRef } from 'react'
import { barShape, lineShape, looseShape, order, spring, termShape, weekShape } from '../lib/flow'
import { clock } from '../lib/schedule'
import { take } from './fly'
import { calm } from './motion'

const SCENES = ['week', 'term', 'bars', 'line']
const LOOSE = 750

/**
 * Draws the travelling blocks over the home page. The page marks out empty
 * spaces (`plots`) in its normal layout and the blocks fly between them, so the
 * layout stays plain HTML. Hidden from screen readers: each section says what
 * its picture shows.
 */
export default function Flow({ blocks, dealt, plots, courses, weeks, heaviest, hours, paint, need }) {
  const layer = useRef(null)
  const line = useRef(null)
  const engine = useRef(null)
  const latest = useRef(null)
  latest.current = { blocks, dealt, plots, courses, weeks, heaviest, hours }

  useLayoutEffect(() => {
    const root = layer.current
    const els = [...root.querySelectorAll('[data-block]')]
    const still = calm()
    const bodies = els.map((_, i) => ({
      x: 0, y: 0, w: 0, h: 0, r: 0,
      vx: 0, vy: 0, vw: 0, vh: 0, vr: 0,
      // No two blocks answer at quite the same speed, so a group never moves as a slab.
      k: 62 + ((i * 37) % 40),
      scene: 0,
    }))
    let shapes = null
    let loose = null
    let ranks = null
    let frame = 0
    let last = 0
    let age = 0
    let held = null

    const boxOf = (el) => {
      const a = el.getBoundingClientRect()
      const b = root.getBoundingClientRect()
      return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
    }

    const measure = () => {
      const p = latest.current
      const week = boxOf(p.plots.week.current)
      shapes = [
        weekShape(p.dealt, week, p.hours[0], p.hours[1]),
        termShape(p.blocks, boxOf(p.plots.term.current), p.weeks, p.heaviest),
        barShape(p.blocks, boxOf(p.plots.bars.current), p.courses),
        lineShape(p.blocks, [boxOf(p.plots.lineA.current), boxOf(p.plots.lineB.current)]),
      ]
      ranks = shapes.map(order)
      loose = looseShape(p.blocks, { x: 0, y: week.y - 150, w: root.clientWidth, h: week.h + 90 })
    }

    /** How far each picture has been scrolled into: 0 not yet, 1 fully. */
    const progress = () => {
      const tall = window.innerHeight
      const end = window.scrollY + tall >= document.documentElement.scrollHeight - 4
      return ['term', 'bars', 'lineA'].map((name) => {
        const box = latest.current.plots[name].current.getBoundingClientRect()
        const middle = box.top + Math.min(box.height, tall * 0.5) / 2
        return end ? 1 : (tall * 1.06 - middle) / (tall * 0.38)
      })
    }

    const draw = () => {
      bodies.forEach((b, i) => {
        const el = els[i]
        el.style.transform = `translate3d(${b.x}px,${b.y}px,0) rotate(${b.r}deg)`
        el.style.width = `${Math.max(0, b.w)}px`
        el.style.height = `${Math.max(0, b.h)}px`
        if (el.dataset.scene !== b.name) el.dataset.scene = b.name
      })
    }

    const tick = (now) => {
      // Keeps real time on a slow machine: a long frame takes more small steps.
      const gone = Math.min(0.6, last ? (now - last) / 1000 : 0.016)
      const steps = Math.max(1, Math.ceil(gone / 0.008))
      last = now
      age += gone * 1000
      const far = progress()
      let busy = age < LOOSE + 900
      bodies.forEach((b, i) => {
        let scene = 0
        far.forEach((p, s) => {
          if (p > ranks[s + 1][i] * 0.85 + 0.05) scene = s + 1
        })
        const waiting = !still && scene === 0 && age < LOOSE + ranks[0][i] * 600
        const goal = waiting ? loose[i] : shapes[scene][i]
        b.name = waiting ? 'loose' : SCENES[scene]
        if (still || !b.placed) {
          b.placed = true
          Object.assign(b, { x: goal.x, y: goal.y - (waiting ? 60 : 0), w: goal.w, h: goal.h, r: goal.r ?? 0 })
          return
        }
        const to = held?.i === i ? { ...goal, x: held.x, y: held.y } : goal
        const k = held?.i === i ? 420 : b.k
        // Blocks lean into the direction they're travelling.
        const lean = waiting ? goal.r : Math.max(-14, Math.min(14, b.vx / 70))
        for (let n = 0; n < steps; n++) {
          const dt = gone / steps
          ;[b.x, b.vx] = spring(b.x, b.vx, to.x, k, 0.74, dt)
          ;[b.y, b.vy] = spring(b.y, b.vy, to.y, k * 0.86, 0.74, dt)
          ;[b.w, b.vw] = spring(b.w, b.vw, to.w, 110, 0.86, dt)
          ;[b.h, b.vh] = spring(b.h, b.vh, to.h, 110, 0.86, dt)
          ;[b.r, b.vr] = spring(b.r, b.vr, lean, 90, 0.7, dt)
        }
        const near = Math.abs(b.x - to.x) + Math.abs(b.y - to.y) + Math.abs(b.w - to.w) + Math.abs(b.h - to.h) + Math.abs(b.r - lean)
        if (near > 0.4 || Math.abs(b.vx) + Math.abs(b.vy) > 4) busy = true
        else if (!waiting) Object.assign(b, { x: to.x, y: to.y, w: to.w, h: to.h, r: 0, vx: 0, vy: 0, vw: 0, vh: 0, vr: 0 })
      })
      draw()
      if (busy || held) frame = requestAnimationFrame(tick)
      else frame = last = 0
    }

    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }
    const remeasure = () => {
      measure()
      wake()
    }

    // Any block can be picked up and thrown. It finds its own way back.
    const point = (e) => {
      const b = root.getBoundingClientRect()
      return { x: e.clientX - b.left, y: e.clientY - b.top }
    }
    const down = (e) => {
      const el = e.target.closest?.('[data-block]')
      if (!el || e.pointerType !== 'mouse' || e.button !== 0) return
      e.preventDefault()
      const i = els.indexOf(el)
      const p = point(e)
      held = { i, x: bodies[i].x, y: bodies[i].y, dx: p.x - bodies[i].x, dy: p.y - bodies[i].y }
      el.dataset.held = ''
      wake()
    }
    const move = (e) => {
      const p = point(e)
      if (held) {
        held.x = p.x - held.dx
        held.y = p.y - held.dy
      }
      // The line that follows the pointer across the week and reads the time.
      const p0 = latest.current
      const box = boxOf(p0.plots.week.current)
      const over = !held && e.pointerType === 'mouse' && p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y - 8 && p.y <= box.y + box.h
      line.current.dataset.on = over ? 'yes' : 'no'
      if (over) {
        const at = p0.hours[0] + ((p.x - box.x) / box.w) * (p0.hours[1] - p0.hours[0])
        line.current.style.transform = `translate3d(${p.x}px,${box.y}px,0)`
        line.current.style.height = `${box.h}px`
        line.current.firstChild.textContent = clock(Math.round(at / 10) * 10)
      }
    }
    const up = () => {
      if (!held) return
      delete els[held.i].dataset.held
      held = null
      wake()
    }

    measure()
    engine.current = { remeasure }
    // Coming from another page: carry on from wherever its blocks were.
    const carried = still ? [] : take()
    if (carried.length) {
      const top = root.getBoundingClientRect()
      age = LOOSE + 600
      root.dataset.carried = ''
      bodies.forEach((b, i) => {
        const c = carried[i % carried.length]
        Object.assign(b, { placed: true, name: 'loose', x: c.x - c.w / 2 - top.left, y: c.y - c.h / 2 - top.top, w: c.w, h: c.h, r: c.r })
      })
      draw()
    }
    wake()
    const watcher = new ResizeObserver(remeasure)
    watcher.observe(root)
    document.fonts?.ready.then(() => engine.current && remeasure())
    window.addEventListener('scroll', wake, { passive: true })
    root.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      engine.current = null
      cancelAnimationFrame(frame)
      watcher.disconnect()
      window.removeEventListener('scroll', wake)
      root.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  useLayoutEffect(() => {
    engine.current?.remeasure()
  }, [dealt])

  return (
    <div ref={layer} aria-hidden="true" className="flow">
      {blocks.map((b, i) => {
        const { meet, lead } = dealt[i]
        const [subject, number] = b.course.split('*')
        const colors = paint(b.course)
        return (
          <div key={b.id} data-block="" data-course={b.course} data-scene="loose" className="flow-block narrow" style={{ ...colors, zIndex: lead ? 2 : 1 }}>
            {b.final && (
              <span className="flow-level" style={{ background: colors.color, transform: `scaleX(${Math.min(1, (need[b.course] ?? 0) / 100)})` }} />
            )}
            {lead && (
              <span className="flow-label" data-for="week">
                <b>
                  {subject}
                  <span className="hidden sm:inline">*{number}</span>
                </b>
                <span className="hidden sm:block">{/lab/i.test(meet.type) ? 'Lab' : 'Lecture'}</span>
              </span>
            )}
            <span className="flow-label" data-for="bars">
              {b.weight >= 15 && <b className={b.weight < 20 ? 'max-sm:!hidden' : ''}>{b.final ? 'Final' : b.name}</b>}
              {b.weight >= 10 && <span className={b.weight < 15 ? 'hidden sm:block' : 'block'}>{b.weight}%</span>}
            </span>
          </div>
        )
      })}
      <div ref={line} className="flow-line" data-on="no">
        <span />
      </div>
    </div>
  )
}
