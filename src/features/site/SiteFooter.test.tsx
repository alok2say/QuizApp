import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { SiteFooter } from './SiteFooter'

describe('SiteFooter', () => {
  test('says how the site uses its cookie and links to contact', () => {
    const out = renderToStaticMarkup(<SiteFooter />)
    expect(out).toMatch(/first-party cookie/i)
    expect(out).toMatch(/no ads/i)
    expect(out).toContain('href="/contact"')
  })
})
