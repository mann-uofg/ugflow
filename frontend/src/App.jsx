import { Component, lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { matchRoutes, Navigate, useLocation, useRoutes } from 'react-router-dom'
import Shell from './ui/Shell'
import { Loading } from './ui/bits'
import { lift } from './ui/fly'
import Home from './pages/Home'

/** Catches a page that fails to load or to draw, so the rest of the site stays up. */
class Trouble extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="rise mx-auto max-w-page px-4 py-16 sm:px-6 sm:py-24">
        <h1 className="display text-4xl">This page didn’t load</h1>
        <p className="mb-8 mt-5 max-w-[34rem] text-lg text-ink-mid">
          Your connection may have dropped, or we may have just updated the site. Reloading usually fixes it.
        </p>
        <button type="button" className="btn-solid" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    )
  }
}

/** Like `lazy`, but once the code has arrived it renders straight away. */
function page(get) {
  let ready = null
  const load = () => get().then((m) => (ready = m.default))
  const Later = lazy(() => load().then((Page) => ({ default: Page })))
  function Page() {
    const [Now] = useState(() => ready ?? Later)
    return <Now />
  }
  Page.load = load
  return Page
}

const Schedule = page(() => import('./pages/Schedule'))
const Deadlines = page(() => import('./pages/Deadlines'))
const Grades = page(() => import('./pages/Grades'))
const Forum = page(() => import('./pages/Forum'))
const Post = page(() => import('./pages/Post'))
const SignIn = page(() => import('./pages/SignIn'))
const Verify = page(() => import('./pages/Verify'))
const Status = page(() => import('./pages/Status'))
const About = page(() => import('./pages/About'))
const Privacy = page(() => import('./pages/Privacy'))
const NotFound = page(() => import('./pages/NotFound'))

const ROUTES = [
  { path: '/', element: <Home /> },
  { path: '/conflict-free-schedule', element: <Schedule /> },
  { path: '/scheduler', element: <Navigate to="/conflict-free-schedule" replace /> },
  { path: '/schedule', element: <Deadlines /> },
  { path: '/gpa-calculator', element: <Grades /> },
  { path: '/coop-forum', element: <Forum /> },
  { path: '/coop-forum/post/:id', element: <Post /> },
  { path: '/auth', element: <SignIn /> },
  { path: '/verify-email/:token', element: <Verify /> },
  { path: '/verify-success', element: <Verify /> },
  { path: '/dashboard', element: <Status /> },
  { path: '/about', element: <About /> },
  { path: '/privacy', element: <Privacy /> },
  { path: '*', element: <NotFound /> },
]

/**
 * The page on screen stays put until the next one's code is here. Then, in one
 * step, its blocks are lifted, the page is swapped, and they land on the new one.
 */
function useCrossing() {
  const location = useLocation()
  const [shown, setShown] = useState(location)
  useLayoutEffect(() => {
    if (location.pathname === shown.pathname) return undefined
    let live = true
    const { load } = matchRoutes(ROUTES, location).at(-1).route.element.type
    Promise.resolve(load?.())
      // If the code can't be fetched, let the page say so itself.
      .catch(() => {})
      .then(() => {
        if (!live) return
        lift()
        if (!location.hash) window.scrollTo(0, 0)
        flushSync(() => setShown(location))
      })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location])
  return location.pathname === shown.pathname ? location : shown
}

export default function App() {
  const at = useCrossing()
  const routes = useRoutes(ROUTES, at)
  // Fetch the tools once the first page has settled, so opening one is instant.
  useEffect(() => {
    const timer = setTimeout(
      () => [Schedule, Deadlines, Grades, Forum].forEach((p) => p.load().catch(() => {})),
      1500,
    )
    return () => clearTimeout(timer)
  }, [])
  return (
    <Shell>
      <Trouble key={at.pathname}>
        <Suspense fallback={<Loading className="late mx-auto max-w-page px-4 py-24 sm:px-6">Loading</Loading>}>
          {routes}
        </Suspense>
      </Trouble>
    </Shell>
  )
}
