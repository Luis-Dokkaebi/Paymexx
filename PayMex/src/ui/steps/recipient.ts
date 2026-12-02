import {
  CN_BANKS,
  DEMO_RECIPIENT,
  DEMO_UNIONPAY_CARD,
  recipientErrors,
  type RecipientForm,
} from '../../domain/forms';
import type { PayoutMethod } from '../../domain/types';
import type { StepContext, StepView } from '../context';
import { noticeLine, methodPicker } from './pickers';
import { selectField, textField } from '../fields';
import { h } from '../h';
import { lockBanner } from './lockBanner';

const ACCOUNT_FIELD: Record<PayoutMethod, { label: string; placeholder: string; mode: string }> = {
  alipay: { label: 'Cuenta Alipay (celular o correo)', placeholder: '138 1234 5678', mode: 'email' },
  wechat: { label: 'WeChat ID o celular', placeholder: 'wxid_wangxm88', mode: 'text' },
  unionpay: { label: 'Número de tarjeta UnionPay (银联)', placeholder: '6217 0012 3456 7890 12', mode: 'numeric' },
};

export function recipientStep({ store, actions, showErrors }: StepContext): StepView {
  const form = store.get().recipient;
  const errors = showErrors ? recipientErrors(form) : {};
  const set = (patch: Partial<RecipientForm>): void => store.update({ recipient: { ...store.get().recipient, ...patch } });
  const banner = lockBanner();
  const acc = ACCOUNT_FIELD[form.method];

  const fillDemo = (): void => {
    const method = store.get().recipient.method;
    const account = method === 'unionpay' ? DEMO_UNIONPAY_CARD : method === 'wechat' ? 'wxid_wangxm88' : DEMO_RECIPIENT.account;
    store.update({ recipient: { ...DEMO_RECIPIENT, method, account, bankName: store.get().recipient.bankName } });
    actions.rerender();
  };

  const next = (): void => {
    if (Object.keys(recipientErrors(store.get().recipient)).length > 0) {
      actions.rerender(true);
      return;
    }
    actions.goto('sender');
  };

  const el = h(
    'section',
    { class: 'step' },
    banner.el,
    h('h2', {}, '¿Quién recibe en China?'),
    methodPicker(form.method, (method) => {
      set({ method, account: '' });
      actions.rerender();
    }),
    textField({ id: 'r-pinyin', label: 'Nombre (pinyin, como en su ID)', value: form.pinyinName, placeholder: 'WANG XIAOMING', error: errors.pinyinName, autocomplete: 'name', onInput: (v) => set({ pinyinName: v }) }),
    textField({ id: 'r-hanzi', label: '姓名 · Nombre en chino', value: form.hanziName, placeholder: '王小明', error: errors.hanziName, onInput: (v) => set({ hanziName: v }) }),
    textField({ id: 'r-account', label: acc.label, value: form.account, placeholder: acc.placeholder, inputMode: acc.mode, error: errors.account, onInput: (v) => set({ account: v }) }),
    form.method === 'unionpay'
      ? selectField('r-bank', 'Banco receptor', form.bankName, CN_BANKS.map((b) => [b, b] as const), (bankName) => set({ bankName }))
      : null,
    textField({ id: 'r-phone', label: 'Celular en China (+86)', value: form.phoneCn, placeholder: '138 1234 5678', inputMode: 'tel', error: errors.phoneCn, onInput: (v) => set({ phoneCn: v }) }),
    noticeLine('El nombre debe coincidir exactamente con la cuenta receptora o el pago será devuelto.'),
    h('button', { class: 'link', type: 'button', onClick: fillDemo }, 'Usar datos de ejemplo'),
    h(
      'div',
      { class: 'actions' },
      h('button', { class: 'ghost', type: 'button', onClick: () => actions.goto('quote') }, '← Atrás'),
      h('button', { class: 'cta', type: 'button', onClick: next }, 'Continuar →'),
    ),
  );
  banner.update(store.get());
  return { el, update: banner.update };
}
