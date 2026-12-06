import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { EmptyState, Page, PageHeader, PageSkeleton } from './index'

const html = (node: React.ReactElement) => renderToStaticMarkup(node)

describe('layout primitives', () => {
  test('Page renders a centered main with the width class', () => {
    expect(html(<Page>x</Page>)).toMatch(/^<main class="[^"]*\bmx-auto\b[^"]*\bmax-w-3xl\b[^"]*">x<\/main>$/)
    expect(html(<Page width="narrow">x</Page>)).toContain('max-w-sm')
    expect(html(<Page width="wide">x</Page>)).toContain('max-w-5xl')
    expect(html(<Page width="full">x</Page>)).toContain('max-w-6xl')
  })

  test('PageHeader renders h1 then description', () => {
    const out = html(<PageHeader title="Quizzes" description="Pick one." />)
    expect(out.indexOf('<h1')).toBeGreaterThan(-1)
    expect(out.indexOf('<h1')).toBeLessThan(out.indexOf('Pick one.'))
    expect(out).toContain('text-muted-foreground')
  })

  test('PageHeader without description renders no paragraph', () => {
    expect(html(<PageHeader title="Quizzes" />)).not.toContain('<p')
  })

  test('PageHeader renders the action', () => {
    expect(html(<PageHeader title="Manage quizzes" action={<a href="/new">New quiz</a>} />)).toContain(
      '<a href="/new">New quiz</a>',
    )
  })

  test('EmptyState is a muted paragraph', () => {
    expect(html(<EmptyState>None yet.</EmptyState>)).toMatch(/^<p class="[^"]*text-muted-foreground[^"]*">None yet\.<\/p>$/)
  })

  test('PageSkeleton announces loading once and hides the placeholder shapes', () => {
    const out = html(<PageSkeleton />)
    expect(out).toContain('role="status"')
    expect(out).toContain('Loading…')
    expect(out).toContain('aria-hidden="true"')
    expect(out).toContain('max-w-3xl')
    expect(html(<PageSkeleton width="wide" layout="table" />)).toContain('max-w-5xl')
  })

  test('PageSkeleton shapes differ per layout; reader fills the window like the PDF view', () => {
    const count = (out: string) => out.split('data-slot="skeleton"').length - 1
    expect(count(html(<PageSkeleton layout="table" />))).toBeGreaterThan(count(html(<PageSkeleton layout="list" />)))
    const reader = html(<PageSkeleton layout="reader" />)
    expect(reader).toContain('flex-1')
    expect(reader).not.toContain('max-w-')
  })

  test('PageSkeleton cards: two columns of cards from small screens, like the Library list', () => {
    const out = html(<PageSkeleton layout="cards" />)
    expect(out).toContain('sm:grid-cols-2')
    expect(out.split('data-slot="skeleton"').length - 1).toBe(2 + 4) // title + description + 4 cards
  })

  test('PageSkeleton bodyOnly: just the shapes, for under a header that stays on screen', () => {
    const out = html(<PageSkeleton layout="grid" bodyOnly />)
    expect(out).toContain('role="status"')
    expect(out).not.toContain('<main')
    expect(out).not.toContain('h-9 w-56') // no title placeholder
  })
})
