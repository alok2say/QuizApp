import { ImageSlot } from './ImageSlot'
import { ILLUSTRATIONS, type IllustrationName } from './registry'

// One of the site's named illustrations (see registry.ts), e.g. <Illustration name="anatomy" />.
// decorative: the text beside it already says what it shows, so screen readers skip it.
export function Illustration({
  name,
  decorative,
  priority,
  className,
}: {
  name: IllustrationName
  decorative?: boolean
  priority?: boolean
  className?: string
}) {
  const { src, alt, width, height } = ILLUSTRATIONS[name]
  return (
    <ImageSlot
      src={src}
      alt={decorative ? '' : alt}
      width={width}
      height={height}
      priority={priority}
      className={className}
    />
  )
}
