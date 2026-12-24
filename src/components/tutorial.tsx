// Balão do mini tutorial do "Testar 2026": um cartão fixo na parte de
// baixo da tela, um passo por vez, com o texto do que olhar/fazer. Não é
// modal: o jogo continua mexível em volta (montar o time, tentar tirar
// jogador travado) enquanto o balão está aberto. Quem anda com as datas
// e liga/desliga o tutorial é a tela (routes/index.tsx).
//
// O "Próximo" só libera quando o objetivo do passo foi cumprido (a tela
// calcula com tutorialStepGoal e passa goalDone/missing): enquanto
// falta algo, o balão mostra "Complete: ..." e o botão fica apagado.
// O "Pular tutorial" fica sempre disponível — é a única saída do guia.

import { TEAM_SIZE } from "@/lib/br05";
import {
  TUTORIAL_TOTAL_STEPS,
  tutorialStepInfo,
  useTutorialStep,
} from "@/lib/tutorial";
import { cn } from "@/lib/utils";

// Botões do balão. O estado desabilitado precisa ser inconfundível: o
// `disabled:opacity-40` sozinho não bastava — no tema escuro o
// --primary é um verde claríssimo e saturado (oklch 0.8), que a 40%
// sobre o cartão escuro continua lendo como "botão verde ativo".
// Por isso o desabilitado troca o fundo pra muted, dessatura, apaga
// o texto e mostra cursor not-allowed (sem pointer-events-none, que
// esconderia o cursor; botão disabled não dispara clique de qualquer
// jeito). O `disabled:hover:` fixa o fundo apagado também no hover.
const BTN =
  "inline-flex h-9 items-center justify-center rounded-md border bg-secondary px-3 text-sm font-bold text-secondary-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 disabled:saturate-0";
const PRIMARY =
  "inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-black text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-70 disabled:saturate-0 disabled:hover:bg-muted";

export function TutorialBalloon({
  filledCount,
  goalDone,
  missing,
  onNext,
  onBack,
  onSkip,
  onSeePoints,
  onKeepTeam,
  onContinueFree,
  onExit,
}: {
  /** Quantos jogadores o time do replay tem agora (dica da etapa 1). */
  filledCount: number;
  /** Objetivo do passo cumprido: libera o "Próximo". */
  goalDone: boolean;
  /** O que falta pro objetivo, em frase curta (sem o "Complete:"). */
  missing: string | null;
  onNext: () => void;
  onBack: () => void;
  /** Sai do tutorial, mas continua no modo de teste livre. */
  onSkip: () => void;
  /** Passo 3: mostra o resultado da rodada 1 (e cumpre o objetivo). */
  onSeePoints: () => void;
  /** Passo 4: manter o time como está (cumpre o objetivo). */
  onKeepTeam: () => void;
  /** Etapa 5: fecha o tutorial e fica no modo de teste normal. */
  onContinueFree: () => void;
  /** Etapa 5: sai do modo de teste e volta ao jogo oficial. */
  onExit: () => void;
}) {
  const step = useTutorialStep();
  if (step === null) return null;
  const info = tutorialStepInfo(step);
  const last = step === TUTORIAL_TOTAL_STEPS;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3" role="dialog" aria-label="Tutorial do teste de 2026">
      <div className="relative mx-auto w-full max-w-[632px] rounded-2xl border border-gold/60 bg-card p-4 shadow-2xl">
        {/* pontinha do balão */}
        <div className="absolute -top-[7px] left-1/2 size-3.5 -translate-x-1/2 rotate-45 border-l border-t border-gold/60 bg-card" aria-hidden />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
              Passo {step} de {TUTORIAL_TOTAL_STEPS}
            </span>
            <span className="flex gap-1" aria-hidden>
              {Array.from({ length: TUTORIAL_TOTAL_STEPS }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "size-1.5 rounded-full",
                    i + 1 <= step ? "bg-primary" : "bg-muted-foreground/30",
                  )}
                />
              ))}
            </span>
          </div>
          {!last && (
            <button
              type="button"
              className="text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
              onClick={onSkip}
            >
              Pular tutorial
            </button>
          )}
        </div>

        <div className="mt-1.5 text-base font-black">{info.title}</div>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">{info.text}</p>
        {step === 1 &&
          (filledCount < TEAM_SIZE ? (
            <p className="mt-2 text-sm leading-snug font-semibold text-foreground">
              Toque em <b>Automático</b> pra completar rapidinho, ou escolha um por um no
              Mercado.
            </p>
          ) : (
            <p className="mt-2 text-sm leading-snug font-semibold text-foreground">
              Time completo! Pode avançar.
            </p>
          ))}
        {!last && !goalDone && missing && (
          <p className="mt-2 text-sm leading-snug font-semibold text-foreground" aria-live="polite">
            Complete: {missing}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {last ? (
            <>
              <button type="button" className={cn(PRIMARY, "flex-1")} onClick={onContinueFree}>
                Continuar testando livre
              </button>
              <button type="button" className={BTN} onClick={onExit}>
                Encerrar tutorial
              </button>
            </>
          ) : (
            <>
              {step > 1 && (
                <button type="button" className={BTN} onClick={onBack}>
                  Voltar
                </button>
              )}
              {step === 3 && (
                <button type="button" className={BTN} onClick={onSeePoints}>
                  Ver meus pontos
                </button>
              )}
              {step === 4 && !goalDone && (
                <button type="button" className={BTN} onClick={onKeepTeam}>
                  Manter o time assim
                </button>
              )}
              <button
                type="button"
                className={cn(PRIMARY, "flex-1")}
                disabled={!goalDone}
                onClick={onNext}
              >
                Próximo
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
