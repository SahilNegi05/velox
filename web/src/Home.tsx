import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { HeroSection } from './components/home/HeroSection';
import { FeaturesSection } from './components/home/FeaturesSection';
import { PointerHighlightSection } from './components/home/PointerHighlightSection';

export default function Home() {
  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background-app font-sans text-text-main">
      {/* Animated Mesh Gradient Background */}
      <div className="pointer-events-none absolute inset-0 z-0 h-[1000px] overflow-hidden">
        {/* Blob 1: Lavender */}
        <div className="bg-primary/40 animate-blob absolute left-[20%] top-[10%] h-[600px] w-[600px] rounded-full mix-blend-multiply blur-[100px]" />

        {/* Blob 2: Lime */}
        <div className="bg-accent/30 animate-blob animation-delay-2000 absolute right-[20%] top-[20%] h-[500px] w-[500px] rounded-full mix-blend-multiply blur-[100px]" />

        {/* Blob 3: Lavender/Blue */}
        <div className="bg-primary/30 animate-blob animation-delay-4000 absolute left-[40%] top-[40%] h-[700px] w-[700px] rounded-full mix-blend-multiply blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl grow flex-col px-6">
        <Navbar />
        <main className="relative flex w-full flex-1 flex-col items-center pb-20">
          <HeroSection />
          <FeaturesSection />
          <PointerHighlightSection />
        </main>
      </div>
      <Footer />
    </div>
  );
}
