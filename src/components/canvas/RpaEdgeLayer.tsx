import { memo, useMemo, useState } from 'react';
import type {
  ExecutionSpeed,
  NodeExecutionStatus,
  NodePortType,
  RpaEdge,
  RpaNode,
} from '../../types/rpa';
import { buildBezierPath, getPortPosition } from './geometry';

export interface GhostConnection {
  sourceNodeId: string;
  sourcePort: Exclude<NodePortType, 'in'>;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface RpaEdgeLayerProps {
  nodes: RpaNode[];
  edges: RpaEdge[];
  selectedEdgeId: string | null;
  activeEdgeIds: string[];
  nodeStatuses: Record<string, NodeExecutionStatus>;
  speed: ExecutionSpeed;
  ghostConnection: GhostConnection | null;
  onSelectEdge: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

export const RpaEdgeLayer = memo(function RpaEdgeLayer({
  nodes,
  edges,
  selectedEdgeId,
  activeEdgeIds,
  nodeStatuses,
  speed,
  ghostConnection,
  onSelectEdge,
  onDeleteEdge,
}: RpaEdgeLayerProps) {
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const activeSet = useMemo(() => new Set(activeEdgeIds), [activeEdgeIds]);

  const photonDuration = Math.max(0.32, Number((1.1 / speed).toFixed(2)));

  return (
    <svg
      className="pointer-events-none absolute top-0 left-0 overflow-visible"
      width="1"
      height="1"
    >
      <defs>
        <filter id="aether-photon-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="aether-edge-blur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>

      {edges.map((edge) => {
        const srcNode = nodeMap.get(edge.source);
        const tgtNode = nodeMap.get(edge.target);
        if (!srcNode || !tgtNode) return null;

        const start = getPortPosition(srcNode, edge.sourcePort);
        const end = getPortPosition(tgtNode, edge.targetPort);
        const { path, midX, midY } = buildBezierPath(start.x, start.y, end.x, end.y);

        const srcStatus = nodeStatuses[edge.source] ?? 'idle';
        const tgtStatus = nodeStatuses[edge.target] ?? 'idle';
        const isActive =
          activeSet.has(edge.id) || (srcStatus === 'success' && tgtStatus === 'running');
        const isCompleted =
          !isActive &&
          srcStatus === 'success' &&
          (tgtStatus === 'success' || tgtStatus === 'paused' || tgtStatus === 'error');
        const isSkipped = tgtStatus === 'skipped';
        const isSelected = selectedEdgeId === edge.id;
        const isHovered = hoveredEdgeId === edge.id;

        const baseStroke = isSelected
          ? '#00E5FF'
          : isActive
            ? '#00E5FF'
            : isCompleted
              ? 'rgba(16, 185, 129, 0.72)'
              : isHovered
                ? 'rgba(255, 255, 255, 0.36)'
                : edge.sourcePort === 'true'
                  ? 'rgba(16, 185, 129, 0.32)'
                  : edge.sourcePort === 'false'
                    ? 'rgba(245, 158, 11, 0.32)'
                    : 'rgba(255, 255, 255, 0.16)';

        const badgeLabel =
          edge.label ??
          (edge.sourcePort === 'true'
            ? 'TRUE'
            : edge.sourcePort === 'false'
              ? 'FALSE'
              : undefined);

        return (
          <g key={edge.id} opacity={isSkipped ? 0.32 : 1}>
            {/* Wide invisible hit target for easy click/hover */}
            <path
              d={path}
              fill="none"
              stroke="transparent"
              strokeWidth={16}
              className="pointer-events-auto cursor-pointer"
              onMouseEnter={() => setHoveredEdgeId(edge.id)}
              onMouseLeave={() => setHoveredEdgeId((prev) => (prev === edge.id ? null : prev))}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectEdge(edge.id);
              }}
            />

            {/* Ambient Cyan Glow under active/selected edge */}
            {(isActive || isSelected) && (
              <path
                d={path}
                fill="none"
                stroke="#00E5FF"
                strokeWidth={4.5}
                strokeOpacity={0.26}
                filter="url(#aether-edge-blur)"
              />
            )}

            {/* Base Bezier spline */}
            <path
              d={path}
              fill="none"
              stroke={baseStroke}
              strokeWidth={isSelected || isActive ? 2 : isCompleted ? 1.75 : 1.5}
              strokeLinecap="round"
            />

            {/* Animated dashed flow trail when active */}
            {isActive && (
              <path
                d={path}
                fill="none"
                stroke="#00E5FF"
                strokeWidth={2}
                strokeLinecap="round"
                className="aether-edge-flow"
              />
            )}

            {/* Streaming photon pulse orb on active or completed edges */}
            {(isActive || isCompleted) && (
              <circle
                r={isActive ? 4 : 2.75}
                fill={isActive ? '#FFFFFF' : '#34D399'}
                filter="url(#aether-photon-glow)"
              >
                <animateMotion
                  dur={`${isActive ? photonDuration : photonDuration * 1.9}s`}
                  repeatCount="indefinite"
                  path={path}
                />
              </circle>
            )}

            {/* Secondary trailing cyan halo orb on active edges */}
            {isActive && (
              <circle r={6.5} fill="#00E5FF" fillOpacity={0.32}>
                <animateMotion
                  dur={`${photonDuration}s`}
                  repeatCount="indefinite"
                  path={path}
                />
              </circle>
            )}

            {/* Conditional branch label badge */}
            {badgeLabel && (
              <g
                transform={`translate(${midX}, ${midY})`}
                className="pointer-events-auto cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectEdge(edge.id);
                }}
              >
                <rect
                  x={-28}
                  y={-10}
                  width={56}
                  height={20}
                  rx={6}
                  fill="#0B0D13"
                  stroke={
                    edge.sourcePort === 'true'
                      ? 'rgba(16, 185, 129, 0.45)'
                      : edge.sourcePort === 'false'
                        ? 'rgba(245, 158, 11, 0.45)'
                        : 'rgba(255, 255, 255, 0.14)'
                  }
                  strokeWidth={1}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={
                    edge.sourcePort === 'true'
                      ? '#34D399'
                      : edge.sourcePort === 'false'
                        ? '#FBBF24'
                        : '#CBD5E1'
                  }
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '9.5px',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                  }}
                >
                  {badgeLabel}
                </text>
              </g>
            )}

            {/* Selected edge floating delete pill */}
            {isSelected && (
              <g
                transform={`translate(${midX}, ${badgeLabel ? midY - 24 : midY})`}
                className="pointer-events-auto cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onDeleteEdge(edge.id);
                }}
              >
                <circle
                  r={10}
                  fill="#10131C"
                  stroke="#F43F5E"
                  strokeWidth={1.25}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#F43F5E"
                  style={{ fontSize: '12px', fontWeight: 700 }}
                >
                  ×
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Live Ghost Wire while dragging from a port */}
      {ghostConnection && (() => {
        const { path } = buildBezierPath(
          ghostConnection.x1,
          ghostConnection.y1,
          ghostConnection.x2,
          ghostConnection.y2
        );
        return (
          <g>
            <path
              d={path}
              fill="none"
              stroke="#00E5FF"
              strokeWidth={4}
              strokeOpacity={0.2}
              filter="url(#aether-edge-blur)"
            />
            <path
              d={path}
              fill="none"
              stroke="#00E5FF"
              strokeWidth={2}
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
            <circle cx={ghostConnection.x2} cy={ghostConnection.y2} r={4} fill="#00E5FF" />
          </g>
        );
      })()}
    </svg>
  );
});