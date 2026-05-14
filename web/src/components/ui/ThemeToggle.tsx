import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';

function readInitialDark(): boolean {
  if (typeof window === 'undefined') return false;
  const theme = localStorage.getItem('theme');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return theme === 'dark' || (!theme && systemDark);
}

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(() => {
    const dark = readInitialDark();
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', dark);
    }
    return dark;
  });

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    }
    setIsDark(!isDark);
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="hover:border-primary/30 focus-visible:ring-primary/40 rounded-md border border-surface-border bg-background-app p-1.5 text-text-dim transition-all duration-200 hover:bg-surface hover:text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background-app active:scale-95 motion-reduce:active:scale-100"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
