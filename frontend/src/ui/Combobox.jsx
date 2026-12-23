import { forwardRef, useId, useMemo, useState } from 'react'

/**
 * One cell of the course code. Type to narrow, arrows to move, Enter or Tab to
 * take the highlighted option.
 */
const Combobox = forwardRef(function Combobox(
  { label, width, value, committed, onType, onPick, options, busy, disabled, placeholder, onPaste, openOnFocus = true, empty = 'No match' },
  ref,
) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(null)

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase()
    // Coming back to a filled cell shows everything again, so it's easy to swap.
    if (!q || committed) return options
    const starts = options.filter((o) => o.label.toLowerCase().startsWith(q))
    const rest = options.filter((o) => !starts.includes(o) && o.label.toLowerCase().includes(q))
    return [...starts, ...rest]
  }, [options, value, committed])

  const current = committed ? matches.findIndex((o) => o.value === value) : 0
  const index = Math.min(active ?? Math.max(0, current), matches.length - 1)
  const pick = (option) => {
    setOpen(false)
    setActive(null)
    onPick(option.value)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      const next = (index + step + matches.length) % Math.max(1, matches.length)
      setActive(next)
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && open && matches[index]) {
      e.preventDefault()
      pick(matches[index])
    } else if (e.key === 'Tab' && !e.shiftKey && open && value.trim() && matches[index]) {
      e.preventDefault()
      pick(matches[index])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <span className="relative inline-block">
      <input
        ref={ref}
        id={id}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[index] ? `${id}-${index}` : undefined}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          setActive(null)
          setOpen(true)
          onType(e.target.value)
        }}
        onFocus={() => openOnFocus && setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setOpen(false)
          setActive(null)
        }}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        className="cell narrow"
        style={{ width }}
      />
      {open && !disabled && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="pop absolute left-0 top-full z-30 mt-1.5 max-h-64 text-left text-base w-max min-w-full max-w-[14rem] overflow-y-auto overscroll-contain rounded border border-line bg-white p-1 shadow-[0_8px_30px_rgb(43_47_54/0.08)]"
        >
          {matches.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === index}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(o)
              }}
              onMouseMove={() => setActive(i)}
              className={`cursor-pointer whitespace-nowrap rounded-sm px-3 py-2 font-medium ${
                i === index ? 'bg-wash' : ''
              }`}
            >
              {o.label}
            </li>
          ))}
          {!matches.length && <li className="px-3 py-2 text-sm">{busy ? 'Loading…' : empty}</li>}
        </ul>
      )}
    </span>
  )
})

export default Combobox
