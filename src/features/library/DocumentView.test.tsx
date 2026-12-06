import { renderToString } from 'react-dom/server'
import { describe, expect, test, vi } from 'vitest'

// if the server render ever pulled the viewer in, this would show up
vi.mock('./TrackedPdfReader', () => ({ TrackedPdfReader: () => <div data-testid="viewer" /> }))

import { DocumentView } from './DocumentView'

const doc = { slug: 'cardio-algo', title: 'Cardiology algorithms', description: '', pageCount: 22, src: '/pdfs/cardio-algo.pdf' }

describe('DocumentView', () => {
  test('the server sends a placeholder; the PDF viewer loads in the browser afterwards', () => {
    const html = renderToString(<DocumentView doc={doc} />)
    expect(html).toContain('Cardiology algorithms')
    expect(html).toContain('Loading the document…')
    expect(html).not.toContain('data-testid="viewer"')
  })
})
