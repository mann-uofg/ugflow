import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const scrollTo = (el) => el?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' })

/** Turns true once, the first time the element is properly on screen. */
export function useSeen() {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      setSeen(true)
      return undefined
    }
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setSeen(true)
        watcher.disconnect()
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    watcher.observe(ref.current)
    return () => watcher.disconnect()
  }, [])
  return [ref, seen]
}

/** A number whose digits roll to the new value, like a departures board. */
export function Roll({ children }) {
  const text = String(children)
  return (
    <span className="whitespace-nowrap">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text].map((c, i) => {
          // Counted from the right, so the ones stay the ones when 9 becomes 10.
          const key = text.length - i
          if (!/\d/.test(c)) return <span key={`${key}${c}`}>{c}</span>
          return (
            <span key={key} className="roll">
              <span className="invisible">{c}</span>
              <span className="roll-strip" style={{ transform: `translateY(${c * -100}%)`, transitionDelay: `${i * 35}ms` }} />
            </span>
          )
        })}
      </span>
    </span>
  )
}

/** The gold line under the current tool. It slides to wherever you go next. */
export function Underline({ at }) {
  const ref = useRef(null)
  const [box, setBox] = useState(null)
  useLayoutEffect(() => {
    const nav = ref.current.parentElement
    const measure = () => {
      const el = nav.querySelector('[aria-current="page"]')
      setBox((was) => (el ? { x: el.offsetLeft, w: el.offsetWidth, on: true } : was && { ...was, on: false }))
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(nav)
    return () => watcher.disconnect()
  }, [at])
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="underline-slide"
      style={box ? { transform: `translateX(${box.x}px) scaleX(${box.w / 100})`, opacity: box.on ? 1 : 0 } : { opacity: 0 }}
    />
  )
}

/**
 * Lets a list glide when its order changes. Put `data-row` with a stable name on
 * each row; `order` is anything that changes when the order might have.
 */
export function useShuffle(order) {
  const ref = useRef(null)
  const was = useRef(new Map())
  useLayoutEffect(() => {
    const now = new Map()
    const moved = []
    const seen = (top, height) => top < window.innerHeight && top + height > 0
    ref.current?.querySelectorAll('[data-row]').forEach((el) => {
      now.set(el.dataset.row, el.offsetTop)
      const by = was.current.get(el.dataset.row) - el.offsetTop
      if (!by) return
      // In a long list, only the rows you can see leaving or arriving need to move.
      const { top, height } = el.getBoundingClientRect()
      if (seen(top, height) || seen(top + by, height)) moved.push([el, by])
    })
    was.current = now
    if (calm()) return
    moved.forEach(([el, by]) =>
      el.animate(
        { transform: [`translateY(${by}px)`, 'none'] },
        { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      ),
    )
  }, [order])
  return ref
}
