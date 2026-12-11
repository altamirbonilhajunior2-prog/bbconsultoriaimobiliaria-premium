import type { Metadata } from "next";
import SigningPage from "./SigningPage";
export async function generateMetadata({ searchParams }: {
  searchParams: Promise<{ tipo?: string | string[] }>;
}): Promise<Metadata> {
  // Only the document type is public. The access token stays in the URL fragment.
  const { tipo } = await searchParams;
  const title = tipo === "visita" ? "Ficha de visita"
    : tipo === "proposta" || tipo === "proposta-locacao" ? "Ficha de proposta"
    : "Ficha B&B para preencher e assinar";
  return {
    title,
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
    openGraph: {
      title,
      description: "Preencha, confira e assine com o dedo. Baixe o PDF assinado ao concluir.",
      images: [{
        url: "https://www.bbconsultoriaimoveis.com.br/bb-icon-512.png",
        width: 512,
        height: 512,
        type: "image/png",
        alt: "B&B Consultoria Imobiliária",
      }],
    },
    twitter: {
      card: "summary",
      title,
      description: "Preencha, confira e assine com o dedo. Baixe o PDF assinado ao concluir.",
      images: ["https://www.bbconsultoriaimoveis.com.br/bb-icon-512.png"],
    },
  };
}
export default function Page() { return <SigningPage />; }
