import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RpaCanvas } from './components/canvas/RpaCanvas';
import { MOTION_SPRINGS } from './components/canvas/motionConfig';
import { CommandPalette } from './components/chrome/CommandPalette';
import { InspectorPanel } from './components/chrome/InspectorPanel';
import { NodePalette } from './components/chrome/NodePalette';
import { TopBar } from './components/chrome/TopBar';
import { VirtualTargetStage } from './components/stage/VirtualTargetStage';
import { useRpaRunner } from './engine/useRpaRunner';
import { RpaProvider, useRpaStore } from './store/useRpaStore';

interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function StudioWorkspace() {
  const {
    execution,
    selectedNodeId,
    selectedEdgeId,
    deleteNode,
    deleteEdge,
    undo,
    redo,
  } = useRpaStore();

  const {
    run,
    pause,
    resume,
    step,
    reset,
    isRunning,
    isPaused,
    phase,
  } = useRpaRunner();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [showStage, setShowStage] = useState(true);
  const [fitSignal, setFitSignal] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 2600);
  }, []);

  const handleRunOrPause = useCallback(() => {
    if (isRunning && !isPaused) {
      pause();
    } else if (isPaused) {
      resume();
    } else {
      run();
    }
  }, [isRunning, isPaused, pause, resume, run]);

  const handleFitView = useCallback(() => {
    setFitSignal((n) => n + 1);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    let spacePanUsed = false;
    let spaceDown = false;

    const onPointerDown = () => {
      if (spaceDown) spacePanUsed = true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      // ⌘K / Ctrl+K → Command Palette
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        return;
      }

      if (cmdOpen) return;

      // ⌘Z / ⇧⌘Z → Undo / Redo
      if (mod && e.key.toLowerCase() === 'z' && !isEditableTarget(e.target)) {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (isEditableTarget(e.target)) return;

      // Delete / Backspace → Remove selected node or edge
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeId) {
          e.preventDefault();
          deleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          e.preventDefault();
          deleteEdge(selectedEdgeId);
        }
        return;
      }

      // Track Space press (allow Space+Drag panning without toggling execution)
      if (e.code === 'Space' && !e.shiftKey && !mod) {
        e.preventDefault();
        if (!e.repeat) {
          spaceDown = true;
          spacePanUsed = false;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spaceDown) {
        const shouldToggle = !spacePanUsed && !cmdOpen && !isEditableTarget(e.target);
        spaceDown = false;
        spacePanUsed = false;
        if (shouldToggle) {
          handleRunOrPause();
        }
      }
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [cmdOpen, selectedNodeId, selectedEdgeId, deleteNode, deleteEdge, undo, redo, handleRunOrPause]);

  return (
    <div
      style={{ '--exec-speed': execution.speed } as CSSProperties}
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#06070A] text-[#F4F6FA]"
    >
      {/* Top Executive Command Bar */}
      <TopBar
        isRunning={isRunning}
        isPaused={isPaused}
        phase={phase}
        showStage={showStage}
        onRun={run}
        onPause={pause}
        onResume={resume}
        onStep={step}
        onReset={reset}
        onOpenCommandPalette={() => setCmdOpen(true)}
        onToggleStage={() => setShowStage((v) => !v)}
        onNotify={notify}
      />

      {/* Main 3-Column Spatial Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left: Collapsible Node Palette */}
        <NodePalette />

        {/* Center: 60fps Infinite Spatial DAG Canvas */}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          <RpaCanvas fitSignal={fitSignal} />
        </main>

        {/* Right: Executive Deck (Live Virtual Bot Stage + Inspector / Telemetry) */}
        <aside className="flex h-full w-[450px] shrink-0 flex-col border-l border-white/[0.08] bg-[#0B0D13] xl:w-[490px] 2xl:w-[530px]">
          {showStage && (
            <div className="min-h-0 flex-[1.22] overflow-hidden border-b border-white/[0.08]">
              <VirtualTargetStage className="h-full w-full" />
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-hidden">
            <InspectorPanel />
          </div>
        </aside>
      </div>

      {/* Linear-grade ⌘K Command Palette */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        isRunning={isRunning && !isPaused}
        onRunOrPause={handleRunOrPause}
        onStep={step}
        onReset={reset}
        onFitView={handleFitView}
        onToggleStage={() => setShowStage((v) => !v)}
      />

      {/* Subtle Glass Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={MOTION_SPRINGS.snappy}
            className="aether-glass-strong pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl px-3.5 py-2 text-[12px] font-medium"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                toast.tone === 'success'
                  ? 'bg-[#10B981]'
                  : toast.tone === 'error'
                    ? 'bg-[#F43F5E]'
                    : 'bg-[#00E5FF]'
              }`}
            />
            <span className="text-[#F4F6FA]">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <RpaProvider>
      <StudioWorkspace />
    </RpaProvider>
  );
}