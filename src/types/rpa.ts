export type NodeCategory = 'trigger' | 'gui' | 'ai' | 'logic' | 'integration';

export type NodePortType = 'in' | 'out' | 'true' | 'false';

export interface NodePort {
  id: string;
  type: NodePortType;
  label?: string;
}

export type NodeConfigFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'boolean'
  | 'selector'
  | 'code'
  | 'secret';

export interface NodeConfigField {
  key: string;
  label: string;
  type: NodeConfigFieldType;
  placeholder?: string;
  options?: string[];
  description?: string;
  unit?: string;
}

export type VirtualActionKind =
  | 'trigger'
  | 'navigate'
  | 'click'
  | 'type'
  | 'extract'
  | 'ocr'
  | 'wait'
  | 'ai-scan'
  | 'branch'
  | 'loop'
  | 'transform'
  | 'notify'
  | 'export';

export interface NodeDefinition {
  type: string;
  label: string;
  shortLabel: string;
  category: NodeCategory;
  description: string;
  icon: string;
  accentColor: string;
  ports: NodePort[];
  defaultConfig: Record<string, unknown>;
  configSchema: NodeConfigField[];
  estimatedDurationMs: number;
  virtualAction: VirtualActionKind;
}

export interface RpaNode {
  id: string;
  type: string;
  category: NodeCategory;
  label: string;
  subtitle?: string;
  position: {
    x: number;
    y: number;
  };
  config: Record<string, unknown>;
  disabled?: boolean;
  notes?: string;
}

export interface RpaEdge {
  id: string;
  source: string;
  sourcePort: Exclude<NodePortType, 'in'>;
  target: string;
  targetPort: 'in';
  label?: string;
  condition?: string;
}

export type VirtualTargetApp = 'erp-portal' | 'meta-ad-library' | 'hr-workspace';

export interface WorkflowTemplate {
  id: string;
  name: string;
  shortName: string;
  description: string;
  category: string;
  estimatedTimeSavedMin: number;
  roiBadge: string;
  targetApp: VirtualTargetApp;
  nodes: RpaNode[];
  edges: RpaEdge[];
}

export type NodeExecutionStatus =
  | 'idle'
  | 'queued'
  | 'running'
  | 'success'
  | 'error'
  | 'skipped'
  | 'paused';

export type ExecutionPhase =
  | 'idle'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'stopped';

export type ExecutionSpeed = 0.5 | 1 | 2 | 4;

export type LogLevel = 'info' | 'action' | 'success' | 'warn' | 'error' | 'ai';

export interface ExecutionLog {
  id: string;
  timestamp: number;
  nodeId?: string;
  nodeLabel?: string;
  level: LogLevel;
  message: string;
  detail?: string;
  durationMs?: number;
}

export type BotCursorAction =
  | 'idle'
  | 'move'
  | 'lock'
  | 'click'
  | 'type'
  | 'scan'
  | 'extract'
  | 'approve'
  | 'alert';

export interface BotCursorTarget {
  x: number;
  y: number;
  action: BotCursorAction;
  selector?: string;
  label?: string;
  typingText?: string;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  nodeId?: string;
}

export interface ExtractedRecord {
  id: string;
  nodeId: string;
  timestamp: number;
  source: string;
  fields: Record<string, string | number | boolean>;
  confidence?: number;
  status?: 'verified' | 'flagged' | 'approved' | 'exported';
}

export interface Breakpoint {
  nodeId: string;
  enabled: boolean;
  condition?: string;
}

export interface TelemetryMetrics {
  totalRuns: number;
  successRate: number;
  avgCycleTimeMs: number;
  timeSavedHours: number;
  recordsProcessed: number;
  anomaliesCaught: number;
  throughputHistory: number[];
  latencyHistory: number[];
  activeBots: number;
}

export interface ExecutionState {
  phase: ExecutionPhase;
  runId: string | null;
  startedAt: number | null;
  completedAt: number | null;
  elapsedMs: number;
  speed: ExecutionSpeed;
  activeNodeId: string | null;
  activeEdgeIds: string[];
  nodeStatuses: Record<string, NodeExecutionStatus>;
  nodeDurations: Record<string, number>;
  logs: ExecutionLog[];
  botCursor: BotCursorTarget;
  extractedRecords: ExtractedRecord[];
  stepCount: number;
  totalSteps: number;
  virtualViewportUrl: string;
  virtualViewportState: Record<string, unknown>;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface WorkflowExportPayload {
  version: '1.0';
  exportedAt: string;
  name: string;
  description?: string;
  targetApp: VirtualTargetApp;
  nodes: RpaNode[];
  edges: RpaEdge[];
}