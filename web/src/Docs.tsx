import { useState } from 'react';
import type { CodeLanguage } from './constants/docs';
import { DocsHeader } from './components/docs/DocsHeader';
import { DocsSidebar } from './components/docs/DocsSidebar';
import { DocsContent } from './components/docs/DocsContent';
import { DocsCodePanel } from './components/docs/DocsCodePanel';

export default function Docs() {
  const [activeLang, setActiveLang] = useState<CodeLanguage>('Go');

  return (
    <div className="bg-background-app font-sans text-text-main min-h-screen flex flex-col">
      <DocsHeader />

      <div className="flex flex-1 relative max-w-[1600px] mx-auto w-full">
        <DocsSidebar />
        <DocsContent />
        <DocsCodePanel activeLang={activeLang} setActiveLang={setActiveLang} />
      </div>
    </div>
  );
}
