import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { account } from '../lib/api'
import { Page } from '../ui/bits'
import Glyph from '../ui/Glyph'
import Resend from '../ui/Resend'

/** Says "confirmed" only once the server has said so. Without a token, offers a new link. */
export default function Verify() {
  const { token } = useParams()
  const [result, setResult] = useState({ state: token ? 'checking' : 'none' })

  useEffect(() => {
    if (!token) return undefined
    let live = true
    setResult({ state: 'checking' })
    account
      .verify(token)
      .then(() => live && setResult({ state: 'done' }))
      .catch((e) => {
        if (!live) return
        // An unknown token makes the server answer with a crash page rather
        // than a reason, so only repeat its words when it gave some.
        const known = e.status === 0 || e.status === 400
        setResult({
          state: 'failed',
          text: known ? e.message : 'It may be incomplete, or a newer one has replaced it.',
        })
      })
    return () => {
      live = false
    }
  }, [token])

  const { state } = result
  const title = { checking: 'Confirming your email', done: 'You’re confirmed', failed: 'That link didn’t work', none: 'Confirm your email' }[state]
  return (
    <Page
      title={title}
      still
      className="mx-auto grid max-w-page items-center gap-x-20 gap-y-10 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-[1fr_24rem]"
    >
      <div>
        <Glyph
          of={{ checking: 'star', done: 'tick', failed: 'cross', none: 'envelope' }[state]}
          className="w-40 sm:w-64 lg:w-[20rem]"
        />
        <h1 key={title} className="rise display mt-10 text-4xl">{title}</h1>
        <div className="mt-5 max-w-[34rem] text-lg text-ink-mid">
          {state === 'checking' && <p role="status">One second…</p>}
          {state === 'done' && (
            <>
              <p>Your account is ready.</p>
              <Link to="/auth?from=/coop-forum" className="btn-solid mt-7 text-base">
                Sign in
              </Link>
            </>
          )}
          {state === 'failed' && <p>{result.text} Links last 24 hours.</p>}
          {state === 'none' && (
            <p>
              Your account starts working once you open the link we emailed you. If it’s been more
              than 24 hours, or it never came, get a new one.
            </p>
          )}
        </div>
      </div>
      {(state === 'failed' || state === 'none') && (
        <div className="rise" style={{ '--i': 2 }}>
          <Resend />
        </div>
      )}
    </Page>
  )
}
