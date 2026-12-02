import { DEMO_SENDER, senderErrors, type SenderForm } from '../../domain/forms';
import type { TransferPurpose } from '../../domain/types';
import { PURPOSE_LABEL } from '../../api/transfers';
import type { StepContext, StepView } from '../context';
import { checkField, selectField, textField } from '../fields';
import { h } from '../h';
import { lockBanner } from './lockBanner';

export function senderStep({ store, actions, showErrors }: StepContext): StepView {
  const form = store.get().sender;
  const errors = showErrors ? senderErrors(form) : {};
  const set = (patch: Partial<SenderForm>): void => store.update({ sender: { ...store.get().sender, ...patch } });
  const banner = lockBanner();

  const next = (): void => {
    if (Object.keys(senderErrors(store.get().sender)).length > 0) {
      actions.rerender(true);
      return;
    }
    actions.createOrder();
  };

  const purposes = (Object.entries(PURPOSE_LABEL) as [TransferPurpose, string][]).map(([k, v]) => [k, v] as const);

  const el = h(
    'section',
    { class: 'step' },
    banner.el,
    h('h2', {}, 'Tus datos (KYC)'),
    h('p', { class: 'note' }, 'Requeridos por la CNBV y la LFPIORPI para enviar dinero al extranjero.'),
    textField({ id: 's-name', label: 'Nombre completo (como en tu INE)', value: form.fullName, placeholder: 'María Fernanda López García', autocomplete: 'name', error: errors.fullName, onInput: (v) => set({ fullName: v }) }),
    textField({ id: 's-curp', label: 'CURP', value: form.curp, placeholder: 'LOGM900215MJCPRR09', maxLength: 18, error: errors.curp, onInput: (v) => set({ curp: v.toUpperCase() }) }),
    textField({ id: 's-email', label: 'Correo', value: form.email, placeholder: 'tu@correo.com', inputMode: 'email', autocomplete: 'email', error: errors.email, onInput: (v) => set({ email: v }) }),
    textField({ id: 's-phone', label: 'Celular (10 dígitos)', value: form.phoneMx, placeholder: '33 1234 5678', inputMode: 'tel', autocomplete: 'tel', error: errors.phoneMx, onInput: (v) => set({ phoneMx: v }) }),
    selectField('s-purpose', 'Motivo del envío (declaración SAFE)', form.purpose, purposes, (purpose) => set({ purpose })),
    checkField('s-lawful', 'Declaro bajo protesta que los recursos son de procedencia lícita y propios.', form.lawfulFunds, errors.lawfulFunds, (v) => set({ lawfulFunds: v })),
    checkField('s-terms', 'Acepto términos, aviso de privacidad y contrato de remesas.', form.acceptTerms, errors.acceptTerms, (v) => set({ acceptTerms: v })),
    h('button', { class: 'link', type: 'button', onClick: () => { store.update({ sender: DEMO_SENDER }); actions.rerender(); } }, 'Usar datos de ejemplo'),
    h(
      'div',
      { class: 'actions' },
      h('button', { class: 'ghost', type: 'button', onClick: () => actions.goto('recipient') }, '← Atrás'),
      h('button', { class: 'cta', type: 'button', onClick: next }, 'Generar orden SPEI →'),
    ),
  );
  banner.update(store.get());
  return { el, update: banner.update };
}
