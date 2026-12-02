import { formatCny, formatMxn } from '../../domain/fx';
import { formatCountdown } from '../../domain/time';
import type { AppState } from '../../state';
import { h } from '../h';

export interface LockBanner {
  readonly el: HTMLElement;
  readonly update: (state: AppState) => void;
}

/** Shows the locked quote and its 30-minute countdown. */
export function lockBanner(): LockBanner {
  const amounts = h('span', { class: 'mono' });
  const timer = h('span', { class: 'timer mono' });
  const el = h('div', { class: 'lock' }, h('span', { class: 'lock-i', 'aria-hidden': 'true' }, '🔒'), amounts, timer);
  const update = (s: AppState): void => {
    if (!s.quote) return;
    amounts.textContent = `${formatMxn(s.quote.sendMxn)} → ${formatCny(s.quote.receiveCny)} @ ¥${s.quote.customerRate.toFixed(4)}`;
    const left = s.quote.expiresAt - Date.now();
    timer.textContent = left > 0 ? formatCountdown(left) : 'expirada';
    timer.classList.toggle('warn', left < 5 * 60_000);
  };
  return { el, update };
}
