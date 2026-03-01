import { useState } from 'react';
import type { CodeLanguage } from './constants/docs';
import { DocsHeader } from './components/docs/DocsHeader';
import { DocsSidebar } from './components/docs/DocsSidebar';
import { DocsContent } from './components/docs/DocsContent';
import { DocsCodePanel } from './components/docs/DocsCodePanel';

export default function Docs() {
  const [activeLang, setActiveLang] = useState<CodeLanguage>('Go');

  return (
    <div className="bg-background-dark font-display text-slate-100 min-h-screen">
      <DocsHeader />

      <div className="flex min-h-[calc(100vh-65px)] relative">
        <DocsSidebar />
        <DocsContent />
        <DocsCodePanel activeLang={activeLang} setActiveLang={setActiveLang} />
      </div>
    </div>
  );
}
