import { clock, DAYS } from '../lib/schedule'

const NAMES = { LEC: 'Lecture', LAB: 'Lab', SEM: 'Seminar', TUT: 'Tutorial' }
export const typeName = (t) => NAMES[t?.toUpperCase()] ?? t

function frame(blocks, from, to) {
  const start = Math.min(from, ...blocks.map((b) => Math.floor(b.start / 60) * 60))
  const end = Math.max(to, ...blocks.map((b) => Math.ceil(b.end / 60) * 60))
  const days = blocks.some((b) => b.day > 4) ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4]
  return { start, end, days }
}

/**
 * Names each block by course and class rather than by section, so the same
 * lecture in another schedule is the same element and can slide. Sorted, because
 * reordering elements would cut the slide short.
 */
function named(blocks) {
  const seen = {}
  return blocks
    .map((b) => {
      const name = `${b.course}-${b.type}`
      seen[name] = (seen[name] ?? 0) + 1
      return { ...b, key: `${name}-${seen[name]}` }
    })
    .sort((a, b) => (a.key < b.key ? -1 : 1))
}

/** The week on its side: days run down, time runs across. Needs a wide screen. */
function WeekScore({ blocks, paint, dim, notBefore, doneBy, example }) {
  const { start, end, days } = frame(blocks, 8 * 60, 18 * 60)
  const at = (m) => ((m - start) / (end - start)) * 100
  const hours = []
  for (let h = Math.ceil(start / 60); h * 60 <= end; h++) hours.push(h)
  return (
    <div className="hidden grid-cols-[3rem_1fr] sm:grid">
      <div />
      <div aria-hidden="true" className="relative h-7 text-xs text-ink-mid">
        {hours.map((h) => (
          <span key={h} className="absolute -translate-x-1/2 transition-[left] duration-700" style={{ left: `${at(h * 60)}%` }}>
            {h % 12 || 12}
          </span>
        ))}
      </div>
      <div aria-hidden="true">
        {days.map((d) => (
          <p key={d} className={`flex h-[4.75rem] items-center font-medium transition-opacity duration-500 ${dim.includes(d) ? 'opacity-40' : ''}`}>
            {DAYS[d]}
          </p>
        ))}
      </div>
      <div className="relative" style={{ height: `${days.length * 4.75}rem` }}>
        <span aria-hidden="true" className="shade" data-on={notBefore > start} style={{ left: 0, width: `${Math.max(0, at(notBefore || start))}%` }} />
        <span aria-hidden="true" className="shade" data-on={doneBy > 0 && doneBy < end} style={{ right: 0, width: `${Math.max(0, 100 - at(doneBy || end))}%` }} />
        {days.map((d, i) => (
          <span key={d} aria-hidden="true" className="shade" data-on={dim.includes(d)} style={{ inset: `${i * 4.75}rem 0 auto`, height: '4.75rem' }} />
        ))}
        {[...days, days.length].map((_, i) => (
          <span key={i} aria-hidden="true" className="absolute inset-x-0 h-px bg-line" style={{ top: `${i * 4.75}rem` }} />
        ))}
        <ul>
          {named(blocks).map((b, i) => (
            <li
              key={b.key}
              className="score-move absolute top-0 h-[4.75rem] py-1 pr-0.5"
              style={{
                '--i': i,
                left: `${at(b.start)}%`,
                width: `${((b.end - b.start) / (end - start)) * 100}%`,
                transform: `translateY(${days.indexOf(b.day) * 100}%)`,
              }}
            >
              <div
                data-block=""
                data-course={example ? undefined : b.course}
                style={paint(b.course)}
                className="block-in narrow h-full overflow-hidden rounded-[6px] px-2 py-1.5 text-sm leading-[1.25]"
                title={`${b.section} ${typeName(b.type)}, ${clock(b.start)} to ${clock(b.end)}${b.location ? `, ${b.location}` : ''}`}
              >
                <p translate="no" className="truncate font-semibold">{b.course}</p>
                <p className="truncate">{typeName(b.type)}</p>
                {b.location && <p className="truncate">{b.location}</p>}
                <span className="sr-only">
                  {DAYS[b.day]}, {clock(b.start)} to {clock(b.end)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Sideways where there's room for it, days as columns on a phone. */
export default function Week({ blocks, paint, dim = [], notBefore = 0, doneBy = 0, example = false }) {
  return (
    <>
      <WeekScore {...{ blocks, paint, dim, notBefore, doneBy, example }} />
      <div className="sm:hidden">
        <WeekGrid blocks={blocks} paint={paint} dim={dim} example={example} />
      </div>
    </>
  )
}

/** The week. Hour height is fixed so an 80-minute lecture always looks like one. */
function WeekGrid({ blocks, paint, hour = 52, from = 8.5 * 60, to = 17.5 * 60, dim = [], example }) {
  const { start, end, days } = frame(blocks, from, to)
  const height = ((end - start) / 60) * hour
  const y = (m) => ((m - start) / (end - start)) * 100
  const hours = []
  for (let h = Math.ceil(start / 60); h * 60 <= end; h++) hours.push(h)

  return (
    <div className="grid grid-cols-[2rem_1fr] gap-x-1.5 sm:grid-cols-[3.25rem_1fr] sm:gap-x-3">
      <div />
      <div className="grid" style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}>
        {days.map((d) => (
          <p
            key={d}
            className={`pb-2 text-center text-sm font-semibold sm:text-base ${dim.includes(d) ? 'text-ink-faint line-through' : ''}`}
          >
            {DAYS[d]}
          </p>
        ))}
      </div>
      <div aria-hidden="true" className="relative" style={{ height }}>
        {hours.map((h) => (
          <span
            key={h}
            className="absolute right-0 -translate-y-1/2 text-xs font-medium text-ink-mid"
            style={{ top: `${y(h * 60)}%` }}
          >
            {h % 12 || 12}
            <span className="hidden sm:inline">{h < 12 ? ' am' : ' pm'}</span>
          </span>
        ))}
      </div>
      <div className="relative" style={{ height }}>
        {days.map((d, i) => (
          <div
            key={d}
            aria-hidden="true"
            className="absolute inset-y-0 px-0.5"
            style={{ left: `${(i / days.length) * 100}%`, width: `${100 / days.length}%` }}
          >
            <div className={`h-full rounded-sm transition-colors duration-500 ${dim.includes(d) ? 'bg-gold-pale' : 'bg-wash'}`} />
          </div>
        ))}
        {hours.map((h) => (
          <div
            key={h}
            aria-hidden="true"
            className="absolute inset-x-0 h-px bg-white"
            style={{ top: `${y(h * 60)}%` }}
          />
        ))}
        <ul>
          {named(blocks).map((b, i) => {
            const px = ((b.end - b.start) / 60) * hour
            return (
              <li
                key={b.key}
                className="block-move absolute left-0 top-0 p-0.5"
                style={{
                  '--i': i,
                  width: `${100 / days.length}%`,
                  height: px,
                  transform: `translate(${days.indexOf(b.day) * 100}%, ${((b.start - start) / 60) * hour}px)`,
                }}
              >
                <div
                  data-block=""
                  data-course={example ? undefined : b.course}
                  style={paint(b.course)}
                  className="block-in narrow h-full overflow-hidden rounded-sm px-1 py-1 leading-tight sm:px-1.5 sm:py-1"
                  title={`${b.section} ${typeName(b.type)}, ${clock(b.start)} to ${clock(b.end)}${b.location ? `, ${b.location}` : ''}`}
                >
                  <p translate="no" className="truncate text-[0.8125rem] font-semibold">
                    {/* A phone column is too narrow for the full code on one line. */}
                    {b.course.split('*')[0]}
                    <span className="block sm:inline">*{b.course.split('*')[1]}</span>
                  </p>
                  {px >= 40 && (
                    <p className={`truncate text-xs font-medium sm:block sm:text-sm ${px < 60 ? 'hidden' : ''}`}>
                      {typeName(b.type)}
                    </p>
                  )}
                  {px >= 68 && (
                    <p className="hidden truncate text-sm sm:block">
                      {clock(b.start)}
                      {b.location ? `, ${b.location}` : ''}
                    </p>
                  )}
                  <span className="sr-only">
                    {DAYS[b.day]}, {clock(b.start)} to {clock(b.end)}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/** The same week, small enough to compare a dozen at a glance. */
export function WeekThumb({ blocks, paint }) {
  const { start, end, days } = frame(blocks, 8 * 60, 18 * 60)
  const row = 50 / days.length
  const x = (m) => ((m - start) / (end - start)) * 100
  return (
    <svg viewBox="0 0 100 50" className="block w-full" aria-hidden="true">
      {days.map((d, i) => (
        <rect key={d} x="0" y={i * row + 0.6} width="100" height={row - 1.2} rx="1" fill="#F2F2EF" />
      ))}
      {blocks.map((b) => (
        <rect
          key={b.id}
          x={x(b.start)}
          y={days.indexOf(b.day) * row + 0.6}
          width={x(b.end) - x(b.start) - 0.6}
          height={row - 1.2}
          rx="1"
          fill={paint(b.course).background}
        />
      ))}
    </svg>
  )
}
