import Link from "next/link";

import { getAccessContext } from "../../../lib/admin/access";
import { prisma } from "../../../lib/prisma";
import { contactSearchSql } from "../../../lib/admin/contact-search";
import { GOOGLE_ADS_SOURCE_PREFIX } from "../../../lib/leads/google-ads";
import { META_LEADS_SOURCE_PREFIX } from "../../../lib/leads/meta";

import ContactLeadButton from "./ContactLeadButton";
import AttendClientButton from "./AttendClientButton";
import LeadFormSummary from "./LeadFormSummary";
import { pendingLeadWhere } from "../../../lib/clients/contact-lead";
import DeleteLeadButton from "./DeleteLeadButton";
import DeleteWhatsAppIntentButton from "./DeleteWhatsAppIntentButton";

import {
  contactPortalLeadAction,
  deletePortalLeadAction,
  deleteWhatsAppLeadIntentAction,
  updatePortalLeadAction,
} from "./actions";

export const dynamic = "force-dynamic";

const statusLabels = {
  NOVO: "Novo",
  CONTATADO: "Contatado",
  QUALIFICADO: "Cliente qualificado",
  VISITA_AGENDADA: "Visita agendada",
  PROPOSTA: "Proposta",
  EM_NEGOCIACAO: "Em negociação",
  CONVERTIDO: "Negócio concluído",
  ENCERRADO: "Encerrado",
} as const;

const clientStatusLabels = {
  ATIVO: "Ativo",
  INATIVO: "Inativo",
  CONVERTIDO: "Convertido",
} as const;

const statusOptions = Object.entries(
  statusLabels,
);

function formatPhone(phone: string) {
  const digits =
    phone.replace(/\D/g, "");

  const local =
    digits.startsWith("55")
      ? digits.slice(2)
      : digits;

  if (local.length !== 11) {
    return phone;
  }

  return `(${local.slice(
    0,
    2,
  )}) ${local.slice(
    2,
    7,
  )}-${local.slice(7)}`;
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat(
    "pt-BR",
    {
      dateStyle: "short",
      timeStyle: "short",
      timeZone:
        "America/Sao_Paulo",
    },
  ).format(value);
}

function getSourceLabel(
  source: string | null,
  campaign: string | null,
) {
  if (
    campaign &&
    source
  ) {
    return `${source} · ${campaign}`;
  }

  return (
    campaign ||
    source ||
    "Acesso direto ao portal"
  );
}

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{q?: string | string[]; contatos?: string; clientes?: string}> }) {
  const params = await searchParams;
  const query = (Array.isArray(params.q) ? params.q[0] : params.q ?? "").trim().slice(0,180);
  const history = params.contatos === "historico";
  const inactive = params.clientes === "inativos";
  const clientTabUrl = (showInactive: boolean) => `/admin/clientes?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(history ? { contatos: "historico" } : {}), ...(showInactive ? { clientes: "inativos" } : {}) })}#carteira`;
  const contactTabUrl = (showHistory: boolean) => `/admin/clientes?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(showHistory ? { contatos: "historico" } : {}), ...(inactive ? { clientes: "inativos" } : {}) })}#contatos`;
  const access =
    await getAccessContext();

  const clientWhere =
    access.isAdmin
      ? {}
      : {
          agentId:
            access.agentId ??
            -1,
        };

  const leadWhere =
    access.isAdmin
      ? {}
      : {
          agentId:
            access.agentId ??
            -1,
        };

  const [matchingClients, matchingLeads] = query ? await Promise.all([
    prisma.$queryRaw<{id:number}[]>(contactSearchSql("Client", query, access)),
    prisma.$queryRaw<{id:number}[]>(contactSearchSql("PortalLead", query, access)),
  ]) : [null, null];

  const [
    leads,
    clientRecords,
    total,
    newLeads,
    visits,
    converted,
    clients,
    whatsAppLeadIntents,
  ] = await Promise.all([
    prisma.portalLead.findMany({
      where: { ...leadWhere, ...(history ? { status: { not: "NOVO" as const } } : pendingLeadWhere), ...(matchingLeads ? { id: { in: matchingLeads.map(item => item.id) } } : {}) },

      orderBy: {
        createdAt: "desc",
      },

      take: 250,
    }),

    prisma.client.findMany({
      where: { ...clientWhere, status: inactive ? "INATIVO" : { not: "INATIVO" }, ...(matchingClients ? { id: { in: matchingClients.map(item => item.id) } } : {}) },

      orderBy: {
        updatedAt: "desc",
      },

      take: 250,

      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        status: true,
        createdAt: true,
        updatedAt: true,

        _count: {
          select: {
            portalLeads: true,
            visits: true,
            proposals: true,
            rentalProposals: true,
            commercialEvents: true,
          },
        },
      },
    }),

    prisma.portalLead.count({
      where:
        leadWhere,
    }),

    prisma.portalLead.count({
      where: {
        ...leadWhere,
        status: "NOVO",
      },
    }),

    prisma.portalLead.count({
      where: {
        ...leadWhere,
        status:
          "VISITA_AGENDADA",
      },
    }),

    prisma.portalLead.count({
      where: {
        ...leadWhere,
        status: "CONVERTIDO",
      },
    }),

    prisma.client.count({
      where:
        clientWhere,
    }),

    prisma.whatsAppLeadIntent.findMany({
      orderBy: {
        createdAt: "desc",
      },

      take: 100,

      select: {
        id: true,
        propertyCode: true,
        sourcePage: true,
        referrer: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true,
        utmTerm: true,
        utmContent: true,
        gclid: true,
        createdAt: true,

        property: {
          select: {
            title: true,
          },
        },
      },
    }),
  ]);

  const indicators = [
    {
      label:
        "Contatos recebidos (total)",
      value: total,
    },
    {
      label:
        "Leads pendentes",
      value: newLeads,
    },
    {
      label:
        "Contatos via WhatsApp",
      value:
        whatsAppLeadIntents.length,
    },
    {
      label:
        "Clientes cadastrados",
      value: clients,
    },
    {
      label:
        "Visitas agendadas",
      value: visits,
    },
    {
      label:
        "Negócios concluídos",
      value: converted,
    },
  ];

  return (
    <main className="min-h-screen bg-[#050505] text-white">
      <div className="mx-auto max-w-[1500px] px-6 py-12 lg:px-10">
        <header className="border-b border-white/10 pb-8">
          <Link
            href="/admin"
            className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400"
          >
            Voltar para administração
          </Link>

          <p className="mt-7 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">
            Relacionamento comercial
          </p>

          <h1 className="mt-3 font-serif text-3xl sm:text-5xl">
            CLIENTES/LEADS
          </h1>

          <p className="mt-4 max-w-3xl text-sm leading-7 text-zinc-400">
            Acompanhe os contatos
            recebidos pelo portal ou cadastrados manualmente,
            converta leads
            qualificados em clientes
            e mantenha o histórico
            comercial da B&amp;B
            centralizado no CRM.
          </p>
          <Link href="/admin/clientes/novo" className="mt-6 inline-flex min-h-12 items-center justify-center rounded bg-amber-500 px-6 text-sm font-bold text-black hover:bg-amber-400">
            Novo cliente
          </Link>
        </header>

        <form role="search" action="/admin/clientes" method="get" className="mt-8 border border-amber-500/20 bg-[#0b0b0b] p-5">
          {history && <input type="hidden" name="contatos" value="historico" />}
          {inactive && <input type="hidden" name="clientes" value="inativos" />}
          <label htmlFor="contact-search" className="block text-sm font-semibold text-amber-400">Buscar cliente ou lead por nome ou telefone</label>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
            <input id="contact-search" key={query} type="search" name="q" defaultValue={query} maxLength={180} placeholder="Ex.: Lara ou (12) 99999-1234" className="min-h-12 min-w-0 flex-1 rounded border border-white/20 bg-[#111] px-4 text-sm text-white outline-none focus:border-amber-500" />
            <button type="submit" className="min-h-12 rounded bg-amber-500 px-6 text-sm font-bold text-black hover:bg-amber-400">Buscar</button>
            {query && <Link href={inactive ? "/admin/clientes?clientes=inativos" : "/admin/clientes"} className="inline-flex min-h-12 items-center justify-center px-3 text-sm text-zinc-300 underline">Limpar busca</Link>}
          </div>
          {query && <p className="mt-3 text-xs text-zinc-400">{clientRecords.length} cliente(s) e {leads.length} contato(s) {history ? "no histórico" : "pendente(s)"} para “{query}”. Até 250 resultados por lista. Os indicadores mostram os totais da carteira. Cliques anônimos no WhatsApp não possuem nome ou telefone para esta busca.</p>}
        </form>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
          {indicators.map(
            (indicator) => (
              <article
                key={
                  indicator.label
                }
                className="border border-white/10 bg-[#0b0b0b] p-6"
              >
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                  {
                    indicator.label
                  }
                </p>

                <p className="mt-3 font-serif text-4xl">
                  {
                    indicator.value
                  }
                </p>
              </article>
            ),
          )}
        </section>

        <section id="carteira" className="mt-10 scroll-mt-6">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">
                Carteira comercial
              </p>

              <h2 className="mt-2 font-serif text-3xl">
                {inactive ? "Clientes inativos" : "Clientes ativos"}
              </h2>
            </div>

            <p className="text-xs text-zinc-500">
              {clientRecords.length}{" "}
              cliente
              {clientRecords.length ===
              1
                ? ""
                : "s"}
            </p>
          </div>

          <nav aria-label="Situação dos clientes" className="mb-5 flex flex-wrap gap-3">
            <Link href={clientTabUrl(false)} aria-current={!inactive ? "page" : undefined} className={`min-h-11 border px-4 py-3 text-sm ${!inactive ? "border-amber-500 text-amber-400" : "border-white/20 text-zinc-300"}`}>Clientes ativos</Link>
            <Link href={clientTabUrl(true)} aria-current={inactive ? "page" : undefined} className={`min-h-11 border px-4 py-3 text-sm ${inactive ? "border-amber-500 text-amber-400" : "border-white/20 text-zinc-300"}`}>Clientes inativos</Link>
          </nav>
          {inactive && <p className="mb-5 text-sm text-zinc-400">Cadastros e históricos preservados. Abra a ficha para consultar ou reativar o cliente.</p>}
          {clientRecords.length ===
          0 ? (
            <div className="border border-white/10 bg-[#0a0a0a] p-10 text-center text-zinc-400">
              {query ? "Nenhum cliente encontrado para esta busca." : inactive ? "Nenhum cliente inativo." : "Nenhum cliente ativo. Consulte Clientes inativos ou clique em Novo cliente."}
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {clientRecords.map(
                (client) => {
                  const proposalCount =
                    client._count
                      .proposals +
                    client._count
                      .rentalProposals;

                  return (
                    <article
                      key={client.id}
                      className="border border-white/10 bg-[#0a0a0a] p-6"
                    >
                      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                              {
                                clientStatusLabels[
                                  client
                                    .status
                                ]
                              }
                            </span>

                            <span className="text-xs text-zinc-600">
                              Cliente #
                              {client.id}
                            </span>
                          </div>

                          <h3 className="mt-4 font-serif text-3xl">
                            {
                              client.name
                            }
                          </h3>

                          <p className="mt-3 text-sm text-zinc-400">
                            {formatPhone(
                              client.phone,
                            )}
                          </p>

                          {client.email ? (
                            <p className="mt-1 text-xs text-zinc-600">
                              {
                                client.email
                              }
                            </p>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap gap-3">
                          <Link
                            href={`/admin/clientes/${client.id}`}
                            className="inline-flex min-h-11 shrink-0 items-center justify-center border border-amber-500 px-5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400 transition hover:bg-amber-500 hover:text-black"
                          >
                            Abrir ficha
                          </Link>
                          {access.isAdmin && <Link
                            href={`/admin/clientes/${client.id}#situacao-cliente`}
                            className="inline-flex min-h-11 shrink-0 items-center justify-center border border-red-500/40 px-5 text-[10px] font-bold uppercase tracking-[0.14em] text-red-300 transition hover:bg-red-500/10"
                          >{inactive ? "Reativar cliente" : "Marcar como inativo"}</Link>}
                        </div>
                      </div>

                      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 sm:grid-cols-5">
                        <ClientMetric
                          label="Contatos recebidos"
                          value={
                            client
                              ._count
                              .portalLeads
                          }
                        />

                        <ClientMetric
                          label="Visitas"
                          value={
                            client
                              ._count
                              .visits
                          }
                        />

                        <ClientMetric
                          label="Propostas"
                          value={
                            proposalCount
                          }
                        />

                        <ClientMetric
                          label="Eventos"
                          value={
                            client
                              ._count
                              .commercialEvents
                          }
                        />

                        <div className="col-span-2 border border-white/[0.06] bg-white/[0.02] p-3 sm:col-span-1">
                          <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-zinc-600">
                            Atualizado
                          </p>

                          <p className="mt-2 text-[11px] text-zinc-400">
                            {formatDate(
                              client.updatedAt,
                            )}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          )}
        </section>

        <section className="mt-12 border-t border-white/10 pt-10">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
                Intenção de contato
              </p>

              <h2 className="mt-2 font-serif text-3xl">
                Contatos iniciados
                pelo WhatsApp
              </h2>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-500">
                Registros de cliques
                nos botões de
                WhatsApp do portal. O
                clique indica intenção
                de contato, mas não
                confirma que a mensagem
                foi enviada.
              </p>
            </div>

            <p className="text-xs text-zinc-500">
              {
                whatsAppLeadIntents.length
              }{" "}
              registro
              {whatsAppLeadIntents.length ===
              1
                ? ""
                : "s"}
            </p>
          </div>

          {whatsAppLeadIntents.length ===
          0 ? (
            <div className="border border-white/10 bg-[#0a0a0a] p-10 text-center text-zinc-400">
              Nenhum contato iniciado
              pelo WhatsApp foi
              registrado até o
              momento.
            </div>
          ) : (
            <div className="space-y-4">
              {whatsAppLeadIntents.map(
                (intent) => {
                  const hasCampaignData =
                    Boolean(
                      intent.utmSource ||
                        intent.utmMedium ||
                        intent.utmCampaign ||
                        intent.utmTerm ||
                        intent.utmContent ||
                        intent.gclid,
                    );

                  const deleteIntentAction =
                    deleteWhatsAppLeadIntentAction.bind(
                      null,
                      intent.id,
                    );

                  return (
                    <article
                      key={intent.id}
                      className="border border-emerald-500/20 bg-[#0a0a0a] p-6 lg:p-7"
                    >
                      <div className="grid gap-6 lg:grid-cols-[1fr_1fr_1.2fr]">
                        <div>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.15em] text-emerald-300">
                              Clique no
                              WhatsApp
                            </span>

                            <span className="text-xs text-zinc-500">
                              {formatDate(
                                intent.createdAt,
                              )}
                            </span>
                          </div>

                          <h3 className="mt-4 font-serif text-2xl">
                            {intent.propertyCode
                              ? `Imóvel ${intent.propertyCode}`
                              : "Atendimento geral"}
                          </h3>

                          {intent.propertyCode ? (
                            <Link
                              href={`/imovel/${intent.propertyCode.toLowerCase()}`}
                              target="_blank"
                              className="mt-3 inline-flex text-sm font-medium text-amber-400 hover:text-amber-300"
                            >
                              {intent
                                .property
                                ?.title ??
                                "Abrir imóvel"}
                            </Link>
                          ) : null}
                        </div>

                        <div className="text-sm leading-7 text-zinc-400">
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                            Origem
                          </p>

                          <p className="mt-2 font-medium text-white">
                            {getSourceLabel(
                              intent.utmSource,
                              intent.utmCampaign,
                            )}
                          </p>

                          <p className="mt-3 break-all text-xs text-zinc-500">
                            Página:{" "}
                            {
                              intent.sourcePage
                            }
                          </p>

                          {intent.referrer ? (
                            <p className="mt-1 break-all text-xs text-zinc-600">
                              Referência:{" "}
                              {
                                intent.referrer
                              }
                            </p>
                          ) : null}
                        </div>

                        <div className="text-xs leading-6 text-zinc-500">
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                            Campanha /
                            rastreamento
                          </p>

                          {hasCampaignData ? (
                            <div className="mt-2 space-y-1">
                              {intent.utmSource ? (
                                <p>
                                  utm_source:{" "}
                                  <span className="text-zinc-300">
                                    {
                                      intent.utmSource
                                    }
                                  </span>
                                </p>
                              ) : null}

                              {intent.utmMedium ? (
                                <p>
                                  utm_medium:{" "}
                                  <span className="text-zinc-300">
                                    {
                                      intent.utmMedium
                                    }
                                  </span>
                                </p>
                              ) : null}

                              {intent.utmCampaign ? (
                                <p>
                                  utm_campaign:{" "}
                                  <span className="text-zinc-300">
                                    {
                                      intent.utmCampaign
                                    }
                                  </span>
                                </p>
                              ) : null}

                              {intent.utmTerm ? (
                                <p>
                                  utm_term:{" "}
                                  <span className="text-zinc-300">
                                    {
                                      intent.utmTerm
                                    }
                                  </span>
                                </p>
                              ) : null}

                              {intent.utmContent ? (
                                <p>
                                  utm_content:{" "}
                                  <span className="text-zinc-300">
                                    {
                                      intent.utmContent
                                    }
                                  </span>
                                </p>
                              ) : null}

                              {intent.gclid ? (
                                <p className="break-all">
                                  gclid:{" "}
                                  <span className="text-zinc-300">
                                    {
                                      intent.gclid
                                    }
                                  </span>
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <p className="mt-2 text-zinc-600">
                              Sem
                              parâmetros
                              de campanha
                              registrados.
                            </p>
                          )}
                        </div>
                      </div>

                      {access.isAdmin ? (
                        <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
                          <DeleteWhatsAppIntentButton
                            onDelete={
                              deleteIntentAction
                            }
                          />
                        </div>
                      ) : null}
                    </article>
                  );
                },
              )}
            </div>
          )}
        </section>

        <section id="contatos" className="mt-12 border-t border-white/10 pt-10">
          <div className="mb-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">
              Entrada de contatos
            </p>

            <h2 className="mt-2 font-serif text-3xl">
              {history ? "Histórico de contatos" : "Leads pendentes"}
            </h2>
            <p className="mt-3 text-sm text-zinc-400">{history
              ? "Contatos já atendidos ou encerrados. O histórico e os imóveis de interesse permanecem no CRM."
              : "Contatos aguardando atendimento. Após falar com a pessoa, clique em Cliente contatado. Um novo interesse continua pendente mesmo quando a pessoa já tem cadastro."}</p>
            <nav aria-label="Listas de contatos" className="mt-4 flex flex-wrap gap-3">
              <Link href={contactTabUrl(false)} aria-current={!history ? "page" : undefined} className={`min-h-11 border px-4 py-3 text-sm ${!history ? "border-amber-500 text-amber-400" : "border-white/20 text-zinc-300"}`}>Leads pendentes</Link>
              <Link href={contactTabUrl(true)} aria-current={history ? "page" : undefined} className={`min-h-11 border px-4 py-3 text-sm ${history ? "border-amber-500 text-amber-400" : "border-white/20 text-zinc-300"}`}>Histórico de contatos</Link>
            </nav>
          </div>

          {leads.length === 0 ? (
            <div className="border border-white/10 bg-[#0a0a0a] p-10 text-center text-zinc-400">
              {query ? "Nenhum contato encontrado nesta lista para esta busca." : history ? "Nenhum contato no histórico até o momento." : "Nenhum lead aguardando atendimento."}
            </div>
          ) : (
            <div className="space-y-5">
              {leads.map(
                (lead) => {
                  const deleteAction =
                    deletePortalLeadAction.bind(
                      null,
                      lead.id,
                    );

                  const contactAction =
                    contactPortalLeadAction.bind(
                      null,
                      lead.id,
                    );

                  const isGeneralLead =
                    lead.propertyCode ===
                    "GERAL";

                  return (
                    <article
                      key={lead.id}
                      className="border border-white/10 bg-[#0a0a0a] p-6 lg:p-7"
                    >
                      <div className="grid gap-7 xl:grid-cols-[1.1fr_1fr_1.35fr]">
                        <div>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="border border-amber-500/50 bg-amber-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.15em] text-amber-400">
                              {
                                statusLabels[
                                  lead
                                    .status
                                ]
                              }
                            </span>

                            {lead.clientId ? (
                              <span className="border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.15em] text-emerald-300">
                                Cliente
                              </span>
                            ) : null}

                            <span className="text-xs text-zinc-500">
                              {formatDate(
                                lead.createdAt,
                              )}
                            </span>
                          </div>

                          <h2 className="mt-4 font-serif text-3xl">
                            {
                              lead.name
                            }
                          </h2>

                          <p className="mt-3 text-sm text-zinc-400">{formatPhone(lead.phone)}</p>
                          {lead.status === "NOVO" && !lead.contactedAt && (
                            <div className="mt-3"><AttendClientButton name={lead.name} phone={lead.phone} /></div>
                          )}
                        </div>

                        <div className="text-sm leading-7 text-zinc-400">
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                            {isGeneralLead
                              ? "Atendimento"
                              : "Imóvel consultado"}
                          </p>

                          {isGeneralLead ? (
                            <p className="mt-2 font-medium text-white">
                              Atendimento
                              geral B&amp;B
                            </p>
                          ) : (
                            <Link
                              href={`/imovel/${lead.propertyCode.toLowerCase()}`}
                              target="_blank"
                              className="mt-2 block font-medium text-white hover:text-amber-400"
                            >
                              {
                                lead.propertyCode
                              }{" "}
                              —{" "}
                              {
                                lead.propertyTitle
                              }
                            </Link>
                          )}

                          <p className="mt-4 text-xs text-zinc-500">
                            Origem:{" "}
                            {lead.sourcePage.startsWith(GOOGLE_ADS_SOURCE_PREFIX) ? "Google Ads · Formulário de interesse" : lead.sourcePage.startsWith(META_LEADS_SOURCE_PREFIX) ? "Meta Ads · Formulário de interesse" : getSourceLabel(
                              lead.utmSource,
                              lead.utmCampaign,
                            )}
                          </p>

                          <p className="mt-1 text-xs text-zinc-600">
                            Autorização
                            registrada em{" "}
                            {formatDate(
                              lead.consentedAt,
                            )}
                          </p>
                        </div>

                        <div>
                          <LeadFormSummary sourcePage={lead.sourcePage} notes={lead.notes} propertyTitle={lead.propertyTitle} createdAt={lead.createdAt} />
                          <form
                            action={
                              updatePortalLeadAction
                            }
                          >
                            <input
                              type="hidden"
                              name="leadId"
                              value={
                                lead.id
                              }
                            />

                            <div className="grid gap-4 sm:grid-cols-[190px_1fr]">
                              <label>
                                <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                                  Etapa
                                  comercial
                                </span>

                                <select
                                  name="status"
                                  defaultValue={
                                    lead.status
                                  }
                                  className="min-h-12 w-full border border-white/15 bg-[#111] px-3 text-sm text-white outline-none focus:border-amber-500"
                                >
                                  {statusOptions.map(
                                    ([
                                      value,
                                      label,
                                    ]) => (
                                      <option
                                        key={
                                          value
                                        }
                                        value={
                                          value
                                        }
                                      >
                                        {
                                          label
                                        }
                                      </option>
                                    ),
                                  )}
                                </select>
                              </label>

                              <label>
                                <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                                  Observações
                                </span>

                                <textarea
                                  name="notes"
                                  defaultValue={
                                    lead.notes ??
                                    ""
                                  }
                                  maxLength={
                                    5000
                                  }
                                  rows={3}
                                  className="w-full resize-y border border-white/15 bg-[#111] px-3 py-3 text-sm leading-6 text-white outline-none focus:border-amber-500"
                                  placeholder="Registre o andamento do atendimento."
                                />
                              </label>
                            </div>

                            <button
                              type="submit"
                              className="mt-4 inline-flex min-h-11 items-center justify-center border border-amber-500 px-5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400 transition hover:bg-amber-500 hover:text-black"
                            >
                              Salvar
                              andamento
                            </button>
                          </form>

                          <div className="mt-4 flex flex-wrap gap-3 border-t border-white/10 pt-4">
                            {(lead.status === "NOVO" || !lead.clientId) && <ContactLeadButton onContact={contactAction} />}

                            {lead.clientId ? (
                              <Link
                                href={`/admin/clientes/${lead.clientId}`}
                                className="inline-flex min-h-11 items-center justify-center border border-emerald-500/40 px-5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300 transition hover:bg-emerald-500 hover:text-black"
                              >
                                Abrir ficha
                              </Link>
                            ) : null}

                            {access.isAdmin ? (
                              <DeleteLeadButton
                                onDelete={
                                  deleteAction
                                }
                              />
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function ClientMetric({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="border border-white/[0.06] bg-white/[0.02] p-3">
      <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-zinc-600">
        {label}
      </p>

      <p className="mt-2 text-lg font-semibold text-white">
        {value}
      </p>
    </div>
  );
}
