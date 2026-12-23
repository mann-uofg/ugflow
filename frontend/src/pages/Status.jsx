import { useCallback, useEffect, useMemo, useState } from 'react'
import { metrics } from '../lib/api'
import { readMetrics } from '../lib/metrics'
import { ago } from '../lib/store'
import { Loading, Notice, Page } from '../ui/bits'
import { Roll } from '../ui/motion'

const count = (n) => Math.round(n ?? 0).toLocaleString('en-CA')
const time = (s) => (s == null ? 'n/a' : s < 1 ? `${Math.round(s * 1000)} ms` : `${s.toFixed(1)} s`)
const hourFormat = new Intl.DateTimeFormat('en-CA', { weekday: 'short', hour: 'numeric' })
const tickFormat = new Intl.DateTimeFormat('en-CA', { hour: 'numeric' })

function Traffic({ hours }) {
  const [active, setActive] = useState(null)
  const top = Math.max(1, ...hours.map((h) => h.count))
  const busiest = hours.findIndex((h) => h.count === top)
  const at = active ?? busiest
  const picked = hours[at]
  return (
    <section aria-labelledby="traffic">
      <h2 id="traffic" className="display text-2xl">
        Requests by hour
      </h2>
      <p className="mt-1 text-ink-mid">
        <strong className="text-ink"><Roll>{count(picked.count)}</Roll></strong> around {hourFormat.format(picked.start)}
        {active === null && ', the busiest hour of the last 24'}
      </p>
      <div
        className="mt-8 flex h-56 items-end border-b border-line-strong sm:h-80"
        role="img"
        aria-label={`Requests by hour for the last 24 hours. The busiest was ${hourFormat.format(hours[busiest].start)} with ${count(top)}.`}
        onMouseLeave={() => setActive(null)}
      >
        {hours.map((h, i) => (
          <div
            key={h.start.getTime()}
            className="flex h-full flex-1 items-end px-px"
            onMouseEnter={() => setActive(i)}
            onTouchStart={() => setActive(i)}
          >
            <div
              data-block=""
              className="strip-block mb-0.5"
              style={{ '--i': i / 2, height: `${(h.count / top) * 100}%`, background: i === at ? '#6F93C4' : '#C3D2E8' }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-2 flex text-xs font-medium text-ink-mid">
        {hours.map((h, i) => (
          <span key={h.start.getTime()} className="flex-1 whitespace-nowrap">
            {i % 6 === 0 ? tickFormat.format(h.start) : ''}
          </span>
        ))}
      </div>
    </section>
  )
}

function Table({ title, note, head, rows }) {
  return (
    <section>
      <h2 className="display text-2xl">{title}</h2>
      <p className="mt-1 max-w-prose text-ink-mid">{note}</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line text-sm">
              {head.map((h, i) => (
                <th key={h} scope="col" className={`py-2 font-medium ${i ? 'pl-4 text-right' : ''}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, cells }) => (
              <tr key={key} className="border-b border-line last:border-0">
                {cells.map((c, i) =>
                  i ? (
                    <td key={head[i]} className="whitespace-nowrap py-2.5 pl-4 text-right">
                      {c}
                    </td>
                  ) : (
                    <th key={head[i]} scope="row" className="py-2.5 font-normal">
                      {c}
                    </th>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

const Name = ({ item }) => (
  <>
    <span className="font-medium">{item.tool}</span> <span className="text-ink-mid">{item.action}</span>
  </>
)

function Report({ snapshot }) {
  const m = useMemo(() => readMetrics(snapshot.data), [snapshot])
  const people = [
    [m.today, 'today'],
    [m.week, 'this week'],
    [m.month, 'this month'],
    [m.accounts, 'accounts in all'],
  ]
  return (
    <div className="space-y-20">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[3fr_2fr]">
        <p className="rise display max-w-[20ch] text-4xl">
          {count(m.lastDay)} requests in the last day.
          {m.worked !== null && ` ${m.worked}% of all requests have worked.`}
        </p>
        <dl className="grid grid-cols-2 content-start gap-x-8 gap-y-4">
          <div className="col-span-2 text-sm font-medium text-ink-mid">People signed in</div>
          {people.map(([n, label]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-ink-mid">{label}</dt>
              <dd className="display text-3xl"><Roll>{count(n)}</Roll></dd>
            </div>
          ))}
        </dl>
      </div>

      {m.hours.length > 0 && <Traffic hours={m.hours} />}

      <Table
        title="How long things take"
        note={`Slowest first, since we started counting. Across everything the average is ${time(m.average)}, and 95 in 100 requests finish within ${time(m.p95)}.`}
        head={['Part of the site', 'Average', '95 in 100 within', 'Requests']}
        rows={m.speeds.map((s) => ({
          key: s.name,
          cells: [<Name key="n" item={s} />, time(s.average), time(s.p95), count(s.requests)],
        }))}
      />

      {m.failures.length > 0 && (
        <Table
          title="What went wrong"
          note="Requests that came back with an error, since we started counting. Visits from people who aren’t signed in are left out, because the server reports each one as an error."
          head={['Part of the site', 'Reason', 'Times']}
          rows={m.failures.map((f) => ({
            key: `${f.name}-${f.code}`,
            cells: [<Name key="n" item={f} />, `${f.reason} (${f.code})`, count(f.times)],
          }))}
        />
      )}
    </div>
  )
}

export default function Status() {
  const [snapshot, setSnapshot] = useState(null)
  const [error, setError] = useState(null)
  const load = useCallback(() => {
    setError(null)
    metrics.latest().then(setSnapshot).catch(setError)
  }, [])
  useEffect(load, [load])

  return (
    <Page
      title="Site status"
      path="/dashboard"
      description="How busy ugflow is, how quickly it answers, and what has gone wrong."
      still
      className="mx-auto max-w-page px-4 py-10 sm:px-6 sm:py-16"
    >
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-lg font-medium">Site status</h1>
        {snapshot && <p className="text-ink-mid">Measured {ago(snapshot.created_at)}</p>}
      </div>
      {!snapshot && !error && <Loading>Getting the numbers…</Loading>}
      {error?.status === 404 && <Notice>Nothing has been measured yet. Check back in a few minutes.</Notice>}
      {error && error.status !== 404 && (
        <Notice tone="bad" action={<button type="button" className="link" onClick={load}>Try again</button>}>
          {error.message}
        </Notice>
      )}
      {snapshot && <Report snapshot={snapshot} />}
    </Page>
  )
}
