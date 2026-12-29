import { useMemo, useState, type DragEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import { NODE_CATALOG, NODE_CATEGORY_META } from '../../data/nodeCatalog';
import { useRpaStore } from '../../store/useRpaStore';
import type { NodeCategory } from '../../types/rpa';
import { MOTION_SPRINGS } from '../canvas/motionConfig';
import { CATEGORY_STYLES, getNodeIcon } from '../canvas/nodeIconMap';

const CATEGORY_ORDER: NodeCategory[] = ['trigger', 'gui', 'ai', 'logic', 'integration'];

export function NodePalette() {
  const { addNode } = useRpaStore();
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<NodeCategory, boolean>>({
    trigger: true,
    gui: true,
    ai: true,
    logic: true,
    integration: true,
  });

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORY_ORDER.map((category) => {
      const items = NODE_CATALOG.filter((def) => {
        if (def.category !== category) return false;
        if (!q) return true;
        return (
          def.label.toLowerCase().includes(q) ||
          def.shortLabel.toLowerCase().includes(q) ||
          def.description.toLowerCase().includes(q) ||
          def.type.toLowerCase().includes(q)
        );
      });
      return { category, items };
    }).filter((g) => g.items.length > 0);
  }, [query]);

  const handleDragStart = (e: DragEvent<HTMLButtonElement>, nodeType: string) => {
    e.dataTransfer.setData('application/aether-node-type', nodeType);
    e.dataTransfer.effectAllowed = 'copy';
  };

  if (collapsed) {
    return (
      <aside className="flex h-full w-[46px] shrink-0 flex-col items-center border-r border-white/[0.08] bg-[#0B0D13] py-2.5 select-none">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Node Palette"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#10131C] text-[#9CA3AF] transition-colors hover:border-white/[0.16] hover:text-[#F4F6FA]"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <div className="mt-4 flex flex-col items-center gap-2.5">
          {CATEGORY_ORDER.map((cat) => {
            const style = CATEGORY_STYLES[cat];
            return (
              <button
                key={cat}
                type="button"
                title={NODE_CATEGORY_META[cat].label}
                onClick={() => setCollapsed(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.06] bg-[#10131C] transition-transform hover:scale-105"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: style.hex }}
                />
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex h-full w-[248px] shrink-0 flex-col border-r border-white/[0.08] bg-[#0B0D13] select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5">
        <div>
          <h2 className="font-mono-tech text-[10px] font-semibold uppercase tracking-widest text-[#9CA3AF]">
            Node Library
          </h2>
          <p className="text-[10.5px] text-[#64748B]">Drag or click to insert</p>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse Palette"
          className="flex h-6 w-6 items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-white/[0.06] hover:text-[#F4F6FA]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Instant Search */}
      <div className="border-b border-white/[0.06] p-2.5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter nodes..."
            className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#10131C] pr-7 pl-8 text-[12px] text-[#F4F6FA] placeholder-[#64748B] outline-none transition-colors focus:border-[#00E5FF]/45"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 text-[#64748B] hover:text-[#F4F6FA]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Categorized Node List */}
      <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
        {grouped.length === 0 ? (
          <div className="rounded-lg border border-white/[0.06] bg-[#10131C]/50 p-4 text-center text-[11.5px] text-[#64748B]">
            No nodes matching &ldquo;{query}&rdquo;
          </div>
        ) : (
          grouped.map(({ category, items }) => {
            const meta = NODE_CATEGORY_META[category];
            const catStyle = CATEGORY_STYLES[category];
            const isOpen = query ? true : openGroups[category];

            return (
              <div key={category} className="space-y-1">
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [category]: !prev[category] }))
                  }
                  className="flex w-full items-center justify-between rounded-md px-1.5 py-1 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: catStyle.hex }}
                    />
                    <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                      {meta.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-tech tabular-nums text-[9.5px] text-[#64748B]">
                      {items.length}
                    </span>
                    <ChevronDown
                      className={`h-3 w-3 text-[#64748B] transition-transform ${
                        isOpen ? '' : '-rotate-90'
                      }`}
                    />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={MOTION_SPRINGS.fluid}
                      className="space-y-1 overflow-hidden"
                    >
                      {items.map((def) => {
                        const Icon = getNodeIcon(def.icon);
                        return (
                          <button
                            key={def.type}
                            type="button"
                            draggable
                            onDragStart={(e) => handleDragStart(e, def.type)}
                            onClick={() => addNode(def.type)}
                            className="group flex w-full cursor-grab items-center gap-2.5 rounded-lg border border-white/[0.06] bg-[#10131C] p-2 text-left transition-all hover:border-white/[0.16] hover:bg-[#161A26] active:cursor-grabbing"
                          >
                            <div
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                              style={{
                                backgroundColor: catStyle.soft,
                                border: `1px solid ${catStyle.border}`,
                                color: catStyle.hex,
                              }}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[12px] font-medium text-[#F4F6FA]">
                                {def.label}
                              </div>
                              <div className="truncate text-[10px] text-[#64748B]">
                                {def.description}
                              </div>
                            </div>
                            <Plus className="h-3.5 w-3.5 shrink-0 text-[#64748B] opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-[#00E5FF]" />
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}