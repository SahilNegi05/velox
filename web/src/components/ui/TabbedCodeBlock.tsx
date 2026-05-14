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
    const text = typeof activeContent === 'string' ? activeContent : '';
    navigator.clipboard.writeText(text).catch(() => {});
  };

  return (
    <div className="flex flex-col h-full border border-surface-border rounded-3xl overflow-hidden shadow-2xl bg-dark">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-surface/5 backdrop-blur-md">
        <div className="flex gap-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              className={`text-sm font-semibold pb-4 -mb-[17px] transition-all
                ${activeTab === tab.id
                  ? 'text-white border-b-2 border-primary'
                  : 'text-white/50 hover:text-white/80 hover:border-b-2 hover:border-white/30'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button onClick={handleCopy} className="text-white/50 hover:text-white transition-colors" aria-label="Copy code">
          <Copy className="w-5 h-5" />
        </button>
      </div>
      <div className="p-6 overflow-x-auto flex-1">
        {activeContent}
      </div>
    </div>
  );
}
