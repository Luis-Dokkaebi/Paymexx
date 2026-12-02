import { gaussian, type Rng } from '../domain/random';

export type Activation = 'Linear' | 'ReLU' | 'Tanh' | 'Sigmoid' | 'Softmax';

/** Activations a user can cycle through by clicking a panel header. */
export const CYCLE: readonly Activation[] = ['Linear', 'ReLU', 'Tanh', 'Sigmoid'];

export function nextActivation(current: Activation): Activation {
  const i = CYCLE.indexOf(current);
  return CYCLE[(i + 1) % CYCLE.length];
}

export interface Network {
  readonly sizes: readonly number[];
  /** weights[l][j * sizes[l] + i] connects neuron i of layer l to neuron j of layer l+1. */
  readonly weights: readonly Float32Array[];
  readonly biases: readonly Float32Array[];
}

export function createNetwork(sizes: readonly number[], rng: Rng): Network {
  const weights: Float32Array[] = [];
  const biases: Float32Array[] = [];
  for (let l = 0; l < sizes.length - 1; l++) {
    const fanIn = sizes[l];
    const fanOut = sizes[l + 1];
    const scale = Math.sqrt(2 / (fanIn + fanOut));
    const w = new Float32Array(fanIn * fanOut);
    for (let k = 0; k < w.length; k++) w[k] = gaussian(rng) * scale;
    const b = new Float32Array(fanOut);
    for (let k = 0; k < b.length; k++) b[k] = gaussian(rng) * 0.05;
    weights.push(w);
    biases.push(b);
  }
  return { sizes, weights, biases };
}

export function softmax(values: readonly number[]): number[] {
  const max = Math.max(...values);
  const exps = values.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

export function activate(values: readonly number[], fn: Activation): number[] {
  switch (fn) {
    case 'Linear':
      return [...values];
    case 'ReLU':
      return values.map((v) => Math.max(0, v));
    case 'Tanh':
      return values.map((v) => Math.tanh(v));
    case 'Sigmoid':
      return values.map((v) => 1 / (1 + Math.exp(-v)));
    case 'Softmax':
      return softmax(values);
  }
}

/**
 * Forward pass. Returns activations for every layer (index 0 = input).
 * `activations[l]` is applied to layer l (input layer included).
 */
export function forward(
  net: Network,
  input: readonly number[],
  activations: readonly Activation[],
): number[][] {
  const layers: number[][] = [activate(input, activations[0])];
  for (let l = 0; l < net.weights.length; l++) {
    const prev = layers[l];
    const nIn = net.sizes[l];
    const nOut = net.sizes[l + 1];
    const w = net.weights[l];
    const z: number[] = new Array(nOut);
    for (let j = 0; j < nOut; j++) {
      let sum = net.biases[l][j];
      for (let i = 0; i < nIn; i++) sum += w[j * nIn + i] * prev[i];
      z[j] = sum * 2.2;
    }
    layers.push(activate(z, activations[l + 1]));
  }
  return layers;
}

/** Logit bonus for the neuron of the current transfer stage. */
const TARGET_BONUS = 5.4;

/**
 * The visualizer is a mock: final probabilities mix the network's raw output
 * with a strong prior on the real transfer stage, so the winner is always the
 * true stage (~0.95) while the other classes still flicker with the input.
 */
export function stageProbabilities(rawOutput: readonly number[], target: number): number[] {
  const logits = rawOutput.map((v, i) => v * 0.35 + (i === target ? TARGET_BONUS : 0));
  return softmax(logits);
}

/** Scales a layer into 0..1 for drawing brightness. */
export function normalize(values: readonly number[]): number[] {
  const max = Math.max(1e-6, ...values.map(Math.abs));
  return values.map((v) => Math.abs(v) / max);
}
