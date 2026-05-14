import { Link } from 'react-router-dom';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';

export default function NotFound() {
  return (
    <div className="selection:bg-primary/30 relative flex min-h-screen flex-col bg-background font-sans text-text-main">
      <Navbar />

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="bg-primary/5 pointer-events-none absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px]"></div>

        <div className="relative">
          <h1 className="select-none bg-gradient-to-br from-primary to-accent bg-clip-text text-8xl font-black text-transparent opacity-20 md:text-[150px]">
            404
          </h1>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-text-main md:text-4xl">
              System Not Found
            </h2>
            <p className="mb-8 max-w-md text-lg text-text-dim">
              The endpoint or route you're trying to access does not exist in our current namespace.
            </p>
            <Link
              to="/"
              className="rounded-full bg-primary px-8 py-3.5 font-bold text-white shadow-[0_0_20px_rgba(184,164,255,0.3)] transition-all hover:bg-primary-hover hover:shadow-[0_0_25px_rgba(184,164,255,0.5)]"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
