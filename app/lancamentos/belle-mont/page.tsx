import type { Metadata } from "next";
import Image from "next/image";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { propertyContactCopy } from "../../../lib/property-contact";

export const metadata: Metadata = {
  title: "Belle Mont em Campos do Jordão",
  description: "Conheça o Belle Mont no Jardim Monte Belo: studios e duplex de 40 a 62 m² privativos, com 1 vaga. Receba as plantas com a B&B.",
  alternates: { canonical: "/lancamentos/belle-mont" },
  openGraph: { title: "Belle Mont em Campos do Jordão", images: ["/belle-mont/fachada.jpg"] },
};

const contactCopy = propertyContactCopy({ title: "Belle Mont em Campos do Jordão", purpose: "VENDA", developmentName: "Belle Mont, em Campos do Jordão" });
const whatsapp = "https://wa.me/5512978140636?text=" + encodeURIComponent(contactCopy.message);
const plans = [{name:"Studio",area:40,image:"studio"},{name:"Duplex",area:58,image:"duplex-58"},{name:"Duplex",area:62,image:"duplex-62"}];

export default function BelleMontPage() {
  return <><Header/><main className="bg-[#f1ebdd] text-[#29392f]">
    <section className="mx-auto max-w-6xl px-6 py-12 md:py-20">
      <p className="text-sm font-semibold uppercase tracking-[0.2em]">Lançamento • Jardim Monte Belo • Campos do Jordão</p>
      <h1 className="mt-5 font-serif text-5xl md:text-7xl">Belle Mont</h1>
      <p className="mt-5 font-serif text-3xl md:text-5xl">Seu refúgio na serra.</p>
      <p className="mt-6 max-w-2xl text-lg">Studios e duplex de 40 a 62 m² privativos, com 1 vaga de garagem. Conheça as plantas e imagine seus dias em Campos do Jordão.</p>
      <div className="mt-8 flex flex-wrap gap-4"><a href="#plantas" className="rounded bg-[#29392f] px-7 py-4 font-semibold text-white">Conhecer as plantas</a><a href={whatsapp} target="_blank" rel="noopener noreferrer" className="rounded border border-[#29392f] px-7 py-4 font-semibold">{contactCopy.button}</a></div>
      <Image src="/belle-mont/fachada.jpg" alt="Perspectiva artística da fachada do Belle Mont à noite" width={1280} height={714} priority sizes="(max-width: 768px) 100vw, 1100px" className="mt-10 h-auto w-full rounded-lg"/>
      <p className="mt-2 text-xs">Perspectiva artística.</p>
    </section>
    <section className="mx-auto max-w-6xl px-6 pb-16"><h2 className="mb-7 font-serif text-4xl">Um convite a desacelerar.</h2><div className="grid gap-6 md:grid-cols-2">{["estar","dormitorio","cozinha","ambiente"].map((name)=><figure key={name}><Image src={`/belle-mont/${name}.jpg`} alt={`Perspectiva artística de ${name === "dormitorio" ? "dormitório" : name === "cozinha" ? "cozinha" : "ambiente de estar"} no Belle Mont`} width={1600} height={905} sizes="(max-width: 768px) 100vw, 550px" className="h-auto w-full rounded-lg"/><figcaption className="mt-2 text-xs">Perspectiva artística. Mobiliário e decoração ilustrativos.</figcaption></figure>)}</div></section>
    <section id="plantas" className="mx-auto max-w-6xl scroll-mt-8 px-6 pb-16"><h2 className="font-serif text-4xl">Qual planta combina com você?</h2><div className="mt-8 grid gap-6 md:grid-cols-3">{plans.map(plan=><article key={plan.area} className="rounded-lg border border-[#d3c7b4] bg-white p-5"><h3 className="font-serif text-2xl">{plan.name} • {plan.area} m²</h3><p className="mt-2 text-sm">Área privativa • 1 vaga de garagem</p><a href={`/belle-mont/${plan.image}.jpg`} target="_blank" rel="noopener noreferrer" aria-label={`Ampliar planta de ${plan.area} m²`}><Image src={`/belle-mont/${plan.image}.jpg`} alt={`Layout ilustrativo do ${plan.name.toLowerCase()} de ${plan.area} m² privativos`} width={1000} height={1000} className="mt-4 h-80 w-full object-contain" sizes="(max-width: 768px) 100vw, 350px"/></a><p className="mt-2 text-xs">Layout ilustrativo. Toque na planta para ampliar.</p></article>)}</div></section>
    <section className="bg-[#29392f] px-6 py-14 text-center text-white"><h2 className="font-serif text-4xl">{contactCopy.heading}</h2><p className="mx-auto mt-5 max-w-xl">{contactCopy.description}</p><a href={whatsapp} target="_blank" rel="noopener noreferrer" className="mt-7 inline-block rounded bg-[#f1ebdd] px-7 py-4 font-semibold text-[#29392f]">{contactCopy.button}</a><p className="mx-auto mt-8 max-w-3xl text-xs leading-6">Imagens e plantas ilustrativas. Consulte disponibilidade, memorial descritivo e documentos do empreendimento. Mobiliário, decoração e equipamentos nas perspectivas não representam itens necessariamente incluídos na unidade.</p></section>
  </main><Footer/></>;
}
