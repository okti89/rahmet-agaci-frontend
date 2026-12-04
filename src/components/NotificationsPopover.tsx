import * as Popover from '@radix-ui/react-popover';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  Clock,
  HeartHandshake,
  Loader2,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  NOTIFICATIONS_UPDATED_EVENT,
  emitNotificationsUpdated,
  fetchNotificationsPage,
  fetchUnreadNotificationsCount,
  formatNotificationRelativeTime,
  markNotificationRead,
  parseAccountApiError,
  resolveNotificationHref,
  type AccountNotification,
} from '../lib/account';
import { navigateTo } from '../lib/navigation';

function PopoverNotificationIcon({ type }: { type: string }) {
  if (type.startsWith('charity-')) return <HeartHandshake className="size-4" aria-hidden="true" />;
  if (type === 'guestbook-entry') return <MessageSquare className="size-4" aria-hidden="true" />;
  if (type === 'prayer-received') return <Sparkles className="size-4" aria-hidden="true" />;
  if (type === 'memorial-anniversary') return <Calendar className="size-4" aria-hidden="true" />;
  return <Bell className="size-4" aria-hidden="true" />;
}

export function NotificationsPopover({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<AccountNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let activeController: AbortController | null = null;

    function refreshUnreadCount() {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      fetchUnreadNotificationsCount(controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) setUnreadCount(data.unread_count);
        })
        .catch(() => {
          // Ignore silent badge sync failures in header
        });
    }

    refreshUnreadCount();

    const onSync = () => {
      refreshUnreadCount();
      setReloadTick((n) => n + 1);
    };

    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onSync);
    window.addEventListener('focus', refreshUnreadCount);

    return () => {
      activeController?.abort();
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onSync);
      window.removeEventListener('focus', refreshUnreadCount);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetchNotificationsPage({ status: 'all', page: 1 }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setItems(page.results.slice(0, 6));
        if (typeof page.counts?.unread === 'number') {
          setUnreadCount(page.counts.unread);
        }
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setError(parseAccountApiError(cause, 'Bildirimler yüklenemedi.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [open, reloadTick]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  async function handleItemClick(notif: AccountNotification) {
    const href = resolveNotificationHref(notif);
    if (!notif.is_read) {
      try {
        await markNotificationRead(notif.id);
        setUnreadCount((count) => Math.max(0, count - 1));
        setItems((prev) =>
          prev.map((item) => (item.id === notif.id ? { ...item, is_read: true } : item)),
        );
        emitNotificationsUpdated();
      } catch {
        // Proceed with navigation even if read state update fails
      }
    }
    if (href) {
      setOpen(false);
      navigateTo(href);
    }
  }

  const isTriggerActive = open || pathname === '/bildirimler';
  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={unreadCount > 0 ? `Bildirimler (${unreadCount} okunmamış)` : 'Bildirimler'}
          className={`relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine sm:size-11 ${
            isTriggerActive
              ? 'border-pine/30 bg-sage-card text-pine ring-2 ring-pine/30'
              : 'border-pine/20 bg-white text-pine hover:bg-sage-card'
          }`}
        >
          <Bell className="size-[18px]" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-pine px-1 font-display text-[11px] font-extrabold text-lime-brand tabular-nums shadow-xs">
              {badgeLabel}
            </span>
          )}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="z-50 w-[min(380px,calc(100vw-24px))] overflow-hidden rounded-[24px] border border-pine/15 bg-white shadow-[0_20px_50px_rgba(14,21,14,0.16)] focus:outline-none"
        >
          <div className="bg-pine px-4 py-3.5 text-white">
            <span className="font-display text-sm font-bold">Bildirimler</span>
          </div>

          <div className="max-h-[360px] divide-y divide-black/6 overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-4 py-10 text-xs font-medium text-[#4A534C]">
                <Loader2 className="size-4 animate-spin text-pine" aria-hidden="true" />
                Bildirimler yükleniyor…
              </div>
            ) : error ? (
              <div className="px-4 py-8 text-center">
                <p role="alert" className="text-xs font-semibold text-[#8B1E1F]">{error}</p>
                <button
                  type="button"
                  onClick={() => setReloadTick((n) => n + 1)}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-pine px-3.5 py-1.5 font-display text-xs font-bold text-lime-brand"
                >
                  <RefreshCw className="size-3" aria-hidden="true" />
                  Tekrar Dene
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="mx-auto size-7 text-pine/55" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-[#4A534C]">Henüz bildiriminiz bulunmuyor.</p>
              </div>
            ) : (
              items.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => void handleItemClick(notif)}
                  className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-canvas ${
                    notif.is_read ? 'bg-white' : 'bg-sage-card/35'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${
                      notif.is_read ? 'bg-[#ECEEE6] text-pine' : 'bg-pine text-lime-brand'
                    }`}
                  >
                    <PopoverNotificationIcon type={notif.notification_type} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-[13px] font-bold text-ink">
                        {notif.title}
                      </span>
                      {!notif.is_read && (
                        <span aria-label="Okunmamış" className="size-2 shrink-0 rounded-full bg-pine" />
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#2F3631]">
                      {notif.message}
                    </p>
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#4A534C]">
                      <Clock className="size-3" aria-hidden="true" />
                      {formatNotificationRelativeTime(notif.created_at)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-black/8 bg-canvas p-3">
            <a
              href="/bildirimler"
              onClick={() => setOpen(false)}
              className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
            >
              <span>Hepsini Gör</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
