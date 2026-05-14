import { Terminal, Shield, LineChart, Folder, Database, Network } from 'lucide-react';
import type { NavItem, Feature, HeroCard, TechStack, DataCenterRegion } from '../types';

// ─── App Meta ─────────────────────────────────────────────────────────────────
export const APP_NAME = 'Velox';
export const APP_NAME_LOWER = 'velox';
export const APP_VERSION = 'v2.4.0';
export const COPYRIGHT_YEAR = '2024';

// ─── Navigation ───────────────────────────────────────────────────────────────
export const NAV_LINKS: NavItem[] = [
  { label: 'Features', href: '/features' },
  { label: 'Docs', href: '/docs' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Blog', href: '/blog' },
];

// ─── Hero Section ─────────────────────────────────────────────────────────────
export const HERO_BADGE_TEXT = `${APP_VERSION} is now available`;

export const HERO_HEADLINE_LINES = [
  'Redis Performance.',
  'Multi-Tenant Isolation.',
  'Zero Config.',
];

export const HERO_SUBTEXT =
  'Spin up isolated Redis instances in seconds. Engineered for high-throughput applications with guaranteed latency and enterprise-grade security barriers.';

export const HERO_CARDS: HeroCard[] = [
  {
    icon: Folder,
    label: 'cmd/',
    description: 'Entry point & CLI utilities',
    isFeatured: false,
  },
  {
    icon: Database,
    label: 'internal/store/',
    description: 'Core Engine & Persistence',
    isFeatured: true,
  },
  {
    icon: Network,
    label: 'protocol/',
    description: 'RESP Parser & Networking',
    isFeatured: false,
  },
];

// ─── Terminal Demo ─────────────────────────────────────────────────────────────
export const TERMINAL_HOST = 'us-east-1.rediscloud.com';
export const TERMINAL_PORT = '6379';
export const TERMINAL_PROMPT = `${TERMINAL_HOST}:${TERMINAL_PORT}>`;

// ─── Features Section ─────────────────────────────────────────────────────────
export const FEATURES_HEADING = 'Engineered for Scale';
export const FEATURES_SUBTEXT =
  'Built from the ground up to support high-throughput applications without the noisy neighbor problem.';

export const FEATURES: Feature[] = [
  {
    icon: Terminal,
    title: 'RESP Support',
    description:
      'Full compatibility with the Redis Serialization Protocol. Use your existing drivers and tools without changes.',
    accentColor: 'primary',
  },
  {
    icon: Shield,
    title: 'Complete Isolation',
    description:
      'Hard kernel-level boundaries between tenants. Your data is encrypted at rest and in transit.',
    accentColor: 'secondary',
  },
  {
    icon: LineChart,
    title: 'Prometheus Metrics',
    description:
      'Export detailed latency and throughput metrics directly to your existing Prometheus or Grafana stack.',
    accentColor: 'primary',
  },
];

// ─── CTA Section ──────────────────────────────────────────────────────────────
export const CTA_HEADING = 'Ready to scale?';
export const CTA_SUBTEXT =
  'Start your free trial today. No credit card required for the developer tier.';

// ─── Signup Form ──────────────────────────────────────────────────────────────
export const TECH_STACKS: TechStack[] = [
  { id: 'stack-go', label: 'Go' },
  { id: 'stack-node', label: 'Node.js' },
  { id: 'stack-python', label: 'Python' },
  { id: 'stack-java', label: 'Java' },
];

export const DATA_CENTER_REGIONS: DataCenterRegion[] = [
  { label: 'US-East (N. Virginia)', value: 'us-east-1' },
  { label: 'US-West (Oregon)', value: 'us-west-2' },
  { label: 'EU-Central (Frankfurt)', value: 'eu-central-1' },
  { label: 'AP-South (Singapore)', value: 'ap-southeast-1' },
];
