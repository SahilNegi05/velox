import { PointerHighlight } from '../ui/pointer-highlight';
import { Terminal, Code, Database, Zap } from 'lucide-react';

export function PointerHighlightSection() {
  return (
    <section className="relative flex w-full flex-col items-center overflow-hidden bg-background-app py-32">
      {/* Subtle grid background */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]"></div>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-6">
        <div className="mb-20 flex flex-col items-center text-center">
          <div className="bg-primary/10 border-primary/20 mb-8 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-black uppercase tracking-widest text-primary shadow-[0_0_15px_rgba(184,164,255,0.2)]">
            <Zap className="h-4 w-4" /> Architecture
          </div>
          <h2 className="mb-6 text-5xl font-black tracking-tight text-text-main md:text-6xl">
            Built for{' '}
            <span className="bg-gradient-to-br from-primary to-primary-hover bg-clip-text text-transparent">
              Velocity.
            </span>
          </h2>
          <p className="mx-auto max-w-2xl text-lg leading-relaxed text-text-dim">
            Our infrastructure ensures your data remains hot and instantly accessible, stripping
            away the bloat of traditional cache topologies.
          </p>
        </div>

        {/* Bento Grid Layout */}
        <div className="grid w-full grid-cols-1 gap-4 text-left md:h-[500px] md:grid-cols-4 md:grid-rows-2">
          {/* Card 1: Wide */}
          <div className="bg-surface/30 hover:border-primary/30 group relative flex h-full flex-col overflow-hidden rounded-3xl border border-surface-border p-8 transition-colors md:col-span-2">
            <Terminal className="relative z-10 mb-6 h-8 w-8 text-primary" />

            <PointerHighlight
              pointerClassName="text-primary w-5 h-5 drop-shadow-[0_0_8px_rgba(184,164,255,0.8)]"
              rectangleClassName="rounded-lg border-primary/30 bg-primary/10"
              containerClassName="mb-3 relative z-10"
            >
              <h3 className="px-2 py-1 text-2xl font-bold text-text-main">CLI Native Control</h3>
            </PointerHighlight>

            <p className="relative z-10 mt-1 max-w-sm text-sm leading-relaxed text-text-dim">
              Interact with your clusters directly from your terminal.
              <br />
              <PointerHighlight
                pointerClassName="text-primary w-4 h-4"
                rectangleClassName="rounded-md border-primary/30 bg-primary/10"
                containerClassName="inline-block my-1"
              >
                <span className="px-1.5 py-0.5 font-semibold text-text-main">
                  Zero dashboard-tax
                </span>
              </PointerHighlight>{' '}
              when you want to move fast and break nothing.
            </p>

            {/* Creative Deco */}
            <div className="bg-primary/5 border-primary/20 group-hover:bg-primary/10 absolute bottom-[-30%] right-[-10%] h-64 w-64 rounded-full border blur-[2px] transition-all duration-700 group-hover:scale-110"></div>
            <div className="text-text-dim/40 group-hover:text-primary/50 pointer-events-none absolute bottom-6 right-6 font-mono text-xs transition-colors">
              ~$ velox deploy --cache=prod
            </div>
          </div>

          {/* Card 2: Tall */}
          <div className="bg-surface/30 hover:border-primary/30 group relative flex h-full flex-col overflow-hidden rounded-3xl border border-surface-border p-8 transition-colors md:col-span-2 md:row-span-2">
            <Database className="relative z-10 mb-6 h-8 w-8 text-primary" />

            <PointerHighlight
              pointerClassName="text-primary w-5 h-5 drop-shadow-[0_0_8px_rgba(184,164,255,0.8)]"
              rectangleClassName="rounded-lg border-primary/30 bg-primary/10"
              containerClassName="mb-3 relative z-10"
            >
              <h3 className="px-2 py-1 text-2xl font-bold text-text-main">100% Redis Compatible</h3>
            </PointerHighlight>

            <p className="relative z-10 mt-1 max-w-md text-sm leading-relaxed text-text-dim">
              A seamless drop-in replacement for any Redis client. Bring your existing codebase and
              watch it scale effortlessly across multiple distributed regions
              <PointerHighlight
                pointerClassName="text-primary w-4 h-4"
                rectangleClassName="rounded-md border-primary/30 bg-primary/10"
                containerClassName="inline-block ml-1"
              >
                <span className="px-1.5 py-0.5 font-semibold text-text-main">
                  without a single code change.
                </span>
              </PointerHighlight>
            </p>

            {/* Creative Deco: Mock Terminal output */}
            <div className="group-hover:border-primary/30 relative mt-8 w-full flex-1 overflow-hidden rounded-xl border border-white/5 bg-[#0d0d12] p-5 font-mono text-xs text-white/50 transition-colors">
              <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-transparent via-primary to-transparent opacity-50"></div>
              <div className="flex justify-between border-b border-white/5 py-2">
                <span>SET user:123</span>
                <span className="font-bold text-primary">OK</span>
              </div>
              <div className="flex justify-between border-b border-white/5 py-2">
                <span>GET user:123</span>
                <span className="text-white/80">"&#123;name: 'John'&#125;"</span>
              </div>
              <div className="flex justify-between border-b border-white/5 py-2">
                <span>HSET session:app</span>
                <span className="font-bold text-primary">1</span>
              </div>
              <div className="flex justify-between border-b border-white/5 py-2">
                <span>EXPIRE session 3600</span>
                <span className="font-bold text-primary">1</span>
              </div>
              <div className="flex justify-between py-2">
                <span>PING</span>
                <span className="font-bold text-primary">PONG</span>
              </div>

              {/* Fade out bottom text */}
              <div className="absolute bottom-0 left-0 h-16 w-full bg-gradient-to-t from-[#0d0d12] to-transparent"></div>
            </div>
          </div>

          {/* Card 3: Small */}
          <div className="bg-surface/30 hover:border-primary/30 group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-surface-border p-6 transition-colors md:col-span-1">
            <div>
              <Code className="mb-4 h-6 w-6 text-primary" />

              <PointerHighlight
                pointerClassName="text-primary w-5 h-5 drop-shadow-[0_0_8px_rgba(184,164,255,0.8)]"
                rectangleClassName="rounded-lg border-primary/30 bg-primary/10"
                containerClassName="mb-2"
              >
                <h3 className="px-2 py-1 text-xl font-bold text-text-main">REST API</h3>
              </PointerHighlight>

              <p className="mt-2 text-[13px] leading-relaxed text-text-dim">
                Provision and orchestrate clusters via Go Control Plane.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 animate-pulse rounded-full bg-primary shadow-[0_0_8px_rgba(184,164,255,0.8)]"></div>
              <div className="bg-primary/40 h-2.5 w-2.5 rounded-full"></div>
              <div className="bg-primary/20 h-2.5 w-2.5 rounded-full"></div>
            </div>
          </div>

          {/* Card 4: Small */}
          <div className="bg-surface/30 hover:border-primary/30 group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-surface-border p-6 transition-colors md:col-span-1">
            <div className="relative z-10">
              <Zap className="mb-4 h-6 w-6 text-primary" />

              <PointerHighlight
                pointerClassName="text-primary w-5 h-5 drop-shadow-[0_0_8px_rgba(184,164,255,0.8)]"
                rectangleClassName="rounded-lg border-primary/30 bg-primary/10"
                containerClassName="mb-2"
              >
                <h3 className="px-2 py-1 text-xl font-bold text-text-main">Edge Fast</h3>
              </PointerHighlight>

              <p className="mt-2 text-[13px] leading-relaxed text-text-dim">
                Sub-millisecond global latency across regions.
              </p>
            </div>
            <div className="text-primary/10 group-hover:text-primary/30 pointer-events-none absolute bottom-[-10px] right-2 select-none font-mono text-5xl font-black transition-colors">
              &lt;1ms
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
