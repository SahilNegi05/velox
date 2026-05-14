import { useState } from 'react';
import type { CodeLanguage } from './constants/docs';
import { DocsHeader } from './components/docs/DocsHeader';
import { DocsSidebar } from './components/docs/DocsSidebar';
import { DocsContent } from './components/docs/DocsContent';
import { DocsCodePanel } from './components/docs/DocsCodePanel';

export default function Docs() {
  const [activeLang, setActiveLang] = useState<CodeLanguage>('Go');

  return (
    <div className="flex min-h-screen flex-col bg-background-app font-sans text-text-main">
      <DocsHeader />

      <div className="relative mx-auto flex w-full max-w-[1600px] flex-1">
        <DocsSidebar />
        <DocsContent />
        <DocsCodePanel activeLang={activeLang} setActiveLang={setActiveLang} />
      </div>
    </div>
  );
}
