import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { Button } from '../components/ui/Button';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

export default function Pricing() {
  const tiers = [
    {
      name: 'Developer',
      price: '$0',
      period: 'forever',
      description: 'Perfect for prototyping and personal projects.',
      features: ['Up to 50MB Storage', 'Shared Infrastructure', 'Standard Support', 'US-East Region Only'],
      buttonText: 'Start Free',
      isPopular: false,
    },
    {
      name: 'Pro',
      price: '$29',
      period: 'per month',
      description: 'For production applications that need scale.',
      features: ['Up to 5GB Storage', 'Dedicated Instance', 'Priority Support', 'All Global Regions', 'Automated Backups'],
      buttonText: 'Start Trial',
      isPopular: true,
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      period: '',
      description: 'For massive scale and compliance needs.',
      features: ['Unlimited Storage', 'VPC Peering', '24/7 Phone Support', 'Custom SLA', 'Dedicated Account Manager'],
      buttonText: 'Contact Sales',
      isPopular: false,
    }
  ];

  return (
    <div className="relative flex min-h-screen w-full flex-col bg-background-app text-text-main font-sans overflow-hidden">
      <div className="flex h-full grow flex-col relative z-10 max-w-6xl mx-auto w-full px-6">
        <Navbar />
        
        <main className="flex-1 flex flex-col items-center relative w-full pt-16 pb-24">
          
          <div className="text-center mb-16 max-w-2xl mx-auto">
            <h1 className="text-5xl font-bold text-text-main mb-6 tracking-tight">Simple, transparent pricing</h1>
            <p className="text-lg text-text-dim leading-relaxed">
              Start for free and scale smoothly. No hidden fees, no surprise overages.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-5xl">
            {tiers.map((tier, i) => (
              <div key={i} className={`relative flex flex-col p-8 rounded-[32px] ${tier.isPopular ? 'bg-dark text-white shadow-xl scale-105' : 'bg-surface border border-surface-border text-text-main shadow-sm'}`}>
                {tier.isPopular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-primary text-white text-xs font-bold uppercase tracking-wider py-1 px-3 rounded-full">
                    Most Popular
                  </div>
                )}
                
                <h3 className={`text-xl font-bold mb-2 ${tier.isPopular ? 'text-white' : 'text-text-main'}`}>{tier.name}</h3>
                <p className={`text-sm mb-6 ${tier.isPopular ? 'text-white/60' : 'text-text-dim'}`}>{tier.description}</p>
                
                <div className="flex items-baseline gap-2 mb-8">
                  <span className={`text-5xl font-bold tracking-tight ${tier.isPopular ? 'text-white' : 'text-text-main'}`}>{tier.price}</span>
                  {tier.period && <span className={tier.isPopular ? 'text-white/60' : 'text-text-dim'}>/{tier.period}</span>}
                </div>

                <Link to="/signup" className="mt-auto mb-8 w-full">
                  <Button className={`w-full py-6 rounded-xl font-bold ${tier.isPopular ? 'bg-surface text-text-main hover:bg-surface/90' : 'bg-background-app text-text-main hover:bg-surface-border border border-surface-border'}`}>
                    {tier.buttonText}
                  </Button>
                </Link>

                <div className="flex flex-col gap-4">
                  {tier.features.map((feature, j) => (
                    <div key={j} className="flex items-center gap-3">
                      <Check className={`w-5 h-5 ${tier.isPopular ? 'text-primary' : 'text-primary'}`} />
                      <span className={`text-sm ${tier.isPopular ? 'text-white/80' : 'text-text-dim'}`}>{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

        </main>
      </div>
      <Footer />
    </div>
  );
}
