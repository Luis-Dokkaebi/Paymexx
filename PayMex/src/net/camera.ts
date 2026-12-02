/** 2D view transform for the network canvas: screen = world * scale + (tx, ty). */
export interface Camera {
  readonly scale: number;
  readonly tx: number;
  readonly ty: number;
}

export const IDENTITY: Camera = { scale: 1, tx: 0, ty: 0 };
export const MIN_SCALE = 1;
export const MAX_SCALE = 4;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Keeps the zoomed world covering the whole viewport (no empty borders). */
export function clampCamera(cam: Camera, width: number, height: number): Camera {
  const scale = clamp(cam.scale, MIN_SCALE, MAX_SCALE);
  return {
    scale,
    tx: clamp(cam.tx, width - width * scale, 0),
    ty: clamp(cam.ty, height - height * scale, 0),
  };
}

/** Zooms by `factor` keeping the world point under (px, py) fixed on screen. */
export function zoomAt(cam: Camera, factor: number, px: number, py: number, width: number, height: number): Camera {
  const scale = clamp(cam.scale * factor, MIN_SCALE, MAX_SCALE);
  const wx = (px - cam.tx) / cam.scale;
  const wy = (py - cam.ty) / cam.scale;
  return clampCamera({ scale, tx: px - wx * scale, ty: py - wy * scale }, width, height);
}

export function panBy(cam: Camera, dx: number, dy: number, width: number, height: number): Camera {
  return clampCamera({ ...cam, tx: cam.tx + dx, ty: cam.ty + dy }, width, height);
}

/** Centers the camera on a world point at the given scale. */
export function focusOn(wx: number, wy: number, scale: number, width: number, height: number): Camera {
  return clampCamera({ scale, tx: width / 2 - wx * scale, ty: height / 2 - wy * scale }, width, height);
}

export function toWorld(cam: Camera, px: number, py: number): { x: number; y: number } {
  return { x: (px - cam.tx) / cam.scale, y: (py - cam.ty) / cam.scale };
}
