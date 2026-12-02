import {
  buildQuote,
  checkSendAmount,
  customerRateFrom,
  formatCny,
  formatMxn,
  isQuoteExpired,
  MAX_SEND_MXN,
  QUOTE_TTL_MS,
  round2,
} from '../src/domain/fx';
import {
  completeness,
  DEMO_RECIPIENT,
  DEMO_SENDER,
  DEMO_UNIONPAY_CARD,
  EMPTY_RECIPIENT,
  EMPTY_SENDER,
  recipientErrors,
  senderErrors,
  toRecipient,
  toSender,
  withLuhnDigit,
} from '../src/domain/forms';
import { createRng, gaussian, randomDigits, randomId } from '../src/domain/random';
import { formatCountdown, timeBeijing, timeCdmx, ymdCdmx } from '../src/domain/time';
import {
  buildClabe,
  clabeCheckDigit,
  isValidAlipayId,
  isValidClabe,
  isValidCnMobile,
  isValidCurp,
  isValidHanziName,
  isValidMxPhone,
  isValidPinyinName,
  isValidUnionPayCard,
  isValidWeChatId,
  luhnValid,
  maskAccount,
} from '../src/domain/validators';

describe('CLABE', () => {
  test('computes the Banxico control digit for a known CLABE', () => {
    expect(clabeCheckDigit('03218000011835971')).toBe(9);
    expect(isValidClabe('032180000118359719')).toBe(true);
  });

  test('rejects wrong check digit or length', () => {
    expect(isValidClabe('032180000118359710')).toBe(false);
    expect(isValidClabe('12345')).toBe(false);
    expect(() => clabeCheckDigit('123')).toThrow();
  });

  test('buildClabe always produces a valid STP CLABE', () => {
    const rng = createRng(1);
    for (let i = 0; i < 50; i++) {
      const clabe = buildClabe('646', '180', randomDigits(rng, 11));
      expect(clabe).toMatch(/^646180\d{12}$/);
      expect(isValidClabe(clabe)).toBe(true);
    }
  });
});

describe('identity and account validators', () => {
  test('validates CURP format', () => {
    expect(isValidCurp('LOGM900215MJCPRR09')).toBe(true);
    expect(isValidCurp('logm900215mjcprr09')).toBe(true);
    expect(isValidCurp('LOGM901315MJCPRR09')).toBe(false);
    expect(isValidCurp('ABC')).toBe(false);
  });

  test('validates Mexican and Chinese phones', () => {
    expect(isValidMxPhone('33 1234 5678')).toBe(true);
    expect(isValidMxPhone('+52 3312345678')).toBe(true);
    expect(isValidMxPhone('12345')).toBe(false);
    expect(isValidCnMobile('138 1234 5678')).toBe(true);
    expect(isValidCnMobile('+8613812345678')).toBe(true);
    expect(isValidCnMobile('12812345678')).toBe(false);
  });

  test('validates payout accounts per rail', () => {
    expect(isValidAlipayId('wang@example.cn')).toBe(true);
    expect(isValidAlipayId('13812345678')).toBe(true);
    expect(isValidAlipayId('nope')).toBe(false);
    expect(isValidWeChatId('wxid_wangxm88')).toBe(true);
    expect(isValidWeChatId('1bad')).toBe(false);
    expect(isValidUnionPayCard(DEMO_UNIONPAY_CARD)).toBe(true);
    expect(isValidUnionPayCard('4111111111111111')).toBe(false);
  });

  test('luhn checks', () => {
    expect(luhnValid('79927398713')).toBe(true);
    expect(luhnValid('79927398710')).toBe(false);
    expect(luhnValid('abc')).toBe(false);
    expect(luhnValid(withLuhnDigit('621700123456789012'))).toBe(true);
  });

  test('validates names', () => {
    expect(isValidHanziName('王小明')).toBe(true);
    expect(isValidHanziName('Wang')).toBe(false);
    expect(isValidPinyinName('WANG XIAOMING')).toBe(true);
    expect(isValidPinyinName('WANG')).toBe(false);
  });

  test('masks accounts without leaking full numbers', () => {
    expect(maskAccount('6217001234567890128')).toBe('••••••••0128');
    expect(maskAccount('wang@example.cn')).toBe('wa***@example.cn');
    expect(maskAccount('123')).toBe('123');
  });
});

describe('FX quote', () => {
  test('applies spread, fixed fee and IVA', () => {
    const q = buildQuote(10_000, 0.3862, 1_000, 'Q1');
    expect(q.customerRate).toBe(customerRateFrom(0.3862));
    expect(q.customerRate).toBeLessThan(0.3862);
    expect(q.feeMxn).toBe(49);
    expect(q.ivaMxn).toBe(7.84);
    expect(q.totalMxn).toBe(10_056.84);
    expect(q.receiveCny).toBe(round2(10_000 * q.customerRate));
    expect(q.expiresAt).toBe(1_000 + QUOTE_TTL_MS);
  });

  test('rejects amounts out of range and bad rates', () => {
    expect(checkSendAmount(100).ok).toBe(false);
    expect(checkSendAmount(MAX_SEND_MXN + 1).ok).toBe(false);
    expect(checkSendAmount(Number.NaN).ok).toBe(false);
    expect(() => buildQuote(100, 0.38, 0, 'x')).toThrow();
    expect(() => buildQuote(1000, 0, 0, 'x')).toThrow();
  });

  test('expires after TTL', () => {
    const q = buildQuote(1000, 0.38, 0, 'x');
    expect(isQuoteExpired(q, QUOTE_TTL_MS - 1)).toBe(false);
    expect(isQuoteExpired(q, QUOTE_TTL_MS)).toBe(true);
  });

  test('formats currencies', () => {
    expect(formatMxn(1234.5)).toContain('1,234.50');
    expect(formatCny(88.1)).toContain('88.10');
  });
});

describe('forms', () => {
  test('empty forms have every required error', () => {
    expect(Object.keys(recipientErrors(EMPTY_RECIPIENT))).toHaveLength(4);
    expect(Object.keys(senderErrors(EMPTY_SENDER))).toHaveLength(6);
    expect(completeness(senderErrors(EMPTY_SENDER), 6)).toBe(0);
  });

  test('demo data is valid and normalized', () => {
    expect(recipientErrors(DEMO_RECIPIENT)).toEqual({});
    expect(senderErrors(DEMO_SENDER)).toEqual({});
    expect(completeness(senderErrors(DEMO_SENDER), 6)).toBe(1);
    expect(toRecipient({ ...DEMO_RECIPIENT, pinyinName: ' wang xiaoming ' }).pinyinName).toBe('WANG XIAOMING');
    expect(toRecipient({ ...DEMO_RECIPIENT, method: 'wechat' }).bankName).toBe('WeChat Pay');
    expect(toRecipient({ ...DEMO_RECIPIENT, method: 'unionpay' }).bankName).toContain('ICBC');
    expect(toSender({ ...DEMO_SENDER, curp: 'logm900215mjcprr09' }).curp).toBe('LOGM900215MJCPRR09');
  });
});

describe('random and time helpers', () => {
  test('rng is deterministic', () => {
    const a = createRng(7);
    const b = createRng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(randomId(createRng(3), 8)).toMatch(/^[A-Z2-9]{8}$/);
    expect(Number.isFinite(gaussian(createRng(9)))).toBe(true);
  });

  test('formats CDMX and Beijing times (14h apart)', () => {
    const t = Date.UTC(2026, 11, 2, 18, 30, 0);
    expect(timeCdmx(t)).toBe('12:30');
    expect(timeBeijing(t)).toBe('02:30');
    expect(timeCdmx(t, true)).toBe('12:30:00');
    expect(ymdCdmx(t)).toBe('20261202');
    expect(formatCountdown(125_000)).toBe('02:05');
    expect(formatCountdown(-5)).toBe('00:00');
  });
});
