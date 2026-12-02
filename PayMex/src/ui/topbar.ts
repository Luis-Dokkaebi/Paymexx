import { customerRateFrom } from '../domain/fx';
import { timeBeijing, timeCdmx } from '../domain/time';
import type { Store } from '../state';
import { h } from './h';

/** Window-style header: brand, live MXN/CNY ticker and both clocks. */
export function mountTopbar(root: HTMLElement, store: Store): void {
  const rate = h('span', { class: 'mono' });
  const trend = h('span', { class: 'trend' });
  const clocks = h('span', { class: 'mono dim' });
  root.append(
    h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('span', { class: 'brand' }, 'PayMex'),
    h('span', { class: 'dim hide-sm' }, 'Neural Remittance Router · MX → CN'),
    h('span', { class: 'spacer' }),
    h('span', { class: 'tick' }, 'MXN/CNY ', rate, ' ', trend),
    clocks,
    h('span', { class: 'badge sandbox' }, 'SANDBOX'),
  );

  const update = (): void => {
    const s = store.get();
    const hist = s.rateHistory;
    const prev = hist.length > 1 ? hist[hist.length - 2] : s.midRate;
    rate.textContent = customerRateFrom(s.midRate).toFixed(4);
    trend.textContent = s.midRate >= prev ? '▲' : '▼';
    trend.className = `trend ${s.midRate >= prev ? 'up' : 'down'}`;
    const now = Date.now();
    clocks.textContent = `CDMX ${timeCdmx(now, true)} · 北京 ${timeBeijing(now, true)}`;
  };
  store.subscribe(update);
  setInterval(update, 1000);
  update();
}
