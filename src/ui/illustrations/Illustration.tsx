import { ImageSlot } from './ImageSlot'
import { ILLUSTRATIONS, type IllustrationName } from './registry'

// One of the site's named illustrations (see registry.ts), e.g. <Illustration name="anatomy" />
export function Illustration({
  name,
  priority,
  className,
}: {
  name: IllustrationName
  priority?: boolean
  className?: string
}) {
  const { src, alt, width, height } = ILLUSTRATIONS[name]
  return <ImageSlot src={src} alt={alt} width={width} height={height} priority={priority} className={className} />
}
