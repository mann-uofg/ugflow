import { useEffect, useRef, useState } from 'react'
import emailjs from '@emailjs/browser'
import { Field, Notice, Page } from '../ui/bits'
import { paintName } from '../lib/paint'
import Glyph from '../ui/Glyph'
import { Roll } from '../ui/motion'

const PEOPLE = [
  {
    name: 'Mann Modi',
    does: 'Designs and builds what you see',
    about:
      'Half designer, half developer. If something here is easy to use, that’s Mann. He can argue about shades of blue for hours.',
    photo: '/images/frontend-dev.jpeg',
    initials: 'MM',
    links: {
      GitHub: 'https://github.com/mann-uofg',
      LinkedIn: 'https://www.linkedin.com/in/mann-uofg/',
      Portfolio: 'https://mann-portfolio-site.vercel.app/',
    },
  },
  {
    name: 'Brijesh Thakrar',
    does: 'Builds everything behind it',
    about:
      'The schedule search, the outline reading and the servers are Brijesh’s. He has texted Mann at midnight about PostgreSQL optimizations.',
    photo: '/images/backend-dev.jpeg',
    initials: 'BT',
    links: {
      GitHub: 'https://github.com/brij0',
      LinkedIn: 'https://www.linkedin.com/in/brijeshthakrar/',
      Portfolio: 'https://backend-wizard.dev',
    },
  },
]

// `at` is months after the start, for the line along the top.
const STORY = [
  { month: 'December', year: 2022, at: 0, shape: 'dropped', text: 'We both dropped CHEM*1040 after missing three or four lab deadlines. We’d wondered how anyone forgets a deadline. That’s how.' },
  { month: 'January', year: 2023, at: 1, shape: 'checked', text: 'Six courses each. We picked sections by checking combinations by hand and keeping whatever wasn’t red and looked fine.' },
  { month: 'September', year: 2024, at: 21, shape: 'calendar', text: 'Brijesh missed another assignment, this one worth 10%. The library’s paper calendars made sense, but copying every date out of every outline was torture.' },
  { month: 'November', year: 2024, at: 23, shape: 'text', text: 'He tried having a language model pull the dates out of course outlines. It knew nothing about real sections, so web scraping had to join in.' },
  { month: 'January', year: 2025, at: 25, shape: 'scheme', text: 'Before leaving for co-op he showed it to Mann, who was juggling grading schemes in Excel. We decided to build one site that did all of it.' },
  { month: 'August', year: 2025, at: 32, shape: 'bubble', text: 'We added the co-op forum, since nobody had written down what those jobs are really like.' },
]

/**
 * The story scrolls past on one side while the blocks on the other act it out.
 * Whichever paragraph is nearest the middle of the screen is the one showing.
 */
function Story() {
  const list = useRef(null)
  const [now, setNow] = useState(0)
  useEffect(() => {
    let frame = 0
    const find = () => {
      frame = 0
      // On a phone the picture covers the top half, so read a little lower.
      const line = window.innerHeight * (window.innerWidth < 1024 ? 0.68 : 0.5)
      const far = [...list.current.children].map((el) => {
        const box = el.getBoundingClientRect()
        return Math.abs(box.top + box.height / 2 - line)
      })
      setNow(far.indexOf(Math.min(...far)))
    }
    const follow = () => {
      frame ||= requestAnimationFrame(find)
    }
    find()
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
    }
  }, [])
  const scene = STORY[now]
  const last = STORY.at(-1).at
  return (
    <section aria-labelledby="story">
      <h2 id="story" className="sr-only">How it happened</h2>
      <div className="grid gap-x-20 lg:grid-cols-2">
        <div aria-hidden="true" className="sticky top-16 z-10 h-fit bg-ground pb-6 pt-6 lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-center lg:pt-16">
          <Glyph of={scene.shape} className="w-32 sm:w-48 lg:w-[min(24rem,46vh)]" />
          <p className="display mt-6 text-3xl lg:mt-12 lg:text-4xl">
            <span key={scene.month} className="rise inline-block">{scene.month}</span> <Roll>{scene.year}</Roll>
          </p>
          <div className="relative mt-5 h-px w-full bg-line lg:mt-8">
            {STORY.map((s) => (
              <span key={s.at} className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-line-strong" style={{ left: `${(s.at / last) * 100}%` }} />
            ))}
            <span className="story-line" style={{ transform: `scaleX(${scene.at / last})` }} />
          </div>
        </div>
        <ol ref={list}>
          {STORY.map((s, i) => (
            <li key={s.at} className={`flex min-h-[44vh] flex-col justify-center transition-opacity duration-700 lg:min-h-[72vh] ${i === now ? '' : 'opacity-40'}`}>
              <h3 className="sr-only">{s.month} {s.year}</h3>
              <p className="display max-w-[28ch] text-2xl leading-[1.35]">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Photo({ src, initials }) {
  const [missing, setMissing] = useState(false)
  const box = 'h-20 w-20 shrink-0 rounded-lg sm:h-24 sm:w-24'
  if (missing)
    return (
      <div aria-hidden="true" data-block="" style={paintName(initials)} className={`display grid place-items-center text-2xl ${box}`}>
        {initials}
      </div>
    )
  return <img src={src} alt="" width="96" height="96" className={`object-cover ${box}`} onError={() => setMissing(true)} />
}

function Contact() {
  const form = useRef(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const send = async (e) => {
    e.preventDefault()
    setBusy(true)
    setResult(null)
    try {
      await emailjs.sendForm('service_ttwnpip', 'template_4m0hvgc', form.current, 'x1-4MA7mE7ywY1wH6')
      form.current.reset()
      setResult({ tone: 'good', text: 'Sent. We’ll write back to the address you gave.' })
    } catch {
      setResult({ tone: 'bad', text: 'That didn’t send. Try again, or email uofgflow@gmail.com.' })
    } finally {
      setBusy(false)
    }
  }
  return (
    <form ref={form} onSubmit={send} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name" name="user_name" autoComplete="name" required />
        <Field label="Your email" name="user_email" type="email" autoComplete="email" required />
      </div>
      <Field as="textarea" rows={5} label="Message" name="message" required />
      <button type="submit" className="btn-solid" disabled={busy}>
        {busy ? 'Sending…' : 'Send message'}
      </button>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
    </form>
  )
}

export default function About() {
  return (
    <Page
      title="About"
      path="/about"
      description="ugflow is made by Mann Modi and Brijesh Thakrar, two University of Guelph engineering students. It’s free and open source."
    >
      <div className="mx-auto max-w-page space-y-20 px-4 py-10 sm:space-y-28 sm:px-6 sm:py-16">
        <section>
          <h1 className="display max-w-[18ch] text-5xl">
            Two engineering students who got tired of fighting the scheduling tools
          </h1>
          <ul className="mt-16 grid gap-10 lg:grid-cols-2 lg:gap-16">
            {PEOPLE.map((p) => (
              <li key={p.name} className="flex flex-col gap-5 sm:flex-row sm:gap-7">
                <Photo src={p.photo} initials={p.initials} />
                <div>
                  <h2 className="text-xl font-semibold">{p.name}</h2>
                  <p className="font-medium text-ink-mid">{p.does}</p>
                  <p className="mt-3">{p.about}</p>
                  <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    {Object.entries(p.links).map(([label, href]) => (
                      <a key={label} href={href} className="link" aria-label={`${p.name} on ${label}`}>
                        {label}
                      </a>
                    ))}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <Story />

        <section className="grid gap-x-16 gap-y-8 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 className="display text-4xl">Tell us what’s broken</h2>
            <p className="mt-4 max-w-prose text-ink-mid">
              Wrong due date, missing course, or something you wish it did. If you write code, all of
              ours is public: read how schedules and grades are worked out,{' '}
              <a className="link" href="https://github.com/brij0/coursescheduler/issues">
                open an issue
              </a>
              , or{' '}
              <a className="link" href="https://github.com/brij0/coursescheduler">
                send a fix
              </a>
              .
            </p>
          </div>
          <Contact />
        </section>
      </div>
    </Page>
  )
}
