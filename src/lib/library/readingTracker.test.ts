import { describe, expect, test, vi } from 'vitest'
import { createReadingTracker } from './readingTracker'

function setup() {
  let t = 0
  const track = vi.fn()
  const flush = vi.fn()
  const r = createReadingTracker({ slug: 'cardiology-chap-2', track, flush, now: () => t })
  return { r, track, flush, tick: (ms: number) => (t += ms), names: () => track.mock.calls.map((c) => c[0]) }
}

describe('createReadingTracker', () => {
  test('load → opened; page changes → milestones; leaving → summary, then sent at once', () => {
    const { r, track, flush, tick, names } = setup()
    r.loaded(8)
    expect(track).toHaveBeenLastCalledWith('pdf_opened', { slug: 'cardiology-chap-2', pageCount: 8 })
    r.pageChanged(4)
    tick(90_000)
    r.left()
    expect(names()).toEqual(['pdf_opened', 'pdf_progress', 'pdf_progress', 'pdf_closed'])
    expect(track).toHaveBeenLastCalledWith('pdf_closed', expect.objectContaining({ furthestPage: 4, seconds: 90, status: 'in_progress' }))
    expect(flush).toHaveBeenCalledTimes(1)
  })

  test('hiding the tab ends the session; coming back starts a new one at the current page', () => {
    const { r, track, tick, names } = setup()
    r.loaded(8)
    r.pageChanged(6)
    tick(60_000)
    r.hidden()
    tick(3600_000) // away for an hour: not counted
    r.visible()
    tick(30_000)
    r.pageChanged(8)
    r.left()
    const closes = track.mock.calls.filter((c) => c[0] === 'pdf_closed').map((c) => c[1])
    expect(closes).toEqual([
      expect.objectContaining({ furthestPage: 6, seconds: 60, status: 'in_progress' }),
      expect.objectContaining({ furthestPage: 8, seconds: 30, status: 'completed' }),
    ])
    // the second session doesn't resend 25 / 50 / 75 %
    expect(names().filter((n) => n === 'pdf_progress')).toHaveLength(4)
  })

  test('before the PDF has loaded, nothing is sent; a load after leaving is ignored', () => {
    const { r, track } = setup()
    r.pageChanged(3)
    r.hidden()
    r.left()
    r.loaded(8)
    expect(track).not.toHaveBeenCalled()
  })

  test('after leaving, nothing more is sent', () => {
    const { r, track } = setup()
    r.loaded(8)
    r.left()
    r.left()
    r.visible()
    r.pageChanged(5)
    r.hidden()
    expect(track.mock.calls.map((c) => c[0])).toEqual(['pdf_opened', 'pdf_closed'])
  })

  test('the PDF failing to load is recorded', () => {
    const { r, track } = setup()
    r.failed('timeout')
    expect(track).toHaveBeenCalledWith('pdf_load_failed', { slug: 'cardiology-chap-2', kind: 'timeout' })
  })

  test('an unknown failure kind is recorded as a document failure', () => {
    const { r, track } = setup()
    r.failed('weird' as never)
    expect(track).toHaveBeenCalledWith('pdf_load_failed', { slug: 'cardiology-chap-2', kind: 'document' })
  })
})
