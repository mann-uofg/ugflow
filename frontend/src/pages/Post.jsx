import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { forum } from '../lib/api'
import { useAuth } from '../lib/auth'
import { paintName } from '../lib/paint'
import { Confirm, Dialog, Field, Loading, Notice, Page } from '../ui/bits'
import { Byline, jobLine, MembersOnly, PostForm, Tile, Votes } from '../ui/forum'
import Glyph from '../ui/Glyph'
import { Roll } from '../ui/motion'

function Compose({ label, start = '', action, onSend, onCancel }) {
  const [text, setText] = useState(start)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async (e) => {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    setError('')
    try {
      await onSend(text.trim())
      setText('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={send}>
      <Field
        as="textarea"
        rows={3}
        label={label}
        value={text}
        error={error}
        autoFocus={Boolean(onCancel)}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-3 flex gap-3">
        <button type="submit" className="btn-solid btn-small" disabled={busy || !text.trim()}>
          {busy ? 'Saving…' : action}
        </button>
        {onCancel && (
          <button type="button" className="btn-line btn-small" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

function Comment({ comment, replies, depth, actions }) {
  const { user } = useAuth()
  const [mode, setMode] = useState('')
  const mine = comment.user.id === user.id
  const act = 'min-h-[2.25rem] px-2 text-sm font-medium underline-offset-4 hover:text-blue hover:underline'
  return (
    <li className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4">
      <Tile name={comment.user.username} className="mt-3 h-10 w-10 text-sm" />
      <div className="min-w-0 py-3 [overflow-wrap:anywhere]">
        <Byline item={comment} />
        {mode === 'edit' ? (
          <div className="mt-2">
            <Compose
              label="Edit your comment"
              start={comment.content}
              action="Save"
              onCancel={() => setMode('')}
              onSend={async (text) => {
                await actions.edit(comment.id, text)
                setMode('')
              }}
            />
          </div>
        ) : (
          <p className="mt-1 max-w-prose whitespace-pre-line">{comment.content}</p>
        )}
        <div className="-ml-2 mt-1 flex flex-wrap items-center">
          <Votes
            row
            item={comment}
            send={forum.voteComment}
            onChange={(change) => actions.change(comment.id, change)}
            what={`${comment.user.username}’s comment`}
          />
          <button type="button" className={act} onClick={() => setMode(mode === 'reply' ? '' : 'reply')}>
            Reply
          </button>
          {mine && (
            <>
              <button type="button" className={act} onClick={() => setMode('edit')}>
                Edit
              </button>
              <button type="button" className={act} onClick={() => actions.askDelete(comment)}>
                Delete
              </button>
            </>
          )}
        </div>
        {mode === 'reply' && (
          <div className="mt-2">
            <Compose
              label={`Reply to ${comment.user.username}`}
              action="Reply"
              onCancel={() => setMode('')}
              onSend={async (text) => {
                await actions.add(text, comment.id)
                setMode('')
              }}
            />
          </div>
        )}
      </div>
      <div className={depth < 2 ? 'col-start-2' : depth < 3 ? 'max-sm:col-span-2 sm:col-start-2' : 'col-span-2'}>
        <Thread parent={comment.id} replies={replies} depth={depth + 1} actions={actions} />
      </div>
    </li>
  )
}

function Thread({ parent, replies, depth, actions }) {
  const list = replies.get(parent)
  if (!list) return null
  // Past three levels, two on a phone, replies stop stepping in and keep a readable width.
  return (
    <ul>
      {list.map((c) => (
        <Comment key={c.id} comment={c} replies={replies} depth={depth} actions={actions} />
      ))}
    </ul>
  )
}

function Thing() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [post, setPost] = useState(null)
  const [comments, setComments] = useState([])
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [failed, setFailed] = useState('')

  const load = useCallback(() => {
    setError(null)
    Promise.all([forum.post(id), forum.comments(id)])
      .then(([p, list]) => {
        setPost(p)
        setComments(Array.isArray(list) ? list : list.results)
      })
      .catch(setError)
  }, [id])
  useEffect(() => {
    setPost(null)
    load()
  }, [load])

  const replies = useMemo(() => {
    const ids = new Set(comments.map((c) => c.id))
    const map = new Map()
    for (const c of comments) {
      // A reply outlives the comment it answered, so bring orphans to the top.
      const parent = ids.has(c.parent) ? c.parent : null
      map.set(parent, [...(map.get(parent) ?? []), c])
    }
    return map
  }, [comments])

  const change = (cid, next) => setComments((list) => list.map((c) => (c.id === cid ? { ...c, ...next } : c)))
  const actions = {
    change,
    askDelete: (comment) => setDeleting({ comment }),
    add: async (content, parent = null) => {
      const made = await forum.createComment({ content, post: Number(id), parent })
      setComments((list) => [...list, made])
    },
    edit: async (cid, content) => {
      await forum.updateComment(cid, content)
      change(cid, { content })
    },
  }

  const remove = async () => {
    const { comment } = deleting
    setDeleting(null)
    setFailed('')
    try {
      if (comment) {
        await forum.deleteComment(comment.id)
        setComments((list) => list.filter((c) => c.id !== comment.id))
      } else {
        await forum.deletePost(id)
        navigate('/coop-forum', { replace: true })
      }
    } catch (e) {
      setFailed(e.message)
    }
  }

  if (error)
    return error.status === 404 ? (
      <div className="grid items-center gap-10 sm:grid-cols-[1fr_14rem]">
        <div>
          <h1 className="display text-4xl">That post is gone</h1>
          <p className="mt-4 text-lg text-ink-mid">Whoever wrote it may have deleted it.</p>
        </div>
        <Glyph of="dropped" className="max-sm:w-40" />
      </div>
    ) : (
      <Notice tone="bad" action={<button type="button" className="link" onClick={load}>Try again</button>}>
        {error.message}
      </Notice>
    )
  if (!post) return <Loading className="py-10">Opening the post…</Loading>

  const job = jobLine(post)
  return (
    <>
      <Page title={post.title} path={`/coop-forum/post/${id}`} />
      <article>
        {/* The employer's tile from the list unrolls into this band. */}
        {job ? (
          <div
            data-block=""
            data-course={post.organization || undefined}
            style={paintName(post.organization || job)}
            className="narrow flex min-h-[5.5rem] items-end rounded-[10px] px-5 py-4 text-lg font-semibold [overflow-wrap:anywhere] sm:min-h-[9rem] sm:px-7 sm:text-xl"
          >
            <p>{job}</p>
          </div>
        ) : (
          <Tile className="h-14 w-14 text-xl sm:h-24 sm:w-24 sm:text-3xl" />
        )}
        <div className="mt-8 flex gap-4 sm:mt-12 sm:gap-10">
        <div className="min-w-0 flex-1">
          <h1 className="rise display text-4xl [overflow-wrap:anywhere] [text-wrap:pretty]">{post.title}</h1>
          <div className="rise mt-4" style={{ '--i': 1 }}>
            <Byline item={post} />
          </div>
          <p className="rise mt-8 max-w-prose whitespace-pre-line text-lg [overflow-wrap:anywhere]" style={{ '--i': 2 }}>{post.content}</p>
          {post.user.id === user.id && (
            <div className="mt-6 flex gap-3">
              <button type="button" className="btn-line btn-small" onClick={() => setEditing(true)}>
                Edit
              </button>
              <button type="button" className="btn-line btn-small" onClick={() => setDeleting({})}>
                Delete
              </button>
            </div>
          )}
        </div>
        <Votes
          item={post}
          send={forum.votePost}
          onChange={(next) => setPost((p) => ({ ...p, ...next }))}
          what="this post"
        />
        </div>
      </article>
      {failed && <Notice tone="bad">{failed}</Notice>}

      <section aria-labelledby="comments" className="mt-16 max-w-[44rem]">
        <h2 id="comments" className="display mb-5 text-2xl">
          {comments.length ? (
            <>
              <Roll>{comments.length}</Roll> {comments.length === 1 ? 'comment' : 'comments'}
            </>
          ) : (
            'No comments yet'
          )}
        </h2>
        <Compose label="Add a comment" action="Comment" onSend={(text) => actions.add(text)} />
        <div className="mt-6">
          <Thread parent={null} replies={replies} depth={0} actions={actions} />
        </div>
      </section>

      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit your post">
        <PostForm
          post={post}
          onCancel={() => setEditing(false)}
          onSave={async (data) => {
            setPost({ ...post, ...(await forum.updatePost(id, data)) })
            setEditing(false)
          }}
        />
      </Dialog>
      <Confirm
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title={deleting?.comment ? 'Delete this comment?' : 'Delete this post?'}
        action="Delete it"
      >
        {deleting?.comment ? 'It disappears for everyone.' : 'The post and its comments disappear for everyone.'}
      </Confirm>
    </>
  )
}

export default function Post() {
  return (
    <Page title="Co-op forum" still>
      <MembersOnly>
        <div className="mx-auto max-w-page space-y-6 px-4 py-6 sm:px-6 sm:py-8">
          <Link to="/coop-forum" className="link inline-block">
            All posts
          </Link>
          <Thing />
        </div>
      </MembersOnly>
    </Page>
  )
}
