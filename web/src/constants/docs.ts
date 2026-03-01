import { BookOpen, Rocket, Key, Code, Terminal, Bug } from 'lucide-react';
import type { DocNavItem, DocSubNavItem, TableRow } from '../types';

// ─── Docs page constants ───────────────────────────────────────────────────────

export const DOCS_VERSION = 'v1.2.0 (Stable)';

export const DOCS_NAV_GENERAL: DocNavItem[] = [
  { label: 'Introduction', href: '#', icon: BookOpen },
  { label: 'Getting Started', href: '#', icon: Rocket },
  { label: 'Authentication', href: '#', icon: Key },
];

export const DOCS_NAV_IMPLEMENTATION: DocNavItem[] = [
  { label: 'Go Client', href: '#', icon: Code },
];

export const GO_CLIENT_SUB_NAV: DocSubNavItem[] = [
  { label: 'Installation', href: '#install' },
  { label: 'Connecting', href: '#connect', isActive: true },
  { label: 'Basic Operations', href: '#basic-ops' },
  { label: 'Pipelines', href: '#pipelines' },
];

export const DOCS_NAV_RESOURCES: DocNavItem[] = [
  { label: 'Error Handling', href: '#', icon: Bug },
];

export const CLI_NAV_ITEM: DocNavItem = {
  label: 'CLI Reference',
  href: '#',
  icon: Terminal,
};

export const BREADCRUMB = ['Docs', 'API', 'Go Client'];

export const CONFIG_TABLE_ROWS: TableRow[] = [
  {
    param: 'Addr',
    type: 'string',
    description: 'The host:port address of the node.',
  },
  {
    param: 'Password',
    type: 'string',
    description: 'Optional password. Must match the server config.',
  },
  {
    param: 'PoolSize',
    type: 'int',
    description:
      'Maximum number of socket connections. Default is 10 connections per every CPU.',
  },
];

export const CODE_LANGUAGES = ['Go', 'Python', 'Node.js'] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];
