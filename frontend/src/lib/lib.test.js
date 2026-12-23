import test from 'node:test'
import assert from 'node:assert/strict'
import { arrange, clock, combine, measure, NO_FILTERS, parseClock, parseDays, parseRange, readSchedule, sortTerms } from './schedule.js'
import { needed, onPace, standing } from './grades.js'
import { exportable, readEvents, weeksOf } from './deadlines.js'
import { readMetrics } from './metrics.js'
import { restore } from './store.js'

test('reads every day format the registrar data uses', () => {
  assert.deepEqual(parseDays('Tues, Thur'), [1, 3])
  assert.deepEqual(parseDays('Monday Wednesday'), [0, 2])
  assert.deepEqual(parseDays('MWF'), [0, 2, 4])
  assert.deepEqual(parseDays('TTh'), [1, 3])
  assert.deepEqual(parseDays('TBD'), [])
  assert.deepEqual(parseDays(''), [])
})

test('reads clock times', () => {
  assert.equal(parseClock('12:00 AM'), 0)
  assert.equal(parseClock('12:30 PM'), 750)
  assert.equal(parseClock('23:59'), 1439)
  assert.equal(parseClock('TBA'), null)
  assert.deepEqual(parseRange('8:30 AM - 9:50 AM'), { start: 510, end: 590 })
  assert.deepEqual(parseRange('8:30 AM ? 9:50 AM'), { start: 510, end: 590 })
  assert.equal(clock(750), '12:30 pm')
  assert.equal(parseClock('7 PM'), 1140)
  assert.equal(parseClock('Week 7'), null)
  assert.deepEqual(parseRange('2:30 - 3:50 PM'), { start: 870, end: 950 })
  assert.deepEqual(parseRange('11:30 - 12:50 PM'), { start: 690, end: 770 })
  assert.deepEqual(parseRange('7 to 9 pm'), { start: 1140, end: 1260 })
})

test('exams are kept out of the weekly grid', () => {
  const s = readSchedule({
    'CIS*3750*01': [
      { event_type: 'LEC', times: '8:30 AM - 9:50 AM', days: 'Tues, Thur' },
      { event_type: 'EXAM', times: '8:30 AM - 10:30 AM', days: 'Mon' },
    ],
  })
  assert.equal(s.blocks.length, 2)
  assert.equal(s.exams.length, 1)
  assert.deepEqual(s.stats.days, [1, 3])
})

test('breaks are measured within a day, not across days', () => {
  const m = measure([
    { day: 0, start: 510, end: 590 },
    { day: 0, start: 710, end: 800 },
    { day: 1, start: 900, end: 960 },
  ])
  assert.equal(m.gap, 120)
  assert.equal(m.averageGap, 120)
})

const lec = (times, days) => [{ event_type: 'LEC', times, days }]

test('combine drops clashes and arrange applies filters', () => {
  const all = combine([
    [['A*1*01', lec('8:30 AM - 9:50 AM', 'Mon')], ['A*1*02', lec('1:00 PM - 2:20 PM', 'Fri')]],
    [['B*1*01', lec('9:00 AM - 10:20 AM', 'Mon')], ['B*1*02', lec('2:20 PM - 3:00 PM', 'Fri')]],
  ])
  assert.equal(all.length, 3)
  const noFriday = arrange(all, { ...NO_FILTERS, daysOff: [4] })
  assert.equal(noFriday.length, 0)
  assert.equal(arrange(all, { ...NO_FILTERS, notBefore: 600 }).length, 1)
})

test('newest term first', () => {
  assert.deepEqual(sortTerms(['Fall 2025', 'Winter 2026', 'Winter 2025']), ['Winter 2026', 'Fall 2025', 'Winter 2025'])
})

test('grade standing and what is needed', () => {
  const events = [{ id: 1, weightage: '20%' }, { id: 2, weightage: '30' }, { id: 3, weightage: '50' }]
  const s = standing(events, { 1: '80', 2: '70', 3: '' })
  assert.deepEqual(s, { earned: 37, marked: 50, left: 50, average: 74, exact: 74 })
  assert.deepEqual(needed(80, s.earned, s.left), { kind: 'need', need: 86 })
  assert.equal(needed(95, s.earned, s.left).kind, 'out')
  assert.equal(needed(30, s.earned, s.left).kind, 'done')
  assert.equal(standing(events, { 1: '0' }).average, 0)
})

test('deadlines group by week and only complete events are exported', () => {
  const response = {
    'CIS*3750*01': [
      { id: 1, event_type: 'A1', event_date: '2025-09-28', time: '23:59', weightage: '10' },
      { id: 2, event_type: 'Quiz', event_date: '2025-10-14', time: '', weightage: '5%' },
      { id: 3, event_type: 'Participation', event_date: null, time: '' },
    ],
  }
  const { dated, undated } = readEvents(response)
  assert.equal(undated.length, 1)
  const weeks = weeksOf(dated)
  assert.equal(weeks.length, 4)
  assert.equal(weeks[0].start.getDate(), 22)
  assert.deepEqual([exportable(response).sent, exportable(response).skipped], [1, 2])
})

test('calendar times go over in a form the server reads', () => {
  const at = (time) => exportable({ A: [{ event_date: '2027-01-20', time }] }).events.A[0].time
  assert.equal(at('2:30 PM – 3:50 PM'), '2:30 pm')
  assert.equal(at('12:30 - 1:50 PM'), '12:30 pm')
  assert.equal(at('23:59'), '11:59 pm')
})

test('a mistyped year does not fill the term with centuries of weeks', () => {
  const on = (id, event_date) => ({ id, event_type: 'Quiz', event_date, time: '' })
  const { dated } = readEvents({ 'A*1*01': [on(1, '2027-01-20'), on(2, '2027-02-20'), on(3, '2207-01-20')] })
  assert.equal(weeksOf(dated).length, 6)
})

test('saved pages survive a shape they no longer have', () => {
  const initial = { term: '', courses: [], filters: {} }
  assert.deepEqual(restore(initial, null), initial)
  assert.deepEqual(restore(initial, { term: 'Fall 2025', courses: null, filters: [], old: 1 }), { ...initial, term: 'Fall 2025' })
})

test('status numbers leave out signed-out visits and fill quiet hours', () => {
  const m = readMetrics({
    api_performance: {
      'auth-api:user': { avg_duration: 0.01, p95_duration: 0.02, request_count: 990 },
      'scheduler-api:find': { avg_duration: 0.4, p95_duration: 0.8, request_count: 10 },
    },
    error_rates: { 'auth-api:user - 401': 900, 'scheduler-api:find - 500': 1 },
    hourly_volume: [
      { hour: '2025-11-20T10:00:00+00:00', request_count: 5 },
      { hour: '2025-11-20T13:00:00+00:00', request_count: 7 },
    ],
  })
  assert.equal(m.worked, 99.9)
  assert.equal(m.failures.length, 1)
  assert.equal(m.speeds[0].tool, 'Schedule builder')
  assert.deepEqual(m.hours.slice(-4).map((h) => h.count), [5, 0, 0, 7])
})

test('pace uses the server cut-offs, weighted by credit, without rounding up a grade', () => {
  assert.equal(onPace([{ exact: 73.6, credits: 0.5 }]), 3)
  assert.equal(onPace([{ exact: 84.96, credits: 0.5 }]), 3.7)
  assert.equal(onPace([{ exact: 90, credits: 1 }, { exact: 45, credits: 0.5 }]), 4 / 1.5)
  assert.equal(onPace([{ exact: 90, credits: 0.5 }, { exact: null, credits: 0.5 }]), 4)
  assert.equal(onPace([{ exact: null, credits: 0.5 }]), null)
})

test('home page blocks keep their course and fill every shape', async () => {
  const { deal, termShape, barShape, lineShape } = await import('./flow.js')
  const { SAMPLE_COURSES, SAMPLE_DEADLINES } = await import('./sample.js')
  const { combine } = await import('./schedule.js')
  const blocks = Object.entries(SAMPLE_DEADLINES).flatMap(([key, list]) =>
    list.map((d) => ({ course: key.slice(0, key.lastIndexOf('*')), weight: d.weightage, week: 0 })),
  )
  for (const week of combine(SAMPLE_COURSES)) {
    const dealt = deal(blocks, week.blocks)
    dealt.forEach((d, i) => assert.equal(d.meet.course, blocks[i].course))
    // Every class in the week has exactly one labelled block sitting on it.
    assert.equal(dealt.filter((d) => d.lead).length, week.blocks.length)
  }
  const box = { x: 0, y: 0, w: 1000, h: 400 }
  const courses = [...new Set(blocks.map((b) => b.course))]
  const bars = barShape(blocks, box, courses)
  assert.equal(Math.round(Math.max(...bars.map((b) => b.x + b.w))), 997)
  assert.ok(termShape(blocks, box, 1, 400).every((b) => b.y >= -1))
  const lines = lineShape(blocks, [{ x: 0, y: 0, w: 300, h: 50 }, { x: 0, y: 60, w: 500, h: 50 }])
  assert.equal(lines.length, blocks.length)
})

test('blocks land in the same place at any frame rate', async () => {
  const { spring } = await import('./flow.js')
  const run = (frame) => {
    let [at, speed] = [0, 0]
    const steps = Math.ceil(frame / 0.008)
    for (let t = 0; t < 3; t += frame) {
      for (let n = 0; n < steps; n++) [at, speed] = spring(at, speed, 500, 100, 0.74, frame / steps)
    }
    return at
  }
  for (const frame of [1 / 120, 1 / 60, 1 / 10, 0.6]) assert.ok(Math.abs(run(frame) - 500) < 1)
})

test('every picture stays inside its frame', async () => {
  const { GLYPHS, WIDTHS } = await import('./glyphs.js')
  for (const [name, blocks] of Object.entries(GLYPHS)) {
    const wide = WIDTHS[name] ?? 100
    for (const [x, y, w, h] of blocks) {
      assert.ok(w > 0 && h > 0, name)
      assert.ok(x >= 0 && x <= wide && y >= -3 && y <= 100, `${name} has a block at ${x}, ${y}`)
    }
  }
})

test('a name keeps its colour however it is typed', async () => {
  const { paintName } = await import('./paint.js')
  assert.deepEqual(paintName('Example Robotics'), paintName(' example robotics '))
  assert.ok(paintName('').background)
})
