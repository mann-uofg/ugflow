import { useEffect, useMemo, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { scheduler } from '../lib/api'
import { dayKey, daysUntil, exportable, mondayOf, readEvents, weeksOf } from '../lib/deadlines'
import { paintFor } from '../lib/paint'
import { SAMPLE_DEADLINES } from '../lib/sample'
import { plural, saveFile, useStored } from '../lib/store'
import { Ask, Loading, Notice, Page, Paint } from '../ui/bits'
import { lift } from '../ui/fly'
import { Roll, scrollTo, useSeen } from '../ui/motion'
import CourseEntry, { TermPicker } from '../ui/CourseEntry'
import CourseList, { codeOf, fullCode } from '../ui/CourseList'
import TermStrip from '../ui/TermStrip'

const dayFormat = new Intl.DateTimeFormat('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })
const rangeFormat = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' })
const monthFormat = new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric' })

const EXAMPLE = weeksOf(readEvents(SAMPLE_DEADLINES).dated)
const examplePaint = paintFor(Object.keys(SAMPLE_DEADLINES).map((k) => k.slice(0, k.lastIndexOf('*'))))

function useEvents(courses, term) {
  const [result, setResult] = useState({ raw: {}, loading: false, error: '' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!courses.length) {
      setResult({ raw: {}, loading: false, error: '' })
      return undefined
    }
    const controller = new AbortController()
    setResult((r) => ({ ...r, loading: true, error: '' }))
    scheduler
      .events(
        courses.map((c) => ({
          course_type: c.course_type,
          course_code: c.course_code,
          section_number: c.section,
          offered_term: term,
        })),
        controller.signal,
      )
      .then((raw) => setResult({ raw, loading: false, error: '' }))
      .catch((e) => {
        if (e.name !== 'AbortError') setResult((r) => ({ ...r, loading: false, error: e.message }))
      })
    return () => controller.abort()
  }, [courses, term, attempt])
  return { ...result, retry: () => setAttempt((n) => n + 1) }
}

function Item({ event, paint, showDate = true }) {
  const left = event.date ? daysUntil(event.date) : null
  return (
    <li className={`grid grid-cols-[4.75rem_minmax(0,1fr)_auto] gap-x-3 py-3 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto] ${left !== null && left < 0 ? 'text-ink-mid' : ''}`}>
      <div className="text-sm font-medium leading-snug sm:text-base">
        {showDate && dayFormat.format(event.date)}
        <span className="block text-sm font-normal text-ink-mid">{event.time}</span>
      </div>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-medium">
          <Paint block={event.course} colors={paint(event.course)}>{event.course}</Paint>
          <span className="[overflow-wrap:anywhere]">{event.name}</span>
        </p>
        {(event.location || event.description) && (
          <p className="mt-1 max-w-prose text-sm [overflow-wrap:anywhere] text-ink-mid">
            {[event.location, event.description].filter(Boolean).join('. ')}
          </p>
        )}
      </div>
      <p className="text-right font-semibold">
        {event.weight ? `${event.weight}%` : <span className="font-normal text-ink-mid">no weight</span>}
        {left !== null && left >= 0 && left <= 14 && (
          <span className="block text-sm font-medium text-blue">
            {left === 0 ? 'today' : left === 1 ? 'tomorrow' : `${left} days`}
          </span>
        )}
      </p>
    </li>
  )
}

function AgendaWeek({ week, paint }) {
  const [ref, seen] = useSeen()
  return (
    <li
      ref={ref}
      id={`week-${week.key}`}
      tabIndex={-1}
      className={`unfold grid scroll-mt-24 gap-x-10 border-t border-line py-7 outline-none lg:grid-cols-[16rem_minmax(0,1fr)] ${seen ? 'seen' : ''}`}
    >
      <div className="flex items-baseline justify-between gap-4 lg:sticky lg:top-24 lg:block lg:self-start">
        <h3 className="display text-2xl">{rangeFormat.formatRange(week.start, week.end)}</h3>
        <p className="text-ink-mid">{Math.round(week.weight * 10) / 10}% this week</p>
      </div>
      <ul className="mt-2 lg:mt-0">
        {week.items.map((e) => (
          <Item key={`${e.section}-${e.id}`} event={e} paint={paint} />
        ))}
      </ul>
    </li>
  )
}

function Agenda({ weeks, paint }) {
  return (
    <ol>
      {weeks
        .filter((w) => w.items.length)
        .map((week) => (
          <AgendaWeek key={week.key} week={week} paint={paint} />
        ))}
    </ol>
  )
}

function Months({ dated, paint }) {
  const months = useMemo(() => {
    const list = new Map()
    dated.forEach(({ date }) => {
      const month = new Date(date.getFullYear(), date.getMonth(), 1)
      list.set(dayKey(month), month)
    })
    return [...list.values()]
  }, [dated])
  const byDay = useMemo(() => {
    const map = new Map()
    dated.forEach((e) => map.set(dayKey(e.date), [...(map.get(dayKey(e.date)) ?? []), e]))
    return map
  }, [dated])
  const today = dayKey(new Date())

  return (
    <div>
      {months.map((month) => {
        const lead = (month.getDay() + 6) % 7
        const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
        return (
          <section key={dayKey(month)} className="grid gap-x-10 border-t border-line py-7 lg:grid-cols-[16rem_minmax(0,1fr)]">
            <h3 className="display mb-4 text-2xl lg:sticky lg:top-24 lg:self-start">{monthFormat.format(month)}</h3>
            <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <p key={d} aria-hidden="true" className="pb-1 text-center text-xs font-medium sm:text-sm">
                  {d}
                </p>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                <span key={`gap-${i}`} />
              ))}
              {Array.from({ length: count }, (_, i) => {
                const date = new Date(month.getFullYear(), month.getMonth(), i + 1)
                const items = byDay.get(dayKey(date)) ?? []
                return (
                  <div
                    key={i}
                    className={`min-h-[3.75rem] min-w-0 rounded-sm p-0.5 sm:min-h-[5.5rem] sm:p-1 ${
                      dayKey(date) === today ? 'bg-gold-pale' : 'bg-wash'
                    }`}
                  >
                    <p className={`px-0.5 text-xs sm:text-sm ${items.length ? 'font-semibold' : 'text-ink-mid'}`}>{i + 1}</p>
                    <ul className="space-y-0.5">
                      {items.map((e) => (
                        <li
                          key={`${e.section}-${e.id}`}
                          data-block=""
                          data-course={e.course}
                          style={paint(e.course)}
                          title={`${e.section} ${e.name}${e.time ? `, ${e.time}` : ''}${e.weight ? `, ${e.weight}%` : ''}`}
                          className="narrow rounded-sm px-1 py-0.5 text-[0.6875rem] font-medium leading-tight sm:text-xs"
                        >
                          <span className="block truncate" translate="no">
                            {e.course.split('*')[0]}
                            <span className="block sm:inline">*{e.course.split('*')[1]}</span>
                          </span>
                          <span className="block truncate font-medium max-sm:sr-only">{e.name}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Toggle({ view, onChange }) {
  return (
    <div role="group" aria-label="View" className="relative inline-grid grid-cols-2 rounded bg-wash p-1">
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-sm bg-white [transition:transform_450ms_var(--ease)]"
        style={{ transform: view === 'months' ? 'translateX(100%)' : 'none' }}
      />
      {[['weeks', 'By week'], ['months', 'Calendar']].map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={view === key}
          onClick={() => onChange(key)}
          className={`relative min-h-[2.25rem] rounded-sm px-4 text-sm font-medium transition-colors duration-300 ${view === key ? 'text-ink' : 'text-ink-mid hover:text-ink'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export default function Deadlines() {
  const [draft, setDraft] = useStored('ugflow.deadlines', { term: '', courses: [], view: 'weeks' })
  const { term, courses, view } = draft
  const { raw, loading, error, retry } = useEvents(courses, term)
  const [exporting, setExporting] = useState('')
  const [exportNote, setExportNote] = useState(null)
  const list = useRef(null)
  const patch = (next) => {
    setExportNote(null)
    setDraft((d) => ({ ...d, ...next }))
  }

  const paint = useMemo(() => paintFor(courses.map(codeOf)), [courses])
  const { dated, undated } = useMemo(() => readEvents(raw), [raw])
  const weeks = useMemo(() => weeksOf(dated), [dated])
  const next = dated.find((e) => daysUntil(e.date) >= 0)
  const silent = courses.filter((c) => raw[fullCode(c)] && !raw[fullCode(c)].length)

  const jump = (week) => {
    patch({ view: 'weeks' })
    requestAnimationFrame(() => {
      const el = document.getElementById(`week-${week.key}`)
      scrollTo(el)
      el?.focus({ preventScroll: true })
    })
  }

  const exportAll = async () => {
    const { events, sent, skipped } = exportable(raw)
    if (!sent) {
      setExportNote({ tone: 'bad', text: 'None of these have both a date and a time, so there’s nothing a calendar can use.' })
      return
    }
    setExporting(true)
    setExportNote(null)
    try {
      saveFile(await scheduler.exportIcs(events), `ugflow-${term.toLowerCase().replace(/\s+/g, '-')}.ics`)
      setExportNote({
        tone: skipped ? 'plain' : 'good',
        text: skipped
          ? `Saved ${plural(sent, 'deadline')}. ${plural(skipped, 'other')} had no date or time in the outline, so add ${skipped === 1 ? 'it' : 'those'} by hand.`
          : `Saved ${plural(sent, 'deadline')}. Open the file to add them to your calendar.`,
      })
    } catch (e) {
      setExportNote({ tone: 'bad', text: e.message })
    } finally {
      setExporting(false)
    }
  }

  return (
    <Page
      title="Deadlines"
      path="/schedule"
      description="Every assignment, lab, midterm and final for your University of Guelph sections, by week or by month. Export to Google Calendar, Apple Calendar or Outlook."
      className="tool"
      still
    >
      <h1 className="sr-only">Deadlines</h1>
      <Ask>
        In <TermPicker term={term} hasEvents onChange={(t) => patch({ term: t, courses: [] })} /> I’m in{' '}
        <CourseList courses={courses} paint={paint} onRemove={(c) => patch({ courses: courses.filter((x) => x !== c) })} />
        <CourseEntry
          term={term}
          quiet={courses.length > 0}
          hasEvents
          needsSection
          has={(c) => courses.some((x) => fullCode(x) === fullCode(c))}
          onAdd={(c) => patch({ courses: [...courses, c] })}
        />
      </Ask>

      <div className="mt-10 min-w-0 space-y-8">
        {error && (
          <Notice tone="bad" action={<button type="button" className="link" onClick={retry}>Try again</button>}>
            {error}
          </Notice>
        )}

        {!courses.length && (
          <section aria-label="Example">
            <TermStrip weeks={EXAMPLE} paint={examplePaint} />
            <p className="rise mt-6 max-w-prose text-ink-mid" style={{ '--i': 2 }}>
              An example term, until yours is here. Dates and weights come from the course outlines.
              Due dates can differ between sections, so pick the one you’re in. If your course isn’t
              listed, its outline hasn’t been added yet.
            </p>
          </section>
        )}

        {loading && !dated.length && <Loading className="py-10">Getting your deadlines…</Loading>}

        {dated.length > 0 && (
          <>
            <section aria-label="Term at a glance">
              <div className="rise mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-4" style={{ '--i': 1 }}>
                <div>
                  <h2 className="display text-3xl">
                    <Roll>{dated.length}</Roll> {dated.length === 1 ? 'deadline' : 'deadlines'}
                  </h2>
                  <p className="mt-2 text-lg text-ink-mid [overflow-wrap:anywhere]">
                    {next
                      ? `Next up: ${next.course} ${next.name}, ${dayFormat.format(next.date)}`
                      : 'All of them have passed.'}
                  </p>
                </div>
                <button type="button" className="btn-solid" disabled={exporting} onClick={exportAll}>
                  <Download size={18} aria-hidden="true" />
                  {exporting ? 'Saving…' : 'Add to my calendar'}
                </button>
              </div>
              {exportNote && (
                <Notice tone={exportNote.tone} className="mb-5">
                  {exportNote.text}
                </Notice>
              )}
              <TermStrip weeks={weeks} paint={paint} onPick={jump} thisWeek={dayKey(mondayOf(new Date()))} />
              <p className="mt-3 text-sm text-ink-mid">
                Taller means worth more. Pick a week to read what’s in it.
              </p>
            </section>
            <div ref={list} className="pt-8">
              <div className="mb-8">
                <Toggle
                  view={view}
                  onChange={(v) => {
                    if (v === view) return
                    lift(list.current)
                    patch({ view: v })
                  }}
                />
              </div>
              {view === 'months' ? <Months dated={dated} paint={paint} /> : <Agenda weeks={weeks} paint={paint} />}
            </div>
          </>
        )}

        {undated.length > 0 && (
          <section className="border-t border-line pt-7">
            <h2 className="display text-2xl">No date in the outline</h2>
            <ul className="mt-2">
              {undated.map((e) => (
                <Item key={`${e.section}-${e.id}`} event={e} paint={paint} showDate={false} />
              ))}
            </ul>
          </section>
        )}

        {!loading && silent.length > 0 && (
          <Notice>Nothing is listed for {silent.map(fullCode).join(', ')} yet.</Notice>
        )}
      </div>
    </Page>
  )
}
