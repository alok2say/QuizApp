// Every illustration the site uses, in one place. To add the real artwork,
// drop the file in public/home/ and set its src here; every page that shows
// <Illustration name="..."> picks it up. src: null shows a placeholder.
// width/height are the intrinsic display size (they set the aspect ratio).
export const ILLUSTRATIONS = {
  // hexagon, anatomy figure and the small hexagons, all in one image
  anatomy: {
    src: '/home/hero-anatomy.png',
    alt: 'Human figure showing the brain, thyroid, lungs, digestive organs and kidneys',
    width: 619,
    height: 668,
  },
  books: {
    src: '/home/icon-books.png',
    alt: 'A stack of books',
    width: 118,
    height: 118,
  },
  quiz: {
    src: '/home/icon-quiz.png',
    alt: 'An open book with a question mark',
    width: 118,
    height: 118,
  },
  knowledge: {
    src: '/home/icon-knowledge.png',
    alt: 'A graduation cap on a pile of books',
    width: 118,
    height: 118,
  },
  kolConnect: {
    src: '/home/kol-connect.png',
    alt: 'Three people around a stack of books, one holding up a lightbulb',
    width: 224,
    height: 231,
  },
  microConnect: {
    src: '/home/micro-connect.png',
    alt: 'A support agent with a headset working at a laptop, with a "Micro Connect" speech bubble',
    width: 229,
    height: 196,
  },
} satisfies Record<string, { src: string | null; alt: string; width: number; height: number }>

export type IllustrationName = keyof typeof ILLUSTRATIONS
