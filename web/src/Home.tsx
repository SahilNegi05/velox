import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { HeroSection } from './components/home/HeroSection';
import { FeaturesSection } from './components/home/FeaturesSection';

export default function Home() {
  return (
    <div className="relative flex min-h-screen w-full flex-col bg-background-app text-text-main font-sans overflow-hidden">
      {/* Animated Mesh Gradient Background */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden h-[1000px]">
        {/* Blob 1: Lavender */}
        <div className="absolute top-[10%] left-[20%] w-[600px] h-[600px] bg-primary/40 rounded-full blur-[100px] animate-blob mix-blend-multiply" />
        
        {/* Blob 2: Lime */}
        <div className="absolute top-[20%] right-[20%] w-[500px] h-[500px] bg-accent/30 rounded-full blur-[100px] animate-blob animation-delay-2000 mix-blend-multiply" />
        
        {/* Blob 3: Lavender/Blue */}
        <div className="absolute top-[40%] left-[40%] w-[700px] h-[700px] bg-primary/30 rounded-full blur-[120px] animate-blob animation-delay-4000 mix-blend-multiply" />
      </div>
      
      <div className="flex h-full grow flex-col relative z-10 max-w-6xl mx-auto w-full px-6">
        <Navbar />
        <main className="flex-1 flex flex-col items-center relative w-full pb-20">
          <HeroSection />
          <FeaturesSection />
        </main>
      </div>
      <Footer />
    </div>
  );
}
