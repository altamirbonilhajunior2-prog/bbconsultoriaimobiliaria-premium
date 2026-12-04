import { propertyUseLabels, type PropertyUseValue } from "../../lib/property-use";
import Link from "next/link";

type PropertyCardProps = {
  imageSizes?: string;
  prefetch?: boolean;
  code: string;
  title: string;
  location: string;
  price: string;
  priceStartingFrom?: boolean;
  image: string;
  tag: string;
  area: string;
  bedrooms: string;
  suites: string;
  parking: string;
  propertyType: string;
  propertyUse?: PropertyUseValue | null;
};

export default function PropertyCard({
  imageSizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw",
  prefetch,
  code,
  title,
  location,
  price,
  priceStartingFrom = false,
  image,
  tag,
  area,
  bedrooms,
  suites,
  parking,
  propertyType,
  propertyUse,
}: PropertyCardProps) {
  const propertyUrl = `/imovel/${code.toLowerCase()}`;
  // Use the same image endpoint as the home hero without changing CRM/gallery settings.
  const canResize = (image.startsWith("/") && !image.startsWith("//")) ||
    /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(image);
  const imageUrl = (width: number) =>
    `/_next/image?url=${encodeURIComponent(image)}&w=${width}&q=75`;
  const displayedPrice = priceStartingFrom
    ? `A partir de ${price} *`
    : price;

  const isLand =
    propertyType === "TERRENO";

  return (
    <article className="group flex h-full flex-col overflow-hidden border border-white/10 bg-[#0a0a0a] transition-all duration-500 hover:-translate-y-1 hover:border-amber-500/60 hover:shadow-[0_24px_70px_rgba(0,0,0,0.5)]">
      <Link
        href={propertyUrl}
        prefetch={prefetch}
        aria-label={`Conhecer o imóvel ${title}, referência ${code}`}
        className="flex h-full flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset"
      >
        <div className="relative h-[210px] overflow-hidden">
          {/* Responsive thumbnails preserve the original for the property gallery. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={canResize ? imageUrl(750) : image}
            srcSet={canResize ? [384, 640, 750, 1080].map((width) => `${imageUrl(width)} ${width}w`).join(", ") : undefined}
            alt={`${title}, localizado em ${location}`}
            loading="lazy"
            decoding="async"
            sizes={imageSizes}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/10" />

          <span className="absolute left-4 top-4 border border-amber-500 bg-black/80 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-amber-400 backdrop-blur-sm">
            {tag}
          </span>

          <span className="absolute bottom-4 left-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/75">
            Ref. {code}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <p className="text-[9px] font-bold uppercase leading-5 tracking-[0.17em] text-amber-400">
            {location}
          </p>

          <h3 className="mt-2 min-h-[48px] font-serif text-[20px] font-normal leading-[1.15] text-white">
            {title}
          </h3>

          {propertyUse && (
            <p className="mt-2 text-xs text-zinc-400">Uso: {propertyUseLabels[propertyUse]}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-white/10 py-3 text-[11px] text-zinc-400">
            <span>{area}</span>

            {!isLand ? (
              <>
                <span className="text-amber-500/70">•</span>

                <span>
                  {bedrooms}{" "}
                  {bedrooms === "1"
                    ? "dormitório"
                    : "dormitórios"}
                </span>

                <span className="text-amber-500/70">•</span>

                <span>
                  {suites}{" "}
                  {suites === "1"
                    ? "suíte"
                    : "suítes"}
                </span>

                <span className="text-amber-500/70">•</span>

                <span>
                  {parking}{" "}
                  {parking === "1"
                    ? "vaga"
                    : "vagas"}
                </span>
              </>
            ) : null}
          </div>

          <div className="mt-4">
            <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
              Valor
            </span>

            <strong className="mt-1 block font-serif text-[22px] font-normal text-amber-400">
              {displayedPrice}
            </strong>

            {priceStartingFrom ? (
              <span className="mt-2 block text-[11px] text-zinc-400">
                * Consulte condições e valores.
              </span>
            ) : null}
          </div>

          <div className="mt-auto pt-5">
            <span className="flex min-h-12 items-center justify-center border border-amber-500/60 px-4 text-center text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400 transition group-hover:bg-amber-500 group-hover:text-black">
              Conhecer este imóvel →
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
