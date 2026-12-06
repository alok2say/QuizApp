import { notFound } from 'next/navigation'
import { getDocument } from '@/lib/library/catalog'
import { getCurrentUser } from '@/lib/session'
import { record } from '@/lib/analytics'
import { DocumentView } from '@/features/library/DocumentView'

export default async function LibraryDocumentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const doc = getDocument(slug)
  if (!doc) {
    notFound()
  }

  // public page: the user id is there only when logged in
  record('library_doc_opened', { slug }, { userId: (await getCurrentUser())?.id ?? null })
  return <DocumentView doc={doc} />
}
