import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { SiteHeader } from './SiteHeader'

const html = (user: Parameters<typeof SiteHeader>[0]['user']) =>
  renderToStaticMarkup(<SiteHeader user={user} signupHref="/signup/code" />)

describe('SiteHeader', () => {
  test('logged out: Contact, Sign up and Log in', () => {
    const out = html(null)
    expect(out).toContain('href="/contact"')
    expect(out).toContain('href="/signup/code"')
    expect(out).toContain('href="/login"')
    expect(out).not.toContain('Logged in as')
  })

  test('logged in: shows the email, linking to the profile, and no Log out', () => {
    const out = html({ role: 'USER', email: 'asha@example.com' })
    expect(out).toMatch(/<a[^>]*href="\/profile"[^>]*>[\s\S]*Logged in as[\s\S]*asha@example\.com/)
    expect(out).not.toContain('Log out')
    expect(out).not.toContain('href="/login"')
  })
})

describe('SiteHeader for admins', () => {
  test('one Admin link to the admin home; Codes and Users live there now', () => {
    const out = html({ role: 'ADMIN', email: 'admin@x.com' })
    expect(out).toContain('href="/admin"')
    expect(out).not.toContain('href="/admin/codes"')
    expect(out).not.toContain('href="/admin/users"')
    expect(out).not.toContain('href="/admin/quizzes"')
  })

  test('not an admin: no Admin link', () => {
    expect(html({ role: 'USER', email: 'a@b.com' })).not.toContain('href="/admin"')
  })
})
