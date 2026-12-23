const BASE = (import.meta.env?.VITE_API_URL ?? '').replace(/\/$/, '')

const OFFLINE = 'Couldn’t reach ugflow. Check your connection and try again.'
const BROKEN = 'Something broke on our end. Try again in a minute.'

export const SIGNED_OUT = 'ugflow:signed-out'

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function cookie(name) {
  const hit = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : ''
}

function messageFrom(data, status) {
  if (typeof data?.error === 'string') return data.error
  if (typeof data?.detail === 'string') return data.detail
  // DRF validation errors look like { title: ["This field may not be blank."] }
  const first = data && typeof data === 'object' ? Object.entries(data)[0] : null
  if (first && Array.isArray(first[1])) return `${first[0].replace(/_/g, ' ')}: ${first[1][0]}`
  return status >= 500 ? BROKEN : 'That request didn’t go through. Try again.'
}

async function request(path, { method = 'GET', body, as = 'json', signal } = {}) {
  const headers = { Accept: 'application/json, */*' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET') headers['X-CSRFToken'] = cookie('csrftoken')

  let response
  try {
    response = await fetch(`${BASE}/api${path}`, {
      method,
      headers,
      signal,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(OFFLINE)
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null)
    if (data?.detail === 'Authentication credentials were not provided.') {
      // The session ran out. Reading can wait for a sign-in, but don't pull the
      // page out from under someone who has just written something.
      if (method === 'GET') window.dispatchEvent(new Event(SIGNED_OUT))
      else throw new ApiError('You’ve been signed out. Sign in again in another tab, then retry this one.', 403)
    }
    throw new ApiError(messageFrom(data, response.status), response.status)
  }
  if (response.status === 204) return null
  try {
    return await (as === 'blob' ? response.blob() : response.json())
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(BROKEN, response.status)
  }
}

const post = (path, body, extra) => request(path, { method: 'POST', body, ...extra })

// Terms, subjects, codes and sections barely change, so each lookup is made
// once per visit. Failed lookups are forgotten so they can be retried.
const lookups = new Map()
function lookup(path, body) {
  const key = path + JSON.stringify(body)
  if (!lookups.has(key)) {
    const pending = post(path, body)
    pending.catch(() => lookups.delete(key))
    lookups.set(key, pending)
  }
  return lookups.get(key)
}

export const catalog = {
  terms: (hasEvents) => lookup('/scheduler/offered_terms/', { has_events: hasEvents }),
  subjects: (term, hasEvents) =>
    lookup('/scheduler/course_types/', { offered_term: term, has_events: hasEvents }),
  codes: (term, subject, hasEvents) =>
    lookup('/scheduler/course_codes/', {
      offered_term: term,
      course_type: subject,
      has_events: hasEvents,
    }),
  sections: (term, subject, code, hasEvents) =>
    lookup('/scheduler/section_numbers/', {
      offered_term: term,
      course_type: subject,
      course_code: code,
      has_events: hasEvents,
    }),
}

export const scheduler = {
  find: (courses, term, offset, limit, signal) =>
    post(
      '/scheduler/conflict_free_schedule/',
      { courses, offered_term: term, offset, limit },
      { signal },
    ),
  events: (sections, signal) =>
    post('/scheduler/course_events_schedule/', { sections }, { signal }),
  exportIcs: (events) => post('/scheduler/export_events/', events, { as: 'blob' }),
}

export const gpa = {
  events: (term, course) =>
    lookup('/gpacalc/course_events/', {
      offered_term: term,
      course_type: course.course_type,
      course_code: course.course_code,
      section_number: course.section,
    }),
  calculate: (payload) => post('/gpacalc/calculate/', payload),
  saved: () => request('/gpacalc/user_progress/'),
  exportExcel: () => request('/gpacalc/progress_export_excel/', { as: 'blob' }),
}

export const forum = {
  posts: () => request('/coopforum/posts/'),
  search: (q, signal) => request(`/coopforum/posts/search/?q=${encodeURIComponent(q)}`, { signal }),
  post: (id) => request(`/coopforum/posts/${id}/`),
  createPost: (data) => post('/coopforum/posts/', data),
  updatePost: (id, data) => request(`/coopforum/posts/${id}/`, { method: 'PATCH', body: data }),
  deletePost: (id) => request(`/coopforum/posts/${id}/`, { method: 'DELETE' }),
  votePost: (id, value) => post(`/coopforum/posts/${id}/vote/`, { value }),
  comments: (id) => request(`/coopforum/posts/${id}/comments/`),
  createComment: (data) => post('/coopforum/comments/', data),
  updateComment: (id, content) =>
    request(`/coopforum/comments/${id}/`, { method: 'PATCH', body: { content } }),
  deleteComment: (id) => request(`/coopforum/comments/${id}/`, { method: 'DELETE' }),
  voteComment: (id, value) => post(`/coopforum/comments/${id}/vote/`, { value }),
}

export const account = {
  me: () => request('/auth/user/'),
  login: (username, password) => post('/auth/login/', { username, password }),
  register: (username, email, password) => post('/auth/register/', { username, email, password }),
  logout: () => post('/auth/logout/'),
  verify: (token) => request(`/auth/verify-email/${encodeURIComponent(token)}/`),
  resend: (email) => post('/auth/resend-verification/', { email }),
}

export const metrics = { latest: () => request('/metrics/') }
