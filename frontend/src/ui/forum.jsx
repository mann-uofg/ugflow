import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowBigDown, ArrowBigUp } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { paintName } from '../lib/paint'
import { ago } from '../lib/store'
import { Field, Loading, Notice } from './bits'
import Glyph from './Glyph'
import { Roll } from './motion'

const initials = (name) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => [...w][0].toUpperCase())
    .join('')

/** A block for an employer or a person. The same name is the same colour everywhere. */
export function Tile({ name, className = '' }) {
  return (
    <span
      data-block=""
      data-course={name || undefined}
      aria-hidden="true"
      style={name ? paintName(name) : { background: '#EDEDE9', color: '#646973' }}
      className={`block-in narrow grid shrink-0 place-items-center rounded-[6px] font-semibold ${className}`}
    >
      {name ? initials(name) : '*'}
    </span>
  )
}

/** The forum is members only, so say what's behind the door before asking for a key. */
export function MembersOnly({ children }) {
  const { user, ready } = useAuth()
  const { pathname } = useLocation()
  const from = encodeURIComponent(pathname)
  if (!ready) return <Loading className="tool">Checking who you are…</Loading>
  if (user) return children
  return (
    <div className="tool">
      <div className="grid items-center gap-x-16 gap-y-10 pt-4 lg:grid-cols-[1fr_24rem]">
        <div className="rise">
          <h1 className="display max-w-[20ch] text-4xl">The co-op forum is for Guelph students only</h1>
          <p className="mt-6 max-w-[36rem] text-lg text-ink-mid">
            People write more honestly about an interview or a placement when the whole internet isn’t
            reading. Sign in with an account tied to your @uoguelph.ca address to read, ask and reply.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={`/auth?from=${from}`} className="btn-solid">
              Sign in
            </Link>
            <Link to={`/auth?new=1&from=${from}`} className="btn-line">
              Create an account
            </Link>
          </div>
        </div>
        <Glyph of="bubble" className="max-lg:w-56" />
      </div>
    </div>
  )
}

export function Votes({ item, send, onChange, what, row = false }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const vote = async (value) => {
    const before = { score: item.score, user_vote: item.user_vote }
    setBusy(true)
    setError('')
    // Light the arrow right away, but let the server do the arithmetic.
    onChange({ ...before, user_vote: before.user_vote === value ? null : value })
    try {
      const saved = await send(item.id, value)
      onChange({ score: saved.score, user_vote: saved.user_vote })
    } catch (e) {
      onChange(before)
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const button = (value, Icon, label) => (
    <button
      type="button"
      aria-label={`${label} ${what}`}
      aria-pressed={item.user_vote === value}
      disabled={busy}
      onClick={() => vote(value)}
      className={`grid h-9 w-9 place-items-center rounded-sm transition duration-200 hover:bg-wash active:scale-90 ${
        item.user_vote === value ? 'text-blue' : 'text-ink-faint'
      }`}
    >
      <Icon size={20} strokeWidth={1.5} aria-hidden="true" fill={item.user_vote === value ? 'currentColor' : 'none'} />
    </button>
  )
  return (
    <div className={`flex shrink-0 items-center ${row ? '' : 'w-9 flex-col'}`}>
      {button(1, ArrowBigUp, 'Upvote')}
      <span className="min-w-[1.5rem] text-center font-semibold">
        <span className="sr-only">Score </span>
        <Roll>{item.score}</Roll>
      </span>
      {button(-1, ArrowBigDown, 'Downvote')}
      {error && (
        <span role="alert" title={error} className="text-xs font-medium text-bad">
          {row ? error : 'Not saved'}
        </span>
      )}
    </div>
  )
}

/** "Embedded Developer at Example Robotics, Waterloo, ON, Summer 2025" */
export function jobLine(post) {
  const role = [post.job_title, post.organization].filter(Boolean).join(' at ')
  return [role, post.job_location, post.job_term].filter(Boolean).join(', ')
}

export function Byline({ item }) {
  const edited = new Date(item.updated_at) - new Date(item.created_at) > 60000 && item.title
  return (
    <p className="text-sm text-ink-mid [overflow-wrap:anywhere]">
      <span className="font-medium text-ink">{item.user.username}</span>{' '}
      <time dateTime={item.created_at}>{ago(item.created_at)}</time>
      {edited && ', edited since'}
    </p>
  )
}

const BLANK = { title: '', content: '', job_title: '', organization: '', job_location: '', job_term: '' }

/** One slot in the "I was a ___ at ___" sentence. */
function Slot({ label, value, onChange, placeholder, width }) {
  return (
    <input
      aria-label={label}
      value={value}
      placeholder={placeholder}
      maxLength={100}
      onChange={(e) => onChange(e.target.value)}
      className="mx-1 max-w-full rounded-none border-0 border-b border-gold bg-ground px-2 py-1 font-medium leading-tight text-ink placeholder:font-normal placeholder:text-ink-faint focus:bg-white"
      style={{ width }}
    />
  )
}

export function PostForm({ post, onSave, onCancel }) {
  const [draft, setDraft] = useState(() =>
    Object.fromEntries(Object.keys(BLANK).map((k) => [k, post?.[k] ?? ''])),
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (key) => (value) => setDraft((d) => ({ ...d, [key]: value }))

  const submit = async (e) => {
    e.preventDefault()
    if (!draft.title.trim() || !draft.content.trim()) {
      setError('Add a title and say something in the post.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSave(Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim()])))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Title" value={draft.title} maxLength={255} required onChange={(e) => set('title')(e.target.value)} />
      <Field
        as="textarea"
        rows={7}
        label="What do you want to say or ask?"
        value={draft.content}
        required
        onChange={(e) => set('content')(e.target.value)}
      />
      <fieldset>
        <legend className="label">If it’s about a job, fill in what you can</legend>
        <p className="leading-[2.6]">
          I was a
          <Slot label="Job title" placeholder="job title" value={draft.job_title} onChange={set('job_title')} width="12rem" />{' '}
          at
          <Slot label="Organization" placeholder="organization" value={draft.organization} onChange={set('organization')} width="12rem" />{' '}
          in
          <Slot label="Location" placeholder="city" value={draft.job_location} onChange={set('job_location')} width="9rem" />{' '}
          for
          <Slot label="Term" placeholder="Summer 2025" value={draft.job_term} onChange={set('job_term')} width="9rem" />.
        </p>
      </fieldset>
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="flex justify-end gap-3">
        <button type="button" className="btn-line" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn-solid" disabled={busy}>
          {busy ? 'Saving…' : post ? 'Save changes' : 'Post it'}
        </button>
      </div>
    </form>
  )
}
