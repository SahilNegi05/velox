import { Link } from 'react-router-dom';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background text-text-main flex flex-col font-sans selection:bg-primary/30 relative">
      <Navbar />
      
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center relative z-10">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[120px] pointer-events-none"></div>
        
        <div className="relative">
          <h1 className="text-8xl md:text-[150px] font-black text-transparent bg-clip-text bg-gradient-to-br from-primary to-accent opacity-20 select-none">
            404
          </h1>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-text-main tracking-tight">System Not Found</h2>
            <p className="text-text-dim max-w-md mb-8 text-lg">
              The endpoint or route you're trying to access does not exist in our current namespace.
            </p>
            <Link to="/" className="bg-primary text-white hover:bg-primary-hover font-bold rounded-full px-8 py-3.5 shadow-[0_0_20px_rgba(184,164,255,0.3)] transition-all hover:shadow-[0_0_25px_rgba(184,164,255,0.5)]">
              Return to Dashboard
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
