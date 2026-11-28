import { BookOpen } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Hexagon, HexagonFrame, IconBadge, Illustration, ImageSlot, QuoteMark, ILLUSTRATIONS } from '@/ui'

const html = (node: React.ReactElement) => renderToStaticMarkup(node)

describe('illustrations', () => {
  test('Hexagon is a decorative hexagon in the chosen tone', () => {
    const out = html(<Hexagon tone="teal" className="size-12" />)
    expect(out).toContain('clip-hexagon')
    expect(out).toContain('bg-teal')
    expect(out).toContain('size-12')
    expect(out).toContain('aria-hidden="true"')
  })

  test('HexagonFrame wraps its content in the gradient hexagon', () => {
    const out = html(
      <HexagonFrame>
        <span>inside</span>
      </HexagonFrame>,
    )
    expect(out).toContain('clip-hexagon')
    expect(out).toContain('bg-linear-to-br')
    expect(out).toContain('<span>inside</span>')
  })

  test('HexagonFrame can drop the small decorative hexagons', () => {
    const count = (out: string) => out.split('clip-hexagon').length - 1
    const withDecorations = count(html(<HexagonFrame>x</HexagonFrame>))
    const without = count(html(<HexagonFrame decorations={false}>x</HexagonFrame>))
    expect(withDecorations).toBeGreaterThan(without)
    expect(html(<HexagonFrame decorations={false}>x</HexagonFrame>)).not.toContain('aria-hidden')
  })

  test('IconBadge renders the icon, decorative, in a tinted circle', () => {
    const out = html(<IconBadge icon={BookOpen} tone="brand" size="lg" />)
    expect(out).toContain('<svg')
    expect(out).toContain('rounded-full')
    expect(out).toContain('bg-brand/10')
    expect(out).toContain('aria-hidden="true"')
  })

  test('ImageSlot without a src shows a labelled placeholder', () => {
    const out = html(<ImageSlot src={null} alt="Human anatomy" width={400} height={480} />)
    expect(out).toContain('role="img"')
    expect(out).toContain('aria-label="Human anatomy"')
    expect(out).not.toContain('<img')
  })

  test('ImageSlot with a src renders the image with its alt text', () => {
    const out = html(<ImageSlot src="/home/anatomy.svg" alt="Human anatomy" width={400} height={480} />)
    expect(out).toContain('<img')
    expect(out).toContain('alt="Human anatomy"')
    expect(out).toContain('anatomy.svg')
  })

  test('Illustration looks its image up by name', () => {
    const out = html(<Illustration name="anatomy" />)
    expect(out).toContain(ILLUSTRATIONS.anatomy.alt)
  })

  test('a decorative Illustration has empty alt text', () => {
    const out = html(<Illustration name="books" decorative />)
    expect(out).toContain('alt=""')
    expect(out).not.toContain(ILLUSTRATIONS.books.alt)
  })

  test('a decorative placeholder is hidden from screen readers', () => {
    const out = html(<ImageSlot src={null} alt="" width={1} height={1} />)
    expect(out).toContain('aria-hidden="true"')
    expect(out).not.toContain('role="img"')
  })

  test('QuoteMark is decorative and points the right way', () => {
    expect(html(<QuoteMark side="open" />)).toContain('“')
    expect(html(<QuoteMark side="close" />)).toContain('”')
    expect(html(<QuoteMark side="open" />)).toContain('aria-hidden="true"')
  })
})
