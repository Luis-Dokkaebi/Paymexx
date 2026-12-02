import type { Transfer } from '../domain/types';
import type { AppState, StepId, Store } from '../state';

export interface Actions {
  readonly lockQuote: () => void;
  readonly createOrder: () => void;
  readonly simulateDeposit: () => void;
  readonly reset: () => void;
  readonly goto: (step: StepId) => void;
  readonly openReceipt: (transfer: Transfer) => void;
  /** Rebuilds the current step (e.g. after showing validation errors). */
  readonly rerender: (showErrors?: boolean) => void;
}

export interface StepContext {
  readonly store: Store;
  readonly actions: Actions;
  /** When true, the step shows validation errors for every field. */
  readonly showErrors: boolean;
}

export interface StepView {
  readonly el: HTMLElement;
  /** Cheap update for live values (rate, countdown) without losing input focus. */
  readonly update?: (state: AppState) => void;
}
