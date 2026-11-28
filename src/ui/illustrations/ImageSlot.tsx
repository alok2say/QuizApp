import Image from 'next/image'
import { ImageIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

// An image, or a labelled placeholder of the same shape until the file exists.
// width/height set the aspect ratio; the rendered size comes from className.
export function ImageSlot({
  src,
  alt,
  width,
  height,
  priority,
  className,
}: {
  src: string | null
  alt: string
  width: number
  height: number
  priority?: boolean
  className?: string
}) {
  if (!src) {
    // alt="" means decorative, as it does for <img>
    const a11y = alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true }
    return (
      <div
        {...a11y}
        style={{ aspectRatio: `${width} / ${height}` }}
        className={cn(
          'flex w-full items-center justify-center rounded-xl border border-dashed border-foreground/20 bg-muted/60 text-muted-foreground',
          className,
        )}
      >
        <ImageIcon aria-hidden="true" className="size-8 opacity-60" />
      </div>
    )
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      // SVGs are already resolution-independent; skip the optimizer for them
      unoptimized={src.endsWith('.svg')}
      className={cn('h-auto w-full', className)}
    />
  )
}
