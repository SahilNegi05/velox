import { Link } from 'react-router-dom';
import { Play, ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { HERO_BADGE_TEXT, HERO_SUBTEXT } from '../../constants';

export function HeroSection() {
  return (
    <section className="flex w-full flex-col items-center gap-16 pb-32 pt-20 lg:flex-row">
      {/* Left Content */}
      <div className="z-10 flex flex-1 flex-col items-start text-left">
        <div className="border-primary/20 mb-8 inline-flex items-center gap-2 rounded-full border bg-surface px-4 py-2 shadow-sm">
          <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-text-main">
            {HERO_BADGE_TEXT}
          </span>
        </div>

        <h1 className="mb-6 text-5xl font-bold leading-[1.05] tracking-tight text-text-main md:text-6xl lg:text-[70px]">
          Redis Performance.
          <br />
          Multi-Tenant
          <br />
          Isolation.
        </h1>

        <p className="mb-10 max-w-lg text-base font-medium leading-relaxed text-text-dim md:text-lg">
          {HERO_SUBTEXT}
        </p>

        <div className="flex w-full flex-col gap-4 sm:w-auto sm:flex-row">
          <Link to="/signup">
            <Button
              size="lg"
              className="hover:bg-dark/90 rounded-full border-none bg-dark px-8 py-6 font-bold text-white shadow-md transition-colors"
            >
              Start Free Trial <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link to="/docs">
            <Button
              variant="outline"
              size="lg"
              className="rounded-full border-surface-border bg-transparent px-8 py-6 text-text-main shadow-sm hover:bg-surface"
            >
              <Play className="mr-2 h-4 w-4 text-primary" /> View Documentation
            </Button>
          </Link>
        </div>
      </div>

      {/* Right Image Area */}
      <div className="relative flex w-full flex-1 justify-center lg:justify-end">
        {/* Glow behind image */}
        <div className="bg-primary/20 pointer-events-none absolute inset-0 rounded-full blur-[100px]" />

        <div className="group relative aspect-[4/3] w-full max-w-[500px] -rotate-2 overflow-hidden rounded-[32px] bg-dark shadow-2xl transition-transform duration-700 hover:rotate-0">
          <div className="from-primary/20 pointer-events-none absolute inset-0 z-10 bg-gradient-to-br to-transparent mix-blend-overlay" />
          <img
            src="/hero-crystal.png"
            alt="Crystal Core"
            className="h-full w-full scale-110 object-cover transition-transform duration-1000 group-hover:scale-105"
          />
        </div>
      </div>
    </section>
  );
}
