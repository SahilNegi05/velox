import { Link } from 'react-router-dom';
import { CTA_HEADING, CTA_SUBTEXT } from '../../constants';
import { Button } from '../ui/Button';

export function CtaSection() {
  return (
    <section className="w-full px-4 py-16 flex justify-center bg-background-dark">
      <div className="w-full max-w-7xl bg-gradient-to-br from-[#0a101f] to-[#120a1f] rounded-2xl p-10 md:p-16 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8 shadow-[0_0_50px_rgba(0,243,255,0.15)] border border-primary/20">
        {/* Glow orbs */}
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-secondary/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 bg-primary/30 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 text-center md:text-left">
          <h2 className="text-3xl md:text-4xl font-black text-white mb-4">{CTA_HEADING}</h2>
          <p className="text-slate-300 text-lg max-w-md">{CTA_SUBTEXT}</p>
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row gap-4">
          <Link to="/signup">
            <Button variant="primary" size="lg" className="bg-white !text-black hover:bg-slate-100 shadow-xl">
              Create Account
            </Button>
          </Link>
          <Button variant="outline" size="lg">
            Contact Sales
          </Button>
        </div>
      </div>
    </section>
  );
}
