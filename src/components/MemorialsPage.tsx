import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  HeartHandshake,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import memorialFallbackPhoto from '../assets/auth-ani.webp';
import { buildAuthHref, type Profile } from '../lib/auth';
import { parseCharityApiErrors } from '../lib/charity';
import { queueSuccessToast } from '../lib/toast';
import {
  createMemorial,
  fetchMyMemorials,
  fetchPublicMemorials,
  formatLifeSpan,
  type MemorialListItem,
  type MemorialVisibility,
  type PaginatedMemorialResponse,
} from '../lib/memorials';
import { DatePicker } from './ui/date-picker';
import { getFieldControlClass } from './ui/field';
import { FormSelect } from './ui/select';
import { BurialLocationPicker } from './BurialLocationPicker';

type ManagementFilter = 'all' | 'family' | 'platform';

const visibilityLabels: Record<MemorialVisibility, string> = {
  public: 'Herkese açık',
  unlisted: 'Linke sahip olanlar',
  private: 'Özel',
};

const visibilityOptions: { value: MemorialVisibility; label: string }[] = [
  { value: 'public', label: 'Herkese açık (Dizinde görünsün)' },
  { value: 'unlisted', label: 'Yalnızca bağlantıya sahip olanlar' },
  { value: 'private', label: 'Özel (Sadece ben görebilirim)' },
];

function normalizePhotoUrl(raw: string | null) {
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      const parsed = new URL(raw);
      return `${parsed.pathname}${parsed.search}`;
    } catch {
      return raw;
    }
  }
  return raw;
}

function MemorialCard({
  item,
  showVisibility = false,
}: {
  item: MemorialListItem;
  showVisibility?: boolean;
}) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const apiPhoto = normalizePhotoUrl(item.photo_url);
  const src = !photoFailed && apiPhoto ? apiPhoto : memorialFallbackPhoto;
  const lifeSpan = formatLifeSpan(item.birth_date, item.death_date);
  const href = `/anilar/${item.code}`;
  const isPlatform = item.management_type === 'platform';

  return (
    <article className="group flex flex-col overflow-hidden rounded-[24px] border border-pine/20 bg-white shadow-[0_10px_30px_rgba(14,21,14,0.03)] transition-colors hover:border-pine/45">
      <a href={href} className="relative block aspect-[4/3] w-full overflow-hidden bg-[#ECEEE6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pine">
        <img
          src={src}
          alt={item.full_name}
          decoding="async"
          onError={src === memorialFallbackPhoto ? undefined : () => setPhotoFailed(true)}
          className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-display text-xs font-bold shadow-xs ${
              isPlatform ? 'bg-pine text-lime-brand' : 'bg-sage-card text-pine'
            }`}
          >
            {isPlatform ? 'Vefa Anması' : 'Aile Anısı'}
          </span>
          {showVisibility && (
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-ink shadow-xs">
              {visibilityLabels[item.visibility] ?? item.visibility}
            </span>
          )}
        </div>
      </a>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-[20px] leading-snug font-bold tracking-[-0.015em] text-ink">
          <a href={href} className="transition-colors group-hover:text-pine focus-visible:underline">
            {item.full_name}
          </a>
        </h3>

        {item.relationship && (
          <p className="mt-1 text-xs font-semibold text-pine">{item.relationship}</p>
        )}

        {lifeSpan && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#4A534C]">
            <Calendar className="size-3.5 shrink-0 text-pine" aria-hidden="true" />
            <span>{lifeSpan}</span>
          </p>
        )}

        <div className="mt-auto pt-5">
          <a
            href={href}
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            Anı Sayfasını Aç
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

function CreateMemorialModal({
  user,
  onClose,
}: {
  user: Profile | null | undefined;
  onClose: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [biography, setBiography] = useState('');
  const [burialPlace, setBurialPlace] = useState('');
  const [burialAddress, setBurialAddress] = useState('');
  const [burialLatitude, setBurialLatitude] = useState('');
  const [burialLongitude, setBurialLongitude] = useState('');
  const [visibility, setVisibility] = useState<MemorialVisibility>('public');
  const [guestbookEnabled, setGuestbookEnabled] = useState(true);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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

  function clearError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (formError) setFormError(null);
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    clearError('photo');
    setPhotoFile(file);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user || submitting) return;

    const errors: Record<string, string> = {};
    if (!fullName.trim()) errors.full_name = 'Lütfen vefat eden yakınınızın adını ve soyadını yazın.';
    if (!relationship.trim()) errors.relationship = 'Lütfen yakınlık derecenizi yazın (örn. Dedem, Annem).';
    if (birthDate && deathDate && deathDate < birthDate) {
      errors.death_date = 'Vefat tarihi doğum tarihinden önce olamaz.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(Object.values(errors)[0]);
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const created = await createMemorial({
        full_name: fullName,
        relationship,
        birth_date: birthDate,
        death_date: deathDate,
        biography,
        burial_place: burialPlace,
        burial_address: burialAddress,
        burial_latitude: burialLatitude,
        burial_longitude: burialLongitude,
        visibility,
        guestbook_enabled: guestbookEnabled,
        photo: photoFile,
      });
      queueSuccessToast('Anı sayfanız oluşturuldu', 'Paylaşım bağlantısını yakınlarınızla paylaşabilirsiniz.');
      window.location.assign(`/anilar/${created.code}`);
    } catch (error) {
      const parsed = parseCharityApiErrors(error);
      setFormError(parsed.formError);
      setFieldErrors(parsed.fieldErrors);
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-memorial-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-black/10 bg-canvas shadow-[0_28px_70px_rgba(14,21,14,0.28)]">
        <div className="flex items-start justify-between gap-4 bg-pine px-6 py-6 text-white sm:px-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3 py-1 font-display text-xs font-bold text-pine">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Yeni Anı Sayfası
            </span>
            <h2 id="create-memorial-title" className="mt-2.5 font-display text-2xl font-bold">
              Sevdikleriniz İçin Anı Sayfası Açın
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-white/80 sm:text-sm">
              Fotoğraflar, hayat hikayesi, anı defteri ve dua okumaları için kalıcı bir sayfa oluşturun.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-lime-brand"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {user === undefined ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto size-6 animate-spin text-pine" aria-hidden="true" />
              <p className="mt-2 text-sm text-[#4A534C]">Oturum kontrol ediliyor…</p>
            </div>
          ) : user === null ? (
            <div className="rounded-2xl border border-pine/20 bg-white p-6 text-center">
              <p className="font-display text-lg font-bold text-ink">
                Anı sayfası açmak için giriş yapmanız gerekiyor
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#4A534C]">
                Ücretsiz giriş yaptıktan veya hesap oluşturduktan sonra hemen anı sayfası oluşturma ekranına dönersiniz.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <a
                  href={buildAuthHref('/giris', '/anilar/olustur')}
                  className="inline-flex min-h-11 items-center rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                >
                  Giriş Yap
                </a>
                <a
                  href={buildAuthHref('/kayit', '/anilar/olustur')}
                  className="inline-flex min-h-11 items-center rounded-full border border-pine/25 bg-canvas px-6 py-2.5 font-display text-xs font-semibold text-pine transition-colors hover:bg-sage-card/60"
                >
                  Ücretsiz Kayıt Ol
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="memorial-full-name" className="mb-1.5 block text-sm font-semibold text-ink">
                    Ad Soyad <span className="text-pine">*</span>
                  </label>
                  <input
                    id="memorial-full-name"
                    type="text"
                    required
                    maxLength={200}
                    value={fullName}
                    onChange={(e) => {
                      clearError('full_name');
                      setFullName(e.target.value);
                    }}
                    placeholder="Örn. Hacı Hasan Demir"
                    className={getFieldControlClass({ error: Boolean(fieldErrors.full_name) })}
                  />
                  {fieldErrors.full_name && (
                    <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.full_name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="memorial-relationship" className="mb-1.5 block text-sm font-semibold text-ink">
                    Yakınlık Derecesi <span className="text-pine">*</span>
                  </label>
                  <input
                    id="memorial-relationship"
                    type="text"
                    required
                    maxLength={100}
                    value={relationship}
                    onChange={(e) => {
                      clearError('relationship');
                      setRelationship(e.target.value);
                    }}
                    placeholder="Örn. Dedem, Annem, Babam"
                    className={getFieldControlClass({ error: Boolean(fieldErrors.relationship) })}
                  />
                  {fieldErrors.relationship && (
                    <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.relationship}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="memorial-birth-date" className="mb-1.5 block text-sm font-semibold text-ink">
                    Doğum Tarihi <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                  </label>
                  <DatePicker
                    id="memorial-birth-date"
                    value={birthDate}
                    placeholder="Doğum tarihi seçin"
                    error={Boolean(fieldErrors.birth_date)}
                    onChange={(next) => {
                      clearError('birth_date');
                      setBirthDate(next);
                    }}
                  />
                  {fieldErrors.birth_date && (
                    <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.birth_date}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="memorial-death-date" className="mb-1.5 block text-sm font-semibold text-ink">
                    Vefat Tarihi <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                  </label>
                  <DatePicker
                    id="memorial-death-date"
                    value={deathDate}
                    placeholder="Vefat tarihi seçin"
                    error={Boolean(fieldErrors.death_date)}
                    onChange={(next) => {
                      clearError('death_date');
                      setDeathDate(next);
                    }}
                  />
                  {fieldErrors.death_date && (
                    <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.death_date}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="memorial-biography" className="mb-1.5 block text-sm font-semibold text-ink">
                  Hayat Hikayesi <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                </label>
                <textarea
                  id="memorial-biography"
                  rows={4}
                  maxLength={10000}
                  value={biography}
                  onChange={(e) => {
                    clearError('biography');
                    setBiography(e.target.value);
                  }}
                  placeholder="Hayatını, güzel hatıralarını ve kişiliğini anlatan kısa bir biyografi yazabilirsiniz…"
                  className={getFieldControlClass({ error: Boolean(fieldErrors.biography), className: 'resize-y py-3' })}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="memorial-burial-place" className="mb-1.5 block text-sm font-semibold text-ink">
                    Mezarlık Adı <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                  </label>
                  <input
                    id="memorial-burial-place"
                    type="text"
                    maxLength={200}
                    value={burialPlace}
                    onChange={(e) => setBurialPlace(e.target.value)}
                    placeholder="Örn. Karacaahmet Mezarlığı"
                    className={getFieldControlClass()}
                  />
                </div>

                <div>
                  <label htmlFor="memorial-burial-address" className="mb-1.5 block text-sm font-semibold text-ink">
                    Mezarlık Adresi / İl-İlçe <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                  </label>
                  <input
                    id="memorial-burial-address"
                    type="text"
                    maxLength={300}
                    value={burialAddress}
                    onChange={(e) => setBurialAddress(e.target.value)}
                    placeholder="Örn. Üsküdar, İstanbul"
                    className={getFieldControlClass()}
                  />
                </div>
              </div>

              <BurialLocationPicker
                latitude={burialLatitude}
                longitude={burialLongitude}
                onChange={({ latitude, longitude }) => {
                  clearError('burial_latitude');
                  clearError('burial_longitude');
                  setBurialLatitude(latitude);
                  setBurialLongitude(longitude);
                }}
                error={fieldErrors.burial_latitude || fieldErrors.burial_longitude}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="memorial-visibility" className="mb-1.5 block text-sm font-semibold text-ink">
                    Görünürlük
                  </label>
                  <FormSelect
                    id="memorial-visibility"
                    ariaLabel="Anı sayfası görünürlüğü"
                    value={visibility}
                    options={visibilityOptions}
                    onValueChange={(next) => setVisibility(next as MemorialVisibility)}
                  />
                </div>

                <div>
                  <label htmlFor="memorial-photo" className="mb-1.5 block text-sm font-semibold text-ink">
                    Kapak Fotoğrafı <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                  </label>
                  <label
                    htmlFor="memorial-photo"
                    className={getFieldControlClass({
                      error: Boolean(fieldErrors.photo),
                      className: 'flex cursor-pointer items-center gap-2.5 text-sm',
                    })}
                  >
                    <ImagePlus className="size-4 shrink-0 text-pine" aria-hidden="true" />
                    <span className="truncate text-[#4A534C]">
                      {photoFile ? photoFile.name : 'Fotoğraf seç (WebP/PNG/JPG)'}
                    </span>
                  </label>
                  <input
                    id="memorial-photo"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                  {fieldErrors.photo && (
                    <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.photo}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-2xl border border-black/10 bg-white p-4">
                <div>
                  <label htmlFor="memorial-guestbook-toggle" className="block cursor-pointer text-sm font-semibold text-ink">
                    Anı defteri ziyaretçilere açık olsun
                  </label>
                  <p className="mt-0.5 text-xs text-[#4A534C]">
                    Sevenleri sayfa üzerinden başsağlığı ve anı mesajı bırakabilir.
                  </p>
                </div>
                <button
                  id="memorial-guestbook-toggle"
                  type="button"
                  role="switch"
                  aria-checked={guestbookEnabled}
                  onClick={() => setGuestbookEnabled((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    guestbookEnabled ? 'bg-pine' : 'bg-black/20'
                  }`}
                >
                  <span
                    className={`inline-block size-4 transform rounded-full bg-white shadow-sm transition-transform ${
                      guestbookEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {formError && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-black/10 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-full px-5 py-2 text-xs font-semibold text-[#4A534C] hover:bg-black/5 hover:text-ink"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-pine px-7 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Oluşturuluyor…
                    </>
                  ) : (
                    <>
                      Anı Sayfasını Oluştur
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function MemorialsPage({
  user,
  initialCreateOpen = false,
}: {
  user: Profile | null | undefined;
  initialCreateOpen?: boolean;
}) {
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [managementFilter, setManagementFilter] = useState<ManagementFilter>('all');
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [publicResponse, setPublicResponse] = useState<PaginatedMemorialResponse<MemorialListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [myMemorials, setMyMemorials] = useState<MemorialListItem[]>([]);
  const [createOpen, setCreateOpen] = useState(initialCreateOpen);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchPublicMemorials({ q: appliedQuery || undefined, page }, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setPublicResponse(data);
        setLoading(false);
      },
      () => {
        if (controller.signal.aborted) return;
        setError('Anı sayfaları şu anda yüklenemedi. Lütfen tekrar deneyin.');
        setLoading(false);
      },
    );

    return () => controller.abort();
  }, [appliedQuery, page, reloadNonce]);

  useEffect(() => {
    if (!user) {
      setMyMemorials([]);
      return;
    }

    const controller = new AbortController();
    fetchMyMemorials(controller.signal).then(
      (items) => { if (!controller.signal.aborted) setMyMemorials(items); },
      () => { if (!controller.signal.aborted) setMyMemorials([]); },
    );
    return () => controller.abort();
  }, [user]);

  const filteredResults = useMemo(() => {
    const base = publicResponse?.results ?? [];
    if (managementFilter === 'all') return base;
    return base.filter((item) => item.management_type === managementFilter);
  }, [publicResponse, managementFilter]);

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setAppliedQuery(searchInput.trim());
  }

  return (
    <section className="mx-auto w-full max-w-[1320px] px-6 pt-3 pb-16 sm:px-10 lg:px-14">
      <a
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Ana Sayfaya Dön
      </a>

      {/* Editorial Pine Header */}
      <div className="mt-4 rounded-[28px] bg-pine px-6 py-7 text-white sm:px-10 sm:py-9">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-bold text-pine">
              <HeartHandshake className="size-3.5" aria-hidden="true" />
              Vefa ve Rahmetle Anın
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] sm:text-4xl lg:text-[42px]">
              Anı Sayfaları
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-[15.5px]">
              Vefat eden sevdikleriniz için kalıcı bir hatıra sayfası açın, dualarda buluşun ve adlarına hayırlar başlatın.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 self-start rounded-full bg-lime-brand px-7 py-3 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand lg:self-auto"
          >
            <Plus className="size-4" aria-hidden="true" />
            Anı Sayfası Aç
          </button>
        </div>

        {/* Clean Name Search & Filter Bar */}
        <form onSubmit={handleSearchSubmit} className="mt-6 rounded-[22px] bg-canvas p-4 text-ink sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#4A534C]" aria-hidden="true" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchInput(val);
                  if (val.trim() === '' && appliedQuery !== '') {
                    setAppliedQuery('');
                    setPage(1);
                  }
                }}
                placeholder="İsme göre ara (örn. Hasan Demir)"
                aria-label="Anı sayfalarında isme göre ara"
                className={getFieldControlClass({
                  hasLeftIcon: true,
                  hasRightSlot: Boolean(searchInput),
                })}
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Aramayı temizle"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedQuery('');
                    setPage(1);
                  }}
                  className="absolute top-1/2 right-2.5 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#4A534C] hover:bg-sage-card/65 hover:text-pine"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
            >
              <Search className="size-4" aria-hidden="true" />
              Ara
            </button>
          </div>
        </form>
      </div>

      {/* Signed-in User's Own Memorials */}
      {user && myMemorials.length > 0 && (
        <section aria-labelledby="my-memorials-heading" className="mt-9">
          <div className="rounded-[26px] bg-sage-card/55 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="my-memorials-heading" className="font-display text-xl font-bold text-ink sm:text-2xl">
                  Benim Anı Sayfalarım
                </h2>
                <p className="mt-1 text-sm text-[#333B35]">
                  Oluşturduğunuz aile anı sayfaları ve hayır bağlantıları.
                </p>
              </div>
              <span className="rounded-full bg-white/85 px-4 py-1.5 font-display text-xs font-bold text-pine">
                {myMemorials.length} sayfa
              </span>
            </div>

            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {myMemorials.map((item) => (
                <MemorialCard key={item.code} item={item} showVisibility />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Public Memorials Directory */}
      <section aria-labelledby="public-memorials-heading" className="mt-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="public-memorials-heading" className="font-display text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
              {appliedQuery ? `“${appliedQuery}” için anı sayfaları` : 'Herkese Açık Anı Sayfaları'}
            </h2>
            <p className="mt-1 text-sm text-[#4A534C]">
              Hayat hikayelerini okuyabilir, anı defterine not bırakabilir ve dua okuyabilirsiniz.
            </p>
          </div>

          {publicResponse && (
            <span className="self-start rounded-full bg-sage-card px-4 py-1.5 font-display text-xs font-bold text-pine sm:self-auto">
              {filteredResults.length} sayfa listeleniyor
            </span>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {(
            [
              { value: 'all' as const, label: 'Tümü' },
              { value: 'family' as const, label: 'Aile Anıları' },
              { value: 'platform' as const, label: 'Vefa Anmaları' },
            ]
          ).map((tab) => {
            const active = managementFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => setManagementFilter(tab.value)}
                className={`min-h-9 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-pine text-lime-brand'
                    : 'border border-black/12 bg-white text-ink hover:border-pine/45'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <div role="alert" className="mt-6 rounded-[24px] border border-red-200 bg-white p-8 text-center">
            <p className="font-display text-lg font-bold text-ink">Anı sayfaları yüklenemedi</p>
            <p className="mt-1.5 text-sm text-[#4A534C]">{error}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Tekrar Dene
            </button>
          </div>
        ) : loading ? (
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((key) => (
              <div key={key} className="h-[380px] animate-pulse rounded-[24px] bg-white" />
            ))}
          </div>
        ) : filteredResults.length === 0 ? (
          <div className="mt-6 rounded-[24px] border border-black/8 bg-white p-8 text-center">
            <BookOpen className="mx-auto size-8 text-pine/70" aria-hidden="true" />
            <p className="mt-3 font-display text-lg font-bold text-ink">
              Eşleşen anı sayfası bulunamadı
            </p>
            <p className="mt-1.5 text-sm text-[#4A534C]">
              Aramanızı temizleyebilir veya sevdiğiniz bir büyüğünüz için yeni anı sayfası açabilirsiniz.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {(appliedQuery || managementFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedQuery('');
                    setManagementFilter('all');
                    setPage(1);
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/25 bg-canvas px-5 py-2 text-xs font-semibold text-pine"
                >
                  Tümünü Göster
                </button>
              )}
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Anı Sayfası Aç
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredResults.map((item) => (
                <MemorialCard key={item.code} item={item} />
              ))}
            </div>

            {publicResponse && (publicResponse.previous || publicResponse.next) && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!publicResponse.previous}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-5 py-2 text-xs font-semibold text-pine disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Önceki
                </button>
                <span className="text-xs font-semibold text-[#4A534C] tabular-nums">Sayfa {page}</span>
                <button
                  type="button"
                  disabled={!publicResponse.next}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-5 py-2 text-xs font-semibold text-pine disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Sonraki
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {createOpen && (
        <CreateMemorialModal user={user} onClose={() => setCreateOpen(false)} />
      )}
    </section>
  );
}
