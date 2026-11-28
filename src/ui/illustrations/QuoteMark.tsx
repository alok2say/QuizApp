import { cn } from '@/lib/utils'

// A large decorative quotation mark in the display font
export function QuoteMark({ side, className }: { side: 'open' | 'close'; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('block font-display text-8xl leading-none text-brand select-none', className)}>
      {side === 'open' ? '“' : '”'}
    </span>
  )
}
