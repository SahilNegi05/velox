import { Link } from 'react-router-dom';
import { CTA_HEADING, CTA_SUBTEXT } from '../../constants';
import { Button } from '../ui/Button';

export function CtaSection() {
  return (
    <section className="w-full px-4 py-24 flex justify-center bg-background-app">
      <div className="w-full max-w-7xl bg-primary/10 rounded-[40px] p-10 md:p-16 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8 border border-primary/20">
        <div className="relative z-10 text-center md:text-left">
          <h2 className="text-3xl md:text-5xl font-bold text-text-main mb-4">{CTA_HEADING}</h2>
          <p className="text-text-dim text-lg max-w-md">{CTA_SUBTEXT}</p>
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row gap-4">
          <Link to="/signup">
            <Button variant="primary" size="lg" className="bg-dark text-white hover:bg-dark/90 rounded-full px-8 py-6 text-lg">
              Create Account
            </Button>
          </Link>
          <Button variant="outline" size="lg" className="rounded-full px-8 py-6 text-lg border-dark text-text-main hover:bg-surface">
            Contact Sales
          </Button>
        </div>
      </div>
    </section>
  );
}
