import { Link } from 'react-router-dom';
import { Terminal } from 'lucide-react';
import { Button } from '../ui/Button';
import { LiveBadge } from '../ui/LiveBadge';
import {
  HERO_BADGE_TEXT,
  HERO_SUBTEXT,
  HERO_CARDS,
} from '../../constants';

function HeroCard({ card, index }: { card: typeof HERO_CARDS[number]; index: number }) {
  const Icon = card.icon;
  const isCenter = card.isFeatured;

  if (isCenter) {
    return (
      <div className="card-3d floating-element-delayed w-48 h-56 rounded-xl flex flex-col items-center justify-center p-6 border border-primary/30 relative z-10 group pointer-events-auto shadow-[0_0_30px_rgba(0,243,255,0.15)]">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/20 to-transparent opacity-50 rounded-xl" />
        <div className="absolute -inset-[1px] bg-gradient-to-b from-primary/50 to-transparent rounded-xl opacity-20 group-hover:opacity-60 transition-opacity" />
        <Icon className="w-12 h-12 text-white mb-3 drop-shadow-[0_0_12px_rgba(255,255,255,0.8)]" />
        <span className="text-white font-mono font-bold text-lg">{card.label}</span>
        <span className="text-xs text-primary-light mt-2 text-center font-mono">{card.description}</span>
        <div className="absolute -bottom-12 w-full h-6 bg-primary/30 blur-2xl rounded-full opacity-50 group-hover:opacity-100 transition-opacity" />
      </div>
    );
  }

  return (
    <div
      key={index}
      className="card-3d floating-element w-40 h-48 rounded-xl flex flex-col items-center justify-center p-4 border border-white/10 relative group pointer-events-auto"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-secondary/10 to-transparent opacity-30 rounded-xl" />
      <Icon className="w-10 h-10 text-secondary mb-3 drop-shadow-[0_0_8px_rgba(157,78,221,0.8)]" />
      <span className="text-slate-200 font-mono font-bold">{card.label}</span>
      <span className="text-xs text-slate-500 mt-2 text-center font-mono">{card.description}</span>
      <div className="absolute -bottom-10 w-full h-4 bg-secondary/20 blur-xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="w-full max-w-7xl px-4 pt-16 pb-12 md:pt-24 md:pb-32 flex flex-col items-center text-center relative z-10">
      {/* Ambient blobs */}
      <div className="absolute top-10 left-10 w-24 h-24 rounded-full bg-gradient-to-br from-primary/20 to-transparent blur-xl animate-pulse delay-700 pointer-events-none" />
      <div className="absolute bottom-40 right-10 w-32 h-32 rounded-full bg-gradient-to-tl from-secondary/20 to-transparent blur-2xl animate-pulse pointer-events-none" />

      <LiveBadge text={HERO_BADGE_TEXT} />

      <h1 className="text-4xl md:text-6xl lg:text-7xl font-black text-white leading-tight tracking-tight mb-6 max-w-4xl relative">
        <span className="absolute -inset-1 bg-gradient-to-r from-primary/10 to-secondary/10 blur-3xl rounded-full opacity-50 -z-10" />
        Redis Performance.<br />
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-white to-secondary drop-shadow-[0_0_15px_rgba(0,243,255,0.3)]">
          Multi-Tenant Isolation.
        </span><br />
        Zero Config.
      </h1>

      <p className="text-slate-400 text-lg md:text-xl max-w-2xl mb-10 leading-relaxed">
        {HERO_SUBTEXT}
      </p>

      <div className="flex flex-col sm:flex-row gap-4 w-full justify-center mb-16">
        <Link to="/signup">
          <Button variant="gradient" size="lg">Get Started Free</Button>
        </Link>
        <Link to="/docs">
          <Button variant="outline" size="lg">
            <Terminal className="w-5 h-5" />
            Read Documentation
          </Button>
        </Link>
      </div>

      {/* 3D card showcase */}
      <div className="w-full h-64 scene-3d flex justify-center items-center gap-4 md:gap-12 pointer-events-none select-none">
        {HERO_CARDS.map((card, i) => (
          <HeroCard key={card.label} card={card} index={i} />
        ))}
      </div>
    </section>
  );
}
