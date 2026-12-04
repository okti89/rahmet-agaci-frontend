export const TURKISH_PHONE_FORMATTED_LENGTH = 14;

/**
 * Türkiye telefon numarasını "05XX XXX XX XX" biçimine dönüştürür.
 * Rakam olmayan karakterleri temizler, başa sabit "0" koyar (+90 önekini de 0'a çevirir)
 * ve en fazla 11 hane (boşluklarla 14 karakter) saklar.
 */
export function formatTurkishPhone(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, '');
  if (!digitsOnly) return '';

  let normalized = digitsOnly;
  if (normalized.startsWith('90') && normalized.length >= 11) {
    normalized = `0${normalized.slice(2)}`;
  } else if (!normalized.startsWith('0')) {
    normalized = `0${normalized}`;
  }

  normalized = normalized.slice(0, 11);

  const part1 = normalized.slice(0, 4);
  const part2 = normalized.slice(4, 7);
  const part3 = normalized.slice(7, 9);
  const part4 = normalized.slice(9, 11);

  return [part1, part2, part3, part4].filter(Boolean).join(' ');
}

/**
 * Tam biçimlendirilmiş Türk telefon numarasının (0XXX XXX XX XX = 14 karakter)
 * geçerli olup olmadığını denetler.
 */
export function isValidTurkishPhone(value: string): boolean {
  return /^0\d{3} \d{3} \d{2} \d{2}$/.test(value.trim());
}

/**
 * Form gönderiminden önce boş ya da yalnızca "0" bırakılmış alanı temizler,
 * dolu ise standart "0XXX XXX XX XX" biçimine döndürür.
 */
export function normalizeTurkishPhoneForSubmit(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed === '0') return '';
  return formatTurkishPhone(trimmed);
}
