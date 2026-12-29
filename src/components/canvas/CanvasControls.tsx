import { LayoutGrid, Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react';

interface CanvasControlsProps {
  zoom: number;
  showMinimap: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitView: () => void;
  onAutoLayout: () => void;
  onToggleMinimap: () => void;
}

export function CanvasControls({
  zoom,
  showMinimap,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitView,
  onAutoLayout,
  onToggleMinimap,
}: CanvasControlsProps) {
  const zoomPercent = Math.round(zoom * 100);

  return (
    <div
      className="aether-glass flex items-center gap-0.5 rounded-xl p-1 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onZoomOut}
        title="Zoom Out"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onResetZoom}
        title="Reset Zoom to 100%"
        className="font-mono-tech tabular-nums flex h-7 min-w-[46px] items-center justify-center rounded-lg px-1.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
      >
        {zoomPercent}%
      </button>

      <button
        type="button"
        onClick={onZoomIn}
        title="Zoom In"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>

      <div className="mx-1 h-4 w-px bg-white/[0.08]" />

      <button
        type="button"
        onClick={onFitView}
        title="Fit Workflow to View"
        className="flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
      >
        <Maximize2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Fit</span>
      </button>

      <button
        type="button"
        onClick={onAutoLayout}
        title="Auto-Layout DAG"
        className="flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-[#9CA3AF] transition-colors hover:bg-white/[0.06] hover:text-[#00E5FF]"
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Layout</span>
      </button>

      <div className="mx-1 h-4 w-px bg-white/[0.08]" />

      <button
        type="button"
        onClick={onToggleMinimap}
        title="Toggle Minimap"
        className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
          showMinimap
            ? 'bg-[#00E5FF]/12 text-[#00E5FF]'
            : 'text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F4F6FA]'
        }`}
      >
        <MapIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}