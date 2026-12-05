import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('NEXT_REDIRECT')
  }),
}))

import { redirect } from 'next/navigation'
import SignupPage from './page'

function render(callbackUrl?: string) {
  return SignupPage({ searchParams: Promise.resolve(callbackUrl ? { callbackUrl } : {}) } as never)
}

describe('/signup page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('sends code-only deployments to code sign-up, keeping the callback', async () => {
    vi.stubEnv('SIGNUP_MODE', 'code')
    await expect(render('/quizzes')).rejects.toThrow('NEXT_REDIRECT')
    expect(redirect).toHaveBeenCalledWith('/signup/code?callbackUrl=%2Fquizzes')
  })

  it('drops an unsafe callback when redirecting', async () => {
    vi.stubEnv('SIGNUP_MODE', 'code')
    await expect(render('//evil.com')).rejects.toThrow('NEXT_REDIRECT')
    expect(redirect).toHaveBeenCalledWith('/signup/code')
  })

  it('shows the open sign-up form when the deployment allows it', async () => {
    vi.stubEnv('SIGNUP_MODE', 'open')
    await render('/quizzes')
    expect(redirect).not.toHaveBeenCalled()
  })
})
