import { describe, it, expect } from 'vitest';
import { normalizePhoneNumber, sanitizePhone } from '@/lib/utils/phone';

describe('normalizePhoneNumber', () => {
  it.each([
    ['213555123456@c.us', '213555123456'],
    ['213555123456@lid', '213555123456'],
    ['213555123456@s.whatsapp.net', '213555123456'],
    ['213555123456', '213555123456'],
    ['+213555123456', '213555123456'],
    ['0555123456', '213555123456'],
    ['213555123456789', '213555123456789'],
    ['+213 555 123 456', '213555123456'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizePhoneNumber(input)).toBe(expected);
  });

  it('throws on empty string', () => {
    expect(() => normalizePhoneNumber('')).toThrow('Invalid phone number: empty');
  });

  it('throws on too short number', () => {
    expect(() => normalizePhoneNumber('123')).toThrow('too short after normalization');
  });

  it('throws on too short number after +213', () => {
    expect(() => normalizePhoneNumber('+213555123')).toThrow('too short after normalization');
  });
});

describe('sanitizePhone', () => {
  it('removes all non-numeric characters', () => {
    expect(sanitizePhone('+1 (555) 123-4567')).toBe('15551234567');
  });

  it('returns empty string for empty input', () => {
    expect(sanitizePhone('')).toBe('');
  });

  it('keeps only digits', () => {
    expect(sanitizePhone('213-555-123-456')).toBe('213555123456');
  });
});
