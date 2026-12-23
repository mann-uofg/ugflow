import { Link } from 'react-router-dom'
import { Page } from '../ui/bits'
import Glyph from '../ui/Glyph'

export default function NotFound() {
  return (
    <Page still title="Page not found" className="mx-auto max-w-page px-4 py-12 sm:px-6 sm:py-20">
      <Glyph of="lost" className="w-full max-w-[44rem]" />
      <h1 className="rise display mt-14 text-4xl">This section isn’t offered</h1>
      <p className="rise mt-4 max-w-[34rem] text-lg text-ink-mid" style={{ '--i': 1 }}>
        There’s no page at this address. It may have moved, or the link has a typo.
      </p>
      <Link to="/" className="btn-solid rise mt-8" style={{ '--i': 2 }}>
        Go to the home page
      </Link>
    </Page>
  )
}
