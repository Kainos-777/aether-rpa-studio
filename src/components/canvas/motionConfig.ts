export const MOTION_SPRINGS = {
  snappy: { type: 'spring' as const, stiffness: 520, damping: 34, mass: 0.7 },
  fluid: { type: 'spring' as const, stiffness: 280, damping: 28, mass: 0.9 },
  magnetic: { type: 'spring' as const, stiffness: 420, damping: 24, mass: 0.6 },
  cursorGlide: { type: 'spring' as const, stiffness: 170, damping: 24, mass: 0.85 },
};