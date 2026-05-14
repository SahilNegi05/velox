import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { APP_NAME, NAV_LINKS } from '../../constants';
import { Logo } from '../ui/Logo';
import { ThemeToggle } from '../ui/ThemeToggle';

export function Navbar() {
  return (
    <header className="w-full py-6 flex items-center justify-between border-b border-surface-border">
      <div className="flex items-center gap-12">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold text-text-main tracking-tight">
          <div className="size-8 text-primary">
            <Logo className="w-full h-full" />
          </div>
          {APP_NAME}
        </Link>
        <nav className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map((link) => (
            <Link key={link.label} to={link.href} className="text-text-dim hover:text-text-main transition-colors text-sm font-semibold">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-4">
        <ThemeToggle />
        <Link to="/docs">
          <Button variant="outline" size="sm" className="hidden sm:inline-flex text-text-main border-surface-border hover:bg-surface rounded-full px-6">
            Documentation
          </Button>
        </Link>
        <Link to="/login">
          <Button size="sm" className="bg-dark text-white font-bold rounded-full px-6 hover:bg-dark/90 transition-colors border-none">
            Launch Console
          </Button>
        </Link>
      </div>
    </header>
  );
}
