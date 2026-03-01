import { ArrowRight } from 'lucide-react';
import { FEATURES, FEATURES_HEADING, FEATURES_SUBTEXT } from '../../constants';
import type { Feature } from '../../types';

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon = feature.icon;
  const isSecondary = feature.accentColor === 'secondary';

  return (
    <div
      className={`group relative flex flex-col justify-between p-8 rounded-xl bg-background-dark border transition-colors duration-300
        ${isSecondary ? 'border-border-dark hover:border-secondary/50' : 'border-border-dark hover:border-primary/50'}`}
    >
      <div
        className={`absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity rounded-xl
          ${isSecondary ? 'from-secondary/5 to-transparent' : 'from-primary/5 to-transparent'}`}
      />
      <div>
        <div
          className={`size-12 rounded-lg bg-surface-dark border border-border-dark flex items-center justify-center mb-6 
            group-hover:scale-110 transition-transform duration-300
            ${isSecondary ? 'text-secondary shadow-[0_0_10px_rgba(157,78,221,0.1)]' : 'text-primary shadow-[0_0_10px_rgba(0,243,255,0.1)]'}`}
        >
          <Icon className="w-6 h-6" />
        </div>
        <h3 className="text-xl font-bold text-white mb-3">{feature.title}</h3>
        <p className="text-slate-400 font-mono text-sm leading-relaxed">{feature.description}</p>
      </div>
      <div
        className={`mt-8 h-1 w-12 transition-all duration-500 group-hover:w-full
          ${isSecondary ? 'bg-secondary/30 group-hover:bg-gradient-to-r group-hover:from-secondary group-hover:to-primary' : 'bg-primary/30 group-hover:bg-gradient-to-r group-hover:from-primary group-hover:to-secondary'}`}
      />
    </div>
  );
}

export function FeaturesSection() {
  return (
    <section className="w-full bg-surface-dark pt-32 pb-20 px-4 border-t border-border-dark relative z-10">
      <div className="max-w-7xl mx-auto flex flex-col gap-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4">{FEATURES_HEADING}</h2>
            <p className="text-slate-400 text-lg">{FEATURES_SUBTEXT}</p>
          </div>
          <button className="text-primary font-bold hover:text-white transition-colors flex items-center gap-1 group">
            View Full Features
            <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURES.map((f) => (
            <FeatureCard key={f.title} feature={f} />
          ))}
        </div>
      </div>
    </section>
  );
}
