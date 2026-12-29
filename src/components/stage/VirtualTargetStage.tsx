import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Download,
  FileJson,
  Lock,
  MonitorPlay,
  Table2,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useRpaStore } from '../../store/useRpaStore';
import {
  exportExtractedRecordsToCsv,
  exportExtractedRecordsToJson,
} from '../../engine/rpaRunner';
import type { VirtualViewportState } from '../../engine/stageTargets';
import type { LogLevel } from '../../types/rpa';
import { BotCursorOverlay } from './BotCursorOverlay';
import { TargetAppViews } from './TargetAppViews';

export interface VirtualTargetStageProps {
  className?: string;
}

type StageTab = 'viewport' | 'data' | 'console';

const LOG_LEVEL_STYLE: Record<LogLevel, { badge: string; color: string; bg: string }> = {
  info: { badge: 'INFO', color: '#9CA3AF', bg: 'rgba(156, 163, 175, 0.12)' },
  action: { badge: 'ACT', color: '#60A5FA', bg: 'rgba(59, 130, 246, 0.14)' },
  success: { badge: 'OK', color: '#34D399', bg: 'rgba(16, 185, 129, 0.14)' },
  warn: { badge: 'WARN', color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.14)' },
  error: { badge: 'ERR', color: '#FB7185', bg: 'rgba(244, 63, 94, 0.14)' },
  ai: { badge: 'AI', color: '#00E5FF', bg: 'rgba(0, 229, 255, 0.14)' },
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const ms = String(d.getMilliseconds()).padStart(3, '0').slice(0, 2);
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function VirtualTargetStage({ className = '' }: VirtualTargetStageProps) {
  const { targetApp, execution, workflowName, clearLogs } = useRpaStore();
  const [activeTab, setActiveTab] = useState<StageTab>('viewport');
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const viewportState = execution.virtualViewportState as VirtualViewportState;
  const isRunning = execution.phase === 'running';
  const isPaused = execution.phase === 'paused';
  const isCompleted = execution.phase === 'completed';

  // Auto-scroll console when new logs stream in
  useEffect(() => {
    if (activeTab === 'console') {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [execution.logs.length, activeTab]);

  const statusColor = isRunning
    ? '#00E5FF'
    : isPaused
      ? '#F59E0B'
      : isCompleted
        ? '#10B981'
        : '#64748B';

  const statusLabel = isRunning
    ? 'EXECUTING'
    : isPaused
      ? 'PAUSED'
      : isCompleted
        ? 'COMPLETED'
        : 'STANDBY';

  const tabs: Array<{ id: StageTab; label: string; icon: typeof MonitorPlay; count?: number }> = [
    { id: 'viewport', label: 'Live Viewport', icon: MonitorPlay },
    {
      id: 'data',
      label: 'Extracted Data',
      icon: Table2,
      count: execution.extractedRecords.length,
    },
    {
      id: 'console',
      label: 'Console',
      icon: Terminal,
      count: execution.logs.length,
    },
  ];

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0D13] ${className}`}
      style={{ boxShadow: 'var(--shadow-panel)' }}
    >
      {/* Top Stage Header + Live Status Beacon */}
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#10131C]/80 px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="relative flex h-2.5 w-2.5 items-center justify-center">
            {isRunning && (
              <span
                className="aether-beacon absolute inset-0 rounded-full"
                style={{ backgroundColor: statusColor }}
              />
            )}
            <span
              className="relative h-2 w-2 rounded-full"
              style={{
                backgroundColor: statusColor,
                boxShadow: isRunning ? `0 0 8px ${statusColor}` : 'none',
              }}
            />
          </div>
          <span className="font-display text-[11px] font-semibold tracking-tight text-[#F4F6FA]">
            VIRTUAL BOT STAGE
          </span>
          <span
            className="font-mono-tech rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wider"
            style={{
              backgroundColor: `${statusColor}1A`,
              color: statusColor,
            }}
          >
            {statusLabel}
          </span>
        </div>

        <div className="font-mono-tech flex items-center gap-2 text-[10px] text-[#9CA3AF]">
          {execution.totalSteps > 0 && (
            <span className="tabular-nums">
              {execution.stepCount}/{execution.totalSteps} steps
            </span>
          )}
          <span className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[9px] text-[#CBD5E1]">
            {execution.speed}×
          </span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative min-h-[248px] flex-1 overflow-hidden">
        {activeTab === 'viewport' && (
          <div className="flex h-full flex-col">
            {/* Simulated macOS / Enterprise Browser Chrome */}
            <div className="relative flex items-center gap-2 border-b border-white/[0.06] bg-[#10131C] px-2.5 py-1.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F43F5E]/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]/70" />
              </div>

              <div className="font-mono-tech flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-white/[0.07] bg-[#06070A] px-2 py-0.5 text-[10px] text-[#9CA3AF]">
                <Lock className="h-2.5 w-2.5 shrink-0 text-[#10B981]" />
                <span className="truncate">{execution.virtualViewportUrl}</span>
              </div>

              {/* Loading progress bar */}
              {viewportState.isLoading && (
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.4 }}
                  className="absolute bottom-0 left-0 right-0 h-[1.5px] origin-left bg-[#00E5FF]"
                />
              )}
            </div>

            {/* Live Target Application + Bot Cursor Motion Overlay */}
            <div className="relative flex-1 overflow-hidden">
              <TargetAppViews targetApp={targetApp} state={viewportState} />
              <BotCursorOverlay
                cursor={execution.botCursor}
                speed={execution.speed}
                isActive={isRunning || isPaused}
                scanningArea={viewportState.scanningArea}
                floatingChips={viewportState.floatingChips}
              />
            </div>
          </div>
        )}

        {activeTab === 'data' && (
          <div className="flex h-full flex-col bg-[#080A0F]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-1.5">
              <span className="font-mono-tech text-[10px] text-[#9CA3AF]">
                {execution.extractedRecords.length} structured records
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    exportExtractedRecordsToCsv(execution.extractedRecords, workflowName)
                  }
                  disabled={execution.extractedRecords.length === 0}
                  className="font-mono-tech inline-flex cursor-pointer items-center gap-1 rounded border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[9.5px] text-[#CBD5E1] transition-colors hover:border-[#00E5FF]/40 hover:text-[#00E5FF] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Download className="h-2.5 w-2.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportExtractedRecordsToJson(execution.extractedRecords, workflowName)
                  }
                  disabled={execution.extractedRecords.length === 0}
                  className="font-mono-tech inline-flex cursor-pointer items-center gap-1 rounded border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[9.5px] text-[#CBD5E1] transition-colors hover:border-[#00E5FF]/40 hover:text-[#00E5FF] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FileJson className="h-2.5 w-2.5" />
                  JSON
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-2">
              {execution.extractedRecords.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                  <Table2 className="mb-2 h-5 w-5 text-[#64748B]" />
                  <div className="text-[11px] font-medium text-[#9CA3AF]">
                    No extracted records yet
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#64748B]">
                    Run the workflow to capture live structured rows.
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {execution.extractedRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-lg border border-white/[0.07] bg-[#10131C]/80 p-2"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-[9.5px] font-semibold text-[#00E5FF]">
                          {rec.source}
                        </span>
                        <div className="font-mono-tech flex items-center gap-1.5 text-[9px]">
                          {rec.confidence !== undefined && (
                            <span className="text-[#9CA3AF] tabular-nums">
                              {(rec.confidence * 100).toFixed(1)}%
                            </span>
                          )}
                          {rec.status && (
                            <span
                              className="rounded px-1 py-0.5 text-[8px] uppercase"
                              style={{
                                backgroundColor:
                                  rec.status === 'flagged'
                                    ? 'rgba(244, 63, 94, 0.16)'
                                    : 'rgba(16, 185, 129, 0.15)',
                                color:
                                  rec.status === 'flagged' ? '#FDA4AF' : '#6EE7B7',
                              }}
                            >
                              {rec.status}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="font-mono-tech grid grid-cols-2 gap-x-3 gap-y-0.5 text-[9.5px]">
                        {Object.entries(rec.fields).map(([k, v]) => (
                          <div key={k} className="flex items-baseline justify-between gap-1 truncate">
                            <span className="text-[#64748B]">{k}:</span>
                            <span className="truncate text-[#E2E8F0] tabular-nums">
                              {typeof v === 'number' ? v.toLocaleString() : String(v)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'console' && (
          <div className="flex h-full flex-col bg-[#06070A]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-1.5">
              <span className="font-mono-tech text-[10px] text-[#9CA3AF]">
                {execution.logs.length} telemetry events
              </span>
              <button
                type="button"
                onClick={clearLogs}
                disabled={execution.logs.length === 0}
                className="font-mono-tech inline-flex cursor-pointer items-center gap-1 rounded border border-white/[0.08] px-1.5 py-0.5 text-[9px] text-[#9CA3AF] hover:border-white/20 hover:text-[#F4F6FA] disabled:opacity-40"
              >
                <Trash2 className="h-2.5 w-2.5" />
                Clear
              </button>
            </div>

            <div className="font-mono-tech flex-1 space-y-1 overflow-auto p-2.5 text-[10px]">
              {execution.logs.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center font-sans">
                  <Terminal className="mb-2 h-5 w-5 text-[#64748B]" />
                  <div className="text-[11px] font-medium text-[#9CA3AF]">
                    Execution console idle
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#64748B]">
                    Press Run Flow or Step to stream live bot telemetry.
                  </div>
                </div>
              ) : (
                execution.logs.map((log) => {
                  const style = LOG_LEVEL_STYLE[log.level];
                  return (
                    <div
                      key={log.id}
                      className="flex items-start gap-1.5 rounded px-1.5 py-1 hover:bg-white/[0.025]"
                    >
                      <span className="shrink-0 text-[9px] text-[#64748B] tabular-nums">
                        {formatTime(log.timestamp)}
                      </span>
                      <span
                        className="shrink-0 rounded px-1 py-0.5 text-[8px] font-semibold"
                        style={{ backgroundColor: style.bg, color: style.color }}
                      >
                        {style.badge}
                      </span>
                      <div className="min-w-0 flex-1 leading-snug">
                        <span className="text-[#E2E8F0]">{log.message}</span>
                        {log.detail && (
                          <div className="mt-0.5 text-[9px] text-[#64748B]">{log.detail}</div>
                        )}
                      </div>
                      {log.durationMs !== undefined && (
                        <span className="shrink-0 text-[9px] text-[#64748B] tabular-nums">
                          {log.durationMs}ms
                        </span>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={logEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tab Switcher with Shared-Element Spring Pill */}
      <div className="flex items-center gap-1 border-t border-white/[0.07] bg-[#10131C]/90 p-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[10.5px] font-medium transition-colors"
              style={{ color: selected ? '#F4F6FA' : '#9CA3AF' }}
            >
              {selected && (
                <motion.span
                  layoutId="aether-stage-tab-pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 34, mass: 0.7 }}
                  className="absolute inset-0 rounded-md border border-white/[0.1] bg-[#161A26]"
                />
              )}
              <Icon
                className="relative z-10 h-3 w-3"
                style={{ color: selected ? '#00E5FF' : '#64748B' }}
              />
              <span className="relative z-10 truncate">{tab.label}</span>
              {tab.count !== undefined && tab.count > 0 && (
                <span className="font-mono-tech relative z-10 rounded-full bg-[#00E5FF]/15 px-1.5 py-0.2 text-[9px] text-[#7DF3FF] tabular-nums">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}