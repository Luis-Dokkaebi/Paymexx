import { clampCamera, focusOn, IDENTITY, MAX_SCALE, panBy, toWorld, zoomAt } from '../src/net/camera';
import { createTransfer } from '../src/api/transfers';
import { DEMO_RECIPIENT, DEMO_SENDER, toRecipient, toSender } from '../src/domain/forms';
import { buildQuote } from '../src/domain/fx';
import { createRng } from '../src/domain/random';
import { STAGES } from '../src/domain/types';
import { computeInputs, INPUT_LABELS, targetIndex } from '../src/net/features';
import { computeLayout, hitTest, kindOf } from '../src/net/layout';
import {
  activate,
  createNetwork,
  forward,
  nextActivation,
  normalize,
  softmax,
  stageProbabilities,
} from '../src/net/model';
import { createStore, currentStage, initialState } from '../src/state';

const SIZES = [12, 48, 48, 48, 8];

describe('network model', () => {
  test('builds weight matrices of the right shape', () => {
    const net = createNetwork(SIZES, createRng(1));
    expect(net.weights.map((w) => w.length)).toEqual([12 * 48, 48 * 48, 48 * 48, 48 * 8]);
  });

  test('forward returns one activation vector per layer; softmax output sums to 1', () => {
    const net = createNetwork(SIZES, createRng(1));
    const out = forward(net, new Array(12).fill(0.5), ['Linear', 'ReLU', 'ReLU', 'Tanh', 'Softmax']);
    expect(out.map((l) => l.length)).toEqual(SIZES);
    expect(out[4].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(out[1].every((v) => v >= 0)).toBe(true);
  });

  test('activation functions', () => {
    expect(activate([-1, 2], 'ReLU')).toEqual([0, 2]);
    expect(activate([0], 'Sigmoid')).toEqual([0.5]);
    expect(activate([0], 'Tanh')).toEqual([0]);
    expect(activate([3], 'Linear')).toEqual([3]);
    expect(softmax([1, 1])).toEqual([0.5, 0.5]);
    expect(nextActivation('Linear')).toBe('ReLU');
    expect(nextActivation('Sigmoid')).toBe('Linear');
    expect(normalize([2, -4])).toEqual([0.5, 1]);
  });

  test('stage probabilities make the real stage win with ~0.95', () => {
    const p = stageProbabilities([0.1, 0.4, 0.2, 0.1, 0.05, 0.05, 0.05, 0.05], 5);
    expect(p.indexOf(Math.max(...p))).toBe(5);
    expect(p[5]).toBeGreaterThan(0.9);
  });
});

describe('layout', () => {
  test('places layers left to right with nodes inside the canvas', () => {
    const layout = computeLayout(1400, 800, SIZES);
    expect(layout.map((g) => g.kind)).toEqual(['input', 'hidden', 'hidden', 'hidden', 'output']);
    for (let i = 1; i < layout.length; i++) expect(layout[i].x).toBeGreaterThan(layout[i - 1].x);
    for (const g of layout) {
      expect(g.ys[0]).toBeGreaterThan(0);
      expect(g.ys.at(-1)!).toBeLessThan(800);
    }
    expect(kindOf(0, 3)).toBe('input');
  });

  test('hit testing finds nodes', () => {
    const layout = computeLayout(1400, 800, SIZES);
    const g = layout[4];
    expect(hitTest(layout, g.x, g.ys[2])).toEqual({ layer: 4, index: 2 });
    expect(hitTest(layout, 1, 1)).toBeNull();
  });
});

describe('features and state', () => {
  test('inputs are 12 values in 0..1 and stage drives the target neuron', () => {
    const state = initialState(0.3862, []);
    const inputs = computeInputs(state, Date.now(), () => 0.5);
    expect(inputs).toHaveLength(INPUT_LABELS.length);
    expect(inputs.every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(targetIndex(state)).toBe(STAGES.indexOf('Cotización'));

    const transfer = createTransfer(
      {
        quote: buildQuote(10_000, 0.3862, 0, 'q'),
        sender: toSender(DEMO_SENDER),
        recipient: toRecipient(DEMO_RECIPIENT),
        purpose: 'viaje',
      },
      0,
      createRng(1),
    );
    const paid = { ...state, transfer: { ...transfer, stage: 'SPEIRecibido' as const } };
    expect(currentStage(paid)).toBe('SPEIRecibido');
    expect(computeInputs(paid, 0, () => 0.5)[7]).toBeGreaterThan(0.85);
  });

  test('store notifies subscribers with previous state', () => {
    const store = createStore(initialState(0.38, []));
    const seen: number[] = [];
    const off = store.subscribe((s, p) => seen.push(s.sendMxn - p.sendMxn));
    store.update({ sendMxn: 10_500 });
    off();
    store.update({ sendMxn: 1 });
    expect(seen).toEqual([500]);
  });
});

describe('camera', () => {
  test('zooming keeps the point under the cursor fixed', () => {
    const cam = zoomAt(IDENTITY, 2, 300, 200, 1000, 800);
    expect(cam.scale).toBe(2);
    const w = toWorld(cam, 300, 200);
    expect(w.x).toBeCloseTo(300);
    expect(w.y).toBeCloseTo(200);
  });

  test('scale and pan are clamped so the view never shows empty borders', () => {
    expect(zoomAt(IDENTITY, 0.2, 0, 0, 1000, 800)).toEqual(IDENTITY);
    expect(zoomAt(IDENTITY, 50, 0, 0, 1000, 800).scale).toBe(MAX_SCALE);
    const zoomed = { scale: 2, tx: 0, ty: 0 };
    expect(panBy(zoomed, 500, 500, 1000, 800)).toEqual(zoomed);
    expect(panBy(zoomed, -5000, -5000, 1000, 800)).toEqual({ scale: 2, tx: -1000, ty: -800 });
    expect(clampCamera({ scale: 1, tx: -50, ty: 30 }, 1000, 800)).toEqual(IDENTITY);
  });

  test('focusOn centers a world point', () => {
    const cam = focusOn(500, 400, 2, 1000, 800);
    expect(toWorld(cam, 500, 400)).toEqual({ x: 500, y: 400 });
  });
});
