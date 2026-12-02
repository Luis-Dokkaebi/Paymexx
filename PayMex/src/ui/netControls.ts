import type { NetworkView } from '../net/renderer';
import { h } from './h';

const ZOOM_STEP = 1.35;

/**
 * Floating controls over the network: zoom in/out, fit, jump to the output
 * layer, and hide the sidebar so the network uses the whole screen.
 */
export function mountNetControls(container: HTMLElement, view: NetworkView, outputLayer: number): void {
  const wideBtn = h('button', { type: 'button', 'aria-pressed': 'false', title: 'Pantalla completa', 'aria-label': 'Pantalla completa' }, '⤢');
  wideBtn.addEventListener('click', () => {
    const wide = document.body.classList.toggle('net-wide');
    const label = wide ? 'Mostrar panel de envío' : 'Pantalla completa';
    wideBtn.setAttribute('aria-pressed', String(wide));
    wideBtn.setAttribute('title', label);
    wideBtn.setAttribute('aria-label', label);
    wideBtn.textContent = wide ? '⤡' : '⤢';
  });
  const button = (symbol: string, label: string, onClick: () => void): HTMLButtonElement =>
    h('button', { type: 'button', title: label, 'aria-label': label, onClick }, symbol);

  container.append(
    h(
      'div',
      { class: 'net-controls', role: 'toolbar', 'aria-label': 'Zoom de la red neuronal' },
      button('−', 'Alejar', () => view.zoomBy(1 / ZOOM_STEP)),
      button('+', 'Acercar', () => view.zoomBy(ZOOM_STEP)),
      button('⟲', 'Ajustar a la pantalla', () => view.resetView()),
      button('◎', 'Acercar al estado del envío', () => view.focusLayer(outputLayer, 1.8)),
      wideBtn,
    ),
    h('div', { class: 'net-hint' }, 'Rueda / doble clic: zoom · arrastra: mover'),
    h('div', { class: 'net-hint-touch' }, '← Desliza para ver toda la red →'),
  );
}
