import {
  checkSendAmount,
  customerRateFrom,
  FEE_FIXED_MXN,
  formatCny,
  formatMxn,
  FX_SPREAD,
  IVA_RATE,
  round2,
} from '../../domain/fx';
import type { AppState } from '../../state';
import type { StepContext, StepView } from '../context';
import { h, row } from '../h';

const PRESETS = [2_000, 10_000, 50_000, 120_000];

function computeView(state: AppState) {
  const rate = customerRateFrom(state.midRate);
  const iva = round2(FEE_FIXED_MXN * IVA_RATE);
  const check = checkSendAmount(state.sendMxn);
  return {
    rate,
    iva,
    check,
    total: round2(state.sendMxn + FEE_FIXED_MXN + iva),
    receive: round2(state.sendMxn * rate),
  };
}

export function quoteStep({ store, actions }: StepContext): StepView {
  const state = store.get();
  const rateEl = h('span', { class: 'mono' });
  const trendEl = h('span', { class: 'trend' });
  const midEl = h('span', { class: 'mono dim' });
  const ivaEl = h('span');
  const totalEl = h('span', { class: 'mono' });
  const receiveEl = h('div', { class: 'big-cny' });
  const errorEl = h('div', { class: 'err', role: 'alert' });
  const button = h('button', { class: 'cta', onClick: () => actions.lockQuote() }, 'Bloquear tasa y continuar →');

  const amount = h('input', {
    id: 'send-mxn',
    type: 'number',
    inputmode: 'decimal',
    min: 500,
    step: 100,
    value: state.sendMxn,
    'aria-label': 'Monto a enviar en pesos mexicanos',
    onInput: (e: Event) => store.update({ sendMxn: Number((e.target as HTMLInputElement).value) }),
  });

  const presets = h(
    'div',
    { class: 'chips' },
    ...PRESETS.map((v) =>
      h('button', {
        class: 'chip',
        type: 'button',
        onClick: () => {
          amount.value = String(v);
          store.update({ sendMxn: v });
        },
      }, formatMxn(v).replace('.00', '')),
    ),
  );

  const update = (s: AppState): void => {
    const v = computeView(s);
    const hist = s.rateHistory;
    const prev = hist.length > 1 ? hist[hist.length - 2] : s.midRate;
    rateEl.textContent = `1 MXN = ¥${v.rate.toFixed(4)}`;
    trendEl.textContent = s.midRate >= prev ? '▲' : '▼';
    trendEl.className = `trend ${s.midRate >= prev ? 'up' : 'down'}`;
    midEl.textContent = `interbancario ${s.midRate.toFixed(4)} · margen ${(FX_SPREAD * 100).toFixed(2)}%`;
    ivaEl.textContent = formatMxn(v.iva);
    totalEl.textContent = v.check.ok ? formatMxn(v.total) : '—';
    receiveEl.textContent = v.check.ok ? formatCny(v.receive) : '¥ —';
    errorEl.textContent = v.check.ok ? '' : v.check.error;
    button.toggleAttribute('disabled', !v.check.ok);
  };
  update(state);

  const el = h(
    'section',
    { class: 'step' },
    h('h2', {}, 'Cotiza tu envío'),
    h('label', { class: 'field', for: 'send-mxn' }, h('span', { class: 'lbl' }, 'Tú envías (MXN) 🇲🇽'), h('div', { class: 'amount' }, amount, h('span', { class: 'cur' }, 'MXN'))),
    presets,
    errorEl,
    h(
      'div',
      { class: 'box' },
      row('Tipo de cambio', h('span', {}, rateEl, ' ', trendEl)),
      row('', midEl, 'sub'),
      row('Comisión PayMex', formatMxn(FEE_FIXED_MXN)),
      row('IVA 16%', ivaEl),
      row('Total a pagar por SPEI', totalEl, 'strong'),
    ),
    h('div', { class: 'receive' }, h('span', { class: 'lbl' }, 'Recibe en China 🇨🇳'), receiveEl),
    h('p', { class: 'note' }, 'Llega en ~10 min a Alipay / WeChat Pay · hasta 1 día hábil a cuenta UnionPay. La tasa se bloquea 30 min.'),
    button,
  );
  return { el, update };
}
