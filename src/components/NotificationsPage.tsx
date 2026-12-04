import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calendar,
  Check,
  CheckCheck,
  Clock,
  HeartHandshake,
  Loader2,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  NOTIFICATIONS_PAGE_SIZE,
  NOTIFICATIONS_UPDATED_EVENT,
  emitNotificationsUpdated,
  fetchNotificationsPage,
  formatNotificationRelativeTime,
  markAllNotificationsRead,
  markNotificationRead,
  parseAccountApiError,
  resolveNotificationHref,
  type AccountNotification,
  type NotificationFilter,
} from '../lib/account';
import { buildAuthHref, type Profile } from '../lib/auth';

const filterTabs: { id: NotificationFilter; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'unread', label: 'Okunmamış' },
  { id: 'read', label: 'Okunanlar' },
];

const fullDateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Istanbul',
});

function readInitialSearchState(): { filter: NotificationFilter; page: number } {
  if (typeof window === 'undefined') return { filter: 'all', page: 1 };
  const params = new URLSearchParams(window.location.search);
  const rawStatus = params.get('status');
  const filter: NotificationFilter = rawStatus === 'unread' || rawStatus === 'read' ? rawStatus : 'all';
  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  return { filter, page };
}

function buildPaginationItems(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const items: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) items.push('ellipsis');
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < totalPages - 1) items.push('ellipsis');
  items.push(totalPages);
  return items;
}

function NotificationTypeIcon({ type }: { type: string }) {
  if (type.startsWith('charity-')) return <HeartHandshake className="size-5" aria-hidden="true" />;
  if (type === 'guestbook-entry') return <MessageSquare className="size-5" aria-hidden="true" />;
  if (type === 'prayer-received') return <Sparkles className="size-5" aria-hidden="true" />;
  if (type === 'memorial-anniversary') return <Calendar className="size-5" aria-hidden="true" />;
  return <Bell className="size-5" aria-hidden="true" />;
}

function NotificationsLoadingState() {
  return (
    <section className="mx-auto w-full max-w-[1120px] px-6 py-10 sm:px-10 lg:px-14">
      <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-[28px] border border-pine/15 bg-white px-6 py-14 text-center shadow-[0_12px_36px_rgba(14,21,14,0.03)]">
        <Loader2 className="size-7 animate-spin text-pine" aria-hidden="true" />
        <p role="status" className="font-display text-base font-semibold text-ink">
          Bildirimleriniz yükleniyor…
        </p>
      </div>
    </section>
  );
}

function NotificationsGuestGate() {
  return (
    <section className="mx-auto w-full max-w-[1120px] px-6 py-8 sm:px-10 lg:px-14 lg:py-12">
      <a
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Ana Sayfaya Dön
      </a>

      <div className="mt-5 grid overflow-hidden rounded-[28px] border border-pine/15 bg-white shadow-[0_14px_40px_rgba(14,21,14,0.04)] lg:grid-cols-[1.15fr_0.85fr]">
        <div className="bg-pine p-8 text-white sm:p-12">
          <h1 className="font-display text-3xl leading-[1.12] font-bold tracking-[-0.02em] text-balance sm:text-4xl">
            Bildirimlerinizi görmek için giriş yapın
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/85">
            Başlattığınız hayırların gerçekleşme durumlarını, anı sayfalarınıza bırakılan dua ve mesajları anlık olarak takip edin.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a
              href={buildAuthHref('/giris', '/bildirimler')}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-lime-brand px-7 py-3 font-display text-[15px] font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand"
            >
              Giriş Yap
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
            <a
              href={buildAuthHref('/kayit', '/bildirimler')}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 font-display text-[15px] font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Ücretsiz Hesap Oluştur
            </a>
          </div>
        </div>

        <div className="flex flex-col justify-center gap-3.5 bg-sage-card p-8 sm:p-10">
          <h2 className="font-display text-lg font-bold text-ink">Hangi bildirimleri alırsınız?</h2>
          <ul className="space-y-3 text-sm text-[#2F3631]">
            <li className="flex items-start gap-3 rounded-2xl bg-white/80 p-3.5">
              <HeartHandshake className="mt-0.5 size-5 shrink-0 text-pine" aria-hidden="true" />
              <span>Hayır talebinizin planlanması ve fotoğraf kanıtıyla tamamlanması</span>
            </li>
            <li className="flex items-start gap-3 rounded-2xl bg-white/80 p-3.5">
              <Sparkles className="mt-0.5 size-5 shrink-0 text-pine" aria-hidden="true" />
              <span>Anı sayfalarınıza okunan Fâtiha ve dualar</span>
            </li>
            <li className="flex items-start gap-3 rounded-2xl bg-white/80 p-3.5">
              <MessageSquare className="mt-0.5 size-5 shrink-0 text-pine" aria-hidden="true" />
              <span>Anı defterinize bırakılan yeni taziye ve hatıra notları</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function NotificationsContent() {
  const initial = readInitialSearchState();
  const listTopRef = useRef<HTMLDivElement>(null);

  const [filter, setFilter] = useState<NotificationFilter>(initial.filter);
  const [page, setPage] = useState<number>(initial.page);
  const [items, setItems] = useState<AccountNotification[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [counts, setCounts] = useState<Record<NotificationFilter, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filter !== 'all') params.set('status', filter);
    if (page > 1) params.set('page', String(page));
    const qs = params.toString();
    const targetUrl = qs ? `/bildirimler?${qs}` : '/bildirimler';
    window.history.replaceState(null, '', targetUrl);
  }, [filter, page]);

  useEffect(() => {
    const onUpdated = () => setReloadTick((n) => n + 1);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetchNotificationsPage({ status: filter, page }, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setItems(data.results);
        setTotalCount(data.count);
        if (data.counts) setCounts(data.counts);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setError(parseAccountApiError(cause, 'Bildirimler yüklenemedi.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [filter, page, reloadTick]);

  const totalPages = Math.max(1, Math.ceil(totalCount / NOTIFICATIONS_PAGE_SIZE));
  const unreadCount = counts?.unread ?? 0;
  const startIndex = totalCount === 0 ? 0 : (page - 1) * NOTIFICATIONS_PAGE_SIZE + 1;
  const endIndex = totalCount === 0 ? 0 : Math.min(totalCount, (page - 1) * NOTIFICATIONS_PAGE_SIZE + items.length);

  function handleFilterChange(nextFilter: NotificationFilter) {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    setPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleMarkRead(notif: AccountNotification) {
    if (notif.is_read || markingId !== null) return;
    setActionError('');
    setMarkingId(notif.id);
    try {
      await markNotificationRead(notif.id);
      setReloadTick((n) => n + 1);
      emitNotificationsUpdated();
    } catch (cause) {
      setActionError(parseAccountApiError(cause, 'Bildirim okundu işaretlenemedi.'));
    } finally {
      setMarkingId(null);
    }
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setActionError('');
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setReloadTick((n) => n + 1);
      emitNotificationsUpdated();
    } catch (cause) {
      setActionError(parseAccountApiError(cause, 'Bildirimler okundu işaretlenemedi.'));
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleInspect(notif: AccountNotification) {
    const href = resolveNotificationHref(notif);
    if (!notif.is_read) {
      try {
        await markNotificationRead(notif.id);
        emitNotificationsUpdated();
      } catch {
        // Proceed with navigation even if read state update fails
      }
    }
    if (href) {
      window.location.assign(href);
    }
  }

  return (
    <section className="mx-auto w-full max-w-[1120px] px-6 py-4 pb-12 sm:px-10 lg:px-14">
      {/* Pine Editorial Hero */}
      <div className="rounded-[28px] bg-pine p-6 text-white shadow-[0_18px_48px_rgba(0,71,60,0.16)] sm:p-8 lg:p-10">
        <a
          href="/hesabim"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-lime-brand underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Hesabıma Dön
        </a>

        <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
              Bildirimler
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 sm:text-[15px]">
              Hayır taleplerinizdeki gelişmeleri, anı sayfalarınıza eklenen duaları ve anma hatırlatmalarını buradan takip edebilirsiniz.
            </p>

            {counts && (
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-white/12 px-3 py-1.5 tabular-nums">
                  {counts.all} Toplam
                </span>
                <span
                  className={`rounded-full px-3 py-1.5 tabular-nums ${
                    unreadCount > 0 ? 'bg-lime-brand font-bold text-pine' : 'bg-white/12 text-white'
                  }`}
                >
                  {counts.unread} Okunmamış
                </span>
                <span className="rounded-full bg-white/12 px-3 py-1.5 tabular-nums">
                  {counts.read} Okunan
                </span>
              </div>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-lime-brand px-5 py-2.5 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338] disabled:opacity-60"
            >
              <CheckCheck className="size-4" aria-hidden="true" />
              {markingAll ? 'İşaretleniyor…' : 'Tümünü Okundu İşaretle'}
            </button>
          )}
        </div>
      </div>

      {/* Filter & Range Bar */}
      <div
        ref={listTopRef}
        className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-pine/15 bg-white p-4 shadow-[0_6px_20px_rgba(14,21,14,0.03)]"
      >
        <div className="flex flex-wrap gap-2" role="group" aria-label="Bildirim filtresi">
          {filterTabs.map((tab) => {
            const selected = filter === tab.id;
            const count = counts?.[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={selected}
                onClick={() => handleFilterChange(tab.id)}
                className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-xs font-bold transition-colors ${
                  selected
                    ? 'bg-pine text-lime-brand'
                    : 'bg-canvas text-ink hover:bg-sage-card hover:text-pine'
                }`}
              >
                <span>{tab.label}</span>
                {typeof count === 'number' && (
                  <span className="tabular-nums opacity-85">({count})</span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-xs font-semibold text-[#4A534C] tabular-nums">
          {totalCount > 0 ? `${startIndex} – ${endIndex} / ${totalCount} bildirim` : '0 bildirim'}
        </p>
      </div>

      {actionError && (
        <p role="alert" className="mt-4 rounded-xl bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
          {actionError}
        </p>
      )}

      {/* List */}
      <div className="mt-5 space-y-3">
        {loading ? (
          <div className="flex min-h-[240px] items-center justify-center gap-2.5 rounded-[24px] border border-pine/15 bg-white p-8 text-sm font-medium text-[#4A534C]">
            <Loader2 className="size-5 animate-spin text-pine" aria-hidden="true" />
            Bildirimler yükleniyor…
          </div>
        ) : error ? (
          <div className="rounded-[24px] border border-red-200 bg-white p-8 text-center">
            <p role="alert" className="text-sm font-semibold text-[#8B1E1F]">{error}</p>
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Tekrar Dene
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-[24px] border border-pine/15 bg-white px-6 py-14 text-center">
            <Bell className="mx-auto size-10 text-pine/60" aria-hidden="true" />
            <h2 className="mt-3 font-display text-xl font-bold text-ink">
              {filter === 'unread'
                ? 'Okunmamış bildiriminiz yok'
                : filter === 'read'
                  ? 'Henüz okunmuş bildiriminiz yok'
                  : 'Henüz bildiriminiz bulunmuyor'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4A534C]">
              Yeni bir hayır talebi oluşturduğunuzda veya anı sayfanıza dua gönderildiğinde burada görünecek.
            </p>
            {filter !== 'all' && (
              <button
                type="button"
                onClick={() => handleFilterChange('all')}
                className="mt-5 inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/25 bg-canvas px-5 py-2 font-display text-xs font-bold text-pine hover:bg-sage-card"
              >
                Tüm Bildirimleri Göster
              </button>
            )}
          </div>
        ) : (
          items.map((notif) => {
            const href = resolveNotificationHref(notif);
            const createdDate = new Date(notif.created_at);
            const fullDate = Number.isNaN(createdDate.getTime()) ? '' : fullDateFormat.format(createdDate);

            return (
              <article
                key={notif.id}
                className={`rounded-[22px] border p-4 transition-colors sm:p-5 ${
                  notif.is_read
                    ? 'border-black/10 bg-white'
                    : 'border-pine/30 bg-sage-card/40'
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <span
                      className={`mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-2xl ${
                        notif.is_read ? 'bg-[#ECEEE6] text-pine' : 'bg-pine text-lime-brand'
                      }`}
                    >
                      <NotificationTypeIcon type={notif.notification_type} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!notif.is_read && (
                          <span aria-label="Okunmamış" className="size-2.5 shrink-0 rounded-full bg-pine" />
                        )}
                        <h2 className="font-display text-base font-bold text-ink sm:text-[17px]">
                          {notif.title}
                        </h2>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-[#2F3631]">{notif.message}</p>
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#4A534C]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" aria-hidden="true" />
                          {formatNotificationRelativeTime(notif.created_at)}
                        </span>
                        {fullDate && <span>· {fullDate}</span>}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:self-center">
                    {href && (
                      <button
                        type="button"
                        onClick={() => void handleInspect(notif)}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-pine px-4 py-1.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                      >
                        İncele
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {!notif.is_read && (
                      <button
                        type="button"
                        disabled={markingId === notif.id}
                        onClick={() => void handleMarkRead(notif)}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-pine/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-pine transition-colors hover:bg-canvas disabled:opacity-60"
                      >
                        <Check className="size-3.5" aria-hidden="true" />
                        Okundu
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* 20-per-page Numbered Pagination */}
      {totalPages > 1 && (
        <nav
          aria-label="Bildirim sayfalandırma"
          className="mt-8 flex flex-wrap items-center justify-center gap-2"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => handlePageChange(page - 1)}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/20 bg-white px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Önceki
          </button>

          {buildPaginationItems(page, totalPages).map((entry, index) =>
            entry === 'ellipsis' ? (
              <span key={`ellipsis-${index}`} className="px-1.5 text-sm font-semibold text-[#4A534C]">
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                aria-current={entry === page ? 'page' : undefined}
                onClick={() => handlePageChange(entry)}
                className={`inline-flex size-10 cursor-pointer items-center justify-center rounded-full font-display text-xs font-bold tabular-nums transition-colors ${
                  entry === page
                    ? 'bg-pine text-lime-brand'
                    : 'border border-pine/20 bg-white text-ink hover:bg-sage-card hover:text-pine'
                }`}
              >
                {entry}
              </button>
            ),
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => handlePageChange(page + 1)}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/20 bg-white px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card disabled:cursor-not-allowed disabled:opacity-45"
          >
            Sonraki
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </nav>
      )}
    </section>
  );
}

export function NotificationsPage({ user }: { user: Profile | null | undefined }) {
  if (user === undefined) return <NotificationsLoadingState />;
  if (user === null) return <NotificationsGuestGate />;
  return <NotificationsContent key={user.id ?? user.email} />;
}
