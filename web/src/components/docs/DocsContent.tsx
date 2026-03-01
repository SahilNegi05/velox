import { ChevronRight, Info } from 'lucide-react';
import { BREADCRUMB, CONFIG_TABLE_ROWS } from '../../constants/docs';
import { CodeBlock } from '../ui/CodeBlock';

export function DocsContent() {
  return (
    <main className="flex-1 min-w-0 py-8 px-6 md:px-12 lg:px-16 xl:pr-10">
      <div className="max-w-3xl mx-auto">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-text-muted mb-6">
          {BREADCRUMB.map((crumb, i) => (
            <span key={crumb} className="flex items-center gap-2">
              {i < BREADCRUMB.length - 1 ? (
                <>
                  <a className="hover:text-primary transition-colors" href="#">{crumb}</a>
                  <ChevronRight className="w-3.5 h-3.5" />
                </>
              ) : (
                <span className="text-white">{crumb}</span>
              )}
            </span>
          ))}
        </div>

        {/* Page header */}
        <div className="mb-10">
          <h1 className="text-4xl font-bold text-white mb-4 tracking-tight">Go Client Implementation</h1>
          <p className="text-lg text-text-muted leading-relaxed">
            Learn how to integrate our high-performance Redis service into your Go applications using the standard{' '}
            <code className="bg-surface-dark border border-border-dark rounded px-1.5 py-0.5 text-sm text-primary font-mono">go-redis/v9</code>{' '}
            library. This guide covers connection pooling, basic SET/GET operations, and pipeline usage.
          </p>
        </div>

        {/* Section 1: Installation */}
        <section className="mb-12 scroll-mt-24" id="install">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex items-center justify-center size-8 rounded-lg bg-surface-dark border border-border-dark text-primary font-bold text-sm shadow-[0_0_10px_-2px_rgba(6,182,212,0.2)]">1</div>
            <h2 className="text-2xl font-bold text-white">Installation</h2>
          </div>
          <p className="text-text-muted mb-4">First, install the Redis client for Go using <code className="text-primary font-mono">go get</code>. We recommend version 9 for context support.</p>
          <CodeBlock variant="terminal">
            <pre className="font-mono text-sm text-emerald-400">go get github.com/redis/go-redis/v9</pre>
          </CodeBlock>
        </section>

        {/* Section 2: Connecting */}
        <section className="mb-12 scroll-mt-24" id="connect">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex items-center justify-center size-8 rounded-lg bg-surface-dark border border-border-dark text-primary font-bold text-sm shadow-[0_0_10px_-2px_rgba(6,182,212,0.2)]">2</div>
            <h2 className="text-2xl font-bold text-white">Connecting to Redis</h2>
          </div>
          <p className="text-text-muted mb-4">
            Initialize the client with your connection string. Find your URL in the{' '}
            <a className="text-primary hover:text-cyan-300 underline transition-colors" href="#">Console dashboard</a>.
          </p>

          {/* TLS callout */}
          <div className="my-6 p-4 rounded-lg bg-cyan-950/20 border-l-4 border-l-primary border border-cyan-900/30">
            <div className="flex gap-3">
              <Info className="w-6 h-6 text-primary flex-shrink-0" />
              <div>
                <h4 className="font-bold text-white text-sm mb-1">TLS Requirement</h4>
                <p className="text-sm text-text-muted">Production clusters require TLS. Ensure your connection string starts with <code className="text-white font-mono">rediss://</code>.</p>
              </div>
            </div>
          </div>
          <p className="text-text-muted mb-4">The <code className="text-primary font-mono">Options</code> struct allows you to configure connection pooling, timeouts, and retries.</p>
        </section>

        {/* Config params table */}
        <section className="mb-12">
          <h3 className="text-xl font-bold text-white mb-4">Configuration Parameters</h3>
          <div className="overflow-hidden rounded-lg border border-border-dark shadow-md">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-dark text-white">
                <tr>
                  <th className="px-4 py-3 font-medium">Parameter</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-dark bg-background-dark">
                {CONFIG_TABLE_ROWS.map((row) => (
                  <tr key={row.param}>
                    <td className="px-4 py-3 font-mono text-primary">{row.param}</td>
                    <td className="px-4 py-3 text-text-muted">{row.type}</td>
                    <td className="px-4 py-3 text-text-muted">{row.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <div className="h-20" />
      </div>
    </main>
  );
}
