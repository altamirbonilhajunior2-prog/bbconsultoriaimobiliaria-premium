import { formatAreaOptions } from "../lib/property-area-options";
import type { Metadata } from "next";
import Link from "next/link";
import ConsultoriaSection from "./components/ConsultoriaSection";
import Footer from "./components/Footer";
import Header from "./components/Header";
import HomeSearchExperience from "./components/HomeSearchExperience";
import NeighborhoodsSection from "./components/NeighborhoodsSection";
import PropertyCard from "./components/PropertyCard";
import { prisma } from "../lib/prisma";

export const revalidate = 60;

// Editorial order approved for the home showcase. Only available highlights enter it.
const homeShowcaseOrder = [
  "BBC004", "BBC029", "BBC040", "BBC003", "BBC019", "BBC028", "BBC062", "BBA082", "BBA109",
];

const homeTitle = "Imóveis em São José dos Campos, Vale do Paraíba, Serra da Mantiqueira e Litoral Norte.";

export const metadata: Metadata = {
  title: homeTitle,

  description:
    "Imóveis à venda e para locação em São José dos Campos e região, com curadoria imobiliária, conhecimento local e atendimento consultivo da B&B.",

  alternates: {
    canonical: "/",
  },

  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "B&B Consultoria Imobiliária",
    title: homeTitle,
    description: "Imóveis à venda e para locação com a curadoria da B&B Consultoria Imobiliária.",
    url: "https://www.bbconsultoriaimoveis.com.br/",
    images: [{
      url: "https://www.bbconsultoriaimoveis.com.br/bb-icon-512.png",
      width: 512,
      height: 512,
      type: "image/png",
      alt: "B&B Consultoria Imobiliária",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: homeTitle,
    description: "Imóveis à venda e para locação com a curadoria da B&B Consultoria Imobiliária.",
    images: ["https://www.bbconsultoriaimoveis.com.br/bb-icon-512.png"],
  },
};

const benefits = [
  {
    number: "01",
    title: "Análise estratégica",
    text:
      "Decisões fundamentadas em dados, mercado e experiência.",
  },
  {
    number: "02",
    title: "Transparência",
    text:
      "Informações claras para decisões imobiliárias mais seguras.",
  },
  {
    number: "03",
    title: "Foco no objetivo",
    text:
      "Cada imóvel é avaliado conforme o seu perfil e planejamento.",
  },
  {
    number: "04",
    title: "Curadoria",
    text:
      "Selecionamos oportunidades com localização, liquidez e potencial.",
  },
];

function decimalToNumber(
  value: {
    toString(): string;
  } | null,
) {
  if (value === null) {
    return null;
  }

  const number = Number(
    value.toString(),
  );

  return Number.isFinite(number)
    ? number
    : null;
}

function formatCurrency(
  value: {
    toString(): string;
  } | null,
) {
  const number =
    decimalToNumber(value);

  if (number === null) {
    return "Sob consulta";
  }

  return new Intl.NumberFormat(
    "pt-BR",
    {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  ).format(number);
}

function formatArea(
  value: {
    toString(): string;
  } | null,
) {
  const number =
    decimalToNumber(value);

  if (number === null) {
    return "Consulte";
  }

  return `${new Intl.NumberFormat(
    "pt-BR",
    {
      maximumFractionDigits: 2,
    },
  ).format(number)} m²`;
}

export default async function Home() {
  const featuredProperties =
    await prisma.property.findMany({
      where: {
        published: true,
        highlight: true,
        status: "DISPONIVEL",
      },

      select: {
        code: true, title: true, location: true, neighborhood: true, city: true,
        opportunityProfiles: true, purpose: true, price: true, rentalPrice: true,
        priceStartingFrom: true, tag: true, highlight: true, propertyType: true,
        area: true, areaOptions: true, landArea: true, bedrooms: true, suites: true, parking: true,
        images: {
          take: 1,
          select: { url: true, isCover: true },
          orderBy: [
            { isCover: "desc" },
            {
              position: "asc",
            },
            {
              id: "asc",
            },
          ],
        },
      },

      orderBy: [
        {
          price: {
            sort: "desc",
            nulls: "last",
          },
        },
        {
          rentalPrice: {
            sort: "desc",
            nulls: "last",
          },
        },
        {
          highlight: "desc",
        },
        {
          publishedAt: "desc",
        },
        {
          createdAt: "desc",
        },
      ],

    });

  // Rank before limiting so newly selected highlights cannot displace the opening trio.
  const showcaseRank = (code: string) => {
    const rank = homeShowcaseOrder.indexOf(code);
    return rank === -1 ? homeShowcaseOrder.length : rank;
  };
  featuredProperties.sort((a, b) => showcaseRank(a.code) - showcaseRank(b.code));

  const cards =
    featuredProperties.slice(0, 9).map(
      (property) => {
        const coverImage =
          property.images.find(
            (image) =>
              image.isCover,
          ) ??
          property.images[0];

        const location =
          property.location ||
          [
            property.neighborhood,
            property.city,
          ]
            .filter(Boolean)
            .join(" • ");

        const isLaunch =
          property.opportunityProfiles.includes(
            "LANCAMENTO",
          );

        const basePrice =
          property.purpose ===
          "LOCACAO"
            ? formatCurrency(
                property.rentalPrice,
              )
            : formatCurrency(
                property.price,
              );

        const price = basePrice;

        const tag =
          property.tag ||
          (property.highlight
            ? "Destaque"
            : property.purpose ===
                "LOCACAO"
              ? "Locação"
              : isLaunch
                ? "Lançamento"
                : "Selecionado");

        return {
          code:
            property.code,

          title:
            property.title,

          location,

          price,
          priceStartingFrom:
            property.priceStartingFrom === true &&
            property.purpose !== "LOCACAO" &&
            decimalToNumber(property.price) !== null,

          image:
            coverImage?.url ??
            "/logo-bb.png",

          tag,

          propertyType:
            property.propertyType,

          area:
            (property.propertyType !== "TERRENO" ? formatAreaOptions(property.areaOptions) : null) ?? formatArea(
              property.propertyType ===
              "TERRENO"
                ? property.landArea
                : property.area,
            ),

          bedrooms:
            String(
              property.bedrooms,
            ),

          suites:
            String(
              property.suites,
            ),

          parking:
            String(
              property.parking,
            ),
        };
      },
    );

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#050505] text-white">
      <Header />
      <HomeSearchExperience />

      <section id="oportunidades" className="mx-auto max-w-[1720px] scroll-mt-28 px-5 pb-14 pt-8 sm:px-6 lg:scroll-mt-36 lg:px-8 xl:px-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-amber-400">
              Para morar ou investir
            </p>

            <h2 className="mt-3 max-w-3xl font-serif text-3xl font-normal leading-tight md:text-4xl">
              Oportunidades selecionadas pela B&amp;B
            </h2>
          </div>

          <Link
            href="/comprar"
            className="inline-flex w-fit border-b border-amber-500 pb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400 transition hover:text-amber-300"
          >
            Ver todos os imóveis →
          </Link>
        </div>

        {cards.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map(
              (property) => (
                <PropertyCard
                  key={property.code}
                  imageSizes="(max-width: 639px) calc(100vw - 40px), (max-width: 1023px) 50vw, (max-width: 1720px) 33vw, 540px"
                  prefetch={false}
                  code={property.code}
                  title={property.title}
                  location={property.location}
                  price={property.price}
                  priceStartingFrom={property.priceStartingFrom}
                  image={property.image}
                  tag={property.tag}
                  propertyType={
                    property.propertyType
                  }
                  area={property.area}
                  bedrooms={
                    property.bedrooms
                  }
                  suites={
                    property.suites
                  }
                  parking={
                    property.parking
                  }
                />
              ),
            )}
          </div>
        ) : (
          <div className="mt-10 border border-white/10 bg-[#0a0a0a] px-6 py-12 text-center">
            <p className="font-serif text-2xl text-white">
              Novos imóveis estão em processo de curadoria.
            </p>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-zinc-400">
              Nossa seleção é atualizada conforme concluímos a análise técnica e
              comercial de cada imóvel.
            </p>

            <Link
              href="/contato"
              className="mt-7 inline-flex min-h-14 items-center justify-center border border-amber-500 px-7 text-center text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400 transition hover:bg-amber-500 hover:text-black"
            >
              Iniciar atendimento
            </Link>
          </div>
        )}
      </section>

      <ConsultoriaSection />

      <NeighborhoodsSection />

      <section className="border-y border-white/10 bg-[#0a0a0a]">
        <div className="mx-auto grid max-w-[1720px] grid-cols-1 gap-5 px-5 py-10 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8 xl:px-10">
          {benefits.map(
            (benefit) => (
              <article
                key={benefit.number}
                className="border border-white/10 bg-black/30 p-6 transition hover:border-amber-500/50"
              >
                <span className="text-sm font-bold text-amber-400">
                  {benefit.number}
                </span>

                <h3 className="mt-5 font-serif text-2xl">
                  {benefit.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-zinc-400">
                  {benefit.text}
                </p>
              </article>
            ),
          )}
        </div>
      </section>

      <Footer />
    </main>
  );
}
