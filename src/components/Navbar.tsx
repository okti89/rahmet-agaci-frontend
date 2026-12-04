import { Fragment, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Menu, X } from 'lucide-react';
import { buildAuthHref, getCurrentReturnPath } from '../lib/auth';
import { navigateTo } from '../lib/navigation';
import { NotificationsPopover } from './NotificationsPopover';

const navItems = [
  { label: 'Ana Sayfa', href: '/', basePath: '/' },
  { label: 'Yakındaki Hayırlar', href: '/hayir', basePath: '/hayir' },
  { label: 'Anı Sayfaları', href: '/anilar', basePath: '/anilar' },
  { label: 'Ortak Hatim', href: '/hatim', basePath: '/hatim' },
  { label: 'Rehber', href: '/rehber', basePath: '/rehber' },
  { label: 'Giriş Yap', href: '/giris', basePath: '/giris' },
];

const registerItem = { label: 'Kayıt Ol', href: '/kayit', basePath: '/kayit' };
const mobileItems = [...navItems, registerItem];

export function pageTitle(pathname: string) {
  if (pathname === '/') return 'Ana Sayfa';
  if (pathname === '/giris') return 'Giriş Yap';
  if (pathname === '/kayit' || pathname === '/account/signup') return 'Kayıt Ol';
  if (
    pathname === '/parola-sifirlama'
    || pathname === '/account/password/reset'
    || pathname.startsWith('/account/password/reset/key/')
  ) {
    return 'Parola Sıfırlama';
  }
  if (pathname.startsWith('/account/verify-email/')) return 'E-posta Doğrulama';
  if (pathname === '/account/provider/callback') return 'Google ile Giriş';
  if (pathname === '/hesabim' || pathname === '/hesap') return 'Hesabım';
  if (pathname === '/bildirimler') return 'Bildirimler';
  if (pathname === '/yonetim') return 'Yönetim Paneli';
  if (pathname === '/rehber') return 'Rehber';
  if (pathname.startsWith('/rehber/')) return 'Rehber Yazısı';
  if (pathname === '/dualar') return 'Dualar & Tilavet';
  if (pathname.startsWith('/dualar/')) return 'Dua & Tilavet';
  if (pathname === '/vesileler') return 'Özel Günler & Vesileler';
  if (pathname === '/qr') return 'QR Kod Okut';
  if (pathname === '/hatim') return 'Ortak Hatimler';
  const juzMatch = pathname.match(/^\/hatim(?:\/[^/]+)?\/cuz\/(\d+)$/);
  if (juzMatch) return `${juzMatch[1]}. Cüz Okuma`;
  if (pathname.startsWith('/hatim/')) return 'Ortak Hatim';
  if (pathname === '/hayir/olustur') return 'Hayrı Planla';
  if (pathname.startsWith('/hayir/')) return 'Hayır Detayı';
  if (pathname === '/anilar/olustur') return 'Anı Sayfası Oluştur';
  if (pathname.startsWith('/anilar/')) return 'Anı Sayfası';
  return mobileItems.find(({ basePath }) => basePath === pathname)?.label ?? 'Sayfa bulunamadı';
}

function isNavActive(pathname: string, basePath: string) {
  if (basePath === '/giris') {
    return pathname === '/giris' || pathname === '/hesabim' || pathname === '/hesap';
  }
  if (basePath === '/hayir') {
    return pathname === '/hayir' || (pathname.startsWith('/hayir/') && pathname !== '/hayir/olustur');
  }
  if (basePath === '/anilar') {
    return pathname === '/anilar' || pathname.startsWith('/anilar/');
  }
  if (basePath === '/hatim') {
    return pathname === '/hatim' || pathname.startsWith('/hatim/');
  }
  if (basePath === '/rehber') {
    return pathname === '/rehber' || pathname.startsWith('/rehber/');
  }
  if (basePath === '/dualar') {
    return pathname === '/dualar' || pathname.startsWith('/dualar/');
  }
  return pathname === basePath;
}

export function Navbar({
  pathname,
  signedIn,
  isSuperuser = false,
  authLoading = false,
}: {
  pathname: string;
  signedIn: boolean;
  isSuperuser?: boolean;
  authLoading?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 16);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const returnPath = signedIn ? null : getCurrentReturnPath();
  const baseNav = signedIn && isSuperuser
    ? [
        ...navItems.slice(0, -1),
        { label: 'Yönetim', href: '/yonetim', basePath: '/yonetim' },
        navItems[navItems.length - 1],
      ]
    : navItems;
  const items = baseNav.map((item) => {
    if (item.basePath !== '/giris') return item;
    if (signedIn) return { ...item, label: 'Hesabım', href: '/hesabim' };
    return { ...item, href: buildAuthHref('/giris', returnPath) };
  });
  const drawerBaseItems = [
    ...items.slice(0, -1),
    { label: 'Dualar & Tilavet', href: '/dualar', basePath: '/dualar' },
  ];
  const resolvedMobileItems = signedIn
    ? [
        ...drawerBaseItems,
        { label: 'Bildirimler', href: '/bildirimler', basePath: '/bildirimler' },
        items[items.length - 1],
      ]
    : authLoading
      ? [...drawerBaseItems, { label: 'Hesap', href: '/hesabim', basePath: '/giris' }]
      : [...drawerBaseItems, items[items.length - 1], { ...registerItem, href: buildAuthHref('/kayit', returnPath) }];

  function openDrawer() {
    const drawer = drawerRef.current;
    if (!drawer || drawer.open) return;
    drawer.showModal();
    setMobileOpen(true);
  }

  async function closeDrawer(destination?: string) {
    const drawer = drawerRef.current;
    if (!drawer?.open || drawer.hasAttribute('data-closing')) return;

    drawer.setAttribute('data-closing', '');
    await Promise.allSettled(drawer.getAnimations().map((animation) => animation.finished));
    drawer.close();
    drawer.removeAttribute('data-closing');

    if (destination && destination !== window.location.href) navigateTo(destination);
  }

  function followMobileLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void closeDrawer(event.currentTarget.href);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    const desktop = window.matchMedia('(min-width: 64rem)');
    const onResize = () => {
      if (desktop.matches) drawerRef.current?.close();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    desktop.addEventListener('change', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll);
      desktop.removeEventListener('change', onResize);
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 motion-reduce:transition-none ${
        scrolled ? 'bg-canvas/92 py-3 shadow-[0_4px_24px_rgba(14,21,14,0.05)] backdrop-blur-md'
          : 'bg-canvas py-5 lg:py-6'
      }`}
    >
      <div className="flex w-full items-center justify-between gap-6 px-6 sm:px-10 lg:px-14">
        <a
          href="/"
          aria-label="Rahmet Ağacı ana sayfa"
          className={`flex shrink-0 flex-col items-center justify-center rounded-full bg-lime-brand text-center text-pine transition-all duration-200 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine motion-reduce:transition-none ${
            scrolled ? 'size-16 sm:size-[70px]' : 'size-[76px] sm:size-[86px]'
          }`}
        >
          <span className="font-display text-[12.5px] leading-[1.08] font-extrabold tracking-[-0.02em] sm:text-sm">RAHMET</span>
          <span className="font-display text-[12.5px] leading-[1.08] font-extrabold tracking-[-0.02em] sm:text-sm">AĞACI</span>
        </a>

        <nav aria-label="Ana gezinme" className="hidden items-center gap-5 lg:flex xl:gap-7">
          {items.map(({ href, basePath, label }) => {
            const isAccountAction = basePath === '/giris';
            return (
              <Fragment key={basePath}>
                {isAccountAction && signedIn && <NotificationsPopover pathname={pathname} />}
                {isAccountAction && authLoading && !signedIn ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex h-10 w-[108px] shrink-0 animate-pulse rounded-full bg-sage-card/75"
                  />
                ) : (
                  <a
                    href={href}
                    aria-current={isNavActive(pathname, basePath) ? 'page' : undefined}
                    className={
                      isAccountAction
                        ? 'inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-lime-brand px-5 py-2 font-display text-[14.5px] font-bold whitespace-nowrap text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine aria-[current=page]:ring-2 aria-[current=page]:ring-pine/30'
                        : 'shrink-0 text-[15.5px] font-medium whitespace-nowrap text-ink underline-offset-8 transition-colors hover:text-pine hover:underline aria-[current=page]:font-semibold aria-[current=page]:text-pine aria-[current=page]:underline aria-[current=page]:decoration-2'
                    }
                  >
                    {label}
                  </a>
                )}
              </Fragment>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 lg:hidden">
          {signedIn && <NotificationsPopover pathname={pathname} />}
          <button
            type="button"
            aria-label="Menüyü aç"
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            onClick={openDrawer}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-pine/15 text-ink hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <dialog
        ref={drawerRef}
        id="mobile-menu"
        aria-label="Mobil menü"
        className="navbar-drawer"
        onClose={() => setMobileOpen(false)}
        onCancel={(event) => {
          event.preventDefault();
          void closeDrawer();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) void closeDrawer();
        }}
      >
        <div className="navbar-drawer-content">
          <button
            type="button"
            aria-label="Menüyü kapat"
            onClick={() => void closeDrawer()}
            className="ml-auto flex size-11 cursor-pointer items-center justify-center rounded-full border border-pine/15 text-ink hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
          <nav aria-label="Mobil gezinme" className="mt-4 flex flex-col gap-1">
            {resolvedMobileItems.map(({ href, basePath, label }) => {
              const isAccountAction = basePath === '/giris';
              return (
                <a
                  key={basePath}
                  href={href}
                  aria-current={isNavActive(pathname, basePath) ? 'page' : undefined}
                  onClick={followMobileLink}
                  className={
                    isAccountAction
                      ? 'mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-lime-brand px-4 py-2.5 font-display text-[15px] font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-pine'
                      : `rounded-xl px-3 py-3 text-left text-[15.5px] font-medium hover:bg-white hover:text-pine focus-visible:outline-2 focus-visible:outline-pine aria-[current=page]:bg-sage-card aria-[current=page]:font-semibold aria-[current=page]:text-pine ${basePath === registerItem.basePath ? 'text-pine' : 'text-ink'}`
                  }
                >
                  {label}
                </a>
              );
            })}
          </nav>
        </div>
      </dialog>
    </header>
  );
}
