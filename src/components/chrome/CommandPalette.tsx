import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Download,
  LayoutGrid,
  Maximize2,
  MonitorPlay,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  StepForward,
} from 'lucide-react';
import { NODE_CATALOG } from '../../data/nodeCatalog';
import { useRpaStore } from '../../store/useRpaStore';
import { MOTION_SPRINGS } from '../canvas/motionConfig';
import { CATEGORY_STYLES } from '../canvas/nodeIconMap';

interface CommandItem {
  id: string;
  group: 'Execution' | 'Templates' | 'Canvas' | 'Add Node';
  label: string;
  hint?: string;
  accent?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  isRunning: boolean;
  onRunOrPause: () => void;
  onStep: () => void;
  onReset: () => void;
  onFitView: () => void;
  onToggleStage: () => void;
}

export function CommandPalette({
  open,
  onClose,
  isRunning,
  onRunOrPause,
  onStep,
  onReset,
  onFitView,
  onToggleStage,
}: CommandPaletteProps) {
  const { templates, loadTemplate, autoLayout, exportWorkflowJson, activeTemplate, addNode } =
    useRpaStore();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const execItems: CommandItem[] = [
      {
        id: 'exec-run',
        group: 'Execution',
        label: isRunning ? 'Pause Workflow Execution' : 'Run Autonomous Workflow',
        hint: 'Space',
        accent: '#00E5FF',
        run: onRunOrPause,
      },
      {
        id: 'exec-step',
        group: 'Execution',
        label: 'Step Next Node',
        hint: 'Single step',
        accent: '#00E5FF',
        run: onStep,
      },
      {
        id: 'exec-reset',
        group: 'Execution',
        label: 'Reset Execution Telemetry & State',
        run: onReset,
      },
    ];

    const tplItems: CommandItem[] = templates.map((tpl) => ({
      id: `tpl-${tpl.id}`,
      group: 'Templates',
      label: `Load Template: ${tpl.name}`,
      hint: tpl.roiBadge,
      accent: '#10B981',
      run: () => loadTemplate(tpl.id),
    }));

    const canvasItems: CommandItem[] = [
      {
        id: 'canvas-layout',
        group: 'Canvas',
        label: 'Auto-Layout DAG Graph',
        hint: 'Topological',
        run: () => {
          autoLayout();
          requestAnimationFrame(onFitView);
        },
      },
      {
        id: 'canvas-fit',
        group: 'Canvas',
        label: 'Fit Workflow to Viewport',
        run: onFitView,
      },
      {
        id: 'canvas-stage',
        group: 'Canvas',
        label: 'Toggle Live Virtual Bot Stage',
        run: onToggleStage,
      },
      {
        id: 'canvas-export',
        group: 'Canvas',
        label: 'Export Workflow (.rpa.json)',
        run: () => {
          const json = exportWorkflowJson();
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${activeTemplate.id}.rpa.json`;
          a.click();
          URL.revokeObjectURL(url);
        },
      },
    ];

    const nodeItems: CommandItem[] = NODE_CATALOG.map((def) => ({
      id: `add-${def.type}`,
      group: 'Add Node',
      label: `Add Node: ${def.label}`,
      hint: def.category.toUpperCase(),
      accent: CATEGORY_STYLES[def.category].hex,
      run: () => addNode(def.type),
    }));

    return [...execItems, ...tplItems, ...canvasItems, ...nodeItems];
  }, [
    isRunning,
    onRunOrPause,
    onStep,
    onReset,
    templates,
    loadTemplate,
    autoLayout,
    onFitView,
    onToggleStage,
    exportWorkflowJson,
    activeTemplate.id,
    addNode,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, activeIndex, onClose]);

  const renderGroupIcon = (group: CommandItem['group']) => {
    switch (group) {
      case 'Execution':
        return <Play className="h-3.5 w-3.5 text-[#00E5FF]" />;
      case 'Templates':
        return <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />;
      case 'Canvas':
        return <LayoutGrid className="h-3.5 w-3.5 text-[#3B82F6]" />;
      case 'Add Node':
        return <Plus className="h-3.5 w-3.5 text-[#F59E0B]" />;
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 pt-[12vh] backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={MOTION_SPRINGS.snappy}
            onClick={(e) => e.stopPropagation()}
            className="aether-glass-strong w-full max-w-[560px] overflow-hidden rounded-2xl"
          >
            {/* Search Input */}
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3">
              <Search className="h-4 w-4 text-[#00E5FF]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command, template, or node to insert..."
                className="flex-1 bg-transparent text-[13.5px] text-[#F4F6FA] placeholder-[#64748B] outline-none"
              />
              <span className="font-mono-tech rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#64748B]">
                ESC
              </span>
            </div>

            {/* Command List */}
            <div className="max-h-[380px] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-[12px] text-[#64748B]">
                  No matching commands for &ldquo;{query}&rdquo;
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const selected = idx === activeIndex;
                  const showGroupHeader =
                    idx === 0 || filtered[idx - 1].group !== item.group;

                  return (
                    <div key={item.id}>
                      {showGroupHeader && (
                        <div className="font-mono-tech px-2.5 pt-2 pb-1 text-[9.5px] font-semibold uppercase tracking-widest text-[#64748B]">
                          {item.group}
                        </div>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          item.run();
                          onClose();
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'bg-[#00E5FF]/12 text-[#F4F6FA]'
                            : 'text-[#CBD5E1] hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {item.id === 'exec-step' ? (
                            <StepForward className="h-3.5 w-3.5 text-[#00E5FF]" />
                          ) : item.id === 'exec-reset' ? (
                            <RotateCcw className="h-3.5 w-3.5 text-[#9CA3AF]" />
                          ) : item.id === 'canvas-fit' ? (
                            <Maximize2 className="h-3.5 w-3.5 text-[#3B82F6]" />
                          ) : item.id === 'canvas-stage' ? (
                            <MonitorPlay className="h-3.5 w-3.5 text-[#00E5FF]" />
                          ) : item.id === 'canvas-export' ? (
                            <Download className="h-3.5 w-3.5 text-[#10B981]" />
                          ) : (
                            renderGroupIcon(item.group)
                          )}
                          <span className="truncate text-[12.5px] font-medium">
                            {item.label}
                          </span>
                        </div>
                        {item.hint && (
                          <span
                            className="font-mono-tech ml-2 shrink-0 rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px]"
                            style={{ color: item.accent ?? '#9CA3AF' }}
                          >
                            {item.hint}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}