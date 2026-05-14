import { Shield, Database, Globe2 } from 'lucide-react';
import { FEATURES_HEADING, FEATURES_SUBTEXT } from '../../constants';

export function FeaturesSection() {
  return (
    <section className="flex w-full flex-col items-center pb-20 pt-16">
      {/* Header */}
      <div className="mb-16 max-w-2xl text-center">
        <h2 className="mb-4 text-3xl font-bold text-text-main md:text-4xl">{FEATURES_HEADING}</h2>
        <p className="text-sm leading-relaxed text-text-dim md:text-base">{FEATURES_SUBTEXT}</p>
      </div>

      {/* Bento Grid */}
      <div className="grid w-full auto-rows-[minmax(200px,_auto)] grid-cols-1 gap-6 md:grid-cols-12">
        {/* Top Left - RESP Support (Col Span 7) */}
        <div className="group relative flex flex-col justify-between overflow-hidden rounded-[32px] border border-surface-border bg-surface p-8 shadow-sm transition-shadow duration-500 hover:shadow-xl md:col-span-7">
          <div className="from-primary/5 absolute inset-0 bg-gradient-to-br to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

          <div className="relative z-10">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-surface-border bg-background-app text-primary shadow-sm">
              <Database className="h-6 w-6" />
            </div>
            <h3 className="mb-4 text-2xl font-bold text-text-main">100% RESP Compatibility</h3>
            <p className="max-w-md text-base leading-relaxed text-text-dim">
              Full compatibility with the Redis Serialization Protocol. Use your existing drivers,
              tools, and libraries without changing a single line of code.
            </p>
          </div>

          <div className="relative z-10 mt-8 flex items-center gap-3">
            <input
              type="text"
              value="redis-cli -h us-east-1.rediscloud.com -p 6379"
              className="w-full max-w-[350px] rounded-xl border border-surface-border bg-background-app px-4 py-3 font-mono text-sm text-text-main shadow-inner"
              readOnly
            />
            <button className="hover:bg-dark/90 rounded-xl border border-dark bg-dark px-6 py-3 font-mono text-sm text-white shadow-md transition-colors">
              CONNECT
            </button>
          </div>
        </div>

        {/* Top Right - Isolation (Col Span 5) */}
        <div className="group relative flex flex-col justify-center overflow-hidden rounded-[32px] border border-surface-border bg-surface p-8 shadow-sm transition-shadow duration-500 hover:shadow-xl md:col-span-5">
          <div className="bg-primary/5 group-hover:bg-primary/10 pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full blur-[80px] transition-colors duration-500" />

          <div className="relative z-10">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-surface-border bg-background-app text-primary shadow-sm">
              <Shield className="h-6 w-6" />
            </div>
            <h3 className="mb-4 text-2xl font-bold text-text-main">Complete Isolation</h3>
            <p className="text-base leading-relaxed text-text-dim">
              Hard kernel-level boundaries between tenants. No noisy neighbor problems. Your data is
              encrypted at rest and in transit.
            </p>
          </div>
        </div>

        {/* Bottom Left - Edge (Col Span 4) */}
        <div className="group relative flex flex-col justify-between overflow-hidden rounded-[32px] border border-surface-border bg-surface p-8 shadow-sm transition-shadow duration-500 hover:shadow-xl md:col-span-4">
          <div className="relative z-10">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-surface-border bg-background-app text-primary shadow-sm">
              <Globe2 className="h-6 w-6" />
            </div>
            <h3 className="mb-3 text-2xl font-bold text-text-main">Global Edge Network</h3>
            <p className="mb-8 text-base leading-relaxed text-text-dim">
              Deploy your caches instantly to data centers close to your users to ensure
              sub-millisecond latency.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap gap-2">
            <span className="rounded-lg border border-surface-border bg-background-app px-3 py-1.5 font-mono text-xs text-text-dim shadow-sm">
              US-EAST
            </span>
            <span className="bg-primary/10 border-primary/20 rounded-lg border px-3 py-1.5 font-mono text-xs text-primary shadow-sm">
              EU-CENTRAL
            </span>
            <span className="rounded-lg border border-surface-border bg-background-app px-3 py-1.5 font-mono text-xs text-text-dim shadow-sm">
              AP-SOUTH
            </span>
          </div>
        </div>

        {/* Bottom Right - Analytics (Col Span 8) */}
        <div className="group relative flex min-h-[350px] flex-col justify-end overflow-hidden rounded-[32px] border border-surface-border bg-dark p-0 shadow-sm transition-shadow duration-500 hover:shadow-xl md:col-span-8">
          {/* Background Image */}
          <div className="absolute inset-0 z-0">
            <img
              src="/neural-wave.png"
              alt="Prometheus Analytics"
              className="h-full w-full object-cover object-center opacity-60 transition-opacity duration-700 group-hover:opacity-80"
            />
            <div className="via-dark/60 absolute inset-0 bg-gradient-to-t from-dark to-transparent" />
          </div>

          <div className="relative z-10 p-8 pt-24">
            <h3 className="mb-2 text-2xl font-bold text-white">Prometheus Metrics & Telemetry</h3>
            <p className="max-w-md text-base leading-relaxed text-white/60">
              Export detailed latency, hit rates, and throughput metrics directly to your existing
              Prometheus or Grafana stack. Deep insight into your memory usage.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
