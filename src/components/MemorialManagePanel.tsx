import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookHeart,
  Check,
  Clock,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageSquareHeart,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { parseCharityApiErrors } from '../lib/charity';
import { notifySuccess } from '../lib/toast';
import {
  createTimelineEvent,
  deleteGalleryPhoto,
  deleteTimelineEvent,
  moderateGuestbookEntry,
  updateGalleryPhoto,
  updateMemorial,
  updateTimelineEvent,
  uploadGalleryPhoto,
  type MemorialDetail,
  type MemorialGalleryPhoto,
  type MemorialGuestbookEntry,
  type MemorialLifeEvent,
  type MemorialVisibility,
} from '../lib/memorials';
import { DatePicker } from './ui/date-picker';
import { getFieldControlClass } from './ui/field';
import { FormSelect } from './ui/select';
import { BurialLocationPicker } from './BurialLocationPicker';

export type MemorialManageTab = 'general' | 'timeline' | 'gallery' | 'guestbook';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_GALLERY_PHOTOS = 50;

const visibilityOptions: { value: MemorialVisibility; label: string }[] = [
  { value: 'public', label: 'Herkese açık (Dizinde görünsün)' },
  { value: 'unlisted', label: 'Yalnızca bağlantıya sahip olanlar' },
  { value: 'private', label: 'Özel (Sadece sayfa yöneticisi görür)' },
];

const timelineTypeOptions = [
  { value: 'Doğum', label: 'Doğum' },
  { value: 'Eğitim', label: 'Eğitim' },
  { value: 'Aile', label: 'Aile' },
  { value: 'İş & Meslek', label: 'İş & Meslek' },
  { value: 'Anı', label: 'Anı' },
  { value: 'Diğer', label: 'Diğer' },
];

const entryDateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function formatEntryDate(raw: string) {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return entryDateFormatter.format(parsed);
}

function normalizeUrl(raw: string | null, mediaVersion: number): string | null {
  if (!raw) return null;
  let relative = raw;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      const parsed = new URL(raw);
      relative = `${parsed.pathname}${parsed.search}`;
    } catch {
      relative = raw;
    }
  }
  if (!mediaVersion) return relative;
  const sep = relative.includes('?') ? '&' : '?';
  return `${relative}${sep}v=${mediaVersion}`;
}

function GeneralEditTab({
  detail,
  mediaVersion,
  onDetailUpdated,
}: {
  detail: MemorialDetail;
  mediaVersion: number;
  onDetailUpdated: (next: MemorialDetail) => void;
}) {
  const [fullName, setFullName] = useState(detail.full_name);
  const [relationship, setRelationship] = useState(detail.relationship ?? '');
  const [birthDate, setBirthDate] = useState(detail.birth_date ?? '');
  const [deathDate, setDeathDate] = useState(detail.death_date ?? '');
  const [biography, setBiography] = useState(detail.biography ?? '');
  const [visibility, setVisibility] = useState<MemorialVisibility>(detail.visibility);
  const [guestbookEnabled, setGuestbookEnabled] = useState(detail.guestbook_enabled);
  const [burialPlace, setBurialPlace] = useState(detail.burial_place ?? '');
  const [burialAddress, setBurialAddress] = useState(detail.burial_address ?? '');
  const [burialLatitude, setBurialLatitude] = useState(detail.burial_latitude ?? '');
  const [burialLongitude, setBurialLongitude] = useState(detail.burial_longitude ?? '');

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);

  const [burialPhotoFile, setBurialPhotoFile] = useState<File | null>(null);
  const [burialPhotoPreview, setBurialPhotoPreview] = useState<string | null>(null);
  const [removeBurialPhoto, setRemoveBurialPhoto] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setFullName(detail.full_name);
    setRelationship(detail.relationship ?? '');
    setBirthDate(detail.birth_date ?? '');
    setDeathDate(detail.death_date ?? '');
    setBiography(detail.biography ?? '');
    setVisibility(detail.visibility);
    setGuestbookEnabled(detail.guestbook_enabled);
    setBurialPlace(detail.burial_place ?? '');
    setBurialAddress(detail.burial_address ?? '');
    setBurialLatitude(detail.burial_latitude ?? '');
    setBurialLongitude(detail.burial_longitude ?? '');
  }, [detail]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      if (burialPhotoPreview) URL.revokeObjectURL(burialPhotoPreview);
    };
  }, [photoPreview, burialPhotoPreview]);

  function handleFileSelect(
    e: ChangeEvent<HTMLInputElement>,
    kind: 'cover' | 'burial',
  ) {
    setError('');
    setNotice('');
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      if (kind === 'cover') {
        setPhotoFile(null);
        if (photoPreview) URL.revokeObjectURL(photoPreview);
        setPhotoPreview(null);
      } else {
        setBurialPhotoFile(null);
        if (burialPhotoPreview) URL.revokeObjectURL(burialPhotoPreview);
        setBurialPhotoPreview(null);
      }
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Fotoğraf boyutu en fazla 10 MB olabilir.');
      e.target.value = '';
      return;
    }
    const preview = URL.createObjectURL(file);
    if (kind === 'cover') {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoFile(file);
      setPhotoPreview(preview);
      setRemovePhoto(false);
    } else {
      if (burialPhotoPreview) URL.revokeObjectURL(burialPhotoPreview);
      setBurialPhotoFile(file);
      setBurialPhotoPreview(preview);
      setRemoveBurialPhoto(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    if (!fullName.trim()) {
      nextFieldErrors.full_name = 'Ad soyad zorunludur.';
    }
    if (detail.management_type === 'family' && !relationship.trim()) {
      nextFieldErrors.relationship = 'Aile sayfası için yakınlık derecesi zorunludur.';
    }
    if (birthDate && deathDate && deathDate < birthDate) {
      nextFieldErrors.death_date = 'Vefat tarihi doğum tarihinden önce olamaz.';
    }
    const hasLat = Boolean(burialLatitude.trim());
    const hasLng = Boolean(burialLongitude.trim());
    if (hasLat !== hasLng) {
      nextFieldErrors.burial_latitude = 'Konum için enlem ve boylamı birlikte girin.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(Object.values(nextFieldErrors)[0]);
      return;
    }

    setSaving(true);
    try {
      const updated = await updateMemorial(detail.code, {
        full_name: fullName,
        relationship,
        include_relationship: detail.management_type === 'family',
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
        remove_photo: removePhoto,
        burial_photo: burialPhotoFile,
        remove_burial_photo: removeBurialPhoto,
      });

      setPhotoFile(null);
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview(null);
      setRemovePhoto(false);

      setBurialPhotoFile(null);
      if (burialPhotoPreview) URL.revokeObjectURL(burialPhotoPreview);
      setBurialPhotoPreview(null);
      setRemoveBurialPhoto(false);

      onDetailUpdated(updated);
      setNotice('Anı sayfası bilgileri kaydedildi.');
      notifySuccess('Anı sayfası bilgileri kaydedildi.');
    } catch (cause) {
      const parsed = parseCharityApiErrors(cause);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.formError || 'Değişiklikler kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }

  const currentCover = !removePhoto ? photoPreview || normalizeUrl(detail.photo_url, mediaVersion) : null;
  const currentBurial = !removeBurialPhoto
    ? burialPhotoPreview || normalizeUrl(detail.burial_photo_url, mediaVersion)
    : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-memorial-fullname" className="mb-1.5 block text-sm font-semibold text-ink">
            Ad Soyad <span className="text-pine">*</span>
          </label>
          <input
            id="edit-memorial-fullname"
            type="text"
            required
            maxLength={200}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={getFieldControlClass({ error: Boolean(fieldErrors.full_name) })}
          />
          {fieldErrors.full_name && (
            <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.full_name}</p>
          )}
        </div>

        {detail.management_type === 'family' && (
          <div>
            <label htmlFor="edit-memorial-relationship" className="mb-1.5 block text-sm font-semibold text-ink">
              Yakınlık Derecesi <span className="text-pine">*</span>
            </label>
            <input
              id="edit-memorial-relationship"
              type="text"
              required
              maxLength={100}
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="Örn. Dedem, Annem"
              className={getFieldControlClass({ error: Boolean(fieldErrors.relationship) })}
            />
            {fieldErrors.relationship && (
              <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.relationship}</p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-memorial-birth" className="mb-1.5 block text-sm font-semibold text-ink">
            Doğum Tarihi <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
          </label>
          <DatePicker
            id="edit-memorial-birth"
            value={birthDate}
            startYear={1800}
            placeholder="Doğum tarihi seçin"
            error={Boolean(fieldErrors.birth_date)}
            onChange={(val) => setBirthDate(val)}
          />
          {fieldErrors.birth_date && (
            <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.birth_date}</p>
          )}
        </div>

        <div>
          <label htmlFor="edit-memorial-death" className="mb-1.5 block text-sm font-semibold text-ink">
            Vefat Tarihi <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
          </label>
          <DatePicker
            id="edit-memorial-death"
            value={deathDate}
            startYear={1800}
            placeholder="Vefat tarihi seçin"
            error={Boolean(fieldErrors.death_date)}
            onChange={(val) => setDeathDate(val)}
          />
          {fieldErrors.death_date && (
            <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.death_date}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="edit-memorial-biography" className="mb-1.5 block text-sm font-semibold text-ink">
          Hayat Hikayesi
        </label>
        <textarea
          id="edit-memorial-biography"
          rows={6}
          maxLength={10000}
          value={biography}
          onChange={(e) => setBiography(e.target.value)}
          placeholder="Hayatı, sevdiği yönleri ve bıraktığı hatıraları yazın…"
          className={getFieldControlClass({ className: 'py-3', error: Boolean(fieldErrors.biography) })}
        />
        {fieldErrors.biography && (
          <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.biography}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl bg-canvas p-4 sm:grid-cols-2 sm:items-end">
        <div>
          <label htmlFor="edit-memorial-visibility" className="mb-1.5 block text-sm font-semibold text-ink">
            Sayfa Görünürlüğü
          </label>
          <FormSelect
            id="edit-memorial-visibility"
            value={visibility}
            options={visibilityOptions}
            onValueChange={(val) => setVisibility(val as MemorialVisibility)}
          />
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-black/10 bg-white px-4 py-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={guestbookEnabled}
            onChange={(e) => setGuestbookEnabled(e.target.checked)}
            className="size-4 accent-pine"
          />
          <span>Anı defteri ziyaretçilere açık</span>
        </label>
      </div>

      {/* Kapak Fotoğrafı */}
      <div className="rounded-2xl border border-black/10 bg-canvas p-4">
        <p className="text-sm font-semibold text-ink">Kapak / Portre Fotoğrafı</p>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
          {currentCover && (
            <img
              src={currentCover}
              alt="Kapak önizleme"
              className="size-20 shrink-0 rounded-2xl border border-black/10 object-cover"
            />
          )}
          <div className="flex-1 space-y-2">
            <input
              id="edit-memorial-photo"
              type="file"
              accept="image/*"
              onChange={(e) => handleFileSelect(e, 'cover')}
              className="block w-full cursor-pointer rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm text-ink file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-sage-card file:px-3.5 file:py-1 file:font-display file:text-xs file:font-bold file:text-pine"
            />
            {detail.photo_url && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#4A534C]">
                <input
                  type="checkbox"
                  checked={removePhoto}
                  onChange={(e) => {
                    setRemovePhoto(e.target.checked);
                    if (e.target.checked) {
                      setPhotoFile(null);
                      if (photoPreview) URL.revokeObjectURL(photoPreview);
                      setPhotoPreview(null);
                    }
                  }}
                  className="size-3.5 accent-pine"
                />
                <span>Mevcut kapak fotoğrafını kaldır</span>
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Kabir & Ziyaret Bilgileri */}
      <div className="space-y-4 rounded-2xl border border-pine/15 bg-canvas p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <MapPin className="size-4 text-pine" aria-hidden="true" />
          <h3 className="font-display text-base font-bold text-ink">Kabir &amp; Ziyaret Bilgileri</h3>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-burial-place" className="mb-1.5 block text-xs font-semibold text-ink">
              Mezarlık Adı
            </label>
            <input
              id="edit-burial-place"
              type="text"
              maxLength={200}
              value={burialPlace}
              onChange={(e) => setBurialPlace(e.target.value)}
              placeholder="Örn. Karacaahmet Mezarlığı"
              className={getFieldControlClass()}
            />
          </div>

          <div>
            <label htmlFor="edit-burial-address" className="mb-1.5 block text-xs font-semibold text-ink">
              Mezar Adresi / Ada-Parsel
            </label>
            <input
              id="edit-burial-address"
              type="text"
              maxLength={300}
              value={burialAddress}
              onChange={(e) => setBurialAddress(e.target.value)}
              placeholder="Örn. 14. Ada, Üsküdar / İstanbul"
              className={getFieldControlClass()}
            />
          </div>
        </div>

        <BurialLocationPicker
          latitude={burialLatitude}
          longitude={burialLongitude}
          onChange={({ latitude, longitude }) => {
            setBurialLatitude(latitude);
            setBurialLongitude(longitude);
          }}
          error={fieldErrors.burial_latitude || fieldErrors.burial_longitude}
        />

        <div className="pt-1">
          <p className="mb-2 text-xs font-semibold text-ink">Kabir Fotoğrafı</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {currentBurial && (
              <img
                src={currentBurial}
                alt="Kabir önizleme"
                className="size-16 shrink-0 rounded-xl border border-black/10 object-cover"
              />
            )}
            <div className="flex-1 space-y-2">
              <input
                id="edit-burial-photo"
                type="file"
                accept="image/*"
                onChange={(e) => handleFileSelect(e, 'burial')}
                className="block w-full cursor-pointer rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm text-ink file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-sage-card file:px-3.5 file:py-1 file:font-display file:text-xs file:font-bold file:text-pine"
              />
              {detail.burial_photo_url && (
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#4A534C]">
                  <input
                    type="checkbox"
                    checked={removeBurialPhoto}
                    onChange={(e) => {
                      setRemoveBurialPhoto(e.target.checked);
                      if (e.target.checked) {
                        setBurialPhotoFile(null);
                        if (burialPhotoPreview) URL.revokeObjectURL(burialPhotoPreview);
                        setBurialPhotoPreview(null);
                      }
                    }}
                    className="size-3.5 accent-pine"
                  />
                  <span>Mevcut kabir fotoğrafını kaldır</span>
                </label>
              )}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-sage-card px-4 py-2.5 text-sm font-semibold text-pine">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-sm font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
        >
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
          {saving ? 'Kaydediliyor…' : 'Değişiklikleri Kaydet'}
        </button>
      </div>
    </form>
  );
}

function TimelineManageTab({
  code,
  timeline,
  mediaVersion,
  onTimelineChanged,
}: {
  code: string;
  timeline: MemorialLifeEvent[];
  mediaVersion: number;
  onTimelineChanged: (next: MemorialLifeEvent[]) => void;
}) {
  const [editingEvent, setEditingEvent] = useState<MemorialLifeEvent | null>(null);
  const [eventYear, setEventYear] = useState('');
  const [eventType, setEventType] = useState('Anı');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const typeSelectOptions = (() => {
    if (!eventType || timelineTypeOptions.some((o) => o.value === eventType)) return timelineTypeOptions;
    return [{ value: eventType, label: eventType }, ...timelineTypeOptions];
  })();

  function resetForm() {
    setEditingEvent(null);
    setEventYear('');
    setEventType('Anı');
    setTitle('');
    setDescription('');
    setImageFile(null);
    setRemoveImage(false);
    setError('');
  }

  function startEdit(item: MemorialLifeEvent) {
    setEditingEvent(item);
    setEventYear(item.event_year !== null ? String(item.event_year) : '');
    setEventType(item.event_type || 'Anı');
    setTitle(item.title);
    setDescription(item.description ?? '');
    setImageFile(null);
    setRemoveImage(false);
    setError('');
    setNotice('');
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');

    const numericYear = Number(eventYear);
    if (!Number.isInteger(numericYear) || numericYear < 1 || numericYear > 9999) {
      setError('Lütfen 1 ile 9999 arasında geçerli bir yıl girin.');
      return;
    }
    if (!title.trim()) {
      setError('Anı başlığı zorunludur.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingEvent) {
        const updated = await updateTimelineEvent(code, editingEvent.id, {
          event_type: eventType,
          title,
          description,
          event_year: numericYear,
          image: imageFile,
          remove_image: removeImage,
        });
        const nextList = timeline
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => (a.event_year ?? 0) - (b.event_year ?? 0) || a.id - b.id);
        onTimelineChanged(nextList);
        resetForm();
        setNotice('Hayatından iz güncellendi.');
        notifySuccess('Hayatından iz güncellendi.');
      } else {
        const created = await createTimelineEvent(code, {
          event_type: eventType,
          title,
          description,
          event_year: numericYear,
          image: imageFile,
        });
        const nextList = [...timeline, created].sort(
          (a, b) => (a.event_year ?? 0) - (b.event_year ?? 0) || a.id - b.id,
        );
        onTimelineChanged(nextList);
        resetForm();
        setNotice('Yeni anı zaman çizelgesine eklendi.');
        notifySuccess('Yeni anı zaman çizelgesine eklendi.');
      }
    } catch (cause) {
      const parsed = parseCharityApiErrors(cause);
      setError(parsed.formError || 'Kayıt kaydedilemedi.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(eventId: number) {
    setError('');
    setNotice('');
    setDeletingId(eventId);
    try {
      await deleteTimelineEvent(code, eventId);
      onTimelineChanged(timeline.filter((item) => item.id !== eventId));
      if (editingEvent?.id === eventId) resetForm();
      setConfirmDeleteId(null);
      setNotice('Zaman çizelgesi kaydı silindi.');
      notifySuccess('Zaman çizelgesi kaydı silindi.');
    } catch (cause) {
      const parsed = parseCharityApiErrors(cause);
      setError(parsed.formError || 'Kayıt silinemedi.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-pine/15 bg-canvas p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">
            {editingEvent ? 'Hayatından İz Kaydını Düzenle' : 'Yeni Anı / Dönüm Noktası Ekle'}
          </h3>
          {editingEvent && (
            <button
              type="button"
              onClick={resetForm}
              className="cursor-pointer text-xs font-bold text-pine underline-offset-4 hover:underline"
            >
              Yeni eklemeye dön
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="timeline-year" className="mb-1 block text-xs font-semibold text-ink">
              Yıl <span className="text-pine">*</span>
            </label>
            <input
              id="timeline-year"
              type="number"
              min={1}
              max={9999}
              required
              value={eventYear}
              onChange={(e) => setEventYear(e.target.value)}
              placeholder="Örn. 1975"
              className={getFieldControlClass()}
            />
          </div>

          <div>
            <label htmlFor="timeline-type" className="mb-1 block text-xs font-semibold text-ink">
              Tür
            </label>
            <FormSelect
              id="timeline-type"
              value={eventType}
              options={typeSelectOptions}
              onValueChange={(val) => setEventType(val)}
            />
          </div>

          <div>
            <label htmlFor="timeline-title" className="mb-1 block text-xs font-semibold text-ink">
              Başlık <span className="text-pine">*</span>
            </label>
            <input
              id="timeline-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn. İlk görev yılı"
              className={getFieldControlClass()}
            />
          </div>
        </div>

        <div>
          <label htmlFor="timeline-desc" className="mb-1 block text-xs font-semibold text-ink">
            Açıklama <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
          </label>
          <textarea
            id="timeline-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Kısa bir anı veya dönüm noktası detayı…"
            className={getFieldControlClass({ className: 'py-2.5' })}
          />
        </div>

        <div>
          <label htmlFor="timeline-image" className="mb-1 block text-xs font-semibold text-ink">
            Fotoğraf <span className="font-normal text-[#4A534C]">(İsteğe bağlı, en fazla 10 MB)</span>
          </label>
          <input
            id="timeline-image"
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              if (file && file.size > MAX_UPLOAD_BYTES) {
                setError('Fotoğraf boyutu en fazla 10 MB olabilir.');
                e.target.value = '';
                return;
              }
              setImageFile(file);
              if (file) setRemoveImage(false);
            }}
            className="block w-full cursor-pointer rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm text-ink file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-sage-card file:px-3.5 file:py-1 file:font-display file:text-xs file:font-bold file:text-pine"
          />
          {editingEvent?.image_url && (
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#4A534C]">
              <input
                type="checkbox"
                checked={removeImage}
                onChange={(e) => {
                  setRemoveImage(e.target.checked);
                  if (e.target.checked) setImageFile(null);
                }}
                className="size-3.5 accent-pine"
              />
              <span>Mevcut fotoğrafı kaldır</span>
            </label>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-[#FEECEB] px-3.5 py-2 text-xs font-semibold text-[#8B1E1F]">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-xl bg-sage-card px-3.5 py-2 text-xs font-semibold text-pine">
            {notice}
          </p>
        )}

        <div className="flex flex-wrap gap-2.5">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C] disabled:opacity-60"
          >
            {submitting ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            {editingEvent ? 'Kaydı Güncelle' : 'Zaman Çizelgesine Ekle'}
          </button>
          {editingEvent && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/20 bg-white px-4 py-2 font-display text-xs font-semibold text-ink hover:bg-canvas"
            >
              Vazgeç
            </button>
          )}
        </div>
      </form>

      {timeline.length === 0 ? (
        <p className="rounded-2xl border border-black/10 bg-canvas px-4 py-6 text-center text-sm text-[#4A534C]">
          Henüz hayatından iz kaydı eklenmemiş.
        </p>
      ) : (
        <ul className="space-y-3">
          {timeline.map((item) => {
            const thumb = normalizeUrl(item.image_url, mediaVersion);
            const confirming = confirmDeleteId === item.id;
            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl border border-black/10 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  {thumb && (
                    <img
                      src={thumb}
                      alt={item.title}
                      className="size-14 shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.event_year !== null && (
                        <span className="rounded-full bg-sage-card px-2.5 py-0.5 font-display text-xs font-bold text-pine tabular-nums">
                          {item.event_year}
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-[#4A534C]">{item.event_type}</span>
                    </div>
                    <p className="mt-1 font-display text-sm font-bold text-ink">{item.title}</p>
                    {item.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-[#333B35]">{item.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-pine/20 bg-canvas px-3 py-1.5 text-xs font-bold text-pine hover:bg-sage-card"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Düzenle
                  </button>

                  {confirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => void handleDelete(item.id)}
                        className="inline-flex min-h-9 cursor-pointer items-center rounded-full bg-[#9E2A2B] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                      >
                        {deletingId === item.id ? 'Siliniyor…' : 'Silmeyi Onayla'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs font-semibold text-ink"
                      >
                        İptal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-red-200 bg-red-50/70 px-3 py-1.5 text-xs font-bold text-[#8B1E1F] hover:bg-red-100"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Sil
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function GalleryManageTab({
  code,
  gallery,
  mediaVersion,
  onGalleryChanged,
}: {
  code: string;
  gallery: MemorialGalleryPhoto[];
  mediaVersion: number;
  onGalleryChanged: (next: MemorialGalleryPhoto[]) => void;
}) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [captionDrafts, setCaptionDrafts] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const nextDrafts: Record<number, string> = {};
    for (const item of gallery) {
      nextDrafts[item.id] = item.caption;
    }
    setCaptionDrafts(nextDrafts);
  }, [gallery]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleUpload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!imageFile) {
      setError('Lütfen yüklemek için bir fotoğraf seçin.');
      return;
    }

    setUploading(true);
    try {
      const created = await uploadGalleryPhoto(code, {
        image: imageFile,
        caption,
        is_public: isPublic,
      });
      onGalleryChanged([...gallery, created]);
      setImageFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setCaption('');
      setIsPublic(true);
      e.currentTarget.reset();
      setNotice('Fotoğraf galeriye eklendi.');
      notifySuccess('Fotoğraf galeriye eklendi.');
    } catch (cause) {
      const parsed = parseCharityApiErrors(cause);
      setError(parsed.formError || 'Fotoğraf yüklenemedi.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveCaption(photo: MemorialGalleryPhoto) {
    setError('');
    setNotice('');
    setSavingId(photo.id);
    try {
      const nextCaption = (captionDrafts[photo.id] ?? '').trim();
      const updated = await updateGalleryPhoto(code, photo.id, { caption: nextCaption });
      onGalleryChanged(gallery.map((item) => (item.id === updated.id ? updated : item)));
      setNotice('Fotoğraf açıklaması güncellendi.');
      notifySuccess('Fotoğraf açıklaması güncellendi.');
    } catch (cause) {
      const parsed = parseCharityApiErrors(cause);
      setError(parsed.formError || 'Açıklama güncellenemedi.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleToggleVisibility(photo: MemorialGalleryPhoto) {
    setError('');
    setNotice('');
    setSavingId(photo.id);
    try {
      const updated = await updateGalleryPhoto(code, photo.id, { is_public: !photo.is_public });
      onGalleryChanged(gallery.map((item) => (item.id === updated.id ? updated : item)));
    } catch (cause) {
      const parsed = parseCharityApiErrors(cause);
      setError(parsed.formError || 'Görünürlük güncellenemedi.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(photoId: number) {
    setError('');
    setNotice('');
    setDeletingId(photoId);
    try {
      await deleteGalleryPhoto(code, photoId);
      onGalleryChanged(gallery.filter((item) => item.id !== photoId));
      setConfirmDeleteId(null);
      setNotice('Fotoğraf galeriden kaldırıldı.');
      notifySuccess('Fotoğraf galeriden kaldırıldı.');
    } catch (cause) {
      const parsed = parseCharityApiErrors(cause);
      setError(parsed.formError || 'Fotoğraf silinemedi.');
    } finally {
      setDeletingId(null);
    }
  }

  const reachedLimit = gallery.length >= MAX_GALLERY_PHOTOS;

  return (
    <div className="space-y-6">
      {reachedLimit ? (
        <p className="rounded-2xl bg-sage-card px-4 py-3 text-sm font-semibold text-pine">
          Bu anı sayfası için en fazla 50 galeri fotoğrafı sınırına ulaşıldı.
        </p>
      ) : (
        <form onSubmit={handleUpload} className="space-y-4 rounded-2xl border border-pine/15 bg-canvas p-4 sm:p-5">
          <h3 className="font-display text-base font-bold text-ink">Yeni Galeri Fotoğrafı Ekle</h3>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {previewUrl && (
              <img src={previewUrl} alt="Yüklenecek fotoğraf" className="size-20 shrink-0 rounded-xl object-cover" />
            )}
            <div className="flex-1">
              <label htmlFor="gallery-upload-file" className="mb-1 block text-xs font-semibold text-ink">
                Fotoğraf Dosyası <span className="text-pine">*</span>
              </label>
              <input
                id="gallery-upload-file"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  setError('');
                  const file = e.target.files?.[0] ?? null;
                  if (file && file.size > MAX_UPLOAD_BYTES) {
                    setError('Fotoğraf boyutu en fazla 10 MB olabilir.');
                    e.target.value = '';
                    return;
                  }
                  if (previewUrl) URL.revokeObjectURL(previewUrl);
                  setImageFile(file);
                  setPreviewUrl(file ? URL.createObjectURL(file) : null);
                }}
                className="block w-full cursor-pointer rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm text-ink file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-sage-card file:px-3.5 file:py-1 file:font-display file:text-xs file:font-bold file:text-pine"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div>
              <label htmlFor="gallery-upload-caption" className="mb-1 block text-xs font-semibold text-ink">
                Açıklama <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
              </label>
              <input
                id="gallery-upload-caption"
                type="text"
                maxLength={250}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Fotoğraf hakkında kısa not…"
                className={getFieldControlClass()}
              />
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-2 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="size-4 accent-pine"
              />
              <span>Ziyaretçilere açık</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C] disabled:opacity-60"
          >
            {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
            {uploading ? 'Yükleniyor…' : 'Fotoğraf Ekle'}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-[#FEECEB] px-3.5 py-2 text-xs font-semibold text-[#8B1E1F]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-sage-card px-3.5 py-2 text-xs font-semibold text-pine">
          {notice}
        </p>
      )}

      {gallery.length === 0 ? (
        <p className="rounded-2xl border border-black/10 bg-canvas px-4 py-6 text-center text-sm text-[#4A534C]">
          Galeride henüz fotoğraf bulunmuyor.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.map((photo) => {
            const imgSrc = normalizeUrl(photo.image_url, mediaVersion);
            const confirming = confirmDeleteId === photo.id;
            const busy = savingId === photo.id || deletingId === photo.id;
            return (
              <div
                key={photo.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white"
              >
                <div className="relative aspect-[4/3] bg-[#ECEEE6]">
                  {imgSrc && (
                    <img src={imgSrc} alt={photo.caption || 'Galeri fotoğrafı'} className="size-full object-cover" />
                  )}
                  <span
                    className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-xs ${
                      photo.is_public ? 'bg-white/92 text-pine' : 'bg-ink/80 text-white'
                    }`}
                  >
                    {photo.is_public ? 'Herkese açık' : 'Sadece ben'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={250}
                      aria-label="Fotoğraf açıklaması"
                      value={captionDrafts[photo.id] ?? ''}
                      onChange={(e) =>
                        setCaptionDrafts((prev) => ({ ...prev, [photo.id]: e.target.value }))
                      }
                      placeholder="Açıklama ekle"
                      className={getFieldControlClass({ className: 'min-h-9 py-1.5 text-xs' })}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveCaption(photo)}
                      className="inline-flex min-h-9 shrink-0 cursor-pointer items-center rounded-xl bg-sage-card px-3 text-xs font-bold text-pine hover:bg-[#c8dac5] disabled:opacity-60"
                    >
                      Kaydet
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/8 pt-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleVisibility(photo)}
                      className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border border-pine/20 bg-canvas px-3 py-1 text-[11px] font-bold text-pine hover:bg-sage-card disabled:opacity-60"
                    >
                      {photo.is_public ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                      {photo.is_public ? 'Gizle' : 'Paylaş'}
                    </button>

                    {confirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDelete(photo.id)}
                          className="cursor-pointer rounded-full bg-[#9E2A2B] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Sil
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer rounded-full border border-black/15 px-2.5 py-1 text-[11px] font-semibold text-ink"
                        >
                          İptal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteId(photo.id)}
                        className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border border-red-200 bg-red-50/70 px-3 py-1 text-[11px] font-bold text-[#8B1E1F] hover:bg-red-100"
                      >
                        <Trash2 className="size-3" />
                        Sil
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function GuestbookManageTab({
  code,
  entries,
  hasMore,
  loadingMore,
  onEntryUpdated,
  onLoadMore,
}: {
  code: string;
  entries: MemorialGuestbookEntry[];
  hasMore: boolean;
  loadingMore: boolean;
  onEntryUpdated: (updated: MemorialGuestbookEntry) => void;
  onLoadMore: () => void;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function handleModerate(entry: MemorialGuestbookEntry, nextStatus: 'published' | 'hidden') {
    setError('');
    setBusyId(entry.id);
    try {
      const updated = await moderateGuestbookEntry(code, entry.id, nextStatus);
      onEntryUpdated(updated);
    } catch (cause) {
      const parsed = parseCharityApiErrors(cause);
      setError(parsed.formError || 'Mesaj durumu güncellenemedi.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="rounded-xl bg-[#FEECEB] px-3.5 py-2 text-xs font-semibold text-[#8B1E1F]">
          {error}
        </p>
      )}

      {entries.length === 0 ? (
        <p className="rounded-2xl border border-black/10 bg-canvas px-4 py-6 text-center text-sm text-[#4A534C]">
          Anı defterinde henüz mesaj bulunmuyor.
        </p>
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) => {
            const isHidden = entry.status === 'hidden';
            const isRemoved = entry.status === 'removed';
            const isPublished = entry.status === 'published';
            const statusText = isPublished
              ? 'Yayında'
              : isHidden
                ? 'Gizlendi'
                : isRemoved
                  ? 'Kaldırıldı'
                  : 'Onay bekliyor';

            return (
              <li
                key={entry.id}
                className={`rounded-2xl border p-4 ${
                  isHidden ? 'border-amber-200 bg-amber-50/40' : 'border-black/10 bg-white'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-ink">
                        {entry.sender_name || 'Ziyaretçi'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isPublished
                            ? 'bg-sage-card text-pine'
                            : isHidden
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-[#ECEEE6] text-[#4A534C]'
                        }`}
                      >
                        {statusText}
                      </span>
                      <span className="text-xs text-[#4A534C]">{formatEntryDate(entry.created_at)}</span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#2F3631]">{entry.message}</p>
                  </div>

                  {!isRemoved && (
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void handleModerate(entry, isHidden ? 'published' : 'hidden')}
                      className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors disabled:opacity-60 ${
                        isHidden
                          ? 'bg-pine text-lime-brand hover:bg-[#00352C]'
                          : 'border border-pine/20 bg-canvas text-pine hover:bg-sage-card'
                      }`}
                    >
                      {isHidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                      {isHidden ? 'Yayınla' : 'Gizle'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <div className="pt-1 text-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/25 bg-white px-5 py-2 text-xs font-bold text-pine hover:bg-sage-card disabled:opacity-60"
          >
            {loadingMore ? 'Yükleniyor…' : 'Daha Fazla Mesaj Yükle'}
          </button>
        </div>
      )}
    </div>
  );
}

export function MemorialManagePanel({
  detail,
  timeline,
  gallery,
  guestbookEntries,
  guestbookHasMore,
  loadingMoreGuestbook,
  activeTab,
  mediaVersion,
  onTabChange,
  onClose,
  onDetailUpdated,
  onTimelineChanged,
  onGalleryChanged,
  onGuestbookEntryUpdated,
  onLoadMoreGuestbook,
}: {
  detail: MemorialDetail;
  timeline: MemorialLifeEvent[];
  gallery: MemorialGalleryPhoto[];
  guestbookEntries: MemorialGuestbookEntry[];
  guestbookHasMore: boolean;
  loadingMoreGuestbook: boolean;
  activeTab: MemorialManageTab;
  mediaVersion: number;
  onTabChange: (tab: MemorialManageTab) => void;
  onClose: () => void;
  onDetailUpdated: (next: MemorialDetail) => void;
  onTimelineChanged: (next: MemorialLifeEvent[]) => void;
  onGalleryChanged: (next: MemorialGalleryPhoto[]) => void;
  onGuestbookEntryUpdated: (updated: MemorialGuestbookEntry) => void;
  onLoadMoreGuestbook: () => void;
}) {
  const tabs: { id: MemorialManageTab; label: string; icon: typeof BookHeart; count?: number }[] = [
    { id: 'general', label: 'Genel & Hayat', icon: BookHeart },
    { id: 'timeline', label: 'Hayatından İzler', icon: Clock, count: timeline.length },
    { id: 'gallery', label: 'Fotoğraf Galerisi', icon: ImageIcon, count: gallery.length },
    { id: 'guestbook', label: 'Anı Defteri', icon: MessageSquareHeart, count: guestbookEntries.length },
  ];

  return (
    <section
      aria-labelledby="memorial-manage-heading"
      className="mt-6 rounded-[28px] border border-pine/20 bg-white p-6 shadow-[0_16px_44px_rgba(14,21,14,0.06)] sm:p-8"
    >
      <div className="flex items-start justify-between gap-4 border-b border-black/8 pb-4">
        <div>
          <h2 id="memorial-manage-heading" className="font-display text-xl font-bold text-ink sm:text-2xl">
            Sayfayı Düzenle
          </h2>
          <p className="mt-1 text-sm text-[#4A534C]">
            Hayat hikayesini, zaman çizelgesini, fotoğraf galerisini ve anı defterini buradan güncelleyebilirsiniz.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Düzenleme panelini kapat"
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-pine/20 bg-canvas text-ink transition-colors hover:bg-sage-card"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Anı sayfası yönetim sekmeleri"
        className="mt-5 flex flex-wrap gap-2"
      >
        {tabs.map(({ id, label, icon: Icon, count }) => {
          const selected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onTabChange(id)}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-4 py-2 font-display text-xs font-bold transition-colors ${
                selected
                  ? 'bg-pine text-lime-brand'
                  : 'border border-black/12 bg-canvas text-ink hover:border-pine/40 hover:text-pine'
              }`}
            >
              <Icon className="size-3.5" aria-hidden="true" />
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

      <div className="mt-6">
        {activeTab === 'general' && (
          <GeneralEditTab
            detail={detail}
            mediaVersion={mediaVersion}
            onDetailUpdated={onDetailUpdated}
          />
        )}
        {activeTab === 'timeline' && (
          <TimelineManageTab
            code={detail.code}
            timeline={timeline}
            mediaVersion={mediaVersion}
            onTimelineChanged={onTimelineChanged}
          />
        )}
        {activeTab === 'gallery' && (
          <GalleryManageTab
            code={detail.code}
            gallery={gallery}
            mediaVersion={mediaVersion}
            onGalleryChanged={onGalleryChanged}
          />
        )}
        {activeTab === 'guestbook' && (
          <GuestbookManageTab
            code={detail.code}
            entries={guestbookEntries}
            hasMore={guestbookHasMore}
            loadingMore={loadingMoreGuestbook}
            onEntryUpdated={onGuestbookEntryUpdated}
            onLoadMore={onLoadMoreGuestbook}
          />
        )}
      </div>
    </section>
  );
}
