import { completeness, recipientErrors, senderErrors } from '../domain/forms';
import { FEE_FIXED_MXN, IVA_RATE, MAX_SEND_MXN } from '../domain/fx';
import { STAGES, type PayoutMethod } from '../domain/types';
import { currentStage, type AppState } from '../state';

/** Input neurons: what the "model" looks at to route a MX → CN transfer. */
export const INPUT_LABELS = [
  'MontoMXN',
  'TipoCambio',
  'Comisión',
  'KYCRemitente',
  'RiesgoAML',
  'Destinatario',
  'MétodoPago',
  'SPEI',
  'LiquidezCNY',
  'CupoSAFE',
  'LatenciaCIPS',
  'HorarioCN',
] as const;

/** China's annual personal FX quota (SAFE), in USD. */
const SAFE_QUOTA_USD = 50_000;
const USD_MXN = 18.4;

const METHOD_CODE: Record<PayoutMethod, number> = { alipay: 0.35, wechat: 0.65, unionpay: 1 };

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function beijingHourFraction(now: number): number {
  const hour = (new Date(now).getUTCHours() + 8) % 24;
  return hour / 24;
}

/** Maps app state to the 12 normalized input values (0..1). `wobble` adds live jitter. */
export function computeInputs(state: AppState, now: number, wobble: () => number): number[] {
  const send = state.quote?.sendMxn ?? state.sendMxn;
  const stageIndex = STAGES.indexOf(currentStage(state));
  const speiReceived = stageIndex >= STAGES.indexOf('SPEIRecibido') ? 1 : 0;
  const feePct = (FEE_FIXED_MXN * (1 + IVA_RATE)) / Math.max(send, 1);

  return [
    clamp01(send / MAX_SEND_MXN) * 0.9 + 0.1,
    clamp01((state.midRate - 0.378) / 0.016),
    clamp01(feePct * 12),
    completeness(senderErrors(state.sender), 6),
    clamp01(state.transfer?.amlScore ?? 0.12),
    completeness(recipientErrors(state.recipient), 4),
    METHOD_CODE[state.recipient.method],
    speiReceived * 0.85 + 0.15 * wobble(),
    clamp01(0.72 + (wobble() - 0.5) * 0.12),
    clamp01(send / USD_MXN / SAFE_QUOTA_USD),
    clamp01(0.3 + (wobble() - 0.5) * 0.25),
    beijingHourFraction(now),
  ];
}

export function targetIndex(state: AppState): number {
  return STAGES.indexOf(currentStage(state));
}
