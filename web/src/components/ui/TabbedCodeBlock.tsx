import { Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface TabbedCodeBlockProps {
  tabs: {
    id: string;
    label: string;
    content: ReactNode;
  }[];
  activeTab?: string;
  defaultTab?: string;
  onTabChange?: (id: string) => void;
}

export function TabbedCodeBlock({ tabs, activeTab: controlledTab, defaultTab, onTabChange }: TabbedCodeBlockProps) {
  const [internalTab, setInternalTab] = useState(defaultTab ?? tabs[0]?.id);
  const activeTab = controlledTab ?? internalTab;

  const handleTabClick = (id: string) => {
    if (!controlledTab) setInternalTab(id);
    onTabChange?.(id);
  };

  const activeContent = tabs.find((t) => t.id === activeTab)?.content;

  const handleCopy = () => {
    // Basic copy implementation. Real app might want to extract text content more robustly.
    const text = typeof activeContent === 'string' ? activeContent : '';
    navigator.clipboard.writeText(text).catch(() => {});
  };

  return (
    <div className="flex flex-col min-h-full border border-border-dark rounded-xl overflow-hidden shadow-lg bg-[#0b1221]">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-dark bg-surface-dark-lighter/30 backdrop-blur-sm">
        <div className="flex gap-4">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              className={`text-xs font-medium pb-3 -mb-3.5 transition-all
                ${activeTab === tab.id
                  ? 'text-white font-bold border-b-2 border-primary shadow-[0_4px_10px_-4px_rgba(6,182,212,0.5)]'
                  : 'text-text-muted hover:text-white hover:border-b-2 hover:border-slate-500'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button onClick={handleCopy} className="text-text-muted hover:text-white transition-colors" aria-label="Copy code">
          <Copy className="w-4 h-4" />
        </button>
      </div>
      <div className="p-6 overflow-x-auto">
        {activeContent}
      </div>
    </div>
  );
}
