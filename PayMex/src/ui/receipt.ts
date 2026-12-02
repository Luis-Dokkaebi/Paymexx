import { METHOD_LABEL, PURPOSE_LABEL } from '../api/transfers';
import { formatCny, formatMxn } from '../domain/fx';
import { dateCdmx, timeBeijing, timeCdmx } from '../domain/time';
import type { Transfer } from '../domain/types';
import { maskAccount } from '../domain/validators';
import { h, row } from './h';

/** Opens a printable receipt (comprobante) for a credited transfer. */
export function openReceipt(transfer: Transfer): void {
  const { quote, recipient, sender, purpose } = transfer.draft;
  const credited = transfer.events.find((e) => e.stage === 'Acreditado');
  const spei = transfer.events.find((e) => e.stage === 'SPEIRecibido');

  const close = (): void => overlay.remove();
  const overlay = h(
    'div',
    { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Comprobante de envío' },
    h(
      'div',
      { class: 'receipt', id: 'receipt' },
      h('div', { class: 'rc-head' }, h('strong', {}, 'PayMex'), h('span', {}, 'Comprobante de envío internacional')),
      h('div', { class: 'rc-amount' }, formatCny(quote.receiveCny)),
      h('div', { class: 'rc-sub' }, credited ? `Acreditado ${dateCdmx(credited.at)} · ${timeCdmx(credited.at)} CDMX / ${timeBeijing(credited.at)} Beijing` : transfer.stage),
      row('Folio', h('span', { class: 'mono' }, transfer.id)),
      row('Remitente', sender.fullName),
      row('CURP', h('span', { class: 'mono' }, `${sender.curp.slice(0, 4)}••••••${sender.curp.slice(-4)}`)),
      row('Beneficiario', `${recipient.hanziName} · ${recipient.pinyinName}`),
      row('Cuenta destino', `${METHOD_LABEL[recipient.method]} ${maskAccount(recipient.account)}`),
      row('Motivo (SAFE)', PURPOSE_LABEL[purpose]),
      row('Monto enviado', formatMxn(quote.sendMxn)),
      row('Comisión + IVA', formatMxn(quote.feeMxn + quote.ivaMxn)),
      row('Total pagado', formatMxn(quote.totalMxn)),
      row('Tipo de cambio', `1 MXN = ¥${quote.customerRate.toFixed(4)}`),
      row('CLABE de pago', h('span', { class: 'mono' }, transfer.spei.clabe)),
      spei ? h('div', { class: 'rc-foot mono' }, spei.detail) : null,
      h('p', { class: 'rc-legal' }, 'Documento generado en modo sandbox con fines demostrativos. No representa una operación real ni una entidad regulada.'),
      h(
        'div',
        { class: 'actions no-print' },
        h('button', { class: 'ghost', type: 'button', onClick: close }, 'Cerrar'),
        h('button', { class: 'cta', type: 'button', onClick: () => window.print() }, 'Imprimir / PDF'),
      ),
    ),
  );
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', function onKey(e) {
    if (e.key === 'Escape') {
      close();
      document.removeEventListener('keydown', onKey);
    }
  });
  document.body.append(overlay);
  overlay.querySelector<HTMLButtonElement>('.cta')?.focus();
}
