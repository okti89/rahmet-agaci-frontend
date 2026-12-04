import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import type { AuthMode } from './components/AuthPage';
import { CharityShowcase } from './components/CharityShowcase';
import { HeroBanner } from './components/HeroBanner';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Navbar, pageTitle } from './components/Navbar';
import { NotFoundView, RouteErrorBoundary } from './components/RouteRecovery';
import { SiteFooter } from './components/SiteFooter';
import { VefaSection } from './components/VefaSection';
import { fetchProfile, readCachedProfile, writeCachedProfile, type Profile } from './lib/auth';
import { formatDocumentTitle } from './lib/document-title';
import { NAVIGATE_EVENT, installSpaLinkInterceptor } from './lib/navigation';
import { flushPendingToast } from './lib/toast';
import './index.css';

const AccountPage = lazy(() => import('./components/AccountPage').then((m) => ({ default: m.AccountPage })));
const AuthPage = lazy(() => import('./components/AuthPage').then((m) => ({ default: m.AuthPage })));
const CharityDetailPage = lazy(() => import('./components/CharityDetailPage').then((m) => ({ default: m.CharityDetailPage })));
const CharityPlannerPage = lazy(() => import('./components/CharityPlannerPage').then((m) => ({ default: m.CharityPlannerPage })));
const GuideDetailPage = lazy(() => import('./components/GuideDetailPage').then((m) => ({ default: m.GuideDetailPage })));
const GuidesPage = lazy(() => import('./components/GuidesPage').then((m) => ({ default: m.GuidesPage })));
const JuzReaderPage = lazy(() => import('./components/JuzReaderPage').then((m) => ({ default: m.JuzReaderPage })));
const KhatmDetailPage = lazy(() => import('./components/KhatmDetailPage').then((m) => ({ default: m.KhatmDetailPage })));
const KhatmsPage = lazy(() => import('./components/KhatmsPage').then((m) => ({ default: m.KhatmsPage })));
const MemorialDetailPage = lazy(() => import('./components/MemorialDetailPage').then((m) => ({ default: m.MemorialDetailPage })));
const MemorialsPage = lazy(() => import('./components/MemorialsPage').then((m) => ({ default: m.MemorialsPage })));
const NearbyCharitiesPage = lazy(() => import('./components/NearbyCharitiesPage').then((m) => ({ default: m.NearbyCharitiesPage })));
const NotificationsPage = lazy(() => import('./components/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const OccasionsPage = lazy(() => import('./components/OccasionsPage').then((m) => ({ default: m.OccasionsPage })));
const PrayerDetailPage = lazy(() => import('./components/PrayerDetailPage').then((m) => ({ default: m.PrayerDetailPage })));
const PrayersPage = lazy(() => import('./components/PrayersPage').then((m) => ({ default: m.PrayersPage })));
const QrScannerPage = lazy(() => import('./components/QrScannerPage').then((m) => ({ default: m.QrScannerPage })));
const SuperuserDashboardPage = lazy(() => import('./components/SuperuserDashboardPage').then((m) => ({ default: m.SuperuserDashboardPage })));

function PageRouteFallback() {
  return (
    <div
      role="status"
      aria-label="Sayfa yükleniyor"
      className="mx-auto max-w-[1160px] px-4 py-10 sm:px-8 lg:px-12"
    >
      <div className="space-y-4">
        <div className="h-7 w-40 animate-pulse rounded-full bg-sage-card/55" />
        <div className="h-10 w-72 max-w-full animate-pulse rounded-2xl bg-sage-card/45" />
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="h-56 animate-pulse rounded-3xl bg-sage-card/35" />
          <div className="h-56 animate-pulse rounded-3xl bg-sage-card/35" />
        </div>
      </div>
    </div>
  );
}

const authRoutes = new Map<string, AuthMode>([
  ['/giris', 'login'],
  ['/kayit', 'signup'],
  ['/account/signup', 'signup'],
  ['/parola-sifirlama', 'password/request'],
  ['/account/password/reset', 'password/request'],
  ['/account/provider/callback', 'google-callback'],
]);

function getAuthRoute(pathname: string): { mode: AuthMode; resetKey?: string } | undefined {
  const mode = authRoutes.get(pathname);
  if (mode) return { mode };

  const match = pathname.match(/^\/account\/(password\/reset\/key|verify-email)\/([^/]+)$/);
  if (!match) return;

  const keyMode = match[1] === 'verify-email' ? 'email/verify' : 'password/reset';
  try {
    return { mode: keyMode, resetKey: decodeURIComponent(match[2]) };
  } catch {
    return { mode: keyMode, resetKey: '' };
  }
}

function getCharityCode(pathname: string): string | null {
  const match = pathname.match(/^\/hayir\/([^/]+)$/);
  if (!match || match[1] === 'olustur') return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function getMemorialCode(pathname: string): string | null {
  const match = pathname.match(/^\/anilar\/([^/]+)$/);
  if (!match || match[1] === 'olustur') return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function getGuideSlug(pathname: string): string | null {
  const match = pathname.match(/^\/rehber\/([^/]+)$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function getPrayerSlug(pathname: string): string | null {
  const match = pathname.match(/^\/dualar\/([^/]+)$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

type HatimRoute =
  | { kind: 'index' }
  | { kind: 'juz'; juzNumber: number }
  | { kind: 'detail'; shareCode: string }
  | { kind: 'khatm-juz'; shareCode: string; juzNumber: number };

function getHatimRoute(pathname: string): HatimRoute | null {
  if (pathname === '/hatim') return { kind: 'index' };

  const freeJuz = pathname.match(/^\/hatim\/cuz\/(\d+)$/);
  if (freeJuz) {
    const juzNumber = Number.parseInt(freeJuz[1], 10);
    if (juzNumber >= 1 && juzNumber <= 30) return { kind: 'juz', juzNumber };
    return null;
  }

  const khatmJuz = pathname.match(/^\/hatim\/([^/]+)\/cuz\/(\d+)$/);
  if (khatmJuz && khatmJuz[1] !== 'cuz') {
    const juzNumber = Number.parseInt(khatmJuz[2], 10);
    if (juzNumber >= 1 && juzNumber <= 30) {
      try {
        return { kind: 'khatm-juz', shareCode: decodeURIComponent(khatmJuz[1]), juzNumber };
      } catch {
        return null;
      }
    }
    return null;
  }

  const detail = pathname.match(/^\/hatim\/([^/]+)$/);
  if (detail && detail[1] !== 'cuz') {
    try {
      return { kind: 'detail', shareCode: decodeURIComponent(detail[1]) };
    } catch {
      return null;
    }
  }

  return null;
}

function readBrowserLocation() {
  return {
    pathname: window.location.pathname.replace(/\/+$/, '') || '/',
    search: window.location.search,
  };
}

function App() {
  const [location, setLocation] = useState(readBrowserLocation);
  const { pathname, search } = location;
  const authRoute = getAuthRoute(pathname);
  const charityCode = getCharityCode(pathname);
  const memorialCode = getMemorialCode(pathname);
  const guideSlug = getGuideSlug(pathname);
  const prayerSlug = getPrayerSlug(pathname);
  const hatimRoute = getHatimRoute(pathname);
  const [user, setUser] = useState<Profile | null | undefined>(() => readCachedProfile());

  function handleUserChange(nextUser: Profile | null) {
    writeCachedProfile(nextUser);
    setUser(nextUser);
  }

  useEffect(() => {
    const syncLocation = () => setLocation(readBrowserLocation());
    const uninstallInterceptor = installSpaLinkInterceptor();
    window.addEventListener('popstate', syncLocation);
    window.addEventListener(NAVIGATE_EVENT, syncLocation);
    return () => {
      uninstallInterceptor();
      window.removeEventListener('popstate', syncLocation);
      window.removeEventListener(NAVIGATE_EVENT, syncLocation);
    };
  }, []);

  useEffect(() => {
    document.title = formatDocumentTitle(pageTitle(pathname));
  }, [pathname]);

  useEffect(() => {
    flushPendingToast();
  }, [pathname, search]);

  useEffect(() => {
    const controller = new AbortController();
    fetchProfile(controller.signal).then(
      (profile) => { if (!controller.signal.aborted) setUser(profile); },
      () => { if (!controller.signal.aborted) setUser(null); },
    );
    return () => controller.abort();
  }, []);

  return (
    <>
      <Navbar
        pathname={pathname}
        signedIn={Boolean(user)}
        isSuperuser={Boolean(user?.is_superuser)}
        authLoading={user === undefined}
      />
      <main>
        {pathname === '/' ? (
          <>
            <HeroBanner />
            <CharityShowcase />
            <VefaSection />
          </>
        ) : (
          <RouteErrorBoundary key={`${pathname}${search}`}>
            <Suspense fallback={<PageRouteFallback />}>
              {authRoute ? <AuthPage {...authRoute} user={user} onUserChange={handleUserChange} />
                : pathname === '/hesabim' || pathname === '/hesap' ? <AccountPage user={user} onUserChange={handleUserChange} />
                : pathname === '/bildirimler' ? <NotificationsPage user={user} />
                : pathname === '/yonetim' ? <SuperuserDashboardPage user={user} />
                : pathname === '/hayir/olustur' ? <CharityPlannerPage user={user} />
                : pathname === '/hayir' ? <NearbyCharitiesPage />
                : charityCode ? <CharityDetailPage code={charityCode} user={user} />
                : pathname === '/anilar' ? <MemorialsPage user={user} />
                : pathname === '/anilar/olustur' ? <MemorialsPage user={user} initialCreateOpen />
                : memorialCode ? <MemorialDetailPage code={memorialCode} user={user} />
                : pathname === '/rehber' ? <GuidesPage />
                : guideSlug ? <GuideDetailPage slug={guideSlug} />
                : pathname === '/dualar' ? <PrayersPage />
                : prayerSlug ? <PrayerDetailPage slug={prayerSlug} />
                : pathname === '/vesileler' ? <OccasionsPage />
                : pathname === '/qr' ? <QrScannerPage />
                : hatimRoute?.kind === 'index' ? <KhatmsPage user={user} />
                : hatimRoute?.kind === 'detail' ? <KhatmDetailPage shareCode={hatimRoute.shareCode} user={user} />
                : hatimRoute?.kind === 'juz' ? <JuzReaderPage juzNumber={hatimRoute.juzNumber} user={user} />
                : hatimRoute?.kind === 'khatm-juz' ? (
                  <JuzReaderPage
                    juzNumber={hatimRoute.juzNumber}
                    shareCode={hatimRoute.shareCode}
                    user={user}
                  />
                )
                : (
                  <NotFoundView pathname={pathname} />
                )}
            </Suspense>
          </RouteErrorBoundary>
        )}
      </main>
      <SiteFooter signedIn={Boolean(user)} />
      <MobileBottomNav pathname={pathname} signedIn={Boolean(user)} authLoading={user === undefined} />
      <Toaster
        position="top-center"
        richColors
        closeButton
        duration={3800}
        toastOptions={{ className: 'font-sans text-sm' }}
      />
    </>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Uygulama kök öğesi bulunamadı.');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
