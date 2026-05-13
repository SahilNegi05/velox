import { ChevronRight, Info } from 'lucide-react';
import { BREADCRUMB, CONFIG_TABLE_ROWS } from '../../constants/docs';
import { CodeBlock } from '../ui/CodeBlock';

export function DocsContent() {
  return (
    <main className="flex-1 min-w-0 py-8 px-6 md:px-10 lg:px-12 xl:pr-12 bg-white border-r border-surface-border">
      <div className="max-w-3xl mx-auto">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-text-dim mb-6 font-medium">
          {BREADCRUMB.map((crumb, i) => (
            <span key={crumb} className="flex items-center gap-2">
              {i < BREADCRUMB.length - 1 ? (
                <>
                  <a className="hover:text-dark transition-colors" href="#">{crumb}</a>
                  <ChevronRight className="w-3 h-3" />
                </>
              ) : (
                <span className="text-dark font-semibold">{crumb}</span>
              )}
            </span>
          ))}
        </div>

        {/* Page header */}
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-dark mb-4 tracking-tight">Go Client Implementation</h1>
          <p className="text-base text-text-dim leading-relaxed">
            Learn how to integrate our high-performance Redis service into your Go applications using the standard{' '}
            <code className="bg-background-app border border-surface-border rounded px-1.5 py-0.5 text-sm text-primary font-mono font-medium">go-redis/v9</code>{' '}
            library. This guide covers connection pooling, basic SET/GET operations, and pipeline usage.
          </p>
        </div>

        {/* Section 1: Installation */}
        <section className="mb-10 scroll-mt-24" id="install">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex items-center justify-center size-6 rounded bg-primary/10 text-primary font-bold text-xs">1</div>
            <h2 className="text-xl font-semibold text-dark">Installation</h2>
          </div>
          <p className="text-text-dim mb-4 text-base">First, install the Redis client for Go using <code className="text-dark bg-background-app border border-surface-border rounded px-1.5 py-0.5 text-sm font-mono">go get</code>. We recommend version 9 for context support.</p>
          <CodeBlock variant="terminal">
            <pre className="font-mono text-sm text-accent">go get github.com/redis/go-redis/v9</pre>
          </CodeBlock>
        </section>

        {/* Section 2: Connecting */}
        <section className="mb-10 scroll-mt-24" id="connect">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex items-center justify-center size-6 rounded bg-primary/10 text-primary font-bold text-xs">2</div>
            <h2 className="text-xl font-semibold text-dark">Connecting to Redis</h2>
          </div>
          <p className="text-text-dim mb-4 text-base">
            Initialize the client with your connection string. Find your URL in the{' '}
            <a className="text-primary hover:text-primary-hover font-medium underline underline-offset-2 transition-colors" href="#">Console dashboard</a>.
          </p>

          {/* TLS callout */}
          <div className="my-6 p-4 rounded-xl bg-primary/5 border border-primary/20 flex gap-3">
            <Info className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-dark text-sm mb-1">TLS Requirement</h4>
              <p className="text-sm text-text-dim">Production clusters require TLS. Ensure your connection string starts with <code className="text-dark bg-white border border-surface-border rounded px-1.5 py-0.5 font-mono text-xs">rediss://</code>.</p>
            </div>
          </div>
          <p className="text-text-dim mb-4 text-base">The <code className="text-dark bg-background-app border border-surface-border rounded px-1.5 py-0.5 text-sm font-mono">Options</code> struct allows you to configure connection pooling, timeouts, and retries.</p>
        </section>

        {/* Config params table */}
        <section className="mb-12">
          <h3 className="text-lg font-semibold text-dark mb-4">Configuration Parameters</h3>
          <div className="overflow-hidden rounded-xl border border-surface-border shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-background-app text-dark">
                <tr>
                  <th className="px-4 py-3 font-semibold border-b border-surface-border">Parameter</th>
                  <th className="px-4 py-3 font-semibold border-b border-surface-border">Type</th>
                  <th className="px-4 py-3 font-semibold border-b border-surface-border">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border bg-white">
                {CONFIG_TABLE_ROWS.map((row) => (
                  <tr key={row.param} className="hover:bg-background-app/50 transition-colors">
                    <td className="px-4 py-3 font-mono text-primary font-medium">{row.param}</td>
                    <td className="px-4 py-3 text-text-dim font-mono text-xs">{row.type}</td>
                    <td className="px-4 py-3 text-text-dim text-sm">{row.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <div className="h-12" />
      </div>
    </main>
  );
}
