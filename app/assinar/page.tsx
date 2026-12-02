import type { Metadata } from "next";
import SigningPage from "./SigningPage";
export const metadata: Metadata = {
  title: "Assinar ficha",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  openGraph: { title: "Ficha B&B para assinatura", description: "Abra a ficha para conferir os dados e assinar.", images: [] },
};
export default function Page() { return <SigningPage />; }
