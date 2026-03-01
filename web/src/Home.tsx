import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { HeroSection } from './components/home/HeroSection';
import { TerminalSection } from './components/home/TerminalSection';
import { FeaturesSection } from './components/home/FeaturesSection';
import { CtaSection } from './components/home/CtaSection';

export default function Home() {
  return (
    <div className="relative flex h-auto min-h-screen w-full flex-col group/design-root">
      {/* Background layers */}
      <div className="absolute inset-0 bg-grid-pattern bg-[size:4rem_4rem] opacity-[0.03] pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-background-dark/90 via-transparent to-background-dark pointer-events-none" />
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-20%] left-[-50%] right-[-50%] h-[150%] wireframe-bg opacity-30" />
        <div className="absolute top-0 left-1/4 -translate-x-1/2 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[100px] mix-blend-screen animate-pulse" />
        <div className="absolute top-20 right-1/4 translate-x-1/2 w-[500px] h-[500px] bg-secondary/10 rounded-full blur-[100px] mix-blend-screen animate-pulse delay-1000" />
      </div>

      <div className="flex h-full grow flex-col relative z-10">
        <Navbar />
        <main className="flex-1 flex flex-col items-center relative">
          <HeroSection />
          <TerminalSection />
          <FeaturesSection />
          <CtaSection />
        </main>
        <Footer />
      </div>
    </div>
  );
}
