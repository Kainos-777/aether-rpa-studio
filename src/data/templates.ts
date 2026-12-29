import type { WorkflowTemplate } from '../types/rpa';

export const DEFAULT_TEMPLATE_ID = 'global-invoice-erp';

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'global-invoice-erp',
    name: 'Global Invoice & ERP Reconciliation',
    shortName: 'Invoice & ERP Recon',
    description:
      'Autonomously opens SAP ERP, authenticates via Smart SSO, extracts pending vendor invoices, runs multimodal AI anomaly auditing, escalates >$10K items to CFO Workplace while auto-approving compliant batches, and commits the reconciled ledger.',
    category: 'Finance & Treasury',
    estimatedTimeSavedMin: 42,
    roiBadge: '99.4% Accuracy · $1.8M/yr Saved',
    targetApp: 'erp-portal',
    nodes: [
      {
        id: 'inv-1',
        type: 'open-url',
        category: 'gui',
        label: 'Open SAP ERP Portal',
        subtitle: 'erp.meta-ops.internal/ap',
        position: { x: 60, y: 210 },
        config: {
          url: 'https://erp.meta-ops.internal/ap/invoices',
          waitUntil: 'networkidle',
          viewport: '1440x900',
        },
      },
      {
        id: 'inv-2',
        type: 'smart-click',
        category: 'gui',
        label: 'Smart SSO Login',
        subtitle: 'Vision-hybrid auth',
        position: { x: 350, y: 210 },
        config: {
          selector: '[data-testid="sso-authenticate-btn"]',
          fallbackLabel: 'Continue with Meta SSO',
          healingMode: 'vision-hybrid',
          doubleClick: false,
        },
      },
      {
        id: 'inv-3',
        type: 'extract-table',
        category: 'gui',
        label: 'Extract Invoice Table',
        subtitle: '6 pending Q4 batches',
        position: { x: 640, y: 210 },
        config: {
          selector: 'table.erp-invoice-grid',
          maxRows: 50,
          autoPaginate: true,
          outputVar: 'invoices',
        },
      },
      {
        id: 'inv-4',
        type: 'ai-vision-agent',
        category: 'ai',
        label: 'AI Audit & Anomaly Check',
        subtitle: 'aether-vision-4o',
        position: { x: 930, y: 210 },
        config: {
          model: 'aether-vision-4o',
          objective:
            'Verify PO match, detect IBAN drift, and flag invoices exceeding $10,000 policy ceiling.',
          confidenceThreshold: 0.94,
          structuredOutput: true,
        },
      },
      {
        id: 'inv-5',
        type: 'if-else-branch',
        category: 'logic',
        label: 'If Amount > $10K',
        subtitle: 'Policy escalation gate',
        position: { x: 1220, y: 210 },
        config: {
          expression: 'invoice.amountUsd > 10000 || audit.anomalyScore > 0.7',
          evaluateMode: 'strict',
        },
      },
      {
        id: 'inv-6',
        type: 'slack-alert',
        category: 'integration',
        label: 'CFO Slack Alert',
        subtitle: '#cfo-treasury-approvals',
        position: { x: 1530, y: 90 },
        config: {
          channel: '#cfo-treasury-approvals',
          severity: 'high',
          includeScreenshot: true,
        },
      },
      {
        id: 'inv-7',
        type: 'erp-api-action',
        category: 'integration',
        label: 'Auto-Approve ERP',
        subtitle: 'SAP S/4HANA Batch Commit',
        position: { x: 1530, y: 330 },
        config: {
          system: 'SAP S/4HANA',
          operation: 'POST /invoices/auto-approve',
          idempotencyKey: '{{run.id}}',
        },
      },
      {
        id: 'inv-8',
        type: 'sheets-db-export',
        category: 'integration',
        label: 'Export Reconciled Ledger',
        subtitle: 'Snowflake · AP_RECON',
        position: { x: 1840, y: 210 },
        config: {
          destination: 'snowflake://FIN_PROD.AP_RECON_LEDGER',
          writeMode: 'upsert',
          notifyOnComplete: true,
        },
      },
    ],
    edges: [
      {
        id: 'e-inv-1-2',
        source: 'inv-1',
        sourcePort: 'out',
        target: 'inv-2',
        targetPort: 'in',
      },
      {
        id: 'e-inv-2-3',
        source: 'inv-2',
        sourcePort: 'out',
        target: 'inv-3',
        targetPort: 'in',
      },
      {
        id: 'e-inv-3-4',
        source: 'inv-3',
        sourcePort: 'out',
        target: 'inv-4',
        targetPort: 'in',
      },
      {
        id: 'e-inv-4-5',
        source: 'inv-4',
        sourcePort: 'out',
        target: 'inv-5',
        targetPort: 'in',
      },
      {
        id: 'e-inv-5-6',
        source: 'inv-5',
        sourcePort: 'true',
        target: 'inv-6',
        targetPort: 'in',
        label: '> $10K',
        condition: 'true',
      },
      {
        id: 'e-inv-5-7',
        source: 'inv-5',
        sourcePort: 'false',
        target: 'inv-7',
        targetPort: 'in',
        label: '≤ $10K',
        condition: 'false',
      },
      {
        id: 'e-inv-6-8',
        source: 'inv-6',
        sourcePort: 'out',
        target: 'inv-8',
        targetPort: 'in',
      },
      {
        id: 'e-inv-7-8',
        source: 'inv-7',
        sourcePort: 'out',
        target: 'inv-8',
        targetPort: 'in',
      },
    ],
  },

  {
    id: 'meta-ad-intel',
    name: 'Meta Ad & Competitor Intelligence Monitor',
    shortName: 'Ad Intelligence',
    description:
      'Runs hourly against Meta Ad Library, captures creative spend & impressions via Visual OCR, synthesizes competitor positioning with Llama 4, and delivers an executive digest.',
    category: 'Growth & Market Intel',
    estimatedTimeSavedMin: 65,
    roiBadge: '24/7 Live Signal · 18x Faster',
    targetApp: 'meta-ad-library',
    nodes: [
      {
        id: 'ad-1',
        type: 'schedule-trigger',
        category: 'trigger',
        label: 'Hourly Market Pulse',
        subtitle: '0 * * * * · PT',
        position: { x: 80, y: 210 },
        config: {
          cron: '0 * * * *',
          timezone: 'America/Los_Angeles',
          retryOnMiss: true,
        },
      },
      {
        id: 'ad-2',
        type: 'open-url',
        category: 'gui',
        label: 'Open Meta Ad Library',
        subtitle: 'facebook.com/ads/library',
        position: { x: 370, y: 210 },
        config: {
          url: 'https://www.facebook.com/ads/library/?active_status=active&ad_type=all',
          waitUntil: 'networkidle',
          viewport: '1440x900',
        },
      },
      {
        id: 'ad-3',
        type: 'visual-ocr',
        category: 'gui',
        label: 'Visual OCR Metrics',
        subtitle: 'Spend, reach & creative hooks',
        position: { x: 660, y: 210 },
        config: {
          region: 'viewport-main',
          language: 'en+multi',
          minConfidence: 0.95,
        },
      },
      {
        id: 'ad-4',
        type: 'ai-sentiment-synth',
        category: 'ai',
        label: 'AI Sentiment Synthesis',
        subtitle: 'llama-4-maverick-exec',
        position: { x: 950, y: 210 },
        config: {
          model: 'llama-4-maverick-exec',
          prompt:
            'Rank top 5 competitor messaging shifts, estimated weekly spend velocity, and creative fatigue signals.',
          maxTokens: 512,
        },
      },
      {
        id: 'ad-5',
        type: 'slack-alert',
        category: 'integration',
        label: 'Executive Digest',
        subtitle: '#vp-growth-intel',
        position: { x: 1240, y: 210 },
        config: {
          channel: '#vp-growth-intel',
          severity: 'info',
          includeScreenshot: true,
        },
      },
    ],
    edges: [
      { id: 'e-ad-1-2', source: 'ad-1', sourcePort: 'out', target: 'ad-2', targetPort: 'in' },
      { id: 'e-ad-2-3', source: 'ad-2', sourcePort: 'out', target: 'ad-3', targetPort: 'in' },
      { id: 'e-ad-3-4', source: 'ad-3', sourcePort: 'out', target: 'ad-4', targetPort: 'in' },
      { id: 'e-ad-4-5', source: 'ad-4', sourcePort: 'out', target: 'ad-5', targetPort: 'in' },
    ],
  },

  {
    id: 'zero-touch-onboarding',
    name: 'Zero-Touch Enterprise Onboarding',
    shortName: 'Zero-Touch HR',
    description:
      'Triggered instantly on Workday offer acceptance: provisions Okta SSO groups, assigns Meta Workspace & hardware kit via GUI automation, and dispatches a personalized welcome brief.',
    category: 'People & IT Ops',
    estimatedTimeSavedMin: 55,
    roiBadge: '0-Minute SLA · Zero Tickets',
    targetApp: 'hr-workspace',
    nodes: [
      {
        id: 'onb-1',
        type: 'webhook-trigger',
        category: 'trigger',
        label: 'HR Hire Webhook',
        subtitle: 'Workday · hire.confirmed',
        position: { x: 80, y: 210 },
        config: {
          endpoint: '/hooks/v2/workday-hire',
          method: 'POST',
          verifyHmac: true,
        },
      },
      {
        id: 'onb-2',
        type: 'erp-api-action',
        category: 'integration',
        label: 'Provision Okta SSO',
        subtitle: 'RBAC + Hardware Key',
        position: { x: 380, y: 210 },
        config: {
          system: 'Okta Identity Cloud',
          operation: 'POST /users/provision-sso',
          idempotencyKey: '{{hire.employeeId}}',
        },
      },
      {
        id: 'onb-3',
        type: 'smart-click',
        category: 'gui',
        label: 'Assign Workspace',
        subtitle: 'Workplace + Dev Pod',
        position: { x: 680, y: 210 },
        config: {
          selector: '[data-testid="assign-workspace-pod"]',
          fallbackLabel: 'Assign Engineering Pod',
          healingMode: 'vision-hybrid',
          doubleClick: false,
        },
      },
      {
        id: 'onb-4',
        type: 'slack-alert',
        category: 'integration',
        label: 'Send Welcome Kit',
        subtitle: 'Direct DM + Manager CC',
        position: { x: 980, y: 210 },
        config: {
          channel: '#onboarding-concierge',
          severity: 'info',
          includeScreenshot: false,
        },
      },
    ],
    edges: [
      { id: 'e-onb-1-2', source: 'onb-1', sourcePort: 'out', target: 'onb-2', targetPort: 'in' },
      { id: 'e-onb-2-3', source: 'onb-2', sourcePort: 'out', target: 'onb-3', targetPort: 'in' },
      { id: 'e-onb-3-4', source: 'onb-3', sourcePort: 'out', target: 'onb-4', targetPort: 'in' },
    ],
  },
];

export function getTemplateById(id: string): WorkflowTemplate {
  return (
    WORKFLOW_TEMPLATES.find((t) => t.id === id) ?? WORKFLOW_TEMPLATES[0]
  );
}