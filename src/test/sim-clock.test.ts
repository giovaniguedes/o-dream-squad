import { afterEach, describe, expect, it } from "vitest";

import { roundAtDate } from "@/lib/br05";
import { FIXTURES } from "@/lib/fixtures-data";
import {
  SIM_CLOCK_KEY,
  clearSimulatedNow,
  isSimActive,
  now,
  setSimulatedNow,
} from "@/lib/sim-clock";

afterEach(() => {
  clearSimulatedNow();
  window.localStorage.removeItem(SIM_CLOCK_KEY);
});

describe("relógio simulado", () => {
  it("desligado por padrão: now() é o relógio real", () => {
    expect(isSimActive()).toBe(false);
    expect(Math.abs(now().getTime() - Date.now())).toBeLessThan(1000);
  });

  it("ativado: now() devolve o instante escolhido e persiste no localStorage", () => {
    const d = new Date(2026, 5, 10, 19, 30);
    setSimulatedNow(d);
    expect(isSimActive()).toBe(true);
    expect(now().getTime()).toBe(d.getTime());
    expect(window.localStorage.getItem(SIM_CLOCK_KEY)).toBe(String(d.getTime()));
  });

  it("voltar ao tempo real limpa o estado e o armazenamento", () => {
    setSimulatedNow(new Date(2026, 0, 1, 12, 0));
    clearSimulatedNow();
    expect(isSimActive()).toBe(false);
    expect(window.localStorage.getItem(SIM_CLOCK_KEY)).toBeNull();
    expect(Math.abs(now().getTime() - Date.now())).toBeLessThan(1000);
  });
});

describe("roundAtDate", () => {
  it("antes da rodada 1 não há rodada vigente", () => {
    expect(roundAtDate(new Date(2026, 11, 23, 20, 0))).toBeNull();
  });

  it("na semana da rodada 1, a vigente é a 1", () => {
    const ts = FIXTURES[0]!.ts * 1000;
    expect(roundAtDate(new Date(ts + 3600_000))).toBe(1);
  });

  it("no marco da rodada 2, a vigente já é a 2", () => {
    const ts = FIXTURES[1]!.ts * 1000;
    expect(roundAtDate(new Date(ts))).toBe(2);
  });

  it("depois do marco da última rodada, a vigente é a 38", () => {
    const ts = FIXTURES[FIXTURES.length - 1]!.ts * 1000;
    expect(roundAtDate(new Date(ts + 86400_000))).toBe(38);
  });
});
