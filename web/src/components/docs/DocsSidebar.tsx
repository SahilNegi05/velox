import { ChevronDown } from 'lucide-react';
import {
  DOCS_VERSION,
  DOCS_NAV_GENERAL,
  DOCS_NAV_IMPLEMENTATION,
  GO_CLIENT_SUB_NAV,
  CLI_NAV_ITEM,
  DOCS_NAV_RESOURCES,
} from '../../constants/docs';

export function DocsSidebar() {
  return (
    <aside className="hidden lg:flex flex-col w-64 border-r border-border-dark bg-background-dark sticky top-[65px] h-[calc(100vh-65px)] overflow-y-auto">
      <div className="p-4 flex flex-col gap-6">
        {/* Version selector */}
        <button className="flex w-full items-center justify-between rounded-lg border border-border-dark bg-surface-dark px-3 py-2 text-left text-sm font-medium text-white hover:bg-surface-dark-lighter transition-colors">
          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
            {DOCS_VERSION}
          </span>
          <ChevronDown className="w-5 h-5 text-text-muted" />
        </button>

        <nav className="flex flex-col gap-1">
          {/* General */}
          <div className="mb-2 px-2 text-xs font-bold uppercase tracking-wider text-text-muted">General</div>
          {DOCS_NAV_GENERAL.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className="group flex items-center gap-3 rounded-lg px-2 py-2 text-text-muted hover:bg-surface-dark hover:text-primary transition-colors">
              <Icon className="w-5 h-5" />
              <span className="text-sm font-medium">{label}</span>
            </a>
          ))}

          {/* Implementation */}
          <div className="mt-4 mb-2 px-2 text-xs font-bold uppercase tracking-wider text-text-muted">Implementation</div>
          {DOCS_NAV_IMPLEMENTATION.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className="group flex items-center gap-3 rounded-lg bg-cyan-950/30 px-2 py-2 text-primary shadow-sm ring-1 ring-primary/20">
              <Icon className="w-5 h-5 text-primary" />
              <span className="text-sm font-medium">{label}</span>
            </a>
          ))}
          {/* Sub-nav */}
          <div className="ml-9 flex flex-col border-l border-border-dark pl-3">
            {GO_CLIENT_SUB_NAV.map(({ label, href, isActive }) => (
              <a key={label} href={href} className={`block border-l py-1.5 pl-3 text-sm transition-colors ${isActive ? 'border-primary text-primary font-medium' : 'border-transparent text-text-muted hover:border-text-muted hover:text-white'}`}>
                {label}
              </a>
            ))}
          </div>
          <a href={CLI_NAV_ITEM.href} className="group flex items-center gap-3 rounded-lg px-2 py-2 text-text-muted hover:bg-surface-dark hover:text-primary transition-colors">
            <CLI_NAV_ITEM.icon className="w-5 h-5" />
            <span className="text-sm font-medium">{CLI_NAV_ITEM.label}</span>
          </a>

          {/* Resources */}
          <div className="mt-4 mb-2 px-2 text-xs font-bold uppercase tracking-wider text-text-muted">Resources</div>
          {DOCS_NAV_RESOURCES.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className="group flex items-center gap-3 rounded-lg px-2 py-2 text-text-muted hover:bg-surface-dark hover:text-primary transition-colors">
              <Icon className="w-5 h-5" />
              <span className="text-sm font-medium">{label}</span>
            </a>
          ))}
        </nav>
      </div>
    </aside>
  );
}
