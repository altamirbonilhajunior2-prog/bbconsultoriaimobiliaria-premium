import type { Metadata } from "next";
import SigningPage from "./SigningPage";
export const metadata: Metadata = {
  title: "Preencher e assinar ficha",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  openGraph: {
    title: "Ficha B&B para preencher e assinar",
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
    title: "Ficha B&B para preencher e assinar",
    description: "Preencha, confira e assine com o dedo. Baixe o PDF assinado ao concluir.",
    images: ["https://www.bbconsultoriaimoveis.com.br/bb-icon-512.png"],
  },
};
export default function Page() { return <SigningPage />; }
