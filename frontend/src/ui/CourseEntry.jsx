import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { catalog } from '../lib/api'
import { sortTerms } from '../lib/schedule'
import Combobox from './Combobox'
import { Notice } from './bits'

const ANY = '*any'
const asOptions = (list) => list.map((v) => ({ value: String(v), label: String(v) }))

/** Terms for a tool, with the newest picked until the student says otherwise. */
export function TermPicker({ term, onChange, hasEvents }) {
  const [terms, setTerms] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    setError('')
    catalog
      .terms(hasEvents)
      .then((list) => {
        if (!live) return
        const sorted = sortTerms(list)
        setTerms(sorted)
        if (sorted.length && !sorted.includes(term)) onChange(sorted[0])
      })
      .catch((e) => live && setError(e.message))
    return () => {
      live = false
    }
    // Only the list itself is loaded here; `term` changes don't need a refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasEvents, attempt])

  if (error)
    return (
      <Notice
        tone="bad"
        action={
          <button type="button" className="link" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        }
      >
        {error}
      </Notice>
    )
  if (terms && !terms.length)
    return <Notice>No terms have been loaded yet. Check back once course outlines are posted.</Notice>
  return (
    <select
      aria-label="Term"
      className="inline-pick"
      value={term}
      disabled={!terms}
      onChange={(e) => onChange(e.target.value)}
    >
      {!terms && <option value={term}>{term || 'this term'}</option>}
      {terms?.map((t) => (
        <option key={t}>{t}</option>
      ))}
    </select>
  )
}

/**
 * Enter a course the way it's written everywhere else at Guelph: CIS*3750*01.
 * Typing or pasting the whole code works too.
 */
export default function CourseEntry({ term, hasEvents, needsSection = false, quiet = false, onAdd, has }) {
  const empty = { subject: '', code: '', section: '' }
  const [picked, setPicked] = useState(empty)
  const [typed, setTyped] = useState(empty)
  const [lists, setLists] = useState({ subject: [], code: [], section: [] })
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const refs = { subject: useRef(null), code: useRef(null), section: useRef(null) }
  const request = useRef(0)

  const load = async (cell, fetcher) => {
    const mine = ++request.current
    setBusy(cell)
    try {
      const list = asOptions(await fetcher())
      if (mine === request.current) setLists((l) => ({ ...l, [cell]: list }))
      return list
    } catch (e) {
      if (mine === request.current) setProblem(e.message)
      return []
    } finally {
      if (mine === request.current) setBusy('')
    }
  }

  useEffect(() => {
    setPicked(empty)
    setTyped(empty)
    setProblem('')
    setLists({ subject: [], code: [], section: [] })
    if (term) load('subject', () => catalog.subjects(term, hasEvents))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, hasEvents])

  // Render the next cell enabled, then move into it before the next keystroke,
  // so someone typing a whole code quickly never loses a character.
  const moveTo = (cell, update) => {
    flushSync(update)
    refs[cell].current?.focus()
  }

  const pickSubject = (subject, rest = '') => {
    moveTo('code', () => {
      setProblem('')
      setPicked({ subject, code: '', section: '' })
      setTyped({ subject, code: rest, section: '' })
      setLists((l) => ({ ...l, code: [], section: [] }))
    })
    return load('code', () => catalog.codes(term, subject, hasEvents))
  }

  const pickCode = (code, rest = '', subject = picked.subject) => {
    moveTo('section', () => {
      setProblem('')
      setPicked({ subject, code, section: '' })
      setTyped({ subject, code, section: rest })
      setLists((l) => ({ ...l, section: [] }))
    })
    return load('section', () => catalog.sections(term, subject, code, hasEvents))
  }

  const add = (section, { subject, code } = picked) => {
    const course = { course_type: subject, course_code: code, section: section === ANY ? '' : section }
    if (has(course)) {
      setProblem(`${subject}*${code} is already on your list.`)
      return
    }
    moveTo('subject', () => {
      onAdd(course)
      setPicked(empty)
      setTyped(empty)
      setProblem('')
      setLists((l) => ({ ...l, code: [], section: [] }))
    })
  }

  const typeSubject = (text) => {
    setProblem('')
    // "cis3750" and "cis*3750" move on to the next cell by themselves.
    const m = /^([a-z]+)[\s*]*(\d.*)?$/i.exec(text)
    const known = m && lists.subject.find((o) => o.value.toLowerCase() === m[1].toLowerCase())
    if (known && (m[2] || /[\s*]$/.test(text))) return pickSubject(known.value, m[2] ?? '')
    setPicked(empty)
    setTyped({ subject: text, code: '', section: '' })
  }

  const typeCode = (text) => {
    setProblem('')
    const m = /^(\w+)[\s*]+(\w*)$/.exec(text)
    const known = m && lists.code.find((o) => o.value.toLowerCase() === m[1].toLowerCase())
    if (known) return pickCode(known.value, m[2])
    setPicked((p) => ({ ...p, code: '', section: '' }))
    setTyped((t) => ({ ...t, code: text, section: '' }))
  }

  // The same for "cis3750" typed before the subjects had.
  useEffect(() => {
    if (picked.subject || !/\d/.test(typed.subject)) return undefined
    const timer = setTimeout(() => typeSubject(typed.subject))
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lists.subject])

  // "3750*01" typed before the codes had loaded: carry on once they arrive.
  useEffect(() => {
    if (picked.code || !/[\s*]/.test(typed.code)) return undefined
    const timer = setTimeout(() => typeCode(typed.code))
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lists.code])

  const paste = async (e) => {
    const m = /^\s*([a-z]+)[\s*-]*(\d\w*)(?:[\s*-]+(\w+))?\s*$/i.exec(e.clipboardData.getData('text'))
    if (!m) return
    e.preventDefault()
    const same = (a) => (o) => o.value.toLowerCase() === a.toLowerCase()
    const subject = lists.subject.find(same(m[1]))
    if (!subject) return setProblem(`${m[1].toUpperCase()} isn’t offered in ${term}.`)
    const code = (await pickSubject(subject.value, m[2])).find(same(m[2]))
    if (!code) return setProblem(`${subject.value}*${m[2]} isn’t listed for ${term}.`)
    await pickCode(code.value, m[3] ?? '', subject.value)
  }

  const sections = needsSection
    ? lists.section
    : lists.section.length
      ? [{ value: ANY, label: 'Any section' }, ...lists.section]
      : []

  const star = (
    <span aria-hidden="true" className="px-[0.08em] text-ink-mid">
      *
    </span>
  )

  return (
    <>
      <span role="group" aria-label="Add a course" className="whitespace-nowrap">
        <Combobox
          ref={refs.subject}
          label="Subject"
          width="3.4em"
          openOnFocus={false}
          placeholder="CIS"
          disabled={!term}
          value={typed.subject}
          committed={Boolean(picked.subject)}
          options={lists.subject}
          busy={busy === 'subject'}
          onType={typeSubject}
          onPick={(v) => pickSubject(v)}
          onPaste={paste}
        />
        {star}
        <Combobox
          ref={refs.code}
          label="Code"
          width="3.1em"
          placeholder="3750"
          value={typed.code}
          committed={Boolean(picked.code)}
          options={lists.code}
          busy={busy === 'code'}
          disabled={!picked.subject}
          onType={typeCode}
          onPick={(v) => pickCode(v)}
        />
        {star}
        <Combobox
          ref={refs.section}
          label="Section"
          width="2.9em"
          placeholder={needsSection ? '01' : 'any'}
          value={typed.section}
          options={sections}
          busy={busy === 'section'}
          disabled={!picked.code}
          onType={(section) => setTyped((t) => ({ ...t, section }))}
          onPick={(v) => add(v)}
        />
      </span>
      <span role="status" className={problem || !quiet ? `mt-1 block text-base leading-normal ${problem ? 'font-medium text-bad' : 'text-ink-mid'}` : 'sr-only'}>
        {problem ||
          (needsSection
            ? 'Type a course and pick your section to add it. You can paste a full code too.'
            : 'Type a course to add it. Leave the section on “any” to try them all.')}
      </span>
    </>
  )
}
