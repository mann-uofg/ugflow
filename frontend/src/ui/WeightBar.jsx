import { useRef, useState } from 'react'
import { readMark, weightOf } from '../lib/grades'

/**
 * A course as one bar, cut by what each piece is worth and filled by mark.
 * With a mouse you can drag a piece's level up and down. The table of number
 * boxes does the same job for everyone else, so this is hidden from readers.
 */
export default function WeightBar({ course, events, marks, colors, onMark }) {
  const [held, setHeld] = useState(null)
  const bar = useRef(null)
  const set = (e, id) => {
    const box = bar.current.getBoundingClientRect()
    const mark = Math.round((1 - (e.clientY - box.top) / box.height) * 100)
    onMark(id, String(Math.max(0, Math.min(100, mark))))
  }
  return (
    <div ref={bar} aria-hidden="true" className="flex h-36 select-none sm:h-44" style={{ gap: events.length > 30 ? 1 : 3 }}>
      {events.map((e) => {
        const weight = weightOf(e.weightage) ?? 0
        const mark = readMark(marks[e.id] ?? '')
        if (!weight) return null
        return (
          <div
            key={e.id}
            title={`${e.event_type}, ${weight}%`}
            className="group relative min-w-[2px] cursor-ns-resize"
            style={{ flex: `${weight} 1 0` }}
            onPointerDown={(ev) => {
              if (ev.pointerType !== 'mouse' || ev.button) return
              ev.preventDefault()
              ev.currentTarget.setPointerCapture(ev.pointerId)
              setHeld(e.id)
              set(ev, e.id)
            }}
            onPointerMove={(ev) => held === e.id && set(ev, e.id)}
            onLostPointerCapture={() => setHeld(null)}
          >
            {/* The outline is the block that flies; the level fills in once it lands. */}
            <div data-block="" data-course={course} className="absolute inset-0 rounded-[6px]" style={{ background: `color-mix(in srgb, ${colors.background} 26%, #f8f8f6)` }} />
            <div className="absolute inset-0 overflow-hidden rounded-[6px]">
              <div className="level" data-held={held === e.id || undefined} style={{ background: colors.background, transform: `translateY(${100 - Math.min(100, mark ?? 0)}%)` }} />
              <p className="narrow relative truncate px-2 py-1.5 text-xs font-medium sm:text-sm" style={{ color: colors.color }}>
                {weight >= 9 && e.event_type}
                <span className="block font-normal">{weight >= 6 && `${weight}%`}</span>
              </p>
            </div>
            <span className={`pointer-events-none absolute inset-x-0 z-10 text-center max-md:hidden text-sm font-semibold transition-opacity duration-200 ${held === e.id ? '' : 'opacity-0 group-hover:opacity-100'}`} style={{ top: `calc(${100 - Math.min(100, mark ?? 0)}% - 1.5rem)` }}>
              {mark === null ? 'drag' : Math.round(mark)}
            </span>
          </div>
        )
      })}
    </div>
  )
}
