import { useState } from 'react'
import { account } from '../lib/api'
import { Field, Notice } from './bits'

export default function Resend({ start = '' }) {
  const [email, setEmail] = useState(start)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const send = async (e) => {
    e.preventDefault()
    setBusy(true)
    setResult(null)
    try {
      const data = await account.resend(email.trim().toLowerCase())
      setResult({ tone: 'good', text: data?.message ?? 'Sent. Give it a minute, and check your junk folder.' })
    } catch (err) {
      setResult({ tone: 'bad', text: err.message })
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={send} className="space-y-4">
      <Field label="Guelph email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <button type="submit" className="btn-line w-full" disabled={busy}>
        {busy ? 'Sending…' : 'Send a new link'}
      </button>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
    </form>
  )
}
