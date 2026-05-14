import { BookOpen, Rocket, Key, Code, Terminal, Bug, Route } from 'lucide-react';
import type { DocNavItem, DocSubNavItem, TableRow } from '../types';

// ─── Docs page constants ───────────────────────────────────────────────────────

export const DOCS_VERSION = 'v1.2.0 (Stable)';

export const DOCS_NAV_GENERAL: DocNavItem[] = [
  { label: 'Introduction', href: '#intro', icon: BookOpen },
  { label: 'Getting Started', href: '#getting-started', icon: Rocket },
  { label: 'Authentication', href: '#auth', icon: Key },
  { label: 'End-to-end', href: '#e2e', icon: Route },
];

export const DOCS_NAV_IMPLEMENTATION: DocNavItem[] = [
  { label: 'Go Client', href: '#go-client', icon: Code },
];

export const GO_CLIENT_SUB_NAV: DocSubNavItem[] = [
  { label: 'Installation', href: '#install' },
  { label: 'Connecting', href: '#connect' },
  { label: 'Configuration', href: '#config' },
];

export const DOCS_NAV_RESOURCES: DocNavItem[] = [
  { label: 'Error Handling', href: '#error-handling', icon: Bug },
];

export const CLI_NAV_ITEM: DocNavItem = {
  label: 'CLI Reference',
  href: '#cli-reference',
  icon: Terminal,
};

/** Breadcrumb shown at the top of the in-app docs page. */
export const DOCS_BREADCRUMB = ['Docs', 'Velox'];

/** Example public REST API base URL for `curl` samples (replace with your deployment). */
export const DOCS_EXAMPLE_PUBLIC_API = 'https://api.your-organization.com';

/** Example cache hostname and port for client samples (replace with values from your console). */
export const DOCS_EXAMPLE_CACHE_HOST = 'cache.example.com';
export const DOCS_EXAMPLE_CACHE_PORT = '6380';

/** Combined `host:port` for go-redis `Addr`. */
export const DOCS_EXAMPLE_CACHE_ADDR = `${DOCS_EXAMPLE_CACHE_HOST}:${DOCS_EXAMPLE_CACHE_PORT}`;

export const CONFIG_TABLE_ROWS: TableRow[] = [
  {
    param: 'Addr',
    type: 'string',
    description:
      'Your provisioned cache endpoint as `host:port` (from the Velox console, onboarding email, or your admin). Not something you run yourself.',
  },
  {
    param: 'Password',
    type: 'string',
    description:
      'Tenant cache API key (`bjar_…`). Create in the console under API Keys. go-redis sends AUTH automatically. Shown in full only once.',
  },
  {
    param: 'DB',
    type: 'int',
    description: 'Always 0 for Velox; the server does not use multiple logical databases.',
  },
  {
    param: 'PoolSize',
    type: 'int',
    description: 'Optional. Caps concurrent TCP connections from your app to the cache server.',
  },
];

export const CODE_LANGUAGES = ['Go', 'Python', 'Node.js'] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];
