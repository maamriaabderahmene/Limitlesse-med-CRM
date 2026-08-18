/**
 * Phone number normalization and matching utilities.
 *
 * Handles formats like:
 *   "+213 772 60 52 62"   → "+213772605262"
 *   "+213 0772 60 52 62"  → "+213772605262"
 *   "0772 60 52 62"       → "0772605262"
 *   "+33 6 12 34 56 78"   → "+33612345678"
 */

/**
 * Normalize a phone number for storage and matching.
 * Removes spaces, dashes, parentheses, and leading zeros after country code.
 */
export function normalizePhone(raw: string): string {
  // Strip all whitespace, dashes, parentheses, dots
  let cleaned = raw.replace(/[\s\-\(\)\.]/g, '');

  // Handle Algeria-specific: +2130XXX → +213XXX (remove leading 0 after +213)
  if (cleaned.startsWith('+213') && cleaned.length > 4) {
    const afterCode = cleaned.slice(4);
    if (afterCode.startsWith('0')) {
      cleaned = '+213' + afterCode.slice(1);
    }
  }

  return cleaned;
}

/**
 * Check if two phone numbers match after normalization.
 */
export function phonesMatch(a: string, b: string): boolean {
  return normalizePhone(a) === normalizePhone(b);
}

/**
 * Find a phone number in an array of phones (normalized comparison).
 */
export function findPhoneInArray(phone: string, phones: string[]): boolean {
  const normalized = normalizePhone(phone);
  return phones.some((p) => normalizePhone(p) === normalized);
}

/**
 * Format a phone number for display (add spaces for readability).
 * Only for Algerian numbers; others returned as-is.
 */
export function formatPhoneDisplay(phone: string): string {
  const norm = normalizePhone(phone);
  if (norm.startsWith('+213') && norm.length === 13) {
    // +213 XXX XX XX XX
    return `+213 ${norm.slice(4, 7)} ${norm.slice(7, 9)} ${norm.slice(9, 11)} ${norm.slice(11)}`;
  }
  return phone;
}

/**
 * Normalize a WhatsApp phone/chat identifier to bare international digits
 * (no `+`, no WhatsApp suffix).
 *
 * Accepted inputs:
 *   "2131234567@c.us"      -> "2131234567"
 *   "2131234567@lid"       -> "2131234567"
 *   "2131234567@s.whatsapp.net" -> "2131234567"
 *   "2131234567"           -> "2131234567"
 *   "+2131234567"          -> "2131234567"
 *   "0123456789" (Algeria) -> "2131234567"
 *
 * @throws Error if the value is empty or too short after normalization.
 */
export function normalizePhoneNumber(phone: string): string {
  if (!phone) throw new Error('Invalid phone number: empty');

  // 1. Strip any WhatsApp suffix (@c.us, @lid, @s.whatsapp.net, ...)
  let normalized = phone.split('@')[0];

  // 2. Strip any leading plus and all non-numeric characters
  normalized = normalized.replace(/[^\d]/g, '');

  // 3. Handle Algeria local format (0XXXXXXXX -> 213XXXXXXXX)
  if (normalized.startsWith('0') && normalized.length === 10) {
    normalized = '213' + normalized.slice(1);
  }

  // 4. Require a sane minimum length
  if (normalized.length < 10) {
    throw new Error(`Invalid phone number: ${phone} (too short after normalization)`);
  }

  return normalized;
}

/**
 * Strip every non-numeric character from a phone string (for API calls).
 */
export function sanitizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}
