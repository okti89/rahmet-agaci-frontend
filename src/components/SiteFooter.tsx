import { Mail, MessageCircle, Phone } from 'lucide-react';
import { buildAuthHref, getCurrentReturnPath } from '../lib/auth';
import { supportEmail, supportNumber, supportWhatsAppUrl } from '../lib/contact';

const supportDisplay = '0542 690 77 12';
const footerLink = 'w-fit rounded-sm underline-offset-4 hover:text-pine hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine';

export function SiteFooter({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className="w-full px-6 pt-16 pb-28 sm:px-10 lg:px-14 lg:pt-20 lg:pb-10">
      <section aria-labelledby="footer-cta" className="rounded-[25px] bg-sage-card px-6 py-12 text-center sm:py-16">
        <h2 id="footer-cta" className="mx-auto max-w-3xl font-display text-2xl leading-tight font-bold tracking-[-0.02em] text-balance sm:text-4xl lg:text-[42px]">
          Sevdikleriniz için bir hayır veya anı sayfası başlatın
        </h2>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a
            href="/hayir/olustur"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-pine px-7 py-3 font-display text-sm font-bold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine sm:px-8"
          >
            Hayır Başlat
          </a>
          <a
            href="/anilar/olustur"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-pine/25 bg-white px-7 py-3 font-display text-sm font-bold text-pine transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine sm:px-8"
          >
            Anı Sayfası Aç
          </a>
        </div>
      </section>

      <section aria-labelledby="support-title" className="mt-6 flex flex-col items-start gap-5 rounded-[25px] bg-pine px-6 py-7 text-white sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-semibold text-lime-brand">Hızlı Dağıtım Hattı · 7 Gün Hizmet</p>
          <h2 id="support-title" className="mt-2 font-display text-xl font-bold sm:text-2xl">
            <a href={`tel:+${supportNumber}`} className="inline-flex min-h-11 items-center gap-2 rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-brand">
              <Phone className="size-5 shrink-0" aria-hidden="true" />
              <span>Bizi arayın: <span className="whitespace-nowrap">{supportDisplay}</span></span>
            </a>
          </h2>
          <p className="mt-1 text-sm text-white/85">
            <a
              href={`mailto:${supportEmail}`}
              className="inline-flex min-h-9 items-center gap-2 rounded-sm underline-offset-4 hover:text-lime-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-brand"
            >
              <Mail className="size-4 shrink-0 text-lime-brand" aria-hidden="true" />
              <span>{supportEmail}</span>
            </a>
          </p>
        </div>
        <a href={supportWhatsAppUrl()} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-lime-brand px-6 py-3 font-display text-sm font-semibold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-brand sm:w-auto">
          <MessageCircle className="size-5 shrink-0" aria-hidden="true" /> WhatsApp’tan Yazın
        </a>
      </section>

      <div className="grid grid-cols-1 items-start gap-8 pt-12 pb-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10 lg:pt-14">
        <a href="/" aria-label="Rahmet Ağacı ana sayfa"
          className="flex size-[82px] flex-col items-center justify-center rounded-full bg-lime-brand text-center text-pine focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine">
          <span className="font-display text-[13.5px] leading-[1.08] font-extrabold tracking-[-0.02em]">RAHMET<br />AĞACI</span>
          <span className="mt-0.5 text-[7px] font-semibold tracking-tight">hayır, anma &amp; dua</span>
        </a>

        <section aria-labelledby="footer-mission">
          <h2 id="footer-mission" className="mb-2 font-display text-[15px] font-bold">Amacımız</h2>
          <p className="text-[15px] leading-relaxed text-[#2F3631]">
            Büyükleriniz adına lokma, pilav ve aşure hayrı başlatmanızı, sevdikleriniz için anı sayfası oluşturmanızı ve dualarda buluşmanızı sağlamak.
          </p>
        </section>

        <nav aria-labelledby="footer-explore" className="text-[15px]">
          <h2 id="footer-explore" className="mb-2 font-display font-bold">Keşfet</h2>
          <ul className="space-y-2">
            <li><a href="/" className={footerLink}>Ana Sayfa</a></li>
            <li><a href="/hayir" className={footerLink}>Yakındaki Hayırlar</a></li>
            <li><a href="/anilar" className={footerLink}>Anı Sayfaları</a></li>
            <li><a href="/dualar" className={footerLink}>Dualar &amp; Tilavet</a></li>
            <li><a href="/rehber" className={footerLink}>Rehber</a></li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-participate" className="text-[15px]">
          <h2 id="footer-participate" className="mb-2 font-display font-bold">Katıl</h2>
          <ul className="space-y-2">
            <li><a href={signedIn ? '/hesabim' : buildAuthHref('/giris', getCurrentReturnPath())} className={footerLink}>{signedIn ? 'Hesabım' : 'Giriş Yap'}</a></li>
            {!signedIn && <li><a href={buildAuthHref('/kayit', getCurrentReturnPath())} className={footerLink}>Kayıt Ol</a></li>}
            <li><a href="/hatim" className={footerLink}>Ortak Hatim &amp; 30 Cüz</a></li>
          </ul>
        </nav>
      </div>

      <div className="flex flex-col items-start justify-between gap-3 border-t border-black/10 pt-6 text-sm text-[#4A534C] sm:flex-row">
        <p>© {new Date().getFullYear()} Rahmet Ağacı · Hayır, Anma ve Dua Platformu</p>
        <p>Lokma · Pilav · Aşure · Anı Sayfaları · Ortak Hatim</p>
      </div>
    </footer>
  );
}
