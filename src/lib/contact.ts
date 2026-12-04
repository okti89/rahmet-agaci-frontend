export const supportNumber = '905426907712';
export const supportEmail = 'rahmetagaci@gmail.com';

export function supportWhatsAppUrl(message?: string) {
  const url = `https://wa.me/${supportNumber}`;
  return message ? `${url}?text=${encodeURIComponent(message)}` : url;
}
