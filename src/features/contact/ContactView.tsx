import { Clock, Mail, MapPin, Phone, type LucideIcon } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { IconBadge, Page, PageHeader, type Tone } from '@/ui'

// Placeholder details until the real ones are decided
const CHANNELS: { title: string; icon: LucideIcon; tone: Tone; lines: string[]; href?: string }[] = [
  { title: 'Email', icon: Mail, tone: 'brand', lines: ['support@demoquizapp.example'], href: 'mailto:support@demoquizapp.example' },
  { title: 'Phone', icon: Phone, tone: 'teal', lines: ['+91 00000 00000'], href: 'tel:+910000000000' },
  { title: 'Office', icon: MapPin, tone: 'indigo', lines: ['DemoQuizApp Learning Pvt. Ltd.', '123 Sample Street, Andheri East', 'Mumbai 400 069, India'] },
  { title: 'Hours', icon: Clock, tone: 'sky', lines: ['Monday to Friday', '10:00 to 18:00 IST'] },
]

const FAQ: { q: string; a: string }[] = [
  {
    q: 'I forgot my password',
    a: 'Email us from the address on your account and we will help you reset it. If you know your current password, you can change it on your profile page.',
  },
  {
    q: 'My access code says it has already been used',
    a: 'Each code makes one account. If it is yours, log in with the code and your password. If not, email us the code and we will look into it.',
  },
  { q: 'Can I retake a quiz?', a: 'Most quizzes allow retakes; each quiz says so on the quiz list. Your profile shows every quiz you have attempted.' },
]

export function ContactView() {
  return (
    <Page width="wide">
      <PageHeader title="Contact us" description="Questions about your account, a quiz or the library? We usually reply within one working day." />

      <ul className="grid gap-4 sm:grid-cols-2">
        {CHANNELS.map((channel) => (
          <li key={channel.title}>
            <Card className="h-full">
              <CardHeader className="flex items-center gap-4">
                <IconBadge icon={channel.icon} tone={channel.tone} />
                <div className="min-w-0 space-y-1">
                  <CardTitle>
                    <h2>{channel.title}</h2>
                  </CardTitle>
                  <CardDescription>
                    {channel.lines.map((line, i) =>
                      i === 0 && channel.href ? (
                        <a key={line} href={channel.href} className="block break-all text-foreground underline underline-offset-4">
                          {line}
                        </a>
                      ) : (
                        <span key={line} className="block">
                          {line}
                        </span>
                      ),
                    )}
                  </CardDescription>
                </div>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>

      <Separator className="my-10" />

      <section aria-labelledby="faq">
        <h2 id="faq" className="mb-4 text-xl font-semibold tracking-tight">
          Common questions
        </h2>
        <Card>
          <CardContent className="grid gap-6">
            {FAQ.map((item) => (
              <div key={item.q} className="space-y-1">
                <h3 className="font-medium">{item.q}</h3>
                <p className="text-muted-foreground">{item.a}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </Page>
  )
}
