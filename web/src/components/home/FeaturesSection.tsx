import { Shield, Database, Globe2 } from 'lucide-react';
import { FEATURES_HEADING, FEATURES_SUBTEXT } from '../../constants';

export function FeaturesSection() {
  return (
    <section className="w-full pt-16 pb-20 flex flex-col items-center">
      {/* Header */}
      <div className="text-center mb-16 max-w-2xl">
        <h2 className="text-3xl md:text-4xl font-bold text-text-main mb-4">{FEATURES_HEADING}</h2>
        <p className="text-text-dim text-sm md:text-base leading-relaxed">
          {FEATURES_SUBTEXT}
        </p>
      </div>

      {/* Bento Grid */}
      <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-6 auto-rows-[minmax(200px,_auto)]">
        
        {/* Top Left - RESP Support (Col Span 7) */}
        <div className="md:col-span-7 rounded-[32px] bg-surface border border-surface-border p-8 flex flex-col justify-between group relative overflow-hidden shadow-sm hover:shadow-xl transition-shadow duration-500">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          
          <div className="relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-background-app border border-surface-border flex items-center justify-center mb-6 text-primary shadow-sm">
              <Database className="w-6 h-6" />
            </div>
            <h3 className="text-2xl font-bold text-text-main mb-4">100% RESP Compatibility</h3>
            <p className="text-text-dim text-base leading-relaxed max-w-md">
              Full compatibility with the Redis Serialization Protocol. Use your existing drivers, tools, and libraries without changing a single line of code.
            </p>
          </div>

          <div className="mt-8 flex items-center gap-3 relative z-10">
            <input 
              type="text" 
              value="redis-cli -h us-east-1.rediscloud.com -p 6379" 
              className="bg-background-app border border-surface-border rounded-xl px-4 py-3 text-sm text-text-main font-mono w-full max-w-[350px] shadow-inner"
              readOnly
            />
            <button className="bg-dark hover:bg-dark/90 text-white text-sm font-mono px-6 py-3 rounded-xl border border-dark transition-colors shadow-md">
              CONNECT
            </button>
          </div>
        </div>

        {/* Top Right - Isolation (Col Span 5) */}
        <div className="md:col-span-5 rounded-[32px] bg-surface border border-surface-border p-8 flex flex-col justify-center group relative overflow-hidden shadow-sm hover:shadow-xl transition-shadow duration-500">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[80px] rounded-full pointer-events-none group-hover:bg-primary/10 transition-colors duration-500" />
          
          <div className="relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-background-app border border-surface-border flex items-center justify-center mb-6 text-primary shadow-sm">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="text-2xl font-bold text-text-main mb-4">Complete Isolation</h3>
            <p className="text-text-dim text-base leading-relaxed">
              Hard kernel-level boundaries between tenants. No noisy neighbor problems. Your data is encrypted at rest and in transit.
            </p>
          </div>
        </div>

        {/* Bottom Left - Edge (Col Span 4) */}
        <div className="md:col-span-4 rounded-[32px] bg-surface border border-surface-border p-8 flex flex-col justify-between group relative overflow-hidden shadow-sm hover:shadow-xl transition-shadow duration-500">
          <div className="relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-background-app border border-surface-border flex items-center justify-center mb-6 text-primary shadow-sm">
              <Globe2 className="w-6 h-6" />
            </div>
            <h3 className="text-2xl font-bold text-text-main mb-3">Global Edge Network</h3>
            <p className="text-text-dim text-base leading-relaxed mb-8">
              Deploy your caches instantly to data centers close to your users to ensure sub-millisecond latency.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 relative z-10">
            <span className="text-xs font-mono text-text-dim bg-background-app border border-surface-border px-3 py-1.5 rounded-lg shadow-sm">US-EAST</span>
            <span className="text-xs font-mono text-primary bg-primary/10 border border-primary/20 px-3 py-1.5 rounded-lg shadow-sm">EU-CENTRAL</span>
            <span className="text-xs font-mono text-text-dim bg-background-app border border-surface-border px-3 py-1.5 rounded-lg shadow-sm">AP-SOUTH</span>
          </div>
        </div>

        {/* Bottom Right - Analytics (Col Span 8) */}
        <div className="md:col-span-8 rounded-[32px] bg-dark border border-surface-border p-0 group relative overflow-hidden flex flex-col justify-end min-h-[350px] shadow-sm hover:shadow-xl transition-shadow duration-500">
          {/* Background Image */}
          <div className="absolute inset-0 z-0">
            <img src="/neural-wave.png" alt="Prometheus Analytics" className="w-full h-full object-cover object-center opacity-60 group-hover:opacity-80 transition-opacity duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-dark via-dark/60 to-transparent" />
          </div>

          <div className="relative z-10 p-8 pt-24">
            <h3 className="text-2xl font-bold text-white mb-2">Prometheus Metrics & Telemetry</h3>
            <p className="text-white/60 text-base leading-relaxed max-w-md">
              Export detailed latency, hit rates, and throughput metrics directly to your existing Prometheus or Grafana stack. Deep insight into your memory usage.
            </p>
          </div>
        </div>

      </div>
    </section>
  );
}
