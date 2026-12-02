import { METHOD_LABEL } from '../../api/transfers';
import { formatCny, formatMxn } from '../../domain/fx';
import { maskAccount } from '../../domain/validators';
import type { StepContext, StepView } from '../context';
import { copyText, h, row } from '../h';
import { lockBanner } from './lockBanner';

function copyRow(label: string, value: string): HTMLElement {
  const btn = h('button', { class: 'copy', type: 'button' }, 'copiar');
  btn.addEventListener('click', () => void copyText(value, btn));
  return h('div', { class: 'row' }, h('span', { class: 'k' }, label), h('span', { class: 'v mono' }, value, ' ', btn));
}

export function payStep({ store, actions }: StepContext): StepView {
  const { transfer } = store.get();
  if (!transfer) return { el: h('section', { class: 'step' }, 'Sin orden activa') };
  const { spei, draft } = transfer;
  const banner = lockBanner();

  const el = h(
    'section',
    { class: 'step' },
    banner.el,
    h('h2', {}, 'Paga con SPEI'),
    h('p', { class: 'note' }, 'Desde tu app bancaria (BBVA, Santander, Banorte, Nu, etc.) transfiere el monto exacto:'),
    h(
      'div',
      { class: 'box spei' },
      row('Banco', spei.bank),
      row('Beneficiario', spei.beneficiary),
      copyRow('CLABE', spei.clabe),
      copyRow('Referencia numérica', spei.reference),
      copyRow('Concepto', spei.concept),
      copyRow('Monto exacto', spei.amountMxn.toFixed(2)),
    ),
    h(
      'div',
      { class: 'box' },
      row('Orden', h('span', { class: 'mono' }, transfer.id)),
      row('Recibe', `${draft.recipient.hanziName} · ${draft.recipient.pinyinName}`),
      row('Vía', `${METHOD_LABEL[draft.recipient.method]} · ${maskAccount(draft.recipient.account)}`),
      row('Pagas', formatMxn(draft.quote.totalMxn)),
      row('Recibe', formatCny(draft.quote.receiveCny), 'strong'),
    ),
    h('p', { class: 'note' }, 'Modo sandbox: no se mueve dinero real. Pulsa para simular la llegada de tu SPEI a PayMex.'),
    h(
      'div',
      { class: 'actions' },
      h('button', { class: 'ghost', type: 'button', onClick: () => actions.reset() }, 'Cancelar orden'),
      h('button', { class: 'cta', type: 'button', onClick: () => actions.simulateDeposit() }, 'Ya transferí (simular SPEI) ⚡'),
    ),
  );
  banner.update(store.get());
  return { el, update: banner.update };
}
