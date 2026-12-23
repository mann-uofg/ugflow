import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { forum } from '../lib/api'
import { Ask, Dialog, Loading, Notice, Page } from '../ui/bits'
import { Byline, jobLine, MembersOnly, PostForm, Tile, Votes } from '../ui/forum'
import { Roll, useShuffle } from '../ui/motion'

const ORDER = {
  newest: ['newest', (a, b) => b.created_at.localeCompare(a.created_at)],
  top: ['highest voted', (a, b) => b.score - a.score || b.created_at.localeCompare(a.created_at)],
  oldest: ['oldest', (a, b) => a.created_at.localeCompare(b.created_at)],
}

/** Searches after a pause in typing. Null until there's something to show. */
function useSearch(query) {
  const [found, setFound] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    setError('')
    if (!query.trim()) {
      setFound(null)
      return undefined
    }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      forum
        .search(query.trim(), controller.signal)
        .then((data) => setFound(data.results ?? []))
        .catch((e) => e.name !== 'AbortError' && setError(e.message))
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])
  return { found, error }
}

function Row({ post, onVote }) {
  const job = jobLine(post)
  return (
    <li data-row={post.id} className="post-row group">
      <Tile name={post.organization} className="h-14 w-14 text-xl sm:h-24 sm:w-24 sm:text-3xl" />
      <article className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <h2 className="display text-xl leading-snug sm:text-2xl">
          <Link to={`/coop-forum/post/${post.id}`} className="post-title">
            {post.title}
          </Link>
        </h2>
        {job && <p className="mt-1.5 font-medium text-ink-mid">{job}</p>}
        <p className="mb-2.5 mt-1.5 line-clamp-2 max-w-prose">{post.content}</p>
        <Byline item={post} />
      </article>
      <Votes item={post} send={forum.votePost} onChange={onVote} what={post.title} />
    </li>
  )
}

function Board() {
  const navigate = useNavigate()
  const [posts, setPosts] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState('newest')
  const [term, setTerm] = useState('')
  const [writing, setWriting] = useState(false)
  const search = useSearch(query)

  const load = useCallback(() => {
    setError('')
    forum
      .posts()
      .then((data) => setPosts(Array.isArray(data) ? data : data.results))
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const terms = useMemo(() => [...new Set((posts ?? []).map((p) => p.job_term).filter(Boolean))].sort(), [posts])
  const shown = useMemo(() => {
    // Search results come back without your votes, so use the loaded copy.
    const known = new Map((posts ?? []).map((p) => [p.id, p]))
    const list = search.found ? search.found.map((p) => known.get(p.id) ?? p) : (posts ?? [])
    return list.filter((p) => !term || p.job_term === term).sort(ORDER[order][1])
  }, [posts, search.found, term, order])

  const list = useShuffle(shown)
  // A search can turn up a post written since the page loaded, so add it if it's new.
  const vote = (post) => (change) =>
    setPosts((list) => [...(list ?? []).filter((p) => p.id !== post.id), { ...post, ...change }])

  return (
    <div className="tool">
      <h1 className="sr-only">Co-op forum</h1>
      <Ask>
        Show me posts about{' '}
        <input
          type="search"
          aria-label="Search posts"
          className="about"
          placeholder="anything"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />{' '}
        {terms.length > 0 && (
          <>
            from{' '}
            <select aria-label="Work term" className="inline-pick" data-set={Boolean(term)} value={term} onChange={(e) => setTerm(e.target.value)}>
              <option value="">any work term</option>
              {terms.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            ,{' '}
          </>
        )}
        <span className="whitespace-nowrap">
          <select aria-label="Show first" className="inline-pick" value={order} onChange={(e) => setOrder(e.target.value)}>
            {Object.entries(ORDER).map(([key, [text]]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </select>{' '}
          first.
        </span>
      </Ask>

      <div className="mt-10 min-w-0 space-y-6">
        <div className="rise flex flex-wrap items-center justify-between gap-4" style={{ '--i': 1 }}>
          <button type="button" className="btn-solid px-7 text-lg" onClick={() => setWriting(true)}>
            Write a post
          </button>
          {posts && (
            <p role="status" className="text-ink-mid">
              <Roll>{shown.length}</Roll> {shown.length === 1 ? 'post' : 'posts'}
              {search.found && ` for “${query.trim()}”`}
            </p>
          )}
        </div>
        {(error || search.error) && (
          <Notice
            tone="bad"
            action={
              error && (
                <button type="button" className="link" onClick={load}>
                  Try again
                </button>
              )
            }
          >
            {error || search.error}
          </Notice>
        )}
        {!posts && !error && <Loading className="py-10">Getting posts…</Loading>}
        {shown.length > 0 && (
          <ul ref={list}>
            {shown.map((p) => (
              <Row key={p.id} post={p} onVote={vote(p)} />
            ))}
          </ul>
        )}
        {posts && !shown.length && (
          <div className="rise py-6">
            <h2 className="display text-3xl">{posts.length ? 'No posts match' : 'Nobody has posted yet'}</h2>
            <p className="mt-2 max-w-prose text-ink-mid">
              {posts.length
                ? 'Try fewer words, or ask the question yourself.'
                : 'Tell people about your last placement, or ask about one you’re applying to.'}
            </p>
          </div>
        )}
      </div>

      <Dialog open={writing} onClose={() => setWriting(false)} title="Write a post">
        <PostForm
          onCancel={() => setWriting(false)}
          onSave={async (data) => {
            const made = await forum.createPost(data)
            navigate(`/coop-forum/post/${made.id}`)
          }}
        />
      </Dialog>
    </div>
  )
}

export default function Forum() {
  return (
    <Page
      title="Co-op forum"
      path="/coop-forum"
      description="University of Guelph students on co-op interviews, employers and placements. Read what others learned and ask your own questions."
      still
    >
      <MembersOnly>
        <Board />
      </MembersOnly>
    </Page>
  )
}
