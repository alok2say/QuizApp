import { cn } from '@/lib/utils'
import { Hexagon } from './Hexagon'

// A large gradient hexagon that frames an image (the hero's anatomy figure),
// with optional small hexagons scattered around it. Width comes from className.
export function HexagonFrame({
  decorations = true,
  className,
  children,
}: {
  decorations?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('relative aspect-square w-full', className)}>
      <div className="clip-hexagon absolute inset-0 bg-linear-to-br from-indigo via-brand to-sky" />
      {/* clipped to the hexagon too, so a tall figure is cut off at its edge */}
      <div className="clip-hexagon absolute inset-0 flex items-end justify-center">{children}</div>
      {decorations && (
        <>
          <Hexagon tone="sky" className="absolute top-1/2 right-0 size-1/5 opacity-70" />
          <Hexagon tone="teal" className="absolute top-2/3 right-1/8 size-1/6 opacity-80" />
          <Hexagon tone="sky" className="absolute top-2/5 right-0 size-1/12 opacity-40" />
          <Hexagon tone="indigo" className="absolute bottom-0 left-1/12 size-1/8 opacity-80" />
        </>
      )}
    </div>
  )
}
