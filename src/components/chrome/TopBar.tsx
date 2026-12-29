import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Command,
  Download,
  MonitorPlay,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  StepForward,
  Undo2,
  Upload,
} from 'lucide-react';
import { useRpaStore } from '../../store/useRpaStore';
import type { ExecutionPhase, ExecutionSpeed } from '../../types/rpa';
import { MOTION_SPRINGS } from '../canvas/motionConfig';

interface TopBarProps {
  isRunning: boolean;
  isPaused: boolean;
  phase: ExecutionPhase;
  showStage: boolean;
  onRun: () => void;
  onPause: () => void;
  onResume: () => void;
  onStep: () => void;
  onReset: () => void;
  onOpenCommandPalette: () => void;
  onToggleStage: () => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

const SPEEDS: ExecutionSpeed[] = [0.5, 1, 2, 4];

export function TopBar({
  isRunning,
  isPaused,
  phase,
  showStage,
  onRun,
  onPause,
  onResume,
  onStep,
  onReset,
  onOpenCommandPalette,
  onToggleStage,
  onNotify,
}: TopBarProps) {
  const {
    activeTemplate,
    templates,
    loadTemplate,
    execution,
    setExecutionSpeed,
    canUndo,
    canRedo,
    undo,
    redo,
    exportWorkflowJson,
    importWorkflowJson,
    nodes,
  } = useRpaStore();

  const [tplOpen, setTplOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setTplOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleExport = () => {
    const json = exportWorkflowJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTemplate.id}.rpa.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${activeTemplate.id}.rpa.json`, 'success');
  };

  const handleImportChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importWorkflowJson(text);
    if (res.ok) {
      onNotify?.(`Imported workflow from ${file.name}`, 'success');
    } else {
      onNotify?.(res.error ?? 'Failed to import workflow JSON', 'error');
    }
    e.target.value = '';
  };

  const completedCount = Object.values(execution.nodeStatuses).filter((s) => s === 'success').length;
  const elapsedSec = (execution.elapsedMs / 1000).toFixed(1);

  return (
    <header className="relative z-40 flex h-[52px] shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0B0D13] px-3.5 select-none">
      {/* Left: Brand Lockup + Executive Template Switcher */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2.5">
          {/* Geometric Dual-Aperture Diamond Logo Mark */}
          <div className="relative flex h-7 w-7 items-center justify-center rounded-lg border border-[#00E5FF]/30 bg-[#06070A] shadow-[0_0_16px_-4px_rgba(0,229,255,0.45)]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z"
                stroke="#00E5FF"
                strokeWidth="1.6"
              />
              <path
                d="M12 6.5L17.5 12L12 17.5L6.5 12L12 6.5Z"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="1"
              />
              <circle cx="12" cy="12" r="2.3" fill="#00E5FF" />
            </svg>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-[14px] font-bold tracking-[-0.03em] text-[#F4F6FA]">
                AETHER
              </span>
              <span className="font-mono-tech rounded border border-[#00E5FF]/25 bg-[#00E5FF]/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-[#00E5FF]">
                v2.4
              </span>
            </div>
            <span className="hidden text-[9.5px] tracking-wide text-[#64748B] xl:block">
              Autonomous Visual RPA Studio
            </span>
          </div>
        </div>

        <div className="h-5 w-px bg-white/[0.08]" />

        {/* Template Switcher Dropdown */}
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setTplOpen((v) => !v)}
            className="flex h-8 items-center gap-2 rounded-lg border border-white/[0.08] bg-[#10131C] px-2.5 text-left transition-colors hover:border-white/[0.16] hover:bg-[#161A26]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#00E5FF]" />
            <span className="max-w-[185px] truncate text-[12px] font-medium text-[#F4F6FA]">
              {activeTemplate.shortName}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-[#64748B] transition-transform ${
                tplOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <AnimatePresence>
            {tplOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={MOTION_SPRINGS.snappy}
                className="aether-glass-strong absolute top-10 left-0 z-50 w-[360px] overflow-hidden rounded-xl p-1.5"
              >
                <div className="px-2.5 py-1.5">
                  <div className="font-mono-tech text-[9.5px] font-semibold uppercase tracking-widest text-[#64748B]">
                    Executive Workflow Templates
                  </div>
                </div>
                <div className="space-y-1">
                  {templates.map((tpl) => {
                    const isCurrent = tpl.id === activeTemplate.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          loadTemplate(tpl.id);
                          setTplOpen(false);
                          onNotify?.(`Loaded "${tpl.shortName}"`, 'info');
                        }}
                        className={`w-full rounded-lg p-2.5 text-left transition-colors ${
                          isCurrent
                            ? 'border border-[#00E5FF]/30 bg-[#00E5FF]/8'
                            : 'border border-transparent hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-semibold text-[#F4F6FA]">
                            {tpl.name}
                          </span>
                          {isCurrent && <Check className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#9CA3AF]">
                          {tpl.description}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <span className="font-mono-tech rounded bg-white/[0.05] px-1.5 py-0.5 text-[9.5px] text-[#CBD5E1]">
                            {tpl.category}
                          </span>
                          <span className="font-mono-tech text-[9.5px] text-[#10B981]">
                            {tpl.roiBadge}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Center: Primary Execution Controls + Speed Pill */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#10131C] p-1">
          {/* Primary Run / Pause / Resume CTA */}
          {isRunning && !isPaused ? (
            <button
              type="button"
              onClick={onPause}
              className="flex h-7 items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3 text-[12px] font-semibold text-[#FBBF24] transition-all hover:bg-[#F59E0B]/25"
            >
              <Pause className="h-3.5 w-3.5 fill-current" />
              <span>Pause</span>
            </button>
          ) : isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="flex h-7 items-center gap-1.5 rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/18 px-3 text-[12px] font-semibold text-[#00E5FF] shadow-[0_0_18px_-4px_rgba(0,229,255,0.55)] transition-all hover:bg-[#00E5FF]/28"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRun}
              className="flex h-7 items-center gap-1.5 rounded-lg border border-[#00E5FF]/55 bg-[#00E5FF]/18 px-3 text-[12px] font-semibold text-[#00E5FF] shadow-[0_0_20px_-4px_rgba(0,229,255,0.55)] transition-all hover:bg-[#00E5FF]/28 hover:shadow-[0_0_24px_-2px_rgba(0,229,255,0.7)]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Run Flow</span>
            </button>
          )}

          {/* Step Button */}
          <button
            type="button"
            onClick={onStep}
            title="Step Single Node"
            className="flex h-7 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-medium text-[#CBD5E1] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
          >
            <StepForward className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Step</span>
          </button>

          {/* Reset Button */}
          <button
            type="button"
            onClick={onReset}
            title="Reset Execution State"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Speed Selector Pill */}
        <div className="hidden items-center rounded-xl border border-white/[0.08] bg-[#10131C] p-0.5 sm:flex">
          {SPEEDS.map((spd) => {
            const active = execution.speed === spd;
            return (
              <button
                key={spd}
                type="button"
                onClick={() => setExecutionSpeed(spd)}
                className={`font-mono-tech tabular-nums relative h-7 rounded-lg px-2 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#00E5FF]' : 'text-[#64748B] hover:text-[#CBD5E1]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="aether-speed-pill"
                    transition={MOTION_SPRINGS.snappy}
                    className="absolute inset-0 rounded-lg border border-[#00E5FF]/30 bg-[#00E5FF]/12"
                  />
                )}
                <span className="relative z-10">{spd}×</span>
              </button>
            );
          })}
        </div>

        {/* Mini Live Telemetry Readout */}
        <div className="hidden items-center gap-2 rounded-lg border border-white/[0.06] bg-[#06070A]/70 px-2.5 py-1 lg:flex">
          <span className="font-mono-tech tabular-nums text-[10.5px] text-[#9CA3AF]">
            STEPS{' '}
            <strong className="text-[#F4F6FA]">
              {completedCount}/{nodes.length}
            </strong>
          </span>
          <span className="h-3 w-px bg-white/[0.08]" />
          <span className="font-mono-tech tabular-nums text-[10.5px] text-[#9CA3AF]">
            {phase === 'running' ? (
              <span className="text-[#00E5FF]">{elapsedSec}s</span>
            ) : (
              `${elapsedSec}s`
            )}
          </span>
        </div>
      </div>

      {/* Right: Undo/Redo, Import/Export, Command Palette, Toggle Stage */}
      <div className="flex items-center gap-1.5">
        <div className="hidden items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#10131C] p-0.5 xl:flex">
          <button
            type="button"
            disabled={!canUndo}
            onClick={undo}
            title="Undo (⌘Z)"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={redo}
            title="Redo (⇧⌘Z)"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.rpa.json"
          className="hidden"
          onChange={handleImportChange}
        />

        <div className="hidden items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#10131C] p-0.5 md:flex">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import .rpa.json"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExport}
            title="Export .rpa.json"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          title="Command Palette (⌘K)"
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#10131C] px-2.5 text-[11px] font-medium text-[#9CA3AF] transition-colors hover:border-white/[0.16] hover:text-[#F4F6FA]"
        >
          <Command className="h-3 w-3" />
          <span className="font-mono-tech text-[10.5px]">K</span>
        </button>

        <button
          type="button"
          onClick={onToggleStage}
          title={showStage ? 'Hide Live Bot Stage' : 'Show Live Bot Stage'}
          className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition-colors ${
            showStage
              ? 'border-[#00E5FF]/35 bg-[#00E5FF]/12 text-[#00E5FF]'
              : 'border-white/[0.08] bg-[#10131C] text-[#9CA3AF] hover:border-white/[0.16] hover:text-[#F4F6FA]'
          }`}
        >
          <MonitorPlay className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Live Stage</span>
        </button>
      </div>
    </header>
  );
}