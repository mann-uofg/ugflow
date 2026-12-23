const shortDate = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' })

/**
 * The term as a row of weeks. Each block is one deadline, as tall as it is
 * heavy, so a crunch week is visible in September.
 */
export default function TermStrip({ weeks, paint, onPick, thisWeek }) {
  const heaviest = Math.max(20, ...weeks.map((w) => w.weight))
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ol className="flex min-w-full" style={{ width: `max(100%, ${weeks.length * 2.75}rem)` }}>
        {weeks.map((week, i) => {
          const Tag = onPick && week.items.length ? 'button' : 'div'
          const label = `Week of ${shortDate.format(week.start)}: ${
            week.items.length
              ? `${week.items.length} due, worth ${Math.round(week.weight * 10) / 10}%`
              : 'nothing due'
          }`
          return (
            <li key={week.key} className="min-w-0 flex-1">
              <Tag
                {...(Tag === 'button' ? { type: 'button', onClick: () => onPick(week) } : {})}
                aria-label={label}
                title={label}
                className="strip-week group block w-full text-center"
                style={{ '--i': i }}
              >
                <span className="flex h-60 flex-col justify-end gap-0.5 border-b border-line-strong px-[6%] pb-0.5 sm:h-80">
                  {week.weight > 0 && <span className="mb-0.5 text-sm text-ink-mid">{Math.round(week.weight)}%</span>}
                  {week.items.map((e, n) => (
                    <span
                      key={`${e.section}-${e.id}`}
                      data-block=""
                      data-course={e.course}
                      className="strip-block"
                      style={{
                        '--n': week.items.length - n,
                        background: paint(e.course).background,
                        height: `max(4px, ${((e.weight ?? 0) / heaviest) * 84}%)`,
                      }}
                    />
                  ))}
                </span>
                <span
                  className={`narrow mt-2 inline-block whitespace-nowrap rounded-sm px-1.5 py-0.5 text-xs font-medium transition-colors duration-300 group-hover:text-ink sm:text-sm ${
                    week.key === thisWeek ? 'bg-gold-pale text-ink' : 'text-ink-mid'
                  }`}
                >
                  {shortDate.format(week.start)}
                </span>
              </Tag>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
