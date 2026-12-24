import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  PLAYERS,
  closeEndedRounds,
  closeRound,
  createInitialState,
  getActiveClubs,
  getActivePlayers,
  getPlayer,
  landingLabel,
  landingRound,
  lockedTeams,
  priceOf,
  r1,
  roundAtDate,
  roundEndMs,
  roundsEndedBy,
  setActiveDataset,
  type GameState,
  type Pos,
} from "@/lib/br05";
import { FIXTURES_2026 } from "@/lib/fixtures-2026";
import { CLUBS_2026, PLAYERS_2026 } from "@/lib/players-2026";
import { loadReplayState, REPLAY_KEY, saveReplayState } from "@/lib/replay";

// As notas reais do BR26, do mesmo arquivo que o app baixa em /notas-2026.json.
const notas2026 = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/notas-2026.json"), "utf8"),
) as Record<string, Record<string, number>>;

afterEach(() => {
  setActiveDataset(null);
  window.localStorage.clear();
});

/** Escalação fixa e determinística: os primeiros de cada posição (4-3-3)
 *  entre os jogadores de 2026 que têm nota na rodada 1. */
function timeDaRodada1(): string[] {
  const comNota = PLAYERS_2026.filter((p) => notas2026["1"]![p.id] !== undefined);
  const pick = (pos: Pos, n: number) =>
    comNota.filter((p) => p.pos === pos).slice(0, n).map((p) => p.id);
  return [...pick("GOL", 1), ...pick("DEF", 4), ...pick("MEI", 3), ...pick("ATA", 3)];
}

const estadoReplay = (lineup: string[]): GameState => ({ ...createInitialState(), lineup });
const somaNotas = (lineup: string[], rodada: string) =>
  r1(lineup.reduce((s, id) => s + (notas2026[rodada]![id] ?? 0), 0));

describe("dados do Replay 2026", () => {
  it("701 jogadores de linha/goleiro, 20 clubes, id = sofa_id", () => {
    expect(PLAYERS_2026).toHaveLength(701);
    expect(CLUBS_2026).toHaveLength(20);
    expect(PLAYERS_2026.every((p) => ["GOL", "DEF", "MEI", "ATA"].includes(p.pos))).toBe(true);
    // a chave das notas é o sofa_id: quem está no elenco e jogou a R1 tem nota lá
    const algum = PLAYERS_2026.find((p) => notas2026["1"]![p.id] !== undefined)!;
    expect(typeof notas2026["1"]![algum.id]).toBe("number");
  });
});

describe("(a) pontuar a rodada 1 de 2026 com escalação fixa", () => {
  it("pontos = soma das notas reais; preço vira a nota (média de 1 rodada)", () => {
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    const lineup = timeDaRodada1();
    expect(lineup).toHaveLength(11);

    const next = closeRound(estadoReplay(lineup), notas2026["1"]!);
    expect(next.round).toBe(2);
    expect(next.history).toHaveLength(1);
    expect(next.history[0]!.round).toBe(1);
    expect(next.history[0]!.points).toBe(somaNotas(lineup, "1"));
    for (const id of lineup) {
      expect(priceOf(id, next.notes)).toBe(notas2026["1"]![id]);
    }
  });
});

describe("(b) fechamento automático por data simulada", () => {
  it("roundsEndedBy segue o calendário real, sempre em ordem", () => {
    // antes da temporada: nada encerrado
    expect(roundsEndedBy(FIXTURES_2026, new Date(2026, 0, 20, 12, 0))).toBe(0);
    // R1: último jogo 29/01 21:30, encerra às 23:30 — em 30/01 já fechou
    expect(roundsEndedBy(FIXTURES_2026, new Date(2026, 0, 30, 12, 0))).toBe(1);
    // A R2 tem um remarcado em 19/02 19:30 (CAP×COR): em 15/02 a sequência
    // para na R1, mesmo a R3 tendo acabado em 12/02 — fecha-se em ordem.
    expect(roundsEndedBy(FIXTURES_2026, new Date(2026, 1, 15, 12, 0))).toBe(1);
    // Em 20/02, R2 (19/02) e R3 (12/02) já terminaram: 3 encerradas.
    expect(roundsEndedBy(FIXTURES_2026, new Date(2026, 1, 20, 12, 0))).toBe(3);
  });

  it("avançar a data fecha as rodadas em sequência, com as notas reais", () => {
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    const lineup = timeDaRodada1();
    const g = estadoReplay(lineup);

    const ate30jan = closeEndedRounds(g, FIXTURES_2026, new Date(2026, 0, 30, 12, 0), notas2026);
    expect(ate30jan.history.map((h) => h.round)).toEqual([1]);
    expect(ate30jan.round).toBe(2);
    expect(ate30jan.history[0]!.points).toBe(somaNotas(lineup, "1"));

    const ate20fev = closeEndedRounds(ate30jan, FIXTURES_2026, new Date(2026, 1, 20, 12, 0), notas2026);
    expect(ate20fev.history.map((h) => h.round)).toEqual([1, 2, 3]);
    expect(ate20fev.round).toBe(4);
    expect(ate20fev.history[1]!.points).toBe(somaNotas(lineup, "2"));
    expect(ate20fev.history[2]!.points).toBe(somaNotas(lineup, "3"));
  });

  it("sem os 11 em campo, o fechamento automático anda mesmo assim: quem manda é a data", () => {
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    const g = createInitialState();
    const out = closeEndedRounds(g, FIXTURES_2026, new Date(2026, 1, 20, 12, 0), notas2026);
    // R1, R2 e R3 fecharam com o time vazio: rodada avançou, pontos 0,
    // nenhuma linha pontuada — vaga vazia simplesmente não pontua.
    expect(out.round).toBe(4);
    expect(out.history.map((h) => h.round)).toEqual([1, 2, 3]);
    for (const h of out.history) {
      expect(h.points).toBe(0);
      expect(h.rows).toHaveLength(0);
    }
  });

  it("escalação parcial pontua quem está escalado e avança a rodada", () => {
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    const parcial = timeDaRodada1().slice(0, 5);
    const g = estadoReplay(parcial);
    const out = closeEndedRounds(g, FIXTURES_2026, new Date(2026, 0, 30, 12, 0), notas2026);
    expect(out.round).toBe(2);
    expect(out.history).toHaveLength(1);
    expect(out.history[0]!.points).toBe(somaNotas(parcial, "1"));
    expect(out.history[0]!.rows.map((r) => r.id)).toEqual(parcial);
  });

  it("o fechamento manual (closeRound) continua exigindo os 11", () => {
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    const parcial = estadoReplay(timeDaRodada1().slice(0, 5));
    expect(closeRound(parcial, notas2026["1"]!)).toBe(parcial);
  });
});

describe("(b1) landingRound — a previsão do popup de data", () => {
  // Datas com fuso explícito (-03:00): o instante é o mesmo em qualquer máquina.
  const em = (iso: string) => new Date(iso);

  it("antes da rodada 1 e no apito inicial", () => {
    // 23/01: a R1 ainda não apitou — o popup mostra "antes da rodada 1"
    // (roundAtDate null); a função de destino devolve a primeira rodada.
    expect(roundAtDate(em("2026-01-23T19:00:00-03:00"), FIXTURES_2026)).toBeNull();
    expect(landingRound(FIXTURES_2026, em("2026-01-23T19:00:00-03:00"))).toBe(1);
    // 28/01 19:00: apitou a R1, que está aberta — cai na rodada 1.
    expect(landingRound(FIXTURES_2026, em("2026-01-28T19:00:00-03:00"))).toBe(1);
  });

  it("rodada segurada por remarcação não conta como fechada (19/02)", () => {
    // A R2 só fecha às 21:30 (CAP×COR remarcado): um minuto antes, o
    // destino ainda é a rodada 2 — mesmo a R3 já tendo acabado em 12/02.
    expect(landingRound(FIXTURES_2026, em("2026-02-19T21:29:00-03:00"))).toBe(2);
    // Às 21:30 a R2 fecha e a R3 (fim já passado) fecha junto: destino 4.
    expect(landingRound(FIXTURES_2026, em("2026-02-19T21:30:00-03:00"))).toBe(4);
  });

  it("10/03/2026 cai na rodada 4 (a da remarcação FLA×MIR)", () => {
    expect(landingRound(FIXTURES_2026, em("2026-03-10T19:00:00-03:00"))).toBe(4);
  });

  it("02/09/2026: antes do fim da R4 é a 4; no fim, a cascata anda até a 21", () => {
    // 19:30: a R4 ainda está aberta (fecha às 21:30) — destino é a 4,
    // não a 25 que a regra antiga (última rodada começada) anunciava.
    expect(landingRound(FIXTURES_2026, em("2026-09-02T19:30:00-03:00"))).toBe(4);
    // 21:30: a R4 fecha e, em cascata, todas as rodadas com o fim já
    // passado (R5–R20) fecham no mesmo salto. A primeira ainda aberta é
    // a 21, que tem jogo remarcado pra 14/11 — é onde o app cai de fato.
    expect(landingRound(FIXTURES_2026, em("2026-09-02T21:30:00-03:00"))).toBe(21);
    // Fronteira exata pelo fim da R4, sem depender de fuso:
    const fimR4 = roundEndMs(FIXTURES_2026, 4)!;
    expect(landingRound(FIXTURES_2026, new Date(fimR4 - 1))).toBe(4);
    expect(landingRound(FIXTURES_2026, new Date(fimR4))).toBe(21);
  });

  it("a previsão bate com a rodada do estado depois de aplicar a data", () => {
    const casos = [
      "2026-01-23T19:00:00-03:00",
      "2026-01-28T19:00:00-03:00",
      "2026-02-19T21:29:00-03:00",
      "2026-02-19T21:30:00-03:00",
      "2026-03-10T19:00:00-03:00",
      "2026-09-02T19:30:00-03:00",
      "2026-09-02T21:30:00-03:00",
    ];
    for (const iso of casos) {
      const d = em(iso);
      const aplicado = closeEndedRounds(createInitialState(), FIXTURES_2026, d, notas2026);
      expect(aplicado.round, iso).toBe(landingRound(FIXTURES_2026, d));
    }
  });

  it("landingLabel: antes, durante e depois da temporada", () => {
    // Antes do primeiro apito: "antes da rodada 1".
    expect(landingLabel(FIXTURES_2026, em("2026-01-23T19:00:00-03:00"))).toEqual({
      kind: "before",
    });
    // Durante: a rodada de destino de sempre.
    expect(landingLabel(FIXTURES_2026, em("2026-02-19T21:29:00-03:00"))).toEqual({
      kind: "round",
      round: 2,
    });
    expect(landingLabel(FIXTURES_2026, em("2026-02-19T21:30:00-03:00"))).toEqual({
      kind: "round",
      round: 4,
    });
    expect(landingLabel(FIXTURES_2026, em("2026-09-02T19:30:00-03:00"))).toEqual({
      kind: "round",
      round: 4,
    });
    expect(landingLabel(FIXTURES_2026, em("2026-09-02T21:30:00-03:00"))).toEqual({
      kind: "round",
      round: 21,
    });
    // Fronteira do fim da temporada, sem depender de fuso: 1 ms antes do
    // fim da R38 ainda é a rodada 38; no fim, a temporada encerrou.
    const fimR38 = roundEndMs(FIXTURES_2026, 38)!;
    expect(landingLabel(FIXTURES_2026, new Date(fimR38 - 1))).toEqual({
      kind: "round",
      round: 38,
    });
    expect(landingLabel(FIXTURES_2026, new Date(fimR38))).toEqual({ kind: "ended" });
    // O caso achado na reconferência: 23/12/2026 anunciava "rodada 39".
    expect(landingLabel(FIXTURES_2026, em("2026-12-23T19:00:00-03:00"))).toEqual({
      kind: "ended",
    });
  });
});

describe("(b2) salto de data pra 10/03/2026 — o caso do Hermes (item 8)", () => {
  it("conta nova, sem escalar ninguém: cai na rodada 4, FLA/MIR livres, 14 travados", () => {
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    const data = new Date(2026, 2, 10, 19, 0); // 10/03/2026 19:00
    const out = closeEndedRounds(createInitialState(), FIXTURES_2026, data, notas2026);

    // a rodada vigente do estado é a rodada da data
    expect(roundAtDate(data, FIXTURES_2026)).toBe(4);
    expect(out.round).toBe(4);
    expect(out.history.map((h) => h.round)).toEqual([1, 2, 3]);

    // trava calculada na rodada 4: FLA×MIR só acontece em 02/09
    const locked = lockedTeams(FIXTURES_2026, out.round, data);
    expect(locked.size).toBe(14);
    expect(locked.has("FLA")).toBe(false);
    expect(locked.has("MIR")).toBe(false);
    // os jogadores citados na reprodução estão livres pra escalar
    const andrew = PLAYERS_2026.find((p) => p.club === "FLA" && p.name.startsWith("Andrew"))!;
    const muralha = PLAYERS_2026.find((p) => p.club === "MIR" && p.name.includes("Muralha"))!;
    expect(locked.has(andrew.club)).toBe(false);
    expect(locked.has(muralha.club)).toBe(false);
  });

  it("em 02/09/2026 19:30, no apito do remarcado, FLA/MIR travam", () => {
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    const antes = closeEndedRounds(
      createInitialState(),
      FIXTURES_2026,
      new Date(2026, 2, 10, 19, 0),
      notas2026,
    );
    expect(antes.round).toBe(4);
    const apito = new Date(1788388200 * 1000); // 02/09/2026 19:30 (-03:00), apito de FLA×MIR
    const locked = lockedTeams(FIXTURES_2026, antes.round, apito);
    expect(locked.has("FLA")).toBe(true);
    expect(locked.has("MIR")).toBe(true);
    expect(locked.size).toBe(20);
  });
});

describe("(c) replay desligado: o jogo oficial não muda", () => {
  it("dataset volta ao oficial; jogador só de 2026 some do mapa", () => {
    const soDe2026 = PLAYERS_2026.find((p) => !PLAYERS.some((o) => o.id === p.id))!;
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    expect(getPlayer(soDe2026.id)?.name).toBe(soDe2026.name);
    expect(getActiveClubs()).toContain("CDR");

    setActiveDataset(null);
    expect(getActivePlayers()).toBe(PLAYERS);
    expect(getPlayer(soDe2026.id)).toBeUndefined();
    expect(getActiveClubs()).not.toContain("CDR");
    const oficial = PLAYERS[0]!;
    expect(getPlayer(oficial.id)?.name).toBe(oficial.name);
    expect(priceOf(oficial.id, {})).toBe(oficial.base);
  });

  it("o estado do replay persiste só na chave dele, nunca na oficial", () => {
    const g = { ...createInitialState(), teamName: "Replay Teste" };
    saveReplayState(g);
    expect(window.localStorage.getItem("br05-ds-v1")).toBeNull();
    expect(window.localStorage.getItem(REPLAY_KEY)).toContain("Replay Teste");
    expect(loadReplayState().teamName).toBe("Replay Teste");
  });
});
