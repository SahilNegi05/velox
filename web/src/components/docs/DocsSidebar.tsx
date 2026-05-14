import { ChevronDown, Check } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import {
  DOCS_VERSION,
  DOCS_NAV_GENERAL,
  DOCS_NAV_IMPLEMENTATION,
  GO_CLIENT_SUB_NAV,
  CLI_NAV_ITEM,
  DOCS_NAV_RESOURCES,
} from '../../constants/docs';
import { cn } from '../../lib/utils';

export function DocsSidebar() {
  const [activeSection, setActiveSection] = useState<string>('intro');
  const [isVersionOpen, setIsVersionOpen] = useState(false);
  
  // Setup versions state
  const VERSIONS = [
    { id: 'v2.0.0', label: 'v2.0.0 (Beta)', color: 'bg-primary' },
    { id: 'v1.2.0', label: DOCS_VERSION, color: 'bg-accent shadow-[0_0_8px_rgba(231,255,87,0.6)]' },
    { id: 'v1.1.0', label: 'v1.1.0 (Legacy)', color: 'bg-surface-border' },
  ];
  
  const [selectedVersion, setSelectedVersion] = useState(VERSIONS[1]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsVersionOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Intersection observer for scroll spy
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-100px 0px -60% 0px' }
    );

    const allLinks = [
      ...DOCS_NAV_GENERAL,
      ...DOCS_NAV_IMPLEMENTATION,
      ...GO_CLIENT_SUB_NAV,
      CLI_NAV_ITEM,
      ...DOCS_NAV_RESOURCES,
    ];
    
    const sectionIds = allLinks.map((nav) => nav.href.replace('#', ''));
    sectionIds.forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  const getLinkClass = (href: string) => {
    const isActive = activeSection === href.replace('#', '');
    return `group flex items-center gap-3 rounded-xl px-3 py-2 transition-colors font-medium ${
      isActive 
        ? 'bg-primary/10 text-primary shadow-sm border border-primary/20 font-bold' 
        : 'text-text-dim hover:bg-surface hover:text-text-main border border-transparent'
    }`;
  };

  return (
    <aside className="hidden lg:flex flex-col w-64 border-r border-surface-border bg-background-app sticky top-[65px] h-[calc(100vh-65px)] overflow-y-auto">
      <div className="p-6 flex flex-col gap-6">
        
        {/* Version selector */}
        <div className="relative" ref={dropdownRef}>
          <button 
            onClick={() => setIsVersionOpen(!isVersionOpen)}
            className={cn(
              "flex w-full items-center justify-between rounded-xl border bg-surface px-4 py-3 text-left text-sm font-bold transition-all shadow-sm",
              isVersionOpen ? "border-primary text-primary" : "border-surface-border text-text-main hover:border-primary"
            )}
          >
            <span className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${selectedVersion.color}`} />
              {selectedVersion.label}
            </span>
            <ChevronDown className={cn("w-5 h-5 transition-transform duration-200", isVersionOpen ? "rotate-180 text-primary" : "text-text-dim")} />
          </button>

          {/* Dropdown Menu */}
          {isVersionOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 p-1 bg-surface border border-surface-border rounded-xl shadow-lg z-50 animate-in fade-in slide-in-from-top-2 duration-200">
              {VERSIONS.map((v) => (
                <button
                  key={v.id}
                  onClick={() => {
                    setSelectedVersion(v);
                    setIsVersionOpen(false);
                  }}
                  className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium rounded-lg hover:bg-background-app transition-colors text-text-main"
                >
                  <span className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${v.color}`} />
                    {v.label}
                  </span>
                  {selectedVersion.id === v.id && <Check className="w-4 h-4 text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="flex flex-col gap-1">
          {/* General */}
          <div className="mb-2 mt-2 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">General</div>
          {DOCS_NAV_GENERAL.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className={getLinkClass(href)}>
              <Icon className={activeSection === href.replace('#', '') ? "w-5 h-5 text-primary" : "w-5 h-5"} />
              <span className="text-sm">{label}</span>
            </a>
          ))}

          {/* Implementation */}
          <div className="mt-6 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">Implementation</div>
          {DOCS_NAV_IMPLEMENTATION.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className={getLinkClass(href)}>
              <Icon className={activeSection === href.replace('#', '') ? "w-5 h-5 text-primary" : "w-5 h-5"} />
              <span className="text-sm">{label}</span>
            </a>
          ))}
          {/* Sub-nav */}
          <div className="ml-5 mt-2 flex flex-col border-l border-surface-border pl-4">
            {GO_CLIENT_SUB_NAV.map(({ label, href }) => {
              const isActive = activeSection === href.replace('#', '');
              return (
                <a key={label} href={href} className={`block border-l-2 -ml-[17px] py-1.5 pl-4 text-sm transition-colors ${isActive ? 'border-primary text-primary font-bold' : 'border-transparent text-text-dim hover:border-text-dim hover:text-text-main font-medium'}`}>
                  {label}
                </a>
              );
            })}
          </div>
          <a href={CLI_NAV_ITEM.href} className={getLinkClass(CLI_NAV_ITEM.href)}>
            <CLI_NAV_ITEM.icon className={activeSection === CLI_NAV_ITEM.href.replace('#', '') ? "w-5 h-5 text-primary" : "w-5 h-5"} />
            <span className="text-sm">{CLI_NAV_ITEM.label}</span>
          </a>

          {/* Resources */}
          <div className="mt-6 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">Resources</div>
          {DOCS_NAV_RESOURCES.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} className={getLinkClass(href)}>
              <Icon className={activeSection === href.replace('#', '') ? "w-5 h-5 text-primary" : "w-5 h-5"} />
              <span className="text-sm">{label}</span>
            </a>
          ))}
        </nav>
      </div>
    </aside>
  );
}
