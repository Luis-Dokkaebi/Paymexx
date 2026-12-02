import { formatCny, formatMxn, MANUAL_REVIEW_MXN } from '../domain/fx';
import { randomDigits, randomId, type Rng } from '../domain/random';
import { timeBeijing, ymdCdmx } from '../domain/time';
import type {
  PayoutMethod,
  SpeiInstructions,
  Stage,
  Transfer,
  TransferDraft,
  TransferEvent,
  TransferPurpose,
} from '../domain/types';
import { buildClabe, maskAccount } from '../domain/validators';

/** STP is the SPEI participant most Mexican fintechs use for collection CLABEs. */
const STP_BANK_CODE = '646';
const STP_PLAZA = '180';
export const COLLECTION_BANK = 'STP';
export const COLLECTION_BENEFICIARY = 'PAYMEX REMESAS SAPI DE CV';

export const PURPOSE_LABEL: Record<TransferPurpose, string> = {
  manutencion_familiar: 'Manutención familiar',
  pago_proveedor: 'Pago a proveedor',
  educacion: 'Colegiaturas / educación',
  gastos_medicos: 'Gastos médicos',
  viaje: 'Gastos de viaje',
};

export const METHOD_LABEL: Record<PayoutMethod, string> = {
  alipay: 'Alipay',
  wechat: 'WeChat Pay',
  unionpay: 'Cuenta bancaria UnionPay',
};

export function createTransfer(draft: TransferDraft, now: number, rng: Rng): Transfer {
  const id = `PMX-CN-${randomId(rng, 8)}`;
  const spei: SpeiInstructions = {
    bank: COLLECTION_BANK,
    beneficiary: COLLECTION_BENEFICIARY,
    clabe: buildClabe(STP_BANK_CODE, STP_PLAZA, randomDigits(rng, 11)),
    reference: randomDigits(rng, 7),
    concept: id.replace('PMX-CN-', 'PMX'),
    amountMxn: draft.quote.totalMxn,
  };
  const amountRisk = Math.min(draft.quote.sendMxn / MANUAL_REVIEW_MXN, 1) * 0.25;
  const amlScore = Math.round((0.03 + rng() * 0.12 + amountRisk) * 100) / 100;

  return {
    id,
    draft,
    spei,
    stage: 'EsperaSPEI',
    amlScore,
    createdAt: now,
    events: [
      {
        stage: 'Cotización',
        at: draft.quote.createdAt,
        title: 'Cotización bloqueada',
        detail: `1 MXN = ¥${draft.quote.customerRate.toFixed(4)} · recibe ${formatCny(draft.quote.receiveCny)}`,
      },
      {
        stage: 'EsperaSPEI',
        at: now,
        title: 'Orden creada · esperando SPEI',
        detail: `Transfiere ${formatMxn(spei.amountMxn)} a CLABE ${spei.clabe}`,
      },
    ],
  };
}

export function needsManualReview(transfer: Transfer): boolean {
  return transfer.draft.quote.sendMxn > MANUAL_REVIEW_MXN;
}

export interface JourneyStep {
  /** Real delay before showing this step (ms), so the demo is watchable. */
  readonly delayMs: number;
  readonly event: TransferEvent;
}

const MINUTE = 60_000;

function payoutDetail(transfer: Transfer, rng: Rng): string {
  const { recipient } = transfer.draft;
  switch (recipient.method) {
    case 'alipay':
      return `Alipay+ cross-border · ID de pago 2026${randomDigits(rng, 14)}`;
    case 'wechat':
      return `Weixin Pay cross-border (Tenpay) · folio ${randomDigits(rng, 18)}`;
    case 'unionpay':
      return `Mensaje CIPS a ${recipient.bankName} · UETR ${crypto.randomUUID()}`;
  }
}

/**
 * Builds the realistic sequence of events after the customer's SPEI arrives.
 * Simulated timestamps follow real-world latencies; delays are compressed.
 */
export function planJourney(transfer: Transfer, depositAt: number, rng: Rng): JourneyStep[] {
  const { quote, recipient, purpose } = transfer.draft;
  const trackingKey = `PMX${ymdCdmx(depositAt)}${randomDigits(rng, 10)}`;
  const steps: Array<[number, number, Stage, string, string]> = [
    [1400, 0.6, 'SPEIRecibido', 'SPEI recibido', `Clave de rastreo ${trackingKey} · CEP Banxico validado · ${formatMxn(transfer.spei.amountMxn)}`],
    [2200, 2, 'ValidaciónAML', 'Validación KYC / AML', `Listas OFAC, ONU, UIF y 69-B SAT sin coincidencias · score de riesgo ${transfer.amlScore.toFixed(2)}`],
  ];
  if (needsManualReview(transfer)) {
    steps.push([2600, 6, 'RevisiónManual', 'Revisión manual de cumplimiento', `Monto > ${formatMxn(MANUAL_REVIEW_MXN)}: oficial de cumplimiento validó origen de recursos`]);
  }
  steps.push(
    [2400, needsManualReview(transfer) ? 38 : 4, 'ConversiónFX', 'Conversión MXN → CNY', `Tasa bloqueada 1 MXN = ¥${quote.customerRate.toFixed(4)} · ${formatMxn(quote.sendMxn)} → ${formatCny(quote.receiveCny)}`],
    [2600, 3, 'EnvíoCIPS', `Enviado a ${METHOD_LABEL[recipient.method]}`, `${payoutDetail(transfer, rng)} · SAFE: ${PURPOSE_LABEL[purpose]}`],
  );

  let at = depositAt;
  const planned = steps.map(([delayMs, minutes, stage, title, detail]) => {
    at += Math.round(minutes * MINUTE + rng() * 20_000);
    return { delayMs, event: { stage, at, title, detail } };
  });
  const creditedAt = at + Math.round(2 * MINUTE + rng() * MINUTE);
  planned.push({
    delayMs: 2600,
    event: {
      stage: 'Acreditado',
      at: creditedAt,
      title: `${formatCny(quote.receiveCny)} acreditados`,
      detail: `${recipient.hanziName} (${recipient.pinyinName}) · ${maskAccount(recipient.account)} · ${timeBeijing(creditedAt)} hora Beijing`,
    },
  });
  return planned;
}

export function applyEvent(transfer: Transfer, event: TransferEvent): Transfer {
  return { ...transfer, stage: event.stage, events: [...transfer.events, event] };
}

export function isFinished(transfer: Transfer): boolean {
  return transfer.stage === 'Acreditado';
}
