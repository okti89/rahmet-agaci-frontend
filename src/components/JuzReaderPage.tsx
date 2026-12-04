import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Loader2,
  Pause,
  Play,
  Volume2,
} from 'lucide-react';
import { type Profile } from '../lib/auth';
import { usePageTitle } from '../lib/document-title';
import { notifySuccess } from '../lib/toast';
import {
  fetchJuzDetail,
  fetchKhatmDetail,
  parseKhatmApiError,
  updateKhatmJuzProgress,
  type JuzDetail,
  type JuzVerse,
} from '../lib/khatms';

const VERSES_PER_PAGE = 12;
const BISMILLAH_TANZIL = 'بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ';
const ARABIC_SIZES = [
  'text-2xl sm:text-[1.75rem] leading-[2.35]',
  'text-[1.75rem] sm:text-[2.1rem] leading-[2.35]',
  'text-[2rem] sm:text-[2.5rem] leading-[2.35]',
] as const;
const SPEEDS = [1, 1.25, 0.75] as const;

function toArabicIndic(num: number): string {
  return String(num).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

function splitSurahOpening(verse: JuzVerse): {
  showSurahHeader: boolean;
  showSeparateBismillah: boolean;
  bodyArabic: string;
} {
  if (verse.verse_number !== 1) {
    return {
      showSurahHeader: false,
      showSeparateBismillah: false,
      bodyArabic: verse.arabic_text,
    };
  }
  if (
    verse.surah_number > 1
    && verse.surah_number !== 9
    && verse.arabic_text.startsWith(BISMILLAH_TANZIL)
  ) {
    const rest = verse.arabic_text.slice(BISMILLAH_TANZIL.length).trim();
    return {
      showSurahHeader: true,
      showSeparateBismillah: Boolean(rest),
      bodyArabic: rest || verse.arabic_text,
    };
  }
  return {
    showSurahHeader: true,
    showSeparateBismillah: false,
    bodyArabic: verse.arabic_text,
  };
}

export function JuzReaderPage({
  juzNumber,
  shareCode,
  user,
}: {
  juzNumber: number;
  shareCode?: string;
  user: Profile | null | undefined;
}) {
  const [juzData, setJuzData] = useState<JuzDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [khatmTitle, setKhatmTitle] = useState('');
  const [canSaveProgress, setCanSaveProgress] = useState(false);
  const [savedVerseId, setSavedVerseId] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);
  const [savingProgress, setSavingProgress] = useState(false);
  const [progressNotice, setProgressNotice] = useState('');
  const [progressError, setProgressError] = useState('');

  const [page, setPage] = useState(0);
  const [sizeIndex, setSizeIndex] = useState(1);
  const [selectedVerseId, setSelectedVerseId] = useState<number | null>(null);

  // Audio playback
  const [playingVerseId, setPlayingVerseId] = useState<number | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [audioError, setAudioError] = useState('');

  const audioRef = useRef<HTMLAudioElement>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const loadedVerseIdRef = useRef<number | null>(null);

  const speed = SPEEDS[speedIndex];
  const backHref = shareCode ? `/hatim/${encodeURIComponent(shareCode)}` : '/hatim';
  const backLabel = shareCode ? 'Ortak Hatme Dön' : 'Ortak Hatimlere Dön';

  usePageTitle(`${juzNumber}. Cüz Okuma`);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');

    const juzPromise = fetchJuzDetail(juzNumber, controller.signal);
    const khatmPromise = shareCode
      ? fetchKhatmDetail(shareCode, controller.signal).catch(() => null)
      : Promise.resolve(null);

    Promise.all([juzPromise, khatmPromise]).then(
      ([juzRes, khatmRes]) => {
        if (controller.signal.aborted) return;
        setJuzData(juzRes);

        if (khatmRes) {
          setKhatmTitle(khatmRes.title);
          const slot = khatmRes.juz_slots.find((s) => s.juz_number === juzNumber);
          if (slot) {
            setCanSaveProgress(slot.is_mine);
            setCompleted(slot.status === 'completed');
            const initialSaved = slot.last_read_verse?.id ?? null;
            setSavedVerseId(initialSaved);
            setSelectedVerseId(initialSaved);
            if (initialSaved) {
              const idx = juzRes.verses.findIndex((v) => v.id === initialSaved);
              if (idx >= 0) setPage(Math.floor(idx / VERSES_PER_PAGE));
            }
          }
        }
        setLoading(false);
      },
      () => {
        if (!controller.signal.aborted) {
          setLoadError('Cüz metni şu anda yüklenemedi. Lütfen tekrar deneyin.');
          setLoading(false);
        }
      },
    );

    return () => controller.abort();
  }, [juzNumber, shareCode, user]);

  const verses = useMemo(() => juzData?.verses ?? [], [juzData]);
  const totalPages = Math.max(1, Math.ceil(verses.length / VERSES_PER_PAGE));

  const pageVerses = useMemo(() => {
    const start = page * VERSES_PER_PAGE;
    return verses.slice(start, start + VERSES_PER_PAGE);
  }, [verses, page]);

  const pageSurahRange = useMemo(() => {
    if (pageVerses.length === 0) return '';
    const first = pageVerses[0].surah_name;
    const last = pageVerses[pageVerses.length - 1].surah_name;
    return first === last ? `${first} Sûresi` : `${first} – ${last}`;
  }, [pageVerses]);

  const savedVerseObj = useMemo(
    () => (savedVerseId ? verses.find((v) => v.id === savedVerseId) ?? null : null),
    [verses, savedVerseId],
  );

  const savedVersePage = useMemo(() => {
    if (!savedVerseId) return null;
    const idx = verses.findIndex((v) => v.id === savedVerseId);
    return idx >= 0 ? Math.floor(idx / VERSES_PER_PAGE) : null;
  }, [verses, savedVerseId]);

  const activeSelectedVerse = useMemo(
    () => verses.find((v) => v.id === selectedVerseId) ?? pageVerses[0] ?? null,
    [verses, selectedVerseId, pageVerses],
  );

  // Preload next verse audio for gapless playback
  useEffect(() => {
    if (playingVerseId === null) return;
    const idx = verses.findIndex((v) => v.id === playingVerseId);
    const next = idx >= 0 ? verses[idx + 1] : null;
    if (!next?.audio_url) return;
    if (!preloadRef.current) {
      preloadRef.current = new Audio();
      preloadRef.current.preload = 'auto';
    }
    if (preloadRef.current.src !== next.audio_url) {
      preloadRef.current.src = next.audio_url;
      preloadRef.current.load();
    }
  }, [playingVerseId, verses]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (playingVerseId === null) {
      audio.pause();
      return;
    }

    const verse = verses.find((v) => v.id === playingVerseId);
    if (!verse?.audio_url) return;

    if (loadedVerseIdRef.current !== playingVerseId) {
      audio.src = verse.audio_url;
      audio.load();
      loadedVerseIdRef.current = playingVerseId;
    }

    audio.playbackRate = speed;
    setIsBuffering(true);
    setAudioError('');
    audio.play().catch(() => {
      setIsBuffering(false);
      setPlayingVerseId(null);
      setAudioError('Sesli tilavet oynatılamadı.');
    });
  }, [playingVerseId, verses, speed]);

  function handleTogglePlay() {
    if (playingVerseId !== null) {
      setPlayingVerseId(null);
      return;
    }
    const startVerse = activeSelectedVerse ?? pageVerses[0];
    if (!startVerse?.audio_url) {
      setAudioError('Bu bölüm için ses kaydı bulunamadı.');
      return;
    }
    setSelectedVerseId(startVerse.id);
    setPlayingVerseId(startVerse.id);
  }

  function handleVerseEnded() {
    if (playingVerseId === null) return;
    const idx = verses.findIndex((v) => v.id === playingVerseId);
    const next = idx >= 0 ? verses[idx + 1] : null;
    if (!next?.audio_url) {
      setPlayingVerseId(null);
      setIsBuffering(false);
      return;
    }
    const nextPage = Math.floor((idx + 1) / VERSES_PER_PAGE);
    if (nextPage !== page) setPage(nextPage);
    setSelectedVerseId(next.id);
    setPlayingVerseId(next.id);
  }

  async function handleSaveBookmark() {
    if (!shareCode || !canSaveProgress || !activeSelectedVerse || savingProgress) return;
    setSavingProgress(true);
    setProgressError('');
    setProgressNotice('');
    try {
      const updated = await updateKhatmJuzProgress(shareCode, juzNumber, {
        last_read_verse: activeSelectedVerse.id,
      });
      setSavedVerseId(updated.last_read_verse?.id ?? activeSelectedVerse.id);
      const msg = `${activeSelectedVerse.surah_name} ${activeSelectedVerse.verse_number}. âyet kaydedildi.`;
      setProgressNotice(msg);
      notifySuccess(msg);
    } catch (err) {
      setProgressError(parseKhatmApiError(err, 'Kaldığınız yer kaydedilemedi.'));
    } finally {
      setSavingProgress(false);
    }
  }

  async function handleToggleComplete() {
    if (!shareCode || !canSaveProgress || savingProgress) return;
    const nextCompleted = !completed;
    setSavingProgress(true);
    setProgressError('');
    setProgressNotice('');
    try {
      const updated = await updateKhatmJuzProgress(shareCode, juzNumber, {
        ...(activeSelectedVerse ? { last_read_verse: activeSelectedVerse.id } : {}),
        completed: nextCompleted,
      });
      setCompleted(updated.status === 'completed');
      if (updated.last_read_verse) setSavedVerseId(updated.last_read_verse.id);
      const msg = nextCompleted ? `${juzNumber}. cüz tamamlandı olarak işaretlendi.` : 'Tamamlandı işareti kaldırıldı.';
      setProgressNotice(msg);
      notifySuccess(msg);
    } catch (err) {
      setProgressError(parseKhatmApiError(err, 'Durum güncellenemedi.'));
    } finally {
      setSavingProgress(false);
    }
  }

  if (loading) {
    return (
      <section className="mx-auto w-full max-w-[1040px] px-6 pt-6 pb-20 sm:px-10">
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-[28px] border border-pine/15 bg-white p-10 text-center">
          <Loader2 className="size-8 animate-spin text-pine" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#4A534C]">{juzNumber}. cüz yükleniyor…</p>
        </div>
      </section>
    );
  }

  if (loadError || !juzData) {
    return (
      <section className="mx-auto w-full max-w-[920px] px-6 pt-6 pb-20 sm:px-10">
        <a href={backHref} className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {backLabel}
        </a>
        <div className="mt-6 rounded-[28px] border border-pine/15 bg-white p-10 text-center">
          <p className="font-display text-xl font-bold text-ink">Cüz yüklenemedi</p>
          <p className="mt-2 text-sm text-[#4A534C]">{loadError}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-[1040px] px-6 pt-3 pb-20 sm:px-10">
      <a
        href={backHref}
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {backLabel}
      </a>

      {/* Reader Header + Controls */}
      <div className="mt-4 rounded-[28px] border border-pine/15 bg-white p-6 shadow-[0_12px_36px_rgba(14,21,14,0.04)] sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-sage-card px-3 py-1 font-display text-xs font-bold text-pine">
                {juzNumber}. Cüz
              </span>
              {khatmTitle && (
                <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-ink">
                  {khatmTitle}
                </span>
              )}
              {pageSurahRange && (
                <span className="text-xs font-semibold text-[#4A534C]">{pageSurahRange}</span>
              )}
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-ink sm:text-3xl">
              {juzNumber}. Cüz Okuma
            </h1>
          </div>

          {/* Font size & Audio controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full border border-black/12 bg-canvas p-1">
              {(['A-', 'A', 'A+'] as const).map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={sizeIndex === idx}
                  onClick={() => setSizeIndex(idx)}
                  className={`min-h-8 cursor-pointer rounded-full px-3 text-xs font-bold transition-colors ${
                    sizeIndex === idx ? 'bg-pine text-lime-brand' : 'text-[#4A534C] hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
            >
              {isBuffering && playingVerseId !== null ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : playingVerseId !== null ? (
                <Pause className="size-4" aria-hidden="true" />
              ) : (
                <Play className="size-4" aria-hidden="true" />
              )}
              {playingVerseId !== null ? 'Tilaveti Durdur' : 'Sesli Dinle'}
            </button>

            <button
              type="button"
              onClick={() => setSpeedIndex((i) => (i + 1) % SPEEDS.length)}
              aria-label="Oynatma hızı"
              className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-full border border-pine/20 bg-canvas px-3.5 py-2 text-xs font-bold text-pine hover:bg-sage-card"
            >
              <Volume2 className="size-3.5" aria-hidden="true" />
              {speed}x
            </button>
          </div>
        </div>

        <audio
          ref={audioRef}
          onCanPlay={() => setIsBuffering(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onEnded={handleVerseEnded}
          onError={() => {
            setIsBuffering(false);
            setPlayingVerseId(null);
            setAudioError('Ses dosyası yüklenirken bir hata oluştu.');
          }}
        />

        {audioError && (
          <p role="alert" className="mt-3 rounded-xl bg-[#FEECEB] px-3.5 py-2 text-xs font-semibold text-[#8B1E1F]">
            {audioError}
          </p>
        )}

        {/* Khatm Progress Bar when reader owns the juz */}
        {canSaveProgress && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pine/15 bg-canvas p-4">
            <div className="text-xs">
              <p className="font-semibold text-ink">
                {savedVerseObj
                  ? `Kayıtlı yer: ${savedVerseObj.surah_name} ${savedVerseObj.verse_number}. âyet`
                  : 'Kaldığınız yeri işaretlemek için metinden bir âyete tıklayıp kaydedin.'}
              </p>
              {savedVersePage !== null && savedVersePage !== page && (
                <button
                  type="button"
                  onClick={() => setPage(savedVersePage)}
                  className="mt-1 cursor-pointer font-bold text-pine underline-offset-4 hover:underline"
                >
                  Kaldığım Sayfaya Git ({savedVersePage + 1}. Sayfa) →
                </button>
              )}
              {progressNotice && (
                <p role="status" className="mt-1 font-semibold text-pine">{progressNotice}</p>
              )}
              {progressError && (
                <p role="alert" className="mt-1 font-semibold text-[#8B1E1F]">{progressError}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingProgress || !activeSelectedVerse}
                onClick={() => void handleSaveBookmark()}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card disabled:opacity-60"
              >
                <Bookmark className="size-3.5" aria-hidden="true" />
                Kaldığım Yeri Kaydet
              </button>
              <button
                type="button"
                disabled={savingProgress}
                onClick={() => void handleToggleComplete()}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-xs font-bold transition-colors disabled:opacity-60 ${
                  completed
                    ? 'bg-sage-card text-pine hover:bg-[#c8dac5]'
                    : 'bg-pine text-lime-brand hover:bg-[#00352C]'
                }`}
              >
                <Check className="size-3.5" aria-hidden="true" />
                {completed ? 'Tamamlandı ✓' : 'Cüzü Tamamladım'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mushaf Reading Canvas */}
      <article className="mt-6 rounded-[28px] border border-pine/15 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-10">
        <div dir="rtl" lang="ar" className={`font-arabic text-ink ${ARABIC_SIZES[sizeIndex]}`}>
          {pageVerses.map((verse) => {
            const { showSurahHeader, showSeparateBismillah, bodyArabic } = splitSurahOpening(verse);
            const isSelected = selectedVerseId === verse.id;
            const isPlaying = playingVerseId === verse.id;

            return (
              <span key={verse.id}>
                {showSurahHeader && (
                  <span
                    dir="ltr"
                    className="my-5 block rounded-2xl border border-pine/15 bg-sage-card/45 px-4 py-2.5 text-center font-display text-sm font-bold text-pine first:mt-0"
                  >
                    {verse.surah_name} Sûresi
                  </span>
                )}
                {showSeparateBismillah && (
                  <span className="mb-3 block text-center font-arabic text-pine">
                    {BISMILLAH_TANZIL}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedVerseId(verse.id)}
                  title={`${verse.surah_name} ${verse.verse_number}. âyet`}
                  className={`inline cursor-pointer rounded-lg px-1 text-right transition-colors ${
                    isPlaying
                      ? 'bg-lime-brand/45 text-ink'
                      : isSelected
                        ? 'bg-sage-card/70 text-pine'
                        : 'hover:bg-canvas'
                  }`}
                >
                  {bodyArabic}{' '}
                  <span className="mx-1 text-[0.75em] font-normal text-pine">
                    ﴿{toArabicIndic(verse.verse_number)}﴾
                  </span>{' '}
                </button>
              </span>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-black/8 pt-6 sm:flex-row">
          <p className="text-xs text-[#4A534C]">
            {juzData.audio_attribution || 'Sesli tilavet: Mişârî Râşid el-Afâsî'}
          </p>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => {
                setPage((p) => Math.max(0, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-2 text-xs font-bold text-pine hover:bg-sage-card disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Önceki Sayfa
            </button>
            <span className="text-xs font-semibold text-[#4A534C] tabular-nums">
              Sayfa {page + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages - 1}
              onClick={() => {
                setPage((p) => Math.min(totalPages - 1, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-2 text-xs font-bold text-pine hover:bg-sage-card disabled:cursor-not-allowed disabled:opacity-45"
            >
              Sonraki Sayfa
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    </section>
  );
}
