import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Pause, Play, Volume2 } from 'lucide-react';
import { BISMILLAH, needsBismillah } from '../lib/bismillah';
import { type PrayerVerse } from '../lib/charity';

export interface PrayerReaderPlayerProps {
  title: string;
  arabicText: string;
  turkishMeaning: string;
  turkishTextType?: 'translation' | 'simplified';
  reference?: string;
  audioUrl?: string;
  audioAttribution?: string;
  verses?: PrayerVerse[];
}

interface DisplayVerseItem extends PrayerVerse {
  isBismillah?: boolean;
}

const SPEEDS = [1, 1.25, 0.75] as const;

function toArabicIndic(num: number): string {
  return String(num).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

/**
 * Kesintisiz dua okuyucu ve tilavet oynatıcı.
 * Ayetleri tek akıcı metin halinde gösterir; okunuşu (transliteration), Türkçe meal/anlam
 * ve sesli tilaveti ayet ayet bölmeden bütüncül biçimde sunar.
 */
export function PrayerReaderPlayer({
  title,
  arabicText,
  turkishMeaning,
  turkishTextType = 'translation',
  reference,
  audioUrl,
  audioAttribution,
  verses = [],
}: PrayerReaderPlayerProps) {
  const hasVerses = verses.length > 0;
  const perVerseAudio = hasVerses && verses.every((v) => Boolean(v.audio_url?.trim()));
  const fullAudio = audioUrl?.trim() || '';

  const showBismillah = useMemo(
    () => needsBismillah(hasVerses ? verses[0].arabic : arabicText, reference),
    [hasVerses, verses, arabicText, reference],
  );

  const displayItems = useMemo<DisplayVerseItem[]>(() => {
    if (!hasVerses) return [];
    const base: DisplayVerseItem[] = verses.map((v) => ({ ...v, isBismillah: false }));
    if (!showBismillah) return base;
    return [
      {
        number: 0,
        isBismillah: true,
        arabic: BISMILLAH.arabic,
        transliteration: BISMILLAH.transliteration,
        meaning: BISMILLAH.meaning,
        audio_url: perVerseAudio ? BISMILLAH.audio_url : '',
      },
      ...base,
    ];
  }, [hasVerses, verses, showBismillah, perVerseAudio]);

  const tracks = useMemo<string[]>(() => {
    if (perVerseAudio) return displayItems.map((v) => v.audio_url?.trim() || '');
    if (fullAudio) return [fullAudio];
    return [];
  }, [perVerseAudio, displayItems, fullAudio]);

  const hasAudio = tracks.length > 0;

  const [activeIndex, setActiveIndex] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [error, setError] = useState('');

  const speed = SPEEDS[speedIndex];
  const audioRef = useRef<HTMLAudioElement>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const scrollBoxRef = useRef<HTMLDivElement>(null);
  const inlineRefs = useRef<Array<HTMLSpanElement | HTMLButtonElement | null>>([]);
  const loadedIndexRef = useRef<number>(-1);

  // Sonraki ayetin sesini önceden yükle (kesintisiz geçiş için)
  useEffect(() => {
    if (!perVerseAudio) return;
    const nextSrc = tracks[activeIndex + 1];
    if (!nextSrc) return;
    if (!preloadRef.current) {
      preloadRef.current = new Audio();
      preloadRef.current.preload = 'auto';
    }
    if (preloadRef.current.src !== nextSrc) {
      preloadRef.current.src = nextSrc;
      preloadRef.current.load();
    }
  }, [activeIndex, perVerseAudio, tracks]);

  // Çalma sırasında okunan bölümü yalnızca iç okuma alanında görünür tut
  useEffect(() => {
    if (!hasVerses || !isPlaying) return;
    const container = scrollBoxRef.current;
    const el = inlineRefs.current[activeIndex];
    if (!container || !el) return;
    const elRect = el.getBoundingClientRect();
    const boxRect = container.getBoundingClientRect();
    const relativeTop = elRect.top - boxRect.top + container.scrollTop;
    const relativeBottom = relativeTop + elRect.height;
    if (
      relativeTop < container.scrollTop
      || relativeBottom > container.scrollTop + container.clientHeight
    ) {
      container.scrollTo({ top: Math.max(0, relativeTop - 16), behavior: 'smooth' });
    }
  }, [activeIndex, isPlaying, hasVerses]);

  // Bileşen kaldırıldığında sesi temizle
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
      if (preloadRef.current) {
        preloadRef.current.src = '';
        preloadRef.current = null;
      }
    };
  }, []);

  function playTrack(index: number) {
    const audio = audioRef.current;
    if (!audio || !hasAudio) return;
    const trackIndex = perVerseAudio ? index : 0;
    const src = tracks[trackIndex];
    if (!src) return;

    setError('');
    setHasInteracted(true);
    setActiveIndex(perVerseAudio ? index : activeIndex);

    if (loadedIndexRef.current !== trackIndex || !audio.src) {
      audio.src = src;
      loadedIndexRef.current = trackIndex;
      setProgress(0);
    }
    audio.defaultPlaybackRate = speed;
    audio.playbackRate = speed;
    audio.play().catch(() => {
      setIsPlaying(false);
      setIsBuffering(false);
      setError('Tilavet başlatılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.');
    });
  }

  function handleTogglePlay() {
    const audio = audioRef.current;
    if (!audio || !hasAudio) return;
    if (isPlaying) {
      audio.pause();
      return;
    }
    playTrack(activeIndex);
  }

  function handleSegmentClick(index: number) {
    if (!hasVerses || !perVerseAudio) return;
    const clamped = Math.max(0, Math.min(displayItems.length - 1, index));
    playTrack(clamped);
  }

  function handleEnded() {
    if (perVerseAudio && activeIndex + 1 < tracks.length) {
      playTrack(activeIndex + 1);
      return;
    }
    setIsPlaying(false);
    setHasInteracted(false);
    setProgress(0);
    loadedIndexRef.current = -1;
    setActiveIndex(0);
  }

  function handleTimeUpdate() {
    const audio = audioRef.current;
    if (!audio || !audio.duration || Number.isNaN(audio.duration)) return;
    const ratio = audio.currentTime / audio.duration;
    setProgress(ratio);
    if (!perVerseAudio && hasVerses) {
      const estimated = Math.min(displayItems.length - 1, Math.floor(ratio * displayItems.length));
      if (estimated !== activeIndex) setActiveIndex(estimated);
    }
  }

  function cycleSpeed() {
    const nextIdx = (speedIndex + 1) % SPEEDS.length;
    const nextSpeed = SPEEDS[nextIdx];
    setSpeedIndex(nextIdx);
    if (audioRef.current) {
      audioRef.current.defaultPlaybackRate = nextSpeed;
      audioRef.current.playbackRate = nextSpeed;
    }
  }

  const overallPercent = perVerseAudio
    ? ((activeIndex + progress) / tracks.length) * 100
    : progress * 100;

  const meaningHeading = turkishTextType === 'simplified' ? 'Türkçe Anlam' : 'Türkçe Meal';
  const hasTransliteration = hasVerses
    ? displayItems.some((item) => Boolean(item.transliteration?.trim()))
    : showBismillah;
  const hasMeaning = hasVerses
    ? displayItems.some((item) => Boolean(item.meaning?.trim()))
    : Boolean(turkishMeaning.trim());
  const highlightActive = isPlaying || hasInteracted;

  return (
    <div className="overflow-hidden rounded-2xl border border-pine/15 bg-canvas">
      {hasAudio && (
        <audio
          ref={audioRef}
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onCanPlay={() => setIsBuffering(false)}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
          onError={() => {
            setIsPlaying(false);
            setIsBuffering(false);
            setError('Tilavet kaydı yüklenemedi. Lütfen daha sonra tekrar deneyin.');
          }}
          className="hidden"
        />
      )}

      {/* Üst Başlık */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-pine/10 bg-white/75 px-4 py-3">
        <p className="font-display text-sm font-bold text-pine">{title}</p>
        {reference && <p className="text-xs font-medium text-[#4A534C]">{reference}</p>}
      </div>

      {/* Kesintisiz Okuma Alanı */}
      <div
        ref={scrollBoxRef}
        className="max-h-[300px] space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
      >
        {/* Başlangıç Besmelesi (Gerekiyorsa) */}
        {showBismillah && (
          <div className="border-b border-pine/10 pb-2.5 text-center">
            {perVerseAudio ? (
              <button
                type="button"
                onClick={() => handleSegmentClick(0)}
                className={`cursor-pointer rounded-xl px-3 py-1 transition-colors ${
                  highlightActive && activeIndex === 0 ? 'bg-sage-card' : 'hover:bg-sage-card/55'
                }`}
              >
                <span dir="rtl" lang="ar" className="arabic-text block text-xl leading-[2] text-pine">
                  {BISMILLAH.arabic}
                </span>
              </button>
            ) : (
              <p dir="rtl" lang="ar" className="arabic-text text-xl leading-[2] text-pine">
                {BISMILLAH.arabic}
              </p>
            )}
          </div>
        )}

        {/* Kesintisiz Arapça Metin */}
        {hasVerses ? (
          <p dir="rtl" lang="ar" className="arabic-text text-right text-xl leading-[2.15] text-ink">
            {verses.map((verse, idx) => {
              const displayIdx = showBismillah ? idx + 1 : idx;
              const active = highlightActive && displayIdx === activeIndex;
              return (
                <span
                  key={verse.number}
                  ref={(el) => {
                    inlineRefs.current[displayIdx] = el;
                  }}
                  role={perVerseAudio ? 'button' : undefined}
                  tabIndex={perVerseAudio ? 0 : undefined}
                  onClick={perVerseAudio ? () => handleSegmentClick(displayIdx) : undefined}
                  onKeyDown={
                    perVerseAudio
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSegmentClick(displayIdx);
                          }
                        }
                      : undefined
                  }
                  className={`rounded-md px-1 py-0.5 transition-colors ${
                    perVerseAudio ? 'cursor-pointer' : ''
                  } ${
                    active ? 'bg-sage-card text-ink' : perVerseAudio ? 'hover:bg-sage-card/50' : ''
                  }`}
                >
                  {verse.arabic}{' '}
                  <span className="text-sm text-[#7D5F1C]" aria-hidden="true">
                    ﴿{toArabicIndic(verse.number)}﴾
                  </span>{' '}
                </span>
              );
            })}
          </p>
        ) : (
          arabicText && (
            <p dir="rtl" lang="ar" className="arabic-text text-right text-xl leading-[2.15] text-ink">
              {arabicText}
            </p>
          )
        )}

        {/* Arapçanın Türkçe Okunuşu */}
        {hasTransliteration && (
          <div className="border-t border-pine/10 pt-3">
            <span className="mb-1 block text-[11px] font-bold tracking-wider text-[#4A534C] uppercase">
              Okunuşu
            </span>
            {hasVerses ? (
              <p className="text-[13.5px] leading-relaxed font-medium italic text-pine">
                {displayItems.map((item, displayIdx) => {
                  const text = item.transliteration?.trim();
                  if (!text) return null;
                  const active = highlightActive && displayIdx === activeIndex;
                  return (
                    <span
                      key={item.isBismillah ? 'bismillah-tr' : item.number}
                      role={perVerseAudio ? 'button' : undefined}
                      tabIndex={perVerseAudio ? 0 : undefined}
                      onClick={perVerseAudio ? () => handleSegmentClick(displayIdx) : undefined}
                      onKeyDown={
                        perVerseAudio
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSegmentClick(displayIdx);
                              }
                            }
                          : undefined
                      }
                      className={`rounded px-0.5 transition-colors ${
                        perVerseAudio ? 'cursor-pointer' : ''
                      } ${
                        active ? 'bg-sage-card font-semibold text-ink' : perVerseAudio ? 'hover:bg-sage-card/50' : ''
                      }`}
                    >
                      {text}{' '}
                    </span>
                  );
                })}
              </p>
            ) : (
              <p className="text-[13.5px] leading-relaxed font-medium italic text-pine">
                {BISMILLAH.transliteration}
              </p>
            )}
          </div>
        )}

        {/* Türkçe Meal / Anlam */}
        {hasMeaning && (
          <div className="border-t border-pine/10 pt-3">
            <span className="mb-1 block text-[11px] font-bold tracking-wider text-[#4A534C] uppercase">
              {meaningHeading}
            </span>
            {hasVerses ? (
              <p className="text-[13.5px] leading-relaxed text-[#2F3631]">
                {displayItems.map((item, displayIdx) => {
                  const text = item.meaning?.trim();
                  if (!text) return null;
                  const active = highlightActive && displayIdx === activeIndex;
                  return (
                    <span
                      key={item.isBismillah ? 'bismillah-meaning' : item.number}
                      role={perVerseAudio ? 'button' : undefined}
                      tabIndex={perVerseAudio ? 0 : undefined}
                      onClick={perVerseAudio ? () => handleSegmentClick(displayIdx) : undefined}
                      onKeyDown={
                        perVerseAudio
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSegmentClick(displayIdx);
                              }
                            }
                          : undefined
                      }
                      className={`rounded px-0.5 transition-colors ${
                        perVerseAudio ? 'cursor-pointer' : ''
                      } ${
                        active ? 'bg-sage-card font-semibold text-ink' : perVerseAudio ? 'hover:bg-sage-card/50' : ''
                      }`}
                    >
                      {text}{' '}
                    </span>
                  );
                })}
              </p>
            ) : (
              <p className="text-[13.5px] leading-relaxed text-[#2F3631]">{turkishMeaning}</p>
            )}
          </div>
        )}
      </div>

      {/* Sesli Tilavet Kontrol Çubuğu */}
      <div className="space-y-2.5 border-t border-pine/12 bg-white px-4 py-3">
        {hasAudio && (
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-pine/12"
            role="progressbar"
            aria-label="Tilavet ilerlemesi"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(overallPercent)}
          >
            <div
              className="h-full rounded-full bg-pine transition-[width] duration-200 ease-linear"
              style={{ width: `${Math.min(100, Math.max(0, overallPercent))}%` }}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {hasAudio ? (
            <>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? `${title} tilavetini duraklat` : `${title} tilavetini dinle`}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-pine px-4 py-1.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
              >
                {isBuffering && isPlaying ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : isPlaying ? (
                  <Pause className="size-3.5" aria-hidden="true" />
                ) : (
                  <Play className="size-3.5" aria-hidden="true" />
                )}
                <span>{isPlaying ? 'Duraklat' : 'Tilaveti Dinle'}</span>
              </button>

              <button
                type="button"
                onClick={cycleSpeed}
                title="Okuma hızını değiştir"
                aria-label={`Okuma hızı ${speed}x`}
                className="inline-flex min-h-9 min-w-12 cursor-pointer items-center justify-center rounded-full border border-pine/20 bg-canvas px-3 py-1 font-display text-xs font-bold tabular-nums text-pine transition-colors hover:bg-sage-card"
              >
                {speed}x
              </button>
            </>
          ) : (
            <span className="text-xs text-[#4A534C]">Bu dua için tilavet kaydı bulunmuyor.</span>
          )}
        </div>

        {error ? (
          <p role="alert" className="text-xs font-semibold text-[#8B1E1F]">
            {error}
          </p>
        ) : (
          hasAudio
          && audioAttribution && (
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#4A534C]">
              <Volume2 className="size-3.5 text-pine" aria-hidden="true" />
              <span>{audioAttribution}</span>
            </p>
          )
        )}
      </div>
    </div>
  );
}
