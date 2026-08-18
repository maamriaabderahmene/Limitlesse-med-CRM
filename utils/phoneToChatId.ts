export function phoneToChatId(phone: string, defaultCountryCode = '213'): string {
  if (!phone) throw new Error('Phone number is required');

  const digits = phone.replace(/\D/g, '');

  if (!digits) throw new Error('No digits found in phone number');

  let normalized = digits;

  if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('0')) {
    normalized = defaultCountryCode + normalized.slice(1);
  }

  return `${normalized}@c.us`;
}
