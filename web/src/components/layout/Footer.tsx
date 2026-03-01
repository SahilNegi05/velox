import { Link } from 'react-router-dom';
import { Code, Globe, MessageSquare } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { APP_NAME, COPYRIGHT_YEAR } from '../../constants';

const SOCIAL_LINKS = [
  { icon: Code, href: '#', label: 'GitHub' },
  { icon: Globe, href: '#', label: 'Website' },
  { icon: MessageSquare, href: '#', label: 'Discord' },
];

export function Footer() {
  return (
    <footer className="w-full border-t border-border-dark bg-background-dark py-12 px-4 z-10">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
        <Link to="/" className="flex items-center gap-2 text-white opacity-50 hover:opacity-100 transition-opacity">
          <div className="size-6">
            <Logo />
          </div>
          <span className="font-bold">{APP_NAME}</span>
        </Link>

        <p className="text-slate-500 text-sm">
          © {COPYRIGHT_YEAR} {APP_NAME} Inc. All rights reserved.
        </p>

        <div className="flex gap-6">
          {SOCIAL_LINKS.map(({ icon: Icon, href, label }) => (
            <a
              key={label}
              href={href}
              aria-label={label}
              className="text-slate-500 hover:text-white transition-colors"
            >
              <Icon className="w-5 h-5" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
