import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  CircleDot,
  Copy,
  DollarSign,
  Gauge,
  ShieldCheck,
  Sliders,
  Timer,
  Trash2,
  Unlink,
} from 'lucide-react';
import { getNodeDefinition } from '../../data/nodeCatalog';
import { useRpaStore } from '../../store/useRpaStore';
import type { NodeConfigField } from '../../types/rpa';
import { MOTION_SPRINGS } from '../canvas/motionConfig';
import { CATEGORY_STYLES, getNodeIcon } from '../canvas/nodeIconMap';

type PanelTab = 'inspector' | 'telemetry';

export function InspectorPanel() {
  const {
    nodes,
    edges,
    selectedNode,
    selectedEdgeId,
    breakpoints,
    telemetry,
    execution,
    updateNode,
    updateNodeConfig,
    toggleBreakpoint,
    duplicateNode,
    deleteNode,
    deleteEdge,
    selectNode,
  } = useRpaStore();

  const [tab, setTab] = useState<PanelTab>('inspector');

  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  const selectedDef = selectedNode ? getNodeDefinition(selectedNode.type) : undefined;
  const Icon = getNodeIcon(selectedDef?.icon);
  const catStyle = selectedNode ? CATEGORY_STYLES[selectedNode.category] : null;

  // Compute Executive ROI & Latency Sparkline
  const estAnnualRoiMillions = useMemo(() => {
    const annualHours = telemetry.timeSavedHours * 4.2;
    const hourlyRate = 145;
    return ((annualHours * hourlyRate) / 1_000_000).toFixed(2);
  }, [telemetry.timeSavedHours]);

  const avgStepLatencyMs = useMemo(() => {
    const hist = telemetry.latencyHistory;
    if (!hist || hist.length === 0) return 389;
    return Math.round(hist.reduce((a, b) => a + b, 0) / hist.length);
  }, [telemetry.latencyHistory]);

  const sparkline = useMemo(() => {
    const data = telemetry.latencyHistory.length > 1 ? telemetry.latencyHistory : [420, 405, 395, 389];
    const w = 360;
    const h = 68;
    const padX = 6;
    const padY = 8;
    const min = Math.min(...data) * 0.92;
    const max = Math.max(...data) * 1.05;
    const range = Math.max(1, max - min);

    const pts = data.map((v, i) => {
      const x = padX + (i / Math.max(1, data.length - 1)) * (w - padX * 2);
      const y = h - padY - ((v - min) / range) * (h - padY * 2);
      return { x, y, v };
    });

    const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const area = `M ${pts[0].x.toFixed(1)} ${h} ${pts
      .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ')} L ${pts[pts.length - 1].x.toFixed(1)} ${h} Z`;

    return { w, h, pts, polyline, area, last: pts[pts.length - 1] };
  }, [telemetry.latencyHistory]);

  const activeBreakpointNodes = useMemo(
    () => nodes.filter((n) => breakpoints[n.id]?.enabled),
    [nodes, breakpoints]
  );

  const renderConfigField = (field: NodeConfigField) => {
    if (!selectedNode) return null;
    const rawVal = selectedNode.config[field.key];

    if (field.type === 'boolean') {
      const checked = Boolean(rawVal);
      return (
        <div
          key={field.key}
          className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#10131C] px-2.5 py-2"
        >
          <span className="text-[11.5px] text-[#CBD5E1]">{field.label}</span>
          <button
            type="button"
            onClick={() => updateNodeConfig(selectedNode.id, field.key, !checked)}
            className={`relative h-4 w-8 rounded-full transition-colors ${
              checked ? 'bg-[#00E5FF]' : 'bg-white/[0.12]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-[#06070A] transition-transform ${
                checked ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      );
    }

    if (field.type === 'select') {
      return (
        <label key={field.key} className="block space-y-1">
          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#64748B]">
            {field.label}
          </span>
          <select
            value={String(rawVal ?? '')}
            onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
            className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#10131C] px-2.5 text-[11.5px] text-[#F4F6FA] outline-none transition-colors focus:border-[#00E5FF]/45"
          >
            {(field.options ?? []).map((opt) => (
              <option key={opt} value={opt} className="bg-[#0B0D13] text-[#F4F6FA]">
                {opt}
              </option>
            ))}
          </select>
        </label>
      );
    }

    if (field.type === 'textarea' || field.type === 'code') {
      return (
        <label key={field.key} className="block space-y-1">
          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#64748B]">
            {field.label}
          </span>
          <textarea
            rows={2}
            value={String(rawVal ?? '')}
            placeholder={field.placeholder}
            onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
            className={`w-full resize-none rounded-lg border border-white/[0.08] bg-[#10131C] px-2.5 py-1.5 text-[11.5px] text-[#F4F6FA] placeholder-[#64748B] outline-none transition-colors focus:border-[#00E5FF]/45 ${
              field.type === 'code' ? 'font-mono-tech text-[#00E5FF]' : ''
            }`}
          />
        </label>
      );
    }

    if (field.type === 'number') {
      return (
        <label key={field.key} className="block space-y-1">
          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#64748B]">
            {field.label} {field.unit ? `(${field.unit})` : ''}
          </span>
          <input
            type="number"
            step="any"
            value={rawVal === undefined ? '' : Number(rawVal)}
            onChange={(e) =>
              updateNodeConfig(selectedNode.id, field.key, Number(e.target.value))
            }
            className="font-mono-tech tabular-nums h-8 w-full rounded-lg border border-white/[0.08] bg-[#10131C] px-2.5 text-[11.5px] text-[#F4F6FA] outline-none transition-colors focus:border-[#00E5FF]/45"
          />
        </label>
      );
    }

    return (
      <label key={field.key} className="block space-y-1">
        <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#64748B]">
          {field.label}
        </span>
        <input
          type={field.type === 'secret' ? 'password' : 'text'}
          value={String(rawVal ?? '')}
          placeholder={field.placeholder}
          onChange={(e) => updateNodeConfig(selectedNode.id, field.key, e.target.value)}
          className={`h-8 w-full rounded-lg border border-white/[0.08] bg-[#10131C] px-2.5 text-[11.5px] text-[#F4F6FA] placeholder-[#64748B] outline-none transition-colors focus:border-[#00E5FF]/45 ${
            field.type === 'selector' ? 'font-mono-tech text-[#CBD5E1]' : ''
          }`}
        />
      </label>
    );
  };

  return (
    <section className="flex h-full min-h-0 flex-col bg-[#0B0D13]">
      {/* Tab Bar */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-3 py-1.5">
        <div className="flex items-center gap-1 rounded-lg bg-[#06070A] p-0.5">
          {(
            [
              { id: 'inspector', label: 'Node Inspector', icon: Sliders },
              { id: 'telemetry', label: 'Executive Telemetry', icon: Activity },
            ] as const
          ).map((item) => {
            const TabIcon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-medium transition-colors ${
                  active ? 'text-[#F4F6FA]' : 'text-[#64748B] hover:text-[#CBD5E1]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="aether-inspector-tab"
                    transition={MOTION_SPRINGS.snappy}
                    className="absolute inset-0 rounded-md border border-white/[0.1] bg-[#161A26]"
                  />
                )}
                <TabIcon className="relative z-10 h-3 w-3" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <span className="font-mono-tech tabular-nums text-[10px] text-[#64748B]">
          {execution.phase.toUpperCase()}
        </span>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'inspector' ? (
          selectedNode && catStyle ? (
            <div className="space-y-3">
              {/* Node Header & Quick Actions */}
              <div className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#10131C] p-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: catStyle.soft,
                      border: `1px solid ${catStyle.border}`,
                      color: catStyle.hex,
                    }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[12.5px] font-semibold text-[#F4F6FA]">
                      {selectedNode.label}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[#64748B]">
                      {selectedNode.type} · #{selectedNode.id}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleBreakpoint(selectedNode.id)}
                    title="Toggle Breakpoint"
                    className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[10.5px] font-medium transition-colors ${
                      breakpoints[selectedNode.id]?.enabled
                        ? 'border-[#F43F5E]/45 bg-[#F43F5E]/15 text-[#FB7185]'
                        : 'border-white/[0.08] bg-[#0B0D13] text-[#9CA3AF] hover:text-[#F4F6FA]'
                    }`}
                  >
                    <CircleDot className="h-3 w-3" />
                    <span>BP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateNode(selectedNode.id)}
                    title="Duplicate Node"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#0B0D13] text-[#9CA3AF] hover:text-[#F4F6FA]"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNode(selectedNode.id)}
                    title="Delete Node"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#0B0D13] text-[#9CA3AF] hover:border-[#F43F5E]/40 hover:text-[#F43F5E]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Label & Subtitle */}
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#64748B]">
                    Node Label
                  </span>
                  <input
                    type="text"
                    value={selectedNode.label}
                    onChange={(e) => updateNode(selectedNode.id, { label: e.target.value })}
                    className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#10131C] px-2.5 text-[11.5px] text-[#F4F6FA] outline-none focus:border-[#00E5FF]/45"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#64748B]">
                    Subtitle
                  </span>
                  <input
                    type="text"
                    value={selectedNode.subtitle ?? ''}
                    placeholder="Short annotation"
                    onChange={(e) => updateNode(selectedNode.id, { subtitle: e.target.value })}
                    className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#10131C] px-2.5 text-[11.5px] text-[#F4F6FA] placeholder-[#64748B] outline-none focus:border-[#00E5FF]/45"
                  />
                </label>
              </div>

              {/* Dynamic Config Schema Fields */}
              {selectedDef && selectedDef.configSchema.length > 0 && (
                <div className="space-y-2 border-t border-white/[0.06] pt-2.5">
                  <div className="font-mono-tech text-[9.5px] font-semibold uppercase tracking-widest text-[#64748B]">
                    Parameters
                  </div>
                  <div className="space-y-2">
                    {selectedDef.configSchema.map((field) => renderConfigField(field))}
                  </div>
                </div>
              )}
            </div>
          ) : selectedEdge ? (
            <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#10131C] p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Unlink className="h-4 w-4 text-[#00E5FF]" />
                  <span className="text-[12.5px] font-semibold text-[#F4F6FA]">
                    Selected Edge
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => deleteEdge(selectedEdge.id)}
                  className="flex h-7 items-center gap-1 rounded-md border border-[#F43F5E]/40 bg-[#F43F5E]/12 px-2.5 text-[11px] font-medium text-[#FB7185] hover:bg-[#F43F5E]/22"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Delete Edge</span>
                </button>
              </div>
              <div className="font-mono-tech space-y-1 text-[11px] text-[#9CA3AF]">
                <div>
                  Source: <span className="text-[#F4F6FA]">{selectedEdge.source}</span> ({selectedEdge.sourcePort})
                </div>
                <div>
                  Target: <span className="text-[#F4F6FA]">{selectedEdge.target}</span> ({selectedEdge.targetPort})
                </div>
                {selectedEdge.label && (
                  <div>
                    Branch: <span className="text-[#00E5FF]">{selectedEdge.label}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-[#10131C]/40 p-5 text-center">
              <Sliders className="mb-2 h-5 w-5 text-[#64748B]" />
              <div className="text-[12.5px] font-medium text-[#CBD5E1]">
                Select a node or edge to inspect
              </div>
              <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-[#64748B]">
                Click any workflow node to edit parameters, set breakpoints, or drag from output ports to wire new paths.
              </p>
              <div className="font-mono-tech mt-3 flex flex-wrap justify-center gap-1.5 text-[10px] text-[#64748B]">
                <span className="rounded border border-white/[0.08] bg-[#0B0D13] px-1.5 py-0.5">
                  Space · Run/Pause
                </span>
                <span className="rounded border border-white/[0.08] bg-[#0B0D13] px-1.5 py-0.5">
                  ⌘K · Actions
                </span>
                <span className="rounded border border-white/[0.08] bg-[#0B0D13] px-1.5 py-0.5">
                  Del · Remove
                </span>
              </div>
            </div>
          )
        ) : (
          /* Executive Telemetry HUD */
          <div className="space-y-3">
            {/* 2x2 KPI Bento Grid */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-white/[0.07] bg-[#10131C] p-2.5">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="font-mono-tech text-[9.5px] uppercase tracking-wider">
                    Time Saved
                  </span>
                  <Timer className="h-3.5 w-3.5 text-[#00E5FF]" />
                </div>
                <div className="font-display tabular-nums mt-1 text-[18px] font-bold text-[#F4F6FA]">
                  {telemetry.timeSavedHours.toLocaleString(undefined, {
                    maximumFractionDigits: 1,
                  })}
                  <span className="ml-1 text-[11px] font-normal text-[#9CA3AF]">hrs</span>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#10131C] p-2.5">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="font-mono-tech text-[9.5px] uppercase tracking-wider">
                    Est. Annual ROI
                  </span>
                  <DollarSign className="h-3.5 w-3.5 text-[#10B981]" />
                </div>
                <div className="font-display tabular-nums mt-1 text-[18px] font-bold text-[#10B981]">
                  ${estAnnualRoiMillions}M
                  <span className="ml-1 text-[11px] font-normal text-[#9CA3AF]">/yr</span>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#10131C] p-2.5">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="font-mono-tech text-[9.5px] uppercase tracking-wider">
                    Success Rate
                  </span>
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                </div>
                <div className="font-display tabular-nums mt-1 text-[18px] font-bold text-[#F4F6FA]">
                  {telemetry.successRate.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#10131C] p-2.5">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="font-mono-tech text-[9.5px] uppercase tracking-wider">
                    Avg Step Latency
                  </span>
                  <Gauge className="h-3.5 w-3.5 text-[#F59E0B]" />
                </div>
                <div className="font-display tabular-nums mt-1 text-[18px] font-bold text-[#F4F6FA]">
                  {avgStepLatencyMs}
                  <span className="ml-0.5 text-[11px] font-normal text-[#9CA3AF]">ms</span>
                </div>
              </div>
            </div>

            {/* Live SVG Latency Sparkline */}
            <div className="rounded-xl border border-white/[0.07] bg-[#10131C] p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-mono-tech text-[9.5px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                  Step Latency Telemetry (ms)
                </span>
                <span className="font-mono-tech tabular-nums text-[10px] text-[#00E5FF]">
                  {telemetry.recordsProcessed.toLocaleString()} records · {telemetry.anomaliesCaught} flags
                </span>
              </div>
              <svg
                viewBox={`0 0 ${sparkline.w} ${sparkline.h}`}
                className="h-[64px] w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="aether-spark-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#00E5FF" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={sparkline.area} fill="url(#aether-spark-fill)" />
                <polyline
                  points={sparkline.polyline}
                  fill="none"
                  stroke="#00E5FF"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {sparkline.last && (
                  <g transform={`translate(${sparkline.last.x}, ${sparkline.last.y})`}>
                    <circle r="5" fill="#00E5FF" fillOpacity="0.25" className="aether-beacon" />
                    <circle r="2.6" fill="#FFFFFF" stroke="#00E5FF" strokeWidth="1.2" />
                  </g>
                )}
              </svg>
            </div>

            {/* Active Breakpoints Summary */}
            {activeBreakpointNodes.length > 0 && (
              <div className="rounded-xl border border-[#F43F5E]/25 bg-[#F43F5E]/6 p-2.5">
                <div className="font-mono-tech mb-1.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#FB7185]">
                  Active Breakpoints ({activeBreakpointNodes.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeBreakpointNodes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        selectNode(n.id);
                        setTab('inspector');
                      }}
                      className="font-mono-tech rounded-md border border-[#F43F5E]/35 bg-[#0B0D13] px-2 py-0.5 text-[10px] text-[#F4F6FA] hover:border-[#F43F5E]"
                    >
                      {n.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}