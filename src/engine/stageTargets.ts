import type { VirtualTargetApp } from '../types/rpa';

export interface StagePoint {
  /** Horizontal percentage (0..100) within the virtual browser viewport */
  x: number;
  /** Vertical percentage (0..100) within the virtual browser viewport */
  y: number;
  /** Optional bounding box in percentage (0..100) for reticle lock-on */
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  elementId: string;
  selector: string;
}

export interface FloatingDataChip {
  id: string;
  text: string;
  tone: 'cyan' | 'emerald' | 'amber' | 'rose';
  x: number;
  y: number;
}

export interface StageToast {
  title: string;
  subtitle: string;
  tone: 'cyan' | 'emerald' | 'amber' | 'rose';
}

export interface VirtualViewportState {
  isLoading?: boolean;
  activeElementId?: string | null;
  clickedElementId?: string | null;
  typingElementId?: string | null;
  typedValues?: Record<string, string>;
  scanningArea?: 'table' | 'cards' | 'form' | 'full' | null;
  floatingChips?: FloatingDataChip[];
  toast?: StageToast | null;

  // ERP Portal state
  erpLoggedIn?: boolean;
  erpInvoicesExtracted?: boolean;
  erpAudited?: boolean;
  erpBranchOutcome?: 'escalated' | 'auto-approved' | null;
  erpExported?: boolean;
  erpHighlightedRows?: string[];
  erpFlaggedRows?: string[];
  erpApprovedRows?: string[];

  // Meta Ad Library state
  adLibraryLoaded?: boolean;
  adOcrComplete?: boolean;
  adSynthComplete?: boolean;
  adDigestSent?: boolean;
  adHighlightedCards?: string[];

  // HR Workspace state
  hrWebhookReceived?: boolean;
  hrOktaProvisioned?: boolean;
  hrWorkspaceAssigned?: boolean;
  hrWelcomeSent?: boolean;
}

export interface DemoInvoiceRow {
  id: string;
  vendor: string;
  poNumber: string;
  amountUsd: number;
  dueDate: string;
  ibanStatus: 'verified' | 'drift';
  anomalyScore: number;
  region: string;
}

export const DEMO_INVOICES: DemoInvoiceRow[] = [
  {
    id: 'INV-8841',
    vendor: 'NVIDIA Cloud Infra',
    poNumber: 'PO-2026-4410',
    amountUsd: 48500,
    dueDate: 'Nov 14',
    ibanStatus: 'drift',
    anomalyScore: 0.88,
    region: 'US-WEST',
  },
  {
    id: 'INV-8842',
    vendor: 'Snowflake Enterprise',
    poNumber: 'PO-2026-4418',
    amountUsd: 14820,
    dueDate: 'Nov 18',
    ibanStatus: 'verified',
    anomalyScore: 0.34,
    region: 'US-EAST',
  },
  {
    id: 'INV-8843',
    vendor: 'Figma Organization',
    poNumber: 'PO-2026-4421',
    amountUsd: 6400,
    dueDate: 'Nov 20',
    ibanStatus: 'verified',
    anomalyScore: 0.08,
    region: 'US-WEST',
  },
  {
    id: 'INV-8844',
    vendor: 'AWS DirectConnect',
    poNumber: 'PO-2026-4425',
    amountUsd: 22100,
    dueDate: 'Nov 22',
    ibanStatus: 'verified',
    anomalyScore: 0.41,
    region: 'EU-WEST',
  },
  {
    id: 'INV-8845',
    vendor: 'Datadog APM Suite',
    poNumber: 'PO-2026-4430',
    amountUsd: 9250,
    dueDate: 'Nov 25',
    ibanStatus: 'verified',
    anomalyScore: 0.11,
    region: 'US-EAST',
  },
];

export interface DemoAdCard {
  id: string;
  advertiser: string;
  hook: string;
  weeklySpend: string;
  impressions: string;
  roasSignal: string;
  sentiment: 'Aggressive' | 'High-Intent' | 'Brand Shift';
}

export const DEMO_AD_CARDS: DemoAdCard[] = [
  {
    id: 'AD-401',
    advertiser: 'OpenAI Enterprise',
    hook: 'Deploy autonomous agents across global ops',
    weeklySpend: '$142K',
    impressions: '4.8M',
    roasSignal: '4.2x',
    sentiment: 'Aggressive',
  },
  {
    id: 'AD-402',
    advertiser: 'Anthropic Claude',
    hook: 'Zero-hallucination financial reconciliation',
    weeklySpend: '$98K',
    impressions: '3.1M',
    roasSignal: '3.9x',
    sentiment: 'High-Intent',
  },
  {
    id: 'AD-403',
    advertiser: 'UiPath Autopilot',
    hook: 'Legacy RPA migration in 48 hours',
    weeklySpend: '$64K',
    impressions: '1.9M',
    roasSignal: '2.6x',
    sentiment: 'Brand Shift',
  },
];

export interface DemoHireProfile {
  employeeId: string;
  name: string;
  role: string;
  org: string;
  location: string;
  startDate: string;
  pod: string;
  oktaGroups: string[];
}

export const DEMO_HIRE_PROFILE: DemoHireProfile = {
  employeeId: 'EMP-90482',
  name: 'Elena Rostova',
  role: 'Staff ML Infrastructure Engineer',
  org: 'Meta Superintelligence Labs',
  location: 'Menlo Park, CA · MPK-22',
  startDate: 'Jan 05, 2027',
  pod: 'Core Inference Pod-B',
  oktaGroups: ['eng-ml-prod', 'workplace-sso', 'yubikey-enforced'],
};

/**
 * Calibrated percentage coordinates for each target UI element inside the VirtualTargetStage viewport.
 * Both rpaRunner and the target views reference these coordinates so the bot cursor & reticle lock accurately.
 */
export const STAGE_TARGETS: Record<VirtualTargetApp, Record<string, StagePoint>> = {
  'erp-portal': {
    addressBar: {
      x: 42,
      y: 8,
      boundingBox: { x: 16, y: 3, width: 58, height: 10 },
      elementId: 'erp-url',
      selector: 'input[name="url"]',
    },
    ssoButton: {
      x: 50,
      y: 62,
      boundingBox: { x: 28, y: 54, width: 44, height: 15 },
      elementId: 'erp-sso-btn',
      selector: '[data-testid="sso-authenticate-btn"]',
    },
    searchInput: {
      x: 34,
      y: 20,
      boundingBox: { x: 12, y: 15, width: 42, height: 10 },
      elementId: 'erp-search',
      selector: 'input[name="query"]',
    },
    invoiceTable: {
      x: 50,
      y: 54,
      boundingBox: { x: 5, y: 28, width: 90, height: 52 },
      elementId: 'erp-table',
      selector: 'table.erp-invoice-grid',
    },
    auditBadge: {
      x: 78,
      y: 38,
      boundingBox: { x: 64, y: 31, width: 29, height: 14 },
      elementId: 'erp-audit-flag',
      selector: '[data-testid="ai-anomaly-flag"]',
    },
    escalateBtn: {
      x: 78,
      y: 88,
      boundingBox: { x: 63, y: 82, width: 31, height: 12 },
      elementId: 'erp-escalate-btn',
      selector: '[data-testid="cfo-escalate-btn"]',
    },
    approveBtn: {
      x: 48,
      y: 88,
      boundingBox: { x: 32, y: 82, width: 30, height: 12 },
      elementId: 'erp-approve-btn',
      selector: '[data-testid="auto-approve-btn"]',
    },
    exportBtn: {
      x: 84,
      y: 19,
      boundingBox: { x: 70, y: 14, width: 25, height: 10 },
      elementId: 'erp-export-btn',
      selector: '[data-testid="export-ledger-btn"]',
    },
  },
  'meta-ad-library': {
    addressBar: {
      x: 45,
      y: 8,
      boundingBox: { x: 16, y: 3, width: 58, height: 10 },
      elementId: 'ad-url',
      selector: 'input[name="url"]',
    },
    searchInput: {
      x: 38,
      y: 22,
      boundingBox: { x: 8, y: 16, width: 58, height: 11 },
      elementId: 'ad-search',
      selector: 'input[name="ad-query"]',
    },
    adGrid: {
      x: 50,
      y: 56,
      boundingBox: { x: 5, y: 30, width: 90, height: 50 },
      elementId: 'ad-grid',
      selector: '[data-testid="ad-library-grid"]',
    },
    synthPanel: {
      x: 50,
      y: 86,
      boundingBox: { x: 6, y: 78, width: 88, height: 16 },
      elementId: 'ad-synth',
      selector: '[data-testid="ai-sentiment-summary"]',
    },
    digestBtn: {
      x: 82,
      y: 22,
      boundingBox: { x: 69, y: 16, width: 25, height: 11 },
      elementId: 'ad-digest-btn',
      selector: '[data-testid="send-digest-btn"]',
    },
  },
  'hr-workspace': {
    webhookCard: {
      x: 50,
      y: 22,
      boundingBox: { x: 6, y: 14, width: 88, height: 16 },
      elementId: 'hr-webhook',
      selector: '[data-testid="workday-hire-event"]',
    },
    oktaToggle: {
      x: 30,
      y: 52,
      boundingBox: { x: 6, y: 38, width: 43, height: 28 },
      elementId: 'hr-okta-card',
      selector: '[data-testid="okta-provision-panel"]',
    },
    workspaceBtn: {
      x: 72,
      y: 52,
      boundingBox: { x: 52, y: 38, width: 42, height: 28 },
      elementId: 'hr-workspace-btn',
      selector: '[data-testid="assign-workspace-pod"]',
    },
    welcomeBtn: {
      x: 50,
      y: 84,
      boundingBox: { x: 18, y: 76, width: 64, height: 14 },
      elementId: 'hr-welcome-btn',
      selector: '[data-testid="dispatch-welcome-kit"]',
    },
  },
};

export function getDefaultTargetUrl(app: VirtualTargetApp): string {
  switch (app) {
    case 'meta-ad-library':
      return 'https://www.facebook.com/ads/library/?active_status=active';
    case 'hr-workspace':
      return 'https://workday.meta-ops.internal/onboarding/EMP-90482';
    case 'erp-portal':
    default:
      return 'https://erp.meta-ops.internal/ap/invoices';
  }
}