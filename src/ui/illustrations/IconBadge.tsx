import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TINT, type Tone } from './tones'

const SIZE = {
  sm: { circle: 'size-10', icon: 'size-5' },
  md: { circle: 'size-14', icon: 'size-7' },
  lg: { circle: 'size-24', icon: 'size-11' },
}

// A lucide icon in a tinted circle. Decorative: the text next to it carries the meaning.
export function IconBadge({
  icon: Icon,
  tone = 'brand',
  size = 'md',
  className,
}: {
  icon: LucideIcon
  tone?: Tone
  size?: keyof typeof SIZE
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full', TINT[tone], SIZE[size].circle, className)}
    >
      <Icon className={SIZE[size].icon} strokeWidth={1.75} />
    </span>
  )
}
