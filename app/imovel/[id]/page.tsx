import { formatAreaOptions } from "../../../lib/property-area-options";
import { iptuLabel } from "../../../lib/property-iptu";
import { propertyContactCopy } from "../../../lib/property-contact";
import { similarPropertyWhere, closestSimilarProperties } from "../../../lib/similar-properties";
import { propertyUseLabels } from "../../../lib/property-use";
import { auth } from "../../../auth";

import Link from "next/link";
import { publicPriceVisibility } from "../../../lib/property-price-visibility";

import { notFound } from "next/navigation";



import Footer from "../../components/Footer";

import Header from "../../components/Header";

import PropertyCard from "../../components/PropertyCard";

import PropertyLeadExperience from "../../components/PropertyLeadExperience";
import PropertyContactButton from "../../components/PropertyContactButton";
import PublicPropertyShare from "../../components/PublicPropertyShare";

import TrackedWhatsAppLink from "../../components/TrackedWhatsAppLink";

import ApproximateLocationMap from "../../components/ApproximateLocationMap";



import { prisma } from "../../../lib/prisma";



import {

  calculatePricePerSquareMeter,

  formatPricePerSquareMeter,

} from "../../../lib/property-metrics";



import { normalizeLocationKey } from "../../../lib/location/normalize";



export const dynamic = "force-dynamic";



type PropertyPageProps = {
  searchParams: Promise<{ origem?: string | string[] }>;

  params: Promise<{

    id: string;

  }>;

};



const defaultFeatures = [

  "Arquitetura contemporânea",

  "Ambientes integrados",

  "Área gourmet",

  "Suítes confortáveis",

  "Iluminação natural",

  "Paisagismo",

  "Acabamentos selecionados",

  "Condomínio fechado",

];



const analyzedDifferentials = [

  "Localização e qualidade do entorno",

  "Padrão construtivo",

  "Liquidez e facilidade de revenda",

  "Potencial de valorização",

  "Custos futuros de manutenção",

  "Adequação ao objetivo patrimonial",

];



function decimalToNumber(

  value: { toString(): string } | null,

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

  value: { toString(): string } | null,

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

  value: { toString(): string } | null,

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



function buildLocation(

  neighborhood: string,

  city: string,

  state: string,

  location: string | null,

) {

  if (location) {

    return location;

  }



  return [

    neighborhood,

    `${city}/${state}`,

  ]

    .filter(Boolean)

    .join(" • ");

}



function isAiGeneratedPropertyImage(

  image: {

    isAiGenerated: boolean;

  },

) {

  return image.isAiGenerated;

}



function normalizeNeighborhoodKey(

  value: string,

) {

  const normalized =

    normalizeLocationKey(value);



  const aliases: Record<

    string,

    string

  > = {

    "jardim aquairus":

      "jardim aquarius",

  };



  return aliases[normalized] ??

    normalized;

}



function normalizeDevelopmentKey(

  value: string | null,

) {

  if (!value) {

    return null;

  }



  let normalized =

    normalizeLocationKey(value);



  normalized = normalized

    .replace(

      /\bcondominio\b/g,

      " ",

    )

    .replace(

      /\bresidencial\b/g,

      " ",

    )

    .replace(

      /\bedificio\b/g,

      " ",

    )

    .replace(

      /\bresidence\b/g,

      " ",

    )

    .replace(

      /\btower\b/g,

      " ",

    )

    .replace(

      /\s+/g,

      " ",

    )

    .trim();



  normalized = normalized

    .split(" ")

    .map((part) => {

      if (part === "i") {

        return "1";

      }



      if (part === "ii") {

        return "2";

      }



      if (part === "iii") {

        return "3";

      }



      if (part === "iv") {

        return "4";

      }



      return part;

    })

    .join(" ");



  const aliases: Record<

    string,

    string

  > = {

    "patio":

      "patio sao jose",

    "patio sao jose smart living":

      "patio sao jose",



    "aquarius resort":

      "aquarius resort",



    "aquarius resort resort":

      "aquarius resort",



    "new life":

      "new life",



    "sevilha":

      "sevilha",



    "wonder":

      "wonder",



    "alphaville 2":

      "alphaville 2",



    "altos da serra 2":

      "altos da serra 2",



    "montserrat":

      "montserrat",



    "terras alpha":

      "terras alpha",



    "jaguary":

      "jaguary",



    "colinas do paratehy":

      "colinas do paratehy",



    "home club urbanova":

      "home club urbanova",



    "sunshine":

      "sunshine",



    "blue view":

      "blue view",



    "varandas do oriente":

      "varandas do oriente",

  };



  return aliases[normalized] ??

    normalized;

}



export async function generateMetadata({

  params,

}: PropertyPageProps) {

  const { id } = await params;



  const property =

    await prisma.property.findFirst({

      where: {

        code: id.toUpperCase(),

        published: true,

      },



      select: {

        title: true,

        description: true,

        seoTitle: true,

        seoDescription: true,

        seoImage: true,

        neighborhood: true,

        city: true,



        images: {

          orderBy: [

            {

              position: "asc",

            },

            {

              id: "asc",

            },

          ],



          select: {

            url: true,

            isCover: true,

          },

        },

      },

    });



  if (!property) {

    return {

      title:

        "Imóvel não encontrado | B&B Consultoria Imobiliária",



      robots: {

        index: false,

        follow: false,

      },

    };

  }



  const coverImage =

    property.seoImage ||

    property.images.find(

      (image) =>

        image.isCover,

    )?.url ||

    property.images[0]?.url;



  const description =

    property.seoDescription ||

    property.description ||

    `${property.title}, localizado em ${property.neighborhood}, ${property.city}. Consulte a B&B para mais informações.`;



  return {

    title:

      property.seoTitle ||

      `${property.title} | B&B Consultoria Imobiliária`,



    description,



    openGraph: {

      title:

        property.seoTitle ||

        property.title,



      description,



      images: coverImage

        ? [

            {

              url: coverImage,

            },

          ]

        : undefined,

    },

  };

}



export default async function PropertyPage({

  params,
  searchParams,

}: PropertyPageProps) {

  const { id } = await params;
  const session = await auth();
  const fromCRM = (await searchParams).origem === "crm" && ["ADMIN", "CAPTADOR"].includes(session?.user?.role ?? "");



  const property =

    await prisma.property.findFirst({

      where: {

        code:

          id.toUpperCase(),



        published:

          true,

      },



      include: {

        images: {

          orderBy: [

            {

              position:

                "asc",

            },

            {

              id:

                "asc",

            },

          ],

        },

      },

    });



  if (!property) {

    notFound();

  }



  const currentProperty =

    property;



  const comparisonArea =

    currentProperty.propertyType ===

    "TERRENO"

      ? currentProperty.landArea

      : currentProperty.area;



  const numericComparisonArea =

    decimalToNumber(

      comparisonArea,

    );



  async function findBestMarketReference(
    purpose: "VENDA" | "LOCACAO",
  ) {
    const allCandidates =
      await prisma.marketReference.findMany({
        where: {
          active: true,
          state: currentProperty.state,
          city: currentProperty.city,
          purpose,
          propertyType:
            currentProperty.propertyType,

          OR: [
            {
              validUntil: null,
            },
            {
              validUntil: {
                gte: new Date(),
              },
            },
          ],
        },

        orderBy: {
          calculatedAt: "desc",
        },
      });

    const propertyNeighborhoodKey =
      normalizeNeighborhoodKey(
        currentProperty.neighborhood,
      );

    const neighborhoodCandidates =
      allCandidates.filter(
        (reference) =>
          normalizeNeighborhoodKey(
            reference.neighborhood,
          ) === propertyNeighborhoodKey,
      );

    if (
      neighborhoodCandidates.length === 0
    ) {
      return null;
    }

    const getAreaDistance = (
      reference:
        (typeof neighborhoodCandidates)[number],
    ) => {
      if (
        numericComparisonArea === null
      ) {
        return 0;
      }

      const minimumArea =
        decimalToNumber(
          reference.areaMin,
        );

      const maximumArea =
        decimalToNumber(
          reference.areaMax,
        );

      if (
        minimumArea !== null &&
        numericComparisonArea <
          minimumArea
      ) {
        return (
          minimumArea -
          numericComparisonArea
        );
      }

      if (
        maximumArea !== null &&
        numericComparisonArea >
          maximumArea
      ) {
        return (
          numericComparisonArea -
          maximumArea
        );
      }

      return 0;
    };

    /*
     * A Referência de Mercado B&B é uma referência do BAIRRO.
     *
     * O condomínio/edifício não é usado como requisito para a
     * referência aparecer. Ele permanece documentado na base,
     * mas a seleção pública considera:
     *
     * 1. mesmo bairro;
     * 2. mesma finalidade;
     * 3. mesmo tipo de imóvel;
     * 4. dormitórios mais compatíveis;
     * 5. área mais próxima.
     */

    const exactBedroomCandidates =
      neighborhoodCandidates.filter(
        (reference) =>
          reference.bedrooms ===
          currentProperty.bedrooms,
      );

    if (
      exactBedroomCandidates.length > 0
    ) {
      return [
        ...exactBedroomCandidates,
      ].sort(
        (a, b) =>
          getAreaDistance(a) -
          getAreaDistance(b),
      )[0];
    }

    const genericBedroomCandidates =
      neighborhoodCandidates.filter(
        (reference) =>
          reference.bedrooms === null,
      );

    if (
      genericBedroomCandidates.length > 0
    ) {
      return [
        ...genericBedroomCandidates,
      ].sort(
        (a, b) =>
          getAreaDistance(a) -
          getAreaDistance(b),
      )[0];
    }

    const candidatesWithBedrooms =
      neighborhoodCandidates.filter(
        (reference) =>
          reference.bedrooms !== null,
      );

    if (
      candidatesWithBedrooms.length > 0
    ) {
      return [
        ...candidatesWithBedrooms,
      ].sort((a, b) => {
        const bedroomDistanceA =
          Math.abs(
            (a.bedrooms ??
              currentProperty.bedrooms) -
              currentProperty.bedrooms,
          );

        const bedroomDistanceB =
          Math.abs(
            (b.bedrooms ??
              currentProperty.bedrooms) -
              currentProperty.bedrooms,
          );

        if (
          bedroomDistanceA !==
          bedroomDistanceB
        ) {
          return (
            bedroomDistanceA -
            bedroomDistanceB
          );
        }

        return (
          getAreaDistance(a) -
          getAreaDistance(b)
        );
      })[0];
    }

    return [
      ...neighborhoodCandidates,
    ].sort(
      (a, b) =>
        getAreaDistance(a) -
        getAreaDistance(b),
    )[0];
  }

  const saleMarketReference =

    currentProperty.purpose !==

    "LOCACAO"

      ? await findBestMarketReference(

          "VENDA",

        )

      : null;



  const rentalMarketReference =

    currentProperty.purpose !==

    "VENDA"

      ? await findBestMarketReference(

          "LOCACAO",

        )

      : null;



  const neighborhoodMapLocation =

    await prisma.neighborhoodMapLocation.findFirst(

      {

        where: {

          active: true,

          state:

            currentProperty.state,

          city:

            currentProperty.city,



          OR: [

            {

              normalizedName:

                normalizeLocationKey(

                  currentProperty.neighborhood,

                ),

            },

            {

              aliases: {

                has:

                  normalizeLocationKey(

                    currentProperty.neighborhood,

                  ),

              },

            },

          ],

        },

      },

    );



  const relatedWhere = similarPropertyWhere(currentProperty);
  const relatedCandidates = relatedWhere ? await prisma.property.findMany({
    where: relatedWhere,
    select: {
      code: true, title: true, neighborhood: true, city: true, state: true, location: true,
      price: true, rentalPrice: true, opportunityProfiles: true, tag: true, highlight: true,
      propertyType: true, area: true, areaOptions: true, landArea: true, bedrooms: true, suites: true, parking: true,
      images: { take: 1, select: { url: true, isCover: true }, orderBy: [{ isCover: "desc" }, { position: "asc" }, { id: "asc" }] },
    },
  }) : [];
  const relatedProperties = closestSimilarProperties(currentProperty, relatedCandidates);
  const coverImage =

    currentProperty.images.find(

      (image) =>

        image.isCover,

    );



  const galleryImageRecords =

    coverImage

      ? [

          coverImage,



          ...currentProperty.images.filter(

            (image) =>

              image.id !==

              coverImage.id,

          ),

        ]

      : currentProperty.images;



  const galleryImages =

    galleryImageRecords.map(

      (image) =>

        image.url,

    );



  const aiImageIndexes =

    galleryImageRecords.flatMap(

      (image, index) =>

        isAiGeneratedPropertyImage(

          image,

        )

          ? [index]

          : [],

    );



  const safeGalleryImages =

    galleryImages.length > 0

      ? galleryImages

      : [

          "/hero-clean.png",

        ];



  const features =

    currentProperty.features.length >

    0

      ? currentProperty.features

      : defaultFeatures;



  const location =

    buildLocation(

      currentProperty.neighborhood,

      currentProperty.city,

      currentProperty.state,

      currentProperty.location,

    );



  const tag =

    currentProperty.tag ||

    (

      currentProperty.highlight

        ? "Destaque"

        : "Selecionado"

    );



  const isRentalOnly =

    currentProperty.purpose ===

    "LOCACAO";



  const isApartment =

    currentProperty.propertyType ===

    "APARTAMENTO";

  const isLand = currentProperty.propertyType === "TERRENO";
  const landArea = decimalToNumber(currentProperty.landArea);



  const backUrl =

    isRentalOnly

      ? "/alugar"

      : "/comprar";



  const salePrice =

    formatCurrency(

      currentProperty.price,

    );



  const rentalPrice =

    formatCurrency(

      currentProperty.rentalPrice,

    );



  const priceVisibility = publicPriceVisibility(currentProperty);

  const showStartingSalePrice =
    currentProperty.priceStartingFrom === true &&
    currentProperty.purpose !== "LOCACAO" &&
    decimalToNumber(currentProperty.price) !== null;

  const displayedSalePrice = showStartingSalePrice
    ? `A partir de ${salePrice} *`
    : salePrice;



  const salePricePerSquareMeter =

    currentProperty.purpose !==

    "LOCACAO"

      ? calculatePricePerSquareMeter({

          price:

            currentProperty.price,



          area:

            comparisonArea,

        })

      : null;



  const rentalPricePerSquareMeter =

    currentProperty.purpose !==

    "VENDA"

      ? calculatePricePerSquareMeter({

          price:

            currentProperty.rentalPrice,



          area:

            comparisonArea,

        })

      : null;



  const formattedSalePricePerSquareMeter =

    formatPricePerSquareMeter(

      salePricePerSquareMeter,

    );



  const formattedRentalPricePerSquareMeter =

    formatPricePerSquareMeter(

      rentalPricePerSquareMeter,

    );



  const shouldMarkCalculatedPricePerSquareMeter = showStartingSalePrice;

  const displayedSalePricePerSquareMeter =
    shouldMarkCalculatedPricePerSquareMeter &&
    salePricePerSquareMeter !== null
      ? `A partir de ${formattedSalePricePerSquareMeter} *`
      : formattedSalePricePerSquareMeter;

  const displayedRentalPricePerSquareMeter = formattedRentalPricePerSquareMeter;

  function formatMarketReferenceRange(

    reference:

      | {

          pricePerSquareMeterMin: {

            toString(): string;

          };

          pricePerSquareMeterMax: {

            toString(): string;

          };

        }

      | null,

  ) {

    if (!reference) {

      return null;

    }



    const formatter =

      new Intl.NumberFormat(

        "pt-BR",

        {

          style: "currency",

          currency: "BRL",

          maximumFractionDigits: 0,

        },

      );



    return `${formatter.format(

      Number(

        reference.pricePerSquareMeterMin.toString(),

      ),

    )} a ${formatter.format(

      Number(

        reference.pricePerSquareMeterMax.toString(),

      ),

    )}/m²`;

  }



  const formattedSaleReferenceRange =

    formatMarketReferenceRange(

      saleMarketReference,

    );



  const formattedRentalReferenceRange =

    formatMarketReferenceRange(

      rentalMarketReference,

    );



  const publicMapLocation =

    currentProperty.mapEnabled &&

    neighborhoodMapLocation

      ? {

          latitude:

            Number(

              neighborhoodMapLocation.latitude.toString(),

            ),



          longitude:

            Number(

              neighborhoodMapLocation.longitude.toString(),

            ),



          radiusMeters:

            neighborhoodMapLocation.radiusMeters,

        }

      : null;



  const contactCopy = propertyContactCopy(currentProperty);

  const whatsappMessage =

    encodeURIComponent(

      contactCopy.message,

    );



  const schedulePurpose =

    currentProperty.purpose ===

    "LOCACAO"

      ? "locacao"

      : "venda";



  const scheduleUrl =

    `/agendar-visita?imovel=${encodeURIComponent(

      currentProperty.code,

    )}&titulo=${encodeURIComponent(

      currentProperty.title,

    )}&finalidade=${encodeURIComponent(

      schedulePurpose,

    )}`;



  const relatedCards =

    relatedProperties.map(

      (item) => {

        const relatedCover =

          item.images.find(

            (image) =>

              image.isCover,

          ) ??

          item.images[0];



        const relatedLocation =

          buildLocation(

            item.neighborhood,

            item.city,

            item.state,

            item.location,

          );



        const relatedBasePrice =

          currentProperty.purpose ===

          "LOCACAO"

            ? formatCurrency(

                item.rentalPrice,

              )

            : formatCurrency(

                item.price,

              );



        const relatedPrice =

          currentProperty.purpose !==

            "LOCACAO" &&

          item.opportunityProfiles.includes(

            "LANCAMENTO",

          )

            ? `A partir de ${relatedBasePrice}*`

            : relatedBasePrice;



        return {

          code:

            item.code,



          title:

            item.title,



          location:

            relatedLocation,



          price:

            relatedPrice,



          image:

            relatedCover?.url ??

            "/hero-clean.png",



          tag:

            item.tag ||

            (

              item.highlight

                ? "Destaque"

                : "Selecionado"

            ),



          propertyType:

            item.propertyType,



          area:

            (item.propertyType !== "TERRENO" ? formatAreaOptions(item.areaOptions) : null) ?? formatArea(

              item.propertyType ===

              "TERRENO"

                ? item.landArea

                : item.area,

            ),



          bedrooms:

            String(

              item.bedrooms,

            ),



          suites:

            String(

              item.suites,

            ),



          parking:

            String(

              item.parking,

            ),

        };

      },

    );



  return (

    <main className="min-h-screen overflow-x-hidden bg-[#050505] text-white">

      <Header />



      <section className="border-b border-white/10 bg-[#090909]">

        <div className="mx-auto max-w-[1720px] px-6 py-8 lg:px-10 xl:px-12">

          <Link

            href={fromCRM ? "/admin/imoveis" : backUrl}

            className={fromCRM ? "inline-flex min-h-12 items-center justify-center border border-amber-500 px-5 text-xs font-bold text-amber-300 transition hover:bg-amber-500 hover:text-black" : "text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400 transition hover:text-amber-300"}

          >

            {fromCRM ? "← Voltar para a administração" : "← Voltar para imóveis"}

          </Link>

        </div>

      </section>



      <section className="mx-auto max-w-[1720px] px-6 py-10 lg:px-10 xl:px-12">

        <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_420px]">

          <div>

            <PropertyLeadExperience

              images={

                safeGalleryImages

              }

              aiImageIndexes={

                aiImageIndexes

              }

              propertyTitle={

                currentProperty.title

              }

              propertyCode={

                currentProperty.code

              }

              tag={tag}
              contactCopy={contactCopy}

            />

          </div>



          <aside className="h-fit border border-white/10 bg-[#0a0a0a] p-7 xl:sticky xl:top-6">

            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">

              {tag}

            </p>



            <h1 className="mt-4 font-serif text-4xl font-normal leading-[1.08]">

              {currentProperty.title}

            </h1>

            <PublicPropertyShare code={currentProperty.code} title={currentProperty.title} />

            {currentProperty.propertyUse && (
              <p className="mt-4 text-sm text-amber-400">
                Uso: {propertyUseLabels[currentProperty.propertyUse]}
              </p>
            )}



            <p className="mt-4 text-sm leading-7 text-zinc-400">

              {location}

            </p>



            {isLand ? (
              landArea !== null && landArea > 0 ? (
                <div className="mt-8 border-y border-white/10 py-6">
                  <strong className="block font-serif text-2xl font-normal">
                    {formatArea(currentProperty.landArea)}
                  </strong>
                  <span className="mt-2 block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                    Área do terreno
                  </span>
                </div>
              ) : null
            ) : (
            <div className="mt-8 grid grid-cols-3 gap-4 border-y border-white/10 py-6">

              <div>

                <strong className="block font-serif text-2xl font-normal">

                  {formatAreaOptions(currentProperty.areaOptions) ?? formatArea(currentProperty.area)}

                </strong>



                <span className="mt-2 block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                  {currentProperty.areaOptions.length > 1 ? "Plantas disponíveis" : "Área"}

                </span>

              </div>



              <div>

                <strong className="block font-serif text-2xl font-normal">

                  {currentProperty.suites >

                  0

                    ? currentProperty.suites

                    : currentProperty.bedrooms}

                </strong>



                <span className="mt-2 block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                  {currentProperty.suites >

                  0

                    ? "Suítes"

                    : "Dormitórios"}

                </span>

              </div>



              <div>

                <strong className="block font-serif text-2xl font-normal">

                  {

                    currentProperty.parking

                  }

                </strong>



                <span className="mt-2 block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                  Vagas

                </span>

              </div>

            </div>



            )}

            <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-5 text-sm">

              {!isApartment && !isLand ? (

                <div className="border-b border-white/10 pb-4">

                  <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                    Área do terreno

                  </span>



                  <strong className="mt-2 block font-medium text-white">

                    {formatArea(

                      currentProperty.landArea,

                    )}

                  </strong>

                </div>

              ) : null}



              {!isLand && (
              <>
              <div className="border-b border-white/10 pb-4">

                <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                  Dormitórios

                </span>



                <strong className="mt-2 block font-medium text-white">

                  {

                    currentProperty.bedrooms

                  }

                </strong>

              </div>



              <div className="border-b border-white/10 pb-4">

                <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                  Banheiros

                </span>



                <strong className="mt-2 block font-medium text-white">

                  {currentProperty.bathrooms ||

                    "Consulte"}

                </strong>

              </div>



              </>
              )}
              {priceVisibility.condominium && (
              <div className="border-b border-white/10 pb-4">

                <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                  Condomínio

                </span>



                <strong className="mt-2 block font-medium text-white">

                  {formatCurrency(

                    currentProperty.condominium,

                  )}

                </strong>

              </div>
              )}



              <div className="border-b border-white/10 pb-4">

                <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                  {iptuLabel(currentProperty.iptuPeriod)}

                </span>



                <strong className="mt-2 block font-medium text-white">

                  {formatCurrency(

                    currentProperty.iptu,

                  )}

                </strong>

              </div>



              <div className="border-b border-white/10 pb-4">

                <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">

                  Disponibilidade

                </span>



                <strong className="mt-2 block font-medium text-white">

                  Disponível

                </strong>

              </div>

            </div>



            <div className="mt-7 space-y-4 text-sm text-zinc-400">

              <p>

                <span className="text-zinc-500">

                  Referência:

                </span>{" "}



                <strong className="font-medium text-white">

                  {

                    currentProperty.code

                  }

                </strong>

              </p>



              <p>

                <span className="text-zinc-500">

                  Localização:

                </span>{" "}



                <strong className="font-medium text-white">

                  {location}

                </strong>

              </p>

            </div>



            {currentProperty.purpose !==

            "LOCACAO" ? (

              <div className="mt-8 border border-amber-500/25 bg-black/40 p-5">

                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">

                  Valor de venda

                </p>



                <p className="mt-2 font-serif text-3xl text-amber-400">

                  {

                    displayedSalePrice

                  }

                </p>



                {showStartingSalePrice ? (

                  <p className="mt-2 text-sm text-zinc-400">

                    * Consulte condições e valores.

                  </p>

                ) : null}

              </div>

            ) : null}



            {currentProperty.purpose !==

            "VENDA" ? (

              <div className="mt-4 border border-amber-500/25 bg-black/40 p-5">

                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">

                  Valor de locação

                </p>



                <p className="mt-2 font-serif text-3xl text-amber-400">

                  {rentalPrice}

                </p>

              </div>

            ) : null}



            <p className="mt-3 text-xs leading-5 text-zinc-500">

              Consulte condições

              comerciais e

              disponibilidade.

            </p>



            {priceVisibility.pricePerSquareMeter && (<>
            {currentProperty.purpose ===

            "VENDA_E_LOCACAO" ? (

              <div className="mt-6 space-y-4">

                <div className="border border-white/10 bg-[#111] p-5">

                  <p className="mb-5 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">

                    Análise de venda

                  </p>



                  <div className="grid gap-5 md:grid-cols-2">

                    <div>

                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">

                        Valor do m²

                      </p>



                      <p className="mt-2 font-serif text-2xl text-white">

                        {

                          displayedSalePricePerSquareMeter

                        }

                      </p>



                      <p className="mt-3 text-xs leading-5 text-zinc-500">

                        Calculado com base no preço anunciado e na área informada no cadastro.
                        {showStartingSalePrice ? (
                          <>
                            <br />
                            * Consulte condições e valores.
                          </>
                        ) : null}

                      </p>

                    </div>



                    <div className="border-t border-white/10 pt-5 md:border-l md:border-t-0 md:pl-5 md:pt-0">

                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">

                        Referência de Mercado B&amp;B

                      </p>



                      {formattedSaleReferenceRange ? (

                        <p className="mt-2 font-serif text-2xl text-amber-400">

                          {

                            formattedSaleReferenceRange

                          }

                        </p>

                      ) : null}



                      <p className="mt-3 text-xs leading-5 text-zinc-500">

                        Estimativa elaborada a partir de pesquisa periódica em portais imobiliários, ofertas públicas e imóveis comparáveis. Valores anunciados podem diferir dos valores efetivamente negociados.

                      </p>

                    </div>

                  </div>

                </div>



                <div className="border border-white/10 bg-[#111] p-5">

                  <p className="mb-5 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">

                    Análise de locação

                  </p>



                  <div className="grid gap-5 md:grid-cols-2">

                    <div>

                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">

                        Valor do m²

                      </p>



                      <p className="mt-2 font-serif text-2xl text-white">

                        {

                          displayedRentalPricePerSquareMeter

                        }

                      </p>



                      <p className="mt-3 text-xs leading-5 text-zinc-500">

                        Calculado com base no preço anunciado e na área informada no cadastro.

                      </p>

                    </div>



                    <div className="border-t border-white/10 pt-5 md:border-l md:border-t-0 md:pl-5 md:pt-0">

                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">

                        Referência de Mercado B&amp;B

                      </p>



                      {formattedRentalReferenceRange ? (

                        <p className="mt-2 font-serif text-2xl text-amber-400">

                          {

                            formattedRentalReferenceRange

                          }

                        </p>

                      ) : null}



                      <p className="mt-3 text-xs leading-5 text-zinc-500">

                        Estimativa elaborada a partir de pesquisa periódica em portais imobiliários, ofertas públicas e imóveis comparáveis. Valores anunciados podem diferir dos valores efetivamente negociados.

                      </p>

                    </div>

                  </div>

                </div>

              </div>

            ) : (

              <div className="mt-6 border border-white/10 bg-[#111] p-5">

                <div className="grid gap-5 md:grid-cols-2">

                  <div>

                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">

                      Valor do m²

                    </p>



                    <p className="mt-2 font-serif text-2xl text-white">

                      {currentProperty.purpose ===

                      "LOCACAO"

                        ? displayedRentalPricePerSquareMeter

                        : displayedSalePricePerSquareMeter}

                    </p>



                    <p className="mt-3 text-xs leading-5 text-zinc-500">

                      Calculado com base no preço anunciado e na área informada no cadastro.
                      {showStartingSalePrice ? (
                        <>
                          <br />
                          * Consulte condições e valores.
                        </>
                      ) : null}

                    </p>

                  </div>



                  <div className="border-t border-white/10 pt-5 md:border-l md:border-t-0 md:pl-5 md:pt-0">

                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">

                      Referência de Mercado B&amp;B

                    </p>



                    {(currentProperty.purpose ===

                    "LOCACAO"

                      ? formattedRentalReferenceRange

                      : formattedSaleReferenceRange) ? (

                      <p className="mt-2 font-serif text-2xl text-amber-400">

                        {currentProperty.purpose ===

                        "LOCACAO"

                          ? formattedRentalReferenceRange

                          : formattedSaleReferenceRange}

                      </p>

                    ) : null}



                    <p className="mt-3 text-xs leading-5 text-zinc-500">

                      Estimativa elaborada a partir de pesquisa periódica em portais imobiliários, ofertas públicas e imóveis comparáveis. Valores anunciados podem diferir dos valores efetivamente negociados.

                    </p>

                  </div>

                </div>

              </div>

            )}



            </>)}

            <a

              href={scheduleUrl}

              className="mt-6 inline-flex min-h-16 w-full items-center justify-center bg-amber-500 px-7 text-center text-xs font-bold uppercase tracking-[0.18em] text-black transition hover:bg-amber-400"

            >

              Agendar visita

            </a>



            <div className="mt-6">
              <h2 className="font-serif text-2xl">{contactCopy.heading}</h2>
              <p className="mt-3 text-sm leading-7 text-zinc-400">{contactCopy.description}</p>
              <p className="mt-3 text-sm text-zinc-400">Referência: {currentProperty.code}.</p>
            </div>

            <PropertyContactButton propertyCode={currentProperty.code} label={contactCopy.button} />

            <TrackedWhatsAppLink

              href={`https://wa.me/5512978140636?text=${whatsappMessage}`}

              target="_blank"

              rel="noreferrer"

              className="mt-4 inline-flex min-h-12 w-full items-center justify-center px-4 text-center text-xs text-zinc-300 underline underline-offset-4 transition hover:text-amber-400"

            >

              Falar pelo WhatsApp

            </TrackedWhatsAppLink>



            <p className="mt-6 text-center text-[10px] leading-5 text-zinc-500">

              Nós analisamos cada imóvel antes de indicá-lo aos nossos clientes. Durante o atendimento, apresentaremos nossa avaliação consultiva.

            </p>

          </aside>

        </div>

      </section>



      <section className="mx-auto grid max-w-[1720px] gap-12 px-6 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:px-10 xl:px-12">

        <div>

          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">

            Sobre o imóvel

          </p>



          <h2 className="mt-3 font-serif text-4xl font-normal">

            {currentProperty.title}

          </h2>



          <div className="mt-7 whitespace-pre-line text-base leading-8 text-zinc-400">

            {currentProperty.description ||

              "Entre em contato com a B&B Consultoria Imobiliária para receber a apresentação completa deste imóvel."}

          </div>

        </div>



        <div className="border border-white/10 bg-[#0a0a0a] p-7">

          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">

            Diferenciais analisados

          </p>



          <div className="mt-6 space-y-4">

            {analyzedDifferentials.map(

              (item) => (

                <div

                  key={item}

                  className="flex items-center gap-4 border-b border-white/10 pb-4 last:border-0 last:pb-0"

                >

                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-amber-500 text-xs text-amber-400">

                    ✓

                  </span>



                  <span className="text-sm text-zinc-300">

                    {item}

                  </span>

                </div>

              ),

            )}

          </div>

        </div>

      </section>



      <section className="border-y border-white/10 bg-[#090909]">

        <div className="mx-auto max-w-[1720px] px-6 py-16 lg:px-10 xl:px-12">

          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">

            Características

          </p>



          <h2 className="mt-3 font-serif text-4xl font-normal">

            Estrutura e diferenciais do imóvel

          </h2>



          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            {features.map(

              (

                feature,

                index,

              ) => (

                <div

                  key={`${feature}-${index}`}

                  className="flex min-h-20 items-center gap-4 border border-white/10 bg-black/30 px-5 py-4"

                >

                  <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-amber-500/60 text-sm text-amber-400">

                    ✓

                  </span>



                  <span className="text-sm text-zinc-300">

                    {feature}

                  </span>

                </div>

              ),

            )}

          </div>

        </div>

      </section>



      {publicMapLocation ? (

        <ApproximateLocationMap

          latitude={

            publicMapLocation.latitude

          }

          longitude={

            publicMapLocation.longitude

          }

          radiusMeters={

            publicMapLocation.radiusMeters

          }

          neighborhood={

            currentProperty.neighborhood

          }

          city={

            currentProperty.city

          }

        />

      ) : null}



      {relatedCards.length >

      0 ? (

        <section className="mx-auto max-w-[1720px] px-6 py-16 lg:px-10 xl:px-12">

          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">

            Outras oportunidades

          </p>



          <div className="mt-4 flex items-end justify-between gap-6">

            <h2 className="font-serif text-4xl font-normal">

              Imóveis semelhantes

            </h2>



            <Link

              href={backUrl}

              className="hidden border-b border-amber-500 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400 sm:inline-flex"

            >

              Ver todos →

            </Link>

          </div>



          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">

            {relatedCards.map(

              (item) => (

                <PropertyCard

                  key={

                    item.code

                  }

                  code={

                    item.code

                  }

                  title={

                    item.title

                  }

                  location={

                    item.location

                  }

                  price={

                    item.price

                  }

                  image={

                    item.image

                  }

                  tag={

                    item.tag

                  }

                  propertyType={

                    item.propertyType

                  }

                  area={

                    item.area

                  }

                  bedrooms={

                    item.bedrooms

                  }

                  suites={

                    item.suites

                  }

                  parking={

                    item.parking

                  }

                />

              ),

            )}

          </div>

        </section>

      ) : null}



      <Footer />

    </main>

  );

}
