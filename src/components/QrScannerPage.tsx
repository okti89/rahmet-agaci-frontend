import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CameraOff,
  ExternalLink,
  ImageUp,
  QrCode,
  RotateCcw,
} from 'lucide-react';
import { getFieldControlClass } from './ui/field';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap) => Promise<BarcodeDetectorResult[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorInstance;
  }
}

type ManualCodeKind = 'anilar' | 'hayir' | 'hatim';

interface ResolvedQrTarget {
  href: string;
  label: string;
  isExternal: boolean;
  host?: string;
}

const manualKindOptions: Array<{ value: ManualCodeKind; label: string }> = [
  { value: 'anilar', label: 'Anı' },
  { value: 'hayir', label: 'Hayır' },
  { value: 'hatim', label: 'Hatim' },
];

function getInternalTargetLabel(path: string): string {
  if (path.startsWith('/hayir/')) return 'Hayır sayfası';
  if (path.startsWith('/anilar/')) return 'Anı sayfası';
  if (path.startsWith('/hatim/')) return 'Ortak hatim';
  if (path.startsWith('/dualar/')) return 'Dua & Tilavet';
  if (path.startsWith('/rehber/')) return 'Rehber';
  return 'Rahmet Ağacı sayfası';
}

function resolveQrTarget(raw: string, manualKind: ManualCodeKind): ResolvedQrTarget | { error: string } {
  const value = raw.trim();
  if (!value) {
    return { error: 'Lütfen bir bağlantı veya sayfa kodu girin.' };
  }

  if (/^(javascript|data|vbscript):/i.test(value)) {
    return { error: 'Desteklenmeyen veya güvenli olmayan bağlantı biçimi.' };
  }

  if (value.startsWith('/') && !value.startsWith('//')) {
    return {
      href: value,
      label: getInternalTargetLabel(value),
      isExternal: false,
    };
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.origin === window.location.origin) {
        const internalHref = `${parsed.pathname}${parsed.search}${parsed.hash}`;
        return {
          href: internalHref,
          label: getInternalTargetLabel(parsed.pathname),
          isExternal: false,
        };
      }
      return {
        href: parsed.toString(),
        label: 'Dış bağlantı',
        isExternal: true,
        host: parsed.hostname,
      };
    } catch {
      return { error: 'Bağlantı adresi çözümlenemedi. Lütfen kontrol edin.' };
    }
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    return { error: 'Yalnızca http://, https:// veya sayfa kodu desteklenir.' };
  }

  const encoded = encodeURIComponent(value);
  return {
    href: `/${manualKind}/${encoded}`,
    label: getInternalTargetLabel(`/${manualKind}/${encoded}`),
    isExternal: false,
  };
}

async function makeVideoQrDetector(): Promise<(video: HTMLVideoElement) => Promise<string | undefined>> {
  try {
    const native = window.BarcodeDetector && new window.BarcodeDetector({ formats: ['qr_code'] });
    if (native) {
      return async (video: HTMLVideoElement) => (await native.detect(video))[0]?.rawValue;
    }
  } catch {
    // Some browsers expose BarcodeDetector without qr_code support.
  }

  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Kamera görüntüsü işlenemedi.');

  return async (video: HTMLVideoElement) => {
    if (!video.videoWidth || !video.videoHeight) return undefined;
    const scale = Math.min(1, 700 / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.drawImage(video, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    return jsQR(pixels.data, width, height)?.data;
  };
}

async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Görsel okunamadı.'));
      img.src = objectUrl;
    });

    const maxSide = 1200;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
    const width = Math.max(1, Math.round((image.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((image.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Görsel işlenemedi.');

    context.drawImage(image, 0, 0, width, height);
    const { default: jsQR } = await import('jsqr');
    const pixels = context.getImageData(0, 0, width, height);
    return jsQR(pixels.data, width, height)?.data?.trim() ?? null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function QrScannerPage() {
  const manualInputId = useId();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [imageDecoding, setImageDecoding] = useState(false);
  const [scannedValue, setScannedValue] = useState('');

  const [manualValue, setManualValue] = useState('');
  const [manualKind, setManualKind] = useState<ManualCodeKind>('anilar');
  const [manualError, setManualError] = useState('');

  useEffect(() => {
    if (!cameraActive) return;

    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Tarayıcınız kamera erişimini desteklemiyor. Fotoğraf yükleyebilir veya kodu elle girebilirsiniz.');
        setCameraActive(false);
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const detect = await makeVideoQrDetector();
        let lastScan = -Infinity;

        const scanFrame = async (timestamp: number) => {
          const video = videoRef.current;
          if (cancelled || !video) return;

          if (video.readyState >= 2 && timestamp - lastScan >= 120) {
            lastScan = timestamp;
            try {
              const raw = (await detect(video))?.trim();
              if (cancelled) return;
              if (raw) {
                setScannedValue(raw);
                setCameraActive(false);
                return;
              }
            } catch {
              // Ignore transient frame decode failures while camera is running.
            }
          }

          if (!cancelled) {
            rafId = requestAnimationFrame(scanFrame);
          }
        };

        if (!cancelled) {
          rafId = requestAnimationFrame(scanFrame);
        }
      } catch {
        if (!cancelled) {
          setCameraError('Kamera izni verilmedi veya kamera başlatılamadı.');
          setCameraActive(false);
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraActive]);

  const resolvedScanned = scannedValue ? resolveQrTarget(scannedValue, manualKind) : null;

  function navigateToTarget(target: ResolvedQrTarget) {
    if (target.isExternal) {
      window.open(target.href, '_blank', 'noopener,noreferrer');
      return;
    }
    window.location.assign(target.href);
  }

  async function handleImagePick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setCameraError('');
    setScannedValue('');
    setImageDecoding(true);

    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setCameraError('Seçilen fotoğrafta okunabilir bir QR kod bulunamadı.');
      } else {
        setCameraActive(false);
        setScannedValue(decoded);
      }
    } catch {
      setCameraError('Görsel açılamadı. Lütfen başka bir QR kod görseli deneyin.');
    } finally {
      setImageDecoding(false);
    }
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = resolveQrTarget(manualValue, manualKind);
    if ('error' in result) {
      setManualError(result.error);
      return;
    }
    setManualError('');
    navigateToTarget(result);
  }

  return (
    <section className="mx-auto max-w-[1160px] px-4 pt-6 pb-16 sm:px-8 lg:px-12 lg:pt-8">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-card px-3.5 py-1 text-xs font-semibold text-pine">
          <QrCode className="size-3.5" aria-hidden="true" />
          QR Tarayıcı
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.025em] text-ink sm:text-4xl">
          QR Kod Okut
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#4A534C] sm:text-base">
          Anı sayfası, hayır ikramı veya ortak hatim QR kartını kamerayla tarayın, galeriden görsel seçin ya da
          bağlantıyı elle girin.
        </p>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {/* Left Card: Camera + Gallery Scan */}
        <div className="flex flex-col rounded-[26px] border border-black/10 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-ink">Kamerayla Tara</h2>
            {cameraActive && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand/45 px-2.5 py-1 text-[11px] font-semibold text-pine">
                <span className="size-2 animate-pulse rounded-full bg-pine" aria-hidden="true" />
                Kamera Açık
              </span>
            )}
          </div>

          <div className="mt-4">
            {cameraActive ? (
              <div className="relative aspect-square max-h-80 w-full overflow-hidden rounded-2xl bg-[#0d221c]">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="size-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <div className="size-2/3 max-w-52 rounded-2xl border-2 border-lime-brand/90 shadow-[0_0_0_9999px_rgba(9,28,21,0.48)]" />
                </div>
              </div>
            ) : (
              <div className="flex min-h-52 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-pine/25 bg-canvas/70 px-5 py-8 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-sage-card text-pine">
                  <QrCode className="size-7" aria-hidden="true" />
                </div>
                <p className="max-w-xs text-sm leading-relaxed text-[#4A534C]">
                  QR kodu kamera çerçevesine hizalayın.
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              {cameraError}
            </p>
          )}

          {scannedValue && resolvedScanned && (
            <div className="mt-4 rounded-2xl border border-pine/20 bg-sage-card/45 p-4">
              {'error' in resolvedScanned ? (
                <p role="alert" className="text-xs font-medium text-red-800">
                  {resolvedScanned.error}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-pine px-2.5 py-0.5 text-[11px] font-semibold text-lime-brand">
                      {resolvedScanned.label}
                    </span>
                    <span className="text-[11px] font-medium text-[#4A534C]">QR Kod Okundu</span>
                  </div>
                  <p className="mt-2.5 break-all text-sm font-medium text-ink">{scannedValue}</p>
                  {resolvedScanned.isExternal && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Bu QR kod site dışı bir adrese ({resolvedScanned.host}) yönlendiriyor. Açmadan önce adresi
                        kontrol edin.
                      </span>
                    </p>
                  )}
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => navigateToTarget(resolvedScanned)}
                      className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-sm font-semibold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
                    >
                      Sayfaya Git
                      {resolvedScanned.isExternal ? (
                        <ExternalLink className="size-4" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="size-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScannedValue('');
                        setCameraError('');
                        setCameraActive(true);
                      }}
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-2 text-xs font-semibold text-pine transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      Tekrar Tara
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setCameraError('');
                setScannedValue('');
                setCameraActive((prev) => !prev);
              }}
              className={`inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 font-display text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                cameraActive
                  ? 'border border-pine/25 bg-canvas text-pine hover:bg-sage-card/50'
                  : 'bg-pine text-lime-brand hover:bg-[#00352C]'
              }`}
            >
              {cameraActive ? (
                <>
                  <CameraOff className="size-4" aria-hidden="true" />
                  Kamerayı Kapat
                </>
              ) : (
                <>
                  <Camera className="size-4" aria-hidden="true" />
                  Kamerayı Başlat
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(event) => {
                void handleImagePick(event);
              }}
              className="sr-only"
              aria-label="QR kod içeren fotoğraf seç"
            />
            <button
              type="button"
              disabled={imageDecoding}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-pine/20 bg-canvas px-4 py-2.5 text-sm font-semibold text-pine transition-colors hover:bg-sage-card/55 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
            >
              <ImageUp className="size-4" aria-hidden="true" />
              {imageDecoding ? 'Okunuyor...' : 'Fotoğraftan QR Oku'}
            </button>
          </div>
        </div>

        {/* Right Card: Manual Code or Link */}
        <div className="flex flex-col rounded-[26px] border border-black/10 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="font-display text-xl font-bold text-ink">Bağlantı veya Kodu Elle Gir</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#4A534C]">
            Tam bağlantıyı yapıştırabilir ya da yalnızca sayfa kodunu yazıp türünü seçebilirsiniz.
          </p>

          <form onSubmit={handleManualSubmit} className="mt-5 flex flex-1 flex-col gap-4">
            <div>
              <span className="block text-xs font-semibold text-ink">Sadece kod giriyorsanız sayfa türü</span>
              <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Sayfa kodu türü">
                {manualKindOptions.map((option) => {
                  const selected = manualKind === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setManualKind(option.value)}
                      className={`min-h-10 cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                        selected
                          ? 'border-pine bg-pine text-lime-brand'
                          : 'border-black/12 bg-canvas text-ink hover:border-pine/40'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor={manualInputId} className="block text-xs font-semibold text-ink">
                Bağlantı veya sayfa kodu
              </label>
              <input
                id={manualInputId}
                type="text"
                value={manualValue}
                onChange={(event) => {
                  setManualValue(event.target.value);
                  if (manualError) setManualError('');
                }}
                placeholder="https://... veya sayfa kodu"
                className={`${getFieldControlClass({ error: Boolean(manualError) })} mt-2`}
              />
              {manualError && (
                <p role="alert" className="mt-2 text-xs font-medium text-red-700">
                  {manualError}
                </p>
              )}
            </div>

            <div className="mt-auto pt-2">
              <button
                type="submit"
                disabled={!manualValue.trim()}
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-lime-brand px-5 py-2.5 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
              >
                Sayfayı Aç
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
