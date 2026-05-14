import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, Twitter, Linkedin, Github } from 'lucide-react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';

export default function BlogDetail() {
  const { id: _id } = useParams();

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background-app font-sans text-text-main">
      <div className="z-50 w-full px-6">
        <div className="mx-auto w-full max-w-6xl">
          <Navbar />
        </div>
      </div>

      <main className="relative z-10 w-full flex-1 pb-20 pt-20">
        {/* Article Header */}
        <header className="mx-auto mb-12 flex max-w-3xl flex-col items-center px-6 text-center">
          <Link
            to="/blog"
            className="group mb-8 inline-flex items-center rounded-full border border-surface-border bg-surface px-4 py-1.5 text-sm font-bold text-text-dim shadow-sm transition-colors hover:text-primary hover:shadow-md"
          >
            <ArrowLeft className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1" />
            Back to Blog
          </Link>

          <div className="mb-6 flex items-center justify-center gap-4 text-xs font-black uppercase tracking-widest text-text-dim">
            <span className="bg-primary/5 flex items-center gap-1.5 rounded-md px-2 py-1">
              <Calendar className="h-3.5 w-3.5 text-primary" /> May 15, 2026
            </span>
            <span className="h-1 w-1 rounded-full bg-surface-border"></span>
            <span className="bg-primary/5 flex items-center gap-1.5 rounded-md px-2 py-1">
              <Clock className="h-3.5 w-3.5 text-primary" /> 5 min read
            </span>
          </div>

          <h1 className="mb-10 max-w-[90%] text-4xl font-black leading-[1] tracking-tighter text-text-main md:text-5xl lg:text-6xl">
            How We Achieved Sub-Millisecond Global Cache Invalidation
          </h1>

          <div className="flex items-center justify-center gap-3 rounded-full border border-surface-border bg-surface p-1.5 pr-6 shadow-sm">
            <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-primary to-primary-hover p-[1.5px]">
              <div className="h-full w-full overflow-hidden rounded-full bg-surface">
                <img
                  src="/authors/alex-chen.svg"
                  alt="Author"
                  className="h-full w-full bg-[#f0f0f0] object-cover"
                />
              </div>
            </div>
            <div className="text-left">
              <p className="mb-1 text-sm font-bold leading-none text-text-main">Alex Chen</p>
              <p className="text-[10px] font-bold uppercase tracking-tight text-text-dim">
                Lead Systems Engineer
              </p>
            </div>
          </div>
        </header>

        {/* Cover Image */}
        <div className="mx-auto mb-20 max-w-5xl px-6">
          <div className="relative aspect-[2/1] w-full overflow-hidden rounded-3xl border border-surface-border shadow-2xl md:aspect-[2.5/1]">
            <img
              src="/blog/cover-caching.png"
              alt="Global Networking Caching"
              className="h-full w-full object-cover"
            />
            <div className="from-dark/40 absolute inset-0 bg-gradient-to-t to-transparent"></div>
          </div>
        </div>

        {/* Article Content */}
        <article className="mx-auto max-w-3xl px-6">
          <p className="mb-10 text-xl font-light leading-relaxed text-text-dim md:text-2xl">
            When scaling out a globally distributed architecture, one of the hardest computer
            science problems inevitably rears its head:{' '}
            <strong className="font-semibold text-text-main">cache invalidation</strong>. Here is a
            deep dive into how our engineering team rebuilt our invalidation pipeline to achieve
            consistent sub-millisecond latencies across all regions.
          </p>

          <h2 className="mb-6 mt-16 text-3xl font-bold tracking-tight text-text-main">
            The Problem with Traditional Topologies
          </h2>
          <p className="mb-6 text-lg leading-relaxed text-text-dim">
            Most caching solutions use a centralized hub-and-spoke model. While this works great for
            single-region applications, the moment you span oceans, the speed of light becomes your
            enemy. A cache invalidation request from Tokyo to a central Redis instance in US-East
            takes at least 150ms round-trip.
          </p>
          <p className="mb-6 text-lg leading-relaxed text-text-dim">
            For applications requiring strict consistency, this latency window opens the door to
            dirty reads and state divergence. We knew we had to fundamentally rethink the transport
            layer.
          </p>

          <blockquote className="bg-primary/5 relative my-12 rounded-r-2xl border-l-4 border-primary py-4 pl-8 text-2xl font-medium italic text-text-main shadow-sm">
            <span className="text-primary/20 absolute left-2 top-2 font-serif text-6xl leading-none">
              "
            </span>
            <span className="relative z-10">
              The speed of light is the only hard limit we respect. Everything else is just an
              engineering challenge.
            </span>
          </blockquote>

          <h2 className="mb-6 mt-16 text-3xl font-bold tracking-tight text-text-main">
            Introducing the Go-Powered Control Plane
          </h2>
          <p className="mb-6 text-lg leading-relaxed text-text-dim">
            To solve this, we moved away from central coordination. We built a distributed control
            plane in Go that utilizes a custom gossip protocol. By leveraging UDP for fast-path
            invalidation broadcasts and a TCP fallback for guaranteed delivery, we eliminated the
            central bottleneck entirely.
          </p>

          <div className="group relative my-12 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d12] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-red-500/80"></div>
                <div className="h-3 w-3 rounded-full bg-yellow-500/80"></div>
                <div className="h-3 w-3 rounded-full bg-green-500/80"></div>
                <span className="ml-2 font-mono text-xs text-white/50">invalidation.go</span>
              </div>
              <button
                onClick={() =>
                  navigator.clipboard.writeText(`func BroadcastInvalidation(key string) error {
  msg := InvalidationMsg{Key: key, Timestamp: time.Now()}
  for _, peer := range cluster.GetPeers() {
    go udpClient.Send(peer.Address, msg)
  }
  return raftCluster.Apply(msg)
}`)
                }
                className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold text-white/50 opacity-0 transition-opacity hover:text-white group-hover:opacity-100"
              >
                COPY
              </button>
            </div>
            <div className="bg-grid-white/[0.02] overflow-x-auto p-6 font-mono text-sm leading-relaxed text-white/90">
              <pre>
                <code>
                  <span className="text-pink-400">func</span>{' '}
                  <span className="text-blue-300">BroadcastInvalidation</span>(key{' '}
                  <span className="text-green-300">string</span>){' '}
                  <span className="text-green-300">error</span> {'{'}
                  <span className="italic text-white/40">
                    // Fast path: UDP broadcast to peer nodes
                  </span>
                  msg := InvalidationMsg{'{'}Key: key, Timestamp: time.Now(){'}'}
                  <span className="text-pink-400">for</span> _, peer :={' '}
                  <span className="text-pink-400">range</span> cluster.GetPeers() {'{'}
                  <span className="text-pink-400">go</span> udpClient.Send(peer.Address, msg)
                  {'}'}
                  <span className="italic text-white/40">
                    // Slow path: Ensure eventual consistency via TCP raft
                  </span>
                  <span className="text-pink-400">return</span> raftCluster.Apply(msg)
                  {'}'}
                </code>
              </pre>
            </div>
          </div>

          <h2 className="mb-6 mt-16 text-3xl font-bold tracking-tight text-text-main">
            The Results
          </h2>
          <p className="mb-6 text-lg leading-relaxed text-text-dim">
            The results were immediate. P99 invalidation latency dropped from{' '}
            <strong className="font-semibold text-text-main">200ms to 0.8ms globally</strong>. Our
            customers no longer have to build complex workarounds for stale reads, and our
            infrastructure scales linearly without hot-spotting.
          </p>
        </article>

        {/* Share & Tags */}
        <div className="mx-auto mt-20 flex max-w-3xl flex-col items-center justify-between gap-6 border-t border-surface-border px-6 pt-10 md:flex-row">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold uppercase tracking-wider text-text-main">Tags:</span>
            <div className="flex gap-2">
              <span className="cursor-pointer rounded-full border border-surface-border bg-surface px-3 py-1 text-xs font-medium text-text-dim transition-colors hover:text-text-main">
                Engineering
              </span>
              <span className="cursor-pointer rounded-full border border-surface-border bg-surface px-3 py-1 text-xs font-medium text-text-dim transition-colors hover:text-text-main">
                Go
              </span>
              <span className="cursor-pointer rounded-full border border-surface-border bg-surface px-3 py-1 text-xs font-medium text-text-dim transition-colors hover:text-text-main">
                Architecture
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm font-bold uppercase tracking-wider text-text-main">
              Share:
            </span>
            <button className="hover:bg-primary/5 flex h-10 w-10 items-center justify-center rounded-full border border-surface-border bg-surface text-text-dim shadow-sm transition-all hover:border-primary hover:text-primary">
              <Twitter className="h-4 w-4" />
            </button>
            <button className="hover:bg-primary/5 flex h-10 w-10 items-center justify-center rounded-full border border-surface-border bg-surface text-text-dim shadow-sm transition-all hover:border-primary hover:text-primary">
              <Linkedin className="h-4 w-4" />
            </button>
            <button className="hover:bg-primary/5 flex h-10 w-10 items-center justify-center rounded-full border border-surface-border bg-surface text-text-dim shadow-sm transition-all hover:border-primary hover:text-primary">
              <Github className="h-4 w-4" />
            </button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
