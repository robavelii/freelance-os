import { describe, it, expect } from 'vitest';
import { currency, logoDataUrl, money, statusesAllowedBefore, httpsUrl } from '../validation';

describe('validation', () => {
  it('allows only forward status moves an owner may make', () => {
    expect(statusesAllowedBefore('PAID').sort()).toEqual(['OVERDUE', 'SENT', 'VIEWED']);
    expect(statusesAllowedBefore('DRAFT')).toEqual([]);
    expect(statusesAllowedBefore('VOID').sort()).toEqual(['DRAFT', 'OVERDUE', 'SENT', 'VIEWED']);
    expect(statusesAllowedBefore('SENT')).toEqual(['DRAFT']);
  });

  it('accepts ISO 4217 codes only', () => {
    expect(currency.parse('eur')).toBe('EUR');
    expect(currency.safeParse('XYZ1').success).toBe(false);
    expect(currency.safeParse('').success).toBe(false);
  });

  it('rejects non-positive, non-finite and huge amounts', () => {
    expect(money.parse('12.5')).toBe(12.5);
    for (const bad of ['0', '-1', 'NaN', 'Infinity', '1e12', 'abc']) {
      expect(money.safeParse(bad).success).toBe(false);
    }
  });

  it('accepts PNG and JPEG data URLs for the logo, nothing else', () => {
    expect(logoDataUrl.safeParse('data:image/png;base64,iVBORw0KGgo=').success).toBe(true);
    expect(logoDataUrl.safeParse('data:image/svg+xml;base64,PHN2Zz4=').success).toBe(false);
    expect(logoDataUrl.safeParse('https://example.com/logo.png').success).toBe(false);
    expect(logoDataUrl.safeParse('http://169.254.169.254/latest').success).toBe(false);
  });

  it('accepts https links only for receipts', () => {
    expect(httpsUrl.safeParse('https://example.com/r.pdf').success).toBe(true);
    expect(httpsUrl.safeParse('http://example.com/r.pdf').success).toBe(false);
    expect(httpsUrl.safeParse('javascript:alert(1)').success).toBe(false);
  });
});
