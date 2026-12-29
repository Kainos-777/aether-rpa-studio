import { AnimatePresence, motion } from 'framer-motion';
import type { BotCursorTarget, ExecutionSpeed } from '../../types/rpa';
import type { FloatingDataChip } from '../../engine/stageTargets';

function getCursorSpring(speedMultiplier: number) {
  return {
    type: 'spring' as const,
    stiffness: Math.min(480, 170 * Math.sqrt(speedMultiplier)),
    damping: Math.min(38, 24 * Math.sqrt(speedMultiplier)),
    mass: 0.85,
  };
}

interface BotCursorOverlayProps {
  cursor: BotCursorTarget;
  speed: ExecutionSpeed;
  isActive: boolean;
  scanningArea?: 'table' | 'cards' | 'form' | 'full' | null;
  floatingChips?: FloatingDataChip[];
}

const CHIP_TONE_STYLES: Record<
  FloatingDataChip['tone'],
  { border: string; bg: string; text: string; dot: string }
> = {
  cyan: {
    border: 'rgba(0, 229, 255, 0.42)',
    bg: 'rgba(6, 16, 24, 0.88)',
    text: '#7DF3FF',
    dot: '#00E5FF',
  },
  emerald: {
    border: 'rgba(16, 185, 129, 0.42)',
    bg: 'rgba(6, 22, 16, 0.88)',
    text: '#6EE7B7',
    dot: '#10B981',
  },
  amber: {
    border: 'rgba(245, 158, 11, 0.45)',
    bg: 'rgba(24, 16, 6, 0.88)',
    text: '#FCD34D',
    dot: '#F59E0B',
  },
  rose: {
    border: 'rgba(244, 63, 94, 0.45)',
    bg: 'rgba(26, 8, 14, 0.88)',
    text: '#FDA4AF',
    dot: '#F43F5E',
  },
};

export function BotCursorOverlay({
  cursor,
  speed,
  isActive,
  scanningArea,
  floatingChips = [],
}: BotCursorOverlayProps) {
  const showCursor = isActive || cursor.action !== 'idle';
  const showReticle = showCursor && Boolean(cursor.boundingBox) && cursor.action !== 'idle';
  const isClicking =
    cursor.action === 'click' || cursor.action === 'approve' || cursor.action === 'alert';
  const isScanning =
    Boolean(scanningArea) || cursor.action === 'scan' || cursor.action === 'extract';
  const isAlert = cursor.action === 'alert';
  const isApprove = cursor.action === 'approve';

  const reticleColor = isAlert ? '#F43F5E' : isApprove ? '#10B981' : '#00E5FF';
  const cursorSpring = getCursorSpring(speed);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none">
      {/* 1. Laser Target Reticle Lock-On over Bounding Box */}
      <AnimatePresence>
        {showReticle && cursor.boundingBox && (
          <motion.div
            key={`reticle-${cursor.selector ?? cursor.nodeId ?? 'box'}`}
            initial={{ opacity: 0, scale: 1.14 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26, mass: 0.6 }}
            className="aether-reticle-lock absolute rounded-md"
            style={{
              left: `${cursor.boundingBox.x}%`,
              top: `${cursor.boundingBox.y}%`,
              width: `${cursor.boundingBox.width}%`,
              height: `${cursor.boundingBox.height}%`,
              backgroundColor: isAlert
                ? 'rgba(244, 63, 94, 0.06)'
                : isApprove
                  ? 'rgba(16, 185, 129, 0.06)'
                  : 'rgba(0, 229, 255, 0.055)',
              boxShadow: `inset 0 0 0 1px ${reticleColor}33`,
            }}
          >
            {/* 4 Corner L-Brackets */}
            <span
              className="absolute -left-px -top-px h-2.5 w-2.5 border-l-[1.5px] border-t-[1.5px]"
              style={{ borderColor: reticleColor }}
            />
            <span
              className="absolute -right-px -top-px h-2.5 w-2.5 border-r-[1.5px] border-t-[1.5px]"
              style={{ borderColor: reticleColor }}
            />
            <span
              className="absolute -bottom-px -left-px h-2.5 w-2.5 border-b-[1.5px] border-l-[1.5px]"
              style={{ borderColor: reticleColor }}
            />
            <span
              className="absolute -bottom-px -right-px h-2.5 w-2.5 border-b-[1.5px] border-r-[1.5px]"
              style={{ borderColor: reticleColor }}
            />

            {/* Selector Pill */}
            {cursor.selector && (
              <div
                className="font-mono-tech absolute -top-5 left-0 max-w-full truncate rounded px-1.5 py-0.5 text-[9px] font-medium tracking-tight"
                style={{
                  backgroundColor: 'rgba(6, 7, 10, 0.9)',
                  border: `1px solid ${reticleColor}55`,
                  color: reticleColor,
                }}
              >
                {cursor.selector}
              </div>
            )}

            {/* OCR / Table Extract Horizontal Scanline Sweep */}
            {isScanning && (
              <div className="absolute inset-0 overflow-hidden rounded-md">
                <div
                  className="aether-scanline h-8 w-full"
                  style={{
                    background:
                      'linear-gradient(180deg, transparent 0%, rgba(0, 229, 255, 0.24) 70%, rgba(0, 229, 255, 0.85) 100%)',
                    boxShadow: '0 2px 14px rgba(0, 229, 255, 0.45)',
                  }}
                />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Floating Extracted-Data Chips */}
      <AnimatePresence>
        {floatingChips.map((chip) => {
          const palette = CHIP_TONE_STYLES[chip.tone];
          const anchorRight = chip.x > 50;
          return (
            <div
              key={chip.id}
              className="aether-chip-float font-mono-tech absolute flex max-w-[88%] items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium shadow-lg backdrop-blur-md"
              style={{
                ...(anchorRight
                  ? { right: `${Math.max(4, Math.min(36, 100 - chip.x))}%` }
                  : { left: `${Math.max(4, Math.min(44, chip.x))}%` }),
                top: `${Math.min(82, Math.max(12, chip.y))}%`,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.bg,
                color: palette.text,
              }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: palette.dot, boxShadow: `0 0 8px ${palette.dot}` }}
              />
              <span className="truncate">{chip.text}</span>
            </div>
          );
        })}
      </AnimatePresence>

      {/* 3. Spatial Glide Bot Cursor + Click Ripple + Micro-Tag */}
      <AnimatePresence>
        {showCursor && (
          <motion.div
            initial={{ opacity: 0, left: '50%', top: '50%' }}
            animate={{
              opacity: 1,
              left: `${cursor.x}%`,
              top: `${cursor.y}%`,
            }}
            exit={{ opacity: 0 }}
            transition={cursorSpring}
            className="absolute"
            style={{ transform: 'translate(-2px, -2px)' }}
          >
            {/* Concentric Ripple Click Burst */}
            {isClicking && (
              <>
                <span
                  key={`ripple-a-${cursor.nodeId}-${cursor.action}-${cursor.x}-${cursor.y}`}
                  className="aether-click-ripple absolute left-1 top-1 h-7 w-7 rounded-full border-[1.5px]"
                  style={{
                    borderColor: reticleColor,
                    boxShadow: `0 0 12px ${reticleColor}88`,
                  }}
                />
                <span
                  key={`ripple-b-${cursor.nodeId}-${cursor.action}-${cursor.x}-${cursor.y}`}
                  className="aether-click-ripple absolute left-1 top-1 h-4 w-4 rounded-full border"
                  style={{
                    borderColor: '#ffffff',
                    animationDelay: '70ms',
                  }}
                />
              </>
            )}

            {/* Precision Obsidian + Cyan Cursor SVG */}
            <motion.svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              animate={{ scale: isClicking ? 0.84 : 1 }}
              transition={{ duration: 0.09 }}
              style={{
                filter: `drop-shadow(0 0 8px ${reticleColor}80)`,
              }}
            >
              <path
                d="M4 3L19.5 11.2L12.4 13.4L9.8 20.5L4 3Z"
                fill="#0B0D13"
                stroke={reticleColor}
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <circle cx="9" cy="9" r="1.4" fill="#FFFFFF" />
            </motion.svg>

            {/* Attached Operational Micro-Tag Pill */}
            <div
              className={`font-mono-tech absolute top-4 flex items-center gap-1.5 whitespace-nowrap rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase shadow-lg ${
                cursor.x > 64 ? 'right-4' : 'left-4'
              }`}
              style={{
                backgroundColor: 'rgba(11, 13, 19, 0.92)',
                border: `1px solid ${reticleColor}66`,
                color: '#F4F6FA',
                boxShadow: `0 4px 14px rgba(0,0,0,0.6), 0 0 10px ${reticleColor}22`,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: reticleColor }}
              />
              <span>{cursor.label ?? 'AETHER BOT'}</span>
            </div>

            {/* Live Keystroke Typing Badge */}
            {cursor.action === 'type' && cursor.typingText !== undefined && (
              <div
                className={`font-mono-tech absolute top-10 flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-[10px] ${
                  cursor.x > 64 ? 'right-4' : 'left-4'
                }`}
                style={{
                  backgroundColor: 'rgba(6, 7, 10, 0.94)',
                  border: '1px solid rgba(0, 229, 255, 0.45)',
                  color: '#00E5FF',
                }}
              >
                <span>{cursor.typingText}</span>
                <span className="aether-caret-pulse inline-block h-3 w-0.5 bg-[#00E5FF]" />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}