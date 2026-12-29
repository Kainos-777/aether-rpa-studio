import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  KeyRound,
  Layers,
  Lock,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Webhook,
} from 'lucide-react';
import type { VirtualTargetApp } from '../../types/rpa';
import {
  DEMO_AD_CARDS,
  DEMO_HIRE_PROFILE,
  DEMO_INVOICES,
  type VirtualViewportState,
} from '../../engine/stageTargets';

interface TargetAppViewsProps {
  targetApp: VirtualTargetApp;
  state: VirtualViewportState;
}

export function TargetAppViews({ targetApp, state }: TargetAppViewsProps) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#080A0F] text-[#F4F6FA]">
      {targetApp === 'erp-portal' && <ErpPortalView state={state} />}
      {targetApp === 'meta-ad-library' && <MetaAdLibraryView state={state} />}
      {targetApp === 'hr-workspace' && <HrWorkspaceView state={state} />}

      {/* Enterprise Stage Toast Banner */}
      <AnimatePresence>
        {state.toast && (
          <motion.div
            key={`${state.toast.title}-${state.toast.subtitle}`}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="pointer-events-none absolute bottom-2.5 left-3 right-3 z-10 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(11, 13, 19, 0.92)',
              border: `1px solid ${
                state.toast.tone === 'emerald'
                  ? 'rgba(16, 185, 129, 0.42)'
                  : state.toast.tone === 'amber'
                    ? 'rgba(245, 158, 11, 0.42)'
                    : state.toast.tone === 'rose'
                      ? 'rgba(244, 63, 94, 0.45)'
                      : 'rgba(0, 229, 255, 0.4)'
              }`,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.65)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    state.toast.tone === 'emerald'
                      ? '#10B981'
                      : state.toast.tone === 'amber'
                        ? '#F59E0B'
                        : state.toast.tone === 'rose'
                          ? '#F43F5E'
                          : '#00E5FF',
                }}
              />
              <div className="min-w-0">
                <div className="truncate text-[10px] font-semibold text-[#F4F6FA]">
                  {state.toast.title}
                </div>
                <div className="font-mono-tech truncate text-[9px] text-[#9CA3AF]">
                  {state.toast.subtitle}
                </div>
              </div>
            </div>
            <span className="font-mono-tech shrink-0 text-[9px] uppercase tracking-wider text-[#64748B]">
              LIVE
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── 1. SAP ERP PORTAL VIEW ───────────────────────────────────────────────────

function ErpPortalView({ state }: { state: VirtualViewportState }) {
  const loggedIn = Boolean(state.erpLoggedIn);
  const highlighted = new Set(state.erpHighlightedRows ?? []);
  const flagged = new Set(state.erpFlaggedRows ?? []);
  const approved = new Set(state.erpApprovedRows ?? []);
  const searchVal = state.typedValues?.['erp-search'] ?? '';

  if (!loggedIn) {
    const isClicked = state.clickedElementId === 'erp-sso-btn';
    const isLocked = state.activeElementId === 'erp-sso-btn';
    return (
      <div className="flex h-full flex-col items-center justify-center px-5 py-4">
        <div className="w-full max-w-[290px] rounded-xl border border-white/[0.08] bg-[#10131C] p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#3B82F6]/30 bg-[#3B82F6]/15 text-[#3B82F6]">
                <Database className="h-3.5 w-3.5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[#F4F6FA]">
                  SAP S/4HANA Treasury
                </div>
                <div className="font-mono-tech text-[9px] text-[#64748B]">
                  erp.meta-ops.internal
                </div>
              </div>
            </div>
            <span className="font-mono-tech rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[8px] text-[#9CA3AF]">
              PROD
            </span>
          </div>

          <div className="mb-3 space-y-1.5">
            <div className="rounded-md border border-white/[0.07] bg-[#0B0D13] px-2.5 py-1.5">
              <div className="text-[8px] uppercase tracking-wider text-[#64748B]">
                Service Principal
              </div>
              <div className="font-mono-tech text-[10px] text-[#CBD5E1]">
                aether-ap-bot@meta-ops.internal
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border border-white/[0.07] bg-[#0B0D13] px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 text-[10px] text-[#9CA3AF]">
                <Lock className="h-3 w-3 text-[#10B981]" />
                <span>Hardware Key Bound</span>
              </div>
              <span className="font-mono-tech text-[9px] text-[#10B981]">TLS 1.3</span>
            </div>
          </div>

          <motion.div
            animate={{ scale: isClicked ? 0.96 : 1 }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition-colors"
            style={{
              backgroundColor: isLocked ? '#00E5FF' : '#3B82F6',
              color: isLocked ? '#06070A' : '#FFFFFF',
              boxShadow: isLocked ? '0 0 18px rgba(0, 229, 255, 0.35)' : 'none',
            }}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Continue with Meta SSO</span>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col p-3">
      {/* ERP Header Bar */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#3B82F6]/20 text-[#3B82F6]">
            <Database className="h-3 w-3" />
          </span>
          <span className="text-[11px] font-semibold">AP Invoice Queue</span>
          <span className="font-mono-tech rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] text-[#9CA3AF]">
            Q4-2026
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            className="font-mono-tech flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px]"
            style={{
              borderColor:
                state.typingElementId === 'erp-search'
                  ? 'rgba(0, 229, 255, 0.55)'
                  : 'rgba(255, 255, 255, 0.08)',
              backgroundColor: '#0B0D13',
              color: searchVal ? '#00E5FF' : '#64748B',
            }}
          >
            <Search className="h-2.5 w-2.5" />
            <span>{searchVal || 'Filter PO...'}</span>
          </div>
          <div
            className="font-mono-tech flex items-center gap-1 rounded border px-2 py-0.5 text-[9px] font-medium transition-colors"
            style={{
              borderColor: state.erpExported
                ? 'rgba(16, 185, 129, 0.5)'
                : 'rgba(255, 255, 255, 0.12)',
              backgroundColor: state.erpExported
                ? 'rgba(16, 185, 129, 0.16)'
                : 'rgba(255, 255, 255, 0.04)',
              color: state.erpExported ? '#6EE7B7' : '#CBD5E1',
            }}
          >
            {state.erpExported ? (
              <CheckCircle2 className="h-2.5 w-2.5 text-[#10B981]" />
            ) : (
              <Database className="h-2.5 w-2.5" />
            )}
            <span>{state.erpExported ? 'Exported' : 'Export Ledger'}</span>
          </div>
        </div>
      </div>

      {/* Invoice Table */}
      <div className="flex-1 overflow-hidden rounded-lg border border-white/[0.08] bg-[#0B0D13]">
        <div className="font-mono-tech grid grid-cols-[64px_1fr_68px_62px] border-b border-white/[0.06] bg-white/[0.02] px-2 py-1 text-[8.5px] uppercase tracking-wider text-[#64748B]">
          <span>Invoice</span>
          <span>Vendor</span>
          <span className="text-right">Amount</span>
          <span className="text-right">Audit</span>
        </div>

        <div className="divide-y divide-white/[0.04]">
          {DEMO_INVOICES.map((inv) => {
            const isHighlighted = highlighted.has(inv.id);
            const isFlagged = flagged.has(inv.id);
            const isApproved = approved.has(inv.id);

            return (
              <div
                key={inv.id}
                className="grid grid-cols-[64px_1fr_68px_62px] items-center px-2 py-1.5 text-[10px] transition-colors"
                style={{
                  backgroundColor: isFlagged
                    ? 'rgba(244, 63, 94, 0.08)'
                    : isApproved
                      ? 'rgba(16, 185, 129, 0.08)'
                      : isHighlighted
                        ? 'rgba(0, 229, 255, 0.07)'
                        : 'transparent',
                }}
              >
                <span className="font-mono-tech text-[9.5px] font-medium text-[#CBD5E1]">
                  {inv.id}
                </span>
                <div className="min-w-0 pr-1">
                  <div className="truncate text-[10px] text-[#F4F6FA]">{inv.vendor}</div>
                </div>
                <span
                  className="font-mono-tech text-right text-[9.5px] font-semibold"
                  style={{ color: inv.amountUsd > 10000 ? '#FCD34D' : '#E2E8F0' }}
                >
                  ${inv.amountUsd.toLocaleString()}
                </span>
                <div className="flex justify-end">
                  {isFlagged ? (
                    <span className="font-mono-tech inline-flex items-center gap-0.5 rounded bg-[#F43F5E]/15 px-1 py-0.5 text-[8px] font-semibold text-[#FDA4AF]">
                      <AlertTriangle className="h-2.5 w-2.5" />
                      FLAG
                    </span>
                  ) : isApproved ? (
                    <span className="font-mono-tech inline-flex items-center gap-0.5 rounded bg-[#10B981]/15 px-1 py-0.5 text-[8px] font-semibold text-[#6EE7B7]">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      OK
                    </span>
                  ) : isHighlighted ? (
                    <span className="font-mono-tech rounded bg-[#00E5FF]/15 px-1 py-0.5 text-[8px] text-[#7DF3FF]">
                      PARSED
                    </span>
                  ) : (
                    <span className="font-mono-tech text-[8.5px] text-[#64748B]">PENDING</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Policy Action Bar */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="font-mono-tech text-[9px] text-[#64748B]">
          5 batches · $101,070 total
        </div>
        <div className="flex items-center gap-1.5">
          <div
            className="font-mono-tech rounded border px-2 py-1 text-[9px] font-medium transition-colors"
            style={{
              borderColor:
                state.erpBranchOutcome === 'auto-approved'
                  ? 'rgba(16, 185, 129, 0.55)'
                  : 'rgba(255, 255, 255, 0.1)',
              backgroundColor:
                state.erpBranchOutcome === 'auto-approved'
                  ? 'rgba(16, 185, 129, 0.16)'
                  : 'rgba(255, 255, 255, 0.03)',
              color:
                state.erpBranchOutcome === 'auto-approved' ? '#6EE7B7' : '#9CA3AF',
            }}
          >
            Auto-Approve ≤$10K
          </div>
          <div
            className="font-mono-tech rounded border px-2 py-1 text-[9px] font-medium transition-colors"
            style={{
              borderColor:
                state.erpBranchOutcome === 'escalated'
                  ? 'rgba(244, 63, 94, 0.55)'
                  : 'rgba(255, 255, 255, 0.1)',
              backgroundColor:
                state.erpBranchOutcome === 'escalated'
                  ? 'rgba(244, 63, 94, 0.16)'
                  : 'rgba(255, 255, 255, 0.03)',
              color:
                state.erpBranchOutcome === 'escalated' ? '#FDA4AF' : '#9CA3AF',
            }}
          >
            Escalate CFO &gt;$10K
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 2. META AD LIBRARY VIEW ──────────────────────────────────────────────────

function MetaAdLibraryView({ state }: { state: VirtualViewportState }) {
  const scanned = new Set(state.adHighlightedCards ?? []);

  return (
    <div className="flex h-full flex-col p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#00E5FF]/15 text-[#00E5FF]">
            <Layers className="h-3 w-3" />
          </span>
          <span className="text-[11px] font-semibold">Meta Ad Library</span>
          <span className="font-mono-tech rounded bg-[#10B981]/15 px-1.5 py-0.5 text-[8.5px] text-[#6EE7B7]">
            ACTIVE
          </span>
        </div>

        <div
          className="font-mono-tech flex items-center gap-1 rounded border px-2 py-0.5 text-[9px]"
          style={{
            borderColor: state.adDigestSent
              ? 'rgba(16, 185, 129, 0.5)'
              : 'rgba(255, 255, 255, 0.1)',
            backgroundColor: state.adDigestSent
              ? 'rgba(16, 185, 129, 0.15)'
              : 'rgba(255, 255, 255, 0.04)',
            color: state.adDigestSent ? '#6EE7B7' : '#CBD5E1',
          }}
        >
          <Send className="h-2.5 w-2.5" />
          <span>{state.adDigestSent ? 'Digest Sent' : 'Exec Digest'}</span>
        </div>
      </div>

      {/* Competitor Creative Cards */}
      <div className="grid flex-1 grid-cols-1 gap-1.5">
        {DEMO_AD_CARDS.map((card) => {
          const isScanned = scanned.has(card.id);
          return (
            <div
              key={card.id}
              className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 transition-all"
              style={{
                borderColor: isScanned
                  ? 'rgba(0, 229, 255, 0.42)'
                  : 'rgba(255, 255, 255, 0.07)',
                backgroundColor: isScanned
                  ? 'rgba(0, 229, 255, 0.06)'
                  : '#0B0D13',
              }}
            >
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-semibold text-[#F4F6FA]">
                    {card.advertiser}
                  </span>
                  <span className="font-mono-tech rounded bg-white/[0.06] px-1 py-0.5 text-[8px] text-[#9CA3AF]">
                    {card.sentiment}
                  </span>
                </div>
                <div className="truncate text-[9.5px] text-[#9CA3AF]">{card.hook}</div>
              </div>

              <div className="font-mono-tech shrink-0 text-right">
                <div className="text-[10px] font-semibold text-[#00E5FF]">
                  {card.weeklySpend}/wk
                </div>
                <div className="text-[8.5px] text-[#64748B]">
                  {card.impressions} · {card.roasSignal}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* AI Synthesis Strip */}
      <div
        className="mt-2 flex items-center justify-between rounded-lg border px-2.5 py-1.5 transition-colors"
        style={{
          borderColor: state.adSynthComplete
            ? 'rgba(0, 229, 255, 0.35)'
            : 'rgba(255, 255, 255, 0.07)',
          backgroundColor: state.adSynthComplete
            ? 'rgba(0, 229, 255, 0.07)'
            : '#0B0D13',
        }}
      >
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-[#00E5FF]" />
          <span className="text-[9.5px] text-[#CBD5E1]">
            {state.adSynthComplete
              ? 'Llama-4: Competitor AI Agent spend +38.4% WoW'
              : 'Awaiting Visual OCR + Llama-4 synthesis...'}
          </span>
        </div>
        <span className="font-mono-tech text-[8.5px] text-[#00E5FF]">
          {state.adSynthComplete ? '96.4%' : 'IDLE'}
        </span>
      </div>
    </div>
  );
}

// ── 3. HR WORKSPACE ONBOARDING VIEW ──────────────────────────────────────────

function HrWorkspaceView({ state }: { state: VirtualViewportState }) {
  return (
    <div className="flex h-full flex-col justify-between p-3">
      {/* Workday Webhook Banner */}
      <div
        className="rounded-lg border px-2.5 py-2 transition-colors"
        style={{
          borderColor: state.hrWebhookReceived
            ? 'rgba(0, 229, 255, 0.42)'
            : 'rgba(255, 255, 255, 0.08)',
          backgroundColor: state.hrWebhookReceived
            ? 'rgba(0, 229, 255, 0.06)'
            : '#0B0D13',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Webhook className="h-3.5 w-3.5 text-[#00E5FF]" />
            <span className="text-[10.5px] font-semibold text-[#F4F6FA]">
              {DEMO_HIRE_PROFILE.name}
            </span>
            <span className="font-mono-tech text-[9px] text-[#64748B]">
              {DEMO_HIRE_PROFILE.employeeId}
            </span>
          </div>
          <span
            className="font-mono-tech rounded px-1.5 py-0.5 text-[8px] font-semibold"
            style={{
              backgroundColor: state.hrWebhookReceived
                ? 'rgba(0, 229, 255, 0.16)'
                : 'rgba(255, 255, 255, 0.05)',
              color: state.hrWebhookReceived ? '#7DF3FF' : '#64748B',
            }}
          >
            {state.hrWebhookReceived ? 'HIRE.CONFIRMED' : 'LISTENING'}
          </span>
        </div>
        <div className="mt-0.5 text-[9.5px] text-[#9CA3AF]">
          {DEMO_HIRE_PROFILE.role} · {DEMO_HIRE_PROFILE.org}
        </div>
      </div>

      {/* Provisioning Split Cards */}
      <div className="my-2 grid flex-1 grid-cols-2 gap-2">
        <div
          className="flex flex-col justify-between rounded-lg border p-2.5 transition-colors"
          style={{
            borderColor: state.hrOktaProvisioned
              ? 'rgba(16, 185, 129, 0.45)'
              : 'rgba(255, 255, 255, 0.08)',
            backgroundColor: state.hrOktaProvisioned
              ? 'rgba(16, 185, 129, 0.07)'
              : '#0B0D13',
          }}
        >
          <div className="flex items-center justify-between">
            <ShieldCheck
              className="h-3.5 w-3.5"
              style={{ color: state.hrOktaProvisioned ? '#10B981' : '#64748B' }}
            />
            <span className="font-mono-tech text-[8px] text-[#9CA3AF]">OKTA SSO</span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {DEMO_HIRE_PROFILE.oktaGroups.map((grp) => (
              <span
                key={grp}
                className="font-mono-tech rounded px-1 py-0.5 text-[8px]"
                style={{
                  backgroundColor: state.hrOktaProvisioned
                    ? 'rgba(16, 185, 129, 0.16)'
                    : 'rgba(255, 255, 255, 0.05)',
                  color: state.hrOktaProvisioned ? '#6EE7B7' : '#9CA3AF',
                }}
              >
                {grp}
              </span>
            ))}
          </div>
          <div className="font-mono-tech mt-1 text-[8.5px] text-[#64748B]">
            {state.hrOktaProvisioned ? 'Provisioned · 200 OK' : 'Pending API sync'}
          </div>
        </div>

        <div
          className="flex flex-col justify-between rounded-lg border p-2.5 transition-colors"
          style={{
            borderColor: state.hrWorkspaceAssigned
              ? 'rgba(16, 185, 129, 0.45)'
              : 'rgba(255, 255, 255, 0.08)',
            backgroundColor: state.hrWorkspaceAssigned
              ? 'rgba(16, 185, 129, 0.07)'
              : '#0B0D13',
          }}
        >
          <div className="flex items-center justify-between">
            <UserCheck
              className="h-3.5 w-3.5"
              style={{ color: state.hrWorkspaceAssigned ? '#10B981' : '#64748B' }}
            />
            <span className="font-mono-tech text-[8px] text-[#9CA3AF]">WORKPLACE</span>
          </div>
          <div className="mt-1">
            <div className="text-[10px] font-medium text-[#F4F6FA]">
              {DEMO_HIRE_PROFILE.pod}
            </div>
            <div className="font-mono-tech text-[8.5px] text-[#9CA3AF]">
              {DEMO_HIRE_PROFILE.location}
            </div>
          </div>
          <div className="font-mono-tech mt-1 text-[8.5px] text-[#64748B]">
            {state.hrWorkspaceAssigned ? 'Pod Assigned · Active' : 'Awaiting GUI click'}
          </div>
        </div>
      </div>

      {/* Welcome Kit Dispatch Bar */}
      <div
        className="flex items-center justify-between rounded-lg border px-3 py-1.5 transition-colors"
        style={{
          borderColor: state.hrWelcomeSent
            ? 'rgba(16, 185, 129, 0.45)'
            : 'rgba(255, 255, 255, 0.08)',
          backgroundColor: state.hrWelcomeSent
            ? 'rgba(16, 185, 129, 0.12)'
            : 'rgba(255, 255, 255, 0.03)',
        }}
      >
        <span className="text-[10px] font-medium text-[#CBD5E1]">
          {state.hrWelcomeSent
            ? 'Welcome Kit & Day-1 Schedule Dispatched'
            : 'Ready to dispatch Welcome Kit & Manager CC'}
        </span>
        <span
          className="font-mono-tech text-[9px] font-semibold"
          style={{ color: state.hrWelcomeSent ? '#6EE7B7' : '#64748B' }}
        >
          {state.hrWelcomeSent ? 'SENT' : 'QUEUED'}
        </span>
      </div>
    </div>
  );
}