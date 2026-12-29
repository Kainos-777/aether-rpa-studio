import type { NodePortType, RpaNode } from '../../types/rpa';

export const NODE_WIDTH = 248;
export const NODE_HEIGHT = 114;
export const GRID_SNAP = 12;

export function snapToGrid(value: number, gridSize = GRID_SNAP): number {
  return Math.round(value / gridSize) * gridSize;
}

export function getPortPosition(
  node: RpaNode,
  portType: NodePortType
): { x: number; y: number } {
  const { x, y } = node.position;
  switch (portType) {
    case 'in':
      return { x, y: y + NODE_HEIGHT * 0.5 };
    case 'true':
      return { x: x + NODE_WIDTH, y: y + NODE_HEIGHT * 0.34 };
    case 'false':
      return { x: x + NODE_WIDTH, y: y + NODE_HEIGHT * 0.68 };
    case 'out':
    default:
      return { x: x + NODE_WIDTH, y: y + NODE_HEIGHT * 0.5 };
  }
}

export function buildBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { path: string; midX: number; midY: number } {
  const dx = Math.max(64, Math.abs(x2 - x1) * 0.45);
  const cx1 = x1 + dx;
  const cy1 = y1;
  const cx2 = x2 - dx;
  const cy2 = y2;

  const path = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;

  // Cubic Bezier midpoint at t = 0.5
  const midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
  const midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;

  return { path, midX, midY };
}

export function getNodeConfigPreview(node: RpaNode): string {
  const cfg = node.config ?? {};
  if (typeof cfg.url === 'string' && cfg.url) {
    return cfg.url.replace(/^https?:\/\//, '');
  }
  if (typeof cfg.expression === 'string' && cfg.expression) {
    return cfg.expression;
  }
  if (typeof cfg.selector === 'string' && cfg.selector) {
    return cfg.selector;
  }
  if (typeof cfg.destination === 'string' && cfg.destination) {
    return cfg.destination;
  }
  if (typeof cfg.channel === 'string' && cfg.channel) {
    return `${cfg.channel}${cfg.severity ? ` · ${String(cfg.severity).toUpperCase()}` : ''}`;
  }
  if (typeof cfg.operation === 'string' && cfg.operation) {
    return cfg.operation;
  }
  if (typeof cfg.model === 'string' && cfg.model) {
    return cfg.model;
  }
  if (typeof cfg.cron === 'string' && cfg.cron) {
    return `${cfg.cron} (${String(cfg.timezone ?? 'UTC')})`;
  }
  if (typeof cfg.endpoint === 'string' && cfg.endpoint) {
    return `${String(cfg.method ?? 'POST')} ${cfg.endpoint}`;
  }
  if (typeof cfg.mapping === 'string' && cfg.mapping) {
    return cfg.mapping;
  }
  if (typeof cfg.collection === 'string' && cfg.collection) {
    return `each ${cfg.collection}`;
  }
  return node.subtitle ?? node.type;
}