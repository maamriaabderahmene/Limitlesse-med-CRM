export function formatCurrency(amount: number | null | undefined, currency = 'DZD'): string {
  if (amount == null) return '—';
  const locale = currency === 'DZD' ? 'fr-DZ' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}
