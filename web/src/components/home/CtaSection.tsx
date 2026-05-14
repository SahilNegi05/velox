import { Link } from 'react-router-dom';
import { CTA_HEADING, CTA_SUBTEXT } from '../../constants';
import { Button } from '../ui/Button';

export function CtaSection() {
  return (
    <section className="flex w-full justify-center bg-background-app px-4 py-24">
      <div className="bg-primary/10 border-primary/20 relative flex w-full max-w-7xl flex-col items-center justify-between gap-8 overflow-hidden rounded-[40px] border p-10 md:flex-row md:p-16">
        <div className="relative z-10 text-center md:text-left">
          <h2 className="mb-4 text-3xl font-bold text-text-main md:text-5xl">{CTA_HEADING}</h2>
          <p className="max-w-md text-lg text-text-dim">{CTA_SUBTEXT}</p>
        </div>

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row">
          <Link to="/signup">
            <Button
              variant="primary"
              size="lg"
              className="hover:bg-dark/90 rounded-full bg-dark px-8 py-6 text-lg text-white"
            >
              Create Account
            </Button>
          </Link>
          <Button
            variant="outline"
            size="lg"
            className="rounded-full border-dark px-8 py-6 text-lg text-text-main hover:bg-surface"
          >
            Contact Sales
          </Button>
        </div>
      </div>
    </section>
  );
}
