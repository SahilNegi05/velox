import { useState, type ReactNode } from 'react';
import { CopyButton } from './CopyButton';

export interface CodeTabItem {
  id: string;
  label: string;
  content: ReactNode;
  /** Source string for the copy button (raw code). */
  copyText: string;
}

interface TabbedCodeBlockProps {
  tabs: CodeTabItem[];
  activeTab?: string;
  defaultTab?: string;
  onTabChange?: (id: string) => void;
}

export function TabbedCodeBlock({
  tabs,
  activeTab: controlledTab,
  defaultTab,
  onTabChange,
}: TabbedCodeBlockProps) {
  const [internalTab, setInternalTab] = useState(defaultTab ?? tabs[0]?.id);
  const activeTab = controlledTab ?? internalTab;

  const handleTabClick = (id: string) => {
    if (!controlledTab) setInternalTab(id);
    onTabChange?.(id);
  };

  const active = tabs.find((t) => t.id === activeTab);
  const activeContent = active?.content;
  const copySource = active?.copyText ?? '';

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-surface-border bg-dark shadow-2xl">
      <div className="bg-surface/5 flex items-center justify-between border-b border-white/10 px-6 py-4 backdrop-blur-md">
        <div className="flex gap-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab.id)}
              className={`focus-visible:ring-primary/50 -mb-[17px] rounded-t-md pb-4 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-dark active:scale-[0.98] motion-reduce:active:scale-100 ${
                activeTab === tab.id
                  ? 'border-b-2 border-primary text-white'
                  : 'text-white/50 hover:border-b-2 hover:border-white/30 hover:text-white/80'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <CopyButton
          text={copySource}
          label="Copy current tab"
          copiedLabel="Code copied!"
          side="left"
          disabled={!copySource.trim()}
          className="border-white/10 bg-white/5 text-white/60 hover:border-white/20 hover:bg-white/10 hover:text-white disabled:opacity-30"
          iconClassName="text-current"
          size="md"
        />
      </div>
      <div className="flex-1 overflow-x-auto p-6">{activeContent}</div>
    </div>
  );
}
