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
    return `group flex items-center gap-3 rounded-xl px-3 py-2 transition-colors font-medium cursor-pointer ${
      isActive
        ? 'bg-primary/10 text-primary shadow-sm border border-primary/20 font-bold'
        : 'text-text-dim hover:bg-surface hover:text-text-main border border-transparent'
    }`;
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    const id = href.replace('#', '');
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      setActiveSection(id);
    }
  };

  return (
    <aside className="sticky top-[65px] hidden h-[calc(100vh-65px)] w-64 flex-col overflow-y-auto border-r border-surface-border bg-background-app lg:flex">
      <div className="flex flex-col gap-6 p-6">
        {/* Version selector */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsVersionOpen(!isVersionOpen)}
            className={cn(
              'flex w-full items-center justify-between rounded-xl border bg-surface px-4 py-3 text-left text-sm font-bold shadow-sm transition-all',
              isVersionOpen
                ? 'border-primary text-primary'
                : 'border-surface-border text-text-main hover:border-primary'
            )}
          >
            <span className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${selectedVersion.color}`} />
              {selectedVersion.label}
            </span>
            <ChevronDown
              className={cn(
                'h-5 w-5 transition-transform duration-200',
                isVersionOpen ? 'rotate-180 text-primary' : 'text-text-dim'
              )}
            />
          </button>

          {/* Dropdown Menu */}
          {isVersionOpen && (
            <div className="animate-in fade-in slide-in-from-top-2 absolute left-0 right-0 top-full z-50 mt-2 rounded-xl border border-surface-border bg-surface p-1 shadow-lg duration-200">
              {VERSIONS.map((v) => (
                <button
                  key={v.id}
                  onClick={() => {
                    setSelectedVersion(v);
                    setIsVersionOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-text-main transition-colors hover:bg-background-app"
                >
                  <span className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${v.color}`} />
                    {v.label}
                  </span>
                  {selectedVersion.id === v.id && <Check className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="flex flex-col gap-1">
          {/* General */}
          <div className="mb-2 mt-2 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">
            General
          </div>
          {DOCS_NAV_GENERAL.map(({ label, href, icon: Icon }) => (
            <a
              key={label}
              href={href}
              onClick={(e) => handleNavClick(e, href)}
              className={getLinkClass(href)}
            >
              <Icon
                className={
                  activeSection === href.replace('#', '') ? 'h-5 w-5 text-primary' : 'h-5 w-5'
                }
              />
              <span className="text-sm">{label}</span>
            </a>
          ))}

          {/* Implementation */}
          <div className="mb-2 mt-6 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">
            Implementation
          </div>
          {DOCS_NAV_IMPLEMENTATION.map(({ label, href, icon: Icon }) => (
            <a
              key={label}
              href={href}
              onClick={(e) => handleNavClick(e, href)}
              className={getLinkClass(href)}
            >
              <Icon
                className={
                  activeSection === href.replace('#', '') ? 'h-5 w-5 text-primary' : 'h-5 w-5'
                }
              />
              <span className="text-sm">{label}</span>
            </a>
          ))}
          {/* Sub-nav */}
          <div className="ml-5 mt-2 flex flex-col border-l border-surface-border pl-4">
            {GO_CLIENT_SUB_NAV.map(({ label, href }) => {
              const isActive = activeSection === href.replace('#', '');
              return (
                <a
                  key={label}
                  href={href}
                  onClick={(e) => handleNavClick(e, href)}
                  className={`-ml-[17px] block cursor-pointer border-l-2 py-1.5 pl-4 text-sm transition-colors ${isActive ? 'border-primary font-bold text-primary' : 'border-transparent font-medium text-text-dim hover:border-text-dim hover:text-text-main'}`}
                >
                  {label}
                </a>
              );
            })}
          </div>
          <a
            href={CLI_NAV_ITEM.href}
            onClick={(e) => handleNavClick(e, CLI_NAV_ITEM.href)}
            className={getLinkClass(CLI_NAV_ITEM.href)}
          >
            <CLI_NAV_ITEM.icon
              className={
                activeSection === CLI_NAV_ITEM.href.replace('#', '')
                  ? 'h-5 w-5 text-primary'
                  : 'h-5 w-5'
              }
            />
            <span className="text-sm">{CLI_NAV_ITEM.label}</span>
          </a>

          {/* Resources */}
          <div className="mb-2 mt-6 px-2 text-[11px] font-bold uppercase tracking-wider text-text-dim">
            Resources
          </div>
          {DOCS_NAV_RESOURCES.map(({ label, href, icon: Icon }) => (
            <a
              key={label}
              href={href}
              onClick={(e) => handleNavClick(e, href)}
              className={getLinkClass(href)}
            >
              <Icon
                className={
                  activeSection === href.replace('#', '') ? 'h-5 w-5 text-primary' : 'h-5 w-5'
                }
              />
              <span className="text-sm">{label}</span>
            </a>
          ))}
        </nav>
      </div>
    </aside>
  );
}
