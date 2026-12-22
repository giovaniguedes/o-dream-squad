import { describe, expect, it } from "vitest";
import {
  FORMATIONS, FORMATION_KEYS, PLAYERS, START_CASH, autoFill, buy, clearTeam, closeRound,
  createInitialState, mulberry32, priceOf, slotBudget, slotPositions, teamValue,
} from "@/lib/br05";

describe("BR05", () => {
  it("começa com 50 brasas", () => {
    expect(START_CASH).toBe(50);
    const g = clearTeam(createInitialState());
    const spent = autoFill({ ...g, cash: 50, notes: {} });
    expect(spent.cash + teamValue(spent)).toBeCloseTo(50, 2);
    expect(spent.cash).toBeGreaterThanOrEqual(0);
  });

  it("todo esquema tem 11 jogadores: 4-3-3, 4-4-2, 5-3-2, 3-4-3", () => {
    expect(FORMATION_KEYS).toEqual(["4-3-3", "4-4-2", "5-3-2", "3-4-3"]);
    for (const f of FORMATION_KEYS) {
      expect(slotPositions(f)).toHaveLength(11);
      expect(FORMATIONS[f].GOL).toBe(1);
    }
  });

  it("preço é a média das notas", () => {
    const id = PLAYERS[0]!.id;
    expect(priceOf(id, { [id]: [6, 7, 8.5] })).toBe(7.17);
    expect(priceOf(id, {})).toBe(PLAYERS[0]!.base);
  });

  it("não deixa escalar acima do orçamento da vaga", () => {
    const g = { ...clearTeam(createInitialState()), cash: 3, notes: {} };
    const gk = PLAYERS.filter((p) => p.pos === "GOL");
    const caro = gk.find((p) => p.base > 3)!;
    const barato = gk.find((p) => p.base <= 3)!;
    expect(buy(g, 0, caro.id)).toBe(g);
    const ok = buy(g, 0, barato.id);
    expect(ok.lineup[0]).toBe(barato.id);
    expect(ok.cash).toBeCloseTo(3 - barato.base, 2);
    expect(slotBudget(ok, 0)).toBeCloseTo(3, 2);
  });

  it("pontos da rodada = soma das notas do time", () => {
    const g = createInitialState();
    const notes = Object.fromEntries(PLAYERS.map((p) => [p.id, 5 as number | null]));
    notes[g.lineup[0]!] = null;
    const next = closeRound(g, notes, mulberry32(1));
    expect(next.round).toBe(g.round + 1);
    expect(next.history.at(-1)!.points).toBe(50);
  });
});
