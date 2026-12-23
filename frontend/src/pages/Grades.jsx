import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Download } from 'lucide-react'
import { gpa } from '../lib/api'
import { useAuth } from '../lib/auth'
import { readDate } from '../lib/deadlines'
import { needed, onPace, readMark, standing, weightOf } from '../lib/grades'
import { paintFor } from '../lib/paint'
import { SAMPLE_DEADLINES } from '../lib/sample'
import { plural, saveFile, useStored } from '../lib/store'
import { Ask, Loading, Notice, Page } from '../ui/bits'
import { Roll, scrollTo } from '../ui/motion'
import CourseEntry, { TermPicker } from '../ui/CourseEntry'
import CourseList, { codeOf, fullCode } from '../ui/CourseList'
import WeightBar from '../ui/WeightBar'

const dayFormat = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' })

function Need({ target, onTarget, now }) {
  const answer = needed(Number(target) || 0, now.earned, now.left)
  const text = {
    need: `you need ${answer.need}% on what’s left.`,
    done: 'you’re already there.',
    out: `you’d need over 100%. The most you can finish with is ${answer.best}%.`,
    missed: `there’s nothing left to mark. You finished with ${answer.best}%.`,
  }[answer.kind]
  return (
    <p>
      To finish with{' '}
      <input
        type="number"
        inputMode="numeric"
        min="0"
        max="100"
        aria-label="Target grade"
        value={target}
        onChange={(e) => onTarget(e.target.value.slice(0, 3))}
        className="plain-number h-9 w-12 rounded border border-line-strong bg-white text-center font-semibold hover:border-navy"
      />
      %, <b>{text}</b>
    </p>
  )
}

function Standing({ now }) {
  if (!now.marked) return <p>Fill in the marks you have. Leave the rest blank.</p>
  return (
    <p>
      <b><Roll>{now.average}</Roll>% average</b> on the {now.marked}% that’s been marked, which puts{' '}
      {now.earned} points in the bank.
    </p>
  )
}

function Course({ course, events, error, onRetry, marks, target, paint, onMark, onTarget }) {
  const colors = paint(codeOf(course))
  const now = events && standing(events, marks)
  return (
    <section aria-label={fullCode(course)} className="rise">
      <h2 className="display mb-4 text-3xl" translate="no">
        {fullCode(course)}
      </h2>
      {error && (
        <Notice tone="bad" action={<button type="button" className="link" onClick={onRetry}>Try again</button>}>
          {error}
        </Notice>
      )}
      {!events && !error && <Loading className="py-6">Reading the outline…</Loading>}
      {events && !events.length && (
        <p className="text-ink-mid">This section’s outline hasn’t been added yet, so there’s nothing to mark.</p>
      )}
      {events?.length > 0 && (
        <>
          <WeightBar course={codeOf(course)} events={events} marks={marks} colors={colors} onMark={onMark} />
          <div className="mb-8 mt-5 space-y-2 text-lg">
            <Standing now={now} />
            <Need target={target} onTarget={onTarget} now={now} />
          </div>
          <table className="w-full">
            <thead className="text-left text-sm text-ink-mid">
              <tr>
                <th scope="col" className="py-2 font-medium">Assessment</th>
                <th scope="col" className="hidden py-2 font-medium sm:table-cell">Due</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Worth</th>
                <th scope="col" className="w-28 py-2 text-right font-medium">Your mark</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => {
                const date = readDate(e.event_date)
                const value = marks[e.id] ?? ''
                const invalid = value !== '' && readMark(value) === null
                return (
                  <tr key={e.id} className="border-t border-line">
                    <td className="py-1.5 pr-3 font-medium [overflow-wrap:anywhere]">{e.event_type}</td>
                    <td className="hidden py-1.5 text-ink-mid sm:table-cell">{date ? dayFormat.format(date) : ''}</td>
                    <td className="py-1.5 pr-4 text-right">{weightOf(e.weightage) === null ? '?' : `${weightOf(e.weightage)}%`}</td>
                    <td className="py-1.5">
                      <span className="flex items-center justify-end gap-1.5">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.1"
                          aria-label={`Mark for ${e.event_type}, percent`}
                          aria-invalid={invalid || undefined}
                          value={value}
                          onChange={(ev) => onMark(e.id, ev.target.value)}
                          className={`plain-number h-10 w-16 rounded border bg-white px-1 text-center font-semibold ${
                            invalid ? 'border-bad' : value === '' ? 'border-line-strong hover:border-navy' : 'border-line hover:border-line-strong'
                          }`}
                        />
                        <span className="text-ink-mid">%</span>
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}

const SAMPLE = SAMPLE_DEADLINES['CIS*2500*02']

/** Nothing added yet, so here's one to play with. */
function Example() {
  const [marks, setMarks] = useState({ 1: '82', 2: '74', 3: '68' })
  const [target, setTarget] = useState('80')
  const now = standing(SAMPLE, marks)
  return (
    <section aria-label="Example">
      <WeightBar
        course="CIS*2500"
        events={SAMPLE}
        marks={marks}
        colors={paintFor(['CIS*2500'])('CIS*2500')}
        onMark={(id, value) => setMarks((m) => ({ ...m, [id]: value }))}
      />
      <div className="mt-5 space-y-2 text-lg">
        <Standing now={now} />
        <Need target={target} onTarget={setTarget} now={now} />
      </div>
      <p className="mt-6 max-w-prose text-ink-mid">
        An example course, until yours is here. Each piece is as wide as it’s worth and as full as
        its mark<span className="hidden md:inline">, so drag one up or down</span>. Add your own and
        you’ll see where you stand and what you need on the rest.
      </p>
    </section>
  )
}

function Results({ results, stale, unmarked, pace }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const best = results.best_combination
  const combos = [...(results.combinations ?? [])].sort(
    (a, b) => b.overall_gpa - a.overall_gpa || b.overall_final_percentage - a.overall_final_percentage,
  )
  const byCourse = Object.entries(
    (results.individual_schemes ?? []).reduce((all, s) => {
      ;(all[s.course] ??= []).push(s)
      return all
    }, {}),
  ).filter(([, schemes]) => schemes.length > 1)

  const download = async () => {
    setSaving(true)
    setError('')
    try {
      saveFile(await gpa.exportExcel(), 'ugflow-gpa.xlsx')
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rise">
      <div className="border-b border-line pb-6">
        <h2 className="font-medium">{unmarked ? 'GPA if the rest goes like it has so far' : 'GPA this term'}</h2>
        <p className="display mt-2 text-[clamp(5rem,9vw,8rem)] leading-none [letter-spacing:-0.05em]">
          <Roll>{(unmarked && pace !== null ? pace : best.overall_gpa).toFixed(2)}</Roll>
        </p>
        <p className="mt-3">
          {unmarked
            ? `Counting everything left as a zero, you’d have ${best.overall_gpa.toFixed(2)} (${best.overall_final_percentage}%).`
            : `${best.overall_final_percentage}% overall, ${results.total_credit} credits`}
        </p>
      </div>
      {stale && <Notice className="mt-4">You’ve changed something since. Calculate again to update this.</Notice>}
      <table className="w-full">
        <caption className={unmarked ? 'pt-4 text-left text-sm text-ink-mid' : 'sr-only'}>
          {unmarked ? 'Earned so far, out of the whole course' : 'Result for each course'}
        </caption>
        <tbody>
          {best.per_course.map((c) => (
            <tr key={c.course} className="border-b border-line">
              <th scope="row" className="py-3 text-left">
                <span translate="no">{c.course}</span>
                {c.scheme_name !== 'Default' && (
                  <span className="block text-sm font-normal text-ink-mid">using {c.scheme_name}</span>
                )}
              </th>
              <td className="py-3 text-right text-ink-mid">{c.final_percentage}%</td>
              {!unmarked && (
                <td className="w-16 py-3 text-right text-lg font-semibold">{c.letter_grade}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {combos.length > 1 && (
        <details className="group border-b border-line py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
            Picked from {combos.length} grading scheme combinations
            <ChevronDown size={18} aria-hidden="true" className="transition-transform duration-300 group-open:rotate-180" />
          </summary>
          <ol className="mt-3 space-y-3 text-sm">
            {combos.slice(0, 20).map((c) => (
              <li key={c.scheme_id} className="flex justify-between gap-4">
                <span>
                  {c.schemes_used.map((s) => (
                    <span key={s} className="block">
                      {s}
                    </span>
                  ))}
                </span>
                <span className="whitespace-nowrap text-right">
                  <b>{c.overall_gpa.toFixed(2)}</b>
                  <span className="block text-ink-mid">{c.overall_final_percentage}%</span>
                </span>
              </li>
            ))}
            {combos.length > 20 && <li className="text-ink-mid">The full list is in the Excel file.</li>}
          </ol>
          {byCourse.map(([course, schemes]) => (
            <div key={course} className="mt-5 text-sm">
              <h3 className="font-semibold" translate="no">{course}</h3>
              {schemes.map((s) => (
                <p key={s.scheme_id} className="mt-2">
                  <b>{s.scheme_name}</b>: {s.final_percentage}% ({s.letter_grade})
                  <span className="block text-ink-mid">
                    {Object.entries(s.weightages)
                      .map(([name, w]) => `${name} ${Number.parseFloat(w)}%`)
                      .join(', ')}
                  </span>
                </p>
              ))}
            </div>
          ))}
        </details>
      )}
      <div className="pt-5">
        <button type="button" className="btn-line w-full" disabled={saving || stale} onClick={download}>
          <Download size={18} aria-hidden="true" />
          {saving ? 'Saving…' : 'Download as Excel'}
        </button>
        {error && <p role="alert" className="mt-3 text-sm font-medium text-bad">{error}</p>}
      </div>
    </div>
  )
}

/** Saved server progress -> the shape this page keeps. */
function fromSaved(data) {
  const courses = data.courses.map((c) => ({
    course_type: c.course_type,
    course_code: c.course_code,
    section: c.section_number,
  }))
  const marks = {}
  data.courses.forEach((c) =>
    c.assessments?.forEach((a) => {
      if (a.event_id !== null && a.achieved !== null) marks[a.event_id] = String(a.achieved)
    }),
  )
  return { term: data.offered_term, courses, marks }
}

export default function Grades() {
  const { user } = useAuth()
  const [draft, setDraft] = useStored('ugflow.grades', { term: '', terms: {}, marks: {}, targets: {} })
  const { term, marks, targets } = draft
  const courses = useMemo(() => draft.terms[term] ?? [], [draft.terms, term])
  const [outlines, setOutlines] = useState({})
  const [results, setResults] = useState(null)
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const panel = useRef(null)
  const edits = useRef(0)
  const isEmpty = useRef(!Object.values(draft.terms).some((c) => c.length))

  const edit = (change) => {
    edits.current += 1
    setStale(true)
    setError('')
    setDraft((d) => ({ ...d, ...change(d) }))
  }
  const setCourses = (list) => edit((d) => ({ terms: { ...d.terms, [term]: list } }))

  // Signed in on a fresh browser: bring back the last calculation.
  useEffect(() => {
    if (!user || !isEmpty.current) return
    gpa
      .saved()
      .then((data) => {
        if (!data.courses?.length) return
        const saved = fromSaved(data)
        isEmpty.current = false
        setDraft((d) => ({
          ...d,
          term: saved.term,
          terms: { ...d.terms, [saved.term]: saved.courses },
          marks: { ...saved.marks, ...d.marks },
        }))
        if (data.best_combination?.per_course) setResults({ term: saved.term, data })
      })
      .catch(() => {})
  }, [user, setDraft])

  const loadOutline = (course) => {
    const key = `${term} ${fullCode(course)}`
    setOutlines((o) => ({ ...o, [key]: {} }))
    gpa
      .events(term, course)
      .then((events) => setOutlines((o) => ({ ...o, [key]: { events } })))
      .catch((e) => setOutlines((o) => ({ ...o, [key]: { error: e.message } })))
  }
  useEffect(() => {
    courses.forEach((c) => {
      if (!outlines[`${term} ${fullCode(c)}`]) loadOutline(c)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses, term])

  const paint = useMemo(() => paintFor(courses.map(codeOf)), [courses])
  const outline = (c) => outlines[`${term} ${fullCode(c)}`] ?? {}
  const loaded = courses.every((c) => outline(c).events)
  const unmarked = courses.some((c) => outline(c).events && standing(outline(c).events, marks).left > 0)
  const shown = results?.term === term && courses.length ? results.data : null
  const pace = onPace(
    courses.map((c) => ({
      exact: standing(outline(c).events ?? [], marks).exact,
      credits: shown?.best_combination.per_course.find((p) => p.course === fullCode(c))?.credits ?? 0.5,
    })),
  )

  const calculate = async () => {
    setBusy(true)
    setError('')
    const asOf = edits.current
    try {
      const data = await gpa.calculate({
        offered_term: term,
        courses: courses.map((c) => ({
          course_type: c.course_type,
          course_code: c.course_code,
          section_number: c.section,
          assessments: outline(c)
            .events.map((e) => ({ event_id: e.id, achieved: readMark(marks[e.id]) }))
            .filter((a) => a.achieved !== null),
        })),
      })
      setResults({ term, data })
      // Marks typed while it was working aren't in the answer.
      setStale(edits.current !== asOf)
      if (window.innerWidth < 1024) scrollTo(panel.current)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page
      title="GPA calculator"
      path="/gpa-calculator"
      description="Work out your University of Guelph GPA from the weights in your course outlines, find the grading scheme that helps you most, and see what you need on the final."
      className="tool"
      still
    >
      <h1 className="sr-only">GPA calculator</h1>
      <Ask>
        In <TermPicker term={term} hasEvents onChange={(t) => setDraft((d) => ({ ...d, term: t }))} /> I’m being
        marked in{' '}
        <CourseList courses={courses} paint={paint} onRemove={(c) => setCourses(courses.filter((x) => x !== c))} />
        <CourseEntry
          term={term}
          quiet={courses.length > 0}
          hasEvents
          needsSection
          has={(c) => courses.some((x) => codeOf(x) === codeOf(c))}
          onAdd={(c) => setCourses([...courses, c])}
        />
      </Ask>

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-20">
        {!courses.length && <Example />}
        {courses.map((c) => (
          <Course
            key={fullCode(c)}
            course={c}
            {...outline(c)}
            onRetry={() => loadOutline(c)}
            marks={marks}
            target={targets[fullCode(c)] ?? '80'}
            paint={paint}
            onMark={(id, value) => edit((d) => ({ marks: { ...d.marks, [id]: value } }))}
            onTarget={(v) => setDraft((d) => ({ ...d, targets: { ...d.targets, [fullCode(c)]: v } }))}
          />
        ))}
      </div>

      <aside ref={panel} aria-label="GPA" className="scroll-mt-20">
        <div className="space-y-4 lg:sticky lg:top-24">
          {shown && <Results results={shown} stale={stale} unmarked={unmarked} pace={pace} />}
          {(!shown || stale) && (
            <button type="button" className="btn-solid w-full text-lg" disabled={!courses.length || !loaded || busy} onClick={calculate}>
              {busy ? 'Calculating…' : shown ? 'Calculate again' : 'Calculate my GPA'}
            </button>
          )}
          {error && <Notice tone="bad">{error}</Notice>}
          <p className="text-sm text-ink-mid">
            {user
              ? `Your latest calculation is kept in your account, ${user.username}.`
              : 'Courses and marks are kept in this browser. Sign in and calculate to save them to your account.'}
            {courses.length > 0 && ` ${plural(courses.length, 'course')} in ${term}.`}
          </p>
        </div>
      </aside>
      </div>
    </Page>
  )
}
