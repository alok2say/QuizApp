// The brand colors an illustration can be drawn in. Values live in globals.css.
export type Tone = 'brand' | 'teal' | 'indigo' | 'sky'

export const SOLID: Record<Tone, string> = {
  brand: 'bg-brand',
  teal: 'bg-teal',
  indigo: 'bg-indigo',
  sky: 'bg-sky',
}

// a light wash of the tone with the tone itself as the foreground
export const TINT: Record<Tone, string> = {
  brand: 'bg-brand/10 text-brand',
  teal: 'bg-teal/15 text-teal',
  indigo: 'bg-indigo/10 text-indigo',
  sky: 'bg-sky/20 text-brand',
}
