import { useState, useEffect } from 'react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Blog() {
  const [currentSlide, setCurrentSlide] = useState(0);

  const featuredPosts = [
    {
      title: 'Architecting for Sub-Millisecond Latency in Go',
      excerpt:
        'How we rebuilt our connection pooler to bypass the standard library limitations and achieve consistent sub-millisecond response times under heavy load.',
      date: 'Oct 24, 2026',
      category: 'Engineering',
      image: '/hero-crystal.png',
    },
    {
      title: 'The Future of Serverless Redis is Multi-Tenant',
      excerpt:
        'Why the traditional dedicated-instance model is dying, and how hard kernel-level isolation is paving the way for truly serverless caching without noisy neighbors.',
      date: 'Oct 12, 2026',
      category: 'Product',
      image: '/neural-wave.png',
    },
  ];

  const recentPosts = [
    {
      title: 'Implementing RESP3 from Scratch',
      excerpt:
        'A deep dive into writing a custom parser for the Redis Serialization Protocol using zero-allocation byte slicing.',
      date: 'Sep 28, 2026',
      category: 'Tutorial',
      image: '/blog/tutorial-code.jpg',
    },
    {
      title: 'Scaling our Data Centers to Europe',
      excerpt:
        'We just opened our new Frankfurt region. Here is a look at the infrastructure that powers our sub-millisecond european routing.',
      date: 'Sep 15, 2026',
      category: 'Company',
      image: '/blog/infrastructure.jpg',
    },
    {
      title: 'Why we chose Prometheus for Telemetry',
      excerpt:
        'Understanding our decision to expose Prometheus-compatible endpoints directly from our edge nodes.',
      date: 'Sep 02, 2026',
      category: 'Engineering',
      image: '/blog/telemetry.jpg',
    },
  ];

  // Auto-advance carousel
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % featuredPosts.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [featuredPosts.length]);

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background-app font-sans text-text-main">
      <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl grow flex-col px-6">
        <Navbar />

        <main className="relative flex w-full flex-1 flex-col items-center pb-24 pt-12">
          <div className="mb-8 w-full max-w-5xl">
            <h1 className="mb-4 text-4xl font-bold tracking-tight text-text-main md:text-5xl">
              The Velox Blog
            </h1>
            <p className="max-w-xl text-lg text-text-dim">
              Deep dives into Go concurrency, high-performance systems engineering, and company
              updates.
            </p>
          </div>

          {/* Featured Carousel */}
          <div className="group relative mb-16 w-full max-w-5xl overflow-hidden rounded-[32px] border border-surface-border bg-dark shadow-2xl">
            <div
              className="flex transition-transform duration-700 ease-in-out"
              style={{ transform: `translateX(-${currentSlide * 100}%)` }}
            >
              {featuredPosts.map((post, i) => (
                <div key={i} className="relative flex min-w-full flex-col md:flex-row">
                  <div className="via-dark/95 relative z-10 flex w-full flex-col justify-center bg-gradient-to-r from-dark to-transparent p-8 md:w-1/2 md:p-12">
                    <div className="mb-6 flex items-center gap-3">
                      <span className="bg-primary/10 border-primary/20 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                        {post.category}
                      </span>
                      <span className="text-xs font-medium text-white/50">{post.date}</span>
                    </div>
                    <h2 className="mb-6 text-3xl font-bold leading-tight text-white md:text-4xl">
                      {post.title}
                    </h2>
                    <p className="mb-8 max-w-md text-base leading-relaxed text-white/60">
                      {post.excerpt}
                    </p>
                    <Link
                      to="/blog/123"
                      className="flex w-max items-center text-sm font-bold text-primary transition-colors hover:text-white"
                    >
                      Read Featured Story <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </div>
                  <div className="absolute inset-0 h-full w-full opacity-30 md:relative md:w-1/2 md:opacity-100">
                    <img
                      src={post.image}
                      alt={post.title}
                      className="h-full w-full scale-105 object-cover mix-blend-screen"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-transparent to-dark md:bg-gradient-to-l" />
                  </div>
                </div>
              ))}
            </div>

            {/* Carousel Controls */}
            <div className="absolute bottom-6 right-6 z-20 flex items-center gap-2">
              <button
                onClick={() =>
                  setCurrentSlide((prev) => (prev === 0 ? featuredPosts.length - 1 : prev - 1))
                }
                className="bg-surface/10 hover:bg-surface/20 flex size-8 items-center justify-center rounded-full border border-white/10 text-white backdrop-blur-sm transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setCurrentSlide((prev) => (prev + 1) % featuredPosts.length)}
                className="bg-surface/10 hover:bg-surface/20 flex size-8 items-center justify-center rounded-full border border-white/10 text-white backdrop-blur-sm transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mb-8 flex w-full max-w-5xl items-center justify-between">
            <h3 className="text-2xl font-bold text-text-main">Recent Articles</h3>
          </div>

          {/* Consistent Grid layout for regular posts */}
          <div className="grid w-full max-w-5xl grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {recentPosts.map((post, i) => (
              <Link
                to="/blog/123"
                key={i}
                className="hover:border-primary/20 group flex flex-col overflow-hidden rounded-[24px] border border-surface-border bg-surface shadow-sm transition-all duration-300 hover:shadow-xl"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-dark">
                  <img
                    src={post.image}
                    alt={post.title}
                    className="h-full w-full object-cover opacity-90 transition-all duration-700 group-hover:scale-105 group-hover:opacity-100"
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <span className="rounded-md bg-background-app px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-text-main">
                      {post.category}
                    </span>
                    <span className="text-[11px] text-text-dim">{post.date}</span>
                  </div>
                  <h3 className="mb-3 text-lg font-bold leading-snug text-text-main transition-colors group-hover:text-primary">
                    {post.title}
                  </h3>
                  <p className="mb-6 line-clamp-3 flex-1 text-sm leading-relaxed text-text-dim">
                    {post.excerpt}
                  </p>
                  <div className="mt-auto flex items-center text-xs font-bold text-text-main transition-colors group-hover:text-primary">
                    Read Article{' '}
                    <ArrowRight className="ml-1.5 h-3 w-3 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </main>
      </div>
      <Footer />
    </div>
  );
}
