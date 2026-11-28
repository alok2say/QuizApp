// Every illustration the site uses, in one place. To add the real artwork,
// drop the file in public/home/ and set its src here; every page that shows
// <Illustration name="..."> picks it up. src: null shows a placeholder.
export const ILLUSTRATIONS = {
  anatomy: {
    src: null,
    alt: 'Human figure showing the brain, thyroid, lungs, digestive organs and kidneys',
    width: 360,
    height: 420,
  },
  kolConnect: {
    src: null,
    alt: 'Two people talking beside a stack of books and a lightbulb',
    width: 240,
    height: 200,
  },
  microConnect: {
    src: null,
    alt: 'A support agent with a headset working at a laptop',
    width: 240,
    height: 200,
  },
} satisfies Record<string, { src: string | null; alt: string; width: number; height: number }>

export type IllustrationName = keyof typeof ILLUSTRATIONS
