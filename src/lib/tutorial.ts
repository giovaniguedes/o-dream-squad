// Mini tutorial do modo "Testar 2026": 5 etapas guiadas por balões.
// Cada etapa tem uma data simulada calculada do calendário real de 2026
// (fixtures-2026) — nada de data decorada além da pré-temporada. Quem
// aplica a data no relógio e mostra o balão é a tela (routes/index.tsx);
// aqui mora só o roteiro: datas, textos e o passo atual (persistido em
// localStorage pra sobreviver ao reload, no mesmo padrão do sim-clock).

import { useSyncExternalStore } from "react";

import { roundEndMs, TEAM_SIZE, type TimedGame, type TimedRound } from "./br05";
import { CLUB_NAMES_2026, FIXTURES_2026 } from "./fixtures-2026";
import { formatSimDate } from "./sim-clock";

export const TUTORIAL_KEY = "br05-tutorial-v1";
export const TUTORIAL_TOTAL_STEPS = 5;

/** Pré-temporada de 2026: dias antes do primeiro apito, mercado aberto. */
export const TUTORIAL_PRE_SEASON = new Date(2026, 0, 23, 19, 0);

const firstStartMs = (fixtures: readonly TimedRound[], round: number): number | null => {
  const r = fixtures.find((f) => f.round === round);
  if (!r || r.games.length === 0) return null;
  return Math.min(...r.games.map((g) => g.inicio)) * 1000;
};

/** Último jogo da rodada no calendário — na R2 de 2026 é o jogo remarcado. */
export function lastGameOfRound(
  fixtures: readonly TimedRound[],
  round: number,
): TimedGame | null {
  const r = fixtures.find((f) => f.round === round);
  if (!r || r.games.length === 0) return null;
  return r.games.reduce((a, b) => (b.inicio > a.inicio ? b : a));
}

/** Data simulada de cada etapa do tutorial (1..5), calculada do calendário:
 *  1) pré-temporada · 2) primeiro apito da R1 · 3) fim da R1 (último
 *  apito + 2h) · 4) primeiro apito da R2 · 5) fim da R2 (idem). */
export function tutorialStepDate(
  step: number,
  fixtures: readonly TimedRound[] = FIXTURES_2026,
): Date {
  switch (step) {
    case 2:
      return new Date(firstStartMs(fixtures, 1) ?? TUTORIAL_PRE_SEASON.getTime());
    case 3:
      return new Date(roundEndMs(fixtures, 1) ?? TUTORIAL_PRE_SEASON.getTime());
    case 4:
      return new Date(firstStartMs(fixtures, 2) ?? TUTORIAL_PRE_SEASON.getTime());
    case 5:
      return new Date(roundEndMs(fixtures, 2) ?? TUTORIAL_PRE_SEASON.getTime());
    default:
      return new Date(TUTORIAL_PRE_SEASON);
  }
}

export interface TutorialStepInfo {
  title: string;
  text: string;
}

/** Título e texto do balão de cada etapa. A etapa 5 monta o texto com o
 *  jogo remarcado de verdade (último jogo da R2 no calendário). */
export function tutorialStepInfo(
  step: number,
  fixtures: readonly TimedRound[] = FIXTURES_2026,
): TutorialStepInfo {
  switch (step) {
    case 2:
      return {
        title: "A rodada 1 começou!",
        text: "Apitou! Os jogadores dos times que já estão jogando travaram — repare no cadeado no card deles. Tenta tirar um do time: não sai. Quem joga mais tarde ainda está livre pra trocar.",
      };
    case 3:
      return {
        title: "Rodada 1 fechou e pontuou",
        text: "Fim da rodada 1: seus pontos entraram com as notas reais dos jogos. Dá uma olhada no histórico e na Liga do Replay. E repara nos preços: cada jogador agora vale a média das notas dele.",
      };
    case 4:
      return {
        title: "Rodada 2 no ar",
        text: "Começou a rodada 2! Hora de ajustar o time pro próximo jogo: quem foi bem na rodada passada valorizou, quem foi mal barateou. Mexa à vontade — menos em quem já apitou, que está travado.",
      };
    case 5: {
      const last = lastGameOfRound(fixtures, 2);
      const detalhe = last
        ? ` a rodada 2 tinha um jogo remarcado — ${CLUB_NAMES_2026[last.h] ?? last.h} × ${CLUB_NAMES_2026[last.a] ?? last.a}, que só aconteceu em ${formatSimDate(new Date(last.inicio * 1000))}. Enquanto ele não rolou, a rodada 2 não fechou — e a rodada 3, que já tinha acabado em campo, esperou junto. Agora as duas pontuaram.`
        : "";
      return {
        title: "É assim que o jogo anda",
        text: `Uma rodada só fecha quando o último jogo dela acontece:${detalhe} O ritmo é esse: monta o time, trava no apito, pontua no fim da rodada.`,
      };
    }
    default:
      return {
        title: "Bem-vindo ao teste de 2026!",
        text: "Aqui você joga a temporada de 2026 com notas de verdade, e o tempo anda quando você mandar. Por enquanto é pré-temporada: nenhum jogo começou e o mercado está aberto. Monte seu time com 50 brasas.",
      };
  }
}

/* ================= Passo atual (persistido) ================= */

let step: number | null = readStoredStep();
const listeners = new Set<() => void>();

function readStoredStep(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const n = Number(window.localStorage.getItem(TUTORIAL_KEY));
    return Number.isInteger(n) && n >= 1 && n <= TUTORIAL_TOTAL_STEPS ? n : null;
  } catch {
    return null;
  }
}

function emit() {
  for (const l of listeners) l();
}

export function getTutorialStep(): number | null {
  return step;
}

/** Guarda o passo atual (1..5) ou encerra o tutorial (null). */
export function setTutorialStep(next: number | null): void {
  step =
    next !== null && Number.isInteger(next) && next >= 1 && next <= TUTORIAL_TOTAL_STEPS
      ? next
      : null;
  try {
    if (step === null) window.localStorage.removeItem(TUTORIAL_KEY);
    else window.localStorage.setItem(TUTORIAL_KEY, String(step));
  } catch {
    /* armazenamento indisponível: o tutorial vale só nesta sessão */
  }
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const getSnapshot = () => step;
const getServerSnapshot = () => null;

/** Passo atual do tutorial, reativo; null = tutorial desligado. */
export function useTutorialStep(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/* ================= Objetivos de cada passo =================
 * O "Próximo" do balão só libera quando o objetivo do passo foi
 * cumprido. As funções aqui são puras: a tela junta o estado do jogo
 * (escalação, cliques testemunhados) e pergunta se pode avançar. */

export interface TutorialGoalInput {
  /** Quantos jogadores a escalação do replay tem agora (passo 1). */
  filledCount: number;
  /** Passo 2: o usuário tocou num jogador travado e viu o cadeado. */
  sawLock: boolean;
  /** Passo 3: o usuário viu o resultado da rodada 1. */
  sawPoints: boolean;
  /** Passo 4: a escalação mudou em relação ao começo do passo. */
  teamChanged: boolean;
  /** Passo 4: o usuário escolheu "Manter o time assim". */
  keptTeam: boolean;
}

export interface TutorialGoal {
  done: boolean;
  /** O que falta, em frase curta — o balão mostra como "Complete: ...". */
  missing: string | null;
}

export function tutorialStepGoal(step: number, input: TutorialGoalInput): TutorialGoal {
  switch (step) {
    case 1:
      return input.filledCount >= TEAM_SIZE
        ? { done: true, missing: null }
        : { done: false, missing: `escale os 11 jogadores (${input.filledCount}/${TEAM_SIZE})` };
    case 2:
      return input.sawLock
        ? { done: true, missing: null }
        : { done: false, missing: "toque num jogador com cadeado pra ver que ele está travado" };
    case 3:
      return input.sawPoints
        ? { done: true, missing: null }
        : { done: false, missing: "toque em “Ver meus pontos” aqui no balão" };
    case 4:
      return input.teamChanged || input.keptTeam
        ? { done: true, missing: null }
        : { done: false, missing: "faça uma troca no time ou toque em “Manter o time assim”" };
    default:
      return { done: true, missing: null };
  }
}

/** Assinatura da escalação (formação + conjunto de jogadores, sem
 *  importar o slot): serve pra saber se o time mudou desde o começo
 *  do passo 4. */
export function lineupSignature(
  lineup: readonly (string | null)[],
  formation: string,
): string {
  const ids = lineup.filter((x): x is string => !!x).sort();
  return `${formation}|${ids.join(",")}`;
}

/** O time mudou em relação à foto do começo do passo? Sem foto (base
 *  nula — ex.: progresso perdido), considera que não mudou: o usuário
 *  pode fazer uma troca nova ou tocar em "Manter o time assim". */
export function hasTeamChanged(
  baseLineup: readonly (string | null)[] | null,
  baseFormation: string | null,
  lineup: readonly (string | null)[],
  formation: string,
): boolean {
  if (!baseLineup || !baseFormation) return false;
  return lineupSignature(baseLineup, baseFormation) !== lineupSignature(lineup, formation);
}

/* ================= Progresso dos objetivos (persistido) =================
 * Flags do que o usuário já fez no passo atual (viu a trava, viu os
 * pontos, manteve o time) + a foto da escalação no começo do passo 4.
 * Persiste junto com o tutorial: reload no meio reavalia o objetivo
 * pelo estado salvo, sem prender nem dar crédito perdido. As flags
 * resetam a cada troca de passo (quem reseta é o fluxo, em
 * routes/index.tsx). */

export const TUTORIAL_PROGRESS_KEY = "br05-tutorial-progress-v1";

export interface TutorialProgress {
  sawLock: boolean;
  sawPoints: boolean;
  keptTeam: boolean;
  /** Escalação do replay quando o passo 4 começou (foto pra detectar troca). */
  step4Base: (string | null)[] | null;
  step4Formation: string | null;
}

const emptyProgress = (): TutorialProgress => ({
  sawLock: false,
  sawPoints: false,
  keptTeam: false,
  step4Base: null,
  step4Formation: null,
});
const EMPTY_PROGRESS = emptyProgress();

function readStoredProgress(): TutorialProgress {
  if (typeof window === "undefined") return emptyProgress();
  try {
    const raw = window.localStorage.getItem(TUTORIAL_PROGRESS_KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Partial<TutorialProgress>;
    return {
      sawLock: p.sawLock === true,
      sawPoints: p.sawPoints === true,
      keptTeam: p.keptTeam === true,
      step4Base: Array.isArray(p.step4Base) ? p.step4Base : null,
      step4Formation: typeof p.step4Formation === "string" ? p.step4Formation : null,
    };
  } catch {
    return emptyProgress();
  }
}

let progress: TutorialProgress = readStoredProgress();
const progressListeners = new Set<() => void>();

function emitProgress() {
  for (const l of progressListeners) l();
}

export function getTutorialProgress(): TutorialProgress {
  return progress;
}

export function setTutorialProgress(patch: Partial<TutorialProgress>): void {
  progress = { ...progress, ...patch };
  try {
    window.localStorage.setItem(TUTORIAL_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    /* armazenamento indisponível: o progresso vale só nesta sessão */
  }
  emitProgress();
}

/** Zera as flags de objetivo (troca de passo, começo/fim do tutorial). */
export function resetTutorialProgress(): void {
  progress = emptyProgress();
  try {
    window.localStorage.removeItem(TUTORIAL_PROGRESS_KEY);
  } catch {
    /* sem armazenamento: nada a limpar */
  }
  emitProgress();
}

function subscribeProgress(listener: () => void): () => void {
  progressListeners.add(listener);
  return () => {
    progressListeners.delete(listener);
  };
}
const getProgressSnapshot = () => progress;
const getProgressServerSnapshot = () => EMPTY_PROGRESS;

/** Progresso dos objetivos do passo atual, reativo. */
export function useTutorialProgress(): TutorialProgress {
  return useSyncExternalStore(subscribeProgress, getProgressSnapshot, getProgressServerSnapshot);
}
