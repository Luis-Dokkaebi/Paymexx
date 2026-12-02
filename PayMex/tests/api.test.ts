import { BASE_MID_RATE, createRateFeed } from '../src/api/rates';
import { loadTransfers, saveTransfer, type KeyValueStore } from '../src/api/storage';
import { applyEvent, createTransfer, isFinished, needsManualReview, planJourney } from '../src/api/transfers';
import { DEMO_RECIPIENT, DEMO_SENDER, DEMO_UNIONPAY_CARD, toRecipient, toSender } from '../src/domain/forms';
import { buildQuote } from '../src/domain/fx';
import { createRng } from '../src/domain/random';
import type { PayoutMethod, TransferDraft } from '../src/domain/types';
import { isValidClabe } from '../src/domain/validators';

function draft(sendMxn = 10_000, method: PayoutMethod = 'alipay'): TransferDraft {
  const account = method === 'unionpay' ? DEMO_UNIONPAY_CARD : DEMO_RECIPIENT.account;
  return {
    quote: buildQuote(sendMxn, 0.3862, Date.UTC(2026, 11, 2, 18), 'Q-TEST'),
    sender: toSender(DEMO_SENDER),
    recipient: toRecipient({ ...DEMO_RECIPIENT, method, account }),
    purpose: 'manutencion_familiar',
  };
}

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('rate feed', () => {
  test('stays near the base mid rate and keeps bounded history', () => {
    const feed = createRateFeed(createRng(5));
    for (let i = 0; i < 200; i++) feed.tick();
    expect(Math.abs(feed.current() - BASE_MID_RATE)).toBeLessThan(0.01);
    expect(feed.history()).toHaveLength(60);
    expect(feed.history().at(-1)).toBe(feed.current());
  });
});

describe('transfers', () => {
  test('creates an order with valid SPEI instructions', () => {
    const t = createTransfer(draft(), 1_000, createRng(1));
    expect(t.id).toMatch(/^PMX-CN-[A-Z2-9]{8}$/);
    expect(isValidClabe(t.spei.clabe)).toBe(true);
    expect(t.spei.reference).toMatch(/^\d{7}$/);
    expect(t.spei.amountMxn).toBe(t.draft.quote.totalMxn);
    expect(t.stage).toBe('EsperaSPEI');
    expect(t.events.map((e) => e.stage)).toEqual(['Cotización', 'EsperaSPEI']);
  });

  test('plans the standard journey ending in Acreditado with increasing times', () => {
    const t = createTransfer(draft(), 1_000, createRng(2));
    const steps = planJourney(t, Date.UTC(2026, 11, 2, 18), createRng(3));
    expect(steps.map((s) => s.event.stage)).toEqual([
      'SPEIRecibido',
      'ValidaciónAML',
      'ConversiónFX',
      'EnvíoCIPS',
      'Acreditado',
    ]);
    const times = steps.map((s) => s.event.at);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(steps[0].event.detail).toContain('Clave de rastreo PMX20261202');
  });

  test('large transfers go through manual review', () => {
    const t = createTransfer(draft(200_000), 1_000, createRng(2));
    expect(needsManualReview(t)).toBe(true);
    const stages = planJourney(t, 0, createRng(4)).map((s) => s.event.stage);
    expect(stages).toContain('RevisiónManual');
  });

  test.each(['alipay', 'wechat', 'unionpay'] as const)('payout detail matches the %s rail', (method) => {
    const t = createTransfer(draft(5_000, method), 1_000, createRng(2));
    const send = planJourney(t, 0, createRng(4)).find((s) => s.event.stage === 'EnvíoCIPS');
    const expected = { alipay: 'Alipay+', wechat: 'Tenpay', unionpay: 'CIPS' }[method];
    expect(send?.event.detail).toContain(expected);
  });

  test('applyEvent is immutable and finishes on Acreditado', () => {
    const t = createTransfer(draft(), 1_000, createRng(1));
    const steps = planJourney(t, 0, createRng(4));
    const done = steps.reduce((acc, s) => applyEvent(acc, s.event), t);
    expect(t.events).toHaveLength(2);
    expect(done.events).toHaveLength(7);
    expect(isFinished(t)).toBe(false);
    expect(isFinished(done)).toBe(true);
  });
});

describe('storage', () => {
  test('upserts newest first and survives bad data', () => {
    const store = memoryStore();
    const a = createTransfer(draft(), 1, createRng(1));
    const b = createTransfer(draft(), 2, createRng(2));
    saveTransfer(store, a);
    saveTransfer(store, b);
    const list = saveTransfer(store, { ...a, stage: 'Acreditado' });
    expect(list.map((t) => t.id)).toEqual([a.id, b.id]);
    expect(loadTransfers(store)[0].stage).toBe('Acreditado');

    store.data.set('paymex.transfers.v1', '{broken');
    expect(loadTransfers(store)).toEqual([]);
    expect(loadTransfers(undefined)).toEqual([]);
  });

  test('ignores storage write failures', () => {
    const failing: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
    };
    const t = createTransfer(draft(), 1, createRng(1));
    expect(saveTransfer(failing, t)).toHaveLength(1);
  });
});
