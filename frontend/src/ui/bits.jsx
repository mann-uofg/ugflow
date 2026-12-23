import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import { paintFor } from '../lib/paint'
import { lift } from './fly'

const tint = paintFor(['a', 'b', 'c'])

export function Page({ title, description, path, children, className = '', still = false }) {
  const full = title ? `${title} | ugflow` : 'ugflow: schedules, deadlines and grades for Guelph students'
  return (
    <>
      <Helmet>
        <title>{full}</title>
        <meta property="og:title" content={full} />
        <meta property="og:type" content="website" />
        {description && <meta name="description" content={description} />}
        {description && <meta property="og:description" content={description} />}
        {path && <link rel="canonical" href={`https://ugflow.com${path}`} />}
        {path && <meta property="og:url" content={`https://ugflow.com${path}`} />}
      </Helmet>
      <div className={`${still ? '' : 'rise'} ${className}`}>{children}</div>
    </>
  )
}

/** Three blocks passing the time. When it's done they turn into the answer. */
export function Loading({ children, className = '' }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    return () => lift(el)
  }, [])
  return (
    <p ref={ref} role="status" className={`flex items-center gap-4 text-lg font-medium text-ink-mid ${className}`}>
      <span aria-hidden="true" className="flex gap-1">
        {['a', 'b', 'c'].map((c, i) => (
          <span key={c} data-block="" className="waiting" style={{ ...tint(c), '--i': i }} />
        ))}
      </span>
      {children}
    </p>
  )
}

/** A tool's question, written as a sentence you finish. */
export function Ask({ children, className = '' }) {
  return <div className={`ask rise relative z-20 ${className}`}>{children}</div>
}

const TONES = {
  bad: 'bg-bad-pale text-bad',
  good: 'bg-good-pale text-good',
  plain: 'bg-blue-pale text-ink',
}

export function Notice({ tone = 'plain', children, action, className = '' }) {
  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded px-4 py-3 text-sm font-medium rise ${TONES[tone]} ${className}`}
    >
      <p className="max-w-prose">{children}</p>
      {action}
    </div>
  )
}

export function Field({ label, hint, error, as: Tag = 'input', className = '', ...props }) {
  const id = useId()
  const note = error || hint
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <Tag
        id={id}
        className="field"
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'font-medium text-bad' : 'text-ink-mid'}`}>
          {note}
        </p>
      )}
    </div>
  )
}

/** Native dialog: focus trap, Escape and backdrop come from the browser. */
export function Dialog({ open, onClose, title, children }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const el = ref.current
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(36rem,calc(100vw-2rem))] overscroll-contain rounded-lg bg-white p-0 text-ink border border-line backdrop:bg-ink/25"
    >
      <div className="p-5 sm:p-7">
        <h2 id={id} className="display mb-5 text-xl">
          {title}
        </h2>
        {open && children}
      </div>
    </dialog>
  )
}

export function Confirm({ open, onClose, onConfirm, title, children, action }) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p className="mb-6 text-ink-mid">{children}</p>
      <div className="flex justify-end gap-3">
        <button type="button" className="btn-line" onClick={onClose}>
          Keep it
        </button>
        <button type="button" className="btn bg-bad text-white hover:opacity-90" onClick={onConfirm}>
          {action}
        </button>
      </div>
    </Dialog>
  )
}

/** `block` names the course when this should be one of the blocks that fly. */
export function Paint({ colors, children, block, className = '' }) {
  return (
    <span
      {...(block && { 'data-block': '', 'data-course': block })}
      translate="no"
      style={colors}
      className={`narrow inline-block whitespace-nowrap rounded-sm px-1.5 py-0.5 text-sm font-semibold ${className}`}
    >
      {children}
    </span>
  )
}
