import { MapPin } from 'lucide-react';
import heroPhoto from '../assets/hero-lokma-dagitimi.webp';

export function HeroBanner() {
  return (
    <section id="ana-sayfa" aria-labelledby="hero-title" className="w-full px-6 pt-1 pb-4 sm:px-10 lg:px-14">
      <div className="relative flex min-h-[480px] w-full items-end overflow-hidden rounded-[25px] bg-[#18221D] sm:min-h-[540px] lg:min-h-[590px]">
        <img
          src={heroPhoto}
          alt="Bir gönüllünün yaşlı bir adama lokma ikram etmesi"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[58%_center] sm:object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-ink/88 via-ink/50 to-transparent" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-ink/70 via-transparent to-transparent" aria-hidden="true" />

        <div className="relative z-10 w-full max-w-2xl p-8 sm:p-12 lg:p-16">
          <p className="font-display text-sm font-medium tracking-wide text-lime-brand sm:text-base">
            Rahmet Ağacı · Hayır, Anma ve Dua
          </p>
          <h1 id="hero-title" className="mt-3 font-display text-[clamp(2.1rem,4.2vw,3.5rem)] leading-[1.12] font-bold tracking-[-0.02em] text-balance text-white">
            Büyükleriniz için hayır paylaşın, yakındaki hayırları görün, birlikte dua edin
          </h1>
          <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-white/88 sm:text-base">
            Sevdikleriniz adına cami veya meydanda lokma, pilav ve aşure hayrı başlatın;
            çevrenizde nerede hayır dağıtıldığını canlı görün; anı sayfaları ve ortak
            hatimlerde buluşun.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a href="/hayir/olustur" className="inline-flex items-center justify-center rounded-full bg-lime-brand px-8 py-4 font-display text-[15.5px] font-semibold whitespace-nowrap text-pine transition-colors duration-200 hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-brand">
              Hayır Başlat
            </a>
            <a href="/hayir" className="inline-flex max-w-full items-center justify-center gap-2 rounded-full bg-white/15 px-7 py-4 text-center font-display text-[15.5px] font-medium text-white backdrop-blur-xs transition-colors duration-200 hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-brand">
              <MapPin className="size-4 shrink-0 text-lime-brand" aria-hidden="true" />
              Yakındaki Hayırları Gör
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
