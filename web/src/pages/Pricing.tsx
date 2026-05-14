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
      features: [
        'Up to 50MB Storage',
        'Shared Infrastructure',
        'Standard Support',
        'US-East Region Only',
      ],
      buttonText: 'Start Free',
      isPopular: false,
    },
    {
      name: 'Pro',
      price: '$29',
      period: 'per month',
      description: 'For production applications that need scale.',
      features: [
        'Up to 5GB Storage',
        'Dedicated Instance',
        'Priority Support',
        'All Global Regions',
        'Automated Backups',
      ],
      buttonText: 'Start Trial',
      isPopular: true,
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      period: '',
      description: 'For massive scale and compliance needs.',
      features: [
        'Unlimited Storage',
        'VPC Peering',
        '24/7 Phone Support',
        'Custom SLA',
        'Dedicated Account Manager',
      ],
      buttonText: 'Contact Sales',
      isPopular: false,
    },
  ];

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background-app font-sans text-text-main">
      <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl grow flex-col px-6">
        <Navbar />

        <main className="relative flex w-full flex-1 flex-col items-center pb-24 pt-16">
          <div className="mx-auto mb-16 max-w-2xl text-center">
            <h1 className="mb-6 text-5xl font-bold tracking-tight text-text-main">
              Simple, transparent pricing
            </h1>
            <p className="text-lg leading-relaxed text-text-dim">
              Start for free and scale smoothly. No hidden fees, no surprise overages.
            </p>
          </div>

          <div className="grid w-full max-w-5xl grid-cols-1 gap-8 md:grid-cols-3">
            {tiers.map((tier, i) => (
              <div
                key={i}
                className={`relative flex flex-col rounded-[32px] p-8 ${tier.isPopular ? 'scale-105 bg-dark text-white shadow-xl' : 'border border-surface-border bg-surface text-text-main shadow-sm'}`}
              >
                {tier.isPopular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                    Most Popular
                  </div>
                )}

                <h3
                  className={`mb-2 text-xl font-bold ${tier.isPopular ? 'text-white' : 'text-text-main'}`}
                >
                  {tier.name}
                </h3>
                <p className={`mb-6 text-sm ${tier.isPopular ? 'text-white/60' : 'text-text-dim'}`}>
                  {tier.description}
                </p>

                <div className="mb-8 flex items-baseline gap-2">
                  <span
                    className={`text-5xl font-bold tracking-tight ${tier.isPopular ? 'text-white' : 'text-text-main'}`}
                  >
                    {tier.price}
                  </span>
                  {tier.period && (
                    <span className={tier.isPopular ? 'text-white/60' : 'text-text-dim'}>
                      /{tier.period}
                    </span>
                  )}
                </div>

                <Link to="/signup" className="mb-8 mt-auto w-full">
                  <Button
                    className={`w-full rounded-xl py-6 font-bold ${tier.isPopular ? 'hover:bg-surface/90 bg-surface text-text-main' : 'border border-surface-border bg-background-app text-text-main hover:bg-surface-border'}`}
                  >
                    {tier.buttonText}
                  </Button>
                </Link>

                <div className="flex flex-col gap-4">
                  {tier.features.map((feature, j) => (
                    <div key={j} className="flex items-center gap-3">
                      <Check
                        className={`h-5 w-5 ${tier.isPopular ? 'text-primary' : 'text-primary'}`}
                      />
                      <span
                        className={`text-sm ${tier.isPopular ? 'text-white/80' : 'text-text-dim'}`}
                      >
                        {feature}
                      </span>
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
