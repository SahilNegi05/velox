import { Link } from 'react-router-dom';
import { Play, ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { HERO_BADGE_TEXT, HERO_SUBTEXT } from '../../constants';

export function HeroSection() {
  return (
    <section className="w-full pt-20 pb-32 flex flex-col lg:flex-row items-center gap-16">
      {/* Left Content */}
      <div className="flex-1 flex flex-col items-start text-left z-10">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/20 bg-surface shadow-sm mb-8">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="text-xs font-mono text-text-main font-bold uppercase tracking-widest">{HERO_BADGE_TEXT}</span>
        </div>

        <h1 className="text-5xl md:text-6xl lg:text-[70px] font-bold text-text-main leading-[1.05] tracking-tight mb-6">
          Redis Performance.<br />
          Multi-Tenant<br />
          Isolation.
        </h1>

        <p className="text-text-dim text-base md:text-lg max-w-lg mb-10 leading-relaxed font-medium">
          {HERO_SUBTEXT}
        </p>

        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
          <Link to="/signup">
            <Button size="lg" className="bg-dark text-white font-bold rounded-full px-8 py-6 hover:bg-dark/90 transition-colors shadow-md border-none">
              Start Free Trial <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
          <Link to="/docs">
            <Button variant="outline" size="lg" className="rounded-full px-8 py-6 border-surface-border text-text-main hover:bg-surface bg-transparent shadow-sm">
              <Play className="w-4 h-4 mr-2 text-primary" /> View Documentation
            </Button>
          </Link>
        </div>
      </div>

      {/* Right Image Area */}
      <div className="flex-1 relative w-full flex justify-center lg:justify-end">
        {/* Glow behind image */}
        <div className="absolute inset-0 bg-primary/20 blur-[100px] rounded-full pointer-events-none" />
        
        <div className="relative w-full max-w-[500px] aspect-[4/3] bg-dark rounded-[32px] overflow-hidden shadow-2xl -rotate-2 hover:rotate-0 transition-transform duration-700 group">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-transparent mix-blend-overlay z-10 pointer-events-none" />
          <img src="/hero-crystal.png" alt="Crystal Core" className="w-full h-full object-cover scale-110 group-hover:scale-105 transition-transform duration-1000" />
        </div>
      </div>
    </section>
  );
}
