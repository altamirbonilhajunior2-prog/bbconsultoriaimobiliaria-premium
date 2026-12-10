import { Suspense } from "react";
import HomeHeroImage from "./HomeHeroImage";
import PropertySearch from "./PropertySearch";

export type HomePropertyType =
  | "Todos os tipos"
  | "Casa"
  | "Apartamento"
  | "Prédio"
  | "Pousada"
  | "Hotel"
  | "Cobertura"
  | "Terreno"
  | "Comercial"
  | "Chácara"
  | "Fazenda"
  | "Sítio"
  | "Área Rural";

export type HomeLocation = string;

export type HomePriceRange =
  | "Qualquer valor"
  | "Até R$ 1 milhão"
  | "Até R$ 2 milhões"
  | "Até R$ 3 milhões"
  | "Acima de R$ 3 milhões";

export type HomeSearchState = {
  propertyType: HomePropertyType;
  location: HomeLocation;
  priceRange: HomePriceRange;
};


export default function HomeSearchExperience() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-black sm:min-h-[420px] lg:min-h-[520px]">
        <HomeHeroImage />
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/20" />
        <div className="relative mx-auto max-w-[1720px] px-5 py-7 sm:px-6 sm:py-10 lg:px-8 xl:px-10">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">Conexões que constroem patrimônio</p>
          <h1 className="mt-3 max-w-3xl font-serif text-[26px] leading-tight text-white sm:text-4xl lg:text-5xl">Imóveis em São José dos Campos, Vale do Paraíba, Serra da Mantiqueira e Litoral Norte.</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-200 sm:text-base">Encontre seu próximo imóvel com a seleção e o atendimento da B&amp;B.</p>
          <p className="mt-3 max-w-3xl text-sm font-semibold leading-6 text-[#FFD700] sm:text-base lg:text-xl lg:leading-8">Mais que imóveis. Consultoria para grandes decisões. Construindo valor. Realizando sonhos.</p>
        </div>
      </section>
      <Suspense fallback={<div className="h-64 animate-pulse border-b border-white/10 bg-[#111111] md:h-40" />}>
        <PropertySearch compact />
      </Suspense>
    </>
  );
}
