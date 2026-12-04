import { useState } from 'react';
import { CheckCircle2, ChevronDown, ExternalLink, Loader2, LocateFixed, MapPin, Trash2 } from 'lucide-react';
import { getFieldControlClass } from './ui/field';

function formatCoordPair(lat: number, lng: number): { latitude: string; longitude: string } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return {
    latitude: lat.toFixed(6),
    longitude: lng.toFixed(6),
  };
}

/**
 * Extracts latitude/longitude from Google Maps links (@lat,lng, ?q=lat,lng,
 * destination=lat,lng, !3dlat!4dlng) or plain `lat, lng` coordinate text.
 */
export function parseCoordinatesFromInput(raw: string): { latitude: string; longitude: string } | null {
  const value = raw.trim();
  if (!value) return null;

  // Match Google Maps embedded protobuf coordinates (!3dLAT!4dLNG)
  const bangMatch = value.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (bangMatch) {
    return formatCoordPair(Number(bangMatch[1]), Number(bangMatch[2]));
  }

  // Match Google Maps @LAT,LNG or URL query params q=/query=/destination=/ll=
  const mapParamMatch = value.match(
    /(?:@|[?&](?:q|query|destination|ll|center)=)(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/,
  );
  if (mapParamMatch) {
    return formatCoordPair(Number(mapParamMatch[1]), Number(mapParamMatch[2]));
  }

  // Match plain `lat, lng` or `lat lng`
  const plainMatch = value.match(/^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (plainMatch) {
    return formatCoordPair(Number(plainMatch[1]), Number(plainMatch[2]));
  }

  return null;
}

export function BurialLocationPicker({
  latitude,
  longitude,
  onChange,
  error,
}: {
  latitude: string;
  longitude: string;
  onChange: (next: { latitude: string; longitude: string }) => void;
  error?: string;
}) {
  const [locating, setLocating] = useState(false);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [geoError, setGeoError] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [pasteInput, setPasteInput] = useState('');
  const [pasteError, setPasteError] = useState('');

  const hasCoordinates = Boolean(latitude.trim() && longitude.trim());

  function handleLocateMe() {
    if (locating) return;
    setGeoError('');

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Tarayıcınız GPS konum erişimini desteklemiyor. Aşağıdan harita bağlantısı yapıştırabilirsiniz.');
      setManualOpen(true);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setAccuracyMeters(Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : null);
        onChange({
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
        });
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Konum izni reddedildi. Tarayıcı ayarlarından konum izni verin veya harita bağlantısı yapıştırın.');
        } else if (err.code === err.TIMEOUT) {
          setGeoError('Konum alınırken süre doldu. Açık alanda yeniden deneyin.');
        } else {
          setGeoError('Cihaz konumu alınamadı. GPS’in açık olduğundan emin olun veya harita bağlantısı girin.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function handleApplyPastedLocation() {
    setPasteError('');
    const parsed = parseCoordinatesFromInput(pasteInput);
    if (!parsed) {
      setPasteError('Bağlantıda veya metinde geçerli koordinat bulunamadı (Örn. Google Haritalar linki veya 41.0082, 29.0195).');
      return;
    }
    setAccuracyMeters(null);
    onChange(parsed);
    setPasteInput('');
  }

  const mapsCheckUrl = hasCoordinates
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude.trim()},${longitude.trim()}`)}`
    : null;

  return (
    <div className="rounded-2xl border border-pine/15 bg-canvas/70 p-4 space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
            <MapPin className="size-3.5 text-pine" aria-hidden="true" />
            Mezar Konumu (GPS) <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#4A534C]">
            Kabir başındayken tek dokunuşla cihazınızın konumunu kaydedin; ziyaretçiler Google Haritalar ile doğrudan
            kabre ulaşsın.
          </p>
        </div>

        <button
          type="button"
          disabled={locating}
          onClick={handleLocateMe}
          className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
        >
          {locating ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Konum Alınıyor…
            </>
          ) : (
            <>
              <LocateFixed className="size-3.5" aria-hidden="true" />
              {hasCoordinates ? 'Konumumu Yenile' : 'Mezardayım · Şu Anki Konumu Al'}
            </>
          )}
        </button>
      </div>

      {geoError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          {geoError}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          {error}
        </p>
      )}

      {hasCoordinates && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pine/20 bg-sage-card/45 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-pine">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <div>
              <span className="font-semibold">Kabir konumu kaydedilmeye hazır</span>
              <span className="ml-1.5 text-[#333B35] tabular-nums">
                ({Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
                {accuracyMeters !== null ? ` · ±${accuracyMeters} m` : ''})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {mapsCheckUrl && (
              <a
                href={mapsCheckUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-pine underline underline-offset-4 hover:text-[#00352C]"
              >
                Haritada Kontrol Et
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setAccuracyMeters(null);
                onChange({ latitude: '', longitude: '' });
              }}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-red-700 hover:text-red-900"
            >
              <Trash2 className="size-3" aria-hidden="true" />
              Temizle
            </button>
          </div>
        </div>
      )}

      <div>
        <button
          type="button"
          aria-expanded={manualOpen}
          onClick={() => setManualOpen((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-pine underline-offset-4 hover:underline"
        >
          <span>Harita bağlantısı veya elle koordinat gir</span>
          <ChevronDown
            className={`size-3.5 transition-transform ${manualOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {manualOpen && (
          <div className="mt-3 space-y-3 border-t border-black/8 pt-3">
            <div>
              <label htmlFor="burial-map-paste" className="mb-1 block text-xs font-semibold text-ink">
                Google Haritalar bağlantısı veya enlem, boylam yapıştır
              </label>
              <div className="flex gap-2">
                <input
                  id="burial-map-paste"
                  type="text"
                  value={pasteInput}
                  onChange={(e) => {
                    setPasteInput(e.target.value);
                    if (pasteError) setPasteError('');
                  }}
                  placeholder="https://www.google.com/maps/@41.0082,29.0195,18z"
                  className={getFieldControlClass({ error: Boolean(pasteError), className: 'flex-1' })}
                />
                <button
                  type="button"
                  onClick={handleApplyPastedLocation}
                  disabled={!pasteInput.trim()}
                  className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-pine/25 bg-white px-4 text-xs font-bold text-pine transition-colors hover:bg-sage-card/55 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Uygula
                </button>
              </div>
              {pasteError && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                  {pasteError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-burial-lat" className="mb-1 block text-xs font-semibold text-ink">
                  Enlem <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                </label>
                <input
                  id="edit-burial-lat"
                  type="text"
                  inputMode="decimal"
                  value={latitude}
                  onChange={(e) => {
                    setAccuracyMeters(null);
                    onChange({ latitude: e.target.value, longitude });
                  }}
                  placeholder="Örn. 41.008200"
                  className={getFieldControlClass({ error: Boolean(error) })}
                />
              </div>
              <div>
                <label htmlFor="edit-burial-lng" className="mb-1 block text-xs font-semibold text-ink">
                  Boylam <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                </label>
                <input
                  id="edit-burial-lng"
                  type="text"
                  inputMode="decimal"
                  value={longitude}
                  onChange={(e) => {
                    setAccuracyMeters(null);
                    onChange({ latitude, longitude: e.target.value });
                  }}
                  placeholder="Örn. 29.019500"
                  className={getFieldControlClass({ error: Boolean(error) })}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
