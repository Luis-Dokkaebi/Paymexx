import type { PayoutMethod } from '../../domain/types';
import { h } from '../h';

const METHODS: readonly (readonly [PayoutMethod, string, string])[] = [
  ['alipay', '支付宝', 'Alipay'],
  ['wechat', '微信支付', 'WeChat Pay'],
  ['unionpay', '银联', 'Banco UnionPay'],
];

export function methodPicker(current: PayoutMethod, onPick: (method: PayoutMethod) => void): HTMLElement {
  return h(
    'div',
    { class: 'seg', role: 'radiogroup', 'aria-label': 'Método de cobro en China' },
    ...METHODS.map(([value, cn, label]) =>
      h(
        'button',
        {
          type: 'button',
          role: 'radio',
          'aria-checked': value === current ? 'true' : 'false',
          class: value === current ? 'on' : '',
          onClick: () => onPick(value),
        },
        h('span', { class: 'cn' }, cn),
        h('span', {}, label),
      ),
    ),
  );
}

/** Informational notice with a warning marker (not a form control). */
export function noticeLine(text: string): HTMLElement {
  return h('p', { class: 'note warn-note' }, '⚠ ', text);
}
