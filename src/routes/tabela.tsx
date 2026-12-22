import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { CLUB_NAMES, FIXTURES } from "@/lib/fixtures-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/tabela")({
  head: () => ({
    meta: [
      { title: "BR05 — Tabela de confrontos" },
      {
        name: "description",
        content: "Tabela de confrontos do Brasileirão 2027: as 38 rodadas, rodada a rodada.",
      },
    ],
  }),
  component: TabelaPage,
});

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function roundDate(ts: number) {
  const d = new Date(ts * 1000);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

function TabelaPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[632px] items-center gap-2 px-3 py-2.5">
          <Link
            to="/"
            aria-label="Voltar ao jogo"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-input bg-background transition-colors hover:bg-accent"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <div className="truncate text-sm font-black sm:text-base">Tabela de confrontos</div>
            <div className="truncate text-xs font-semibold text-muted-foreground">
              Brasileirão 2027 · 38 rodadas
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[632px] px-3 pb-10 pt-4">
        <p className="mb-4 text-[13px] leading-snug text-muted-foreground">
          As datas são a semana nominal de cada rodada — o dia e a hora de cada jogo ainda não
          foram detalhados pela CBF.
        </p>

        <nav aria-label="Ir para a rodada" className="mb-5 flex flex-wrap gap-1.5">
          {FIXTURES.map((r) => (
            <a
              key={r.round}
              href={`#rodada-${r.round}`}
              className={cn(
                "inline-flex h-7 min-w-9 items-center justify-center rounded-full border border-input px-2",
                "text-xs font-bold tabular-nums transition-colors hover:bg-accent",
              )}
            >
              {r.round}
            </a>
          ))}
        </nav>

        <div className="flex flex-col gap-3">
          {FIXTURES.map((r) => (
            <section
              key={r.round}
              id={`rodada-${r.round}`}
              className="scroll-mt-20 rounded-xl border border-border bg-card p-3.5"
            >
              <h2 className="mb-2 text-sm font-black text-primary">
                Rodada {r.round}{" "}
                <span className="text-xs font-semibold text-muted-foreground">
                  · semana de {roundDate(r.ts)}
                </span>
              </h2>
              <table className="w-full border-collapse text-sm">
                <tbody>
                  {r.games.map((g) => (
                    <tr key={`${g.h}-${g.a}`} className="border-t border-border first:border-t-0">
                      <td className="w-[44%] py-1.5 pr-1 text-right font-semibold">
                        {CLUB_NAMES[g.h] ?? g.h}
                      </td>
                      <td className="w-[12%] py-1.5 text-center text-muted-foreground">x</td>
                      <td className="w-[44%] py-1.5 pl-1 font-semibold">
                        {CLUB_NAMES[g.a] ?? g.a}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Fonte: Sofascore · capturada em 22/12/2026
        </p>
      </main>
    </div>
  );
}
