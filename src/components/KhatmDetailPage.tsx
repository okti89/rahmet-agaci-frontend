import { QRCodeCanvas } from 'qrcode.react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Download,
  Heart,
  Loader2,
  QrCode,
  Share2,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { ApiError } from '../lib/api';
import { buildAuthHref, getCurrentReturnPath, type Profile } from '../lib/auth';
import { usePageTitle } from '../lib/document-title';
import { notifySuccess, queueSuccessToast } from '../lib/toast';
import {
  claimKhatmJuz,
  deleteKhatm,
  fetchKhatmDetail,
  parseKhatmApiError,
  releaseKhatmJuz,
  updateKhatmJuzProgress,
  type KhatmDetail,
  type KhatmJuzSlot,
} from '../lib/khatms';

type SlotFilter = 'all' | 'available' | 'claimed' | 'completed' | 'mine';

const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function formatTurkishDate(iso: string) {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return dateFormatter.format(parsed);
}

function KhatmQrModal({
  title,
  shareUrl,
  onClose,
}: {
  title: string;
  shareUrl: string;
  onClose: () => void;
}) {
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      notifySuccess('Ortak hatim bağlantısı kopyalandı');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadPng() {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = 'rahmet-ortak-hatim-qr.png';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="khatm-qr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-[28px] border border-black/10 bg-canvas p-6 shadow-[0_28px_70px_rgba(14,21,14,0.28)] sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="QR penceresini kapat"
          className="absolute top-4 right-4 flex size-10 cursor-pointer items-center justify-center rounded-full bg-white text-ink shadow-xs transition-colors hover:bg-sage-card"
        >
          <X className="size-4" aria-hidden="true" />
        </button>

        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-card px-3 py-1 font-display text-xs font-bold text-pine">
            <QrCode className="size-3.5" aria-hidden="true" />
            Ortak Hatim QR Kartı
          </span>
          <h2 id="khatm-qr-modal-title" className="mt-3 font-display text-xl font-bold text-ink">
            {title}
          </h2>
          <p className="mt-1 text-xs text-[#4A534C]">
            Yakınlarınız bu QR kodu okutarak doğrudan boş cüzlerden birini üstlenebilir.
          </p>

          <div
            ref={canvasWrapRef}
            className="mx-auto mt-5 inline-flex flex-col items-center rounded-[24px] border border-pine/15 bg-white p-5 shadow-xs"
          >
            <QRCodeCanvas
              value={shareUrl}
              size={216}
              level="M"
              bgColor="#ffffff"
              fgColor="#0e150e"
              includeMargin
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
            >
              <Download className="size-4" aria-hidden="true" />
              PNG İndir
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-pine/25 bg-white px-5 py-2.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card/60"
            >
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? 'Kopyalandı' : 'Davet Linkini Kopyala'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function KhatmDetailPage({
  shareCode,
  user,
}: {
  shareCode: string;
  user: Profile | null | undefined;
}) {
  const [detail, setDetail] = useState<KhatmDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [filter, setFilter] = useState<SlotFilter>('all');
  const [busyJuz, setBusyJuz] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  usePageTitle(detail?.title);

  const loadDetail = useCallback((signal?: AbortSignal) => {
    setLoading(true);
    setNotFound(false);
    setLoadError('');

    fetchKhatmDetail(shareCode, signal).then(
      (data) => {
        if (signal?.aborted) return;
        setDetail(data);
        setLoading(false);
      },
      (err) => {
        if (signal?.aborted) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(parseKhatmApiError(err, 'Ortak hatim bilgileri yüklenemedi.'));
        }
        setLoading(false);
      },
    );
  }, [shareCode]);

  useEffect(() => {
    const controller = new AbortController();
    loadDetail(controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  const shareUrl = useMemo(() => {
    const encoded = encodeURIComponent(detail?.share_code ?? shareCode);
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/hatim/${encoded}`;
    }
    return `/hatim/${encoded}`;
  }, [detail?.share_code, shareCode]);

  const filteredSlots = useMemo(() => {
    if (!detail) return [];
    if (filter === 'all') return detail.juz_slots;
    if (filter === 'mine') return detail.juz_slots.filter((s) => s.is_mine);
    return detail.juz_slots.filter((s) => s.status === filter);
  }, [detail, filter]);

  async function refreshSilent() {
    try {
      const updated = await fetchKhatmDetail(shareCode);
      setDetail(updated);
    } catch {
      // ignore background refresh error
    }
  }

  async function handleClaim(juzNumber: number) {
    if (!user) {
      window.location.assign(buildAuthHref('/giris', getCurrentReturnPath()));
      return;
    }
    setBusyJuz(juzNumber);
    setActionError('');
    try {
      await claimKhatmJuz(shareCode, juzNumber);
      await refreshSilent();
      notifySuccess(`${juzNumber}. cüzü üstlendiniz`, 'Allah kabul etsin.');
    } catch (err) {
      setActionError(parseKhatmApiError(err, `${juzNumber}. cüz üstlenilemedi.`));
    } finally {
      setBusyJuz(null);
    }
  }

  async function handleRelease(juzNumber: number) {
    setBusyJuz(juzNumber);
    setActionError('');
    try {
      await releaseKhatmJuz(shareCode, juzNumber);
      await refreshSilent();
      notifySuccess(`${juzNumber}. cüz bırakıldı`);
    } catch (err) {
      setActionError(parseKhatmApiError(err, `${juzNumber}. cüz bırakılamadı.`));
    } finally {
      setBusyJuz(null);
    }
  }

  async function handleToggleComplete(slot: KhatmJuzSlot) {
    setBusyJuz(slot.juz_number);
    setActionError('');
    try {
      const willComplete = slot.status !== 'completed';
      await updateKhatmJuzProgress(shareCode, slot.juz_number, {
        completed: willComplete,
      });
      await refreshSilent();
      notifySuccess(
        willComplete
          ? `${slot.juz_number}. cüz tamamlandı, Allah kabul etsin`
          : `${slot.juz_number}. cüz tamamlandı işareti kaldırıldı`,
      );
    } catch (err) {
      setActionError(parseKhatmApiError(err, 'Cüz durumu güncellenemedi.'));
    } finally {
      setBusyJuz(null);
    }
  }

  async function handleCopyInvite() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      notifySuccess('Ortak hatim bağlantısı kopyalandı');
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      setCopiedLink(false);
    }
  }

  async function handleDeleteKhatm() {
    if (!detail?.is_owner || deleting) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteKhatm(detail.share_code);
      queueSuccessToast('Ortak hatim silindi');
      window.location.assign('/hatim');
    } catch (err) {
      setActionError(parseKhatmApiError(err, 'Ortak hatim silinemedi.'));
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <section className="mx-auto w-full max-w-[1200px] px-6 pt-6 pb-20 sm:px-10 lg:px-14">
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-[28px] border border-pine/15 bg-white p-10 text-center">
          <Loader2 className="size-8 animate-spin text-pine" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#4A534C]">Ortak hatim yükleniyor…</p>
        </div>
      </section>
    );
  }

  if (notFound || loadError || !detail) {
    return (
      <section className="mx-auto w-full max-w-[920px] px-6 pt-6 pb-20 sm:px-10 lg:px-14">
        <a
          href="/hatim"
          className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Ortak Hatimlere Dön
        </a>

        <div className="mt-6 rounded-[28px] border border-pine/15 bg-white px-6 py-12 text-center sm:px-10">
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            {notFound ? 'Ortak hatim bulunamadı' : 'Hatim şu anda yüklenemedi'}
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm text-[#4A534C]">
            {notFound
              ? 'Bu hatim bağlantısı geçersiz olabilir veya düzenleyen tarafından kaldırılmış olabilir.'
              : loadError}
          </p>
          <a
            href="/hatim"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C]"
          >
            Ortak Hatimlere Dön
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>
    );
  }

  const completedPercent = Math.round((detail.completed_count / 30) * 100);
  const availableCount = Math.max(0, 30 - detail.claimed_count);
  const hasMyJuz = detail.my_juz_numbers.length > 0;

  return (
    <section className="mx-auto w-full max-w-[1260px] px-6 pt-3 pb-20 sm:px-10 lg:px-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/hatim"
          className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Ortak Hatimlere Dön
        </a>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card"
          >
            <QrCode className="size-3.5" aria-hidden="true" />
            QR Kodu Göster
          </button>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card"
          >
            {copiedLink ? <Check className="size-3.5" aria-hidden="true" /> : <Share2 className="size-3.5" aria-hidden="true" />}
            {copiedLink ? 'Davet Linki Kopyalandı' : 'Davet Et'}
          </button>
        </div>
      </div>

      {/* Hero Summary */}
      <div className="mt-4 rounded-[28px] bg-pine px-6 py-7 text-white sm:px-10 sm:py-9">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-bold text-pine">
                Ortak Hatim · 30 Cüz
              </span>
              {detail.memorial_code && detail.memorial_name && (
                <a
                  href={`/anilar/${encodeURIComponent(detail.memorial_code)}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25"
                >
                  <Heart className="size-3.5 text-lime-brand" aria-hidden="true" />
                  {detail.memorial_name} Anı Sayfası →
                </a>
              )}
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] sm:text-4xl">
              {detail.title}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/85 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="size-4 text-lime-brand" aria-hidden="true" />
                Düzenleyen: <strong className="font-semibold text-white">{detail.created_by_name}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-4 text-lime-brand" aria-hidden="true" />
                {formatTurkishDate(detail.created_at)}
              </span>
            </div>
          </div>

          <div className="w-full max-w-sm rounded-2xl bg-white/12 p-4 backdrop-blur-xs">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Tamamlanan</span>
              <span className="font-display text-base font-bold text-lime-brand tabular-nums">
                {detail.completed_count} / 30 Cüz (%{completedPercent})
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-lime-brand transition-[width] duration-300"
                style={{ width: `${completedPercent}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-white/80 tabular-nums">
              <span>Üstlenilen: {detail.claimed_count} cüz</span>
              <span>Boşta: {availableCount} cüz</span>
            </div>
          </div>
        </div>

        {detail.is_owner && (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-white/15 pt-4">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs">
                <span>Bu ortak hatim kalıcı olarak silinsin mi?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteKhatm()}
                  className="cursor-pointer rounded-full bg-red-600 px-3 py-1 font-bold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? 'Siliniyor…' : 'Evet, Sil'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="cursor-pointer rounded-full bg-white/20 px-3 py-1 font-semibold text-white hover:bg-white/30"
                >
                  Vazgeç
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/20 hover:text-white"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Hatmi Sil
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filters & Errors */}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all' as const, label: `Tümü (30)` },
              { id: 'available' as const, label: `Boşta (${availableCount})` },
              { id: 'claimed' as const, label: `Okunuyor (${Math.max(0, detail.claimed_count - detail.completed_count)})` },
              { id: 'completed' as const, label: `Tamamlandı (${detail.completed_count})` },
              ...(hasMyJuz ? [{ id: 'mine' as const, label: `Benim Cüzlerim (${detail.my_juz_numbers.length})` }] : []),
            ]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-9 cursor-pointer rounded-full px-4 py-1.5 font-display text-xs font-bold transition-colors ${
                filter === tab.id
                  ? 'bg-pine text-lime-brand'
                  : 'border border-black/12 bg-white text-ink hover:border-pine/45'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!user && (
          <a
            href={buildAuthHref('/giris', getCurrentReturnPath())}
            className="text-xs font-semibold text-pine underline-offset-4 hover:underline"
          >
            Cüz üstlenmek için giriş yapın →
          </a>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-200 bg-[#FEECEB] px-4 py-3 text-xs font-semibold text-[#8B1E1F]">
          {actionError}
        </p>
      )}

      {/* 30 Juz Slots Grid */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredSlots.map((slot) => {
          const isBusy = busyJuz === slot.juz_number;
          const isMine = slot.is_mine;
          const readHref = `/hatim/${encodeURIComponent(detail.share_code)}/cuz/${slot.juz_number}`;

          return (
            <article
              key={slot.juz_number}
              className={`flex flex-col justify-between rounded-[22px] border p-5 transition-colors ${
                slot.status === 'completed'
                  ? 'border-pine/25 bg-sage-card/35'
                  : isMine
                    ? 'border-pine/40 bg-white shadow-[0_10px_28px_rgba(0,71,60,0.06)]'
                    : 'border-pine/15 bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-lg font-bold text-ink tabular-nums">
                    {slot.juz_number}. Cüz
                  </span>

                  {slot.status === 'available' ? (
                    <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-[#4A534C]">
                      Boşta
                    </span>
                  ) : slot.status === 'completed' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sage-card px-3 py-1 text-xs font-bold text-pine">
                      <Check className="size-3.5" aria-hidden="true" />
                      Tamamlandı
                    </span>
                  ) : (
                    <span className="rounded-full bg-lime-brand/60 px-3 py-1 text-xs font-bold text-pine">
                      {isMine ? 'Sizin Cüzünüz' : 'Üstlenildi'}
                    </span>
                  )}
                </div>

                {slot.status !== 'available' && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-[#4A534C]">
                    <UserRound className="size-3.5 text-pine" aria-hidden="true" />
                    <span className="font-semibold text-ink">{slot.reader_name}</span>
                  </p>
                )}

                {slot.last_read_verse && (
                  <p className="mt-2 rounded-xl bg-canvas px-3 py-2 text-xs font-medium text-pine">
                    Kalınan yer: {slot.last_read_verse.surah_name} {slot.last_read_verse.verse_number}. âyet
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-black/8">
                {slot.status === 'available' ? (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleClaim(slot.juz_number)}
                      className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
                    >
                      {isBusy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
                      {user ? 'Cüzü Üstlen' : 'Giriş Yap & Üstlen'}
                    </button>
                    <a
                      href={`/hatim/cuz/${slot.juz_number}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-full border border-pine/20 bg-canvas px-3.5 py-2 text-xs font-semibold text-pine hover:bg-sage-card/60"
                    >
                      Göz At
                    </a>
                  </>
                ) : isMine ? (
                  <>
                    <a
                      href={readHref}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                    >
                      <BookOpen className="size-3.5" aria-hidden="true" />
                      {slot.status === 'completed' ? 'Tekrar Oku' : 'Cüzü Oku'}
                    </a>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleComplete(slot)}
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full border border-pine/25 bg-white px-3.5 py-2 text-xs font-bold text-pine transition-colors hover:bg-sage-card disabled:opacity-60"
                    >
                      {slot.status === 'completed' ? 'Geri Al' : 'Tamamladım'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRelease(slot.juz_number)}
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full px-3 py-2 text-xs font-semibold text-[#4A534C] hover:bg-black/5 hover:text-ink disabled:opacity-60"
                    >
                      Bırak
                    </button>
                  </>
                ) : (
                  <>
                    <a
                      href={`/hatim/cuz/${slot.juz_number}`}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-pine/20 bg-canvas px-4 py-2 text-xs font-semibold text-pine hover:bg-sage-card/60"
                    >
                      <BookOpen className="size-3.5" aria-hidden="true" />
                      Cüzü İncele
                    </a>
                    {detail.is_owner && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRelease(slot.juz_number)}
                        className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#8B1E1F] hover:bg-red-50 disabled:opacity-60"
                      >
                        Boşa Çıkar
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {qrOpen && (
        <KhatmQrModal
          title={detail.title}
          shareUrl={shareUrl}
          onClose={() => setQrOpen(false)}
        />
      )}
    </section>
  );
}
