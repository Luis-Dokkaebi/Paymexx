/** Payout rails available in mainland China. */
export type PayoutMethod = 'alipay' | 'wechat' | 'unionpay';

/** Purpose codes accepted for inbound remittances to China (SAFE declaration). */
export type TransferPurpose =
  | 'manutencion_familiar'
  | 'pago_proveedor'
  | 'educacion'
  | 'gastos_medicos'
  | 'viaje';

/**
 * Lifecycle of a transfer. The order matters: it is the "journey" from Mexico
 * to China and also the index of the output neuron that lights up.
 */
export const STAGES = [
  'Cotización',
  'EsperaSPEI',
  'SPEIRecibido',
  'ValidaciónAML',
  'ConversiónFX',
  'EnvíoCIPS',
  'Acreditado',
  'RevisiónManual',
] as const;

export type Stage = (typeof STAGES)[number];

export interface Quote {
  readonly id: string;
  readonly sendMxn: number;
  readonly feeMxn: number;
  readonly ivaMxn: number;
  readonly totalMxn: number;
  readonly midRate: number;
  readonly customerRate: number;
  readonly receiveCny: number;
  readonly createdAt: number;
  readonly expiresAt: number;
}

export interface Sender {
  readonly fullName: string;
  readonly curp: string;
  readonly email: string;
  readonly phoneMx: string;
}

export interface Recipient {
  readonly pinyinName: string;
  readonly hanziName: string;
  readonly method: PayoutMethod;
  /** Alipay ID / WeChat ID / UnionPay card number, depending on method. */
  readonly account: string;
  readonly bankName: string;
  readonly phoneCn: string;
}

export interface TransferDraft {
  readonly quote: Quote;
  readonly sender: Sender;
  readonly recipient: Recipient;
  readonly purpose: TransferPurpose;
}

export interface SpeiInstructions {
  readonly bank: string;
  readonly beneficiary: string;
  readonly clabe: string;
  readonly reference: string;
  readonly concept: string;
  readonly amountMxn: number;
}

export interface TransferEvent {
  readonly stage: Stage;
  /** Simulated wall-clock time of the event (epoch ms). */
  readonly at: number;
  readonly title: string;
  readonly detail: string;
}

export interface Transfer {
  readonly id: string;
  readonly draft: TransferDraft;
  readonly spei: SpeiInstructions;
  readonly stage: Stage;
  readonly events: readonly TransferEvent[];
  readonly amlScore: number;
  readonly createdAt: number;
}
