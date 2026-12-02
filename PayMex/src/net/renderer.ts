import { clampCamera, focusOn, IDENTITY, panBy, toWorld, zoomAt, type Camera } from './camera';
import { computeLayout, hitTest, type LayerGeometry } from './layout';
import type { Activation, Network } from './model';

export interface LayerSpec {
  readonly title: string;
  readonly activation: Activation;
  readonly labels: readonly string[];
  readonly clickable: boolean;
}

export interface NetFrame {
  /** Per-layer display activations, normalized 0..1. */
  readonly layers: readonly (readonly number[])[];
  /** Raw (non-normalized) activations, shown in the tooltip. */
  readonly raw: readonly (readonly number[])[];
  readonly outputs: readonly number[];
  readonly winner: number;
  readonly sparklines: readonly (readonly number[])[];
}

interface Packet {
  readonly path: readonly number[];
  readonly speed: number;
  t: number;
}

const FONT = 'Menlo, Monaco, "SF Mono", Consolas, monospace';
const PEACH = '255, 178, 122';
const PURPLE = '178, 102, 255';
const PEACH_ALPHA = [0.1, 0.18, 0.3, 0.46, 0.7];
const PURPLE_ALPHA = [0.05, 0.09, 0.15, 0.23, 0.34];
const LINE_REFRESH_MS = 110;
const FONT_MAX = { input: 13.5, hidden: 12.5, output: 17 } as const;
const MAX_PACKETS = 260;

export class NetworkView {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly lines = document.createElement('canvas');
  private readonly sharp = document.createElement('canvas');
  private readonly tip = document.createElement('div');
  private readonly panels: HTMLElement[] = [];
  private layout: LayerGeometry[] = [];
  private frame: NetFrame | null = null;
  private displayOut: number[] = [];
  private packets: Packet[] = [];
  private linesDrawnAt = 0;
  private linesDirty = true;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private lastTime = 0;
  private ambientAcc = 0;
  private cam: Camera = IDENTITY;
  private drag: { x: number; y: number } | null = null;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private readonly root: HTMLElement,
    private readonly net: Network,
    private specs: readonly LayerSpec[],
    private readonly onToggleActivation: (layer: number) => void,
  ) {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D no disponible');
    this.ctx = ctx;
    this.canvas.className = 'net-canvas';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Red neuronal que procesa el envío de México a China');
    this.tip.className = 'net-tip';
    this.root.append(this.canvas, this.tip);
    this.buildPanels();
    new ResizeObserver(() => this.resize()).observe(this.root);
    this.canvas.addEventListener('mousemove', (e) => this.onHover(e));
    this.canvas.addEventListener('mouseleave', () => (this.tip.style.opacity = '0'));
    this.bindZoom();
    this.resize();
    requestAnimationFrame((t) => this.loop(t));
  }

  setSpecs(specs: readonly LayerSpec[]): void {
    this.specs = specs;
    specs.forEach((spec, l) => {
      const btn = this.panels[l].querySelector<HTMLElement>('.act');
      if (btn) btn.textContent = spec.activation;
    });
    this.linesDirty = true;
  }

  setFrame(frame: NetFrame): void {
    if (this.displayOut.length !== frame.outputs.length) this.displayOut = [...frame.outputs];
    this.frame = frame;
    this.linesDirty = true;
  }

  /** Zooms around the viewport center (buttons). */
  zoomBy(factor: number): void {
    this.setCamera(zoomAt(this.cam, factor, this.width / 2, this.height / 2, this.width, this.height));
  }

  resetView(): void {
    this.setCamera(IDENTITY);
  }

  /** Zooms into a layer, centered on its neurons (e.g. the output layer). */
  focusLayer(layer: number, scale = 2): void {
    const g = this.layout[layer];
    if (!g) return;
    const top = g.ys[0] - g.radius * 2;
    const bottom = g.ys[g.ys.length - 1] + g.radius * 2;
    const fit = Math.min(scale, (this.height * 0.92) / (bottom - top));
    const midX = g.kind === 'output' ? g.x + 90 : g.x - 40;
    this.setCamera(focusOn(midX, (top + bottom) / 2, fit, this.width, this.height));
  }

  get zoom(): number {
    return this.cam.scale;
  }

  private setCamera(cam: Camera): void {
    this.cam = clampCamera(cam, this.width, this.height);
    this.placePanels();
    this.linesDirty = true;
    this.linesDrawnAt = 0;
    this.root.classList.toggle('zoomed', this.cam.scale > 1.001);
  }

  private bindZoom(): void {
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const factor = Math.exp(-e.deltaY * 0.0015);
        this.setCamera(zoomAt(this.cam, factor, e.clientX - rect.left, e.clientY - rect.top, this.width, this.height));
      },
      { passive: false },
    );
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || this.cam.scale <= 1) return;
      this.drag = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture(e.pointerId);
      this.canvas.style.cursor = 'grabbing';
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      this.setCamera(panBy(this.cam, e.clientX - this.drag.x, e.clientY - this.drag.y, this.width, this.height));
      this.drag = { x: e.clientX, y: e.clientY };
    });
    const end = (): void => {
      this.drag = null;
      this.canvas.style.cursor = this.cam.scale > 1 ? 'grab' : 'default';
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
    this.canvas.addEventListener('dblclick', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      this.setCamera(this.cam.scale > 1.5 ? IDENTITY : zoomAt(this.cam, 2.2 / this.cam.scale, px, py, this.width, this.height));
    });
  }

  private placePanels(): void {
    const { scale, tx, ty } = this.cam;
    this.layout.forEach((g, l) => {
      const st = this.panels[l].style;
      st.left = `${g.panel.x * scale + tx}px`;
      st.top = `${g.panel.y * scale + ty}px`;
      st.width = `${g.panel.w * scale}px`;
      st.height = `${g.panel.h * scale}px`;
    });
  }

  /** Fires a burst of signals travelling through the network to the winner. */
  pulse(count = 90): void {
    for (let k = 0; k < count; k++) this.spawnPacket(0.55 + Math.random() * 0.6);
  }

  private buildPanels(): void {
    this.specs.forEach((spec, l) => {
      const panel = document.createElement('div');
      panel.className = 'net-panel';
      const head = document.createElement('div');
      head.className = 'net-head';
      const title = document.createElement('div');
      title.textContent = spec.title;
      const neurons = document.createElement('div');
      neurons.textContent = `Neuronas: ${spec.labels.length}`;
      const act = document.createElement(spec.clickable ? 'button' : 'div');
      act.className = 'act-line';
      act.innerHTML = 'Activación: <span class="act"></span>';
      act.querySelector('.act')!.textContent = spec.activation;
      if (spec.clickable) {
        act.append(' (click)');
        act.setAttribute('aria-label', `Cambiar activación de ${spec.title}`);
        act.addEventListener('click', () => this.onToggleActivation(l));
      }
      head.append(title, neurons, act);
      panel.append(head);
      this.root.append(panel);
      this.panels.push(panel);
    });
  }

  private resize(): void {
    const rect = this.root.getBoundingClientRect();
    this.width = Math.max(320, rect.width);
    this.height = Math.max(320, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [this.canvas, this.lines, this.sharp]) {
      c.width = Math.round(this.width * this.dpr);
      c.height = Math.round(this.height * this.dpr);
    }
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.layout = computeLayout(this.width, this.height, this.net.sizes);
    this.setCamera(this.cam);
  }

  private loop(time: number): void {
    const dt = Math.min(0.05, (time - this.lastTime) / 1000 || 0);
    this.lastTime = time;
    if (this.linesDirty && time - this.linesDrawnAt > LINE_REFRESH_MS) {
      this.drawLines();
      this.linesDrawnAt = time;
      this.linesDirty = false;
    }
    this.tickPackets(dt);
    this.draw(time);
    requestAnimationFrame((t) => this.loop(t));
  }

  private drawLines(): void {
    const frame = this.frame;
    const sctx = this.sharp.getContext('2d')!;
    const { scale, tx, ty } = this.cam;
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, this.sharp.width, this.sharp.height);
    sctx.setTransform(this.dpr * scale, 0, 0, this.dpr * scale, this.dpr * tx, this.dpr * ty);
    sctx.globalCompositeOperation = 'lighter';
    sctx.lineWidth = 0.9 / Math.sqrt(scale);
    const last = this.layout.length - 2;

    for (let l = 0; l <= last; l++) {
      const from = this.layout[l];
      const to = this.layout[l + 1];
      const nIn = from.ys.length;
      const w = this.net.weights[l];
      const peach = l === 0 || l === last;
      const buckets = PEACH_ALPHA.map(() => new Path2D());
      const actIn = frame?.layers[l];
      const actOut = frame?.layers[l + 1];

      for (let j = 0; j < to.ys.length; j++) {
        const outBoost = l === last && frame && j === frame.winner ? 2.2 : 1;
        for (let i = 0; i < nIn; i++) {
          const s = Math.abs(w[j * nIn + i]) * (0.3 + (actIn?.[i] ?? 0.5)) * (0.55 + (actOut?.[j] ?? 0.5) * 0.45) * outBoost;
          const b = Math.min(4, Math.floor(s * (peach ? 12 : 11)));
          buckets[b].moveTo(from.x, from.ys[i]);
          buckets[b].lineTo(to.x, to.ys[j]);
        }
      }
      const color = peach ? PEACH : PURPLE;
      const alphas = peach ? PEACH_ALPHA : PURPLE_ALPHA;
      buckets.forEach((path, b) => {
        sctx.strokeStyle = `rgba(${color}, ${alphas[b]})`;
        sctx.stroke(path);
      });
    }

    const lctx = this.lines.getContext('2d')!;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, this.lines.width, this.lines.height);
    lctx.globalCompositeOperation = 'lighter';
    lctx.filter = `blur(${5 * this.dpr}px)`;
    lctx.globalAlpha = 0.9;
    lctx.drawImage(this.sharp, 0, 0);
    lctx.filter = 'none';
    lctx.globalAlpha = 1;
    lctx.drawImage(this.sharp, 0, 0);
  }

  private spawnPacket(speedFactor: number): void {
    if (this.packets.length >= MAX_PACKETS || !this.frame) return;
    const path = this.layout.map((g, l) =>
      l === this.layout.length - 1 && Math.random() < 0.8 ? this.frame!.winner : Math.floor(Math.random() * g.ys.length),
    );
    this.packets.push({ path, speed: (this.layout.length - 1) / 1.7 * speedFactor, t: 0 });
  }

  private tickPackets(dt: number): void {
    if (!this.reducedMotion) {
      this.ambientAcc += dt;
      while (this.ambientAcc > 0.12) {
        this.ambientAcc -= 0.12;
        this.spawnPacket(0.5 + Math.random() * 0.3);
      }
    }
    const end = this.layout.length - 1;
    this.packets = this.packets.filter((p) => {
      p.t += p.speed * dt;
      return p.t < end;
    });
    if (this.frame) {
      this.frame.outputs.forEach((v, i) => {
        this.displayOut[i] += (v - this.displayOut[i]) * Math.min(1, dt * 4);
      });
    }
  }

  private draw(time: number): void {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.lines, 0, 0);
    const { scale, tx, ty } = this.cam;
    ctx.setTransform(this.dpr * scale, 0, 0, this.dpr * scale, this.dpr * tx, this.dpr * ty);
    this.drawPackets();
    this.layout.forEach((g, l) => this.drawLayer(g, l, time));
  }

  private drawPackets(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.packets) {
      const seg = Math.floor(p.t);
      const f = p.t - seg;
      const a = this.layout[seg];
      const b = this.layout[seg + 1];
      const x = a.x + (b.x - a.x) * f;
      const y = a.ys[p.path[seg]] + (b.ys[p.path[seg + 1]] - a.ys[p.path[seg]]) * f;
      const color = seg === 0 || seg === this.layout.length - 2 ? PEACH : '235, 200, 255';
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 7);
      glow.addColorStop(0, `rgba(${color}, 0.9)`);
      glow.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(x - 7, y - 7, 14, 14);
    }
    ctx.restore();
  }

  private drawLayer(g: LayerGeometry, l: number, time: number): void {
    const ctx = this.ctx;
    const spec = this.specs[l];
    const acts = this.frame?.layers[l];
    const fs = Math.max(8.5, Math.min(FONT_MAX[g.kind], g.spacing * 0.68));
    ctx.font = `${fs}px ${FONT}`;
    ctx.textBaseline = 'middle';

    g.ys.forEach((y, i) => {
      const act = acts?.[i] ?? 0.5;
      if (g.kind === 'output') {
        this.drawOutputNode(g, i, y, fs, time);
        return;
      }
      this.drawNode(g.x, y, g.radius, 0.55 + act * 0.45);
      if (g.spacing < 7) return;
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(236, 238, 255, 0.92)';
      if (g.kind === 'input') {
        const sparkW = 40;
        const sparkX = g.x - g.radius - 7 - sparkW;
        this.drawSparkline(sparkX, y - 8, sparkW, 16, this.frame?.sparklines[i] ?? []);
        ctx.fillText(spec.labels[i], sparkX - 6, y);
      } else {
        ctx.fillText(spec.labels[i], g.x - g.radius - 4, y);
      }
    });
  }

  private drawNode(x: number, y: number, r: number, brightness: number): void {
    const ctx = this.ctx;
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    grad.addColorStop(0, `rgba(255, 252, 240, ${brightness})`);
    grad.addColorStop(1, `rgba(255, 205, 150, ${brightness})`);
    ctx.save();
    ctx.shadowColor = 'rgba(255, 190, 130, 0.8)';
    ctx.shadowBlur = r * 1.6;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawOutputNode(g: LayerGeometry, i: number, y: number, fs: number, time: number): void {
    const ctx = this.ctx;
    const isWinner = this.frame?.winner === i;
    const r = g.radius * (isWinner ? 1 + Math.sin(time / 260) * 0.06 : 1);
    const fill = ctx.createRadialGradient(g.x - r * 0.3, y - r * 0.3, 0, g.x, y, r);
    fill.addColorStop(0, '#fffbe0');
    fill.addColorStop(1, isWinner ? '#f7e15a' : '#f3cf6e');
    ctx.save();
    ctx.shadowColor = isWinner ? 'rgba(255, 240, 120, 0.95)' : 'rgba(255, 210, 120, 0.6)';
    ctx.shadowBlur = r * (isWinner ? 2.2 : 1.2);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(g.x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const value = this.displayOut[i] ?? 0;
    ctx.font = `${Math.max(7, r * 0.72)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4a3600';
    ctx.fillText(value.toFixed(2), g.x, y + 0.5);

    ctx.font = `${fs}px ${FONT}`;
    ctx.textAlign = 'left';
    const label = this.specs[this.specs.length - 1].labels[i];
    const lx = g.x + r + 9;
    if (isWinner) {
      const w = ctx.measureText(label).width;
      ctx.fillStyle = '#f2e35b';
      ctx.fillRect(lx - 4, y - fs * 0.75, w + 8, fs * 1.5);
      ctx.fillStyle = '#2b2400';
    } else {
      ctx.fillStyle = 'rgba(240, 238, 255, 0.95)';
    }
    ctx.fillText(label, lx, y + 0.5);
  }

  private drawSparkline(x: number, y: number, w: number, h: number, values: readonly number[]): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(16, 52, 120, 0.75)';
    ctx.strokeStyle = 'rgba(90, 225, 205, 0.85)';
    ctx.lineWidth = 1;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (values.length > 1) {
      ctx.beginPath();
      values.forEach((v, k) => {
        const px = x + 2 + (k / (values.length - 1)) * (w - 4);
        const py = y + h - 2 - v * (h - 4);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = 'rgba(110, 255, 225, 0.95)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private onHover(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const world = toWorld(this.cam, px, py);
    const hit = this.drag ? null : hitTest(this.layout, world.x, world.y);
    if (!hit || !this.frame) {
      this.tip.style.opacity = '0';
      if (!this.drag) this.canvas.style.cursor = this.cam.scale > 1 ? 'grab' : 'default';
      return;
    }
    const spec = this.specs[hit.layer];
    const isOut = hit.layer === this.layout.length - 1;
    const value = isOut ? this.frame.outputs[hit.index] : this.frame.raw[hit.layer][hit.index];
    this.tip.textContent = `${spec.labels[hit.index]} · ${isOut ? 'p' : 'a'} = ${value.toFixed(3)}`;
    this.tip.style.left = `${px + 14}px`;
    this.tip.style.top = `${py - 10}px`;
    this.tip.style.opacity = '1';
    this.canvas.style.cursor = 'crosshair';
  }
}
