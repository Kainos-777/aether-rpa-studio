import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getNodeDefinition } from '../data/nodeCatalog';
import { DEFAULT_TEMPLATE_ID, getTemplateById, WORKFLOW_TEMPLATES } from '../data/templates';
import type {
  BotCursorTarget,
  Breakpoint,
  ExecutionLog,
  ExecutionSpeed,
  ExecutionState,
  ExtractedRecord,
  NodeExecutionStatus,
  RpaEdge,
  RpaNode,
  TelemetryMetrics,
  ViewportState,
  VirtualTargetApp,
  WorkflowExportPayload,
  WorkflowTemplate,
} from '../types/rpa';

const STORAGE_KEY = 'aether_rpa_studio_v1';
const MAX_HISTORY = 50;

interface GraphSnapshot {
  nodes: RpaNode[];
  edges: RpaEdge[];
}

interface PersistedWorkspace {
  activeTemplateId: string;
  workflowName: string;
  workflowDescription: string;
  targetApp: VirtualTargetApp;
  nodes: RpaNode[];
  edges: RpaEdge[];
  breakpoints: Record<string, Breakpoint>;
  telemetry: TelemetryMetrics;
}

const DEFAULT_TELEMETRY: TelemetryMetrics = {
  totalRuns: 1482,
  successRate: 99.4,
  avgCycleTimeMs: 4280,
  timeSavedHours: 1037.4,
  recordsProcessed: 48920,
  anomaliesCaught: 134,
  throughputHistory: [62, 68, 71, 66, 79, 84, 82, 91, 88, 95, 93, 98],
  latencyHistory: [490, 470, 455, 462, 438, 421, 430, 412, 405, 398, 402, 389],
  activeBots: 12,
};

export function createInitialExecutionState(targetApp: VirtualTargetApp = 'erp-portal'): ExecutionState {
  const defaultUrl =
    targetApp === 'meta-ad-library'
      ? 'https://www.facebook.com/ads/library'
      : targetApp === 'hr-workspace'
        ? 'https://workday.meta-ops.internal/onboarding'
        : 'https://erp.meta-ops.internal/ap/invoices';

  return {
    phase: 'idle',
    runId: null,
    startedAt: null,
    completedAt: null,
    elapsedMs: 0,
    speed: 1,
    activeNodeId: null,
    activeEdgeIds: [],
    nodeStatuses: {},
    nodeDurations: {},
    logs: [],
    botCursor: {
      x: 50,
      y: 50,
      action: 'idle',
    },
    extractedRecords: [],
    stepCount: 0,
    totalSteps: 0,
    virtualViewportUrl: defaultUrl,
    virtualViewportState: {},
  };
}

function cloneGraph(nodes: RpaNode[], edges: RpaEdge[]): GraphSnapshot {
  return {
    nodes: nodes.map((n) => ({
      ...n,
      position: { ...n.position },
      config: { ...n.config },
    })),
    edges: edges.map((e) => ({ ...e })),
  };
}

function loadPersistedWorkspace(): PersistedWorkspace | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
      return null;
    }
    const fallback = getTemplateById(parsed.activeTemplateId ?? DEFAULT_TEMPLATE_ID);
    return {
      activeTemplateId: parsed.activeTemplateId ?? fallback.id,
      workflowName: parsed.workflowName ?? fallback.name,
      workflowDescription: parsed.workflowDescription ?? fallback.description,
      targetApp: parsed.targetApp ?? fallback.targetApp,
      nodes: parsed.nodes,
      edges: parsed.edges,
      breakpoints: parsed.breakpoints ?? {},
      telemetry: { ...DEFAULT_TELEMETRY, ...(parsed.telemetry ?? {}) },
    };
  } catch {
    return null;
  }
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface RpaStoreValue {
  // Workflow & Graph State
  activeTemplateId: string;
  activeTemplate: WorkflowTemplate;
  templates: WorkflowTemplate[];
  workflowName: string;
  workflowDescription: string;
  targetApp: VirtualTargetApp;
  nodes: RpaNode[];
  edges: RpaEdge[];
  selectedNodeId: string | null;
  selectedNode: RpaNode | null;
  selectedEdgeId: string | null;
  viewport: ViewportState;
  breakpoints: Record<string, Breakpoint>;
  execution: ExecutionState;
  telemetry: TelemetryMetrics;
  canUndo: boolean;
  canRedo: boolean;

  // Graph Mutations
  addNode: (type: string, position?: { x: number; y: number }) => RpaNode | null;
  updateNode: (
    nodeId: string,
    patch: Partial<Pick<RpaNode, 'label' | 'subtitle' | 'position' | 'config' | 'disabled' | 'notes'>>
  ) => void;
  updateNodeConfig: (nodeId: string, key: string, value: unknown) => void;
  moveNode: (nodeId: string, position: { x: number; y: number }, commitHistory?: boolean) => void;
  commitHistorySnapshot: () => void;
  deleteNode: (nodeId: string) => void;
  duplicateNode: (nodeId: string) => RpaNode | null;
  addEdge: (edge: Omit<RpaEdge, 'id'>) => RpaEdge | null;
  deleteEdge: (edgeId: string) => void;
  autoLayout: () => void;

  // Selection & Viewport
  selectNode: (nodeId: string | null) => void;
  selectEdge: (edgeId: string | null) => void;
  setViewport: (updater: Partial<ViewportState> | ((prev: ViewportState) => ViewportState)) => void;
  resetViewport: () => void;
  zoomIn: () => void;
  zoomOut: () => void;

  // History
  undo: () => void;
  redo: () => void;

  // Templates & Persistence
  loadTemplate: (templateId: string) => void;
  setWorkflowMeta: (meta: { name?: string; description?: string }) => void;
  exportWorkflowJson: () => string;
  importWorkflowJson: (jsonString: string) => { ok: boolean; error?: string };
  resetWorkspace: () => void;

  // Breakpoints
  toggleBreakpoint: (nodeId: string) => void;
  clearBreakpoints: () => void;

  // Execution & Telemetry Controls (for @rpa-engine & UI)
  setExecutionState: (
    updater: Partial<ExecutionState> | ((prev: ExecutionState) => ExecutionState)
  ) => void;
  setExecutionSpeed: (speed: ExecutionSpeed) => void;
  setNodeStatus: (nodeId: string, status: NodeExecutionStatus, durationMs?: number) => void;
  appendLog: (
    log: Omit<ExecutionLog, 'id' | 'timestamp'> & { id?: string; timestamp?: number }
  ) => void;
  clearLogs: () => void;
  setBotCursor: (cursor: BotCursorTarget) => void;
  addExtractedRecord: (
    record: Omit<ExtractedRecord, 'id' | 'timestamp'> & { id?: string; timestamp?: number }
  ) => void;
  resetExecution: () => void;
  updateTelemetry: (
    updater: Partial<TelemetryMetrics> | ((prev: TelemetryMetrics) => TelemetryMetrics)
  ) => void;
}

const RpaStoreContext = createContext<RpaStoreValue | null>(null);

export function RpaProvider({ children }: { children: ReactNode }) {
  const initialData = useMemo(() => {
    const persisted = loadPersistedWorkspace();
    if (persisted) return persisted;
    const tpl = getTemplateById(DEFAULT_TEMPLATE_ID);
    const cloned = cloneGraph(tpl.nodes, tpl.edges);
    return {
      activeTemplateId: tpl.id,
      workflowName: tpl.name,
      workflowDescription: tpl.description,
      targetApp: tpl.targetApp,
      nodes: cloned.nodes,
      edges: cloned.edges,
      breakpoints: {} as Record<string, Breakpoint>,
      telemetry: DEFAULT_TELEMETRY,
    };
  }, []);

  const [activeTemplateId, setActiveTemplateId] = useState<string>(initialData.activeTemplateId);
  const [workflowName, setWorkflowName] = useState<string>(initialData.workflowName);
  const [workflowDescription, setWorkflowDescription] = useState<string>(
    initialData.workflowDescription
  );
  const [targetApp, setTargetApp] = useState<VirtualTargetApp>(initialData.targetApp);
  const [nodes, setNodes] = useState<RpaNode[]>(initialData.nodes);
  const [edges, setEdges] = useState<RpaEdge[]>(initialData.edges);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    initialData.nodes[0]?.id ?? null
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [viewport, setViewportState] = useState<ViewportState>({ x: 32, y: 24, zoom: 0.88 });
  const [breakpoints, setBreakpoints] = useState<Record<string, Breakpoint>>(
    initialData.breakpoints
  );
  const [execution, setExecution] = useState<ExecutionState>(() =>
    createInitialExecutionState(initialData.targetApp)
  );
  const [telemetry, setTelemetry] = useState<TelemetryMetrics>(initialData.telemetry);

  // Undo / Redo stacks
  const [past, setPast] = useState<GraphSnapshot[]>([]);
  const [future, setFuture] = useState<GraphSnapshot[]>([]);

  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  nodesRef.current = nodes;
  edgesRef.current = edges;

  const pushHistory = useCallback((snapshot?: GraphSnapshot) => {
    const snap = snapshot ?? cloneGraph(nodesRef.current, edgesRef.current);
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
    setFuture([]);
  }, []);

  // Persist workspace to localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = window.setTimeout(() => {
      try {
        const payload: PersistedWorkspace = {
          activeTemplateId,
          workflowName,
          workflowDescription,
          targetApp,
          nodes,
          edges,
          breakpoints,
          telemetry,
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [activeTemplateId, workflowName, workflowDescription, targetApp, nodes, edges, breakpoints, telemetry]);

  // ── GRAPH MUTATIONS ───────────────────────────────────────────────────────
  const addNode = useCallback(
    (type: string, position?: { x: number; y: number }): RpaNode | null => {
      const def = getNodeDefinition(type);
      if (!def) return null;

      pushHistory();
      const currentNodes = nodesRef.current;
      const defaultPos = position ?? {
        x: currentNodes.length > 0 ? Math.max(...currentNodes.map((n) => n.position.x)) + 290 : 120,
        y: currentNodes.length > 0 ? currentNodes[currentNodes.length - 1].position.y : 210,
      };

      const newNode: RpaNode = {
        id: createId('node'),
        type: def.type,
        category: def.category,
        label: def.label,
        subtitle: def.shortLabel,
        position: { x: Math.round(defaultPos.x), y: Math.round(defaultPos.y) },
        config: { ...def.defaultConfig },
      };

      setNodes((prev) => [...prev, newNode]);
      setSelectedNodeId(newNode.id);
      setSelectedEdgeId(null);
      return newNode;
    },
    [pushHistory]
  );

  const updateNode = useCallback(
    (
      nodeId: string,
      patch: Partial<Pick<RpaNode, 'label' | 'subtitle' | 'position' | 'config' | 'disabled' | 'notes'>>
    ) => {
      pushHistory();
      setNodes((prev) =>
        prev.map((node) =>
          node.id === nodeId
            ? {
                ...node,
                ...patch,
                position: patch.position ? { ...patch.position } : node.position,
                config: patch.config ? { ...patch.config } : node.config,
              }
            : node
        )
      );
    },
    [pushHistory]
  );

  const updateNodeConfig = useCallback(
    (nodeId: string, key: string, value: unknown) => {
      pushHistory();
      setNodes((prev) =>
        prev.map((node) =>
          node.id === nodeId
            ? { ...node, config: { ...node.config, [key]: value } }
            : node
        )
      );
    },
    [pushHistory]
  );

  const moveNode = useCallback(
    (nodeId: string, position: { x: number; y: number }, commitHistory = false) => {
      if (commitHistory) {
        pushHistory();
      }
      setNodes((prev) =>
        prev.map((node) =>
          node.id === nodeId
            ? { ...node, position: { x: Math.round(position.x), y: Math.round(position.y) } }
            : node
        )
      );
    },
    [pushHistory]
  );

  const commitHistorySnapshot = useCallback(() => {
    pushHistory();
  }, [pushHistory]);

  const deleteNode = useCallback(
    (nodeId: string) => {
      pushHistory();
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
      setSelectedNodeId((prev) => (prev === nodeId ? null : prev));
      setBreakpoints((prev) => {
        if (!prev[nodeId]) return prev;
        const next = { ...prev };
        delete next[nodeId];
        return next;
      });
    },
    [pushHistory]
  );

  const duplicateNode = useCallback(
    (nodeId: string): RpaNode | null => {
      const source = nodesRef.current.find((n) => n.id === nodeId);
      if (!source) return null;
      pushHistory();
      const copy: RpaNode = {
        ...source,
        id: createId('node'),
        label: `${source.label} (Copy)`,
        position: { x: source.position.x + 48, y: source.position.y + 64 },
        config: { ...source.config },
      };
      setNodes((prev) => [...prev, copy]);
      setSelectedNodeId(copy.id);
      return copy;
    },
    [pushHistory]
  );

  const addEdge = useCallback(
    (edgeInput: Omit<RpaEdge, 'id'>): RpaEdge | null => {
      if (edgeInput.source === edgeInput.target) return null;
      const exists = edgesRef.current.some(
        (e) =>
          e.source === edgeInput.source &&
          e.sourcePort === edgeInput.sourcePort &&
          e.target === edgeInput.target
      );
      if (exists) return null;

      pushHistory();
      const newEdge: RpaEdge = {
        ...edgeInput,
        id: createId('edge'),
      };
      setEdges((prev) => [...prev, newEdge]);
      return newEdge;
    },
    [pushHistory]
  );

  const deleteEdge = useCallback(
    (edgeId: string) => {
      pushHistory();
      setEdges((prev) => prev.filter((e) => e.id !== edgeId));
      setSelectedEdgeId((prev) => (prev === edgeId ? null : prev));
    },
    [pushHistory]
  );

  const autoLayout = useCallback(() => {
    const currentNodes = nodesRef.current;
    const currentEdges = edgesRef.current;
    if (currentNodes.length === 0) return;

    pushHistory();

    // Topological layered layout (left-to-right)
    const inDegree = new Map<string, number>();
    const outgoing = new Map<string, string[]>();
    for (const n of currentNodes) {
      inDegree.set(n.id, 0);
      outgoing.set(n.id, []);
    }
    for (const e of currentEdges) {
      if (inDegree.has(e.target) && outgoing.has(e.source)) {
        inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
        outgoing.get(e.source)!.push(e.target);
      }
    }

    const level = new Map<string, number>();
    const queue: string[] = [];
    for (const [id, deg] of inDegree.entries()) {
      if (deg === 0) {
        level.set(id, 0);
        queue.push(id);
      }
    }
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const currLvl = level.get(curr) ?? 0;
      for (const next of outgoing.get(curr) ?? []) {
        const nextLvl = Math.max(level.get(next) ?? 0, currLvl + 1);
        level.set(next, nextLvl);
        const rem = (inDegree.get(next) ?? 1) - 1;
        inDegree.set(next, rem);
        if (rem <= 0) queue.push(next);
      }
    }

    // Group by layer
    const layers = new Map<number, RpaNode[]>();
    for (const n of currentNodes) {
      const l = level.get(n.id) ?? 0;
      const list = layers.get(l) ?? [];
      list.push(n);
      layers.set(l, list);
    }

    const positioned = new Map<string, { x: number; y: number }>();
    const colGap = 295;
    const rowGap = 190;
    const centerY = 220;

    for (const [col, group] of layers.entries()) {
      const totalHeight = (group.length - 1) * rowGap;
      group.forEach((node, idx) => {
        positioned.set(node.id, {
          x: 60 + col * colGap,
          y: Math.round(centerY - totalHeight / 2 + idx * rowGap),
        });
      });
    }

    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        position: positioned.get(n.id) ?? n.position,
      }))
    );
  }, [pushHistory]);

  // ── SELECTION & VIEWPORT ──────────────────────────────────────────────────
  const selectNode = useCallback((nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    if (nodeId) setSelectedEdgeId(null);
  }, []);

  const selectEdge = useCallback((edgeId: string | null) => {
    setSelectedEdgeId(edgeId);
    if (edgeId) setSelectedNodeId(null);
  }, []);

  const setViewport = useCallback(
    (updater: Partial<ViewportState> | ((prev: ViewportState) => ViewportState)) => {
      setViewportState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        return {
          x: next.x,
          y: next.y,
          zoom: Math.min(2, Math.max(0.35, Number(next.zoom.toFixed(3)))),
        };
      });
    },
    []
  );

  const resetViewport = useCallback(() => {
    setViewportState({ x: 32, y: 24, zoom: 0.88 });
  }, []);

  const zoomIn = useCallback(() => {
    setViewport((prev) => ({ ...prev, zoom: prev.zoom + 0.12 }));
  }, [setViewport]);

  const zoomOut = useCallback(() => {
    setViewport((prev) => ({ ...prev, zoom: prev.zoom - 0.12 }));
  }, [setViewport]);

  // ── UNDO / REDO ───────────────────────────────────────────────────────────
  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      const current = cloneGraph(nodesRef.current, edgesRef.current);
      setFuture((prevFuture) => [current, ...prevFuture.slice(0, MAX_HISTORY - 1)]);
      setNodes(previous.nodes);
      setEdges(previous.edges);
      return prevPast.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      const current = cloneGraph(nodesRef.current, edgesRef.current);
      setPast((prevPast) => [...prevPast.slice(-(MAX_HISTORY - 1)), current]);
      setNodes(next.nodes);
      setEdges(next.edges);
      return prevFuture.slice(1);
    });
  }, []);

  // ── TEMPLATES & IMPORT / EXPORT ───────────────────────────────────────────
  const loadTemplate = useCallback((templateId: string) => {
    const tpl = getTemplateById(templateId);
    const cloned = cloneGraph(tpl.nodes, tpl.edges);
    setActiveTemplateId(tpl.id);
    setWorkflowName(tpl.name);
    setWorkflowDescription(tpl.description);
    setTargetApp(tpl.targetApp);
    setNodes(cloned.nodes);
    setEdges(cloned.edges);
    setSelectedNodeId(cloned.nodes[0]?.id ?? null);
    setSelectedEdgeId(null);
    setBreakpoints({});
    setPast([]);
    setFuture([]);
    setExecution(createInitialExecutionState(tpl.targetApp));
    setViewportState({ x: 32, y: 24, zoom: 0.88 });
  }, []);

  const setWorkflowMeta = useCallback((meta: { name?: string; description?: string }) => {
    if (meta.name !== undefined) setWorkflowName(meta.name);
    if (meta.description !== undefined) setWorkflowDescription(meta.description);
  }, []);

  const exportWorkflowJson = useCallback((): string => {
    const payload: WorkflowExportPayload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      name: workflowName,
      description: workflowDescription,
      targetApp,
      nodes: nodesRef.current,
      edges: edgesRef.current,
    };
    return JSON.stringify(payload, null, 2);
  }, [workflowName, workflowDescription, targetApp]);

  const importWorkflowJson = useCallback(
    (jsonString: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(jsonString) as Partial<WorkflowExportPayload>;
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
          return { ok: false, error: 'Invalid workflow JSON: missing nodes or edges array.' };
        }
        pushHistory();
        const cloned = cloneGraph(parsed.nodes, parsed.edges);
        setNodes(cloned.nodes);
        setEdges(cloned.edges);
        if (parsed.name) setWorkflowName(parsed.name);
        if (parsed.description) setWorkflowDescription(parsed.description);
        if (parsed.targetApp) setTargetApp(parsed.targetApp);
        setSelectedNodeId(cloned.nodes[0]?.id ?? null);
        setSelectedEdgeId(null);
        setExecution(createInitialExecutionState(parsed.targetApp ?? targetApp));
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to parse JSON.',
        };
      }
    },
    [pushHistory, targetApp]
  );

  const resetWorkspace = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    setTelemetry(DEFAULT_TELEMETRY);
    loadTemplate(DEFAULT_TEMPLATE_ID);
  }, [loadTemplate]);

  // ── BREAKPOINTS ───────────────────────────────────────────────────────────
  const toggleBreakpoint = useCallback((nodeId: string) => {
    setBreakpoints((prev) => {
      const existing = prev[nodeId];
      if (existing) {
        const next = { ...prev };
        delete next[nodeId];
        return next;
      }
      return {
        ...prev,
        [nodeId]: { nodeId, enabled: true },
      };
    });
  }, []);

  const clearBreakpoints = useCallback(() => {
    setBreakpoints({});
  }, []);

  // ── EXECUTION & TELEMETRY CONTROLS ────────────────────────────────────────
  const setExecutionState = useCallback(
    (updater: Partial<ExecutionState> | ((prev: ExecutionState) => ExecutionState)) => {
      setExecution((prev) => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
    },
    []
  );

  const setExecutionSpeed = useCallback((speed: ExecutionSpeed) => {
    setExecution((prev) => ({ ...prev, speed }));
  }, []);

  const setNodeStatus = useCallback(
    (nodeId: string, status: NodeExecutionStatus, durationMs?: number) => {
      setExecution((prev) => ({
        ...prev,
        nodeStatuses: { ...prev.nodeStatuses, [nodeId]: status },
        nodeDurations:
          durationMs !== undefined
            ? { ...prev.nodeDurations, [nodeId]: durationMs }
            : prev.nodeDurations,
      }));
    },
    []
  );

  const appendLog = useCallback(
    (log: Omit<ExecutionLog, 'id' | 'timestamp'> & { id?: string; timestamp?: number }) => {
      const entry: ExecutionLog = {
        ...log,
        id: log.id ?? createId('log'),
        timestamp: log.timestamp ?? Date.now(),
      };
      setExecution((prev) => ({
        ...prev,
        logs: [...prev.logs.slice(-199), entry],
      }));
    },
    []
  );

  const clearLogs = useCallback(() => {
    setExecution((prev) => ({ ...prev, logs: [] }));
  }, []);

  const setBotCursor = useCallback((cursor: BotCursorTarget) => {
    setExecution((prev) => ({ ...prev, botCursor: cursor }));
  }, []);

  const addExtractedRecord = useCallback(
    (record: Omit<ExtractedRecord, 'id' | 'timestamp'> & { id?: string; timestamp?: number }) => {
      const entry: ExtractedRecord = {
        ...record,
        id: record.id ?? createId('rec'),
        timestamp: record.timestamp ?? Date.now(),
      };
      setExecution((prev) => ({
        ...prev,
        extractedRecords: [...prev.extractedRecords, entry],
      }));
    },
    []
  );

  const resetExecution = useCallback(() => {
    setExecution((prev) => ({
      ...createInitialExecutionState(targetApp),
      speed: prev.speed,
    }));
  }, [targetApp]);

  const updateTelemetry = useCallback(
    (updater: Partial<TelemetryMetrics> | ((prev: TelemetryMetrics) => TelemetryMetrics)) => {
      setTelemetry((prev) =>
        typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
      );
    },
    []
  );

  const activeTemplate = useMemo(() => getTemplateById(activeTemplateId), [activeTemplateId]);
  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const value = useMemo<RpaStoreValue>(
    () => ({
      activeTemplateId,
      activeTemplate,
      templates: WORKFLOW_TEMPLATES,
      workflowName,
      workflowDescription,
      targetApp,
      nodes,
      edges,
      selectedNodeId,
      selectedNode,
      selectedEdgeId,
      viewport,
      breakpoints,
      execution,
      telemetry,
      canUndo: past.length > 0,
      canRedo: future.length > 0,
      addNode,
      updateNode,
      updateNodeConfig,
      moveNode,
      commitHistorySnapshot,
      deleteNode,
      duplicateNode,
      addEdge,
      deleteEdge,
      autoLayout,
      selectNode,
      selectEdge,
      setViewport,
      resetViewport,
      zoomIn,
      zoomOut,
      undo,
      redo,
      loadTemplate,
      setWorkflowMeta,
      exportWorkflowJson,
      importWorkflowJson,
      resetWorkspace,
      toggleBreakpoint,
      clearBreakpoints,
      setExecutionState,
      setExecutionSpeed,
      setNodeStatus,
      appendLog,
      clearLogs,
      setBotCursor,
      addExtractedRecord,
      resetExecution,
      updateTelemetry,
    }),
    [
      activeTemplateId,
      activeTemplate,
      workflowName,
      workflowDescription,
      targetApp,
      nodes,
      edges,
      selectedNodeId,
      selectedNode,
      selectedEdgeId,
      viewport,
      breakpoints,
      execution,
      telemetry,
      past.length,
      future.length,
      addNode,
      updateNode,
      updateNodeConfig,
      moveNode,
      commitHistorySnapshot,
      deleteNode,
      duplicateNode,
      addEdge,
      deleteEdge,
      autoLayout,
      selectNode,
      selectEdge,
      setViewport,
      resetViewport,
      zoomIn,
      zoomOut,
      undo,
      redo,
      loadTemplate,
      setWorkflowMeta,
      exportWorkflowJson,
      importWorkflowJson,
      resetWorkspace,
      toggleBreakpoint,
      clearBreakpoints,
      setExecutionState,
      setExecutionSpeed,
      setNodeStatus,
      appendLog,
      clearLogs,
      setBotCursor,
      addExtractedRecord,
      resetExecution,
      updateTelemetry,
    ]
  );

  return createElement(RpaStoreContext.Provider, { value }, children);
}

export function useRpaStore(): RpaStoreValue {
  const ctx = useContext(RpaStoreContext);
  if (!ctx) {
    throw new Error('useRpaStore must be used within an RpaProvider');
  }
  return ctx;
}