import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { account } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Field, Loading, Notice, Page } from '../ui/bits'
import Glyph from '../ui/Glyph'
import Resend from '../ui/Resend'

/** Only ever send people back to a page on this site. */
const safePath = (from) => (/^\/(?![/\\])/.test(from ?? '') ? from : '/')

function Password({ label = 'Password', ...props }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <Field label={label} name="password" type={shown ? 'text' : 'password'} required {...props} />
      <button type="button" className="link absolute -top-1 right-0 py-1 text-sm" aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? 'Hide' : 'Show'}
        <span className="sr-only"> password</span>
      </button>
    </div>
  )
}

function Returning({ onFail }) {
  const { login } = useAuth()
  const [form, setForm] = useState({ username: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(form.username.trim(), form.password)
    } catch (err) {
      setError(err)
      onFail()
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Username or email" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={form.username} onChange={set('username')} />
      <Password autoComplete="current-password" value={form.password} onChange={set('password')} />
      {error && (
        <Notice tone="bad">
          {error.status === 401 ? (
            <>
              That username and password don’t match an active account. If you just signed up,{' '}
              <Link to="/verify-success" className="link">
                confirm your email
              </Link>{' '}
              first.
            </>
          ) : (
            error.message
          )}
        </Notice>
      )}
      <button type="submit" className="btn-solid w-full" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}

function Newcomer({ onSent, onFail }) {
  const [form, setForm] = useState({ email: '', username: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [wrongEmail, setWrongEmail] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const email = form.email.trim().toLowerCase()
    setError('')
    setWrongEmail('')
    if (!email.endsWith('@uoguelph.ca')) {
      onFail()
      setWrongEmail('Use your @uoguelph.ca address. It’s how we know you go to Guelph.')
      return
    }
    setBusy(true)
    try {
      await account.register(form.username.trim(), email, form.password)
      onSent(email)
    } catch (err) {
      setError(err.message)
      onFail()
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Guelph email" name="email" type="email" autoComplete="email" placeholder="gryphon@uoguelph.ca" required value={form.email} error={wrongEmail} onChange={set('email')} />
      <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={150} required hint="This is what people see on the forum." value={form.username} onChange={set('username')} />
      <Password label="Choose a password" autoComplete="new-password" value={form.password} onChange={set('password')} />
      {error && <Notice tone="bad">{error}</Notice>}
      <button type="submit" className="btn-solid w-full" disabled={busy}>
        {busy ? 'Creating your account…' : 'Create account'}
      </button>
    </form>
  )
}

export default function SignIn() {
  const { user, ready } = useAuth()
  const [params, setParams] = useSearchParams()
  const [sentTo, setSentTo] = useState('')
  const [typed, setTyped] = useState(0)
  const [failed, setFailed] = useState(0)
  const fail = () => setFailed((n) => n + 1)
  const isNew = params.get('new') === '1'
  const next = safePath(params.get('from'))

  if (!ready) return <Loading className="mx-auto max-w-page px-4 py-16 sm:px-6">One second…</Loading>
  if (user) return <Navigate to={next} replace />

  const flip = () => {
    const p = new URLSearchParams(params)
    if (isNew) p.delete('new')
    else p.set('new', '1')
    setParams(p, { replace: true })
  }

  const title = sentTo ? 'Check your inbox' : isNew ? 'Create an account' : 'Sign in'
  return (
    <Page
      title={title}
      path="/auth"
      description="Sign in to ugflow with your University of Guelph email to use the co-op forum and save your grades."
      still
      className="mx-auto grid max-w-page items-center gap-x-20 gap-y-10 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-[1fr_24rem]"
    >
      <div>
        <Glyph
          of={sentTo ? 'envelope' : isNew ? 'plus' : 'key'}
          beat={typed}
          shake={failed}
          className="w-40 sm:w-64 lg:w-[22rem]"
        />
        <h1 key={title} className="rise display mt-10 text-4xl">{title}</h1>
        {sentTo ? (
          <p className="rise mt-5 max-w-[34rem] text-lg text-ink-mid">
            We sent a link to <strong className="break-words text-ink">{sentTo}</strong>. Open it
            within 24 hours, then come back and sign in. Your account doesn’t work until you do.
          </p>
        ) : (
          <p className="rise mt-5 max-w-[34rem] text-lg text-ink-mid" style={{ '--i': 1 }}>
            An account gets you into the co-op forum and keeps your last GPA calculation. The
            schedule builder, deadlines and GPA calculator all work without one.
          </p>
        )}
      </div>
      {/* Each keystroke makes one of the blocks hop. */}
      <div className="rise" style={{ '--i': 2 }} onInput={() => setTyped((n) => n + 1)}>
        {sentTo ? (
          <>
            <h2 className="display mb-4 text-xl">Didn’t get it?</h2>
            <Resend start={sentTo} />
            <button type="button" className="link mt-6" onClick={() => { setSentTo(''); flip() }}>
              I’ve confirmed it, sign me in
            </button>
          </>
        ) : (
          <>
            {isNew ? (
              <Newcomer key="new" onSent={setSentTo} onFail={fail} />
            ) : (
              <Returning key="back" onFail={fail} />
            )}
            <p className="mt-7">
              {isNew ? 'Already have one? ' : 'New here? '}
              <button type="button" className="link" onClick={flip}>
                {isNew ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </>
        )}
      </div>
    </Page>
  )
}
