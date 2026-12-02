export type LayerKind = 'input' | 'hidden' | 'output';

export interface PanelBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface LayerGeometry {
  readonly kind: LayerKind;
  readonly x: number;
  readonly ys: readonly number[];
  readonly spacing: number;
  readonly radius: number;
  readonly panel: PanelBox;
}

const MARGIN = 6;
const HEADER = 64;
const PANEL_GAP = 28;

const SPACING: Record<LayerKind, { max: number; radius: [number, number, number] }> = {
  input: { max: 30, radius: [0.3, 4, 8] },
  hidden: { max: 17, radius: [0.34, 2.4, 6.5] },
  output: { max: 44, radius: [0.34, 6, 15] },
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function kindOf(index: number, count: number): LayerKind {
  if (index === 0) return 'input';
  return index === count - 1 ? 'output' : 'hidden';
}

/**
 * Places every layer in its own bordered panel, like the reference video:
 * nodes sit at the right edge of their panel; inputs/hidden have labels to
 * the left, outputs to the right.
 */
export function computeLayout(width: number, height: number, sizes: readonly number[]): LayerGeometry[] {
  const count = sizes.length;
  const firstX = Math.max(170, width * 0.17);
  const lastX = width - Math.max(200, width * 0.15);
  const step = (lastX - firstX) / (count - 1);
  const top = MARGIN;
  const bottom = height - MARGIN;
  const usable = bottom - top - HEADER - 24;
  const centerY = top + HEADER + (bottom - top - HEADER) / 2;

  return sizes.map((n, l) => {
    const kind = kindOf(l, count);
    const x = firstX + step * l;
    const conf = SPACING[kind];
    const spacing = n > 1 ? Math.min(conf.max, usable / (n - 1)) : 0;
    const [factor, rMin, rMax] = conf.radius;
    const radius = clamp(spacing * factor || rMax, rMin, rMax);
    const startY = centerY - (spacing * (n - 1)) / 2;
    const ys = Array.from({ length: n }, (_, i) => startY + i * spacing);

    const panelLeft = l === 0 ? MARGIN : firstX + step * (l - 1) + PANEL_GAP;
    const panelRight = kind === 'output' ? width - MARGIN : x + 22;
    return {
      kind,
      x,
      ys,
      spacing,
      radius,
      panel: { x: panelLeft, y: top, w: panelRight - panelLeft, h: bottom - top },
    };
  });
}

export interface NodeHit {
  readonly layer: number;
  readonly index: number;
}

export function hitTest(layout: readonly LayerGeometry[], px: number, py: number): NodeHit | null {
  for (let l = 0; l < layout.length; l++) {
    const g = layout[l];
    if (Math.abs(px - g.x) > g.radius + 4) continue;
    for (let i = 0; i < g.ys.length; i++) {
      if (Math.hypot(px - g.x, py - g.ys[i]) <= g.radius + 4) return { layer: l, index: i };
    }
  }
  return null;
}
