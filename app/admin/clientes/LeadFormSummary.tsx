import { getLeadFormSummary } from "../../../lib/leads/form-summary";

type Props = {
  sourcePage: string;
  notes: string | null;
  propertyTitle: string;
  createdAt: Date;
};

export default function LeadFormSummary({ sourcePage, notes, propertyTitle, createdAt }: Props) {
  const summary = getLeadFormSummary(sourcePage, notes);
  if (!summary) return null;
  return (
    <section className="my-5 min-w-0 border border-amber-500/25 bg-amber-500/[0.04] p-5">
      <h3 className="text-sm font-semibold text-amber-400">{summary.source === "Grupo OLX" ? "Dados do contato" : "Respostas do formulário"}</h3>
      <p className="mt-2 text-xs text-zinc-400">
        {summary.source} · Recebido em {createdAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}
      </p>
      <p className="mt-2 break-words text-sm text-white">{summary.form || propertyTitle}</p>
      {summary.answers.length ? (
        <dl className="mt-4 space-y-4">
          {summary.answers.map(({ question, answer }, index) => (
            <div key={index} className="min-w-0">
              <dt className="break-words text-xs leading-5 text-zinc-400">{question}</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-white">{answer}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-4 text-sm leading-6 text-zinc-400">
          Não há respostas adicionais registradas neste contato. Nome e telefone estão na ficha.
        </p>
      )}
    </section>
  );
}
