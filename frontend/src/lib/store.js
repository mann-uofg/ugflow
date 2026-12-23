import { useEffect, useState } from 'react'

const alike = (a, b) => typeof a === typeof b && Array.isArray(a) === Array.isArray(b) && (a === null) === (b === null)

/** Keeps only what still has the shape the page expects. */
export function restore(initial, saved) {
  const good = Object.entries(saved ?? {}).filter(([key, value]) => key in initial && alike(value, initial[key]))
  return { ...initial, ...Object.fromEntries(good) }
}

/** State that survives a refresh. Kept in this browser only. */
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved ? restore(initial, JSON.parse(saved)) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Private windows can refuse storage. The page still works without it.
    }
  }, [key, value])
  return [value, setValue]
}

export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const relative = new Intl.RelativeTimeFormat('en-CA', { numeric: 'auto' })
const calendar = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })

export function ago(iso) {
  const then = new Date(iso)
  if (Number.isNaN(then.getTime())) return ''
  const minutes = Math.round((then - Date.now()) / 60000)
  if (minutes > -1) return 'just now'
  if (minutes > -60) return relative.format(minutes, 'minute')
  if (minutes > -1440) return relative.format(Math.round(minutes / 60), 'hour')
  if (minutes > -10080) return relative.format(Math.round(minutes / 1440), 'day')
  return calendar.format(then)
}

export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-CA')} ${n === 1 ? one : many}`
