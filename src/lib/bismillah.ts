export const BISMILLAH = {
  arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
  transliteration: 'Bismillâhirrahmânirrahîm.',
  meaning: 'Rahmân ve Rahîm olan Allah’ın adıyla.',
  audio_url: 'https://everyayah.com/data/Alafasy_128kbps/001001.mp3',
} as const;

const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;

/**
 * Tevbe Sûresi (9. sûre) veya metni hâlihazırda Besmele ile başlayan
 * dualar dışında her sûre ve dua için başa Besmele eklenmesi gerektiğini belirler.
 */
export function needsBismillah(arabicText: string, reference?: string): boolean {
  if (reference && /(?:^|[^\d])9\s*[:/]/.test(reference)) {
    return false;
  }
  const normalized = arabicText
    .trim()
    .replace(DIACRITICS_RE, '')
    .replace(/\u0671/g, 'ا');
  return !normalized.startsWith('بسم الله');
}
