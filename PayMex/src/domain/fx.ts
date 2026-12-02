import type { Quote } from './types';

/** Fixed PayMex fee per transfer, before VAT. */
export const FEE_FIXED_MXN = 49;
/** Mexican VAT applied to the fee. */
export const IVA_RATE = 0.16;
/** Spread applied over the interbank MXN/CNY mid rate. */
export const FX_SPREAD = 0.0085;
export const MIN_SEND_MXN = 500;
export const MAX_SEND_MXN = 300_000;
/** Above this amount the transfer goes through manual compliance review. */
export const MANUAL_REVIEW_MXN = 150_000;
/** Quotes keep their locked rate for 30 minutes. */
export const QUOTE_TTL_MS = 30 * 60 * 1000;

/** Rounds to 2 decimals using integer cents to avoid float drift. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function customerRateFrom(midRate: number): number {
  return Math.round(midRate * (1 - FX_SPREAD) * 10_000) / 10_000;
}

export type AmountCheck = { ok: true } | { ok: false; error: string };

export function checkSendAmount(sendMxn: number): AmountCheck {
  if (!Number.isFinite(sendMxn)) return { ok: false, error: 'Monto inválido' };
  if (sendMxn < MIN_SEND_MXN) {
    return { ok: false, error: `Mínimo ${formatMxn(MIN_SEND_MXN)}` };
  }
  if (sendMxn > MAX_SEND_MXN) {
    return { ok: false, error: `Máximo ${formatMxn(MAX_SEND_MXN)} por envío` };
  }
  return { ok: true };
}

export function buildQuote(sendMxn: number, midRate: number, now: number, id: string): Quote {
  const check = checkSendAmount(sendMxn);
  if (!check.ok) throw new Error(check.error);
  if (!(midRate > 0)) throw new Error('Tipo de cambio inválido');

  const feeMxn = FEE_FIXED_MXN;
  const ivaMxn = round2(feeMxn * IVA_RATE);
  const customerRate = customerRateFrom(midRate);
  return {
    id,
    sendMxn: round2(sendMxn),
    feeMxn,
    ivaMxn,
    totalMxn: round2(sendMxn + feeMxn + ivaMxn),
    midRate,
    customerRate,
    receiveCny: round2(sendMxn * customerRate),
    createdAt: now,
    expiresAt: now + QUOTE_TTL_MS,
  };
}

export function isQuoteExpired(quote: Quote, now: number): boolean {
  return now >= quote.expiresAt;
}

const mxnFormat = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const cnyFormat = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' });

export function formatMxn(value: number): string {
  return mxnFormat.format(value);
}

export function formatCny(value: number): string {
  return cnyFormat.format(value);
}
