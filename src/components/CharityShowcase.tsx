import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import asure from '../assets/ikramlar/asure.webp';
import helva from '../assets/ikramlar/helva.webp';
import lokma from '../assets/ikramlar/lokma.webp';
import pide from '../assets/ikramlar/pide.webp';
import pilav from '../assets/ikramlar/pilav.webp';
import {
  fetchCharityKinds,
  formatCharityPrice,
  getPackagesForCharitySelection,
  type CharityKind,
  type CharityPackage,
} from '../lib/charity';

const fallbackPhotos = { lokma, pilav, asure, pide, helva };
const createPath = '/hayir/olustur';
const actionLink = 'inline-flex min-h-12 items-center justify-center self-start rounded-full bg-lime-brand px-8 py-3.5 font-display text-[15px] font-semibold whitespace-nowrap text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine sm:self-auto';
const priceLink = 'inline-flex items-center gap-1.5 rounded-sm text-[14px] font-semibold text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine';

function selectionLink(kind: CharityKind, option?: CharityPackage) {
  const query = new URLSearchParams({ ikram: kind.slug });
  if (option) query.set('paket', String(option.id));
  return `${createPath}?${query}`;
}

function CharityCard({ kind }: { kind: CharityKind }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const fallback = Object.entries(fallbackPhotos).find(([key]) => kind.slug.includes(key))?.[1] ?? lokma;
  const photo = !photoFailed && kind.photo_url ? kind.photo_url : fallback;
  const packages = getPackagesForCharitySelection(kind, kind.variants[0] ?? null).slice(0, 2);
  const firstSelection = selectionLink(kind, packages[0]);

  return (
    <article className="group flex min-w-0 flex-col rounded-[24px] border border-pine/25 bg-canvas focus-within:border-pine/55 hover:border-pine/45 motion-safe:transition-colors">
      <a href={firstSelection} aria-label={`${kind.name} hayrı başlat`} className="block aspect-[3/3.48] w-full overflow-hidden rounded-t-[23px] bg-[#ECEEE6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pine">
        <img src={photo} alt="" loading="lazy" decoding="async"
          onError={photo === fallback ? undefined : () => setPhotoFailed(true)}
          className="size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:scale-[1.03]" />
      </a>
      <div className="flex flex-1 flex-col px-4 pt-4 pb-5 sm:px-5">
        <h3 className="font-display text-[20px] leading-snug font-bold tracking-[-0.015em] xl:text-[21px]">
          <a href={firstSelection} className="rounded-sm transition-colors group-hover:text-pine focus-visible:underline">{kind.name}</a>
        </h3>
        <p className="mt-2 line-clamp-2 text-[14.5px] leading-[1.6] text-[#2F3631]">{kind.description}</p>
        <div className="mt-4 flex flex-wrap items-center gap-4 pt-0.5">
          {packages.length > 0 ? packages.map((option) => (
            <a key={option.id} href={selectionLink(kind, option)} className={`group/tier ${priceLink}`} aria-label={`${kind.name}, ${option.label}, ${formatCharityPrice(option.price)}`}>
              <span className="whitespace-nowrap">{option.label}</span>
              <span className="whitespace-nowrap tabular-nums">{formatCharityPrice(option.price)}</span>
              <Plus aria-hidden="true" className="-ml-0.5 size-3.5 opacity-0 transition-opacity group-hover/tier:opacity-100 group-focus-visible/tier:opacity-100" />
            </a>
          )) : (
            <a href={firstSelection} className={priceLink}>
              {kind.min_quantity} {kind.unit_label} · {formatCharityPrice(kind.base_price)} / {kind.unit_label}
            </a>
          )}
        </div>
        <div className="mt-auto pt-5">
          <a href={selectionLink(kind)} aria-label={`${kind.name} için Hayrı Planla`}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-pine px-4 py-2.5 font-display text-sm font-semibold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine">
            Hayrı Planla <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

export function CharityShowcase() {
  const [kinds, setKinds] = useState<CharityKind[]>();
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.location.hash === '#hayir-ikramlari') sectionRef.current?.scrollIntoView();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchCharityKinds(controller.signal).then(
      (items) => { if (!controller.signal.aborted) setKinds(items); },
      () => { if (!controller.signal.aborted) setLoadError(true); },
    );
    return () => controller.abort();
  }, [attempt]);

  return (
    <section ref={sectionRef} id="hayir-ikramlari" aria-labelledby="charity-showcase-title" className="relative w-full scroll-mt-28 pt-12 pb-6 lg:pt-18">
      <div className="flex w-full flex-col justify-between gap-5 px-6 pb-9 sm:flex-row sm:items-end sm:px-10 lg:px-14">
        <div>
          <p className="font-display text-sm font-semibold text-pine">Büyükleriniz İçin Dağıtın</p>
          <h2 id="charity-showcase-title" className="mt-1 font-display text-3xl leading-tight font-bold tracking-[-0.02em] sm:text-[38px]">Hayır İkramları</h2>
        </div>
        <a href={createPath} className={actionLink}>Hayır Oluştur</a>
      </div>

      {kinds?.length ? (
        <div className="grid grid-cols-1 gap-6 px-6 sm:grid-cols-2 sm:gap-7 sm:px-10 lg:grid-cols-4 lg:gap-8 lg:px-14">
          {kinds.map((kind) => <CharityCard key={kind.id} kind={kind} />)}
        </div>
      ) : (
        <div className="px-6 sm:px-10 lg:px-14">
          <div className="rounded-[24px] bg-[#ECEEE6]/70 p-10 text-center text-sm text-[#333B35]">
            <p role="status">{loadError ? 'Hayır ikramları yüklenemedi.' : kinds ? 'Şu anda gösterilecek hayır ikramı bulunmuyor.' : 'Hayır ikramları yükleniyor…'}</p>
            {loadError && (
              <button type="button" className={`mt-3 cursor-pointer ${priceLink}`} onClick={() => { setLoadError(false); setAttempt((value) => value + 1); }}>Tekrar Dene</button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
