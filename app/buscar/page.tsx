import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PropertySearch from "../components/PropertySearch";
import { prisma } from "../../lib/prisma";
import { publicReferenceWhere } from "../../lib/property-reference";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Buscar imóvel por referência",
  robots: { index: false, follow: true },
};

export default async function ReferenceSearchPage({ searchParams }: {
  searchParams: Promise<{ referencia?: string | string[] }>;
}) {
  const params = await searchParams;
  const reference = Array.isArray(params.referencia)
    ? params.referencia[0] ?? ""
    : params.referencia ?? "";
  const where = publicReferenceWhere(reference);
  const property = where
    ? await prisma.property.findFirst({ where, select: { code: true } })
    : null;

  if (property) redirect(`/imovel/${encodeURIComponent(property.code.toLowerCase())}`);

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#050505] text-white">
      <Header />
      <section className="mx-auto max-w-[1720px] px-5 py-12 sm:px-6 lg:px-8">
        <h1 className="font-serif text-3xl sm:text-4xl">
          Nenhum imóvel encontrado com essa referência.
        </h1>
        <p className="mt-4 text-sm leading-6 text-zinc-400">
          Confira o código informado e tente novamente. A busca mostra somente imóveis publicados no portal.
        </p>
        <Link href="/" className="mt-5 inline-block text-sm text-amber-400 underline">
          Voltar para a página inicial
        </Link>
      </section>
      <Suspense fallback={<p className="px-5 py-6">Carregando filtros…</p>}>
        <PropertySearch />
      </Suspense>
      <Footer />
    </main>
  );
}
