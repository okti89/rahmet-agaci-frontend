import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flag,
  HeartHandshake,
  LayoutDashboard,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  normalizeAssetUrl,
  parseAccountApiError,
  type CharityEventStatus,
} from '../lib/account';
import { buildAuthHref, type Profile } from '../lib/auth';
import { formatCharityAmount } from '../lib/charity';
import {
  DASHBOARD_PAGE_SIZE,
  collectVendorCommission,
  fetchDashboardDirectory,
  fetchDashboardEvents,
  fetchDashboardModeration,
  fetchDashboardOverview,
  fetchDashboardVendors,
  moderateDashboardGuestbook,
  toggleDashboardKind,
  toggleDashboardOccasion,
  transitionDashboardEvent,
  updateDashboardEvent,
  updateDashboardVendor,
  uploadDashboardEventProof,
  type DashboardCollection,
  type DashboardDirectoryResponse,
  type DashboardEvent,
  type DashboardEventsPage,
  type DashboardModerationResponse,
  type DashboardOverview,
  type DashboardVendor,
} from '../lib/dashboard';
import { formatTurkishPhone } from '../lib/phone';
import { combineTurkeyDateTimeToIso, splitIsoToTurkeyDateTime } from '../lib/turkey-time';
import { notifySuccess } from '../lib/toast';
import { DatePicker, TimePicker } from './ui/date-time-picker';
import { getFieldControlClass } from './ui/field';
import { FormSelect } from './ui/select';

type DashboardTab = 'overview' | 'events' | 'vendors' | 'moderation' | 'directory';

const dateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Istanbul',
});

const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});

function formatDt(iso: string | null | undefined, withTime = true): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return withTime ? dateTimeFormatter.format(parsed) : dateFormatter.format(parsed);
}

function splitLocalDateTime(iso: string | null | undefined): { date: string; time: string } {
  return splitIsoToTurkeyDateTime(iso);
}

function combineLocalDateTimeToIso(datePart: string, timePart: string): string | null {
  return combineTurkeyDateTimeToIso(datePart, timePart);
}

function displayPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10 && digits.length <= 12) {
    return formatTurkishPhone(raw);
  }
  return raw;
}

function statusPillInfo(
  status: CharityEventStatus,
  phase: DashboardEvent['schedule_phase'],
): { label: string; className: string } {
  if (phase === 'awaiting_confirmation') {
    return {
      label: 'Onay Bekliyor',
      className: 'border border-amber-700/25 bg-amber-100 text-amber-950',
    };
  }
  if (phase === 'live') {
    return {
      label: 'Şimdi Yayında',
      className: 'bg-lime-brand text-pine font-bold',
    };
  }
  switch (status) {
    case 'pending':
      return {
        label: 'Talep Alındı',
        className: 'border border-amber-700/20 bg-amber-50 text-amber-900',
      };
    case 'assigned':
      return {
        label: 'Firmaya İletildi',
        className: 'border border-sky-700/20 bg-sky-50 text-sky-900',
      };
    case 'scheduled':
      return {
        label: 'Planlandı',
        className: 'border border-pine/25 bg-sage-card text-pine',
      };
    case 'completed':
      return {
        label: 'Gerçekleşti',
        className: 'bg-pine text-lime-brand',
      };
    case 'cancelled':
      return {
        label: 'İptal Edildi',
        className: 'border border-red-700/20 bg-red-50 text-red-900',
      };
  }
}

function DashboardLoadingCard() {
  return (
    <section className="mx-auto w-full max-w-[1360px] px-6 py-10 sm:px-10 lg:px-14">
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-[28px] border border-pine/15 bg-white px-6 py-14 text-center">
        <Loader2 className="size-7 animate-spin text-pine" aria-hidden="true" />
        <p role="status" className="font-display text-base font-semibold text-ink">
          Yönetim paneli yükleniyor…
        </p>
      </div>
    </section>
  );
}

function DashboardGuestGate() {
  return (
    <section className="mx-auto w-full max-w-[1120px] px-6 py-8 sm:px-10 lg:px-14 lg:py-12">
      <a
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Ana Sayfaya Dön
      </a>

      <div className="mt-5 rounded-[28px] bg-pine p-8 text-white shadow-[0_18px_48px_rgba(0,71,60,0.16)] sm:p-12">
        <span className="inline-flex items-center gap-2 rounded-full bg-lime-brand px-4 py-1.5 font-display text-xs font-bold text-pine">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          Süper Kullanıcı
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
          Yönetim paneline giriş yapın
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-[15px]">
          Hayır talepleri, firma komisyonları, moderasyon ve katalog yönetimi için yetkili süper kullanıcı hesabınızla oturum açın.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <a
            href={buildAuthHref('/giris', '/yonetim')}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-lime-brand px-7 py-3 font-display text-sm font-bold text-pine hover:bg-[#d8f338]"
          >
            Giriş Yap
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

function DashboardUnauthorizedCard() {
  return (
    <section className="mx-auto w-full max-w-[820px] px-6 py-10 sm:px-10 lg:px-14">
      <div className="rounded-[28px] border border-pine/15 bg-white p-8 text-center shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-12">
        <ShieldAlert className="mx-auto size-11 text-[#8B1E1F]" aria-hidden="true" />
        <h1 className="mt-4 font-display text-2xl font-bold text-ink sm:text-3xl">
          Yetkisiz Erişim
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#4A534C]">
          Bu sayfa yalnızca süper kullanıcı yetkisine sahip yöneticiler içindir.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href="/hesabim"
            className="inline-flex min-h-11 items-center rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C]"
          >
            Hesabıma Dön
          </a>
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-full border border-pine/25 bg-canvas px-6 py-2.5 font-display text-xs font-bold text-pine hover:bg-sage-card"
          >
            Ana Sayfaya Dön
          </a>
        </div>
      </div>
    </section>
  );
}

function DashboardEventModal({
  event,
  vendors,
  onClose,
  onUpdated,
}: {
  event: DashboardEvent;
  vendors: DashboardVendor[];
  onClose: () => void;
  onUpdated: (next: DashboardEvent) => void;
}) {
  const [selectedVendorId, setSelectedVendorId] = useState<string>(
    event.vendor_id ? String(event.vendor_id) : '',
  );
  const initialSchedule = splitLocalDateTime(event.scheduled_for);
  const [scheduledDate, setScheduledDate] = useState<string>(initialSchedule.date);
  const [scheduledTime, setScheduledTime] = useState<string>(initialSchedule.time);
  const [address, setAddress] = useState(event.address);
  const [proofNote, setProofNote] = useState(event.proof_note);
  const [adminNote, setAdminNote] = useState(event.admin_note);
  const [transitionNote, setTransitionNote] = useState('');
  const [proofCaption, setProofCaption] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const activeVendors = vendors.filter((v) => v.is_active);
  const vendorOptions = [
    { value: '', label: 'Firma seçin…' },
    ...activeVendors.map((v) => ({
      value: String(v.id),
      label: `${v.name} (${v.city} · %${v.commission_rate})`,
    })),
  ];

  const pill = statusPillInfo(event.status, event.schedule_phase);
  const canEditVendor = event.status === 'pending';
  const canEditSchedule = event.status !== 'completed' && event.status !== 'cancelled';

  async function handleSaveDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const payload: Parameters<typeof updateDashboardEvent>[1] = {
        address,
        proof_note: proofNote,
        admin_note: adminNote,
      };
      if (canEditVendor) {
        payload.vendor_id = selectedVendorId ? Number(selectedVendorId) : null;
      }
      if (canEditSchedule) {
        if (scheduledTime && !scheduledDate) {
          setError('Saat seçtiğinizde lütfen planlanan tarihi de seçin.');
          setBusy(false);
          return;
        }
        payload.scheduled_for = combineLocalDateTimeToIso(scheduledDate, scheduledTime);
      }
      const next = await updateDashboardEvent(event.code, payload);
      onUpdated(next);
      setNotice('Talep bilgileri güncellendi.');
      notifySuccess('Talep bilgileri güncellendi.');
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Talep güncellenemedi.'));
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(toStatus: CharityEventStatus) {
    setError('');
    setNotice('');
    if (canEditSchedule && scheduledTime && !scheduledDate) {
      setError('Saat seçtiğinizde lütfen planlanan tarihi de seçin.');
      return;
    }
    const scheduledIso = canEditSchedule ? combineLocalDateTimeToIso(scheduledDate, scheduledTime) : null;
    setBusy(true);
    try {
      const next = await transitionDashboardEvent(event.code, {
        to_status: toStatus,
        note: transitionNote,
        ...(canEditVendor && selectedVendorId ? { vendor_id: Number(selectedVendorId) } : {}),
        ...(scheduledIso ? { scheduled_for: scheduledIso } : {}),
      });
      setTransitionNote('');
      onUpdated(next);
      const statusMsg = `Talep durumu “${next.status_display}” olarak güncellendi.`;
      setNotice(statusMsg);
      notifySuccess(statusMsg);
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Durum değiştirilemedi.'));
    } finally {
      setBusy(false);
    }
  }

  async function handleProofUpload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!proofFile) {
      setError('Lütfen yüklemek için bir kanıt fotoğrafı seçin.');
      return;
    }
    setBusy(true);
    try {
      const next = await uploadDashboardEventProof(event.code, {
        image: proofFile,
        caption: proofCaption,
      });
      setProofFile(null);
      setProofCaption('');
      e.currentTarget.reset();
      onUpdated(next);
      setNotice('Gerçekleşme kanıtı yüklendi.');
      notifySuccess('Gerçekleşme kanıtı yüklendi.');
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Fotoğraf yüklenemedi.'));
    } finally {
      setBusy(false);
    }
  }

  const allTransitionButtons: { to: CharityEventStatus; label: string; style: string }[] = [
    { to: 'assigned', label: 'Firmaya İlet', style: 'bg-sky-700 text-white hover:bg-sky-800' },
    { to: 'pending', label: 'Firmadan Geri Al', style: 'border border-amber-700/25 bg-amber-50 text-amber-900 hover:bg-amber-100' },
    { to: 'scheduled', label: 'Planlandı İşaretle', style: 'bg-pine text-lime-brand hover:bg-[#00352C]' },
    { to: 'completed', label: 'Gerçekleşti İşaretle', style: 'bg-emerald-700 text-white hover:bg-emerald-800' },
    { to: 'cancelled', label: 'İptal Et', style: 'border border-red-200 bg-red-50 text-[#8B1E1F] hover:bg-red-100' },
  ];
  const transitionButtons = allTransitionButtons.filter((btn) => event.allowed_transitions.includes(btn.to));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dashboard-event-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-[28px] bg-canvas p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-black/8 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-pine">#{event.code}</span>
              <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${pill.className}`}>
                {pill.label}
              </span>
            </div>
            <h2 id="dashboard-event-modal-title" className="mt-1.5 font-display text-2xl font-bold text-ink">
              {event.kind_name}
              {event.variant_name ? ` · ${event.variant_name}` : ''}
            </h2>
            <p className="mt-0.5 text-sm text-[#4A534C]">
              {event.purpose_display}
              {event.target_label ? ` · ${event.target_label}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Talep yönetim penceresini kapat"
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-pine/20 bg-white text-ink hover:bg-sage-card"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Summary */}
        <dl className="mt-5 grid grid-cols-1 gap-3 rounded-[22px] border border-pine/15 bg-white p-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold text-[#4A534C]">Talep Eden</dt>
            <dd className="mt-1 font-bold text-ink">{event.user_name || event.user_email || '—'}</dd>
            {event.contact_phone && (
              <dd className="mt-0.5 text-xs text-pine tabular-nums">{displayPhone(event.contact_phone)}</dd>
            )}
          </div>
          <div>
            <dt className="text-xs font-semibold text-[#4A534C]">Miktar &amp; Tutar</dt>
            <dd className="mt-1 font-bold text-ink tabular-nums">
              {event.quantity} {event.unit_label} · {formatCharityAmount(event.total_amount, event.currency)}
            </dd>
            <dd className="mt-0.5 text-xs text-[#4A534C]">
              {event.prayer_count} dua · {event.well_wish_count} iyi dilek
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-[#4A534C]">Firma &amp; Komisyon</dt>
            <dd className="mt-1 font-bold text-ink">{event.vendor_name || 'Atanmadı'}</dd>
            {event.commission_amount ? (
              <dd className="mt-0.5 text-xs font-semibold text-pine">
                {formatCharityAmount(event.commission_amount, event.currency)}{' '}
                ({event.collection_id ? 'Tahsil edildi' : 'Alınacak'})
              </dd>
            ) : event.commission_rate ? (
              <dd className="mt-0.5 text-xs text-[#4A534C]">Oran: %{event.commission_rate}</dd>
            ) : null}
          </div>
        </dl>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-4 rounded-xl bg-sage-card px-4 py-2.5 text-sm font-semibold text-pine">
            {notice}
          </p>
        )}

        {/* Operation Form */}
        <form onSubmit={handleSaveDetails} className="mt-5 space-y-4 rounded-[22px] border border-pine/15 bg-white p-5">
          <h3 className="font-display text-base font-bold text-ink">Operasyon &amp; Notlar</h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="modal-vendor" className="mb-1 block text-xs font-semibold text-ink">
                Anlaşmalı Firma {!canEditVendor && <span className="font-normal text-[#4A534C]">(kilitli)</span>}
              </label>
              <FormSelect
                id="modal-vendor"
                value={selectedVendorId}
                options={vendorOptions}
                disabled={!canEditVendor || busy}
                onValueChange={setSelectedVendorId}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="modal-scheduled-date" className="mb-1 block text-xs font-semibold text-ink">
                  Planlanan Tarih
                </label>
                <DatePicker
                  id="modal-scheduled-date"
                  disablePast={false}
                  disabled={!canEditSchedule || busy}
                  value={scheduledDate}
                  onChange={(nextDate) => {
                    setScheduledDate(nextDate);
                    if (nextDate && !scheduledTime) setScheduledTime('13:00');
                    if (!nextDate) setScheduledTime('');
                  }}
                />
              </div>
              <div>
                <label htmlFor="modal-scheduled-time" className="mb-1 block text-xs font-semibold text-ink">
                  Planlanan Saat
                </label>
                <TimePicker
                  id="modal-scheduled-time"
                  disabled={!canEditSchedule || busy}
                  value={scheduledTime}
                  onChange={setScheduledTime}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="modal-address" className="mb-1 block text-xs font-semibold text-ink">
              Etkinlik Adresi
            </label>
            <input
              id="modal-address"
              type="text"
              maxLength={300}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={getFieldControlClass()}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="modal-proof-note" className="mb-1 block text-xs font-semibold text-ink">
                Gerçekleşme Notu{' '}
                <span className="font-semibold text-amber-800">(Herkese açık görünecek)</span>
              </label>
              <textarea
                id="modal-proof-note"
                rows={2}
                maxLength={500}
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                className={getFieldControlClass({ className: 'py-2' })}
              />
              <p className="mt-1 text-[11px] leading-snug text-[#4A534C]">
                Bu not herkese açık görünecek — paylaşılan hayır tamamlandığında hayır sayfasında ziyaretçilere
                gösterilir. İç ekip notları için “İç Yönetici Notu” alanını kullanın.
              </p>
            </div>
            <div>
              <label htmlFor="modal-admin-note" className="mb-1 block text-xs font-semibold text-ink">
                İç Yönetici Notu
              </label>
              <textarea
                id="modal-admin-note"
                rows={2}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                className={getFieldControlClass({ className: 'py-2' })}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C] disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
            Bilgileri Kaydet
          </button>
        </form>

        {/* Status Transition Actions */}
        {transitionButtons.length > 0 && (
          <div className="mt-5 space-y-3 rounded-[22px] border border-pine/15 bg-white p-5">
            <h3 className="font-display text-base font-bold text-ink">Durum Geçişi</h3>
            <div>
              <label htmlFor="modal-transition-note" className="mb-1 block text-xs font-semibold text-ink">
                İşlem / İptal Notu <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
              </label>
              <input
                id="modal-transition-note"
                type="text"
                maxLength={300}
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
                placeholder="Örn. Firma ile teyit edildi"
                className={getFieldControlClass()}
              />
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {transitionButtons.map((btn) => (
                <button
                  key={btn.to}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleTransition(btn.to)}
                  className={`inline-flex min-h-10 cursor-pointer items-center rounded-full px-4 py-2 font-display text-xs font-bold transition-colors disabled:opacity-60 ${btn.style}`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Proof Upload + Photos */}
        <div className="mt-5 space-y-4 rounded-[22px] border border-pine/15 bg-white p-5">
          <h3 className="font-display text-base font-bold text-ink">
            Gerçekleşme Kanıt Fotoğrafları ({event.proof_photos.length})
          </h3>

          {event.status !== 'cancelled' && (
            <form onSubmit={handleProofUpload} className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <div>
                <label htmlFor="modal-proof-file" className="mb-1 block text-xs font-semibold text-ink">
                  Fotoğraf Seç
                </label>
                <input
                  id="modal-proof-file"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                  className="block w-full cursor-pointer rounded-xl border border-black/15 bg-canvas px-3 py-1.5 text-xs text-ink file:mr-2.5 file:cursor-pointer file:rounded-full file:border-0 file:bg-sage-card file:px-3 file:py-1 file:font-display file:text-[11px] file:font-bold file:text-pine"
                />
              </div>

              <div>
                <label htmlFor="modal-proof-caption" className="mb-1 block text-xs font-semibold text-ink">
                  Açıklama
                </label>
                <input
                  id="modal-proof-caption"
                  type="text"
                  maxLength={250}
                  value={proofCaption}
                  onChange={(e) => setProofCaption(e.target.value)}
                  placeholder="Kısa açıklama"
                  className={getFieldControlClass({ className: 'min-h-9 py-1.5 text-xs' })}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-sage-card px-4 py-2 font-display text-xs font-bold text-pine hover:bg-[#c8dac5] disabled:opacity-60"
              >
                <Upload className="size-3.5" aria-hidden="true" />
                Yükle
              </button>
            </form>
          )}

          {event.proof_photos.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {event.proof_photos.map((photo) => {
                const src = normalizeAssetUrl(photo.url);
                if (!src) return null;
                return (
                  <a
                    key={photo.id}
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="overflow-hidden rounded-2xl border border-black/10 bg-canvas"
                  >
                    <img
                      src={src}
                      alt={photo.caption || `${event.kind_name} kanıt`}
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OverviewTab({
  overview,
  onJumpToEvents,
}: {
  overview: DashboardOverview;
  onJumpToEvents: (status: string) => void;
}) {
  const pipelineItems = [
    { key: 'pending', label: 'Talep Alındı', count: overview.charity.pending, highlight: overview.charity.pending > 0 },
    { key: 'assigned', label: 'Firmaya İletildi', count: overview.charity.assigned, highlight: false },
    { key: 'scheduled', label: 'Planlandı', count: overview.charity.scheduled, highlight: false },
    { key: 'awaiting_confirmation', label: 'Onay Bekliyor', count: overview.charity.awaiting_confirmation, highlight: overview.charity.awaiting_confirmation > 0 },
    { key: 'completed', label: 'Gerçekleşti', count: overview.charity.completed, highlight: false },
    { key: 'cancelled', label: 'İptal Edildi', count: overview.charity.cancelled, highlight: false },
  ];

  return (
    <div className="space-y-6">
      {/* Pipeline cards */}
      <section className="rounded-[24px] border border-pine/15 bg-white p-6">
        <h2 className="font-display text-lg font-bold text-ink">Hayır Talebi Süreç Dağılımı</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {pipelineItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onJumpToEvents(item.key)}
              className={`cursor-pointer rounded-2xl border p-4 text-left transition-colors hover:border-pine/45 ${
                item.highlight ? 'border-amber-300 bg-amber-50/70' : 'border-black/10 bg-canvas'
              }`}
            >
              <span className="block font-display text-2xl font-extrabold text-ink tabular-nums">
                {item.count}
              </span>
              <span className="mt-1 block text-xs font-semibold text-[#4A534C]">{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Recent status changes */}
        <section className="rounded-[24px] border border-pine/15 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-ink">Son Durum Değişiklikleri</h2>
          {overview.recent_status_changes.length === 0 ? (
            <p className="mt-4 text-sm text-[#4A534C]">Henüz kaydedilmiş durum değişikliği yok.</p>
          ) : (
            <ul className="mt-4 divide-y divide-black/8">
              {overview.recent_status_changes.map((item) => (
                <li key={item.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-canvas px-2.5 py-0.5 font-mono font-bold text-pine">
                        #{item.event_code}
                      </span>
                      <span className="font-semibold text-ink">
                        {item.from_status_display} → {item.to_status_display}
                      </span>
                    </div>
                    {item.note && (
                      <p className="mt-1 truncate text-xs text-[#4A534C]">{item.note}</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right text-[11px] text-[#4A534C]">
                    <p className="font-semibold text-ink">{item.changed_by_name}</p>
                    <p>{formatDt(item.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Platform catalog snapshot */}
        <section className="rounded-[24px] bg-sage-card p-6">
          <h2 className="font-display text-lg font-bold text-ink">Platform İçerik Özeti</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-white/85 p-3.5">
              <dt className="text-xs font-semibold text-[#4A534C]">Hayır Türleri</dt>
              <dd className="mt-1 font-display text-xl font-bold text-ink tabular-nums">
                {overview.catalog.active_kinds}
              </dd>
            </div>
            <div className="rounded-2xl bg-white/85 p-3.5">
              <dt className="text-xs font-semibold text-[#4A534C]">Özel Günler</dt>
              <dd className="mt-1 font-display text-xl font-bold text-ink tabular-nums">
                {overview.catalog.active_occasions}
              </dd>
            </div>
            <div className="rounded-2xl bg-white/85 p-3.5">
              <dt className="text-xs font-semibold text-[#4A534C]">Yayındaki Dualar</dt>
              <dd className="mt-1 font-display text-xl font-bold text-ink tabular-nums">
                {overview.catalog.active_prayers}
              </dd>
            </div>
            <div className="rounded-2xl bg-white/85 p-3.5">
              <dt className="text-xs font-semibold text-[#4A534C]">Rehber Yazıları</dt>
              <dd className="mt-1 font-display text-xl font-bold text-ink tabular-nums">
                {overview.catalog.published_guides}
              </dd>
            </div>
            <div className="rounded-2xl bg-white/85 p-3.5">
              <dt className="text-xs font-semibold text-[#4A534C]">Ortak Hatim</dt>
              <dd className="mt-1 font-display text-xl font-bold text-ink tabular-nums">
                {overview.community.khatms_total}
              </dd>
            </div>
            <div className="rounded-2xl bg-white/85 p-3.5">
              <dt className="text-xs font-semibold text-[#4A534C]">Tahsilat Kaydı</dt>
              <dd className="mt-1 font-display text-xl font-bold text-ink tabular-nums">
                {overview.catalog.collections_count}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}

function EventsTab({
  eventsPage,
  loading,
  error,
  statusFilter,
  commissionFilter,
  searchQuery,
  page,
  onStatusChange,
  onCommissionToggle,
  onSearchChange,
  onPageChange,
  onRetry,
  onSelectEvent,
}: {
  eventsPage: DashboardEventsPage | null;
  loading: boolean;
  error: string;
  statusFilter: string;
  commissionFilter: string;
  searchQuery: string;
  page: number;
  onStatusChange: (next: string) => void;
  onCommissionToggle: () => void;
  onSearchChange: (next: string) => void;
  onPageChange: (next: number) => void;
  onRetry: () => void;
  onSelectEvent: (ev: DashboardEvent) => void;
}) {
  const statusPills = [
    { value: '', label: 'Tümü' },
    { value: 'pending', label: 'Talep Alındı' },
    { value: 'assigned', label: 'Firmaya İletildi' },
    { value: 'scheduled', label: 'Planlandı' },
    { value: 'awaiting_confirmation', label: 'Onay Bekliyor' },
    { value: 'completed', label: 'Gerçekleşti' },
    { value: 'cancelled', label: 'İptal' },
  ];

  const items = eventsPage?.results ?? [];
  const totalCount = eventsPage?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / DASHBOARD_PAGE_SIZE));

  return (
    <div className="space-y-5">
      {/* Filter & Search Bar */}
      <div className="space-y-3 rounded-[24px] border border-pine/15 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#4A534C]" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Kod, kişi, hedef veya firma ara…"
              className={getFieldControlClass({ hasLeftIcon: true })}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={commissionFilter === 'due'}
              onClick={onCommissionToggle}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-xs font-bold transition-colors ${
                commissionFilter === 'due'
                  ? 'bg-pine text-lime-brand'
                  : 'border border-amber-700/25 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <Banknote className="size-3.5" aria-hidden="true" />
              Alınacak Komisyon
            </button>
            <span className="text-xs font-semibold text-[#4A534C] tabular-nums">
              {totalCount} kayıt
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {statusPills.map((pill) => {
            const active = statusFilter === pill.value;
            return (
              <button
                key={pill.value || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => onStatusChange(pill.value)}
                className={`min-h-9 cursor-pointer rounded-full px-3.5 py-1.5 font-display text-xs font-bold transition-colors ${
                  active
                    ? 'bg-pine text-lime-brand'
                    : 'bg-canvas text-ink hover:bg-sage-card hover:text-pine'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex min-h-[220px] items-center justify-center gap-2.5 rounded-[24px] border border-pine/15 bg-white p-8 text-sm text-[#4A534C]">
          <Loader2 className="size-5 animate-spin text-pine" aria-hidden="true" />
          Hayır talepleri yükleniyor…
        </div>
      ) : error ? (
        <div role="alert" className="rounded-[24px] border border-red-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#8B1E1F]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Tekrar Dene
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[24px] border border-pine/15 bg-white p-10 text-center text-sm text-[#4A534C]">
          Seçilen filtreyle eşleşen hayır talebi bulunamadı.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((ev) => {
            const pill = statusPillInfo(ev.status, ev.schedule_phase);
            return (
              <article
                key={ev.code}
                className="rounded-[22px] border border-pine/15 bg-white p-4 transition-colors hover:border-pine/35 sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-canvas px-2.5 py-0.5 font-mono text-xs font-bold text-pine">
                        #{ev.code}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${pill.className}`}>
                        {pill.label}
                      </span>
                      <span className="text-xs font-medium text-[#4A534C]">{ev.purpose_display}</span>
                      {ev.proof_count > 0 && (
                        <span className="rounded-full bg-sage-card px-2.5 py-0.5 text-[11px] font-bold text-pine">
                          {ev.proof_count} kanıt foto
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold text-ink">
                      {ev.kind_name}
                      {ev.variant_name ? <span className="font-semibold text-[#4A534C]"> · {ev.variant_name}</span> : null}
                      {ev.target_label ? <span className="text-pine"> — {ev.target_label}</span> : null}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A534C]">
                      <span className="font-bold text-ink tabular-nums">
                        {ev.quantity} {ev.unit_label} · {formatCharityAmount(ev.total_amount, ev.currency)}
                      </span>
                      <span>Talep eden: {ev.user_name || ev.user_email || '—'}</span>
                      {ev.vendor_name && <span>Firma: {ev.vendor_name}</span>}
                      {ev.commission_amount && (
                        <span className={ev.collection_id ? 'font-semibold text-emerald-800' : 'font-semibold text-amber-800'}>
                          Komisyon: {formatCharityAmount(ev.commission_amount, ev.currency)}{' '}
                          ({ev.collection_id ? 'Tahsil edildi' : 'Alınacak'})
                        </span>
                      )}
                      {ev.scheduled_for && (
                        <span className="inline-flex items-center gap-1 text-pine font-medium">
                          <Calendar className="size-3.5" aria-hidden="true" />
                          {formatDt(ev.scheduled_for)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                  >
                    Yönet
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}

          {totalPages > 1 && (
            <nav aria-label="Talep sayfalandırma" className="flex items-center justify-center gap-2 pt-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/20 bg-white px-4 py-2 font-display text-xs font-bold text-pine disabled:opacity-45"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Önceki
              </button>
              <span className="px-2 text-xs font-bold text-[#4A534C] tabular-nums">
                Sayfa {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/20 bg-white px-4 py-2 font-display text-xs font-bold text-pine disabled:opacity-45"
              >
                Sonraki
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}

function VendorsTab({
  vendors,
  collections,
  onVendorUpdated,
  onCollected,
}: {
  vendors: DashboardVendor[];
  collections: DashboardCollection[];
  onVendorUpdated: (updated: DashboardVendor) => void;
  onCollected: () => void;
}) {
  const [collectingVendorId, setCollectingVendorId] = useState<number | null>(null);
  const [receiptNo, setReceiptNo] = useState('');
  const [collectNote, setCollectNote] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleToggleActive(vendor: DashboardVendor) {
    setError('');
    setNotice('');
    setBusyId(vendor.id);
    try {
      const updated = await updateDashboardVendor(vendor.id, { is_active: !vendor.is_active });
      onVendorUpdated(updated);
      const msg = `${vendor.name} durumu güncellendi.`;
      setNotice(msg);
      notifySuccess(msg);
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Firma güncellenemedi.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleCollectSubmit(e: FormEvent<HTMLFormElement>, vendor: DashboardVendor) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusyId(vendor.id);
    try {
      const res = await collectVendorCommission({
        vendor_id: vendor.id,
        event_codes: vendor.uncollected_event_codes,
        receipt_no: receiptNo,
        note: collectNote,
      });
      setCollectingVendorId(null);
      setReceiptNo('');
      setCollectNote('');
      const msg = `${vendor.name} firmasından ${formatCharityAmount(res.amount, res.currency)} tahsilat kaydedildi.`;
      setNotice(msg);
      notifySuccess(msg);
      onCollected();
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Tahsilat kaydedilemedi.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-xl bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-sage-card px-4 py-2.5 text-sm font-semibold text-pine">
          {notice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {vendors.map((vendor) => {
          const hasUncollected = Number(vendor.uncollected_commission) > 0;
          const isCollecting = collectingVendorId === vendor.id;
          return (
            <article
              key={vendor.id}
              className="flex flex-col justify-between rounded-[24px] border border-pine/15 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink">{vendor.name}</h3>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#4A534C]">
                      <MapPin className="size-3.5 text-pine" aria-hidden="true" />
                      {[vendor.district, vendor.city].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === vendor.id}
                    onClick={() => void handleToggleActive(vendor)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                      vendor.is_active
                        ? 'bg-sage-card text-pine hover:bg-[#c8dac5]'
                        : 'bg-[#ECEEE6] text-[#4A534C]'
                    }`}
                  >
                    {vendor.is_active ? 'Aktif' : 'Pasif'}
                  </button>
                </div>

                <div className="mt-3 space-y-1 text-xs text-[#4A534C]">
                  <p className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone className="size-3.5 text-pine" aria-hidden="true" />
                    {vendor.contact_name ? `${vendor.contact_name} · ` : ''}
                    {displayPhone(vendor.phone)}
                  </p>
                  <p>Komisyon oranı: <strong className="text-ink">%{vendor.commission_rate}</strong></p>
                  <p>
                    Süren talep: <strong className="text-ink tabular-nums">{vendor.active_count}</strong> ·
                    Tamamlanan: <strong className="text-ink tabular-nums">{vendor.completed_count}</strong>
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-canvas p-3 text-xs">
                  <div>
                    <span className="block text-[#4A534C]">Alınacak Komisyon</span>
                    <span className={`font-display text-sm font-extrabold tabular-nums ${hasUncollected ? 'text-amber-800' : 'text-ink'}`}>
                      {formatCharityAmount(vendor.uncollected_commission)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#4A534C]">Tahsil Edilen</span>
                    <span className="font-display text-sm font-bold text-pine tabular-nums">
                      {formatCharityAmount(vendor.collected_total)}
                    </span>
                  </div>
                </div>
              </div>

              {hasUncollected && (
                <div className="mt-4 border-t border-black/8 pt-3">
                  {!isCollecting ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCollectingVendorId(vendor.id);
                        setReceiptNo('');
                        setCollectNote('');
                      }}
                      className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C]"
                    >
                      <Banknote className="size-3.5" aria-hidden="true" />
                      Komisyon Tahsil Et ({vendor.uncollected_event_codes.length} talep)
                    </button>
                  ) : (
                    <form onSubmit={(e) => void handleCollectSubmit(e, vendor)} className="space-y-2.5">
                      <input
                        type="text"
                        maxLength={50}
                        value={receiptNo}
                        onChange={(e) => setReceiptNo(e.target.value)}
                        placeholder="Makbuz no (isteğe bağlı)"
                        className={getFieldControlClass({ className: 'min-h-9 py-1.5 text-xs' })}
                      />
                      <input
                        type="text"
                        maxLength={300}
                        value={collectNote}
                        onChange={(e) => setCollectNote(e.target.value)}
                        placeholder="Tahsilat notu"
                        className={getFieldControlClass({ className: 'min-h-9 py-1.5 text-xs' })}
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={busyId === vendor.id}
                          className="inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center rounded-full bg-pine px-3 text-xs font-bold text-lime-brand disabled:opacity-60"
                        >
                          Onayla
                        </button>
                        <button
                          type="button"
                          onClick={() => setCollectingVendorId(null)}
                          className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-black/15 px-3 text-xs font-semibold text-ink"
                        >
                          İptal
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Collection History */}
      <section className="rounded-[24px] border border-pine/15 bg-white p-6">
        <h2 className="font-display text-lg font-bold text-ink">Komisyon Tahsilat Geçmişi</h2>
        {collections.length === 0 ? (
          <p className="mt-3 text-sm text-[#4A534C]">Henüz tahsilat kaydı bulunmuyor.</p>
        ) : (
          <ul className="mt-4 divide-y divide-black/8">
            {collections.map((col) => (
              <li key={col.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-sage-card px-2.5 py-0.5 font-display text-xs font-bold text-pine">
                      Tahsilat #{col.id}
                    </span>
                    <strong className="font-display text-sm text-ink">{col.vendor_name}</strong>
                    {col.receipt_no && (
                      <span className="text-xs text-[#4A534C]">Makbuz: {col.receipt_no}</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#4A534C]">
                    {col.event_count} talep · Tahsil eden: {col.collected_by_name}
                    {col.note ? ` · ${col.note}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-base font-extrabold text-pine tabular-nums">
                    {formatCharityAmount(col.amount, col.currency)}
                  </p>
                  <p className="text-[11px] text-[#4A534C]">{formatDt(col.collected_at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ModerationTab({
  moderation,
  onEntryModerated,
}: {
  moderation: DashboardModerationResponse;
  onEntryModerated: () => void;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function handleAction(entryId: number, status: 'published' | 'hidden' | 'removed') {
    setError('');
    setBusyId(entryId);
    try {
      await moderateDashboardGuestbook(entryId, status);
      onEntryModerated();
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Moderasyon işlemi tamamlanamadı.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-xl bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
          {error}
        </p>
      )}

      {/* Pending Guestbook Entries */}
      <section className="rounded-[24px] border border-pine/15 bg-white p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-ink">
            Onay Bekleyen Anı Defteri Mesajları ({moderation.pending_entries.length})
          </h2>
        </div>

        {moderation.pending_entries.length === 0 ? (
          <p className="mt-3 text-sm text-[#4A534C]">Onay bekleyen anı defteri mesajı bulunmuyor.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {moderation.pending_entries.map((entry) => (
              <li key={entry.id} className="rounded-2xl border border-amber-200 bg-amber-50/45 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <strong className="font-display text-sm text-ink">{entry.sender_name}</strong>
                      <a
                        href={`/anilar/${encodeURIComponent(entry.deceased_code)}`}
                        className="font-semibold text-pine underline-offset-4 hover:underline"
                      >
                        {entry.deceased_name} ↗
                      </a>
                      <span className="text-[#4A534C]">{formatDt(entry.created_at)}</span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#2F3631]">{entry.message}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void handleAction(entry.id, 'published')}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-pine px-3.5 py-1.5 text-xs font-bold text-lime-brand"
                    >
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      Yayınla
                    </button>
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void handleAction(entry.id, 'hidden')}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs font-bold text-ink"
                    >
                      <EyeOff className="size-3.5" aria-hidden="true" />
                      Gizle
                    </button>
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void handleAction(entry.id, 'removed')}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#8B1E1F]"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Kaldır
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Reported Entries */}
      <section className="rounded-[24px] border border-pine/15 bg-white p-6">
        <h2 className="font-display text-lg font-bold text-ink">
          Şikâyet Edilen Mesajlar ({moderation.reports.length})
        </h2>

        {moderation.reports.length === 0 ? (
          <p className="mt-3 text-sm text-[#4A534C]">Henüz şikâyet kaydı bulunmuyor.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {moderation.reports.map((rep) => (
              <li key={rep.id} className="rounded-2xl border border-black/10 bg-canvas p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 font-bold text-[#8B1E1F]">
                        <Flag className="size-3" aria-hidden="true" />
                        {rep.reason_display}
                      </span>
                      <span className="text-[#4A534C]">Bildiren: {rep.reporter_label}</span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-ink">
                        Durum: {rep.entry.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-ink">“{rep.entry.message}”</p>
                    <p className="mt-1 text-xs text-[#4A534C]">
                      Yazan: {rep.entry.sender_name} ·{' '}
                      <a
                        href={`/anilar/${encodeURIComponent(rep.entry.deceased_code)}`}
                        className="font-semibold text-pine underline-offset-4 hover:underline"
                      >
                        {rep.entry.deceased_name}
                      </a>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    {rep.entry.status !== 'published' && (
                      <button
                        type="button"
                        disabled={busyId === rep.entry.id}
                        onClick={() => void handleAction(rep.entry.id, 'published')}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-sage-card px-3 py-1.5 text-xs font-bold text-pine"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        Yayında Tut
                      </button>
                    )}
                    {rep.entry.status !== 'hidden' && (
                      <button
                        type="button"
                        disabled={busyId === rep.entry.id}
                        onClick={() => void handleAction(rep.entry.id, 'hidden')}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs font-bold text-ink"
                      >
                        Gizle
                      </button>
                    )}
                    {rep.entry.status !== 'removed' && (
                      <button
                        type="button"
                        disabled={busyId === rep.entry.id}
                        onClick={() => void handleAction(rep.entry.id, 'removed')}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-[#9E2A2B] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Platformdan Kaldır
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DirectoryTab({
  directory,
  onDirectoryUpdated,
}: {
  directory: DashboardDirectoryResponse;
  onDirectoryUpdated: (next: DashboardDirectoryResponse) => void;
}) {
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');

  async function handleToggleKind(kindId: number, current: boolean) {
    setError('');
    setBusyKey(`kind-${kindId}`);
    try {
      const updated = await toggleDashboardKind(kindId, !current);
      onDirectoryUpdated({
        ...directory,
        kinds: directory.kinds.map((k) => (k.id === updated.id ? updated : k)),
      });
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Hayır türü güncellenemedi.'));
    } finally {
      setBusyKey('');
    }
  }

  async function handleToggleOccasion(occasionId: number, patch: { is_active?: boolean; is_featured?: boolean }) {
    setError('');
    setBusyKey(`occasion-${occasionId}`);
    try {
      const updated = await toggleDashboardOccasion(occasionId, patch);
      onDirectoryUpdated({
        ...directory,
        occasions: directory.occasions.map((o) => (o.id === updated.id ? updated : o)),
      });
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Özel gün güncellenemedi.'));
    } finally {
      setBusyKey('');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-xl bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
          {error}
        </p>
      )}

      {/* Catalog toggles */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-[24px] border border-pine/15 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-ink">Hayır Türleri ({directory.kinds.length})</h2>
          <ul className="mt-4 divide-y divide-black/8">
            {directory.kinds.map((kind) => (
              <li key={kind.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="font-display text-sm font-bold text-ink">{kind.name}</p>
                  <p className="text-xs text-[#4A534C]">
                    {formatCharityAmount(kind.base_price, kind.currency)} / {kind.unit_label}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyKey === `kind-${kind.id}`}
                  onClick={() => void handleToggleKind(kind.id, kind.is_active)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold ${
                    kind.is_active ? 'bg-sage-card text-pine' : 'bg-[#ECEEE6] text-[#4A534C]'
                  }`}
                >
                  {kind.is_active ? 'Yayında' : 'Pasif'}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[24px] border border-pine/15 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-ink">Özel Günler ({directory.occasions.length})</h2>
          <ul className="mt-4 divide-y divide-black/8">
            {directory.occasions.map((occ) => (
              <li key={occ.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-ink">{occ.title}</p>
                  <p className="text-xs text-[#4A534C]">{occ.category_display}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `occasion-${occ.id}`}
                    onClick={() => void handleToggleOccasion(occ.id, { is_featured: !occ.is_featured })}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold ${
                      occ.is_featured ? 'bg-lime-brand text-pine' : 'bg-canvas text-[#4A534C]'
                    }`}
                  >
                    {occ.is_featured ? 'Öne Çıkan' : 'Standart'}
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `occasion-${occ.id}`}
                    onClick={() => void handleToggleOccasion(occ.id, { is_active: !occ.is_active })}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold ${
                      occ.is_active ? 'bg-sage-card text-pine' : 'bg-[#ECEEE6] text-[#4A534C]'
                    }`}
                  >
                    {occ.is_active ? 'Aktif' : 'Pasif'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Memorials & Users */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-[24px] border border-pine/15 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-ink">Son Anı Sayfaları ({directory.memorials.length})</h2>
          <ul className="mt-4 divide-y divide-black/8">
            {directory.memorials.map((m) => (
              <li key={m.code} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <a
                    href={`/anilar/${encodeURIComponent(m.code)}`}
                    className="inline-flex items-center gap-1 font-display text-sm font-bold text-ink hover:text-pine hover:underline"
                  >
                    <span className="truncate">{m.full_name}</span>
                    <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                  </a>
                  <p className="text-xs text-[#4A534C]">
                    {m.owner_label} · {m.visibility_display} · {m.prayer_count} dua · {m.charity_count} hayır
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-pine">
                  {m.management_type === 'platform' ? 'Vefa' : 'Aile'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[24px] border border-pine/15 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-ink">Kullanıcılar ({directory.users.length})</h2>
          <ul className="mt-4 divide-y divide-black/8">
            {directory.users.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-ink">
                    {u.full_name || u.email}
                  </p>
                  <p className="truncate text-xs text-[#4A534C] tabular-nums">
                    {u.email}
                    {u.phone_number ? ` · ${displayPhone(u.phone_number)}` : ''}
                  </p>
                  <p className="text-[11px] text-[#4A534C]">
                    {u.memorial_count} anı · {u.charity_count} hayır · Kayıt: {formatDt(u.date_joined, false)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    u.is_superuser
                      ? 'bg-pine text-lime-brand'
                      : 'bg-canvas text-[#4A534C]'
                  }`}
                >
                  {u.is_superuser ? 'Süper Kullanıcı' : 'Üye'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Guides & Prayers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-[24px] border border-pine/15 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-ink">Rehber Yazıları ({directory.guides.length})</h2>
          <ul className="mt-4 divide-y divide-black/8">
            {directory.guides.map((g) => (
              <li key={g.slug} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <a
                    href={`/rehber/${encodeURIComponent(g.slug)}`}
                    className="block truncate font-display text-sm font-bold text-ink hover:text-pine hover:underline"
                  >
                    {g.title}
                  </a>
                  <span className="text-xs text-[#4A534C]">{g.category_name}</span>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${g.is_published ? 'bg-sage-card text-pine' : 'bg-[#ECEEE6] text-[#4A534C]'}`}>
                  {g.is_published ? 'Yayında' : 'Taslak'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[24px] border border-pine/15 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-ink">Kayıtlı Dualar ({directory.prayers.length})</h2>
          <ul className="mt-4 divide-y divide-black/8">
            {directory.prayers.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-ink">{p.title}</p>
                  {p.reference && <span className="text-xs text-[#4A534C]">{p.reference}</span>}
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${p.is_active ? 'bg-sage-card text-pine' : 'bg-[#ECEEE6] text-[#4A534C]'}`}>
                  {p.is_active ? 'Yayında' : 'Pasif'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function DashboardContent({ user }: { user: Profile }) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [vendorsData, setVendorsData] = useState<{ vendors: DashboardVendor[]; collections: DashboardCollection[] }>({
    vendors: [],
    collections: [],
  });
  const [moderation, setModeration] = useState<DashboardModerationResponse>({
    pending_entries: [],
    reports: [],
  });
  const [directory, setDirectory] = useState<DashboardDirectoryResponse>({
    memorials: [],
    users: [],
    kinds: [],
    occasions: [],
    guides: [],
    prayers: [],
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [initialError, setInitialError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  // Events list filters & pagination
  const [eventStatusFilter, setEventStatusFilter] = useState('');
  const [eventCommissionFilter, setEventCommissionFilter] = useState('');
  const [eventSearch, setEventSearch] = useState('');
  const [eventPage, setEventPage] = useState(1);
  const [eventsPage, setEventsPage] = useState<DashboardEventsPage | null>(null);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState('');
  const [eventsTick, setEventsTick] = useState(0);

  const [selectedEvent, setSelectedEvent] = useState<DashboardEvent | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setInitialLoading(true);
    setInitialError('');

    Promise.all([
      fetchDashboardOverview(controller.signal),
      fetchDashboardVendors(controller.signal),
      fetchDashboardModeration(controller.signal),
      fetchDashboardDirectory(controller.signal),
    ])
      .then(([ov, ven, mod, dir]) => {
        if (controller.signal.aborted) return;
        setOverview(ov);
        setVendorsData(ven);
        setModeration(mod);
        setDirectory(dir);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setInitialError(parseAccountApiError(cause, 'Yönetim verileri yüklenemedi.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setInitialLoading(false);
      });

    return () => controller.abort();
  }, [refreshTick]);

  useEffect(() => {
    const controller = new AbortController();
    setEventsLoading(true);
    setEventsError('');

    fetchDashboardEvents(
      {
        status: eventStatusFilter,
        commission: eventCommissionFilter,
        q: eventSearch,
        page: eventPage,
      },
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setEventsPage(data);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setEventsError(parseAccountApiError(cause, 'Hayır talepleri yüklenemedi.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setEventsLoading(false);
      });

    return () => controller.abort();
  }, [eventStatusFilter, eventCommissionFilter, eventSearch, eventPage, eventsTick]);

  function refreshAll() {
    setRefreshTick((n) => n + 1);
    setEventsTick((n) => n + 1);
  }

  function jumpToEventsFilter(status: string, commission = '') {
    setEventStatusFilter(status);
    setEventCommissionFilter(commission);
    setEventPage(1);
    setActiveTab('events');
  }

  if (initialLoading && !overview) {
    return <DashboardLoadingCard />;
  }

  if (initialError && !overview) {
    return (
      <section className="mx-auto w-full max-w-[920px] px-6 py-10 sm:px-10 lg:px-14">
        <div role="alert" className="rounded-[28px] border border-red-200 bg-white p-8 text-center">
          <p className="font-display text-lg font-bold text-ink">Yönetim verileri yüklenemedi</p>
          <p className="mt-1.5 text-sm text-[#4A534C]">{initialError}</p>
          <button
            type="button"
            onClick={refreshAll}
            className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Tekrar Dene
          </button>
        </div>
      </section>
    );
  }

  const displayName = `${user.first_name} ${user.last_name}`.trim() || user.email;
  const moderationCount = (overview?.moderation.pending_guestbook_count ?? 0) + (overview?.moderation.open_reports_count ?? 0);

  const tabs: { id: DashboardTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: 'Genel Bakış', icon: LayoutDashboard },
    { id: 'events', label: 'Hayır Talepleri', icon: HeartHandshake, count: overview?.charity.total },
    { id: 'vendors', label: 'Firmalar & Komisyon', icon: Building2, count: vendorsData.vendors.length },
    { id: 'moderation', label: 'Moderasyon', icon: AlertTriangle, count: moderationCount },
    { id: 'directory', label: 'İçerik & Kullanıcılar', icon: Users },
  ];

  return (
    <section className="mx-auto w-full max-w-[1360px] px-6 py-4 pb-14 sm:px-10 lg:px-14">
      {/* Command Hero */}
      <div className="rounded-[28px] bg-pine p-6 text-white shadow-[0_18px_48px_rgba(0,71,60,0.16)] sm:p-8 lg:p-10">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-extrabold text-pine">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Süper Kullanıcı
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
              Yönetim Paneli
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-[15px]">
              Hoş geldiniz, {displayName}. Hayır taleplerini, anlaşmalı firma komisyonlarını, moderasyon kuyruğunu ve katalog yayınlarını tek yerden yönetin.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-lime-brand px-5 py-2.5 font-display text-sm font-bold text-pine hover:bg-[#d8f338]"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Verileri Yenile
            </button>
            <a
              href="/hesabim"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 font-display text-sm font-semibold text-white hover:bg-white/18"
            >
              Hesabıma Dön
            </a>
          </div>
        </div>

        {/* Actionable Attention Pills */}
        {overview && (
          <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-bold">
            {overview.charity.pending > 0 && (
              <button
                type="button"
                onClick={() => jumpToEventsFilter('pending')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-amber-300 px-3.5 py-1.5 text-amber-950 transition-colors hover:bg-amber-200 tabular-nums"
              >
                <Clock className="size-3.5" aria-hidden="true" />
                {overview.charity.pending} Bekleyen Talep
              </button>
            )}
            {overview.charity.awaiting_confirmation > 0 && (
              <button
                type="button"
                onClick={() => jumpToEventsFilter('awaiting_confirmation')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-pine transition-colors hover:bg-sage-card tabular-nums"
              >
                {overview.charity.awaiting_confirmation} Onay Bekleyen Gerçekleşme
              </button>
            )}
            {Number(overview.charity.uncollected_commission) > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('vendors')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1.5 text-pine transition-colors hover:bg-[#d8f338] tabular-nums"
              >
                <Banknote className="size-3.5" aria-hidden="true" />
                {formatCharityAmount(overview.charity.uncollected_commission)} Alınacak Komisyon
              </button>
            )}
            {moderationCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('moderation')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-red-200 px-3.5 py-1.5 text-red-950 transition-colors hover:bg-red-100 tabular-nums"
              >
                <Flag className="size-3.5" aria-hidden="true" />
                {moderationCount} Moderasyon Bekleyen
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4 KPI Cards */}
      {overview && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[24px] border border-pine/15 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#4A534C]">Hayır Talepleri &amp; Hacim</span>
              <HeartHandshake className="size-5 text-pine" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {formatCharityAmount(overview.charity.total_volume)}
            </p>
            <p className="mt-1 text-xs font-medium text-[#4A534C] tabular-nums">
              {overview.charity.total} toplam · {overview.charity.active_total} süren · {overview.charity.completed} gerçekleşti
            </p>
          </div>

          <div className="rounded-[24px] border border-pine/15 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#4A534C]">Komisyon Takibi</span>
              <Banknote className="size-5 text-pine" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-pine tabular-nums">
              {formatCharityAmount(overview.charity.uncollected_commission)}
            </p>
            <p className="mt-1 text-xs font-medium text-[#4A534C] tabular-nums">
              Alınacak ({overview.charity.uncollected_count} talep) · Tahsil edilen: {formatCharityAmount(overview.charity.collected_commission)}
            </p>
          </div>

          <div className="rounded-[24px] border border-pine/15 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#4A534C]">Topluluk &amp; Dualar</span>
              <Sparkles className="size-5 text-pine" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {overview.community.users_total} Üye
            </p>
            <p className="mt-1 text-xs font-medium text-[#4A534C] tabular-nums">
              {overview.community.memorials_total} anı sayfası · {overview.community.prayers_sent_total} okunan dua
            </p>
          </div>

          <div className="rounded-[24px] border border-pine/15 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#4A534C]">Moderasyon &amp; Katalog</span>
              <Store className="size-5 text-pine" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {overview.catalog.active_vendors} Aktif Firma
            </p>
            <p className="mt-1 text-xs font-medium text-[#4A534C] tabular-nums">
              {moderationCount} moderasyon · {overview.catalog.published_guides} rehber yazısı
            </p>
          </div>
        </div>
      )}

      {/* 5-Tab Bar */}
      <div
        role="tablist"
        aria-label="Yönetim paneli bölümleri"
        className="mt-6 flex flex-wrap gap-2 rounded-[22px] border border-pine/15 bg-white p-2"
      >
        {tabs.map(({ id, label, icon: Icon, count }) => {
          const selected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(id)}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl px-4 py-2 font-display text-xs font-bold transition-colors sm:text-sm ${
                selected ? 'bg-pine text-lime-brand' : 'text-ink hover:bg-canvas hover:text-pine'
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
              {typeof count === 'number' && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                    selected ? 'bg-white/15 text-white' : 'bg-[#ECEEE6] text-[#4A534C]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'overview' && overview && (
          <OverviewTab
            overview={overview}
            onJumpToEvents={(st) => jumpToEventsFilter(st)}
          />
        )}

        {activeTab === 'events' && (
          <EventsTab
            eventsPage={eventsPage}
            loading={eventsLoading}
            error={eventsError}
            statusFilter={eventStatusFilter}
            commissionFilter={eventCommissionFilter}
            searchQuery={eventSearch}
            page={eventPage}
            onStatusChange={(next) => {
              setEventStatusFilter(next);
              setEventPage(1);
            }}
            onCommissionToggle={() => {
              setEventCommissionFilter((cur) => (cur === 'due' ? '' : 'due'));
              setEventPage(1);
            }}
            onSearchChange={(next) => {
              setEventSearch(next);
              setEventPage(1);
            }}
            onPageChange={setEventPage}
            onRetry={() => setEventsTick((n) => n + 1)}
            onSelectEvent={(ev) => setSelectedEvent(ev)}
          />
        )}

        {activeTab === 'vendors' && (
          <VendorsTab
            vendors={vendorsData.vendors}
            collections={vendorsData.collections}
            onVendorUpdated={(updated) => {
              setVendorsData((prev) => ({
                ...prev,
                vendors: prev.vendors.map((v) => (v.id === updated.id ? updated : v)),
              }));
              setRefreshTick((n) => n + 1);
            }}
            onCollected={refreshAll}
          />
        )}

        {activeTab === 'moderation' && (
          <ModerationTab
            moderation={moderation}
            onEntryModerated={refreshAll}
          />
        )}

        {activeTab === 'directory' && (
          <DirectoryTab
            directory={directory}
            onDirectoryUpdated={(next) => {
              setDirectory(next);
              setRefreshTick((n) => n + 1);
            }}
          />
        )}
      </div>

      {selectedEvent && (
        <DashboardEventModal
          key={selectedEvent.code}
          event={selectedEvent}
          vendors={vendorsData.vendors}
          onClose={() => setSelectedEvent(null)}
          onUpdated={(next) => {
            setSelectedEvent(next);
            setEventsPage((prev) =>
              prev
                ? {
                    ...prev,
                    results: prev.results.map((item) => (item.code === next.code ? next : item)),
                  }
                : prev,
            );
            setRefreshTick((n) => n + 1);
          }}
        />
      )}
    </section>
  );
}

export function SuperuserDashboardPage({ user }: { user: Profile | null | undefined }) {
  if (user === undefined) return <DashboardLoadingCard />;
  if (user === null) return <DashboardGuestGate />;
  if (!user.is_superuser) return <DashboardUnauthorizedCard />;
  return <DashboardContent key={user.id ?? user.email} user={user} />;
}
