import { EMPTY_RECIPIENT, EMPTY_SENDER, type RecipientForm, type SenderForm } from './domain/forms';
import type { Quote, Stage, Transfer } from './domain/types';

export type StepId = 'quote' | 'recipient' | 'sender' | 'pay' | 'track';

export interface AppState {
  readonly midRate: number;
  readonly rateHistory: readonly number[];
  readonly sendMxn: number;
  readonly quote: Quote | null;
  readonly recipient: RecipientForm;
  readonly sender: SenderForm;
  readonly step: StepId;
  readonly transfer: Transfer | null;
  readonly history: readonly Transfer[];
}

export const DEFAULT_SEND_MXN = 10_000;

export function initialState(midRate: number, history: readonly Transfer[]): AppState {
  return {
    midRate,
    rateHistory: [midRate],
    sendMxn: DEFAULT_SEND_MXN,
    quote: null,
    recipient: EMPTY_RECIPIENT,
    sender: EMPTY_SENDER,
    step: 'quote',
    transfer: null,
    history,
  };
}

/** Stage shown by the output layer. */
export function currentStage(state: AppState): Stage {
  return state.transfer?.stage ?? 'Cotización';
}

export type Listener = (state: AppState, prev: AppState) => void;

export interface Store {
  readonly get: () => AppState;
  readonly update: (patch: Partial<AppState>) => void;
  readonly subscribe: (listener: Listener) => () => void;
}

export function createStore(initial: AppState): Store {
  let state = initial;
  let listeners: readonly Listener[] = [];
  return {
    get: () => state,
    update: (patch) => {
      const prev = state;
      state = { ...state, ...patch };
      listeners.forEach((fn) => fn(state, prev));
    },
    subscribe: (listener) => {
      listeners = [...listeners, listener];
      return () => {
        listeners = listeners.filter((fn) => fn !== listener);
      };
    },
  };
}
