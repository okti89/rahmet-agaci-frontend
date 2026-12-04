import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Heart,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { buildAuthHref, getCurrentReturnPath, type Profile } from '../lib/auth';
import { queueSuccessToast } from '../lib/toast';
import { fetchOwnedMemorials, type OwnedMemorialOption } from '../lib/charity';
import {
  createKhatm,
  fetchJuzList,
  fetchMyKhatms,
  parseKhatmApiError,
  type JuzSummary,
  type KhatmSummary,
} from '../lib/khatms';
import { fetchMemorialDetail } from '../lib/memorials';
import { getFieldControlClass } from './ui/field';
import { FormSelect } from './ui/select';

function formatSurahRange(juz: JuzSummary) {
  if (!juz.start_surah_name) return '';
  if (juz.start_surah_name === juz.end_surah_name) {
    return `${juz.start_surah_name} · ${juz.start_verse ?? 1}–${juz.end_verse ?? 1}`;
  }
  return `${juz.start_surah_name} → ${juz.end_surah_name}`;
}

export function KhatmsPage({ user }: { user: Profile | null | undefined }) {
  const [juzList, setJuzList] = useState<JuzSummary[]>([]);
  const [juzLoading, setJuzLoading] = useState(true);
  const [juzError, setJuzError] = useState('');

  const [myKhatms, setMyKhatms] = useState<KhatmSummary[]>([]);
  const [khatmsLoading, setKhatmsLoading] = useState(false);
  const [khatmsError, setKhatmsError] = useState('');

  // Create form + optional memorial link
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [selectedMemorialCode, setSelectedMemorialCode] = useState('');
  const [linkedMemorialName, setLinkedMemorialName] = useState('');
  const [ownedMemorials, setOwnedMemorials] = useState<OwnedMemorialOption[]>([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const createTitleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setJuzLoading(true);
    setJuzError('');
    fetchJuzList(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) {
          setJuzList(items);
          setJuzLoading(false);
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setJuzError('30 cüz listesi şu anda yüklenemedi. Lütfen tekrar deneyin.');
          setJuzLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, []);

  // Read optional ?ani=<code> parameter on mount
  useEffect(() => {
    const aniCode = new URLSearchParams(window.location.search).get('ani')?.trim();
    if (!aniCode) return;

    setSelectedMemorialCode(aniCode);
    const controller = new AbortController();
    fetchMemorialDetail(aniCode, controller.signal)
      .then((memorial) => {
        if (controller.signal.aborted) return;
        setLinkedMemorialName(memorial.full_name);
        setTitle((prev) => (prev.trim() ? prev : `${memorial.full_name} İçin Ortak Hatim`));
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!user) {
      setMyKhatms([]);
      setKhatmsLoading(false);
      setOwnedMemorials([]);
      return;
    }

    const controller = new AbortController();
    setKhatmsLoading(true);
    setKhatmsError('');

    fetchMyKhatms(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) {
          setMyKhatms(items);
          setKhatmsLoading(false);
        }
      },
      (err) => {
        if (!controller.signal.aborted) {
          setKhatmsError(parseKhatmApiError(err, 'Ortak hatimleriniz yüklenemedi.'));
          setKhatmsLoading(false);
        }
      },
    );

    fetchOwnedMemorials(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setOwnedMemorials(items);
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [user]);

  const resolvedLinkedMemorialName = useMemo(() => {
    if (!selectedMemorialCode) return '';
    if (linkedMemorialName) return linkedMemorialName;
    return ownedMemorials.find((m) => m.code === selectedMemorialCode)?.full_name ?? '';
  }, [selectedMemorialCode, linkedMemorialName, ownedMemorials]);

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || creating) return;

    const trimmed = title.trim();
    if (!trimmed) {
      setCreateError('Lütfen ortak hatim için bir başlık yazın.');
      createTitleRef.current?.focus();
      return;
    }

    setCreating(true);
    setCreateError('');
    try {
      const created = await createKhatm({
        title: trimmed,
        deceased_code: selectedMemorialCode || null,
      });
      queueSuccessToast('Ortak hatim oluşturuldu', 'Davet bağlantısını paylaşarak cüz dağıtabilirsiniz.');
      window.location.assign(`/hatim/${encodeURIComponent(created.share_code)}`);
    } catch (err) {
      setCreateError(parseKhatmApiError(err, 'Ortak hatim oluşturulamadı.'));
      setCreating(false);
    }
  }

  function handleSelectMemorial(code: string) {
    setSelectedMemorialCode(code);
    const picked = ownedMemorials.find((m) => m.code === code);
    setLinkedMemorialName(picked?.full_name ?? '');
    if (picked && !titleTouched) {
      setTitle(`${picked.full_name} İçin Ortak Hatim`);
    }
  }

  return (
    <section className="mx-auto w-full max-w-[1320px] px-6 pt-3 pb-20 sm:px-10 lg:px-14">
      <a
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Ana Sayfaya Dön
      </a>

      {/* Editorial Hero */}
      <div className="mt-4 rounded-[28px] bg-pine px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-bold text-pine">
              <Users className="size-3.5" aria-hidden="true" />
              30 Cüz · Ortak İbadet
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] sm:text-4xl lg:text-[42px]">
              Ortak Hatimler
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-[15.5px]">
              Sevdikleriniz için, kandil ve Ramazan akşamlarında ya da şifa ve şükür niyetiyle ortak hatim başlatın; aileniz ve dostlarınızla 30 cüzü paylaşarak tamamlayın.
            </p>
          </div>

          <a
            href="#yeni-hatim"
            onClick={() => window.setTimeout(() => createTitleRef.current?.focus(), 180)}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-lime-brand px-7 py-3 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand lg:self-auto"
          >
            <Plus className="size-4" aria-hidden="true" />
            Yeni Ortak Hatim Başlat
          </a>
        </div>
      </div>

      {/* Create Ortak Hatim Card */}
      <section
        id="yeni-hatim"
        aria-labelledby="create-khatm-heading"
        className="mt-8 rounded-[26px] border border-pine/20 bg-white p-6 shadow-[0_12px_36px_rgba(14,21,14,0.04)] sm:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-card px-3 py-1 font-display text-xs font-bold text-pine">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Hızlı Başlat
            </span>
            <h2 id="create-khatm-heading" className="mt-3 font-display text-2xl font-bold text-ink">
              30 Cüzlük Hatim Halkası Oluşturun
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A534C]">
              Oluşturduğunuz hatmi tek tıkla paylaşım bağlantısı veya QR kart ile yakınlarınıza gönderebilir, üstlenilen cüzleri anlık takip edebilirsiniz.
            </p>
          </div>

          <div className="w-full max-w-xl">
            {user === undefined ? (
              <div className="flex min-h-[120px] items-center justify-center rounded-2xl bg-canvas p-6 text-sm text-[#4A534C]">
                <Loader2 className="mr-2 size-4 animate-spin text-pine" aria-hidden="true" />
                Oturum kontrol ediliyor…
              </div>
            ) : !user ? (
              <div className="rounded-2xl border border-pine/15 bg-canvas p-5">
                <p className="text-sm font-medium text-ink">
                  Ortak hatim başlatmak veya cüz üstlenmek için hesabınıza giriş yapın. Serbest Kur’an cüzlerini aşağıdan giriş yapmadan da okuyabilirsiniz.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <a
                    href={buildAuthHref('/giris', getCurrentReturnPath())}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                  >
                    Giriş Yap
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href={buildAuthHref('/kayit', getCurrentReturnPath())}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-pine/25 bg-white px-5 py-2.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card/50"
                  >
                    Ücretsiz Üye Ol
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateSubmit} className="space-y-4 rounded-2xl bg-canvas p-5 border border-black/8">
                {selectedMemorialCode && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sage-card/65 px-3.5 py-2.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-pine">
                      <Heart className="size-3.5" aria-hidden="true" />
                      Anı Sayfası İthafı: {resolvedLinkedMemorialName || 'Seçili Anı Sayfası'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMemorialCode('');
                        setLinkedMemorialName('');
                      }}
                      aria-label="Anı sayfası bağını kaldır"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 font-semibold text-[#4A534C] hover:text-ink"
                    >
                      <X className="size-3" aria-hidden="true" />
                      Kaldır
                    </button>
                  </div>
                )}

                <div>
                  <label htmlFor="khatm-title-input" className="mb-1.5 block text-xs font-semibold text-ink">
                    Hatim Başlığı
                  </label>
                  <input
                    ref={createTitleRef}
                    id="khatm-title-input"
                    type="text"
                    required
                    maxLength={150}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setTitleTouched(true);
                      if (createError) setCreateError('');
                    }}
                    placeholder="Örn. Merhum Hasan Yılmaz İçin Cuma Hatmi"
                    className={getFieldControlClass()}
                  />
                </div>

                {ownedMemorials.length > 0 && !selectedMemorialCode && (
                  <div>
                    <label htmlFor="khatm-memorial-select" className="mb-1.5 block text-xs font-semibold text-[#4A534C]">
                      Anı Sayfasına Bağla <span className="font-normal">(İsteğe bağlı)</span>
                    </label>
                    <FormSelect
                      id="khatm-memorial-select"
                      ariaLabel="Anı sayfası seçimi"
                      value={selectedMemorialCode}
                      placeholder="Bağımsız ortak hatim"
                      emptyOptionLabel="Bağımsız ortak hatim"
                      options={ownedMemorials.map((m) => ({
                        value: m.code,
                        label: `${m.full_name}${m.relationship ? ` (${m.relationship})` : ''}`,
                      }))}
                      onValueChange={handleSelectMemorial}
                    />
                  </div>
                )}

                {createError && (
                  <p role="alert" className="rounded-xl bg-[#FEECEB] px-3.5 py-2 text-xs font-semibold text-[#8B1E1F]">
                    {createError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
                >
                  {creating ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
                  {creating ? 'Hatim Oluşturuluyor…' : 'Ortak Hatmi Oluştur'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* User's Hatims */}
      {user && (
        <section aria-labelledby="my-khatms-heading" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="my-khatms-heading" className="font-display text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
                Katıldığım &amp; Oluşturduğum Hatimler
              </h2>
              <p className="mt-1 text-sm text-[#4A534C]">
                Başlattığınız veya içinde cüz üstlendiğiniz ortak hatimler burada listelenir.
              </p>
            </div>
            {myKhatms.length > 0 && (
              <span className="rounded-full bg-sage-card px-4 py-1.5 font-display text-xs font-bold text-pine tabular-nums">
                {myKhatms.length} hatim
              </span>
            )}
          </div>

          {khatmsLoading ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-52 animate-pulse rounded-[24px] bg-white" />
              ))}
            </div>
          ) : khatmsError ? (
            <div role="alert" className="mt-5 rounded-[24px] border border-red-200 bg-white p-6 text-center">
              <p className="text-sm font-semibold text-[#8B1E1F]">{khatmsError}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Yenile
              </button>
            </div>
          ) : myKhatms.length === 0 ? (
            <div className="mt-5 rounded-[24px] border border-pine/15 bg-white p-8 text-center">
              <Users className="mx-auto size-8 text-pine/60" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-bold text-ink">
                Henüz bir ortak hatme katılmadınız
              </p>
              <p className="mt-1 text-sm text-[#4A534C]">
                Yukarıdaki formdan yeni bir ortak hatim başlatabilir veya davet linkiyle bir hatme katılabilirsiniz.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {myKhatms.map((khatm) => {
                const percent = Math.round((khatm.completed_count / 30) * 100);
                return (
                  <article
                    key={khatm.share_code}
                    className="flex flex-col justify-between rounded-[24px] border border-pine/15 bg-white p-5 shadow-[0_10px_28px_rgba(14,21,14,0.03)] transition-colors hover:border-pine/40"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-sage-card px-2.5 py-0.5 text-xs font-bold text-pine tabular-nums">
                          {khatm.completed_count} / 30 Cüz
                        </span>
                        {khatm.is_owner && (
                          <span className="rounded-full bg-lime-brand/65 px-2.5 py-0.5 text-[11px] font-bold text-pine">
                            Düzenleyen
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 font-display text-lg leading-snug font-bold text-ink">
                        <a
                          href={`/hatim/${encodeURIComponent(khatm.share_code)}`}
                          className="transition-colors hover:text-pine"
                        >
                          {khatm.title}
                        </a>
                      </h3>

                      <p className="mt-1 text-xs text-[#4A534C]">
                        Düzenleyen: <span className="font-semibold text-ink">{khatm.created_by_name}</span>
                      </p>

                      {khatm.memorial_code && khatm.memorial_name && (
                        <a
                          href={`/anilar/${encodeURIComponent(khatm.memorial_code)}`}
                          className="mt-2 inline-flex items-center gap-1 rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-pine hover:bg-sage-card/65"
                        >
                          <Heart className="size-3" aria-hidden="true" />
                          {khatm.memorial_name} Anı Sayfası
                        </a>
                      )}

                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#4A534C]">
                          <span>{khatm.claimed_count} cüz üstlenildi</span>
                          <span className="text-pine tabular-nums">%{percent}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#ECEEE6]">
                          <div
                            className="h-full rounded-full bg-pine transition-[width] duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>

                      {khatm.my_juz_numbers.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[#4A534C]">Cüzlerim:</span>
                          {khatm.my_juz_numbers.map((item) => (
                            <a
                              key={item.juz_number}
                              href={`/hatim/${encodeURIComponent(khatm.share_code)}/cuz/${item.juz_number}`}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                                item.completed
                                  ? 'bg-sage-card text-pine'
                                  : 'bg-canvas text-ink hover:bg-pine hover:text-lime-brand'
                              }`}
                            >
                              {item.juz_number}. Cüz
                              {item.completed && <Check className="size-3" aria-hidden="true" />}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-black/8">
                      <a
                        href={`/hatim/${encodeURIComponent(khatm.share_code)}`}
                        className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                      >
                        Hatmi Aç
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 30 Cüz Free Reading Grid */}
      <section aria-labelledby="juz-reading-heading" className="mt-14">
        <div className="rounded-[28px] bg-[#E8DCC6]/50 px-6 py-9 sm:px-8 sm:py-11">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold tracking-wide text-pine uppercase">Kur’an-ı Kerim Okuyucu</p>
              <h2 id="juz-reading-heading" className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[32px]">
                30 Cüz Okuma Listesi
              </h2>
              <p className="mt-1.5 text-sm text-[#333B35]">
                Üyelik gerekmeden dilediğiniz cüzü Arapça metni ve sesli tilavetiyle okuyabilirsiniz.
              </p>
            </div>
            <span className="self-start rounded-full bg-white/85 px-4 py-1.5 font-display text-xs font-bold text-pine sm:self-auto">
              30 Cüz · Sesli Tilavet
            </span>
          </div>

          {juzLoading ? (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 10 }, (_, idx) => (
                <div key={idx} className="h-28 animate-pulse rounded-2xl bg-white/75" />
              ))}
            </div>
          ) : juzError ? (
            <p role="alert" className="mt-6 rounded-2xl bg-white p-5 text-center text-sm font-semibold text-[#8B1E1F]">
              {juzError}
            </p>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {juzList.map((juz) => (
                <a
                  key={juz.juz_number}
                  href={`/hatim/cuz/${juz.juz_number}`}
                  className="group flex flex-col justify-between rounded-[20px] border border-pine/12 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-pine/45 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-8 items-center justify-center rounded-full bg-sage-card font-display text-xs font-bold text-pine tabular-nums">
                        {juz.juz_number}
                      </span>
                      <BookOpen className="size-4 text-pine/55 transition-colors group-hover:text-pine" aria-hidden="true" />
                    </div>
                    <h3 className="mt-2.5 font-display text-base font-bold text-ink">
                      {juz.juz_number}. Cüz
                    </h3>
                    <p className="mt-0.5 text-xs leading-snug text-[#4A534C]">
                      {formatSurahRange(juz)}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-black/6 pt-2.5 text-[11px] font-semibold text-pine">
                    <span className="tabular-nums">{juz.verse_count} âyet</span>
                    <span className="inline-flex items-center gap-1">
                      Oku <ArrowRight className="size-3" aria-hidden="true" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    </section>
  );
}
