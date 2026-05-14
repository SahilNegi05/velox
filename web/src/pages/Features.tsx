import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FeaturesSection } from '../components/home/FeaturesSection';
import { Button } from '../components/ui/Button';
import { Link } from 'react-router-dom';
import { ArrowRight, Terminal } from 'lucide-react';
import { FEATURES } from '../constants';

export default function Features() {
  return (
    <div className="relative flex min-h-screen w-full flex-col bg-background-app text-text-main font-sans overflow-hidden">
      <div className="flex h-full grow flex-col relative z-10 max-w-6xl mx-auto w-full px-6">
        <Navbar />
        
        <main className="flex-1 flex flex-col items-center relative w-full pt-16 pb-20">
          
          <div className="text-center mb-4 max-w-3xl mx-auto">
            <h1 className="text-5xl md:text-6xl font-bold text-text-main mb-6 tracking-tight">Everything you need to scale.</h1>
            <p className="text-xl text-text-dim leading-relaxed">
              Engineered for high-throughput applications with guaranteed latency and enterprise-grade security barriers.
            </p>
          </div>

          <FeaturesSection />

          {/* Deep Dive Section */}
          <section className="w-full max-w-4xl mx-auto mt-20 text-center">
            <h2 className="text-3xl font-bold text-text-main mb-12">Core Capabilities</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
              {FEATURES.map((feature, i) => (
                <div key={i} className="p-6 rounded-2xl bg-surface border border-surface-border shadow-sm hover:shadow-md transition-shadow">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-4 text-primary">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-bold text-text-main mb-2">{feature.title}</h3>
                  <p className="text-text-dim leading-relaxed text-sm">{feature.description}</p>
                </div>
              ))}
            </div>

            <div className="mt-16 p-10 rounded-[32px] bg-dark flex flex-col items-center text-center">
              <Terminal className="w-10 h-10 text-white mb-6" />
              <h3 className="text-3xl font-bold text-white mb-4">Ready to deploy?</h3>
              <p className="text-white/60 mb-8 max-w-lg">
                Spin up a cluster in seconds and see the performance difference for yourself. No credit card required.
              </p>
              <Link to="/signup">
                <Button size="lg" className="bg-surface text-text-main hover:bg-surface/90 font-bold rounded-full px-8">
                  Get Started <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          </section>

        </main>
      </div>
      <Footer />
    </div>
  );
}
