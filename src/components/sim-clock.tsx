// Modo de teste "Testar 2026": faixa de aviso e popup único.
// Um botão só liga o relógio simulado (lib/sim-clock.ts) e o Replay 2026
// juntos; aqui é só a interface — entrar/sair de verdade é com quem chama
// (routes/index.tsx), que mexe no dataset e no estado do replay.

import { useMemo, useState } from "react";

import { landingLabel } from "@/lib/br05";
import { FIXTURES_2026 } from "@/lib/fixtures-2026";
import { formatSimDate, useSimClock } from "@/lib/sim-clock";
import { useTutorialStep } from "@/lib/tutorial";
import { cn } from "@/lib/utils";

const BTN =
  "inline-flex h-9 items-center justify-center rounded-md border bg-secondary px-3 text-sm font-bold text-secondary-foreground transition-colors hover:bg-accent disabled:opacity-40 disabled:pointer-events-none";
const INPUT =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";
const LABEL = "mb-1.5 mt-4 text-xs font-extrabold uppercase tracking-wider text-muted-foreground";

const pad = (n: number) => String(n).padStart(2, "0");
const toDayInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTimeInput = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Sem data simulada salva, o teste começa na pré-temporada de 2026. */
const DEFAULT_TEST_DATE = new Date(2026, 0, 23, 19, 0);

/** Faixa no topo do app enquanto o teste estiver ativo: uma coisa só,
 *  com a data simulada e os dois botões (mudar data / sair). */
export function TestBanner({ onAdjust, onExit }: { onAdjust: () => void; onExit: () => void }) {
  const { active, date } = useSimClock();
  // Durante o tutorial, a data anda sozinha e a saída é pelo balão:
  // os botões da faixa ficam apagados até o guia terminar.
  const inTutorial = useTutorialStep() !== null;
  if (!active || !date) return null;
  const chip =
    "inline-flex h-6 items-center rounded-md border border-gold-foreground/40 px-2 text-[11px] font-black transition-colors hover:bg-gold-foreground/10 disabled:opacity-40 disabled:pointer-events-none";
  return (
    <div className="bg-gold text-gold-foreground" role="status">
      <div className="mx-auto flex max-w-[1052px] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3 py-1.5">
        <span className="text-xs font-black uppercase tracking-wide sm:text-[13px]">
          Teste 2026 · {formatSimDate(date)}
        </span>
        <span className="flex gap-1.5">
          <button type="button" className={chip} disabled={inTutorial} onClick={onAdjust}>
            Mudar data
          </button>
          <button type="button" className={chip} disabled={inTutorial} onClick={onExit}>
            Sair
          </button>
        </span>
      </div>
    </div>
  );
}

/** Popup único do teste: escolhe a data simulada e começa (ou ajusta) o
 *  Replay 2026. Com o teste ativo, ganha o botão "Encerrar teste".
 *  Também é a porta do mini tutorial: "Começar pelo tutorial" (ou
 *  "Refazer tutorial", com o teste ativo) entra no guia passo a passo,
 *  sempre com uma temporada de teste nova. */
export function TestModal({
  onClose,
  onStart,
  onStartTutorial,
  onExit,
}: {
  onClose: () => void;
  onStart: (date: Date) => void;
  onStartTutorial: () => void;
  onExit: () => void;
}) {
  const { active, date } = useSimClock();
  // Durante o tutorial o popup não mexe em nada: a data anda sozinha,
  // passo a passo, e sair do teste é pelo balão. Só o Cancelar fica.
  const inTutorial = useTutorialStep() !== null;
  const initial = date ?? DEFAULT_TEST_DATE;
  const [day, setDay] = useState(() => toDayInput(initial));
  const [time, setTime] = useState(() => toTimeInput(initial));

  const chosen = useMemo(() => {
    if (!day) return null;
    const d = new Date(`${day}T${time || "00:00"}`);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [day, time]);
  // A previsão usa a mesma conta do fechamento sequencial (landingLabel):
  // "antes da rodada 1" só enquanto o primeiro jogo não apitou; durante a
  // temporada, a rodada de destino é a primeira ainda aberta na sequência
  // (rodada segurada por remarcação não conta como fechada); depois do fim
  // da última rodada, a temporada já encerrou — nada de "rodada 39".
  const label = chosen ? landingLabel(FIXTURES_2026, chosen) : null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Testar 2026"
    >
      <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border bg-card p-5 shadow-xl">
        <div className="text-lg font-black">Testar 2026</div>
        <p className="mt-1 text-sm text-muted-foreground">
          Temporada de 2026 com notas reais, movida pela data que você escolher. Seu jogo
          oficial não muda.
        </p>

        <div className={LABEL}>Data</div>
        <input type="date" value={day} disabled={inTutorial} onChange={(e) => setDay(e.target.value)} className={cn(INPUT, "disabled:opacity-40")} />
        <div className={LABEL}>Hora</div>
        <input type="time" value={time} disabled={inTutorial} onChange={(e) => setTime(e.target.value)} className={cn(INPUT, "disabled:opacity-40")} />

        <p className="mt-3 text-[13px] font-semibold text-muted-foreground" aria-live="polite">
          {chosen === null || label === null
            ? "Escolha uma data válida."
            : label.kind === "before"
              ? `${formatSimDate(chosen)} — antes da rodada 1 de 2026.`
              : label.kind === "ended"
                ? `${formatSimDate(chosen)} — a temporada de 2026 já encerrou.`
                : `${formatSimDate(chosen)} — cai na rodada ${label.round} de 2026.`}
        </p>

        {inTutorial && (
          <p className="mt-3 text-[13px] font-semibold text-foreground">
            Você está no tutorial: a data anda sozinha, passo a passo. Pra sair do guia, use
            o “Pular tutorial” no balão.
          </p>
        )}
        <button
          type="button"
          disabled={!chosen || inTutorial}
          onClick={() => chosen && onStart(chosen)}
          className="mt-4 min-h-11 w-full rounded-xl bg-primary px-4 text-[15px] font-black text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
        >
          {active ? "Aplicar" : "Começar teste"}
        </button>
        <button type="button" className={cn(BTN, "mt-2 w-full")} disabled={inTutorial} onClick={onStartTutorial}>
          {active ? "Refazer tutorial" : "Começar pelo tutorial"}
        </button>
        <p className="mt-1.5 text-[13px] font-semibold text-muted-foreground">
          O tutorial é um guia passo a passo pra aprender a testar — e começa uma temporada
          de teste nova.
        </p>
        <div className="mt-2 flex gap-2">
          {active && (
            <button type="button" className={cn(BTN, "flex-1")} disabled={inTutorial} onClick={onExit}>
              Encerrar teste
            </button>
          )}
          <button type="button" className={cn(BTN, "flex-1")} onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
