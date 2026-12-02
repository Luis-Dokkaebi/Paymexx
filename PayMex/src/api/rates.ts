import { gaussian, type Rng } from '../domain/random';

/** Interbank mid rate, CNY per 1 MXN (approx. USD/CNY 7.1 / USD/MXN 18.4). */
export const BASE_MID_RATE = 0.3862;
const VOLATILITY = 0.00012;
const MEAN_REVERSION = 0.04;
const HISTORY_SIZE = 60;

export interface RateFeed {
  readonly current: () => number;
  readonly history: () => readonly number[];
  readonly tick: () => number;
}

/**
 * Mock MXN/CNY feed: mean-reverting random walk around BASE_MID_RATE,
 * mimicking a streaming quote from a liquidity provider.
 */
export function createRateFeed(rng: Rng, start = BASE_MID_RATE): RateFeed {
  let rate = start;
  let history: readonly number[] = [start];

  const tick = (): number => {
    const drift = (BASE_MID_RATE - rate) * MEAN_REVERSION;
    rate = Math.round((rate + drift + gaussian(rng) * VOLATILITY) * 10_000) / 10_000;
    history = [...history, rate].slice(-HISTORY_SIZE);
    return rate;
  };

  return {
    current: () => rate,
    history: () => history,
    tick,
  };
}
