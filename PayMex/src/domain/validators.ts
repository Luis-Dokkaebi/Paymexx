import type { PayoutMethod } from './types';

const CLABE_WEIGHTS = [3, 7, 1] as const;

/** Computes the CLABE control digit (Banxico algorithm) for the first 17 digits. */
export function clabeCheckDigit(first17: string): number {
  if (!/^\d{17}$/.test(first17)) throw new Error('Se requieren 17 dígitos');
  const sum = [...first17].reduce(
    (acc, ch, i) => acc + ((Number(ch) * CLABE_WEIGHTS[i % 3]) % 10),
    0,
  );
  return (10 - (sum % 10)) % 10;
}

export function isValidClabe(clabe: string): boolean {
  if (!/^\d{18}$/.test(clabe)) return false;
  return clabeCheckDigit(clabe.slice(0, 17)) === Number(clabe[17]);
}

/** Builds a valid CLABE: 3-digit bank, 3-digit plaza, 11-digit account + check digit. */
export function buildClabe(bank: string, plaza: string, account: string): string {
  const first17 = `${bank}${plaza}${account}`;
  return `${first17}${clabeCheckDigit(first17)}`;
}

const CURP_STATES =
  'AS|BC|BS|CC|CS|CH|CL|CM|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE';
const CURP_RE = new RegExp(
  `^[A-Z][AEIOUX][A-Z]{2}\\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\\d|3[01])[HMX](${CURP_STATES})[B-DF-HJ-NP-TV-Z]{3}[A-Z\\d]\\d$`,
);

export function isValidCurp(curp: string): boolean {
  return CURP_RE.test(curp.trim().toUpperCase());
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s()-]/g, '');
}

export function isValidMxPhone(phone: string): boolean {
  return /^(\+?52)?\d{10}$/.test(normalizePhone(phone));
}

export function isValidCnMobile(phone: string): boolean {
  return /^(\+?86)?1[3-9]\d{9}$/.test(normalizePhone(phone));
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function luhnValid(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** UnionPay debit cards: 16-19 digits, BIN starting with 62, Luhn-valid. */
export function isValidUnionPayCard(card: string): boolean {
  const digits = card.replace(/\s/g, '');
  return /^62\d{14,17}$/.test(digits) && luhnValid(digits);
}

export function isValidWeChatId(id: string): boolean {
  return /^[a-zA-Z][-_a-zA-Z0-9]{5,19}$/.test(id.trim()) || isValidCnMobile(id);
}

export function isValidAlipayId(id: string): boolean {
  return isValidEmail(id) || isValidCnMobile(id);
}

export function isValidPayoutAccount(method: PayoutMethod, account: string): boolean {
  switch (method) {
    case 'alipay':
      return isValidAlipayId(account);
    case 'wechat':
      return isValidWeChatId(account);
    case 'unionpay':
      return isValidUnionPayCard(account);
  }
}

/** Chinese given + family name in Han characters (2-6 chars). */
export function isValidHanziName(name: string): boolean {
  return /^[一-龥·]{2,6}$/.test(name.trim());
}

/** Pinyin as shown on Chinese IDs / bank accounts, e.g. "WANG XIAOMING". */
export function isValidPinyinName(name: string): boolean {
  return /^[A-Za-zÜü]+( [A-Za-zÜü]+){1,3}$/.test(name.trim());
}

export function isValidFullName(name: string): boolean {
  return /^[A-Za-zÁÉÍÓÚÑÜáéíóúñü.'-]+( [A-Za-zÁÉÍÓÚÑÜáéíóúñü.'-]+){1,5}$/.test(name.trim());
}

export function maskAccount(account: string): string {
  const clean = account.replace(/\s/g, '');
  if (clean.length <= 4) return clean;
  if (clean.includes('@')) {
    const [user, domain] = clean.split('@');
    return `${user.slice(0, 2)}***@${domain}`;
  }
  return `${'•'.repeat(Math.min(clean.length - 4, 8))}${clean.slice(-4)}`;
}
