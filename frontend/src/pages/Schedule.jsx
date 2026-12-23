import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { scheduler } from '../lib/api'
import { paintFor } from '../lib/paint'
import { SAMPLE_COURSES } from '../lib/sample'
import { arrange, clock, combine, courseOf, DAYS, hoursLabel, NO_FILTERS, readSchedule, SORTS } from '../lib/schedule'
import { plural, useStored } from '../lib/store'
import { Ask, Loading, Notice, Page, Paint } from '../ui/bits'
import { Roll, scrollTo } from '../ui/motion'
import CourseEntry, { TermPicker } from '../ui/CourseEntry'
import CourseList, { codeOf, fullCode } from '../ui/CourseList'
import Week, { typeName, WeekThumb } from '../ui/WeekGrid'

const BATCH = 100
const MOST = 5000 // the server stops here, without always saying so
const THUMBS = 24
const EXAMPLE = arrange(combine(SAMPLE_COURSES), { ...NO_FILTERS, sort: 'spread' })[0].blocks
const examplePaint = paintFor(SAMPLE_COURSES.map((sections) => courseOf(sections[0][0])))
const IDLE = { state: 'idle', schedules: [], capped: false, untimed: [], error: '' }

/** Pulls every page of results, handing over each batch as it lands. */
function useSearch() {
  const [result, setResult] = useState(IDLE)
  const running = useRef(null)

  const clear = useCallback(() => {
    running.current?.abort()
    setResult(IDLE)
  }, [])

  const run = useCallback(async (courses, term) => {
    running.current?.abort()
    const controller = new AbortController()
    running.current = controller
    setResult({ ...IDLE, state: 'searching' })
    const wanted = courses.map((c) => ({
      course_type: c.course_type,
      course_code: c.course_code,
      ...(c.section && { course_section: c.section }),
    }))
    const found = []
    try {
      for (let more = true; more; ) {
        const page = await scheduler.find(wanted, term, found.length, BATCH, controller.signal)
        found.push(...page.schedules.map(readSchedule))
        // Not `has_more`: it says no when fewer are left than were already sent.
        more = page.schedules.length === BATCH && found.length < MOST
        if (!found.length) break
        setResult({
          ...IDLE,
          state: more ? 'searching' : 'done',
          schedules: [...found],
          capped: page.search_limited || found.length >= MOST,
        })
      }
      if (found.length) return
      // Nothing fits. A course with no class times listed does that to any
      // search, so look for one before blaming a clash.
      const alone = await Promise.all(wanted.map((c) => scheduler.find([c], term, 0, 1, controller.signal)))
      setResult({ ...IDLE, state: 'done', untimed: courses.filter((_, i) => !alone[i].schedules.length) })
    } catch (e) {
      if (e.name === 'AbortError') return
      setResult({
        ...IDLE,
        state: found.length ? 'done' : 'failed',
        schedules: [...found],
        error: e.message,
      })
    }
  }, [])

  useEffect(() => () => running.current?.abort(), [])
  return { ...result, run, clear }
}

function Pick({ label, value, onChange, options, after }) {
  return (
    <span className="whitespace-nowrap">
      <select
        aria-label={label}
        className="inline-pick"
        data-set={String(value) !== String(options[0][0])}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
      {after}
    </span>
  )
}

/** Preferences, said the way you'd say them. */
function Wishes({ filters, set }) {
  const number = (key) => (v) => set({ [key]: Number(v) })
  const flip = (d) =>
    set({
      daysOff: filters.daysOff.includes(d)
        ? filters.daysOff.filter((x) => x !== d)
        : [...filters.daysOff, d],
    })
  return (
    <Ask className="pt-3">
      I’d like{' '}
      <span role="group" aria-label="Days to keep free" className="whitespace-nowrap">
        {DAYS.slice(0, 5).map((day, d) => (
          <button
            key={day}
            type="button"
            aria-pressed={filters.daysOff.includes(d)}
            onClick={() => flip(d)}
            className="wish mr-[0.35em] font-medium"
          >
            {day}
          </button>
        ))}
      </span>{' '}
      off, classes starting{' '}
      <Pick
        label="Start after"
        value={filters.notBefore}
        onChange={number('notBefore')}
        options={[[0, 'any time'], [540, 'after 9 am'], [600, 'after 10 am'], [660, 'after 11 am'], [720, 'after noon'], [1020, 'after 5 pm']]}
      />{' '}
      and done{' '}
      <Pick
        label="Done by"
        value={filters.doneBy}
        after=","
        onChange={number('doneBy')}
        options={[[0, 'whenever'], [720, 'by noon'], [900, 'by 3 pm'], [1050, 'by 5:30 pm'], [1200, 'by 8 pm']]}
      />{' '}
      on campus{' '}
      <Pick
        label="Days on campus"
        value={filters.maxDays}
        after=","
        onChange={number('maxDays')}
        options={[[0, 'any number of days'], [2, '2 days at most'], [3, '3 days at most'], [4, '4 days at most']]}
      />{' '}
      with{' '}
      <Pick
        label="Average break"
        value={filters.minBreak}
        after="."
        onChange={number('minBreak')}
        options={[[0, 'any breaks'], [30, 'breaks of 30+ min'], [60, 'breaks of 1+ hour'], [120, 'breaks of 2+ hours']]}
      />{' '}
      Show me the{' '}
      <Pick
        label="Show first"
        value={filters.sort}
        onChange={(sort) => set({ sort })}
        options={Object.entries(SORTS).map(([key, [text]]) => [key, text[0].toLowerCase() + text.slice(1)])}
      />{' '}
      first.
    </Ask>
  )
}

function Sections({ schedule, paint }) {
  const [copied, setCopied] = useState('')
  useEffect(() => setCopied(''), [schedule.id])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(schedule.sections.join('\n'))
      setCopied('Copied')
    } catch {
      setCopied('Couldn’t copy. Select the codes instead.')
    }
  }
  const extra = [...schedule.exams, ...schedule.unscheduled]
  return (
    <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-4">
          <h3 className="text-lg font-semibold">Sections to register for</h3>
          <button type="button" className="link text-sm" onClick={copy}>
            Copy codes
          </button>
          <span role="status" className="text-sm text-ink-mid">
            {copied}
          </span>
        </div>
        <ul className="flex flex-wrap gap-2">
          {schedule.sections.map((s) => (
            <li key={s}>
              <Paint colors={paint(s.split('*').slice(0, 2).join('*'))} className="text-base">
                {s}
              </Paint>
            </li>
          ))}
        </ul>
      </div>
      {extra.length > 0 && (
        <div>
          <h3 className="mb-3 text-lg font-semibold">Not in the weekly grid</h3>
          <ul className="space-y-1.5 text-sm">
            {extra.map((e, i) => (
              <li key={i}>
                <span className="font-medium" translate="no">
                  {e.section}
                </span>{' '}
                {/exam/i.test(e.event_type) ? 'Exam' : typeName(e.event_type)}
                {[e.days, e.times, e.location].filter(Boolean).map((x) => `, ${x}`)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function Schedule() {
  const [draft, setDraft] = useStored('ugflow.schedule', { term: '', courses: [], filters: NO_FILTERS })
  const { term, courses } = draft
  const filters = { ...NO_FILTERS, ...draft.filters }
  const search = useSearch()
  const [currentId, setCurrentId] = useState(null)
  const [shown, setShown] = useState(THUMBS)
  const results = useRef(null)
  const wishes = useRef(null)

  const patch = (next) => setDraft((d) => ({ ...d, ...next }))
  const setCourses = (list) => {
    search.clear()
    patch({ courses: list })
  }
  const setFilters = (next) => {
    setCurrentId(null)
    setShown(THUMBS)
    patch({ filters: { ...filters, ...next } })
  }

  const paint = useMemo(() => paintFor(courses.map(codeOf)), [courses])
  const visible = useMemo(
    () => arrange(search.schedules, filters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [search.schedules, draft.filters],
  )
  // Follow the schedule, not its position: more results can arrive while reading.
  const index = Math.max(0, visible.findIndex((s) => s.id === currentId))
  const schedule = visible[index]

  const go = useCallback(
    (step) => {
      const next = visible[(index + step + visible.length) % visible.length]
      if (next) setCurrentId(next.id)
    },
    [visible, index],
  )

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest('input, select, textarea, dialog') || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const find = () => {
    setCurrentId(null)
    setShown(THUMBS)
    search.run(courses, term)
  }

  const { state, schedules } = search
  const stats = schedule?.stats

  // Bring the answer up once there is one. A phone has no room for the
  // preferences as well, so it goes straight to the week.
  const answered = schedules.length > 0 || state === 'done' || state === 'failed'
  useEffect(() => {
    if (answered) scrollTo((window.innerWidth < 1024 ? results : wishes).current)
  }, [answered])

  return (
    <Page
      title="Schedule builder"
      path="/conflict-free-schedule"
      description="Add your University of Guelph courses and see every combination of sections that doesn’t clash. Filter by days off, start time and breaks."
      className="tool"
      still
    >
      <h1 className="sr-only">Schedule builder</h1>
      <Ask>
        In{' '}
        <TermPicker
          term={term}
          hasEvents={false}
          onChange={(t) => {
            search.clear()
            patch({ term: t, courses: [] })
          }}
        />{' '}
        I’m taking{' '}
        <CourseList
          courses={courses}
          paint={paint}
          onRemove={(c) => setCourses(courses.filter((x) => x !== c))}
        />
        <CourseEntry
          term={term}
          quiet={courses.length > 0}
          hasEvents={false}
          has={(c) => courses.some((x) => codeOf(x) === codeOf(c))}
          onAdd={(c) => setCourses([...courses, c])}
        />
      </Ask>

      <div ref={wishes} className="scroll-mt-20">
        {schedules.length > 0 && <Wishes filters={filters} set={setFilters} />}
      </div>

      <section ref={results} aria-label="Results" className="mt-10 min-w-0 scroll-mt-20 space-y-6">
        {search.error && (
          <Notice
            tone="bad"
            action={
              <button type="button" className="link" onClick={find}>
                Try again
              </button>
            }
          >
            {search.error}
            {schedules.length > 0 && ' Showing what was found before that.'}
          </Notice>
        )}

        {state === 'idle' && (
          <>
            <div className="rise flex flex-wrap items-center gap-x-6 gap-y-3" style={{ '--i': 1 }}>
              {courses.length > 0 && (
                <button type="button" className="btn-solid px-7 text-lg" onClick={find}>
                  Find schedules
                </button>
              )}
              <p className="text-ink-mid">
                {courses.length ? 'Below is still the example.' : 'An example week, until yours is here.'}
              </p>
            </div>
            <Week blocks={EXAMPLE} paint={examplePaint} example />
          </>
        )}

        {state === 'searching' && !schedules.length && (
          <Loading className="py-10">Trying section combinations…</Loading>
        )}

        {state === 'done' && !schedules.length && !search.error && (
          <div className="rise py-4">
            {search.untimed.length ? (
              <>
                <h2 className="display text-3xl">No class times to work with</h2>
                <p className="mt-2 max-w-prose text-ink-mid">
                  {search.untimed.map(fullCode).join(' and ')} {search.untimed.length === 1 ? 'has' : 'have'} no
                  class times listed for {term}, which is common for online courses. Take{' '}
                  {search.untimed.length === 1 ? 'it' : 'them'} off the list to see how the rest fit together.
                </p>
              </>
            ) : (
              <>
                <h2 className="display text-3xl">These courses can’t all fit</h2>
                <p className="mt-2 max-w-prose text-ink-mid">
                  Every combination has a clash, counting exam times as well as classes.{' '}
                  {courses.some((c) => c.section)
                    ? 'Try setting your pinned sections back to “any”, or swap a course out.'
                    : 'Try swapping a course out.'}
                </p>
              </>
            )}
          </div>
        )}

        {schedules.length > 0 && !visible.length && (
          <div className="rise py-4">
            <h2 className="display text-3xl">Nothing matches all of that</h2>
            <p className="mb-5 mt-2 max-w-prose text-ink-mid">
              {plural(schedules.length, 'schedule')} work without your preferences. Loosen one of them
              to bring some back.
            </p>
            <button type="button" className="btn-line" onClick={() => setFilters(NO_FILTERS)}>
              Clear preferences
            </button>
          </div>
        )}

        {schedule && (
          <>
            <div>
              <div className="rise mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="display text-3xl">
                    Schedule <Roll>{(index + 1).toLocaleString('en-CA')}</Roll>{' '}
                    <span className="font-normal text-ink-mid">of <Roll>{visible.length.toLocaleString('en-CA')}</Roll></span>
                  </h2>
                  <p className="mt-1 text-ink-mid">
                    {stats.days.length === 0
                      ? 'No weekly meetings'
                      : [
                          plural(stats.days.length, 'day'),
                          `${clock(stats.start)} to ${clock(stats.end)}`,
                          stats.gap ? `${hoursLabel(stats.gap)} between classes a week` : 'no gaps between classes',
                        ].join(', ')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-line px-3" aria-label="Previous schedule" disabled={visible.length < 2} onClick={() => go(-1)}>
                    <ChevronLeft aria-hidden="true" />
                  </button>
                  <button type="button" className="btn-line px-3" aria-label="Next schedule" disabled={visible.length < 2} onClick={() => go(1)}>
                    <ChevronRight aria-hidden="true" />
                  </button>
                </div>
              </div>
              <Week
                blocks={schedule.blocks}
                paint={paint}
                dim={filters.daysOff}
                notBefore={filters.notBefore}
                doneBy={filters.doneBy}
              />
              <div className="mt-10">
                <Sections schedule={schedule} paint={paint} />
              </div>
            </div>

            {state === 'searching' && (
              <Loading>{schedules.length.toLocaleString('en-CA')} so far, still looking…</Loading>
            )}
            {search.capped && state === 'done' && (
              <Notice>
                That’s a lot of combinations, so only the first 5,000 were checked. Pin a section you
                know you want to search the rest.
              </Notice>
            )}

            {visible.length > 1 && (
              <div>
                <h2 className="display mb-5 mt-16 text-2xl">Compare</h2>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
                  {visible.slice(0, shown).map((s, i) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        aria-current={s === schedule ? 'true' : undefined}
                        aria-label={`Schedule ${i + 1}: ${plural(s.stats.days.length, 'day')}${s.stats.days.length ? `, ${clock(s.stats.start)} to ${clock(s.stats.end)}` : ''}`}
                        onClick={() => {
                          setCurrentId(s.id)
                          scrollTo(results.current)
                        }}
                        className="thumb-lift group w-full text-left"
                      >
                        <WeekThumb blocks={s.blocks} paint={paint} />
                        <span className={`mt-2 flex justify-between border-t-2 pt-1.5 text-sm transition-colors duration-300 ${s === schedule ? 'border-gold' : 'border-transparent group-hover:border-line'}`}>
                          <b>{i + 1}</b>
                          <span className="text-ink-mid">{plural(s.stats.days.length, 'day')}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {visible.length > shown && (
                  <button type="button" className="btn-line mt-4" onClick={() => setShown((n) => n + THUMBS * 2)}>
                    Show more
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </Page>
  )
}
