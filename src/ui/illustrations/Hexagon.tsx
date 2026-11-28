import { cn } from '@/lib/utils'
import { SOLID, type Tone } from './tones'

// A solid, decorative hexagon. Size and position come from className.
export function Hexagon({ tone = 'brand', className }: { tone?: Tone; className?: string }) {
  return <div aria-hidden="true" className={cn('clip-hexagon', SOLID[tone], className)} />
}
