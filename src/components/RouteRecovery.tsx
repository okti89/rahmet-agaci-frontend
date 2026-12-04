import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, BookHeart, Compass, Home, RefreshCw } from 'lucide-react';

export function NotFoundView({ pathname }: { pathname: string }) {
  return (
    <section className="mx-auto max-w-[1160px] px-4 py-12 sm:px-8 sm:py-16 lg:px-12">
      <div className="mx-auto max-w-xl rounded-[28px] border border-black/10 bg-white p-7 text-center shadow-xs sm:p-10">
        <span className="inline-flex items-center rounded-full bg-sage-card px-3.5 py-1 font-display text-xs font-bold text-pine">
          404 · Sayfa Bulunamadı
        </span>

        <h1 className="mt-4 font-display text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-3xl">
          Aradığınız sayfa bulunamadı
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[#4A534C]">
          Bağlantı değişmiş veya kaldırılmış olabilir
          {pathname && pathname !== '/' ? ` (${pathname})` : ''}. Aşağıdaki bağlantılardan devam edebilirsiniz.
        </p>

        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          <a
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-sm font-bold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            <Home className="size-4" aria-hidden="true" />
            Ana Sayfaya Dön
          </a>
          <a
            href="/hayir"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-pine/20 bg-canvas px-5 py-2.5 font-display text-sm font-semibold text-pine transition-colors hover:bg-sage-card/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            <Compass className="size-4" aria-hidden="true" />
            Yakındaki Hayırlar
          </a>
          <a
            href="/anilar"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-pine/20 bg-canvas px-5 py-2.5 font-display text-sm font-semibold text-pine transition-colors hover:bg-sage-card/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            <BookHeart className="size-4" aria-hidden="true" />
            Anı Sayfaları
          </a>
        </div>
      </div>
    </section>
  );
}

interface RouteErrorBoundaryState {
  hasError: boolean;
}

export class RouteErrorBoundary extends Component<{ children: ReactNode }, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Route load error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <section className="mx-auto max-w-[1160px] px-4 py-12 sm:px-8 sm:py-16 lg:px-12">
        <div
          role="alert"
          className="mx-auto max-w-xl rounded-[28px] border border-red-200 bg-white p-7 text-center shadow-xs sm:p-10"
        >
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-red-50 text-red-700">
            <AlertTriangle className="size-6" aria-hidden="true" />
          </div>

          <h1 className="mt-4 font-display text-2xl font-extrabold tracking-[-0.02em] text-ink">
            Sayfa yüklenemedi
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed text-[#4A534C]">
            Bağlantı kesilmiş veya yeni bir sürüm yayınlanmış olabilir. Sayfayı yenileyerek yeniden deneyebilirsiniz.
          </p>

          <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-sm font-bold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Tekrar Dene
            </button>
            <a
              href="/"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-pine/20 bg-canvas px-5 py-2.5 font-display text-sm font-semibold text-pine transition-colors hover:bg-sage-card/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
            >
              <Home className="size-4" aria-hidden="true" />
              Ana Sayfaya Dön
            </a>
          </div>
        </div>
      </section>
    );
  }
}
