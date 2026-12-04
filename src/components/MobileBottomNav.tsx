import { BookHeart, Compass, Home, QrCode, User } from 'lucide-react';
import { buildAuthHref, getCurrentReturnPath } from '../lib/auth';

export function MobileBottomNav({
  pathname,
  signedIn,
  authLoading = false,
}: {
  pathname: string;
  signedIn: boolean;
  authLoading?: boolean;
}) {
  const returnPath = signedIn ? null : getCurrentReturnPath();
  const accountHref = signedIn || authLoading ? '/hesabim' : buildAuthHref('/giris', returnPath);

  const items = [
    {
      id: 'home',
      label: 'Ana Sayfa',
      href: '/',
      icon: Home,
      active: pathname === '/',
      isCenterAction: false,
    },
    {
      id: 'charities',
      label: 'Hayırlar',
      href: '/hayir',
      icon: Compass,
      active: pathname === '/hayir' || (pathname.startsWith('/hayir/') && pathname !== '/hayir/olustur'),
      isCenterAction: false,
    },
    {
      id: 'qr',
      label: 'QR Okut',
      href: '/qr',
      icon: QrCode,
      active: pathname === '/qr',
      isCenterAction: true,
    },
    {
      id: 'memorials',
      label: 'Anılar',
      href: '/anilar',
      icon: BookHeart,
      active: pathname === '/anilar' || pathname.startsWith('/anilar/'),
      isCenterAction: false,
    },
    {
      id: 'account',
      label: signedIn ? 'Hesabım' : authLoading ? 'Hesap' : 'Giriş',
      href: accountHref,
      icon: User,
      active:
        pathname === '/hesabim'
        || pathname === '/hesap'
        || pathname === '/giris'
        || pathname === '/kayit'
        || pathname === '/bildirimler',
      isCenterAction: false,
    },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-canvas/95 via-canvas/55 to-transparent px-3 pt-4 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:hidden">
      <nav
        aria-label="Mobil alt menü"
        className="pointer-events-auto mx-auto max-w-[440px] rounded-[26px] border border-pine/12 bg-white/90 p-1.5 shadow-[0_12px_32px_rgba(0,71,60,0.14),0_2px_6px_rgba(14,21,14,0.06)] ring-1 ring-white/80 backdrop-blur-xl"
      >
        <div className="grid grid-cols-5 gap-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.id}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={`group relative flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-1 rounded-[20px] px-1 py-1.5 text-center transition-all duration-200 ease-out active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                  item.active
                    ? 'bg-pine text-canvas shadow-[0_6px_16px_rgba(0,71,60,0.28)]'
                    : 'text-[#526057] hover:bg-sage-card/45 hover:text-pine'
                }`}
              >
                <span
                  className={
                    item.active
                      ? 'inline-flex h-7 w-7 items-center justify-center text-lime-brand'
                      : item.isCenterAction
                        ? 'inline-flex h-7 w-9 items-center justify-center rounded-xl border border-pine/12 bg-[#f1f5ee] text-[#3B4A41] transition-colors duration-200 group-hover:border-pine/25 group-hover:bg-sage-card/70 group-hover:text-pine'
                        : 'inline-flex h-7 w-7 items-center justify-center text-[#526057] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:text-pine'
                  }
                >
                  <Icon
                    className={item.isCenterAction ? 'size-[18px]' : 'size-[19px]'}
                    strokeWidth={item.active ? 2.25 : 1.9}
                    aria-hidden="true"
                  />
                </span>
                <span
                  className={`max-w-full truncate font-display text-[10.5px] leading-none tracking-[-0.01em] ${
                    item.active
                      ? 'font-semibold text-canvas'
                      : 'font-medium text-[#526057] group-hover:text-pine'
                  }`}
                >
                  {item.label}
                </span>
              </a>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
