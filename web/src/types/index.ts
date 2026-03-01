import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  isActive?: boolean;
}

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
  accentColor?: 'primary' | 'secondary';
}

export interface HeroCard {
  icon: LucideIcon;
  label: string;
  description: string;
  isFeatured?: boolean;
}

export interface TechStack {
  id: string;
  label: string;
}

export interface DataCenterRegion {
  label: string;
  value: string;
}

export interface DocNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface DocSubNavItem {
  label: string;
  href: string;
  isActive?: boolean;
}

export interface TableRow {
  param: string;
  type: string;
  description: string;
}
