import './styles.css';
import { createRateFeed } from './api/rates';
import { browserStore, loadTransfers, saveTransfer } from './api/storage';
import { applyEvent, createTransfer, planJourney } from './api/transfers';
import { toRecipient, toSender } from './domain/forms';
import { buildQuote, checkSendAmount, isQuoteExpired } from './domain/fx';
import { createRng, randomId } from './domain/random';
import { STAGES, type Transfer } from './domain/types';
import { computeInputs, INPUT_LABELS, targetIndex } from './net/features';
import { createNetwork, forward, nextActivation, normalize, stageProbabilities } from './net/model';
import { NetworkView, type LayerSpec } from './net/renderer';
import { createStore, currentStage, initialState } from './state';
import type { Actions } from './ui/context';
import { openReceipt } from './ui/receipt';
import { mountNetControls } from './ui/netControls';
import { mountSidebar } from './ui/sidebar';
import { mountTopbar } from './ui/topbar';

/** 32 neurons per hidden layer keeps labels legible on laptop screens. */
const HIDDEN = 32;
const SIZES = [INPUT_LABELS.length, HIDDEN, HIDDEN, HIDDEN, STAGES.length];
const NET_TICK_MS = 200;
const RATE_TICK_MS = 2500;
const SPARK_LEN = 40;

const storage = browserStore();
const rng = createRng(Date.now() >>> 0);
const feed = createRateFeed(createRng((Date.now() / 60_000) >>> 0));
const store = createStore(initialState(feed.current(), loadTransfers(storage)));
const net = createNetwork(SIZES, createRng(20261202));

const seq = (prefix: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${prefix}.${i + 1}`);
let specs: LayerSpec[] = [
  { title: 'Datos del Envío', activation: 'Linear', labels: INPUT_LABELS, clickable: true },
  { title: 'KYC / AML', activation: 'ReLU', labels: seq('KYC', HIDDEN), clickable: true },
  { title: 'Motor FX', activation: 'ReLU', labels: seq('FX', HIDDEN), clickable: true },
  { title: 'Ruteo China', activation: 'Tanh', labels: seq('Ruta', HIDDEN), clickable: true },
  { title: 'Estado del Envío', activation: 'Softmax', labels: STAGES, clickable: false },
];

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Falta #${id} en index.html`);
  return node;
}

const view = new NetworkView(el('net-inner'), net, specs, (layer) => {
  specs = specs.map((s, i) => (i === layer ? { ...s, activation: nextActivation(s.activation) } : s));
  view.setSpecs(specs);
  view.pulse(60);
  tickNet();
});

mountNetControls(el('net'), view, SIZES.length - 1);

let sparklines: number[][] = INPUT_LABELS.map(() => []);

function tickNet(): void {
  const state = store.get();
  const inputs = computeInputs(state, Date.now(), Math.random);
  sparklines = sparklines.map((h, i) => [...h, inputs[i]].slice(-SPARK_LEN));
  const raw = forward(net, inputs, specs.map((s) => s.activation));
  const display = raw.map((layer, l) =>
    l === 0 ? inputs : normalize(layer).map((v) => Math.min(1, v * 0.85 + Math.random() * 0.15)),
  );
  const winner = targetIndex(state);
  view.setFrame({
    layers: display,
    raw,
    outputs: stageProbabilities(raw[raw.length - 1], winner),
    winner,
    sparklines,
  });
}

function freshQuote(sendMxn: number) {
  return buildQuote(sendMxn, store.get().midRate, Date.now(), `Q-${randomId(rng, 10)}`);
}

function runJourney(start: Transfer): void {
  const steps = planJourney(start, Date.now(), rng);
  let live = start;
  const next = (i: number): void => {
    if (i >= steps.length) return;
    setTimeout(() => {
      live = applyEvent(live, steps[i].event);
      const history = saveTransfer(storage, live);
      const showing = store.get().transfer?.id === live.id;
      store.update(showing ? { history, transfer: live } : { history });
      next(i + 1);
    }, steps[i].delayMs);
  };
  next(0);
}

const actions: Actions = {
  lockQuote: () => {
    const { sendMxn } = store.get();
    if (!checkSendAmount(sendMxn).ok) return;
    store.update({ quote: freshQuote(sendMxn), step: 'recipient' });
  },
  createOrder: () => {
    const s = store.get();
    if (!s.quote) return actions.goto('quote');
    const quote = isQuoteExpired(s.quote, Date.now()) ? freshQuote(s.quote.sendMxn) : s.quote;
    const transfer = createTransfer(
      { quote, sender: toSender(s.sender), recipient: toRecipient(s.recipient), purpose: s.sender.purpose },
      Date.now(),
      rng,
    );
    store.update({ quote, transfer, history: saveTransfer(storage, transfer), step: 'pay' });
  },
  simulateDeposit: () => {
    const { transfer } = store.get();
    if (!transfer || transfer.stage !== 'EsperaSPEI') return;
    store.update({ step: 'track' });
    runJourney(transfer);
  },
  reset: () => store.update({ quote: null, transfer: null, step: 'quote' }),
  goto: (step) => store.update({ step }),
  openReceipt,
  rerender: (showErrors) => sidebar.render(showErrors),
};

mountTopbar(el('topbar'), store);
const sidebar = mountSidebar(el('sidebar'), store, actions);

store.subscribe((state, prev) => {
  if (currentStage(state) !== currentStage(prev)) view.pulse(160);
  else if (state.step !== prev.step) view.pulse(45);
});

setInterval(tickNet, NET_TICK_MS);
setInterval(() => {
  feed.tick();
  store.update({ midRate: feed.current(), rateHistory: feed.history() });
}, RATE_TICK_MS);
tickNet();
