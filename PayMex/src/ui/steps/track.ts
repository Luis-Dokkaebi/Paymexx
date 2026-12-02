import { isFinished, METHOD_LABEL } from '../../api/transfers';
import { formatCny, formatMxn } from '../../domain/fx';
import { timeBeijing, timeCdmx } from '../../domain/time';
import { STAGES, type Transfer, type TransferEvent } from '../../domain/types';
import type { StepContext, StepView } from '../context';
import { h } from '../h';

/** Happy-path milestones shown as the progress bar. */
const MILESTONES = ['EsperaSPEI', 'SPEIRecibido', 'ValidaciónAML', 'ConversiónFX', 'EnvíoCIPS', 'Acreditado'] as const;

function progress(transfer: Transfer): number {
  const reached = MILESTONES.filter((m) => transfer.events.some((e) => e.stage === m)).length;
  return reached / MILESTONES.length;
}

function eventItem(event: TransferEvent, isLast: boolean, finished: boolean): HTMLElement {
  const active = isLast && !finished;
  return h(
    'li',
    { class: `ev ${active ? 'active' : 'done'} ${isLast ? 'new' : ''} ${event.stage === 'RevisiónManual' ? 'review' : ''}` },
    h('span', { class: 'dot', 'aria-hidden': 'true' }),
    h(
      'div',
      {},
      h('div', { class: 'ev-title' }, event.title),
      h('div', { class: 'ev-detail' }, event.detail),
      h('div', { class: 'ev-time mono' }, `CDMX ${timeCdmx(event.at, true)} · 北京 ${timeBeijing(event.at, true)}`),
    ),
  );
}

export function trackStep({ store, actions }: StepContext): StepView {
  const { transfer } = store.get();
  if (!transfer) return { el: h('section', { class: 'step' }, 'Sin envío') };
  const finished = isFinished(transfer);
  const { quote, recipient } = transfer.draft;
  const pct = Math.round(progress(transfer) * 100);

  const el = h(
    'section',
    { class: 'step' },
    h('h2', {}, finished ? '✓ Dinero entregado en China' : 'Rastreo del envío'),
    h(
      'div',
      { class: 'track-head' },
      h('span', { class: 'mono' }, transfer.id),
      h('span', { class: `badge ${finished ? 'ok' : ''}` }, transfer.stage),
    ),
    h('div', { class: 'route mono' }, `🇲🇽 ${formatMxn(quote.sendMxn)}  ──▶  🇨🇳 ${formatCny(quote.receiveCny)}`),
    h(
      'div',
      { class: 'bar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 },
      h('span', { style: `width:${pct}%` }),
    ),
    h('div', { class: 'route-sub' }, `${METHOD_LABEL[recipient.method]} · ${recipient.hanziName} (${recipient.pinyinName}) · etapa ${STAGES.indexOf(transfer.stage) + 1}/${STAGES.length}`),
    h('ol', { class: 'timeline' }, ...[...transfer.events].reverse().map((e, i) => eventItem(e, i === 0, finished))),
    finished
      ? h(
          'div',
          { class: 'actions' },
          h('button', { class: 'ghost', type: 'button', onClick: () => actions.openReceipt(transfer) }, 'Ver comprobante'),
          h('button', { class: 'cta', type: 'button', onClick: () => actions.reset() }, 'Nuevo envío →'),
        )
      : h('p', { class: 'note pulse' }, 'Procesando… la red neuronal enruta tu envío en tiempo real →'),
  );
  return { el };
}
