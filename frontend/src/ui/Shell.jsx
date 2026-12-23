import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { BarChart3, CalendarClock, CalendarRange, ChevronDown, MessagesSquare } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { watch } from './fly'
import { Underline } from './motion'

const TOOLS = [
  { to: '/conflict-free-schedule', label: 'Schedule', icon: CalendarRange },
  { to: '/schedule', label: 'Deadlines', icon: CalendarClock },
  { to: '/gpa-calculator', label: 'GPA', icon: BarChart3 },
  { to: '/coop-forum', label: 'Co-op', icon: MessagesSquare },
]

function Account() {
  const { user, ready, logout } = useAuth()
  const { pathname } = useLocation()
  const menu = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (menu.current) menu.current.open = false
  }, [pathname])

  if (!ready) return <span className="h-11 w-20" aria-hidden="true" />
  if (!user) {
    const from = pathname === '/' || pathname === '/auth' ? '' : `?from=${encodeURIComponent(pathname)}`
    return (
      <Link to={`/auth${from}`} className="account">
        Sign in
      </Link>
    )
  }
  return (
    <details
      ref={menu}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape') menu.current.open = false
      }}
    >
      <summary className="account max-w-[8rem] list-none sm:max-w-[11rem] [&::-webkit-details-marker]:hidden">
        <span className="truncate">{user.username}</span>
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
      </summary>
      <div className="pop absolute right-0 z-50 mt-2 w-64 rounded-lg border border-line bg-white p-4 shadow-[0_8px_30px_rgb(43_47_54/0.08)]">
        <p className="mb-3 truncate text-sm">{user.email}</p>
        <button
          type="button"
          className="btn-line btn-small w-full"
          onClick={() => logout().catch(() => setFailed(true))}
        >
          Sign out
        </button>
        {failed && (
          <p role="alert" className="mt-2 text-sm">
            That didn’t work. Try again.
          </p>
        )}
      </div>
    </details>
  )
}

/**
 * The navigation is the headline. On a tool page the four names are written
 * large across the top, and on the home page they sit beside the logo at half
 * that size. Scrolling shrinks both into the same bar. index.css does the rest.
 */
function Header() {
  const { pathname } = useLocation()
  const bar = useRef(null)
  const words = useRef(null)
  const big = TOOLS.some((t) => t.to === pathname)

  useLayoutEffect(() => {
    const el = bar.current
    el.style.setProperty('--grand', big ? 1 : 0)
    const follow = () => {
      // A phone has no room beside the logo, and its tabs do the job anyway.
      const rests = big || (pathname === '/' && window.innerWidth >= 768)
      const p = rests ? Math.min(1, window.scrollY / 110) : 1
      el.style.setProperty('--p', p)
      el.dataset.small = p > 0.6
      el.dataset.ruled = window.scrollY > 4 && p === 1
    }
    follow()
    const settle = setTimeout(() => delete el.dataset.gliding, 750)
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    return () => {
      // The next page change should glide, but scrolling should not lag.
      el.dataset.gliding = ''
      clearTimeout(settle)
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
    }
  }, [big, pathname])

  // On a phone they don't all fit, so the row slides until the current one is first.
  useLayoutEffect(() => {
    const row = words.current
    const place = () => {
      const here = row.querySelector('[aria-current="page"]')
      const narrow = window.innerWidth < 768
      if (here || !narrow) row.style.setProperty('--shift', `${narrow ? -here.offsetLeft : 0}px`)
    }
    place()
    const watcher = new ResizeObserver(place)
    ;[...row.children].forEach((a) => watcher.observe(a))
    return () => watcher.disconnect()
  }, [pathname])

  return (
    <header ref={bar} className="bar">
      <div className="relative mx-auto flex h-16 max-w-page items-center px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2" aria-label="ugflow home">
          <img src="/images/gryphon-small.png" alt="" width="28" height="28" />
          <span className="display text-lg" translate="no">
            ugflow
          </span>
        </Link>
        <nav aria-label="Tools" className="words">
          <div ref={words}>
            {TOOLS.map(({ to, label }) => (
              <NavLink key={to} to={to}>
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
        <div className="relative z-10 ml-auto flex items-center gap-5 sm:gap-7">
          <NavLink to="/about" className="account">
            About
          </NavLink>
          <Account />
        </div>
      </div>
    </header>
  )
}

/** On a phone the four tools sit under your thumb instead of behind a menu. */
function TabBar() {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Tools"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-4">
        {TOOLS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors duration-300 ${
                  isActive ? 'text-ink' : 'text-ink-mid'
                }`
              }
            >
              <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
      <Underline at={pathname} />
    </nav>
  )
}

function Footer() {
  const quiet = 'link decoration-line-strong whitespace-nowrap'
  return (
    <footer className="mx-auto w-full max-w-page px-4 pb-32 pt-24 sm:px-6 md:pb-16 lg:pt-32">
      <p className="display max-w-[40ch] border-t border-line pt-10 text-2xl leading-[1.35] text-ink-mid">
        Made by <Link className={quiet} to="/about">two Guelph students</Link> who missed one deadline
        too many. You can read{' '}
        <a className={quiet} href="https://github.com/brij0/coursescheduler">the code</a>, see{' '}
        <Link className={quiet} to="/privacy">what we keep</Link>, check{' '}
        <Link className={quiet} to="/dashboard">how it’s running</Link>, or write to{' '}
        <a className={quiet} href="mailto:uofgflow@gmail.com">uofgflow@gmail.com</a>.
      </p>
      <p className="mt-6 text-sm text-ink-mid">
        Not affiliated with the University of Guelph, so check anything important against WebAdvisor.
      </p>
    </footer>
  )
}

export default function Shell({ children }) {
  const main = useRef(null)
  useLayoutEffect(() => watch(main.current), [])
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="btn-solid fixed left-2 top-2 z-50 -translate-y-20 focus:translate-y-0"
      >
        Skip to content
      </a>
      <Header />
      <main ref={main} id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Footer />
      <TabBar />
    </div>
  )
}
