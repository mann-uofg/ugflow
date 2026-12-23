const TOOLS = {
  'scheduler-api': 'Schedule builder',
  'gpacalc-api': 'GPA calculator',
  'coopforum-api': 'Co-op forum',
  'auth-api': 'Accounts',
  'metrics-api': 'Status page',
}

const REASONS = {
  400: 'Bad request',
  401: 'Wrong or missing sign-in',
  403: 'Not allowed',
  404: 'Not found',
  429: 'Too many requests',
}

// Every signed-out visit asks "who am I?" and gets a 401. That's the answer
// working, not failing.
const EXPECTED = 'auth-api:user - 401'

/** "scheduler-api:conflict_free_schedule" -> Schedule builder, conflict free schedule */
function describe(name) {
  const [api, action = ''] = name.split(':')
  return {
    name,
    tool: TOOLS[api] ?? api,
    action: action.replace(/^coopforum-/, '').replace(/[_-]+/g, ' '),
  }
}

/** The server leaves out hours with no traffic; put them back as zeros. */
function fillHours(volume = []) {
  const known = volume
    .map((v) => ({ start: new Date(v.hour), count: v.request_count }))
    .filter((v) => !Number.isNaN(v.start.getTime()))
  if (!known.length) return []
  const counts = new Map(known.map((v) => [v.start.getTime(), v.count]))
  const last = Math.max(...counts.keys())
  return Array.from({ length: 24 }, (_, i) => {
    const t = last - (23 - i) * 3600000
    return { start: new Date(t), count: counts.get(t) ?? 0 }
  })
}

export function readMetrics(data) {
  const speeds = Object.entries(data.api_performance ?? {})
    .map(([name, s]) => ({
      ...describe(name),
      average: s.avg_duration,
      p95: s.p95_duration,
      requests: s.request_count,
    }))
    .sort((a, b) => b.average - a.average)

  const failures = Object.entries(data.error_rates ?? {})
    .filter(([key]) => key !== EXPECTED)
    .map(([key, times]) => {
      const cut = key.lastIndexOf(' - ')
      const code = Number(key.slice(cut + 3))
      const reason = REASONS[code] ?? (code >= 500 ? 'Broke on our end' : 'Refused')
      return { ...describe(key.slice(0, cut)), code, reason, times }
    })
    .sort((a, b) => b.times - a.times)

  const total = speeds.reduce((sum, s) => sum + s.requests, 0)
  const failed = failures.reduce((sum, f) => sum + f.times, 0)
  return {
    speeds,
    failures,
    hours: fillHours(data.hourly_volume),
    // Round down, so a failure never disappears into "100%".
    worked: total ? Math.max(0, Math.floor((1 - failed / total) * 1000) / 10) : null,
    average: data.avg_response_time,
    p95: data.p95_latency,
    lastDay: data.total_requests_24h,
    today: data.dau,
    week: data.wau,
    month: data.mau,
    accounts: data.total_users,
  }
}
