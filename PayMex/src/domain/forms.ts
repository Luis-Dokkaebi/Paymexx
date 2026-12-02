import type { PayoutMethod, Recipient, Sender, TransferPurpose } from './types';
import {
  isValidCnMobile,
  isValidCurp,
  isValidEmail,
  isValidFullName,
  isValidHanziName,
  isValidMxPhone,
  isValidPayoutAccount,
  isValidPinyinName,
} from './validators';

export interface RecipientForm {
  readonly method: PayoutMethod;
  readonly pinyinName: string;
  readonly hanziName: string;
  readonly account: string;
  readonly bankName: string;
  readonly phoneCn: string;
}

export interface SenderForm {
  readonly fullName: string;
  readonly curp: string;
  readonly email: string;
  readonly phoneMx: string;
  readonly purpose: TransferPurpose;
  readonly lawfulFunds: boolean;
  readonly acceptTerms: boolean;
}

export type FormErrors<T> = Partial<Record<keyof T, string>>;

export const CN_BANKS = [
  '中国工商银行 ICBC',
  '中国建设银行 CCB',
  '中国银行 Bank of China',
  '中国农业银行 ABC',
  '招商银行 China Merchants Bank',
  '交通银行 BOCOM',
] as const;

export const EMPTY_RECIPIENT: RecipientForm = {
  method: 'alipay',
  pinyinName: '',
  hanziName: '',
  account: '',
  bankName: CN_BANKS[0],
  phoneCn: '',
};

export const EMPTY_SENDER: SenderForm = {
  fullName: '',
  curp: '',
  email: '',
  phoneMx: '',
  purpose: 'manutencion_familiar',
  lawfulFunds: false,
  acceptTerms: false,
};

const ACCOUNT_ERROR: Record<PayoutMethod, string> = {
  alipay: 'Usa el correo o celular (+86) ligado a Alipay',
  wechat: 'WeChat ID (6-20 caracteres) o celular +86',
  unionpay: 'Tarjeta UnionPay inválida (inicia con 62, 16-19 dígitos)',
};

export function recipientErrors(form: RecipientForm): FormErrors<RecipientForm> {
  const errors: FormErrors<RecipientForm> = {};
  if (!isValidPinyinName(form.pinyinName)) errors.pinyinName = 'Nombre en pinyin, ej. WANG XIAOMING';
  if (!isValidHanziName(form.hanziName)) errors.hanziName = 'Nombre en caracteres chinos, ej. 王小明';
  if (!isValidPayoutAccount(form.method, form.account)) errors.account = ACCOUNT_ERROR[form.method];
  if (!isValidCnMobile(form.phoneCn)) errors.phoneCn = 'Celular chino: 11 dígitos, inicia con 1';
  return errors;
}

export function senderErrors(form: SenderForm): FormErrors<SenderForm> {
  const errors: FormErrors<SenderForm> = {};
  if (!isValidFullName(form.fullName)) errors.fullName = 'Nombre y apellidos como en tu INE';
  if (!isValidCurp(form.curp)) errors.curp = 'CURP inválida (18 caracteres)';
  if (!isValidEmail(form.email)) errors.email = 'Correo inválido';
  if (!isValidMxPhone(form.phoneMx)) errors.phoneMx = 'Celular a 10 dígitos';
  if (!form.lawfulFunds) errors.lawfulFunds = 'Requerido por la LFPIORPI';
  if (!form.acceptTerms) errors.acceptTerms = 'Debes aceptar los términos';
  return errors;
}

/** Fraction (0..1) of fields that are valid; feeds the KYC input neurons. */
export function completeness<T>(errors: FormErrors<T>, fields: number): number {
  return Math.max(0, (fields - Object.keys(errors).length) / fields);
}

export function toRecipient(form: RecipientForm): Recipient {
  return {
    method: form.method,
    pinyinName: form.pinyinName.trim().toUpperCase(),
    hanziName: form.hanziName.trim(),
    account: form.account.trim(),
    bankName: form.method === 'unionpay' ? form.bankName : form.method === 'alipay' ? 'Alipay' : 'WeChat Pay',
    phoneCn: form.phoneCn.trim(),
  };
}

export function toSender(form: SenderForm): Sender {
  return {
    fullName: form.fullName.trim(),
    curp: form.curp.trim().toUpperCase(),
    email: form.email.trim(),
    phoneMx: form.phoneMx.trim(),
  };
}

/** Appends a Luhn check digit so demo card numbers validate. */
export function withLuhnDigit(partial: string): string {
  for (let d = 0; d <= 9; d++) {
    const candidate = `${partial}${d}`;
    let sum = 0;
    for (let i = 0; i < candidate.length; i++) {
      let n = Number(candidate[candidate.length - 1 - i]);
      if (i % 2 === 1) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
    }
    if (sum % 10 === 0) return candidate;
  }
  return partial;
}

export const DEMO_RECIPIENT: RecipientForm = {
  method: 'alipay',
  pinyinName: 'WANG XIAOMING',
  hanziName: '王小明',
  account: '13812345678',
  bankName: CN_BANKS[0],
  phoneCn: '13812345678',
};

export const DEMO_SENDER: SenderForm = {
  fullName: 'María Fernanda López García',
  curp: 'LOGM900215MJCPRR09',
  email: 'maria.lopez@example.com',
  phoneMx: '3312345678',
  purpose: 'manutencion_familiar',
  lawfulFunds: true,
  acceptTerms: true,
};

export const DEMO_UNIONPAY_CARD = withLuhnDigit('621700123456789012');
