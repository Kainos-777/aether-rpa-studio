import { useMemo, useRef } from 'react';
import type { NodeExecutionStatus, RpaEdge, RpaNode, ViewportState } from '../../types/rpa';
import { NODE_HEIGHT, NODE_WIDTH } from './geometry';
import { CATEGORY_STYLES } from './nodeIconMap';

interface CanvasMinimapProps {
  nodes: RpaNode[];
  edges: RpaEdge[];
  viewport: ViewportState;
  canvasSize: { width: number; height: number };
  nodeStatuses: Record<string, NodeExecutionStatus>;
  selectedNodeId: string | null;
  onPanToWorld: (worldX: number, worldY: number) => void;
}

const MINIMAP_W = 184;
const MINIMAP_H = 112;
const PAD = 120;

export function CanvasMinimap({
  nodes,
  edges,
  viewport,
  canvasSize,
  nodeStatuses,
  selectedNodeId,
  onPanToWorld,
}: CanvasMinimapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const bounds = useMemo(() => {
    if (nodes.length === 0) {
      return { minX: 0, minY: 0, maxX: 1400, maxY: 700 };
    }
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

    return {
      minX: minX - PAD,
      minY: minY - PAD,
      maxX: maxX + PAD,
      maxY: maxY + PAD,
    };
  }, [nodes]);

  const worldW = Math.max(1, bounds.maxX - bounds.minX);
  const worldH = Math.max(1, bounds.maxY - bounds.minY);
  const scale = Math.min((MINIMAP_W - 12) / worldW, (MINIMAP_H - 12) / worldH);
  const offsetX = (MINIMAP_W - worldW * scale) / 2;
  const offsetY = (MINIMAP_H - worldH * scale) / 2;

  const toMiniX = (wx: number) => offsetX + (wx - bounds.minX) * scale;
  const toMiniY = (wy: number) => offsetY + (wy - bounds.minY) * scale;

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  // Visible viewport rectangle in world coordinates
  const viewWorldX = -viewport.x / viewport.zoom;
  const viewWorldY = -viewport.y / viewport.zoom;
  const viewWorldW = canvasSize.width / viewport.zoom;
  const viewWorldH = canvasSize.height / viewport.zoom;

  const handlePointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const wx = (mx - offsetX) / scale + bounds.minX;
    const wy = (my - offsetY) / scale + bounds.minY;
    onPanToWorld(wx, wy);
  };

  return (
    <div
      className="aether-glass overflow-hidden rounded-xl p-1.5 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="font-mono-tech text-[9px] font-medium uppercase tracking-widest text-[#64748B]">
          Spatial Map
        </span>
        <span className="font-mono-tech tabular-nums text-[9px] text-[#64748B]">
          {nodes.length}N · {edges.length}E
        </span>
      </div>
      <svg
        ref={svgRef}
        width={MINIMAP_W}
        height={MINIMAP_H}
        className="block cursor-crosshair rounded-lg bg-[#06070A]/85"
        onPointerDown={(e) => {
          e.stopPropagation();
          draggingRef.current = true;
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          handlePointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          handlePointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          if ((e.currentTarget as SVGSVGElement).hasPointerCapture(e.pointerId)) {
            (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
          }
        }}
      >
        {/* Edges */}
        {edges.map((edge) => {
          const src = nodeMap.get(edge.source);
          const tgt = nodeMap.get(edge.target);
          if (!src || !tgt) return null;
          return (
            <line
              key={edge.id}
              x1={toMiniX(src.position.x + NODE_WIDTH)}
              y1={toMiniY(src.position.y + NODE_HEIGHT / 2)}
              x2={toMiniX(tgt.position.x)}
              y2={toMiniY(tgt.position.y + NODE_HEIGHT / 2)}
              stroke="rgba(255, 255, 255, 0.18)"
              strokeWidth={1}
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => {
          const status = nodeStatuses[node.id] ?? 'idle';
          const catStyle = CATEGORY_STYLES[node.category];
          const fill =
            status === 'running'
              ? '#00E5FF'
              : status === 'success'
                ? '#10B981'
                : status === 'error'
                  ? '#F43F5E'
                  : status === 'paused'
                    ? '#F59E0B'
                    : catStyle.hex;
          const isSelected = node.id === selectedNodeId;
          return (
            <rect
              key={node.id}
              x={toMiniX(node.position.x)}
              y={toMiniY(node.position.y)}
              width={Math.max(8, NODE_WIDTH * scale)}
              height={Math.max(5, NODE_HEIGHT * scale)}
              rx={2}
              fill={fill}
              fillOpacity={status === 'running' || isSelected ? 0.95 : 0.45}
              stroke={isSelected ? '#FFFFFF' : fill}
              strokeWidth={isSelected ? 1.2 : 0.5}
            />
          );
        })}

        {/* Viewport indicator */}
        {canvasSize.width > 0 && (
          <rect
            x={toMiniX(viewWorldX)}
            y={toMiniY(viewWorldY)}
            width={Math.max(12, viewWorldW * scale)}
            height={Math.max(10, viewWorldH * scale)}
            rx={3}
            fill="rgba(0, 229, 255, 0.08)"
            stroke="rgba(0, 229, 255, 0.55)"
            strokeWidth={1}
          />
        )}
      </svg>
    </div>
  );
}