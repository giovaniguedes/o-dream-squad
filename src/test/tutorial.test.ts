import { afterEach, describe, expect, it } from "vitest";

import { lockedTeams, roundAtDate, roundEndMs, roundsEndedBy, TEAM_SIZE } from "@/lib/br05";
import { FIXTURES_2026 } from "@/lib/fixtures-2026";
import {
  TUTORIAL_KEY,
  TUTORIAL_PROGRESS_KEY,
  TUTORIAL_TOTAL_STEPS,
  getTutorialProgress,
  getTutorialStep,
  hasTeamChanged,
  lastGameOfRound,
  lineupSignature,
  resetTutorialProgress,
  setTutorialProgress,
  setTutorialStep,
  tutorialStepDate,
  tutorialStepGoal,
  tutorialStepInfo,
  type TutorialGoalInput,
} from "@/lib/tutorial";

afterEach(() => {
  setTutorialStep(null);
  resetTutorialProgress();
  window.localStorage.clear();
});

const DIA = 24 * 3600 * 1000;

describe("datas das etapas do tutorial (calculadas do calendário 2026)", () => {
  it("são 5 etapas, em ordem crescente de tempo", () => {
    const datas = [1, 2, 3, 4, 5].map((s) => tutorialStepDate(s).getTime());
    expect(TUTORIAL_TOTAL_STEPS).toBe(5);
    for (let i = 1; i < datas.length; i++) {
      expect(datas[i]!).toBeGreaterThan(datas[i - 1]!);
    }
  });

  it("etapa 1 é a pré-temporada: 23/01/2026, nada começou", () => {
    const d = tutorialStepDate(1);
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 0, 23]);
    expect(roundAtDate(d, FIXTURES_2026)).toBeNull();
    expect(roundsEndedBy(FIXTURES_2026, d)).toBe(0);
    expect(lockedTeams(FIXTURES_2026, 1, d).size).toBe(0);
  });

  it("etapa 2 é o primeiro apito da rodada 1: os times dos primeiros jogos já travaram", () => {
    const r1 = FIXTURES_2026.find((f) => f.round === 1)!;
    const primeiro = Math.min(...r1.games.map((g) => g.inicio));
    const d = tutorialStepDate(2);
    expect(d.getTime()).toBe(primeiro * 1000);
    expect(roundAtDate(d, FIXTURES_2026)).toBe(1);
    expect(roundsEndedBy(FIXTURES_2026, d)).toBe(0);
    // trava parcial: só os times dos jogos que começam nesse instante
    const jogosNoApito = r1.games.filter((g) => g.inicio === primeiro).length;
    const travados = lockedTeams(FIXTURES_2026, 1, d);
    expect(travados.size).toBe(jogosNoApito * 2);
    expect(travados.size).toBeGreaterThan(0);
    expect(travados.size).toBeLessThan(20);
  });

  it("etapa 3 é o fim da rodada 1 (último apito + 2h): R1 pontuável", () => {
    const d = tutorialStepDate(3);
    expect(d.getTime()).toBe(roundEndMs(FIXTURES_2026, 1));
    expect(roundsEndedBy(FIXTURES_2026, d)).toBe(1);
    // um minuto antes, ainda não
    expect(roundsEndedBy(FIXTURES_2026, new Date(d.getTime() - 60_000))).toBe(0);
  });

  it("etapa 4 é o primeiro apito da rodada 2", () => {
    const r2 = FIXTURES_2026.find((f) => f.round === 2)!;
    const primeiro = Math.min(...r2.games.map((g) => g.inicio));
    const d = tutorialStepDate(4);
    expect(d.getTime()).toBe(primeiro * 1000);
    expect(roundAtDate(d, FIXTURES_2026)).toBe(2);
    // R1 já encerrou, R2 está só começando
    expect(roundsEndedBy(FIXTURES_2026, d)).toBe(1);
  });

  it("etapa 5 é o fim da rodada 2 — que o jogo remarcado segura até 19/02", () => {
    const d = tutorialStepDate(5);
    expect(d.getTime()).toBe(roundEndMs(FIXTURES_2026, 2));
    // na data da etapa 5, R2 e R3 já terminaram (a 3 esperou a 2)
    expect(roundsEndedBy(FIXTURES_2026, d)).toBe(3);
    // um minuto antes do fim, a sequência ainda está presa na R1
    expect(roundsEndedBy(FIXTURES_2026, new Date(d.getTime() - 60_000))).toBe(1);
    // em 15/02 (depois de quase todos os jogos da R2), também: só o
    // remarcado segura a rodada
    expect(roundsEndedBy(FIXTURES_2026, new Date(2026, 1, 15, 12, 0))).toBe(1);
  });
});

describe("o jogo remarcado da rodada 2", () => {
  it("é o último jogo da rodada, mais de uma semana depois do penúltimo", () => {
    const r2 = FIXTURES_2026.find((f) => f.round === 2)!;
    const ultimo = lastGameOfRound(FIXTURES_2026, 2)!;
    expect([ultimo.h, ultimo.a]).toEqual(["CAP", "COR"]);
    const penultimo = Math.max(
      ...r2.games.filter((g) => g !== ultimo).map((g) => g.inicio),
    );
    expect((ultimo.inicio - penultimo) * 1000).toBeGreaterThan(7 * DIA);
  });

  it("o balão da etapa 5 conta a verdade: cita os times e o 'remarcado'", () => {
    const info = tutorialStepInfo(5);
    expect(info.text).toContain("remarcado");
    expect(info.text).toContain("Athletico");
    expect(info.text).toContain("Corinthians");
    expect(info.text).toContain("rodada 3");
  });
});

describe("objetivos por passo (o que libera o Próximo)", () => {
  const base: TutorialGoalInput = {
    filledCount: 0,
    sawLock: false,
    sawPoints: false,
    teamChanged: false,
    keptTeam: false,
  };

  it("passo 1: só libera com os 11 escalados, e o que falta mostra a contagem", () => {
    expect(tutorialStepGoal(1, base)).toEqual({
      done: false,
      missing: `escale os 11 jogadores (0/${TEAM_SIZE})`,
    });
    expect(tutorialStepGoal(1, { ...base, filledCount: 9 })).toEqual({
      done: false,
      missing: `escale os 11 jogadores (9/${TEAM_SIZE})`,
    });
    expect(tutorialStepGoal(1, { ...base, filledCount: TEAM_SIZE })).toEqual({
      done: true,
      missing: null,
    });
    // mais que o tamanho do time também conta como completo
    expect(tutorialStepGoal(1, { ...base, filledCount: TEAM_SIZE + 1 }).done).toBe(true);
  });

  it("passo 2: só libera depois de testemunhar a trava", () => {
    expect(tutorialStepGoal(2, base).done).toBe(false);
    expect(tutorialStepGoal(2, base).missing).toContain("cadeado");
    expect(tutorialStepGoal(2, { ...base, sawLock: true })).toEqual({
      done: true,
      missing: null,
    });
  });

  it("passo 3: só libera depois de ver os pontos", () => {
    expect(tutorialStepGoal(3, base).done).toBe(false);
    expect(tutorialStepGoal(3, base).missing).toContain("Ver meus pontos");
    expect(tutorialStepGoal(3, { ...base, sawPoints: true })).toEqual({
      done: true,
      missing: null,
    });
  });

  it("passo 4: libera com uma troca OU mantendo o time de propósito", () => {
    expect(tutorialStepGoal(4, base).done).toBe(false);
    expect(tutorialStepGoal(4, base).missing).toContain("Manter o time assim");
    expect(tutorialStepGoal(4, { ...base, teamChanged: true }).done).toBe(true);
    expect(tutorialStepGoal(4, { ...base, keptTeam: true }).done).toBe(true);
  });

  it("passo 5 (e qualquer outro): sem objetivo pendente", () => {
    expect(tutorialStepGoal(5, base)).toEqual({ done: true, missing: null });
    expect(tutorialStepGoal(99, base)).toEqual({ done: true, missing: null });
  });
});

describe("detecção de troca do passo 4 (assinatura da escalação)", () => {
  const foto = ["a", "b", "c", null, null];
  const formacao = "4-3-3";

  it("mesmo time em outra ordem de slot não é troca", () => {
    expect(hasTeamChanged(foto, formacao, ["c", "b", "a", null, null], formacao)).toBe(false);
    expect(lineupSignature(foto, formacao)).toBe(lineupSignature(["c", "a", "b", null, null], formacao));
  });

  it("entrou ou saiu um jogador: é troca", () => {
    expect(hasTeamChanged(foto, formacao, ["a", "b", "z", null, null], formacao)).toBe(true);
    expect(hasTeamChanged(foto, formacao, ["a", "b", null, null, null], formacao)).toBe(true);
    expect(hasTeamChanged(foto, formacao, ["a", "b", "c", "d", null], formacao)).toBe(true);
  });

  it("mudou só a formação: também conta como ajuste", () => {
    expect(hasTeamChanged(foto, formacao, [...foto], "3-4-3")).toBe(true);
  });

  it("sem foto do começo do passo, nada conta como troca (ninguém fica preso)", () => {
    expect(hasTeamChanged(null, null, ["x"], formacao)).toBe(false);
    expect(hasTeamChanged(foto, null, ["x"], formacao)).toBe(false);
  });
});

describe("progresso dos objetivos (persistência)", () => {
  it("começa zerado, guarda flags e a foto do passo 4, e reseta", () => {
    expect(getTutorialProgress()).toEqual({
      sawLock: false,
      sawPoints: false,
      keptTeam: false,
      step4Base: null,
      step4Formation: null,
    });
    setTutorialProgress({ sawLock: true });
    setTutorialProgress({ step4Base: ["a", null], step4Formation: "4-3-3" });
    const p = getTutorialProgress();
    expect(p.sawLock).toBe(true);
    expect(p.sawPoints).toBe(false);
    expect(p.step4Base).toEqual(["a", null]);
    expect(p.step4Formation).toBe("4-3-3");
    expect(window.localStorage.getItem(TUTORIAL_PROGRESS_KEY)).toContain('"sawLock":true');
    resetTutorialProgress();
    expect(getTutorialProgress().sawLock).toBe(false);
    expect(getTutorialProgress().step4Base).toBeNull();
    expect(window.localStorage.getItem(TUTORIAL_PROGRESS_KEY)).toBeNull();
  });
});

describe("passo atual do tutorial (persistência)", () => {
  it("guarda, lê e limpa na chave própria", () => {
    expect(getTutorialStep()).toBeNull();
    setTutorialStep(3);
    expect(getTutorialStep()).toBe(3);
    expect(window.localStorage.getItem(TUTORIAL_KEY)).toBe("3");
    setTutorialStep(null);
    expect(getTutorialStep()).toBeNull();
    expect(window.localStorage.getItem(TUTORIAL_KEY)).toBeNull();
  });

  it("passo fora de 1..5 vira null", () => {
    setTutorialStep(9);
    expect(getTutorialStep()).toBeNull();
    window.localStorage.setItem(TUTORIAL_KEY, "abc");
    // valor inválido já salvo não ressuscita passo nenhum numa sessão nova:
    // o store lê na carga do módulo; aqui basta o setter se proteger
    setTutorialStep(0);
    expect(getTutorialStep()).toBeNull();
  });
});
