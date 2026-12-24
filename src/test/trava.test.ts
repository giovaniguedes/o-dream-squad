import { describe, expect, it } from "vitest";

import { isPlayerLocked, lockedTeams, roundAtDate } from "@/lib/br05";
import { FIXTURES_2026 } from "@/lib/fixtures-2026";

// Horários reais de 2026 (Unix, segundos), conferidos no calendario-2026.json.
// Rodada 1: primeiros jogos em 28/01 19:00 (-03:00); último em 29/01 21:30.
const R1_FIRST = 1769637600; // 28/01/2026 19:00 — CAM×PAL, CFC×BRA, INT×CAP, VIT×CDR
const R1_LAST = 1769733000; // 29/01/2026 21:30 — BOT×CRU

describe("trava por jogo — bancada 2026, rodada 1", () => {
  it("(a) antes do primeiro jogo, nada travado", () => {
    const at = new Date((R1_FIRST - 3600) * 1000);
    expect(lockedTeams(FIXTURES_2026, 1, at).size).toBe(0);
  });

  it("(b) entre jogos, só travam os times das partidas já iniciadas", () => {
    // 28/01 19:15: só os quatro jogos das 19:00 começaram; FLU×GRE é 19:30.
    const at = new Date((R1_FIRST + 15 * 60) * 1000);
    const locked = lockedTeams(FIXTURES_2026, 1, at);
    expect([...locked].sort()).toEqual(["BRA", "CAM", "CAP", "CDR", "CFC", "INT", "PAL", "VIT"]);
    expect(locked.has("FLU")).toBe(false);
    expect(locked.has("GRE")).toBe(false);
  });

  it("(c) no início do último jogo, todos os 20 times travados", () => {
    const at = new Date(R1_LAST * 1000);
    expect(lockedTeams(FIXTURES_2026, 1, at).size).toBe(20);
  });

  it("isPlayerLocked segue o time do jogador", () => {
    const at = new Date((R1_FIRST + 15 * 60) * 1000);
    expect(isPlayerLocked({ club: "PAL" }, FIXTURES_2026, 1, at)).toBe(true);
    expect(isPlayerLocked({ club: "FLU" }, FIXTURES_2026, 1, at)).toBe(false);
  });
});

describe("trava por jogo — jogo remarcado (rodada 4 de 2026)", () => {
  // A rodada 4 jogou em 25–26/02, mas tem três remarcados: BAH×CHA em 17/07,
  // BOT×VIT em 23/07 e FLA×MIR em 02/09. Em março, só os 7 jogos de
  // fevereiro travaram (14 times); os outros 6 times seguem livres.
  const marco = new Date(2026, 2, 10, 12, 0); // 10/03/2026

  it("(d) em março, FLA e MIR (jogo de 02/09) continuam destravados", () => {
    const locked = lockedTeams(FIXTURES_2026, 4, marco);
    expect(locked.has("FLA")).toBe(false);
    expect(locked.has("MIR")).toBe(false);
    // os outros dois remarcados também seguem livres
    for (const c of ["BAH", "CHA", "BOT", "VIT"]) expect(locked.has(c)).toBe(false);
    // e quem jogou em fevereiro está travado: 14 times
    expect(locked.size).toBe(14);
    expect(locked.has("BRA")).toBe(true);
    expect(locked.has("PAL")).toBe(true);
    expect(isPlayerLocked({ club: "FLA" }, FIXTURES_2026, 4, marco)).toBe(false);
    expect(isPlayerLocked({ club: "GRE" }, FIXTURES_2026, 4, marco)).toBe(true);
  });

  it("(d) só em 02/09, no apito de FLA×MIR, a rodada 4 trava inteira", () => {
    const vespera = new Date(1788388200 * 1000 - 1000); // 1s antes de FLA×MIR
    expect(lockedTeams(FIXTURES_2026, 4, vespera).size).toBe(18);
    const apito = new Date(1788388200 * 1000); // 02/09/2026 19:30
    expect(lockedTeams(FIXTURES_2026, 4, apito).size).toBe(20);
  });
});

describe("roundAtDate com o calendário 2026", () => {
  it("antes da rodada 1 (2026) não há rodada vigente", () => {
    expect(roundAtDate(new Date(2026, 0, 20, 12, 0), FIXTURES_2026)).toBeNull();
  });

  it("na noite de abertura, a vigente é a 1", () => {
    expect(roundAtDate(new Date((R1_FIRST + 3600) * 1000), FIXTURES_2026)).toBe(1);
  });

  it("a rodada 5 vira vigente no apito do seu primeiro jogo (10/03 21:30)", () => {
    const r5First = 1773189000; // MIR×SAN, 10/03/2026 21:30 (-03:00)
    expect(roundAtDate(new Date(2026, 2, 10, 12, 0), FIXTURES_2026)).toBe(4);
    expect(roundAtDate(new Date((r5First - 1) * 1000), FIXTURES_2026)).toBe(4);
    expect(roundAtDate(new Date(r5First * 1000), FIXTURES_2026)).toBe(5);
  });
});
