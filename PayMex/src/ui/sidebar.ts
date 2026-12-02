import { formatCny } from '../domain/fx';
import { dateCdmx } from '../domain/time';
import type { AppState, StepId, Store } from '../state';
import type { Actions, StepContext, StepView } from './context';
import { h } from './h';
import { payStep } from './steps/pay';
import { quoteStep } from './steps/quote';
import { recipientStep } from './steps/recipient';
import { senderStep } from './steps/sender';
import { trackStep } from './steps/track';

const STEPS: readonly (readonly [StepId, string, (ctx: StepContext) => StepView])[] = [
  ['quote', 'Cotizar', quoteStep],
  ['recipient', 'Destinatario', recipientStep],
  ['sender', 'Remitente', senderStep],
  ['pay', 'Pago SPEI', payStep],
  ['track', 'Rastreo', trackStep],
];

export interface Sidebar {
  /** Rebuild the current step; `showErrors` highlights invalid fields. */
  readonly render: (showErrors?: boolean) => void;
}

export function mountSidebar(root: HTMLElement, store: Store, actions: Actions): Sidebar {
  const steps = h('ol', { class: 'steps' });
  const body = h('div', { class: 'step-body' });
  const history = h('div', { class: 'history' });
  root.append(
    h(
      'div',
      { class: 'side-head' },
      h('div', { class: 'side-title' }, 'PayMex · Envío'),
      h('div', {}, 'Ruta: México 🇲🇽 → China 🇨🇳'),
      h('div', {}, 'Modo: Sandbox (mock)'),
    ),
    steps,
    body,
    history,
  );

  let view: StepView | null = null;

  const renderSteps = (state: AppState): void => {
    const current = STEPS.findIndex(([id]) => id === state.step);
    steps.replaceChildren(
      ...STEPS.map(([, label], i) => h('li', { class: i === current ? 'on' : i < current ? 'done' : '' }, `${i + 1}. ${label}`)),
    );
  };

  const renderHistory = (state: AppState): void => {
    if (state.history.length === 0) {
      history.replaceChildren();
      return;
    }
    history.replaceChildren(
      h('div', { class: 'lbl' }, 'Historial'),
      ...state.history.slice(0, 6).map((t) =>
        h(
          'button',
          {
            class: 'hist',
            type: 'button',
            onClick: () => store.update({ transfer: t, quote: t.draft.quote, step: 'track' }),
          },
          h('span', { class: 'mono' }, t.id.replace('PMX-CN-', '')),
          h('span', {}, formatCny(t.draft.quote.receiveCny)),
          h('span', { class: 'dim' }, `${t.stage} · ${dateCdmx(t.createdAt)}`),
        ),
      ),
    );
  };

  const render = (showErrors = false): void => {
    const state = store.get();
    const entry = STEPS.find(([id]) => id === state.step) ?? STEPS[0];
    view = entry[2]({ store, actions, showErrors });
    body.replaceChildren(view.el);
    renderSteps(state);
    renderHistory(state);
  };

  store.subscribe((state, prev) => {
    const trackChanged = state.step === 'track' && state.transfer !== prev.transfer;
    if (state.step !== prev.step || trackChanged) {
      render();
      if (state.step !== prev.step) root.scrollTop = 0;
      return;
    }
    if (state.history !== prev.history) renderHistory(state);
    view?.update?.(state);
  });

  render();
  return { render };
}
