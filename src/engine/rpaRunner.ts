import { getNodeDefinition } from '../data/nodeCatalog';
import type {
  BotCursorTarget,
  ExecutionLog,
  ExecutionSpeed,
  ExtractedRecord,
  RpaEdge,
  RpaNode,
  VirtualTargetApp,
} from '../types/rpa';
import {
  DEMO_AD_CARDS,
  DEMO_HIRE_PROFILE,
  DEMO_INVOICES,
  getDefaultTargetUrl,
  STAGE_TARGETS,
  type FloatingDataChip,
  type StagePoint,
  type VirtualViewportState,
} from './stageTargets';

export interface RuntimeContext {
  runId: string;
  targetApp: VirtualTargetApp;
  invoices: typeof DEMO_INVOICES;
  invoice: {
    id: string;
    vendor: string;
    amountUsd: number;
    ibanStatus: string;
  };
  audit: {
    anomalyScore: number;
    flaggedCount: number;
    maxAmountUsd: number;
    confidence: number;
  };
  recordsCount: number;
  variables: Record<string, unknown>;
}

export function createInitialRuntimeContext(
  runId: string,
  targetApp: VirtualTargetApp
): RuntimeContext {
  const topInvoice = DEMO_INVOICES[0];
  return {
    runId,
    targetApp,
    invoices: [],
    invoice: {
      id: topInvoice.id,
      vendor: topInvoice.vendor,
      amountUsd: topInvoice.amountUsd,
      ibanStatus: topInvoice.ibanStatus,
    },
    audit: {
      anomalyScore: 0.88,
      flaggedCount: 3,
      maxAmountUsd: topInvoice.amountUsd,
      confidence: 0.986,
    },
    recordsCount: 0,
    variables: {},
  };
}

// ── SAFE DETERMINISTIC BRANCH EXPRESSION EVALUATOR ───────────────────────────

function resolveContextValue(token: string, ctx: RuntimeContext): unknown {
  const trimmed = token.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  // Shorthand aliases so users can write simple expressions like "amount > 10000"
  if (trimmed === 'amount' || trimmed === 'amountUsd') {
    return ctx.invoice.amountUsd;
  }
  if (trimmed === 'anomalyScore') {
    return ctx.audit.anomalyScore;
  }
  if (trimmed === 'flaggedCount') {
    return ctx.audit.flaggedCount;
  }

  const parts = trimmed.split('.');
  let current: unknown = ctx as unknown as Record<string, unknown>;
  for (const part of parts) {
    if (current !== null && typeof current === 'object' && part in (current as object)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return current;
}

function evaluateComparison(expr: string, ctx: RuntimeContext): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('!')) {
    return !evaluateComparison(trimmed.slice(1), ctx);
  }

  const ops = ['>=', '<=', '!==', '===', '!=', '==', '>', '<'] as const;
  for (const op of ops) {
    const idx = trimmed.indexOf(op);
    if (idx !== -1) {
      const left = resolveContextValue(trimmed.slice(0, idx), ctx);
      const right = resolveContextValue(trimmed.slice(idx + op.length), ctx);
      const numLeft = typeof left === 'number' ? left : Number(left);
      const numRight = typeof right === 'number' ? right : Number(right);
      const bothNumeric = !Number.isNaN(numLeft) && !Number.isNaN(numRight);

      switch (op) {
        case '>':
          return bothNumeric ? numLeft > numRight : false;
        case '<':
          return bothNumeric ? numLeft < numRight : false;
        case '>=':
          return bothNumeric ? numLeft >= numRight : false;
        case '<=':
          return bothNumeric ? numLeft <= numRight : false;
        case '===':
        case '==':
          return left === right || (bothNumeric && numLeft === numRight);
        case '!==':
        case '!=':
          return left !== right && !(bothNumeric && numLeft === numRight);
      }
    }
  }

  return Boolean(resolveContextValue(trimmed, ctx));
}

export function evaluateBranchExpression(
  expression: string,
  ctx: RuntimeContext
): { result: boolean; summary: string } {
  const clean = expression.trim();
  if (!clean) {
    return { result: false, summary: 'Empty expression → FALSE' };
  }

  // Split by || (OR), then each clause by && (AND)
  const orClauses = clean.split('||');
  const result = orClauses.some((orClause) =>
    orClause
      .split('&&')
      .every((andClause) => evaluateComparison(andClause, ctx))
  );

  return {
    result,
    summary: `amount=$${ctx.invoice.amountUsd.toLocaleString()}, anomaly=${ctx.audit.anomalyScore.toFixed(2)} → ${result ? 'TRUE' : 'FALSE'}`,
  };
}

// ── DAG GRAPH TRAVERSAL HELPERS ──────────────────────────────────────────────

export function findRootNodeIds(nodes: RpaNode[], edges: RpaEdge[]): string[] {
  if (nodes.length === 0) return [];
  const inDegree = new Map<string, number>();
  for (const n of nodes) {
    inDegree.set(n.id, 0);
  }
  for (const e of edges) {
    if (inDegree.has(e.target)) {
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    }
  }

  const roots = nodes
    .filter((n) => (inDegree.get(n.id) ?? 0) === 0)
    .sort((a, b) => {
      if (a.category === 'trigger' && b.category !== 'trigger') return -1;
      if (b.category === 'trigger' && a.category !== 'trigger') return 1;
      if (a.position.x !== b.position.x) return a.position.x - b.position.x;
      return a.position.y - b.position.y;
    });

  if (roots.length > 0) {
    return roots.map((n) => n.id);
  }

  // Fallback for cyclic graphs: pick leftmost node
  const sorted = [...nodes].sort((a, b) => a.position.x - b.position.x);
  return [sorted[0].id];
}

function collectReachable(
  startIds: string[],
  edges: RpaEdge[]
): Set<string> {
  const visited = new Set<string>();
  const stack = [...startIds];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const e of edges) {
      if (e.source === curr && !visited.has(e.target)) {
        stack.push(e.target);
      }
    }
  }
  return visited;
}

export function getExclusivelySkippedNodeIds(
  takenTargets: string[],
  untakenTargets: string[],
  edges: RpaEdge[]
): string[] {
  const reachableFromTaken = collectReachable(takenTargets, edges);
  const reachableFromUntaken = collectReachable(untakenTargets, edges);
  const exclusivelySkipped: string[] = [];
  for (const id of reachableFromUntaken) {
    if (!reachableFromTaken.has(id)) {
      exclusivelySkipped.push(id);
    }
  }
  return exclusivelySkipped;
}

// ── CHOREOGRAPHY EXECUTION CALLBACKS ─────────────────────────────────────────

export interface NodeExecutionCallbacks {
  getSpeed: () => ExecutionSpeed;
  isCancelled: () => boolean;
  setCursor: (cursor: BotCursorTarget) => void;
  patchViewportState: (
    patch:
      | Partial<VirtualViewportState>
      | ((prev: VirtualViewportState) => VirtualViewportState)
  ) => void;
  setViewportUrl: (url: string) => void;
  appendLog: (
    log: Omit<ExecutionLog, 'id' | 'timestamp'>
  ) => void;
  addRecord: (
    record: Omit<ExtractedRecord, 'id' | 'timestamp'>
  ) => void;
  onRecordsExtracted?: (count: number) => void;
  onAnomaliesDetected?: (count: number) => void;
}

export interface NodeExecutionOutcome {
  durationMs: number;
  branchResult?: boolean;
}

function sleepScaled(
  baseMs: number,
  getSpeed: () => ExecutionSpeed,
  isCancelled: () => boolean
): Promise<void> {
  const speed = getSpeed() || 1;
  const duration = Math.max(45, Math.round(baseMs / speed));
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      if (isCancelled() || performance.now() - start >= duration) {
        resolve();
        return;
      }
      window.setTimeout(tick, Math.min(40, duration));
    };
    window.setTimeout(tick, Math.min(40, duration));
  });
}

function chipId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function pickStageTarget(
  targetApp: VirtualTargetApp,
  key: string,
  fallbackKey: string
): StagePoint {
  const map = STAGE_TARGETS[targetApp];
  return map[key] ?? map[fallbackKey] ?? Object.values(map)[0];
}

export async function executeNodeStep(
  node: RpaNode,
  ctx: RuntimeContext,
  cb: NodeExecutionCallbacks
): Promise<NodeExecutionOutcome> {
  const startedAt = performance.now();
  const def = getNodeDefinition(node.type);
  const targetApp = ctx.targetApp;

  const pushChip = (chip: Omit<FloatingDataChip, 'id'>) => {
    const fullChip: FloatingDataChip = { ...chip, id: chipId('chip') };
    cb.patchViewportState((prev) => ({
      ...prev,
      floatingChips: [...(prev.floatingChips ?? []).slice(-4), fullChip],
    }));
  };

  const moveAndLock = async (
    point: StagePoint,
    label: string,
    moveMs = 240,
    lockMs = 180
  ) => {
    cb.setCursor({
      x: point.x,
      y: point.y,
      action: 'move',
      selector: point.selector,
      label,
      nodeId: node.id,
    });
    await sleepScaled(moveMs, cb.getSpeed, cb.isCancelled);
    if (cb.isCancelled()) return;

    cb.setCursor({
      x: point.x,
      y: point.y,
      action: 'lock',
      selector: point.selector,
      label,
      boundingBox: point.boundingBox,
      nodeId: node.id,
    });
    cb.patchViewportState({ activeElementId: point.elementId });
    await sleepScaled(lockMs, cb.getSpeed, cb.isCancelled);
  };

  let branchResult: boolean | undefined;

  switch (node.type) {
    case 'schedule-trigger': {
      const cron = String(node.config.cron ?? '0 * * * *');
      const tz = String(node.config.timezone ?? 'America/Los_Angeles');
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'info',
        message: `Schedule pulse fired (${cron} · ${tz})`,
        detail: `Run ${ctx.runId}`,
      });
      cb.setCursor({
        x: 50,
        y: 12,
        action: 'move',
        label: 'SCHEDULE PULSE',
        nodeId: node.id,
      });
      cb.patchViewportState({
        toast: {
          title: 'Schedule Triggered',
          subtitle: `${cron} · ${tz}`,
          tone: 'cyan',
        },
      });
      await sleepScaled(380, cb.getSpeed, cb.isCancelled);
      break;
    }

    case 'webhook-trigger': {
      const endpoint = String(node.config.endpoint ?? '/hooks/v2/workday-hire');
      const point = pickStageTarget(targetApp, 'webhookCard', 'addressBar');
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'info',
        message: `Signed HTTPS webhook received on ${endpoint}`,
        detail: `HMAC-SHA256 verified · ${DEMO_HIRE_PROFILE.employeeId} (${DEMO_HIRE_PROFILE.name})`,
      });
      await moveAndLock(point, 'WEBHOOK PAYLOAD', 220, 160);
      if (cb.isCancelled()) break;
      cb.patchViewportState({
        hrWebhookReceived: true,
        toast: {
          title: 'Workday Hire Event',
          subtitle: `${DEMO_HIRE_PROFILE.name} · ${DEMO_HIRE_PROFILE.role}`,
          tone: 'cyan',
        },
      });
      pushChip({
        text: `${DEMO_HIRE_PROFILE.employeeId} • HMAC OK`,
        tone: 'cyan',
        x: point.x,
        y: point.y,
      });
      await sleepScaled(320, cb.getSpeed, cb.isCancelled);
      break;
    }

    case 'open-url': {
      const url = String(node.config.url ?? getDefaultTargetUrl(targetApp));
      const bar = pickStageTarget(targetApp, 'addressBar', 'webhookCard');
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'action',
        message: `Navigating virtual Chromium to ${url}`,
        detail: `waitUntil=${String(node.config.waitUntil ?? 'networkidle')}`,
      });
      await moveAndLock(bar, 'NAVIGATE', 220, 140);
      if (cb.isCancelled()) break;
      cb.setViewportUrl(url);
      cb.patchViewportState({
        isLoading: true,
        toast: null,
      });
      await sleepScaled(440, cb.getSpeed, cb.isCancelled);
      if (cb.isCancelled()) break;
      cb.patchViewportState({
        isLoading: false,
        adLibraryLoaded: targetApp === 'meta-ad-library' ? true : undefined,
      });
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'success',
        message: 'DOM hydrated & networkidle reached',
      });
      break;
    }

    case 'smart-click': {
      const selector = String(node.config.selector ?? '[data-testid="action-btn"]');
      const isSso =
        selector.toLowerCase().includes('sso') ||
        node.label.toLowerCase().includes('sso') ||
        node.label.toLowerCase().includes('login');
      const targetKey =
        targetApp === 'hr-workspace'
          ? 'workspaceBtn'
          : isSso
            ? 'ssoButton'
            : 'approveBtn';
      const point = pickStageTarget(targetApp, targetKey, 'ssoButton');

      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'action',
        message: `Smart Click targeting ${selector}`,
        detail: `Mode: ${String(node.config.healingMode ?? 'vision-hybrid')} · anchor confidence 99.4%`,
      });

      await moveAndLock(point, 'SMART CLICK', 280, 180);
      if (cb.isCancelled()) break;

      cb.setCursor({
        x: point.x,
        y: point.y,
        action: 'click',
        selector,
        label: 'CLICK',
        boundingBox: point.boundingBox,
        nodeId: node.id,
      });
      cb.patchViewportState({ clickedElementId: point.elementId });
      await sleepScaled(260, cb.getSpeed, cb.isCancelled);
      if (cb.isCancelled()) break;

      if (targetApp === 'erp-portal' && isSso) {
        cb.patchViewportState({
          clickedElementId: null,
          erpLoggedIn: true,
          toast: {
            title: 'Meta SSO Authenticated',
            subtitle: 'Session token bound · AP Ledger unlocked',
            tone: 'emerald',
          },
        });
        pushChip({
          text: 'SSO Verified • 2FA Pass',
          tone: 'emerald',
          x: point.x,
          y: point.y - 6,
        });
      } else if (targetApp === 'hr-workspace') {
        cb.patchViewportState({
          clickedElementId: null,
          hrWorkspaceAssigned: true,
          toast: {
            title: 'Workspace Pod Assigned',
            subtitle: `${DEMO_HIRE_PROFILE.pod} · MacBook Pro M4 Max`,
            tone: 'emerald',
          },
        });
        pushChip({
          text: `${DEMO_HIRE_PROFILE.pod} • Active`,
          tone: 'emerald',
          x: point.x,
          y: point.y - 6,
        });
        cb.addRecord({
          nodeId: node.id,
          source: 'Workplace Provisioner',
          fields: {
            employeeId: DEMO_HIRE_PROFILE.employeeId,
            name: DEMO_HIRE_PROFILE.name,
            workspacePod: DEMO_HIRE_PROFILE.pod,
            campus: DEMO_HIRE_PROFILE.location,
          },
          confidence: 0.996,
          status: 'approved',
        });
        cb.onRecordsExtracted?.(1);
      } else {
        cb.patchViewportState({ clickedElementId: null });
      }

      await sleepScaled(220, cb.getSpeed, cb.isCancelled);
      break;
    }

    case 'type-text': {
      const text = String(node.config.text ?? 'Q4-GLOBAL-RECON');
      const mask = Boolean(node.config.maskInLogs);
      const selector = String(node.config.selector ?? 'input[name="query"]');
      const point = pickStageTarget(targetApp, 'searchInput', 'addressBar');

      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'action',
        message: `Typing "${mask ? '••••••••' : text}" into ${selector}`,
      });

      await moveAndLock(point, 'TYPE TEXT', 240, 140);
      if (cb.isCancelled()) break;

      cb.patchViewportState({ typingElementId: point.elementId });
      let typed = '';
      for (let i = 0; i < text.length; i++) {
        if (cb.isCancelled()) break;
        typed += text[i];
        cb.setCursor({
          x: point.x,
          y: point.y,
          action: 'type',
          selector,
          label: 'TYPING',
          typingText: mask ? '•'.repeat(typed.length) : typed,
          boundingBox: point.boundingBox,
          nodeId: node.id,
        });
        cb.patchViewportState((prev) => ({
          ...prev,
          typedValues: {
            ...(prev.typedValues ?? {}),
            [point.elementId]: mask ? '•'.repeat(typed.length) : typed,
          },
        }));
        await sleepScaled(34, cb.getSpeed, cb.isCancelled);
      }
      cb.patchViewportState({ typingElementId: null });
      break;
    }

    case 'extract-table': {
      const point = pickStageTarget(targetApp, 'invoiceTable', 'adGrid');
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'action',
        message: `Scanning DOM table ${String(node.config.selector ?? 'table.erp-invoice-grid')}`,
        detail: 'Auto-pagination enabled · extracting typed rows',
      });

      await moveAndLock(point, 'EXTRACT TABLE', 260, 160);
      if (cb.isCancelled()) break;

      cb.setCursor({
        x: point.x,
        y: point.y,
        action: 'extract',
        selector: point.selector,
        label: 'EXTRACTING 5 ROWS',
        boundingBox: point.boundingBox,
        nodeId: node.id,
      });
      cb.patchViewportState({
        erpLoggedIn: true,
        scanningArea: 'table',
        erpHighlightedRows: [],
      });

      ctx.invoices = [...DEMO_INVOICES];
      const highlighted: string[] = [];

      for (let i = 0; i < DEMO_INVOICES.length; i++) {
        if (cb.isCancelled()) break;
        const inv = DEMO_INVOICES[i];
        highlighted.push(inv.id);
        cb.patchViewportState({ erpHighlightedRows: [...highlighted] });

        cb.addRecord({
          nodeId: node.id,
          source: 'SAP ERP · AP Grid',
          fields: {
            invoiceId: inv.id,
            vendor: inv.vendor,
            poNumber: inv.poNumber,
            amountUsd: inv.amountUsd,
            ibanStatus: inv.ibanStatus,
            region: inv.region,
          },
          confidence: 0.992,
          status: 'verified',
        });

        if (i < 3) {
          pushChip({
            text: `${inv.id} • $${inv.amountUsd.toLocaleString()}`,
            tone: inv.amountUsd > 10000 ? 'amber' : 'cyan',
            x: 24 + i * 24,
            y: 44 + i * 9,
          });
        }
        await sleepScaled(170, cb.getSpeed, cb.isCancelled);
      }

      const maxInv = DEMO_INVOICES.reduce((a, b) =>
        b.amountUsd > a.amountUsd ? b : a
      );
      ctx.invoice = {
        id: maxInv.id,
        vendor: maxInv.vendor,
        amountUsd: maxInv.amountUsd,
        ibanStatus: maxInv.ibanStatus,
      };
      ctx.recordsCount += DEMO_INVOICES.length;
      cb.onRecordsExtracted?.(DEMO_INVOICES.length);

      cb.patchViewportState({
        scanningArea: null,
        erpInvoicesExtracted: true,
      });
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'success',
        message: `Extracted ${DEMO_INVOICES.length} invoices (total $${DEMO_INVOICES.reduce((s, r) => s + r.amountUsd, 0).toLocaleString()})`,
      });
      break;
    }

    case 'visual-ocr': {
      const point = pickStageTarget(targetApp, 'adGrid', 'invoiceTable');
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'action',
        message: `Running Visual OCR across ${String(node.config.region ?? 'viewport-main')}`,
        detail: `Model: ${String(node.config.language ?? 'en+multi')} · confidence floor ${String(node.config.minConfidence ?? 0.94)}`,
      });

      await moveAndLock(point, 'VISUAL OCR', 260, 160);
      if (cb.isCancelled()) break;

      cb.setCursor({
        x: point.x,
        y: point.y,
        action: 'scan',
        selector: point.selector,
        label: 'OCR SCANNING',
        boundingBox: point.boundingBox,
        nodeId: node.id,
      });
      cb.patchViewportState({
        adLibraryLoaded: true,
        scanningArea: 'cards',
        adHighlightedCards: [],
      });

      const scanned: string[] = [];
      for (let i = 0; i < DEMO_AD_CARDS.length; i++) {
        if (cb.isCancelled()) break;
        const card = DEMO_AD_CARDS[i];
        scanned.push(card.id);
        cb.patchViewportState({ adHighlightedCards: [...scanned] });

        cb.addRecord({
          nodeId: node.id,
          source: 'Meta Ad Library · OCR',
          fields: {
            adId: card.id,
            advertiser: card.advertiser,
            weeklySpend: card.weeklySpend,
            impressions: card.impressions,
            roasSignal: card.roasSignal,
            sentiment: card.sentiment,
          },
          confidence: 0.978,
          status: 'verified',
        });

        pushChip({
          text: `${card.advertiser} • ${card.weeklySpend}/wk`,
          tone: 'cyan',
          x: 22 + i * 26,
          y: 48 + (i % 2) * 14,
        });
        await sleepScaled(260, cb.getSpeed, cb.isCancelled);
      }

      ctx.recordsCount += DEMO_AD_CARDS.length;
      cb.onRecordsExtracted?.(DEMO_AD_CARDS.length);
      cb.patchViewportState({
        scanningArea: null,
        adOcrComplete: true,
      });
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'success',
        message: `OCR extracted ${DEMO_AD_CARDS.length} active competitor creatives (97.8% avg confidence)`,
      });
      break;
    }

    case 'ai-vision-agent': {
      const point = pickStageTarget(targetApp, 'auditBadge', 'invoiceTable');
      const model = String(node.config.model ?? 'aether-vision-4o');
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'ai',
        message: `AI Vision Agent (${model}) auditing extracted ledger`,
        detail: String(node.config.objective ?? 'Cross-checking PO totals & IBAN integrity'),
      });

      await moveAndLock(point, 'AI VISION AUDIT', 260, 160);
      if (cb.isCancelled()) break;

      cb.setCursor({
        x: point.x,
        y: point.y,
        action: 'scan',
        selector: point.selector,
        label: 'AI AUDIT • 98.6%',
        boundingBox: point.boundingBox,
        nodeId: node.id,
      });
      cb.patchViewportState({
        scanningArea: 'table',
      });

      await sleepScaled(560, cb.getSpeed, cb.isCancelled);
      if (cb.isCancelled()) break;

      const flagged = DEMO_INVOICES.filter(
        (inv) => inv.amountUsd > 10000 || inv.ibanStatus === 'drift'
      );
      ctx.audit = {
        anomalyScore: 0.88,
        flaggedCount: flagged.length,
        maxAmountUsd: Math.max(...DEMO_INVOICES.map((i) => i.amountUsd)),
        confidence: 0.986,
      };
      cb.onAnomaliesDetected?.(1);

      cb.patchViewportState({
        scanningArea: null,
        erpAudited: true,
        erpFlaggedRows: flagged.map((f) => f.id),
        toast: {
          title: 'AI Vision Audit Complete',
          subtitle: `${flagged.length} invoices >$10K · 1 IBAN drift flagged (INV-8841)`,
          tone: 'amber',
        },
      });
      pushChip({
        text: 'INV-8841 • Anomaly 88%',
        tone: 'rose',
        x: 68,
        y: 38,
      });
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'ai',
        message: `Flagged INV-8841 ($48,500 · IBAN drift) + ${flagged.length - 1} high-value items`,
        detail: 'Confidence: 98.6% · Escalation recommended',
      });
      break;
    }

    case 'ai-sentiment-synth': {
      const point = pickStageTarget(targetApp, 'synthPanel', 'adGrid');
      const model = String(node.config.model ?? 'llama-4-maverick-exec');
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'ai',
        message: `Synthesizing executive intelligence via ${model}`,
      });

      await moveAndLock(point, 'AI SYNTHESIS', 260, 160);
      if (cb.isCancelled()) break;

      cb.setCursor({
        x: point.x,
        y: point.y,
        action: 'scan',
        label: 'LLAMA-4 SYNTH',
        boundingBox: point.boundingBox,
        nodeId: node.id,
      });
      await sleepScaled(620, cb.getSpeed, cb.isCancelled);
      if (cb.isCancelled()) break;

      cb.patchViewportState({
        adSynthComplete: true,
        toast: {
          title: 'Executive Signal Synthesized',
          subtitle: 'AI Agent spend +38% WoW · Autonomous Ops messaging dominant',
          tone: 'cyan',
        },
      });
      pushChip({
        text: 'Share-of-Voice +38% WoW',
        tone: 'cyan',
        x: 52,
        y: 80,
      });
      cb.addRecord({
        nodeId: node.id,
        source: model,
        fields: {
          signal: 'Competitor AI Agent Spend Velocity',
          wowDelta: '+38.4%',
          topAdvertiser: 'OpenAI Enterprise ($142K/wk)',
          recommendation: 'Accelerate Meta Enterprise Automation creative test',
        },
        confidence: 0.964,
        status: 'verified',
      });
      cb.onRecordsExtracted?.(1);
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'success',
        message: 'Synthesized 3 competitor shifts & executive action brief',
      });
      break;
    }

    case 'if-else-branch': {
      const expr = String(
        node.config.expression ?? 'invoice.amountUsd > 10000 || audit.anomalyScore > 0.7'
      );
      const evaluation = evaluateBranchExpression(expr, ctx);
      branchResult = evaluation.result;

      const point = pickStageTarget(
        targetApp,
        branchResult ? 'escalateBtn' : 'approveBtn',
        'auditBadge'
      );
      await moveAndLock(
        point,
        branchResult ? 'BRANCH → TRUE' : 'BRANCH → FALSE',
        220,
        160
      );
      if (cb.isCancelled()) break;

      cb.patchViewportState({
        erpBranchOutcome: branchResult ? 'escalated' : 'auto-approved',
      });
      pushChip({
        text: branchResult ? 'Policy Gate: TRUE (>$10K)' : 'Policy Gate: FALSE (≤$10K)',
        tone: branchResult ? 'amber' : 'emerald',
        x: point.x,
        y: point.y - 8,
      });

      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: branchResult ? 'warn' : 'success',
        message: `Evaluated (${expr}) → ${branchResult ? 'TRUE' : 'FALSE'}`,
        detail: evaluation.summary,
      });
      await sleepScaled(240, cb.getSpeed, cb.isCancelled);
      break;
    }

    case 'slack-alert': {
      const channel = String(node.config.channel ?? '#cfo-treasury-approvals');
      const severity = String(node.config.severity ?? 'high');
      const targetKey =
        targetApp === 'erp-portal'
          ? 'escalateBtn'
          : targetApp === 'meta-ad-library'
            ? 'digestBtn'
            : 'welcomeBtn';
      const point = pickStageTarget(targetApp, targetKey, 'addressBar');

      await moveAndLock(point, `DISPATCH ${channel}`, 260, 150);
      if (cb.isCancelled()) break;

      cb.setCursor({
        x: point.x,
        y: point.y,
        action: severity === 'high' || severity === 'critical' ? 'alert' : 'approve',
        selector: point.selector,
        label: 'SEND ALERT',
        boundingBox: point.boundingBox,
        nodeId: node.id,
      });
      cb.patchViewportState({
        clickedElementId: point.elementId,
        adDigestSent: targetApp === 'meta-ad-library' ? true : undefined,
        hrWelcomeSent: targetApp === 'hr-workspace' ? true : undefined,
        toast: {
          title: `Dispatched to ${channel}`,
          subtitle:
            targetApp === 'erp-portal'
              ? 'CFO approval card sent with viewport capture'
              : targetApp === 'meta-ad-library'
                ? 'Executive growth intelligence digest posted'
                : `Welcome kit & onboarding schedule sent to ${DEMO_HIRE_PROFILE.name}`,
          tone: severity === 'high' || severity === 'critical' ? 'rose' : 'emerald',
        },
      });
      pushChip({
        text: `Sent → ${channel}`,
        tone: severity === 'high' || severity === 'critical' ? 'rose' : 'emerald',
        x: point.x,
        y: point.y - 8,
      });
      await sleepScaled(360, cb.getSpeed, cb.isCancelled);
      cb.patchViewportState({ clickedElementId: null });

      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: severity === 'high' || severity === 'critical' ? 'warn' : 'success',
        message: `Delivered interactive card to ${channel}`,
        detail: `Severity: ${severity.toUpperCase()} · screenshot=${Boolean(node.config.includeScreenshot)}`,
      });
      break;
    }

    case 'erp-api-action': {
      const system = String(node.config.system ?? 'SAP S/4HANA');
      const operation = String(node.config.operation ?? 'POST /api/commit');
      const targetKey =
        targetApp === 'hr-workspace' ? 'oktaToggle' : 'approveBtn';
      const point = pickStageTarget(targetApp, targetKey, 'approveBtn');

      await moveAndLock(point, `${system}`, 240, 150);
      if (cb.isCancelled()) break;

      cb.setCursor({
        x: point.x,
        y: point.y,
        action: 'approve',
        selector: point.selector,
        label: 'API COMMIT',
        boundingBox: point.boundingBox,
        nodeId: node.id,
      });

      if (targetApp === 'hr-workspace') {
        cb.patchViewportState({
          hrOktaProvisioned: true,
          toast: {
            title: 'Okta SSO Provisioned',
            subtitle: `${DEMO_HIRE_PROFILE.oktaGroups.join(', ')}`,
            tone: 'emerald',
          },
        });
        pushChip({
          text: 'Okta RBAC • 3 Groups Active',
          tone: 'emerald',
          x: point.x,
          y: point.y - 6,
        });
        cb.addRecord({
          nodeId: node.id,
          source: system,
          fields: {
            employeeId: DEMO_HIRE_PROFILE.employeeId,
            identity: `${DEMO_HIRE_PROFILE.name} (SSO)`,
            groups: DEMO_HIRE_PROFILE.oktaGroups.join(', '),
            yubikey: 'Enforced',
          },
          confidence: 1,
          status: 'approved',
        });
        cb.onRecordsExtracted?.(1);
      } else {
        const compliantIds = DEMO_INVOICES.filter((i) => i.amountUsd <= 10000).map((i) => i.id);
        cb.patchViewportState({
          erpApprovedRows: compliantIds,
          toast: {
            title: `${system} Auto-Approved`,
            subtitle: `${compliantIds.length} compliant invoices committed`,
            tone: 'emerald',
          },
        });
        pushChip({
          text: `${compliantIds.length} Batches Approved`,
          tone: 'emerald',
          x: point.x,
          y: point.y - 8,
        });
      }

      await sleepScaled(380, cb.getSpeed, cb.isCancelled);
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'success',
        message: `${system} → ${operation} (200 OK)`,
        detail: `Idempotency key: ${ctx.runId}`,
      });
      break;
    }

    case 'sheets-db-export': {
      const dest = String(node.config.destination ?? 'snowflake://FIN_PROD.AP_RECON_LEDGER');
      const point = pickStageTarget(targetApp, 'exportBtn', 'addressBar');

      await moveAndLock(point, 'EXPORT LEDGER', 240, 150);
      if (cb.isCancelled()) break;

      cb.setCursor({
        x: point.x,
        y: point.y,
        action: 'approve',
        selector: point.selector,
        label: 'LEDGER SYNC',
        boundingBox: point.boundingBox,
        nodeId: node.id,
      });
      cb.patchViewportState({
        clickedElementId: point.elementId,
        erpExported: true,
        toast: {
          title: 'Reconciled Ledger Exported',
          subtitle: dest,
          tone: 'emerald',
        },
      });
      pushChip({
        text: 'Snowflake UPSERT • OK',
        tone: 'emerald',
        x: point.x - 10,
        y: point.y + 8,
      });
      await sleepScaled(380, cb.getSpeed, cb.isCancelled);
      cb.patchViewportState({ clickedElementId: null });

      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'success',
        message: `Committed audited records to ${dest}`,
        detail: `Write mode: ${String(node.config.writeMode ?? 'upsert')}`,
      });
      break;
    }

    default: {
      // Generic handler for user-added nodes (wait-element, loop-iterator, transform-json, etc.)
      const fallbackPoint: StagePoint = {
        x: 50,
        y: 50,
        elementId: node.id,
        selector: String(node.config.selector ?? node.type),
      };
      await moveAndLock(fallbackPoint, (def?.shortLabel ?? node.type).toUpperCase(), 200, 140);
      if (cb.isCancelled()) break;
      await sleepScaled(
        Math.min(500, (def?.estimatedDurationMs ?? 600) * 0.5),
        cb.getSpeed,
        cb.isCancelled
      );
      cb.appendLog({
        nodeId: node.id,
        nodeLabel: node.label,
        level: 'success',
        message: `Completed ${node.label}`,
      });
      break;
    }
  }

  const durationMs = Math.max(12, Math.round(performance.now() - startedAt));
  return { durationMs, branchResult };
}

// ── EXTRACTED DATA EXPORT UTILITIES ──────────────────────────────────────────

function triggerBrowserDownload(content: string, filename: string, mimeType: string) {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportExtractedRecordsToJson(
  records: ExtractedRecord[],
  workflowName: string
) {
  const slug = workflowName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'aether-data';
  const payload = {
    exportedAt: new Date().toISOString(),
    workflow: workflowName,
    count: records.length,
    records,
  };
  triggerBrowserDownload(
    JSON.stringify(payload, null, 2),
    `${slug}-extracted.json`,
    'application/json;charset=utf-8'
  );
}

export function exportExtractedRecordsToCsv(
  records: ExtractedRecord[],
  workflowName: string
) {
  const slug = workflowName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'aether-data';
  if (records.length === 0) {
    triggerBrowserDownload('id,source,status,confidence\n', `${slug}-extracted.csv`, 'text/csv;charset=utf-8');
    return;
  }

  const fieldKeys = Array.from(
    new Set(records.flatMap((r) => Object.keys(r.fields)))
  );
  const headers = ['id', 'source', 'status', 'confidence', ...fieldKeys];
  const escapeCsv = (val: unknown) => {
    const str = val === undefined || val === null ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) =>
    [
      r.id,
      r.source,
      r.status ?? '',
      r.confidence !== undefined ? `${(r.confidence * 100).toFixed(1)}%` : '',
      ...fieldKeys.map((k) => r.fields[k]),
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  triggerBrowserDownload(csv, `${slug}-extracted.csv`, 'text/csv;charset=utf-8');
}