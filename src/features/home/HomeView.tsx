import Link from 'next/link'
import {
  Award,
  BookOpen,
  CircleHelp,
  GraduationCap,
  ListChecks,
  Mail,
  Stethoscope,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { HexagonFrame, IconBadge, Illustration, Page, QuoteMark, type IllustrationName, type Tone } from '@/ui'

const FEATURES: { title: string; text: string; icon: LucideIcon; tone: Tone; href?: string }[] = [
  {
    title: 'PG Book Club',
    text: 'Whether you are preparing for exams, refining your clinical expertise or keeping up with the latest advances, the PG Book Club is your partner in academic and professional excellence.',
    icon: BookOpen,
    tone: 'indigo',
    href: '/library',
  },
  {
    title: 'Quiz',
    text: 'Test your knowledge and sharpen your skills. Our quizzes cover a wide range of endocrinology topics. Challenge yourself, track your progress and stay ahead in your academic journey.',
    icon: CircleHelp,
    tone: 'brand',
    href: '/quizzes',
  },
  {
    title: 'Knowledge Centre',
    text: 'Your one-stop hub for reliable, up-to-date endocrinology: in-depth research articles, expert opinions and clinical guidelines that keep you informed in your practice.',
    icon: GraduationCap,
    tone: 'teal',
  },
  {
    title: 'Contact Us',
    text: 'Questions about the platform, your account or the content? Get in touch and our team will get back to you.',
    icon: Mail,
    tone: 'sky',
  },
]

const CONNECT: { title: string; text: string; illustration: IllustrationName; panel: string }[] = [
  {
    title: 'KOL Connect',
    text: 'Connect with Key Opinion Leaders in endocrinology. Engage with renowned experts, join insightful discussions and gain perspectives that strengthen your clinical practice and knowledge.',
    illustration: 'kolConnect',
    panel: 'bg-panel-lavender',
  },
  {
    title: 'MICRO Connect',
    text: 'Reach the Micro Labs team for help, solutions or support. We are here to help with your challenges and find answers that fit your needs.',
    illustration: 'microConnect',
    panel: 'bg-panel-cyan',
  },
]

// the vertical offsets give the staggered row from the design (desktop only)
const OFFERINGS: { title: string; text: string; icon: LucideIcon; tone: Tone; offset: string }[] = [
  {
    title: 'Expert-led Tutorials',
    text: 'Video lessons on key endocrinology topics, from hormone physiology to advanced treatment.',
    icon: Video,
    tone: 'indigo',
    offset: 'md:mt-0',
  },
  {
    title: 'Interactive Quizzes',
    text: 'Well-structured quizzes that reinforce the essential concepts.',
    icon: ListChecks,
    tone: 'brand',
    offset: 'md:mt-24',
  },
  {
    title: 'Practice Sessions',
    text: 'Apply your knowledge to case-based scenarios and real-world endocrine challenges.',
    icon: Stethoscope,
    tone: 'teal',
    offset: 'md:mt-4',
  },
  {
    title: 'Assessments & Certifications',
    text: 'Structured assessments that measure your progress and show where to focus next.',
    icon: Award,
    tone: 'sky',
    offset: 'md:mt-14',
  },
]

export function HomeView({ signedIn }: { signedIn: boolean }) {
  return (
    <Page width="full">
      {/* Hero */}
      <section aria-labelledby="hero" className="grid items-center gap-10 md:grid-cols-2">
        <HexagonFrame className="mx-auto max-w-sm md:max-w-md">
          <Illustration name="anatomy" priority className="w-3/5" />
        </HexagonFrame>
        <div>
          <h1 id="hero" className="font-display text-4xl leading-tight sm:text-5xl">
            Endocrinology PG Platform!
          </h1>
          <p className="mt-3 text-xl sm:text-2xl">
            Empowering the future <strong className="font-semibold">Endocrinologists</strong>!
          </p>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            A trusted destination for medical students and professionals: peer-reviewed journals, current research
            and expert insight in endocrinology. Whether you are a student deepening your understanding or a
            practising clinician keeping up with the latest research, explore the platform and find what you need to
            advance your knowledge and improve patient care.
          </p>
          <Link
            href={signedIn ? '/quizzes' : '/login'}
            className={buttonVariants({ size: 'lg', className: 'mt-6 px-5' })}
          >
            {signedIn ? 'Browse quizzes' : 'Log in now'}
          </Link>
        </div>
      </section>

      {/* What the platform offers */}
      <section aria-label="Sections" className="mt-20 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((feature) => (
          <Card key={feature.title} className="relative overflow-visible pt-8">
            <IconBadge icon={feature.icon} tone={feature.tone} className="absolute -top-6 right-4 ring-4 ring-background" />
            <CardHeader>
              <CardTitle>
                <h2>
                  {feature.href ? (
                    <Link href={feature.href} className="after:absolute after:inset-0 hover:text-brand">
                      {feature.title}
                    </Link>
                  ) : (
                    feature.title
                  )}
                </h2>
              </CardTitle>
              <CardDescription className="leading-relaxed">{feature.text}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>

      {/* Connect panels */}
      <section aria-label="Connect" className="mt-16 grid gap-6 md:grid-cols-2">
        {CONNECT.map((item) => (
          <article
            key={item.title}
            className={cn('flex flex-col gap-6 rounded-2xl p-6 ring-1 ring-foreground/10 sm:flex-row sm:items-center', item.panel)}
          >
            <div className="flex-1">
              <h2 className="text-xl font-medium">{item.title}</h2>
              <p className="mt-2 leading-relaxed text-muted-foreground">{item.text}</p>
            </div>
            <Illustration name={item.illustration} className="w-40 shrink-0 self-center" />
          </article>
        ))}
      </section>

      {/* Offerings */}
      <section aria-labelledby="offerings" className="mt-24">
        <h2 id="offerings" className="text-center text-2xl font-semibold">
          What you&apos;ll find here
        </h2>
        <ul className="mt-12 grid gap-8 sm:grid-cols-2 md:grid-cols-4 md:items-start">
          {OFFERINGS.map((item) => (
            <li
              key={item.title}
              className={cn(
                'mx-auto flex w-full max-w-52 flex-col items-center rounded-full border px-5 pt-5 pb-16 text-center shadow-sm',
                item.offset,
              )}
            >
              <IconBadge icon={item.icon} tone={item.tone} size="lg" />
              <h3 className="mt-5 text-sm font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <Separator className="my-20" />

      {/* Quote */}
      <section aria-labelledby="quote" className="relative max-w-xl pt-6 pb-10">
        <QuoteMark side="open" className="absolute -top-2 left-0" />
        <div className="grid gap-6 rounded-3xl border px-8 py-10 sm:grid-cols-2 sm:items-center">
          <p className="text-2xl leading-snug font-bold">
            <span className="block pl-12">Exams</span>
            <span className="block">Expertise</span>
            <span className="block pl-6">Excellence</span>
          </p>
          <div>
            <h2 id="quote" className="font-medium">
              A Wholesome Exam Preparation
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Bridging the gap between preparation and practice. Your trusted source for exam success, clinical
              refinement and the latest medical advances.
            </p>
          </div>
        </div>
        <QuoteMark side="close" className="absolute right-0 -bottom-6" />
      </section>
    </Page>
  )
}
