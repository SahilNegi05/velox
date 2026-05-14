import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';

import { APP_NAME, NAV_LINKS } from '../../constants';
import { Logo } from '../ui/Logo';
import { ThemeToggle } from '../ui/ThemeToggle';

export function Navbar() {
  return (
    <header className="flex w-full items-center justify-between border-b border-surface-border py-6">
      <div className="flex items-center gap-12">
        <Link
          to="/"
          className="flex items-center gap-2 text-xl font-bold tracking-tight text-text-main"
        >
          <div className="size-8 text-primary">
            <Logo className="h-full w-full" />
          </div>
          {APP_NAME}
        </Link>
        <nav className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              to={link.href}
              className="text-sm font-semibold text-text-dim transition-colors hover:text-text-main"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-4">
        <ThemeToggle />
        <Link to="/docs" className="hidden sm:inline-flex">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full border-surface-border px-6 text-text-main transition-transform hover:bg-surface active:scale-[0.98] motion-reduce:active:scale-100"
          >
            Documentation
          </Button>
        </Link>
        <Link to="/login">
          <Button
            size="sm"
            className="hover:bg-dark/90 rounded-full border-none bg-dark px-6 font-bold text-white transition-all active:scale-[0.98] motion-reduce:active:scale-100"
          >
            Launch Console
          </Button>
        </Link>
      </div>
    </header>
  );
}
