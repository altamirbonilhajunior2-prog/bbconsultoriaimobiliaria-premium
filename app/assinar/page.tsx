import type { Metadata } from "next";
import SigningPage from "./SigningPage";
export async function generateMetadata({ searchParams }: {
  searchParams: Promise<{ tipo?: string | string[]; ref?: string | string[] }>;
}): Promise<Metadata> {
  // Only the document type and property reference are public; never client data or access tokens.
  const { tipo, ref } = await searchParams;
  const reference = typeof ref === "string" && /^[a-zA-Z0-9-]{1,30}$/.test(ref) ? ref.toUpperCase() : "";
  const sheetTitle = tipo === "visita" ? "Ficha de visita"
    : tipo === "proposta" || tipo === "proposta-locacao" ? "Ficha de proposta"
    : "Ficha B&B para preencher e assinar";
  const title = reference ? `${sheetTitle} — ${reference}` : sheetTitle;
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
