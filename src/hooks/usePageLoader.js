import { useCallback, useRef, useState } from 'react'

export const COVER_MS = 760
export const LEAVE_MS = 1100
const MIN_INITIAL_MS = 1100
const MIN_SHOW_MS = 650
export const KEEP_LOADER = Symbol('keep-loader')
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))

export function usePageLoader(initialLabel = 'RWBZ') {
  const [ui, setUi] = useState({ active: true, label: initialLabel, instant: true })
  const holds = useRef(1)
  const released = useRef(false)
  const mountedAt = useRef(Date.now())
  const hide = useCallback(() => {
    holds.current = Math.max(0, holds.current - 1)
    if (holds.current === 0) setUi((current) => ({ ...current, active: false }))
  }, [])
  const release = useCallback(async () => {
    if (released.current) return
    released.current = true
    const left = MIN_INITIAL_MS - (Date.now() - mountedAt.current)
    if (left > 0) await wait(left)
    hide()
  }, [hide])
  const run = useCallback(async (label, task) => {
    holds.current += 1
    setUi({ active: true, label, instant: false })
    await wait(COVER_MS)
    const startedAt = Date.now()
    let result
    try {
      result = await task?.()
      await nextPaint()
    } finally {
      if (result !== KEEP_LOADER) {
        const left = MIN_SHOW_MS - (Date.now() - startedAt)
        if (left > 0) await wait(left)
        hide()
      }
    }
    return result
  }, [hide])
  return { loaderProps: ui, run, release }
}
