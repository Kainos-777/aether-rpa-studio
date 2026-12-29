import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import { useRpaStore } from '../../store/useRpaStore';
import type { NodePortType } from '../../types/rpa';
import { CanvasControls } from './CanvasControls';
import { CanvasMinimap } from './CanvasMinimap';
import { getPortPosition, NODE_HEIGHT, NODE_WIDTH, snapToGrid } from './geometry';
import { RpaEdgeLayer, type GhostConnection } from './RpaEdgeLayer';
import { RpaNodeCard } from './RpaNodeCard';

interface RpaCanvasProps {
  fitSignal?: number;
}

export function RpaCanvas({ fitSignal = 0 }: RpaCanvasProps) {
  const {
    activeTemplateId,
    workflowName,
    nodes,
    edges,
    selectedNodeId,
    selectedEdgeId,
    viewport,
    breakpoints,
    execution,
    selectNode,
    selectEdge,
    moveNode,
    commitHistorySnapshot,
    addNode,
    addEdge,
    deleteEdge,
    deleteNode,
    duplicateNode,
    toggleBreakpoint,
    autoLayout,
    setViewport,
    zoomIn,
    zoomOut,
  } = useRpaStore();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 960, height: 640 });
  const [showMinimap, setShowMinimap] = useState(true);
  const [isPanning, setIsPanning] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [ghostConnection, setGhostConnection] = useState<GhostConnection | null>(null);
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
  } | null>(null);

  const dragStateRef = useRef<
    | {
        kind: 'pan';
        startClientX: number;
        startClientY: number;
        originX: number;
        originY: number;
      }
    | {
        kind: 'node';
        nodeId: string;
        startClientX: number;
        startClientY: number;
        originX: number;
        originY: number;
        moved: boolean;
      }
    | {
        kind: 'marquee';
        startLocalX: number;
        startLocalY: number;
      }
    | null
  >(null);

  const ghostRef = useRef<GhostConnection | null>(null);
  ghostRef.current = ghostConnection;

  // Measure canvas container for minimap & Fit View
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setCanvasSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track Spacebar for Space+Drag panning cursor cue
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTypingTarget(e.target)) {
        setSpaceHeld(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpaceHeld(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const fitView = useCallback(() => {
    if (nodes.length === 0) return;
    const el = containerRef.current;
    const width = el?.clientWidth || canvasSize.width;
    const height = el?.clientHeight || canvasSize.height;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      minX = Math.min(minX, n.position.x);
      minY = Math.min(minY, n.position.y);
      maxX = Math.max(maxX, n.position.x + NODE_WIDTH);
      maxY = Math.max(maxY, n.position.y + NODE_HEIGHT);
    }

    const padX = 72;
    const padY = 84;
    const graphW = Math.max(200, maxX - minX);
    const graphH = Math.max(120, maxY - minY);

    const targetZoom = Math.min(
      1.15,
      Math.max(0.42, Math.min((width - padX * 2) / graphW, (height - padY * 2) / graphH))
    );

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    setViewport({
      zoom: targetZoom,
      x: Math.round(width / 2 - centerX * targetZoom),
      y: Math.round(height / 2 - centerY * targetZoom),
    });
  }, [nodes, canvasSize.width, canvasSize.height, setViewport]);

  // Fit view on template change or explicit fitSignal
  useEffect(() => {
    const raf = requestAnimationFrame(() => fitView());
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTemplateId, fitSignal]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - viewport.x) / viewport.zoom,
        y: (clientY - rect.top - viewport.y) / viewport.zoom,
      };
    },
    [viewport.x, viewport.y, viewport.zoom]
  );

  // Wheel zoom towards cursor
  const handleWheel = useCallback(
    (e: WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const delta = -e.deltaY * 0.0014;
      setViewport((prev) => {
        const nextZoom = Math.min(2, Math.max(0.35, prev.zoom * (1 + delta)));
        const ratio = nextZoom / prev.zoom;
        return {
          zoom: nextZoom,
          x: mouseX - (mouseX - prev.x) * ratio,
          y: mouseY - (mouseY - prev.y) * ratio,
        };
      });
    },
    [setViewport]
  );

  // Canvas background pointer down (pan or Shift+marquee)
  const handleCanvasPointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.button !== 1) return;
      selectNode(null);
      selectEdge(null);

      const rect = containerRef.current?.getBoundingClientRect();
      if (e.shiftKey && rect && !spaceHeld) {
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;
        dragStateRef.current = { kind: 'marquee', startLocalX: lx, startLocalY: ly };
        setMarquee({ startX: lx, startY: ly, currX: lx, currY: ly });
      } else {
        dragStateRef.current = {
          kind: 'pan',
          startClientX: e.clientX,
          startClientY: e.clientY,
          originX: viewport.x,
          originY: viewport.y,
        };
        setIsPanning(true);
      }
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    },
    [selectNode, selectEdge, spaceHeld, viewport.x, viewport.y]
  );

  // Node drag start
  const handleNodePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>, nodeId: string) => {
      if (e.button !== 0) return;
      e.stopPropagation();

      if (spaceHeld) {
        // Space + drag pans even when starting over a node
        dragStateRef.current = {
          kind: 'pan',
          startClientX: e.clientX,
          startClientY: e.clientY,
          originX: viewport.x,
          originY: viewport.y,
        };
        setIsPanning(true);
        containerRef.current?.setPointerCapture(e.pointerId);
        return;
      }

      selectNode(nodeId);
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return;

      dragStateRef.current = {
        kind: 'node',
        nodeId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        originX: node.position.x,
        originY: node.position.y,
        moved: false,
      };
      containerRef.current?.setPointerCapture(e.pointerId);
    },
    [nodes, selectNode, spaceHeld, viewport.x, viewport.y]
  );

  // Port-to-port wire creation start
  const handleStartConnection = useCallback(
    (
      e: PointerEvent<HTMLButtonElement>,
      nodeId: string,
      portType: Exclude<NodePortType, 'in'>
    ) => {
      e.stopPropagation();
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const start = getPortPosition(node, portType);
      setGhostConnection({
        sourceNodeId: nodeId,
        sourcePort: portType,
        x1: start.x,
        y1: start.y,
        x2: start.x,
        y2: start.y,
      });
    },
    [nodes]
  );

  const handleCompleteConnection = useCallback(
    (targetNodeId: string) => {
      const ghost = ghostRef.current;
      if (!ghost) return;
      if (ghost.sourceNodeId !== targetNodeId) {
        addEdge({
          source: ghost.sourceNodeId,
          sourcePort: ghost.sourcePort,
          target: targetNodeId,
          targetPort: 'in',
          label:
            ghost.sourcePort === 'true'
              ? 'TRUE'
              : ghost.sourcePort === 'false'
                ? 'FALSE'
                : undefined,
        });
      }
      setGhostConnection(null);
    },
    [addEdge]
  );

  // Unified pointer move
  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (ghostRef.current) {
        const pt = screenToWorld(e.clientX, e.clientY);
        setGhostConnection((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
        return;
      }

      const drag = dragStateRef.current;
      if (!drag) return;

      if (drag.kind === 'pan') {
        const dx = e.clientX - drag.startClientX;
        const dy = e.clientY - drag.startClientY;
        setViewport((prev) => ({
          ...prev,
          x: drag.originX + dx,
          y: drag.originY + dy,
        }));
      } else if (drag.kind === 'node') {
        const dx = (e.clientX - drag.startClientX) / viewport.zoom;
        const dy = (e.clientY - drag.startClientY) / viewport.zoom;
        if (!drag.moved && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
          commitHistorySnapshot();
          drag.moved = true;
        }
        if (drag.moved) {
          moveNode(
            drag.nodeId,
            {
              x: snapToGrid(drag.originX + dx),
              y: snapToGrid(drag.originY + dy),
            },
            false
          );
        }
      } else if (drag.kind === 'marquee') {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        setMarquee({
          startX: drag.startLocalX,
          startY: drag.startLocalY,
          currX: e.clientX - rect.left,
          currY: e.clientY - rect.top,
        });
      }
    },
    [commitHistorySnapshot, moveNode, screenToWorld, setViewport, viewport.zoom]
  );

  // Unified pointer up
  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (ghostRef.current) {
        // Check if released near an input port
        const pt = screenToWorld(e.clientX, e.clientY);
        const target = nodes.find((n) => {
          if (n.id === ghostRef.current?.sourceNodeId) return false;
          const inPort = getPortPosition(n, 'in');
          return Math.hypot(inPort.x - pt.x, inPort.y - pt.y) < 28;
        });
        if (target) {
          handleCompleteConnection(target.id);
        } else {
          setGhostConnection(null);
        }
      }

      if (dragStateRef.current?.kind === 'marquee' && marquee) {
        // Select first node inside marquee bounds
        const left = Math.min(marquee.startX, marquee.currX);
        const right = Math.max(marquee.startX, marquee.currX);
        const top = Math.min(marquee.startY, marquee.currY);
        const bottom = Math.max(marquee.startY, marquee.currY);

        const hit = nodes.find((n) => {
          const sx = n.position.x * viewport.zoom + viewport.x;
          const sy = n.position.y * viewport.zoom + viewport.y;
          const sw = NODE_WIDTH * viewport.zoom;
          const sh = NODE_HEIGHT * viewport.zoom;
          return sx + sw >= left && sx <= right && sy + sh >= top && sy <= bottom;
        });
        if (hit) selectNode(hit.id);
        setMarquee(null);
      }

      dragStateRef.current = null;
      setIsPanning(false);
      if (containerRef.current?.hasPointerCapture(e.pointerId)) {
        containerRef.current.releasePointerCapture(e.pointerId);
      }
    },
    [
      handleCompleteConnection,
      marquee,
      nodes,
      screenToWorld,
      selectNode,
      viewport.x,
      viewport.y,
      viewport.zoom,
    ]
  );

  // Drop node from NodePalette
  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('application/aether-node-type')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      const nodeType = e.dataTransfer.getData('application/aether-node-type');
      if (!nodeType) return;
      e.preventDefault();
      const pt = screenToWorld(e.clientX, e.clientY);
      addNode(nodeType, {
        x: snapToGrid(pt.x - NODE_WIDTH / 2),
        y: snapToGrid(pt.y - NODE_HEIGHT / 2),
      });
    },
    [addNode, screenToWorld]
  );

  const handlePanToWorld = useCallback(
    (worldX: number, worldY: number) => {
      setViewport((prev) => ({
        ...prev,
        x: Math.round(canvasSize.width / 2 - worldX * prev.zoom),
        y: Math.round(canvasSize.height / 2 - worldY * prev.zoom),
      }));
    },
    [canvasSize.width, canvasSize.height, setViewport]
  );

  const gridSize = 24 * viewport.zoom;

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`aether-atmosphere relative h-full w-full overflow-hidden select-none ${
        isPanning || spaceHeld ? 'cursor-grabbing' : 'cursor-default'
      }`}
    >
      {/* Parallax Precision Dot Grid */}
      <div
        className="aether-dot-grid pointer-events-none absolute inset-0"
        style={{
          backgroundSize: `${gridSize}px ${gridSize}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
          maskImage:
            'radial-gradient(ellipse 88% 85% at 50% 50%, rgba(0,0,0,0.95) 55%, rgba(0,0,0,0.18) 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 88% 85% at 50% 50%, rgba(0,0,0,0.95) 55%, rgba(0,0,0,0.18) 100%)',
        }}
      />

      {/* Top-Left Floating Workflow Status Pill */}
      <div
        className="aether-glass pointer-events-none absolute top-3.5 left-3.5 z-20 flex items-center gap-2.5 rounded-xl px-3 py-1.5"
      >
        <div className="relative flex h-2 w-2 items-center justify-center">
          {execution.phase === 'running' && (
            <span className="aether-beacon absolute inset-0 rounded-full bg-[#00E5FF]" />
          )}
          <span
            className={`relative h-2 w-2 rounded-full ${
              execution.phase === 'running'
                ? 'bg-[#00E5FF]'
                : execution.phase === 'completed'
                  ? 'bg-[#10B981]'
                  : execution.phase === 'paused'
                    ? 'bg-[#F59E0B]'
                    : execution.phase === 'failed'
                      ? 'bg-[#F43F5E]'
                      : 'bg-[#64748B]'
            }`}
          />
        </div>
        <span className="text-[12px] font-medium text-[#F4F6FA]">{workflowName}</span>
        <span className="h-3 w-px bg-white/[0.1]" />
        <span className="font-mono-tech tabular-nums text-[10.5px] text-[#9CA3AF]">
          {nodes.length} nodes · {edges.length} edges
        </span>
        {ghostConnection && (
          <>
            <span className="h-3 w-px bg-white/[0.1]" />
            <span className="font-mono-tech text-[10px] text-[#00E5FF]">
              DROP ON TARGET INPUT PORT
            </span>
          </>
        )}
      </div>

      {/* World Coordinate Transform Layer */}
      <div
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute top-0 left-0 will-change-transform"
      >
        <RpaEdgeLayer
          nodes={nodes}
          edges={edges}
          selectedEdgeId={selectedEdgeId}
          activeEdgeIds={execution.activeEdgeIds}
          nodeStatuses={execution.nodeStatuses}
          speed={execution.speed}
          ghostConnection={ghostConnection}
          onSelectEdge={selectEdge}
          onDeleteEdge={deleteEdge}
        />

        {nodes.map((node) => (
          <RpaNodeCard
            key={node.id}
            node={node}
            selected={selectedNodeId === node.id}
            status={execution.nodeStatuses[node.id] ?? 'idle'}
            durationMs={execution.nodeDurations[node.id]}
            hasBreakpoint={Boolean(breakpoints[node.id]?.enabled)}
            isConnectingTarget={
              Boolean(ghostConnection) && ghostConnection?.sourceNodeId !== node.id
            }
            onPointerDownNode={handleNodePointerDown}
            onStartConnection={handleStartConnection}
            onCompleteConnection={handleCompleteConnection}
            onToggleBreakpoint={toggleBreakpoint}
            onDuplicate={duplicateNode}
            onDelete={deleteNode}
          />
        ))}
      </div>

      {/* Shift+Drag Marquee Box */}
      {marquee && (
        <div
          className="pointer-events-none absolute z-30 rounded-md border border-[#00E5FF]/60 bg-[#00E5FF]/10"
          style={{
            left: Math.min(marquee.startX, marquee.currX),
            top: Math.min(marquee.startY, marquee.currY),
            width: Math.abs(marquee.currX - marquee.startX),
            height: Math.abs(marquee.currY - marquee.startY),
          }}
        />
      )}

      {/* Bottom-Left Floating Controls */}
      <div className="absolute bottom-3.5 left-3.5 z-20">
        <CanvasControls
          zoom={viewport.zoom}
          showMinimap={showMinimap}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onResetZoom={() => setViewport((prev) => ({ ...prev, zoom: 1 }))}
          onFitView={fitView}
          onAutoLayout={() => {
            autoLayout();
            requestAnimationFrame(() => fitView());
          }}
          onToggleMinimap={() => setShowMinimap((v) => !v)}
        />
      </div>

      {/* Bottom-Right Floating Interactive Minimap */}
      {showMinimap && (
        <div className="absolute right-3.5 bottom-3.5 z-20">
          <CanvasMinimap
            nodes={nodes}
            edges={edges}
            viewport={viewport}
            canvasSize={canvasSize}
            nodeStatuses={execution.nodeStatuses}
            selectedNodeId={selectedNodeId}
            onPanToWorld={handlePanToWorld}
          />
        </div>
      )}
    </div>
  );
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}