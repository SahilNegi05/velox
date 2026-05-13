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
    <aside className="hidden lg:flex flex-col w-64 border-r border-surface-border bg-background-app sticky top-[65px] h-[calc(100vh-65px)] overflow-y-auto">
      <div className="p-6 flex flex-col gap-6">
        {/* Version selector */}
        <button className="flex w-full items-center justify-between rounded-xl border border-surface-border bg-white px-4 py-3 text-left text-sm font-bold text-dark hover:border-primary transition-all shadow-sm">
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-accent shadow-[0_0_8px_rgba(231,255,87,0.6)]" />
            {DOCS_VERSION}
          </span>
          <ChevronDown className="w-5 h-5 text-text-dim" />
        </button>

        <nav className="flex flex-col gap-1">
          {/* General */}
          <div className="mb-2 mt-2 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">General</div>
          {DOCS_NAV_GENERAL.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className="group flex items-center gap-3 rounded-xl px-3 py-2 text-text-dim hover:bg-white hover:text-dark transition-colors font-medium">
              <Icon className="w-5 h-5" />
              <span className="text-sm">{label}</span>
            </a>
          ))}

          {/* Implementation */}
          <div className="mt-6 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">Implementation</div>
          {DOCS_NAV_IMPLEMENTATION.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className="group flex items-center gap-3 rounded-xl bg-primary/10 px-3 py-2 text-primary shadow-sm border border-primary/20 font-bold">
              <Icon className="w-5 h-5 text-primary" />
              <span className="text-sm text-dark">{label}</span>
            </a>
          ))}
          {/* Sub-nav */}
          <div className="ml-5 mt-2 flex flex-col border-l border-surface-border pl-4">
            {GO_CLIENT_SUB_NAV.map(({ label, href, isActive }) => (
              <a key={label} href={href} className={`block border-l-2 -ml-[17px] py-1.5 pl-4 text-sm transition-colors ${isActive ? 'border-primary text-primary font-bold' : 'border-transparent text-text-dim hover:border-text-dim hover:text-dark font-medium'}`}>
                {label}
              </a>
            ))}
          </div>
          <a href={CLI_NAV_ITEM.href} className="group mt-2 flex items-center gap-3 rounded-xl px-3 py-2 text-text-dim hover:bg-white hover:text-dark transition-colors font-medium">
            <CLI_NAV_ITEM.icon className="w-5 h-5" />
            <span className="text-sm">{CLI_NAV_ITEM.label}</span>
          </a>

          {/* Resources */}
          <div className="mt-6 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">Resources</div>
          {DOCS_NAV_RESOURCES.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className="group flex items-center gap-3 rounded-xl px-3 py-2 text-text-dim hover:bg-white hover:text-dark transition-colors font-medium">
              <Icon className="w-5 h-5" />
              <span className="text-sm">{label}</span>
            </a>
          ))}
        </nav>
      </div>
    </aside>
  );
}
