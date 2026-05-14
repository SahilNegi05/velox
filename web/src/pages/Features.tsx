import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { Button } from '../components/ui/Button';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Activity, Key, Server, Users, Copy, CheckCircle2, Box } from 'lucide-react';
import { APP_NAME, APP_NAME_LOWER } from '../constants';

export default function Features() {
  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background-app font-sans text-text-main">
      <div className="absolute left-0 top-0 z-50 w-full px-6">
        <div className="mx-auto w-full max-w-6xl">
          <Navbar />
        </div>
      </div>

      <main className="relative z-10 w-full flex-1 pt-20">
        {/* Subtle, minimal background glow */}
        <div className="bg-primary/10 pointer-events-none absolute left-[50%] top-[10%] h-[400px] w-[800px] -translate-x-1/2 rounded-full mix-blend-multiply blur-[150px] dark:mix-blend-lighten" />

        {/* Minimal Hero Section */}
        <section className="relative flex flex-col items-center justify-center pb-24 pt-32 text-center">
          <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8 inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-text-dim shadow-sm"
            >
              <Box className="h-4 w-4 text-primary" /> Platform Features
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="mb-6 text-5xl font-black leading-[1.05] tracking-tight text-text-main md:text-7xl"
            >
              Everything you need to <br className="hidden md:block" />
              manage your cache.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mx-auto max-w-2xl text-lg font-light leading-relaxed text-text-dim md:text-xl"
            >
              We built the dashboard we wanted to use. Provision instances, monitor real-time
              telemetry, and manage access keys—all from a beautifully minimal interface.
            </motion.p>
          </div>
        </section>

        {/* Minimal Bento Grid with Actual UI Mockups */}
        <section className="relative z-20 mx-auto mb-32 grid max-w-6xl grid-cols-1 gap-6 px-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Feature 1: Metrics (Large) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="group col-span-1 flex flex-col justify-between rounded-[32px] border border-surface-border bg-surface p-8 shadow-sm transition-all duration-300 hover:shadow-xl lg:col-span-2"
          >
            <div>
              <div className="bg-primary/10 mb-6 flex h-12 w-12 items-center justify-center rounded-2xl text-primary">
                <Activity className="h-6 w-6" />
              </div>
              <h3 className="mb-3 text-3xl font-bold tracking-tight text-text-main">
                Real-time Telemetry
              </h3>
              <p className="mb-8 max-w-md leading-relaxed text-text-dim">
                Monitor operations per second, cache hit ratios, and latency in real-time. No
                third-party tools required.
              </p>
            </div>

            {/* UI Mockup: Line Chart */}
            <div className="group-hover:border-primary/30 relative flex h-48 w-full flex-col justify-between overflow-hidden rounded-2xl border border-surface-border bg-background-app p-6 transition-colors">
              <div className="relative z-10 flex items-center justify-between">
                <span className="text-sm font-bold text-text-main">Ops/sec</span>
                <span className="bg-primary/10 rounded px-2 py-1 font-mono text-sm text-primary">
                  2,450
                </span>
              </div>

              {/* Fake Chart Lines */}
              <div className="absolute bottom-0 left-0 flex h-32 w-full items-end gap-2 px-6 opacity-80">
                {[40, 55, 45, 70, 60, 85, 75, 90, 80, 100].map((height, i) => (
                  <div
                    key={i}
                    className="from-primary/20 to-primary/5 flex-1 rounded-t-sm bg-gradient-to-t"
                    style={{ height: `${height}%` }}
                  >
                    <div className="h-1 w-full rounded-t-sm bg-primary"></div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Feature 2: API Keys (Small) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="group col-span-1 flex flex-col justify-between rounded-[32px] border border-surface-border bg-surface p-8 shadow-sm transition-all duration-300 hover:shadow-xl"
          >
            <div>
              <div className="bg-accent/10 mb-6 flex h-12 w-12 items-center justify-center rounded-2xl text-accent">
                <Key className="h-6 w-6" />
              </div>
              <h3 className="mb-3 text-2xl font-bold tracking-tight text-text-main">
                API Key Management
              </h3>
              <p className="mb-8 leading-relaxed text-text-dim">
                Secure your programmatic access. Generate, roll, and revoke keys instantly with
                granular permission scopes.
              </p>
            </div>

            {/* UI Mockup: API Key */}
            <div className="group-hover:border-accent/30 flex w-full items-center justify-between rounded-2xl border border-surface-border bg-background-app p-5 transition-colors">
              <div className="flex flex-col">
                <span className="mb-1 text-xs font-bold uppercase tracking-wider text-text-dim">
                  Production Key
                </span>
                <span className="font-mono text-sm text-text-main">sk_live_••••••••</span>
              </div>
              <button className="flex h-8 w-8 items-center justify-center rounded-full border border-surface-border bg-surface text-text-dim transition-colors hover:bg-surface-border hover:text-text-main">
                <Copy className="h-3 w-3" />
              </button>
            </div>
          </motion.div>

          {/* Feature 3: Workspaces (Small) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="group col-span-1 flex flex-col justify-between rounded-[32px] border border-surface-border bg-surface p-8 shadow-sm transition-all duration-300 hover:shadow-xl"
          >
            <div>
              <div className="bg-secondary/20 text-secondary-foreground mb-6 flex h-12 w-12 items-center justify-center rounded-2xl dark:text-white">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="mb-3 text-2xl font-bold tracking-tight text-text-main">
                Multi-Tenant Workspaces
              </h3>
              <p className="mb-8 leading-relaxed text-text-dim">
                Isolate environments and billing. Create multiple workspaces to separate staging
                from production effortlessly.
              </p>
            </div>

            {/* UI Mockup: Tenant Switcher */}
            <div className="w-full rounded-2xl border border-surface-border bg-background-app p-2">
              <div className="flex items-center gap-3 rounded-xl border border-surface-border bg-surface p-3 shadow-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-primary to-accent text-sm font-bold text-white">
                  A
                </div>
                <div className="flex flex-1 flex-col">
                  <span className="text-sm font-bold text-text-main">Acme Corp</span>
                  <span className="text-xs text-text-dim">Pro Plan</span>
                </div>
                <CheckCircle2 className="h-4 w-4 text-primary" />
              </div>
            </div>
          </motion.div>

          {/* Feature 4: Instances (Large) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
            className="group relative col-span-1 overflow-hidden rounded-[32px] border border-surface-border bg-dark p-8 shadow-xl md:p-12 lg:col-span-2"
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(184,164,255,0.1),transparent)]" />
            <div className="relative z-10 flex flex-col items-center justify-between gap-12 md:flex-row">
              <div className="max-w-md">
                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white">
                  <Server className="h-6 w-6" />
                </div>
                <h3 className="mb-4 text-3xl font-bold tracking-tight text-white md:text-4xl">
                  Instant Provisioning
                </h3>
                <p className="mb-8 text-lg leading-relaxed text-white/60">
                  Deploy a new cluster to any global region in less than 5 seconds. Our control
                  plane handles the routing, replication, and failover automatically.
                </p>
                <Link
                  to="/dashboard/instances"
                  className="inline-flex items-center font-bold text-primary transition-colors hover:text-primary-hover"
                >
                  View Instances <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </div>

              {/* UI Mockup: Instance List */}
              <div className="group-hover:border-primary/30 relative z-10 w-full flex-1 rounded-2xl border border-white/10 bg-[#05050A]/80 p-4 shadow-2xl backdrop-blur-xl transition-colors">
                <div className="space-y-3">
                  {/* Instance 1 */}
                  <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 p-4">
                    <div className="flex items-center gap-4">
                      <div className="relative flex h-3 w-3">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75"></span>
                        <span className="relative inline-flex h-3 w-3 rounded-full bg-accent"></span>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">prod-eu-central</p>
                        <p className="mt-1 font-mono text-xs text-white/40">redis.velox.io:6379</p>
                      </div>
                    </div>
                    <span className="rounded bg-white/10 px-2 py-1 text-xs text-white/70">
                      Frankfurt
                    </span>
                  </div>
                  {/* Instance 2 */}
                  <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 p-4">
                    <div className="flex items-center gap-4">
                      <div className="relative flex h-3 w-3">
                        <span className="relative inline-flex h-3 w-3 rounded-full bg-yellow-500"></span>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">staging-us-east</p>
                        <p className="mt-1 font-mono text-xs text-white/40">Deploying...</p>
                      </div>
                    </div>
                    <span className="rounded bg-white/10 px-2 py-1 text-xs text-white/70">
                      N. Virginia
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Integration / Code Section */}
        <section className="relative z-20 mx-auto mb-32 max-w-6xl px-6">
          <div className="relative flex flex-col items-center gap-16 overflow-hidden rounded-[40px] border border-surface-border bg-dark p-8 shadow-xl md:p-16 lg:flex-row">
            <div className="from-primary/10 pointer-events-none absolute right-0 top-0 h-full w-1/2 bg-gradient-to-l to-transparent"></div>

            <div className="flex-1">
              <h2 className="mb-6 text-3xl font-black tracking-tight text-white md:text-5xl">
                Connect in seconds. <br />
                Zero refactoring.
              </h2>
              <p className="mb-8 text-lg leading-relaxed text-white/60">
                {APP_NAME} provides 100% wire compatibility with Redis. You don't need to learn a
                new SDK or rewrite your application logic. Just swap your connection string and
                instantly gain global scale.
              </p>
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/20 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-primary">
                    1
                  </div>
                  <span className="text-white/80">Generate your API Key in the dashboard</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-primary/20 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-primary">
                    2
                  </div>
                  <span className="text-white/80">Update your REDIS_URL environment variable</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-primary/20 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-primary">
                    3
                  </div>
                  <span className="text-white/80">Deploy your app</span>
                </div>
              </div>
            </div>

            <div className="group relative w-full flex-1">
              <div className="bg-primary/20 group-hover:bg-primary/30 pointer-events-none absolute inset-0 rounded-full blur-[50px] transition-colors duration-500"></div>
              <div className="relative z-10 rounded-2xl border border-white/10 bg-[#05050A] p-6 font-mono text-sm shadow-2xl">
                <div className="mb-6 flex gap-2 border-b border-white/5 pb-4">
                  <span className="rounded bg-white/5 px-3 py-1 text-xs text-white/50">
                    node.js
                  </span>
                  <span className="px-3 py-1 text-xs text-white/30">python</span>
                  <span className="px-3 py-1 text-xs text-white/30">go</span>
                </div>
                <pre className="overflow-x-auto leading-relaxed text-white/80">
                  <code>
                    <span className="text-pink-400">import</span> {'{'} createClient {'}'}{' '}
                    <span className="text-pink-400">from</span>{' '}
                    <span className="text-green-300">'redis'</span>;
                    <br />
                    <br />
                    <span className="italic text-white/40">
                      // Just swap out your standard Redis URL
                    </span>
                    <br />
                    <span className="text-pink-400">const</span> client = createClient({'{'}
                    <br />
                    {'  '}url:{' '}
                    <span className="text-green-300">
                      `redis://default:sk_live_123@redis.${APP_NAME_LOWER}.io:6379`
                    </span>
                    <br />
                    {'}'});
                    <br />
                    <br />
                    <span className="text-pink-400">await</span> client.connect();
                    <br />
                    <span className="text-pink-400">await</span> client.set(
                    <span className="text-green-300">'key'</span>,{' '}
                    <span className="text-green-300">'value'</span>);
                  </code>
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* Global Infrastructure Section */}
        <section className="mx-auto mb-32 max-w-6xl px-6 text-center">
          <h2 className="mb-6 text-3xl font-black tracking-tight text-text-main md:text-5xl">
            Deploy anywhere.
          </h2>
          <p className="mx-auto mb-16 max-w-2xl text-lg text-text-dim">
            Our hardware-accelerated nodes are strategically placed in top-tier data centers around
            the world to guarantee sub-millisecond routing.
          </p>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              'us-east-1 (N. Virginia)',
              'eu-central-1 (Frankfurt)',
              'ap-northeast-1 (Tokyo)',
              'sa-east-1 (São Paulo)',
            ].map((region, i) => (
              <div
                key={i}
                className="hover:border-primary/30 flex flex-col items-center justify-center gap-3 rounded-2xl border border-surface-border bg-surface p-6 transition-colors"
              >
                <div className="h-3 w-3 animate-pulse rounded-full bg-accent shadow-[0_0_10px_rgba(231,255,87,0.5)]"></div>
                <span className="text-sm font-bold text-text-main">{region}</span>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ Section */}
        <section className="mx-auto mb-32 max-w-3xl px-6">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-black tracking-tight text-text-main md:text-5xl">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="space-y-4">
            {[
              {
                q: 'Do I need to change my application code?',
                a: `No. ${APP_NAME} is completely compatible with standard Redis clients. You only need to update your connection string.`,
              },
              {
                q: 'How is billing calculated?',
                a: 'We bill based on the peak operations per second (Ops/sec) and total storage utilized. There are no hidden bandwidth egress fees.',
              },
              {
                q: 'Can I restrict API keys to specific IPs?',
                a: 'Yes. In the API Keys dashboard, you can define strict IP allowlists and granular read/write permissions per key.',
              },
              {
                q: 'Is there a free tier?',
                a: 'Yes! Every new account gets a free developer instance capable of 10,000 ops/sec to test and build with.',
              },
            ].map((faq, i) => (
              <div key={i} className="rounded-2xl border border-surface-border bg-surface p-6">
                <h3 className="mb-2 text-lg font-bold text-text-main">{faq.q}</h3>
                <p className="text-text-dim">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="relative z-20 mb-32 flex flex-col items-center px-6 text-center">
          <h3 className="mb-8 text-4xl font-black tracking-tight text-text-main md:text-5xl">
            Ready to see it in action?
          </h3>
          <Link to="/signup">
            <Button
              size="lg"
              className="rounded-full bg-text-main px-12 py-6 text-lg font-bold text-background-app shadow-xl transition-all hover:scale-105 hover:opacity-90"
            >
              Create an Account <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </section>
      </main>

      <div className="relative z-50 border-t border-surface-border">
        <Footer />
      </div>
    </div>
  );
}
