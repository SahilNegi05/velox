import { useState, useEffect } from 'react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

export default function Blog() {
  const [currentSlide, setCurrentSlide] = useState(0);

  const featuredPosts = [
    {
      title: 'Architecting for Sub-Millisecond Latency in Go',
      excerpt: 'How we rebuilt our connection pooler to bypass the standard library limitations and achieve consistent sub-millisecond response times under heavy load.',
      date: 'Oct 24, 2026',
      category: 'Engineering',
      image: '/hero-crystal.png',
    },
    {
      title: 'The Future of Serverless Redis is Multi-Tenant',
      excerpt: 'Why the traditional dedicated-instance model is dying, and how hard kernel-level isolation is paving the way for truly serverless caching without noisy neighbors.',
      date: 'Oct 12, 2026',
      category: 'Product',
      image: '/neural-wave.png',
    }
  ];

  const recentPosts = [
    {
      title: 'Implementing RESP3 from Scratch',
      excerpt: 'A deep dive into writing a custom parser for the Redis Serialization Protocol using zero-allocation byte slicing.',
      date: 'Sep 28, 2026',
      category: 'Tutorial',
      image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&q=80&w=800',
    },
    {
      title: 'Scaling our Data Centers to Europe',
      excerpt: 'We just opened our new Frankfurt region. Here is a look at the infrastructure that powers our sub-millisecond european routing.',
      date: 'Sep 15, 2026',
      category: 'Company',
      image: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&q=80&w=800',
    },
    {
      title: 'Why we chose Prometheus for Telemetry',
      excerpt: 'Understanding our decision to expose Prometheus-compatible endpoints directly from our edge nodes.',
      date: 'Sep 02, 2026',
      category: 'Engineering',
      image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=800',
    }
  ];

  // Auto-advance carousel
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % featuredPosts.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [featuredPosts.length]);

  return (
    <div className="relative flex min-h-screen w-full flex-col bg-background-app text-text-main font-sans overflow-hidden">
      <div className="flex h-full grow flex-col relative z-10 max-w-6xl mx-auto w-full px-6">
        <Navbar />
        
        <main className="flex-1 flex flex-col items-center relative w-full pt-12 pb-24">
          
          <div className="w-full max-w-5xl mb-8">
            <h1 className="text-4xl md:text-5xl font-bold text-text-main mb-4 tracking-tight">The ByteJar Blog</h1>
            <p className="text-lg text-text-dim max-w-xl">
              Deep dives into Go concurrency, high-performance systems engineering, and company updates.
            </p>
          </div>

          {/* Featured Carousel */}
          <div className="w-full max-w-5xl mb-16 relative rounded-[32px] overflow-hidden bg-dark shadow-2xl group border border-surface-border">
            <div className="flex transition-transform duration-700 ease-in-out" style={{ transform: `translateX(-${currentSlide * 100}%)` }}>
              {featuredPosts.map((post, i) => (
                <div key={i} className="min-w-full flex flex-col md:flex-row relative">
                  <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col justify-center z-10 bg-gradient-to-r from-dark via-dark/95 to-transparent relative">
                    <div className="flex items-center gap-3 mb-6">
                      <span className="text-xs font-bold text-primary uppercase tracking-wider bg-primary/10 border border-primary/20 px-3 py-1 rounded-full">{post.category}</span>
                      <span className="text-xs text-white/50 font-medium">{post.date}</span>
                    </div>
                    <h2 className="text-3xl md:text-4xl font-bold text-white mb-6 leading-tight">{post.title}</h2>
                    <p className="text-white/60 text-base leading-relaxed mb-8 max-w-md">
                      {post.excerpt}
                    </p>
                    <button className="flex items-center text-sm font-bold text-primary hover:text-white transition-colors w-max">
                      Read Featured Story <ArrowRight className="w-4 h-4 ml-2" />
                    </button>
                  </div>
                  <div className="absolute inset-0 md:relative md:w-1/2 w-full h-full opacity-30 md:opacity-100">
                    <img src={post.image} alt={post.title} className="w-full h-full object-cover mix-blend-screen scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-l from-transparent to-dark" />
                  </div>
                </div>
              ))}
            </div>

            {/* Carousel Controls */}
            <div className="absolute bottom-6 right-6 flex items-center gap-2 z-20">
              <button 
                onClick={() => setCurrentSlide((prev) => (prev === 0 ? featuredPosts.length - 1 : prev - 1))}
                className="size-8 rounded-full bg-surface/10 hover:bg-surface/20 border border-white/10 flex items-center justify-center text-white backdrop-blur-sm transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setCurrentSlide((prev) => (prev + 1) % featuredPosts.length)}
                className="size-8 rounded-full bg-surface/10 hover:bg-surface/20 border border-white/10 flex items-center justify-center text-white backdrop-blur-sm transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="w-full max-w-5xl mb-8 flex items-center justify-between">
            <h3 className="text-2xl font-bold text-text-main">Recent Articles</h3>
          </div>

          {/* Consistent Grid layout for regular posts */}
          <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {recentPosts.map((post, i) => (
              <a href="#" key={i} className="group flex flex-col bg-surface rounded-[24px] border border-surface-border overflow-hidden shadow-sm hover:shadow-xl hover:border-primary/20 transition-all duration-300">
                <div className="w-full aspect-[16/10] overflow-hidden bg-dark relative">
                  <img src={post.image} alt={post.title} className="w-full h-full object-cover opacity-90 group-hover:scale-105 group-hover:opacity-100 transition-all duration-700" />
                </div>
                <div className="flex flex-col flex-1 p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-[10px] font-bold text-text-main uppercase tracking-wider bg-background-app px-2.5 py-1 rounded-md">{post.category}</span>
                    <span className="text-[11px] text-text-dim">{post.date}</span>
                  </div>
                  <h3 className="text-lg font-bold text-text-main mb-3 group-hover:text-primary transition-colors leading-snug">{post.title}</h3>
                  <p className="text-text-dim text-sm leading-relaxed mb-6 flex-1 line-clamp-3">
                    {post.excerpt}
                  </p>
                  <div className="flex items-center text-xs font-bold text-text-main group-hover:text-primary transition-colors mt-auto">
                    Read Article <ArrowRight className="w-3 h-3 ml-1.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </a>
            ))}
          </div>

        </main>
      </div>
      <Footer />
    </div>
  );
}
