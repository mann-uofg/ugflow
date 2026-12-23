import { useEffect, useRef } from 'react'
import { GLYPHS, WIDTHS, widest } from '../lib/glyphs'
import { paintFor } from '../lib/paint'
import { calm } from './motion'

const COLORS = ['a', 'b', 'c', 'd']
const paint = paintFor(COLORS)
const REACH = 110

/**
 * A picture built from the same blocks as everything else. Change `of` and the
 * blocks rearrange themselves. They shy away from the pointer, `beat` makes the
 * next one hop, and `shake` rattles the lot.
 */
export default function Glyph({ of, beat = 0, shake = 0, className = '' }) {
  const box = useRef(null)
  const shape = GLYPHS[of]
  const wide = WIDTHS[of] ?? 100

  useEffect(() => {
    if (calm()) return undefined
    const el = box.current
    const blocks = [...el.children]
    let frame = 0
    const move = (e) => {
      if (e.pointerType !== 'mouse' || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const b = el.getBoundingClientRect()
        blocks.forEach((block) => {
          const dx = b.left + block.offsetLeft - e.clientX
          const dy = b.top + block.offsetTop - e.clientY
          const far = Math.hypot(dx, dy) || 1
          const push = far < REACH ? ((1 - far / REACH) ** 2 * 46) / far : 0
          block.style.translate = push ? `${dx * push}px ${dy * push}px` : ''
        })
      })
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
    }
  }, [])

  useEffect(() => {
    if (!beat || calm()) return
    box.current.children[beat % shape.length]?.animate(
      { translate: ['0 0', '0 -16px', '0 0'] },
      { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
    // Only a new beat should hop, not a new shape.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat])

  useEffect(() => {
    if (!shake || calm()) return
    ;[...box.current.children].forEach((block, i) => {
      const by = 10 + ((i * 7) % 12)
      block.animate({ translate: ['0 0', `${-by}px 0`, `${by}px 0`, `${-by / 2}px 0`, '0 0'] }, { duration: 420, delay: i * 9 })
    })
  }, [shake])

  return (
    <div ref={box} aria-hidden="true" className={`relative ${className}`} style={{ aspectRatio: `${wide} / 100` }}>
      {Array.from({ length: widest }, (_, i) => {
        const [x, y, w, h, r] = shape[i % shape.length]
        return (
          <span
            key={i}
            data-block=""
            className="glyph-block"
            style={{
              '--i': i,
              background: paint(COLORS[(i % shape.length) % 4]).background,
              left: `${(x / wide) * 100}%`,
              top: `${y}%`,
              width: `${(w / wide) * 100}%`,
              height: `${h}%`,
              transform: `translate(-50%, -50%) rotate(${r}deg)`,
              zIndex: i < shape.length ? 1 : 0,
            }}
          />
        )
      })}
    </div>
  )
}
