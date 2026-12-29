import { memo, type PointerEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Copy,
  Loader2,
  PauseCircle,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { getNodeDefinition } from '../../data/nodeCatalog';
import type { NodeExecutionStatus, NodePortType, RpaNode } from '../../types/rpa';
import { getNodeConfigPreview, NODE_HEIGHT, NODE_WIDTH } from './geometry';
import { MOTION_SPRINGS } from './motionConfig';
import { CATEGORY_STYLES, getNodeIcon } from './nodeIconMap';

interface RpaNodeCardProps {
  node: RpaNode;
  selected: boolean;
  status: NodeExecutionStatus;
  durationMs?: number;
  hasBreakpoint: boolean;
  isConnectingTarget: boolean;
  onPointerDownNode: (e: PointerEvent<HTMLDivElement>, nodeId: string) => void;
  onStartConnection: (
    e: PointerEvent<HTMLButtonElement>,
    nodeId: string,
    portType: Exclude<NodePortType, 'in'>
  ) => void;
  onCompleteConnection: (nodeId: string) => void;
  onToggleBreakpoint: (nodeId: string) => void;
  onDuplicate: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}

const STATUS_META: Record<
  NodeExecutionStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  idle: {
    label: 'IDLE',
    color: '#64748B',
    bg: 'rgba(255, 255, 255, 0.03)',
    border: 'rgba(255, 255, 255, 0.07)',
  },
  queued: {
    label: 'QUEUED',
    color: '#9CA3AF',
    bg: 'rgba(255, 255, 255, 0.05)',
    border: 'rgba(255, 255, 255, 0.1)',
  },
  running: {
    label: 'RUNNING',
    color: '#00E5FF',
    bg: 'rgba(0, 229, 255, 0.12)',
    border: 'rgba(0, 229, 255, 0.32)',
  },
  success: {
    label: 'VERIFIED',
    color: '#10B981',
    bg: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(16, 185, 129, 0.3)',
  },
  error: {
    label: 'ERROR',
    color: '#F43F5E',
    bg: 'rgba(244, 63, 94, 0.12)',
    border: 'rgba(244, 63, 94, 0.35)',
  },
  paused: {
    label: 'BREAKPOINT',
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.35)',
  },
  skipped: {
    label: 'SKIPPED',
    color: '#64748B',
    bg: 'rgba(100, 116, 139, 0.1)',
    border: 'rgba(100, 116, 139, 0.22)',
  },
};

export const RpaNodeCard = memo(function RpaNodeCard({
  node,
  selected,
  status,
  durationMs,
  hasBreakpoint,
  isConnectingTarget,
  onPointerDownNode,
  onStartConnection,
  onCompleteConnection,
  onToggleBreakpoint,
  onDuplicate,
  onDelete,
}: RpaNodeCardProps) {
  const def = getNodeDefinition(node.type);
  const catStyle = CATEGORY_STYLES[node.category];
  const Icon = getNodeIcon(def?.icon);
  const statusInfo = STATUS_META[status] ?? STATUS_META.idle;
  const previewText = getNodeConfigPreview(node);

  const hasInputPort = def ? def.ports.some((p) => p.type === 'in') : node.category !== 'trigger';
  const outputPorts = def
    ? def.ports.filter((p): p is { id: string; type: Exclude<NodePortType, 'in'>; label?: string } => p.type !== 'in')
    : [{ id: 'out', type: 'out' as const }];

  const isRunning = status === 'running';
  const isSuccess = status === 'success';
  const isError = status === 'error';
  const isPaused = status === 'paused';
  const isSkipped = status === 'skipped';

  return (
    <div
      style={{
        transform: `translate3d(${node.position.x}px, ${node.position.y}px, 0)`,
        width: NODE_WIDTH,
        minHeight: NODE_HEIGHT,
      }}
      className="group absolute top-0 left-0 select-none will-change-transform"
      onPointerDown={(e) => onPointerDownNode(e, node.id)}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: isSkipped ? 0.52 : 1, scale: 1 }}
        transition={MOTION_SPRINGS.magnetic}
        className="relative h-full w-full"
      >
      {/* Floating quick actions on hover / selection */}
      <div
        className={`pointer-events-auto absolute -top-7 right-1 flex items-center gap-1 transition-opacity duration-150 ${
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onDuplicate(node.id)}
          title="Duplicate Node"
          className="flex h-5 w-5 items-center justify-center rounded-md border border-white/10 bg-[#10131C]/95 text-[#9CA3AF] hover:border-white/20 hover:text-[#F4F6FA]"
        >
          <Copy className="h-2.5 w-2.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(node.id)}
          title="Delete Node"
          className="flex h-5 w-5 items-center justify-center rounded-md border border-white/10 bg-[#10131C]/95 text-[#9CA3AF] hover:border-[#F43F5E]/40 hover:text-[#F43F5E]"
        >
          <Trash2 className="h-2.5 w-2.5" />
        </button>
      </div>

      {/* Main Card Surface */}
      <div
        className={`relative flex h-full w-full flex-col justify-between rounded-[12px] bg-[#10131C] transition-shadow duration-200 ${
          isRunning ? 'aether-orbital-ring' : ''
        }`}
        style={{
          border: isRunning
            ? '1px solid rgba(0, 229, 255, 0.55)'
            : isError
              ? '1px solid rgba(244, 63, 94, 0.55)'
              : isPaused
                ? '1px solid rgba(245, 158, 11, 0.55)'
                : isSuccess
                  ? '1px solid rgba(16, 185, 129, 0.42)'
                  : selected
                    ? '1px solid rgba(255, 255, 255, 0.28)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: isRunning
            ? 'var(--shadow-node-active)'
            : selected
              ? '0 0 0 1px rgba(0, 229, 255, 0.35), 0 16px 34px -10px rgba(0, 0, 0, 0.78), inset 0 1px 0 0 rgba(255, 255, 255, 0.09)'
              : 'var(--shadow-node)',
        }}
      >
        {/* Top Semantic Accent Hairline */}
        <div
          className="h-[2px] w-full rounded-t-[11px]"
          style={{
            background: isRunning
              ? 'linear-gradient(90deg, transparent, #00E5FF, transparent)'
              : isSuccess
                ? 'linear-gradient(90deg, rgba(16,185,129,0.2), #10B981, rgba(16,185,129,0.2))'
                : `linear-gradient(90deg, ${catStyle.hex}22, ${catStyle.hex}BB, ${catStyle.hex}22)`,
          }}
        />

        {/* Header Row */}
        <div className="flex items-start gap-2.5 px-3 pt-2.5 pb-1.5">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: catStyle.soft,
              border: `1px solid ${catStyle.border}`,
              color: catStyle.hex,
            }}
          >
            <Icon className="h-3.5 w-3.5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[13px] font-semibold leading-tight text-[#F4F6FA]">
                {node.label}
              </span>
              {/* Breakpoint Toggle Dot */}
              <button
                type="button"
                title={hasBreakpoint ? 'Remove Breakpoint' : 'Set Breakpoint'}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleBreakpoint(node.id);
                }}
                className={`relative flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-all ${
                  hasBreakpoint
                    ? 'bg-[#F43F5E]/20 ring-1 ring-[#F43F5E]/60'
                    : 'opacity-35 hover:bg-white/[0.06] hover:opacity-100'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full transition-transform ${
                    hasBreakpoint
                      ? 'scale-100 bg-[#F43F5E] shadow-[0_0_8px_#F43F5E]'
                      : 'scale-75 bg-[#64748B] group-hover:scale-90'
                  }`}
                />
              </button>
            </div>

            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className="font-mono-tech text-[9px] font-semibold uppercase tracking-wider"
                style={{ color: catStyle.badgeText }}
              >
                {catStyle.shortLabel}
              </span>
              {node.subtitle && (
                <>
                  <span className="text-[9px] text-[#64748B]">•</span>
                  <span className="truncate text-[10px] text-[#9CA3AF]">{node.subtitle}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Config Preview Bar */}
        <div className="px-3 pb-2">
          <div className="font-mono-tech truncate rounded-md border border-white/[0.05] bg-[#06070A]/70 px-2 py-1 text-[10.5px] text-[#CBD5E1]">
            {previewText}
          </div>
        </div>

        {/* Footer Status & Latency Strip */}
        <div className="flex items-center justify-between border-t border-white/[0.05] px-3 py-1.5">
          <div
            className="flex items-center gap-1.5 rounded-full px-2 py-0.5"
            style={{
              backgroundColor: statusInfo.bg,
              border: `1px solid ${statusInfo.border}`,
            }}
          >
            {isRunning ? (
              <Loader2 className="h-2.5 w-2.5 animate-spin text-[#00E5FF]" />
            ) : isSuccess ? (
              <CheckCircle2 className="h-2.5 w-2.5 text-[#10B981]" />
            ) : isError ? (
              <AlertTriangle className="h-2.5 w-2.5 text-[#F43F5E]" />
            ) : isPaused ? (
              <PauseCircle className="h-2.5 w-2.5 text-[#F59E0B]" />
            ) : isSkipped ? (
              <SkipForward className="h-2.5 w-2.5 text-[#64748B]" />
            ) : (
              <Circle className="h-2 w-2 text-[#64748B]" />
            )}
            <span
              className="font-mono-tech text-[9px] font-semibold tracking-wider"
              style={{ color: statusInfo.color }}
            >
              {statusInfo.label}
            </span>
          </div>

          <span className="font-mono-tech tabular-nums text-[10px] text-[#64748B]">
            {durationMs !== undefined ? (
              <span className="text-[#CBD5E1]">{durationMs}ms</span>
            ) : (
              `~${def?.estimatedDurationMs ?? 600}ms`
            )}
          </span>
        </div>

        {/* Input Port (Left) */}
        {hasInputPort && (
          <button
            type="button"
            title="Input Port"
            data-port-in={node.id}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => {
              e.stopPropagation();
              onCompleteConnection(node.id);
            }}
            style={{ top: '50%' }}
            className={`absolute -left-[6px] -translate-y-1/2 flex h-3 w-3 items-center justify-center rounded-full border-2 border-[#06070A] transition-transform duration-150 hover:scale-135 ${
              isConnectingTarget
                ? 'scale-140 bg-[#00E5FF] shadow-[0_0_12px_#00E5FF]'
                : 'bg-[#64748B] hover:bg-[#00E5FF]'
            }`}
          />
        )}

        {/* Output Ports (Right) */}
        {outputPorts.map((port) => {
          const isTrue = port.type === 'true';
          const isFalse = port.type === 'false';
          const topPercent = isTrue ? '34%' : isFalse ? '68%' : '50%';
          const portColor = isTrue ? '#10B981' : isFalse ? '#F59E0B' : catStyle.hex;

          return (
            <div
              key={port.id}
              style={{ top: topPercent }}
              className="absolute -right-[6px] -translate-y-1/2 flex items-center"
            >
              {(isTrue || isFalse) && (
                <span
                  className="font-mono-tech pointer-events-none mr-2 text-[8.5px] font-bold uppercase tracking-wider"
                  style={{ color: portColor }}
                >
                  {isTrue ? 'T' : 'F'}
                </span>
              )}
              <button
                type="button"
                title={`Drag from ${port.label ?? port.type} port to connect`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartConnection(e, node.id, port.type);
                }}
                style={{ backgroundColor: portColor }}
                className="h-3 w-3 cursor-crosshair rounded-full border-2 border-[#06070A] transition-transform duration-150 hover:scale-135 hover:shadow-[0_0_10px_rgba(0,229,255,0.75)]"
              />
            </div>
          );
        })}
      </div>
      </motion.div>
    </div>
  );
});