import {
  BellRing,
  Braces,
  BrainCircuit,
  Clock,
  Cpu,
  Database,
  Eye,
  GitBranch,
  Globe,
  Hourglass,
  Keyboard,
  MousePointerClick,
  Repeat,
  ScanText,
  Table2,
  Webhook,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { NodeCategory } from '../../types/rpa';

export const NODE_ICON_MAP: Record<string, LucideIcon> = {
  Clock,
  Webhook,
  Globe,
  MousePointerClick,
  Keyboard,
  Table2,
  ScanText,
  Hourglass,
  Eye,
  BrainCircuit,
  GitBranch,
  Repeat,
  Braces,
  BellRing,
  Database,
  Cpu,
};

export function getNodeIcon(iconName?: string): LucideIcon {
  if (!iconName) return Zap;
  return NODE_ICON_MAP[iconName] ?? Zap;
}

export interface CategoryStyle {
  hex: string;
  soft: string;
  border: string;
  glow: string;
  badgeText: string;
  shortLabel: string;
}

export const CATEGORY_STYLES: Record<NodeCategory, CategoryStyle> = {
  trigger: {
    hex: '#14B8A6',
    soft: 'rgba(20, 184, 166, 0.12)',
    border: 'rgba(20, 184, 166, 0.30)',
    glow: 'rgba(20, 184, 166, 0.35)',
    badgeText: '#2DD4BF',
    shortLabel: 'TRIG',
  },
  gui: {
    hex: '#3B82F6',
    soft: 'rgba(59, 130, 246, 0.12)',
    border: 'rgba(59, 130, 246, 0.30)',
    glow: 'rgba(59, 130, 246, 0.35)',
    badgeText: '#60A5FA',
    shortLabel: 'GUI',
  },
  ai: {
    hex: '#00E5FF',
    soft: 'rgba(0, 229, 255, 0.12)',
    border: 'rgba(0, 229, 255, 0.30)',
    glow: 'rgba(0, 229, 255, 0.35)',
    badgeText: '#00E5FF',
    shortLabel: 'AI',
  },
  logic: {
    hex: '#F59E0B',
    soft: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.30)',
    glow: 'rgba(245, 158, 11, 0.35)',
    badgeText: '#FBBF24',
    shortLabel: 'LOGIC',
  },
  integration: {
    hex: '#10B981',
    soft: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(16, 185, 129, 0.30)',
    glow: 'rgba(16, 185, 129, 0.35)',
    badgeText: '#34D399',
    shortLabel: 'SYNC',
  },
};