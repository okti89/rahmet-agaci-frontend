import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LogOut, Mail, User } from 'lucide-react';
import charityImage from '../assets/auth-hayir.webp';
import memorialImage from '../assets/auth-ani.webp';
import {
  authError,
  buildAuthHref,
  checkResetKey,
  consumePendingAuthNext,
  fetchProfile,
  logout,
  sanitizeNextPath,
  savePendingAuthNext,
  startGoogleLogin,
  submitAuth,
  type AuthAction,
  type Profile,
} from '../lib/auth';
import { queueSuccessToast } from '../lib/toast';
import { navigateTo } from '../lib/navigation';
import { getFieldControlClass } from './ui/field';

export type AuthMode = AuthAction | 'google-callback';

const titles: Record<AuthMode, string> = {
  login: 'Hesabınıza Giriş Yapın',
  signup: 'Yeni Hesap Oluşturun',
  'password/request': 'Parolanızı mı Unuttunuz?',
  'password/reset': 'Yeni Parolanızı Belirleyin',
  'email/verify': 'E-posta Adresinizi Doğrulayın',
  'google-callback': 'Google ile Giriş',
};

const actionLabel: Record<AuthAction, string> = {
  login: 'Giriş Yap', signup: 'Hesap Oluştur',
  'password/request': 'Sıfırlama Bağlantısı Gönder',
  'password/reset': 'Parolayı Güncelle', 'email/verify': 'E-postayı Doğrula',
};

const descriptions: Partial<Record<AuthMode, string>> = {
  login: 'Kayıtlı e-posta adresiniz ve şifrenizle devam edin.',
  signup: 'Bilgilerinizi girerek hemen Rahmet Ağacı hesabı oluşturun.',
  'password/request': 'E-posta adresinizi girin. Parolanızı yenilemek için bir bağlantı gönderelim.',
  'password/reset': 'Hesabınız için en az 8 karakter uzunluğunda bir parola seçin.',
  'email/verify': 'Rahmet Ağacı hesabınıza devam etmek için e-posta adresinizi onaylayın.',
};

const primary = 'inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-5 py-3.5 text-center font-display text-[15px] font-semibold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine disabled:cursor-wait disabled:opacity-60';
const textLink = 'inline-flex min-h-11 items-center font-semibold text-pine underline-offset-4 hover:underline';

function Field({ name, label, type, autoComplete, icon, placeholder }: { name: string; label: string; type: 'text' | 'email' | 'password'; autoComplete: string; icon?: ReactNode; placeholder?: string }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#4A534C]">{icon}</span>}
        <input id={name} name={name} type={visible ? 'text' : type} autoComplete={autoComplete}
          required minLength={autoComplete === 'new-password' ? 8 : undefined} maxLength={autoComplete === 'name' ? 150 : undefined}
          className={getFieldControlClass({ hasLeftIcon: Boolean(icon), hasRightSlot: isPassword })} placeholder={placeholder} />
        {isPassword && (
          <button type="button" onClick={() => setVisible((current) => !current)} aria-label={`${label} alanını ${visible ? 'gizle' : 'göster'}`}
            aria-controls={name} className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-xl text-[#4A534C] hover:text-ink focus-visible:outline-2 focus-visible:outline-pine">
            {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        )}
      </div>
    </div>
  );
}

function AuthShell({ mode, children }: { mode: AuthMode; children: ReactNode }) {
  const isSignup = mode === 'signup' || mode === 'email/verify';
  return (
    <section className="w-full px-6 py-6 sm:px-10 lg:px-14 lg:py-10">
      <a href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#00473C] underline-offset-4 hover:underline"><ArrowLeft size={16} aria-hidden="true" />Ana Sayfaya Dön</a>
      <div className="mt-5 grid overflow-hidden rounded-[25px] border border-black/5 bg-white shadow-[0_14px_40px_rgba(14,21,14,0.04)] lg:grid-cols-2">
        <div className="relative flex min-h-[260px] flex-col justify-between bg-pine p-8 text-white sm:p-12 lg:min-h-[600px]">
          <img src={isSignup ? memorialImage : charityImage} alt="" className="absolute inset-0 size-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-[#00352C]/92 via-pine/65 to-pine/35" />
          <div className="relative"><span className="inline-block rounded-full bg-lime-brand px-4 py-1.5 font-display text-xs font-bold text-pine">Rahmet Ağacı</span></div>
          <div className="relative mt-10 max-w-md">
            <p className="font-display text-2xl leading-[1.15] font-bold text-balance sm:text-3xl lg:text-4xl">
              {isSignup ? 'Sevdikleriniz için kalıcı bir rahmet halkası başlatın' : 'Hayırlarınızı ve anı sayfalarınızı tek yerden yönetin'}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-white/85 sm:text-[15px]">
              {isSignup ? 'Ücretsiz üye olarak sevdiklerinize özel anı sayfası açın, cami önü hayırları düzenleyin ve birlikte hatim okuyun.'
                : 'Hesabınıza giriş yaparak lokma/hayır talebi başlatabilir, anı sayfalarınıza gelen duaları görebilir ve ortak hatimlere katılabilirsiniz.'}
            </p>
          </div>
        </div>
        <div className="flex flex-col justify-center bg-[#FAFBF5] p-8 sm:p-12 lg:p-14">
          <div className="mx-auto w-full max-w-md">{children}</div>
        </div>
      </div>
    </section>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.05 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

interface AuthPageProps {
  mode: AuthMode;
  resetKey?: string;
  user: Profile | null | undefined;
  onUserChange: (profile: Profile | null) => void;
}

export function AuthPage({ mode, resetKey, user, onUserChange }: AuthPageProps) {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [keyStatus, setKeyStatus] = useState<'checking' | 'valid' | 'invalid' | 'error'>(mode === 'password/reset' ? 'checking' : 'valid');
  const isAuthForm = mode === 'login' || mode === 'signup';
  const searchParams = new URLSearchParams(window.location.search);
  const failedGoogle = searchParams.has('error');
  const nextPath = sanitizeNextPath(searchParams.get('next'));
  const redirectingWithSession = Boolean(user) && (
    (mode === 'google-callback' && !failedGoogle)
    || (isAuthForm && Boolean(nextPath))
  );
  const showAccount = Boolean(user) && isAuthForm && !nextPath;

  useEffect(() => {
    if (!user) return;
    if (mode === 'google-callback' && !failedGoogle) {
      const target = consumePendingAuthNext() ?? nextPath ?? '/';
      navigateTo(target, { replace: true });
      return;
    }
    if (isAuthForm && nextPath) {
      navigateTo(nextPath, { replace: true });
    }
  }, [user, mode, failedGoogle, isAuthForm, nextPath]);

  useEffect(() => {
    if (mode !== 'password/reset') return;
    const controller = new AbortController();
    checkResetKey(resetKey ?? '', controller.signal).then((valid) => {
      if (!controller.signal.aborted) setKeyStatus(valid ? 'valid' : 'invalid');
    }).catch(() => {
      if (!controller.signal.aborted) setKeyStatus('error');
    });
    return () => controller.abort();
  }, [mode, resetKey, attempt]);

  useEffect(() => {
    const restoreGoogle = () => setGooglePending(false);
    window.addEventListener('pageshow', restoreGoogle);
    return () => window.removeEventListener('pageshow', restoreGoogle);
  }, []);

  async function handleGoogle() {
    setError('');
    setGooglePending(true);
    savePendingAuthNext(nextPath ?? '/');
    try {
      await startGoogleLogin();
    } catch (cause) {
      setGooglePending(false);
      setError(cause instanceof Error ? cause.message : 'Google ile giriş başlatılamadı.');
    }
  }

  async function handleLogout() {
    setError('');
    setPending(true);
    try {
      await logout();
      onUserChange(null);
      queueSuccessToast('Oturumunuz kapatıldı.');
      navigateTo('/giris', { replace: true });
    } catch (cause) {
      setError(authError(cause));
      setPending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || mode === 'google-callback') return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const password = String(form.get('password') ?? '');
    const [first_name = '', ...surname] = String(form.get('fullName') ?? '').trim().split(/\s+/);
    const last_name = surname.join(' ');
    setError('');

    if (mode === 'signup' && first_name.length < 2) {
      setError('Lütfen adınızı ve soyadınızı girin.');
      return;
    }
    if ((mode === 'signup' || mode === 'password/reset') && password !== form.get('confirmation')) {
      setError('Girdiğiniz şifreler birbiriyle eşleşmiyor.');
      return;
    }

    const data: Record<string, string> = mode === 'login' ? { email, password }
      : mode === 'signup' ? { email, password, first_name, last_name }
      : mode === 'password/request' ? { email }
      : mode === 'password/reset' ? { key: resetKey ?? '', password }
      : { key: resetKey ?? '' };

    setPending(true);
    try {
      const result = await submitAuth(mode, data);
      if (result === 'verify') {
        setNotice('Hesabınızı doğrulamak için e-posta adresinize gönderilen bağlantıyı açın.');
      } else if (isAuthForm) {
        const profile = await fetchProfile();
        if (!profile) throw new Error('Oturum başlatılamadı.');
        onUserChange(profile);
        queueSuccessToast(mode === 'signup' ? 'Hesabınız oluşturuldu, hoş geldiniz.' : 'Başarıyla giriş yapıldı.');
        navigateTo(nextPath ?? '/', { replace: true });
        return;
      } else {
        setNotice(mode === 'password/request' ? 'Bu adres kayıtlıysa sıfırlama bağlantısı e-posta kutunuza gönderilecektir.'
          : mode === 'password/reset' ? 'Parolanız güncellendi. Yeni parolanızla giriş yapabilirsiniz.'
          : 'E-posta adresiniz doğrulandı. Hesabınıza giriş yapabilirsiniz.');
      }
    } catch (cause) {
      setError(authError(cause));
    } finally {
      setPending(false);
    }
  }

  const waitingForSession = redirectingWithSession || ((isAuthForm || mode === 'google-callback') && user === undefined);

  if (showAccount && user) {
    const displayName = `${user.first_name} ${user.last_name}`.trim() || user.email;
    return (
      <section className="mx-auto mt-8 max-w-3xl rounded-[25px] bg-sage-card p-8 sm:p-12">
        <a href="/" className={`${textLink} gap-2 text-sm`}><ArrowLeft size={16} aria-hidden="true" />Ana Sayfaya Dön</a>
        <h1 className="mt-3 font-display text-3xl font-bold">Hoş geldiniz, {displayName}</h1>
        <p className="mt-2 break-all text-sm">{user.email}</p>
        {error && <p role="alert" className="mt-4 text-sm text-[#8B1E1F]">{error}</p>}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <a href="/hesabim" className={`${primary} sm:w-auto`}>Hesabıma Git<ArrowRight size={16} aria-hidden="true" /></a>
          <button
            type="button"
            className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-pine/25 bg-white px-5 py-3 font-display text-[15px] font-semibold text-pine transition-colors hover:bg-canvas disabled:cursor-wait disabled:opacity-60"
            onClick={() => void handleLogout()}
            disabled={pending}
          >
            <LogOut size={16} aria-hidden="true" />{pending ? 'Çıkış yapılıyor…' : 'Çıkış Yap'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <AuthShell mode={mode}>
      {isAuthForm && (
        <nav className="mb-7 inline-flex flex-wrap rounded-full bg-[#E8DCC6]/60 p-1" aria-label="Hesap işlemleri">
          {([['/giris', 'Giriş Yap', 'login'], ['/kayit', 'Kayıt Ol', 'signup']] as const).map(([href, label, target]) => (
            <a key={href} href={buildAuthHref(href, nextPath)} aria-current={mode === target ? 'page' : undefined}
              className="rounded-full px-4 py-2.5 font-display text-sm font-semibold hover:text-pine sm:px-6 aria-[current=page]:bg-pine aria-[current=page]:text-lime-brand">{label}</a>
          ))}
        </nav>
      )}
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{titles[mode]}</h1>
      {descriptions[mode] && <p className="mt-2 text-sm text-[#333B35]">{descriptions[mode]}</p>}
      {error && <p role="alert" className="mt-5 rounded-2xl border border-[#9E2A2B]/25 bg-[#FEECEB] px-4 py-3 text-sm font-medium text-[#8B1E1F]">{error}</p>}
      {waitingForSession ? <p role="status" className="mt-6 text-sm">{redirectingWithSession ? 'Yönlendiriliyorsunuz…' : 'Oturum kontrol ediliyor…'}</p>
        : mode === 'google-callback' ? (
          <div className="mt-6">
            <p role="status" className="text-sm">{failedGoogle ? 'Google ile giriş tamamlanmadı veya iptal edildi.' : 'Google oturumu doğrulanamadı.'}</p>
            <a className={textLink} href={buildAuthHref('/giris', nextPath)}>Giriş sayfasına dön</a>
          </div>
        ) : notice ? (
          <div className="mt-6">
            <p role="status" className="rounded-xl bg-sage-card p-4 text-sm font-medium text-pine">{notice}</p>
            <a className={textLink} href={buildAuthHref('/giris', nextPath)}>Giriş sayfasına dön</a>
          </div>
        ) : keyStatus !== 'valid' ? (
          <div className="mt-6 text-sm">
            {keyStatus === 'checking' ? <p role="status">Bağlantı doğrulanıyor…</p>
              : keyStatus === 'invalid' ? <><p role="alert">Bu bağlantı geçersiz veya süresi dolmuş.</p><a className={textLink} href={buildAuthHref('/parola-sifirlama', nextPath)}>Yeni sıfırlama bağlantısı iste</a></>
              : <><p role="alert">Bağlantı şu anda doğrulanamadı.</p><button className={`${primary} mt-4`} type="button" onClick={() => { setKeyStatus('checking'); setAttempt((count) => count + 1); }}>Tekrar Dene</button></>}
          </div>
        ) : (
          <>
            {isAuthForm && (
              <button type="button" className="mt-6 flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-black/15 bg-white px-4 text-sm font-semibold hover:bg-[#F3F5EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine disabled:opacity-60" onClick={() => void handleGoogle()} disabled={pending || googlePending}>
                <GoogleMark />{googlePending ? 'Google açılıyor…' : 'Google ile Giriş Yap'}
              </button>
            )}
            <form onSubmit={handleSubmit} method="post" className={isAuthForm ? 'mt-4' : 'mt-6'} aria-busy={pending}>
              <fieldset disabled={pending || googlePending} className="space-y-4">
                {mode === 'signup' && <Field name="fullName" label="Ad Soyad" type="text" autoComplete="name" icon={<User size={16} />} placeholder="Örn. Ayşe Yılmaz" />}
                {(isAuthForm || mode === 'password/request') && <Field name="email" label="E-posta Adresi" type="email" autoComplete="email" icon={<Mail size={16} />} placeholder="örnek@eposta.com" />}
                {(isAuthForm || mode === 'password/reset') && <Field name="password" label={mode === 'password/reset' ? 'Yeni Şifre' : 'Şifre'} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="••••••••" />}
                {(mode === 'signup' || mode === 'password/reset') && <Field name="confirmation" label="Şifre Tekrar" type="password" autoComplete="new-password" placeholder="••••••••" />}
                {mode === 'login' && <div className="flex justify-end"><a className={`${textLink} text-sm`} href={buildAuthHref('/parola-sifirlama', nextPath)}>Parolamı Unuttum</a></div>}
                <button className={primary} type="submit">{pending ? 'İşlem yapılıyor…' : actionLabel[mode]}<ArrowRight size={16} aria-hidden="true" /></button>
              </fieldset>
            </form>
            {!isAuthForm && <a className={`${textLink} mt-3 text-sm`} href={buildAuthHref('/giris', nextPath)}>Giriş sayfasına dön</a>}
          </>
        )}
    </AuthShell>
  );
}
