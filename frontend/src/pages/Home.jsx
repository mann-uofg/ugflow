import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { readEvents, weeksOf } from '../lib/deadlines'
import { deal } from '../lib/flow'
import { needed } from '../lib/grades'
import { paintFor } from '../lib/paint'
import { SAMPLE_COURSES, SAMPLE_DEADLINES } from '../lib/sample'
import { arrange, clock, combine, courseOf, DAYS, NO_FILTERS } from '../lib/schedule'
import { Page } from '../ui/bits'
import Flow from '../ui/Flow'
import { calm, Roll } from '../ui/motion'

const COURSES = SAMPLE_COURSES.map((sections) => courseOf(sections[0][0]))
const paint = paintFor(COURSES)
const EVERY = combine(SAMPLE_COURSES)
const HOURS = [8 * 60, 20.5 * 60]

const WEEKS = weeksOf(readEvents(SAMPLE_DEADLINES).dated)
const HEAVIEST = Math.max(...WEEKS.map((w) => w.weight))
const BLOCKS = WEEKS.flatMap((w, week) =>
  w.items.map((e) => ({ id: e.id, course: e.course, name: e.name, weight: e.weight, final: /final/i.test(e.name), week })),
)
const FINALS = Object.fromEntries(BLOCKS.filter((b) => b.final).map((b) => [b.course, b.weight]))
const shortDate = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' })

const WISHES = ['friday', 'morning', 'evening']

function Wish({ on, onClick, after, children }) {
  return (
    <span className="whitespace-nowrap">
      <button type="button" aria-pressed={on} onClick={onClick} className="wish">
        {children}
      </button>
      {after}
    </span>
  )
}

/** Turns the wishes on one at a time, once, unless you get there first. */
function useWishes() {
  const [wish, setWish] = useState(() => ({ friday: calm(), morning: false, evening: false }))
  const touched = useRef(calm())
  useEffect(() => {
    let timers = []
    const play = () => {
      if (document.hidden || touched.current || timers.length) return
      timers = WISHES.map((key, i) =>
        setTimeout(() => !touched.current && setWish((w) => ({ ...w, [key]: true })), 3000 + i * 1900),
      )
    }
    // Waits for a drawn frame, so nothing plays to an unopened tab.
    const first = requestAnimationFrame(play)
    document.addEventListener('visibilitychange', play)
    return () => {
      cancelAnimationFrame(first)
      timers.forEach(clearTimeout)
      document.removeEventListener('visibilitychange', play)
    }
  }, [])
  const flip = (key) => () => {
    touched.current = true
    setWish((w) => ({ ...w, [key]: !w[key] }))
  }
  return [wish, flip, touched]
}

function Hero({ wish, flip, fitting, onNext, plot }) {
  const hours = []
  for (let m = HOURS[0]; m <= HOURS[1]; m += 60) hours.push(m)
  const at = (m) => `${((m - HOURS[0]) / (HOURS[1] - HOURS[0])) * 100}%`
  return (
    <section className="mx-auto max-w-page px-4 pb-24 pt-10 sm:px-6 sm:pt-14 lg:pb-32">
      <h1 className="rise display text-5xl [text-wrap:wrap]">
        A week with <Wish on={wish.friday} onClick={flip('friday')} after=",">no Fridays</Wish>{' '}
        <Wish on={wish.morning} onClick={flip('morning')}>nothing before 10</Wish> and{' '}
        <Wish on={wish.evening} onClick={flip('evening')} after=".">home by 5:30</Wish>
      </h1>
      <div className="rise mt-7 flex flex-wrap items-center justify-between gap-x-12 gap-y-5" style={{ '--i': 2 }}>
        <p className="max-w-[34rem] text-lg text-ink-mid">
          Give ugflow your Guelph courses and it finds the sections that don’t clash. Free, no
          account needed.
        </p>
        <Link to="/conflict-free-schedule" className="btn-solid">
          Build my schedule
        </Link>
      </div>

      <div className="mt-12 grid grid-cols-[2.25rem_1fr] sm:mt-14 sm:grid-cols-[3.5rem_1fr]">
        <div />
        <div aria-hidden="true" className="relative h-6 text-xs text-ink-mid">
          {hours.map((m, i) => (
            <span key={m} className={`absolute -translate-x-1/2 ${i % 2 ? 'hidden sm:inline' : ''}`} style={{ left: at(m) }}>
              {(m / 60) % 12 || 12}
            </span>
          ))}
        </div>
        <div aria-hidden="true" className="grid h-[17.5rem] grid-rows-5 sm:h-[20rem]">
          {DAYS.slice(0, 5).map((d, i) => (
            <span key={d} className={`flex items-center text-sm font-medium transition-opacity duration-500 ${i === 4 && wish.friday ? 'opacity-40' : ''}`}>
              {d}
            </span>
          ))}
        </div>
        <div ref={plot} className="relative">
          <span aria-hidden="true" className="shade" data-on={wish.morning} style={{ left: 0, width: at(600), transformOrigin: 'left' }} />
          <span aria-hidden="true" className="shade" data-on={wish.evening} style={{ left: at(1050), right: 0, transformOrigin: 'right' }} />
          <span aria-hidden="true" className="shade" data-on={wish.friday} style={{ inset: '80% 0 0', transformOrigin: 'left' }} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} aria-hidden="true" className="absolute inset-x-0 h-px bg-line" style={{ top: `${i * 20}%` }} />
          ))}
          <ul className="sr-only">
            {fitting[0]?.blocks.map((b) => (
              <li key={b.id}>
                {b.course}, {DAYS[b.day]}, {clock(b.start)} to {clock(b.end)}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-4 pl-9 sm:pl-14">
        <p role="status">
          <Roll>{fitting.length}</Roll> of {EVERY.length} sample weeks {fitting.length === 1 ? 'fits' : 'fit'}
        </p>
        <button type="button" className="link" onClick={onNext}>
          Show another
        </button>
      </div>
    </section>
  )
}

function Term({ plot }) {
  return (
    <section className="mx-auto max-w-page px-4 py-24 sm:px-6 lg:py-32">
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
        <h2 className="display max-w-[14ch] text-4xl">Those four courses, as a term</h2>
        <p className="max-w-[28rem] text-lg text-ink-mid">
          Every deadline from your outlines, as tall as it is heavy. October 20 is the week to
          watch, and you can see it in September.{' '}
          <Link to="/schedule" className="link text-ink">
            Get my deadlines
          </Link>
        </p>
      </div>
      <div className="mt-20">
        <div ref={plot} className="relative h-64 border-b border-line-strong sm:h-80">
          <ol className="grid h-full" style={{ gridTemplateColumns: `repeat(${WEEKS.length}, 1fr)` }}>
            {WEEKS.map((w) => (
              <li key={w.key} className="relative">
                <span className="sr-only">
                  Week of {shortDate.format(w.start)}: {w.weight ? `${w.weight}% due` : 'nothing due'}
                </span>
                {w.weight > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 pb-1.5 text-center text-xs text-ink-mid sm:text-sm"
                    style={{ bottom: `${(w.weight / HEAVIEST) * 100}%` }}
                  >
                    {w.weight}
                    <span className="hidden sm:inline">%</span>
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
        <div aria-hidden="true" className="narrow mt-2 grid text-xs text-ink-mid sm:text-sm" style={{ gridTemplateColumns: `repeat(${WEEKS.length}, 1fr)` }}>
          {WEEKS.map((w, i) => (
            <span key={w.key} className={`whitespace-nowrap text-center ${i % 3 ? 'invisible sm:visible' : ''}`}>
              {shortDate.format(w.start)}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

function Blank({ label, value, onChange, after }) {
  return (
    <span className="whitespace-nowrap">
      <input
        type="number"
        inputMode="numeric"
        min="0"
        max="100"
        aria-label={label}
        className="blank hover:bg-wash"
        style={{ width: `${Math.max(1, value.length) + 0.1}ch` }}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 3))}
        onFocus={(e) => e.target.select()}
      />
      %{after}
    </span>
  )
}

const VERDICT = { done: 'Already there', out: 'Out of reach', missed: 'Out of reach' }

function Finals({ have, setHave, target, setTarget, answers, plot }) {
  return (
    <section className="mx-auto max-w-page px-4 py-24 sm:px-6 lg:py-32">
      <h2 className="sr-only">What do I need on the finals?</h2>
      <p className="display max-w-[20ch] text-4xl">
        With <Blank label="Your average so far" value={have} onChange={setHave} /> going in, a final
        mark of <Blank label="The mark you want" value={target} onChange={setTarget} /> takes this much
      </p>
      <div className="mt-14 grid grid-cols-[1fr_4.5rem] gap-x-3 sm:grid-cols-[7rem_1fr_9rem] sm:gap-x-5">
        <div aria-hidden="true" className="narrow hidden h-[21rem] grid-rows-4 sm:grid">
          {COURSES.map((c) => (
            <span key={c} className="flex items-center font-medium" translate="no">
              {c}
            </span>
          ))}
        </div>
        <div ref={plot} className="h-[17rem] sm:h-[21rem]" />
        <dl className="grid h-[17rem] grid-rows-4 sm:h-[21rem]">
          {COURSES.map((c) => (
            <div key={c} className="flex flex-col justify-center">
              <dt className="sr-only">{c} final exam</dt>
              <dd className={answers[c].kind === 'need' ? 'display text-2xl' : 'text-sm font-medium leading-tight sm:text-base'}>
                {answers[c].kind === 'need' ? (
                  <>
                    <Roll>{Math.ceil(answers[c].need)}</Roll>%
                  </>
                ) : (
                  VERDICT[answers[c].kind]
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-10 max-w-[36rem] text-lg text-ink-mid">
        The same blocks again, now sliced by weight. The dark part of each final is the mark you
        need on it.{' '}
        <Link to="/gpa-calculator" className="link text-ink">
          Work out my GPA
        </Link>
      </p>
    </section>
  )
}

function Coop({ lineA, lineB }) {
  return (
    <section className="mx-auto max-w-page px-4 pb-16 pt-24 sm:px-6 lg:pt-32">
      <h2 className="display max-w-[19ch] text-5xl [text-wrap:wrap]">
        I did my co-op at{' '}
        <span ref={lineA} role="img" aria-label="blank" className="inline-block h-[0.95em] w-[3.2em] align-baseline" /> and nobody
        told me <span ref={lineB} role="img" aria-label="blank" className="inline-block h-[0.95em] w-[4.6em] align-baseline" />.
      </h2>
      <div className="mt-12 grid gap-x-16 gap-y-14 lg:grid-cols-2">
        <div>
          <p className="max-w-[32rem] text-lg text-ink-mid">
            The co-op forum is where Guelph students finish that sentence: the interviews, the pay
            talk, the managers, the towns. Anyone with a @uoguelph.ca address can read and post.
          </p>
          <Link to="/coop-forum" className="btn-line mt-7">
            Open the forum
          </Link>
        </div>
        <p className="max-w-[32rem] text-lg text-ink-mid">
          ugflow is made by two students who both dropped CHEM*1040 in the same semester over missed
          lab deadlines. It’s open source, so you can check how every schedule and grade is worked
          out.{' '}
          <Link to="/about" className="link text-ink">
            Who made this
          </Link>
        </p>
      </div>
    </section>
  )
}

export default function Home() {
  const [wish, flip, touched] = useWishes()
  const [turn, setTurn] = useState(0)
  const [have, setHave] = useState('71')
  const [target, setTarget] = useState('75')
  const plots = { week: useRef(null), term: useRef(null), bars: useRef(null), lineA: useRef(null), lineB: useRef(null) }

  const fitting = useMemo(() => {
    const free = !wish.friday && !wish.morning && !wish.evening
    return arrange(EVERY, {
      ...NO_FILTERS,
      daysOff: wish.friday ? [4] : [],
      notBefore: wish.morning ? 600 : 0,
      doneBy: wish.evening ? 1050 : 0,
      // Before anyone asks for anything, show the kind of week you get by default.
      sort: free ? 'spread' : 'compact',
    })
  }, [wish])
  useEffect(() => setTurn(0), [wish])
  const week = fitting[turn % fitting.length]
  const dealt = useMemo(() => deal(BLOCKS, week.blocks), [week])

  const answers = Object.fromEntries(
    COURSES.map((c) => [c, needed(Number(target), (Number(have) * (100 - FINALS[c])) / 100, FINALS[c])]),
  )
  const need = Object.fromEntries(COURSES.map((c) => [c, answers[c].kind === 'done' ? 0 : (answers[c].need ?? 100)]))

  return (
    <Page
      still
      className="relative overflow-x-clip"
      path="/"
      description="Find University of Guelph section combinations that don’t clash, see every deadline in one calendar, and work out your GPA. Free and open source."
    >
      <Hero
        wish={wish}
        flip={flip}
        fitting={fitting}
        plot={plots.week}
        onNext={() => {
          touched.current = true
          setTurn((t) => t + 1)
        }}
      />
      <Term plot={plots.term} />
      <Finals {...{ have, setHave, target, setTarget, answers }} plot={plots.bars} />
      <Coop lineA={plots.lineA} lineB={plots.lineB} />
      <Flow
        blocks={BLOCKS}
        dealt={dealt}
        plots={plots}
        courses={COURSES}
        weeks={WEEKS.length}
        heaviest={HEAVIEST}
        hours={HOURS}
        paint={paint}
        need={need}
      />
    </Page>
  )
}
