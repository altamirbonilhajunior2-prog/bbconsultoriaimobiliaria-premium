import type { Metadata } from "next";
import SigningPage from "./SigningPage";
export const metadata: Metadata = {
  title: "Preencher e assinar ficha",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  openGraph: { title: "Ficha B&B para preencher e assinar", description: "Preencha, confira e assine com o dedo. Baixe o PDF assinado ao concluir.", images: [] },
};
export default function Page() { return <SigningPage />; }
