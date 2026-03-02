import { Link } from 'react-router-dom';
import { Logo } from '../ui/Logo';
import { Button } from '../ui/Button';
import { APP_NAME, NAV_LINKS } from '../../constants';

/** Top navigation bar shared across Home, and as a variant in Docs/Auth pages */
export function Navbar() {
  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-border-dark px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2 text-white">
          <div className="size-14 text-primary drop-shadow-[0_0_10px_rgba(0,243,255,0.8)]">
            <Logo className="w-full h-full" />
          </div>
          <span className="text-white text-xl font-bold tracking-tight">{APP_NAME}</span>
        </Link>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className="text-slate-300 hover:text-primary hover:text-glow transition-all text-sm font-medium"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Auth actions */}
        <div className="flex items-center gap-3">
          <Link to="/login">
            <Button variant="outline" size="sm" className="hidden sm:inline-flex">
              Log In
            </Button>
          </Link>
          <Link to="/signup">
            <Button variant="gradient" size="sm">
              Sign Up
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
