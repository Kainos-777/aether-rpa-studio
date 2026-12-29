import { useCallback, useEffect, useRef } from 'react';
import { createInitialExecutionState, useRpaStore } from '../store/useRpaStore';
import type { ExecutionPhase, ExecutionSpeed, NodeExecutionStatus } from '../types/rpa';
import {
  createInitialRuntimeContext,
  executeNodeStep,
  exportExtractedRecordsToCsv,
  exportExtractedRecordsToJson,
  findRootNodeIds,
  getExclusivelySkippedNodeIds,
  type RuntimeContext,
} from './rpaRunner';
import type { VirtualViewportState } from './stageTargets';

export interface UseRpaRunnerResult {
  run: () => void;
  pause: () => void;
  resume: () => void;
  step: () => void;
  stop: () => void;
  reset: () => void;
  isRunning: boolean;
  isPaused: boolean;
  phase: ExecutionPhase;
  activeNodeId: string | null;
  exportExtractedCsv: () => void;
  exportExtractedJson: () => void;
}

interface RunnerSession {
  runId: string;
  queue: string[];
  visited: Set<string>;
  skipped: Set<string>;
  ctx: RuntimeContext;
  startedAt: number;
  stepCount: number;
  totalDurationMs: number;
  /** When paused at a breakpoint, remember which node was paused so Resume runs it instead of re-breaking */
  breakpointClearedForNodeId: string | null;
}

export function useRpaRunner(): UseRpaRunnerResult {
  const store = useRpaStore();

  // Keep fresh refs so async loops always read latest graph, speed, and breakpoints
  const storeRef = useRef(store);
  storeRef.current = store;

  const sessionRef = useRef<RunnerSession | null>(null);
  const modeRef = useRef<'idle' | 'running' | 'paused' | 'stepping'>('idle');
  const cancelTokenRef = useRef<number>(0);
  const stepLockRef = useRef<boolean>(false);

  // Stop any active run cleanly if the user switches templates
  const prevTemplateIdRef = useRef(store.activeTemplateId);
  useEffect(() => {
    if (prevTemplateIdRef.current !== store.activeTemplateId) {
      prevTemplateIdRef.current = store.activeTemplateId;
      cancelTokenRef.current += 1;
      modeRef.current = 'idle';
      sessionRef.current = null;
      stepLockRef.current = false;
    }
  }, [store.activeTemplateId]);

  // Cancel on unmount
  useEffect(() => {
    return () => {
      cancelTokenRef.current += 1;
      modeRef.current = 'idle';
    };
  }, []);

  const initSession = useCallback((): RunnerSession | null => {
    const { nodes, edges, targetApp, execution, setExecutionState } = storeRef.current;
    if (nodes.length === 0) return null;

    const runId = `run-${Date.now().toString(36).slice(-5).toUpperCase()}`;
    const rootIds = findRootNodeIds(nodes, edges);
    const initialStatuses: Record<string, NodeExecutionStatus> = {};
    for (const n of nodes) {
      initialStatuses[n.id] = n.disabled ? 'skipped' : 'queued';
    }

    const base = createInitialExecutionState(targetApp);
    setExecutionState({
      ...base,
      phase: 'running',
      runId,
      startedAt: Date.now(),
      speed: execution.speed,
      nodeStatuses: initialStatuses,
      totalSteps: nodes.filter((n) => !n.disabled).length,
      logs: [
        {
          id: `log-init-${Date.now()}`,
          timestamp: Date.now(),
          level: 'info',
          message: `Initialized AETHER Spatial Engine (${runId})`,
          detail: `${nodes.length} nodes · ${edges.length} edges · ${execution.speed}× speed`,
        },
      ],
    });

    const session: RunnerSession = {
      runId,
      queue: [...rootIds],
      visited: new Set<string>(),
      skipped: new Set<string>(nodes.filter((n) => n.disabled).map((n) => n.id)),
      ctx: createInitialRuntimeContext(runId, targetApp),
      startedAt: Date.now(),
      stepCount: 0,
      totalDurationMs: 0,
      breakpointClearedForNodeId: null,
    };
    sessionRef.current = session;
    return session;
  }, []);

  const finalizeRun = useCallback((session: RunnerSession, token: number) => {
    if (cancelTokenRef.current !== token) return;
    const { activeTemplate, setExecutionState, appendLog, updateTelemetry } = storeRef.current;
    const elapsedMs = Date.now() - session.startedAt;

    modeRef.current = 'idle';
    sessionRef.current = null;

    setExecutionState((prev) => ({
      ...prev,
      phase: 'completed',
      completedAt: Date.now(),
      elapsedMs,
      activeNodeId: null,
      activeEdgeIds: [],
      botCursor: { ...prev.botCursor, action: 'idle', label: 'IDLE' },
    }));

    appendLog({
      level: 'success',
      message: `Workflow completed cleanly in ${(elapsedMs / 1000).toFixed(2)}s`,
      detail: `${session.stepCount} steps executed · ${session.ctx.recordsCount} records processed`,
      durationMs: elapsedMs,
    });

    updateTelemetry((prev) => {
      const nextRuns = prev.totalRuns + 1;
      const nextAvgCycle = Math.round(prev.avgCycleTimeMs * 0.82 + elapsedMs * 0.18);
      const addedHours = Number((activeTemplate.estimatedTimeSavedMin / 60).toFixed(2));
      const throughputScore = Math.min(99, Math.max(82, Math.round(92 + Math.random() * 7)));
      return {
        ...prev,
        totalRuns: nextRuns,
        avgCycleTimeMs: nextAvgCycle,
        timeSavedHours: Number((prev.timeSavedHours + addedHours).toFixed(1)),
        throughputHistory: [...prev.throughputHistory.slice(-11), throughputScore],
      };
    });
  }, []);

  const processNextNode = useCallback(
    async (token: number, singleStep: boolean) => {
      if (stepLockRef.current) return;
      stepLockRef.current = true;

      try {
        while (cancelTokenRef.current === token) {
          const session = sessionRef.current;
          if (!session) break;

          // Pull next unvisited, non-skipped node from queue
          let nextNodeId: string | undefined;
          while (session.queue.length > 0) {
            const candidate = session.queue.shift()!;
            if (!session.visited.has(candidate) && !session.skipped.has(candidate)) {
              nextNodeId = candidate;
              break;
            }
          }

          if (!nextNodeId) {
            finalizeRun(session, token);
            break;
          }

          const {
            nodes,
            edges,
            breakpoints,
            setExecutionState,
            setNodeStatus,
            appendLog,
            setBotCursor,
            addExtractedRecord,
            updateTelemetry,
          } = storeRef.current;

          const node = nodes.find((n) => n.id === nextNodeId);
          if (!node) continue;

          // Disabled node pass-through
          if (node.disabled) {
            session.visited.add(node.id);
            session.skipped.add(node.id);
            setNodeStatus(node.id, 'skipped');
            const outEdges = edges.filter((e) => e.source === node.id);
            for (const e of outEdges) {
              if (!session.visited.has(e.target)) {
                session.queue.push(e.target);
              }
            }
            continue;
          }

          // Check breakpoint (only pauses when running continuously and not already cleared)
          const hasBreakpoint = Boolean(breakpoints[node.id]?.enabled);
          if (
            hasBreakpoint &&
            !singleStep &&
            session.breakpointClearedForNodeId !== node.id
          ) {
            session.queue.unshift(node.id);
            session.breakpointClearedForNodeId = node.id;
            modeRef.current = 'paused';
            setNodeStatus(node.id, 'paused');
            setExecutionState((prev) => ({
              ...prev,
              phase: 'paused',
              activeNodeId: node.id,
              elapsedMs: Date.now() - session.startedAt,
            }));
            appendLog({
              nodeId: node.id,
              nodeLabel: node.label,
              level: 'warn',
              message: `Breakpoint hit at "${node.label}"`,
              detail: 'Click Resume or Step to continue execution',
            });
            break;
          }

          if (session.breakpointClearedForNodeId === node.id) {
            session.breakpointClearedForNodeId = null;
          }

          // Highlight incoming edges that led to this node
          const incomingEdgeIds = edges
            .filter((e) => e.target === node.id && session.visited.has(e.source))
            .map((e) => e.id);

          setNodeStatus(node.id, 'running');
          setExecutionState((prev) => ({
            ...prev,
            phase: 'running',
            activeNodeId: node.id,
            activeEdgeIds: incomingEdgeIds,
            elapsedMs: Date.now() - session.startedAt,
          }));

          // Execute the node with synchronized VirtualTargetStage choreography
          const outcome = await executeNodeStep(node, session.ctx, {
            getSpeed: (): ExecutionSpeed => storeRef.current.execution.speed,
            isCancelled: () => cancelTokenRef.current !== token,
            setCursor: (cursor) => setBotCursor(cursor),
            patchViewportState: (patch) => {
              storeRef.current.setExecutionState((prev) => {
                const current = prev.virtualViewportState as VirtualViewportState;
                const next =
                  typeof patch === 'function' ? patch(current) : { ...current, ...patch };
                return {
                  ...prev,
                  virtualViewportState: next as Record<string, unknown>,
                };
              });
            },
            setViewportUrl: (url) => {
              storeRef.current.setExecutionState({ virtualViewportUrl: url });
            },
            appendLog: (log) => appendLog(log),
            addRecord: (record) => addExtractedRecord(record),
            onRecordsExtracted: (count) => {
              updateTelemetry((prev) => ({
                ...prev,
                recordsProcessed: prev.recordsProcessed + count,
              }));
            },
            onAnomaliesDetected: (count) => {
              updateTelemetry((prev) => ({
                ...prev,
                anomaliesCaught: prev.anomaliesCaught + count,
              }));
            },
          });

          if (cancelTokenRef.current !== token) break;

          // Mark node completed
          session.visited.add(node.id);
          session.stepCount += 1;
          session.totalDurationMs += outcome.durationMs;
          setNodeStatus(node.id, 'success', outcome.durationMs);

          // Update latency sparkline live on each step
          updateTelemetry((prev) => ({
            ...prev,
            latencyHistory: [...prev.latencyHistory.slice(-11), outcome.durationMs],
          }));

          // Determine outgoing edges (respecting If/Else branching)
          const latestEdges = storeRef.current.edges;
          const outgoingEdges = latestEdges.filter((e) => e.source === node.id);
          let takenEdges = outgoingEdges;

          if (node.type === 'if-else-branch' && outcome.branchResult !== undefined) {
            const desiredPort = outcome.branchResult ? 'true' : 'false';
            takenEdges = outgoingEdges.filter(
              (e) => e.sourcePort === desiredPort || e.sourcePort === 'out'
            );
            const untakenEdges = outgoingEdges.filter((e) => !takenEdges.includes(e));

            const exclusivelySkipped = getExclusivelySkippedNodeIds(
              takenEdges.map((e) => e.target),
              untakenEdges.map((e) => e.target),
              latestEdges
            );

            for (const skippedId of exclusivelySkipped) {
              session.skipped.add(skippedId);
              setNodeStatus(skippedId, 'skipped');
            }
          }

          for (const edge of takenEdges) {
            if (!session.visited.has(edge.target) && !session.skipped.has(edge.target)) {
              if (!session.queue.includes(edge.target)) {
                session.queue.push(edge.target);
              }
            }
          }

          setExecutionState((prev) => ({
            ...prev,
            stepCount: session.stepCount,
            activeEdgeIds: takenEdges.map((e) => e.id),
            elapsedMs: Date.now() - session.startedAt,
          }));

          // If single-step mode or user clicked Pause mid-node, pause cleanly before next node
          if (singleStep || modeRef.current === 'paused') {
            if (session.queue.length === 0) {
              finalizeRun(session, token);
            } else {
              modeRef.current = 'paused';
              const upcomingId = session.queue[0];
              setExecutionState((prev) => ({
                ...prev,
                phase: 'paused',
                activeNodeId: upcomingId,
              }));
            }
            break;
          }
        }
      } finally {
        stepLockRef.current = false;
      }
    },
    [finalizeRun]
  );

  const run = useCallback(() => {
    const phase = storeRef.current.execution.phase;
    if (phase === 'paused' && sessionRef.current) {
      modeRef.current = 'running';
      const token = cancelTokenRef.current;
      void processNextNode(token, false);
      return;
    }

    cancelTokenRef.current += 1;
    const token = cancelTokenRef.current;
    stepLockRef.current = false;

    const session = initSession();
    if (!session) return;
    modeRef.current = 'running';
    void processNextNode(token, false);
  }, [initSession, processNextNode]);

  const pause = useCallback(() => {
    if (modeRef.current !== 'running') return;
    modeRef.current = 'paused';
    storeRef.current.setExecutionState({ phase: 'paused' });
    storeRef.current.appendLog({
      level: 'warn',
      message: 'Execution paused by operator',
      detail: 'Click Resume or Step to continue',
    });
  }, []);

  const resume = useCallback(() => {
    if (!sessionRef.current) {
      run();
      return;
    }
    modeRef.current = 'running';
    const token = cancelTokenRef.current;
    storeRef.current.setExecutionState({ phase: 'running' });
    void processNextNode(token, false);
  }, [processNextNode, run]);

  const step = useCallback(() => {
    if (stepLockRef.current) return;

    if (!sessionRef.current) {
      cancelTokenRef.current += 1;
      const session = initSession();
      if (!session) return;
    }
    modeRef.current = 'stepping';
    const token = cancelTokenRef.current;
    void processNextNode(token, true);
  }, [initSession, processNextNode]);

  const stop = useCallback(() => {
    cancelTokenRef.current += 1;
    modeRef.current = 'idle';
    sessionRef.current = null;
    stepLockRef.current = false;
    storeRef.current.setExecutionState((prev) => ({
      ...prev,
      phase: 'stopped',
      activeNodeId: null,
      activeEdgeIds: [],
      botCursor: { ...prev.botCursor, action: 'idle', label: 'STOPPED' },
    }));
    storeRef.current.appendLog({
      level: 'warn',
      message: 'Execution stopped by operator',
    });
  }, []);

  const reset = useCallback(() => {
    cancelTokenRef.current += 1;
    modeRef.current = 'idle';
    sessionRef.current = null;
    stepLockRef.current = false;
    storeRef.current.resetExecution();
  }, []);

  const exportExtractedCsv = useCallback(() => {
    const { execution, workflowName } = storeRef.current;
    exportExtractedRecordsToCsv(execution.extractedRecords, workflowName);
  }, []);

  const exportExtractedJson = useCallback(() => {
    const { execution, workflowName } = storeRef.current;
    exportExtractedRecordsToJson(execution.extractedRecords, workflowName);
  }, []);

  return {
    run,
    pause,
    resume,
    step,
    stop,
    reset,
    isRunning: store.execution.phase === 'running',
    isPaused: store.execution.phase === 'paused',
    phase: store.execution.phase,
    activeNodeId: store.execution.activeNodeId,
    exportExtractedCsv,
    exportExtractedJson,
  };
}