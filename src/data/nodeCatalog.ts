import type { NodeCategory, NodeDefinition } from '../types/rpa';

export const NODE_CATEGORY_META: Record<
  NodeCategory,
  {
    label: string;
    shortLabel: string;
    accentColor: string;
    description: string;
  }
> = {
  trigger: {
    label: 'Triggers',
    shortLabel: 'TRIG',
    accentColor: '#00E5FF',
    description: 'Autonomous schedules, webhooks, and event listeners',
  },
  gui: {
    label: 'GUI Automation',
    shortLabel: 'GUI',
    accentColor: '#3B82F6',
    description: 'DOM-resilient browser navigation, clicks, typing, and OCR',
  },
  ai: {
    label: 'AI Vision & Agents',
    shortLabel: 'AI',
    accentColor: '#00E5FF',
    description: 'Multimodal visual reasoning, anomaly auditing, and synthesis',
  },
  logic: {
    label: 'Flow & Logic',
    shortLabel: 'LOGIC',
    accentColor: '#F59E0B',
    description: 'Conditional branching, iterators, and structured transforms',
  },
  integration: {
    label: 'Enterprise Actions',
    shortLabel: 'SYNC',
    accentColor: '#10B981',
    description: 'Executive alerts, ERP commits, and cloud ledger exports',
  },
};

export const NODE_CATALOG: NodeDefinition[] = [
  // ── TRIGGERS ──────────────────────────────────────────────────────────────
  {
    type: 'schedule-trigger',
    label: 'Schedule Trigger',
    shortLabel: 'Schedule',
    category: 'trigger',
    description: 'Launch workflow on a precision cron cadence with timezone awareness.',
    icon: 'Clock',
    accentColor: '#00E5FF',
    ports: [{ id: 'out', type: 'out', label: 'Trigger' }],
    defaultConfig: {
      cron: '0 * * * *',
      timezone: 'America/Los_Angeles',
      retryOnMiss: true,
    },
    configSchema: [
      { key: 'cron', label: 'Cron Expression', type: 'text', placeholder: '0 * * * *' },
      {
        key: 'timezone',
        label: 'Timezone',
        type: 'select',
        options: ['America/Los_Angeles', 'America/New_York', 'UTC', 'Asia/Seoul'],
      },
      { key: 'retryOnMiss', label: 'Catch-up Missed Run', type: 'boolean' },
    ],
    estimatedDurationMs: 450,
    virtualAction: 'trigger',
  },
  {
    type: 'webhook-trigger',
    label: 'Webhook Trigger',
    shortLabel: 'Webhook',
    category: 'trigger',
    description: 'Receive real-time signed HTTPS payloads from Workday, Stripe, or internal buses.',
    icon: 'Webhook',
    accentColor: '#00E5FF',
    ports: [{ id: 'out', type: 'out', label: 'Event' }],
    defaultConfig: {
      endpoint: '/hooks/v2/workday-hire',
      method: 'POST',
      verifyHmac: true,
    },
    configSchema: [
      { key: 'endpoint', label: 'Endpoint Path', type: 'text', placeholder: '/hooks/v2/event' },
      { key: 'method', label: 'HTTP Method', type: 'select', options: ['POST', 'PUT', 'PATCH'] },
      { key: 'verifyHmac', label: 'Verify HMAC Signature', type: 'boolean' },
    ],
    estimatedDurationMs: 420,
    virtualAction: 'trigger',
  },

  // ── GUI AUTOMATION ────────────────────────────────────────────────────────
  {
    type: 'open-url',
    label: 'Open URL',
    shortLabel: 'Open URL',
    category: 'gui',
    description: 'Navigate virtual Chromium context to a target enterprise web application.',
    icon: 'Globe',
    accentColor: '#3B82F6',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      url: 'https://erp.meta-ops.internal/ap/invoices',
      waitUntil: 'networkidle',
      viewport: '1440x900',
    },
    configSchema: [
      { key: 'url', label: 'Target URL', type: 'text', placeholder: 'https://...' },
      {
        key: 'waitUntil',
        label: 'Load Strategy',
        type: 'select',
        options: ['networkidle', 'domcontentloaded', 'load'],
      },
      {
        key: 'viewport',
        label: 'Viewport Preset',
        type: 'select',
        options: ['1440x900', '1920x1080', '1280x800'],
      },
    ],
    estimatedDurationMs: 900,
    virtualAction: 'navigate',
  },
  {
    type: 'smart-click',
    label: 'Smart Click',
    shortLabel: 'Click',
    category: 'gui',
    description: 'Self-healing visual + DOM locator click with human-like trajectory.',
    icon: 'MousePointerClick',
    accentColor: '#3B82F6',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      selector: '[data-testid="sso-authenticate-btn"]',
      fallbackLabel: 'Authenticate with Meta SSO',
      healingMode: 'vision-hybrid',
      doubleClick: false,
    },
    configSchema: [
      { key: 'selector', label: 'Primary Selector', type: 'selector', placeholder: '[data-testid="..."]' },
      { key: 'fallbackLabel', label: 'Visual Fallback Anchor', type: 'text' },
      {
        key: 'healingMode',
        label: 'Self-Healing Mode',
        type: 'select',
        options: ['vision-hybrid', 'dom-strict', 'accessibility-tree'],
      },
      { key: 'doubleClick', label: 'Double Click', type: 'boolean' },
    ],
    estimatedDurationMs: 850,
    virtualAction: 'click',
  },
  {
    type: 'type-text',
    label: 'Type Text',
    shortLabel: 'Type',
    category: 'gui',
    description: 'Inject credentials or structured input with realistic keystroke cadence.',
    icon: 'Keyboard',
    accentColor: '#3B82F6',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      selector: 'input[name="query"]',
      text: 'Q4-GLOBAL-RECON',
      clearFirst: true,
      maskInLogs: false,
    },
    configSchema: [
      { key: 'selector', label: 'Input Selector', type: 'selector', placeholder: 'input[name="..."]' },
      { key: 'text', label: 'Text Payload', type: 'text', placeholder: 'Value or {{var}}' },
      { key: 'clearFirst', label: 'Clear Existing Value', type: 'boolean' },
      { key: 'maskInLogs', label: 'Mask in Telemetry Logs', type: 'boolean' },
    ],
    estimatedDurationMs: 950,
    virtualAction: 'type',
  },
  {
    type: 'extract-table',
    label: 'Extract Table',
    shortLabel: 'Extract',
    category: 'gui',
    description: 'Parse paginated HTML or virtualized data grids into typed JSON rows.',
    icon: 'Table2',
    accentColor: '#3B82F6',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      selector: 'table.erp-invoice-grid',
      maxRows: 50,
      autoPaginate: true,
      outputVar: 'invoices',
    },
    configSchema: [
      { key: 'selector', label: 'Table Container', type: 'selector', placeholder: 'table.grid' },
      { key: 'maxRows', label: 'Max Rows', type: 'number', unit: 'rows' },
      { key: 'autoPaginate', label: 'Auto-Paginate', type: 'boolean' },
      { key: 'outputVar', label: 'Output Variable', type: 'text' },
    ],
    estimatedDurationMs: 1150,
    virtualAction: 'extract',
  },
  {
    type: 'visual-ocr',
    label: 'Visual OCR',
    shortLabel: 'OCR',
    category: 'gui',
    description: 'Extract text, spend figures, and creative KPIs directly from rendered canvas pixels.',
    icon: 'ScanText',
    accentColor: '#3B82F6',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      region: 'viewport-main',
      language: 'en+multi',
      minConfidence: 0.94,
    },
    configSchema: [
      { key: 'region', label: 'Capture Region', type: 'select', options: ['viewport-main', 'full-page', 'active-modal'] },
      { key: 'language', label: 'OCR Model', type: 'select', options: ['en+multi', 'en-financial', 'cjk+en'] },
      { key: 'minConfidence', label: 'Confidence Floor', type: 'number' },
    ],
    estimatedDurationMs: 1200,
    virtualAction: 'ocr',
  },
  {
    type: 'wait-element',
    label: 'Wait Element',
    shortLabel: 'Wait',
    category: 'gui',
    description: 'Synchronize bot execution until a visual state or DOM element stabilizes.',
    icon: 'Hourglass',
    accentColor: '#3B82F6',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      selector: '[data-state="ready"]',
      timeoutMs: 10000,
      requireVisible: true,
    },
    configSchema: [
      { key: 'selector', label: 'Target Selector', type: 'selector' },
      { key: 'timeoutMs', label: 'Timeout', type: 'number', unit: 'ms' },
      { key: 'requireVisible', label: 'Require Visible', type: 'boolean' },
    ],
    estimatedDurationMs: 700,
    virtualAction: 'wait',
  },

  // ── AI VISION & AGENTS ────────────────────────────────────────────────────
  {
    type: 'ai-vision-agent',
    label: 'AI Vision Agent',
    shortLabel: 'AI Vision',
    category: 'ai',
    description: 'Multimodal agent that inspects screen context, detects anomalies, and scores risk.',
    icon: 'Eye',
    accentColor: '#00E5FF',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      model: 'aether-vision-4o',
      objective: 'Cross-check invoice totals, vendor bank IBANs, and duplicate PO numbers.',
      confidenceThreshold: 0.92,
      structuredOutput: true,
    },
    configSchema: [
      {
        key: 'model',
        label: 'Vision Model',
        type: 'select',
        options: ['aether-vision-4o', 'llama-4-vision-enterprise', 'claude-vision-precision'],
      },
      { key: 'objective', label: 'Audit Objective', type: 'textarea' },
      { key: 'confidenceThreshold', label: 'Confidence Threshold', type: 'number' },
      { key: 'structuredOutput', label: 'Enforce JSON Schema', type: 'boolean' },
    ],
    estimatedDurationMs: 1400,
    virtualAction: 'ai-scan',
  },
  {
    type: 'ai-sentiment-synth',
    label: 'AI Synthesis',
    shortLabel: 'AI Synth',
    category: 'ai',
    description: 'Synthesize multi-source intelligence into executive bullet summaries and sentiment vectors.',
    icon: 'BrainCircuit',
    accentColor: '#00E5FF',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      model: 'llama-4-maverick-exec',
      prompt: 'Summarize competitor spend shifts, creative hooks, and share-of-voice anomalies.',
      maxTokens: 512,
    },
    configSchema: [
      {
        key: 'model',
        label: 'Reasoning Model',
        type: 'select',
        options: ['llama-4-maverick-exec', 'aether-reasoner-pro', 'gemini-2.5-pro'],
      },
      { key: 'prompt', label: 'Synthesis Prompt', type: 'textarea' },
      { key: 'maxTokens', label: 'Max Output Tokens', type: 'number' },
    ],
    estimatedDurationMs: 1300,
    virtualAction: 'ai-scan',
  },

  // ── FLOW & LOGIC ──────────────────────────────────────────────────────────
  {
    type: 'if-else-branch',
    label: 'If / Else Branch',
    shortLabel: 'If / Else',
    category: 'logic',
    description: 'Deterministic policy gate routing execution down True or False branches.',
    icon: 'GitBranch',
    accentColor: '#F59E0B',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'true', type: 'true', label: 'True' },
      { id: 'false', type: 'false', label: 'False' },
    ],
    defaultConfig: {
      expression: 'invoice.amountUsd > 10000 || audit.anomalyScore > 0.7',
      evaluateMode: 'strict',
    },
    configSchema: [
      { key: 'expression', label: 'Condition Expression', type: 'code', placeholder: 'amount > 10000' },
      { key: 'evaluateMode', label: 'Evaluation Mode', type: 'select', options: ['strict', 'truthy'] },
    ],
    estimatedDurationMs: 550,
    virtualAction: 'branch',
  },
  {
    type: 'loop-iterator',
    label: 'Loop Iterator',
    shortLabel: 'Loop',
    category: 'logic',
    description: 'Iterate cleanly over extracted rows with concurrency caps and error isolation.',
    icon: 'Repeat',
    accentColor: '#F59E0B',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      collection: '{{invoices}}',
      concurrency: 4,
      continueOnError: true,
    },
    configSchema: [
      { key: 'collection', label: 'Collection Source', type: 'text' },
      { key: 'concurrency', label: 'Parallel Workers', type: 'number' },
      { key: 'continueOnError', label: 'Isolate Item Failures', type: 'boolean' },
    ],
    estimatedDurationMs: 650,
    virtualAction: 'loop',
  },
  {
    type: 'transform-json',
    label: 'Transform JSON',
    shortLabel: 'Transform',
    category: 'logic',
    description: 'Normalize currencies, remap fields, and validate schema before downstream sync.',
    icon: 'Braces',
    accentColor: '#F59E0B',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      mapping: '{ vendor, amountUsd, poNumber, riskTier, reconciledAt: now() }',
      dropNulls: true,
    },
    configSchema: [
      { key: 'mapping', label: 'JSONata Mapping', type: 'code' },
      { key: 'dropNulls', label: 'Strip Null Fields', type: 'boolean' },
    ],
    estimatedDurationMs: 500,
    virtualAction: 'transform',
  },

  // ── ENTERPRISE INTEGRATIONS ───────────────────────────────────────────────
  {
    type: 'slack-alert',
    label: 'Slack / Workplace Alert',
    shortLabel: 'Alert',
    category: 'integration',
    description: 'Dispatch rich interactive approval cards to CFO channels or Workplace threads.',
    icon: 'BellRing',
    accentColor: '#F43F5E',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      channel: '#cfo-treasury-approvals',
      severity: 'high',
      includeScreenshot: true,
    },
    configSchema: [
      { key: 'channel', label: 'Target Channel', type: 'text', placeholder: '#exec-alerts' },
      { key: 'severity', label: 'Priority Tier', type: 'select', options: ['info', 'medium', 'high', 'critical'] },
      { key: 'includeScreenshot', label: 'Attach Viewport Capture', type: 'boolean' },
    ],
    estimatedDurationMs: 750,
    virtualAction: 'notify',
  },
  {
    type: 'sheets-db-export',
    label: 'Sheets / DB Export',
    shortLabel: 'Export',
    category: 'integration',
    description: 'Commit audited records to Snowflake, BigQuery, or Executive Google Sheets.',
    icon: 'Database',
    accentColor: '#10B981',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      destination: 'snowflake://FIN_PROD.AP_RECON_LEDGER',
      writeMode: 'upsert',
      notifyOnComplete: true,
    },
    configSchema: [
      { key: 'destination', label: 'Target Destination', type: 'text' },
      { key: 'writeMode', label: 'Write Strategy', type: 'select', options: ['upsert', 'append', 'replace'] },
      { key: 'notifyOnComplete', label: 'Emit Audit Receipt', type: 'boolean' },
    ],
    estimatedDurationMs: 850,
    virtualAction: 'export',
  },
  {
    type: 'erp-api-action',
    label: 'Enterprise API Action',
    shortLabel: 'API Sync',
    category: 'integration',
    description: 'Execute signed mutations against SAP, Okta, Workday, or internal GraphQL endpoints.',
    icon: 'Cpu',
    accentColor: '#10B981',
    ports: [
      { id: 'in', type: 'in' },
      { id: 'out', type: 'out' },
    ],
    defaultConfig: {
      system: 'SAP S/4HANA',
      operation: 'POST /invoices/auto-approve',
      idempotencyKey: '{{run.id}}',
    },
    configSchema: [
      {
        key: 'system',
        label: 'Target System',
        type: 'select',
        options: ['SAP S/4HANA', 'Okta Identity Cloud', 'Workday HCM', 'Meta Workplace API'],
      },
      { key: 'operation', label: 'Operation', type: 'text' },
      { key: 'idempotencyKey', label: 'Idempotency Key', type: 'text' },
    ],
    estimatedDurationMs: 800,
    virtualAction: 'export',
  },
];

export const NODE_CATALOG_MAP: Record<string, NodeDefinition> = Object.fromEntries(
  NODE_CATALOG.map((def) => [def.type, def])
);

export function getNodeDefinition(type: string): NodeDefinition | undefined {
  return NODE_CATALOG_MAP[type];
}