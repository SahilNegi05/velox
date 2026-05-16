import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Label } from '../components/ui/Label';
import { Textarea } from '../components/ui/Textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/Select';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, CreditCard, Terminal, Activity } from 'lucide-react';
import { motion } from 'framer-motion';

const RESOURCES = [
  {
    title: 'Documentation',
    desc: 'Guides, quickstarts, and architectural overviews.',
    icon: BookOpen,
    link: '/docs',
  },
  {
    title: 'Billing FAQ',
    desc: 'Understanding limits, overages, and invoices.',
    icon: CreditCard,
    link: '/pricing',
  },
  {
    title: 'CLI Reference',
    desc: 'Commands to manage your clusters locally.',
    icon: Terminal,
    link: '/docs#cli',
  },
  {
    title: 'System Status',
    desc: 'All systems operational.',
    icon: Activity,
    link: '#',
    status: 'online',
  },
];

export default function Support() {
  return (
    <div className="selection:bg-primary/30 relative flex min-h-screen w-full flex-col bg-background-app font-sans text-text-main">
      <div className="bg-background-app/80 sticky top-0 z-50 w-full border-b border-surface-border px-6 backdrop-blur-md">
        <div className="mx-auto w-full max-w-6xl">
          <Navbar />
        </div>
      </div>

      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-16 px-6 py-24 md:py-32 lg:grid-cols-12 lg:gap-24">
        {/* Left Column: Form */}
        <div className="col-span-1 flex flex-col justify-start lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <h1 className="mb-6 text-5xl font-black tracking-tighter text-text-main md:text-7xl">
              Contact <br />
              <span className="text-primary">Support.</span>
            </h1>
            <p className="mb-12 max-w-lg text-lg leading-relaxed text-text-dim">
              Whether you're debugging a tricky latency issue or need to bump your enterprise plan
              limits, our engineering team is here to help.
            </p>
          </motion.div>

          <motion.form
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
            className="flex w-full max-w-lg flex-col gap-6"
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" placeholder="Jane Doe" />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="jane@company.com" />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="topic">Issue Type</Label>
              <Select defaultValue="technical">
                <SelectTrigger id="topic">
                  <SelectValue placeholder="Select a topic..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="technical">Technical Issue</SelectItem>
                  <SelectItem value="billing">Billing / Limits</SelectItem>
                  <SelectItem value="sales">Enterprise Sales</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="message">Message</Label>
              <Textarea id="message" rows={5} placeholder="How can we help?" />
            </div>

            <Button
              size="lg"
              className="mt-2 w-full rounded-xl bg-primary py-6 font-bold tracking-tight text-white hover:bg-primary-hover"
            >
              Submit Ticket
            </Button>
          </motion.form>
        </div>

        {/* Right Column: Resources */}
        <div className="col-span-1 flex flex-col pt-4 lg:col-span-5 lg:pt-0">
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: 'easeOut' }}
            className="flex flex-col gap-6"
          >
            <h3 className="mb-2 border-b border-surface-border pb-4 text-sm font-bold uppercase tracking-widest text-text-dim">
              Helpful Resources
            </h3>

            <div className="flex flex-col">
              {RESOURCES.map((item, idx) => (
                <Link
                  key={idx}
                  to={item.link}
                  className="group -mx-5 flex items-start gap-4 rounded-2xl p-5 transition-colors hover:bg-surface"
                >
                  <div className="mt-1 text-text-dim transition-colors group-hover:text-primary">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="mb-1 flex items-center gap-3">
                      <h4 className="text-base font-bold text-text-main transition-colors group-hover:text-primary">
                        {item.title}
                      </h4>
                      {item.status === 'online' && (
                        <span className="bg-accent/10 flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-accent">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                          Online
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-text-dim">{item.desc}</p>
                  </div>
                  <ArrowUpRight className="h-5 w-5 -translate-x-2 translate-y-2 text-text-dim opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100" />
                </Link>
              ))}
            </div>

            <div className="bg-primary/5 border-primary/20 mt-8 rounded-2xl border p-6">
              <h4 className="mb-2 font-bold text-primary">Enterprise Support</h4>
              <p className="mb-4 text-sm leading-relaxed text-text-dim">
                Enterprise customers receive 24/7 dedicated phone support and a shared Slack
                channel.
              </p>
              <Link
                to="/pricing"
                className="flex items-center gap-1.5 text-sm font-bold text-text-main transition-colors hover:text-primary"
              >
                View Enterprise Plans <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
