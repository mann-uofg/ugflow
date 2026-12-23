import { useEffect, useState } from 'react'
import { Page } from '../ui/bits'
import Glyph from '../ui/Glyph'
import { useSeen } from '../ui/motion'

const SECTIONS = [
  [
    'What we collect',
    [
      'Your email and name, if you choose to register',
      'The courses and marks you enter for schedules and GPA calculations',
      'Anonymized usage analytics, to improve the site',
      'Cookies for signing in and for preferences',
    ],
  ],
  [
    'What we use it for',
    [
      'Calculating and tracking your GPA',
      'Improving the site based on how it’s used',
      'Sending important updates about your account, if you have one',
    ],
  ],
  [
    'How it’s protected',
    [
      'All data is encrypted in transit and at rest',
      'We follow industry-standard security practices',
      'Few people on our team can see personal data',
    ],
  ],
  [
    'Who we share it with',
    [
      'We never sell your personal information',
      'We don’t share it with third parties for marketing',
      'We hand it over only when the law requires it',
    ],
  ],
]

function Part({ title, children }) {
  const [ref, seen] = useSeen()
  return (
    <section ref={ref} className={`unfold border-t border-line py-8 ${seen ? 'seen' : ''}`}>
      <h2 className="display text-2xl">{title}</h2>
      <div className="mt-4 max-w-prose space-y-2 text-ink-mid">{children}</div>
    </section>
  )
}

export default function Privacy() {
  const [shut, setShut] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setShut(true), 1500)
    return () => clearTimeout(timer)
  }, [])
  return (
    <Page
      title="Privacy"
      path="/privacy"
      description="What ugflow collects, what it’s used for, and how to get it deleted."
      still
      className="mx-auto grid max-w-page gap-x-20 gap-y-12 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-[1fr_20rem]"
    >
      <div>
        <h1 className="rise display max-w-[18ch] text-4xl">We collect what the site needs to work, and we never sell it</h1>
        <p className="rise mt-6 max-w-[36rem] text-lg text-ink-mid" style={{ '--i': 1 }}>
          Most of ugflow works without an account. This policy took effect on August 15, 2025.
        </p>
      </div>
      <Glyph of={shut ? 'lock' : 'unlock'} className="w-36 sm:w-48 lg:sticky lg:top-32 lg:row-span-2 lg:w-full lg:self-start" />
      <div className="min-w-0">
        {SECTIONS.map(([title, lines]) => (
          <Part key={title} title={title}>
            <ul className="list-disc space-y-2 pl-5 marker:text-line-strong">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Part>
        ))}
        <Part title="Cookies and storage">
          <p>
            We use a small number of cookies, for signing in and for preferences. We don’t track you
            around the internet.
          </p>
          <p>
            The courses and marks you type are also kept in your own browser, so they’re still there
            when you come back. Clearing this site’s data in your browser removes them.
          </p>
        </Part>
        <Part title="Your rights">
          <p>
            You can see, change or delete your data at any time. If you want a copy of everything, or
            want all of it erased, ask and we’ll do it.
          </p>
        </Part>
        <Part title="Changes and questions">
          <p>
            We may update this policy now and then, and we’ll tell you about any significant change.
            By using ugflow you agree to it.
          </p>
          <p>
            Questions go to{' '}
            <a className="link" href="mailto:uofgflow@gmail.com">
              uofgflow@gmail.com
            </a>
            . You’ll get a straight answer.
          </p>
        </Part>
      </div>
    </Page>
  )
}
